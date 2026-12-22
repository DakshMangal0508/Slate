use std::io::{Read, Write};
use std::net::TcpListener;
use std::process::Command;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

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
                    if let Some(win) = app.get_webview_window("main") {
                        let _ = win.unminimize();
                        let _ = win.show();
                        let _ = win.set_focus();
                    }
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
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_platform_info,
            open_external_url,
            start_oauth_loopback
        ])
        .run(tauri::generate_context!())
        .expect("error while running slate desktop app");
}
