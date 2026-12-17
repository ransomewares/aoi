use super::*;
use md5::Md5;
use std::io::{BufRead, BufReader, Read};
#[derive(Default)]
struct Map {
    artist: String,
    au: String,
    title: String,
    tu: String,
    author: String,
    diff: String,
    audio: String,
    hash: String,
    file: PathBuf,
    source: String,
    tags: String,
    bg: String,
    played: i64,
    id: i64,
    set: i64,
    seconds: i64,
    preview: Option<u32>,
    bpm: i64,
}
struct Reader<'a>(&'a [u8]);
impl Reader<'_> {
    fn take(&mut self, n: usize) -> Result<&[u8]> {
        let (head, rest) = self.0.split_at_checked(n).context("Неполная база osu!")?;
        self.0 = rest;
        Ok(head)
    }
    fn int(&mut self) -> Result<i32> {
        Ok(i32::from_le_bytes(self.take(4)?.try_into()?))
    }
    fn count(&mut self, max: i32) -> Result<usize> {
        let n = self.int()?;
        ensure!((0..=max).contains(&n), "Некорректный счётчик");
        Ok(n as usize)
    }
    fn string(&mut self) -> Result<String> {
        match self.take(1)?[0] {
            0 => return Ok(String::new()),
            11 => (),
            _ => bail!("Неизвестный формат строк"),
        }
        let mut size = 0;
        for shift in (0..35).step_by(7) {
            let b = self.take(1)?[0];
            size |= usize::from(b & 127) << shift;
            if b < 128 {
                ensure!(size <= 2_000_000, "Слишком длинная строка");
                return Ok(String::from_utf8_lossy(self.take(size)?).into_owned());
            }
        }
        bail!("Некорректная длина")
    }
}
fn bpm(beat: f64) -> i64 {
    if beat > 10. && beat < 10000. {
        (60000. / beat).round() as i64
    } else {
        0
    }
}
fn read_index(root: &Path) -> Result<HashMap<(String, String), Map>> {
    let data = fs::read(root.join("osu!.db"))?;
    let mut r = Reader(&data);
    let v = r.int()?;
    ensure!((20100101..=21991231).contains(&v), "Версия базы");
    r.take(13)?;
    r.string()?;
    let mut index = HashMap::new();
    for _ in 0..r.count(2_000_000)? {
        if v < 20191106 {
            r.take(4)?;
        }
        let mut m = Map {
            artist: r.string()?,
            au: r.string()?,
            title: r.string()?,
            tu: r.string()?,
            author: r.string()?,
            diff: r.string()?,
            audio: r.string()?,
            hash: r.string()?,
            ..Default::default()
        };
        let name = r.string()?;
        r.take(if v < 20140609 { 27 } else { 39 })?;
        if v >= 20140609 {
            for _ in 0..4 {
                let n = r.count(100000)?;
                r.take(n * if v >= 20250107 { 10 } else { 14 })?;
            }
        }
        r.take(4)?;
        m.seconds = (r.int()? as i64 / 1000).max(0);
        m.preview = u32::try_from(r.int()?).ok();
        let n = r.count(2_000_000)?;
        for p in r.take(n * 17)?.chunks_exact(17) {
            if p[16] != 0 {
                m.bpm = bpm(f64::from_le_bytes(p[..8].try_into()?));
                if m.bpm > 0 {
                    break;
                }
            }
        }
        m.id = r.int()? as i64;
        m.set = r.int()? as i64;
        r.take(15)?;
        m.source = r.string()?;
        m.tags = r.string()?;
        r.take(2)?;
        r.string()?;
        let unplayed = r.take(1)?[0];
        let ticks = i64::from_le_bytes(r.take(8)?.try_into()?);
        if unplayed == 0 && ticks > 621355968000000000 {
            m.played = (ticks - 621355968000000000) / 10_000_000
        }
        r.take(1)?;
        let folder = r.string()?;
        r.take(if v < 20140609 { 20 } else { 18 })?;
        index.insert((folder.to_lowercase(), name.to_lowercase()), m);
    }
    Ok(index)
}
fn collections(cat: &mut Catalog, hashes: &HashMap<String, usize>) -> Result<()> {
    let path = cat.root.join("collection.db");
    if !path.is_file() {
        return Ok(());
    }
    let bytes = fs::read(path)?;
    let mut r = Reader(&bytes);
    r.int()?;
    for _ in 0..r.count(100000)? {
        let name = r.string()?;
        let mut ids = vec![];
        let mut seen = HashSet::new();
        for _ in 0..r.count(2_000_000)? {
            if let Some(&id) = hashes.get(&r.string()?.to_ascii_lowercase()) {
                if seen.insert(id) {
                    ids.push(id)
                }
            }
        }
        cat.collections.push(GameList { name, ids });
    }
    Ok(())
}
fn within(folder: &Path, name: &str, exts: &[&str]) -> Option<PathBuf> {
    use std::path::Component;
    let rel = name.trim().trim_matches('"');
    if rel.contains([':', '\0']) || !exts.contains(&ext(rel).as_str()) {
        return None;
    }
    let mut path = folder.to_owned();
    for c in Path::new(rel).components() {
        match c {
            Component::Normal(p) => path.push(p),
            Component::CurDir => continue,
            _ => return None,
        }
        if path.symlink_metadata().ok()?.file_type().is_symlink() {
            return None;
        }
    }
    if path.is_file() {
        Some(path)
    } else {
        None
    }
}
fn background(line: &str) -> Option<&str> {
    let mut parts = line.splitn(3, ',');
    let t = parts.next()?.trim();
    if t != "0" && !t.eq_ignore_ascii_case("background") {
        return None;
    }
    parts.next()?;
    let tail = parts.next()?.trim();
    if let Some(q) = tail.strip_prefix('"') {
        q.split('"').next()
    } else {
        tail.split(',').next()
    }
}
fn parse(path: &Path, art: bool) -> Result<Map> {
    let file = fs::File::open(path)?;
    let mut m = Map::default();
    let mut data = Vec::new();
    let input: Box<dyn Read + '_> = if art {
        Box::new(file.take(2_000_000))
    } else {
        ensure!(
            file.metadata()?.len() < 64_000_000,
            "Слишком большой файл .osu"
        );
        file.take(64_000_000).read_to_end(&mut data)?;
        m.hash = format!("{:x}", Md5::digest(&data));
        Box::new(&data[..])
    };
    let mut section = String::new();
    for bytes in BufReader::new(input).split(b'\n').take(25000) {
        let bytes = bytes?;
        let text = String::from_utf8_lossy(&bytes);
        let l = text.trim();
        if l.is_empty() || l.starts_with("//") {
            continue;
        }
        if l.starts_with('[') {
            if l == "[HitObjects]" || (art && section == "[Events]") {
                break;
            }
            section = l.into();
            continue;
        }
        if section == "[Events]" && m.bg.is_empty() {
            if let Some(s) = background(l) {
                m.bg = s.to_string();
                if art {
                    break;
                }
            }
        }
        if section == "[TimingPoints]" && m.bpm == 0 && !art {
            m.bpm = bpm(l
                .split(',')
                .nth(1)
                .and_then(|b| b.trim().parse().ok())
                .unwrap_or_default())
        }
        if !matches!(section.as_str(), "[General]" | "[Metadata]") {
            continue;
        }
        if let Some((k, v)) = l.split_once(':') {
            let v = v.trim();
            match k.trim() {
                "AudioFilename" => m.audio = v.into(),
                "PreviewTime" => m.preview = v.parse().ok(),
                "Title" => m.title = v.into(),
                "TitleUnicode" => m.tu = v.into(),
                "Artist" => m.artist = v.into(),
                "ArtistUnicode" => m.au = v.into(),
                "Creator" => m.author = v.into(),
                "Version" => m.diff = v.into(),
                "BeatmapID" => m.id = v.parse().unwrap_or_default(),
                "BeatmapSetID" => m.set = v.parse().unwrap_or_default(),
                "Source" => m.source = v.into(),
                "Tags" => m.tags = v.into(),
                _ => (),
            }
        }
    }
    Ok(m)
}
pub(super) fn read_art(files: &[PathBuf]) -> Vec<Art> {
    let mut t = Track::default();
    for f in files {
        if let Ok(m) = parse(f, true) {
            if let Some(p) = f.parent().and_then(|d| within(d, &m.bg, IMAGE)) {
                t.add_art(p, ext(&m.bg), m.diff, false)
            }
        }
    }
    t.pics
}
pub fn read(root: &Path, songs: &Path, progress: &dyn Fn(usize, usize)) -> Result<Catalog> {
    let mut cat = Catalog {
        root: root.to_owned(),
        kind: CLASSIC.into(),
        ..Default::default()
    };
    let mut index = read_index(root).unwrap_or_default();
    let mut hashes = HashMap::new();
    let mut dirs = vec![songs.to_owned()];
    dirs.extend(
        entries(songs)
            .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
            .map(|e| e.path()),
    );
    for (i, d) in dirs.iter().enumerate() {
        if i % 50 == 0 {
            progress(i + 1, dirs.len())
        }
        let dir = d
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_lowercase();
        let mut groups: Vec<(String, Vec<Map>)> = vec![];
        for entry in entries(d) {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if !name.ends_with(".osu") {
                continue;
            }
            let path = entry.path();
            let Some(mut map) = index
                .remove(&(dir.clone(), name))
                .or_else(|| parse(&path, false).ok())
            else {
                continue;
            };
            map.file = path;
            let name = map.audio.trim().trim_matches('"').to_lowercase();
            if let Some((_, g)) = groups.iter_mut().find(|(k, _)| *k == name) {
                g.push(map)
            } else {
                groups.push((name, vec![map]))
            }
        }
        if groups.is_empty() {
            continue;
        }
        cat.sets += 1;
        let variants = groups.len() > 1;
        let added = d
            .metadata()
            .and_then(|m| m.created())
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map_or(0, |t| t.as_secs() as i64);
        for (name, mut group) in groups {
            group.sort_by_key(|m| std::cmp::Reverse(m.played));
            let m = &group[0];
            let Some(audio) = within(d, &m.audio, AUDIO) else {
                cat.no_audio += 1;
                continue;
            };
            let key = format!(
                "stable-{}",
                &format!("{:X}", Sha256::digest(format!("{dir}\n{name}").as_bytes()))[..40]
            );
            let title = first(&[
                &m.title,
                &m.tu,
                &audio.file_stem().unwrap_or_default().to_string_lossy(),
                "Без названия",
            ]);
            let sync_id = if m.set > 0 && !variants {
                format!("s{}", m.set)
            } else if let Some(h) = group
                .iter()
                .map(|b| b.hash.to_ascii_lowercase())
                .filter(|h| h.len() == 32 && h.bytes().all(|c| c.is_ascii_hexdigit()))
                .min()
            {
                format!("m{h}")
            } else {
                format!("h{:x}", Sha256::digest(key.as_bytes()))
            };
            let mut t = Track {
                sync_id,
                key,
                id: cat.tracks.len(),
                added,
                artist: first(&[&m.artist, &m.au, "Неизвестный артист"]),
                original_artist: if m.au != m.artist {
                    m.au.clone()
                } else {
                    String::new()
                },
                original_title: if m.tu != title {
                    m.tu.clone()
                } else {
                    String::new()
                },
                title,
                mapper: first(&[&m.author, "Неизвестный маппер"]),
                set_id: m.set,
                source: m.source.clone(),
                seconds: m.seconds,
                preview: m.preview,
                bpm: m.bpm,
                played: m.played,
                variant: if variants {
                    m.diff.clone()
                } else {
                    String::new()
                },
                alt: format!("{} {} {} {}", m.au, m.tu, m.source, m.tags),
                format: ext(&name).to_uppercase(),
                audio,
                has_audio: true,
                scan_art: true,
                ..Default::default()
            };
            for b in group {
                t.alt += &format!(" {} {}", b.diff, b.id);
                if !b.hash.is_empty() {
                    hashes.insert(b.hash.to_ascii_lowercase(), t.id);
                }
                t.files.push(b.file)
            }
            cat.tracks.push(t)
        }
    }
    if collections(&mut cat, &hashes).is_err() {
        cat.note = "Часть коллекций не прочитана. Проверь collection.db и обнови медиатеку.".into()
    }
    Ok(cat)
}
