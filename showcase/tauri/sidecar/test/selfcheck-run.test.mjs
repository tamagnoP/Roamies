// Feature 42 (queue item 8b), with the real sidecar signed in to a stand-in Anthropic on this Mac; the shell and the
// page played by this test (it answers the self-check's permission reading); spoken replies on, in the Mac's voice.
// Run: npm run test:all. Four starts, each with its first check a minute in:
//   1. The vault folder, seen before, is gone, and Screen Recording, given before, isn't: one line naming both, shown
//      with each remedy and the vault's path, spoken without the path. "is everything all right?" typed: answered by
//      code, no request. Mission Control's Overview has the Self-check box.
//   2. A restart the same day, and the voice helper stops for good: only the voice helper is said.
//   3. A new day (state.json's record of what was said, from the day before): all three said again.
//   4. settings.json with a stray letter: the self-check says nothing of its own (the settings say themselves).
// Clock-driven settings are off or far away (LESSONS.md). No real model request is made.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { tellLine, words } from '../selfcheck.mjs';
import { keepErr } from './keeperr.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 8 * 60_000) await sleep(left + 30_000); }
{ const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m >= 3 * 60 + 50 && m < 4 * 60 + 10) await sleep((4 * 60 + 10 - m) * 60_000); } // away from the 04:00 day turn

const bodies = [];
const server = http.createServer((req, res) => { let raw = ''; req.on('data', (d) => { raw += d; }).on('end', () => { bodies.push(raw); res.writeHead(500); res.end(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'selfcheck-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const dir = path.join(home, 'Documents', 'roamies-pi'), vault = path.join(home, 'Documents', 'roamies-vault');
fs.mkdirSync(path.join(home, '.gg', 'sidekick'), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${server.address().port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.briefings = {};
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
const file = path.join(dir, 'settings.json'), good = fs.readFileSync(file, 'utf8');
// Seen before: the vault folder with earlier daily notes in it (now gone; Roamies makes it again with today's note) and
// Screen Recording (now not given).
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ selfCheck: { said: {}, granted: { screen: true, accessibility: true, microphone: true }, seen: { vault, daily: path.join(vault, 'Daily') } } })); // the owner, 2026-11-30 (Q8): earlier daily notes had been seen in it
fs.writeFileSync(path.join(home, '.gg', 'sidekick', 'memory.json'), JSON.stringify({ version: 1, facts: [], commitments: [] }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'voice' }));
const PERMS = { type: 'perms', mic: 'granted', speech: 'granted', speechNeeded: true, screen: 'unknown', accessibility: 'granted' };

const out = [];
let side, permsAsked = 0;
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
function start() {
  side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
  readline.createInterface({ input: side.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    out.push(m);
    if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
    if (m.type === 'perms_check') { permsAsked++; tell(PERMS); }
  });
}
async function stop() { side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ } }
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text.replace(/, sir(?=[.!?])/g, '')); // the form of address, added by its clock
const spokeChars = (from) => page(from).filter((m) => m.kind === 'speech' && m.end && m.chars).map((m) => m.chars);
const pages = (from = 0) => out.slice(from).filter((o) => o.type === 'mission' && o.msg?.kind === 'page').map((o) => o.msg.page);
const logText = () => { const d = path.join(home, '.gg', 'sidekick', 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(200); assert.ok(ok(), `${what} (the log: ${logText().trim().split('\n').slice(-8).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 90)).join(' / ')})`); };
const checks = () => (logText().match(/ self_check \{/g) ?? []).length;
const near = (chars, line) => Math.abs(chars - line.length) <= 12; // the form of address, by its clock, and the voice's own tidying (forVoice)
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
async function boot() { start(); await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000); }
async function firstCheck(n) { await waitFor(() => checks() >= n, 80_000, `check ${n}`); await sleep(2500); }
const vaultP = { kind: 'vault', path: vault }, screenP = { kind: 'screen' }, voiceP = { kind: 'voiceHelper' };
try {
  // ---- 1. two problems: one line; the bubble lists both with their remedies; the path shown, not said
  await boot();
  let from = out.length;
  await firstCheck(1);
  assert.ok(permsAsked >= 1, 'the shell was asked for its permission reading');
  const two = tellLine([screenP, vaultP]);
  assert.deepEqual(said(from), [two.shown], 'shown: each with its remedy');
  assert.match(two.shown, new RegExp(`\\(${vault.replace(/[/.]/g, '\\$&')}\\)`));
  await waitFor(() => spokeChars(from).length > 0, 10_000, 'spoken');
  assert.ok(near(spokeChars(from)[0], two.said) && spokeChars(from)[0] < two.shown.length - 100, `spoken: the line naming both, without the path (${spokeChars(from)} vs ${two.said.length})`);
  assert.match(logText(), / self_check \{"n":2,"kinds":\["screen","vault"\]\}\n/);
  assert.match(logText(), / self_check_said \{"kinds":\["screen","vault"\]\}\n/);
  // asked, typed: answered by code from a check made now; no request
  from = await typed('Jarvis, is everything all right?');
  await waitFor(() => said(from).length > 0, 5000, 'the answer');
  assert.equal(said(from)[0], [`• ${words(screenP).shown}`, `• ${words(vaultP).shown}`].join('\n'));
  assert.match(logText(), / self_check_asked \{"typed":true,"n":2\}\n/);
  // Mission Control: the box, as last checked
  from = out.length;
  tell({ type: 'mission_open', page: 'overview' }); tell({ type: 'mission_page', page: 'overview' });
  await waitFor(() => pages(from).some((p) => p.id === 'overview'), 4000, 'the Overview');
  const box = pages(from).filter((p) => p.id === 'overview').at(-1).columns.flat().find((b) => b.title === 'Self-check');
  assert.equal(box.chip.text, '2 need you'); assert.deepEqual(box.items.map((i) => i.text), [words(screenP).shown, words(vaultP).shown]);
  tell({ type: 'mission_closed', why: 'closed' });
  await sleep(500);
  assert.equal(bodies.length, 0, 'nothing sent to a model');
  clearInterval(timer); await stop();

  // ---- 2. a restart the same day; the voice helper stops for good: only it is said
  await boot();
  tell({ type: 'voice_stopped' });
  from = out.length;
  await firstCheck(3);
  assert.deepEqual(said(from), [words(voiceP).line], 'only what is new today');
  assert.match(logText(), / self_check \{"n":3,"kinds":\["voiceHelper","screen","vault"\]\}\n/);
  clearInterval(timer); await stop();

  // ---- 3. a new day: what state.json says was said, as if said the day before (calendar.dayTurnsAt can't be moved
  // past the afternoon: it is at most calendar.dayStart); all three again
  const st = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
  assert.deepEqual(Object.keys(st.selfCheck.said).sort(), ['screen', 'vault', 'voiceHelper'], 'kept by kind');
  assert.ok(Object.values(st.selfCheck.said).every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)), 'with the day only');
  const y = new Date(Date.now() - 864e5);
  for (const k of Object.keys(st.selfCheck.said)) st.selfCheck.said[k] = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(st));
  await boot();
  tell({ type: 'voice_stopped' });
  from = out.length;
  await firstCheck(4);
  assert.deepEqual(said(from), [tellLine([voiceP, screenP, vaultP]).shown], 'said again on the new day');
  clearInterval(timer); await stop();

  // ---- 4. settings.json can't be used: the self-check lists it and says nothing of its own
  fs.writeFileSync(file, `x${good}`);
  await boot();
  from = out.length;
  await firstCheck(5);
  assert.match(logText(), / self_check \{"n":1,"kinds":\["settings"\]\}\n$|self_check \{"n":1,"kinds":\["settings"\]\}\n/);
  assert.ok(!said(from).some((t) => /need you|isn't there|no longer allowed|voice helper/.test(t)), 'nothing of its own said');
  assert.equal(bodies.length, 0);
  assert.doesNotMatch(logText(), /roamies-vault|GB free|Screen Recording/, 'no words in the log');
} finally {
  clearInterval(timer);
  await stop();
  server.close();
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log('self-check, the sidecar run: passed');
