// Round 2, item 5 (the catalogue plan's point 3): code asks for a missing piece, with the real sidecar signed in to a
// stand-in Anthropic on this Mac; the shell and the page played by this test. Run: npm run test:all (about a minute).
// Clock-driven settings are off (LESSONS.md). No real model request is made.
//   - "Remind me to call the plumber.": a bubble asks when, with buttons, and no request is made; said "at 5 pm": one
//     request, his sentence completed.
//   - Typed while it is open: the answer, the same. "Never mind": nothing, no request. The first button: its time.
//   - A complete request: no bubble, the request at once. The log has no words.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)

async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? '');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    return { text: 'Noted.' };
  };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const a = answer(j);
      if (!a.side) bodies.push(raw);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${bodies.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      let index = 0;
      if (a.text) { ev('content_block_start', { index, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index, delta: { type: 'text_delta', text: a.text } }); ev('content_block_stop', { index }); index++; }
      for (const [name, input] of a.tools ?? []) {
        ev('content_block_start', { index, content_block: { type: 'tool_use', id: `toolu_${bodies.length}_${index}`, name, input: {} } });
        ev('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } });
        ev('content_block_stop', { index }); index++;
      }
      ev('message_delta', { delta: { stop_reason: a.tools ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, bodies, port: server.address().port };
}

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pieces-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const bin = path.join(home, 'bin'), opened = path.join(tmp, 'opened.txt'); fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${opened}'\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state, sideDir = P.records;
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(P.piRecords, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.talkKeys = false; d.briefings = {}; // clock-driven, off (LESSONS.md)
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [{ id: 'c1', text: 'Thesis chapter 2', status: 'open', kind: 'commitment', createdAt: clock.now() }] }));
fs.writeFileSync(P.appFile, JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const shell = (from, type) => out.slice(from).filter((o) => o.type === type);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const shown = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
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
const lastSaid = () => { const j = JSON.parse(anthropic.bodies.at(-1)); const m = j.messages.filter((x) => x.role === 'user').at(-1); return (typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? '').join(' ')); };
const BUTTON = ['yes', 'second', 'third', 'fourth'];
let timer = null;
try {
  await started(activity, tell); beat(); timer = setInterval(beat, 1000);
  await activity.settled();

  // ---- a reminder with no time: asked by code, with buttons; no request
  let from = await typed('Remind me to call the plumber.');
  await waitFor(() => asks(from).some((m) => /^When should I remind you(?:, sir)?\?/.test(m.placeholder ?? '')), 5000, 'the question');
  let q = asks(from).find((m) => /^When should I remind you/.test(m.placeholder ?? ''));
  assert.equal(q.choices.at(-1), 'Never mind'); assert.ok(q.choices.length >= 2 && q.choices.length <= 4, JSON.stringify(q.choices));
  for (const c of q.choices.slice(0, -1)) assert.match(c, /^(?:\d\d:\d\d|Tomorrow, \d\d:\d\d)$/, 'a free start');
  await activity.has(/ piece_asked \{"action":"remind","piece":"when","offered":\d\}/);
  await activity.settled();
  assert.equal(anthropic.bodies.length, 0, 'no request while it asks');
  // said: his sentence, completed; then made by code with no request (round 2, item 6)
  tell({ type: 'voice', text: 'at 5 pm', ms: 300, via: 'recognizer' });
  await activity.has(/ piece_answer \{"by":"said"\}/);
  await activity.has(/ code_did \{"tool":"remember_commitment","by":"code","ok":true,"args":\{"due":"\d{4}-\d\d-\d\dT17:00:00","kind":"reminder"\}\}/);
  await waitFor(() => /I'll remind you to call the plumber (?:tomorrow )?at 17:00\./.test(said(from).join(' ')), 10_000, 'code\'s line');
  assert.equal(anthropic.bodies.length, 0, 'no request');

  // ---- typed while it is open: the answer
  from = await typed('Remind me to send Marco the slides.');
  await waitFor(() => asks(from).some((m) => /^When should I remind you/.test(m.placeholder ?? '')), 5000, 'the question again');
  await typed('tomorrow at 9');
  await waitFor(() => /I'll remind you to send Marco the slides tomorrow at 09:00\./.test(said(from).join(' ')), 10_000, 'code\'s line');
  assert.equal(anthropic.bodies.length, 0, 'no request');
  await activity.settled();

  // ---- typed while it is open, not an answer: the question dropped, the words a new request (the owner, 2026-12-04)
  from = await typed('Remind me to call the bank.');
  await waitFor(() => asks(from).some((m) => /^When should I remind you/.test(m.placeholder ?? '')), 5000, 'the question');
  await typed('What is the capital of Peru?');
  await waitFor(() => anthropic.bodies.length === 1, 10_000, 'the request');
  assert.match(lastSaid(), /What is the capital of Peru\?\n\(The app's note on .+: the app did it itself, without asking you: remember_commitment \(to-do \w+, kind reminder, due [\d:T-]+\)\. It worked\.\)$/, 'with what code did just before (the owner, 2026-12-04)');
  assert.doesNotMatch(lastSaid(), /bank/);
  await activity.has(/ piece_dropped \{\}/);
  await activity.settled();

  // ---- never mind: nothing, no request
  from = await typed('Remind me to water the plants.');
  await waitFor(() => asks(from).some((m) => /^When should I remind you/.test(m.placeholder ?? '')), 5000, 'the question');
  q = asks(from).find((m) => /^When should I remind you/.test(m.placeholder ?? ''));
  tell({ type: 'answer', id: q.id, text: BUTTON[q.choices.length - 1] });
  await activity.has(/ piece_answer \{"by":"none"\}/);
  await activity.settled();
  assert.equal(anthropic.bodies.length, 1, 'never mind: no request');

  // ---- a block for an open to-do, no time: the first button's time
  from = await typed('Book two hours for the thesis chapter on Thursday.');
  await waitFor(() => asks(from).some((m) => /^What time(?:, sir)?\?/.test(m.placeholder ?? '')), 5000, 'what time');
  q = asks(from).find((m) => /^What time/.test(m.placeholder ?? ''));
  assert.ok(!q.choices.join(' ').includes('Thesis') && !(q.placeholder ?? '').includes('Thesis'), 'no title in the question or its buttons');
  assert.match(q.choices[0], /^\d\d:\d\d$/);
  tell({ type: 'answer', id: q.id, text: 'yes' });
  // part of the title, one open to-do with it (the owner, 2026-12-04): code asks for a yes with the whole title and the
  // times; a no changes nothing, and no request is made
  await waitFor(() => asks(from).some((m) => /^Book "Thesis chapter 2"/.test(m.placeholder ?? '')), 8000, 'the yes');
  { const y = asks(from).find((m) => /^Book "Thesis chapter 2"/.test(m.placeholder ?? ''));
    assert.match(y.placeholder.split('\n')[0], new RegExp(`^Book "Thesis chapter 2" (?:today at |tomorrow at |on Thursday \\d+ \\w+, )${q.choices[0]} for 2 hours\\?$`));
    tell({ type: 'answer', id: y.id, text: 'no' }); }
  await waitFor(() => said(from).some((t) => /^Nothing was changed/.test(t)), 8000, 'nothing changed');
  assert.equal(anthropic.bodies.length, 1, 'no request');
  await activity.has(/ piece_answer \{"by":"pick"\}/);
  await activity.settled();

  // ---- complete: no bubble; code makes it, no request (round 2, item 6)
  from = await typed('Remind me in 20 minutes to call Anna.');
  await waitFor(() => /I'll remind you to call Anna (?:tomorrow )?at \d\d:\d\d\./.test(said(from).join(' ')), 10_000, 'code\'s line');
  assert.equal(asks(from).filter((m) => /^When should I remind you|^What time/.test(m.placeholder ?? '')).length, 0, 'nothing asked');
  assert.equal(anthropic.bodies.length, 1, 'no request');

  // ---- the owner, 2026-12-05: a spoken question left open, then the talk keys and words that aren't its answer: the
  // question closes (nothing saved), the words are a new request, and every later spoken request reaches Ladoa
  const key = (text) => { tell({ type: 'voice_state', state: 'listening' }); tell({ type: 'voice_state', state: 'processing' }); tell({ type: 'voice', text, ms: 300, via: 'recognizer' }); tell({ type: 'voice_state', state: 'idle' }); };
  const n0 = anthropic.bodies.length;
  from = out.length; key('Remind me to call the dentist.');
  await waitFor(() => asks(from).some((m) => /^When should I remind you/.test(m.placeholder ?? '')), 5000, 'the spoken question');
  await activity.settled();
  from = out.length; key('Who wrote Middlemarch?');
  await activity.has(/ bubble_answer \{"by":"dropped"\}/, 'closed by words that were not its answer');
  await activity.has(/ piece_dropped \{\}/);
  await waitFor(() => anthropic.bodies.length === n0 + 1, 10_000, 'the words went on as a request'); assert.match(lastSaid(), /Who wrote Middlemarch\?/);
  assert.ok(!JSON.parse(fs.readFileSync(P.memoryFile, 'utf8')).commitments.some((c) => /dentist/i.test(c.text)), 'nothing saved for the question');
  const heardBefore = (await activity.settled()).split('\n').filter((l) => / bubble_heard /.test(l)).length;
  from = out.length; key('What is the capital of Peru?');
  await waitFor(() => anthropic.bodies.length === n0 + 2, 10_000, 'a request to the model'); await waitFor(() => /Noted/.test(shown(from) + said(from).join(' ')), 10_000, 'its reply');
  await activity.settled();
  from = out.length; key('Remind me in 30 minutes to stretch.');
  await waitFor(() => /I'll remind you to stretch (?:tomorrow )?at \d\d:\d\d\./.test(said(from).join(' ')), 10_000, 'made by code');
  await activity.settled();
  from = out.length; key('What is on my calendar today?');
  await waitFor(() => said(from).some((t) => /today|calendar/i.test(t)), 10_000, 'answered by code');
  await activity.settled();
  from = out.length; key('Thanks.');
  await activity.settled();
  assert.equal((await activity.settled()).split('\n').filter((l) => / bubble_heard /.test(l)).length, heardBefore, 'no later request went to a bubble');
  assert.equal(asks(0).filter((m) => /^When should I remind you/.test(m.placeholder ?? '')).length >= 1, true);

  const log = await activity.settled();
  for (const w of ['plumber', 'Marco', 'plants', 'Thesis', 'at 5 pm', 'Anna', 'bank', 'Peru', 'dentist', 'stretch', 'Middlemarch']) assert.ok(!log.includes(w), `not in the log: ${w}`);
  console.log('missing pieces, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
