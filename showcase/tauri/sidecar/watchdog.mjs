// Local-only build (the owner, 2026-12-03, turn 2; plan 2026-12-02_2210_watchdog-plan.md): the watchdog's sidecar half.
//
// A. The heartbeat. Every BEAT_MS, from a timer in the sidecar's own event loop, one line to the shell:
//    {"type":"alive","within":<limits.watchdogSeconds>,"doing":{...}}. The shell (src-tauri/src/watchdog.rs) ends and
//    restarts a sidecar that has sent no line for `within` seconds (0: off). `doing` holds kinds, ids and times only,
//    never words: the requests in flight (id, route, start, last event), the tool running by name, whether pi's
//    hand-off runs, the local model server's state. Work that blocks the loop on purpose (git for an undo snapshot or
//    the comparison after it) is announced first with `holdFor`, the seconds it may take at most.
// B. A request that is lost: one whose page was told it started and never told it ended (it threw, or its end was
//    never sent) is ended by the sidecar itself with LOST_LINE (sidekick.mjs, enqueue).

export const BEAT_MS = 5000;
export const STUCK_LINE = 'I stopped answering for a minute, so I restarted myself. Your last request didn\'t finish: ask me again?';
export const STUCK_LINE_IDLE = 'I stopped answering for a minute, so I restarted myself.';
export const LOST_LINE = 'That request got lost on my side, so nothing was done. Ask me again?';
export const LOCAL_STALL_LINE = 'The local model stopped answering for two minutes, so I gave up on that one. Ask me again?';
export const LOCAL_STALL_MS = 120_000;

const MINUTES = ['', 'a minute', 'two minutes', 'three minutes', 'four minutes', 'five minutes', 'six minutes', 'seven minutes', 'eight minutes', 'nine minutes', 'ten minutes'];
/** How long it stopped answering, worded by code from limits.watchdogSeconds (the owner, 2026-12-03): whole minutes in
 *  words up to ten ("a minute" at 60, "two minutes" at 120), anything else in seconds ("45 seconds", "90 seconds"). */
export function stoppedFor(seconds) {
  const s = Math.round(Number(seconds));
  if (!Number.isFinite(s) || s <= 0) return MINUTES[1];
  return s % 60 === 0 && s / 60 < MINUTES.length ? MINUTES[s / 60] : `${s} seconds`;
}
/** The line after a restart by the shell's watchdog: request, whether one was in flight when it stopped answering;
 *  seconds, the limit the shell waited (the setting). At 60 it is STUCK_LINE or STUCK_LINE_IDLE. */
export const restartLine = (request, seconds = 60) => `I stopped answering for ${stoppedFor(seconds)}, so I restarted myself.${request ? ' Your last request didn\'t finish: ask me again?' : ''}`;

/** send(line) → the shell; within() → limits.watchdogSeconds; pi() → whether pi's hand-off runs; server() → the local
 *  model server's state or null; every(fn, ms) → a repeating timer. */
export function createWatchdog({ send, within, pi = () => false, server = () => null, now = () => Date.now(), every = (fn, ms) => setInterval(fn, ms) } = {}) {
  const requests = new Map();
  let tool = null, seq = 0, timer = null;
  const doing = () => ({
    requests: [...requests].map(([id, r]) => ({ id, route: r.route, since: r.since, last: r.last })),
    tool,
    pi: !!safe(pi, false),
    server: safe(server, null),
  });
  const beat = (extra = {}) => send({ type: 'alive', within: safe(within, 60), ...extra, doing: doing() });
  return {
    start() { if (!timer) { beat(); timer = every(() => beat(), BEAT_MS); } return timer; },
    stop() { clearInterval(timer); timer = null; },
    /** A request starts running. → its id. */
    begin(route = 'claude') { const id = `r${++seq}`, t = now(); requests.set(id, { route, since: t, last: t }); return id; },
    route(id, route) { const r = requests.get(id); if (r) r.route = route; },
    event(id) { const r = requests.get(id); if (r) r.last = now(); },
    end(id) { requests.delete(id); },
    tool(name) { tool = name ? String(name) : null; },
    /** Before work that blocks the loop: the shell adds `seconds` to its deadline once. why: a kind ('snapshot'). */
    hold(seconds, why) { beat({ holdFor: Math.max(0, Math.ceil(Number(seconds) || 0)), why: String(why ?? '') }); },
    doing,
  };
}
function safe(fn, fallback) { try { return fn(); } catch { return fallback; } }

/** The folders the shell keeps when it ends a stuck sidecar (<dir>/<time>/), removed once older than `days` (0 keeps
 *  them). → how many were removed. */
export async function pruneStuck(fsp, path, dir, days, now = Date.now()) {
  if (!(days > 0)) return 0;
  let names;
  try { names = await fsp.readdir(dir); } catch { return 0; }
  let n = 0;
  for (const name of names) {
    const p = path.join(dir, name);
    try {
      const st = await fsp.lstat(p);
      if (st.isDirectory() && now - st.mtimeMs > days * 864e5) { await fsp.rm(p, { recursive: true, force: true }); n++; }
    } catch { /* gone already */ }
  }
  return n;
}
