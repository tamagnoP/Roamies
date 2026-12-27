// The owner's answers on round 2, item 6 (2026-12-04), with the real sidecar signed in to a stand-in Anthropic and a
// stand-in Super Productivity on this Mac (Claude's route); the shell and the page played by this test.
// Run: npm run test:all.
//   - After code acts, his next request to Claude carries one line of what code did (the tool, the to-do's id, the day
//     and the times), once; "actually make it 5" then moves that block.
//   - A to-do named by part of its title, one open to-do with those words: code asks for a yes with the whole title
//     and all the times (a private one's never: "a private to-do"), then books it; no request.
//   - "Change <title> to <time>" for a to-do with a block and a due time: "The block or the deadline?" with buttons;
//     the deadline picked: a new due time by code, no request.
//   - Part of a title for a due time, off the calendar and done too (his answer 4 on item 7), with the same yes.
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
/** A stand-in Anthropic: "actually make it 5" is answered by moving the to-do the app's note names to 17:00. */
async function standIn() {
  const bodies = [];
  const lastUser = (j) => { const m = (j.messages ?? []).filter((x) => x.role === 'user').at(-1); return !m ? '' : typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? p.content ?? '').join(' '); };
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? '');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    const u = lastUser(j);
    if (/tool_result|Moved|is now/.test(JSON.stringify((j.messages ?? []).at(-1)?.content ?? '')) && (j.messages ?? []).at(-1)?.role === 'user' && Array.isArray((j.messages ?? []).at(-1)?.content) && (j.messages ?? []).at(-1).content.some((p) => p.type === 'tool_result')) return { text: 'Done.' };
    const id = /schedule_block \(to-do (\S+?),/.exec(u)?.[1];
    if (/actually make it 5/i.test(u) && id) return { tools: [['move_block', { todo: id, start: '17:00' }]] };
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
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'codeacts-run-')));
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
const t0 = new Date(clock.now()); const dayAfter = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 2).getTime();
const C = (id, text, more = {}) => ({ id, text, due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...more });
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_gr', 'Grant report draft'), C('c_th', 'Thesis chapter 2'), C('c_pp', 'Secret plan draft', { private: true }), C('c_bu', 'Budget review', { due: dayAfter })] }));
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
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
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
const userText = (raw) => { const j = JSON.parse(raw), m = j.messages.filter((x) => x.role === 'user' && (typeof x.content === 'string' || x.content.some((p) => p.type === 'text'))).at(-1); return typeof m.content === 'string' ? m.content : m.content.filter((p) => p.type === 'text').map((p) => p.text).join(' '); };
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- booked by code (whole title, all its times): no request; then "actually make it 5" carries the note, once
  let from = await typed('Schedule 45 minutes for the grant report draft tomorrow at 11.');
  await waitFor(() => blocks().c_gr, 10_000, 'the block');
  assert.equal(hm(blocks().c_gr.start), '11:00'); assert.equal(blocks().c_gr.minutes, 45);
  assert.equal(anthropic.bodies.length, 0, 'no request');
  await log.settled();
  from = await typed('Actually make it 5.');
  await waitFor(() => anthropic.bodies.length >= 1, 10_000, 'the request');
  const note = userText(anthropic.bodies[0]);
  assert.match(note, /\n\[[^\]]+\] Actually make it 5\.\n\(The app's note on .+'s last request, not .+'s words: the app did it itself, without asking you: schedule_block \(to-do c_gr, day \w+day \d{4}-\d\d-\d\d, start 11:00, 45 minutes\)\. It worked\.\)$/, note);
  // the owner, 2026-12-05: a bare number is asked about first, "At 5, or for 5 minutes?"; its first button is at 5
  await waitFor(() => asks(from).some((m) => /^At 5, or for 5 minutes\?/.test(m.placeholder ?? '')), 10_000, 'the bare-number question');
  { const b = asks(from).find((m) => /^At 5, or for 5 minutes\?/.test(m.placeholder ?? '')); b.done = true; tell({ type: 'answer', id: b.id, text: 'yes' }); }
  await waitUntil(() => { const q = asks(from).find((m) => /^Move the block for "Grant report draft"/.test(m.placeholder ?? '')); if (q && !q.done) { tell({ type: 'answer', id: q.id, text: 'yes' }); q.done = true; } return hm(blocks().c_gr?.start ?? 0) === '17:00'; }, 10_000, 'the move answered and made');
  assert.equal(hm(blocks().c_gr.start), '17:00', 'moved to 5');
  await log.has(/ code_note \{\}/);
  await log.settled();
  const n1 = anthropic.bodies.length;
  await typed('Tell me a joke.');
  await waitFor(() => anthropic.bodies.length > n1, 10_000, 'the next request');
  assert.doesNotMatch(userText(anthropic.bodies.at(-1)), /the app did it itself/, 'sent once');

  // ---- part of a title, one open to-do with those words: a yes with the whole title and all the times, then booked
  const n2 = anthropic.bodies.length;
  await log.settled();
  from = await typed('Book 30 minutes tomorrow at 4 for the thesis chapter.');
  await waitFor(() => asks(from).length > 0, 8000, 'the yes');
  let q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'Book "Thesis chapter 2" tomorrow at 16:00 for 30 minutes?');
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => blocks().c_th, 10_000, 'the block');
  assert.equal(hm(blocks().c_th.start), '16:00'); assert.equal(blocks().c_th.minutes, 30);
  assert.equal(anthropic.bodies.length, n2, 'no request');
  await log.settled();
  // a private one: never named in the question; a no changes nothing
  from = await typed('Book an hour for the plan draft tomorrow at 9.');
  await waitFor(() => asks(from).length > 0, 8000, 'the yes');
  q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'Book a private to-do tomorrow at 09:00 for 1 hour?');
  assert.doesNotMatch(JSON.stringify(page(from)), /Secret/, 'not shown, not said');
  tell({ type: 'answer', id: q.id, text: 'no' });
  await waitFor(() => said(from).some((t) => /^Nothing was changed/.test(t)), 8000, 'nothing changed');
  assert.equal(blocks().c_pp, undefined); assert.equal(anthropic.bodies.length, n2, 'no request');
  await log.settled();

  // ---- "change <title> to <time>", a block and a due time: the block or the deadline; the deadline
  from = await typed('Book an hour for the budget review tomorrow at 14:00.');
  await waitFor(() => blocks().c_bu, 10_000, 'the block');
  await log.settled();
  from = await typed('Change the budget review to tomorrow at 10.');
  await waitFor(() => asks(from).length > 0, 8000, 'the question');
  q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'The block or the deadline?');
  assert.deepEqual(q.choices, ['The block', 'The deadline', 'Never mind']);
  await typed('the deadline');
  await waitFor(() => { const c = mem().commitments.find((x) => x.id === 'c_bu'); return c.due !== dayAfter; }, 10_000, 'the new due time');
  { const d = new Date(mem().commitments.find((x) => x.id === 'c_bu').due), tm = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 1); assert.equal(d.getDate(), tm.getDate()); assert.equal(hm(d.getTime()), '10:00'); }
  assert.equal(hm(blocks().c_bu.start), '14:00', 'the block stays');
  assert.equal(anthropic.bodies.length, n2, 'no request');
  await log.has(/ block_or_deadline \{"asked":true\}/);
  await log.has(/ block_or_deadline_answer \{"by":"pick","row":1\}/);
  await log.settled();

  // ---- his answer 4 on item 7: part of a title for a due time, off the calendar and done, with the same yes
  from = await typed('The grant report is due on Friday.');
  await waitFor(() => asks(from).length > 0, 8000, 'the yes');
  q = asks(from)[0];
  assert.match(q.placeholder.split('\n')[0], /^Make "Grant report draft" due .+\?$/);
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => mem().commitments.find((x) => x.id === 'c_gr').due != null, 10_000, 'the due day');
  assert.equal(new Date(mem().commitments.find((x) => x.id === 'c_gr').due).getDay(), 5, 'due on a Friday');
  await log.settled();
  from = await typed('Take the thesis chapter off the calendar.');
  await waitFor(() => asks(from).length > 0, 8000, 'the yes');
  q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'Take the block for "Thesis chapter 2" off the calendar?');
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => !blocks().c_th, 10_000, 'off the calendar');
  await log.settled();
  from = await typed('Mark the report draft as done.');
  await waitFor(() => asks(from).length > 0, 8000, 'the yes');
  q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'Mark "Grant report draft" as done?');
  tell({ type: 'answer', id: q.id, text: 'no' });
  await waitFor(() => said(from).some((t) => /^Nothing was changed/.test(t)), 8000, 'nothing changed');
  assert.equal(mem().commitments.find((x) => x.id === 'c_gr').status, 'open', 'a no: still open');
  assert.equal(anthropic.bodies.length, n2, 'no request');

  // ---- BROKEN M15 (replies step 3): urgent and important, and "shorten", by code on this route too
  await log.settled();
  // the living table, step 2: his no is counted for the entry that showed it, as numbers
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')).noes, { 'calendar.book': { no: 1, row: 1 }, 'mark.mark': { no: 1, row: 1 } });
  from = await typed('Mark the budget review as urgent and important.');
  await waitFor(() => said(from).some((t) => /^"Budget review" is marked urgent and important\./.test(t)), 10_000, 'both marks');
  { const l = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')).calendar.links.c_bu.local; assert.deepEqual([l.urgent, l.important], [true, true]); }
  await log.settled();
  // BROKEN M38 (the living table, step 2): "by 15 minutes" comes off the block, at once, from its own start
  { const was = blocks().c_bu; from = await typed('Shorten the budget review by 15 minutes.');
    await waitFor(() => blocks().c_bu.minutes === was.minutes - 15, 10_000, 'a quarter of an hour less');
    assert.equal(blocks().c_bu.start, was.start, 'the same start'); assert.equal(asks(from).length, 0, 'no question'); }
  await log.settled();
  // the living table, step 3 (the owner, 2026-12-26): a new block whose title code took from his sentence, and a to-do dropped: shown
  // for a yes; nothing without it; no request to Claude for either
  from = await typed('Put the grant figures on my calendar tomorrow from 9 to 10.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the new block, shown');
  assert.match(asks(from)[0].placeholder, /^Book "Grant figures" tomorrow from 09:00 to 10:00\?/);
  tell({ type: 'answer', id: asks(from)[0].id, text: 'no' });
  await waitFor(() => said(from).some((t) => /^Nothing was changed/.test(t)), 10_000, 'nothing saved');
  assert.ok(!mem().commitments.some((c) => /grant figures/i.test(c.text)), 'no block and no to-do');
  await log.settled();
  from = await typed('Put the grant figures on my calendar tomorrow from 9 to 10.');
  await waitFor(() => asks(from).length > 0, 10_000, 'shown again');
  tell({ type: 'answer', id: asks(from)[0].id, text: 'yes' });
  await waitFor(() => mem().commitments.some((c) => c.text === 'Grant figures'), 10_000, 'saved after his yes');
  await waitFor(() => said(from).some((t) => /^"Grant figures" is on the calendar/.test(t)), 10_000, 'code\'s line');
  assert.ok(!said(from).some((t) => t.includes(mem().commitments.find((c) => c.text === 'Grant figures').id)), `BROKEN M59: no to-do's code is heard: ${said(from).join(' | ')}`);
  await log.settled();
  from = await typed('Drop the grant figures, it is off the table.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the drop, shown');
  assert.match(asks(from)[0].placeholder, /^Mark "Grant figures" as dropped\?/);
  assert.equal(mem().commitments.find((c) => c.text === 'Grant figures').status, 'open', 'not before his yes');
  tell({ type: 'answer', id: asks(from)[0].id, text: 'yes' });
  await waitFor(() => mem().commitments.find((c) => c.text === 'Grant figures').status === 'dropped', 10_000, 'dropped');
  assert.equal(anthropic.bodies.length, n2, 'no request');
  assert.doesNotMatch(await log.settled(), /grant figures|off the table/i, 'no words in the log');
  from = await typed('Shorten the budget review block, make it 5.');
  await waitFor(() => asks(from).some((m) => /^At 5, or for 5 minutes\?/.test(m.placeholder ?? '')), 8000, 'the bare-number question');
  await typed('for 5 minutes');
  await waitFor(() => blocks().c_bu.minutes === 5, 10_000, 'the new length');
  assert.equal(hm(blocks().c_bu.start), '14:00', 'the same start');
  assert.equal(anthropic.bodies.length, n2, 'no request');

  // ---- BROKEN 45 and M17 (replies step 3): "add to my … note" by code on this route too: shown for a yes, added; a no adds
  // nothing; his own note outside Ladoa's folders: said plainly, no question, nothing added
  const V = path.join(P.root, 'vault'), lab = path.join(V, 'Notes', 'Kiln log.md'), mine = path.join(V, 'Reading', 'Paper list.md');
  for (const [f, t] of [[lab, '# Kiln log\n\nFired twice.\n'], [mine, '# Paper list\n']]) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); }
  await log.settled();
  from = await typed('Add to my Kiln log note: the door seal was replaced.');
  await waitFor(() => asks(from).length > 0, 8000, 'the yes');
  q = asks(from)[0];
  assert.equal(q.placeholder.split('\n')[0], 'Add to the note "Kiln log": "the door seal was replaced"?');
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => said(from).some((t) => /^Added to the note "Kiln log"\./.test(t)), 10_000, 'added');
  assert.match(fs.readFileSync(lab, 'utf8'), /^# Kiln log\n\nFired twice\.\n[\s\S]*\nthe door seal was replaced\.\n$/);
  await log.settled();
  { const before = fs.readFileSync(lab, 'utf8');
    from = await typed('Add new shelves to my kiln note.');
    await waitFor(() => asks(from).length > 0, 8000, 'the yes');
    q = asks(from)[0];
    assert.equal(q.placeholder.split('\n')[0], 'Add to the note "Kiln log": "new shelves"?');
    tell({ type: 'answer', id: q.id, text: 'no' });
    await waitFor(() => said(from).some((t) => /^Nothing was changed/.test(t)), 8000, 'nothing changed');
    assert.equal(fs.readFileSync(lab, 'utf8'), before); }
  await log.settled();
  from = await typed('Add to my Paper list note: the door seal paper.');
  await waitFor(() => said(from).some((t) => /^Nothing was saved: "Paper list" is .+'s own note/.test(t)), 8000, 'the refusal');
  assert.equal(asks(from).length, 0, 'nothing to say yes to'); assert.equal(fs.readFileSync(mine, 'utf8'), '# Paper list\n');
  assert.equal(anthropic.bodies.length, n2, 'no request');

  assert.doesNotMatch(await log.settled(), /grant|thesis|secret|budget|plan draft|kiln|seal|shelves|paper list/i, 'no words in the log');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close(); sp.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('code acts (the owner\'s answers on item 6), on Claude\'s route, the sidecar run: passed');
