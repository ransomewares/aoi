//! Image decoding, MP3 tagging, Ogg/WAVE conversion and atomic export.
use super::*;
pub use crate::render::Mix;
use crate::render::Renderer;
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
pub(crate) fn probe(audio: &Path) -> Result<Box<dyn FormatReader>> {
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
pub fn waveform(audio: &Path, cancelled: impl Fn() -> bool) -> Result<Vec<u8>> {
    Ok(crate::analysis::analyze(audio, false, cancelled)?.bins)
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
/// Extract just the selected interval. Packet timestamps let us skip decoding
/// earlier minutes. Keep a little decoder lead-in for the MP3 bit reservoir.
pub fn clip(audio: &Path, start: f64, seconds: u32, mix: &Mix) -> Result<Vec<u8>> {
    ensure!(
        (5..=30).contains(&seconds) && (0.0..=86400.).contains(&start),
        "Clip range"
    );
    let mut stream = probe(audio)?;
    let track = stream.default_track().context("Audio")?;
    let id = track.id;
    let p = &track.codec_params;
    let mut decoder = symphonia::default::get_codecs().make(p, &Default::default())?;
    let rate = p.sample_rate.context("Sample rate")?;
    let channels = p.channels.context("Channels")?.count();
    ensure!((1..=2).contains(&channels), "Stereo or mono only");
    let mut render = Renderer::new(rate as i32, mix)?;
    let time = p.time_base.context("Time base")?;
    let first = (start * rate as f64).round() as u64;
    let end = first + (seconds as u64 * mix.speed as u64 * rate as u64) / 100;
    let mut samples = Vec::new();
    let mut buffer: Option<SampleBuffer<i16>> = None;
    loop {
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
        let convert = |ts| {
            let t = time.calc_time(ts);
            ((t.seconds as f64 + t.frac) * rate as f64).round() as u64
        };
        let pos = convert(packet.ts);
        if pos >= end {
            break;
        }
        if convert(packet.ts.saturating_add(packet.dur)).saturating_add(rate as u64) < first {
            continue;
        }
        let decoded = match decoder.decode(&packet) {
            Ok(audio) => audio,
            Err(symphonia::core::errors::Error::DecodeError(_)) if pos < first => continue,
            Err(e) => return Err(e.into()),
        };
        ensure!(
            decoded.spec().channels.count() == channels
                && decoded.spec().rate == rate
                && decoded.capacity() <= 1_048_576,
            "Audio format"
        );
        let lo = first.saturating_sub(pos) as usize;
        let hi = decoded.frames().min((end - pos) as usize);
        if lo >= hi {
            continue;
        }
        if buffer
            .as_ref()
            .is_none_or(|b| b.capacity() < decoded.capacity() * channels)
        {
            buffer = Some(SampleBuffer::<i16>::new(
                decoded.capacity() as u64,
                *decoded.spec(),
            ))
        }
        let pcm = buffer.as_mut().unwrap();
        pcm.copy_interleaved_ref(decoded);
        for slice in pcm.samples()[lo * channels..hi * channels].chunks(4096 * channels) {
            samples.extend_from_slice(render.process(slice, channels)?);
            ensure!(
                samples.len() <= (seconds as usize + 1) * render.rate as usize * 2,
                "Clip too large"
            );
        }
    }
    samples.extend_from_slice(render.process(&[], channels)?);
    let frames = seconds as usize * 48000;
    let step = render.rate as f64 / 48000.;
    ensure!(
        samples.len() / 2 >= ((frames - 12000) as f64 * step) as usize,
        "Clip exceeds song length"
    );
    let mut out = Vec::with_capacity(frames * 4);
    for i in 0..frames {
        let f = i as f64 * step;
        let frac = f.fract();
        let gain = (i as f64 / 720.).min(1.).min((frames - i) as f64 / 3840.);
        for ch in 0..2 {
            let j = f as usize * 2 + ch;
            let a = samples.get(j).copied().unwrap_or_default() as f64;
            let b = samples.get(j + 2).copied().unwrap_or_default() as f64;
            out.extend_from_slice(&(((a + (b - a) * frac) * gain) as i16).to_le_bytes())
        }
    }
    Ok(out)
}
static LAME: OnceLock<libloading::Library> = OnceLock::new();
fn transcode(
    audio: &Path,
    out: &mut impl Write,
    cancel: &AtomicBool,
    options: &mut Export,
) -> Result<()> {
    let mut stream = probe(audio)?;
    let track = stream.default_track().context("Нет аудиодорожки")?;
    let id = track.id;
    let p = &track.codec_params;
    let mut decoder = symphonia::default::get_codecs().make(p, &Default::default())?;
    let rate = p.sample_rate.context("Неизвестная частота")? as i32;
    let channels = p.channels.context("Нет каналов")?.count();
    let mut render = options
        .mix
        .map(|mix| Renderer::new(rate, mix))
        .transpose()?;
    let encoder_channels = if render.is_some() { 2 } else { channels };
    let bitrate = options.mix.map_or(320, |v| v.bitrate as i32);
    let input_rate = render.as_ref().map_or(rate, |r| r.rate);
    let estimate = p.n_frames.filter(|&n| n > 0);
    let size = fs::metadata(audio)?.len().max(1);
    let (mut frames, mut bytes_read, mut percent) = (0u64, 0u64, 0u8);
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
            (function!("set_in_samplerate", Ptr, i32))(handle, input_rate) == 0
                && (render.is_none()
                    || (function!("set_out_samplerate", Ptr, i32))(
                        handle,
                        if rate % 48000 == 0 { 48000 } else { 44100 }
                    ) == 0)
                && (function!("set_num_channels", Ptr, i32))(handle, encoder_channels as i32) == 0
                && (function!("set_brate", Ptr, i32))(handle, bitrate) == 0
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
        let mut encode = |pcm: &mut [i16]| -> Result<()> {
            for samples in pcm.chunks_mut(16384 * encoder_channels) {
                ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
                let n = if encoder_channels == 2 {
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
            Ok(())
        };
        let mut buffer: Option<SampleBuffer<i16>> = None;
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
            bytes_read += packet.data.len() as u64;
            frames += decoded.frames() as u64;
            ensure!(
                decoded.spec().channels.count() == channels,
                "Изменилось число каналов"
            );
            if buffer
                .as_ref()
                .is_none_or(|b| b.capacity() < decoded.capacity() * channels)
            {
                buffer = Some(SampleBuffer::<i16>::new(
                    decoded.capacity() as u64,
                    *decoded.spec(),
                ));
            }
            let pcm = buffer.as_mut().unwrap();
            pcm.copy_interleaved_ref(decoded);
            if let Some(renderer) = render.as_mut() {
                for samples in pcm.samples().chunks(4096 * channels) {
                    encode(renderer.process(samples, channels)?)?;
                }
                let part = estimate
                    .map_or(bytes_read * 100 / size, |n| frames * 100 / n)
                    .min(99) as u8;
                if part > percent {
                    (options.progress)(part);
                    percent = part;
                }
            } else {
                encode(pcm.samples_mut())?;
            }
        }
        ensure!(frames > 0, "Нет звука");
        if let Some(renderer) = render.as_mut() {
            encode(renderer.process(&[], channels)?)?
        }
        let n = flush(handle, bytes.as_mut_ptr(), bytes.len() as i32);
        ensure!(n >= 0, "Ошибка завершения MP3");
        out.write_all(&bytes[..n as usize])?;
    }
    Ok(())
}
fn copy_audio(src: &mut fs::File, dest: &mut fs::File, cancel: &AtomicBool) -> Result<()> {
    let mut buffer = vec![0u8; 128 * 1024];
    loop {
        ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
        let n = src.read(&mut buffer)?;
        if n == 0 {
            return Ok(());
        }
        dest.write_all(&buffer[..n])?;
    }
}
fn song(
    out: &mut fs::File,
    t: &Track,
    pic: Option<&Art>,
    options: &mut Export,
    cancel: &AtomicBool,
) -> Result<()> {
    ensure!(t.has_audio, "Нет аудиофайла.");
    let cover = options.cover;
    let mut file = fs::File::open(&t.audio)?;
    let mut signature = [0u8; 4];
    file.read_exact(&mut signature)?;
    file.rewind()?;
    ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
    let convert = &signature == b"OggS" || &signature == b"RIFF";
    let mut tag = Tag::new();
    if &signature[..3] == b"ID3" {
        let length = file.metadata()?.len();
        if Tag::skip(&mut file)? {
            let offset = file.stream_position()?;
            ensure!(offset < length, "Нет звука");
            if offset <= 16 * 1024 * 1024 {
                file.rewind()?;
                tag = Tag::read_from2(&mut file).unwrap_or_default();
                file.seek(std::io::SeekFrom::Start(offset))?;
            }
        } else {
            file.rewind()?
        }
    }
    let game = if t.key.starts_with("stable-") {
        CLASSIC
    } else {
        LAZER
    };
    if options.mix.is_some() {
        tag.set_title(format!("{} (aoi FX)", t.title));
        for id in ["TLEN", "TBPM", "TSSE", "RVA2", "SYLT", "ETCO"] {
            tag.remove(id);
        }
    } else {
        tag.set_title(&t.title);
    }
    tag.set_artist(&t.artist);
    tag.set_album_artist(&t.artist);
    tag.set_album(first(&[&t.source, game]));
    if t.bpm > 0 {
        let speed = options.mix.map_or(100, |m| m.speed as u32);
        tag.set_text("TBPM", ((t.bpm as u32 * speed + 50) / 100).to_string());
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
    // Write the final ID3 prefix first, then stream the audio once.
    ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
    tag.write_to(&mut *out, Version::Id3v23)?;
    drop(tag);
    if convert || options.mix.is_some() {
        let mut writer = std::io::BufWriter::with_capacity(128 * 1024, out);
        transcode(&t.audio, &mut writer, cancel, options)?;
        writer.flush()?;
    } else {
        copy_audio(&mut file, out, cancel)?;
    }
    Ok(())
}
fn render_banner(art: &Art, crop: &str, out: &mut fs::File, cancel: &AtomicBool) -> Result<()> {
    // The UI passes only the output size and normalized center/zoom, never a 4K bitmap.
    let (w, h, cx, cy, zoom): (u32, u32, f64, f64, f64) = serde_json::from_str(crop)?;
    ensure!(
        (64..=4096).contains(&w)
            && (64..=4096).contains(&h)
            && (0.0..=1.0).contains(&cx)
            && (0.0..=1.0).contains(&cy)
            && (1.0..=10.0).contains(&zoom),
        "Некорректный размер изображения"
    );
    let reader = image::ImageReader::open(&art.path)?.with_guessed_format()?;
    let (iw, ih) = reader.into_dimensions()?;
    ensure!(
        (1..=100_000_000).contains(&(iw as u64 * ih as u64)),
        "Некорректный размер изображения"
    );
    let scale = (w as f64 / iw as f64).max(h as f64 / ih as f64) * zoom;
    let sw = ((w as f64 / scale).round() as u32).clamp(1, iw);
    let sh = ((h as f64 / scale).round() as u32).clamp(1, ih);
    let left = ((cx * iw as f64 - sw as f64 / 2.).round() as u32).min(iw - sw);
    let top = ((cy * ih as f64 - sh as f64 / 2.).round() as u32).min(ih - sh);
    let source = image::ImageReader::open(&art.path)?
        .with_guessed_format()?
        .decode()?
        .into_rgb8();
    ensure!(
        source.dimensions() == (iw, ih) && !cancel.load(Ordering::Relaxed),
        "Отменено"
    );
    let view = image::imageops::crop_imm(&source, left, top, sw, sh);
    let scaled = image::imageops::resize(&*view, w, h, image::imageops::FilterType::CatmullRom);
    drop(source);
    ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
    let mut writer = std::io::BufWriter::new(out);
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut writer, 96).encode_image(&scaled)?;
    writer.flush()?;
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
    Export {
        mode,
        cover,
        banner,
        mix: None,
        progress: &mut |_| {},
    }
    .save(folder, t, pic, cancel)
}

pub struct Export<'a> {
    pub mode: &'a str,
    pub cover: &'a str,
    pub banner: &'a str,
    pub mix: Option<&'a Mix>,
    pub progress: &'a mut dyn FnMut(u8),
}
impl Export<'_> {
    pub fn save(
        mut self,
        folder: &Path,
        t: &Track,
        pic: usize,
        cancel: &AtomicBool,
    ) -> Result<String> {
        let mode = self.mode;
        if let Some(mix) = self.mix {
            ensure!(mode == "mp3", "Проверь настройки звука");
            mix.validate()?;
        }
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
        if self.mix.is_some() {
            stem += " (aoi FX)"
        }
        let mut tmp = tempfile::Builder::new().prefix(".aoi-").tempfile_in(&dir)?;
        let out = tmp.as_file_mut();
        match mode {
            "mp3" => song(out, t, art, &mut self, cancel)?,
            "bg" => {
                copy_audio(&mut fs::File::open(&art.unwrap().path)?, out, cancel)?;
            }
            _ => {
                render_banner(
                    art.context("У этой карты нет фона.")?,
                    self.banner,
                    out,
                    cancel,
                )?;
            }
        }
        out.flush()?;
        ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
        for i in 1..=10000 {
            ensure!(!cancel.load(Ordering::Relaxed), "Отменено");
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
}
