import { copy } from './copy.mjs'
import { icon } from './icons.mjs'

const repo = 'https://github.com/ransomewares/aoi'
const site = 'https://ransomewares.github.io/aoi/'
const releases = repo + '/releases'
const screens = ['library', 'player', 'equalizer', 'themes']

function sky() {
  const dust = [[0, 27, 16], [6, 8, 8], [31, 1, 13], [78, 4, 23], [89, 11, 8], [97, 19, 13],
    [98, 69, 19], [92, 82, 9], [62, 92, 11], [9, 87, 13], [-5, 65, 8]]
  const petals = [[7, 18, 19, 24], [64, 0, 20, -35], [95, 31, 28, -42], [86, 89, 15, 17],
    [13, 96, 24, 28], [-3, 73, 22, -30], [103, 55, 12, 31]]
  return [...dust, ...petals].map(([x, y, d, rotation], i) =>
    `<i style="left:${x}%;top:${y}%;--turn:${rotation || 0}deg;--delay:-${i * 1.7}s">${icon(rotation ? 'petal' : 'star', d)}</i>`
  ).join('')
}

function waves() {
  const lines = Array.from({length: 21}, (_, i) =>
    `<path d="M-20 ${70 + i * 6} C280 ${470 - i * 9} 488 ${85 + i * 6} 815 ${160 + i * 4} S1260 ${494 - i * 15} 1620 ${7 + i * 8}"/>`)
  return `<svg class="waves" viewBox="0 0 1600 350" preserveAspectRatio="none" fill="none" aria-hidden="true">${lines.join('')}</svg>`
}

function turntable(t, assets) {
  // Amplitudes of the original 36-second demo, in order.
  const peaks = [15,9,10,23,12,15,23,13,17,25,17,19,22,15,16,22,19,18,22,17,16,21,21,20,19,19,15,16,25,18,15,27,12,20,26,15,20,23,12,16,24,18,19,22,16,16,19,14,4,1,0,0]
  return `<div class="turntable">
    <div aria-hidden="true" class="sky">${sky()}</div>
    <div class="disc" aria-hidden="true"><div class="label"><img src="${assets}flower.svg" alt=""></div></div>
    <div class="sleeve" aria-hidden="true">
      <img src="${assets}afterglow.webp" alt="" width="1080" height="1080" fetchpriority="high">
      <span class="album-name">aoi</span><span class="press">AOI &nbsp; / &nbsp; 01</span>
    </div>
    <div class="demo" hidden>
      <audio src="${assets}afterglow.mp3" preload="none"></audio>
      <button type="button" class="play" aria-label="${t.play}" title="${t.play}" data-play="${t.play}" data-pause="${t.pause}">${icon('play')}${icon('pause')}</button>
      <div class="soundwave">
        <svg aria-hidden="true" viewBox="0 0 208 36" preserveAspectRatio="none"><defs>
          <linearGradient id="progress" gradientUnits="userSpaceOnUse" x1="0" x2="208"><stop offset="0" stop-color="#ff93b9"/><stop offset="0" stop-color="#d6bcd4" stop-opacity=".73"/></linearGradient>
        </defs><g stroke="url(#progress)" stroke-width="2.6" stroke-linecap="round">
        ${peaks.map((v, i) => {const y = Math.max(1, (v - 6)*.74); return `<path d="M${i*4+2} ${(18-y).toFixed(1)}v${(2*y).toFixed(1)}"/>`}).join('')}</g></svg>
        <input type="range" min="0" max="36" step=".1" value="0" aria-label="${t.seek}">
      </div>
      <span class="time">0:36</span>
      <span role="alert" hidden>${t.soundError}</span>
    </div>
  </div>`
}

function changelog(versions, t, lang) {
  const rows = versions.map(({ tag, date, [lang]: {title, items} }, i) => {
    const day = date.toLocaleDateString(lang === 'ru' ? 'ru' : 'en-GB', {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'})
    return `<details class="release" id="${tag}" ${i === 0 ? 'open' : ''}>
      <summary><span class="tag">${tag}</span><strong>${title}</strong>
        <time datetime="${date.toISOString().slice(0,10)}">${day}</time>${icon('down',18)}</summary>
      <div class="notes"><ul>${items.map(item => `<li>${item}</li>`).join('')}</ul>
        <a href="${releases}/tag/${tag}">${t.release}${icon('arrow',16)}</a></div>
    </details>`
  })
  return `<section id="changelog" class="section text-section">
    <div class="section-head"><h2>${t.changes}</h2><a href="${releases}">${t.all}${icon('arrow',17)}</a></div>
    <div class="rows">${rows.slice(0,3).join('')}</div>
    ${rows.length > 3 ? `<details class="older"><summary>${t.more} ${icon('down',16)}</summary><div class="rows">${rows.slice(3).join('')}</div></details>` : ''}
  </section>`
}

export function page(lang, {versions, sizes}) {
  const t = copy[lang], en = lang === 'en', root = en ? '../' : './', assets = root + 'assets/'
  const url = site + (en ? 'en/' : '')
  const logo = `<a class="brand" href="#top"><img width="40" height="40" src="${assets}flower.svg" alt="">aoi</a>`
  const size = n => (n/1024/1024).toLocaleString(lang, {maximumFractionDigits:2}) + ' ' + t.size
  const latest = versions[0]
  const screenshot = i => assets + screens[i] + '-' + lang + '.png'
  return `<!doctype html>
<html lang="${lang}" id="top">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#100e17">
  <title>${t.title}</title>
  <meta name="description" content="${t.intro}">
  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="ru" href="${site}">
  <link rel="alternate" hreflang="en" href="${site}en/">
  <link rel="alternate" hreflang="x-default" href="${site}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${t.title}">
  <meta property="og:description" content="${t.intro}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${site}assets/cover-${lang}.png">
  <meta property="og:image:alt" content="${t.title}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="${assets}flower.svg">
  <link rel="preload" href="${assets}manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
  ${en ? '' : `<link rel="preload" href="${assets}manrope-cyrillic.woff2" as="font" type="font/woff2" crossorigin>`}
  <link rel="stylesheet" href="${assets}style.css">
  <script defer src="${assets}site.js"></script>
</head>
<body>
  <a class="skip" href="#main">${t.jump}</a>
  <header class="wrap">${logo}
    <nav>${['features','changelog','faq'].map((anchor,i) => `<a href="#${anchor}">${t.nav[i]}</a>`).join('')}</nav>
    <div class="utility">
      <a class="language" aria-label="${t.language}" href="${en ? '../' : './en/'}" hreflang="${en ? 'ru' : 'en'}">${icon('world',17)}${en ? 'RU' : 'EN'}</a>
      <a class="github" href="${repo}">${icon('github',19)}GitHub ${icon('arrow',15)}</a>
    </div>
  </header>
  <main id="main">
    <section class="hero">
      ${waves()}
      <div class="wrap split">
        <div class="intro">
          <a class="version" href="#changelog" title="${t.current}"><b>${latest.tag}</b><span>${latest[lang].title}</span>${icon('next',14)}</a>
          <h1>${t.tagline[0]}<br><span>${t.tagline[1]}</span></h1>
          <p>${t.intro}</p>
          <div class="actions">
            <a class="primary" href="${releases}/latest/download/aoi-setup.exe">${icon('windows',21)}${t.download}</a>
            <a class="portable" title="aoi.exe · ${size(sizes[1])}" href="${releases}/latest/download/aoi.exe">${icon('download',19)}${t.portable}</a>
          </div>
          <div class="compat">${t.free} <i></i> Windows x64 <i></i> ${size(sizes[0])}</div>
        </div>
        ${turntable(t, assets)}
      </div>
    </section>
    <div class="wrap">
      <section id="features" class="section">
        <div class="section-head"><h2>${t.inside}${icon('star',23)}</h2>
          <div class="tabs" role="group" aria-label="${t.inside}">
            ${screens.map((name,i) => `<a href="${screenshot(i)}" data-screen="${name}" data-caption="${t.screens[i][1]}" ${i ? '' : 'aria-current="true"'}>${icon(name,18)}${t.screens[i][0]}</a>`).join('')}
          </div>
        </div>
        <figure>
          <a class="preview" href="${screenshot(0)}" aria-label="${t.zoom}" title="${t.zoom}">
            <img class="screen" src="${screenshot(0)}" width="1412" height="897" alt="aoi · ${t.screens[0][0]}" loading="lazy">
            <span>${icon('expand',18)}</span>
          </a>
          <figcaption aria-live="polite">${t.screens[0][1]}</figcaption>
        </figure>
      </section>
      ${changelog(versions,t,lang)}
      <section id="faq" class="section text-section">
        <h2>${t.faq}</h2>
        <div class="rows">${t.answers.map(([q,a]) => `<details><summary>${q}${icon('plus')}</summary><p>${a}</p></details>`).join('')}</div>
      </section>
    </div>
  </main>
  <footer class="wrap">
    ${logo}<span>${t.independent}</span>
    <a href="${repo}/blob/main/${en ? 'README.en' : 'GUIDE'}.md">${t.guide}${icon('arrow',15)}</a>
    <a href="${repo}/issues">${t.issue}${icon('arrow',15)}</a>
    <a href="#top" class="top" aria-label="${t.top}">${icon('up',19)}</a>
  </footer>
  <dialog aria-label="${t.inside}"><button type="button" aria-label="${t.close}">${icon('close',22)}</button><img alt=""></dialog>
</body>
</html>`
}
