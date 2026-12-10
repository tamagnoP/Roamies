// A run test's sidecar on a fixed clock, and its start and stop without fixed sleeps (the owner, 2026-12-07: the run
// tests that had failed once and passed on a rerun, made independent of the hour and of a busy Mac; LESSONS.md).
//   - fixedClock(at): the sidecar's "now" starts at `at` and goes on at its normal pace (bench/clock.mjs, loaded with
//     --import); every start goes on from where the last one was. jump(child, to) moves it on, and resolves once the
//     sidecar has made the jump. The test reckons its own dates from now(), never from the Mac's clock.
//   - started(log): the sidecar's start line, then what the page does once it is loaded (ui_ready).
//   - stopSidecar(child): its input closed; it is waited for, and killed only if it hasn't gone.
//   - ticks(seconds, n): how long to wait for something a timer of that period does: n periods and 30 s more, so a busy
//     Mac that runs a timer late doesn't fail the test.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { awake } from './runlog.mjs';

const CLOCK = new URL('../bench/clock.mjs', import.meta.url).pathname;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Wednesday 25 November 2026, 14:05: the bench sets' day, far from midnight, the day turn and the day's review. */
export const SETS_DAY = new Date(2026, 10, 25, 14, 5).getTime();

export function fixedClock(at = SETS_DAY) {
  const t0 = Date.now(), file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'runclock-')), 'now');
  let base = at;
  const now = () => base + (Date.now() - t0);
  return {
    now,
    /** The node arguments and environment for one start of the sidecar, its clock at now(). */
    args: (script = 'sidekick.mjs') => ['--import', CLOCK, script],
    env: (env) => ({ ...env, BENCH_NOW: String(now()), BENCH_NOW_FILE: file }),
    /** Moves the sidecar's clock (and this one) on to `to`; resolves once the sidecar has read it. */
    async jump(child, to, ms = 10_000) {
      if (to < now()) throw new Error('the clock only goes on');
      base = to - (Date.now() - t0);
      fs.writeFileSync(file, String(to));
      child.kill('SIGUSR2');
      const spent = awake(); // the follow-ups' review: a sleep of the Mac doesn't use the wait up
      while (fs.existsSync(file)) {
        if (spent() > ms) throw new Error('the sidecar didn\'t move its clock on');
        await pause(50);
      }
    },
    /** The day's key (YYYY-MM-DD) on this clock, for a time before the 04:00 day turn the day before. */
    dayKey(t = now(), plus = 0) { const d = new Date(t); if (d.getHours() < 4) d.setDate(d.getDate() - 1); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
    done() { fs.rmSync(path.dirname(file), { recursive: true, force: true }); },
  };
}

/** Waits for the sidecar's start line (the n-th, for a test that starts it again in the same home), then tells it
 *  the page is loaded. log: activityLog of its home. */
export async function started(log, tell, { n = 1, ms = 60_000 } = {}) {
  await log.waitFor((t) => (t.match(/ start \{"version"/g) ?? []).length >= n, ms, n > 1 ? `the sidecar started (start ${n})` : 'the sidecar started');
  tell({ type: 'ui_ready' });
}

/** Closes its input and waits for it to go (ms at most), then kills it if it is still there. */
export async function stopSidecar(child, ms = 10_000) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const gone = new Promise((r) => child.once('exit', r));
  try { child.stdin.end(); } catch { /* closed */ }
  await Promise.race([gone, pause(ms)]);
  if (child.exitCode === null && child.signalCode === null) { try { child.kill('SIGKILL'); } catch { /* gone */ } await gone; }
}

export const ticks = (seconds, n = 2) => (seconds * n + 30) * 1000;

/** Waits until ok() holds (what the sidecar sent, a file, a stand-in's record), ms at most; fails with what. The run
 *  tests' one wait for something other than the log (round 3, item 4: no fixed sleeps in any run test). ok may be async
 *  (a file read through fileOf, the follow-ups' review). */
export async function waitUntil(ok, ms, what) {
  const spent = awake(); // the follow-ups' review: a sleep of the Mac doesn't use the wait up (test/runlog.mjs awake)
  while (!(await ok()) && spent() < ms) await pause(50);
  if (!(await ok())) throw new Error(`waited ${ms} ms for: ${what}`);
}
