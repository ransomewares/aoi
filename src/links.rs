// Only the installer registers aoi://. No shell dispatch or file paths.
pub fn incoming(args: Vec<String>) -> Option<String> {
    let url = args.get(1)?;
    (args.len() == 2
        && url.len() <= 512
        && (url.starts_with("aoi://song/") || url.starts_with("aoi://room/"))
        && url
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b":/?&=.,%_-".contains(&b)))
    .then(|| url.clone())
}

#[tauri::command]
pub fn launch_link() -> Option<String> {
    static TAKEN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
    if TAKEN.swap(true, std::sync::atomic::Ordering::Relaxed) {
        return None;
    }
    incoming(std::env::args().collect())
}

#[test]
fn accepts_only_a_single_app_uri() {
    let args = |s: &str| vec![String::from("aoi.exe"), s.to_owned()];
    assert!(incoming(args("aoi://song/123?t=42&fx=2")).is_some());
    for bad in [
        "https://example.com",
        "aoi://file/abc",
        "aoi://song/1\" --arg",
        "aoi://song/1\\path",
    ] {
        assert!(incoming(args(bad)).is_none());
    }
}
