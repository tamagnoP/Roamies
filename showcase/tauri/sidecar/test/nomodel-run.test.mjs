// Round 2, item 6 (the catalogue plan's point 4), with the real sidecar signed in to a stand-in Anthropic on this Mac
// (Claude's route); the shell and the page played by this test. Run: npm run test:all.
//   - A request code can do alone makes no request: a reminder and a to-do read whole, a due day, an app opened; code's
//     line is said, and code_did is logged with the tool and the times only.
//   - Which to-do (the owner, 2026-12-04): "it" from what the last request's tool made; a title two to-dos share asked
//     with buttons ("Which one?", no title spoken, a private to-do's button says so), the pick changes that one only.
//   - Typed while which to-do is asked, not an answer: the question is dropped and the words go on as a request.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { fixedClock, started, stopSidecar } from './runclock.mjs';
import { activityLog, count, fileOf } from './runlog.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
// A fixed clock (test/runclock.mjs, LESSONS): Wednesday 25 November 2026, 14:05, going on at its normal pace, so "Monday"
// is never "tomorrow" and no midnight is crossed (round 3, item 1: it failed on a Sunday). No fixed sleeps (2026-12-07).
const clock = fixedClock(), clockNow = clock.now;

/** A stand-in for Anthropic's messages API, streamed: the newest words choose the reply (text, tool calls, or both). */
async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? '');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nomodel-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const bin = path.join(home, 'bin'), opened = path.join(tmp, 'opened.txt'); fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${opened}'\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
const memFile = P.memoryFile;
const C = (id, text, more = {}) => ({ id, text, due: null, createdAt: clockNow() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...more });
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [C('c_p1', 'Poster'), C('c_p2', 'Poster', { private: true }), C('c_bud', 'Budget review')] }));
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
const shown = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
const keeps = (from) => page(from).filter((m) => m.kind === 'keep').map((m) => m.on);
const log = activityLog(P.records);
const mem = () => JSON.parse(fs.readFileSync(memFile, 'utf8'));
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const done = (t, n) => count(t, / request_done \{/g) >= n;
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  await new Promise((r) => setTimeout(r, 300)); // words sent within a quarter second of a question are not its answer (BROKEN M68)
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();
  const sir = '(?:, sir)?';
  const memory = fileOf(() => fs.readFileSync(memFile, 'utf8'), 'memory.json');
  const item = async (text, ok = () => true, what = text) => (await memory.json((j) => j.commitments.some((c) => c.text === text && ok(c)), what)).commitments.find((c) => c.text === text);

  // ---- a reminder read whole: made by code, no request
  let from = await typed('Remind me in 20 minutes to call Anna.');
  await waitFor(() => said(from).length > 0, 8000, 'code\'s line');
  assert.match(said(from)[0], new RegExp(`^I'll remind you to call Anna (?:tomorrow )?at \\d\\d:\\d\\d${sir}\\.$`), said(from).join(' | '));
  { const anna = await item('call Anna', (c) => c.kind === 'reminder', 'the reminder saved'); assert.ok(Math.abs(anna.due - (clockNow() + 20 * 60_000)) < 3 * 60_000, 'in 20 minutes'); }
  await log.has(/ code_did \{"tool":"remember_commitment","by":"code","ok":true,"args":\{"due":"[\d:T-]+","kind":"reminder"\}\}/);
  assert.equal(anthropic.bodies.length, 0, 'no request');

  // ---- a to-do read whole, then "it": the one code just made
  from = await typed('Add a to-do: buy milk by Friday.');
  await waitFor(() => said(from).length > 0, 8000, 'code\'s line');
  assert.match(said(from)[0], /^Saved "Buy milk", due (?:on )?Friday/, said(from).join(' | '));
  await item('Buy milk', (c) => new Date(c.due).getDay() === 5, 'due on Friday');
  // the owner, 2026-12-26: a day only stated is shown for a yes, "it" too; still no request
  from = await typed('It\'s due on Monday.');
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && !m.bar), 8000, 'the yes');
  { const yes = page(from).find((m) => m.kind === 'ask' && !m.bar);
    assert.match(yes.placeholder.split('\n')[0], /^Make "Buy milk" due (?:on )?Monday/);
    await item('Buy milk', (c) => new Date(c.due).getDay() === 5, 'still due on Friday'); tell({ type: 'answer', id: yes.id, text: 'yes' }); }
  await waitFor(() => said(from).length > 0, 8000, 'code\'s line');
  assert.match(said(from)[0], /^"Buy milk" is now due (?:on )?Monday/, said(from).join(' | '));
  await item('Buy milk', (c) => new Date(c.due).getDay() === 1, 'due on Monday');
  await log.has(/ which_by_code \{"action":"due","how":"it","asked":false\}/);
  assert.equal(anthropic.bodies.length, 0, 'no request');

  // ---- an app named whole: opened by code
  from = await typed('Open Zotero.');
  await waitFor(() => fs.existsSync(opened) && /Zotero/.test(fs.readFileSync(opened, 'utf8')), 8000, 'opened');
  assert.equal(anthropic.bodies.length, 0, 'no request');
  await log.settled();

  // ---- a title two to-dos share: asked with buttons, no title spoken; the pick changes that one only
  from = await typed('Make the poster due on Friday.');
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && /^Which one/.test(m.placeholder ?? '')), 8000, 'which one');
  let q = page(from).find((m) => m.kind === 'ask' && /^Which one/.test(m.placeholder ?? ''));
  assert.deepEqual(q.choices, ['Poster', 'A private to-do', 'Never mind']);
  assert.ok(!/poster/i.test(q.spoken ?? q.placeholder.split('\n')[0]), 'no title in the question');
  tell({ type: 'answer', id: q.id, text: 'second' });
  await waitFor(() => mem().commitments.find((c) => c.id === 'c_p2').due != null, 8000, 'the private one is due');
  assert.equal(new Date(mem().commitments.find((c) => c.id === 'c_p2').due).getDay(), 5);
  assert.equal(mem().commitments.find((c) => c.id === 'c_p1').due, null, 'the other is unchanged');
  await log.has(/ which_by_code \{"action":"due","how":"title","asked":true\}/);
  await log.has(/ which_answer \{"by":"pick"\}/);
  assert.equal(anthropic.bodies.length, 0, 'no request');
  await log.settled();

  // ---- typed while it asks, not an answer: dropped, and the words are a request
  from = await typed('Take the poster off my calendar.');
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && /^Which one/.test(m.placeholder ?? '')), 8000, 'which one');
  await typed('What is the capital of Peru?');
  await waitFor(() => anthropic.bodies.length === 1, 10_000, 'the request');
  await log.has(/ piece_dropped \{\}/);
  { const j = JSON.parse(anthropic.bodies.at(-1)), m = j.messages.filter((x) => x.role === 'user').at(-1), t = typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? '').join(' ');
    assert.match(t, /What is the capital of Peru\?/); assert.doesNotMatch(t, /poster/i); }

  assert.doesNotMatch(await log.settled(), /Anna|milk|poster|Zotero|Peru/i, 'no words in the log');
  await fileOf(() => fs.readFileSync(path.join(dir, 'state.json'), 'utf8'), 'state.json').json((j) => j.toolUse?.remember_commitment?.code === 2 && j.toolUse?.update_commitment?.code === 2 && j.toolUse?.open?.code === 1, 'the tools\' use counted');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  clock.done();
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('requests that need no model, on Claude\'s route, the sidecar run: passed');
