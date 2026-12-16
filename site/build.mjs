import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { readReleases } from './releases.mjs'
import { page } from './page.mjs'

const fetchReleases = () => execFileSync('gh', ['api', 'repos/ransomewares/aoi/releases?per_page=100',
  '--paginate', '--slurp'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
const [latest, snapshot] = process.argv.slice(2)
const releases = JSON.parse(snapshot ? readFileSync(snapshot, 'utf8') : fetchReleases()).flat()
const history = readReleases(readFileSync('CHANGELOG.md', 'utf8'), latest, releases)

const out = 'site/_site'
mkdirSync(join(out, 'assets'), { recursive: true })
mkdirSync(join(out, 'en'), { recursive: true })
mkdirSync(join(out, 'admin'), { recursive: true })
copyFileSync('site/admin.html',join(out,'admin','index.html'))
const asset = path => join(out, 'assets', path)
for (const name of ['style.css', 'site.js', 'flower.svg', 'afterglow.webp', 'afterglow.mp3',
  'manrope-latin.woff2', 'manrope-cyrillic.woff2', 'OFL.txt']) {
  copyFileSync(join('site/assets', name), asset(name))
}
for (const lang of ['ru', 'en']) {
  for (const screen of ['player', 'library', 'equalizer', 'themes', 'cover']) {
    const name = `${screen}-${lang}.png`
    copyFileSync(join('docs/images', name), asset(name))
  }
  writeFileSync(join(out, lang === 'en' ? 'en' : '', 'index.html'), page(lang, history))
}
console.log(`aoi ${latest} · ${history.versions.length} releases · ${out}`)
