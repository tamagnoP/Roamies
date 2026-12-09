// Round 3, item 3, step 1 (feature 48), with the real sidecar signed in to a stand-in Anthropic, a stand-in local model
// server and a stand-in Super Productivity on this Mac; the shell and the page played by this test. Run: npm run test:all.
//   - The model sidekick.json kept is carried into state.json once (models.chosen), and sidekick.json keeps it no more.
//   - The menu's Model list and Thinking are the chooser: the models settings/models.json lists, the levels up to the ceiling;
//     a choice writes state.json only, is said, and the next request uses it.
//   - Mission Control's Systems → Models has the same chooser; a model not listed can't be chosen.
//   - "use the local model" and "use Claude", matched exactly, switch and are confirmed aloud; "use Venice" changes
//     nothing; with the local model chosen every request goes to it, never to Anthropic.
//   - A thinking phrase raises the level for one request only (models.thinkingEffort), under the ceiling; the ledger
//     line says the level; "off" sends no thinking.
//   - A choice settings.json no longer lists falls back to the default, said once.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog, ledgerOf } from './runlog.mjs';
import { startFakeLocal } from './fakelocal.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const TOKEN = 'Md'.repeat(16);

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
/** A stand-in Anthropic: answers "Noted."; keeps each body (model and thinking) of the conversation's requests. */
async function standIn() {
  const bodies = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const sys = JSON.stringify(j.system ?? '');
      const side = /pick out what to remember|You compress the older part/.test(sys);
      if (!side) bodies.push(j);
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${bodies.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      const text = side ? '{"facts": []}' : 'Noted.';
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } }); ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, bodies, port: server.address().port };
}

const sp = await startSP();
const local = await startFakeLocal({ answers: [{ content: 'Here, on this Mac.' }, { content: 'Still on this Mac.' }] });
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'models-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const spDir = path.join(home, 'Library', 'Application Support', 'superProductivity'); fs.mkdirSync(spDir, { recursive: true });
fs.writeFileSync(path.join(spDir, 'local-rest-api-token'), `${TOKEN}\n`, { mode: 0o600 });
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: String(sp.port) };
const anthropic = await standIn();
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
  d.models = { choices: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'local'], default: 'claude-haiku-5-5', thinking: 'low', thinkingCeiling: 'medium', thinkingEffort: 'high' };
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [] }));
const configFile = P.appFile;
fs.writeFileSync(configFile, JSON.stringify({ model: 'claude-sonnet-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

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
const log = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const L = ledgerOf(P.records);
const lastRequest = async () => (await L.settled()).filter((l) => l.kind === 'request').at(-1);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const until = (ok, ms, what) => waitUntil(ok, ms, what);
const lastMenu = () => out.filter((o) => o.type === 'menu').at(-1)?.items ?? [];
const sub = (id) => lastMenu().find((i) => i.id === id)?.items ?? [];
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await until(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
async function request(text) {
  const t0 = await log.settled(), n = t0.split(' request_done ').length + t0.split(' local_done ').length, from = await typed(text);
  await waitFor((t) => t.split(' request_done ').length + t.split(' local_done ').length > n, 15_000, `the request "${text}"`);
  await log.settled();
  return from;
}
const missionPage = () => out.filter((o) => o.type === 'mission' && o.msg?.kind === 'page' && o.msg.page?.tab === 'models').at(-1)?.msg.page; // round 3, item 5: Systems → Models
const panel = (title) => (missionPage()?.columns ?? []).flat().find((p) => p.title === title);
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- carried over once: sidekick.json's model into state.json; sidekick.json keeps it no more
  await until(() => state().models?.chosen === 'claude-sonnet-5-5', 8000, 'the model carried into state.json');
  await log.has(/ model_carried \{\}/);
  await until(() => !('model' in JSON.parse(fs.readFileSync(configFile, 'utf8'))), 8000, 'sidekick.json without the model');

  // ---- the menu: the models settings/models.json lists, the chosen one ticked; the thinking levels up to the ceiling
  await until(() => sub('models').length === 3, 8000, 'the Model list');
  assert.deepEqual(sub('models').map((i) => [i.id, i.checked]), [['choose:claude-haiku-5-5', false], ['choose:claude-sonnet-5-5', true], ['choose:local', false]]);
  assert.equal(lastMenu().find((i) => i.id === 'models').label, 'Model');
  assert.deepEqual(sub('thinking').map((i) => [i.id, i.checked, i.enabled]), [['thinking:off', false, true], ['thinking:low', true, true], ['thinking:medium', false, true], ['thinking:high', false, false]], 'high is above the ceiling');

  // ---- a request: Sonnet, thinking low
  await request('Tell me a joke about owls.');
  const b1 = anthropic.bodies.at(-1);
  assert.equal(b1.model, 'claude-sonnet-5-5');
  assert.ok(b1.thinking && b1.thinking.type !== 'disabled', `thinking on: ${JSON.stringify(b1.thinking)}`);
  const effortOf = (b) => JSON.stringify([b.thinking, b.output_config, b.effort]);
  const low = effortOf(b1);
  assert.equal((await lastRequest()).thinking, 'low');

  // ---- the menu chooses Haiku: state.json only, said; the next request uses it
  let from = out.length;
  tell({ type: 'menu', id: 'choose:claude-haiku-5-5' });
  await until(() => state().models.chosen === 'claude-haiku-5-5', 5000, 'Haiku chosen');
  await until(() => /Switched to Claude Haiku 5\.5 at Anthropic\./.test(said(from)), 5000, 'the switch said');
  await request('And one about cats?');
  assert.equal(anthropic.bodies.at(-1).model, 'claude-haiku-5-5');

  // ---- a thinking phrase: one request at the effort (high), under the ceiling (medium); the next is low again
  await request('Think it through: is a hot dog a sandwich?');
  const b2 = anthropic.bodies.at(-1);
  assert.notEqual(effortOf(b2), low, 'thought harder');
  assert.match(JSON.stringify(b2.messages.at(-1)), /is a hot dog a sandwich\?/);
  assert.doesNotMatch(JSON.stringify(b2.messages.at(-1)), /Think it through/i, 'the phrase isn\'t sent');
  await log.has(/ think_phrase \{"route":"claude","level":"medium"\}/);
  assert.equal((await lastRequest()).thinking, 'medium');
  await request('And is soup a drink?');
  assert.equal(effortOf(anthropic.bodies.at(-1)), low, 'one request only');

  // ---- thinking off from the menu: no thinking sent, no thinking on the ledger line
  tell({ type: 'menu', id: 'thinking:off' });
  await until(() => state().models.thinking === 'off', 5000, 'thinking off');
  tell({ type: 'menu', id: 'thinking:high' });
  await log.settled();
  assert.equal(state().models.thinking, 'off', 'above the ceiling: refused');
  await log.has(/ thinking_refused \{"by":"menu"\}/);
  await request('Name a colour.');
  const b3 = anthropic.bodies.at(-1);
  assert.ok(!b3.thinking || b3.thinking.type === 'disabled', `no thinking: ${JSON.stringify(b3.thinking)}`);
  assert.equal((await lastRequest()).thinking, undefined);

  // ---- Mission Control: the same chooser; a model not listed can't be chosen
  tell({ type: 'mission_open', page: 'systems', tab: 'models' }); tell({ type: 'mission_page', page: 'systems', tab: 'models' });
  await until(() => panel('Choose the model'), 8000, 'the chooser');
  const c = panel('Choose the model');
  assert.deepEqual(c.items.map((i) => [i.text, i.tag ?? null, i.actions[0].id, !!i.actions[0].disabled]), [['Claude Haiku 5.5', 'chosen', 'claude-haiku-5-5', true], ['Claude Sonnet 5.5', null, 'claude-sonnet-5-5', false], [c.items[2].text, null, 'local', false]]);
  assert.ok(c.items[2].text && !/^the local model$/i.test(c.items[2].text), 'addition (a): the local model by its own name, never a bare "local"');
  assert.deepEqual(c.actions.map((a) => [a.id, !!a.disabled]), [['off', true], ['low', false], ['medium', false], ['high', true]]);
  tell({ type: 'mission_act', act: 'model_choose', id: 'claude-opus-5-5' });
  await log.has(/ model_refused \{"by":"mission","why":"unlisted"\}/);
  assert.equal(state().models.chosen, 'claude-haiku-5-5');
  tell({ type: 'mission_act', act: 'thinking_set', id: 'low' });
  await until(() => state().models.thinking === 'low', 5000, 'low from Mission Control');

  // ---- "use Venice" with no Venice model listed: nothing changes (round 3, item 3, step 4); "use the local model": every
  //      request to it, never to Anthropic
  from = out.length;
  const n0 = anthropic.bodies.length;
  await typed('use Venice');
  await until(() => /No Venice model is among the models in settings\/models\.json \(models\.choices\), so nothing changed\./.test(said(from)), 5000, 'Venice refused');
  from = await typed('Jarvis, use the local model');
  await until(() => /Switched to (?:the model at 127\.0\.0\.1:\d+|[\w.-]+) on this Mac\./.test(said(from)), 5000, 'the local model chosen');
  assert.equal(state().models.chosen, 'local');
  await log.has(/ model_chosen \{"by":"phrase","entry":"local"\}/);
  from = await request('What is the capital of France?');
  assert.match(said(from), /Here, on this Mac\./);
  assert.doesNotMatch(said(from), /as you chose/, 'the switch was said once, when it was made');
  assert.ok(page(from).some((m) => m.kind === 'say' && m.tag === 'local'), 'tagged local');
  await request('Think hard about this: and of Spain?');
  await log.has(/ think_phrase \{"route":"local","level":null\}/);
  assert.equal(anthropic.bodies.length, n0, 'nothing went to Anthropic');
  assert.equal(local.requests.length, 2);
  // His finding 2 (2026-12-09): signing in chooses no model, so the guide's last step says which one answers now, by its
  // name and where it runs, and how to change it
  { const f = out.length; tell({ type: 'ob_hello' });
    await until(() => out.slice(f).some((o) => o.type === 'onboard' && o.msg?.kind === 'state'), 5000, 'the guide\'s state');
    const st = out.slice(f).find((o) => o.type === 'onboard' && o.msg?.kind === 'state').msg;
    assert.match(st.answering.line, /^(?:the model at 127\.0\.0\.1:\d+|[\w.-]+) on this Mac answers now\.$/, JSON.stringify(st.answering)); assert.equal(st.answering.where, 'this Mac');
    assert.equal(st.answering.change, 'To change it: Model in my menu, Systems → Models in Mission Control, or say “use Claude”.');
    tell({ type: 'ob_closed' }); }

  // ---- "use Claude": back to the chosen Claude (the default, Haiku)
  from = await typed('use Claude');
  await until(() => /Switched to Claude Haiku 5\.5 at Anthropic\./.test(said(from)), 5000, 'Claude again');
  assert.equal(state().models.chosen, 'claude-haiku-5-5');
  from = out.length;
  await typed('use Claude');
  await until(() => /Claude Haiku 5\.5 at Anthropic is already answering\./.test(said(from)), 5000, 'already');

  // ---- a choice settings.json no longer lists: the default, said once
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ ...state(), models: { ...state().models, chosen: 'claude-sonnet-5-5' } }));
  const d = readSettings(home);
  d.models.choices = ['claude-haiku-5-5', 'local'];
  const seen = ((await log.settled()).match(/ settings_seen \{/g) ?? []).length;
  writeSettings(home, d);
  await log.waitFor((t) => (t.match(/ settings_seen \{/g) ?? []).length > seen, 10_000, 'the save seen');
  from = out.length;
  await request('Name a fruit.');
  assert.equal(anthropic.bodies.at(-1).model, 'claude-haiku-5-5');
  await until(() => /Claude Sonnet 5\.5 isn't among models\.choices in settings\/models\.json any more, so Claude Haiku 5\.5 answers now\./.test(said(from)), 5000, 'the fallback said');
  assert.equal(state().models.chosen, 'claude-haiku-5-5');
  console.log('models chosen in settings/models.json and state.json (round 3, item 3, step 1): passed');
} finally {
  clearInterval(timer);
  side.kill();
  anthropic.server.close(); sp.server.close(); local.close?.();
  fs.rmSync(home, { recursive: true, force: true });
}
process.exit(0);
