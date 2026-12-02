// The owner's second queue, item 6, step 5: the hearing, with the real sidecar signed in to a stand-in Anthropic on
// this Mac; the shell and the page played by this test. Run: npm run test:all (about a minute and a half). Clock-driven
// settings are off (LESSONS.md). No real model request is made.
//   - The word list goes to the voice helper with the voice's settings: the names, the fixed words, the open to-dos'
//     titles; a private one only after understanding.privateTitles is set (sent again within the minute).
//   - "Travis, open mission control." heard: the name heard near; Mission Control opens, no request. Typed: unchanged,
//     to the model.
//   - "mark budget the view done" heard: "Did you mean "Budget review"?"; no: nothing changed; yes: done.
//   - None of his words in the log.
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

async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? ''), last = j.messages?.at(-1);
    const parts = Array.isArray(last?.content) ? last.content : [{ type: 'text', text: String(last?.content ?? '') }];
    const said = parts.filter((p) => p.type === 'text').map((p) => p.text).at(-1) ?? '';
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (parts.some((p) => p.type === 'tool_result')) return { text: 'Done.' };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hearing-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn();
const dir = path.join(home, 'Documents', 'roamies-pi'), sideDir = path.join(home, '.gg', 'sidekick');
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(path.join(dir, 'log'), { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.talkKeys = false; d.briefings = {}; // clock-driven, off (LESSONS.md)
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false;
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2) + '\\n');
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
const T0 = Date.now();
fs.writeFileSync(path.join(sideDir, 'memory.json'), JSON.stringify({ version: 1, facts: [], commitments: [
  { id: 'c1', text: 'Budget review', status: 'open', createdAt: T0, kind: 'commitment', due: T0 + 3 * 864e5, remindedAt: T0 },
  { id: 'c2', text: 'Dentist appointment', status: 'open', private: true, createdAt: T0, kind: 'commitment', due: T0 + 2 * 864e5, remindedAt: T0 },
] }));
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
const shell = (from, type) => out.slice(from).filter((o) => o.type === type);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const shown = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const logText = () => { const d = path.join(sideDir, 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(100); assert.ok(ok(), `${what} (the log: ${logText().trim().split('\n').slice(-10).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 140)).join(' | ')})`); };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const memory = () => JSON.parse(fs.readFileSync(path.join(sideDir, 'memory.json'), 'utf8'));
const lists = (from = 0) => [...shell(from, 'voice_config').map((m) => m.context), ...shell(from, 'voice_context').map((m) => m.words)].filter(Array.isArray);
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);
  await sleep(1000);

  // ---- the word list, with the voice's settings
  await waitFor(() => lists().length > 0, 5000, 'the word list');
  const first = lists()[0];
  for (const w of ['Jarvis', 'Mission Control', 'Super Productivity', 'Budget review']) assert.ok(first.includes(w), `in the list: ${w}`);
  assert.ok(!first.includes('Dentist appointment'), 'a private title: left out by default');
  assert.ok(first.length <= 100);

  // ---- the name heard near: read as the name; Mission Control opens, no request
  let from = out.length;
  tell({ type: 'voice', text: 'Travis, open mission control.', ms: 300, via: 'recognizer' });
  await waitFor(() => shell(from, 'mission_show').length === 1, 5000, 'opened');
  assert.match(logText(), / name_near \{\}/);
  assert.equal(anthropic.bodies.length, 0, 'no request');
  // typed: never changed
  from = await typed('Travis, open mission control.');
  await waitFor(() => anthropic.bodies.length === 1, 10_000, 'typed: to the model');
  assert.equal(shell(from, 'mission_show').length, 0);
  assert.equal((logText().match(/ name_near /g) ?? []).length, 1, 'typed words are never changed');
  assert.ok(anthropic.bodies[0].includes('Travis, open mission control.'), 'his typed words, as typed');
  await waitFor(() => / request_done /.test(logText().split('\n').slice(-6).join('\n')), 10_000, 'the reply');

  // ---- a near title: asked about; no changes nothing
  from = out.length;
  tell({ type: 'voice', text: 'Mark budget the view done.', ms: 300, via: 'recognizer' });
  await waitFor(() => asks(from).some((m) => m.placeholder === 'Did you mean "Budget review"? Nothing is marked done until you say yes.\nSay "yes" or "no", or click.'), 5000, 'the question');
  assert.match(logText(), / done_by_code \{"how":"near","asked":true\}/);
  let q = asks(from).find((m) => /Did you mean/.test(m.placeholder ?? ''));
  assert.deepEqual(q.choices, ['Budget review', 'None of these']);
  tell({ type: 'answer', id: q.id, text: 'no' });
  await waitFor(() => / done_which \{"picked":false/.test(logText()), 5000, 'no');
  await sleep(500);
  assert.equal(memory().commitments.find((c) => c.id === 'c1').status, 'open', 'not marked done');
  // yes: done
  from = out.length;
  tell({ type: 'voice', text: 'Mark budget the view done.', ms: 300, via: 'recognizer' });
  await waitFor(() => asks(from).some((m) => /Did you mean "Budget review"\?/.test(m.placeholder ?? '')), 5000, 'asked again');
  q = asks(from).find((m) => /Did you mean/.test(m.placeholder ?? ''));
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => memory().commitments.find((c) => c.id === 'c1').status === 'done', 5000, 'done after his yes');
  await waitFor(() => said(from).some((t) => /"Budget review" is done/.test(t)), 5000, 'said');
  assert.equal(anthropic.bodies.length, 1, 'no request');

  // ---- privateTitles: the list again within the minute, with the private title; the done one gone
  from = out.length;
  const file = path.join(dir, 'settings.json'), s = JSON.parse(fs.readFileSync(file, 'utf8'));
  s.understanding.privateTitles = true; fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n');
  await waitFor(() => lists(from).some((l) => l.includes('Dentist appointment')), 65_000, 'the private title, after the setting');
  assert.ok(!lists(from).at(-1).includes('Budget review'), 'a done to-do leaves the list');

  const log = logText();
  for (const w of ['Travis', 'budget the view', 'Budget review', 'Dentist', 'Mission Control"']) assert.ok(!log.includes(w), `not in the log: ${w}`);
  console.log('the hearing, the sidecar run: passed');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(500); try { side.kill('SIGKILL'); } catch { /* gone */ }
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
