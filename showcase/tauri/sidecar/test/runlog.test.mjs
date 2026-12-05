// The owner, 2026-12-03 (round 2): a run test reads the sidecar's activity log only through test/runlog.mjs, which
// waits for a line instead of reading the file once. Three run tests had failed on a line still on its way to the disk.
//   - no test that starts the sidecar builds the path to its logs folder itself; each one that reads the log imports
//     activityLog from runlog.mjs
//   - runlog.mjs has no synchronous read: everything it gives back is a promise
//   - waitFor and has find a line written after they were called; settled() holds a line written just after its call;
//     has fails, naming what it waited for, when the line never comes
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { activityLog, count, ledgerOf, SETTLE_MS } from './runlog.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const read = (rel) => fs.readFileSync(path.join(SIDECAR, rel), 'utf8');
const files = fs.readdirSync(path.join(SIDECAR, 'test')).filter((f) => f.endsWith('.mjs') && f !== 'runlog.mjs').map((f) => `test/${f}`);
const starters = files.filter((f) => /spawn\(process\.execPath, \[(?:\.\.\.pre, |'--import', CLOCK, )?(?:'sidekick\.mjs'|script)\]/.test(read(f)));
assert.ok(starters.length >= 25, `the run tests that start the sidecar are found (${starters.length})`);
const LOGS_DIR = /(?:[,(]\s*'logs'\s*\))|(?:\/logs\b)|logText/;
for (const f of starters) {
  assert.doesNotMatch(read(f), LOGS_DIR, `${f} reads the activity log itself: use activityLog from test/runlog.mjs`);
}
// The owner, 2026-12-05: the ledger the same way (mask-run had read a request's line before it was written).
for (const f of starters) assert.doesNotMatch(read(f), /ledger\.jsonl/, `${f} reads the ledger itself: use ledgerOf from test/runlog.mjs`);
assert.ok(starters.filter((f) => /ledgerOf\(/.test(read(f))).length >= 10, 'the run tests that read the ledger use ledgerOf');
const readers = starters.filter((f) => /from '\.\/runlog\.mjs'/.test(read(f)));
assert.ok(readers.length >= 25, `the run tests that read the log use runlog.mjs (${readers.length})`);
for (const f of readers) assert.match(read(f), /activityLog\((?:path\.join\(home, '\.gg', 'sidekick'\)|sideDir|side_)\)/, `${f}: the log of its own throwaway home`);
// the check itself catches the old reader
assert.match("const logText = () => { const d = path.join(home, '.gg', 'sidekick', 'logs'); };", LOGS_DIR);
assert.match('const d = `${home}/.gg/sidekick/logs`;', LOGS_DIR);
assert.doesNotMatch("for (const id of ['mission', 'logs', 'quit']) {}", LOGS_DIR, 'a menu id named logs is not a read');

// no synchronous read
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runlog-'));
try {
  const log = activityLog(dir);
  for (const [k, fn] of Object.entries(log)) {
    const r = k === 'waitFor' || k === 'until' ? fn.call(log, () => true, 0, k) : k === 'has' ? fn.call(log, /^/, k, 0) : fn.call(log);
    assert.ok(r instanceof Promise, `${k} gives a promise`);
    await r;
  }
  const logs = path.join(dir, 'logs'), file = path.join(logs, '2026-12-03.log');
  const later = (ms, line) => setTimeout(() => { fs.mkdirSync(logs, { recursive: true }); fs.appendFileSync(file, `${line}\n`); }, ms);

  // a line on its way: found by waiting, not by a read made at once
  later(300, '2026-12-03T10:00:00.000Z welcome_back {"pi":0}');
  assert.equal(await log.until((t) => / welcome_back /.test(t), 0), false, 'not there yet');
  const t0 = Date.now();
  assert.match(await log.has(/ welcome_back \{/), / welcome_back /);
  assert.ok(Date.now() - t0 < 2000, 'found soon after it was written');
  later(250, '2026-12-03T10:00:01.000Z nudge {"todos":1}');
  later(500, '2026-12-03T10:00:02.000Z nudge {"todos":1}');
  const t = await log.waitFor((x) => count(x, / nudge \{/g) === 2, 5000, 'two nudges');
  assert.equal(count(t, / nudge \{/g), 2);

  // settled: a line written just after the call is in it, and it waits SETTLE_MS of quiet
  later(150, '2026-12-03T10:00:03.000Z welcome_skipped {"why":"busy"}');
  const s0 = Date.now(), s = await log.settled();
  assert.match(s, / welcome_skipped /);
  assert.ok(Date.now() - s0 >= SETTLE_MS, 'it waited for the quiet');
  assert.equal(count(s, /\n/g), 4);

  // a line that never comes: has fails, naming what it waited for and the log's last lines
  await assert.rejects(log.has(/ company \{/, 'company on', 300), (e) => /^company on \(the log: .*welcome_skipped/.test(e.message));

  // the ledger: a line on its way is found by waiting; settled() holds one written just after the call
  const led = ledgerOf(dir), lf = path.join(dir, 'ledger.jsonl');
  for (const k of Object.keys(led)) { const r = k === 'waitFor' ? led.waitFor(() => true, 0, k) : k === 'has' ? led.has(() => true, k, 0).catch(() => null) : led[k](); assert.ok(r instanceof Promise, `ledger ${k} gives a promise`); await r; }
  setTimeout(() => fs.appendFileSync(lf, `${JSON.stringify({ kind: 'request', where: 'provider', swaps: 4 })}\n`), 300);
  assert.equal((await led.has((l) => l.kind === 'request', 'the request')).swaps, 4);
  setTimeout(() => fs.appendFileSync(lf, `${JSON.stringify({ kind: 'briefing', where: 'provider' })}\n`), 150);
  assert.equal((await led.settled()).length, 2);
  await assert.rejects(led.has((l) => l.kind === 'pi', 'a pi line', 300), (e) => /^a pi line \(the ledger: request\/provider \/ briefing\/provider\)/.test(e.message));
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('run tests read the activity log and the ledger through runlog.mjs: passed');
