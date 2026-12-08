// Round 3, item 3, step 1, the owner's answer 4 (2026-12-06): while the local model is chosen, no job of any kind makes a
// request to Anthropic. The real sidecar, run twice: signed in with a key to a stand-in Anthropic on this Mac (every
// request it gets is counted), then through a stand-in for the claude program (every run it gets is recorded); a
// stand-in local model and a stand-in Super Productivity. Run: npm run test:all.
//   - With Claude chosen, one request reaches Anthropic (the stand-ins work).
//   - "use the local model": then requests, the ask bar and talking (which warm Claude up), a thinking phrase, a new
//     conversation (its memory pass), signing in to Anthropic and a connection to Anthropic's host make nothing reach
//     Anthropic; each is held (claude_held), the memory pass waits, signing in is refused aloud, the guard refuses
//     the host.
//   - "use Claude": the memory pass that waited runs then (one side request), and requests go to Claude again.
//   - Started again with the local model chosen: nothing reaches Anthropic at the start (no warm-up) or after.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog, count } from './runlog.mjs';
import { startFakeLocal } from './fakelocal.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TOKEN = 'Lh'.repeat(16);

function startSP() {
  const server = http.createServer((req, res) => {
    req.on('data', () => {}).on('end', () => {
      const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data })); };
      if (req.url === '/health') return send(200, { server: 'up', rendererReady: true });
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { code: 'UNAUTHORIZED', message: 'Invalid authorization token.' });
      if (req.method === 'GET' && req.url.startsWith('/tasks')) return send(200, []);
      send(404, { code: 'NOT_FOUND', message: 'Route not found' });
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, port: server.address().port })));
}
/** A stand-in Anthropic: every request counted (kind: side or chat); a side call gets no facts, a chat "Noted.". */
async function standIn() {
  const hits = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const side = /pick out what to remember|You compress the older part/.test(JSON.stringify(j.system ?? ''));
      hits.push({ url: req.url, side });
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${hits.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: side ? '{"facts": []}' : 'Noted.' } }); ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, hits, port: server.address().port };
}

async function phase(way) {
  const sp = await startSP();
  const local = await startFakeLocal({ answers: Array.from({ length: 12 }, (_, i) => ({ content: `On this Mac, ${i + 1}.` })) });
  const anthropic = await standIn();
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `local-held-${way}-`)));
  const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
  const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
  fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
  const record = path.join(home, 'fake-claude.jsonl');
  const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: String(sp.port), ROAMIES_NET_TRY: 'api.anthropic.com',
    ...(way === 'program' ? { ROAMIES_FAKE_CLAUDE: path.join(SIDECAR, 'test', 'fake-claude.mjs'), FAKE_CLAUDE_RECORD: record } : {}) };
  const runs = () => (fs.existsSync(record) ? fs.readFileSync(record, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  const reached = () => (way === 'program' ? runs().length : anthropic.hits.length);
  const sideReached = () => (way === 'program' ? runs().filter((r) => /pick out what to remember/.test(r.system)).length : anthropic.hits.filter((h) => h.side).length);
  const P = runPlaces(home), dir = P.state;
  fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
    import { AuthStorage } from '@kenkaiiii/gg-core';
    import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
    await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
    const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
    d.voiceEngine = 'system'; d.sandbox = false; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [], dayStart: '09:00', dayEnd: '18:00' });
    d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
    d.local.address = '${local.address}'; d.local.whenOffline = false;
    d.models = { choices: ['claude-haiku-5-5', 'local'], default: 'claude-haiku-5-5', thinking: 'low', thinkingCeiling: 'high', thinkingEffort: 'medium' };
    writeSettings(os.homedir(), d);
  `], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
  fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [] }));
  fs.writeFileSync(P.appFile, JSON.stringify({ sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));
  const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
  const log = activityLog(P.records);

  let side = null, out = [], timer = null;
  const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
  const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
  function launch() {
    out = [];
    side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
    readline.createInterface({ input: side.stdout }).on('line', (l) => {
      let m; try { m = JSON.parse(l); } catch { return; }
      out.push(m);
      if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
    });
  }
  async function stop() {
    clearInterval(timer); timer = null;
    const gone = new Promise((r) => side.once('exit', r));
    side.kill(); await gone;
  }
  async function ready() {
    await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);
    await sleep(1500);
  }
  const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
  const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text).join(' ');
  const until = async (ok, ms, what) => { const end = Date.now() + ms; while (Date.now() < end) { if (ok()) return; await sleep(100); } assert.fail(`${way}: waited for ${what}`); };
  async function typed(text) {
    const from = out.length;
    tell({ type: 'menu', id: 'ask' });
    await until(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
    tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
    return from;
  }
  async function request(text) {
    const t0 = await log.settled(), n = t0.split(' request_done ').length + t0.split(' local_done ').length, from = await typed(text);
    await log.waitFor((t) => t.split(' request_done ').length + t.split(' local_done ').length > n, 15_000, `${way}: the request "${text}"`);
    await sleep(600);
    return from;
  }
  try {
    launch(); await ready();

    // ---- Claude chosen: the stand-ins are reached
    await request('Tell me a joke about owls.');
    assert.equal(reached(), 1, `${way}: one request reached Anthropic`);

    // ---- the local model chosen: nothing reaches Anthropic, whatever runs
    let from = await typed('use the local model');
    await until(() => /Switched to the local model on this Mac\./.test(said(from)), 5000, 'the local model chosen');
    assert.equal(state().models.chosen, 'local');
    const n0 = reached(), l0 = local.requests.length, mark = (await log.settled()).length;
    from = await request('What is the capital of France?');
    assert.match(said(from), /On this Mac, 1\./);
    await request('Think it through: and of Spain?');
    tell({ type: 'voice_state', state: 'listening' }); await sleep(300); tell({ type: 'voice_state', state: 'idle' });
    await log.has(/ claude_held \{"job":"warm-up"\}/);
    tell({ type: 'menu', id: 'new' });
    await log.has(/ memory_later \{"why":"new","held":true\}/);
    from = out.length;
    tell({ type: 'menu', id: 'login:anthropic' });
    await until(() => /The local model is chosen, so I didn't sign in to Anthropic\. Say "use Claude" first\./.test(said(from)), 5000, 'signing in refused');
    await log.has(/ claude_held \{"job":"sign-in"\}/);
    tell({ type: 'net_try' });
    await log.has(/ net_refused \{"route":"test","host":"api\.anthropic\.com"/);
    await request('Name a colour.');
    await sleep(1500);
    assert.equal(reached(), n0, `${way}: nothing reached Anthropic while the local model was chosen`);
    assert.equal(local.requests.length, l0 + 3, `${way}: the local model answered the three requests`);
    assert.doesNotMatch((await log.settled()).slice(mark), / (compact_check|memory|handover_soon|pi_update) \{/, `${way}: no side job ran`);

    // ---- "use Claude": the memory pass that waited runs now; requests go to Claude again
    from = await typed('use Claude');
    await until(() => /Switched to Claude Haiku 5\.5\./.test(said(from)), 5000, 'Claude again');
    await until(() => sideReached() === 1, 10_000, 'the memory pass that waited');
    await log.has(/ memory \{"why":"new"/);
    const n1 = reached();
    await request('And one about cats?');
    assert.equal(reached(), n1 + 1, `${way}: Claude answers again`);

    // ---- started again with the local model chosen: no warm-up, nothing at the start or after
    from = await typed('use the local model');
    await until(() => /Switched to the local model on this Mac\./.test(said(from)), 5000, 'the local model chosen again');
    await stop();
    const n2 = reached(), warmHeld = count(await log.settled(), / claude_held \{"job":"warm-up"\}/g);
    launch(); await ready();
    tell({ type: 'voice_state', state: 'listening' }); await sleep(300); tell({ type: 'voice_state', state: 'idle' });
    await request('What is the capital of Italy?');
    await sleep(1500);
    assert.equal(reached(), n2, `${way}: nothing reached Anthropic after starting with the local model chosen`);
    await log.waitFor((t) => count(t, / claude_held \{"job":"warm-up"\}/g) > warmHeld, 5000, `${way}: the start's warm-up held`);
    console.log(`nothing to Anthropic while the local model is chosen (${way === 'program' ? 'the claude program' : 'a key'}): passed`);
  } finally {
    if (timer) clearInterval(timer);
    side?.kill();
    anthropic.server.close(); sp.server.close(); local.close?.();
    fs.rmSync(home, { recursive: true, force: true });
  }
}

await phase('key');
await phase('program');
process.exit(0);
