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
// The sidecar's clock is fixed (test/runclock.mjs): Wednesday 25 November 2026, 14:05, far from midnight and the day
// turn; each reminder and the block come due when the test moves the clock on to them, so neither the hour nor a busy
// Mac decides what is due in which absence (the owner, 2026-12-07). No fixed sleeps.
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
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { activityLog, count as times } from './runlog.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock();

const bodies = [];
const server = http.createServer((req, res) => { let raw = ''; req.on('data', (d) => { raw += d; }).on('end', () => { bodies.push(raw); res.writeHead(500); res.end(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'welcome-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${server.address().port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.briefings = {}; d.selfCheck.on = false; // clock-driven, off (LESSONS.md)
  d.layingOut.minutesBefore = 10;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
const T = clock.now(), MIN = 60_000;
const DUE = { r1: T + 20 * MIN, r2: T + 40 * MIN, r3: T + 55 * MIN }, BLOCK = T + 30 * MIN; // its laying-out line: 10 minutes before, with r1, and the block not started before the greeting
const reminder = (id, text) => ({ id, text, due: DUE[id], createdAt: T, status: 'open', remindedAt: null, kind: 'reminder' });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true, actions: [{ id: 'kc1', at: new Date(T).toISOString(), todo: 'c1', title: 'Grant budget', start: BLOCK, minutes: 30 }] } }));
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [reminder('r1', 'Stretch'), reminder('r2', 'Water the plants'), reminder('r3', 'Call the clinic'), { id: 'c1', text: 'Grant budget', due: null, createdAt: T, status: 'open', remindedAt: null, kind: 'commitment' }] }));
fs.writeFileSync(P.appFile, JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'voice' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text.replace(/, sir(?=[.!?])/g, ''));
const spokeChars = (from) => page(from).filter((m) => m.kind === 'speech' && m.end && m.chars).map((m) => m.chars);
const log = activityLog(P.records);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
let idle = 1;
const beat = () => tell({ type: 'presence', idle, mic: false, net: true });
const away = () => { idle = 1900; beat(); };
const back = () => { idle = 0; beat(); return out.length; }; // input this moment: what came before it is in the absence
const welcomes = () => said(0).filter((t) => t.startsWith('Welcome back.'));
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // 1. away: the reminder comes due, and the block's laying-out line waits in the queue
  away();
  await waitFor((t) => / away_seen \{\}\n/.test(t), 5000, 'the absence seen');
  await clock.jump(side, DUE.r1 + 1000);
  await waitFor((t) => times(t, / nudge \{/g) >= 1, ticks(60), 'the first reminder'); // the reminders' timer: 60 s at most
  await waitFor((t) => / quiet_queued \{"kind":"layingOut","why":"away"\}\n/.test(t), ticks(15), 'the laying-out line, waiting'); // the laying-out timer: every 15 s
  let from = back(); const t0 = Date.now();
  await waitFor(() => said(from).some((t) => t.startsWith('Welcome back.')), 20_000, 'the greeting');
  assert.ok(Date.now() - t0 >= (SETTLE_SECONDS - 1) * 1000, 'after the settle time');
  const l1 = welcomeLine({ reminders: [{ due: DUE.r1, text: 'Stretch' }], queued: 1 });
  assert.equal(said(from).find((t) => t.startsWith('Welcome back.')), l1.shown);
  await log.has(/ welcome_back \{"pi":0,"reminders":1,"queued":1\}\n/);
  // (the reminder's own line may still be ending: the greeting's is the one of its length)
  await waitFor(() => spokeChars(from).some((c) => Math.abs(c - l1.said.length) <= 8), 15_000, `spoken (${spokeChars(from)} for ${l1.said.length})`);
  await log.settled();
  assert.equal(welcomes().length, 1, 'once per return');

  // 2. away again: a reminder comes due; he starts talking at once: dropped
  away();
  await waitFor((t) => times(t, / away_seen \{\}\n/g) === 2, 5000, 'the second absence');
  await clock.jump(side, DUE.r2 + 1000);
  await waitFor((t) => times(t, / nudge \{/g) >= 2, ticks(60), 'the second reminder');
  await log.settled();
  from = back();
  tell({ type: 'voice_state', state: 'listening' });
  await waitFor((t) => / welcome_skipped \{"why":"busy"\}\n/.test(t), 20_000, 'dropped: he started talking');
  tell({ type: 'voice_state', state: 'idle' });
  assert.equal(welcomes().length, 1, 'not said');
  await log.settled();

  // 3. company on (typed), away, a reminder: the greeting shown in full, company's neutral line spoken
  const fromC = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(fromC).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(fromC).find((m) => m.kind === 'ask' && m.bar).id, text: 'Jarvis, we have company' });
  await waitFor((t) => / company \{"on":true/.test(t), 5000, 'company on');
  await log.settled();
  away();
  await waitFor((t) => times(t, / away_seen \{\}\n/g) === 3, 5000, 'the third absence');
  await clock.jump(side, DUE.r3 + 1000);
  await waitFor((t) => times(t, / nudge \{/g) >= 3, ticks(60), 'the third reminder');
  await log.settled();
  from = back();
  await waitFor(() => said(from).some((t) => t.startsWith('Welcome back.')), 20_000, 'the greeting, with company');
  const l3 = welcomeLine({ reminders: [{ due: DUE.r3, text: 'Call the clinic' }] });
  assert.equal(said(from).find((t) => t.startsWith('Welcome back.')), l3.shown, 'shown in full');
  const n = NEUTRAL.welcome;
  await waitFor(() => spokeChars(from).some((c) => [n.length, n.replace(/\.$/, ', sir.').length].includes(c)), 15_000, `"${n}" spoken (${spokeChars(from)})`);
  assert.ok(!spokeChars(from).some((c) => Math.abs(c - l3.said.length) <= 8), `the greeting itself not spoken (${spokeChars(from)})`);
  await log.settled();

  // 4. away, nothing happens: nothing said
  away();
  await waitFor((t) => times(t, / away_seen \{\}\n/g) === 4, 5000, 'the fourth absence');
  await log.settled();
  from = back();
  await waitFor((t) => / welcome_skipped \{"why":"nothing"\}\n/.test(t), 20_000, 'nothing to say');
  assert.ok(!said(from).some((t) => t.startsWith('Welcome back.')));

  assert.equal(times(await log.settled(), / welcome_back \{/g), 2);
  assert.doesNotMatch((await log.settled()).split('\n').filter((l) => / (welcome|away_seen)/.test(l)).join('\n'), /Stretch|plants|clinic|Grant/i, 'no title in its log lines');
  { const st = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')); assert.equal(st.welcomeBack, undefined, 'nothing kept'); assert.doesNotMatch(JSON.stringify(st), /Welcome back|While you were away/); }
  assert.equal(bodies.length, 0, 'nothing sent to a model');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  clock.done();
  server.close();
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log('welcome back, the sidecar run: passed');
