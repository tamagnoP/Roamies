// Feature 44 (queue item 8a), with the real sidecar signed in to a stand-in Anthropic on this Mac; the shell and the
// page played by this test; spoken replies on, in the Mac's own voice. Run: npm run test:all.
//   - "Jarvis, we have company" typed: no request, its line shown, state.json and the mark.
//   - A typed request: its reply on screen in full; one neutral line spoken (the speaker reports how many characters it
//     said); the request carries the written style, not the spoken one.
//   - A spoken request within 30 s: on screen, nothing spoken (the same neutral line isn't said again).
//   - pi's Send bubble, asked in a spoken exchange: "A question for you on screen."; the answer window still opens.
//   - A reminder: shown with its title; "A reminder for you on screen." spoken.
//   - A restart keeps it (state.json, the mark); Mission Control's Company box; "Show them here" refused.
//   - "We're alone again": its line; replies are spoken in full again, in the spoken style.
// Clock-driven settings are off or far away (LESSONS.md). No real model request is made.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { NEUTRAL } from '../company.mjs';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)

const REPLY = 'Dr Lee meets you at three about the grant review.';
async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? ''), last = j.messages?.at(-1);
    const parts = Array.isArray(last?.content) ? last.content : [{ type: 'text', text: String(last?.content ?? '') }];
    const said = parts.filter((p) => p.type === 'text').map((p) => p.text).at(-1) ?? '';
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (parts.some((p) => p.type === 'tool_result')) return { text: 'Very well.' };
    if (/ask pi/.test(said)) return { tools: [['ask_pi', { prompt: 'List the files in this project.', mode: 'read' }]] };
    if (/meeting|grant/.test(said)) return { text: REPLY };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'company-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.join(home, 'Projects', 'grant'), { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.autoSendReadOnly = 0; d.briefings = {};
  d.project = '~/Projects/grant'; d.projects = ['~/Projects/grant'];
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
const dueAt = clock.now() + 30 * 60_000; // comes due when the test moves the clock on to it
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [
  { id: 'c1', text: 'Call the dentist', due: dueAt, createdAt: clock.now(), status: 'open', remindedAt: null, kind: 'reminder' },
  { id: 'c2', text: 'Book the clinic results talk', status: 'open', private: true, createdAt: clock.now(), kind: 'commitment' },
] }));
fs.writeFileSync(P.appFile, JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'voice' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
let side;
function start() {
  side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
  readline.createInterface({ input: side.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    out.push(m);
    if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
  });
}
const stop = () => stopSidecar(side);
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const shown = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
const spokeChars = (from) => page(from).filter((m) => m.kind === 'speech' && m.end && m.chars).map((m) => m.chars);
const pages = (from = 0) => out.slice(from).filter((o) => o.type === 'mission' && o.msg?.kind === 'page').map((o) => o.msg.page);
const log = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const done = (t, n) => (t.match(/ request_done \{/g) ?? []).length >= n;
const neutral = (line) => [line.length, line.replace(/\.$/, ', sir.').length]; // with or without the form of address
const mark = (from) => page(from).filter((m) => m.kind === 'company').map((m) => m.on);
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const spoken = (text) => { const from = out.length; tell({ type: 'voice_state', state: 'listening' }); tell({ type: 'voice_state', state: 'processing' }); tell({ type: 'voice', text }); tell({ type: 'voice_state', state: 'idle' }); return from; };
let timer = null;
try {
  start();
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- on, typed: by code, no request
  let from = await typed('Jarvis, we have company');
  await waitFor(() => said(from).length > 0, 4000, 'its line');
  assert.match(said(from)[0], /^Understood(?:, sir)?\.$/);
  assert.deepEqual(mark(from), [true], 'the mark');
  assert.equal(state().company?.on, true, 'kept in state.json');
  await log.has(/ company \{"on":true,"by":"typed"\}\n/);
  await log.settled();
  assert.equal(anthropic.bodies.length, 0, 'never sent to a model');

  // ---- a typed request: the reply in full on screen, one neutral line spoken, the written style asked for
  from = await typed('when is the grant meeting?');
  await waitFor((t) => done(t, 1), 20_000, 'the reply');
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'something spoken');
  assert.equal(shown(from), REPLY, 'the bubble keeps the text');
  assert.deepEqual(spokeChars(from).filter((n) => !neutral(NEUTRAL.reply).includes(n)), [], `only "${NEUTRAL.reply}" was spoken (${spokeChars(from)})`);
  assert.match(anthropic.bodies[0], /You talk through small speech bubbles/, 'replies written for the screen');
  assert.doesNotMatch(anthropic.bodies[0], /You talk out loud/);

  // ---- a spoken request within 30 s: on screen, nothing spoken
  from = spoken('Jarvis, and the grant budget?');
  await waitFor((t) => done(t, 2), 20_000, 'the spoken reply');
  await log.settled();
  assert.equal(shown(from), REPLY);
  assert.deepEqual(spokeChars(from), [], 'the same neutral line within 30 s is not said again');

  // ---- pi's Send, asked in a spoken exchange: the question's neutral line; the answer window still opens
  from = spoken('Jarvis, ask pi to list the files');
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && /^Send to pi\?/.test(m.placeholder ?? '')), 20_000, 'the Send bubble');
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'the question spoken');
  assert.ok(neutral(NEUTRAL.question).includes(spokeChars(from)[0]), `"${NEUTRAL.question}" (${spokeChars(from)})`);
  await waitFor(() => out.slice(from).some((o) => o.type === 'listen'), 8000, 'the answer window opens');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && /^Send to pi\?/.test(m.placeholder ?? '')).id, text: "Don't send" });
  await waitFor((t) => done(t, 3), 20_000, 'the request ends');
  assert.doesNotMatch(await log.settled(), / pi_start /, 'nothing went to pi');

  // ---- a reminder: its title on screen, the reminder's neutral line spoken
  from = out.length;
  await clock.jump(side, dueAt + 1000);
  await waitFor(() => said(from).some((t) => t.startsWith('Call the dentist')), ticks(30), 'the reminder');
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'the reminder spoken');
  assert.ok(neutral(NEUTRAL.reminder).includes(spokeChars(from)[0]), `"${NEUTRAL.reminder}" (${spokeChars(from)})`);

  // ---- a restart keeps it
  clearInterval(timer); await stop();
  from = out.length;
  start();
  await started(log, tell, { n: 2 }); beat(); timer = setInterval(beat, 1000);
  await waitFor(() => mark(from).includes(true), 5000, 'the mark again after a restart');
  assert.equal(state().company?.on, true);

  // ---- Mission Control: the Company box; private titles refused
  from = out.length;
  tell({ type: 'mission_open', page: 'privacy', tab: 'modes' }); tell({ type: 'mission_page', page: 'privacy', tab: 'modes' }); // round 3, item 5: Privacy → Private, company, masking
  await waitFor(() => pages(from).some((p) => p.id === 'privacy'), 3000, 'the Privacy page');
  const priv = () => pages(from).filter((p) => p.id === 'privacy').at(-1);
  const box = (t) => priv().columns.flat().find((b) => b.title === t);
  assert.equal(box('Company').chip.text, 'On');
  assert.deepEqual(box('Private mode').items, [{ text: 'Not while you have company.' }]);
  tell({ type: 'mission_act', act: 'show_private' });
  await waitFor((t) => / mission_private_refused \{"why":"company"\}/.test(t), 3000, 'refused');
  await log.settled();
  assert.ok(!JSON.stringify(pages(from)).includes('Book the clinic'), 'no private title shown');
  tell({ type: 'mission_closed', why: 'closed' });

  // ---- off, typed; replies spoken in full again, in the spoken style
  from = await typed("Jarvis, we're alone again");
  await waitFor(() => said(from).length > 0, 4000, 'its line');
  assert.match(said(from)[0], /^Very good(?:, sir)?\. Back to normal(?:, sir)?\.$/);
  assert.deepEqual(mark(from), [false]);
  assert.equal(state().company, undefined, 'gone from state.json');
  await log.has(/ company \{"on":false,"by":"typed"\}\n/);
  const n = anthropic.bodies.length;
  from = await typed('when is the grant meeting?');
  await waitFor((t) => anthropic.bodies.length > n && done(t, 4), 20_000, 'the reply');
  await waitFor(() => spokeChars(from).length > 0, 15_000, 'spoken');
  assert.ok(spokeChars(from)[0] >= REPLY.length - 2, `the reply itself spoken (${spokeChars(from)})`);
  assert.match(anthropic.bodies.at(-1), /You talk out loud/, 'the spoken style again');
  assert.doesNotMatch(await log.settled(), /Dr Lee|dentist|clinic|grant meeting|grant budget/i, 'no words in the log');
  // round 2 (the owner, 2026-12-03): the two phrases, counted as code's uses of the company row; names and numbers only
  assert.deepEqual(state().toolUse?.company, { model: 0, code: 2, last: new Date(clock.now()).toLocaleDateString('en-CA') });
} finally {
  clearInterval(timer);
  await stop();
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('company, the sidecar run: passed');
