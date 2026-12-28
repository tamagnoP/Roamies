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
import { spawn } from 'node:child_process';
import { AWAKE_GAP_MS, activityLog, awake, count, fileOf, ledgerOf, SETTLE_MS } from './runlog.mjs';
import { SETS_DAY, fixedClock, stopSidecar } from './runclock.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const read = (rel) => fs.readFileSync(path.join(SIDECAR, rel), 'utf8');
const files = fs.readdirSync(path.join(SIDECAR, 'test')).filter((f) => f.endsWith('.mjs') && f !== 'runlog.mjs').map((f) => `test/${f}`);
const starters = files.filter((f) => /spawn\(process\.execPath, (?:\[(?:\.\.\.pre, |'--import', CLOCK, )?(?:'sidekick\.mjs'|script)\]|clock\.args\(\))/.test(read(f)));
for (const name of ['quiet-run', 'welcome-run', 'onecall-run']) assert.ok(starters.includes(`test/${name}.test.mjs`), `${name}, on the fixed clock, is found`);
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
for (const f of readers) assert.match(read(f), /activityLog\((?:P|places)\.records\)/, `${f}: the log of its own throwaway home (round 3, item 4: placesIn(home).records)`);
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
  const logs = path.join(dir, 'activity'), file = path.join(logs, '2026-12-03.log');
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

  // any other file the sidecar writes after a promise: found by waiting (fileOf)
  const other = path.join(dir, 'state.json'), f = fileOf(() => fs.readFileSync(other, 'utf8'), 'state.json');
  setTimeout(() => fs.writeFileSync(other, '{"briefings":{"morning":true}}'), 300);
  assert.deepEqual(await f.json((j) => j.briefings?.morning, 'the morning given'), { briefings: { morning: true } });
  await assert.rejects(f.has(/evening/, 'the evening given', 300), (e) => /^the evening given \(state\.json: \{"briefings"/.test(e.message));
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

// The owner, 2026-12-07: the run tests that failed once and passed on a rerun since round 2 began are made independent
// of the hour and of a busy Mac: a fixed clock (test/runclock.mjs), waits for log lines, messages and files, and no
// fixed sleeps or waits for a time of day (LESSONS.md).
// Round 3, item 4 (the owner, 2026-12-08): every run test, not only the seven that had failed once.
const ROBUST = fs.readdirSync(path.join(SIDECAR, 'test')).filter((f) => f.endsWith('-run.test.mjs')).map((f) => f.replace('.test.mjs', '')).sort();
assert.equal(ROBUST.length, 49, 'the 49 run tests (undo-run and corrections-run, 2026-12-28, living-table-run, 2026-12-26, move-run, round 3, item 4, followups-run and answerwindow-run, 2026-12-09, signin-run, 2026-12-11, among them)');
for (const name of ROBUST) {
  const t = read(`test/${name}.test.mjs`);
  assert.match(t, /from '\.\/runclock\.mjs'/, `${name}: test/runclock.mjs`);
  assert.match(t, /spawn\(process\.execPath, (?:\[\.\.\.pre, \.\.\.)?clock\.args\((?:script)?\)\]?, \{ cwd(?:: SIDECAR)?, env: clock\.env\(env\)/, `${name}: the sidecar on the fixed clock`);
  assert.doesNotMatch(t, /\bsleep\(|setTimeout\(r, \d|getHours\(\) \* 60/, `${name}: no fixed sleep, no wait for a time of day`);
  assert.doesNotMatch(t, /side\.kill\('SIGKILL'\)/, `${name}: stopped by stopSidecar`);
}
// the fixed clock: the sets' day in the sidecar; a jump is made and acknowledged; each start goes on from the last
{
  const clock = fixedClock();
  const asked = [];
  const child = spawn(process.execPath, [...clock.args('-e'), "process.stdin.on('data', () => process.stdout.write(Date.now() + '\\n'));"], { env: clock.env(process.env), stdio: ['pipe', 'pipe', 'inherit'] });
  child.stdout.on('data', (d) => asked.push(...String(d).trim().split('\n').map(Number)));
  const ask = async () => { const n = asked.length; child.stdin.write('\n'); const t0 = Date.now(); while (asked.length === n && Date.now() - t0 < 10_000) await new Promise((r) => setTimeout(r, 20)); return asked.at(-1); };
  assert.ok(Math.abs((await ask()) - SETS_DAY) < 10_000, 'the sets\' day');
  await clock.jump(child, SETS_DAY + 3600_000);
  assert.ok(Math.abs((await ask()) - (SETS_DAY + 3600_000)) < 5000, 'moved on an hour');
  assert.ok(Math.abs(clock.now() - (SETS_DAY + 3600_000)) < 5000, 'the test\'s own reckoning with it');
  await assert.rejects(clock.jump(child, SETS_DAY), /only goes on/);
  assert.equal(clock.dayKey(new Date(2026, 10, 26, 3, 59).getTime()), '2026-11-25', 'before the day turn: the day before');
  assert.equal(clock.dayKey(SETS_DAY, -1), '2026-11-24');
  await stopSidecar(child, 2000);
  assert.ok(child.exitCode !== null || child.signalCode !== null, 'stopped');
  clock.done();
}
// The follow-ups' review (the owner, 2026-12-09, item 4): a wait counts only the time this process runs. A sleep of the
// Mac (the wall clock jumps on at the wake) adds AWAKE_GAP_MS at most; the run tests' waits all go through it.
{
  const real = Date.now;
  let t = 1_000_000;
  Date.now = () => t;
  try {
    const spent = awake();
    t += 100; assert.equal(spent(), 100);
    t += 100; assert.equal(spent(), 200);
    t += 20 * 60_000; assert.equal(spent(), 200 + AWAKE_GAP_MS, 'twenty minutes asleep count as a gap');
    t += 100; assert.equal(spent(), 300 + AWAKE_GAP_MS);
  } finally { Date.now = real; }
  for (const f of ['test/runlog.mjs', 'test/runclock.mjs']) assert.doesNotMatch(read(f), /Date\.now\(\) - t[01] [<>]/, `${f}: no wait measured by the wall clock`);
  for (const name of ROBUST) assert.doesNotMatch(read(`test/${name}.test.mjs`), /&& Date\.now\(\) - t\w* < |\|\| Date\.now\(\) - t\w* > /, `${name}: its own waits through awake()`);
}
console.log('run tests read the activity log and the ledger through runlog.mjs: passed');
