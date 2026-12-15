<p align="center">
  <img src="docs/images/cover-ru.png" width="100%" alt="aoi · Музыка из твоих карт osu!">
</p>

<p align="center">
  <a href="https://github.com/ransomewares/aoi/releases/latest/download/aoi.exe"><img src="docs/images/get-ru.png" height="46" alt="Скачать aoi для Windows x64"></a>
  &nbsp;
  <a href="https://github.com/ransomewares/aoi/releases/latest"><img src="docs/images/updates-ru.png" height="46" alt="Что нового в последней версии"></a>
</p>

<p align="center">
  <b>Русский</b> &nbsp;·&nbsp; <a href="README.en.md">English</a> &nbsp;·&nbsp; <a href="GUIDE.md">Руководство</a> &nbsp;·&nbsp; <a href="CHANGELOG.md">История версий</a>
</p>

**aoi** собирает музыку из установленных карт **osu!lazer** и **osu!stable** в один плеер. Выбери папку игры, открой любимую коллекцию и нажми пробел. Слушать можно офлайн, без входа в аккаунт и без второй копии музыки на диске.

![Медиатека aoi с панорамным фоном, поиском по картам и перемоткой по волне](docs/images/library-ru.png)

## Первый запуск

1. Скачай [**aoi.exe** для Windows x64](https://github.com/ransomewares/aoi/releases/latest/download/aoi.exe) и запусти его. Устанавливать плеер не нужно. Для интерфейса требуется Microsoft Edge WebView2.
2. Выбери найденную папку или укажи свою. Для **lazer** подойдёт хранилище с `client.realm` и `files`, для **stable** — папка игры или `Songs`.
3. Нажми <kbd>Ctrl</kbd> + <kbd>K</kbd> и введи название песни, исполнителя, маппера или ID карты. Коллекции уже будут на вкладке **Коллекции**.

> Добавил новые карты? aoi следит за изменениями в библиотеке. Нажми <kbd>F5</kbd>, чтобы обновить её сразу.

## От фона карты до винила

Нажми на значок рядом с **aoi**. «Панорама» продолжает фон карты под элементами управления. «Целиком» показывает весь рисунок. Ещё есть квадратная обложка и виниловая пластинка с этикеткой из того же фона.

![Вкладка «Плеер» в теме «Ирис» с виниловой пластинкой, очередью и волной](docs/images/player-ru.png)

| Оформление | Звук |
| :--- | :--- |
| [![Темы и режимы обложки](docs/images/themes-ru.png)](docs/images/themes-ru.png) | [![Десятиполосный эквалайзер](docs/images/equalizer-ru.png)](docs/images/equalizer-ru.png) |
| Девять тем, в том числе «Мику», «Тето» и «Новый год». Можно подобрать акцент по обложке и отключить анимацию. | Nightcore, Daybreak, Speed Up и ещё пять пресетов. Меняй скорость и тон по отдельности, добавляй эхо и сохраняй свою кривую эквалайзера. |

## Пока играет музыка

- **Сохрани другую песню.** Нажми на неё правой кнопкой и выбери «Скачать». Текущий трек продолжит играть. В MP3 можно встроить квадратную обложку или полный фон. Эффекты прослушивания в файл не попадут.
- **Сделай баннер.** Сохрани оригинальный фон или выбери фрагмент в редакторе и выгрузи JPG до 4096 × 4096 пикселей.
- **Вернись к любимому фрагменту.** Отметь начало и конец повтора клавишами <kbd>[</kbd> и <kbd>]</kbd>. Нажми <kbd>Esc</kbd> для отмены. <kbd>Ctrl</kbd> + <kbd>M</kbd> открывает мини-плеер поверх окон.

<details>
<summary><b>Что синхронизируется через osu!?</b></summary>

Вход по желанию. Профиль aoi хранит избранное, личные плейлисты, тему и вид обложки. На другом ПК понадобятся соответствующие карты. Музыка, локальные пути и история прослушивания остаются на устройстве. Подробнее в [руководстве](GUIDE.md#данные-и-конфиденциальность).

</details>

<details>
<summary><b>Как собрать плеер из исходников?</b></summary>

Для Windows x64 нужны Rust stable MSVC, Visual Studio Build Tools с C++, Windows SDK и WebView2.

```powershell
cargo test --locked --release
cargo test --locked --release --manifest-path engine/Cargo.toml
cargo build --locked --release
```

Готовый файл появится в `target/release/aoi.exe`. [Устройство проекта и тесты](GUIDE.md#разработка) · [Свой сервер синхронизации](server/README.md) · [Как описать изменение](CONTRIBUTING.md)

</details>

---

<sub>Независимый проект для сообщества osu! · Windows x64 · Rust + Tauri · <a href="web/Notices.txt">Компоненты и лицензии</a></sub>

<sub>На скриншотах демонстрационная библиотека. Музыка и карты в поставку не входят.</sub>
