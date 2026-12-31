// The memory plan's first steps with the real sidecar (docs/reports/mini/memory-plan.md; steps 1.3, 2.1 and 3.2), signed in to a stand-in
// Anthropic; the shell and the page played by this test. Run: npm run test:all.
//   - "No, I meant the grant report draft.": the last change shown again for a yes with that to-do, with no request; the first goes back
//     where "undo" can put it back (the owner, 2026-12-30), and what stays is said. Only in his next request, or while the change is still
//     on screen as a question; "No, I meant it kindly." goes on as he said it.
//   - "What is in my vault?": answered by code, and nothing of it is in any request after it.
//   - What he asks for in the same order is counted by key only.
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
    if (/shift that budget thing to Friday at (10|12)/i.test(lastUser(j))) return { tools: [['move_block', { todo: 'c_bu', date: 'friday', start: `${/at (10|12)/i.exec(lastUser(j))[1]}:00` }]] }; // BROKEN M85
    if (/that budget thing is finished/i.test(lastUser(j))) return { tools: [['update_commitment', { id: 'c_bu', status: 'done' }]] };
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
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'corrections-run-')));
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
const memFile = P.memoryFile, vault = readSettings(home).vault.replace(/^~/, home);
for (const f of ['Zebrafish/Tanks.md', 'Zebrafish/Feeding.md', 'Notes/Idea.md']) { fs.mkdirSync(path.join(vault, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(vault, f), 'Text.'); }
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

  const answer = async (from, what, words) => { await waitUntil(() => asks(from).some((q) => !q.done), 10_000, `shown: ${what}`); const q = asks(from).find((x) => !x.done); q.done = true; await log.settled(); tell({ type: 'answer', id: q.id, text: words }); return q.placeholder; };
  // ---- a change code made, corrected: the first goes back at once, the same one for the to-do he meant is shown for a yes
  const nothingSaid = (from) => !/Nothing was changed|No answer/.test(said(from) + shownText(from));
  await doIt('Set the deadline for the budget review to Monday.', async () => (await one('c_bu')).due != null);
  const due = (await one('c_bu')).due; let n = no();
  let from = await typed('No, I meant the grant report draft.');
  await waitUntil(() => asks(from).length > 0, 10_000, 'shown'); assert.equal((await one('c_bu')).due, null, 'back before he answers');
  assert.match(await answer(from, 'the correction', 'yes'), /"Grant report draft".*Monday 30 November/);
  await waitUntil(async () => (await one('c_gr')).due === due, 10_000, 'due'); await waitUntil(() => /"Budget review" has no due time, as before\./.test(said(from)), 10_000, 'what went back'); await log.settled();
  assert.ok(!/still due/.test(said(from))); assert.equal(no(), n, 'no model asked');
  // a no: only the first went back, and he hears that
  await doIt('Set the deadline for the budget review to Tuesday.', async () => (await one('c_bu')).due > due);
  from = await typed('No, I meant the thesis chapter 2.'); await answer(from, 'again', 'no'); await waitUntil(() => /"Budget review" has no due time, as before\. Nothing else was changed\./.test(said(from)), 10_000, 'said'); await log.settled(); assert.equal((await one('c_th')).due, null); assert.equal((await one('c_bu')).due, null);
  // ticked off, a block moved: the same
  await doIt('Tick off the budget review.', async () => (await one('c_bu')).status === 'done');
  from = await typed('No, I meant the thesis chapter 2.'); assert.match(await answer(from, 'done', 'no'), /^Mark "Thesis chapter 2" as done\?/); await waitUntil(() => /"Budget review" is open again\. Nothing else was changed\./.test(said(from)), 10_000, 'open again'); await log.settled(); assert.equal((await one('c_bu')).status, 'open');
  await doIt('Book the budget review tomorrow from 14:00 to 15:00.', async () => !!(await blocks()).c_bu);
  from = await typed('No, I meant the thesis chapter 2.'); assert.match(await answer(from, 'booked', 'yes'), /"Thesis chapter 2".*14:00 to 15:00/); await waitUntil(async () => !!(await blocks()).c_th && !(await blocks()).c_bu, 10_000, 'the one, and not the other'); await waitUntil(() => /"Budget review" is off the calendar again/.test(said(from)), 10_000, 'said'); await log.settled();
  // urgent and important too (guarantee 1, his yes of 2026-12-31): that tag alone goes back, before he answers
  const tags = (t) => [...sp.tasks.values()].find((x) => x.title === t).tagIds;
  await doIt('Mark the budget review as urgent.', async () => tags('Budget review').includes('EM_URGENT')); tags('Budget review').push('HIS_OWN');
  from = await typed('No, I meant the thesis chapter 2.'); await waitUntil(() => asks(from).length > 0, 10_000, 'shown'); assert.deepEqual(tags('Budget review'), ['HIS_OWN'], 'back, and his own tag stays');
  assert.match(await answer(from, 'urgent', 'yes'), /^Mark "Thesis chapter 2" as urgent\?/); await waitUntil(() => tags('Thesis chapter 2').includes('EM_URGENT') && /"Budget review" is marked not urgent again\./.test(said(from)), 10_000, 'the one he meant'); await log.settled(); assert.ok(!/still marked/.test(said(from)));
  // ---- while the question is still on screen (the owner, 2026-12-30): the question gives way at once, and nothing is heard of it
  const open = async (text) => { const f = await typed(text); await waitUntil(() => asks(f).length > 0, 10_000, `shown: ${text}`); await log.settled(); return f; };
  for (const [text, first, second] of [['That budget thing is finished.', /^Mark "Budget review" as done\?/, /^Mark "Thesis chapter 2" as done\?/], ['Drop the budget review, I am not doing it.', /^Mark "Budget review" as dropped\?/, /^Mark "Thesis chapter 2" as dropped\?/]]) {
    from = await open(text); assert.match(asks(from)[0].placeholder, first); asks(from)[0].done = true; n = no();
    const f2 = out.length; await typed('No, I meant the thesis chapter 2.'); await waitUntil(() => asks(f2).length > 0, 10_000, 'the other one shown'); assert.match(asks(f2)[0].placeholder, second);
    assert.ok(page(from).some((m) => m.kind === 'cancel_ask' && m.id === asks(from)[0].id), 'the first is gone'); assert.ok(nothingSaid(from), said(from) + shownText(from)); await log.settled(); asks(f2)[0].done = true;
    // corrected again, still on screen
    const f3 = out.length; await typed('No, I meant the grant report draft.'); await waitUntil(() => asks(f3).length > 0, 10_000, 'and the third'); assert.match(asks(f3)[0].placeholder, /"Grant report draft"/); assert.ok(nothingSaid(from));
    await answer(f3, 'the third', 'no'); await waitUntil(() => /Nothing was changed\./.test(said(f3)), 10_000, 'the no'); await log.settled();
    assert.equal(no(), n, 'no model asked'); assert.deepEqual((await mem()).commitments.filter((c) => /^c_(?:bu|th|gr)$/.test(c.id)).map((c) => c.status), ['open', 'open', 'open']);
  }
  // words that are no correction close it and go on, as before
  from = await open('That budget thing is finished.'); asks(from)[0].done = true; n = no(); await typed('No, I meant it kindly.'); await waitUntil(() => no() === n + 1, 10_000, 'to Claude'); await log.settled(); assert.equal((await one('c_bu')).status, 'open');
  // ---- one Claude chose and he said no to: nothing to put right but the to-do
  from = await typed('That budget thing is finished.'); await answer(from, 'Claude\'s', 'no'); await waitUntil(() => /Nothing was changed\./.test(said(from) + shownText(from)), 10_000, 'the no'); await log.settled(); n = no();
  from = await typed('No, I meant the thesis chapter 2.'); assert.match(await answer(from, 'the same for the other', 'yes'), /^Mark "Thesis chapter 2" as done\?/);
  await waitUntil(async () => (await one('c_th')).status === 'done', 10_000, 'done'); await log.settled(); assert.equal((await one('c_bu')).status, 'open'); assert.ok(!/still/.test(said(from))); assert.equal(no(), n);
  // ---- not a correction, or not in his next request: his words go on as they are
  await doIt('Set the deadline for the budget review to Monday.', async () => (await one('c_bu')).due === due);
  from = await typed('No, I meant it kindly.'); await waitUntil(() => no() === n + 1, 10_000, 'to Claude'); await log.settled();
  from = await typed('No, I meant the grant report draft.'); await waitUntil(() => no() === n + 2, 10_000, 'a request later: to Claude'); await log.settled(); assert.equal(asks(from).length, 0);
  assert.equal([...(await log.settled()).matchAll(/ correction \{/g)].length, 10); assert.ok(!/grant report|thesis|kindly/i.test((await log.settled()).split('\n').filter((l) => / correction /.test(l)).join()), 'never his words');
  // ---- BROKEN M85: a move Claude chose for a to-do with no block: how long, then a new block for a yes; corrected at either question
  const blockAt = async (id) => { const b = (await blocks())[id]; return b ? [new Date(b.start).getDate(), hm(b.start), b.minutes] : null; };
  assert.equal(await blockAt('c_gr'), null); assert.equal(await blockAt('c_bu'), null); n = no();
  from = await open('Shift that budget thing to Friday at 10.'); assert.match(asks(from)[0].placeholder, /^That has no block yet\. For how long\?/); asks(from)[0].done = true;
  { const f = out.length; await typed('No, I meant the grant report draft.'); await waitUntil(() => asks(f).length > 0, 10_000, 'how long, for the other'); assert.match(asks(f)[0].placeholder, /For how long\?/); assert.ok(nothingSaid(from), said(from) + shownText(from)); await log.settled(); asks(f)[0].done = true;
    await typed('45 minutes'); await waitUntil(() => asks(f).some((q) => !q.done), 10_000, 'the block'); assert.match(await answer(f, 'the block', 'yes'), /^Book "Grant report draft" on Friday 27 November, 10:00 for 45 minutes\?/); await waitUntil(async () => !!(await blockAt('c_gr')), 10_000, 'booked'); await log.settled(); }
  assert.deepEqual(await blockAt('c_gr'), [27, '10:00', 45]); assert.equal(await blockAt('c_bu'), null); assert.equal(no(), n + 1, 'one request');
  from = await open('Shift that budget thing to Friday at 12 for an hour.'); assert.match(await answer(from, 'his length', 'yes'), /^Book "Budget review" on Friday 27 November, 12:00 for 1 hour\?/); await waitUntil(async () => !!(await blockAt('c_bu')), 10_000, 'booked'); await log.settled(); assert.deepEqual(await blockAt('c_bu'), [27, '12:00', 60]); assert.ok(!/didn't work|All done/.test(said(from) + shownText(from))); assert.equal(no(), n + 2);
  n = no();
  // ---- "What is in my vault?": by code; no folder's name in any request after it
  n = no(); from = await typed('What is in my vault?'); await waitUntil(() => /Yours: Zebrafish \(2\)/.test(said(from)), 10_000, 'the vault'); await log.settled(); assert.equal(no(), n);
  await typed('Tell me something nice.'); await waitUntil(() => no() === n + 1, 10_000, 'the next request'); await log.settled();
  assert.ok(!anthropic.bodies.some((b) => /Zebrafish|Tanks|Feeding/.test(b)), 'nothing of it is sent'); assert.ok(!/Zebrafish/.test(await log.settled()));
  // ---- what he asks for in the same order: keys and days
  const file = path.join(dir, 'routines.json'); assert.ok(!fs.existsSync(file), 'nothing to count yet');
  await typed('What is on my calendar today?'); await waitUntil(async () => /"tool":"show_day"/.test(await log.settled()), 10_000, 'the day'); await typed('What is on my calendar tomorrow?'); await waitUntil(async () => [...(await log.settled()).matchAll(/"tool":"show_day"/g)].length === 2, 10_000, 'the next day');
  await typed('Tell me something else.'); await typed('And one more.'); await waitUntil(() => fs.existsSync(file), 10_000, 'counted'); await log.settled();
  const kept = JSON.parse(fs.readFileSync(file, 'utf8')); assert.equal(Object.keys(kept.seen).length, 1); assert.deepEqual(Object.values(kept.seen)[0], { steps: 2, days: ['2026-11-25'] }); assert.ok(!/today|tomorrow|show/.test(JSON.stringify(kept)));
  // ---- a change he said yes to stays, and is said
  from = await typed('That budget thing is finished.'); await answer(from, 'Claude\'s', 'yes'); await waitUntil(async () => (await one('c_bu')).status === 'done', 10_000, 'done'); await log.settled();
  from = await typed('No, I meant the grant report draft.'); await answer(from, 'for the other', 'no'); await waitUntil(() => /"Budget review" is still done\./.test(said(from)), 10_000, 'stays'); await log.settled(); assert.equal((await one('c_bu')).status, 'done');
  console.log('the memory plan\'s first steps, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close(); sp.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
