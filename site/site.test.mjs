import test from 'node:test'
import assert from 'node:assert/strict'
import { readReleases } from './releases.mjs'
import { page } from './page.mjs'

const assets = [{name: 'aoi.exe', size: 18945024}, {name: 'aoi-setup.exe', size: 5150720}]
const releases = [{tag_name: 'v4.1.0', assets}, {tag_name:'v4.2.0', draft:true}, {tag_name:'v4.3.0', prerelease:true}]
const journal = `## В работе
- Not ready
## 4.3.0 · Preview
## 4.2.0 · Draft
## 4.1.0 · Светомузыка
*15 декабря 2026*
- **Плеер** и [установщик](https://example.com/).
<details>
<summary><b>English · Sound and light</b></summary>
- **Player** and installer.
</details>`

test('Published stable releases only, independently of changelog order', () => {
  const {versions, sizes} = readReleases(journal, 'v4.1.0', releases)
  assert.deepEqual(versions.map(v => v.tag), ['v4.1.0'])
  assert.deepEqual(sizes, [5150720, 18945024])
  assert.equal(versions[0].date.toISOString().slice(0,10), '2026-12-15')
  assert.deepEqual(versions[0].ru.items, ['<strong>Плеер</strong> и установщик.'])
})

test('Missing downloads and unready release notes cannot go live', () => {
  assert.throws(() => readReleases(journal, 'v4.1.0', [{tag_name:'v4.1.0', assets:assets.slice(0,1)}]))
  assert.throws(() => readReleases(journal.split('<details>')[0], 'v4.1.0', releases))
  assert.throws(() => readReleases('', 'v4.1.0', releases))
})

test('Release content cannot add HTML, scripts or links to the site', () => {
  const bad = journal.replace('Плеер', '<script>alert(1)</script>').replace('установщик', '<a href="x">')
  const [item] = readReleases(bad, 'v4.1.0', releases).versions[0].ru.items
  assert.doesNotMatch(item, /<script|<a |https:/)
})

test('Static RU and EN pages keep correct paths and direct downloads without JS', () => {
  const history = readReleases(journal, 'v4.1.0', releases)
  for (const lang of ['ru', 'en']) {
    const html = page(lang, history)
    assert.ok(html.includes('lang="' + lang + '"'))
    assert.ok(html.includes((lang === 'en' ? '../' : './') + 'assets/library-' + lang + '.png'))
    assert.ok(html.includes(history.versions[0][lang].title))
    assert.ok(html.includes(lang === 'en' ? '4.91 MB' : '4,91 МБ'))
    for (const {name} of assets) assert.ok(html.includes('/releases/latest/download/' + name))
    assert.ok(!html.includes('Not ready') && !html.includes('undefined'))
  }
})
