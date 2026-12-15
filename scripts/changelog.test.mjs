import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyUpdate, notes } from './changelog.mjs';

const draft = '## В работе\n\n- Новая кнопка\n';
const released = '## В работе\n\n## 1.0.0 · Обложка\n\n- Новая кнопка\n\n## 0.9.0 · Первый запуск\n\n- Старое изменение\n';

test('Updates require an actual changelog entry', () => {
  verifyUpdate('', draft);
  verifyUpdate(draft, draft + '- Новая тема\n');
  verifyUpdate(draft, released);
  assert.throws(() => verifyUpdate(draft, draft + '\n'));
  assert.throws(() => verifyUpdate(released, released + '- Another edit to an old release\n'));
});
test('Only the tagged section is included in release notes', () => {
  const text = notes(released.replaceAll('\n', '\r\n'), 'v1.0.0', '1.0.0');
  assert.match(text, /Новая кнопка/);
  assert.match(text, /releases\/download\/v1\.0\.0\/aoi\.exe/);
  assert.match(text, /releases\/latest\)/);
  assert.doesNotMatch(text, /В работе|Старое изменение/);
  assert.doesNotMatch(text, /aoi-setup/);
  const next = notes(released.replaceAll('1.0.0', '4.1.0'), 'v4.1.0', '4.1.0');
  assert.match(next, /releases\/download\/v4\.1\.0\/aoi-setup\.exe/);
});
test('Ambiguous, missing, empty or mismatched release entries fail', () => {
  assert.throws(() => notes(released + released, 'v1.0.0', '1.0.0'));
  assert.throws(() => notes(released, 'v1.1.0', '1.1.0'));
  assert.throws(() => notes(released, 'v1.0.0', '1.1.0'));
  assert.throws(() => notes(released.replace('- Новая кнопка', ''), 'v1.0.0', '1.0.0'));
  assert.throws(() => notes(released, 'latest', '1.0.0'));
});
