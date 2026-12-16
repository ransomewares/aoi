// Outline icons share a 24 x 24 grid. Fill-only marks keep their own silhouettes.
const glyphs = {
  github: '<path fill="currentColor" stroke="none" d="M12 .7a11.55 11.55 0 0 0-3.65 22.5c.58.1.79-.25.79-.56v-2.16c-3.22.7-3.9-1.36-3.9-1.36-.52-1.34-1.28-1.7-1.28-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.71 1.25 3.37.95.1-.75.4-1.25.73-1.54-2.57-.29-5.27-1.28-5.27-5.71 0-1.27.45-2.3 1.19-3.11-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.11 0 4.44-2.71 5.41-5.28 5.7.42.36.78 1.06.78 2.14v3.18c0 .31.21.67.8.56A11.55 11.55 0 0 0 12 .7Z"/>',
  windows: '<path d="M2 2h9v9H2zm11 0h9v9h-9zM2 13h9v9H2zm11 0h9v9h-9z" fill="currentColor" stroke="none"/>',
  world: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
  arrow: '<path d="M6 18 18 6M6 6h12v12"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M3 15v3a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-3"/>',
  play: '<path d="M6 5a1.6 1.6 0 0 1 2.4-1.4l12 7a1.6 1.6 0 0 1 0 2.8l-12 7A1.6 1.6 0 0 1 6 19Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4.3"/>',
  library: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  player: '<path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4" stroke-width="2.3"/>',
  equalizer: '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  themes: '<path d="M12 2a10 10 0 1 0 0 20c4 0-1-6 4-6h2c3 0 4-2 4-4A10 10 0 0 0 12 2Z"/><path d="M6 12h.2M8 8h.2M12 6h.2M16 8h.2" stroke-width="2.7"/>',
  expand: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  star: '<path d="M12 0C13.5 9 15 10.5 24 12 15 13.5 13.5 15 12 24 10.5 15 9 13.5 0 12 9 10.5 10.5 9 12 0Z" fill="currentColor" stroke="none"/>',
  petal: '<path d="M3 20Q1 8 14 2l1.5 3L20 2Q23 19 3 20Z" fill="currentColor" stroke="none"/>'
}
export function icon(name, size = 20) {
  return `<svg aria-hidden="true" class="i-${name}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`
}
