// Round 3, item 3, step 2 (feature 48, the third part): a local model written out in full is held until rated, and
// "rate the local model" rates it, with the real sidecar in a throwaway home, a stand-in Anthropic, a stand-in for the
// local model server and a stand-in Super Productivity on this Mac. Run: npm run test:all.
//   - Roamies' own server, set to a model written out in full and not rated: "use the local model" is refused, a
//     private request sends nothing to it ("isn't rated yet"), the chooser can't pick it, Mission Control says so.
//   - A server Roamies doesn't start: "rate the local model" runs the 87 made-up tasks on it, keeps the score in
//     state.json (models.ratings), says it beside Gemma E4B's, and Mission Control shows it; nothing goes to Anthropic.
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

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 5 * 60_000) await sleep(left + 30_000); }
const TOKEN = 'Rt'.repeat(16);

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
    if (/put the grant figures on my calendar/i.test(u)) return { tools: [['schedule_block', { title: 'grant figures', date: 'tomorrow', start: '09:00', minutes: 60 }]] };
    if (/block thursday from 9 to 11 for the grant narrative/i.test(u)) return { tools: [['schedule_block', { title: 'grant narrative', date: 'thursday', start: '09:00', minutes: 120 }]] };
    if (/block thursday from 2 to 3 for the poster review/i.test(u)) return { tools: [['schedule_block', { title: 'poster review', date: 'thursday', start: '14:00', minutes: 60 }]] };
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
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rating-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: String(sp.port) };
const anthropic = await standIn(), local = await startFakeLocal();
const dir = path.join(home, 'Documents', 'roamies-pi'), sideDir = path.join(home, '.gg', 'sidekick');
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.sandbox = false; d.talkKeys = false; d.briefings = {}; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [], dayStart: '09:00', dayEnd: '18:00' });
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false; d.local.address = '${local.address}';
  d.limits.ownQuestionGapSeconds = 0; d.models = { choices: ['claude-haiku-5-5', 'local'], default: 'claude-haiku-5-5', thinking: 'low', thinkingCeiling: 'high', thinkingEffort: 'medium' };
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
const memFile = path.join(sideDir, 'memory.json');
const C = (id, text) => ({ id, text, due: null, createdAt: Date.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment' });
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_et', 'Ethics form'), C('c_lab', 'Lab inventory'), C('c_bu', 'Budget review')] }));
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
const said = (from) => page(from).filter((m) => m.kind === 'say' || (m.kind === 'agent' && m.e?.type === 'text')).map((m) => m.text ?? m.e.text).join(' ');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const log = activityLog(sideDir);
const mem = () => JSON.parse(fs.readFileSync(memFile, 'utf8'));
const led = ledgerOf(sideDir), ledger = async () => (await led.settled()).length;
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;

const settingsFile = path.join(dir, 'settings.json');
const setLocal = async (fn) => { const d = JSON.parse(fs.readFileSync(settingsFile, 'utf8')); fn(d.local); fs.writeFileSync(settingsFile, `${JSON.stringify(d, null, 2)}\n`); await sleep(1200); };
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const port = Number(new URL(local.address).port);
const python = path.join(home, 'env', 'bin', 'python'); fs.mkdirSync(path.dirname(python), { recursive: true }); fs.writeFileSync(python, '');
const FULL = { repo: 'mlx-community/Qwen3-4B-4bit', revision: 'a'.repeat(40), sha256: '1'.repeat(64) };
const missionHas = (text) => out.some((o) => o.type === 'mission' && JSON.stringify(o).includes(text));
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);
  await sleep(1500);

  // ---- Roamies' own server, a model written out in full, not rated: held
  await setLocal((l) => { l.start.python = python; l.start.port = port; l.start.model = FULL; });
  let from = await typed('use the local model');
  await waitFor(() => /The local model isn't rated yet, so nothing changed(?:, sir)?\. Say "rate the local model" first\./.test(said(from)), 5000, 'the choice refused');
  await log.has(/ model_refused \{"by":"phrase","why":"unrated"\}/);
  assert.notEqual(state().models?.chosen, 'local');
  from = await typed('Keep this private: what is on my calendar today?');
  await waitFor(() => /The local model \(Qwen3-4B-4bit\) isn't rated yet, so nothing was sent to it(?:, sir)?\. Say "rate the local model" first\./.test(said(from)), 8000, 'held');
  assert.equal(local.requests.length, 0, 'nothing sent to it'); assert.equal(anthropic.bodies.length, 0, 'nor to Anthropic');
  tell({ type: 'mission_open', page: 'systems', tab: 'models' });
  await waitFor(() => missionHas('this Mac, nothing sent out · not rated yet') && missionHas('not yet (Gemma E4B: 80 of 87)') && missionHas('Not used until it is rated: say \\"rate the local model\\".'), 5000, 'Mission Control says so');
  tell({ type: 'mission_act', act: 'model_choose', id: 'local' }); await sleep(800);
  assert.notEqual(state().models?.chosen, 'local', 'nor from the chooser');
  tell({ type: 'mission_close', why: 'test' }); await sleep(500);

  // ---- a server Roamies doesn't start: rated on "rate the local model"
  await setLocal((l) => { l.start.python = ''; l.start.model = 'e4b'; });
  from = await typed('Rate the local model.');
  await waitFor(() => /Rating the local model on 87 made-up tasks, on this Mac(?:, sir)?\./.test(said(from)), 5000, 'started');
  await waitFor(() => /Rated: gemma-4-e4b got \d+ of 87 of the made-up tasks right(?:, sir)?\. Gemma E4B, which Roamies ships with, got 80 of 87\./.test(said(from)), 120_000, 'rated');
  const r = state().models.ratings['served:gemma-4-e4b'];
  assert.equal(r.of, 87); assert.ok(Number.isInteger(r.right)); assert.equal(r.label, 'gemma-4-e4b');
  assert.ok(local.requests.length > 30, 'the made-up tasks went to the local model'); assert.equal(anthropic.bodies.length, 0, 'nothing to Anthropic');
  assert.ok(local.requests.every((b) => !/Ethics form|Lab inventory/.test(JSON.stringify(b))), 'nothing of his: the sets\' own to-dos');
  await log.has(new RegExp(` local_rated \\{"right":${r.right},"of":87,"ms":\\d+\\}`));
  tell({ type: 'mission_open', page: 'systems', tab: 'models' });
  await waitFor(() => missionHas(`${r.right} of 87 (Gemma E4B: 80 of 87)`), 5000, 'shown beside Gemma\'s');
  tell({ type: 'mission_close', why: 'test' }); await sleep(500);
  from = await typed('use the local model');
  await waitFor(() => /Switched to the local model/i.test(said(from)), 5000, 'a server he set up: chosen as before');
  assert.doesNotMatch(await log.settled(), /Ethics|Qwen3/, 'no titles and no repository in the log');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
  anthropic.server.close(); sp.server.close(); await local.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('rating a local model, the sidecar run: passed');
process.exit(0);
