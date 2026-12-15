#![windows_subsystem = "windows"]
mod desktop;
mod library;
use anyhow::{bail, ensure, Context, Result};
use library::Library;
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, PhysicalSize, WebviewWindow,
    WindowEvent,
};

fn reply(app: &AppHandle, msg: Value) {
    let _ = app.emit_to("main", "reply", msg);
}
fn restore(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}
struct Frame {
    mini: Mutex<Option<(PhysicalPosition<i32>, PhysicalSize<u32>, bool)>>,
    tray: AtomicBool,
    name: MenuItem<tauri::Wry>,
    play: MenuItem<tauri::Wry>,
}
fn toggle_mini(app: &AppHandle, win: &WebviewWindow, frame: &Frame) -> Result<()> {
    let mut bounds = frame.mini.lock().unwrap();
    if let Some((pos, size, full)) = bounds.take() {
        win.set_always_on_top(false)?;
        win.set_min_size(Some(LogicalSize::new(872, 580)))?;
        win.set_size(size)?;
        win.set_position(pos)?;
        if full {
            win.maximize()?
        }
    } else {
        let full = win.is_maximized()?;
        if full {
            win.unmaximize()?
        }
        let pos = win.outer_position()?;
        let size = win.outer_size()?;
        win.set_min_size(Some(LogicalSize::new(346, 435)))?;
        win.set_size(LogicalSize::new(386, 545))?;
        if let Some(m) = win.current_monitor()? {
            let area = m.work_area();
            let sz = win.outer_size()?;
            win.set_position(PhysicalPosition::new(
                area.position.x + (area.size.width as i32 - sz.width as i32 - 18).max(0),
                area.position.y + (area.size.height as i32 - sz.height as i32 - 18).max(0),
            ))?;
        }
        win.set_always_on_top(true)?;
        *bounds = Some((pos, size, full));
    }
    reply(app, json!({"type":"compact","compact":bounds.is_some()}));
    Ok(())
}
fn dispatch(app: &AppHandle, msg: Value) -> Result<()> {
    let op = msg["type"].as_str().context("Команда")?;
    let lib = app.state::<Library>();
    let win = app.get_webview_window("main").context("Окно закрыто")?;
    let frame = app.state::<Frame>();
    match op {
        "mini" => toggle_mini(app, &win, &frame)?,
        "tray" => frame.tray.store(msg["value"] == true, Ordering::Release),
        "state" => frame.play.set_text(if msg["playing"] == true {
            "Пауза"
        } else {
            "Слушать"
        })?,
        "title" => {
            let title = msg["text"].as_str().unwrap_or("aoi").replace('\0', "");
            win.set_title(&format!("{title}  •  aoi"))?;
            let label = title.chars().take(56).collect::<String>();
            frame.name.set_text(label.replace('&', "&&"))?;
            if let Some(t) = app.tray_by_id("player") {
                let _ = t.set_tooltip(Some(label));
            }
        }
        "cancel" => lib.cancel.store(true, Ordering::Release),
        "config" | "show" => lib.command(app, &msg, op)?,
        #[cfg(feature = "qa")]
        "qa" => {
            use std::io::Write;
            let dir = PathBuf::from(std::env::var_os("AOI_TEST").unwrap());
            writeln!(
                fs::OpenOptions::new()
                    .create(true)
                    .append(true)
                    .open(dir.join("report.txt"))?,
                "{}",
                msg["data"]
            )?;
            if msg["quit"] == true {
                app.exit(0)
            }
        }
        _ => {
            if lib.busy.swap(true, Ordering::AcqRel) {
                if op != "check" {
                    reply(
                        app,
                        json!({"type":"notice","text":"Дождись завершения текущей операции."}),
                    )
                }
                return Ok(());
            }
            lib.cancel.store(false, Ordering::Release);
            let result = lib.command(app, &msg, op);
            lib.busy.store(false, Ordering::Release);
            if lib.exit.load(Ordering::Acquire) {
                app.exit(0)
            }
            result?;
        }
    }
    Ok(())
}
#[tauri::command]
async fn message(app: AppHandle, msg: Value) {
    let backup = app.clone();
    if let Err(e) = tauri::async_runtime::spawn_blocking(move || {
        if let Err(error) = dispatch(&app, msg) {
            reply(&app, json!({"type":"error","error":error.to_string()}))
        }
    })
    .await
    {
        backup
            .state::<Library>()
            .busy
            .store(false, Ordering::Release);
        reply(&backup, json!({"type":"error","error":e.to_string()}));
    }
}
fn setup(app: &mut tauri::App) -> std::result::Result<(), Box<dyn std::error::Error>> {
    let name = MenuItem::with_id(app, "name", "aoi", false, None::<&str>)?;
    let play = MenuItem::with_id(app, "toggle", "Слушать", true, None::<&str>)?;
    let prev = MenuItem::with_id(app, "previous", "Предыдущий", true, None::<&str>)?;
    let next = MenuItem::with_id(app, "next", "Следующий", true, None::<&str>)?;
    let show = MenuItem::with_id(app, "show", "Открыть aoi", true, None::<&str>)?;
    let exit = MenuItem::with_id(app, "exit", "Выйти", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &name,
            &PredefinedMenuItem::separator(app)?,
            &prev,
            &play,
            &next,
            &PredefinedMenuItem::separator(app)?,
            &show,
            &exit,
        ],
    )?;
    TrayIconBuilder::with_id("player")
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("aoi")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => restore(app),
            "exit" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.close();
                }
            }
            op => reply(app, json!({"type":op})),
        })
        .on_tray_icon_event(|icon, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                restore(icon.app_handle())
            }
        })
        .build(app)?;
    app.manage(Frame {
        mini: Mutex::new(None),
        tray: false.into(),
        name,
        play,
    });
    let win = app.get_webview_window("main").unwrap();
    if let Some(m) = win.current_monitor()? {
        let area = m.work_area();
        let factor = m.scale_factor();
        let sz = area.size.to_logical::<f64>(factor);
        win.set_size(LogicalSize::new(
            1294f64.min(sz.width - 30.),
            831f64.min(sz.height - 30.),
        ))?;
        win.center()?;
    }
    desktop::round(&win.as_ref().window());
    win.show()?;
    #[cfg(not(feature = "qa"))]
    win.set_focus()?;
    Ok(())
}
fn main() {
    #[cfg(feature = "qa")]
    std::panic::set_hook(Box::new(|p| {
        let _ = fs::write(
            PathBuf::from(std::env::var_os("AOI_TEST").unwrap()).join("panic.txt"),
            p.to_string(),
        );
    }));
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| restore(app)))
        .plugin(
            tauri::plugin::Builder::<tauri::Wry>::new("preferences")
                .js_init_script(desktop::import())
                .build(),
        )
        .manage(Library::new())
        .register_asynchronous_uri_scheme_protocol("beats", |ctx, request, responder| {
            let app = ctx.app_handle().clone();
            tauri::async_runtime::spawn_blocking(move || {
                let result = if request.method() == "GET" {
                    app.state::<Library>().resource(request.uri().path())
                } else {
                    Err(anyhow::anyhow!("GET"))
                };
                let (status, mime, data) = match result {
                    Ok((mime, data)) => (200, mime, data),
                    Err(_) => (404, "text/plain", Vec::new()),
                };
                responder.respond(
                    tauri::http::Response::builder()
                        .status(status)
                        .header("Access-Control-Allow-Origin", "http://tauri.localhost")
                        .header("Content-Type", mime)
                        .header("X-Content-Type-Options", "nosniff")
                        .header("Cache-Control", "no-store")
                        .body(data)
                        .unwrap(),
                )
            });
        })
        .invoke_handler(tauri::generate_handler![message, desktop::account])
        .on_window_event(|w, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                let lib = w.state::<Library>();
                if lib.busy.load(Ordering::Acquire) {
                    lib.exit.store(true, Ordering::Release);
                    if lib.busy.load(Ordering::Acquire) {
                        api.prevent_close();
                        let _ = w.hide();
                    }
                }
            }
            WindowEvent::Resized(_) => {
                desktop::round(w);
                if w.try_state::<Frame>()
                    .is_some_and(|f| f.tray.load(Ordering::Acquire))
                    && w.is_minimized().unwrap_or(false)
                {
                    let _ = w.hide();
                }
            }
            _ => (),
        })
        .setup(setup);
    #[cfg(feature = "qa")]
    let builder = builder.on_page_load(|w, p| {
        if matches!(p.event(), tauri::webview::PageLoadEvent::Finished) {
            let path = PathBuf::from(std::env::var_os("AOI_TEST").unwrap()).join("qa.js");
            if let Ok(js) = fs::read_to_string(path) {
                let _ = w.eval(js);
            }
        }
    });
    builder.run(tauri::generate_context!()).expect("aoi");
}
