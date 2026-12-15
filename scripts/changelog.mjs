// No packages required. Run from the repository root with Node.js.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const read = file => readFileSync(file, 'utf8');
const sections = text => text.replace(/\r/g, '').split(/^## /m).slice(1).map(s => {
  const [heading, ...lines] = s.split('\n');
  return { heading: heading.trim(), body: lines.join('\n').trim() };
});
const bullets = body => body.split('<details>')[0].split('\n').filter(l => /^- \S/.test(l));

export function verifyUpdate(before, after) {
  const entries = sections(after);
  if (entries[0]?.heading !== 'В работе') throw Error('В начале CHANGELOG.md нужен раздел «В работе».');
  const old = sections(before);
  const addedRelease = entries[1] && entries[1].heading !== old[1]?.heading;
  const entry = entries[addedRelease ? 1 : 0];
  const oldLines = new Set(bullets(old[0]?.body || ''));
  if (!bullets(entry.body).some(line => addedRelease || !oldLines.has(line))) {
    throw Error('Добавь пункт в «В работе» в CHANGELOG.md или оформи новый выпуск. См. CONTRIBUTING.md.');
  }
}

export function notes(text, tag, projectVersion, repository = 'ransomewares/aoi') {
  if (!/^v\d+\.\d+\.\d+$/.test(tag) || tag !== 'v' + projectVersion)
    throw Error('Тег релиза и версия приложения должны совпадать.');
  const version = tag.slice(1);
  const [major, minor] = version.split('.').map(Number);
  const setup = major > 4 || (major === 4 && minor >= 1);
  const entries = sections(text).filter(s => s.heading.startsWith(version + ' · '));
  if (entries.length !== 1 || !bullets(entries[0].body).length)
    throw Error('Нужен один непустой раздел для ' + version + ' в CHANGELOG.md.');
  const { heading, body } = entries[0];
  const url = 'https://github.com/' + repository;
  const banner = 'https://raw.githubusercontent.com/' + repository + '/' + tag + '/docs/images/history.png';
  return [
    '![aoi · Что нового](' + banner + ')',
    '## ' + heading,
    body,
    '---',
    '**Windows x64** · ' + (setup ? '[Установщик / Setup](' + url + '/releases/download/' + tag + '/aoi-setup.exe) · ' : '') +
      '[Скачать aoi.exe](' + url + '/releases/download/' + tag + '/aoi.exe) · [Последняя версия / Latest](' + url + '/releases/latest) · [Все изменения](' + url + '/blob/main/CHANGELOG.md)',
    setup ? 'Закрой aoi. Для установленной версии запусти `aoi-setup.exe`, для портативной замени `aoi.exe`. / Quit aoi. Run setup for an installed copy or replace the portable executable.'
      : 'Для обновления закрой плеер и замени прошлый `aoi.exe` новым. / To update, close aoi and replace the old executable.'
  ].join('\n\n') + '\n';
}

function main([command, base, head]) {
  if (command === 'notes') {
    const version = JSON.parse(read('tauri.conf.json')).version;
    if (!read('Cargo.toml').split('[build-dependencies]')[0].includes('version = "' + version + '"'))
      throw Error('Cargo.toml и tauri.conf.json содержат разные версии.');
    process.stdout.write(notes(read('CHANGELOG.md'), base, version, process.env.GITHUB_REPOSITORY));
    return;
  }
  if (command === 'staged') {
    const before = git('ls-tree', '--name-only', 'HEAD', '--', 'CHANGELOG.md') ? git('show', 'HEAD:CHANGELOG.md') : '';
    verifyUpdate(before, git('show', ':CHANGELOG.md'));
    return;
  }
  if (command === 'check') {
    if (![base, head].every(x => /^[0-9a-f]{40}$/i.test(x))) throw Error('Expected base and head commit IDs.');
    const commits = /^0+$/.test(base) ? [head] :
      git('rev-list', '--no-merges', base + '..' + head).split('\n').filter(Boolean);
    for (const sha of commits) {
      // Commits predating the changelog are part of the initial import.
      const parent = git('rev-list', '--parents', '-1', sha).split(' ')[1];
      const prev = parent && git('ls-tree', '--name-only', parent, '--', 'CHANGELOG.md');
      try {
        verifyUpdate(prev ? git('show', sha + '^:CHANGELOG.md') : '', git('show', sha + ':CHANGELOG.md'));
      } catch (e) { throw Error(sha.slice(0, 7) + ' · ' + e.message); }
    }
    console.log('Changelog OK (' + commits.length + ')');
    return;
  }
  throw Error('Usage: node scripts/changelog.mjs staged | check BASE HEAD | notes vX.Y.Z');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
