use std::io::{Read, Write};
use std::net::TcpListener;
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    WindowEvent,
};

struct DesktopState {
    close_to_tray: AtomicBool,
    quitting: AtomicBool,
    hotkey_registered: AtomicBool,
}

fn focus_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[tauri::command]
fn get_desktop_status(state: State<'_, DesktopState>) -> serde_json::Value {
    serde_json::json!({
        "hotkey": "Ctrl+Shift+Space",
        "hotkeyRegistered": state.hotkey_registered.load(Ordering::Relaxed),
        "closeToTray": state.close_to_tray.load(Ordering::Relaxed)
    })
}

#[tauri::command]
fn set_close_to_tray(enabled: bool, state: State<'_, DesktopState>) {
    state.close_to_tray.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
fn get_platform_info() -> serde_json::Value {
    serde_json::json!({
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "runtime": "tauri-v2"
    })
}

/// Opens an HTTPS URL in the user's default system browser without shell interpolation.
#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let parsed = tauri::Url::parse(&url).map_err(|e| format!("Invalid URL: {e}"))?;
    if parsed.scheme() != "https" {
        return Err("Only https:// URLs may be opened externally.".into());
    }
    let href = parsed.to_string();

    #[cfg(target_os = "windows")]
    {
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &href])
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&href)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(&href)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    Ok(())
}

fn extract_calendar_status(request_line: &str) -> String {
    let path = request_line.split_whitespace().nth(1).unwrap_or("");
    let full = format!("http://127.0.0.1{path}");
    if let Ok(parsed) = tauri::Url::parse(&full) {
        for (k, v) in parsed.query_pairs() {
            if k == "calendar" {
                return v.into_owned();
            }
        }
    }
    "error".to_string()
}

/// Starts a single-use localhost loopback listener for desktop OAuth2 callbacks.
/// Returns the ephemeral redirect URL to pass to the Supabase OAuth Edge Function.
#[tauri::command]
fn start_oauth_loopback(app: AppHandle) -> Result<serde_json::Value, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Could not bind local OAuth listener: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Could not read local port: {e}"))?
        .port();
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Could not configure listener: {e}"))?;

    let redirect_url = format!("http://127.0.0.1:{port}/oauth-callback");

    std::thread::spawn(move || {
        let deadline = Instant::now() + Duration::from_secs(180);
        while Instant::now() < deadline {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut buf = [0u8; 4096];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    let req_text = String::from_utf8_lossy(&buf[..n]);
                    let first_line = req_text.lines().next().unwrap_or("");
                    if !first_line.contains("/oauth-callback") {
                        let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                        continue;
                    }
                    let status = extract_calendar_status(first_line);
                    let ok = status == "connected" || status == "outlook-connected";
                    let heading = if ok {
                        "Calendar connected"
                    } else if status.contains("cancelled") {
                        "Sign-in cancelled"
                    } else {
                        "Could not connect calendar"
                    };
                    let body = format!(
                        "<!doctype html><html><head><meta charset=\"utf-8\"><title>Slate</title><style>body{{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0F172A;color:#F8FAFC;font-family:system-ui,-apple-system,sans-serif;text-align:center}}.card{{padding:32px 36px;border-radius:20px;background:#1E293B;border:1px solid rgba(255,255,255,.12);max-width:360px}}h1{{font-size:20px;margin:0 0 8px}}p{{font-size:13px;color:#94A3B8;margin:0}}</style></head><body><div class=\"card\"><h1>{heading}</h1><p>You can close this browser tab and return to Slate.</p></div></body></html>"
                    );
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    let _ = stream.write_all(resp.as_bytes());
                    let _ = stream.flush();

                    let _ = app.emit("slate-oauth-callback", serde_json::json!({ "status": status }));
                    focus_main_window(&app);
                    break;
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(120));
                }
                Err(_) => break,
            }
        }
    });

    Ok(serde_json::json!({
        "port": port,
        "redirectUrl": redirect_url
    }))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .manage(DesktopState {
            close_to_tray: AtomicBool::new(true),
            quitting: AtomicBool::new(false),
            hotkey_registered: AtomicBool::new(false),
        })
        .plugin(tauri_plugin_notification::init());

    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            focus_main_window(app);
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.app_handle().state::<DesktopState>();
                if state.close_to_tray.load(Ordering::Relaxed)
                    && !state.quitting.load(Ordering::Relaxed)
                {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        });

    builder
        .setup(|app| {
            #[cfg(desktop)]
            {
                let show_item = MenuItem::with_id(app, "show", "Show Slate", true, None::<&str>)?;
                let capture_item = MenuItem::with_id(
                    app,
                    "quick_capture",
                    "Quick Capture (Ctrl+Shift+Space)",
                    true,
                    None::<&str>,
                )?;
                let focus_item =
                    MenuItem::with_id(app, "start_focus", "Start 25m Focus", true, None::<&str>)?;
                let today_item =
                    MenuItem::with_id(app, "today", "Jump to Today", true, None::<&str>)?;
                let sep = PredefinedMenuItem::separator(app)?;
                let quit_item = MenuItem::with_id(app, "quit", "Quit Slate", true, None::<&str>)?;

                let menu = Menu::with_items(
                    app,
                    &[
                        &show_item,
                        &capture_item,
                        &focus_item,
                        &today_item,
                        &sep,
                        &quit_item,
                    ],
                )?;

                let mut tray = TrayIconBuilder::with_id("slate-tray")
                    .tooltip("Slate")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "show" => focus_main_window(app),
                        "quick_capture" => {
                            focus_main_window(app);
                            let _ = app.emit(
                                "slate-tray-action",
                                serde_json::json!({ "action": "quick-capture" }),
                            );
                        }
                        "start_focus" => {
                            focus_main_window(app);
                            let _ = app.emit(
                                "slate-tray-action",
                                serde_json::json!({ "action": "start-focus" }),
                            );
                        }
                        "today" => {
                            focus_main_window(app);
                            let _ = app.emit(
                                "slate-tray-action",
                                serde_json::json!({ "action": "today" }),
                            );
                        }
                        "quit" => {
                            app.state::<DesktopState>()
                                .quitting
                                .store(true, Ordering::Relaxed);
                            app.exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            focus_main_window(tray.app_handle());
                        }
                    });

                if let Some(icon) = app.default_window_icon() {
                    tray = tray.icon(icon.clone());
                }
                let _ = tray.build(app)?;

                use tauri_plugin_global_shortcut::{
                    Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
                };
                let shortcut =
                    Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
                let registered = app
                    .global_shortcut()
                    .on_shortcut(shortcut, |app, _shortcut, event| {
                        if event.state() == ShortcutState::Pressed {
                            focus_main_window(app);
                            let _ = app.emit(
                                "slate-tray-action",
                                serde_json::json!({ "action": "quick-capture" }),
                            );
                        }
                    })
                    .is_ok();
                app.state::<DesktopState>()
                    .hotkey_registered
                    .store(registered, Ordering::Relaxed);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_platform_info,
            get_desktop_status,
            set_close_to_tray,
            open_external_url,
            start_oauth_loopback
        ])
        .run(tauri::generate_context!())
        .expect("error while running slate desktop app");
}
