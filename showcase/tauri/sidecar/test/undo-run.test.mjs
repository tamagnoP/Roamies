// "Undo" (the owner, 2026-12-28; docs/reports/mini/undo.md), with the real sidecar signed in to a stand-in Anthropic and a stand-in Super
// Productivity on this Mac; the shell and the page played by this test. Run: npm run test:all.
//   - What code changed from his words goes back as it was, here and in Super Productivity, with no request to a model: done, a due time, a
//     block off, booked and moved, a reminder and a to-do just made. Nothing is ever deleted there.
//   - Never a change he said yes to, whoever chose it; a second "undo" finds nothing.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog, awake, fileOf } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const TOKEN = 'Cq'.repeat(16);

/** A stand-in Super Productivity: only the requests calendar.mjs makes. */
function startSP() {
  const tasks = new Map(); let seq = 0;
  const methods = new Set();
  const server = http.createServer((req, res) => {
    methods.add(req.method); const parts = [];
    req.on('data', (d) => parts.push(d)).on('end', () => {
      const url = new URL(req.url, 'http://x'), body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : undefined;
      const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data })); };
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { server: 'up', rendererReady: true });
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { code: 'UNAUTHORIZED', message: 'Invalid authorization token.' });
      const id = url.pathname.startsWith('/tasks/') ? decodeURIComponent(url.pathname.slice(7)) : null;
      if (req.method === 'GET' && url.pathname === '/projects') return send(200, [{ id: 'INBOX_PROJECT', title: 'Inbox' }, { id: 'thesis', title: 'Thesis' }]);
      if (req.method === 'GET' && url.pathname === '/tags') return send(200, [{ id: 'EM_URGENT', title: 'Urgent' }, { id: 'EM_IMPORTANT', title: 'Important' }, { id: 'FINANCE', title: 'Finance' }]);
      if (req.method === 'GET' && url.pathname === '/tasks') return send(200, [...tasks.values()].filter((t) => url.searchParams.get('source') !== 'archived' && (url.searchParams.get('includeDone') === 'true' || !t.isDone)));
      if (req.method === 'POST' && url.pathname === '/tasks') { const t = { id: `sp${++seq}`, title: String(body.title).trim(), isDone: false, timeEstimate: 0, tagIds: [], projectId: 'INBOX_PROJECT', notes: '', created: Date.now(), ...Object.fromEntries(Object.entries(body).filter(([k]) => !['title', 'isIgnoreShortSyntax'].includes(k))) }; tasks.set(t.id, t); return send(201, t); }
      if (id && req.method === 'GET') return tasks.has(id) ? send(200, tasks.get(id)) : send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' });
      if (id && req.method === 'PATCH') { const t = tasks.get(id); if (!t) return send(404, { code: 'TASK_NOT_FOUND', message: 'Task not found' }); const { isIgnoreShortSyntax, ...ch } = body; for (const [k, v] of Object.entries(ch)) { if (v === null) delete t[k]; else t[k] = v; } return send(200, t); }
      send(404, { code: 'NOT_FOUND', message: 'Route not found' });
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, tasks, methods, port: server.address().port })));
}
/** A stand-in Anthropic: one sentence has a change of its own choosing. */
async function standIn() {
  const bodies = [];
  const lastUser = (j) => { const m = (j.messages ?? []).filter((x) => x.role === 'user').at(-1); return !m ? '' : typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? p.content ?? '').join(' '); };
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? '');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    const last = (j.messages ?? []).at(-1);
    if (last?.role === 'user' && Array.isArray(last.content) && last.content.some((p) => p.type === 'tool_result')) return { text: 'All done.' };
    if (/those receipts belong with finance/i.test(lastUser(j))) return { tools: [['use_tool', { name: 'change_task', args: { todo: 'c_th', tag: 'Finance' } }]] };
    if (/something about the bank by Friday/i.test(lastUser(j))) return { tools: [['remember_commitment', { text: 'Call the bank', due: '2030-01-04T09:00:00' }]] };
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
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'undo-run-')));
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
  d.voiceEngine = 'system'; d.sandbox = false; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [], dayStart: '09:00', dayEnd: '18:00' });
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
const memFile = P.memoryFile;
const t0 = new Date(clock.now());
const C = (id, text, more = {}) => ({ id, text, due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...more });
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_gr', 'Grant report draft'), C('c_th', 'Thesis chapter 2'), C('c_bu', 'Budget review')] }));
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
const log = activityLog(P.records);
// The follow-ups' review (the owner, 2026-12-09): memory.json and state.json read through fileOf, as whole JSON only.
const memOf = fileOf(() => fs.readFileSync(memFile, 'utf8'), 'memory.json'), stateOf = fileOf(() => fs.readFileSync(path.join(dir, 'state.json'), 'utf8'), 'state.json');
const mem = () => memOf.json(() => true, 'memory.json read whole');
const blocksOf = (s) => { const c = s.calendar ?? {}, o = {}; for (const a of c.actions ?? []) o[a.todo] = { start: a.start, minutes: a.minutes }; for (const [id, l] of Object.entries(c.links ?? {})) if (l.local?.start != null) o[id] = { start: l.local.start, minutes: l.local.minutes }; return o; };
const blocks = async () => blocksOf(await stateOf.json(() => true, 'state.json read whole'));
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();
  const one = async (id) => (await mem()).commitments.find((c) => c.id === id), byText = async (t) => (await mem()).commitments.find((c) => c.text.toLowerCase() === t.toLowerCase());
  const task = (t) => [...sp.tasks.values()].find((x) => x.title.toLowerCase() === t.toLowerCase());
  const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text).join(' | ');
  const no = () => anthropic.bodies.length;
  const doIt = async (text, ok, what) => { const from = await typed(text); await waitUntil(ok, 10_000, what ?? text); await log.settled(); return from; };
  const undo = async (words, ok, line) => { const n = no(), from = await typed(words); await waitUntil(async () => said(from).length > 0 && (await ok()), 10_000, `${words}: ${line}`); await log.settled(); assert.match(said(from), line); assert.equal(no(), n, 'no model asked'); return from; };

  // done
  await doIt('Mark the grant report draft as done.', async () => (await one('c_gr')).status === 'done');
  await undo('Undo that.', async () => (await one('c_gr')).status === 'open' && !task('Grant report draft')?.isDone, /"Grant report draft" is open again\./);
  await undo('undo', async () => true, /There's no change of mine to undo\. Nothing was changed\./);
  // a due time: back to none, and back to the one before
  await doIt('Set the deadline for the budget review to Monday.', async () => (await one('c_bu')).due != null);
  const due1 = (await one('c_bu')).due;
  await doIt('Set the deadline for the budget review to Tuesday.', async () => (await one('c_bu')).due > due1);
  await undo('Undo.', async () => (await one('c_bu')).due === due1, /"Budget review" is due Monday 30 November, as before\./);
  await waitUntil(() => task('Budget review').deadlineWithTime === due1, 10_000, 'the app follows');
  // a block booked, moved, taken off
  await doIt('Book the thesis chapter 2 tomorrow from 10 to 11.', async () => !!(await blocks()).c_th && !!task('Thesis chapter 2').dueWithTime);
  const at0 = (await blocks()).c_th;
  await doIt('Move the thesis chapter 2 to Friday at 14:00.', async () => (await blocks()).c_th.start !== at0.start);
  await undo('Undo that.', async () => (await blocks()).c_th.start === at0.start && task('Thesis chapter 2').dueWithTime === at0.start, /The block for "Thesis chapter 2" is back: Thursday 26 November, 10:00 to 11:00\./);
  await doIt('Take the thesis chapter 2 off the calendar.', async () => !(await blocks()).c_th);
  await undo('Undo that, please.', async () => (await blocks()).c_th?.start === at0.start && (await blocks()).c_th.minutes === 60 && task('Thesis chapter 2').dueWithTime === at0.start, /is back: Thursday 26 November, 10:00 to 11:00/);
  await doIt('Book the budget review tomorrow from 14:00 to 15:00.', async () => !!(await blocks()).c_bu);
  await undo('Undo it.', async () => !(await blocks()).c_bu && !task('Budget review').dueWithTime, /"Budget review" is off the calendar again\. It is still on the list\./);
  // done with a block still to come: both come back
  await doIt('Tick off the thesis chapter 2.', async () => (await one('c_th')).status === 'done');
  await undo('Undo that.', async () => (await one('c_th')).status === 'open' && (await blocks()).c_th?.start === at0.start, /"Thesis chapter 2" is open again\. Its block is back/);
  // a reminder and a to-do just made: off the list; the task made for it in the app is never deleted
  await doIt('Remind me at 5 to call Anna.', async () => !!(await byText('call Anna')));
  await undo('Undo that.', async () => (await byText('call Anna')).status === 'dropped', /"call Anna" is off the list again\./i);
  await doIt('Add a to-do to call the clinic.', async () => !!(await byText('call the clinic')) && !!task('call the clinic'));
  await undo('Undo that.', async () => (await byText('call the clinic')).status === 'dropped', /"call the clinic" is off the list again\./i);
  await log.has(/ calendar_dropped_open /); // as any to-do dropped here: its task stays, and the app asks once, at a quiet moment, whether to close it there too
  assert.ok(task('call the clinic'), 'the task is still there'); assert.ok(!sp.methods.has('DELETE'), 'nothing deleted in the app');
  // urgent and important, a tag, a project (his yes to guarantee 1's words, 2026-12-30): back, and every other tag stays
  const th = () => task('Thesis chapter 2');
  th().tagIds = ['EM_IMPORTANT']; await doIt('Mark the thesis chapter 2 as urgent.', async () => th().tagIds.includes('EM_URGENT'));
  assert.deepEqual([...th().tagIds].sort(), ['EM_IMPORTANT', 'EM_URGENT']);
  await undo('Undo that.', async () => !th().tagIds.includes('EM_URGENT'), /"Thesis chapter 2" is marked not urgent again\./); assert.deepEqual(th().tagIds, ['EM_IMPORTANT']);
  await doIt('Tag the thesis chapter 2 as finance.', async () => th().tagIds.includes('FINANCE'));
  await undo('Undo.', async () => !th().tagIds.includes('FINANCE'), /The tag Finance is off "Thesis chapter 2" again\./); assert.deepEqual(th().tagIds, ['EM_IMPORTANT']);
  await undo('undo', async () => true, /There's no change of mine to undo\./);
  await doIt('Put the thesis chapter 2 in the thesis project.', async () => th().projectId === 'thesis');
  await undo('Undo that.', async () => th().projectId === 'INBOX_PROJECT', /"Thesis chapter 2" is back in the inbox\./);
  // one he changed in the app since is left as it is
  await doIt('Tag the thesis chapter 2 as finance.', async () => th().tagIds.includes('FINANCE')); th().tagIds = ['EM_IMPORTANT'];
  await undo('Undo that.', async () => true, /"Thesis chapter 2" has changed since, so I left it as it is\. Nothing was changed\./); assert.deepEqual(th().tagIds, ['EM_IMPORTANT']);
  // a tag Claude put on, at once, for his request: back the same way, with no request
  await doIt('Those receipts belong with finance.', async () => th().tagIds.includes('FINANCE'));
  await undo('Undo that.', async () => !th().tagIds.includes('FINANCE'), /The tag Finance is off "Thesis chapter 2" again\./);
  // a new to-do in a project: off the list, as any he had just made
  await doIt('Add a to-do to my thesis project: ring the printer.', async () => task('ring the printer')?.projectId === 'thesis');
  await undo('Undo that.', async () => (await byText('ring the printer')).status === 'dropped', /"ring the printer" is off the list again\./i);
  for (const q of asks(0).filter((x) => !x.done)) { q.done = true; tell({ type: 'answer', id: q.id, text: 'Leave it' }); } await log.settled();
  // a change he said yes to: a drop code reads from his words, and one Claude chose; the older one isn't put back in its stead
  await doIt('Mark the grant report draft as done.', async () => (await one('c_gr')).status === 'done');
  let from = await typed('Drop the budget review, I am not doing it.');
  await waitUntil(() => asks(from).length > 0, 10_000, 'shown for a yes'); asks(from)[0].done = true; tell({ type: 'answer', id: asks(from)[0].id, text: 'yes' });
  await waitUntil(async () => (await one('c_bu')).status === 'dropped', 10_000, 'dropped'); await log.settled();
  for (const q of asks(from).filter((x) => !x.done)) { q.done = true; tell({ type: 'answer', id: q.id, text: 'Leave it' }); } await log.settled();
  await undo('Undo that.', async () => true, /The last change was one you said yes to, so I leave it\./);
  assert.equal((await one('c_bu')).status, 'dropped'); assert.equal((await one('c_gr')).status, 'done');
  from = await typed('I should do something about the bank by Friday.');
  await waitUntil(() => asks(from).length > 0, 10_000, 'Claude\'s is shown for a yes'); asks(from)[0].done = true; tell({ type: 'answer', id: asks(from)[0].id, text: 'yes' });
  await waitUntil(async () => !!(await byText('Call the bank')), 10_000, 'saved'); await log.settled();
  await undo('Undo that.', async () => true, /said yes to/); assert.equal((await byText('Call the bank')).status, 'open');
  console.log('undo, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close(); sp.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
