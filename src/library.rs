use super::*;
use aoi_engine::{default_lazer, media, Catalog, Source};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::Write;
use std::sync::{Arc, Mutex};
use std::time::{Instant, SystemTime};

#[tauri::command]
pub async fn clip_audio(
    app: AppHandle,
    version: u32,
    id: usize,
    start: f64,
    seconds: u32,
    mix: media::Mix,
) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let idx = app
            .state::<Library>()
            .index()
            .filter(|v| v.version == version)
            .ok_or("Library changed")?;
        let track = idx
            .cat
            .tracks
            .get(id)
            .filter(|t| t.has_audio)
            .ok_or("Audio")?;
        media::clip(&track.audio, start, seconds, &mix)
            .map(tauri::ipc::Response::new)
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn write_clip(lib: &Library, bytes: &[u8]) -> Result<String> {
    ensure!(
        (1024..=64 * 1024 * 1024).contains(&bytes.len()),
        "Video length"
    );
    let ext = if &bytes[4..8] == b"ftyp" {
        "mp4"
    } else {
        ensure!(bytes.starts_with(&[0x1a, 0x45, 0xdf, 0xa3]), "Video format");
        "webm"
    };
    let folder = lib.cfg().folder.join("Clips");
    lib.check(&folder)?;
    fs::create_dir_all(&folder)?;
    lib.check(&folder)?;
    let mut temp = tempfile::NamedTempFile::new_in(&folder)?;
    temp.write_all(bytes)?;
    let stamp = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)?
        .as_millis();
    let name = format!("aoi-{stamp}.{ext}");
    temp.persist_noclobber(folder.join(&name))?;
    Ok(name)
}

#[tauri::command]
pub async fn save_clip(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(data) = request.body() else {
        return Err("Raw video required".into());
    };
    if data.len() > 64 * 1024 * 1024 {
        return Err("Video too large".into());
    }
    let bytes = data.clone();
    tauri::async_runtime::spawn_blocking(move || {
        write_clip(&app.state::<Library>(), &bytes).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
fn write_card(lib: &Library, data: &str, title: &str) -> Result<()> {
    use base64::{engine::general_purpose::STANDARD, Engine};
    ensure!(data.len() < 16_000_000, "Card too large");
    let bytes = STANDARD.decode(data)?;
    ensure!(
        bytes.len() > 32 && bytes.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR"),
        "PNG"
    );
    let w = u32::from_be_bytes(bytes[16..20].try_into()?);
    let h = u32::from_be_bytes(bytes[20..24].try_into()?);
    ensure!(
        matches!(
            (w, h),
            (1080, 1080) | (1080, 1920) | (1920, 1080) | (1920, 640)
        ),
        "Card size"
    );
    let folder = lib.cfg().folder.join("Cards");
    lib.check(&folder)?;
    fs::create_dir_all(&folder)?;
    lib.check(&folder)?;
    let clean: String = title
        .chars()
        .filter(|c| !c.is_control() && !r#"<>:"/\|?*"#.contains(*c))
        .take(80)
        .collect();
    let mut temp = tempfile::NamedTempFile::new_in(&folder)?;
    temp.write_all(&bytes)?;
    for i in 1..=9999 {
        let suffix = if i == 1 {
            String::new()
        } else {
            format!(" ({i})")
        };
        let path = folder.join(format!("aoi - {}{suffix}.png", clean.trim()));
        match temp.persist_noclobber(path) {
            Ok(_) => return Ok(()),
            Err(e) if e.error.kind() == std::io::ErrorKind::AlreadyExists => temp = e.file,
            Err(e) => return Err(e.error.into()),
        }
    }
    bail!("Too many copies")
}

#[tauri::command]
pub async fn save_card(
    app: AppHandle,
    data: String,
    title: String,
) -> std::result::Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        write_card(&app.state::<Library>(), &data, &title).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[derive(Serialize, Deserialize, Clone)]
pub struct Settings {
    folder: PathBuf,
    custom: Option<PathBuf>,
    #[serde(default)]
    recent: Vec<PathBuf>,
}
impl Default for Settings {
    fn default() -> Self {
        let user = std::env::var_os("USERPROFILE").unwrap_or_default();
        Self {
            folder: PathBuf::from(user).join("Music/aoi"),
            custom: None,
            recent: vec![],
        }
    }
}
fn local() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default())
}
fn settings_file() -> PathBuf {
    #[cfg(feature = "qa")]
    if let Some(dir) = std::env::var_os("AOI_TEST") {
        return PathBuf::from(dir).join("settings.json");
    }
    local().join("aoi/settings.json")
}
// Keep recent artwork hot when the user turns around in a long list.
// The clock is bumped only on cache hits and insertions, never on disk I/O.
#[derive(Default)]
struct ArtworkCache {
    entries: HashMap<PathBuf, (u64, Vec<u8>)>,
    clock: u64,
}
impl ArtworkCache {
    fn get(&mut self, key: &Path) -> Option<Vec<u8>> {
        let (used, jpeg) = self.entries.get_mut(key)?;
        self.clock += 1;
        *used = self.clock;
        Some(jpeg.clone())
    }

    fn add(&mut self, key: &Path, jpeg: &[u8]) {
        if self.entries.contains_key(key) {
            return;
        }
        if self.entries.len() >= 380 {
            let oldest = self
                .entries
                .iter()
                .min_by_key(|(_, entry)| entry.0)
                .map(|(path, _)| path.clone())
                .unwrap();
            self.entries.remove(&oldest);
        }
        self.clock += 1;
        self.entries
            .insert(key.to_owned(), (self.clock, jpeg.to_vec()));
    }
}

#[test]
fn recently_seen_thumbnails_survive_scroll_reversal() {
    let mut cache = ArtworkCache::default();
    for i in 0..380 {
        cache.add(Path::new(&i.to_string()), &[1, 2]);
    }
    let first = Path::new("0");
    assert!(cache.get(first).is_some());
    cache.add(Path::new("380"), &[3]);
    cache.add(Path::new("380"), &[3]);
    assert_eq!(cache.entries.len(), 380);
    assert_eq!(cache.get(first), Some(vec![1, 2]));
    assert_eq!(cache.get(Path::new("1")), None);
}
struct Index {
    cat: Catalog,
    bytes: Vec<u8>,
    source: Source,
    stamp: Vec<Option<SystemTime>>,
    version: u32,
    thumbs: Mutex<ArtworkCache>,
}
pub struct Library {
    cfg: Mutex<Settings>,
    index: Mutex<Option<Arc<Index>>>,
    pub busy: AtomicBool,
    pub cancel: AtomicBool,
    pub exit: AtomicBool,
    stream: Mutex<[Option<crate::streaming::Audio>; 2]>,
}
fn game_paths() -> Vec<PathBuf> {
    use windows_sys::Win32::{
        Foundation::{CloseHandle, INVALID_HANDLE_VALUE},
        System::{Diagnostics::ToolHelp::*, Threading::*},
    };
    let mut found = Vec::new();
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == INVALID_HANDLE_VALUE {
            return found;
        }
        let mut p: PROCESSENTRY32W = std::mem::zeroed();
        p.dwSize = std::mem::size_of_val(&p) as u32;
        let mut more = Process32FirstW(snap, &mut p);
        while more != 0 {
            let end = p
                .szExeFile
                .iter()
                .position(|&n| n == 0)
                .unwrap_or(p.szExeFile.len());
            if String::from_utf16_lossy(&p.szExeFile[..end]).eq_ignore_ascii_case("osu!.exe") {
                let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, p.th32ProcessID);
                if !h.is_null() {
                    let mut buf = vec![0u16; 32768];
                    let mut len = buf.len() as u32;
                    if QueryFullProcessImageNameW(h, 0, buf.as_mut_ptr(), &mut len) != 0 {
                        let mut path =
                            PathBuf::from(String::from_utf16_lossy(&buf[..len as usize]));
                        path.pop();
                        found.push(path);
                    }
                    CloseHandle(h);
                }
            }
            more = Process32NextW(snap, &mut p);
        }
        CloseHandle(snap);
    }
    found
}
impl Library {
    pub fn new() -> Self {
        let path = settings_file();
        let data = fs::read(&path).or_else(|e| {
            if !cfg!(feature = "qa") {
                fs::read(local().join("BeatShelf/settings.json"))
            } else {
                Err(e)
            }
        });
        let mut cfg: Settings = data
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default();
        if cfg!(feature = "qa") {
            cfg.folder = path.parent().unwrap().join("exports");
        }
        Self {
            cfg: Mutex::new(cfg),
            index: Mutex::new(None),
            busy: false.into(),
            cancel: false.into(),
            exit: false.into(),
            stream: Mutex::new([None, None]),
        }
    }
    fn index(&self) -> Option<Arc<Index>> {
        self.index.lock().unwrap().clone()
    }
    fn cfg(&self) -> Settings {
        self.cfg.lock().unwrap().clone()
    }
    // A replacement renderer can reattach even while a file is being exported.
    pub fn reconnect(&self, app: &AppHandle) -> bool {
        let Some(idx) = self.index() else {
            return false;
        };
        self.config(app);
        reply(
            app,
            json!({"type":"loaded","version":idx.version,"reused":true}),
        );
        true
    }
    fn config(&self, app: &AppHandle) {
        let cfg = self.cfg();
        let idx = self.index();
        let root = idx
            .as_ref()
            .map(|x| x.source.root.clone())
            .or(cfg.custom)
            .unwrap_or_else(default_lazer);
        reply(
            app,
            json!({"type":"config","folder":cfg.folder,"root":root,"installed":desktop::installed(),"kind":idx.as_ref().map(|x|&x.source.kind)}),
        );
    }
    fn persist(&self, app: &AppHandle) -> Result<()> {
        self.config(app);
        let path = settings_file();
        let dir = path.parent().unwrap();
        fs::create_dir_all(dir)?;
        let mut tmp = tempfile::NamedTempFile::new_in(dir)?;
        tmp.write_all(&serde_json::to_vec(&self.cfg())?)?;
        tmp.persist(path)?;
        Ok(())
    }
    fn choices(&self, app: &AppHandle, error: Option<String>) {
        self.config(app);
        let cfg = self.cfg();
        let mut candidates: Vec<Source> = vec![];
        let places = cfg
            .custom
            .into_iter()
            .chain(cfg.recent)
            .chain([default_lazer()])
            .chain(game_paths())
            .chain([local().join("osu!")]);
        for p in places {
            if let Ok(s) = Source::locate(&p.to_string_lossy()) {
                if !candidates
                    .iter()
                    .any(|a| a.root == s.root && a.kind == s.kind)
                {
                    candidates.push(s)
                }
            }
        }
        reply(
            app,
            json!({"type":"choices","candidates":candidates,"error":error,"root":self.index().map(|x|x.source.root.clone())}),
        );
    }
    fn scan(&self, app: &AppHandle, input: &str, auto: bool) -> Result<()> {
        let source = Source::locate(input)?;
        let stamp = source.stamp();
        if auto && self.index().is_none_or(|x| x.stamp == stamp) {
            return Ok(());
        }
        let cat = source.read(&|current, total| {
            if !auto {
                reply(
                    app,
                    json!({"type":"progress","current":current,"total":total}),
                )
            }
        })?;
        ensure!(
            !cat.tracks.is_empty(),
            "В этой папке пока нет карт. Проверь путь или импортируй карты в osu!."
        );
        if auto && source.stamp() != stamp {
            return Ok(());
        }
        let version = self.index().map_or(1, |x| x.version + 1);
        let mut note = cat.note.clone();
        let bytes = serde_json::to_vec(&cat)?;
        if !auto {
            let mut cfg = self.cfg.lock().unwrap();
            cfg.custom = Some(source.selection.clone());
            cfg.recent.retain(|p| p != &source.selection);
            cfg.recent.insert(0, source.selection.clone());
            cfg.recent.truncate(4);
        }
        *self.index.lock().unwrap() = Some(Arc::new(Index {
            source,
            stamp,
            cat,
            version,
            bytes,
            thumbs: Default::default(),
        }));
        if !auto && self.persist(app).is_err() {
            note = "Не удалось запомнить папку.".into()
        }
        reply(
            app,
            json!({"type":if auto{"updated"}else{"loaded"},"version":version,"note":note}),
        );
        Ok(())
    }
    fn load(&self, app: &AppHandle, path: Option<PathBuf>) {
        let Some(p) = path else {
            self.choices(app, None);
            return;
        };
        self.config(app);
        reply(app, json!({"type":"loading","input":p}));
        if let Err(e) = self.scan(app, &p.to_string_lossy(), false) {
            self.choices(app, Some(e.to_string()))
        }
    }
    fn check(&self, folder: &Path) -> Result<()> {
        if let Some(idx) = self.index() {
            media::check_folder(folder, &idx.source)?
        }
        for path in self.cfg().recent {
            if let Ok(source) = Source::locate(&path.to_string_lossy()) {
                media::check_folder(folder, &source)?
            }
        }
        Ok(())
    }
    pub fn command(&self, app: &AppHandle, msg: &Value, op: &str) -> Result<()> {
        let win = app.get_webview_window("main").context("Окно закрыто")?;
        match op {
            "show" => {
                let path = self.cfg().folder;
                self.check(&path)?;
                fs::create_dir_all(&path)?;
                let explorer = PathBuf::from(std::env::var_os("SystemRoot").context("Windows")?)
                    .join("explorer.exe");
                std::process::Command::new(explorer).arg(&path).spawn()?;
            }
            "config" => self.config(app),
            "choices" | "auto" => self.choices(app, None),
            "load" => self.load(app, self.cfg().custom),
            "check" => {
                if let Some(old) = self.index() {
                    let _ = self.scan(app, &old.source.selection.to_string_lossy(), true);
                }
            }
            "connect" => self.load(app, msg["path"].as_str().map(PathBuf::from)),
            "source" | "folder" => {
                let src = op == "source";
                let title = match (src, msg["language"] == "en") {
                    (true, true) => "Choose an osu! folder, Songs or lazer storage",
                    (false, true) => "Choose where to save music and backgrounds",
                    (true, false) => "Выбери папку osu!, Songs или хранилище lazer",
                    (false, false) => "Куда сохранять музыку и фоны",
                };
                let cfg = self.cfg();
                let start = if src {
                    cfg.custom.unwrap_or_else(default_lazer)
                } else {
                    cfg.folder
                };
                let mut dialog = rfd::FileDialog::new().set_title(title).set_parent(&win);
                if start.is_dir() {
                    dialog = dialog.set_directory(&start)
                }
                if let Some(p) = dialog.pick_folder() {
                    if src {
                        self.load(app, Some(p))
                    } else {
                        self.check(&p)?;
                        self.cfg.lock().unwrap().folder = p;
                        self.persist(app)?;
                    }
                }
            }
            _ => bail!("Неизвестная команда"),
        }
        Ok(())
    }
    pub fn save(&self, app: &AppHandle, msg: &Value) -> Result<Value> {
        let idx = self.index().context("Медиатека не загружена")?;
        ensure!(
            msg["version"] == idx.version,
            "Список обновился. Выбери трек заново."
        );
        let mode = msg["mode"].as_str().context("Режим")?;
        let cover = msg["cover"].as_str().unwrap_or("square");
        let banner = msg["data"].as_str().unwrap_or_default();
        let items: Vec<[usize; 2]> = serde_json::from_value(msg["items"].clone())?;
        let mix: Option<media::Mix> =
            serde_json::from_value(msg["mix"].clone()).context("Проверь настройки звука")?;
        if let Some(mix) = mix.as_ref() {
            ensure!(mode == "mp3" && items.len() == 1, "Проверь настройки звука");
            mix.validate()?;
        }
        ensure!(
            !items.is_empty() && items.len() <= idx.cat.tracks.len(),
            "Трек не найден"
        );
        let folder = self.cfg().folder;
        self.check(&folder)?;
        let mut jobs = vec![];
        for [id, p] in items {
            let t = idx.cat.tracks.get(id).context("Трек не найден")?;
            if mode == "both" {
                jobs.push((t, p, "mp3"));
                jobs.push((t, p, "bg"))
            } else {
                jobs.push((t, p, mode))
            }
        }
        let total = jobs.len();
        let (mut done, mut errors) = (0, 0);
        let mut first = None;
        let mut file = None;
        let mut timer = Instant::now();
        for (t, p, kind) in jobs {
            if self.cancel.load(Ordering::Acquire) {
                break;
            }
            if done + errors == 0 || timer.elapsed().as_millis() > 110 {
                reply(
                    app,
                    json!({"type":"saving","id":msg["id"],"done":done+errors,"total":total,"title":t.title,"percent":mix.as_ref().map(|_|0)}),
                );
                timer = Instant::now()
            }
            let export = media::Export {
                mode: kind,
                cover,
                banner,
                mix: mix.as_ref(),
                progress: &mut |percent| {
                    if timer.elapsed().as_millis() >= 120 || percent == 99 {
                        reply(
                            app,
                            json!({"type":"saving","id":msg["id"],"done":0,"total":1,"title":t.title,"percent":percent}),
                        );
                        timer = Instant::now();
                    }
                },
            };
            match export.save(&folder, t, p, &self.cancel) {
                Ok(name) => {
                    file = Some(name);
                    done += 1
                }
                Err(_) if self.cancel.load(Ordering::Acquire) => break,
                Err(e) => {
                    errors += 1;
                    if first.is_none() {
                        first = Some(format!("{} — {e}", t.title))
                    }
                }
            }
        }
        Ok(
            json!({"done":done,"errors":errors,"firstError":first,"cancelled":self.cancel.load(Ordering::Acquire),"file":file,"mode":mode}),
        )
    }
    // The playing track remains seekable when a background rescan updates the index.
    pub fn audio(&self, version: u32, id: usize, deck: usize) -> Result<crate::streaming::Audio> {
        let mut streams = self.stream.lock().unwrap();
        let last = streams.get_mut(deck).context("Аудиоканал")?;
        if let Some(active) = last.as_ref().filter(|a| a.version == version && a.id == id) {
            return Ok(active.clone());
        }
        let idx = self.index().context("Нет медиатеки")?;
        ensure!(idx.version == version, "Старая версия");
        let t = idx.cat.tracks.get(id).context("Трек не найден")?;
        ensure!(t.has_audio, "Нет звука");
        let next = crate::streaming::Audio {
            version,
            id,
            path: t.audio.clone(),
            mime: match t.format.as_str() {
                "OGG" => "audio/ogg",
                "WAV" => "audio/wav",
                _ => "audio/mpeg",
            },
        };
        *last = Some(next.clone());
        Ok(next)
    }
    pub(crate) fn lyric_audio(&self, version: u32, id: usize) -> Result<PathBuf> {
        let index = self
            .index()
            .filter(|x| x.version == version)
            .context("Library changed")?;
        let track = index
            .cat
            .tracks
            .get(id)
            .filter(|t| t.has_audio)
            .context("Missing audio")?;
        Ok(track.audio.clone())
    }
    pub fn is_current(&self, version: u32, id: usize) -> bool {
        self.stream
            .lock()
            .unwrap()
            .iter()
            .flatten()
            .any(|s| s.version == version && s.id == id)
    }
    pub fn resource(&self, path: &str) -> Result<(&'static str, Vec<u8>)> {
        let idx = self.index().context("Нет медиатеки")?;
        if path == "/library" {
            return Ok(("application/json", idx.bytes.clone()));
        }
        let mut bits = path.trim_matches('/').split('/');
        let kind = bits.next().context("Запрос")?;
        ensure!(
            bits.next().context("Версия")?.parse::<u32>()? == idx.version,
            "Старая версия"
        );
        let id = bits.next().context("ID")?.parse::<usize>()?;
        let t = idx.cat.tracks.get(id).context("Трек не найден")?;
        match kind {
            "time" => Ok((
                "application/json",
                serde_json::to_vec(&media::duration(&t.audio)?)?,
            )),
            "wave" | "intro" if t.has_audio && self.is_current(idx.version, id) => {
                let a = aoi_engine::analysis::analyze(&t.audio, kind == "intro", || {
                    !self.is_current(idx.version, id)
                })?;
                Ok(("application/json", serde_json::to_vec(&a)?))
            }
            "art" => Ok(("application/json", serde_json::to_vec(t.art())?)),
            "image" | "thumb" => {
                let p = t
                    .art()
                    .get(bits.next().unwrap_or("0").parse::<usize>()?)
                    .context("Нет фона")?;
                if kind == "thumb" {
                    if let Some(b) = idx.thumbs.lock().unwrap().get(&p.path) {
                        return Ok(("image/jpeg", b));
                    }
                    let data = media::jpeg(&p.path, 168, 108, true, 82)?;
                    idx.thumbs.lock().unwrap().add(&p.path, &data);
                    Ok(("image/jpeg", data))
                } else {
                    ensure!(
                        p.path.metadata()?.len() < 100_000_000,
                        "Фон слишком большой"
                    );
                    Ok((
                        match p.ext.as_str() {
                            "gif" => "image/gif",
                            "png" => "image/png",
                            "bmp" => "image/bmp",
                            "webp" => "image/webp",
                            _ => "image/jpeg",
                        },
                        fs::read(&p.path)?,
                    ))
                }
            }
            _ => bail!("Нет файла"),
        }
    }
}
