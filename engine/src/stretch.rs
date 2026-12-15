//! Streaming time stretch with independent pitch. All sizes at the C++ boundary
//! are stereo frame counts. The processor borrows the slices for one call only.
use anyhow::{ensure, Context, Result};
use std::{ffi::c_void, ptr::NonNull};

extern "C" {
    fn aoi_stretch_new(rate: i32, pitch: f32, input: *mut i32, output: *mut i32) -> *mut c_void;
    fn aoi_stretch_process(
        p: *mut c_void,
        input: *const f32,
        count: i32,
        output: *mut f32,
        frames: i32,
    ) -> i32;
    fn aoi_stretch_free(p: *mut c_void);
}

pub struct Stretch {
    processor: NonNull<c_void>,
    speed: u64,
    consumed: u64,
    skip: usize,
    delay: usize,
    output: Vec<f32>,
}

impl Drop for Stretch {
    fn drop(&mut self) {
        unsafe { aoi_stretch_free(self.processor.as_ptr()) }
    }
}

impl Stretch {
    pub fn new(rate: i32, speed: u16, pitch: f32) -> Result<Self> {
        let (mut input, mut output) = (0, 0);
        let ptr = unsafe { aoi_stretch_new(rate, pitch, &mut input, &mut output) };
        let processor = NonNull::new(ptr).context("Не удалось запустить обработку звука")?;
        let delay = (input as usize * 100 + speed as usize / 2) / speed as usize + output as usize;
        Ok(Self {
            processor,
            speed: speed.into(),
            consumed: 0,
            skip: delay,
            delay,
            output: vec![],
        })
    }
    pub fn process(&mut self, input: &[f32]) -> Result<&[f32]> {
        // Round the absolute output clock, never individual decoder packets.
        let clock = |n: u64| (n * 100 + self.speed / 2) / self.speed;
        let prev = clock(self.consumed);
        self.consumed += input.len() as u64 / 2;
        self.run(input, (clock(self.consumed) - prev) as usize)
    }
    pub fn finish(&mut self) -> Result<&[f32]> {
        // Feed silence until the last real sample has left the look-ahead window.
        let padding = (self.delay * self.speed as usize).div_ceil(100);
        self.run(&vec![0.; padding * 2], self.delay)
    }
    fn run(&mut self, input: &[f32], frames: usize) -> Result<&[f32]> {
        ensure!(input.len() % 2 == 0 && input.len() <= 400_000 && frames <= 200_000);
        self.output.resize(frames * 2, 0.);
        let status = unsafe {
            aoi_stretch_process(
                self.processor.as_ptr(),
                input.as_ptr(),
                (input.len() / 2) as i32,
                self.output.as_mut_ptr(),
                frames as i32,
            )
        };
        ensure!(status == 0, "Ошибка обработки звука");
        let discard = self.skip.min(frames);
        self.skip -= discard;
        Ok(&self.output[discard * 2..])
    }
}
