use super::*;
use std::ffi::c_void;
use std::io::Write;
use std::ptr::null_mut;
type Handle = *mut c_void;
#[repr(C)]
struct Blob {
    len: u32,
    bytes: *mut u8,
}
#[link(name = "crypt32")]
extern "system" {
    fn CryptProtectData(
        input: *const Blob,
        desc: *const u16,
        extra: *const Blob,
        reserved: Handle,
        prompt: Handle,
        flags: u32,
        out: *mut Blob,
    ) -> i32;
    fn CryptUnprotectData(
        input: *const Blob,
        desc: *mut *mut u16,
        extra: *const Blob,
        reserved: Handle,
        prompt: Handle,
        flags: u32,
        out: *mut Blob,
    ) -> i32;
}
#[link(name = "kernel32")]
extern "system" {
    fn LocalFree(data: Handle) -> Handle;
}
#[link(name = "gdi32")]
extern "system" {
    fn CreateRoundRectRgn(x: i32, y: i32, right: i32, bottom: i32, w: i32, h: i32) -> Handle;
    fn DeleteObject(o: Handle) -> i32;
}
#[link(name = "user32")]
extern "system" {
    fn SetWindowRgn(hwnd: Handle, rgn: Handle, redraw: i32) -> i32;
}
#[link(name = "shell32")]
extern "system" {
    fn ShellExecuteW(
        w: Handle,
        op: *const u16,
        path: *const u16,
        args: *const u16,
        dir: *const u16,
        show: i32,
    ) -> Handle;
}
pub fn round(w: &tauri::Window) {
    if w.is_minimized().unwrap_or(true) {
        return;
    }
    if let (Ok(hwnd), Ok(size), Ok(scale)) = (w.hwnd(), w.outer_size(), w.scale_factor()) {
        let d = (32. * scale).round() as i32;
        unsafe {
            let region = if w.is_maximized().unwrap_or(false) || w.is_fullscreen().unwrap_or(false)
            {
                null_mut()
            } else {
                CreateRoundRectRgn(0, 0, size.width as i32 + 1, size.height as i32 + 1, d, d)
            };
            if SetWindowRgn(hwnd.0, region, 1) == 0 && !region.is_null() {
                DeleteObject(region);
            }
        }
    }
}
pub fn recover_renderer(win: &WebviewWindow) {
    use std::{
        cell::Cell,
        time::{Duration, Instant},
    };
    use webview2_com::{
        Microsoft::Web::WebView2::Win32::COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED,
        ProcessFailedEventHandler,
    };
    let _ = win.with_webview(move |platform| unsafe {
        let Ok(core) = platform.controller().CoreWebView2() else {
            return;
        };
        let last = Cell::new(None::<Instant>);
        let cb = ProcessFailedEventHandler::create(Box::new(move |sender, args| {
            let (Some(view), Some(args)) = (sender, args) else {
                return Ok(());
            };
            let mut reason = Default::default();
            args.ProcessFailedKind(&mut reason)?;
            // A busy renderer or a GPU restart does not warrant interrupting the song.
            if reason == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED
                && last
                    .get()
                    .is_none_or(|t| t.elapsed() > Duration::from_secs(60))
            {
                last.set(Some(Instant::now()));
                view.Reload()?;
            }
            Ok(())
        }));
        let mut token = 0;
        let _ = core.add_ProcessFailed(&cb, &mut token);
    });
}
pub fn background(win: &WebviewWindow, hidden: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    };
    use windows_core::Interface;
    let _ = win.with_webview(move |platform| unsafe {
        let Ok(core) = platform.controller().CoreWebView2() else {
            return;
        };
        let Ok(view) = core.cast::<ICoreWebView2_19>() else {
            return;
        };
        let level = if hidden {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
        } else {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
        };
        let _ = view.SetMemoryUsageTargetLevel(level);
    });
}
pub(crate) fn home() -> PathBuf {
    #[cfg(feature = "qa")]
    if let Some(dir) = std::env::var_os("AOI_TEST") {
        return PathBuf::from(dir);
    }
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("aoi")
}
pub fn hardware_enabled() -> bool {
    match fs::read_to_string(home().join("hardware.txt")) {
        Ok(value) => value.trim() == "on",
        Err(err) => err.kind() == std::io::ErrorKind::NotFound,
    }
}

#[tauri::command]
pub fn hardware(enabled: Option<bool>) -> std::result::Result<bool, String> {
    if let Some(on) = enabled {
        let dir = home();
        fs::create_dir_all(&dir)
            .and_then(|_| fs::write(dir.join("hardware.txt"), if on { "on" } else { "off" }))
            .map_err(|e| e.to_string())?;
    }
    Ok(hardware_enabled())
}

fn protect(bytes: &mut [u8], encode: bool) -> Result<Vec<u8>> {
    let b = Blob {
        len: bytes.len() as u32,
        bytes: bytes.as_mut_ptr(),
    };
    let mut out = Blob {
        len: 0,
        bytes: null_mut(),
    };
    unsafe {
        let ok = if encode {
            CryptProtectData(
                &b,
                null_mut(),
                null_mut(),
                null_mut(),
                null_mut(),
                1,
                &mut out,
            )
        } else {
            CryptUnprotectData(
                &b,
                null_mut(),
                null_mut(),
                null_mut(),
                null_mut(),
                1,
                &mut out,
            )
        };
        ensure!(
            ok != 0 && !out.bytes.is_null(),
            "Не удалось открыть хранилище Windows"
        );
        let s = std::slice::from_raw_parts_mut(out.bytes, out.len as usize);
        let result = s.to_vec();
        s.fill(0);
        LocalFree(out.bytes.cast());
        Ok(result)
    }
}
fn server(s: &str) -> bool {
    let Some(domain) = s
        .strip_prefix("https://")
        .and_then(|s| s.strip_suffix(".workers.dev"))
    else {
        return false;
    };
    domain.len() <= 127
        && domain.split('.').count() == 2
        && domain.split('.').all(|segment| {
            !segment.is_empty()
                && segment
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        })
}
fn open_browser(url: &str) -> Result<()> {
    let path: Vec<u16> = url.encode_utf16().chain([0]).collect();
    let open: Vec<u16> = "open".encode_utf16().chain([0]).collect();
    let result = unsafe {
        ShellExecuteW(
            null_mut(),
            open.as_ptr(),
            path.as_ptr(),
            null_mut(),
            null_mut(),
            1,
        )
    };
    ensure!(result as usize > 32, "Не удалось открыть браузер");
    Ok(())
}

#[tauri::command]
pub async fn open_beatmap(id: u32) -> std::result::Result<(), String> {
    if id == 0 {
        return Err("Invalid beatmap set".into());
    }
    if cfg!(feature = "qa") {
        return Ok(());
    }
    let url = format!("https://osu.ppy.sh/beatmapsets/{id}");
    tauri::async_runtime::spawn_blocking(move || open_browser(&url).map_err(|e| e.to_string()))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn open_search(query: String) -> std::result::Result<(), String> {
    if !(2..=120).contains(&query.chars().count()) || query.chars().any(char::is_control) {
        return Err("Invalid search".into());
    }
    let mut url = tauri::Url::parse("https://osu.ppy.sh/beatmapsets").unwrap();
    url.query_pairs_mut()
        .append_pair("q", &query)
        .append_pair("s", "any");
    if cfg!(feature = "qa") {
        return Ok(());
    }
    tauri::async_runtime::spawn_blocking(move || {
        open_browser(url.as_str()).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
pub fn installed() -> bool {
    let Ok(key) =
        winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).open_subkey(r"Software\aoi\Setup")
    else {
        return false;
    };
    let Ok(folder): Result<String, _> = key.get_value("Directory") else {
        return false;
    };
    let Ok(exe) = std::env::current_exe() else {
        return false;
    };
    let Ok(target) = Path::new(&folder).join("aoi.exe").canonicalize() else {
        return false;
    };
    exe.canonicalize().is_ok_and(|p| p == target)
}

// The webview never supplies a URL or an executable path.
#[tauri::command]
pub async fn open_update(download: bool) -> std::result::Result<(), String> {
    let url = if download && installed() {
        "https://github.com/ransomewares/aoi/releases/latest/download/aoi-setup.exe"
    } else if download {
        "https://github.com/ransomewares/aoi/releases/latest/download/aoi.exe"
    } else {
        "https://github.com/ransomewares/aoi/releases/latest"
    };
    if cfg!(feature = "qa") {
        return Ok(());
    }
    tauri::async_runtime::spawn_blocking(move || open_browser(url).map_err(|e| e.to_string()))
        .await
        .map_err(|e| e.to_string())?
}

fn secure(operation: &str, value: Value) -> Result<Value> {
    let path = home().join("account.bin");
    match operation {
        "read" => {
            if !path.is_file() {
                return Ok(Value::Null);
            }
            let mut bytes = fs::read(path)?;
            ensure!(bytes.len() < 8192, "Некорректный профиль");
            Ok(serde_json::from_slice(&protect(&mut bytes, false)?)?)
        }
        "forget" => {
            if path.exists() {
                fs::remove_file(path)?
            }
            Ok(Value::Null)
        }
        "remember" => {
            let mut data = serde_json::to_vec(&value)?;
            ensure!(
                data.len() < 4096 && server(value["server"].as_str().unwrap_or("")),
                "Некорректная сессия"
            );
            fs::create_dir_all(home())?;
            let mut f = tempfile::NamedTempFile::new_in(home())?;
            f.write_all(&protect(&mut data, true)?)?;
            f.persist(path)?;
            Ok(Value::Null)
        }
        "login" => {
            let host = value["server"].as_str().unwrap_or("");
            let challenge = value["challenge"].as_str().unwrap_or("");
            ensure!(
                server(host)
                    && challenge.len() == 64
                    && challenge.bytes().all(|b| b.is_ascii_hexdigit()),
                "Проверь адрес сервера"
            );
            #[cfg(feature = "qa")]
            if host == "https://aoi-sync.test.workers.dev" {
                return Ok(Value::Null);
            }
            let lang = if value["language"] == "en" {
                "en"
            } else {
                "ru"
            };
            open_browser(&format!(
                "{host}/oauth/start?challenge={challenge}&lang={lang}&updates=1"
            ))?;
            Ok(Value::Null)
        }
        _ => bail!("Неизвестный запрос"),
    }
}
#[tauri::command]
pub async fn account(operation: String, value: Value) -> std::result::Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        secure(&operation, value).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
pub fn import() -> String {
    let data = fs::read(home().join("import-v2.json"))
        .ok()
        .and_then(|b| serde_json::from_slice::<std::collections::BTreeMap<String, String>>(&b).ok())
        .unwrap_or_default();
    let json = serde_json::to_string(&data).unwrap_or_default();
    format!(
        r#"if(location.origin==='http://tauri.localhost'&&!localStorage.aoiMigrated){{try{{for(const [k,v] of Object.entries({json}))if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.aoiMigrated='yes'}}catch{{}}}}"#
    )
}
#[cfg(test)]
mod tests {
    #[test]
    fn vault() {
        let mut b = super::protect(&mut *b"local-test".to_vec(), true).unwrap();
        assert_ne!(b, b"local-test");
        assert_eq!(super::protect(&mut b, false).unwrap(), b"local-test");
    }
    #[test]
    fn login_url() {
        assert!(super::server("https://aoi-sync.example.workers.dev"));
        assert!(!super::server("https://aoi-sync.example.workers.dev/other"));
        assert!(!super::server("https://aoi-sync.u@bad.workers.dev"));
    }
}
