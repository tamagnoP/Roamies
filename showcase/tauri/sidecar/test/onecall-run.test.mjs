// The owner's second queue, item 4 (his yes to Q22 and Q23, 2026-11-30), with the real sidecar signed in to a stand-in
// Anthropic on this Mac; the shell and the page played by this test. Run: npm run test:all (about two and a half
// minutes: the briefings are checked once a minute). Clock-driven settings are off or far away (LESSONS.md), but the
// two briefings, due all day here. No real model request is made.
//   - One call: the model's call has that one tool and its result has a fixed shape: the request ends after it, with
//     the line worded by code shown as the reply; the next request goes on from it (the tool's result is in the
//     conversation). Two tools in one call, a result the model must read, a private title in the result: two calls,
//     as before.
//   - The briefings worded by code ("briefingWords" "plain", the default): morning and evening shown and logged, no
//     request, no ledger line.
// The sidecar's clock is fixed (test/runclock.mjs): Wednesday 25 November 2026, 14:05, so the hour of the run can't
// matter; after the morning briefing the clock is moved on past the quiet queue's gap, and each wait for a timer is
// two of its periods and more (the owner, 2026-12-07: the evening briefing came late once on a busy Mac). No fixed
// sleeps.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { activityLog, fileOf, ledgerOf } from './runlog.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock();

async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? ''), last = j.messages?.at(-1);
    const parts = Array.isArray(last?.content) ? last.content : [{ type: 'text', text: String(last?.content ?? '') }];
    const said = parts.filter((p) => p.type === 'text').map((p) => p.text).at(-1) ?? '';
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (parts.some((p) => p.type === 'tool_result')) return { text: 'The model read it.' };
    if (/show my list and the matrix/.test(said)) return { tools: [['show_list', {}], ['plan_steps', { steps: ['list', 'matrix'] }]] };
    if (/show my list/.test(said)) return { text: 'Here it is.', tools: [['show_list', {}]] };
    if (/about the bank/.test(said)) return { tools: [['remember_commitment', { text: 'Call the bank', due: '2030-01-02T10:00', kind: 'reminder' }]] };
    if (/what is on my list/.test(said)) return { tools: [['list_commitments', {}]] };
    if (/the dentist is done/.test(said)) return { tools: [['update_commitment', { id: 'c_priv', status: 'done' }]] };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'onecall-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state, sideDir = P.records;
fs.mkdirSync(sideDir, { recursive: true }); fs.mkdirSync(P.piRecords, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.tools.core.push('plan_steps'); /* round 2, item 3: the stand-in calls them directly */ d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.talkKeys = false;
  d.briefings = { morning: '00:00', evening: '00:00' }; d.limits.morningBriefingWindowHours = 24;
  if (d.selfCheck) d.selfCheck.on = false; if (d.layingOut) d.layingOut.on = false; if (d.welcomeBack) d.welcomeBack.on = false;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
// pi's records: one hand-off yesterday, one today, both finished
const day = (plus) => clock.dayKey(clock.now(), plus);
for (const [plus, name] of [[-1, '_101500'], [0, '_000100']]) fs.writeFileSync(path.join(P.piRecords, `${day(plus)}${name}.jsonl`), `${JSON.stringify({ type: 'roamies_handoff', mode: 'read', prompt: 'Look at the data.' })}\n${JSON.stringify({ type: 'roamies_result', status: 'done' })}\n`);
const memFile = P.memoryFile;
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [
  { id: 'c_open', text: 'Grant slides', due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment' },
  { id: 'c_priv', text: 'Dentist appointment', due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', private: true },
] }));
fs.writeFileSync(P.appFile, JSON.stringify({ model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  // round 2, item 7: a change Claude chose is shown first for a yes; this test is about what follows it: yes
  if (m.type === 'ui' && m.msg?.kind === 'ask' && !m.msg.bar && /^(?:Book |Move the block for |Take the block for |Remind you to |Add the to-do |Mark |Make |Change )[^\n]*\?(?:\n|$)/.test(m.msg.placeholder ?? '')) setTimeout(() => tell({ type: 'answer', id: m.msg.id, text: 'yes' }), 100);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
});
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net: true });
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const shown = (from) => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').map((m) => m.e.text).join('');
const log = activityLog(P.records);
const ledger = ledgerOf(P.records);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const doneLines = (t) => t.split('\n').filter((l) => / request_done \{/.test(l)).map((l) => JSON.parse(l.slice(l.indexOf('{'))));
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
async function ask(text, n) { const from = await typed(text); await waitFor((t) => doneLines(t).length >= n, 20_000, `the reply to "${text}"`); await log.settled(); return from; }
let timer = null;
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- one tool, a fixed-shape result: one call, the line by code after the model's own words
  let from = await ask('show my list', 1);
  assert.equal(anthropic.bodies.length, 1, 'one call');
  assert.match(shown(from), /^Here it is\.\n\nYour list is on screen(?:, sir)?\.$/, shown(from));
  assert.deepEqual([doneLines(await log.settled())[0].calls, doneLines(await log.settled())[0].tools], [1, 1]);
  await log.has(/ one_call \{"tool":"show_list","ended":true\}/);
  await ledger.has((l) => l.kind === 'request', 'the request\'s ledger line');
  assert.equal((await ledger.settled()).filter((l) => l.kind === 'request').length, 1, 'one ledger line, as before');

  // ---- two tools in one call: the model reads the results (two calls)
  from = await ask('show my list and the matrix', 2);
  assert.equal(anthropic.bodies.length, 3, 'two calls');
  assert.match(shown(from), /The model read it\./);
  await log.has(/ one_call \{"tool":"show_list","ended":false\}/);

  // ---- a reminder saved: one call; the next request goes on from it, the result in the conversation
  from = await ask('remind me about the bank tomorrow at 10', 3); // "about": the model's (a reminder code reads whole makes no request: round 2, item 6)
  assert.equal(anthropic.bodies.length, 4, 'one call');
  assert.match(shown(from), /^Saved: "Call the bank", due .+\.$/, shown(from));
  from = await ask('what is on my list', 4);
  assert.equal(anthropic.bodies.length, 6, 'a result the model must read: two calls');
  const next = JSON.parse(anthropic.bodies[4]), flat = JSON.stringify(next.messages);
  assert.match(flat, /Saved as \w+, due [^"]*I'll remind them when it is due\./, 'the ended request\'s tool result is in the conversation');
  assert.match(flat, /what is on my list/);
  assert.ok(next.messages.some((m) => m.role === 'assistant' && JSON.stringify(m.content).includes('remember_commitment')), 'with its call');
  // the owner, 2026-12-02 (the end-to-end pass): the next request is told what ended the last one: the tool, its result
  // and the line code said; once, on his message; on this route nothing was interrupted
  const lastUser = (b) => { const m = JSON.parse(anthropic.bodies[b]).messages.filter((x) => x.role === 'user').at(-1); return typeof m.content === 'string' ? m.content : JSON.stringify(m.content); };
  assert.match(lastUser(1), /\(The app's note on your last request, not [^']+'s words: you called show_list, and its result was \\?"The list is on screen\.\\?"\. The app ended that request there, as it does after that one call, and told [^"\\]+ \\?"Your list is on screen(?:, sir)?\.\\?"\. It worked; nothing was stopped\.\)/, lastUser(1));
  assert.match(lastUser(4), /you called remember_commitment, and its result was \\?"Saved as \w+, due [^"\\]*I'll remind them when it is due\.\\?"[^)]*told [^"\\]+ \\?"Saved: \\?"Call the bank\\?", due /, lastUser(4));
  assert.doesNotMatch(lastUser(4), /Request interrupted/, 'nothing was interrupted on this route');
  assert.doesNotMatch(lastUser(3), /The app's note on your last request/, 'after a request the model finished: no note');

  // ---- a private to-do's id in the result (private when the tool started): never worded by code
  from = await ask('the dentist is done', 5);
  assert.equal(anthropic.bodies.length, 8, 'two calls');
  assert.doesNotMatch(lastUser(6), /The app's note on your last request/, 'told once');
  assert.doesNotMatch(shown(from), /Dentist/); await log.has(/ tool_done \{[^\n]*"name":"update_commitment"/); assert.doesNotMatch(await log.settled(), / one_call \{"tool":"update_commitment"/, 'not even weighed');
  await fileOf(() => fs.readFileSync(memFile, 'utf8'), 'memory.json').json((j) => j.commitments.find((c) => c.id === 'c_priv').status === 'done', 'the private to-do done');
  const bodiesBefore = anthropic.bodies.length, ledgerBefore = (await ledger.settled()).length;

  // ---- the briefings worded by code: no request, no ledger line
  from = out.length;
  await waitFor((t) => / briefing \{"kind":"morning","words":"plain"\}/.test(t), ticks(60), 'the morning briefing'); // the briefings' timer: every 60 s
  await waitFor(() => said(from).some((t) => /^Good morning/.test(t)), 5000, 'its line');
  const morning = said(from).find((t) => /^Good morning/.test(t));
  assert.match(morning, /to-do|open|list/); assert.match(morning, /Yesterday pi had 1 task: 1 finished\./);
  assert.doesNotMatch(morning, /Dentist/);
  await clock.jump(side, clock.now() + 61_000); // past the quiet queue's gap after a line (GAP_SECONDS)
  await waitFor((t) => / briefing \{"kind":"evening","words":"plain"\}/.test(t), ticks(60), 'the evening briefing');
  await waitFor(() => said(from).some((t) => /Pi was asked for 1 thing today: 1 finished\./.test(t)), 5000, 'its line');
  await log.settled();
  assert.equal(anthropic.bodies.length, bodiesBefore, 'no request'); assert.equal((await ledger.settled()).length, ledgerBefore, 'no ledger line');
  await fileOf(() => fs.readFileSync(path.join(dir, 'state.json'), 'utf8'), 'state.json').json((j) => j.briefings?.morning && j.briefings?.evening, 'both marked given');

  assert.doesNotMatch(await log.settled(), /the bank|Grant slides|Dentist|list is on screen/i, 'no words in the log');
  console.log('one call and the briefings worded by code, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  clock.done();
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
