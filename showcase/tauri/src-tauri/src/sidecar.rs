// The Node sidecar (the agent): finding Node, starting it and reading its messages.

use super::*;
use std::io::{BufRead, BufReader};
use std::sync::Arc;

/// Local-only build: switches that exist only for tests (CLAUDE.md: no test-only switch may be reachable in the installed app). The
/// shell takes them out of the environment of every process it starts (the sidecar, and through it pi and the
/// hands helper; the voice helper; the hands helper's one-shot checks), so only a test that starts the sidecar or a
/// helper itself can set them. LADOA_FAKE_CLAUDE puts a module in the claude program's place (mask-cc-run);
/// LADOA_COMPACT_AT folds the conversation early; LADOA_THINKING and LADOA_USAGE are for measuring (the second
/// writes tool calls to the log); LADOA_VOICE_DRYRUN(_TEXT) make the voice helper "hear" a given text;
/// LADOA_NET_OBSERVE logs every connection the network guard sees and LADOA_NET_TRY makes one to a given host
/// (netguard-run; both also compiled out of the bundled sidecar).
pub(crate) const TEST_ONLY_ENV: &[&str] = &[
    "LADOA_FAKE_CLAUDE", "LADOA_COMPACT_AT", "LADOA_THINKING", "LADOA_USAGE", "LADOA_VOICE_DRYRUN", "LADOA_VOICE_DRYRUN_TEXT",
    "LADOA_NET_OBSERVE", "LADOA_NET_TRY",
    // Local-only build (the owner, 2026-12-02): the port of a test's stand-in Super Productivity (never the real one).
    "LADOA_SP_PORT",
    // Local-only build (the owner, 2026-12-03): makes the sidecar block its loop or lose a request (watchdog-run).
    "LADOA_TEST_STUCK",
    // Round 3, item 3, step 4: a test's stand-in Venice on 127.0.0.1 in place of https://api.venice.ai (venice-run).
    "LADOA_TEST_VENICE",
    // Local-only build (the owner's second queue, item 6): the bench's clock (sidecar/bench/clock.mjs, which the app never loads).
    "BENCH_NOW",
    // 2026-12-07 (the owner: run tests independent of the hour and of a busy Mac): where a run test asks that clock to jump.
    "BENCH_NOW_FILE",
];
/// Cleared in release builds only: the Linux smoke test in CI runs the debug app in a throwaway data folder.
/// LADOA_ROOT moves the one root, ~/Ladoa, with all of Ladoa's data (round 3, item 4).
pub(crate) const RELEASE_CLEARS: &[&str] = &["LADOA_ROOT"];
/// Set by the shell on Linux only; elsewhere an inherited value is taken out.
const LINUX_ONLY_ENV: &[&str] = &["LADOA_SESSION", "LADOA_LAUNCH"];
/// Local-only build (the owner, 2026-11-27 19:01): variables that load code, redirect or intercept traffic, or log
/// requests, taken out for the sidecar and every helper. LADOA_BG turned background mode off for opening apps and
/// the hands helpers; it had no setting, so background mode is now always on.
pub(crate) const CLEARED_ENV: &[&str] = &[
    "NODE_OPTIONS", "NODE_USE_ENV_PROXY",
    "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY",
    "http_proxy", "https_proxy", "all_proxy", "no_proxy",
    "NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED", "SSL_CERT_FILE", "SSL_CERT_DIR",
    "LADOA_BG",
];
/// Every variable starting with one of these, in any case: the API keys, addresses, headers and logging the
/// Anthropic and OpenAI libraries read.
pub(crate) const CLEARED_PREFIXES: &[&str] = &["ANTHROPIC_", "OPENAI_"];

/// What every process the shell starts loses from the shell's own environment: the test switches, the traffic
/// redirects, and (outside Linux) the Linux-only values.
pub(crate) fn clean_env(cmd: &mut Command) -> &mut Command {
    for k in TEST_ONLY_ENV.iter().chain(CLEARED_ENV) {
        cmd.env_remove(k);
    }
    for (k, _) in std::env::vars_os() {
        let name = k.to_string_lossy().to_ascii_uppercase();
        if CLEARED_PREFIXES.iter().any(|p| name.starts_with(p)) {
            cmd.env_remove(&k);
        }
    }
    if !cfg!(debug_assertions) {
        for k in RELEASE_CLEARS {
            cmd.env_remove(k);
        }
    }
    if !cfg!(target_os = "linux") {
        for k in LINUX_ONLY_ENV {
            cmd.env_remove(k);
        }
    }
    cmd
}

/// The sidecar's command: Node, the script, what the shell sets, and clean_env's variables taken out.
fn sidecar_command(node: &std::path::Path, script: &std::path::Path, version: &str, hands: &str) -> Command {
    let mut cmd = Command::new(node);
    // LADOA_SHELL: the sidecar starts only when the shell runs it, or in a throwaway home (startgate.mjs; the owner, 2026-12-08).
    cmd.arg(script).env("LADOA_VERSION", version).env("LADOA_HANDS", hands).env("LADOA_SHELL", "1");
    // Linux: "x11" or "wayland", for what the sidecar offers and how it words things (platform.mjs).
    #[cfg(target_os = "linux")]
    cmd.env("LADOA_SESSION", crate::linux::session().name()).env("LADOA_LAUNCH", crate::linux::launch_command());
    clean_env(&mut cmd);
    cmd
}

fn find_node() -> Option<PathBuf> {
    // Local-only build: debug builds only, another program in the sidecar's place (bench/realrun.sh starts bench/relay.mjs this way).
    #[cfg(debug_assertions)]
    if let Ok(p) = std::env::var("LADOA_NODE") {
        return Some(PathBuf::from(p));
    }
    // The Node.js shipped inside the app (bundle.externalBin), so users don't need Node installed.
    if let Some(p) = helper_binary("node") {
        return Some(p);
    }
    // GUI apps don't get the shell's PATH on macOS, so check the usual installs too.
    let exe = "node";
    let mut dirs: Vec<PathBuf> = std::env::var_os("PATH").map(|p| std::env::split_paths(&p).collect()).unwrap_or_default();
    for d in ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"] {
        dirs.push(PathBuf::from(d));
    }
    dirs.into_iter().map(|d| d.join(exe)).find(|p| p.is_file())
}

fn sidecar_script(app: &AppHandle) -> Option<PathBuf> {
    let bundled = app.path().resource_dir().map(|d| d.join("sidecar").join("sidekick.mjs"));
    match bundled {
        Ok(p) if p.is_file() => Some(p),
        #[cfg(debug_assertions)]
        _ => Some(PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/../sidecar/sidekick.mjs"))),
        #[cfg(not(debug_assertions))]
        _ => None,
    }
}

// Set once the app is quitting: the sidecar then exits on purpose and must not be restarted.
pub(crate) static QUITTING: AtomicBool = AtomicBool::new(false);
// Bumped per spawn, so a process replaced by a manual restart doesn't trigger an automatic one.
static GENERATION: AtomicUsize = AtomicUsize::new(0);
static CRASHES: Mutex<Vec<Instant>> = Mutex::new(Vec::new());
const BACKOFF_SECS: [u64; 3] = [1, 3, 10];
// Local-only build (the owner, 2026-12-03): what the next sidecar is told when the watchdog ended the last one.
static RESTART_NOTE: Mutex<Option<Value>> = Mutex::new(None);

pub(crate) fn spawn_sidecar(app: &AppHandle) {
    let Some(node) = find_node() else {
        fallback_menu(app, "Ladoa is missing a part; reinstall it");
        return;
    };
    let Some(script) = sidecar_script(app) else {
        fallback_menu(app, "Ladoa is missing a part; reinstall it");
        return;
    };
    // BROKEN M76: what the last one asked goes with it, before the new one can ask anything.
    to_overlays(app, &json!({ "kind": "asker_gone" }));
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    let stderr = log_stdio(LOG_SIDECAR);
    let hands = helper_binary("ladoa-hands").map(|p| p.to_string_lossy().into_owned()).unwrap_or_default();
    let mut cmd = sidecar_command(&node, &script, &app.package_info().version.to_string(), &hands);
    cmd.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(stderr);
    if let Some(dir) = script.parent() {
        cmd.current_dir(dir);
    }
    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            fallback_menu(app, &format!("Ladoa failed to start: {e}"));
            return;
        }
    };
    // Local-only build (feature 24, fix 4): its input is written by a thread of its own (pipe.rs).
    *app.state::<Sidecar>().0.lock().unwrap() = child.stdin.take().map(|i| PipeWriter::new(i, "sidecar"));
    if let Some(note) = RESTART_NOTE.lock().unwrap().take() {
        to_sidecar(app, &note);
    }
    let stdout = child.stdout.take().expect("piped stdout");
    let app = app.clone();
    // Local-only build (the owner, 2026-12-03): the watchdog (watchdog.rs). The child is shared with it, and reaped
    // only here, so it never signals a process number that is no longer this sidecar's.
    let child = Arc::new(Mutex::new(child));
    let beat = Arc::new(Mutex::new(watchdog::Beat::new(Instant::now())));
    let exited = Arc::new(AtomicBool::new(false));
    let fired = Arc::new(AtomicBool::new(false));
    {
        let (child, beat, exited, fired) = (child.clone(), beat.clone(), exited.clone(), fired.clone());
        thread::spawn(move || {
            let alive = || !QUITTING.load(Ordering::SeqCst) && GENERATION.load(Ordering::SeqCst) == generation && !exited.load(Ordering::SeqCst);
            watchdog::watch(child, beat, alive, watchdog::TIMING, |b, since| {
                fired.store(true, Ordering::SeqCst);
                if let Some(data) = watchdog::data_dir() {
                    let err_log = data.join(LOG_SIDECAR);
                    if let Err(e) = watchdog::keep(&data, &err_log, b, since, std::time::SystemTime::now()) {
                        eprintln!("watchdog: couldn't keep what was known: {e}");
                    }
                }
            });
        });
    }
    thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            let msg = serde_json::from_str::<Value>(&line).ok();
            if beat.lock().unwrap().seen(msg.as_ref(), Instant::now()) {
                continue; // a heartbeat is for the watchdog only
            }
            let Some(msg) = msg else { continue };
            let app2 = app.clone();
            let _ = app.run_on_main_thread(move || handle_sidecar(&app2, msg));
        }
        while matches!(child.lock().unwrap().try_wait(), Ok(None)) {
            thread::sleep(Duration::from_millis(50));
        }
        exited.store(true, Ordering::SeqCst);
        *app.state::<Sidecar>().0.lock().unwrap() = None;
        if QUITTING.load(Ordering::SeqCst) || GENERATION.load(Ordering::SeqCst) != generation {
            return;
        }
        {
            let app2 = app.clone();
            let _ = app.run_on_main_thread(move || to_overlays(&app2, &json!({ "kind": "asker_gone" })));
        }
        if fired.load(Ordering::SeqCst) {
            let b = beat.lock().unwrap();
            *RESTART_NOTE.lock().unwrap() = Some(json!({ "type": "restarted", "why": "stuck", "request": b.request(), "within": b.within }));
        }
        let attempt = {
            let mut crashes = CRASHES.lock().unwrap();
            crashes.retain(|t| t.elapsed() < Duration::from_secs(300));
            crashes.push(Instant::now());
            crashes.len()
        };
        let app2 = app.clone();
        if attempt > BACKOFF_SECS.len() {
            RESTART_NOTE.lock().unwrap().take();
            let _ = app.run_on_main_thread(move || fallback_menu(&app2, "Ladoa stopped"));
            return;
        }
        thread::sleep(Duration::from_secs(BACKOFF_SECS[attempt - 1]));
        if QUITTING.load(Ordering::SeqCst) || GENERATION.load(Ordering::SeqCst) != generation {
            return;
        }
        let _ = app.run_on_main_thread(move || spawn_sidecar(&app2));
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    // The shell takes the test switches out of the sidecar's environment: what the started process sees.
    #[cfg(unix)]
    #[test]
    fn the_shell_clears_test_switches_and_redirects_for_the_sidecar() {
        for k in TEST_ONLY_ENV.iter().chain(RELEASE_CLEARS).chain(LINUX_ONLY_ENV) {
            std::env::set_var(k, "/tmp/ladoa-test-switch.mjs");
        }
        for k in CLEARED_ENV {
            std::env::set_var(k, "http://proxy.example:8080");
        }
        let prefixed = ["ANTHROPIC_BASE_URL", "ANTHROPIC_API_KEY", "ANTHROPIC_LOG", "ANTHROPIC_CUSTOM_HEADERS", "OPENAI_BASE_URL", "OPENAI_API_KEY", "OPENAI_LOG", "OPENAI_ORG_ID", "anthropic_lowercase"];
        for k in prefixed {
            std::env::set_var(k, "http://elsewhere.example");
        }
        std::env::set_var("LADOA_SAY_VOICE", "Daniel");
        std::env::set_var("LADOA_ANTHROPIC_NOTE", "kept");
        // `env env` prints the environment it was given: the sidecar's command with env in Node's and the script's place.
        let env = std::path::Path::new("/usr/bin/env");
        let out = sidecar_command(env, env, "9.9.9", "/x/ladoa-hands").output().expect("env runs");
        let seen = String::from_utf8_lossy(&out.stdout).into_owned();
        let has = |k: &str| seen.lines().any(|l| l.starts_with(&format!("{k}=")));
        for k in TEST_ONLY_ENV {
            assert!(!has(k), "{k} reached the sidecar");
        }
        assert!(!has("LADOA_FAKE_CLAUDE"));
        for k in CLEARED_ENV.iter().chain(&prefixed) {
            assert!(!has(k), "{k} reached the sidecar");
        }
        assert!(!seen.lines().any(|l| { let u = l.to_ascii_uppercase(); u.starts_with("ANTHROPIC_") || u.starts_with("OPENAI_") }));
        assert!(has("LADOA_ANTHROPIC_NOTE"), "only names that start with the prefix go");
        assert_eq!(has("LADOA_ROOT"), cfg!(debug_assertions), "LADOA_ROOT: debug builds only");
        for k in LINUX_ONLY_ENV {
            assert_eq!(has(k), cfg!(target_os = "linux"), "{k}: Linux only, set by the shell");
        }
        assert!(seen.lines().any(|l| l == "LADOA_VERSION=9.9.9") && seen.lines().any(|l| l == "LADOA_HANDS=/x/ladoa-hands"));
        assert!(seen.lines().any(|l| l == "LADOA_SHELL=1"), "the shell marks its own start of the sidecar (startgate.mjs)");
        assert!(seen.lines().any(|l| l == "LADOA_SAY_VOICE=Daniel"), "the rest passes through");
        // The helpers the shell starts go through the same function.
        let out = clean_env(&mut Command::new(env)).output().expect("env runs");
        let seen = String::from_utf8_lossy(&out.stdout).into_owned();
        for k in TEST_ONLY_ENV.iter().chain(CLEARED_ENV).chain(&prefixed) {
            assert!(!seen.lines().any(|l| l.starts_with(&format!("{k}="))), "{k} reached a helper");
        }
        for k in TEST_ONLY_ENV.iter().chain(RELEASE_CLEARS).chain(LINUX_ONLY_ENV).chain(CLEARED_ENV).chain(&prefixed) {
            std::env::remove_var(k);
        }
        std::env::remove_var("LADOA_SAY_VOICE");
        std::env::remove_var("LADOA_ANTHROPIC_NOTE");
    }

    // Every process the shell starts from one of Ladoa's own programs goes through clean_env.
    #[test]
    fn every_helper_start_goes_through_clean_env() {
        let src = |f: &str| std::fs::read_to_string(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src").join(f)).unwrap();
        for (file, starts) in [("main.rs", 4), ("voice.rs", 1)] {
            let text = src(file);
            let cleared = text.matches("clean_env(").count();
            let all = text.matches("Command::new(bin)").count();
            assert_eq!((cleared, all), (starts, starts), "{file}: every Command::new(bin) goes through clean_env");
        }
    }
}
