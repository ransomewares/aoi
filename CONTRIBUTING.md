# Изменения в aoi

[На главную](README.md) · [Журнал изменений](CHANGELOG.md) · [Сборка и тесты](GUIDE.md#разработка)

## Перед коммитом

Для каждой правки добавь короткий пункт в **В работе** в [CHANGELOG.md](CHANGELOG.md). Если исправил несколько разных ошибок, опиши каждую. Начни с действия или ситуации, которую узнает пользователь.

```markdown
## В работе

### Исправлено

- При сохранении другой песни воспроизведение продолжается, а позиция в очереди сохраняется.
```

Используй подходящие разделы «Добавлено», «Изменено», «Исправлено» и «Проект». Пустые разделы можно пропустить. Личные данные, реальные профили, пути к музыке и файлы карт в примеры не включай.

Для локальной проверки в новом клоне нужен Node.js. Если у тебя уже настроены свои Git-хуки, можно вызывать `node scripts/changelog.mjs staged` из существующего обработчика. В остальных случаях включить проверку можно так.

```powershell
git config --local core.hooksPath .githooks
node --test scripts/changelog.test.mjs
```

GitHub Actions также проверяет записи в коммитах основной ветки и в pull requests. При первой публикации проекта проверяется коммит импорта.

## Подготовка выпуска

1. Обнови версию в `Cargo.toml`, `Cargo.lock`, `tauri.conf.json` и строку версии в `web/index.html`. [Собери и протестируй плеер](GUIDE.md#разработка).
2. Перенеси готовые пункты из «В работе» в новый раздел сразу под ним. Формат заголовка — `## X.Y.Z · Название выпуска`. Добавь дату, краткое описание, список изменений и английское резюме в блоке `details`. Образец есть в разделе 3.2.0.
3. Проверь текст будущего релиза, подставив нужную версию. Команда берёт только её раздел и сверяет номер с приложением.

```powershell
node scripts/changelog.mjs notes v3.2.0
```

4. Запиши изменения в Git, опубликуй коммит и соответствующий тег `vX.Y.Z`. В GitHub Releases прикрепи проверенные `aoi.exe`, `aoi-setup.exe` и файл `SHA256SUMS.txt` с обеими контрольными суммами. Инструкция для [сборки установщика](installer/README.md). Вставь подготовленный текст до публикации, чтобы он сразу попал в уведомления.
5. Если при публикации описание версии пропущено, задача `release-notes` дополнит его из журнала по тегу. Дополнительные комментарии автора сохраняются. После публикации проверь вкладку Actions, описание и скачивание.

## Сайт

[GitHub Pages](https://ransomewares.github.io/aoi/) получает статические файлы из `site/_site`. Задача Website запускается при изменении сайта, журнала или изображений в main и после успешной публикации описания релиза. Номер последнего выпуска и размеры двух файлов берутся с GitHub. Тексты для обеих языковых версий берутся из разделов опубликованных выпусков в CHANGELOG.md.

Для проверки из корня проекта нужны Node.js и GitHub CLI с доступом к публичному репозиторию.

```powershell
node --test site/site.test.mjs
$latest = gh api repos/ransomewares/aoi/releases/latest --jq .tag_name
node site/build.mjs $latest
```

Для повторной публикации запусти Website вручную на main. В каталог сайта копируются только файлы из списка в `site/build.mjs`. Обложка и музыкальное демо Afterglow созданы для сайта. Шрифт Manrope распространяется по [SIL OFL](site/assets/OFL.txt).

## English

Add a short bullet for each change under **В работе** in [CHANGELOG.md](CHANGELOG.md) before committing. For a release, move the completed items into a dated `## X.Y.Z · Title` section with an English summary. Run `node scripts/changelog.mjs notes vX.Y.Z` to preview the exact GitHub release notes. The workflow checks incoming commits and fills missing notes when a release is published.
