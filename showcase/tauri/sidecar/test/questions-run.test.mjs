// The owner, 2026-11-28 21:26, with the real sidecar signed in to a stand-in Anthropic on this Mac; the shell and the
// page played by this test. Run: npm run test:all. Clock-driven settings are off or far away (LESSONS.md).
//   - Item 1: "tick off <title>, <a reason>" typed: done by code, no request, the app's line. "tick it off" with nothing
//     to point at goes to the model; right after a request whose tool made a to-do, it is that one, by code.
//   - Item 6: a courtesy question keeps no card; a bare "no" gets "Very good." and no request; "So" alone is dropped.
//   - The unbacked claims: "Standing down", "Bringing up Mission Control", "marked as done" with no tool: replaced by
//     the app's line, the claim never shown.
//   - BROKEN M28 and M29: "I'll remember" with nothing saved, to a remark, dropped; no to-do's code shown or said.
//   - The two tools: stand_down stands Ladoa down; open_mission_control tells the shell to show the window; either
//     ends the request, with no call after it.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog, count } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)

/** A stand-in for Anthropic's messages API, streamed: the newest words choose the reply (text, tool calls, or both). */
async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? ''), last = j.messages?.at(-1);
    const parts = Array.isArray(last?.content) ? last.content : [{ type: 'text', text: String(last?.content ?? '') }];
    const said = parts.filter((p) => p.type === 'text').map((p) => p.text).at(-1) ?? '';
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (parts.some((p) => p.type === 'tool_result')) return { text: 'Saved.' };
    if (/water the plants/.test(said)) return { tools: [['remember_commitment', { text: 'Water the plants', kind: 'commitment' }]] };
    if (/how are you/.test(said)) return { text: 'All well, thank you. Anything else?' };
    if (/be quiet for a while/.test(said)) return { text: 'Standing down. Call me when you need me.' };
    if (/control room please/.test(said)) return { text: 'Bringing up Mission Control now.' };
    if (/report as finished/.test(said)) return { text: 'The report is marked as done on your list.' };
    if (/plants looked happy/.test(said)) return { text: 'Lovely. I\'ll remember that the plants are happy.' }; // BROKEN M28
    if (/which code has the report/.test(said)) return { text: 'The id is in the outline: c9794d4. The report is open.' }; // BROKEN M29
    if (/order new kettles by friday/i.test(said)) return { text: 'Righto, that is on your list now.' }; // the owner, 2026-12-23 (item 2)
    if (/kettle needs descaling/i.test(said)) return { text: 'Sure, it is in hand.' };
    if (/book the kettle review/i.test(said)) return { text: 'Which day should it be?' };
    if (/take a break/.test(said)) return { text: 'Standing down.', tools: [['stand_down', {}]] };
    if (/open the control room/.test(said)) return { tools: [['open_mission_control', {}]] };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'questions-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', LADOA_VERSION: '0.0.0', LADOA_SP_PORT: '1' };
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
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [{ id: 'c_test1', text: 'Test number one', due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment' }] }));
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
const keeps = (from) => page(from).filter((m) => m.kind === 'keep').map((m) => m.on);
const log = activityLog(P.records);
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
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

  // ---- item 1: the done words by code; "it" with nothing to point at goes to the model
  let from = await typed('Jarvis, can you please tick off the test number one that we had scheduled for today? I will not be able to do it.');
  await waitFor(() => said(from).length > 0, 4000, 'the line');
  assert.match(said(from)[0], new RegExp(`^"Test number one" is done${sir}\\.$`), said(from).join(' | '));
  assert.equal(mem().commitments.find((c) => c.id === 'c_test1').status, 'done', 'marked done, not dropped');
  await log.has(/ done_by_code \{"how":"title","asked":false\}\n/);
  await log.settled(); assert.equal(anthropic.bodies.length, 0, 'no request');
  from = await typed('tick it off');
  await waitFor((t) => done(t, 1), 20_000, '"it" with nothing to point at: to the model');
  assert.equal(anthropic.bodies.length, 1);
  from = await typed('can you make me a to-do to water the plants'); // not the to-do frame: the model's (round 2, item 6: "add a to-do to …" is made by code)
  await waitFor((t) => done(t, 2), 20_000, 'a to-do made by a tool');
  // the owner's second queue, item 4: the model's call had that one tool, with a fixed-shape result: no second call
  assert.match(shown(from), /Saved: "Water the plants"(?:, sir)?\./, 'the line worded by code'); assert.equal(anthropic.bodies.length, 2, 'one call');
  const water = mem().commitments.find((c) => c.text === 'Water the plants');
  assert.ok(water && water.status === 'open');
  from = await typed('tick it off, please');
  await waitFor(() => said(from).length > 0, 4000, 'the line');
  assert.match(said(from)[0], new RegExp(`^"Water the plants" is done${sir}\\.$`), 'the one the last request\'s tool made');
  assert.equal(mem().commitments.find((c) => c.id === water.id).status, 'done');
  await log.settled(); assert.equal(anthropic.bodies.length, 2, 'one call for the to-do (the owner\'s second queue, item 4: the tool, and its line by code), none for "tick it off"');

  // ---- item 6: a courtesy question keeps no card; "no" alone and "So" alone go nowhere
  from = await typed('how are you');
  await waitFor((t) => done(t, 3), 20_000, 'a reply ending with a courtesy question');
  await log.settled();
  assert.deepEqual(keeps(from), [], 'no card kept for "Anything else?"');
  from = await typed('no');
  await waitFor(() => said(from).length > 0, 4000, 'the short line');
  assert.match(said(from)[0], new RegExp(`^Very good${sir}\\.$`));
  from = await typed('So');
  await waitFor((t) => / filler_dropped \{"by":"typed"\}/.test(t), 4000, 'hesitation dropped');
  await log.settled();
  assert.deepEqual(said(from), [], 'nothing said'); assert.equal(anthropic.bodies.length, 3, 'neither "no" nor "So" went to a model');

  // ---- the claims nothing backed: replaced by the app's line, never shown
  from = await typed('be quiet for a while');
  await waitFor((t) => done(t, 4), 20_000, 'a reply claiming to stand down');
  await waitFor(() => /stood down/.test(shown(from)), 3000, 'replaced');
  assert.doesNotMatch(shown(from), /Standing down/); assert.match(shown(from), /I haven't stood down: nothing was stopped\. Say "stand down" if you want that\./);
  assert.doesNotMatch(shown(from), /Call me when you need me\.|nothing was changed/, 'the owner, 2026-12-23 (item 2): a change asked and no tool ran: the reply gives way whole, to the claim\'s own line alone');
  assert.equal(state().standDown, undefined, 'and nothing stood down');
  from = await typed('the control room please');
  await waitFor((t) => done(t, 5), 20_000, 'a reply claiming Mission Control');
  await waitFor(() => /isn't open/.test(shown(from)), 3000, 'replaced');
  assert.doesNotMatch(shown(from), /Bringing up/); assert.ok(!out.slice(from).some((m) => m.type === 'mission_show'));
  from = await typed('mark the report as finished');
  await waitFor((t) => done(t, 6), 20_000, 'a reply claiming a change to the list');
  await waitFor(() => /I didn't do that, so nothing was changed\. Say it again\?/.test(shown(from)), 3000, 'replaced (the owner, 2026-12-23, item 4: his change line)');
  assert.doesNotMatch(shown(from), /marked as done/);
  assert.equal(count(await log.settled(), / claim_replaced \{"kind":"(?:stand|mission|todo)"\}/g), 3);
  // BROKEN M28 and M29 (the owner, 2026-12-22): "I'll remember" with nothing saved, to a remark, is dropped; no to-do's
  // code is shown or said
  from = await typed('the plants looked happy today');
  await waitFor((t) => done(t, 7), 20_000, 'a remark answered with a kept claim');
  await waitFor(() => /Lovely/.test(shown(from)), 3000, 'the rest of the reply');
  await log.settled();
  assert.match(shown(from), /^Lovely\.\s*$/, shown(from)); assert.equal(count(await log.settled(), / claim_replaced \{"kind":"noted"\}/g), 1);
  from = await typed('which code has the report');
  await waitFor((t) => done(t, 8), 20_000, 'a reply holding a code');
  await waitFor(() => /The report is open/.test(shown(from)), 3000, 'the rest of the reply');
  await log.settled();
  assert.doesNotMatch(`${shown(from)} ${said(from).join(' ')}`, /c9794d4/); assert.match(shown(from), /^The report is open\.\s*$/, shown(from));
  assert.equal(count(await log.settled(), / code_left_out \{\}/g), 1);

  // ---- the owner, 2026-12-23 (item 2): a change asked and no tool ran: the reply passes only as a question back or a
  // can't; else code's reading is shown for a yes, else his change line
  {
    const asks = (f) => page(f).filter((m) => m.kind === 'ask' && !m.bar), turned = / claim_replaced \{"kind":"turned"\}/g;
    const before = count(await log.settled(), turned); // "tick it off", answered "Noted." above, is one too
    from = await typed('I need to order new kettles by Friday, put it on my list.');
    await waitFor(() => asks(from).length > 0, 20_000, 'code\'s reading, shown for a yes');
    assert.equal(asks(from)[0].placeholder.split('\n')[0], 'Add the to-do "Order new kettles", due on Friday 27 November?');
    assert.doesNotMatch(shown(from), /on your list now/, 'the claim is never shown');
    tell({ type: 'answer', id: asks(from)[0].id, text: 'yes' });
    await waitFor(() => mem().commitments.some((c) => c.text === 'Order new kettles'), 8000, 'saved on the yes');
    await waitFor(() => /Saved "Order new kettles", due on Friday 27 November/.test(shown(from)), 8000, 'code\'s line');
    await log.settled();
    from = await typed('remember the kettle needs descaling sometime');
    await waitFor(() => /I didn't do that, so nothing was changed\. Say it again\?/.test(shown(from)), 20_000, 'no reading: his change line');
    assert.doesNotMatch(shown(from), /in hand/);
    await log.settled();
    from = await typed('book the kettle review');
    await waitFor(() => /Which day should it be\?/.test(shown(from)), 20_000, 'a question back passes');
    await log.settled();
    assert.equal(count(await log.settled(), turned) - before, 2, 'logged, by kind only');
  }

  // ---- the two tools: each does what its phrase does and ends the request, with no call after it
  let n = anthropic.bodies.length;
  from = await typed('open the control room');
  await waitFor(() => out.slice(from).some((m) => m.type === 'mission_show'), 8000, 'the shell is told to show Mission Control');
  await log.settled();
  assert.equal(anthropic.bodies.length, n + 1, 'one call: none after the tool');
  await log.has(/ mission_phrase \{"open":true,"by":"tool"\}\n/);
  n = anthropic.bodies.length;
  from = await typed('take a break');
  await waitFor(() => state().standDown?.on === true, 8000, 'stood down');
  await log.has(/ stand_down \{"by":"tool",/);
  await log.settled();
  assert.equal(anthropic.bodies.length, n + 1, 'one call: none after the tool');
  assert.ok(page(from).some((m) => m.kind === 'stand' && m.on === true && m.clear === true), 'the screen cleared, as for the phrase');
  from = await typed('Jarvis, wake up');
  await waitFor(() => state().standDown === undefined, 5000, 'it ends');
  assert.doesNotMatch(await log.settled(), /tick off|water the plants|control room|be quiet/i, 'no words in the log');
  // round 2 (the owner, 2026-12-03): the done words counted as code's uses of update_commitment; the two tools as the
  // model's, never as the phrase's too
  { const use = state().toolUse, day = new Date(clock.now()).toLocaleDateString('en-CA');
    assert.deepEqual(use.update_commitment, { model: 0, code: 2, last: day }, 'the done words, twice');
    assert.deepEqual([use.stand_down, use.open_mission_control], [{ model: 1, code: 0, last: day }, { model: 1, code: 0, last: day }], 'the tools, once each, by the model');
    assert.equal(use.remember_commitment.model, 1); assert.equal(use.wake.code, 1); }
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
console.log('done words by code, fewer questions, unbacked claims and the two tools, the sidecar run: passed');
