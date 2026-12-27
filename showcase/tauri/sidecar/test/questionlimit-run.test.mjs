// The owner, 2026-12-05 (after the fixes after round 2's end-to-end pass), with the real sidecar signed in to a stand-in
// Anthropic and a stand-in Super Productivity on this Mac; the shell and the page played by this test. Run: npm run test:all.
//   - The tool schema takes 1 minute and up: "make it 4" gets code's "At 4, or for 4 minutes?" on Claude's route, and a
//     block under 5 minutes is refused by code, before any yes.
//   - limits.questionSeconds covers every question inside a request: the calendar's own (an overlap, move it or a new
//     one, also in a request code answers), files' "read this file?", forget and lift. No answer: nothing is done, the
//     line "No answer, so nothing was changed.", the request ends, and the question isn't kept for later.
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
const TOKEN = 'Cq'.repeat(16);

/** A stand-in Super Productivity: only the requests calendar.mjs makes. */
function startSP() {
  const tasks = new Map(); let seq = 0;
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (d) => parts.push(d)).on('end', () => {
      const url = new URL(req.url, 'http://x'), body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : undefined;
      const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data })); };
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { server: 'up', rendererReady: true });
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { code: 'UNAUTHORIZED', message: 'Invalid authorization token.' });
      const id = url.pathname.startsWith('/tasks/') ? decodeURIComponent(url.pathname.slice(7)) : null;
      if (req.method === 'GET' && url.pathname === '/tasks') return send(200, [...tasks.values()].filter((t) => url.searchParams.get('source') !== 'archived' && (url.searchParams.get('includeDone') === 'true' || !t.isDone)));
      if (req.method === 'POST' && url.pathname === '/tasks') { const t = { id: `sp${++seq}`, title: String(body.title).trim(), isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', notes: '', created: Date.now(), ...Object.fromEntries(Object.entries(body).filter(([k]) => !['title', 'isIgnoreShortSyntax'].includes(k))) }; tasks.set(t.id, t); return send(201, t); }
      if (id && req.method === 'GET') return tasks.has(id) ? send(200, tasks.get(id)) : send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' });
      if (id && req.method === 'PATCH') { const t = tasks.get(id); if (!t) return send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' }); const { isIgnoreShortSyntax, ...ch } = body; for (const [k, v] of Object.entries(ch)) { if (v === null) delete t[k]; else t[k] = v; } return send(200, t); }
      send(404, { code: 'NOT_FOUND', message: 'Route not found' });
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, tasks, port: server.address().port })));
}
/** A stand-in Anthropic: each request of this test answered with the tool call it needs. */
async function standIn() {
  const bodies = [];
  const lastUser = (j) => { const m = (j.messages ?? []).filter((x) => x.role === 'user').at(-1); return !m ? '' : typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? p.content ?? '').join(' '); };
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? '');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    const u = lastUser(j), last = (j.messages ?? []).at(-1);
    if (last?.role === 'user' && Array.isArray(last.content) && last.content.some((p) => p.type === 'tool_result')) return { text: 'All done.' };
    if (/shift the grant one, make it 4/i.test(u)) return { tools: [['move_block', { todo: 'c_gr', minutes: 4 }]] };
    if (/an hour tomorrow at 4 for the thesis chapter 2, it is urgent/i.test(u)) return { tools: [['schedule_block', { todo: 'c_th', date: 'tomorrow', start: '16:00', minutes: 60 }]] };
    if (/an hour on friday at 10 for the grant report draft by its name/i.test(u)) return { tools: [['schedule_block', { title: 'Grant report draft', date: 'friday', start: '10:00', minutes: 60 }]] };
    if (/look at the code for me/i.test(u)) return { tools: [['read_file', { path: 'segment.py' }]] };
    if (/that old preference is outdated now/i.test(u)) return { tools: [['use_tool', { name: 'forget_fact', args: { id: 'f1' } }]] }; // a rare tool, through the look-up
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

const sp = await startSP();
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'questionlimit-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: String(sp.port) };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.sandbox = false; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [], dayStart: '09:00', dayEnd: '18:00', gapMinutes: 0 });
  d.project = '~/Projects/thesis'; d.projects = ['~/Projects/thesis'];
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
const memFile = P.memoryFile;
const t0 = new Date(clock.now());
const C = (id, text, more = {}) => ({ id, text, due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...more });
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [{ id: 'f1', text: 'Tiago prefers tea in the morning.', createdAt: clock.now() - 864e5 }], commitments: [C('c_gr', 'Grant report draft'), C('c_th', 'Thesis chapter 2'), C('c_bu', 'Budget review'), C('c_pv', 'Secret plan', { private: true })] }));
fs.mkdirSync(path.join(home, 'Projects', 'thesis'), { recursive: true });
fs.writeFileSync(path.join(home, 'Projects', 'thesis', 'segment.py'), 'def segment(image):\n    return image > 0.5\n');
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
const shownText = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const replied = (from) => page(from).some((m) => m.kind === 'agent' && m.e?.type === 'done');
const log = activityLog(P.records);
const mem = () => JSON.parse(fs.readFileSync(memFile, 'utf8'));
const blocks = () => { const c = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')).calendar ?? {}, o = {}; for (const a of c.actions ?? []) o[a.todo] = { start: a.start, minutes: a.minutes }; for (const [id, l] of Object.entries(c.links ?? {})) if (l.local?.start != null) o[id] = { start: l.local.start, minutes: l.local.minutes }; return o; };
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  await new Promise((r) => setTimeout(r, 300)); // words sent within a quarter second of a question are not its answer (BROKEN M68)
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
const setting = (f) => { const d = readSettings(home); f(d); writeSettings(home, d); };
/** A question left unanswered: limits.questionSeconds (30 here), then nothing done, one line, the request ended. */
async function runsOut(from, n0, what, { model = true } = {}) {
  await waitFor(() => asks(from).length > 0, 10_000, `${what}: the question`);
  const t = Date.now();
  const said = () => shownText(from) + page(from).filter((m) => m.kind === 'say').map((m) => m.text).join(' '); // code's own lines are said
  await waitFor(() => /No answer, so nothing was changed(?:, \w+)?\./.test(said()), 45_000, `${what}: its time ran out`);
  assert.ok(Date.now() - t > 25_000, `${what}: not before its time`);
  await log.settled();
  assert.equal(anthropic.bodies.length, n0 + (model ? 1 : 0), `${what}: the request ended, no second model call`);
  assert.equal(asks(from).length, 1, `${what}: one question`);
}
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();
  setting((d) => { d.claude.confirmChanges = false; });
  await log.settled();

  // ---- the owner, 2026-12-05: the schema takes 1 minute and up, so "make it 4" reaches code's bare-number question
  let from = await typed('Schedule an hour for the grant report draft tomorrow at 3.');
  await waitFor(() => !!blocks().c_gr, 10_000, 'booked');
  assert.deepEqual([hm(blocks().c_gr.start), blocks().c_gr.minutes], ['15:00', 60]);
  await log.settled();
  from = await typed('Could you shift the grant one, make it 4.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the bare-number question');
  assert.equal(asks(from)[0].placeholder.split('\n')[0], 'At 4, or for 4 minutes?', 'asked, not refused by the schema');
  tell({ type: 'answer', id: asks(from)[0].id, text: 'second' }); // the second button: for 4 minutes
  await waitFor(() => replied(from), 10_000, 'the reply');
  await log.settled();
  assert.equal(asks(from).length, 1, 'no yes for a block under 5 minutes: code refused it');
  assert.deepEqual([hm(blocks().c_gr.start), blocks().c_gr.minutes], ['15:00', 60], 'nothing changed');
  await log.has(/ bare_number \{"answer":"for"\}/);
  await log.settled();
  from = await typed('Could you shift the grant one, make it 4.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the bare-number question again');
  tell({ type: 'answer', id: asks(from)[0].id, text: 'yes' }); // the first button: at 4
  await waitFor(() => hm(blocks().c_gr?.start ?? 0) === '16:00', 10_000, 'moved to 16:00');
  assert.equal(blocks().c_gr.minutes, 60);
  await log.settled();

  setting((d) => { d.limits.questionSeconds = 30; });
  await log.settled();
  // ---- the calendar's own: an overlap (the thesis on top of the grant report draft at 16:00)
  let n = anthropic.bodies.length;
  from = await typed('Could you find an hour tomorrow at 4 for the thesis chapter 2, it is urgent.');
  await runsOut(from, n, 'the overlap');
  assert.match(asks(from)[0].placeholder, /overlaps/);
  assert.equal(blocks().c_th, undefined, 'not booked');
  await log.has(/ bubble_answer \{"by":"time"\}/);
  // ---- the calendar's own: move it, or a second one?
  n = anthropic.bodies.length;
  from = await typed('Could you find an hour on Friday at 10 for the grant report draft by its name, it is urgent.');
  await runsOut(from, n, 'move it or a new one');
  assert.match(asks(from)[0].placeholder, /Move it, or make a second one\?/);
  assert.equal(hm(blocks().c_gr.start), '16:00', 'not moved');
  assert.equal(mem().commitments.filter((c) => c.text === 'Grant report draft').length, 1, 'no second to-do');
  // ---- the calendar's own, in a request code answers: an overlap, no model asked
  n = anthropic.bodies.length;
  from = await typed('Schedule 45 minutes for the thesis chapter 2 tomorrow at 4.');
  await runsOut(from, n, 'the overlap, by code', { model: false });
  assert.equal(blocks().c_th, undefined, 'not booked');
  // ---- files' "read this file?"
  n = anthropic.bodies.length;
  from = await typed('Could you look at the code for me?');
  await runsOut(from, n, 'read this file');
  assert.match(asks(from)[0].placeholder, /^Read this file\?/);
  // ---- forget
  n = anthropic.bodies.length;
  from = await typed('That old preference is outdated now.');
  await runsOut(from, n, 'forget');
  assert.match(asks(from)[0].placeholder, /^Forget "/);
  assert.ok(!mem().facts.find((f) => f.id === 'f1')?.retired && mem().facts.some((f) => f.id === 'f1'), 'kept');
  // ---- lift (code's own request: no model)
  n = anthropic.bodies.length;
  from = await typed('Lift the private mark from secret plan.');
  await runsOut(from, n, 'lift', { model: false });
  assert.equal(mem().commitments.find((c) => c.id === 'c_pv').private, true, 'still private');

  // none of them is kept to be asked again: nothing is done
  assert.doesNotMatch(await log.settled(), / pending_kept /, 'not kept');
  assert.equal((await log.settled()).match(/ bubble_answer \{"by":"time"\}/g)?.length, 6, 'each ran out of time');
  assert.doesNotMatch(await log.settled(), /grant|thesis|budget|secret|segment|tea/i, 'no words in the log');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close(); sp.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('a request\'s questions and their time limit, a block under 5 minutes, the sidecar run: passed');
