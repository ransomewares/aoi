use aoi_engine::{media, Source};
use id3::TagLike;
use std::{fs, sync::atomic::AtomicBool};

#[test]
fn maps_without_database() -> anyhow::Result<()> {
    let temp = tempfile::tempdir()?;
    let root = temp.path().join("osu!");
    let map = root.join("Songs").join("Тест");
    fs::create_dir_all(&map)?;
    let meta = "[General]\nAudioFilename: .wav\n[Metadata]\nTitle: Тест\nArtist: Artist\nBeatmapSetID: 42\n[Events]\n0,0,\"cover.jpg\",0,0\n";
    for i in [1, 2] {
        fs::write(map.join(format!("{i}.osu")), meta)?;
    }
    let mut wav = b"RIFF".to_vec();
    wav.extend(88236u32.to_le_bytes());
    wav.extend(b"WAVEfmt ");
    for n in [16u32, 65537, 44100, 88200, 1048578] {
        wav.extend(n.to_le_bytes());
    }
    wav.extend(b"data");
    wav.extend(88200u32.to_le_bytes());
    wav.resize(88244, 0);
    fs::write(map.join(".wav"), &wav)?;
    image::RgbImage::new(120, 80).save(map.join("cover.jpg"))?;
    let src = Source::locate(root.to_str().unwrap())?;
    let cat = src.read(&|_, _| {})?;
    assert_eq!(cat.tracks.len(), 1);
    let row = &cat.tracks[0];
    assert_eq!(row.sync_id, "s42");
    assert_eq!(row.art().len(), 1);
    assert!(media::check_folder(&map, &src).is_err());
    let cancel = AtomicBool::new(false);
    let export = || media::save(temp.path(), row, 0, "mp3", "square", "", &cancel);
    let first = export()?;
    assert_ne!(first, export()?);
    let path = temp.path().join("MP3").join(first);
    let tag = id3::Tag::read_from_path(&path)?;
    assert_eq!(tag.title(), Some("Тест"));
    let cover = image::load_from_memory(&tag.pictures().next().unwrap().data)?;
    assert_eq!((cover.width(), cover.height()), (80, 80));
    assert!((media::duration(&path)? - 1.).abs() < 0.1);
    assert_eq!(fs::read(map.join(".wav"))?, wav);
    let jpg = media::save(
        temp.path(),
        row,
        0,
        "banner",
        "none",
        "[641,320,0.3,0.6,2.1]",
        &cancel,
    )?;
    assert_eq!(
        image::image_dimensions(temp.path().join("Баннеры").join(jpg))?,
        (641, 320)
    );
    assert!(media::save(
        temp.path(),
        row,
        0,
        "banner",
        "none",
        "[9999,30,0,0,0]",
        &cancel
    )
    .is_err());
    // Export the tagged MP3 again and compare every byte after the ID3 tag.
    let mut mp3 = cat.tracks.into_iter().next().unwrap();
    mp3.audio = path.clone();
    mp3.title = "Copy".into();
    let output = media::save(temp.path(), &mp3, 0, "mp3", "none", "", &cancel)?;
    let dst = temp.path().join("MP3").join(output);
    let tag = id3::Tag::read_from_path(&dst)?;
    assert_eq!(tag.title(), Some("Copy"));
    assert!(tag.pictures().next().is_none());
    let frames = |p: &std::path::Path| -> anyhow::Result<Vec<u8>> {
        use std::io::Read;
        let mut f = fs::File::open(p)?;
        assert!(id3::Tag::skip(&mut f)?);
        let mut data = vec![];
        f.read_to_end(&mut data)?;
        Ok(data)
    };
    assert_eq!(frames(&dst)?, frames(&path)?);
    let cancelled = AtomicBool::new(true);
    assert!(media::save(temp.path(), &mp3, 0, "mp3", "none", "", &cancelled).is_err());
    assert!(fs::read_dir(temp.path().join("MP3"))?.all(|f| !f
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with(".aoi-")));
    Ok(())
}
