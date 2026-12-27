// Turn 3 (the owner, 2026-12-03): the local route, with the real sidecar offline in a throwaway home folder, a stand-in
// for the local model server (fakelocal.mjs) on 127.0.0.1, a stand-in `open` that only records what it was asked, and
// the shell and the page played by this test. Run: npm run test:all. Nothing leaves the Mac; clock-driven settings are
// off (LESSONS.md).
//   - A wording he taught works offline: by the learned wording, no request to the local model.
//   - open naming Mission Control: Ladoa's own window opens; no yes/no bubble, and macOS's is never opened.
//   - A reply with no change asked or claimed ("the mission went well") stands, tagged "local".
//   - A claim only the app can make, with no tool ("Mission Control is open"): replaced by its own line.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { startFakeLocal } from './fakelocal.mjs';
import { addWording } from '../meaning.mjs';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'local-route-run-')));
const tmp = path.join(home, 'tmp'), bin = path.join(home, 'bin'), opened = path.join(tmp, 'opened.txt');
fs.mkdirSync(tmp); fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${opened}'\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1' };
const local = await startFakeLocal();
const P = runPlaces(home), dir = P.state, sideDir = P.records;
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(P.piRecords, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:1' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.talkKeys = false; d.briefings = {}; // clock-driven, off (LESSONS.md)
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.local.address = '${local.address}';
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ wordings: addWording([], ['make', 'mission', 'control', 'go', 'away'], 'missionClose', clock.now()) }));
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [] }));
fs.writeFileSync(P.appFile, JSON.stringify({ provider: 'anthropic', model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, introDone: true, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: false });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const shell = (from, type) => out.slice(from).filter((o) => o.type === type);
const said = (from) => page(from).filter((m) => m.kind === 'say');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const activity = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = (ok, ms, what) => activity.waitFor(ok, ms, what);
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  await new Promise((r) => setTimeout(r, 300)); // words sent within a quarter second of a question are not its answer (BROKEN M68)
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
try {
  await started(activity, tell); beat(); timer = setInterval(beat, 1000);
  await activity.settled();

  // ---- a wording he taught, offline: by the learned wording, no request
  let from = await typed('Jarvis, make mission control go away');
  await waitFor(() => shell(from, 'mission_hide').length === 1, 5000, 'closed by the learned wording');
  await waitFor((t) => / meaning \{"action":"missionClose","by":"learned"\}/.test(t), 3000, 'by the learned wording, logged');
  assert.equal(local.requests.length, 0, 'no request');
  assert.equal(state().wordings[0].used, 1);

  // ---- open naming Mission Control: Ladoa's own window, no yes/no, macOS's never opened
  local.answers.push({ calls: [['open', { app: 'Mission Control' }]] });
  from = await typed('and bring up mission control');
  await waitFor(() => local.requests.length === 1, 15_000, 'the local model asked');
  assert.ok(!local.requests[0].tools.some((t) => t.function.name === 'open_mission_control'), 'the action tools are not on the local route (turn 3, measured)');
  await waitFor(() => shell(from, 'mission_show').length === 1, 15_000, 'Ladoa\'s Mission Control');
  await activity.settled();
  assert.ok(!asks(from).some((m) => /^Open /.test(m.placeholder ?? '')), 'no "Open Mission Control?" bubble');
  assert.ok(!fs.existsSync(opened), 'the open command never ran');

  // ---- a reply with no change asked or claimed stands
  local.answers.push({ content: 'Glad to hear it went well.' });
  from = await typed('the mission went well');
  await waitFor(() => said(from).some((m) => /Glad to hear it went well/.test(m.text)), 15_000, 'the reply as it was');
  assert.equal(said(from).find((m) => /Glad/.test(m.text)).tag, 'local');
  assert.doesNotMatch(said(from).map((m) => m.text).join(' '), /Nothing was changed/);
  // BROKEN M12 and M13 (the owner, 2026-12-22): "I have noted …" with nothing saved, to a remark: dropped, "Okay."
  local.answers.push({ content: 'I have noted the current status of your commitments.' });
  from = await typed('the mission went well');
  await waitFor(() => said(from).some((m) => m.text === 'Okay.'), 15_000, 'the claim dropped');
  assert.doesNotMatch(said(from).map((m) => m.text).join(' '), /noted|Nothing was changed/);

  // ---- a claim only the app can make, with no tool: replaced by its own line
  local.answers.push({ content: 'Mission Control is open now.' });
  from = await typed('hello there');
  await waitFor(() => said(from).some((m) => /Mission Control isn't open\. Say "bring up Mission Control" if you want it\./.test(m.text)), 15_000, 'replaced');
  assert.equal(shell(from, 'mission_show').length, 0);
  assert.equal(local.requests.length, 4, "one request each: never a second turn after a claim (afterClaim is code's by default)");

  const log = await activity.settled();
  for (const w of ['go away', 'mission went well', 'hello there']) assert.ok(!log.includes(w), `not in the log: ${w}`);
  console.log('the local route: learned wordings, Mission Control, the claim check, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  await local.close();
  fs.rmSync(home, { recursive: true, force: true });
}
process.exit(0);
