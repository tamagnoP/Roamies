// Round 3, item 6 (the owner's yes of 2026-12-07): the sentence shapes, with the real sidecar in a throwaway home, a
// stand-in Anthropic, a stand-in for the local model server and a stand-in Super Productivity on this Mac; the shell and
// the page played by this test. Run: npm run test:all.
//   - Claude's route: after his yes to a change Claude chose, the shape is offered ("ask") and kept on his yes; a
//     sentence that fits it is done by code, shown for his yes, with no request and no ledger line; two noes forget it,
//     in one line; "quiet" keeps one without asking; Forget in Mission Control writes only shapes.json; "off": a
//     sentence that fits goes to the model (the mutation check: with shapes off, the second request reaches it).
//   - The local route: the same, with no request to the local model for the second sentence.
//   - Nothing of his words in shapes.json or the log.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { startFakeLocal } from './fakelocal.mjs';
import { keepErr } from './keeperr.mjs';
import { activityLog, ledgerOf } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const TOKEN = 'Sh'.repeat(16);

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
async function standIn() {
  const bodies = [];
  const lastUser = (j) => { const m = (j.messages ?? []).filter((x) => x.role === 'user').at(-1); return !m ? '' : typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? p.content ?? '').join(' '); };
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? '');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    const u = lastUser(j), last = (j.messages ?? []).at(-1);
    const all = JSON.stringify(j.messages ?? []);
    if (last?.role === 'user' && Array.isArray(last.content) && last.content.some((p) => p.type === 'tool_result')) return /budget review is off the table/i.test(all) && !/"name":"update_commitment"/.test(all) ? { tools: [['update_commitment', { id: 'c_bu', status: 'dropped' }]] } : { text: 'All done.' };
    if (/the budget review is off the table/i.test(u)) return { tools: [['list_commitments', { words: 'budget review' }]] };
    if (/pencil in the grant figures/i.test(u)) return { tools: [['schedule_block', { title: 'grant figures', date: 'tomorrow', start: '09:00', minutes: 60 }]] };
    if (/keep thursday from 9 to 11 for the grant narrative/i.test(u)) return { tools: [['schedule_block', { title: 'grant narrative', date: 'thursday', start: '09:00', minutes: 120 }]] };
    if (/keep thursday from 2 to 3 for the poster review/i.test(u)) return { tools: [['schedule_block', { title: 'poster review', date: 'thursday', start: '14:00', minutes: 60 }]] };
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
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'shapes-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: String(sp.port) };
const anthropic = await standIn(), local = await startFakeLocal();
const P = runPlaces(home), dir = P.state, sideDir = P.records;
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.sandbox = false; d.talkKeys = false; d.briefings = {}; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [], dayStart: '09:00', dayEnd: '18:00' });
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false; d.local.address = '${local.address}';
  d.limits.ownQuestionGapSeconds = 0; d.models = { choices: ['claude-haiku-5-5', 'local'], default: 'claude-haiku-5-5', thinking: 'low', thinkingCeiling: 'high', thinkingEffort: 'medium' };
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
const memFile = P.memoryFile;
const C = (id, text) => ({ id, text, due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment' });
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_et', 'Ethics form'), C('c_lab', 'Lab inventory'), C('c_bu', 'Budget review')] }));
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
const said = (from) => page(from).filter((m) => m.kind === 'say' || (m.kind === 'agent' && m.e?.type === 'text')).map((m) => m.text ?? m.e.text).join(' ');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const log = activityLog(P.records);
const mem = () => JSON.parse(fs.readFileSync(memFile, 'utf8'));
const shapesFile = path.join(dir, 'shapes.json');
const shapes = () => (fs.existsSync(shapesFile) ? JSON.parse(fs.readFileSync(shapesFile, 'utf8')) : { shapes: [], asked: {} });
const blocks = () => { const c = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')).calendar ?? {}, o = {}; for (const a of c.actions ?? []) o[a.todo] = { start: a.start, minutes: a.minutes }; for (const [id, l] of Object.entries(c.links ?? {})) if (l.local?.start != null) o[id] = { start: l.local.start, minutes: l.local.minutes }; return o; };
const led = ledgerOf(P.records), ledger = async () => (await led.settled()).length;
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const setLearn = async (v) => { const n = ((await log.settled()).match(/ settings_seen \{/g) ?? []).length; const d = readSettings(home); d.understanding.learnShapes = v; writeSettings(home, d); await log.waitFor((t) => (t.match(/ settings_seen \{/g) ?? []).length > n, 10_000, 'the save seen'); };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  await new Promise((r) => setTimeout(r, 300)); // words sent within a quarter second of a question are not its answer (BROKEN M68)
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
/** Answers each question as it comes: answer(question text) → 'yes' | 'no'. */
async function answering(from, answer, until, ms) {
  await waitUntil(() => { for (const q of asks(from)) if (!q.done) { q.done = true; tell({ type: 'answer', id: q.id, text: answer(q.placeholder ?? '') }); } return until(); }, ms, 'the answers given and the change made');
}
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // The wordings are ones code doesn't take by itself: "put … on my calendar", "block … for" and "drop …, it is …" are entries of the
  // living table since its step 3 (2026-12-26), so they teach no shape any more.
  // ---- Claude's route: his yes to Claude's change, then to keeping its shape ("ask", the default)
  let from = await typed('Pencil in the grant figures for tomorrow from 9 to 10.');
  await answering(from, () => 'yes', () => shapes().shapes.length === 1, 20_000);
  assert.ok(asks(from).some((q) => q.placeholder.split('\n')[0] === 'Shall I take "pencil in the … …" as booking a block from now on?'), 'offered with the plan\'s bubble');
  await log.has(/ shape_asked \{"tool":"schedule_block","yes":true\}/); await log.has(/ shape_learned \{"tool":"schedule_block"\}/);
  assert.doesNotMatch(fs.readFileSync(shapesFile, 'utf8'), /grant|figures|tomorrow|\b9\b|\b10\b/i, 'the frame only');
  await log.settled();

  // ---- a sentence that fits: code, shown for his yes, no request, no ledger line
  const n1 = anthropic.bodies.length, l1 = await ledger();
  from = await typed('Pencil in the conference poster for Monday from 2 to 3.');
  await waitFor(() => asks(from).length > 0, 10_000, 'the yes');
  assert.match(asks(from)[0].placeholder, /^Book "conference poster" (?:today|tomorrow|on Monday \d+ \w+) from 14:00 to 15:00\?/, 'always shown for his yes');
  await answering(from, () => 'yes', () => mem().commitments.some((c) => /conference poster/i.test(c.text)), 10_000);
  await log.has(/ shape_used \{"tool":"schedule_block","answer":"yes"\}/); await log.has(/ shape_did \{"tool":"schedule_block","by":"shape","ok":true/);
  await log.settled();
  assert.equal(anthropic.bodies.length, n1, 'no request'); assert.equal(await ledger(), l1, 'no ledger line');
  assert.deepEqual([shapes().shapes[0].yes, shapes().shapes[0].used], [1, 1], 'his yes, counted');

  // ---- two noes forget it, in one line
  from = await typed('Pencil in the seminar slides for Friday from 2 to 3.');
  await answering(from, () => 'no', () => /Nothing was changed\./.test(said(from)), 10_000);
  assert.equal(shapes().shapes[0].no, 1); await log.settled();
  from = await typed('Pencil in the reading group for Friday from 4 to 5.');
  await answering(from, () => 'no', () => /You've said no to "pencil in the … …" twice, so I won't take it that way again\./.test(said(from)), 10_000);
  assert.deepEqual(shapes().shapes, [], 'forgotten'); await log.has(/ shape_forgotten \{"tool":"schedule_block","by":"noes"\}/);
  assert.equal(anthropic.bodies.length, n1, 'neither reached Claude'); await log.settled();

  // ---- "quiet": kept without asking; Forget in Mission Control writes only shapes.json
  await setLearn('quiet');
  from = await typed('Keep Thursday from 9 to 11 for the grant narrative.');
  await answering(from, () => 'yes', () => shapes().shapes.length === 1, 20_000);
  await log.settled();
  assert.ok(!asks(from).some((q) => /^Shall I take/.test(q.placeholder ?? '')), 'not asked');
  const id = shapes().shapes[0].id, stateBefore = fs.readFileSync(path.join(dir, 'state.json'), 'utf8'), n2 = anthropic.bodies.length, l2 = await ledger();
  tell({ type: 'mission_open', page: 'settings', tab: 'keys' });
  await waitFor(() => out.some((o) => o.type === 'mission' && JSON.stringify(o).includes('Your sentence shapes · 1')), 5000, 'listed in Settings → Keys and wordings');
  assert.ok(out.some((o) => o.type === 'mission' && JSON.stringify(o).includes('keep [when] for the …')), 'shown with "…" and "[when]"');
  tell({ type: 'mission_act', act: 'shape_forget', id }); await log.settled();
  assert.equal(shapes().shapes.length, 1, 'not without the page\'s confirmation');
  tell({ type: 'mission_act', act: 'shape_forget', id, confirmed: true });
  await waitFor(() => shapes().shapes.length === 0, 5000, 'forgotten');
  await log.has(/ shape_forgotten \{"tool":"schedule_block","by":"forget"\}/);
  assert.equal(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'), stateBefore, 'state.json untouched'); assert.equal(anthropic.bodies.length, n2); assert.equal(await ledger(), l2);
  tell({ type: 'mission_close', why: 'test' }); await log.settled();

  // ---- "off": a sentence that fits goes to the model (the mutation check)
  from = await typed('Keep Thursday from 2 to 3 for the poster review.');
  await answering(from, () => 'yes', () => shapes().shapes.length === 1, 20_000);
  await log.settled();
  await setLearn('off');
  const n3 = anthropic.bodies.length;
  from = await typed('Keep Friday from 9 to 10 for the lab safety course.');
  await waitFor(() => anthropic.bodies.length > n3, 10_000, 'the model asked');
  await answering(from, () => 'no', () => /Noted\.|Nothing was changed\./.test(said(from)), 10_000);
  await log.settled();

  // ---- the owner's answer 3 (2026-12-07): a read before the change doesn't stop a shape being learned
  await setLearn('quiet');
  from = await typed('The budget review is off the table, drop it.');
  await answering(from, () => 'yes', () => mem().commitments.find((c) => c.id === 'c_bu')?.status === 'dropped', 20_000);
  await waitFor(() => shapes().shapes.some((s) => s.tool === 'update_commitment'), 8000, 'learned after a read');
  await log.settled();

  // ---- the local route: the same, no request to the local model for the second sentence
  from = await typed('use the local model');
  await waitFor(() => /Switched to (?:the model at 127\.0\.0\.1:\d+|[\w.-]+) on this Mac\./.test(said(from)), 5000, 'the local model chosen');
  local.answers.push({ calls: [['update_commitment', { todo: 'Ethics form', status: 'dropped' }]] });
  from = await typed('Bin the ethics form, it is off the table.');
  await answering(from, () => 'yes', () => mem().commitments.find((c) => c.id === 'c_et')?.status === 'dropped', 20_000);
  await waitFor(() => shapes().shapes.filter((s) => s.tool === 'update_commitment').length === 2, 8000, 'learned on the local route');
  await log.settled();
  const r1 = local.requests.length;
  from = await typed('Bin the lab inventory, it is off the table.');
  await answering(from, () => 'yes', () => mem().commitments.find((c) => c.id === 'c_lab')?.status === 'dropped', 15_000);
  assert.ok(asks(from).some((q) => /^Mark "Lab inventory" as dropped\?/.test(q.placeholder ?? '')), 'shown for his yes (a question left from before may come first)');
  await log.settled();
  assert.equal(local.requests.length, r1, 'no request to the local model');
  await log.has(/ shape_used \{"tool":"update_commitment","answer":"yes"\}/);
  assert.equal(blocks().c_lab, undefined);

  assert.doesNotMatch(await log.settled(), /grant|figures|poster|seminar|reading group|narrative|safety|ethics|inventory|review|table|budget/i, 'no words in the log');
  assert.doesNotMatch(fs.readFileSync(shapesFile, 'utf8'), /grant|narrative|ethics|lab|inventory|budget/i, 'no words of [text] in shapes.json (the frame words are his, kept)');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close(); sp.server.close(); await local.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('the sentence shapes, the sidecar run: passed');
process.exit(0);
