//! Window-independent local music library and export services.
use anyhow::{bail, ensure, Context, Result};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::{HashMap, HashSet},
    fs,
    path::{Path, PathBuf},
    sync::OnceLock,
};
pub mod analysis;
mod lazer;
pub mod media;

pub fn file_hash(path: &Path) -> Result<String> {
    let mut sha = Sha256::new();
    std::io::copy(&mut fs::File::open(path)?, &mut sha)?;
    Ok(format!("{:x}", sha.finalize()))
}
mod realm;
mod render;
mod sources;
mod stable;
mod stretch;
pub use sources::{default_lazer, Source};
pub const LAZER: &str = "osu!lazer";
pub const CLASSIC: &str = "osu!stable";
const AUDIO: &[&str] = &["mp3", "ogg", "wav"];
const IMAGE: &[&str] = &["jpg", "jpeg", "jfif", "png", "gif", "bmp", "webp"];
fn ext(s: &str) -> String {
    s.rsplit(['/', '\\'])
        .next()
        .and_then(|f| f.rsplit_once('.'))
        .map(|(_, e)| e.to_lowercase())
        .unwrap_or_default()
}
fn first(values: &[&str]) -> String {
    values
        .iter()
        .map(|s| s.trim())
        .find(|s| !s.is_empty())
        .unwrap_or_default()
        .to_string()
}
#[derive(Serialize, Clone, Debug)]
pub struct Art {
    #[serde(skip)]
    pub path: PathBuf,
    pub ext: String,
    pub label: String,
}
#[derive(Default, Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Track {
    pub id: usize,
    pub sync_id: String,
    pub key: String,
    pub set_id: i64,
    pub title: String,
    pub artist: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub original_title: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub original_artist: String,
    pub mapper: String,
    pub alt: String,
    pub format: String,
    pub added: i64,
    pub played: i64,
    pub seconds: i64,
    pub preview: Option<u32>,
    pub bpm: i64,
    pub variant: String,
    pub pics: Vec<Art>,
    pub has_audio: bool,
    pub scan_art: bool,
    #[serde(skip)]
    pub audio: PathBuf,
    #[serde(skip)]
    source: String,
    #[serde(skip)]
    files: Vec<PathBuf>,
    #[serde(skip)]
    lazy: OnceLock<Vec<Art>>,
    #[serde(skip)]
    priority: i32,
}
impl Track {
    pub fn art(&self) -> &[Art] {
        if !self.scan_art {
            &self.pics
        } else {
            self.lazy.get_or_init(|| stable::read_art(&self.files))
        }
    }
    fn add_art(&mut self, path: PathBuf, ext: String, label: String, top: bool) {
        let idx = if let Some(i) = self.pics.iter().position(|a| a.path == path) {
            i
        } else {
            self.pics.push(Art { path, ext, label });
            self.pics.len() - 1
        };
        if top && idx > 0 {
            let a = self.pics.remove(idx);
            self.pics.insert(0, a)
        }
    }
}
#[derive(Serialize, Debug)]
pub struct GameList {
    pub name: String,
    pub ids: Vec<usize>,
}
#[derive(Serialize, Default, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Catalog {
    pub tracks: Vec<Track>,
    pub sets: usize,
    pub no_audio: usize,
    pub no_image: usize,
    pub root: PathBuf,
    pub kind: String,
    pub note: String,
    pub collections: Vec<GameList>,
}
fn entries(path: &Path) -> impl Iterator<Item = fs::DirEntry> {
    use std::os::windows::fs::MetadataExt;
    fs::read_dir(path)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.metadata().is_ok_and(|m| m.file_attributes() & 0x400 == 0))
}
// Only load the embedded, byte-checked x64 libraries. No DLL lookup via the working directory.
fn native(name: &str, bytes: &[u8]) -> Result<libloading::Library> {
    use std::io::Write;
    let base =
        PathBuf::from(std::env::var_os("LOCALAPPDATA").context("LOCALAPPDATA")?).join("aoi/bin");
    let path = base.join(format!("{name}-{:x}.dll", Sha256::digest(bytes)));
    if !path.is_file() {
        fs::create_dir_all(&base)?;
        let mut f = tempfile::NamedTempFile::new_in(&base)?;
        f.write_all(bytes)?;
        if let Err(e) = f.persist_noclobber(&path) {
            if !path.is_file() {
                return Err(e.error.into());
            }
        }
    }
    let file = fs::OpenOptions::new()
        .read(true)
        .share_mode(1)
        .open(&path)?;
    use std::os::windows::fs::OpenOptionsExt;
    let mut verify = Vec::new();
    use std::io::Read;
    (&file)
        .take(bytes.len() as u64 + 1)
        .read_to_end(&mut verify)?;
    ensure!(verify == bytes, "Не удалось проверить модуль {name}");
    Ok(unsafe { libloading::Library::new(&path)? })
}
