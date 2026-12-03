// Local-only build (the owner, 2026-12-03, turn 2): the watchdog with the real sidecar in a throwaway home folder, a
// stand-in for the provider (bench/fake-model.mjs) and the shell and the page on its input. Run: npm run test:all.
// Nothing leaves the Mac. The clock-driven settings are off or far away (LESSONS.md).
//   - The heartbeat: one line about every 5 s, with limits.watchdogSeconds (60) and kinds, ids and times only; a save
//     of 0 is in the next ones; none holds his words.
//   - A request answered: its id in the heartbeat while it runs (as far as the 5 s allow), gone after.
//   - B: a request that throws after the page was told it started is ended with the lost line within 2 s, logged as
//     request_lost, and nothing reaches the provider for it.
//   - After the shell's restart: the page's request ended and the line said once, worded from the shell's number (120:
//     "two minutes") or, without one, from the setting; a second within the minute waits in
//     the quiet queue, as every line said unasked does.
//   - A: with its loop blocked (ROAMIES_TEST_STUCK, test-only), no line comes, and the process stays: the shell's part
//     (ending and restarting it) is in watchdog.rs, tested by cargo test.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 3 * 60_000) await sleep(left + 30_000); }
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'watchdog-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const { startModel } = await import('../bench/fake-model.mjs');
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1', ROAMIES_TEST_STUCK: '1' };
const provider = []; const model = await startModel({ onRequest: (r) => provider.push(r) });
const dir = path.join(home, 'Documents', 'roamies-pi'), file = path.join(dir, 'settings.json');
fs.mkdirSync(path.join(home, '.gg', 'sidekick'), { recursive: true });
fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${model.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.selfCheck.on = false; d.welcomeBack.on = false; d.layingOut.on = false;
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
const good = fs.readFileSync(file, 'utf8');
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ provider: 'anthropic', model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, size: 'default', look: 'classic', replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
const raw = [];
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  raw.push({ at: Date.now(), l });
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push({ at: Date.now(), m });
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const page = (from = 0) => out.slice(from).filter((o) => o.m.type === 'ui').map((o) => ({ at: o.at, ...o.m.msg }));
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const beats = (from = 0) => out.slice(from).filter((o) => o.m.type === 'alive').map((o) => ({ at: o.at, ...o.m }));
const logText = () => { const d = path.join(home, '.gg', 'sidekick', 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const lastKinds = () => logText().trim().split('\n').slice(-12).map((l) => l.split(' ').slice(0, 2).join(' ')).join(' | ');
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(100); assert.ok(ok(), `${what} (the log: ${lastKinds()})`); };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const agentEvents = (from) => page(from).filter((m) => m.kind === 'agent').map((m) => m.e);
try {
  // the heartbeat, from the start
  await waitFor(() => beats().length >= 1, 4000, 'the first heartbeat');
  assert.equal(side.exitCode, null, 'it started');
  tell({ type: 'ui_ready' });
  tell({ type: 'presence', idle: 1, mic: false, net: true });
  await waitFor(() => beats().length >= 3, 14_000, 'three heartbeats');
  const b = beats();
  for (let i = 1; i < b.length; i++) { const gap = b[i].at - b[i - 1].at; assert.ok(gap > 4000 && gap < 6500, `about every 5 s (${gap} ms)`); }
  assert.deepEqual(Object.keys(b[0]).filter((k) => k !== 'at').sort(), ['doing', 'type', 'within']);
  assert.equal(b[0].within, 60);
  assert.deepEqual(b.at(-1).doing, { requests: [], tool: null, pi: false, server: 'asleep' });

  // a request answered: in the heartbeat while it runs, gone after; his words in no heartbeat
  let from = await typed('Which planet has the most moons, roughly?');
  await waitFor(() => agentEvents(from).some((e) => e.type === 'done'), 20_000, 'answered');
  await waitFor(() => beats(from).length >= 1 && beats(from).at(-1).doing.requests.length === 0, 7000, 'no request in flight after');
  assert.ok(provider.length >= 1, 'the provider answered it');

  // B: a request lost after its start
  const asked = provider.length, logFrom = logText().length;
  tell({ type: 'test_stuck', how: 'lose' });
  from = await typed('Which planet is the largest, roughly?');
  await waitFor(() => agentEvents(from).some((e) => e.type === 'error'), 2000, 'ended within 2 s');
  const ev = agentEvents(from);
  assert.equal(ev[0].type, 'start');
  assert.match(ev.find((e) => e.type === 'error').message, /^That request got lost on my side, so nothing was done\. Ask me again\?/);
  assert.match(logText().slice(logFrom), / request_lost \{\}/);
  assert.equal(provider.length, asked, 'nothing reached the provider for it');
  await waitFor(() => beats(from).length >= 1 && beats(from).at(-1).doing.requests.length === 0, 7000, 'not listed after');
  // the next request goes as usual
  from = await typed('And the smallest?');
  await waitFor(() => agentEvents(from).some((e) => e.type === 'done'), 20_000, 'the next one answered');

  // a save of 0: off, in the next heartbeats
  fs.writeFileSync(file, good.replace('"watchdogSeconds": 60', '"watchdogSeconds": 0'));
  assert.notEqual(fs.readFileSync(file, 'utf8'), good);
  from = out.length;
  await waitFor(() => beats(from).some((x) => x.within === 0), 9000, 'within 0 after the save');
  fs.writeFileSync(file, good);
  from = out.length;
  await waitFor(() => beats(from).some((x) => x.within === 60), 9000, '60 again');

  // after the shell's restart: the line once, with a request in flight and without
  from = out.length;
  tell({ type: 'restarted', why: 'stuck', request: true, within: 120 });
  const LINE = /^I stopped answering for two minutes, so I restarted myself\. Your last request didn't finish: ask me again\?/;
  await waitFor(() => said(from).some((t) => LINE.test(t)), 4000, 'the line after a restart');
  assert.ok(agentEvents(from).some((e) => e.type === 'done'), 'the page\'s request ended');
  await sleep(1500);
  assert.equal(said(from).filter((t) => LINE.test(t)).length, 1, 'once');
  // a second one within the minute waits in the quiet queue like any line said unasked (the one-a-minute gap)
  from = out.length; const qFrom = logText().length;
  tell({ type: 'restarted', why: 'stuck', request: false });
  await waitFor(() => / quiet_queued \{"kind":"notice","why":"gap"\}/.test(logText().slice(qFrom)), 4000, 'the second line, queued');
  assert.ok(!agentEvents(from).some((e) => e.type === 'done'), 'no request to end');
  assert.match(logText(), / restarted \{"why":"stuck","request":false,"within":60\}/);
  assert.match(logText(), / restarted \{"why":"stuck","request":true,"within":120\}/);
  // the queued one, from a note without the shell's number: worded from the setting (60)
  const queued = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')).quiet.items.filter((i) => i.kind === 'notice').map((i) => i.text);
  assert.deepEqual(queued, ['I stopped answering for a minute, so I restarted myself.']);

  // nothing of his words in a heartbeat, ever
  for (const x of beats()) assert.doesNotMatch(JSON.stringify(x), /planet|largest|smallest|moons/i);

  // A: the loop blocked; no line comes, and the process stays
  tell({ type: 'test_stuck', how: 'loop' });
  await sleep(1000);
  const n = raw.length;
  await sleep(11_000);
  assert.equal(raw.length, n, 'no line at all while its loop is blocked');
  assert.equal(side.exitCode, null, 'still there: ending it is the shell\'s (watchdog.rs)');
  const log = logText();
  for (const bad of [' uncaught', 'unhandled rejection']) assert.ok(!log.includes(bad), `no "${bad.trim()}"`);
  assert.equal(log.split(' error prompt').length - 1, 1, 'one "error prompt": the request lost on purpose');
} finally {
  try { side.kill('SIGKILL'); } catch { /* gone */ }
  model.close();
}
console.log('the watchdog, the sidecar run: passed');
process.exit(0);
