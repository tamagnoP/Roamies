// Local-only build (the owner, 2026-12-03, turn 2; plan 2026-12-02_2210_watchdog-plan.md): the watchdog's shell half.
//
// The sidecar sends a heartbeat every 5 s (sidecar/watchdog.mjs): {"type":"alive","within":<limits.watchdogSeconds>,
// "doing":{...}}, and {"holdFor":<seconds>} before work that blocks its loop on purpose. Every line it sends counts as
// alive. A sidecar that has sent nothing for `within` seconds (plus a hold, once) is frozen: a line goes in
// ~/Roamies/records/sidecar.log, what is known is kept in ~/Roamies/records/stuck/<time>/, and after 3 s it is ended (SIGTERM, then
// SIGKILL after 3 s more). The restart that exists for a crash then starts a new one (sidecar.rs), which is told why.
// Only time the Mac is awake counts (Instant doesn't run during sleep), with 120 s of grace after a start and 30 s
// after a wake. 0 is off. The shell never reads the settings files: the sidecar sends the value.

use serde_json::{json, Value};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::process::Child;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

pub(crate) const DEFAULT_WITHIN: u64 = 60;
/// The most a hold may add, whatever the sidecar asks (12 git commands at the longest gitTimeoutSeconds).
const MOST_HOLD: u64 = 7200;
const ERR_TAIL: u64 = 64 * 1024;
const ACTIVITY_LINES: usize = 200;

#[derive(Clone, Copy)]
pub(crate) struct Timing {
    pub tick: Duration,
    pub start_grace: Duration,
    pub wake_grace: Duration,
    pub before_term: Duration,
    pub before_kill: Duration,
}
pub(crate) const TIMING: Timing = Timing {
    tick: Duration::from_secs(1),
    start_grace: Duration::from_secs(120),
    wake_grace: Duration::from_secs(30),
    before_term: Duration::from_secs(3),
    before_kill: Duration::from_secs(3),
};

/// What the shell knows of the sidecar's last signs of life.
#[derive(Clone)]
pub(crate) struct Beat {
    pub last: Instant,
    pub within: u64,
    pub hold: u64,
    pub hold_why: String,
    pub doing: Value,
}

impl Beat {
    pub(crate) fn new(now: Instant) -> Self {
        Beat { last: now, within: DEFAULT_WITHIN, hold: 0, hold_why: String::new(), doing: Value::Null }
    }
    /// A line from the sidecar (msg: its JSON, when it was one). → whether it was a heartbeat, which goes no further.
    pub(crate) fn seen(&mut self, msg: Option<&Value>, now: Instant) -> bool {
        self.last = now;
        self.hold = 0;
        let Some(m) = msg.filter(|m| m.get("type").and_then(Value::as_str) == Some("alive")) else { return false };
        if let Some(w) = m.get("within").and_then(Value::as_u64) {
            self.within = w;
        }
        if let Some(d) = m.get("doing") {
            self.doing = d.clone();
        }
        if let Some(h) = m.get("holdFor").and_then(Value::as_u64) {
            self.hold = h.min(MOST_HOLD);
            self.hold_why = m.get("why").and_then(Value::as_str).unwrap_or("").chars().take(40).collect();
        }
        true
    }
    /// Whether a request was in flight at the last heartbeat.
    pub(crate) fn request(&self) -> bool {
        self.doing.get("requests").and_then(Value::as_array).is_some_and(|r| !r.is_empty())
    }
}

/// The decision: frozen when nothing has come for `within` seconds plus the hold, outside a grace; never when off (0).
pub(crate) fn frozen(since_last: Duration, within: u64, hold: u64, in_grace: bool) -> bool {
    within > 0 && !in_grace && since_last >= Duration::from_secs(within.saturating_add(hold))
}

/// Watches one sidecar until `alive()` says it is no longer the one to watch, or it is frozen: then `fired(beat,
/// seconds since its last line)` (the log line and what is kept), and it is ended.
pub(crate) fn watch(child: Arc<Mutex<Child>>, beat: Arc<Mutex<Beat>>, alive: impl Fn() -> bool, t: Timing, fired: impl FnOnce(&Beat, u64)) {
    let started = Instant::now();
    let mut grace_until = started + t.start_grace;
    let (mut wall, mut mono) = (SystemTime::now(), started);
    loop {
        std::thread::sleep(t.tick);
        if !alive() {
            return;
        }
        let (w, m) = (SystemTime::now(), Instant::now());
        // A wake: the wall clock ran on while the Mac slept, Instant didn't.
        if w.duration_since(wall).unwrap_or_default() > m.duration_since(mono) + Duration::from_secs(5) {
            grace_until = m + t.wake_grace;
        }
        (wall, mono) = (w, m);
        let b = beat.lock().unwrap().clone();
        let since = m.duration_since(b.last);
        if frozen(since, b.within, b.hold, m < grace_until) {
            fired(&b, since.as_secs());
            std::thread::sleep(t.before_term);
            end(&child, t.before_kill);
            return;
        }
    }
}

/// Asked to end (SIGTERM), then killed if it is still there. Never a process already reaped.
pub(crate) fn end(child: &Arc<Mutex<Child>>, before_kill: Duration) {
    #[cfg(unix)]
    {
        extern "C" {
            fn kill(pid: i32, sig: i32) -> i32;
        }
        let mut c = child.lock().unwrap();
        if !matches!(c.try_wait(), Ok(None)) {
            return;
        }
        // SAFETY: a plain signal to our own child, which has not been reaped (try_wait above), so its pid is still its.
        unsafe { kill(c.id() as i32, 15) };
        drop(c);
        let until = Instant::now() + before_kill;
        while Instant::now() < until {
            if !matches!(child.lock().unwrap().try_wait(), Ok(None)) {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }
    #[cfg(not(unix))]
    let _ = before_kill;
    let mut c = child.lock().unwrap();
    if matches!(c.try_wait(), Ok(None)) {
        let _ = c.kill();
    }
}

/// Round 3, item 4: the one root, ~/Roamies (ROAMIES_ROOT in debug builds, as the sidecar's paths.mjs has it).
pub(crate) fn root_dir() -> Option<PathBuf> {
    #[cfg(debug_assertions)]
    if let Some(d) = std::env::var_os("ROAMIES_ROOT") {
        return Some(PathBuf::from(d));
    }
    std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(|h| PathBuf::from(h).join(ROOT_NAME))
}
/// The root's folder name (paths.mjs ROOT_NAME).
pub(crate) const ROOT_NAME: &str = "Roamies";
/// Where the records are: the activity log (activity/), the two logs the shell writes, and stuck/. Made (the root
/// owner-only, 0700) when missing.
pub(crate) fn data_dir() -> Option<PathBuf> {
    let root = root_dir()?;
    let records = root.join("records");
    if !records.is_dir() {
        let _ = std::fs::create_dir_all(&records);
        private(&root, 0o700);
        private(&records, 0o700);
    }
    Some(records)
}

/// The time in UTC, for a folder's name and the log line: 2026-12-03_075100Z.
pub(crate) fn stamp(t: SystemTime) -> String {
    let secs = t.duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let (days, rest) = (secs / 86_400, secs % 86_400);
    // Days since 1970-01-01 to a civil date (Howard Hinnant's algorithm).
    let z = days as i64 + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02}_{:02}{:02}{:02}Z", rest / 3600, rest % 3600 / 60, rest % 60)
}

/// The log line, and what is kept to find the cause: the last heartbeat's `doing` and hold, the end of the error
/// stream (err_log) and of the newest activity log (in data/activity). → the folder, data/stuck/<stamp>.
pub(crate) fn keep(data: &Path, err_log: &Path, b: &Beat, since: u64, now: SystemTime) -> std::io::Result<PathBuf> {
    let when = stamp(now);
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(err_log) {
        let _ = writeln!(f, "[watchdog] {when} no line from the sidecar for {since} s (within {}, hold {}): ending it; doing {}", b.within, b.hold, b.doing);
    }
    let dir = data.join("stuck").join(&when);
    std::fs::create_dir_all(&dir)?;
    private(&dir, 0o700);
    let what = json!({ "secondsSinceLastLine": since, "within": b.within, "holdFor": b.hold, "holdWhy": b.hold_why, "doing": b.doing });
    write_private(&dir.join("doing.json"), format!("{what:#}\n").as_bytes())?;
    write_private(&dir.join("sidekick-log-tail.txt"), &tail_bytes(err_log, ERR_TAIL))?;
    let newest = std::fs::read_dir(data.join("activity")).ok().and_then(|r| {
        r.filter_map(Result::ok)
            .filter(|e| e.path().extension().is_some_and(|x| x == "log"))
            .max_by_key(|e| e.metadata().and_then(|m| m.modified()).unwrap_or(UNIX_EPOCH))
            .map(|e| e.path())
    });
    let lines = newest.map(|p| last_lines(&tail_bytes(&p, 4 * 1024 * 1024), ACTIVITY_LINES)).unwrap_or_default();
    write_private(&dir.join("activity-tail.log"), &lines)?;
    Ok(dir)
}

fn tail_bytes(p: &Path, most: u64) -> Vec<u8> {
    let Ok(mut f) = std::fs::File::open(p) else { return Vec::new() };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let _ = f.seek(SeekFrom::Start(len.saturating_sub(most)));
    let mut out = Vec::new();
    let _ = f.read_to_end(&mut out);
    out
}

fn last_lines(bytes: &[u8], n: usize) -> Vec<u8> {
    let text = String::from_utf8_lossy(bytes);
    let lines: Vec<&str> = text.lines().collect();
    let mut out = lines[lines.len().saturating_sub(n)..].join("\n");
    if !out.is_empty() {
        out.push('\n');
    }
    out.into_bytes()
}

fn write_private(p: &Path, bytes: &[u8]) -> std::io::Result<()> {
    std::fs::write(p, bytes)?;
    private(p, 0o600);
    Ok(())
}

fn private(p: &Path, mode: u32) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(p, std::fs::Permissions::from_mode(mode));
    }
    #[cfg(not(unix))]
    let _ = (p, mode);
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{Command, Stdio};

    #[test]
    fn the_decision() {
        let s = Duration::from_secs;
        assert!(!frozen(s(59), 60, 0, false));
        assert!(frozen(s(60), 60, 0, false));
        assert!(!frozen(s(600), 0, 0, false), "0 is off");
        assert!(!frozen(s(90), 60, 0, true), "not in a grace");
        assert!(!frozen(s(100), 60, 360, false), "a hold adds to the deadline");
        assert!(frozen(s(420), 60, 360, false));
    }

    #[test]
    fn a_heartbeat_and_a_hold() {
        let t0 = Instant::now();
        let mut b = Beat::new(t0);
        assert_eq!(b.within, 60);
        let alive = json!({ "type": "alive", "within": 0, "doing": { "requests": [{ "id": "r1", "route": "local" }], "tool": null } });
        assert!(b.seen(Some(&alive), t0));
        assert_eq!(b.within, 0);
        assert!(b.request());
        let hold = json!({ "type": "alive", "within": 60, "holdFor": 99_999, "why": "snapshot", "doing": { "requests": [] } });
        b.seen(Some(&hold), t0);
        assert_eq!((b.hold, b.hold_why.as_str(), b.request()), (MOST_HOLD, "snapshot", false));
        // any other line counts as alive, and ends the hold
        assert!(!b.seen(Some(&json!({ "type": "ui" })), t0));
        assert_eq!(b.hold, 0);
        assert!(!b.seen(None, t0));
    }

    #[test]
    fn the_time_in_utc() {
        assert_eq!(stamp(UNIX_EPOCH), "1970-01-01_000000Z");
        assert_eq!(stamp(UNIX_EPOCH + Duration::from_secs(1_796_284_260)), "2026-12-03_075100Z");
        assert_eq!(stamp(UNIX_EPOCH + Duration::from_secs(951_782_400)), "2000-02-29_000000Z");
    }

    #[test]
    fn what_is_kept() {
        let root = std::env::temp_dir().join(format!("roamies-watchdog-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let data = root.join("records");
        std::fs::create_dir_all(data.join("activity")).unwrap();
        let err = data.join("sidecar.log");
        std::fs::write(&err, "x".repeat(70 * 1024) + "the end\n").unwrap();
        let lines: String = (1..=250).map(|i| format!("line {i}\n")).collect();
        std::fs::write(data.join("activity").join("2026-12-03.log"), lines).unwrap();
        let mut b = Beat::new(Instant::now());
        b.doing = json!({ "requests": [{ "id": "r3", "route": "claude" }], "tool": "read_file", "pi": false, "server": null });
        let dir = keep(&data, &err, &b, 61, UNIX_EPOCH + Duration::from_secs(1_796_284_260)).unwrap();
        assert_eq!(dir, data.join("stuck").join("2026-12-03_075100Z"));
        let doing: Value = serde_json::from_str(&std::fs::read_to_string(dir.join("doing.json")).unwrap()).unwrap();
        assert_eq!(doing["doing"]["tool"], "read_file");
        assert_eq!(doing["secondsSinceLastLine"], 61);
        let tail = std::fs::read(dir.join("sidekick-log-tail.txt")).unwrap();
        assert_eq!(tail.len() as u64, ERR_TAIL);
        let tail = String::from_utf8(tail).unwrap();
        assert!(tail.contains("the end\n[watchdog] 2026-12-03_075100Z") && tail.ends_with('\n'), "the tail ends with the watchdog's own line");
        let act = std::fs::read_to_string(dir.join("activity-tail.log")).unwrap();
        assert_eq!(act.lines().count(), ACTIVITY_LINES);
        assert!(act.starts_with("line 51\n") && act.ends_with("line 250\n"));
        let log = std::fs::read_to_string(&err).unwrap();
        assert!(log.lines().last().unwrap().starts_with("[watchdog] 2026-12-03_075100Z no line from the sidecar for 61 s"));
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(std::fs::metadata(&dir).unwrap().permissions().mode() & 0o777, 0o700);
            assert_eq!(std::fs::metadata(dir.join("doing.json")).unwrap().permissions().mode() & 0o777, 0o600);
        }
        std::fs::remove_dir_all(&root).unwrap();
    }

    #[cfg(unix)]
    fn quick() -> Timing {
        Timing { tick: Duration::from_millis(100), start_grace: Duration::ZERO, wake_grace: Duration::ZERO, before_term: Duration::from_millis(100), before_kill: Duration::from_millis(500) }
    }

    // A process that says nothing for `within` is ended: one that ends on SIGTERM by that, one that ignores it by SIGKILL.
    #[cfg(unix)]
    #[test]
    fn a_silent_process_is_ended() {
        use std::os::unix::process::ExitStatusExt;
        for (script, signal) in [("exec sleep 30", 15), ("trap '' TERM; sleep 30; sleep 30", 9)] {
            let child = Command::new("/bin/sh").args(["-c", script]).stdout(Stdio::null()).spawn().unwrap();
            let child = Arc::new(Mutex::new(child));
            let mut b = Beat::new(Instant::now());
            b.within = 1;
            let beat = Arc::new(Mutex::new(b));
            let fired = Arc::new(Mutex::new(None));
            let f2 = fired.clone();
            let t0 = Instant::now();
            watch(child.clone(), beat, || true, quick(), move |_, since| *f2.lock().unwrap() = Some(since));
            assert_eq!(*fired.lock().unwrap(), Some(1));
            let status = child.lock().unwrap().wait().unwrap();
            assert_eq!(status.signal(), Some(signal), "{script}");
            assert!(t0.elapsed() < Duration::from_secs(5));
        }
    }

    // A frozen process (SIGSTOP: as a sidecar whose loop never comes back) is ended too; a talking one isn't.
    #[cfg(unix)]
    #[test]
    fn a_stopped_process_is_ended_and_a_talking_one_is_not() {
        use std::os::unix::process::ExitStatusExt;
        let child = Command::new("/bin/sleep").arg("30").spawn().unwrap();
        let _ = Command::new("/bin/kill").args(["-STOP", &child.id().to_string()]).status();
        let child = Arc::new(Mutex::new(child));
        let mut b = Beat::new(Instant::now());
        b.within = 1;
        watch(child.clone(), Arc::new(Mutex::new(b)), || true, quick(), |_, _| {});
        assert!(matches!(child.lock().unwrap().wait().unwrap().signal(), Some(15 | 9)), "ended (macOS ends a stopped process on SIGTERM; Linux needs the SIGKILL)");

        let child = Arc::new(Mutex::new(Command::new("/bin/sleep").arg("30").spawn().unwrap()));
        let mut b = Beat::new(Instant::now());
        b.within = 1;
        let beat = Arc::new(Mutex::new(b));
        let (b2, stop) = (beat.clone(), Instant::now() + Duration::from_secs(3));
        // a line every 300 ms for 3 s, then the watch is told to stop: never fired, the process left alone
        let talker = std::thread::spawn(move || {
            while Instant::now() < stop {
                b2.lock().unwrap().seen(None, Instant::now());
                std::thread::sleep(Duration::from_millis(300));
            }
        });
        let fired = Arc::new(Mutex::new(false));
        let f2 = fired.clone();
        watch(child.clone(), beat, move || Instant::now() < stop, quick(), move |_, _| *f2.lock().unwrap() = true);
        talker.join().unwrap();
        assert!(!*fired.lock().unwrap());
        assert!(matches!(child.lock().unwrap().try_wait(), Ok(None)));
        let _ = child.lock().unwrap().kill();
        let _ = child.lock().unwrap().wait();
    }
}
