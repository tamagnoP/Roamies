// Round 3, item 3, step 4 (feature 46): Venice by API key, with the real sidecar on a fixed clock; a stand-in Venice on
// this Mac (LADOA_TEST_VENICE, tests only), a stand-in for the hands helper's Keychain commands, a stand-in Anthropic
// (every request counted), a stand-in local model; the shell and the page played by this test. Run: npm run test:all.
//   - venice.use false: the guard refuses Venice's host, the menu has no key item, a key is refused unasked.
//   - venice.use turned on: no key yet, so nothing is sent; the key typed into the menu's box goes to the Keychain only,
//     and Venice's list is read with it once (a ledger line).
//   - Choosing: an end-to-end encrypted model, an anonymized one and one without tools are refused, each with its line;
//     "use Venice" picks the private one with tools.
//   - Requests: masked at the door and swapped back; a private to-do never sent, not even in a tool's result; Venice's
//     own switches in every body; the reply tagged "Venice"; a private request goes to the local model alone; nothing
//     reaches Anthropic while Venice is chosen; "What left the Mac today?" names Venice.
//   - Checked before every request: a day-old list read again; a model Venice now marks anonymized refused; a list that
//     can't be read refuses, nothing sent; the key refused by Venice said; the key forgotten: nothing sent.
//   - Mission Control shows what Venice's list says of each model, and asks Venice nothing.
//   - The key is nowhere but the stand-in Keychain: not in the log, the ledger, state.json or any other file.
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
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(), clockNow = clock.now;
const KEY = 'vk-RUN-TEST-0123456789abcdef';
const spec = (privacy, cap = {}) => ({ privacy, availableContextTokens: 500000, capabilities: { supportsFunctionCalling: true, supportsReasoning: true, supportsReasoningEffort: true, reasoningEffortOptions: ['none', 'low', 'medium', 'high'], supportsE2EE: false, supportsTeeAttestation: false, ...cap } });
const listOf = (qwen = 'private') => ({ object: 'list', data: [
  { id: 'qwen-4-35b-a3b', type: 'text', model_spec: { ...spec(qwen), name: 'Qwen 4 35B A3B' } }, // the readable name Venice's list gives (model_spec.name)
  { id: 'e2ee-glm-5-3-p', type: 'text', model_spec: spec('private', { supportsE2EE: true, supportsTeeAttestation: true }) },
  { id: 'made-up-anonymized', type: 'text', model_spec: spec('anonymized') },
  { id: 'grok-4-20-multi-agent', type: 'text', model_spec: spec('private', { supportsFunctionCalling: false }) },
] });

async function startVenice() {
  const v = { lists: 0, chats: [], auth: [], answers: [], list: listOf(), listStatus: 200, chatStatus: 200 };
  v.server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      v.auth.push(req.headers.authorization ?? '');
      if (req.method === 'GET' && req.url === '/api/v1/models?type=text') { v.lists++; res.writeHead(v.listStatus, { 'content-type': 'application/json' }); res.end(JSON.stringify(v.listStatus === 200 ? v.list : { error: 'no' })); return; }
      if (req.method !== 'POST' || req.url !== '/api/v1/chat/completions') { res.writeHead(404); res.end(); return; }
      const b = JSON.parse(raw || '{}');
      v.chats.push(b);
      if (v.chatStatus !== 200) { res.writeHead(v.chatStatus, { 'content-type': 'application/json' }); res.end('{"error":"no"}'); return; }
      const a = v.answers.shift() ?? { content: 'Noted.' };
      const calls = (a.calls ?? []).map(([name, args], i) => ({ index: i, id: `v${v.chats.length}_${i}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }));
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      if (a.content) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: a.content } }] })}\n\n`);
      if (calls.length) res.write(`data: ${JSON.stringify({ choices: [{ delta: { tool_calls: calls } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 1200, completion_tokens: 12, prompt_tokens_details: { cached_tokens: 200 } } })}\n\n`);
      res.end('data: [DONE]\n\n');
    });
  });
  await new Promise((r) => v.server.listen(0, '127.0.0.1', r));
  v.base = `http://127.0.0.1:${v.server.address().port}`;
  return v;
}
async function startAnthropic() {
  const a = { hits: 0 };
  a.server = http.createServer((req, res) => { a.hits++; req.resume(); res.writeHead(500); res.end(); });
  await new Promise((r) => a.server.listen(0, '127.0.0.1', r));
  a.port = a.server.address().port;
  return a;
}

const venice = await startVenice(), anthropic = await startAnthropic();
const local = await startFakeLocal({ answers: [{ content: 'Pasta, on this Mac.' }] });
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'venice-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
// The stand-in for the hands helper's Keychain commands (keychain.mjs): one name, the key on stdin, kept in one file.
const store = path.join(home, 'keychain.json'), hands = path.join(home, 'ladoa-hands');
fs.writeFileSync(hands, `#!${process.execPath}
const fs = require('fs'); const [cmd, name] = process.argv.slice(2); const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
const all = fs.existsSync(${JSON.stringify(store)}) ? JSON.parse(fs.readFileSync(${JSON.stringify(store)}, 'utf8')) : {};
if (name !== 'venice') { out({ ok: false, error: 'bad secret name' }); process.exit(0); }
if (cmd === 'secret-get') out(all[name] ? { ok: true, found: true, value: all[name] } : { ok: true, found: false });
else if (cmd === 'secret-set') { all[name] = fs.readFileSync(0, 'utf8').trim(); fs.writeFileSync(${JSON.stringify(store)}, JSON.stringify(all)); out({ ok: true }); }
else if (cmd === 'secret-delete') { delete all[name]; fs.writeFileSync(${JSON.stringify(store)}, JSON.stringify(all)); out({ ok: true }); }
else out({ ok: false, error: 'unknown command' });
`, { mode: 0o755 });
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1', LADOA_HANDS: hands, LADOA_TEST_VENICE: venice.base, LADOA_NET_TRY: 'api.venice.ai' };
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
const H = 'claude-haiku-5-5', CHOICES = [H, 'local', 'venice:qwen-4-35b-a3b', 'venice:e2ee-glm-5-3-p', 'venice:made-up-anonymized', 'venice:grok-4-20-multi-agent'];
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.sandbox = false; Object.assign(d.calendar, { syncSeconds: 3600, reviewAt: '', lunch: [] });
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false; d.speaking.checkIn = false; d.speaking.deadlineAtRisk = false;
  d.local.address = '${local.address}'; d.local.whenOffline = false;
  d.mask.people = ['Maria Lopez'];
  d.models.choices = ['${H}', 'local']; d.models.default = '${H}'; // choices without the app's default (Opus 5.5 since 2026-12-11): one of them named
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
const stateFile = path.join(dir, 'state.json');
fs.writeFileSync(stateFile, JSON.stringify({ calendar: { started: true, adopt: true } }));
const C = (id, text, more = {}) => ({ id, text, due: null, createdAt: clockNow() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...more });
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_bud', 'Budget review'), C('c_sec', 'Secret plan', { private: true })] }));
fs.writeFileSync(P.appFile, JSON.stringify({ model: H, sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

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
const says = (from) => page(from).filter((m) => m.kind === 'say');
const said = (from) => says(from).map((m) => m.text).join(' | ');
const menuNow = () => out.filter((o) => o.type === 'menu').at(-1)?.items ?? [];
const log = activityLog(P.records);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const until = (ok, ms, what) => waitUntil(ok, ms, what);
const state = () => JSON.parse(fs.readFileSync(stateFile, 'utf8'));
const settings = () => readSettings(home);
async function save(change) {
  const n = count(await log.settled(), / settings_seen \{/g);
  const d = settings(); change(d); writeSettings(home, d);
  await waitFor((t) => count(t, / settings_seen \{/g) > n, 15_000, 'the save noticed');
}
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await until(() => page(from).some((m) => m.kind === 'ask' && m.bar), 5000, 'the ask field');
  await log.settled(); // words sent within a quarter second of a question are not its answer (BROKEN M68)
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const dones = (t) => count(t, / venice_done \{/g) + count(t, / local_done \{/g);
async function request(text) {
  const n = dones(await log.settled()), from = await typed(text);
  await waitFor((t) => dones(t) > n, 30_000, `the request "${text}"`);
  await until(() => says(from).length > 0, 5000, `its line ("${text}")`);
  return from;
}
async function oldList() { const st = state(); st.venice.at = clockNow() - 25 * 3600_000; fs.writeFileSync(stateFile, JSON.stringify(st)); }
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- venice.use false: nothing can reach Venice
  tell({ type: 'net_try' });
  await log.has(/ net_refused \{"route":"test","host":"api\.venice\.ai"/, 'the guard refuses Venice\'s host while venice.use is false');
  assert.ok(!menuNow().some((i) => /venice/.test(i.id ?? '')), 'no Venice key item in the menu');
  let from = out.length;
  tell({ type: 'menu', id: 'venice_key' });
  await until(() => /Venice is off \(venice\.use in settings\/models\.json\), so no key was asked for\./.test(said(from)), 5000, 'a key refused while Venice is off');
  assert.ok(!page(from).some((m) => m.kind === 'ask'), 'no box was shown');
  from = out.length;
  tell({ type: 'ob_apikey', provider: 'venice', key: KEY });
  await until(() => /Venice is off/.test(said(from)), 5000, 'the guide\'s key box refused too');
  assert.ok(!fs.existsSync(store), 'nothing kept');
  assert.ok(!fs.readFileSync(P.authFile, 'utf8').includes(KEY), 'nor in auth.json');

  // ---- venice.use on: no key yet, so nothing is sent; the key into the Keychain; the list read with it, once
  await save((d) => { d.venice.use = true; d.models.choices = CHOICES; d.models.default = H; });
  await log.has(/ venice_list_failed \{"why":"on","key":"none"\}/, 'no key: the list isn\'t read');
  assert.equal(venice.auth.length, 0, 'nothing sent to Venice without a key');
  await until(() => menuNow().some((i) => i.id === 'venice_key' && i.label === 'Add a Venice Key…'), 5000, 'the menu offers the key');
  from = out.length;
  tell({ type: 'menu', id: 'venice_key' });
  await until(() => page(from).some((m) => m.kind === 'ask' && m.mask), 5000, 'the key box, masked');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.mask).id, text: `  ${KEY}  ` });
  await until(() => /Got it\. The Venice key is in the Keychain\./.test(said(from)), 5000, 'saved');
  await until(() => /Venice's list is read: 1 of its 4 text models are private and can use tools\./.test(said(from)), 10_000, 'the list read and said');
  assert.deepEqual(JSON.parse(fs.readFileSync(store, 'utf8')), { venice: KEY }, 'in the Keychain, trimmed');
  assert.equal(venice.lists, 1); assert.deepEqual(venice.auth, [`Bearer ${KEY}`], 'the key in the Authorization header');
  await until(() => menuNow().some((i) => i.id === 'venice_forget'), 5000, 'Forget offered');

  // ---- choosing: three refused, each with its line; "use Venice" picks the private one with tools
  for (const [e, re] of [['venice:e2ee-glm-5-3-p', /^e2ee-glm-5-3-p is end-to-end encrypted, and Ladoa can't use those models yet \(that step isn't built\), so nothing changed\.$/],
    ['venice:made-up-anonymized', /^Venice marks made-up-anonymized anonymized: it passes your words on to another company, so nothing changed\.$/],
    ['venice:grok-4-20-multi-agent', /^grok-4-20-multi-agent can't use tools on Venice, so nothing changed\.$/]]) {
    from = out.length;
    tell({ type: 'menu', id: `choose:${e}` });
    await until(() => says(from).some((m) => re.test(m.text.replace(/, sir(?=\.$)/, ''))), 5000, `${e} refused`);
  }
  assert.equal(state().models?.chosen, undefined, 'nothing chosen');
  from = await typed('use Venice');
  await until(() => /Switched to Qwen 4 35B A3B at Venice\./.test(said(from)), 5000, 'Venice chosen');
  assert.equal(state().models.chosen, 'venice:qwen-4-35b-a3b');
  assert.equal(venice.auth.length, 1, 'choosing asked Venice nothing');

  // ---- requests: masked, private items never sent, Venice's switches, tagged "Venice"
  venice.answers.push({ content: 'Noted: Person 1 will hear it.' });
  from = await request('Tell Maria Lopez I\'ll be late.');
  assert.equal(venice.chats.length, 1);
  const first = says(from).at(-1);
  assert.match(first.text, /^Noted: Maria Lopez will hear it\.$/, 'swapped back before it is shown'); assert.equal(first.tag, 'Venice');
  const b0 = venice.chats[0], s0 = JSON.stringify(b0);
  assert.ok(!s0.includes('Maria Lopez') && s0.includes('Person 1'), 'masked at the door');
  assert.ok(s0.includes('Budget review') || /1 open/.test(s0), 'the outline'); assert.ok(!s0.includes('Secret plan'), 'a private to-do never sent');
  assert.equal(b0.model, 'qwen-4-35b-a3b'); assert.equal(b0.max_tokens, 1024); assert.equal(b0.reasoning_effort, 'low'); assert.equal(b0.stream, true);
  assert.deepEqual(b0.venice_parameters, { include_venice_system_prompt: false, enable_web_search: 'off', enable_web_scraping: false, enable_web_citations: false, enable_x_search: false, strip_thinking_response: true });
  for (const k of ['enable_thinking', 'transient_context', 'logit_bias']) assert.ok(!(k in b0), `no ${k}`);
  venice.answers.push({ calls: [['list_commitments', {}]] }, { content: 'Budget review is open.' });
  from = await request('Which of my to-dos are open?');
  assert.equal(venice.chats.length, 3, 'a tool call and the answer');
  assert.ok(!JSON.stringify(venice.chats[2]).includes('Secret plan'), 'not in the tool\'s result either');
  assert.match(JSON.stringify(venice.chats[2].messages.at(-1)), /"role":"tool".*1 open/, 'the tool\'s result went back, the private one not counted in it');
  // a private request: the local model alone
  from = await request('keep this private: what should I cook tonight?');
  assert.match(said(from), /Pasta, on this Mac\./); assert.equal(venice.chats.length, 3, 'nothing to Venice'); assert.equal(local.requests.length, 1);
  // nothing to Anthropic while Venice is chosen (the ask bar's warm-up held too)
  await log.has(/ claude_held \{"job":"warm-up"\}/);
  assert.equal(anthropic.hits, 0, 'nothing reached Anthropic');
  from = await typed('What left the Mac today?');
  await until(() => /To Venice: 3 requests, 3,600 tokens sent and 36 answered; its list of models, read once\./.test(said(from)), 8000, 'what left the Mac names Venice');

  // ---- "undo" (the owner, 2026-12-28): by code on this route too, with nothing sent
  { const n = venice.chats.length, due = () => { try { return JSON.parse(fs.readFileSync(P.memoryFile, 'utf8')).commitments.find((c) => c.id === 'c_bud').due; } catch { return undefined; } };
    from = await request('Set the deadline for the budget review to Monday.'); await until(() => due() > 0, 8000, 'due by code');
    from = await typed('Undo that.'); await until(() => /"Budget review" has no due time, as before\./.test(said(from)), 8000, 'undone'); assert.equal(due(), null); assert.equal(venice.chats.length, n, 'nothing sent'); }

  // ---- "What is in my vault?" (the memory plan, step 1.3): by code, and nothing of it in what Venice gets after it
  { const v = path.join(home, 'Ladoa', 'vault', 'Zebrafish'); fs.mkdirSync(v, { recursive: true }); fs.writeFileSync(path.join(v, 'Tanks.md'), 'Text.'); const n = venice.chats.length;
    from = await typed('What is in my vault?'); await until(() => /Zebrafish \(1\)/.test(said(from)), 8000, 'the vault'); assert.equal(venice.chats.length, n, 'nothing sent');
    await request('Name a metal.'); assert.equal(venice.chats.length, n + 1); assert.ok(!/Zebrafish|Tanks|What is in my vault/.test(JSON.stringify(venice.chats)), 'not in its history either'); fs.rmSync(v, { recursive: true }); }

  // ---- checked before every request
  await oldList();
  from = await request('Name a colour.');
  assert.equal(venice.lists, 2, 'a day old: read again'); assert.equal(venice.chats.length, 4);
  venice.list = listOf('anonymized'); await oldList();
  from = await request('Name a fruit.');
  assert.match(said(from), /Venice marks qwen-4-35b-a3b anonymized: it passes your words on to another company, so nothing was sent\./); assert.equal(venice.chats.length, 4, 'refused: nothing sent');
  venice.list = listOf(); venice.listStatus = 500; await oldList();
  from = await request('Name a tree.');
  assert.match(said(from), /Venice's list of models couldn't be read, so I couldn't check that the model is private\. Nothing was sent\./); assert.equal(venice.chats.length, 4);
  venice.listStatus = 200; venice.chatStatus = 401;
  from = await request('Name a river.');
  assert.match(said(from), /Venice refused the key, so nothing was sent elsewhere\./); assert.equal(venice.chats.length, 5, 'one sent, refused');
  venice.chatStatus = 200;
  from = out.length;
  tell({ type: 'menu', id: 'venice_forget' });
  await until(() => /The Venice key is forgotten: it's out of the Keychain\./.test(said(from)), 5000, 'forgotten');
  assert.deepEqual(JSON.parse(fs.readFileSync(store, 'utf8')), {});
  const sent = venice.auth.length;
  from = await request('Name a mountain.');
  assert.match(said(from), /There's no Venice key in the Keychain, so nothing was sent\./); assert.equal(venice.auth.length, sent, 'nothing sent without the key');

  // ---- Mission Control: what Venice's list says, asked of nobody
  from = out.length;
  tell({ type: 'mission_open', page: 'systems', tab: 'models' });
  await until(() => out.slice(from).some((o) => o.type === 'mission'), 5000, 'the page');
  const pg = JSON.stringify(out.slice(from).filter((o) => o.type === 'mission').at(-1));
  assert.match(pg, /"text":"Qwen 4 35B A3B","sub":"qwen-4-35b-a3b · sent to Venice · private · tools · reasoning/, 'by the name Venice\'s list gives, its id in the small line (the owner, 2026-12-09)'); assert.match(pg, /"text":"grok-4-20-multi-agent","sub":"sent to Venice · /, 'no name in the list: the id, once'); assert.match(pg, /end-to-end encrypted · can't be chosen now/); assert.match(pg, /anonymized · tools · reasoning · can't be chosen now/);
  assert.match(pg, /"title":"Venice"/); assert.match(pg, /not saved: menu → Add a Venice Key/);
  assert.equal(venice.auth.length, sent, 'Mission Control asked Venice nothing');
  tell({ type: 'mission_closed' });

  // ---- the key: nowhere but the stand-in Keychain (and the requests to Venice)
  await log.settled();
  fs.writeFileSync(store, '{}');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : e.isFile() ? [p] : []; });
  const holding = walk(home).filter((f) => { try { return fs.readFileSync(f).includes(KEY); } catch { return false; } });
  assert.deepEqual(holding, [], 'the key is in no file: not the log, the ledger, state.json, the sessions or auth.json');
  assert.ok(venice.auth.every((a) => a === `Bearer ${KEY}`), 'every request to Venice carried the key, and only there');
  assert.equal(anthropic.hits, 0, 'nothing reached Anthropic, start to end');
  console.log('Venice by API key, with the real sidecar (round 3, item 3, step 4): passed');
} finally {
  if (timer) clearInterval(timer);
  await stopSidecar(side);
  clock.done();
  venice.server.close(); anthropic.server.close(); await local.close();
  fs.rmSync(home, { recursive: true, force: true });
}
process.exit(0);
