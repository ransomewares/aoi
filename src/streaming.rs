//! Small seekable media responses, including Chromium's open-ended range requests.
use crate::library::Library;
use anyhow::{ensure, Context, Result};
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;
use tauri::http::{Request, Response};

const CHUNK: u64 = 512 * 1024;
#[derive(Clone)]
pub struct Audio {
    pub version: u32,
    pub id: usize,
    pub path: PathBuf,
    pub mime: &'static str,
}

fn interval(range: &str, len: u64) -> Option<(u64, u64)> {
    if len == 0 {
        return None;
    }
    let (a, b) = range.strip_prefix("bytes=")?.split_once('-')?;
    let (start, end) = if a.is_empty() {
        let n = b.parse::<u64>().ok()?;
        (len.saturating_sub(n), len - 1)
    } else {
        (
            a.parse::<u64>().ok()?,
            if b.is_empty() {
                len - 1
            } else {
                b.parse::<u64>().ok()?.min(len - 1)
            },
        )
    };
    (start <= end).then(|| (start, end.min(start.saturating_add(CHUNK - 1))))
}

pub fn respond(lib: &Library, req: &Request<Vec<u8>>) -> Result<Response<Vec<u8>>> {
    let res = Response::builder();
    let head = req.method() == "HEAD";
    let path = req.uri().path();
    if req.method() == "OPTIONS" {
        return Ok(res
            .status(204)
            .header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
            .header("Access-Control-Allow-Headers", "Range")
            .body(Vec::new())?);
    }
    ensure!(req.method() == "GET" || head, "GET");
    if let Some(key) = path.strip_prefix("/audio/") {
        let (version, id) = key.split_once('/').context("track")?;
        let (id, deck) = id.split_once('/').unwrap_or((id, "0"));
        let audio = lib.audio(version.parse()?, id.parse()?, deck.parse()?)?;
        let mut file = std::fs::File::open(audio.path)?;
        let len = file.metadata()?.len();
        let res = res
            .header("Content-Type", audio.mime)
            .header("Accept-Ranges", "bytes")
            .header(
                "Access-Control-Expose-Headers",
                "Content-Length, Content-Range, Accept-Ranges",
            );
        if head {
            return Ok(res.header("Content-Length", len).body(Vec::new())?);
        }
        let input = req.headers().get("range").and_then(|v| v.to_str().ok());
        let Some((start, end)) = interval(input.unwrap_or("bytes=0-"), len) else {
            return Ok(res
                .status(416)
                .header("Content-Range", format!("bytes */{len}"))
                .body(Vec::new())?);
        };
        let res = if input.is_some() || len > CHUNK {
            res.status(206)
                .header("Content-Range", format!("bytes {start}-{end}/{len}"))
        } else {
            res
        };
        file.seek(SeekFrom::Start(start))?;
        let mut bytes = vec![0; (end - start + 1) as usize];
        file.read_exact(&mut bytes)?;
        return Ok(res.header("Content-Length", bytes.len()).body(bytes)?);
    }
    let (mime, bytes) = lib.resource(path)?;
    Ok(res.header("Content-Type", mime).body(bytes)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bounded_audio() {
        assert_eq!(interval("bytes=0-", 512_000_000), Some((0, CHUNK - 1)));
        assert_eq!(interval("bytes=650000-", 650010), Some((650000, 650009)));
        assert_eq!(interval("bytes=400-999", 512), Some((400, 511)));
        assert_eq!(interval("bytes=0-0", 90), Some((0, 0)));
        assert_eq!(interval("bytes=-24", 90), Some((66, 89)));
        for s in ["bytes=1-0", "bytes=-0", "bytes=90-", "bytes=1-2,3-4", "a"] {
            assert!(interval(s, 90).is_none());
        }
        assert!(interval("bytes=0-", 0).is_none());
    }
}
