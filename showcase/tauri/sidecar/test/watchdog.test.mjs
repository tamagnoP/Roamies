// Local-only build (the owner, 2026-12-03, turn 2): the watchdog's sidecar half (watchdog.mjs) and what it relies on.
//   - The heartbeat: kinds, ids and times only; the requests in flight, the tool running, pi, the server; a hold.
//   - The lines, as the owner accepted them.
//   - limits.watchdogSeconds: 60 by default, 0 is off, 20 to 600.
//   - Every synchronous call that starts a program, in every module the sidecar loads, has a timeout well under 60 s,
//     or is git for an undo snapshot or its comparison, which is announced to the shell first with its longest time.
//   - The local route's two-minute limit: nothing from the model ends the request with its line; a question waiting
//     for his answer doesn't count.
//   - The wiring in sidekick.mjs and the shell (source order, as the other wiring tests do).
// Run: npm test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { BEAT_MS, LOCAL_STALL_LINE, LOCAL_STALL_MS, LOST_LINE, STUCK_LINE, STUCK_LINE_IDLE, createWatchdog, pruneStuck, restartLine, stoppedFor } from '../watchdog.mjs';
import { COMPARE_GIT_CALLS, LIMITS, SNAPSHOT_GIT_CALLS, loadSettings, settingsDefaults } from '../pi.mjs';
import { createLocalRoute } from '../localroute.mjs';
import { startFakeLocal } from './fakelocal.mjs';
import { changeSettings, currentSettings, placesIn, readSettings, settingsFileOf, writeSettings, writeSettingsText } from './settingsfiles.mjs'; // round 3, item 4: the 8 settings files

const HERE = path.dirname(new URL(import.meta.url).pathname), SIDECAR = path.join(HERE, '..');
const read = (f) => fs.readFileSync(path.join(SIDECAR, f), 'utf8');

// ---- the heartbeat
{
  const sent = [], timers = [];
  let t = 1000, within = 60, piBusy = false;
  const wd = createWatchdog({ send: (o) => sent.push(o), within: () => within, pi: () => piBusy, server: () => 'asleep', now: () => t, every: (fn, ms) => { timers.push([fn, ms]); return 7; } });
  wd.start();
  assert.equal(BEAT_MS, 5000); assert.deepEqual(timers.map((x) => x[1]), [5000]);
  assert.deepEqual(sent.pop(), { type: 'alive', within: 60, doing: { requests: [], tool: null, pi: false, server: 'asleep' } });
  wd.start(); assert.equal(timers.length, 1, 'started once');
  const id = wd.begin(); t = 2000; wd.route(id, 'local'); wd.tool('read_file'); t = 3500; wd.event(id); piBusy = true; within = 0;
  timers[0][0]();
  assert.deepEqual(sent.pop(), { type: 'alive', within: 0, doing: { requests: [{ id, route: 'local', since: 1000, last: 3500 }], tool: 'read_file', pi: true, server: 'asleep' } });
  wd.hold(359.2, 'snapshot');
  assert.deepEqual(sent.pop(), { type: 'alive', within: 0, holdFor: 360, why: 'snapshot', doing: { requests: [{ id, route: 'local', since: 1000, last: 3500 }], tool: 'read_file', pi: true, server: 'asleep' } });
  wd.tool(null); wd.end(id); wd.event(id); timers[0][0]();
  assert.deepEqual(sent.pop().doing, { requests: [], tool: null, pi: true, server: 'asleep' });
  // what it can't read is left out, never thrown
  const wd2 = createWatchdog({ send: (o) => sent.push(o), within: () => { throw new Error('x'); }, pi: () => { throw new Error('x'); }, server: () => { throw new Error('x'); }, every: () => 0 });
  wd2.start(); assert.deepEqual(sent.pop(), { type: 'alive', within: 60, doing: { requests: [], tool: null, pi: false, server: null } });
}

// ---- the lines, as accepted (2026-12-03)
assert.equal(STUCK_LINE, 'I stopped answering for a minute, so I restarted myself. Your last request didn\'t finish: ask me again?');
assert.equal(STUCK_LINE_IDLE, 'I stopped answering for a minute, so I restarted myself.');
assert.equal(LOST_LINE, 'That request got lost on my side, so nothing was done. Ask me again?');
assert.equal(restartLine(true), STUCK_LINE); assert.equal(restartLine(false), STUCK_LINE_IDLE);
assert.equal(restartLine(true, 60), STUCK_LINE); assert.equal(restartLine(false, 60), STUCK_LINE_IDLE);
// the owner, 2026-12-03: the line follows the setting, worded by code
assert.equal(restartLine(false, 120), 'I stopped answering for two minutes, so I restarted myself.');
assert.equal(restartLine(true, 45), 'I stopped answering for 45 seconds, so I restarted myself. Your last request didn\'t finish: ask me again?');
for (const [s, w] of [[20, '20 seconds'], [45, '45 seconds'], [59, '59 seconds'], [60, 'a minute'], [90, '90 seconds'], [120, 'two minutes'], [150, '150 seconds'], [180, 'three minutes'], [300, 'five minutes'], [599, '599 seconds'], [600, 'ten minutes']]) assert.equal(stoppedFor(s), w, `${s}`);
for (const odd of [0, -5, NaN, undefined, 'x']) assert.equal(stoppedFor(odd), 'a minute');
assert.equal(LOCAL_STALL_MS, 120_000);
assert.match(read('sidekick.mjs'), /const stallMessage = \(\) => `\$\{LABEL\} stopped answering for two minutes, so I gave up on that one\. Ask me again\?`;/, 'Claude\'s line, which the local one follows');
assert.equal(LOCAL_STALL_LINE, 'The local model stopped answering for two minutes, so I gave up on that one. Ask me again?');

// ---- what the shell kept, removed after keepLogsDays
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-stuck-')), now = Date.now();
  for (const [name, age] of [['old', 31], ['new', 2]]) { const p = path.join(dir, name); fs.mkdirSync(p); fs.writeFileSync(path.join(p, 'doing.json'), '{}'); fs.utimesSync(p, (now - age * 864e5) / 1000, (now - age * 864e5) / 1000); }
  assert.equal(await pruneStuck(fsp, path, dir, 0, now), 0, '0 keeps them');
  assert.equal(await pruneStuck(fsp, path, dir, 30, now), 1);
  assert.deepEqual(fs.readdirSync(dir), ['new']);
  assert.equal(await pruneStuck(fsp, path, path.join(dir, 'none'), 30, now), 0, 'no folder yet');
  fs.rmSync(dir, { recursive: true });
}

// ---- the setting
{
  assert.deepEqual({ ...LIMITS.watchdogSeconds, zero: undefined }, { default: 60, min: 20, max: 600, whole: true, off: true, zero: undefined });
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'wd-settings-')));
  const file = settingsFileOf(home, 'models');
  loadSettings(home);
  const d = settingsDefaults(home);
  const with_ = (v) => { writeSettings(home, { ...d, limits: { ...d.limits, watchdogSeconds: v } }); const s = loadSettings(home); return [s.limits.watchdogSeconds, s.invalid.some((i) => i.name === 'limits.watchdogSeconds')]; };
  assert.equal(d.limits.watchdogSeconds, 60);
  assert.deepEqual(with_(0), [0, false], '0 is off');
  assert.deepEqual(with_(20), [20, false]); assert.deepEqual(with_(600), [600, false]);
  assert.deepEqual(with_(10), [60, true]); assert.deepEqual(with_(601), [60, true]); assert.deepEqual(with_(45.5), [60, true]); assert.deepEqual(with_(-1), [60, true]);
  assert.deepEqual(with_(1), [60, true], 'off is 0 only, not a small number');
  assert.equal(LIMITS.factsPerRequest.off, undefined, 'no other limit took the off rule');
  fs.rmSync(home, { recursive: true });
}

// ---- every synchronous start of a program: a timeout well under 60 s, or git announced first
{
  const mods = fs.readdirSync(SIDECAR).filter((f) => f.endsWith('.mjs'));
  const found = [];
  for (const f of mods) {
    const src = read(f);
    src.split('\n').forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line) || /^import /.test(line)) return;
      if (!/\b(spawnSync|execFileSync|execSync)(Impl)?\(/.test(line)) return;
      if (/export function prepareLeftovers/.test(line) || /spawnSyncImpl = spawnSync/.test(line) && !/spawnSyncImpl\(/.test(line)) return;
      found.push({ f, i: i + 1, line });
    });
  }
  for (const { f, i, line } of found) {
    if (f === 'pi.mjs' && /spawnSync\(GIT,/.test(line)) { assert.match(line, /timeout: limits\.gitTimeoutSeconds \* 1000/, `${f}:${i}`); continue; }
    // round 3, item 4: the move script is run by the owner with Ladoa quit, never by the sidecar (no module imports it):
    // its archive may take long, so its own limit
    if (f === 'move-to-root.mjs') { assert.match(line, /timeout: (?:TAR_MS|10_000) \}\)/, `${f}:${i}`); assert.ok(!mods.some((g) => g !== f && !['move-to-ladoa.mjs', 'setup.mjs', 'uninstall.mjs'].includes(g) && /from '\.\/move-to-root\.mjs'|import\('\.\/move-to-root/.test(read(g))), 'no module of the sidecar loads it (the rename\'s move script, the setup and the uninstall, also his, do)'); continue; }
    // round 5, T3: the rename's move script, likewise his and never loaded by the sidecar; a minute for a Keychain prompt
    if (f === 'move-to-ladoa.mjs') { assert.match(line, /timeout: 60_000 \}\)/, `${f}:${i}`); assert.ok(!mods.some((g) => g !== f && /from '\.\/move-to-ladoa\.mjs'|import\('\.\/move-to-ladoa/.test(read(g))), 'no module of the sidecar loads it'); continue; }
    const m = /timeout: ([\d_]+)/.exec(line);
    assert.ok(m, `${f}:${i} starts a program synchronously with no timeout: ${line.trim().slice(0, 120)}`);
    assert.ok(Number(m[1].replace(/_/g, '')) <= 10_000, `${f}:${i}: a timeout well under 60 s`);
  }
  assert.ok(found.length >= 6, `the known ones are found (${found.length})`);
  // round 5, T4: the setup and the uninstall, his scripts too, are never loaded by the sidecar
  for (const script of ['setup', 'uninstall']) assert.ok(!mods.some((g) => new RegExp(`from '\\./${script}\\.mjs'|import\\('\\./${script}\\.mjs`).test(read(g))), `no module of the sidecar loads ${script}.mjs`);
  const pi = read('pi.mjs');
  const fnText = (name) => { const a = pi.indexOf(`export function ${name}(`); return pi.slice(a, pi.indexOf('\n}\n', a)); };
  const gitCalls = (name) => (fnText(name).match(/\bgit\(\[/g) ?? []).length + 1 + 2 * (fnText(name).match(/\btracked\(git, /g) ?? []).length; // and gitIn's own one, and tracked's two (BROKEN M70)
  assert.ok(gitCalls('snapshot') <= SNAPSHOT_GIT_CALLS && gitCalls('snapshot') >= SNAPSHOT_GIT_CALLS - 1, `snapshot: ${gitCalls('snapshot')} git commands, ${SNAPSHOT_GIT_CALLS} announced`);
  assert.ok(gitCalls('compareSnapshot') <= COMPARE_GIT_CALLS, `compareSnapshot: ${gitCalls('compareSnapshot')} git commands, ${COMPARE_GIT_CALLS} announced`);
  assert.match(pi, /hold\(SNAPSHOT_GIT_CALLS \* settings\.limits\.gitTimeoutSeconds, 'snapshot'\);\n\s+snap = snapshot\(/, 'announced right before the snapshot');
  assert.match(pi, /hold\(COMPARE_GIT_CALLS \* settings\.limits\.gitTimeoutSeconds, 'compare'\);\n\s+const cmp = compareSnapshot\(/, 'and right before the comparison');
  assert.equal((pi.match(/[^.]\bsnapshot\(settings\.project/g) ?? []).length + (pi.match(/= compareSnapshot\(/g) ?? []).length, 2, 'no other call of either');
}

// ---- the local route's two-minute limit
{
  const fake = await startFakeLocal();
  const d = settingsDefaults('/tmp/x');
  const s = { ...d, calendar: { ...d.calendar, dayStart: 540, dayEnd: 1080 }, local: { ...d.local, address: fake.address } };
  const logs = [], events = [];
  let wait = 0;
  const route = createLocalRoute({ settings: () => s, userName: 'Office', tool: (name) => ({ execute: async () => `done ${name} [x1]` }), todos: () => [{ id: 'k3f9', title: 'Budget review', due: null }], blocks: () => ({ k3f9: { start: Date.now() + 36e5, minutes: 60 } }),
    confirm: async () => { await new Promise((r) => setTimeout(r, wait)); return false; }, log: (kind, data) => logs.push([kind, data]), stallMs: 300 });
  fake.answers.push({ hang: true });
  const t0 = Date.now();
  const out = await route.request('What do you make of the budget review?', { onEvent: () => events.push(Date.now()) });
  assert.deepEqual(out, { problem: LOCAL_STALL_LINE });
  assert.ok(Date.now() - t0 >= 300 && Date.now() - t0 < 3000);
  assert.equal(logs.find((l) => l[0] === 'stalled')?.[1].route, 'local');
  assert.ok(events.length >= 1, 'the answer starting counts as an event');
  // a question waiting for his answer longer than the limit doesn't count
  wait = 700; fake.answers.push({ calls: [['move_block', { todo: 'Budget review' }]] });
  const out2 = await route.request('Shift that budget thing to tomorrow at 10.');
  assert.equal(out2.problem, undefined); assert.equal(out2.reply, 'Nothing was changed.');
  // Stop from the menu is still Stop, not the limit
  const ctl = new AbortController(); fake.answers.push({ hang: true }); setTimeout(() => ctl.abort(), 100);
  await assert.rejects(route.request('Tell me about the budget review.', { signal: ctl.signal }));
  assert.equal(logs.filter((l) => l[0] === 'stalled').length, 1);
  await fake.close();
}

// ---- the wiring
{
  const sk = read('sidekick.mjs');
  assert.match(sk, /if \(msg\.kind === 'agent' && msg\.e\?\.type === 'start'\) pageWaits = true; else if \(msg\.kind === 'agent' && \(msg\.e\?\.type === 'done' \|\| msg\.e\?\.type === 'error'\)\) pageWaits = false;[^\n]*\n\s+if \(!PAGE_SETTINGS\.has\(msg\.kind\)\) pageRebuild\?\.shown\(\);\n\s+send\(\{ type: 'ui', msg \}\);/, 'what the page was told, where it is sent');
  assert.match(sk, /rid = watchdog\.begin\(\); reqNow = rid; return prompt\(/);
  assert.match(sk, /if \(rid\) \{ watchdog\.end\(rid\); if \(reqNow === rid\) reqNow = null; \}\n\s+if \(rid && pageWaits\) requestLost\(byVoice, refused\);/, 'B: ended when the request has');
  assert.match(sk, /logLine\('request_lost', \{\}\);\n\s+ui\(\{ kind: 'agent', e: \{ type: 'error', message: sir\(LOST_LINE\) \} \}\);/);
  assert.match(sk, /else if \(m\.type === 'restarted' && m\.why === 'stuck'\) stuckRestart\(m\.request === true, Number\.isInteger\(m\.within\) && m\.within > 0 \? m\.within : watchWithin\);/);
  assert.match(sk, /unasked\(\{ kind: 'notice', text: restartLine\(request, seconds\), mood: 'concerned', voice: true \}\);/);
  assert.match(sk, /watchWithin = readWithin\(\);\nwatchdog\.start\(\);/);
  assert.match(sk, /settingsSeen = now;\n\s+watchWithin = readWithin\(\);/, 'the time follows a save');
  assert.match(sk, /const TEST_STUCK = \(typeof LADOA_BUNDLED === 'undefined' && process\.env\.LADOA_TEST_STUCK\) \|\| '';/, 'the test switch is compiled out of the bundle');
  assert.match(sk, /onEvent: \(\) => watchdog\.event\(reqNow\)/);
  assert.match(sk, /hold: \(seconds, why\) => watchdog\.hold\(seconds, why\)/);
  const rs = fs.readFileSync(path.join(SIDECAR, '..', 'src-tauri', 'src', 'sidecar.rs'), 'utf8');
  const list = rs.slice(rs.indexOf('pub(crate) const TEST_ONLY_ENV'), rs.indexOf('];', rs.indexOf('pub(crate) const TEST_ONLY_ENV')));
  assert.ok(list.includes('"LADOA_TEST_STUCK"'), 'LADOA_TEST_STUCK is on TEST_ONLY_ENV');
  assert.match(rs, /if beat\.lock\(\)\.unwrap\(\)\.seen\(msg\.as_ref\(\), Instant::now\(\)\) \{\n\s+continue;/, 'every line counts, a heartbeat goes no further');
  assert.match(rs, /"type": "restarted", "why": "stuck", "request": b\.request\(\), "within": b\.within/);
}
console.log('watchdog: passed');

// the shell's note carries the limit it waited; the sidecar takes it when it is a whole number above 0, else its setting
{
  const sk = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(sk, /stuckRestart\(m\.request === true, Number\.isInteger\(m\.within\) && m\.within > 0 \? m\.within : watchWithin\);/);
  const rs = fs.readFileSync(new URL('../../src-tauri/src/sidecar.rs', import.meta.url), 'utf8');
  assert.match(rs, /json!\(\{ "type": "restarted", "why": "stuck", "request": b\.request\(\), "within": b\.within \}\)/);
  console.log('watchdog, the line follows the setting: passed');
}
