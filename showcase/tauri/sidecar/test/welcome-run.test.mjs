// Feature 43 (queue item 8d), with the real sidecar signed in to a stand-in Anthropic on this Mac (it answers 500, and
// nothing should reach it), the shell and the page played by this test (the idle readings are the shell's), spoken
// replies on, in the Mac's voice. Run: npm run test:all (about 3 minutes). Four absences (idle 1900 s, over
// welcomeBack.afterMinutes 30), each ended by input again:
//   1. A reminder comes due, and a block's laying-out line waits in the queue (away): on the return, after
//      SETTLE_SECONDS, one line names the reminder and the one thing waiting; spoken; once.
//   2. A reminder comes due; he starts talking within the settle time: dropped, logged "busy".
//   3. With company on, a reminder comes due: the greeting is shown in full and company's neutral line is spoken.
//   4. Nothing happens: nothing is said, logged "nothing".
// The log has counts and one-word reasons only, never a title. No request reaches the stand-in.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { NEUTRAL } from '../company.mjs';
import { SETTLE_SECONDS, welcomeLine } from '../welcome.mjs';
import { keepErr } from './keeperr.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 8 * 60_000) await sleep(left + 30_000); }
{ const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m >= 3 * 60 + 50 && m < 4 * 60 + 10) await sleep((4 * 60 + 10 - m) * 60_000); } // away from the 04:00 day turn

const bodies = [];
const server = http.createServer((req, res) => { let raw = ''; req.on('data', (d) => { raw += d; }).on('end', () => { bodies.push(raw); res.writeHead(500); res.end(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'welcome-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const dir = path.join(home, 'Documents', 'roamies-pi');
fs.mkdirSync(path.join(home, '.gg', 'sidekick'), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${server.address().port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.briefings = {}; d.selfCheck.on = false; // clock-driven, off (LESSONS.md)
  d.layingOut.minutesBefore = 1;
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
const T = Date.now();
const DUE = { r1: T + 25_000, r2: T + 65_000, r3: T + 115_000 }, BLOCK = T + 82_000;
const reminder = (id, text) => ({ id, text, due: DUE[id], createdAt: T, status: 'open', remindedAt: null, kind: 'reminder' });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true, actions: [{ id: 'kc1', at: new Date(T).toISOString(), todo: 'c1', title: 'Grant budget', start: BLOCK, minutes: 30 }] } }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick', 'memory.json'), JSON.stringify({ version: 1, facts: [], commitments: [reminder('r1', 'Stretch'), reminder('r2', 'Water the plants'), reminder('r3', 'Call the clinic'), { id: 'c1', text: 'Grant budget', due: null, createdAt: T, status: 'open', remindedAt: null, kind: 'commitment' }] }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'voice' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text.replace(/, sir(?=[.!?])/g, ''));
const spokeChars = (from) => page(from).filter((m) => m.kind === 'speech' && m.end && m.chars).map((m) => m.chars);
const logText = () => { const d = path.join(home, '.gg', 'sidekick', 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const count = (re) => (logText().match(re) ?? []).length;
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(200); assert.ok(ok(), `${what} (the log: ${logText().trim().split('\n').slice(-8).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 90)).join(' / ')})`); };
let idle = 1;
const beat = () => tell({ type: 'presence', idle, mic: false, net: true });
const away = () => { idle = 1900; beat(); };
const back = () => { idle = 1; beat(); return out.length; };
const welcomes = () => said(0).filter((t) => t.startsWith('Welcome back.'));
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);
  await sleep(3000);

  // 1. away: the reminder comes due, and the block's laying-out line waits in the queue
  away();
  await waitFor(() => / away_seen \{\}\n/.test(logText()), 5000, 'the absence seen');
  await waitFor(() => count(/ nudge \{/g) >= 1, 40_000, 'the first reminder');
  await waitFor(() => / quiet_queued \{"kind":"layingOut","why":"away"\}\n/.test(logText()), 40_000, 'the laying-out line, waiting');
  let from = back(); const t0 = Date.now();
  await waitFor(() => said(from).some((t) => t.startsWith('Welcome back.')), 20_000, 'the greeting');
  assert.ok(Date.now() - t0 >= (SETTLE_SECONDS - 1) * 1000, 'after the settle time');
  const l1 = welcomeLine({ reminders: [{ due: DUE.r1, text: 'Stretch' }], queued: 1 });
  assert.equal(said(from).find((t) => t.startsWith('Welcome back.')), l1.shown);
  assert.match(logText(), / welcome_back \{"pi":0,"reminders":1,"queued":1\}\n/);
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'spoken');
  assert.ok(Math.abs(spokeChars(from).at(-1) - l1.said.length) <= 8, `spoken (${spokeChars(from)} for ${l1.said.length})`);
  await sleep(3000);
  assert.equal(welcomes().length, 1, 'once per return');

  // 2. away again: a reminder comes due; he starts talking at once: dropped
  away();
  await waitFor(() => count(/ away_seen \{\}\n/g) === 2, 5000, 'the second absence');
  await waitFor(() => count(/ nudge \{/g) >= 2, 40_000, 'the second reminder');
  await sleep(2000);
  from = back();
  tell({ type: 'voice_state', state: 'listening' });
  await waitFor(() => / welcome_skipped \{"why":"busy"\}\n/.test(logText()), 20_000, 'dropped: he started talking');
  tell({ type: 'voice_state', state: 'idle' });
  assert.equal(welcomes().length, 1, 'not said');
  await sleep(1500);

  // 3. company on (typed), away, a reminder: the greeting shown in full, company's neutral line spoken
  const fromC = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(fromC).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(fromC).find((m) => m.kind === 'ask' && m.bar).id, text: 'Jarvis, we have company' });
  await waitFor(() => / company \{"on":true/.test(logText()), 5000, 'company on');
  await sleep(2500);
  away();
  await waitFor(() => count(/ away_seen \{\}\n/g) === 3, 5000, 'the third absence');
  await waitFor(() => count(/ nudge \{/g) >= 3, 60_000, 'the third reminder');
  await sleep(3000);
  from = back();
  await waitFor(() => said(from).some((t) => t.startsWith('Welcome back.')), 20_000, 'the greeting, with company');
  const l3 = welcomeLine({ reminders: [{ due: DUE.r3, text: 'Call the clinic' }] });
  assert.equal(said(from).find((t) => t.startsWith('Welcome back.')), l3.shown, 'shown in full');
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'spoken');
  const n = NEUTRAL.welcome;
  assert.ok([n.length, n.replace(/\.$/, ', sir.').length].includes(spokeChars(from).at(-1)), `"${n}" spoken (${spokeChars(from)})`);
  await sleep(1500);

  // 4. away, nothing happens: nothing said
  away();
  await waitFor(() => count(/ away_seen \{\}\n/g) === 4, 5000, 'the fourth absence');
  await sleep(2000);
  from = back();
  await waitFor(() => / welcome_skipped \{"why":"nothing"\}\n/.test(logText()), 20_000, 'nothing to say');
  assert.ok(!said(from).some((t) => t.startsWith('Welcome back.')));

  assert.equal(count(/ welcome_back \{/g), 2);
  assert.doesNotMatch(logText().split('\n').filter((l) => / (welcome|away_seen)/.test(l)).join('\n'), /Stretch|plants|clinic|Grant/i, 'no title in its log lines');
  { const st = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')); assert.equal(st.welcomeBack, undefined, 'nothing kept'); assert.doesNotMatch(JSON.stringify(st), /Welcome back|While you were away/); }
  assert.equal(bodies.length, 0, 'nothing sent to a model');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
  server.close();
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log('welcome back, the sidecar run: passed');
