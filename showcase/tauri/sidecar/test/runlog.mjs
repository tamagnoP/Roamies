// The sidecar's activity log in a run test (the owner, 2026-12-03, round 2). The sidecar writes a log line after a
// promise (`logLine` in sidekick.mjs: mkdir, then appendFile), so the line can still be on its way when the message
// it goes with has reached stdout. A run test reads the log only through activityLog: waitFor polls until what it
// waits for is in the log, and settled() gives the log once nothing has been added to it for SETTLE_MS (for a line
// that must be absent, or a count). There is no synchronous read; test/runlog.test.mjs fails when a run test reads
// the log any other way.
// The ledger (`ledger.jsonl`, ledger.mjs) is written the same way, after a promise: a run test reads it only through
// ledgerOf, with the same waitFor, has and settled, which give its lines parsed (settledText: its text). Added after
// mask-run read a request's line before it was written (the owner, 2026-12-05).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const SETTLE_MS = 400;
const SETTLE_MAX_MS = 5000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The follow-ups' review (the owner, 2026-12-09, item 4): a wait's time, counted only while this process runs. The
 *  failures of welcome-run and quiet-run in test:all came while the Mac was asleep (its lid closed on battery, 18:01 to
 *  18:05 and 19:03 to 19:23 that day): a wait measured by the wall clock was used up by the sleep, and its first look
 *  after the wake failed before the sidecar's timers, overdue at the wake, had run. Each look adds the time since the
 *  last one, at most AWAKE_GAP_MS; a longer gap is the Mac asleep (or this process stopped), not time the sidecar had.
 *  → () => the ms counted so far; .slept() → whether such a gap came. */
export const AWAKE_GAP_MS = 5000;
export function awake() {
  let last = Date.now(), used = 0, gaps = 0;
  const spent = () => { const t = Date.now(), d = Math.max(0, t - last); if (d > AWAKE_GAP_MS) gaps++; used += Math.min(d, AWAKE_GAP_MS); last = t; return used; };
  /** Whether a gap longer than AWAKE_GAP_MS came between two looks: the Mac slept (or this process was stopped). */
  spent.slept = () => gaps > 0;
  return spent;
}

/** The last n lines' kinds and the start of their data, for a failure message. */
export const tail = (t, n = 8) => t.trim().split('\n').slice(-n).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 90)).join(' / ');
/** How many times re (with the g flag) is in the text t. */
export const count = (t, re) => (t.match(re) ?? []).length;

/** dir: the records folder (`~/Roamies/records` in the throwaway home; round 3, item 4). */
export function activityLog(dir) {
  const logs = path.join(dir, 'activity');
  const read = () => (fs.existsSync(logs) ? fs.readdirSync(logs).sort().map((f) => fs.readFileSync(path.join(logs, f), 'utf8')).join('') : '');
  return {
    /** Waits until ok(the log's text) holds, ms at most, then gives the text; fails with what and the log's last lines. */
    async waitFor(ok, ms, what) {
      const spent = awake();
      let t = read();
      while (!ok(t) && spent() < ms) { await sleep(100); t = read(); }
      assert.ok(ok(t), `${what} (the log: ${tail(t)})`);
      return t;
    },
    /** Waits until re is in the log, ms at most; fails with what (or re) and the log's last lines. */
    has(re, what = String(re), ms = 5000) { return this.waitFor((t) => re.test(t), ms, what); },
    /** As waitFor, without failing: whether ok held within ms. */
    async until(ok, ms) {
      const spent = awake();
      let t = read();
      while (!ok(t) && spent() < ms) { await sleep(100); t = read(); }
      return ok(t);
    },
    /** The log's text once nothing has been added to it for SETTLE_MS (SETTLE_MAX_MS at most). */
    async settled() {
      const spent = awake();
      let t = read();
      for (;;) {
        await sleep(SETTLE_MS);
        const u = read();
        if (u === t || spent() > SETTLE_MAX_MS) return u;
        t = u;
      }
    },
  };
}
/** dir: the records folder. The ledger's lines, parsed, read only by waiting (as activityLog). */
export function ledgerOf(dir) {
  const file = path.join(dir, 'ledger.jsonl');
  const text = () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  const lines = (t) => t.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const brief = (L) => L.slice(-6).map((l) => `${l.kind}/${l.where}`).join(' / ');
  const quiet = async () => {
    const spent = awake();
    let t = text();
    for (;;) {
      await sleep(SETTLE_MS);
      const u = text();
      if (u === t || spent() > SETTLE_MAX_MS) return u;
      t = u;
    }
  };
  return {
    /** Waits until ok(the lines) holds, ms at most, then gives the lines; fails with what and the last lines' kinds. */
    async waitFor(ok, ms, what) {
      const spent = awake();
      let L = lines(text());
      while (!ok(L) && spent() < ms) { await sleep(100); L = lines(text()); }
      assert.ok(ok(L), `${what} (the ledger: ${brief(L)})`);
      return L;
    },
    /** Waits until a line for which pred holds is there; → that line (the last such). */
    async has(pred, what = 'a ledger line', ms = 5000) { return (await this.waitFor((L) => L.some(pred), ms, what)).findLast(pred); },
    /** The lines once nothing has been added for SETTLE_MS (for a count, or a line that must be absent). */
    async settled() { return lines(await quiet()); },
    /** The text once settled, for a comparison or a search. */
    settledText: quiet,
  };
}
/** Any other file the sidecar writes after a promise (memory.json, state.json, a session, a daily note: store.mjs's
 *  writeJson, the vault): read only by waiting, as the log (the owner, 2026-12-07: mask-run read a session before the
 *  fold was saved in it). read: () → its text ('' while it isn't there); what: its name in a failure. */
export function fileOf(read, name = 'the file') {
  const text = () => { try { return read() ?? ''; } catch { return ''; } };
  return {
    /** Waits until ok(text) holds, ms at most; → the text. */
    async waitFor(ok, ms, what) {
      const spent = awake();
      let t = text();
      while (!ok(t) && spent() < ms) { await sleep(100); t = text(); }
      assert.ok(ok(t), `${what} (${name}: ${t.slice(-300)})`);
      return t;
    },
    /** Waits until re is in it. */
    has(re, what = String(re), ms = 10_000) { return this.waitFor((t) => re.test(t), ms, what); },
    /** Waits until it is JSON for which ok(the parsed value) holds; → the value. */
    async json(ok, what, ms = 10_000) {
      const parse = (t) => { try { return JSON.parse(t); } catch { return undefined; } };
      const t = await this.waitFor((x) => { const j = parse(x); return j !== undefined && !!ok(j); }, ms, what);
      return parse(t);
    },
  };
}
