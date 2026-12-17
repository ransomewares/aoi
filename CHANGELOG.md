<p align="center">
  <img src="docs/images/history.png" width="100%" alt="aoi · Журнал изменений">
</p>

<p align="center">
  <a href="README.md">Главная</a> &nbsp;·&nbsp;
  <a href="https://github.com/ransomewares/aoi/releases/latest/download/aoi.exe">Скачать для Windows</a> &nbsp;·&nbsp;
  <a href="https://github.com/ransomewares/aoi/releases">Релизы на GitHub</a>
</p>

## В работе

<!-- Следующую правку опиши здесь. Для релиза перенеси готовые пункты в раздел с номером версии. -->

## 4.3.1 · Котоба

*17 декабря 2026*

Пока звучит один трек, aoi может подготовить слова следующего. Нажми **L** или кнопку с ноткой у обложки.

### Текст песни

- **Быстрый поиск.** Включи его один раз, чтобы автоматически искать текст текущей песни и двух следующих в очереди. В LRCLIB отправляются названия и исполнители. Найденный текст сохраняется на компьютере и открывается без сети.
- **В ритме трека.** Нажми на строку для перехода к ней или открой **F11**, чтобы читать поверх фона карты. Подсветка следует за перемоткой и изменением скорости. В **✦ → Клипы** можно добавить текст в видео.
- **Своя разметка.** Открой TXT, LRC, Enhanced LRC или TTML. Добавь перевод из файла или ромадзи. Кнопки **−** и **+** сдвигают текст на 100 мс. Правый клик по строке позволяет отметить начало каждого слова пробелом.

### Обработка на компьютере

- **По словам.** Лёгкий модуль Whisper Base загружается отдельно, около 235 МБ. Для вычислений используется один поток CPU. При включённой автоподготовке aoi обрабатывает текущую песню и затем ближайшую в очереди. После обработки модель выгружается. Для готовых меток модуль не нужен.
- **Короткие версии.** Можно сопоставить строки с нарезкой или создать черновик по аудио. Вокал и инструменты иногда мешают распознаванию. При неуверенном результате остаётся подсветка строк. Для повторной разметки доступен дополнительный HyperSync для некоммерческого использования.

<details>
<summary><b>English · Kotoba</b></summary>

- **Lyrics.** Press **L** or select the music note above the cover. Click a line to seek, open **F11** to sing along over beatmap art or add timed lyrics to a clip.
- **Quick search.** Opt in to look up this track and the next two in your queue. LRCLIB receives titles and artist names. Your audio stays on your PC. Saved lyrics work offline.
- **Timing.** Open a TXT, LRC, Enhanced LRC or TTML file, import a translation or add romaji. Adjust the offset in 100 ms steps. Right-click a line and tap **Space** as each word starts.
- **Local analysis.** The optional Whisper Base download is about 235 MB. Enable automatic word timing to process this track and then the next on one CPU thread. The model exits when finished. Existing word timestamps work without it.
- **Cuts and drafts.** Match a reference to a shorter version or transcribe a draft. Recognition can make mistakes. Lines without reliable word timing keep their line highlights. HyperSync is an optional alternative for non-commercial use.

</details>

## 4.3.0 · Резонанс

*17 декабря 2026*

Сохрани любимый момент, сделай из него клип или позови друзей послушать вместе. Все три действия собраны под кнопкой **✦** рядом с названием песни.

### Моменты и ссылки

- Нажми **M** во время песни, дай фрагменту имя и возвращайся к нему по звезде над волной. Кнопка **Старт** задаёт своё начало песни. Если маппер выбрал время превью, его тоже можно послушать.
- Моменты синхронизируются через профиль osu!. Если второй компьютер пока на 4.2.0, изменение лайков на нём сохранит закладки из 4.3.0.
- Поделись ссылкой с нужной секундой и эффектами. На странице песни есть обложка, кнопка открытия в aoi и переход к карте на osu!. Установщик регистрирует ссылки в Windows. В портативной версии вставь адрес через **✦ → Моменты → Открыть ссылку**.

### Картинка и звук

- **Клипы.** Выбери фрагмент на 5–30 секунд, один из четырёх стилей и формат 9:16, 16:9, 1:1 или 21:9. Эффекты и подпись можно отключить. Готовое видео сохраняется в **Мои файлы → Clips**. Кодирование выполняется на компьютере, прослушивание продолжается.
- **Живая сцена.** Нажми **F11**. Свет следует за басом и цветами обложки, а в темах появляются лепестки, блики или снег. Для спокойного фона выбери «Графит» или отключи живую сцену в оформлении.

### Вместе

- Открой **✦ → Вместе**, войди через osu! и пригласи друзей. В комнате могут слушать до 12 человек. Ведущий управляет песнями, паузой, позицией и эффектами. Участники могут предлагать треки в очередь. Роль ведущего можно передать.
- Музыка играет из местных карт, громкость у каждого своя. Если песни нет, открой карту на osu! и установи её. После обновления библиотеки aoi догонит ведущего.

### Удобство

- **Shift+M** теперь выключает и возвращает звук. **Ctrl+M** по-прежнему открывает мини-плеер.
- Если osu! временно ограничивает запросы каталога, поиск можно продолжить на сайте игры. Название и исполнитель на странице ссылки доступны и при недоступности каталога.
- После 4.3.0 увеличиваем последний номер на единицу. Следующая версия — **4.3.1**.

<details>
<summary><b>English · Resonance</b></summary>

- **Moments.** Press **M** to save a timestamp. Click a star to jump back, name the moment or make it your starting point. Try the mapper’s preview where available. Your osu! profile syncs moments across computers.
- **Song links.** Share the current position and effects. Open the link in the installed player, or paste it under **✦ → Moments → Open link** in the portable edition.
- **Clips.** Render a 5–30 second local video in Vinyl, Cinema, Glass or Minimal. Pick 9:16, 16:9, 1:1 or 21:9 and toggle sound effects and the signature. Find your MP4 or WebM in **My files → Clips**.
- **Ambient.** Press **F11** for light that reacts to the bass, cover colors and theme. Turn motion off in Appearance or pick Graphite.
- **Listen Together.** Sign in with osu! and create an invite-only room for up to 12 listeners. Share a queue, pass control, and sync playback, seeking and effects. Each listener uses their own files and volume. Import a missing map to catch up.
- **Shortcuts and search.** Use **Shift+M** to mute and **Ctrl+M** for the mini player. Open your query on osu! when catalog requests are limited.
- The next release after 4.3.0 will be **4.3.1**.

</details>

## 4.2.0 · Ровный ритм

*16 декабря 2026*

Меньше лишней работы при прокрутке, поиске и чтении длительности треков. В этом выпуске также появилась добровольная статистика использования. Музыку по-прежнему можно слушать офлайн и без входа.

### Плавность

- **Прокрутка медиатеки.** aoi пропускает повторное обновление тех же строк. При прокрутке назад недавно просмотренные обложки дольше остаются в кэше.
- **Длительность треков.** Плеер читает метаданные максимум трёх файлов одновременно. Результат подставляется в видимые строки без повторного обхода всей медиатеки.
- **Поиск.** Ускорили подготовку названий из латинских букв и цифр и обработку запросов из одного слова. При поиске по ссылке на карту плееру больше не нужно разбивать метаданные каждого трека на отдельные слова.

### Исправлено

- Если длительность не удалось прочитать или загрузка фона прервалась, aoi сможет повторить попытку при следующем просмотре.
- При восстановлении очереди после удаления карт пропавшая песня больше не передаёт своё место в списке «Играть следующим» случайному треку.
- При прокрутке результатов поиска программа экранного доступа больше не получает ссылку на исчезнувшую строку.

### Статистика по желанию

- В **Настройки → Основные** можно разрешить отправку статистики даже без профиля osu!. По умолчанию она выключена. Через 30 секунд прослушивания aoi предложит сделать выбор.
- С согласия слушателя aoi передаёт случайный ID установки, версию, статус плеера и общее время прослушивания за сутки. Отчёты хранятся отдельно от профилей до 90 дней. При отключении отправки ID сбрасывается. Названия песен, пути к файлам и история треков остаются на компьютере.
- Владелец проекта видит общие показатели в закрытой панели. Установки считаются отдельно от входов через osu!.

### Проект

- На [сайте aoi](https://ransomewares.github.io/aoi/) можно послушать демо, посмотреть плеер, скачать установщик или портативную версию и прочитать историю релизов. Сайт доступен на русском и английском.

<details>
<summary><b>English · Steady rhythm</b></summary>

- **Library performance.** Scrolling skips redundant row updates and keeps recently viewed covers in memory. Up to three duration checks run at once. Single-word queries and indexing of ASCII titles take less work.
- **Fixes.** Temporary read failures no longer permanently hide artwork or track lengths. Removing a beatmap from a saved queue no longer pushes another song into Play Next. Keyboard search keeps screen reader focus in sync with visible results.
- **Optional usage statistics.** After 30 seconds of playback, aoi offers a choice. Reporting is off by default. Change it in **Settings → General** at any time. Offline playback and guest mode remain available.
- If you opt in, aoi sends a random installation ID, version, playback status and daily listening time. Daily reports are stored separately from accounts for up to 90 days. Turning reporting off clears the ID. Song names, file paths and track history stay local.
- **Project news.** The owner dashboard shows aggregate usage. The bilingual aoi website includes an interactive demo, downloads and release history.

</details>

## 4.1.0 · Светомузыка

*15 декабря 2026*

Выбери папку в [установщике aoi](https://github.com/ransomewares/aoi/releases/download/v4.1.0/aoi-setup.exe), открой любимую карту и попробуй **Оформление → Из обложки**. Цвета плеера меняются вместе с песней.

![Установщик aoi 4.1](https://raw.githubusercontent.com/ransomewares/aoi/v4.1.0/docs/images/setup-ru.png)

### Добавлено

- **Собственный установщик aoi** с виниловой пластинкой, выбором папки, ярлыком на рабочем столе и переключением языка. Для запуска без установки по-прежнему доступен отдельный `aoi.exe`.
- **Возможно, ты искал** — до восьми наборов карт с osu!, когда в общей медиатеке нашлось от нуля до трёх песен. Нажми на карточку, чтобы открыть страницу карты. Подсказки включены по умолчанию. Отключить их можно в **Настройки → Основные**.

### Изменено

- В панорамном плеере обложка плавно переходит в подсветку, у очереди появилась полупрозрачная панель с нумерацией. Оттенки звуковой волны и кнопки воспроизведения подстраиваются под рисунок.
- Кнопка обновления учитывает способ установки. Для установленной копии она предложит установщик, для портативной — отдельный файл плеера.

В разделе **Все** через 700 мс после остановки ввода текст подходящего запроса отправляется в osu! через сервер aoi. Плеер пропускает уже установленные наборы. В избранном, плейлистах и коллекциях поиск остаётся локальным.

<details>
<summary><b>English · Sound and light</b></summary>

- Run **aoi-setup.exe** to choose an installation folder and desktop shortcut. The English and Russian installer includes the player. Keep using **aoi.exe** if you prefer a portable copy.
- Search **All** to see up to eight suggestions from osu! when three or fewer local tracks match. Click a result to open the beatmapset in your browser. Already installed sets are filtered out locally.
- Suggestions are on by default. After a 700 ms pause, eligible search text is sent to osu! through aoi’s server. Turn off **Settings → General → Suggestions from osu!** for local search only. Search within favorites, playlists and collections stays local.
- A new artwork palette colors the waveform, playback button and light around the cover. The wide player gives the queue a translucent panel with numbered tracks.
- Updates now offer the right download for your installed or portable copy.

</details>

## 4.0.0 · Свой ритм

*15 декабря 2026*

Загрузи любимый фон в **Оформление → Заставка**, включи трек и нажми **F11**. Кнопка с пластинкой в правом верхнем углу перенесёт обложку на виниловую сцену.

![Заставка aoi 4.0](https://raw.githubusercontent.com/ransomewares/aoi/v4.0.0/docs/images/intro-ru.png)

### Добавлено

- **Заставка aoi** рисует логотип и волны в цвет темы. В **Оформление → Заставка** можно закрепить фон текущей карты, выбрать свою картинку с компьютера или оставить только индикатор загрузки. Картинка хранится локально.
- **Виниловая сцена** открывается по кнопке с пластинкой в режиме **F11**. Обложка становится конвертом, этикетка вращается во время прослушивания, а свет подстраивается под фон.
- **Настройка кадра** позволяет сдвинуть обложку мышью. aoi запомнит сдвиг отдельно для каждого фона. Кнопка **Вернуть кадр** восстановит исходное положение.

### Изменено

- При запуске видно, сколько папок и наборов уже прочитано. Когда медиатека готова, песни доступны сразу. При повторном сканировании по **F5** виден только прогресс.
- Подсветка обложки теперь захватывает верхнюю часть окна. При кроссфейде смена фонов может длиться до трёх секунд.

- Поиск поднимает точные совпадения, учитывает раскладку клавиатуры и понимает ссылки на карты osu!. Стрелками можно выбрать результат, а **Shift + Enter** поставит его следующим.
- В очереди и личных плейлистах песни можно перетаскивать. Очередь можно сохранить в плейлист и восстановить после случайной очистки.
- У личных плейлистов появились обложки из карт и кнопка воспроизведения. Коллекции osu! остались на своей вкладке, а история и Wrapped — в плейлистах.
- Нажми на название песни, чтобы найти её в медиатеке, или на исполнителя, чтобы увидеть его треки. Из меню песни можно открыть страницу карты на osu!.

<details>
<summary><b>English · Your own rhythm</b></summary>

- Pick a beatmap background or a local image in **Appearance → Intro**. Preview it, keep the theme animation or switch to progress only. The library becomes interactive as soon as the scan finishes.
- Press **F11** and click the record to switch between the full-screen artwork and a vinyl sleeve with a spinning label. Light from the current cover now reaches the top of the player. Cover transitions follow the audio crossfade for up to three seconds.
- Drag artwork to adjust the crop. Each background remembers its position locally. **Reset crop** restores the original framing.
- Search recognizes osu! links and can recover from a wrong keyboard layout. Select a result with the arrow keys and press **Shift + Enter** to play it next. Click the title to locate the current song or the artist to find more tracks.
- Drag songs in the queue and personal playlists. Undo an accidental clear or save the queue as a playlist. Find playlist covers, playback shortcuts, History and Wrapped under **Playlists**. osu! collections have their own tab.

</details>

## 3.5.0 · Между треками

*15 декабря 2026*

Загляни в **Настройки → Звук**. Для начала попробуй кроссфейд на четыре секунды. Пока одна песня затихает, следующая вступает со своей скоростью и эффектами.

### Добавлено

- **Умное перемешивание** разносит песни одного исполнителя и отдаёт предпочтение трекам, которых давно не было в истории. Поставленные вручную песни сохраняют место в начале очереди.
- **Выравнивание громкости** уменьшает перепады между песнями. **Пропуск тишины** убирает паузы по краям записи и оставляет паузы внутри неё.
- **Кроссфейд** плавно сводит соседние треки. Длительность перехода можно настроить от 1 до 12 секунд в разделе **Настройки → Звук**.
- **aoi Wrapped** собирает личную статистику и карточки с любимыми песнями и исполнителями. Данные остаются на устройстве.

Открой **Плейлисты → aoi Wrapped** и выбери неделю, 30 дней, текущий год или всё время. Статистика начинается с первого прослушивания в 3.5.0. Карточку можно скопировать или скачать в PNG.

<details>
<summary><b>English · Between tracks</b></summary>

- **Smart shuffle** spaces out artists and recent songs. Manually queued tracks keep their priority.
- **Volume normalization** evens out differences between songs. **Skip silence** trims quiet padding at the start and end while preserving pauses within a song.
- Set **Crossfade** to 1–12 seconds under **Settings → Sound**. Each track keeps its own speed and effects. Set it to zero to switch it off.
- Find **aoi Wrapped** in Playlists. Explore listening time, active days, top songs and artists over 7 days, 30 days, this year or all time. Copy or save a square PNG. Stats start with this release and stay on this device.

</details>

## 3.4.0 · Звук на экспорт

*15 декабря 2026*

Хочешь сохранить любимую карту в Nightcore? Открой **Скачать → С эффектами** и выбери пресет. Музыка в плеере продолжит играть с прежними настройками.

### Добавлено

- **Скачать → С эффектами** сохраняет отдельный MP3 со скоростью, тоном, эквалайзером и пространственными эффектами выбранной песни. Для копии можно выбрать 128, 192, 256 или 320 кбит/с.
- В окне скачивания видны настройки выбранного трека и расчётная длина копии. Во время обработки видно, сколько уже готово. Отменить сохранение можно прямо в плеере.
- **Мой звук** берёт настройки выбранной песни. Ещё можно выбрать один из семи пресетов только для копии, от Slowed + Reverb до Double Time.
- В названии обработанной копии есть пометка **(aoi FX)**. aoi пересчитывает BPM под новую скорость и сохраняет выбранную обложку. По умолчанию и при групповом скачивании остаётся исходное звучание.

<details>
<summary><b>English · Export your sound</b></summary>

- Choose **Download → With effects** to save a separate MP3 at 128, 192, 256 or 320 kbps. Playback continues with your current settings.
- Use **My sound** for the selected song’s speed, pitch, EQ and spatial effects, or pick one of seven presets just for the copy.
- Preview the estimated duration and size, follow progress and cancel at any time. Processing runs locally.
- Look for **(aoi FX)** in the file name. The copy includes your cover choice and an adjusted BPM tag. Original audio remains the default for single and batch downloads.

</details>

## 3.3.0 · Погружение

*15 декабря 2026*

Включи любимую карту и нажми **F11**. Если захочется поделиться моментом, **Ctrl + Shift + C** соберёт карточку с обложкой и позицией трека. Музыка продолжит играть.

### Добавлено

- **Режим погружения** по клавише F11. Фон карты занимает весь экран. Через несколько секунд кнопки скрываются, а название песни и звуковая волна остаются. Движение мыши возвращает управление.
- **Карточка трека** открывается из меню песни или по Ctrl + Shift + C. Выбери квадрат, вертикальную историю, широкий кадр или баннер. Картинку можно скопировать или сохранить в PNG.
- **Свой звук для этого трека** в окне эффектов. aoi запоминает скорость, тон, эффекты и эквалайзер для конкретной записи. На других песнях продолжают действовать общие настройки.
- **Discord Rich Presence** в настройках. Включи показ трека в Discord, чтобы друзья видели исполнителя, время и ссылку на карту. При паузе aoi убирает статус. По умолчанию эта функция выключена.

<details>
<summary><b>English · Immersive listening</b></summary>

- Press **F11** to fill the screen with beatmap art, the song title and a waveform. Move the pointer to bring the controls back. Press **Esc** to return.
- Press **Ctrl + Shift + C** to capture the current song, or right-click a track in the library. Copy a card or save it as a square, story, widescreen or banner PNG.
- Turn on **Save sound for this track** in Effects to keep speed, pitch, effects and EQ for that song on your computer.
- Enable **Discord Rich Presence** in Settings to share playback through the desktop Discord client. Pausing clears your activity. Sharing is off by default.

</details>

## 3.2.2 · Кнопка обновления

*15 декабря 2026*

Если у тебя 3.2.1 или более ранняя версия, [скачай новый aoi.exe](https://github.com/ransomewares/aoi/releases/latest/download/aoi.exe) и замени им старый файл после закрытия плеера. О следующем выпуске aoi сообщит сам.

### Добавлено

- Когда выходит новая версия, рядом с папкой osu! появляется кнопка **Обновить**. Свечение подстраивается под тему, а в узком окне остаётся только значок.
- В окне обновления видны оба номера версий. Можно открыть список изменений или скачать новый файл через браузер. Музыка продолжает играть.
- Внизу **Настроек** можно вручную проверить обновления. В фоне aoi проверяет GitHub раз в шесть часов. Ошибки сети не прерывают прослушивание.
- Пользователи версий до 3.2.2 увидят ссылку на обновление при следующем входе через osu! и на страницах предыдущих выпусков.

<details>
<summary><b>English · Update notifications</b></summary>

If you're using 3.2.1 or earlier, [download the latest aoi.exe](https://github.com/ransomewares/aoi/releases/latest/download/aoi.exe), close the player and replace the old file. Future updates will appear in the player.

- A softly glowing **Update** button appears in your theme color when a new Windows build is available. It becomes a small download icon in narrow windows.
- Compare versions, read the release notes or download the new file without interrupting playback.
- Check manually in **Settings** or let aoi check GitHub every six hours. Offline playback still works.
- Older builds get a link when signing in with osu! and on previous GitHub release pages.

</details>

## 3.2.1 · Плавные переходы

*15 декабря 2026*

Открыл **Плеер** и сразу вспомнил про другой трек? Можно вернуться в **Медиатеку** одним нажатием, даже если переход ещё идёт.

### Изменено

- При переходе между медиатекой и плеером плавно сдвигаются сами панели. Когда ты возвращаешься в список, видимые строки и миниатюры уже на месте.
- Аппаратное ускорение теперь включено по умолчанию. Если ты уже менял настройку на этом компьютере, aoi сохранит твой выбор. Если хочешь снизить расход памяти, открой **Настройки → Основные**, отключи ускорение и перезапусти плеер.
- Для подбора цветов фона aoi использует уменьшенную копию обложки. Полный размер сохраняется в просмотре и при экспорте. Картинка для системных кнопок Windows готовится отдельно, когда переход уже закончился.
- Полоски визуализатора двигаются плавнее. Пока открыто диалоговое окно, визуализатор приостанавливается.

### Исправлено

- При быстром переключении между медиатекой и плеером открывается последний выбранный экран. Анимация больше не увеличивает ширину области прокрутки.
- Окна настроек и очереди открываются плавнее. При смене темы кнопки и фон теперь меняют цвет одновременно.

### Проект

- Добавили [проверку плавности](https://github.com/ransomewares/aoi/blob/v3.2.1/tests/motion.js). Она измеряет интервалы между вызовами `requestAnimationFrame` в WebView2 и проверяет, что при навигации и прокрутке музыка продолжает играть.

<details>
<summary><b>English · Smoother transitions</b></summary>

- **Changed** library and player transitions to animate panels directly and reuse visible rows. Cover colors come from a smaller preview while full-size viewing and exports keep their original resolution.
- **Changed** hardware acceleration to be on by default. Existing preferences are preserved. For lower memory use, turn it off in **Settings → General** and restart aoi.
- **Improved** spectrum motion, theme changes and dialogs. The spectrum pauses while a dialog is open.
- **Fixed** rapid navigation so the last selected view always wins. The player panel stays inside its bounds throughout the transition.
- **Tests** The new motion benchmark checks frame timing, audio continuity and reduced motion.

</details>

## 3.2.0 · Панорама и звук

*15 декабря 2026*

Фон карты теперь занимает всю верхнюю часть плеера и плавно переходит в область управления. Попробуй **Оформление → Панорама**, затем открой вкладку **Плеер**.

### Добавлено

- Перемотка по звуковой волне прямо в медиатеке. В меню оформления можно вернуть обычную полоску.
- Кривая над десятью полосами эквалайзера. Она повторяет положение ползунков и меняется при выборе пресета.
- У каждого из восьми звуковых пресетов появился свой значок. При наведении на регулятор громкости виден точный процент.

### Изменено

- Медиатека, большой плеер и мини-плеер получили панорамные обложки. В списке треков дополнительные действия появляются при наведении или фокусе с клавиатуры.
- Спектр переехал к надписи «Сейчас играет». На паузе вместо него виден статичный значок.
- Плеер запоминает до 24 волн за сеанс. При быстром переключении анализ ждёт, пока ты остановишься на песне.

### Исправлено

- Длинные названия в высоком окне переносятся на вторую строку. В мини-плеере целиком видны переключатели оформления, а на широком экране помещается подпись эквалайзера.

### Проект

- Первый публичный выпуск aoi на GitHub. Добавлены русская и английская страницы, иллюстрации для демобиблиотеки, проверка журнала и публикация заметок к релизам.

<details>
<summary><b>English · Panoramic covers and sound</b></summary>

- **Added** waveform seeking in the library, a live curve for the ten-band EQ, eight preset icons and a volume percentage on hover.
- **Changed** the library, player and mini player to blend wide beatmap covers into the controls. The audio spectrum now sits alongside the playback status. The player remembers up to 24 waveforms per session and waits for rapid skips to stop before starting analysis.
- **Fixed** long titles and cramped controls across several window sizes.
- **Project** The first public GitHub release includes bilingual documentation, original demo artwork and automated checks for release notes.

</details>

## 3.1.1 · Музыка не прерывается

*14 декабря 2026*

- **Скачивание.** Можно слушать одну песню и одновременно сохранять другую. Правый клик по треку → «Скачать». При переходе к следующей песне выбранный для экспорта трек остаётся прежним.
- **Стабильность.** После ошибки или конфликта с проверкой библиотеки кнопки скачивания снова доступны. Добавлена попытка восстановления интерфейса после остановки процесса отрисовки.
- **Медиатека.** При прокрутке плеер переиспользует строки списка. В очереди можно сразу перейти к последней песне без «Показать ещё».
- **Баннеры.** Редактор показывает уменьшенное превью и сохраняет итоговое изображение в выбранном разрешении.

<details>
<summary><b>English · Uninterrupted playback</b></summary>

Export a different song without interrupting playback. Failed exports release the controls. The queue supports scrolling straight to the end, and the banner editor uses a smaller preview. The player can attempt to restore the interface after a renderer exit.

</details>

## 3.1.0 · Темы и управление

*14 декабря 2026*

- **Внешний вид.** У тем появились собственные значки, в том числе у Мику, Тето и Пиппи в новогодней шапочке. Добавлены виниловая обложка, аватар osu! и плавные переходы.
- **Интерфейс.** Можно переключаться между русским и английским. Экран текстов песен убран.
- **Воспроизведение.** Плеер читает аудио частями и пропускает промежуточные загрузки при быстрой смене треков.

<details>
<summary><b>English · Themes and controls</b></summary>

Theme icons, vinyl covers, osu! avatars, transitions and a choice of English or Russian. Audio streams in chunks and intermediate loads are skipped when you switch tracks rapidly. The lyrics screen has been removed.

</details>

## 3.0.0 · Знакомство с aoi

*14 декабря 2026*

- **Библиотека.** Плеер на Tauri и Rust открывает папки osu!lazer и osu!stable, находит музыку, коллекции и фоны карт.
- **Прослушивание.** Появились очередь, плейлисты, избранное, эффекты, эквалайзер и мини-плеер.
- **Экспорт.** Можно сохранить трек в MP3 с обложкой, скачать фон или вырезать баннер.
- **Профиль.** Подключён сервер синхронизации, настроен и исправлен вход через osu!.

<details>
<summary><b>English · Introducing aoi</b></summary>

A Windows player for osu!lazer and osu!stable with local playback, collections, playlists, a mini player, effects, EQ, MP3 and artwork export, and optional sign-in for profile sync.

</details>
