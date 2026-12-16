const $ = selector => document.querySelector(selector)
const demo = $('.demo')
const audio = $('audio')
const play = $('.play')
const seek = $('.soundwave input')
const time = $('.time')
const stops = document.querySelectorAll('#progress stop')
const error = $('.demo [role=alert]')
const format = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2, '0')
let target = null

function progress() {
  const pos = target ?? audio.currentTime
  const duration = audio.duration || 36
  seek.max = duration
  seek.value = pos
  seek.setAttribute('aria-valuetext', format(pos) + ' / ' + format(duration))
  time.textContent = format(pos > 0 ? pos : Math.round(duration))
  for (const stop of stops) stop.setAttribute('offset', pos / duration)
}

function playback() {
  const on = !audio.paused && !audio.ended
  $('.turntable').classList.toggle('playing', on)
  play.title = on ? play.dataset.pause : play.dataset.play
  play.setAttribute('aria-label', play.title)
}

function failed() {
  audio.pause()
  playback()
  error.hidden = false
}

play.addEventListener('click', async () => {
  error.hidden = true
  if (!audio.paused) return audio.pause()
  if (audio.error) audio.load()
  try { await audio.play() }
  catch (e) { if (e.name !== 'AbortError') failed() }
})
seek.addEventListener('input', () => {
  if (audio.readyState) audio.currentTime = Number(seek.value)
  else {
    target = Number(seek.value)
    if (!audio.networkState || audio.networkState === audio.NETWORK_IDLE) audio.load()
  }
  progress()
})
audio.addEventListener('loadedmetadata', () => {
  if (target !== null) audio.currentTime = target
  target = null
  progress()
})
audio.addEventListener('timeupdate', progress)
audio.addEventListener('play', playback)
audio.addEventListener('pause', playback)
audio.addEventListener('error', failed)
audio.addEventListener('ended', () => {
  audio.currentTime = 0
  playback()
  progress()
})
progress()
demo.hidden = false

const tabs = Array.from(document.querySelectorAll('[data-screen]'))
const preview = $('.preview')
const screenImage = $('.screen')
const dialog = $('dialog')
const allowMotion = matchMedia('(prefers-reduced-motion: no-preference)')
let request = 0

async function showScreen(link) {
  const ticket = ++request
  const image = new Image()
  image.src = link.href
  try { await image.decode() }
  catch { if (ticket === request) location.href = link.href; return }
  if (ticket !== request) return
  for (const item of tabs) item.removeAttribute('aria-current')
  link.setAttribute('aria-current', 'true')
  preview.href = screenImage.src = image.src
  screenImage.alt = 'aoi · ' + link.textContent
  preview.classList.toggle('popup', ['themes','equalizer'].includes(link.dataset.screen))
  $('figcaption').textContent = link.dataset.caption
  if (allowMotion.matches) screenImage.animate([{opacity: .45, transform: 'translateY(4px)'},{opacity: 1, transform:'none'}], {duration: 240, easing: 'ease-out'})
}
for (const tab of tabs) {
  tab.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    showScreen(tab)
  })
}
preview.addEventListener('click', e => {
  if (!dialog.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  const image = $('dialog img')
  image.src = screenImage.src
  image.alt = screenImage.alt
  dialog.showModal()
})
dialog.addEventListener('click', () => dialog.close())
$('.language').addEventListener('click', e => { e.currentTarget.hash = location.hash })
$('.version').addEventListener('click', () => { $('.release').open = true })

function openLinkedRelease() {
  const entry = document.getElementById(location.hash.slice(1))
  if (!entry?.matches('.release')) return
  const older = entry.closest('.older')
  if (older) older.open = true
  entry.open = true
  entry.scrollIntoView()
}
window.addEventListener('hashchange', openLinkedRelease)
openLinkedRelease()
