use aoi_engine::*;
use id3::TagLike;
use std::sync::atomic::AtomicBool;
fn main() -> anyhow::Result<()> {
    let temp = tempfile::tempdir()?;
    for path in std::env::args().skip(1) {
        let s = Source::locate(&path)?;
        let c = s.read(&|_, _| {})?;
        println!(
            "{} sets {} rows {} audio {} collections {} links {} nonempty {}",
            s.kind,
            c.sets,
            c.tracks.len(),
            c.tracks.iter().filter(|t| t.has_audio).count(),
            c.collections.len(),
            c.collections.iter().map(|g| g.ids.len()).sum::<usize>(),
            c.collections.iter().filter(|g| !g.ids.is_empty()).count()
        );
        for format in ["MP3", "OGG", "WAV"] {
            let Some(t) = c
                .tracks
                .iter()
                .filter(|t| t.has_audio && t.format == format && t.audio.is_file())
                .find(|t| !t.art().is_empty() && media::duration(&t.audio).is_ok())
            else {
                continue;
            };
            let dur = media::duration(&t.audio)?;
            let thumb = media::jpeg(&t.art()[0].path, 168, 108, true, 82)?;
            let preview = image::load_from_memory(&thumb)?;
            assert_eq!((preview.width(), preview.height()), (168, 108));
            if dur <= 900. {
                assert!(media::waveform(&t.audio, || true).is_err());
                assert_eq!(media::waveform(&t.audio, || false)?.len(), 850);
            }
            let off = AtomicBool::new(false);
            let name = media::save(temp.path(), t, 0, "mp3", "square", "", &off)?;
            let file = temp.path().join("MP3").join(name);
            let tag = id3::Tag::read_from_path(&file)?;
            assert_eq!(tag.title(), Some(t.title.as_str()));
            assert_eq!(tag.artist(), Some(t.artist.as_str()));
            let img = image::load_from_memory(&tag.pictures().next().unwrap().data)?;
            assert_eq!(img.width(), img.height());
            let bg = media::save(temp.path(), t, 0, "bg", "none", "", &off)?;
            assert_eq!(
                std::fs::read(temp.path().join("Фоны").join(bg))?,
                std::fs::read(&t.art()[0].path)?
            );
            println!(
                "{format} {:.2} -> {:.2}, cover {}x{}, BG OK",
                dur,
                media::duration(&file)?,
                img.width(),
                img.height()
            );
        }
    }
    Ok(())
}
