use super::*;
use std::time::SystemTime;
#[derive(Clone, Serialize, Debug)]
pub struct Source {
    pub root: PathBuf,
    pub kind: String,
    pub songs: Option<PathBuf>,
    pub selection: PathBuf,
}
fn expand(s: &str) -> PathBuf {
    let mut result = String::new();
    for (i, p) in s.trim().trim_matches('"').split('%').enumerate() {
        if i % 2 == 1 {
            result += &std::env::var(p).unwrap_or_else(|_| format!("%{p}%"))
        } else {
            result += p
        }
    }
    PathBuf::from(result)
}
fn option(file: &Path, key: &str) -> Option<PathBuf> {
    let s = fs::read_to_string(file).ok()?;
    for l in s.trim_start_matches('\u{feff}').lines() {
        if let Some((k, v)) = l.split_once('=') {
            if k.trim().eq_ignore_ascii_case(key) && !v.trim().is_empty() {
                return Some(file.parent()?.join(expand(v)));
            }
        }
    }
    None
}
fn valid(p: &Path) -> bool {
    p.join("files").is_dir() && p.join("client.realm").is_file()
}
pub fn default_lazer() -> PathBuf {
    let root = PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default()).join("osu");
    option(&root.join("storage.ini"), "FullPath").unwrap_or(root)
}
fn has_maps(p: &Path) -> bool {
    entries(p).any(|e| ext(&e.file_name().to_string_lossy()) == "osu")
}
impl Source {
    fn lazer(path: PathBuf) -> Self {
        Self {
            selection: path.clone(),
            root: path,
            kind: LAZER.into(),
            songs: None,
        }
    }
    fn stable(root: PathBuf, songs: PathBuf) -> Self {
        let selection = if root.join("Songs") == songs || !root.join("osu!.db").is_file() {
            songs.clone()
        } else {
            root.clone()
        };
        Self {
            root,
            kind: CLASSIC.into(),
            songs: Some(songs),
            selection,
        }
    }
    pub fn locate(input: &str) -> Result<Self> {
        let mut path = expand(input);
        ensure!(
            path.is_absolute(),
            "Укажи полный путь или выбери папку через «Обзор»."
        );
        path = std::path::absolute(path)?;
        if path.is_file() {
            path.pop();
        }
        ensure!(
            path.is_dir(),
            "Папка недоступна. Проверь путь и подключение диска."
        );
        let parent = path.parent().unwrap_or(&path);
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        if name.eq_ignore_ascii_case("files") && valid(parent) {
            return Ok(Self::lazer(parent.to_owned()));
        }
        if let Some(t) = option(&path.join("storage.ini"), "FullPath") {
            if t != path {
                ensure!(
                    valid(&t),
                    "В storage.ini указан недоступный путь. Выбери папку с client.realm и files."
                );
                return Ok(Self::lazer(t));
            }
        }
        if valid(&path) {
            return Ok(Self::lazer(path));
        }
        if name.eq_ignore_ascii_case("Songs") {
            return Ok(Self::stable(parent.to_owned(), path));
        }
        let songs = path.join("Songs");
        if songs.is_dir() || path.join("osu!.db").is_file() || path.join("osu!.exe").is_file() {
            let preferred = format!("osu!.{}.cfg", std::env::var("USERNAME").unwrap_or_default());
            let mut cfg: Vec<_> = entries(&path)
                .filter(|e| {
                    let s = e.file_name().to_string_lossy().to_lowercase();
                    s.starts_with("osu!.") && s.ends_with(".cfg")
                })
                .collect();
            cfg.sort_by_key(|e| {
                std::cmp::Reverse((
                    e.file_name()
                        .to_string_lossy()
                        .eq_ignore_ascii_case(&preferred),
                    e.metadata().and_then(|m| m.modified()).ok(),
                ))
            });
            for f in cfg {
                if let Some(dir) = option(&f.path(), "BeatmapDirectory").filter(|p| p.is_dir()) {
                    return Ok(Self::stable(path, dir));
                }
            }
            if songs.is_dir() {
                return Ok(Self::stable(path, songs));
            }
            if [
                "Realm.dll",
                "current/Realm.dll",
                "osu.Game.dll",
                "ppy.osu.Game.dll",
            ]
            .iter()
            .any(|nn| path.join(nn).is_file())
            {
                let root = default_lazer();
                if valid(&root) {
                    return Ok(Self::lazer(root));
                }
            }
        }
        for sub in ["osu", "osu!"] {
            let d = path.join(sub);
            if valid(&d) {
                return Ok(Self::lazer(d));
            }
            if d.join("Songs").is_dir() && d.join("osu!.db").is_file() {
                return Ok(Self::stable(d.clone(), d.join("Songs")));
            }
        }
        if has_maps(&path)
            || entries(&path)
                .filter(|e| e.file_type().is_ok_and(|f| f.is_dir()))
                .take(120)
                .any(|e| has_maps(&e.path()))
        {
            let root = if parent.join("collection.db").is_file() || parent.join("osu!.db").is_file()
            {
                parent
            } else {
                &path
            };
            return Ok(Self::stable(root.to_owned(), path));
        }
        bail!("Здесь нет карт osu!. Для lazer выбери папку с client.realm и files. Для классической версии — папку игры или Songs.")
    }
    pub fn read(&self, progress: &dyn Fn(usize, usize)) -> Result<Catalog> {
        if let Some(songs) = &self.songs {
            stable::read(&self.root, songs, progress)
        } else {
            lazer::read(&self.root, progress)
        }
    }
    pub fn stamp(&self) -> Vec<Option<SystemTime>> {
        let paths = if let Some(songs) = &self.songs {
            vec![
                songs.clone(),
                self.root.join("osu!.db"),
                self.root.join("collection.db"),
            ]
        } else {
            vec![self.root.join("client.realm")]
        };
        paths
            .iter()
            .map(|p| p.metadata().and_then(|m| m.modified()).ok())
            .collect()
    }
}
