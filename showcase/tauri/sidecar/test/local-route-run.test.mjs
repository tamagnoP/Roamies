// Turn 3 (the owner, 2026-12-03): the local route, with the real sidecar offline in a throwaway home folder, a stand-in
// for the local model server (fakelocal.mjs) on 127.0.0.1, a stand-in `open` that only records what it was asked, and
// the shell and the page played by this test. Run: npm run test:all. Nothing leaves the Mac; clock-driven settings are
// off (LESSONS.md).
//   - A wording he taught works offline: by the learned wording, no request to the local model.
//   - open naming Mission Control: Roamies' own window opens; no yes/no bubble, and macOS's is never opened.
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

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'local-route-run-')));
const tmp = path.join(home, 'tmp'), bin = path.join(home, 'bin'), opened = path.join(tmp, 'opened.txt');
fs.mkdirSync(tmp); fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${opened}'\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const local = await startFakeLocal();
const dir = path.join(home, 'Documents', 'roamies-pi'), sideDir = path.join(home, '.gg', 'sidekick');
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(path.join(dir, 'log'), { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:1' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.talkKeys = false; d.briefings = {}; // clock-driven, off (LESSONS.md)
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.local.address = '${local.address}';
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ wordings: addWording([], ['make', 'mission', 'control', 'go', 'away'], 'missionClose', Date.now()) }));
fs.writeFileSync(path.join(sideDir, 'memory.json'), JSON.stringify({ version: 1, facts: [], commitments: [] }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ provider: 'anthropic', model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, introDone: true, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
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
const logText = () => { const d = path.join(sideDir, 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(100); assert.ok(ok(), `${what} (the log: ${logText().trim().split('\n').slice(-10).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 140)).join(' | ')})`); };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);
  await sleep(1000);

  // ---- a wording he taught, offline: by the learned wording, no request
  let from = await typed('Jarvis, make mission control go away');
  await waitFor(() => shell(from, 'mission_hide').length === 1, 5000, 'closed by the learned wording');
  await waitFor(() => / meaning \{"action":"missionClose","by":"learned"\}/.test(logText()), 3000, 'by the learned wording, logged');
  assert.equal(local.requests.length, 0, 'no request');
  assert.equal(state().wordings[0].used, 1);

  // ---- open naming Mission Control: Roamies' own window, no yes/no, macOS's never opened
  local.answers.push({ calls: [['open', { app: 'Mission Control' }]] });
  from = await typed('and bring up mission control');
  await waitFor(() => local.requests.length === 1, 15_000, 'the local model asked');
  assert.ok(!local.requests[0].tools.some((t) => t.function.name === 'open_mission_control'), 'the action tools are not on the local route (turn 3, measured)');
  await waitFor(() => shell(from, 'mission_show').length === 1, 15_000, 'Roamies\' Mission Control');
  await sleep(1500);
  assert.ok(!asks(from).some((m) => /^Open /.test(m.placeholder ?? '')), 'no "Open Mission Control?" bubble');
  assert.ok(!fs.existsSync(opened), 'the open command never ran');

  // ---- a reply with no change asked or claimed stands
  local.answers.push({ content: 'I have noted the current status of your commitments.' });
  from = await typed('the mission went well');
  await waitFor(() => said(from).some((m) => /noted the current status/.test(m.text)), 15_000, 'the reply as it was');
  assert.equal(said(from).find((m) => /noted/.test(m.text)).tag, 'local');
  assert.doesNotMatch(said(from).map((m) => m.text).join(' '), /Nothing was changed/);

  // ---- a claim only the app can make, with no tool: replaced by its own line
  local.answers.push({ content: 'Mission Control is open now.' });
  from = await typed('hello there');
  await waitFor(() => said(from).some((m) => /Mission Control isn't open\. Say "bring up Mission Control" if you want it\./.test(m.text)), 15_000, 'replaced');
  assert.equal(shell(from, 'mission_show').length, 0);
  assert.equal(local.requests.length, 3);

  const log = logText();
  for (const w of ['go away', 'mission went well', 'hello there']) assert.ok(!log.includes(w), `not in the log: ${w}`);
  console.log('the local route: learned wordings, Mission Control, the claim check, the sidecar run: passed');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(500); try { side.kill('SIGKILL'); } catch { /* gone */ }
  await local.close();
  fs.rmSync(home, { recursive: true, force: true });
}
process.exit(0);
