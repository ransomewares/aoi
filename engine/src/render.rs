//! Offline counterpart to the Web Audio graph. Process bounded chunks so a
//! several-hour song costs the same working memory as a short map.
use crate::stretch::Stretch;
use anyhow::{ensure, Result};
use std::f64::consts::PI;

#[derive(serde::Deserialize, Clone)]
pub struct Mix {
    pub bitrate: u16,
    pub speed: u16,
    pub lock: bool,
    pub pitch: f32,
    pub room: u8,
    pub echo: u8,
    pub pan: i16,
    pub width: u8,
    pub preamp: f32,
    pub curve: [f32; 10],
}

impl Mix {
    pub fn validate(&self) -> Result<()> {
        ensure!(
            matches!(self.bitrate, 128 | 192 | 256 | 320)
                && (50..=200).contains(&self.speed)
                && self.pitch.abs() <= 12.
                && self.room <= 80
                && self.echo <= 60
                && (-100..=100).contains(&self.pan)
                && self.width <= 180
                && (-12.0..=8.0).contains(&self.preamp)
                && self.curve.iter().all(|v| v.abs() <= 12.),
            "Проверь настройки звука"
        );
        Ok(())
    }
}

// Transposed direct form II. Use double precision for the low shelves.
struct Filter {
    b: [f64; 3],
    a: [f64; 2],
    z: [[f64; 2]; 2],
}
impl Filter {
    fn band(hz: f64, db: f32, rate: f64) -> Option<Self> {
        if db == 0. || hz >= rate / 2. {
            return None;
        }
        let a = 10f64.powf(db as f64 / 40.);
        let (sin, cos) = (2. * PI * hz / rate).sin_cos();
        let (b0, b1, b2, a0, a1, a2) = if hz == 31. || hz == 16000. {
            let sign = if hz == 31. { 1. } else { -1. };
            let c = cos * sign;
            let beta = (2. * a).sqrt() * sin;
            let (p, m) = (a + 1., a - 1.);
            (
                a * (p - m * c + beta),
                2. * a * sign * (m - p * c),
                a * (p - m * c - beta),
                p + m * c + beta,
                -2. * sign * (m + p * c),
                p + m * c - beta,
            )
        } else {
            let alpha = sin / (2. * 1.36);
            (
                1. + alpha * a,
                -2. * cos,
                1. - alpha * a,
                1. + alpha / a,
                -2. * cos,
                1. - alpha / a,
            )
        };
        Some(Self {
            b: [b0 / a0, b1 / a0, b2 / a0],
            a: [a1 / a0, a2 / a0],
            z: [[0.; 2]; 2],
        })
    }
    fn apply(&mut self, pair: &mut [f32; 2]) {
        for (sample, state) in pair.iter_mut().zip(&mut self.z) {
            let x = *sample as f64;
            let y = self.b[0] * x + state[0];
            state[0] = self.b[1] * x - self.a[0] * y + state[1];
            state[1] = self.b[2] * x - self.a[1] * y;
            *sample = y as f32;
        }
    }
}

struct Delay {
    buffer: Vec<[f32; 2]>,
    head: usize,
    feedback: f32,
}
impl Delay {
    fn new(frames: usize, feedback: f32) -> Self {
        Self {
            buffer: vec![[0.; 2]; frames],
            head: 0,
            feedback,
        }
    }
    fn tick(&mut self, dry: [f32; 2]) -> [f32; 2] {
        let old = self.buffer[self.head];
        self.buffer[self.head] = [
            dry[0] + old[0] * self.feedback,
            dry[1] + old[1] * self.feedback,
        ];
        self.head += 1;
        if self.head == self.buffer.len() {
            self.head = 0
        }
        old
    }
}

struct Spatial {
    filters: Vec<Filter>,
    gain: f32,
    width: f32,
    pan: f32,
    cross: f32,
    left: bool,
    echo: Option<Delay>,
    echo_gain: f32,
    room: Vec<Delay>,
    room_gain: f32,
    level: f32,
    release: f32,
}
impl Spatial {
    fn new(rate: i32, mix: &Mix) -> Self {
        let hz = [
            31., 62., 125., 250., 500., 1000., 2000., 4000., 8000., 16000.,
        ];
        let filters = hz
            .into_iter()
            .zip(mix.curve)
            .filter_map(|(f, db)| Filter::band(f, db, rate as f64))
            .collect();
        let rate = rate as f32;
        let (cross, pan) = (mix.pan.abs() as f32 * std::f32::consts::PI / 200.).sin_cos();
        let delay = |ms: f32| (rate * ms / 1000.).round() as usize;
        // Decorrelated feedback taps approximate the live random room impulse.
        let room = if mix.room == 0 {
            vec![]
        } else {
            [23.9, 29.7, 34.1, 37.9, 41.1, 43.7, 47.3, 53.1]
                .map(|ms| Delay::new(delay(ms), 10f32.powf(-3. * ms / 1800.)))
                .into()
        };
        Self {
            filters,
            gain: 10f32.powf(mix.preamp / 20.),
            width: mix.width as f32 / 100.,
            pan,
            cross,
            left: mix.pan < 0,
            echo: (mix.echo > 0).then(|| Delay::new(delay(285.), 0.29)),
            echo_gain: mix.echo as f32 / 100.,
            room,
            room_gain: mix.room as f32 / 600.,
            level: 1.,
            release: 1. - (-1. / (rate * 0.13)).exp(),
        }
    }
    fn sample(&mut self, mut pair: [f32; 2]) -> [i16; 2] {
        for x in &mut pair {
            *x *= self.gain
        }
        for filter in &mut self.filters {
            filter.apply(&mut pair)
        }
        let mid = (pair[0] + pair[1]) * 0.5;
        let side = (pair[0] - pair[1]) * 0.5 * self.width;
        let (l, r) = (mid + side, mid - side);
        let dry = if self.left {
            [l + r * self.cross, r * self.pan]
        } else {
            [l * self.pan, r + l * self.cross]
        };
        let mut wet = dry;
        if let Some(echo) = self.echo.as_mut() {
            let d = echo.tick(dry);
            for c in 0..2 {
                wet[c] += self.echo_gain * d[c]
            }
        }
        for (i, tap) in self.room.iter_mut().enumerate() {
            let d = tap.tick(dry);
            wet[0] += self.room_gain * if i & 1 == 0 { d[0] } else { -d[0] };
            wet[1] += self.room_gain * if i & 2 == 0 { d[1] } else { -d[1] };
        }
        // Link the limiter across channels, with a fast attack and a 130 ms release.
        self.level += (1. - self.level) * self.release;
        let peak = wet[0].abs().max(wet[1].abs());
        if peak * self.level > 0.89125 {
            self.level = 0.89125 / peak
        }
        wet.map(|s| (s * self.level * 32767.).round() as i16)
    }
}

pub struct Renderer {
    pub rate: i32,
    stretch: Option<Stretch>,
    spatial: Spatial,
    input: Vec<f32>,
    output: Vec<i16>,
}
impl Renderer {
    pub fn new(rate: i32, mix: &Mix) -> Result<Self> {
        mix.validate()?;
        ensure!(
            (8000..=192000).contains(&rate),
            "Неподдерживаемая частота звука"
        );
        // When pitch follows speed, let the encoder resample once. This keeps
        // transients intact for Nightcore and Daycore. Process EQ in listening time.
        let speed = if mix.lock { mix.speed } else { 100 };
        let stretch = if speed != 100 || mix.pitch != 0. {
            Some(Stretch::new(rate, speed, mix.pitch)?)
        } else {
            None
        };
        let rate = if mix.lock {
            rate
        } else {
            (rate * mix.speed as i32 + 50) / 100
        };
        Ok(Self {
            rate,
            stretch,
            spatial: Spatial::new(rate, mix),
            input: vec![],
            output: vec![],
        })
    }
    pub fn process(&mut self, samples: &[i16], channels: usize) -> Result<&mut [i16]> {
        self.input.clear();
        for frame in samples.chunks_exact(channels) {
            self.input.extend([
                frame[0] as f32 / 32768.,
                frame[channels - 1] as f32 / 32768.,
            ]);
        }
        let pcm = match &mut self.stretch {
            Some(s) if samples.is_empty() => s.finish()?,
            Some(s) => s.process(&self.input)?,
            None => &self.input,
        };
        self.output.clear();
        for pair in pcm.chunks_exact(2) {
            self.output.extend(self.spatial.sample([pair[0], pair[1]]));
        }
        Ok(&mut self.output)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn neutral() -> Mix {
        Mix {
            bitrate: 320,
            speed: 100,
            lock: true,
            pitch: 0.,
            room: 0,
            echo: 0,
            pan: 0,
            width: 100,
            preamp: 0.,
            curve: [0.; 10],
        }
    }

    #[test]
    fn stereo_and_feedback_are_continuous_across_packets() -> Result<()> {
        let mut mix = neutral();
        mix.pan = -100;
        mix.echo = 50;
        let mut r = Renderer::new(48000, &mix)?;
        assert_eq!(r.process(&[0, 10000], 2)?, [10000, 0]);
        for _ in 0..13 {
            let silent = r.process(&[0; 2048], 2)?;
            assert!(silent.iter().all(|x| *x == 0));
        }
        let rest = r.process(&[0; 1024], 2)?;
        assert_eq!(&rest[(13680 - 13 * 1024 - 1) * 2..][..2], &[5000, 0]);
        mix.pan = 0;
        mix.width = 0;
        let mut mono = Renderer::new(44100, &mix)?;
        assert_eq!(mono.process(&[10000, -10000], 2)?, [0, 0]);
        Ok(())
    }

    #[test]
    fn eq_has_expected_gain_and_limiter_prevents_wraparound() -> Result<()> {
        let mut mix = neutral();
        mix.curve[5] = 6.;
        let mut r = Renderer::new(48000, &mix)?;
        let wave: Vec<_> = (0..2400)
            .map(|i| ((i as f64 * PI / 24.).sin() * 4000.) as i16)
            .collect();
        let out = r.process(&wave, 1)?;
        let peak = out[2400..].iter().copied().max().unwrap();
        assert!((7900..=8100).contains(&peak));
        mix.preamp = 8.;
        mix.room = 80;
        let mut r = Renderer::new(48000, &mix)?;
        let out = r.process(&[i16::MAX; 4096], 1)?;
        assert!(out[0] > 29000 && out.iter().all(|&x| x.unsigned_abs() <= 29206));
        Ok(())
    }

    #[test]
    fn pitch_lock_compensates_latency_and_packet_rounding() -> Result<()> {
        for count in [1, 103, 337, 511] {
            let mut mix = neutral();
            mix.speed = 137;
            let mut r = Renderer::new(44100, &mix)?;
            let mut frames = 0;
            for block in (0..44100).step_by(count) {
                let samples = vec![42i16; count.min(44100 - block)];
                frames += r.process(&samples, 1)?.len() / 2;
            }
            frames += r.process(&[], 1)?.len() / 2;
            assert_eq!(frames, (44100 * 100 + 68) / 137)
        }
        Ok(())
    }
}
