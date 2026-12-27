// Follow-ups (the owner, 2026-12-09 15:41), with the real sidecar signed in to a stand-in Anthropic, a stand-in Super
// Productivity and a stand-in local model server on this Mac; the shell and the page played by this test.
// Run: npm run test:all.
//   - Item 3, what was just mentioned: after Claude's reply names two to-dos, "mark the second one done" and "mark them
//     done" are done by code with no request; "what about that one?" asks "Which one?" with their titles; nothing kept
//     after the minutes, after a reply that names none, or across private mode: the words go on as before.
//   - Item 5, an app's name nearly right: "open supper productivity" asks "Did you mean Super Productivity?", and a yes
//     opens it; the name goes into state.json's appsOpened.
//   - Item 2, the local route: an exchange code answered before the route (the done words) is in the history the next
//     local request sees, as his words and code's line.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar } from './runclock.mjs';
import { runPlaces } from './settingsfiles.mjs';
import { startFakeLocal } from './fakelocal.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // Wednesday 25 November 2026, 14:05 (test/runclock.mjs)

/** A stand-in Anthropic: each request gets the next scripted line (else "Noted."). */
async function standIn() {
  const bodies = [], lines = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const sys = JSON.stringify(j.system ?? ''), side = /pick out what to remember|You compress the older part/.test(sys);
      const text = side ? (/compress/.test(sys) ? '{"summary": "A short talk.", "facts": []}' : '{"facts": []}') : lines.shift() ?? 'Noted.';
      if (!side) bodies.push(raw);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${bodies.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } }); ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {}); res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, bodies, lines, port: server.address().port };
}

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'followups-run-')));
const tmp = path.join(home, 'tmp'), bin = path.join(home, 'bin'); fs.mkdirSync(tmp); fs.mkdirSync(bin);
// `open` would start apps on this Mac: a stand-in that knows one app, Super Productivity, and records what it opened
const opened = path.join(tmp, 'opened.txt');
fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nif [ "$1" = "-a" ] && [ "$2" = "Super Productivity" ]; then printf '%s\\n' "$2" >> '${opened}'; exit 0; fi\necho "Unable to find application named '$2'" >&2\nexit 1\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1' };
const anthropic = await standIn();
const local = await startFakeLocal();
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import os from 'node:os';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.sandbox = false; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [], dayStart: '09:00', dayEnd: '18:00' });
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
  d.local.address = '${local.address}'; d.models.choices = ['claude-haiku-5-5', 'local']; d.models.default = 'claude-haiku-5-5'; // choices without the app's default (Opus 5.5 since 2026-12-11): one of them named
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
const C = (id, text, more = {}) => ({ id, text, due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...more });
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_gr', 'Grant report draft'), C('c_th', 'Thesis chapter 2'), C('c_bu', 'Budget review'), C('c_et', 'Ethics form'), C('c_po', 'Poster draft'), C('c_la', 'Lab inventory')] }));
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
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text).join(' ');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const log = activityLog(P.records);
const mem = () => JSON.parse(fs.readFileSync(P.memoryFile, 'utf8'));
const status = (id) => mem().commitments.find((x) => x.id === id)?.status;
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  await new Promise((r) => setTimeout(r, 300)); // words sent within a quarter second of a question are not its answer (BROKEN M68)
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
/** A request Claude answers with a line naming to-dos: the reply, once the request is done. */
async function claudeSays(ask, line) {
  const n = anthropic.bodies.length, d = (await log.settled()).split('\n').filter((l) => l.includes(' request_done ')).length;
  anthropic.lines.push(line);
  await typed(ask);
  await waitFor(() => anthropic.bodies.length > n, 10_000, `the request for "${ask}"`);
  await log.waitFor((t) => t.split('\n').filter((l) => l.includes(' request_done ')).length > d, 10_000, 'its end');
  await log.settled();
}
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- item 3: the second one, by code, no request
  await claudeSays('Which to-dos are open?', 'Grant report draft and Thesis chapter 2 are open.');
  let n = anthropic.bodies.length;
  let from = await typed('Mark the second one done.');
  await waitFor(() => status('c_th') === 'done', 10_000, 'the second one marked done');
  assert.equal(status('c_gr'), 'open'); assert.equal(anthropic.bodies.length, n, 'no request');
  await log.has(/ mentioned \{"how":"one","n":1\}/);

  // ---- the owner, 2026-12-10 (item 2): a to-do's own fields, by code on Claude's route: named whole (the one just marked
  // done), and from what was just mentioned; no request, the field logged and never the title
  await log.settled();
  n = anthropic.bodies.length;
  from = await typed('Is Thesis chapter 2 done?');
  await waitFor(() => /Yes, "Thesis chapter 2" is done\./.test(said(from)), 8000, 'done, by code');
  await claudeSays('Which to-dos are open?', 'Grant report draft and Budget review are open.');
  n = anthropic.bodies.length;
  from = await typed('Is the first one done?');
  await waitFor(() => /No, "Grant report draft" is still open\./.test(said(from)), 8000, 'still open, by code');
  assert.equal(anthropic.bodies.length, n, 'no request');
  { const t = await log.has(/ field_answer \{"field":"done"\}/); assert.doesNotMatch(t.split('\n').filter((l) => / field_answer /.test(l)).join('\n'), /Grant|Thesis/); }

  // ---- "mark them done": both, one line, no request
  await claudeSays('And the others?', 'Budget review and Ethics form are still open.');
  n = anthropic.bodies.length;
  from = await typed('Mark them done.');
  await waitFor(() => status('c_bu') === 'done' && status('c_et') === 'done', 10_000, 'both marked done');
  await waitFor(() => /"Budget review" and "Ethics form" are done\./.test(said(from)), 5000, 'one line');
  assert.equal(anthropic.bodies.length, n, 'no request');

  // ---- several, and his words don't pick one: "Which one?" with their titles; never mind changes nothing
  await claudeSays('What is left?', 'Grant report draft, Poster draft and Lab inventory are left.');
  n = anthropic.bodies.length;
  from = await typed('What about that one?');
  await waitFor(() => asks(from).length > 0, 8000, 'the question');
  let q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'Which one?');
  assert.deepEqual(q.choices, ['Grant report draft', 'Poster draft', 'Lab inventory', 'Never mind']);
  tell({ type: 'answer', id: q.id, text: 'fourth' }); // its fourth button, Never mind, clicked
  await log.has(/ mentioned_answer \{"by":"none"\}/);
  assert.equal(anthropic.bodies.length, n, 'no request');

  // ---- nothing kept: a reply that names none, the minutes past, private mode: the words go on as before
  await claudeSays('Which to-dos are open?', 'Grant report draft and Poster draft are open.');
  await claudeSays('Tell me a joke.', 'Why did the pipette cross the bench?');
  n = anthropic.bodies.length;
  await typed('Mark the first one done.');
  await waitFor(() => anthropic.bodies.length > n, 10_000, 'to Claude: the joke named no to-do');
  assert.equal(status('c_gr'), 'open');
  await log.settled();
  await claudeSays('Which to-dos are open?', 'Grant report draft and Poster draft are open.');
  await clock.jump(side, clock.now() + 6 * 60_000); await log.settled();
  n = anthropic.bodies.length;
  await typed('Mark the first one done.');
  await waitFor(() => anthropic.bodies.length > n, 10_000, 'to Claude: six minutes later');
  assert.equal(status('c_gr'), 'open');
  await log.settled();
  await claudeSays('Which to-dos are open?', 'Grant report draft and Poster draft are open.');
  const resolved = async () => ((await log.settled()).match(/ mentioned \{"how":"one","n":1\}/g) ?? []).length;
  const before = await resolved();
  from = await typed('private mode');
  await waitFor(() => /Private mode is on/.test(said(from)), 5000, 'private mode on');
  await log.settled();
  from = await typed('Mark the first one done.');
  await log.settled();
  assert.equal(status('c_gr'), 'open', 'not across private mode');
  assert.equal(await resolved(), before, 'not resolved across private mode');
  from = await typed('back to Claude');
  await waitFor(() => /Private mode is off/.test(said(from)), 5000, 'private mode off');
  await log.settled();

  // ---- item 5: an app's name heard nearly right
  from = await typed('Open supper productivity.');
  await waitFor(() => asks(from).length > 0, 10_000, 'did you mean');
  q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'Did you mean Super Productivity?');
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => fs.existsSync(opened) && /Super Productivity/.test(fs.readFileSync(opened, 'utf8')), 10_000, 'opened');
  await waitFor(() => (state().appsOpened ?? []).includes('Super Productivity'), 5000, 'kept as an app opened');
  await log.has(/ app_near \{"asked":1,"yes":true\}/);
  await log.settled();

  // ---- item 2: the local route's history holds what code answered before the route
  from = await typed('use the local model');
  await waitFor(() => state().models?.chosen === 'local', 5000, 'the local model chosen');
  await log.settled();
  from = await typed('Grant report draft is done.');
  await waitFor(() => status('c_gr') === 'done', 10_000, 'done by code');
  await log.settled();
  local.answers.push({ content: 'Sure.' });
  const r0 = local.requests.length;
  await typed('What should I do next?');
  await waitFor(() => local.requests.length > r0, 10_000, 'the local request');
  const sent = String(local.requests.at(-1).transient_context ?? JSON.stringify(local.requests.at(-1).messages));
  assert.match(sent, /Earlier in this conversation:\n[\s\S]*: Grant report draft is done\.\nYou: "Grant report draft" is done\./, 'his words and code\'s line');

  assert.doesNotMatch(await log.settled(), /grant|thesis|budget|ethics|poster|inventory|supper/i, 'no words in the log');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close(); await local.close();
  clock.done();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('follow-ups (what was just mentioned, the history, an app\'s name nearly right), the sidecar run: passed');
