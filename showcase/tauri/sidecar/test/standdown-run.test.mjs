// Feature 33, stand down: the real sidecar, in a throwaway home folder, with a stand-in for the shell and the page on
// its input. Run: npm run test:all (about a minute; not in npm test). No model is signed in and nothing leaves the Mac.
//   - the shell's stand_down (the shortcut): the page is cleared, the microphone closed, one log line;
//   - a reminder that comes due meanwhile is not nudged, nothing is shown, and the state is in state.json;
//   - a new page, and a restart of the sidecar, keep it (the stood-down look, no greeting);
//   - a spoken request ends it: one log line, the look back, the late nudge, and the line worded by the app for what
//     happened meanwhile (a calendar line whose block ended went by), from the quiet queue (feature 31).
//   - the phrase said alone, when it reaches the sidecar as words, stands it down too;
//   - it ends by itself at the day turn, with nothing said or shown; its line waits for the owner's first exchange
//     after (here a typed request) and comes once it has ended.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'standdown-run-')));
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true });
fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = '';
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
// the calendar side as after its first start, so it asks nothing of Super Productivity during the run
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
const dueAt = clock.now() + 25_000; // on the fixed clock, at its normal pace
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, commitments: [{ id: 'c1', text: 'Call the dentist', due: dueAt, createdAt: clock.now(), status: 'open', remindedAt: null, kind: 'reminder' }], facts: [] }));
fs.writeFileSync(P.appFile, JSON.stringify({ sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, size: 'default', look: 'jarvis', introDone: true, replies: 'text' }));

const out = [];
let side = null;
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
function start() {
  side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
  readline.createInterface({ input: side.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    out.push({ at: Date.now(), m });
    if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark }); // the page has played it
  });
}
const stop = () => stopSidecar(side);
const log = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const page = (from) => out.slice(from).filter((o) => o.m.type === 'ui').map((o) => o.m.msg);
const shell = (from) => out.slice(from).map((o) => o.m);
const reminded = () => JSON.parse(fs.readFileSync(P.memoryFile, 'utf8')).commitments[0].remindedAt;
// When it doesn't come: the activity log's last kinds and times, never their text, say what happened instead.
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
try {
  start(); await started(log, tell); await log.settled();

  // the shortcut, as the shell reports it: the page is cleared (the shell told it already; the sidecar again), the
  // microphone closed, one log line with true/false only
  let from = out.length;
  tell({ type: 'stand_down', by: 'key' }); await log.settled();
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === true && m.clear === true), 'the page is told');
  assert.ok(shell(from).some((m) => m.type === 'listen_cancel'), 'the microphone is closed');
  await log.has(/ stand_down \{"by":"key","speech":(true|false),"request":false,"pi":false,"window":false,"bubbles":false\}\n/);
  assert.equal(state().standDown.on, true, 'kept in state.json');
  tell({ type: 'stand_down', by: 'key' }); await log.settled();
  assert.equal((await log.settled()).match(/ stand_down \{/g).length, 1, 'said again: one line still');

  // a calendar line about a block that ends while it lasts (put in as a sync would have left it)
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ ...state(), calendar: { ...state().calendar, held: [{ text: 'A placed block, now over.', until: clock.now() + 2000 }] } }));
  // the reminder comes due meanwhile (feature 25: a to-do would get a check-in): nothing is said or shown, and it is
  // not marked reminded
  from = out.length;
  // no line says the reminder was held (stood down, it is retried every 2 s, silently): the wait is for its time on the
  // fixed clock and three of its retries
  await waitUntil(() => clock.now() >= dueAt + 6000, 60_000, 'the reminder\'s time, and its retries while stood down');
  assert.deepEqual(page(from).filter((m) => !['stand', 'queue'].includes(m.kind)).map((m) => m.kind), [], 'nothing went to the page');
  assert.ok(page(from).filter((m) => m.kind === 'queue').every((m) => m.n === 0), 'the quiet queue\'s count is hidden while stood down (feature 31)');
  assert.equal(reminded(), null, 'the nudge waits');
  assert.doesNotMatch(await log.settled(), / nudge /);

  // a new page: the stood-down look, no greeting
  from = out.length;
  tell({ type: 'ui_ready' }); await log.settled();
  let kinds = page(from).map((m) => m.kind);
  assert.ok(kinds.includes('stand') && !kinds.includes('greet'), `a new page keeps it (${kinds.join(', ')})`);

  // a restart of the sidecar: still stood down
  await stop(); start();
  from = out.length;
  await started(log, tell, { n: 2 }); await log.settled();
  kinds = page(from).map((m) => m.kind);
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === true) && !kinds.includes('greet'), `a restart keeps it (${kinds.join(', ')})`);
  assert.equal(reminded(), null, 'and the nudge still waits');

  // a spoken request ends it: one line, the look back, the request answered (here: no model signed in), then the nudge
  from = out.length;
  tell({ type: 'voice_state', state: 'listening' }); tell({ type: 'voice_state', state: 'processing' });
  tell({ type: 'voice', text: 'what is on my list' }); tell({ type: 'voice_state', state: 'idle' });
  await waitFor((t) => / stand_down_end /.test(t), 5000, 'it ends');
  await log.has(/ stand_down_end \{"by":"voice","minutes":\d+,"held":1\}\n/, 'the late nudge is what was held');
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === false), 'the look is back');
  assert.equal(state().standDown, undefined, 'ended: what it stopped is in the quiet queue');
  await waitFor(() => reminded() !== null, 30_000, 'the nudge is given late');
  // the line about what happened meanwhile, worded by the app: the calendar line went by, and its text never showed
  // feature 31: from the quiet queue, at the end of the exchange (limits.exchangeEndSeconds after the reply)
  await waitFor((t) => / stand_down_said /.test(t), 45_000, 'the line is said');
  await log.has(/ quiet_queued \{"kind":"calendarLine","why":"stood"\}\n/, 'it waited in the quiet queue');
  await log.has(/ quiet_stale \{"kind":"calendarLine","n":1\}\n/);
  assert.ok(page(from).some((m) => m.kind === 'say' && m.text === 'While I stood down: 1 calendar line went by, its block over.'), 'the line');
  assert.ok(!page(from).some((m) => m.kind === 'say' && /now over/.test(m.text)), 'the dropped line itself is not shown');
  await waitFor(() => state().quiet.stood === null, 10_000, 'given: forgotten');
  await log.has(/ nudge \{"todos":1,/);
  assert.ok(page(from).some((m) => m.kind === 'list'), 'with the list');

  // the phrase said alone, reaching the sidecar as words (the shell acts on it first; this is in case it does not)
  from = out.length;
  tell({ type: 'voice', text: 'Jarvis, stand down, please' }); await log.settled();
  await log.has(/ stand_down \{"by":"phrase",/);
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === true));
  assert.doesNotMatch(await log.settled(), /dentist|Jarvis, stand down/i, 'no words in the log');

  // the day turn (calendar.dayTurnsAt, 04:00): stood down since the evening before yesterday, with two calendar lines
  // gone by. Two evenings back, so a day turn has passed whatever the time of the run (the owner, 2026-11-30: from
  // yesterday 22:00, a run between 00:00 and 04:00 had no day turn since, and failed).
  const saidLines = (t) => (t.match(/ stand_down_said /g) ?? []).length, saidBefore = saidLines(await log.settled());
  await stop();
  const since = new Date(clock.now()); since.setDate(since.getDate() - 2); since.setHours(22, 0, 0, 0);
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ ...state(), standDown: { ...state().standDown, since: since.toISOString(), counts: { lines: 2 } } }));
  start(); await started(log, tell, { n: 3 }); await log.settled();
  from = out.length;
  await waitFor((t) => / stand_down_end \{"by":"day",/.test(t), 40_000, 'it ends at the day turn');
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === false), 'the look is back');
  // its line is not given then, nor while nothing is asked
  await log.settled();
  assert.equal(saidLines(await log.settled()), saidBefore, 'not at the day turn');
  assert.ok(!page(from).some((m) => ['say', 'speech'].includes(m.kind)), `nothing shown or said (${page(from).map((m) => m.kind).join(', ')})`);
  assert.equal(state().standDown, undefined); assert.deepEqual([state().quiet.due, state().quiet.stood], [false, { lines: 2 }], 'it waits, in state.json');
  // a typed request (no model is signed in: its reply is the app's own): once it is over, the line comes
  from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text: 'what is on my list' });
  await waitFor((t) => saidLines(t) > saidBefore, 15_000, 'the line after the exchange');
  const said = page(from).filter((m) => m.kind === 'say').map((m) => m.text);
  assert.ok(said.indexOf('While I stood down: 2 calendar lines went by, their blocks over.') > 0, `after the reply (${said.join(' | ')})`);
  assert.match((await log.settled()).split('\n').filter((l) => / stand_down_said /.test(l)).at(-1), / stand_down_said \{"chars":64,"caught":0,"said":(true|false),"review":false\}$/);
  await waitFor(() => state().quiet.stood === null, 10_000, 'given: forgotten');

  // the owner, 2026-11-26: the phrase and "thanks" typed alone are taken as said, and the ask field he opens while
  // stood down is no leak
  const askField = async (text) => {
    const f = out.length;
    tell({ type: 'menu', id: 'ask' });
    await waitFor(() => page(f).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
    tell({ type: 'answer', id: page(f).find((m) => m.kind === 'ask' && m.bar).id, text });
  };
  const requests = (t) => (t.match(/ request \{/g) ?? []).length, before = requests(await log.settled());
  from = out.length;
  await askField('Jarvis, stand down, please');
  await waitFor((t) => / stand_down \{"by":"typed",/.test(t), 5000, 'the typed phrase stands it down');
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === true), 'the page is told');
  from = out.length;
  await askField('thanks');
  await waitFor((t) => / stand_down_end \{"by":"typed",/.test(t), 5000, 'a typed "thanks" ends it, as a spoken one does');
  await waitFor(() => page(from).some((m) => m.kind === 'say' && /^Any time/.test(m.text)), 5000, 'the closing line');
  await log.settled();
  assert.equal(requests(await log.settled()), before, 'neither went to the model');
  assert.doesNotMatch(await log.settled(), / stand_down_leak /, 'the ask field opened while stood down is not a leak');
  assert.doesNotMatch(await log.settled(), /thanks|Jarvis, stand down/i, 'no words in the log');
  // round 2 (the owner, 2026-12-03): the phrase, said and typed, counted as code's uses of the stand_down row; the
  // shortcut is not the phrase
  assert.deepEqual(state().toolUse?.stand_down, { model: 0, code: 2, last: new Date(clock.now()).toLocaleDateString('en-CA') }, 'the phrase twice, the key not counted');
} finally {
  await stop();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('stand down, the sidecar run: passed');
