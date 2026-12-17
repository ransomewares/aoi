<p align="center">
  <img src="docs/images/cover-en.png" width="100%" alt="aoi · Music from your osu! beatmaps">
</p>

<p align="center">
  <a href="https://github.com/ransomewares/aoi/releases/latest/download/aoi-setup.exe"><img src="docs/images/get-en.png" height="46" alt="Download aoi for Windows x64"></a>
  &nbsp;
  <a href="https://github.com/ransomewares/aoi/releases/latest"><img src="docs/images/updates-en.png" height="46" alt="Latest release notes"></a>
</p>

<p align="center">
  <a href="https://ransomewares.github.io/aoi/en/">aoi website</a> &nbsp;·&nbsp; <b>English</b> &nbsp;·&nbsp; <a href="README.md">Русский</a> &nbsp;·&nbsp; <a href="CHANGELOG.md">Changelog</a> &nbsp;·&nbsp; <a href="https://github.com/ransomewares/aoi/releases">All releases</a>
</p>

**aoi** turns the beatmaps you already have in **osu!lazer** or **osu!stable** into a music library. Pick your osu! folder, open a collection and hit Space. Playback works offline, without an account or a second copy of your songs.

![The aoi library with a panoramic cover, beatmap search and waveform seeking](docs/images/library-en.png)

## aoi 4.3.1 · Kotoba

[**Install aoi**](https://github.com/ransomewares/aoi/releases/latest/download/aoi-setup.exe) &nbsp; · &nbsp; [**Get the portable aoi.exe**](https://github.com/ransomewares/aoi/releases/latest/download/aoi.exe)

Press <kbd>L</kbd> for **lyrics**. Enable Quick search to look up the current song and prepare the next two in your queue. LRCLIB receives their titles and artists. Your audio stays on your PC. Click a line to jump back, or press <kbd>F11</kbd> to sing along over beatmap art.

Open an Enhanced LRC or TTML file for existing word timings. For line-synced lyrics, try **Sync words**. The optional Whisper Base download is about 235 MB. Analysis runs locally on one CPU thread, saves the result and exits. Uncertain lines keep their line timing. Right-click a line and tap <kbd>Space</kbd> as each word starts to correct it.

Press <kbd>M</kbd> when the drop hits. Click its star above the waveform to jump back, or open ✦ next to the song title.

| Moments | Clips | Together |
| --- | --- | --- |
| Set a custom start or share a link with the exact position and effects. | Turn 5–30 seconds of music and beatmap art into a local video. | Invite friends, request songs and pass control to another listener. |

Use <kbd>Shift</kbd> + <kbd>M</kbd> to mute. Press <kbd>F11</kbd> for a scene that reacts to the music. Setup registers aoi links in Windows. Portable users can paste an invitation or a song link under **Moments → Open link**.

## First listen

1. Run **aoi-setup.exe** and choose a folder, or open **aoi.exe** directly for the portable version. The player uses Microsoft Edge WebView2.
2. Choose a detected library or browse to your own. For **lazer**, select the storage folder with `client.realm` and `files`. For **stable**, select the game folder or `Songs`.
3. Press <kbd>Ctrl</kbd> + <kbd>K</kbd> to search by title, artist, mapper or beatmap ID. Your osu! collections appear under **Collections**.

With fewer than four local matches, aoi suggests up to eight other beatmapsets from osu!. Select a suggestion to open its page in your browser. To keep all search text on your computer, turn off **Settings → General → Suggestions from osu!**.

> Just installed new maps? aoi watches your library for changes. Press <kbd>F5</kbd> for an immediate refresh.

## From beatmap art to vinyl

aoi can open with your favorite beatmap background. Choose **Appearance → Intro → Track art** or pick an image from your computer. Watch the scan progress as your library loads. Click the preview to see the intro in full.

![The rose intro with library scan progress](docs/images/intro-en.png)

Click the icon next to **aoi**. Choose **Wide** to blend the artwork into the player, **Fit** to keep the whole picture, or **Square** for a centered crop. **Vinyl** puts the artwork on both the jacket and the record label.

Drag the cover to adjust the crop. The player remembers it for that background. Press <kbd>F11</kbd> and click the record in the top right to switch to the vinyl stage.

![The player in Iris with vinyl artwork, the upcoming queue and a waveform](docs/images/player-en.png)

| Make it yours | Shape the sound |
| :--- | :--- |
| [![Themes and cover styles](docs/images/themes-en.png)](docs/images/themes-en.png) | [![Ten-band equalizer](docs/images/equalizer-en.png)](docs/images/equalizer-en.png) |
| Pick from nine themes including Miku, Teto and New Year. Match the accent to the cover or turn off animations. | Try Nightcore, Daybreak, Speed Up or five other presets. Adjust pitch and tempo independently, add echo and save your own EQ curve. |

## While the music plays

- **Queue a song from search.** Paste a beatmap link, choose a result with the arrow keys and press <kbd>Shift</kbd> + <kbd>Enter</kbd> to play it next. Use <kbd>Ctrl</kbd> + <kbd>L</kbd> to find the current track again.
- **Save your queue** as a playlist. Drag tracks by the handle on the left. If you clear the queue by accident, click **Undo**.
- **Fine-tune playback** in **Settings → Sound**. Choose smart shuffle, volume normalization, silence trimming and up to 12 seconds of crossfade.
- **Find aoi Wrapped** in Playlists. View listening time for the last week, 30 days, this year or all time. Save a PNG of your top songs or artists. Stats stay on your device.

- **Go full screen.** Press <kbd>F11</kbd> for immersive mode. Move the pointer to bring the controls back and press <kbd>Esc</kbd> to leave.
- **Share a track.** Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> for a snapshot of the current song, or right-click any track. Copy a card or save it as a PNG in four aspect ratios.
- **Remember a sound.** Enable **Save sound for this track** in Effects. The next song keeps your usual settings.
- **Discord Rich Presence** is optional. Enable it in **Settings → Discord** to share the song, artist, time and beatmap link through the desktop Discord client. Pausing clears your status.
- **Save another track.** Right-click a song and choose **Download**. Playback continues. Embed a square cover or the full background in your MP3.
- **Make your own version.** Choose **Download → With effects** to save a separate MP3 using your sound settings or a preset. Pick a bitrate from 128 to 320 kbps. Original sound remains the default.
- **Make a banner.** Save the original background or crop a section in the editor and export it as a JPEG up to 4096 × 4096 pixels.
- **Loop your favorite part.** Set the start and end with <kbd>[</kbd> and <kbd>]</kbd>. Press <kbd>Esc</kbd> to clear the loop. <kbd>Ctrl</kbd> + <kbd>M</kbd> opens the always-on-top mini player.

<details>
<summary><b>What does signing in with osu! sync?</b></summary>

Signing in is optional. Your aoi profile syncs favorites, personal playlists, moments, theme and cover style. Each room member needs an osu! sign-in and the matching beatmaps. Audio, local paths and listening history stay on your device.

**Usage statistics are off by default.** If you opt in, aoi sends a random installation ID, version, playback status and total listening seconds for the current UTC day. Daily reports are kept for up to 90 days, separately from accounts. Turn off **Settings → General → Share aoi usage statistics** to stop reporting and clear the installation ID.

</details>

<details>
<summary><b>Build from source</b></summary>

On Windows x64, install the Rust stable MSVC toolchain, Visual Studio Build Tools with C++, Windows SDK and WebView2.

```powershell
cargo test --locked --release
cargo test --locked --release --manifest-path engine/Cargo.toml
cargo build --locked --release
```

The executable is written to `target/release/aoi.exe`. [Development guide in Russian](GUIDE.md#разработка) · [Self-host profile sync](server/README.md) · [Contributing](CONTRIBUTING.md)

</details>

---

<sub>Independent osu! community project · Windows x64 · Rust + Tauri · <a href="web/Notices.txt">Third-party notices</a></sub>

<sub>Screenshots use an illustrated demo library. Music and beatmaps are not bundled.</sub>
