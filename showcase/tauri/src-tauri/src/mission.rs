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

/// Opens Mission Control, or brings it to the front when it is open: minimised too (the owner, 2026-11-28 20:17: the
/// phrase was recognised but a minimised window stayed in the Dock). The phrase, the tray click, a second launch and
/// reopening the app all come here.
pub(crate) fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(LABEL) {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        bring_back(app);
        return;
    }
    #[allow(unused_mut)]
    let mut b = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("mission/index.html".into()))
        .title("Mission Control")
        .inner_size(W, H)
        .min_inner_size(900.0, 640.0)
        .resizable(true)
        .background_color(ground())
        .content_protected(HIDE.load(Ordering::SeqCst))
        .visible(true)
        .focused(true)
        .theme(Some(tauri::Theme::Dark));
    // The owner, 2026-11-29: no white title bar over the dark page. Transparent, so the window's own colour (the
    // page's ground) shows through, with the dark theme's title and buttons.
    #[cfg(target_os = "macos")]
    {
        b = b.title_bar_style(tauri::TitleBarStyle::Transparent);
    }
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

/// macOS: Roamies lives in the menu bar (an accessory app), and a window minimised there is not brought back by
/// tao's unminimize while the app isn't active. On the main thread, in this order: the app made active, the window
/// taken out of the Dock if it is in it (deminiaturize), then made key and put in front of every other app's windows.
/// The page's ground (`--ground` in mission.css), read when the shell is built, so the window's colour follows the
/// page's (BROKEN 40: the page went to #04080a and the window stayed #06090F).
fn ground() -> tauri::window::Color {
    ground_of(include_str!("../../../mission/mission.css")).unwrap_or(tauri::window::Color(0, 0, 0, 255))
}

fn ground_of(css: &str) -> Option<tauri::window::Color> {
    let at = css.find("--ground:")? + "--ground:".len();
    let hex = css[at..].trim_start().strip_prefix('#')?.get(..6)?;
    if !hex.bytes().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    let byte = |i: usize| u8::from_str_radix(&hex[i..i + 2], 16).ok();
    Some(tauri::window::Color(byte(0)?, byte(2)?, byte(4)?, 255))
}

fn bring_back(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    {
        let ptr = app.get_webview_window(LABEL).and_then(|w| w.ns_window().ok()).map(|p| p as usize);
        let _ = app.run_on_main_thread(move || unsafe {
            use objc2::runtime::{AnyObject, Bool};
            use objc2::{class, msg_send};
            let ns_app: *mut AnyObject = msg_send![class!(NSApplication), sharedApplication];
            let _: () = msg_send![ns_app, activateIgnoringOtherApps: Bool::YES];
            let Some(p) = ptr else { return };
            let win = p as *mut AnyObject;
            let mini: Bool = msg_send![win, isMiniaturized];
            if mini.as_bool() {
                let _: () = msg_send![win, deminiaturize: std::ptr::null::<AnyObject>()];
            }
            let _: () = msg_send![win, makeKeyAndOrderFront: std::ptr::null::<AnyObject>()];
            let _: () = msg_send![win, orderFrontRegardless];
        });
    }
    #[cfg(not(target_os = "macos"))]
    crate::activate_window(app, LABEL);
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
    fn the_title_bar_is_dark_like_the_page() {
        let src = include_str!("mission.rs");
        let build = &src[src.find("let mut b = WebviewWindowBuilder").unwrap()..src.find("match b.build()").unwrap()];
        assert!(build.contains(".theme(Some(tauri::Theme::Dark))"), "the dark theme's title and buttons");
        assert!(build.contains("b.title_bar_style(tauri::TitleBarStyle::Transparent)"), "transparent over the window's colour");
        assert!(build.contains(".background_color(ground())"), "the window's colour is the page's ground");
        let css = include_str!("../../../mission/mission.css");
        let g = ground_of(css).expect("mission.css gives --ground as #rrggbb");
        assert_eq!((ground().0, ground().1, ground().2, ground().3), (g.0, g.1, g.2, g.3), "read from the page's own file");
        assert_eq!(ground_of("a { --ground: #04080a; }").map(|c| (c.0, c.1, c.2, c.3)), Some((4, 8, 10, 255)));
        assert_eq!(ground_of("a { --ground:#FFBE55 }").map(|c| (c.0, c.1, c.2, c.3)), Some((255, 190, 85, 255)));
        assert!(ground_of("a { --ground: var(--x); }").is_none() && ground_of("a { --ground: #04zz0a; }").is_none());
        assert!(ground_of("a { --well: #061014; }").is_none());
    }

    #[test]
    fn a_minimised_window_is_brought_back_by_every_way_in() {
        let src = include_str!("mission.rs");
        let show_fn = &src[src.find("pub(crate) fn show(").unwrap()..src.find("let mut b = WebviewWindowBuilder").unwrap()];
        assert!(show_fn.contains("w.unminimize()") && show_fn.contains("bring_back(app);"), "the open window: unminimised and brought back");
        let back = &src[src.find("fn bring_back(").unwrap()..src.find("/// Closes it for good").unwrap()];
        let (act, deminiaturize, front) = (back.find("activateIgnoringOtherApps").unwrap(), back.find("deminiaturize:").unwrap(), back.find("makeKeyAndOrderFront:").unwrap());
        assert!(act < deminiaturize && deminiaturize < front, "active first, then out of the Dock, then in front");
        assert!(back.contains("isMiniaturized"));
        let main = include_str!("main.rs");
        for way in ["Some(\"mission_show\") => mission::show(app)", "mission::show(tray.app_handle())", "tauri::RunEvent::Reopen { .. } => mission::show(app)", "None => mission::show(app)"] {
            assert!(main.contains(way), "{way}");
        }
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
