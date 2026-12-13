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
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)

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
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(path.join(home, '.gg'), { recursive: true }); fs.mkdirSync(P.memory, { recursive: true }); fs.mkdirSync(P.state, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, facts: [], commitments: [] }));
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
const keeps = (from) => page(from).filter((m) => m.kind === 'keep').map((m) => m.on);
const log = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const done = (t, n) => (t.match(/ request_done \{/g) ?? []).length >= n;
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

  // ---- item 2: a reply that asks keeps its card; the next words release it
  let from = await typed('what should I book today');
  await waitFor((t) => done(t, 1), 20_000, 'the reply');
  await waitFor(() => keeps(from).length === 1, 3000, 'kept');
  assert.deepEqual(keeps(from), [true], 'a reply ending with a question keeps its card');
  from = await typed('never mind');
  await waitFor((t) => / exchange_end \{"by":"dropped"\}/.test(t), 4000, 'dropped');
  assert.deepEqual(keeps(from), [false], 'released');
  await log.settled();
  assert.equal(anthropic.bodies.length, 1, '"never mind" went to no model');
  assert.deepEqual(said(from), [], 'nothing said');

  from = await typed('tell me how the lab looked yesterday'); // round 4, E2: "add milk to the list" is code's own to-do now, with no model asked
  await waitFor((t) => done(t, 2), 20_000, 'a reply with no question');
  await log.settled();
  assert.deepEqual(keeps(from), [], 'no question: nothing kept, nothing to release');
  from = await typed('what should I book today');
  await waitFor((t) => done(t, 3), 20_000, 'asked again');
  await waitFor(() => keeps(from).length === 1, 3000, 'kept again');
  from = await typed('tell me how the lab looks today');
  await waitFor((t) => done(t, 4), 20_000, 'something else');
  assert.deepEqual(keeps(from), [false], 'asking something else releases it');
  assert.equal(anthropic.bodies.length, 4, 'and goes to the model');
  from = await typed('never mind');
  await waitFor((t) => done(t, 5), 20_000, '"never mind" with no card kept goes on as before');
  assert.equal(anthropic.bodies.length, 5);

  // ---- item 4: "Jarvis, are you there?" typed, not stood down: the app's line, no request
  from = await typed('Jarvis, are you there?');
  await waitFor(() => said(from).some((t) => /^I'm here(, sir)?\.$/.test(t)), 4000, 'the short line');
  await log.has(/ wake \{"stood":false\}\n/);
  // stood down, with a calendar line held that goes by: "Hey, Jarvis, wake up." said ends it and gives the summary
  tell({ type: 'stand_down', by: 'key' }); await log.settled();
  assert.equal(state().standDown.on, true);
  const heldUntil = clock.now() + 1500;
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ ...state(), calendar: { ...state().calendar, held: [{ text: 'A placed block, now over.', until: heldUntil }] } }));
  await waitFor((t) => / quiet_queued \{"kind":"calendarLine","why":"stood"\}/.test(t), ticks(5), 'the line waits, stood down');
  await clock.jump(side, heldUntil + 1000); // its block goes by
  from = out.length;
  tell({ type: 'voice_state', state: 'listening' }); tell({ type: 'voice_state', state: 'processing' });
  tell({ type: 'voice', text: 'Hey, Jarvis, wake up.' }); tell({ type: 'voice_state', state: 'idle' });
  await waitFor((t) => / stand_down_end \{"by":"voice",/.test(t), 5000, 'it ends');
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === false), 'the look is back');
  await log.has(/ wake \{"stood":true\}\n/);
  await waitFor((t) => / stand_down_said /.test(t), 8000, 'the summary is given at once');
  assert.ok(said(from).some((t) => /^While I stood down: 1 calendar line went by, its block over\.$/.test(t)), `the summary (${said(from).join(' | ')})`);
  await log.settled();
  assert.equal(anthropic.bodies.length, 5, 'neither went to a model');
  assert.doesNotMatch(await log.settled(), /wake up|are you there|never mind/i, 'no words in the log');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('a card kept until answered, "never mind", and "wake up", the sidecar run: passed');
