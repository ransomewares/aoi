use super::*;
fn norm(s: String) -> String {
    s.trim()
        .trim_matches('"')
        .replace('\\', "/")
        .trim_start_matches('/')
        .to_lowercase()
}
fn resolve<'a>(files: &'a HashMap<String, PathBuf>, s: &str, exts: &[&str]) -> Option<&'a PathBuf> {
    if !exts.contains(&ext(s).as_str()) {
        return None;
    }
    files
        .get(s)
        .or_else(|| files.get(&s.replace(['\'', '*', ':', '<', '>', '?', '|'], "_")))
        .or_else(|| files.get(s.trim_start_matches("./")))
}
pub fn read(root: &Path, progress: &dyn Fn(usize, usize)) -> Result<Catalog> {
    let source = root.join("client.realm");
    let scratch = tempfile::tempdir()?;
    for n in 0..3 {
        if n > 0 {
            std::thread::sleep(std::time::Duration::from_millis(220))
        }
        let snap = scratch.path().join(format!("index{n}.realm"));
        let stamp = source.metadata()?.modified()?;
        std::io::copy(
            &mut fs::File::open(&source)?,
            &mut fs::File::create_new(&snap)?,
        )?;
        if stamp != source.metadata()?.modified()? {
            continue;
        }
        match realm::Db::open(&snap) {
            Ok(db) => return index(&db, root, progress),
            Err(e) if n == 2 => return Err(e),
            _ => (),
        }
    }
    bail!("Дождись окончания импорта в osu! и обнови медиатеку.")
}
fn index(db: &realm::Db, root: &Path, progress: &dyn Fn(usize, usize)) -> Result<Catalog> {
    let sets = db.rows("BeatmapSet")?.context("В базе нет BeatmapSet")?;
    let mut cat = Catalog {
        root: root.into(),
        kind: LAZER.into(),
        ..Default::default()
    };
    let mut hashes = HashMap::new();
    for i in 0..sets.len {
        if i % 250 == 0 {
            progress(i + 1, sets.len)
        }
        let s = sets.at(i)?;
        if s.num("DeletePending") != 0. {
            continue;
        }
        cat.sets += 1;
        let mut files = HashMap::new();
        for f in s.objects("Files")? {
            let filename = norm(f.text("Filename"));
            let e = ext(&filename);
            if !(AUDIO.contains(&e.as_str()) || IMAGE.contains(&e.as_str())) {
                continue;
            }
            let Some(file) = f.link("File")? else {
                continue;
            };
            let h = file.text("Hash");
            if h.len() == 64 && h.bytes().all(|b| b.is_ascii_hexdigit()) {
                files.insert(
                    filename,
                    root.join("files").join(&h[0..1]).join(&h[0..2]).join(&h),
                );
            }
        }
        let sid = s.text("ID");
        ensure!(!sid.is_empty(), "Отсутствует ID набора карт");
        let mut rows: Vec<Track> = vec![];
        let mut links = HashMap::<usize, Vec<String>>::new();
        for b in s.objects("Beatmaps")? {
            let Some(m) = b.link("Metadata")? else {
                continue;
            };
            let sound = norm(m.text("AudioFile"));
            let bg = norm(m.text("BackgroundFile"));
            let path = resolve(&files, &sound, AUDIO);
            let image = resolve(&files, &bg, IMAGE);
            let key = format!(
                "{}-{}",
                sid,
                path.and_then(|p| p.file_name()?.to_str()?.get(..24))
                    .unwrap_or(&sound)
            );
            let idx = rows.iter().position(|t| t.key == key).unwrap_or_else(|| {
                rows.push(Track {
                    key,
                    id: cat.tracks.len() + rows.len(),
                    set_id: s.num("OnlineID") as i64,
                    added: s.num("DateAdded") as i64,
                    audio: path.cloned().unwrap_or_default(),
                    has_audio: path.is_some(),
                    format: ext(&sound).to_uppercase(),
                    priority: -1,
                    ..Default::default()
                });
                rows.len() - 1
            });
            let row = &mut rows[idx];
            if row.has_audio {
                let h = b.text("MD5Hash");
                if !h.is_empty() {
                    links.entry(idx).or_default().push(h.to_ascii_lowercase());
                }
            }
            let last = b.num("LastPlayed") as i64;
            let diff = b.text("DifficultyName");
            let id = b.num("OnlineID") as i64;
            let length = b.num("Length");
            let priority =
                (last > 0) as i32 * 10 + image.is_some() as i32 * 2 + (length > 0.) as i32;
            if id > 0 {
                row.alt += &format!(" {id}")
            }
            row.alt.push(' ');
            row.alt += &diff;
            if last > row.played || (last == row.played && priority > row.priority) {
                let au = m.text("ArtistUnicode");
                let tu = m.text("TitleUnicode");
                row.title = first(&[&m.text("Title"), &tu, "Без названия"]);
                row.artist = first(&[&m.text("Artist"), &au, "Неизвестный артист"]);
                row.original_title = if tu != row.title {
                    tu.clone()
                } else {
                    String::new()
                };
                row.original_artist = if au != row.artist {
                    au.clone()
                } else {
                    String::new()
                };
                row.mapper = first(&[
                    &m.link("Author")?
                        .map(|a| a.text("Username"))
                        .unwrap_or_default(),
                    "Неизвестный маппер",
                ]);
                row.source = m.text("Source");
                row.variant = diff.clone();
                if row.priority < 0 {
                    row.alt += &format!(" {au} {tu} {} {}", row.source, m.text("Tags"))
                }
                row.priority = priority;
                row.bpm = b.num("BPM").round() as i64;
                row.seconds = (length / 1000.).round() as i64;
                row.preview = m.preview().or_else(|| b.preview()).or(row.preview);
            }
            if let Some(p) = image {
                row.add_art(p.clone(), ext(&bg), diff, last > row.played)
            }
            row.played = row.played.max(last);
        }
        if rows.len() == 1 {
            rows[0].variant.clear()
        }
        for (i, mut t) in rows.into_iter().enumerate() {
            if !t.has_audio {
                cat.no_audio += 1
            }
            if t.pics.is_empty() {
                cat.no_image += 1;
                if !t.has_audio {
                    continue;
                }
            }
            t.id = cat.tracks.len();
            let ids = links.remove(&i).unwrap_or_default();
            t.sync_id = if t.set_id > 0 && t.variant.is_empty() {
                format!("s{}", t.set_id)
            } else if let Some(h) = ids
                .iter()
                .filter(|h| h.len() == 32 && h.bytes().all(|b| b.is_ascii_hexdigit()))
                .min()
            {
                format!("m{h}")
            } else {
                format!("h{:x}", Sha256::digest(t.key.as_bytes()))
            };
            for h in ids {
                hashes.insert(h, t.id);
            }
            cat.tracks.push(t)
        }
    }
    if let Some(lists) = db.rows("BeatmapCollection")? {
        for i in 0..lists.len {
            let list = lists.at(i)?;
            let mut seen = HashSet::new();
            let ids = list
                .strings("BeatmapMD5Hashes")?
                .iter()
                .filter_map(|s| hashes.get(&s.to_ascii_lowercase()).copied())
                .filter(|id| seen.insert(*id))
                .collect();
            cat.collections.push(GameList {
                name: list.text("Name"),
                ids,
            });
        }
    }
    Ok(cat)
}
