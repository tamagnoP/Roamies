// The sidecar's activity log in a run test (the owner, 2026-12-03, round 2). The sidecar writes a log line after a
// promise (`logLine` in sidekick.mjs: mkdir, then appendFile), so the line can still be on its way when the message
// it goes with has reached stdout. A run test reads the log only through activityLog: waitFor polls until what it
// waits for is in the log, and settled() gives the log once nothing has been added to it for SETTLE_MS (for a line
// that must be absent, or a count). There is no synchronous read; test/runlog.test.mjs fails when a run test reads
// the log any other way.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const SETTLE_MS = 400;
const SETTLE_MAX_MS = 5000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The last n lines' kinds and the start of their data, for a failure message. */
export const tail = (t, n = 8) => t.trim().split('\n').slice(-n).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 90)).join(' / ');
/** How many times re (with the g flag) is in the text t. */
export const count = (t, re) => (t.match(re) ?? []).length;

/** dir: the sidecar's data folder (`~/.gg/sidekick` in the throwaway home). */
export function activityLog(dir) {
  const logs = path.join(dir, 'logs');
  const read = () => (fs.existsSync(logs) ? fs.readdirSync(logs).sort().map((f) => fs.readFileSync(path.join(logs, f), 'utf8')).join('') : '');
  return {
    /** Waits until ok(the log's text) holds, ms at most, then gives the text; fails with what and the log's last lines. */
    async waitFor(ok, ms, what) {
      const t0 = Date.now();
      let t = read();
      while (!ok(t) && Date.now() - t0 < ms) { await sleep(100); t = read(); }
      assert.ok(ok(t), `${what} (the log: ${tail(t)})`);
      return t;
    },
    /** Waits until re is in the log, ms at most; fails with what (or re) and the log's last lines. */
    has(re, what = String(re), ms = 5000) { return this.waitFor((t) => re.test(t), ms, what); },
    /** As waitFor, without failing: whether ok held within ms. */
    async until(ok, ms) {
      const t0 = Date.now();
      let t = read();
      while (!ok(t) && Date.now() - t0 < ms) { await sleep(100); t = read(); }
      return ok(t);
    },
    /** The log's text once nothing has been added to it for SETTLE_MS (SETTLE_MAX_MS at most). */
    async settled() {
      const t0 = Date.now();
      let t = read();
      for (;;) {
        await sleep(SETTLE_MS);
        const u = read();
        if (u === t || Date.now() - t0 > SETTLE_MAX_MS) return u;
        t = u;
      }
    },
  };
}
