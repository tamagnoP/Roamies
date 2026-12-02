// The owner, 2026-11-28 15:33: Anthropic and the local model only, enforced in the sidecar. The real sidecar in a
// throwaway home folder, signed in with an Anthropic key whose address is a stand-in server on this Mac, and the shell,
// the old panel's messages and the setup guide on its input. Run: npm run test:all. Nothing leaves the Mac; the clock-driven settings
// are off or far away (LESSONS.md).
//   - sidekick.json names another provider's model: Roamies starts on Claude's default and says so once.
//   - Hand-written sign-in, key and model messages for another provider, on every route (the tray menu's ids, the
//     guide's sign-in and key): each refused with a line and a log entry; the old panel's key messages (the panel is
//     deleted, feature 21 part b) do nothing at all; nothing stored (auth.json
//     and sidekick.json unchanged), no browser opened (a stand-in `open` on the PATH records any call), no key asked
//     for, and no request made.
//   - A request still goes to the stand-in, with Claude's model.
//   - auth.json edited by hand to give Anthropic's key another address: the request is refused with a line, and
//     neither that address (a second stand-in) nor the first gets anything.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 3 * 60_000) await sleep(left + 30_000); }

/** A stand-in for Anthropic's messages API, streamed; every body kept. */
async function standIn() {
  const bodies = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      bodies.push(raw);
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const sys = JSON.stringify(j.system ?? '');
      const text = /pick out what to remember/.test(sys) ? '{"facts": []}' : /You compress the older part/.test(sys) ? '{"summary": "A short talk.", "facts": []}' : 'Hello.';
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: `msg_${bodies.length}`, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
      ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, bodies, port: server.address().port };
}

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'anthropic-only-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const bin = path.join(home, 'bin'), opened = path.join(home, 'opened.txt');
fs.mkdirSync(bin);
// `open` and `xdg-open` stand-ins: they record what they were asked to open, and open nothing.
for (const name of ['open', 'xdg-open']) fs.writeFileSync(path.join(bin, name), `#!/bin/sh\necho "$@" >> ${JSON.stringify(opened)}\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn(), elsewhere = await standIn();
const dir = path.join(home, 'Documents', 'roamies-pi'), authFile = path.join(home, '.gg', 'auth.json'), configFile = path.join(home, '.gg', 'sidekick.json');
fs.mkdirSync(path.join(home, '.gg', 'sidekick'), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false;
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
// Another provider's model, as an older Roamies could have saved it.
fs.writeFileSync(configFile, JSON.stringify({ provider: 'openai', model: 'gpt-6-luna', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } out.push(m); });
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say' || m.kind === 'notice').map((m) => m.text);
const logText = () => { const d = path.join(home, '.gg', 'sidekick', 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(100); assert.ok(ok(), `${what} (the log: ${logText().trim().split('\n').slice(-12).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 160)).join(' | ')})`); };
const refusals = () => [...logText().matchAll(/ provider_refused (\{[^\n]*\})/g)].map((m) => JSON.parse(m[1]));
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const REFUSED = 'Roamies works with Anthropic only, so I didn\'t do that.';
const SECRET = 'sk-test-not-a-real-key-0123456789';
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);

  // ---- sidekick.json named another provider's model: Claude's default, said once
  await waitFor(() => said(0).some((t) => /^Roamies works with Anthropic only now, so I've switched to Claude Haiku 5\.5(, sir)?\.$/.test(t)), 6000, 'the switch is said');
  await waitFor(() => JSON.parse(fs.readFileSync(configFile, 'utf8')).model === 'claude-haiku-5-5', 3000, 'Claude\'s model saved');
  assert.ok(!('provider' in JSON.parse(fs.readFileSync(configFile, 'utf8'))), 'the saved provider is gone');
  assert.match(logText(), / model_reset \{"signedIn":true\}/);

  // ---- hand-written messages for another provider, on every route
  const authBefore = fs.readFileSync(authFile, 'utf8'), configBefore = fs.readFileSync(configFile, 'utf8'), bodiesBefore = anthropic.bodies.length;
  let from = out.length;
  for (const id of ['login:openai', 'key:gemini', 'key:kimi-code', 'model:openai:gpt-6-luna', 'model:anthropic:gpt-6-luna', 'model:anthropic:claude-made-up', 'model:deepseek:claude-opus-5-5']) tell({ type: 'menu', id });
  await waitFor(() => refusals().length === 7, 4000, 'the menu\'s seven refused');
  assert.equal(said(from).filter((t) => t === REFUSED || t === REFUSED.replace(/\.$/, ', sir.')).length, 7, 'a line for each'); // sir(): the form of address, now and then
  assert.ok(!page(from).some((m) => m.kind === 'ask'), 'no key asked for');

  // the old panel's messages: the panel is gone, so they do nothing (no line, no refusal, nothing asked or stored)
  from = out.length;
  tell({ type: 'panel_open' });
  for (const p of ['openai', 'anthropic']) tell({ type: 'panel_key', provider: p, key: SECRET });
  tell({ type: 'panel_closed', why: 'test' });
  await sleep(1500);
  assert.equal(refusals().length, 7, 'nothing refused: nothing listens'); assert.deepEqual(out.slice(from).filter((m) => m.type === 'panel' || m.type === 'ui'), [], 'nothing sent back');

  from = out.length;
  tell({ type: 'ob_hello' }); await sleep(500);
  tell({ type: 'ob_login', provider: 'openai', id: 'l1' });
  tell({ type: 'ob_apikey', provider: 'deepseek', key: SECRET });
  tell({ type: 'ob_apikey', provider: 'Anthropic', key: SECRET });
  await waitFor(() => refusals().length === 10, 4000, 'the guide\'s three refused');
  const guideErrors = out.slice(from).filter((m) => m.type === 'onboard' && m.msg?.kind === 'login' && m.msg.phase === 'error' && m.msg.error === REFUSED);
  assert.equal(guideErrors.length, 3, 'the guide\'s error for each');
  const state = out.slice(from).find((m) => m.type === 'onboard' && m.msg?.kind === 'state')?.msg;
  assert.deepEqual(state.oauth.map((c) => c.id), ['anthropic']); assert.deepEqual(state.apikey.map((c) => c.id), ['anthropic']);
  tell({ type: 'ob_closed' }); await sleep(500);

  assert.deepEqual(refusals().map((r) => `${r.via}:${r.what}`).sort(), ['menu:sign-in', 'menu:key', 'menu:key', 'menu:model', 'menu:model', 'menu:model', 'menu:model', 'guide:sign-in', 'guide:key', 'guide:key'].sort());
  assert.equal(fs.readFileSync(authFile, 'utf8'), authBefore, 'auth.json unchanged: nothing stored');
  assert.equal(fs.readFileSync(configFile, 'utf8'), configBefore, 'sidekick.json unchanged: the model is still Claude\'s');
  assert.ok(!fs.existsSync(opened), 'no browser opened');
  assert.equal(anthropic.bodies.length, bodiesBefore, 'no request made');
  assert.equal(elsewhere.bodies.length, 0);
  assert.ok(!logText().includes(SECRET) && !/openai|gemini|kimi|deepseek|openrouter/i.test(logText()), 'the log keeps neither the key nor the names given');

  // ---- a request still goes to Anthropic's stand-in, with Claude's model
  from = await typed('Hello there');
  await waitFor(() => page(from).some((m) => m.kind === 'agent' && m.e?.type === 'done'), 20_000, 'the reply');
  const asked = anthropic.bodies.map((b) => { try { return JSON.parse(b); } catch { return {}; } }).filter((j) => JSON.stringify(j.messages ?? '').includes('Hello there'));
  assert.ok(asked.length >= 1 && asked.every((j) => j.model === 'claude-haiku-5-5'), 'Claude\'s model');

  // ---- auth.json edited by hand: Anthropic's key given another address
  const a = JSON.parse(fs.readFileSync(authFile, 'utf8'));
  assert.ok(a.anthropic, 'the key is stored under anthropic');
  a.anthropic.baseUrl = `http://localhost:${elsewhere.port}`;
  fs.writeFileSync(authFile, JSON.stringify(a, null, 2));
  const n = anthropic.bodies.length;
  from = await typed('Hello again');
  await waitFor(() => said(from).some((t) => /^My Anthropic login points somewhere other than Anthropic, so I didn't send anything\./.test(t)), 20_000, 'refused, with the line');
  assert.ok(!page(from).some((m) => m.kind === 'agent' && m.e?.type === 'start'), 'no request started');
  await sleep(1500);
  assert.equal(elsewhere.bodies.length, 0, 'nothing went to the other address');
  assert.equal(anthropic.bodies.length, n, 'nor to the old one');
  assert.match(logText(), / provider_refused \{"via":"credential","what":"address"\}/);

  assert.ok(!/ uncaught| unhandled/.test(logText()), 'nothing uncaught');
  assert.equal(side.exitCode, null, 'still running');
  console.log('  10 hand-written messages refused (menu 7, guide 3), the old panel\'s ignored, nothing stored or opened; a request with Claude; a credential with another address refused');
} finally {
  clearInterval(timer);
  try { side.kill('SIGKILL'); } catch { /* gone */ }
  anthropic.server.close(); elsewhere.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('Anthropic only, the sidecar run: passed');
process.exit(0);
