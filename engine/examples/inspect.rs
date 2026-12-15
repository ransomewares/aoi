use aoi_engine::*;
fn main() -> anyhow::Result<()> {
    for path in std::env::args().skip(1) {
        let now = std::time::Instant::now();
        let s = Source::locate(&path)?;
        let c = s.read(&|_, _| {})?;
        println!(
            "{} {:?}: sets {} rows {} audio {} collections {} nonempty {} bpm {} art {} unique {}",
            s.kind,
            now.elapsed(),
            c.sets,
            c.tracks.len(),
            c.tracks.iter().filter(|t| t.has_audio).count(),
            c.collections.len(),
            c.collections.iter().filter(|g| !g.ids.is_empty()).count(),
            c.tracks.iter().filter(|t| t.bpm > 0).count(),
            c.tracks
                .iter()
                .take(50)
                .filter(|t| !t.art().is_empty())
                .count(),
            c.tracks
                .iter()
                .map(|t| &t.key)
                .collect::<std::collections::HashSet<_>>()
                .len()
        );
        assert!(c.tracks.iter().enumerate().all(|(i, t)| i == t.id));
        assert!(c
            .collections
            .iter()
            .all(|g| g.ids.iter().all(|&id| id < c.tracks.len())));
    }
    Ok(())
}
