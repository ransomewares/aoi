//! Image decoding, MP3 tagging, Ogg/WAVE conversion and atomic export.
use super::*;
use base64::Engine;
use id3::{
    frame::{Comment, Picture, PictureType},
    Tag, TagLike, Version,
};
use std::io::{Read, Seek, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use symphonia::core::{
    audio::SampleBuffer,
    formats::{FormatOptions, FormatReader},
    io::MediaSourceStream,
    probe::Hint,
};
pub fn jpeg(path: &Path, width: u32, height: u32, fill: bool, quality: u8) -> Result<Vec<u8>> {
    ensure!(width > 0 && height > 0, "Некорректный размер изображения");
    let reader = image::ImageReader::open(path)?.with_guessed_format()?;
    let (w, h) = reader.into_dimensions()?;
    ensure!(
        (1..=100_000_000).contains(&(w as u64 * h as u64)),
        "Некорректный размер изображения"
    );
    let img = image::ImageReader::open(path)?
        .with_guessed_format()?
        .decode()?;
    let filter = if quality >= 90 {
        image::imageops::FilterType::CatmullRom
    } else {
        image::imageops::FilterType::Triangle
    };
    let img = if fill && quality < 90 && w >= width && h >= height {
        // Restrict work to the visible crop. No full-size intermediate image for the grid.
        let rgb = img.into_rgb8();
        let cw = ((h as u64 * width as u64) / height as u64).clamp(1, w as u64) as u32;
        let ch = ((w as u64 * height as u64) / width as u64).clamp(1, h as u64) as u32;
        let view = image::imageops::crop_imm(&rgb, (w - cw) / 2, (h - ch) / 2, cw, ch);
        image::DynamicImage::ImageRgb8(image::imageops::thumbnail(&*view, width, height))
    } else if fill {
        let side = width.min(w).min(h);
        let (x, y) = if width == height {
            (side, side)
        } else {
            (width, height)
        };
        img.resize_to_fill(x, y, filter)
    } else if w > width || h > height {
        img.resize(width, height, filter)
    } else {
        img
    };
    let mut result = vec![];
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut result, quality)
        .encode_image(&img.into_rgb8())?;
    Ok(result)
}
fn probe(audio: &Path) -> Result<Box<dyn FormatReader>> {
    let stream = MediaSourceStream::new(Box::new(fs::File::open(audio)?), Default::default());
    let opts = FormatOptions {
        enable_gapless: true,
        ..Default::default()
    };
    Ok(symphonia::default::get_probe()
        .format(&Hint::new(), stream, &opts, &Default::default())?
        .format)
}
pub fn duration(audio: &Path) -> Result<f64> {
    let file = probe(audio)?;
    let p = &file.default_track().context("Нет звука")?.codec_params;
    let t = p
        .time_base
        .context("Нет времени")?
        .calc_time(p.n_frames.context("Нет данных")?);
    Ok(t.seconds as f64 + t.frac)
}
/// Decode a single packet at a time. Keep just one energy value per 2048 frames.
pub fn waveform(audio: &Path, cancelled: impl Fn() -> bool) -> Result<Vec<u8>> {
    let mut stream = probe(audio)?;
    let track = stream.default_track().context("Нет аудиодорожки")?;
    let id = track.id;
    let mut decoder =
        symphonia::default::get_codecs().make(&track.codec_params, &Default::default())?;
    let mut blocks = Vec::<f32>::new();
    let mut buffer: Option<SampleBuffer<f32>> = None;
    let (mut sum, mut count) = (0.0f32, 0usize);
    loop {
        ensure!(!cancelled() && blocks.len() < 96_000, "Отменено");
        let packet = match stream.next_packet() {
            Ok(p) => p,
            Err(symphonia::core::errors::Error::IoError(e))
                if e.kind() == std::io::ErrorKind::UnexpectedEof =>
            {
                break
            }
            Err(e) => return Err(e.into()),
        };
        if packet.track_id() != id {
            continue;
        }
        let decoded = match decoder.decode(&packet) {
            Ok(v) => v,
            Err(symphonia::core::errors::Error::DecodeError(_)) => continue,
            Err(e) => return Err(e.into()),
        };
        let n = decoded.spec().channels.count();
        ensure!((1..=8).contains(&n), "Нет каналов");
        if buffer
            .as_ref()
            .is_none_or(|b| b.capacity() < decoded.capacity() * n)
        {
            buffer = Some(SampleBuffer::<f32>::new(
                decoded.capacity() as u64,
                *decoded.spec(),
            ));
        }
        let pcm = buffer.as_mut().unwrap();
        pcm.copy_interleaved_ref(decoded);
        for sample in pcm.samples().iter().step_by(4 * n) {
            sum += sample * sample;
            count += 1;
            if count == 512 {
                blocks.push(sum);
                count = 0;
                sum = 0.;
            }
        }
    }
    if count > 0 {
        blocks.push(sum);
    }
    ensure!(!blocks.is_empty(), "Нет звука");
    let mut bins = [0.0f32; 850];
    for (i, b) in bins.iter_mut().enumerate() {
        let start = i * blocks.len() / 850;
        let end = ((i + 1) * blocks.len()).div_ceil(850);
        *b = blocks[start..end].iter().sum::<f32>() / (end - start) as f32;
    }
    let max = bins.iter().copied().fold(0.00001, f32::max);
    Ok(bins.map(|x| (255. * (x / max).powf(0.6)) as u8).to_vec())
}
type Ptr = *mut std::ffi::c_void;
struct Lame {
    handle: Ptr,
    close: unsafe extern "C" fn(Ptr) -> i32,
}
impl Drop for Lame {
    fn drop(&mut self) {
        unsafe {
            (self.close)(self.handle);
        }
    }
}
static LAME: OnceLock<libloading::Library> = OnceLock::new();
fn transcode(audio: &Path, out: &mut fs::File, cancel: &AtomicBool) -> Result<()> {
    let mut stream = probe(audio)?;
    let track = stream.default_track().context("Нет аудиодорожки")?;
    let id = track.id;
    let p = &track.codec_params;
    let mut decoder = symphonia::default::get_codecs().make(p, &Default::default())?;
    let rate = p.sample_rate.context("Неизвестная частота")? as i32;
    let channels = p.channels.context("Нет каналов")?.count();
    ensure!(
        channels == 1 || channels == 2,
        "Поддерживаются моно и стерео"
    );
    if LAME.get().is_none() {
        let _ = LAME.set(native("lame", include_bytes!("../../native/lame.dll"))?);
    }
    let lib = LAME.get().unwrap();
    macro_rules! function{($name:literal,$($arg:ty),*)=>{*lib.get::<unsafe extern "C" fn($($arg),*)->i32>(concat!("lame_",$name,"\0").as_bytes())?}}
    unsafe {
        let close = function!("close", Ptr);
        let handle = lib.get::<unsafe extern "C" fn() -> Ptr>(b"lame_init\0")?();
        ensure!(!handle.is_null(), "LAME не запущен");
        let _lame = Lame { handle, close };
        ensure!(
            (function!("set_in_samplerate", Ptr, i32))(handle, rate) == 0
                && (function!("set_num_channels", Ptr, i32))(handle, channels as i32) == 0
                && (function!("set_brate", Ptr, i32))(handle, 320) == 0
                && (function!("set_bWriteVbrTag", Ptr, i32))(handle, 0) == 0
                && (function!("init_params", Ptr))(handle) == 0,
            "Неподдерживаемый формат звука"
        );
        let stereo = function!(
            "encode_buffer_interleaved",
            Ptr,
            *mut i16,
            i32,
            *mut u8,
            i32
        );
        let mono = function!(
            "encode_buffer",
            Ptr,
            *const i16,
            *const i16,
            i32,
            *mut u8,
            i32
        );
        let flush = function!("encode_flush", Ptr, *mut u8, i32);
        let mut bytes = vec![0u8; 65536];
        loop {
            ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
            let packet = match stream.next_packet() {
                Ok(p) => p,
                Err(symphonia::core::errors::Error::IoError(e))
                    if e.kind() == std::io::ErrorKind::UnexpectedEof =>
                {
                    break
                }
                Err(e) => return Err(e.into()),
            };
            if packet.track_id() != id {
                continue;
            }
            let decoded = decoder.decode(&packet)?;
            ensure!(
                decoded.spec().channels.count() == channels,
                "Изменилось число каналов"
            );
            let mut pcm = SampleBuffer::<i16>::new(decoded.capacity() as u64, *decoded.spec());
            pcm.copy_interleaved_ref(decoded);
            for samples in pcm.samples_mut().chunks_mut(16384 * channels) {
                let n = if channels == 2 {
                    stereo(
                        handle,
                        samples.as_mut_ptr(),
                        (samples.len() / 2) as i32,
                        bytes.as_mut_ptr(),
                        bytes.len() as i32,
                    )
                } else {
                    mono(
                        handle,
                        samples.as_ptr(),
                        samples.as_ptr(),
                        samples.len() as i32,
                        bytes.as_mut_ptr(),
                        bytes.len() as i32,
                    )
                };
                ensure!(n >= 0, "Ошибка кодирования в MP3");
                out.write_all(&bytes[..n as usize])?;
            }
        }
        let n = flush(handle, bytes.as_mut_ptr(), bytes.len() as i32);
        ensure!(n >= 0, "Ошибка завершения MP3");
        out.write_all(&bytes[..n as usize])?;
    }
    Ok(())
}
fn song(
    out: &mut fs::File,
    t: &Track,
    pic: Option<&Art>,
    cover: &str,
    cancel: &AtomicBool,
) -> Result<()> {
    ensure!(t.has_audio, "Нет аудиофайла.");
    let mut file = fs::File::open(&t.audio)?;
    let mut signature = [0u8; 4];
    file.read_exact(&mut signature)?;
    file.rewind()?;
    if &signature == b"OggS" || &signature == b"RIFF" {
        transcode(&t.audio, out, cancel)?
    } else {
        std::io::copy(&mut file, out)?;
    }
    ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
    out.rewind()?;
    let mut tag = Tag::read_from2(&mut *out).unwrap_or_default();
    let game = if t.key.starts_with("stable-") {
        CLASSIC
    } else {
        LAZER
    };
    tag.set_title(&t.title);
    tag.set_artist(&t.artist);
    tag.set_album_artist(&t.artist);
    tag.set_album(first(&[&t.source, game]));
    if t.bpm > 0 {
        tag.set_text("TBPM", t.bpm.to_string());
    }
    let mut note = format!("{game} • {}", t.mapper);
    if t.set_id > 0 {
        note += &format!(" • https://osu.ppy.sh/beatmapsets/{}", t.set_id);
    }
    tag.add_frame(Comment {
        lang: "eng".into(),
        description: "aoi".into(),
        text: note,
    });
    if cover == "none" || pic.is_some() {
        tag.remove_all_pictures();
    }
    if let Some(art) = pic.filter(|_| cover != "none") {
        let square = cover == "square";
        let n = if square { 1000 } else { 1600 };
        tag.add_frame(Picture {
            mime_type: "image/jpeg".into(),
            picture_type: PictureType::CoverFront,
            description: "Cover".into(),
            data: jpeg(&art.path, n, n, square, 93)?,
        });
    }
    out.rewind()?;
    tag.write_to_file(out, Version::Id3v23)?;
    Ok(())
}
pub fn check_folder(folder: &Path, source: &Source) -> Result<()> {
    ensure!(folder.is_absolute(), "Выбери папку сохранения");
    let norm = |p: &Path| {
        PathBuf::from(
            fs::canonicalize(p)
                .unwrap_or_else(|_| p.to_owned())
                .to_string_lossy()
                .to_lowercase(),
        )
    };
    let dest = norm(folder);
    for p in [
        Some(&source.root),
        source.songs.as_ref(),
        Some(&default_lazer()),
    ]
    .into_iter()
    .flatten()
    {
        ensure!(
            !dest.starts_with(norm(p)),
            "Выбери папку сохранения за пределами osu!."
        );
    }
    Ok(())
}
pub fn save(
    folder: &Path,
    t: &Track,
    pic: usize,
    mode: &str,
    cover: &str,
    banner: &str,
    cancel: &AtomicBool,
) -> Result<String> {
    let art = t.art().get(pic);
    let (dir, extension) = match mode {
        "mp3" => ("MP3", "mp3"),
        "bg" => ("Фоны", art.context("У этой карты нет фона.")?.ext.as_str()),
        "banner" => ("Баннеры", "jpg"),
        _ => bail!("Неизвестный формат"),
    };
    let dir = folder.join(dir);
    fs::create_dir_all(&dir)?;
    ensure!(
        !dir.symlink_metadata()?.file_type().is_symlink(),
        "Выбери другую папку"
    );
    let name = format!("{} - {}", t.artist, t.title)
        .replace(|c: char| c.is_control() || "\\/:*?\"<>|".contains(c), " ");
    let mut stem = name
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(122)
        .collect::<String>()
        .trim_end_matches([' ', '.'])
        .to_owned();
    if mode == "bg" && t.art().len() > 1 {
        stem += &format!(" — {}", pic + 1)
    }
    let mut tmp = tempfile::Builder::new().prefix(".aoi-").tempfile_in(&dir)?;
    let out = tmp.as_file_mut();
    match mode {
        "mp3" => song(out, t, art, cover, cancel)?,
        "bg" => {
            std::io::copy(&mut fs::File::open(&art.unwrap().path)?, out)?;
        }
        _ => {
            ensure!(banner.len() < 48_000_000, "Слишком большой баннер");
            let data = base64::engine::general_purpose::STANDARD.decode(banner)?;
            ensure!(
                data.starts_with(&[255, 216]) && data.ends_with(&[255, 217]) && data.len() > 32,
                "Не удалось подготовить баннер."
            );
            out.write_all(&data)?;
        }
    }
    out.flush()?;
    ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
    for i in 1..=10000 {
        let name = if i == 1 {
            format!("{stem}.{extension}")
        } else {
            format!("{stem} ({i}).{extension}")
        };
        match tmp.persist_noclobber(dir.join(&name)) {
            Ok(_) => return Ok(name),
            Err(e) if e.error.kind() == std::io::ErrorKind::AlreadyExists => tmp = e.file,
            Err(e) => return Err(e.error.into()),
        }
    }
    bail!("Слишком много одноимённых файлов")
}
