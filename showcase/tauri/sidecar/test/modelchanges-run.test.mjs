// Round 2, item 7 (the rest of feature 39 on Claude's route), with the real sidecar signed in to a stand-in Anthropic and
// a stand-in Super Productivity on this Mac; the shell and the page played by this test. Run: npm run test:all.
//   - A change Claude chose runs with the times his sentence holds, read and placed by code (Claude's own times put
//     aside); a reminder gets its kind and due time from his words.
//   - A model turn with two changes runs neither; code's line asks for one at a time and the request ends.
//   - After a change, code's line ends the request, also when the turn read something too: no second model call.
//   - A change Claude chose is shown first for a yes, with the times code placed; a no saves nothing; typed words that
//     aren't its answer close it at once and go on as a new request (the owner, 2026-12-06).
//   - claude.confirmChanges false (the owner, 2026-12-04): saved at once, still with code's times and code's line; a
//     result with an extra sentence (calendar.mjs's) gets code's line too (his answer 3).
//   - claude.wordQuestions (round 3, item 2): the change tools take the field ask only when it is on; the bubble keeps
//     code's question, the model's sentence is said only when code's checks pass, and the field never reaches the call.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 4 * 60_000) await sleep(left + 30_000); }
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
    const u = lastUser(j), last = (j.messages ?? []).at(-1);
    if (last?.role === 'user' && Array.isArray(last.content) && last.content.some((p) => p.type === 'tool_result')) return { text: 'All done.' };
    if (/find an hour tomorrow at 3 for the grant report draft/i.test(u)) return { tools: [['schedule_block', { todo: 'c_gr', date: 'tomorrow', start: '14:00', minutes: 90 }]] };
    if (/the thesis chapter 2 and the budget review/i.test(u)) return { tools: [['schedule_block', { todo: 'c_th', date: 'tomorrow', start: '09:00', minutes: 60 }], ['schedule_block', { todo: 'c_bu', date: 'tomorrow', start: '10:00', minutes: 60 }]] };
    if (/I need to call the bank/i.test(u)) return { tools: [['remember_commitment', { text: 'Call the bank', due: '2030-01-01T09:00:00' }]] };
    if (/find two hours on Friday at 10 for the thesis chapter 2/i.test(u)) return { tools: [['schedule_block', { todo: 'c_th', date: 'friday', start: '11:00', minutes: 60 }]] };
    if (/make that budget thing a proper to-do/i.test(u)) return { tools: [['update_commitment', { id: 'c_bu', kind: 'commitment' }]] };
    // the owner, 2026-12-05 (the fixes after the second pass)
    if (/actually make the grant one 5/i.test(u)) return { tools: [['move_block', { todo: 'c_gr', minutes: 5 }]] };
    if (/my talk at the institute is on Tuesday, and the grant is due on Friday/i.test(u)) return { tools: [['remember_commitment', { text: 'Talk at the institute', due: '2030-01-08' }], ['remember_commitment', { text: 'Grant due', due: '2030-01-11' }]] };
    if (/that thesis thing is now due on Monday/i.test(u)) return { tools: [['update_commitment', { id: 'thesis chapter 2', due: '2030-01-07' }]] };
    if (/an hour for the thesis tomorrow at 9/i.test(u)) return { tools: [['schedule_block', { title: 'thesis chapter 2', date: 'tomorrow', start: '09:00', minutes: 60 }]] };
    if (/budget thing back on the calendar on Friday at 2/i.test(u)) return { tools: [['schedule_block', { todo: 'c_bu', date: 'friday', start: '14:00', minutes: 60 }]] };
    if (/what else is open, and push the grant report draft/i.test(u)) return { tools: [['list_commitments', {}], ['move_block', { todo: 'c_gr', start: '16:00' }]] };
    // round 3, item 2: the question for a yes in Claude's own words (claude.wordQuestions)
    if (/word it: an hour for the grant report draft tomorrow at 3/i.test(u)) return { tools: [['schedule_block', { todo: 'c_gr', date: 'tomorrow', start: '15:00', minutes: 60, ask: 'Shall I book "Grant report draft" tomorrow at 3 pm for an hour, sir?' }]] };
    if (/word it badly: an hour for the grant report draft tomorrow at 3/i.test(u)) return { tools: [['schedule_block', { todo: 'c_gr', date: 'tomorrow', start: '15:00', minutes: 60, ask: 'Shall I book "Grant report draft" tomorrow at 3 pm for an hour, right after Budget review?' }]] };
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
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'modelchanges-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: String(sp.port) };
const anthropic = await standIn();
const dir = path.join(home, 'Documents', 'roamies-pi');
fs.mkdirSync(path.join(home, '.gg', 'sidekick'), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.sandbox = false; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [], dayStart: '09:00', dayEnd: '18:00' });
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
const memFile = path.join(home, '.gg', 'sidekick', 'memory.json');
const t0 = new Date();
const C = (id, text, more = {}) => ({ id, text, due: null, createdAt: Date.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...more });
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_gr', 'Grant report draft'), C('c_th', 'Thesis chapter 2'), C('c_bu', 'Budget review')] }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const shownText = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const log = activityLog(path.join(home, '.gg', 'sidekick'));
const mem = () => JSON.parse(fs.readFileSync(memFile, 'utf8'));
const blocks = () => { const c = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')).calendar ?? {}, o = {}; for (const a of c.actions ?? []) o[a.todo] = { start: a.start, minutes: a.minutes }; for (const [id, l] of Object.entries(c.links ?? {})) if (l.local?.start != null) o[id] = { start: l.local.start, minutes: l.local.minutes }; return o; };
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
/** A yes to the question that shows a change Claude chose, when there is one (round 2, item 7's last part). */
async function yesWhileAsked(from, until, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end && !until()) { for (const q of asks(from)) if (!q.done) { q.done = true; tell({ type: 'answer', id: q.id, text: 'yes' }); } await sleep(200); }
}
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);
  await sleep(1500);

  // ---- Claude's times put aside: his sentence's, read and placed by code
  let from = await typed('Could you find an hour tomorrow at 3 for the grant report draft, it is urgent');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  assert.equal(asks(from)[0].placeholder.split('\n')[0], 'Book "Grant report draft" tomorrow at 15:00 for 1 hour?', 'shown first, with code\'s times');
  assert.equal(blocks().c_gr, undefined, 'nothing saved before the yes');
  await yesWhileAsked(from, () => !!blocks().c_gr, 10_000);
  assert.ok(blocks().c_gr, 'booked');
  assert.deepEqual([hm(blocks().c_gr.start), blocks().c_gr.minutes], ['15:00', 60], 'at 3, for an hour: his words, not the model\'s 14:00 for 90 minutes');
  await log.has(/ model_change \{"tool":"schedule_block","how":"run","placed":\["date","start","minutes"\],"kept":\[\],"args":\{"todo":"c_gr","date":"tomorrow","start":"15:00","minutes":60\}\}/);
  await waitFor((t) => / one_call \{"tool":"schedule_block","ended":true\}/.test(t), 8000, 'ended by code\'s line');
  assert.equal(anthropic.bodies.length, 1, 'one model call: code words the line');
  await sleep(1500);

  // ---- a reminder: its kind and due time from his words
  from = await typed('I need to call the bank, remind me at 4.');
  await yesWhileAsked(from, () => mem().commitments.some((c) => /bank/i.test(c.text)), 10_000);
  { const c = mem().commitments.find((x) => /bank/i.test(x.text)); assert.equal(c.kind, 'reminder'); assert.equal(hm(c.due), '16:00'); assert.ok(c.due > Date.now() && c.due - Date.now() < 864e5, 'the next 16:00, not the model\'s 2030'); }
  await sleep(1500);

  // ---- two changes in one turn: neither runs; code's line
  const n3 = anthropic.bodies.length;
  from = await typed('Book the thesis chapter 2 and the budget review tomorrow morning, an hour each.');
  await waitFor(() => /One change at a time, please\./.test(shownText(from)), 10_000, 'one at a time');
  assert.equal(blocks().c_th, undefined); assert.equal(blocks().c_bu, undefined);
  await log.has(/ model_change \{"tool":"schedule_block","how":"one"\}/);
  assert.equal(anthropic.bodies.length, n3 + 1, 'the request ended there');
  await sleep(1500);

  // ---- a change with a read in the same turn: the change's line ends the request
  const n4 = anthropic.bodies.length;
  from = await typed('Tell me what else is open, and push the grant report draft to 4 pm.');
  await yesWhileAsked(from, () => hm(blocks().c_gr?.start ?? 0) === '16:00', 10_000);
  assert.equal(hm(blocks().c_gr.start), '16:00');
  await waitFor((t) => / one_call \{"tool":"move_block","ended":true\}/.test(t), 8000, 'ended by code\'s line');
  await sleep(1000);
  assert.equal(anthropic.bodies.length, n4 + 1, 'no second model call');

  // ---- a no: nothing saved, code's line, no second model call
  const n5 = anthropic.bodies.length;
  from = await typed('Could you find an hour tomorrow at 3 for the grant report draft, it is urgent');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  tell({ type: 'answer', id: asks(from)[0].id, text: 'no' });
  await waitFor(() => /Nothing was changed\./.test(shownText(from)), 10_000, 'nothing changed');
  assert.equal(hm(blocks().c_gr.start), '16:00', 'not moved');
  await log.has(/ model_change \{"tool":"schedule_block","how":"declined",/);
  await sleep(1000);
  assert.equal(anthropic.bodies.length, n5 + 1, 'no second model call');

  // ---- typed words that aren't its answer (the owner, 2026-12-06): the question closes at once, nothing saved, and the
  // words go on as a new request, as after the talk keys; never the question's time (questionSeconds)
  const n5b = anthropic.bodies.length;
  from = await typed('Could you find an hour tomorrow at 3 for the grant report draft, it is urgent');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  const t5b = Date.now();
  await typed('the other one');
  await log.has(/ bubble_answer \{"by":"dropped"\}/, 'closed by typed words that were not its answer');
  await log.has(/ model_change \{"tool":"schedule_block","how":"unanswered",/);
  await waitFor(() => anthropic.bodies.length === n5b + 2, 10_000, 'the words went on as a request');
  assert.ok(Date.now() - t5b < 15_000, 'at once, not after the question\'s time');
  assert.match(anthropic.bodies.at(-1), /the other one/);
  assert.equal(hm(blocks().c_gr.start), '16:00', 'not moved');
  assert.doesNotMatch(await log.settled(), / model_change \{"tool":"schedule_block","how":"timedOut"/);
  await sleep(1500);

  // ---- claude.confirmChanges false: no yes, code's times, code's line
  { const f = path.join(dir, 'settings/models.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); assert.equal(d.claude.confirmChanges, true, 'true by default'); d.claude.confirmChanges = false; fs.writeFileSync(f, `${JSON.stringify(d, null, 2)}\n`); }
  await sleep(1200);
  const n6 = anthropic.bodies.length;
  from = await typed('Could you find two hours on Friday at 10 for the thesis chapter 2, it matters');
  await waitFor(() => !!blocks().c_th, 10_000, 'booked at once');
  assert.deepEqual([hm(blocks().c_th.start), blocks().c_th.minutes], ['10:00', 120], 'his times, not the model\'s');
  assert.equal(asks(from).length, 0, 'no yes asked');
  await log.has(/ model_change \{"tool":"schedule_block","how":"run","asked":false,"placed":\["date","start","minutes"\]/);
  await waitFor((t) => (t.match(/ one_call \{"tool":"schedule_block","ended":true\}/g) ?? []).length >= 2, 8000, 'ended by code\'s line');
  await sleep(1000);
  assert.equal(anthropic.bodies.length, n6 + 1, 'no second model call');
  // a result with an extra sentence ("It already was a to-do."): code's line says it, no second model call
  const n7 = anthropic.bodies.length;
  from = await typed('Make that budget thing a proper to-do.');
  await waitFor(() => /"Budget review" is open\. It already was a to-do\./.test(shownText(from)), 10_000, 'code\'s line with the extra');
  await sleep(1000);
  assert.equal(anthropic.bodies.length, n7 + 1, 'no second model call');

  // ---- the owner, 2026-12-05 (the fixes after round 2's end-to-end pass); confirmChanges back on
  { const f = path.join(dir, 'settings/models.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); d.claude.confirmChanges = true; d.limits.questionSeconds = 30; fs.writeFileSync(f, `${JSON.stringify(d, null, 2)}\n`); }
  await sleep(1200);
  // a bare number: "At 5, or for 5 minutes?" first, with buttons; "At 5" places 17:00 from his sentence; then the yes
  from = await typed('Actually make the grant one 5.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the bare-number question');
  assert.equal(asks(from)[0].placeholder.split('\n')[0], 'At 5, or for 5 minutes?'); assert.deepEqual(asks(from)[0].choices, ['At 5', 'For 5 minutes']);
  asks(from)[0].done = true; tell({ type: 'answer', id: asks(from)[0].id, text: 'yes' }); // the first button: at 5
  await waitFor(() => asks(from).length > 1, 10_000, 'then the yes');
  assert.match(asks(from)[1].placeholder, /^Move the block for "Grant report draft" to 17:00\?/);
  await yesWhileAsked(from, () => hm(blocks().c_gr?.start ?? 0) === '17:00', 10_000);
  assert.equal(hm(blocks().c_gr.start), '17:00', 'at 5: 17:00, not 5 minutes'); assert.equal(blocks().c_gr.minutes, 60, 'its length as it was');
  await log.has(/ bare_number \{"answer":"at"\}/);
  await sleep(1500);
  // two new entries in one turn: one question, both titles and times, saved on one yes, code's line, one model call
  const n8 = anthropic.bodies.length;
  from = await typed('My talk at the institute is on Tuesday, and the grant is due on Friday.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the one question');
  assert.equal(asks(from).length, 1, 'one question for both');
  assert.match(asks(from)[0].placeholder, /^Save both\?\n- Add the to-do "Talk at the institute", due on Tuesday 8 January\n- Add the to-do "Grant due", due on Friday 11 January\n/);
  await yesWhileAsked(from, () => mem().commitments.filter((c) => /Talk at the institute|Grant due/.test(c.text)).length === 2, 10_000);
  assert.equal(mem().commitments.filter((c) => /Talk at the institute|Grant due/.test(c.text)).length, 2, 'both saved');
  await waitFor(() => /Saved: "Talk at the institute"[^"]*Saved: "Grant due"/.test(shownText(from)), 10_000, 'one line for both');
  await sleep(1000);
  assert.equal(anthropic.bodies.length, n8 + 1, 'no second model call');
  await log.has(/ model_change \{"tool":"remember_commitment","how":"run","entries":2,/);
  // a title in place of the id: code finds the to-do, its line ends the request
  const n9 = anthropic.bodies.length;
  from = await typed('That thesis thing is now due on Monday.');
  await yesWhileAsked(from, () => /"Thesis chapter 2" is now due/.test(shownText(from)), 10_000);
  assert.match(shownText(from), /"Thesis chapter 2" is now due/, 'code\'s line'); await sleep(1000);
  assert.equal(anthropic.bodies.length, n9 + 1, 'no second model call');
  // code's question with the stored title's capitals
  from = await typed('Find me an hour for the thesis tomorrow at 9.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  assert.match(asks(from)[0].placeholder, /^Book "Thesis chapter 2" tomorrow at 09:00 for 1 hour\?/);
  tell({ type: 'answer', id: asks(from)[0].id, text: 'no' }); asks(from)[0].done = true;
  await waitFor(() => /Nothing was changed\./.test(shownText(from)), 10_000, 'nothing changed');
  await sleep(1000);
  // a typed request's question with no answer: limits.questionSeconds (30 here), then nothing saved, one line, the end
  const n10 = anthropic.bodies.length;
  from = await typed('Put the budget thing back on the calendar on Friday at 2.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  await waitFor(() => /No answer, so nothing was changed\./.test(shownText(from)), 45_000, 'its time ran out');
  assert.equal(blocks().c_bu, undefined, 'nothing saved');
  await log.has(/ model_change \{"tool":"schedule_block","how":"timedOut",/); await log.has(/ bubble_answer \{"by":"time"\}/);
  await sleep(1000);
  assert.equal(anthropic.bodies.length, n10 + 1, 'the request ended');

  // ---- round 3, item 2: claude.wordQuestions. On (the default): the change tools have the field ask, the bubble keeps
  // code's question, and the model's sentence is said only when code's checks pass (question_worded). Off: no field.
  const schemaOf = (body, name) => (JSON.parse(body).tools ?? []).find((t) => t.name === name)?.input_schema ?? null;
  { const d = JSON.parse(fs.readFileSync(path.join(dir, 'settings/models.json'), 'utf8')); assert.equal(d.claude.wordQuestions, true, 'true by default'); }
  from = await typed('Word it: an hour for the grant report draft tomorrow at 3.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  assert.match(schemaOf(anthropic.bodies.at(-1), 'schedule_block')?.properties?.ask?.description ?? '', /^How you would ask him for a yes to exactly this call/, 'on: the field, in what is sent');
  assert.equal(schemaOf(anthropic.bodies.at(-1), 'show_day')?.properties?.ask, undefined, 'only the change tools');
  assert.match(asks(from)[0].placeholder, /^Book "Grant report draft" tomorrow at 15:00 for 1 hour\?/, 'the bubble: code\'s question');
  await log.has(/ question_worded \{"tool":"schedule_block","by":"model","why":null\}/);
  tell({ type: 'answer', id: asks(from)[0].id, text: 'no' }); asks(from)[0].done = true;
  await waitFor(() => /Nothing was changed\./.test(shownText(from)), 10_000, 'nothing changed');
  await log.has(/ model_change \{"tool":"schedule_block","how":"declined",[^\n]*"args":\{"todo":"c_gr","date":"tomorrow","start":"15:00","minutes":60\}\}/, 'the field is never part of the call');
  await sleep(1000);
  from = await typed('Word it badly: an hour for the grant report draft tomorrow at 3.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  await log.has(/ question_worded \{"tool":"schedule_block","by":"code","why":"other"\}/, 'another to-do named: code\'s question is said');
  tell({ type: 'answer', id: asks(from)[0].id, text: 'no' }); asks(from)[0].done = true;
  await waitFor(() => /Nothing was changed\./.test(shownText(from)), 10_000, 'nothing changed');
  await sleep(1000);
  { const f = path.join(dir, 'settings/models.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); d.claude.wordQuestions = false; fs.writeFileSync(f, `${JSON.stringify(d, null, 2)}\n`); }
  await sleep(1200);
  tell({ type: 'menu', id: 'new' }); await sleep(1000); // as tools.core: the tool list is the conversation's, so from the next one
  const n11 = anthropic.bodies.length;
  from = await typed('Noted, thanks for that.');
  await waitFor(() => anthropic.bodies.length > n11, 10_000, 'a request');
  assert.equal(schemaOf(anthropic.bodies.at(-1), 'schedule_block')?.properties?.ask, undefined, 'off: no field');
  assert.ok(schemaOf(anthropic.bodies.at(-1), 'schedule_block'), 'the tool itself is there');
  await sleep(1500);

  assert.doesNotMatch(await log.settled(), /grant|thesis|budget|bank|institute/i, 'no words in the log');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
  anthropic.server.close(); sp.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('the rest of feature 39 on Claude\'s route, the sidecar run: passed');
