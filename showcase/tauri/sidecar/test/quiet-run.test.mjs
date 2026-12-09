// Features 25 and 31, check-ins and the quiet queue: the real sidecar, in a throwaway home folder, with a stand-in for
// the shell and the page on its input. Run: npm run test:all (about two and a half minutes; not in npm test). No model
// is signed in and nothing leaves the Mac. With "speaking.perHour" at 1:
//   - the deadlines at risk are said (the hour's one);
//   - a to-do's due time passes: its check-in waits in the queue (budget): nothing said or shown, a count of 1;
//   - "anything waiting?" typed: the check-in is asked, and a spoken "done" marks the to-do done;
//   - away (the shell's idle seconds) and on a call (another app on the microphone), the next check-ins wait, each
//     with its reason in the log;
//   - a typed request: after its reply the queue is given, soonest first; "still on it" is said, and the other is
//     clicked done; the daily note has its lines, and the log no titles.
// The sidecar's clock is fixed (test/runclock.mjs): Wednesday 25 November 2026, 14:05; each to-do comes due when the
// test moves the clock on to it, so neither the hour nor a busy Mac decides what is due when (the owner, 2026-12-07:
// it failed once, its first check-in not queued in time). No fixed sleeps: it waits for log lines and messages.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { activityLog, awake, fileOf } from './runlog.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock();
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'quiet-run-')));
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true });
fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.speaking.perHour = 1; d.selfCheck.on = false; // feature 42's timer, off: clock-driven (LESSONS.md)
  d.limits.ownQuestionGapSeconds = 0; // round 3, item 1: its questions right after start-up (the gap is flow.test.mjs's)
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
const T = clock.now(), DUE = { c1: T + 15 * 60_000, c3: T + 30 * 60_000, c4: T + 45 * 60_000 }; // all within the hour of the budget
const todo = (id, text, due) => ({ id, text, due, createdAt: T, status: 'open', remindedAt: null, kind: 'commitment' });
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, commitments: [todo('c1', 'Call the dentist', DUE.c1), todo('c3', 'Book the lab', DUE.c3), todo('c4', 'Send the forms', DUE.c4)], facts: [] }));
fs.writeFileSync(P.appFile, JSON.stringify({ sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, size: 'default', look: 'jarvis', introDone: true }));

const out = [];
let side = null, presence = { idle: 1, mic: false };
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push({ at: Date.now(), m });
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark }); // the page has played it
});
const shellBeat = setInterval(() => tell({ type: 'presence', ...presence }), 3000); // as presence.rs sends it
const log = activityLog(P.records);
const page = (from = 0) => out.slice(from).filter((o) => o.m.type === 'ui').map((o) => o.m.msg);
const todoNow = (id) => JSON.parse(fs.readFileSync(P.memoryFile, 'utf8')).commitments.find((c) => c.id === id);
const count = () => page().filter((m) => m.kind === 'queue').at(-1)?.n;
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const asked = (from, start) => page(from).find((m) => m.kind === 'ask' && String(m.placeholder ?? '').startsWith(start));
const say = (text) => { tell({ type: 'voice_state', state: 'listening' }); tell({ type: 'voice_state', state: 'processing' }); tell({ type: 'voice', text }); tell({ type: 'voice_state', state: 'idle' }); };
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
}
try {
  await started(log, tell);

  // the deadlines at risk: the hour's one thing said unasked
  await waitFor((t) => / deadline_at_risk_said /.test(t), ticks(30), 'the deadlines at risk are said'); // the check-ins' timer: every 30 s
  const risk = page().find((m) => m.kind === 'say' && /has no time planned/.test(m.text));
  assert.equal(risk.text.replace(', sir.', '.'), ['Call the dentist', 'Book the lab', 'Send the forms'].map((t, i) => `${t} is due today at ${hm([DUE.c1, DUE.c3, DUE.c4][i])} and has no time planned before then.`).join('\n'));
  assert.doesNotMatch(await log.settled(), / quiet_queued /);

  // the dentist's due time passes: its check-in waits (budget), nothing said or shown, a count of 1
  let from = out.length;
  await clock.jump(side, DUE.c1 + 1000);
  await waitFor((t) => / quiet_queued \{"kind":"checkIn","why":"budget"\}\n/.test(t), ticks(30), 'the check-in waits');
  await waitFor(() => count() === 1, 5000, 'the count on the character');
  assert.ok(!page(from).some((m) => ['say', 'ask'].includes(m.kind)), 'nothing said or shown');
  await log.has(/ checkin_due \{"how":"due"\}\n/);

  // "anything waiting?", typed: the app gives it; the check-in is asked, and a spoken "done" answers it
  from = out.length;
  await typed('anything waiting?');
  await waitFor(() => asked(from, 'Call the dentist was due at'), 10_000, 'the check-in is asked');
  const q = asked(from, 'Call the dentist was due at');
  assert.equal(q.placeholder.split('\n')[0].replace(/, sir(?=[.!?])/, ''), `Call the dentist was due at ${hm(DUE.c1)}. Is it done?`);
  assert.deepEqual([q.choices, q.second, q.third], [['Done', 'Still on it', 'Not yet'], 'second', 'third']);
  await log.has(/ queue_asked \{"items":1\}\n/); await log.has(/ quiet_given \{"by":"asked","items":1,"left":0,"stale":0\}\n/);
  say('done');
  await waitFor(() => todoNow('c1').status === 'done', 10_000, 'marked done');
  await log.has(/ checkin \{"how":"due","answer":"done"\}\n/);
  assert.equal(count(), 0);
  assert.ok(!/ nudge /.test(await log.settled()), 'a to-do gets a check-in, not the due-time nudge');

  // marking it done syncs with Super Productivity, which isn't there: the line that leaves is given first (the budget
  // allows nothing more, so it waits as "budget"), before the owner goes away
  await log.until((t) => / quiet_queued \{"kind":"calendarLine"/.test(t), 10_000);
  const lineWaits = / quiet_queued \{"kind":"calendarLine","why":"budget"\}\n/.test(await log.settled());
  // away: the next one waits, "away"
  presence = { idle: 9999, mic: false }; tell({ type: 'presence', ...presence });
  await log.has(/ presence \{"away":true,"call":false\}\n/);
  await clock.jump(side, DUE.c3 + 1000);
  await waitFor((t) => / quiet_queued \{"kind":"checkIn","why":"away"\}\n/.test(t), ticks(30), 'away: it waits');
  // on a call: the next one waits, "call"
  presence = { idle: 0, mic: true }; tell({ type: 'presence', ...presence });
  await log.has(/ presence \{"away":false,"call":true\}\n/);
  // The follow-ups' review (the owner, 2026-12-09, item 4): a sleep of the Mac here (the lid closed on battery) leaves
  // the call's reading stale at the wake, and the check-in then waits for the hour's budget instead, as the app should;
  // with the Mac awake throughout (no gap between two looks), only "call" passes.
  const n4 = (await log.settled()).length, nap = awake();
  await clock.jump(side, DUE.c4 + 1000);
  const t4 = await waitFor((t) => { nap(); return / quiet_queued \{"kind":"checkIn","why":"(?:call|budget)"\}\n/.test(t.slice(n4)); }, ticks(30), 'on a call: it waits');
  if (!nap.slept()) assert.match(t4.slice(n4), / quiet_queued \{"kind":"checkIn","why":"call"\}\n/, 'on a call: "call"');
  presence = { idle: 0, mic: false }; tell({ type: 'presence', ...presence });
  await log.has(/ presence \{"away":false,"call":false\}\n/);
  const queued = async () => (await log.settled()).split('\n').filter((l) => / quiet_queued /.test(l)).map((l) => l.split(' ').slice(1).join(' ')).join(' | ');
  await waitFor(() => count() === (lineWaits ? 3 : 2), 5000, `two wait, and the calendar's line if it left one (${await queued()})`);

  // a typed request (no model is signed in: its reply is the app's own); after it, the queue is given, soonest first
  from = out.length;
  await typed('what is on my list');
  await waitFor(() => asked(from, 'Book the lab was due at'), 20_000, 'the first one after the reply');
  assert.ok(!asked(from, 'Send the forms'), 'one at a time');
  say('still on it');
  await waitFor(() => asked(from, 'Send the forms was due at'), 10_000, 'then the next');
  tell({ type: 'answer', id: asked(from, 'Send the forms was due at').id, text: 'yes' }); // the Done button
  await waitFor(() => todoNow('c4').status === 'done', 10_000, 'clicked done');
  assert.equal(todoNow('c3').status, 'open', 'still on it: nothing changes');
  await log.has(lineWaits ? / quiet_given \{"by":"exchange","items":3,"left":0,"stale":0\}\n/ : / quiet_given \{"by":"exchange","items":2,"left":0,"stale":0\}\n/);
  await log.has(/ checkin \{"how":"due","answer":"still"\}\n/);
  await waitFor(() => count() === 0, 5000, 'the count is gone');
  const note = fileOf(() => fs.readFileSync(path.join(P.vault, 'Daily', `${clock.dayKey()}.md`), 'utf8'), 'the daily note');
  await note.has(/- \d\d:\d\d Check-in: Book the lab: still on it\n/, 'the still line');
  await note.has(/Done: Call the dentist/, 'the Done line', ticks(30));
  assert.doesNotMatch(await log.settled(), /dentist|Book the lab|Send the forms|anything waiting|still on it/i, 'no titles or words in the log');
} finally {
  clearInterval(shellBeat);
  await stopSidecar(side);
  clock.done();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('check-ins and the quiet queue, the sidecar run: passed');
