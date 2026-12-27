// The follow-ups' review (the owner, 2026-12-09, items 1 and 2), with the real sidecar on a fixed clock, a stand-in
// Anthropic, a stand-in local model server, a stand-in Venice (LADOA_TEST_VENICE, tests only) and a stand-in for the
// hands helper's Keychain commands; the shell, the voice helper and the page played by this test. Run: npm run test:all.
//   - Item 1: when code has put a title in place of "the second one", the request that sends his sentence carries code's
//     line asking the reply to name it: on Claude's route, the local route and Venice's.
//   - Item 2, pairs: a spoken request whose reply ends in a question opens the answer window on the local route and on
//     Venice's, after the reply has played; his answer in it goes to the same route, with the question in its history.
//     The same rules as Claude's: none after a typed request, a courtesy question or with autoListenQuestions off, and a
//     closing phrase heard in it goes nowhere.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { startFakeLocal } from './fakelocal.mjs';
import { fixedClock, started, stopSidecar, waitUntil } from './runclock.mjs';
import { activityLog, count, fileOf } from './runlog.mjs';
import { readSettings, runPlaces, writeSettings } from './settingsfiles.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock();
const KEY = 'vk-RUN-TEST-answer-window-0123';
const NOTE = (t) => `(From the app: "${t}" is the to-do he means; name it in your answer.)`;

/** A stand-in Anthropic: each request gets the next scripted line (else "Noted."); side calls answered apart. */
async function startAnthropic() {
  const a = { bodies: [], lines: [] };
  a.server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const sys = JSON.stringify(j.system ?? ''), side = /pick out what to remember|You compress the older part/.test(sys);
      const text = side ? (/compress/.test(sys) ? '{"summary": "A short talk.", "facts": []}' : '{"facts": []}') : a.lines.shift() ?? 'Noted.';
      if (!side) a.bodies.push(raw);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${a.bodies.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } }); ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {}); res.end();
    });
  });
  await new Promise((r) => a.server.listen(0, '127.0.0.1', r));
  a.port = a.server.address().port;
  return a;
}
/** A stand-in Venice: its list (one private model with tools) and its chat, each answer scripted. */
async function startVenice() {
  const spec = { privacy: 'private', availableContextTokens: 500000, capabilities: { supportsFunctionCalling: true, supportsReasoning: true, supportsReasoningEffort: true, reasoningEffortOptions: ['none', 'low', 'medium', 'high'], supportsE2EE: false, supportsTeeAttestation: false } };
  const v = { chats: [], answers: [] };
  v.server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      if (req.method === 'GET' && req.url === '/api/v1/models?type=text') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ object: 'list', data: [{ id: 'qwen-4-35b-a3b', type: 'text', model_spec: { ...spec, name: 'Qwen 4 35B A3B' } }] })); return; }
      if (req.method !== 'POST' || req.url !== '/api/v1/chat/completions') { res.writeHead(404); res.end(); return; }
      v.chats.push(JSON.parse(raw || '{}'));
      const a = v.answers.shift() ?? { content: 'Noted.' };
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: a.content } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 1200, completion_tokens: 12, prompt_tokens_details: { cached_tokens: 200 } } })}\n\n`);
      res.end('data: [DONE]\n\n');
    });
  });
  await new Promise((r) => v.server.listen(0, '127.0.0.1', r));
  v.base = `http://127.0.0.1:${v.server.address().port}`;
  return v;
}

const anthropic = await startAnthropic(), venice = await startVenice(), local = await startFakeLocal();
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'answerwindow-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const store = path.join(home, 'keychain.json'), hands = path.join(home, 'ladoa-hands');
fs.writeFileSync(store, JSON.stringify({ venice: KEY }));
fs.writeFileSync(hands, `#!${process.execPath}
const fs = require('fs'); const [cmd, name] = process.argv.slice(2); const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
const all = JSON.parse(fs.readFileSync(${JSON.stringify(store)}, 'utf8'));
if (name !== 'venice') out({ ok: false, error: 'bad secret name' });
else if (cmd === 'secret-get') out(all[name] ? { ok: true, found: true, value: all[name] } : { ok: true, found: false });
else out({ ok: false, error: 'not here' });
`, { mode: 0o755 });
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1', LADOA_HANDS: hands, LADOA_TEST_VENICE: venice.base, LADOA_NET_TRY: 'api.venice.ai' };
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true });
const H = 'claude-haiku-5-5';
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import os from 'node:os';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.sandbox = false; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [] }); d.briefings = {};
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false; // clock-driven, off (LESSONS.md)
  d.autoListenQuestions = true; d.talkKeys = true;
  d.local.address = '${local.address}'; d.local.whenOffline = false;
  d.venice.use = true; d.models.choices = ['${H}', 'local', 'venice:qwen-4-35b-a3b']; d.models.default = '${H}'; // choices without the app's default (Opus 5.5 since 2026-12-11): one of them named
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
const C = (id, text) => ({ id, text, due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment' });
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_gr', 'Grant report draft'), C('c_th', 'Thesis chapter 2'), C('c_bu', 'Budget review')] }));
fs.writeFileSync(P.appFile, JSON.stringify({ model: H, sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) { m.answered = out.length; tell({ type: 'speech_mark', mark: m.msg.mark }); }
});
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text).join(' | ');
const listens = (from) => out.slice(from).filter((o) => o.type === 'listen' && o.window != null);
const log = activityLog(P.records);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const stateOf = fileOf(() => fs.readFileSync(path.join(dir, 'state.json'), 'utf8'), 'state.json');
const dones = (t) => count(t, / (?:local|venice)_done \{/g) + count(t, / request_done \{/g);
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitUntil(() => page(from).some((m) => m.kind === 'ask' && m.bar), 5000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
/** Said with the talk keys: the helper's states and its words. */
function spoken(text) {
  const from = out.length;
  tell({ type: 'voice_state', state: 'listening' }); tell({ type: 'voice_state', state: 'processing' });
  tell({ type: 'voice', text, ms: 300, via: 'recognizer' }); tell({ type: 'voice_state', state: 'idle' });
  return from;
}
/** Said in an answer window: the helper's session carries the window's id. */
function inWindow(id, text) {
  tell({ type: 'voice_state', state: 'listening', window: id }); tell({ type: 'voice_state', state: 'processing', window: id });
  tell({ type: 'voice', text, ms: 300, via: 'recognizer', window: id }); tell({ type: 'voice_state', state: 'idle', window: id });
}
/** One request to its end (n: the count of ends before it). */
const ended = (n, what) => waitFor((t) => dones(t) > n, 15_000, what);
const newest = (r) => JSON.stringify(r);

let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- item 1 on Claude's route: "the second one" → the title, and code's line to name it
  anthropic.lines.push('Grant report draft and Thesis chapter 2 are open.');
  let n = dones(await log.settled()); await typed('Which to-dos are open?'); await ended(n, 'Claude\'s list'); await log.settled();
  anthropic.lines.push('Thesis chapter 2 is not urgent.');
  n = dones(await log.settled()); let k = anthropic.bodies.length;
  await typed('Is the second one urgent?'); await ended(n, 'the request'); await log.settled();
  assert.equal(anthropic.bodies.length, k + 1);
  { const b = JSON.stringify(JSON.parse(anthropic.bodies.at(-1)).messages.at(-1)); assert.ok(b.includes('Is Thesis chapter 2 urgent?'), 'the title in place'); assert.ok(b.includes(JSON.stringify(NOTE('Thesis chapter 2')).slice(1, -1)), 'code\'s line to name it'); }
  await log.has(/ name_note \{\}\n/);
  // a request that resolved nothing carries no such line
  n = dones(await log.settled()); await typed('Tell me a joke.'); await ended(n, 'a joke'); await log.settled();
  assert.ok(!JSON.stringify(JSON.parse(anthropic.bodies.at(-1)).messages.at(-1)).includes('is the to-do he means'), 'his newest message carries no such line');

  // ---- the local route
  let from = await typed('use the local model');
  await stateOf.json((s) => s.models?.chosen === 'local', 'the local model chosen');
  await log.settled();
  // item 1: the note, after the app's state line, before his words
  local.answers.push({ content: 'Budget review and Grant report draft are open.' });
  n = dones(await log.settled()); await typed('Which to-dos are open?'); await ended(n, 'the local list'); await log.settled();
  local.answers.push({ content: 'Grant report draft is not urgent.' });
  n = dones(await log.settled()); k = local.requests.length;
  await typed('Is the second one urgent?'); await ended(n, 'the local request'); await log.settled();
  assert.equal(local.requests.length, k + 1);
  { const t = String(local.requests.at(-1).transient_context ?? ''); assert.match(t, /\(From the app, not said by [^)]*\)\n\(From the app: "Grant report draft" is the to-do he means; name it in your answer\.\)\n\n[^\n]*: Is Grant report draft urgent\?$/); }
  await log.has(/ name_note \{"route":"local"\}\n/);
  // the second review (the owner, 2026-12-10, answers a and b): a reply about how things are that leaves the to-do out is
  // kept, with its name put in front by code; logged as named, never the title
  local.answers.push({ content: 'Budget review and Grant report draft are open.' });
  n = dones(await log.settled()); await typed('Which to-dos are open?'); await ended(n, 'the local list again'); await log.settled();
  local.answers.push({ content: 'It is scheduled for 15:00 to 16:00 today.' });
  n = dones(await log.settled()); from = out.length;
  await typed('Is the second one urgent?'); await ended(n, 'the local request, named by code'); await log.settled();
  await waitFor(() => /Grant report draft: it is scheduled for 15:00 to 16:00 today\./.test(said(from)), 5000, 'the name in front');
  assert.doesNotMatch(said(from), /Nothing was changed/, 'a state sentence is no claimed change');
  { const t = await log.settled(); assert.match(t, / local_request \{[^\n]*"named":true/); assert.doesNotMatch(t.split('\n').filter((l) => / local_request /.test(l)).join('\n'), /Grant report draft/, 'never the title'); }

  // item 2: a spoken request, a reply that ends in a question: the window opens once the reply has played
  local.answers.push({ content: 'Which day suits you better, Thursday or Friday?' });
  n = dones(await log.settled()); from = spoken('Help me plan the lab meeting.');
  await ended(n, 'the spoken local request');
  await waitUntil(() => listens(from).length > 0, 10_000, 'the answer window, local');
  { const w = listens(from)[0], at = out.indexOf(w), mark = out.slice(from, at).filter((o) => o.type === 'ui' && o.msg?.kind === 'speech' && o.msg.mark).at(-1);
    assert.ok(mark && mark.answered <= at + 1, 'opened after the reply had played (its mark answered first)'); }
  await log.has(/ auto_listen \{"turn":"local"\}\n/);
  const w1 = listens(from)[0].window;
  local.answers.push({ content: 'Friday it is.' });
  n = dones(await log.settled()); k = local.requests.length;
  inWindow(w1, 'Friday, please.');
  await ended(n, 'the answer, to the local route');
  assert.equal(local.requests.length, k + 1, 'to the local model');
  { const t = String(local.requests.at(-1).transient_context ?? ''); assert.match(t, /Earlier in this conversation:\n[\s\S]*: Help me plan the lab meeting\.\nYou: Which day suits you better, Thursday or Friday\?\n[\s\S]*: Friday, please\.$/, 'the question in its history, then his answer'); }
  await log.settled();

  // the same rules: none after a typed request
  local.answers.push({ content: 'Shall I add it to Friday?' });
  n = dones(await log.settled()); from = await typed('What should I do about the lab meeting?');
  await ended(n, 'typed'); await log.settled();
  assert.equal(listens(from).length, 0, 'typed: no window');
  // none for a courtesy question
  local.answers.push({ content: 'The sun is out over the lab. Anything else?' }); // no claim in it (BROKEN M64)
  n = dones(await log.settled()); from = spoken('Say something cheerful.');
  await ended(n, 'courtesy'); await log.has(/ auto_listen_skipped \{"turn":"local","why":"courtesy"\}\n/);
  await log.settled();
  assert.equal(listens(from).length, 0, 'a courtesy question: no window');
  // a closing phrase heard in the window goes nowhere
  local.answers.push({ content: 'Shall I remind you on Thursday?' });
  n = dones(await log.settled()); from = spoken('The lab meeting needs slides.');
  await ended(n, 'another question'); await waitUntil(() => listens(from).length > 0, 10_000, 'the window');
  k = local.requests.length;
  inWindow(listens(from)[0].window, 'Thanks.');
  await log.settled();
  assert.equal(local.requests.length, k, 'a closing phrase: nothing sent');
  // autoListenQuestions off: none
  { const n0 = count(await log.settled(), / settings_seen \{/g); const d = readSettings(home); d.autoListenQuestions = false; writeSettings(home, d); await waitFor((t) => count(t, / settings_seen \{/g) > n0, 15_000, 'the save noticed'); }
  local.answers.push({ content: 'Which room, the small one or the big one?' });
  n = dones(await log.settled()); from = spoken('I need a room for the lab meeting.');
  await ended(n, 'off'); await log.settled();
  assert.equal(listens(from).length, 0, 'autoListenQuestions off: no window');
  { const n0 = count(await log.settled(), / settings_seen \{/g); const d = readSettings(home); d.autoListenQuestions = true; writeSettings(home, d); await waitFor((t) => count(t, / settings_seen \{/g) > n0, 15_000, 'the save noticed'); }

  // ---- Venice's route: the same pair, and item 1's line
  from = await typed('use Venice');
  await stateOf.json((s) => /^venice:/.test(s.models?.chosen ?? ''), 'Venice chosen');
  await log.settled();
  venice.answers.push({ content: 'Budget review and Thesis chapter 2 are open.' });
  n = dones(await log.settled()); await typed('Which to-dos are open?'); await ended(n, 'Venice\'s list'); await log.settled();
  venice.answers.push({ content: 'Budget review is not urgent.' });
  n = dones(await log.settled()); k = venice.chats.length;
  await typed('Is the first one urgent?'); await ended(n, 'the Venice request'); await log.settled();
  assert.equal(venice.chats.length, k + 1);
  { const b = newest(venice.chats.at(-1)); assert.ok(b.includes('Is Budget review urgent?'), 'the title in place'); assert.ok(b.includes(JSON.stringify(NOTE('Budget review')).slice(1, -1)), 'code\'s line to name it'); }
  await log.has(/ name_note \{"route":"venice"\}\n/);
  venice.answers.push({ content: 'Should the review take an hour or two?' });
  n = dones(await log.settled()); from = spoken('Help me plan the budget meeting.');
  await ended(n, 'the spoken Venice request');
  await waitUntil(() => listens(from).length > 0, 10_000, 'the answer window, Venice');
  await log.has(/ auto_listen \{"turn":"venice"\}\n/);
  venice.answers.push({ content: 'An hour, then.' });
  n = dones(await log.settled()); k = venice.chats.length;
  inWindow(listens(from)[0].window, 'One hour.');
  await ended(n, 'the answer, to Venice');
  assert.equal(venice.chats.length, k + 1, 'to Venice');
  { const b = newest(venice.chats.at(-1)); assert.match(b, /You: Should the review take an hour or two\?\\n[^"]*: One hour\./, 'the question in its history, then his answer'); }
  assert.ok(!local.requests.some((r) => newest(r).includes('One hour.')), 'not to the local model');

  const t = await log.settled();
  assert.doesNotMatch(t, /grant|thesis|budget|lab meeting|thursday|friday/i, 'no words in the log');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close(); venice.server.close(); await local.close();
  clock.done();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('the reply names what code resolved, and the answer window on every route, the sidecar run: passed');
