//! Discord desktop IPC. A single worker owns the connection and consumes only the latest song.
use super::*;
use std::time::Duration;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use tokio::net::windows::named_pipe::{ClientOptions, NamedPipeClient};
use tokio::sync::watch;
use tokio::time::timeout;

const ID: &str = "1582385369331146915";
const WAIT: Duration = Duration::from_secs(3);

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Track {
    title: String,
    artist: String,
    set_id: i64,
    mode: String,
    start: u64,
    end: u64,
    english: bool,
}

fn field(s: &str, fallback: &str) -> String {
    let text = s.trim();
    if text.chars().count() < 2 {
        return format!("{fallback} · {text}")
            .trim_end_matches(" · ")
            .to_string();
    }
    let mut end = text.len().min(128);
    while !text.is_char_boundary(end) {
        end -= 1
    }
    text[..end].to_owned()
}

fn activity(t: Track) -> Value {
    let mut buttons = vec![];
    let mut a =
        json!({"type":2,"details":field(&t.title,"osu!"),"state":field(&t.artist,"Artist")});
    if t.end > t.start && t.start > 0 {
        a["timestamps"] = json!({"start":t.start,"end":t.end});
    }
    let mut image =
        "https://raw.githubusercontent.com/ransomewares/aoi/main/docs/images/icon.png".to_string();
    if t.set_id > 0 {
        image = format!(
            "https://assets.ppy.sh/beatmaps/{}/covers/cover.jpg",
            t.set_id
        );
        buttons.push(
            json!({"label":if t.english{"Open beatmap"}else{"Открыть карту"},
            "url":format!("https://osu.ppy.sh/beatmapsets/{}",t.set_id)}),
        );
    }
    a["assets"] = json!({"large_image":image,"large_text":field(&t.mode,"aoi")});
    buttons.push(json!({"label":if t.english{"Get aoi"}else{"Скачать aoi"},
        "url":"https://github.com/ransomewares/aoi/releases/latest"}));
    a["buttons"] = json!(buttons);
    a
}

type Channel = watch::Sender<Option<Value>>;
#[tauri::command]
pub fn discord(tx: tauri::State<'_, Channel>, track: Option<Track>) {
    tx.send_replace(track.map(activity));
}

async fn send<W: AsyncWrite + Unpin>(io: &mut W, op: u32, data: &Value) -> Result<()> {
    let bytes = serde_json::to_vec(data)?;
    let mut packet = Vec::with_capacity(bytes.len() + 8);
    packet.extend_from_slice(&op.to_le_bytes());
    packet.extend_from_slice(&(bytes.len() as u32).to_le_bytes());
    packet.extend_from_slice(&bytes);
    io.write_all(&packet).await?;
    Ok(())
}
async fn receive<S: AsyncRead + AsyncWrite + Unpin>(io: &mut S) -> Result<Value> {
    loop {
        let op = io.read_u32_le().await?;
        let size = io.read_u32_le().await? as usize;
        ensure!(size <= 128 * 1024, "IPC frame too large");
        let mut bytes = vec![0; size];
        io.read_exact(&mut bytes).await?;
        let data: Value = serde_json::from_slice(&bytes)?;
        match op {
            1 if data["evt"] != "ERROR" => return Ok(data),
            3 => send(io, 4, &data).await?,
            4 => continue,
            _ => bail!("Discord IPC error"),
        }
    }
}
async fn handshake<S: AsyncRead + AsyncWrite + Unpin>(io: &mut S) -> Result<()> {
    send(io, 0, &json!({"v":1,"client_id":ID})).await?;
    ensure!(receive(io).await?["evt"] == "READY", "Discord is not ready");
    Ok(())
}
async fn publish<S: AsyncRead + AsyncWrite + Unpin>(
    io: &mut S,
    song: Option<Value>,
    nonce: u64,
) -> Result<()> {
    let id = nonce.to_string();
    let payload =
        json!({"cmd":"SET_ACTIVITY","args":{"pid":std::process::id(),"activity":song},"nonce":id});
    send(io, 1, &payload).await?;
    loop {
        let reply = receive(io).await?;
        if reply["nonce"] == id {
            return Ok(());
        }
    }
}
async fn connect() -> Option<NamedPipeClient> {
    for i in 0..10 {
        let Ok(mut pipe) = ClientOptions::new().open(format!(r"\\.\pipe\discord-ipc-{i}")) else {
            continue;
        };
        if matches!(timeout(WAIT, handshake(&mut pipe)).await, Ok(Ok(()))) {
            return Some(pipe);
        }
    }
    None
}
pub fn init(app: &AppHandle) {
    let (tx, mut rx) = watch::channel(None);
    app.manage::<Channel>(tx);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut nonce = 0u64;
        let mut pipe = None;
        let mut last = None;
        let mut delay = Duration::ZERO;
        loop {
            if delay.is_zero() {
                if rx.changed().await.is_err() {
                    break;
                }
            } else if matches!(timeout(delay, rx.changed()).await, Ok(Err(_))) {
                break;
            }
            if rx.borrow().is_some() && pipe.is_none() && !cfg!(feature = "qa") {
                pipe = connect().await;
            }
            let song = rx.borrow_and_update().clone();
            let active = song.is_some();
            if let Some(io) = pipe.as_mut() {
                nonce += 1;
                if !matches!(timeout(WAIT, publish(io, song, nonce)).await, Ok(Ok(()))) {
                    pipe = None
                }
            }
            let status = if !active {
                "idle"
            } else if pipe.is_some() {
                "live"
            } else {
                "waiting"
            };
            if last != Some(status) {
                let _ = app.emit_to("main", "discord-status", status);
                last = Some(status)
            }
            if !active {
                pipe = None;
                delay = Duration::ZERO
            } else if pipe.is_none() {
                delay = Duration::from_secs(12)
            } else {
                delay = Duration::from_secs(60)
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn activity_only_links_known_hosts() {
        let t = Track {
            title: "夜".repeat(90),
            artist: "Someone".into(),
            set_id: 1234,
            mode: "Nightcore".into(),
            start: 100,
            end: 200,
            english: true,
        };
        let data = activity(t);
        assert!(data["details"].as_str().unwrap().len() <= 128);
        assert_eq!(
            data["buttons"][0]["url"],
            "https://osu.ppy.sh/beatmapsets/1234"
        );
        assert_eq!(data["timestamps"]["end"], 200);
        assert_eq!(data["type"], 2);
    }
    #[test]
    fn ipc_ready_ping_update_and_clear() {
        tauri::async_runtime::block_on(async {
            let (mut client, mut fake) = tokio::io::duplex(8192);
            send(&mut fake, 3, &json!({"check":1})).await.unwrap();
            send(&mut fake, 1, &json!({"evt":"READY"})).await.unwrap();
            handshake(&mut client).await.unwrap();
            assert_eq!(fake.read_u32_le().await.unwrap(), 0);
            let mut hello = vec![0; fake.read_u32_le().await.unwrap() as usize];
            fake.read_exact(&mut hello).await.unwrap();
            assert_eq!(
                serde_json::from_slice::<Value>(&hello).unwrap()["client_id"],
                ID
            );
            assert_eq!(fake.read_u32_le().await.unwrap(), 4);
            let mut pong = vec![0; fake.read_u32_le().await.unwrap() as usize];
            fake.read_exact(&mut pong).await.unwrap();
            for song in [Some(json!({"details":"Song"})), None] {
                send(&mut fake, 1, &json!({"nonce":"42"})).await.unwrap();
                publish(&mut client, song.clone(), 42).await.unwrap();
                let packet = receive(&mut fake).await.unwrap();
                assert_eq!(packet["cmd"], "SET_ACTIVITY");
                assert_eq!(packet["args"]["activity"], song.unwrap_or(Value::Null));
            }
        })
    }
}
