//! Streaming analysis used by the waveform and playback controls.
//! Levels are gated, channel-averaged RMS in dBFS, not a LUFS measurement.
use anyhow::{ensure, Context, Result};
use serde::Serialize;
use std::path::Path;
use symphonia::core::audio::SampleBuffer;

#[derive(Serialize)]
pub struct Analysis {
    pub bins: Vec<u8>,
    pub start: f64,
    pub tail: f64,
    pub gain: f64,
}

const QUIET: f32 = 1e-6; // -60 dBFS
const PERIOD: f64 = 0.02;
const LIMIT: usize = 360_000;

fn lead(blocks: usize) -> f64 {
    // Preserve a small breath before an attack or after a decay.
    if blocks < 35 {
        0.
    } else {
        (blocks - 6) as f64 * PERIOD
    }
}

fn summarize(blocks: &[f32]) -> Result<Analysis> {
    ensure!(!blocks.is_empty(), "Нет звука");
    let mut bins = Vec::with_capacity(850);
    for i in 0..850 {
        let start = i * blocks.len() / 850;
        let end = ((i + 1) * blocks.len()).div_ceil(850);
        let chunk = &blocks[start..end];
        bins.push(chunk.iter().sum::<f32>() / chunk.len() as f32);
    }
    let peak = bins.iter().copied().fold(1e-12f32, f32::max);
    let bins = bins
        .into_iter()
        .map(|x| (255. * (x / peak).powf(0.6)) as u8)
        .collect();
    let mut result = Analysis {
        bins,
        start: 0.,
        tail: 0.,
        gain: 0.,
    };
    let Some(first) = blocks.iter().position(|&x| x > QUIET) else {
        return Ok(result);
    };
    let last = blocks.iter().rposition(|&x| x > QUIET).unwrap();
    if last - first < 15 {
        return Ok(result);
    }
    result.start = lead(first);
    result.tail = lead(blocks.len() - last - 1);
    // Drop silence, then gate a second time relative to the track itself.
    let mean = |floor: f32| {
        let mut sum = 0f64;
        let mut n = 0usize;
        for &v in blocks.iter().filter(|&&v| v > floor) {
            sum += v as f64;
            n += 1;
        }
        sum / n.max(1) as f64
    };
    let power = mean(QUIET.max(mean(QUIET) as f32 * 0.1));
    if power > 0. {
        result.gain = (-17. - 10. * power.log10()).clamp(-12., 8.);
    }
    Ok(result)
}

pub fn analyze(audio: &Path, intro_only: bool, cancelled: impl Fn() -> bool) -> Result<Analysis> {
    let mut stream = super::media::probe(audio)?;
    let track = stream.default_track().context("Нет аудиодорожки")?;
    let id = track.id;
    let mut decoder =
        symphonia::default::get_codecs().make(&track.codec_params, &Default::default())?;
    let rate = track
        .codec_params
        .sample_rate
        .context("Неизвестная частота")? as usize;
    ensure!(
        (8000..=192000).contains(&rate),
        "Неподдерживаемая частота звука"
    );
    let mut blocks = Vec::new();
    let mut buffer: Option<SampleBuffer<f32>> = None;
    let (mut sum, mut count, mut frames) = (0f32, 0usize, 0usize);
    loop {
        ensure!(!cancelled() && blocks.len() < LIMIT, "Отменено");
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
        let channels = decoded.spec().channels.count();
        ensure!(
            (1..=8).contains(&channels) && decoded.spec().rate as usize == rate,
            "Нет каналов"
        );
        if buffer
            .as_ref()
            .is_none_or(|b| b.capacity() < decoded.capacity() * channels)
        {
            buffer = Some(SampleBuffer::<f32>::new(
                decoded.capacity() as u64,
                *decoded.spec(),
            ));
        }
        let pcm = buffer.as_mut().unwrap();
        pcm.copy_interleaved_ref(decoded);
        for frame in pcm.samples().chunks_exact(channels) {
            for s in frame {
                sum += s * s;
            }
            count += channels;
            frames += 1;
            if frames * 50 >= (blocks.len() + 1) * rate {
                let energy = sum / count as f32;
                if intro_only && (energy > QUIET || blocks.len() >= 1500) {
                    return Ok(Analysis {
                        bins: vec![],
                        start: if energy > QUIET {
                            lead(blocks.len())
                        } else {
                            0.
                        },
                        tail: 0.,
                        gain: 0.,
                    });
                }
                blocks.push(energy);
                count = 0;
                sum = 0.;
            }
        }
    }
    if count > 0 {
        blocks.push(sum / count as f32)
    }
    summarize(&blocks)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stereo_intro_and_tail_survive_packet_boundaries() -> Result<()> {
        // Two tones in the right channel only. A silent interval in the middle
        // must not change the detected leading or trailing padding.
        let rate = 44100u32;
        let length = rate * 10 * 4;
        let mut wav = b"RIFF".to_vec();
        wav.extend((36 + length).to_le_bytes());
        wav.extend(b"WAVEfmt ");
        for field in [16u32, 131073, rate, rate * 4, 1048580] {
            wav.extend(field.to_le_bytes());
        }
        wav.extend(b"data");
        wav.extend(length.to_le_bytes());
        for frame in 0..rate * 10 {
            let right = if matches!(frame / rate, 2 | 3 | 6 | 7) {
                (20000. * (frame as f64 * 440. * std::f64::consts::TAU / rate as f64).sin()) as i16
            } else {
                0
            };
            wav.extend([0, 0]);
            wav.extend(right.to_le_bytes());
        }
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("test.wav");
        std::fs::write(&path, wav)?;
        let intro = analyze(&path, true, || false)?;
        let full = analyze(&path, false, || false)?;
        assert!(intro.bins.is_empty());
        assert!((intro.start - 1.88).abs() < 0.001 && (intro.start - full.start).abs() < 0.001);
        assert!((full.tail - 1.88).abs() < 0.001 && full.gain < 0.);
        assert!(full.bins[250] > 200 && full.bins[425] == 0 && full.bins[600] > 200);
        assert!(analyze(&path, false, || true).is_err());
        Ok(())
    }
    #[test]
    fn gate_and_margins() -> Result<()> {
        let mut samples = vec![0.; 100];
        samples.extend([0.01; 200]);
        samples.extend([0.; 50]);
        let a = summarize(&samples)?;
        assert_eq!(a.bins.len(), 850);
        assert!((a.start - 1.88).abs() < 0.001 && (a.tail - 0.88).abs() < 0.001);
        assert!((a.gain - 3.).abs() < 0.001);
        assert_eq!(summarize(&[1.; 500])?.gain, -12.);
        assert_eq!(summarize(&[0.00001; 100])?.gain, 8.);
        let silent = summarize(&[0.; 500])?;
        assert_eq!((silent.start, silent.tail, silent.gain), (0., 0., 0.));
        samples[25] = 0.000002;
        assert_eq!(summarize(&samples)?.start, 0.);
        Ok(())
    }
}
