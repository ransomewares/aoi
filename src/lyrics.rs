//! Optional, isolated lyrics tools. The webview never supplies a local path or command.
use super::*;
use std::io::{BufRead, BufReader, Write};
use std::os::windows::process::CommandExt;
use std::process::{Command, Stdio};
use std::sync::atomic::AtomicU64;
use std::time::{Duration, Instant};

static ACTIVE: AtomicU64 = AtomicU64::new(0);
static LOCK: Mutex<()> = Mutex::new(());
const PYTHON_ZIP: &str = "https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip";
const ZIP_SHA: &str = "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3";
const EXE_SHA: &str = "4d6f5f81a4bca11191c4c7c6b43632694d0a4ce74e068619d8fdc161d469859a";

fn dir() -> PathBuf {
    desktop::home().join("lyrics-engine-1")
}
pub fn stop() {
    ACTIVE.store(0, Ordering::Release)
}
#[tauri::command]
pub fn lyrics_cancel(job: u64) {
    let _ = ACTIVE.compare_exchange(job, 0, Ordering::AcqRel, Ordering::Relaxed);
}
fn check(job: u64) -> Result<()> {
    ensure!(ACTIVE.load(Ordering::Acquire) == job, "cancelled");
    Ok(())
}
fn run(mut command: Command, job: u64, app: &AppHandle, input: Option<Vec<u8>>) -> Result<Value> {
    check(job)?;
    let mut child = command
        .current_dir(dir())
        .creation_flags(0x08000000 | 0x00004000) // CREATE_NO_WINDOW | BELOW_NORMAL_PRIORITY_CLASS
        .stderr(Stdio::null())
        .stdout(Stdio::piped())
        .stdin(Stdio::piped())
        .spawn()?;
    let mut stdin = child.stdin.take().context("stdin")?;
    let stdout = child.stdout.take().context("stdout")?;
    let id = child.id();
    let ui = app.clone();
    let reader = std::thread::spawn(move || -> Result<Value> {
        if let Some(buf) = input {
            stdin.write_all(&buf)?
        }
        drop(stdin);
        let mut result = Value::Null;
        for data in BufReader::new(stdout).lines() {
            let line = data?;
            if line.len() > 6_000_000 {
                bail!("lyrics output")
            }
            let Ok(event) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            if ACTIVE.load(Ordering::Acquire) != job {
                continue;
            }
            if let Some(lines) = event.get("result") {
                result = lines.clone()
            } else if event.is_number() || event.get("percent").is_some() {
                reply(&ui, json!({"type":"lyricProgress","job":job,"event":event}));
            }
        }
        Ok(result)
    });
    let start = Instant::now();
    loop {
        if let Some(status) = child.try_wait()? {
            let value = reader
                .join()
                .map_err(|_| anyhow::anyhow!("lyrics output"))??;
            ensure!(status.success(), "lyrics process {id} failed");
            check(job)?;
            return Ok(value);
        }
        if check(job).is_err() || start.elapsed() > Duration::from_secs(3600) {
            let _ = child.kill();
            let _ = child.wait();
            let _ = reader.join();
            bail!("cancelled")
        }
        std::thread::sleep(Duration::from_millis(80));
    }
}
fn runtime(job: u64, app: &AppHandle, install: bool) -> Result<Command> {
    let root = dir();
    let python = root.join("runtime/python.exe");
    if install && !python.exists() {
        fs::create_dir_all(&root)?;
        let system =
            PathBuf::from(std::env::var_os("SystemRoot").context("Windows")?).join("System32");
        let staging = tempfile::tempdir_in(&root)?;
        let zip = staging.path().join("python.zip");
        let mut curl = Command::new(system.join("curl.exe"));
        curl.args([
            "-q",
            "--fail",
            "--silent",
            "--retry",
            "2",
            "--max-time",
            "240",
            "--output",
        ])
        .arg(&zip)
        .arg(PYTHON_ZIP);
        run(curl, job, app, None)?;
        ensure!(aoi_engine::file_hash(&zip)? == ZIP_SHA, "checksum");
        let unpack = staging.path().join("runtime");
        fs::create_dir(&unpack)?;
        let mut tar = Command::new(system.join("tar.exe"));
        tar.arg("-xf").arg(&zip).arg("-C").arg(&unpack);
        run(tar, job, app, None)?;
        fs::rename(unpack, root.join("runtime"))?;
    }
    ensure!(aoi_engine::file_hash(&python)? == EXE_SHA, "python");
    let mut cmd = Command::new(&python);
    cmd.args([
        "-I",
        "-X",
        "utf8",
        "-B",
        "-u",
        "-c",
        include_str!("../lyrics/guard.py"),
    ]);
    cmd.env("AOI_PARENT", std::process::id().to_string());
    Ok(cmd)
}
fn work(app: &AppHandle, job: u64, mode: &str, data: Value) -> Result<Value> {
    let _guard = LOCK.lock().map_err(|_| anyhow::anyhow!("lyrics busy"))?;
    check(job)?;
    let root = dir();
    if let Some(pack) = mode.strip_prefix("install-") {
        ensure!(matches!(pack, "karaoke" | "dictation"), "Unknown pack");
        let mut cmd = runtime(job, app, true)?;
        fs::write(
            root.join("install.py"),
            include_bytes!("../lyrics/install.py"),
        )?;
        fs::write(
            root.join("packages.json"),
            include_bytes!("../lyrics/packages.json"),
        )?;
        cmd.args(["install.py", pack]);
        run(cmd, job, app, None)?;
        return Ok(json!(true));
    }
    ensure!(
        matches!(mode, "dictation" | "match" | "karaoke" | "light" | "roma"),
        "Unknown task"
    );
    let path = audio(app, &data)?;
    let lines = data["lines"].as_array().context("lines")?;
    ensure!(
        lines.len() <= 1500
            && lines
                .iter()
                .all(|l| l["text"].as_str().is_some_and(|s| s.chars().count() <= 510)),
        "Too many lines"
    );
    let source = json!({"file":path,"mode":mode,"position":data["position"],"language":data["language"],"lines":lines});
    let buf = serde_json::to_vec(&source)?;
    ensure!(buf.len() <= 3_000_000, "Lyrics too large");
    let mut cmd = runtime(job, app, false)?;
    fs::write(root.join("align.py"), include_bytes!("../lyrics/align.py"))?;
    cmd.arg("align.py");
    let output = run(cmd, job, app, Some(buf))?;
    if output.get("error").is_some() {
        bail!("low memory")
    }
    Ok(output)
}
fn audio(app: &AppHandle, data: &Value) -> Result<PathBuf> {
    let v = data["version"].as_u64().context("Version")?.try_into()?;
    let id = data["id"].as_u64().context("Track")?.try_into()?;
    app.state::<Library>().lyric_audio(v, id)
}
#[tauri::command]
pub async fn lyrics(app: AppHandle, job: u64, mode: String, data: Value) -> Result<Value, String> {
    if mode == "status" {
        let d = dir();
        return Ok(
            json!({"karaoke":d.join("karaoke.ready").exists(),"dictation":d.join("dictation.ready").exists()}),
        );
    }
    if mode == "hash" {
        return tauri::async_runtime::spawn_blocking(move || {
            audio(&app, &data)
                .and_then(|path| aoi_engine::file_hash(&path))
                .map(Value::String)
                .map_err(|e| e.to_string())
        })
        .await
        .map_err(|e| e.to_string())?;
    }
    if job == 0 {
        return Err("Job required".to_owned());
    }
    ACTIVE.store(job, Ordering::Release);
    tauri::async_runtime::spawn_blocking(move || {
        let res = work(&app, job, &mode, data).map_err(|e| e.to_string());
        lyrics_cancel(job);
        res
    })
    .await
    .map_err(|e| e.to_string())?
}
