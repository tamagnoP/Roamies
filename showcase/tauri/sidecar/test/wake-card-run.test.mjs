// The owner, 2026-11-28 20:17, items 2 and 4, with the real sidecar signed in to a stand-in Anthropic on this Mac; the
// shell and the page played by this test. Run: npm run test:all. Clock-driven settings are off or far away (LESSONS.md).
//   - A reply that ends with a question keeps its card on screen (keep: true); one that doesn't, doesn't. The next
//     words release it (keep: false). "never mind" typed then drops it: the exchange ends, nothing goes to the model.
//     "never mind" with no card kept goes on as before (to the model).
//   - "Jarvis, wake up" while stood down: stand down ends, what was held is given (its summary said), and no request.
//     "Jarvis, are you there?" typed when not stood down: the app's short line, and no request.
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

/** A stand-in for Anthropic's messages API, streamed: the newest message's words choose the reply. */
async function standIn() {
  const bodies = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      let j = {}; try { j = JSON.parse(raw); } catch { /* not JSON */ }
      const sys = JSON.stringify(j.system ?? '');
      const last = JSON.stringify(j.messages?.at(-1)?.content ?? '');
      const side = /pick out what to remember|You compress the older part/.test(sys);
      if (!side) bodies.push(last);
      const text = /pick out what to remember/.test(sys) ? '{"facts": []}' : /You compress the older part/.test(sys) ? '{"summary": "A short talk.", "facts": []}'
        : /what should I book/.test(last) ? 'You have three open to-dos. Which would you like booked?' : 'Done.';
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'wake-card-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn();
const dir = path.join(home, 'Documents', 'roamies-pi');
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
fs.writeFileSync(path.join(home, '.gg', 'sidekick', 'memory.json'), JSON.stringify({ version: 1, facts: [], commitments: [] }));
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
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const keeps = (from) => page(from).filter((m) => m.kind === 'keep').map((m) => m.on);
const logText = () => { const d = path.join(home, '.gg', 'sidekick', 'logs'); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join('') : ''; };
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = async (ok, ms, what) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await sleep(100); assert.ok(ok(), `${what} (the log: ${logText().trim().split('\n').slice(-12).map((l) => l.split(' ').slice(1, 3).join(' ').slice(0, 160)).join(' | ')})`); };
const done = (n) => (logText().match(/ request_done \{/g) ?? []).length >= n;
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); beat(); timer = setInterval(beat, 1000);
  await sleep(1500);

  // ---- item 2: a reply that asks keeps its card; the next words release it
  let from = await typed('what should I book today');
  await waitFor(() => done(1), 20_000, 'the reply');
  await waitFor(() => keeps(from).length === 1, 3000, 'kept');
  assert.deepEqual(keeps(from), [true], 'a reply ending with a question keeps its card');
  from = await typed('never mind');
  await waitFor(() => / exchange_end \{"by":"dropped"\}/.test(logText()), 4000, 'dropped');
  assert.deepEqual(keeps(from), [false], 'released');
  await sleep(1500);
  assert.equal(anthropic.bodies.length, 1, '"never mind" went to no model');
  assert.deepEqual(said(from), [], 'nothing said');

  from = await typed('add milk to the list');
  await waitFor(() => done(2), 20_000, 'a reply with no question');
  await sleep(800);
  assert.deepEqual(keeps(from), [], 'no question: nothing kept, nothing to release');
  from = await typed('what should I book today');
  await waitFor(() => done(3), 20_000, 'asked again');
  await waitFor(() => keeps(from).length === 1, 3000, 'kept again');
  from = await typed('add bread to the list');
  await waitFor(() => done(4), 20_000, 'something else');
  assert.deepEqual(keeps(from), [false], 'asking something else releases it');
  assert.equal(anthropic.bodies.length, 4, 'and goes to the model');
  from = await typed('never mind');
  await waitFor(() => done(5), 20_000, '"never mind" with no card kept goes on as before');
  assert.equal(anthropic.bodies.length, 5);

  // ---- item 4: "Jarvis, are you there?" typed, not stood down: the app's line, no request
  from = await typed('Jarvis, are you there?');
  await waitFor(() => said(from).some((t) => /^I'm here(, sir)?\.$/.test(t)), 4000, 'the short line');
  assert.match(logText(), / wake \{"stood":false\}\n/);
  // stood down, with a calendar line held that goes by: "Hey, Jarvis, wake up." said ends it and gives the summary
  tell({ type: 'stand_down', by: 'key' }); await sleep(800);
  assert.equal(state().standDown.on, true);
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ ...state(), calendar: { ...state().calendar, held: [{ text: 'A placed block, now over.', until: Date.now() + 1500 }] } }));
  await sleep(7000);
  from = out.length;
  tell({ type: 'voice_state', state: 'listening' }); tell({ type: 'voice_state', state: 'processing' });
  tell({ type: 'voice', text: 'Hey, Jarvis, wake up.' }); tell({ type: 'voice_state', state: 'idle' });
  await waitFor(() => / stand_down_end \{"by":"voice",/.test(logText()), 5000, 'it ends');
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === false), 'the look is back');
  assert.match(logText(), / wake \{"stood":true\}\n/);
  await waitFor(() => / stand_down_said /.test(logText()), 8000, 'the summary is given at once');
  assert.ok(said(from).some((t) => /^While I stood down: 1 calendar line went by, its block over\.$/.test(t)), `the summary (${said(from).join(' | ')})`);
  await sleep(1500);
  assert.equal(anthropic.bodies.length, 5, 'neither went to a model');
  assert.doesNotMatch(logText(), /wake up|are you there|never mind/i, 'no words in the log');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(800); try { side.kill('SIGKILL'); } catch { /* gone */ }
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('a card kept until answered, "never mind", and "wake up", the sidecar run: passed');
