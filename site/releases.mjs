// Read only published versions, even when main contains notes for a pending release.
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const inline = text => escape(text).replace(/!\[.*?\]\(.*?\)/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>')

const months = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')

function parseDate(body) {
  const match = body.match(/^\*(\d{1,2}) (\S+) (\d{4})\*/m)
  if (!match || !months.includes(match[2])) throw Error('Missing release date')
  return new Date(Date.UTC(+match[3], months.indexOf(match[2]), +match[1]))
}

export function readReleases(changelog, latest, releases) {
  if (!/^v\d+\.\d+\.\d+$/.test(latest)) throw Error('Unexpected release tag')
  const published = new Map(releases.filter(r => !r.draft && !r.prerelease).map(r => [r.tag_name, r]))
  const assets = published.get(latest)?.assets ?? []
  const sizes = ['aoi-setup.exe', 'aoi.exe'].map(name => assets.find(a => a.name === name)?.size)
  if (!sizes.every(n => Number.isInteger(n) && n > 0)) throw Error('Missing Windows downloads')
  const versions = []
  for (const section of changelog.replaceAll('\r', '').split(/^## /m)) {
    const header = section.match(/^(\d+\.\d+\.\d+) · (.+)$/m)
    if (!header) continue
    const tag = 'v' + header[1]
    if (!published.has(tag)) continue
    const [ru, details = ''] = section.split('<details>')
    const en = details.split('</details>')[0]
    const enTitle = en.match(/<summary><b>English · ([^<]+)<\/b><\/summary>/)?.[1]
    const bullets = body => body.split('\n').filter(l => l.startsWith('- ')).map(l => inline(l.slice(2)))
    if (!enTitle || !bullets(ru).length) throw Error('Incomplete notes for ' + tag)
    const enItems = bullets(en)
    if (!enItems.length) enItems.push(inline(en.split('</summary>')[1].trim()))
    versions.push({ tag, date: parseDate(ru),
      ru: { title: escape(header[2]), items: bullets(ru) },
      en: { title: escape(enTitle), items: enItems } })
  }
  const current = versions.find(v => v.tag === latest)
  if (!current) throw Error('Latest release missing from CHANGELOG.md')
  return { sizes, versions: [current, ...versions.filter(v => v !== current)] }
}
