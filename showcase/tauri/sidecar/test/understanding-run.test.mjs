// The owner's second queue, item 5 (39a, queue item 10's plan): understanding what he means, with the real sidecar
// signed in to a stand-in Anthropic on this Mac; the shell and the page played by this test. Run: npm run test:all
// (about a minute). Clock-driven settings are off (LESSONS.md). No real model request is made.
//   - A wording the table takes by meaning ("could I see mission control"): Mission Control opens, no request.
//   - Said, misheard ("bring me should control"), with the recogniser's alternative "bring me mission control": opens,
//     no request; the alternatives are nowhere in the log.
//   - Not sure ("make mission control go away"): the model's close_mission_control closes it, one call; then the
//     question "Shall I take … from now on?"; yes: learned. The same sentence again: no request. Forget in Mission
//     Control (after its confirmation): a request again, and the question isn't asked again (30 days).
//   - whats_waiting: code gives "Nothing is waiting."; the question; no: nothing kept, only a key.
//   - Two tools in one call: nothing is learned. A claim the app alone can make, with no tool: replaced.
//   - open naming Mission Control (turn 3, the owner, 2026-12-03): Ladoa's own window opens, never macOS's (a stand-in
//     `open` records anything it is asked).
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

async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? ''), last = j.messages?.at(-1);
    const parts = Array.isArray(last?.content) ? last.content : [{ type: 'text', text: String(last?.content ?? '') }];
    const said = parts.filter((p) => p.type === 'text').map((p) => p.text).at(-1) ?? '';
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (parts.some((p) => p.type === 'tool_result')) return { text: 'Done.' };
    if (/make mission control go away/.test(said)) return { tools: [['close_mission_control', {}]] };
    if (/is there stuff for me/.test(said)) return { tools: [['whats_waiting', {}]] };
    if (/shut that window then show my list/.test(said)) return { tools: [['close_mission_control', {}], ['show_list', {}]] };
    if (/anything for me then/.test(said)) return { text: 'Nothing is waiting, sir.' };
    if (/put the mission control thing in front of me/.test(said)) return { tools: [['open', { target: 'Mission Control' }]] };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'understanding-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const bin = path.join(home, 'bin'), opened = path.join(tmp, 'opened.txt'); fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${opened}'\n`, { mode: 0o755 });
const env = { HOME: home, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state, sideDir = P.records;
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(P.piRecords, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { testAuth } from './test/settingsfiles.mjs';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await testAuth().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.talkKeys = false; d.briefings = {}; // clock-driven, off (LESSONS.md)
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false;
  d.limits.ownQuestionGapSeconds = 0; // round 3, item 1: the learning question right after start-up and after another (the gap is flow.test.mjs's)
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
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
const shell = (from, type) => out.slice(from).filter((o) => o.type === type);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const shown = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
const asks = (from) => page(from).filter((m) => m.kind === 'ask' && !m.bar);
const activity = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const waitFor = (ok, ms, what) => activity.waitFor(ok, ms, what);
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
  await started(activity, tell); beat(); timer = setInterval(beat, 1000);
  await activity.settled();

  // ---- by meaning: the table takes it, no request
  let from = await typed('could I see mission control');
  await waitFor(() => shell(from, 'mission_show').length === 1, 5000, 'Mission Control opened');
  await activity.has(/ meaning \{"action":"missionOpen","by":"exact"\}/);
  assert.equal(anthropic.bodies.length, 0, 'no request');

  // ---- said and misheard, with the recogniser's alternative: no request; the alternatives logged nowhere
  from = out.length;
  tell({ type: 'voice', text: 'bring me should control', alts: ['bring me mission control', 42], ms: 300, via: 'recognizer' });
  await waitFor(() => shell(from, 'mission_show').length === 1, 5000, 'opened from the alternative');
  await activity.has(/ meaning \{"action":"missionOpen","by":"alternative"\}/);
  assert.equal(anthropic.bodies.length, 0, 'no request');

  // ---- not sure: the model's tool closes it in one call; the question; yes: learned
  from = await typed('make mission control go away');
  await waitFor(() => shell(from, 'mission_hide').length === 1, 10_000, 'closed by the tool');
  assert.equal(anthropic.bodies.length, 1, 'one call: the tool ends the request');
  assert.ok(JSON.parse(anthropic.bodies[0]).tools.some((t) => t.name === 'close_mission_control'), 'the model has the tool');
  await waitFor(() => asks(from).some((m) => /Shall I take "make mission control go away" as "close Mission Control" from now on\?/.test(m.placeholder ?? '')), 10_000, 'the question');
  let q = asks(from).find((m) => /Shall I take/.test(m.placeholder ?? ''));
  tell({ type: 'answer', id: q.id, text: 'yes' });
  await waitFor(() => (state().wordings ?? []).length === 1, 5000, 'learned');
  assert.deepEqual(state().wordings[0].words, ['make', 'mission', 'control', 'go', 'away']);
  assert.equal(state().wordings[0].action, 'missionClose');
  await activity.has(/ wording_learned \{"action":"missionClose"\}/);

  // ---- the same sentence again: by the learned wording, no request
  from = await typed('Jarvis, make mission control go away');
  await waitFor(() => shell(from, 'mission_hide').length === 1, 5000, 'closed by the learned wording');
  assert.equal(anthropic.bodies.length, 1, 'no request');
  await activity.has(/ meaning \{"action":"missionClose","by":"learned"\}/); await activity.has(/ wording_used \{"action":"missionClose"\}/);
  assert.equal(state().wordings[0].used, 1);

  // ---- Mission Control: listed with Forget; Forget after the confirmation
  from = out.length;
  tell({ type: 'mission_open', page: 'settings', tab: 'keys' }); // round 3, item 5: Settings → Keys and wordings
  await waitFor(() => shell(from, 'mission').some((m) => JSON.stringify(m).includes('Your wordings · 1')), 5000, 'the list');
  const pg = JSON.stringify(shell(from, 'mission').at(-1));
  assert.ok(pg.includes('\\"make mission control go away\\"') && pg.includes('wording_forget'));
  const id = state().wordings[0].id;
  tell({ type: 'mission_act', act: 'wording_forget', id, confirmed: false }); await activity.settled();
  assert.equal(state().wordings.length, 1, 'not without the confirmation');
  tell({ type: 'mission_act', act: 'wording_forget', id, confirmed: true });
  await waitFor(() => (state().wordings ?? []).length === 0, 5000, 'forgotten');
  await activity.has(/ wording_forgotten \{"action":"missionClose"\}/);
  assert.equal(anthropic.bodies.length, 1, 'Mission Control made no request (guarantee 11)');

  // ---- forgotten: a request again; the question isn't asked again within 30 days
  from = await typed('make mission control go away');
  await waitFor(() => shell(from, 'mission_hide').length === 1, 10_000, 'closed by the tool again');
  assert.equal(anthropic.bodies.length, 2);
  await activity.settled();
  assert.ok(!asks(from).some((m) => /Shall I take/.test(m.placeholder ?? '')), 'not asked again');

  // ---- whats_waiting: code's answer, then the question; no: nothing kept but a key
  from = await typed('is there stuff for me');
  await waitFor(() => said(from).includes('Nothing is waiting.'), 10_000, 'code\'s answer');
  assert.equal(anthropic.bodies.length, 3, 'one call');
  assert.doesNotMatch(anthropic.bodies[2].split('"tool_result"')[1] ?? '', /Nothing is waiting/, 'nothing of the queue reaches the model');
  await waitFor(() => asks(from).some((m) => /Shall I take "is there stuff for me" as "anything waiting\?"/.test(m.placeholder ?? '')), 10_000, 'the question');
  q = asks(from).find((m) => /Shall I take/.test(m.placeholder ?? ''));
  tell({ type: 'answer', id: q.id, text: null });
  await waitFor((t) => / wording_asked \{"action":"waiting","yes":false\}/.test(t), 5000, 'no');
  assert.equal((state().wordings ?? []).length, 0);
  assert.equal(Object.keys(state().wordingsAsked).length, 2, 'two keys');
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'), /stuff/, 'his words aren\'t kept');

  // ---- two tools in one call: nothing learned
  from = await typed('shut that window then show my list');
  await waitFor(() => shell(from, 'mission_hide').length === 1, 10_000, 'closed');
  await activity.settled();
  assert.ok(!asks(from).some((m) => /Shall I take/.test(m.placeholder ?? '')), 'not asked');

  // ---- a claim only the app can make, with no tool: replaced
  const n = anthropic.bodies.length;
  from = await typed('anything for me then');
  await waitFor((t) => anthropic.bodies.length === n + 1 && / request_done /.test(t.split('\n').slice(-6).join('\n')), 10_000, 'the reply');
  await waitFor(() => /I can't see what is waiting from here\./.test(shown(from)), 5000, 'replaced');
  assert.doesNotMatch(shown(from), /Nothing is waiting/);

  // ---- open naming Mission Control: Ladoa's own window, the open command never run
  from = await typed('put the mission control thing in front of me');
  await waitFor(() => shell(from, 'mission_show').length === 1, 10_000, 'Ladoa\'s Mission Control');
  await activity.settled();
  assert.ok(!fs.existsSync(opened), 'macOS\'s Mission Control was never opened');

  const log = await activity.settled();
  for (const w of ['should control', 'stuff', 'go away', 'bring me mission control']) assert.ok(!log.includes(w), `not in the log: ${w}`);
  // round 2, item 2: the catalogue's use counts in state.json: the actions code answered, the tools the model called;
  // row names, numbers and today's date only
  { const use = state().toolUse, today = new Date(clock.now()).toLocaleDateString('en-CA');
    assert.ok(use.open_mission_control.code >= 1 && use.close_mission_control.code >= 1, `answered by code (${JSON.stringify(use)})`);
    assert.ok(use.close_mission_control.model >= 1 && use.whats_waiting.model >= 1, `called by the model (${JSON.stringify(use)})`);
    for (const [k, v] of Object.entries(use)) { assert.match(k, /^[a-z_]+$/); assert.deepEqual(Object.keys(v).sort(), ['code', 'last', 'model']); assert.equal(v.last, today); }
    assert.doesNotMatch(JSON.stringify(use), /stuff|go away|thing in front|window then| /i, 'no words'); }
  console.log('understanding what he means, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
