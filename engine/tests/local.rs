use aoi_engine::{media, Source};
use id3::TagLike;
use std::{fs, sync::atomic::AtomicBool};

#[test]
fn maps_without_database() -> anyhow::Result<()> {
    let temp = tempfile::tempdir()?;
    let root = temp.path().join("osu!");
    let map = root.join("Songs").join("Тест");
    fs::create_dir_all(&map)?;
    let meta = "[General]\nAudioFilename: .wav\nPreviewTime: 540\n[Metadata]\nTitle: Тест\nArtist: Artist\nBeatmapSetID: 42\n[Events]\n0,0,\"cover.jpg\",0,0\n";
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
    for (n, sample) in wav[44..].chunks_exact_mut(2).enumerate() {
        let tone = (n as f64 * 440. * std::f64::consts::TAU / 44100.).sin();
        sample.copy_from_slice(&((tone * 8500.) as i16).to_le_bytes());
    }
    fs::write(map.join(".wav"), &wav)?;
    image::RgbImage::new(120, 80).save(map.join("cover.jpg"))?;
    let src = Source::locate(root.to_str().unwrap())?;
    let cat = src.read(&|_, _| {})?;
    assert_eq!(cat.tracks.len(), 1);
    let row = &cat.tracks[0];
    assert_eq!(row.sync_id, "s42");
    assert_eq!(row.preview, Some(540));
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
    let mut mix = media::Mix {
        bitrate: 192,
        speed: 150,
        lock: false,
        pitch: 0.,
        echo: 0,
        room: 0,
        width: 100,
        preamp: 0.,
        pan: 0,
        curve: [0.; 10],
    };
    mp3.bpm = 120;
    for (speed, lock, pitch, expected, bitrate) in [
        (150, false, 0., 660., 128),
        (75, false, 0., 330., 192),
        (88, false, 0., 387.2, 256),
        (150, true, 0., 440., 320),
        (75, true, 0., 440., 192),
        (100, true, 12., 880., 192),
        (50, true, -12., 220., 128),
        (200, false, 0., 880., 256),
        (50, false, 0., 220., 320),
    ] {
        mix.speed = speed;
        mix.lock = lock;
        mix.pitch = pitch;
        mix.bitrate = bitrate;
        let mut progress = vec![];
        let name = media::Export {
            mode: "mp3",
            cover: "square",
            banner: "",
            mix: Some(&mix),
            progress: &mut |p| progress.push(p),
        }
        .save(temp.path(), &mp3, 0, &cancel)?;
        assert!(name.contains("(aoi FX)"));
        assert_eq!(progress.last(), Some(&99));
        let file = temp.path().join("MP3").join(name);
        let tag = id3::Tag::read_from_path(&file)?;
        assert!(tag.pictures().next().is_some());
        assert_eq!(
            tag.get("TBPM").unwrap().content().text().unwrap(),
            ((120 * speed as i32 + 50) / 100).to_string()
        );
        let data = frames(&file)?;
        let seconds = media::duration(&file)?;
        assert!(
            (seconds - 100. / speed as f64).abs() < 0.16,
            "{speed}%, {seconds}s"
        );
        // Read the MPEG-1 Layer III frame header. A short CBR file has frame
        // padding, so dividing bytes by the estimated duration isn't exact.
        assert_eq!(data[0], 0xff);
        assert_eq!(data[1] & 0xfe, 0xfa);
        let rates = [
            0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0,
        ];
        assert_eq!(rates[(data[2] >> 4) as usize], bitrate);
        let frequency = frequency(&file)?;
        assert!(
            (frequency - expected).abs() < 6.,
            "{speed}% lock={lock} pitch={pitch} got {frequency} Hz"
        );
    }
    mix.speed = 0;
    assert!(mix.validate().is_err());
    mix.speed = 100;
    mix.bitrate = 33;
    assert!(mix.validate().is_err());
    let cancelled = AtomicBool::new(true);
    assert!(media::save(temp.path(), &mp3, 0, "mp3", "none", "", &cancelled).is_err());
    assert!(fs::read_dir(temp.path().join("MP3"))?.all(|f| !f
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with(".aoi-")));
    Ok(())
}

// Measure the decoded MP3, including the time-stretcher and the encoder resampler.
fn frequency(path: &std::path::Path) -> anyhow::Result<f64> {
    use symphonia::core::{audio::SampleBuffer, io::MediaSourceStream, probe::Hint};
    let src = MediaSourceStream::new(Box::new(fs::File::open(path)?), Default::default());
    let mut stream = symphonia::default::get_probe()
        .format(&Hint::new(), src, &Default::default(), &Default::default())?
        .format;
    let spec = &stream.default_track().unwrap().codec_params;
    let rate = spec.sample_rate.unwrap() as f64;
    let mut decoder = symphonia::default::get_codecs().make(spec, &Default::default())?;
    let mut mono = Vec::new();
    while let Ok(packet) = stream.next_packet() {
        let pcm = decoder.decode(&packet)?;
        let mut samples = SampleBuffer::<f32>::new(pcm.capacity() as u64, *pcm.spec());
        samples.copy_interleaved_ref(pcm);
        mono.extend(samples.samples().iter().step_by(2).copied());
    }
    let segment = &mono[mono.len() / 4..mono.len() * 3 / 4];
    let crossings = segment
        .windows(2)
        .filter(|s| s[0] < 0. && s[1] >= 0.)
        .count();
    Ok(crossings as f64 * rate / segment.len() as f64)
}
