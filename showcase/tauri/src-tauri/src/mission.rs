// Local-only build (feature 21, part b): Mission Control, its own window. Made when asked for (the tray icon,
// reopening the app, or "bring up Mission Control"), destroyed when closed (Esc, its close button, the window's own
// close, or "close Mission Control"), with nothing kept alive behind it. The page asks the sidecar for what it shows;
// the shell only carries the messages.
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

pub(crate) const LABEL: &str = "mission";
const W: f64 = 1180.0;
const H: f64 = 820.0;
/// Why it is closing, said once to the sidecar (the window's own close and Destroyed come after).
static WHY: Mutex<Option<&'static str>> = Mutex::new(None);
static TOLD: AtomicBool = AtomicBool::new(false);
/// missionControl.hideFromSharing (the owner, 2026-11-28 17:53; default true, and true until the sidecar says).
static HIDE: AtomicBool = AtomicBool::new(true);

/// The setting, from the sidecar: kept for the next window, and applied to the open one.
pub(crate) fn sharing(app: &AppHandle, msg: &Value) {
    let hide = hide_from(msg);
    HIDE.store(hide, Ordering::SeqCst);
    if let Some(w) = app.get_webview_window(LABEL) {
        let _ = w.set_content_protected(hide);
    }
}

/// Only an explicit false lets the window be shared.
pub(crate) fn hide_from(msg: &Value) -> bool {
    msg.get("hide") != Some(&Value::Bool(false))
}

/// Opens Mission Control, or brings it to the front when it is open.
pub(crate) fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(LABEL) {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        crate::activate_window(app, LABEL);
        return;
    }
    let b = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("mission/index.html".into()))
        .title("Mission Control")
        .inner_size(W, H)
        .min_inner_size(900.0, 640.0)
        .resizable(true)
        .background_color(tauri::window::Color(6, 9, 15, 255))
        .content_protected(HIDE.load(Ordering::SeqCst))
        .visible(true)
        .focused(true);
    match b.build() {
        Ok(w) => {
            TOLD.store(false, Ordering::SeqCst);
            *WHY.lock().unwrap() = None;
            let app2 = app.clone();
            w.on_window_event(move |e| {
                if let tauri::WindowEvent::Destroyed = e {
                    told(&app2);
                }
            });
            crate::activate_window(app, LABEL);
        }
        Err(e) => eprintln!("Mission Control failed to open: {e}"),
    }
}

/// Closes it for good: the window and its page are destroyed, not hidden.
pub(crate) fn close(app: &AppHandle, why: &'static str) {
    if let Some(w) = app.get_webview_window(LABEL) {
        *WHY.lock().unwrap() = Some(why);
        let _ = w.destroy();
    }
}

fn told(app: &AppHandle) {
    if TOLD.swap(true, Ordering::SeqCst) {
        return;
    }
    let why = WHY.lock().unwrap().take().unwrap_or("window");
    crate::to_sidecar(app, &closed_msg(why));
}

pub(crate) fn closed_msg(why: &str) -> Value {
    json!({ "type": "mission_closed", "why": why })
}

/// A message from the sidecar for the page.
pub(crate) fn to_page(app: &AppHandle, msg: &Value) {
    if let Some(w) = app.get_webview_window(LABEL) {
        let _ = w.eval(page_js(msg));
    }
}

pub(crate) fn page_js(msg: &Value) -> String {
    format!("window.__mission&&__mission({msg})")
}

/// The page's Esc and close button.
#[tauri::command]
pub(crate) fn mission_close(app: AppHandle, why: Option<String>) {
    let why = match why.as_deref() {
        Some("esc") => "esc",
        _ => "button",
    };
    close(&app, why);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn closing_destroys_and_says_why_once() {
        assert_eq!(closed_msg("esc"), json!({ "type": "mission_closed", "why": "esc" }));
        let src = include_str!("mission.rs");
        let close_fn = &src[src.find("pub(crate) fn close(").unwrap()..src.find("fn told(").unwrap()];
        assert!(close_fn.contains("w.destroy()"), "closed means destroyed");
        assert!(!src.contains(concat!("w.", "hide()")), "never hidden");
        assert!(page_js(&json!({ "kind": "page" })).starts_with("window.__mission&&__mission("));
    }

    #[test]
    fn hidden_from_sharing_unless_the_setting_says_false() {
        assert!(HIDE.load(Ordering::SeqCst), "hidden until the sidecar says otherwise");
        assert!(hide_from(&json!({ "type": "mission_sharing", "hide": true })));
        assert!(hide_from(&json!({ "type": "mission_sharing" })));
        assert!(hide_from(&json!({ "type": "mission_sharing", "hide": "false" })));
        assert!(!hide_from(&json!({ "type": "mission_sharing", "hide": false })));
        let src = include_str!("mission.rs");
        assert!(src.contains(".content_protected(HIDE.load(Ordering::SeqCst))"), "applied as the window is made");
        assert!(include_str!("main.rs").contains("Some(\"mission_sharing\") => mission::sharing(app, &msg)"));
    }

    #[test]
    fn the_old_panel_is_gone_and_esc_closes_mission_control() {
        let main = include_str!("main.rs");
        for gone in ["PANEL_LABEL", "show_panel", "hide_panel", concat!("panel/", "index.html"), "panel_hide", "to_panel", "__panel"] {
            assert!(!main.contains(gone), "{gone} is gone");
        }
        assert!(main.contains("Some(\"panel\") => mission::show(app)"), "--panel opens Mission Control");
        assert!(include_str!("voice.rs").contains("crate::mission::close(&app2, \"esc\")"), "the global Esc closes it when it has the keyboard");
        assert!(!include_str!("../../build.sh").contains("../panel"), "not built in");
    }

    #[test]
    fn the_shell_opens_it_from_the_tray_the_reopen_and_the_phrase() {
        let main = include_str!("main.rs");
        assert!(main.contains("Some(\"mission_show\") => mission::show(app)"), "the phrase");
        assert!(main.contains("Some(\"mission_hide\") => mission::close(app, \"phrase\")"));
        assert!(main.contains("tauri::RunEvent::Reopen { .. } => mission::show(app)"), "reopening the app");
        let tray = &main[main.find(".on_tray_icon_event(").unwrap()..];
        assert!(tray[..400].contains("mission::show(tray.app_handle())"), "the tray icon");
    }
}
