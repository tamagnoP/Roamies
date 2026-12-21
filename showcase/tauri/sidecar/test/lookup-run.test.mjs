// Round 2, item 3 (the catalogue plan's step 4): Claude's core set and the look-up, with the real sidecar signed in to a
// stand-in Anthropic on this Mac; the shell and the page played by this test. Run: npm run test:all.
//   - The tools sent are tools.core and the look-up (more_tools, use_tool), the same for every call; draw isn't among them.
//   - A rare tool: more_tools, then use_tool; logged, shown and counted (toolUse, toolDays) as the tool itself.
//   - Wrong arguments get the tool's own check and nothing runs; a core tool is never run through use_tool.
//   - tools.core changed mid-conversation: the conversation keeps its list; the next fresh one takes the new one.
//   - A to-do's exact title where its id is expected (the owner's 2b): taken when one open to-do has it; two with it,
//     or a private one on Claude's route: the tool's own error, as before.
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
/** A stand-in for Anthropic's messages API, streamed: the newest words, or the newest tool result, choose the reply. */
async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? ''), last = j.messages?.at(-1);
    const parts = Array.isArray(last?.content) ? last.content : [{ type: 'text', text: String(last?.content ?? '') }];
    const said = parts.filter((p) => p.type === 'text').map((p) => p.text).at(-1) ?? '';
    const result = parts.filter((p) => p.type === 'tool_result').map((p) => (Array.isArray(p.content) ? p.content.map((c) => c.text ?? '').join('') : String(p.content ?? ''))).join('\n');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (/^show_pending: /.test(result)) return { tools: [['use_tool', { name: 'show_pending', args: {} }]] };
    if (/^set_priority: /.test(result)) return { tools: [['use_tool', { name: 'set_priority', args: { id: 'c_grant' } }]] };
    if (/Invalid arguments for tool `set_priority`/.test(result)) return { text: 'That didn\'t work.' };
    if (parts.some((p) => p.type === 'tool_result')) return { text: 'There it is.' };
    if (/questions are pending/.test(said)) return { tools: [['more_tools', { name: 'show_pending' }]] };
    if (/grant urgent/.test(said)) return { tools: [['more_tools', { name: 'set_priority' }]] };
    if (/done by title/.test(said)) return { tools: [['update_commitment', { id: 'the grant report', status: 'done' }]] };
    if (/lab order done/.test(said)) return { tools: [['update_commitment', { id: 'Lab order', status: 'done' }]] };
    if (/dentist done/.test(said)) return { tools: [['update_commitment', { id: 'Dentist', status: 'done' }]] };
    if (/draw it directly/.test(said)) return { tools: [['use_tool', { name: 'open', args: { target: 'Safari' } }]] };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lookup-run-')));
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
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({}));
const memFile = P.memoryFile;
fs.writeFileSync(memFile, JSON.stringify({ version: 1, facts: [], commitments: [{ id: 'c_grant', text: 'Grant report', due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment' },
  ...[['c_lab1', 'Lab order'], ['c_lab2', 'Lab order'], ['c_dent', 'Dentist', true]].map(([id, text, priv]) => ({ id, text, due: null, createdAt: clock.now() - 3600_000, status: 'open', remindedAt: null, kind: 'commitment', ...(priv ? { private: true } : {}) }))] }));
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
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
const toolsOf = (raw) => (JSON.parse(raw).tools ?? []).map((t) => t.name ?? t.type);
const descOf = (raw, name) => (JSON.parse(raw).tools ?? []).find((t) => t.name === name)?.description ?? '';
const CORE = ['take_screenshot', 'read_window', 'open', 'show_day', 'list_commitments', 'remember_commitment', 'update_commitment', 'schedule_block', 'unschedule_block', 'move_block', 'show_list', 'write_note', 'search_notes', 'read_note', 'read_file', 'find_files', 'ask_pi', 'stop_pi', 'open_mission_control', 'close_mission_control', 'stand_down', 'review_day', 'whats_waiting', 'what_left', 'self_check', 'give_briefing', 'what_carried_over']; // round 4, E5: the last two
try {
  await started(log, tell); beat(); timer = setInterval(beat, 1000);
  await log.settled();

  // ---- a rare tool: looked up, then run through use_tool, shown, logged and counted as itself
  let from = await typed('which questions are pending');
  await waitFor((t) => done(t, 1), 20_000, 'the request');
  assert.equal(anthropic.bodies.length, 2, 'the look-up, then the tool, whose line is worded by code (onecall.mjs sees show_pending)');
  await log.has(/ one_call \{"tool":"show_pending","ended":true\}/);
  const first = toolsOf(anthropic.bodies[0]);
  assert.deepEqual(first.filter((n) => !/^web_search/.test(n)).sort(), [...CORE, 'more_tools', 'use_tool'].sort(), 'the core set and the look-up');
  assert.ok(first.some((n) => /^web_search/.test(n)), 'web search, in the core set');
  assert.ok(!first.includes('draw') && !first.includes('show_pending'));
  assert.match(descOf(anthropic.bodies[0], 'more_tools'), /draw \(draws a card or a diagram on the screen\)/);
  for (const b of anthropic.bodies) assert.deepEqual(toolsOf(b), first, 'the same list for every call');
  await log.has(/ tool \{"turn":\d+,"id":"[^"]+","name":"more_tools",/);
  await log.has(/ tool \{"turn":\d+,"id":"[^"]+","name":"show_pending",/);
  await log.has(/ tool_done \{"turn":\d+,"id":"[^"]+","name":"show_pending",/);
  assert.doesNotMatch(await log.settled(), /"name":"use_tool"/, 'never logged as use_tool');
  { const st = state(), day = new Date(clock.now()).toLocaleDateString('en-CA');
    assert.equal(st.toolUse.show_pending.model, 1); assert.equal(st.toolUse.more_tools.model, 1); assert.equal(st.toolUse.use_tool, undefined, 'counted as its tool');
    assert.deepEqual(st.toolDays[day], { calls: 2, tools: { more_tools: 1, show_pending: 1 } }); assert.equal(st.toolSince, day); }
  // The conversation is saved as a .tmp, then renamed: wait for `n` finished files and no .tmp before reading the newest.
  const sessionFile = async (n) => {
    const d = P.conversations, done = () => fs.readdirSync(d).filter((x) => /^\d{8}-\d{6}-[a-z0-9]{6}\.json$/.test(x)).sort();
    await waitUntil(() => done().length === n && !fs.readdirSync(d).some((x) => x.endsWith('.tmp')), 10_000, `${n} saved conversation(s), none half-written`);
    return JSON.parse(fs.readFileSync(path.join(d, done().at(-1)), 'utf8'));
  };
  assert.deepEqual((await sessionFile(1)).core, [...CORE, 'web_search'], 'the conversation keeps its core set');

  // ---- wrong arguments: the tool's own check, nothing run; a core tool is never run through it
  let n = anthropic.bodies.length;
  from = await typed('make the grant urgent');
  await waitFor((t) => done(t, 2), 20_000, 'the request');
  await log.has(/ tool_error \{"turn":\d+,"id":"[^"]+","name":"set_priority",/);
  assert.match(anthropic.bodies.at(-1), /Invalid arguments for tool `set_priority`/);
  assert.equal(JSON.parse(fs.readFileSync(memFile, 'utf8')).commitments.find((c) => c.id === 'c_grant').urgent, undefined, 'nothing changed');
  from = await typed('draw it directly');
  await waitFor((t) => done(t, 3), 20_000, 'the request');
  assert.match(anthropic.bodies.at(-1), /isn't a tool more_tools gives/);
  assert.ok(!fs.existsSync(path.join(home, 'opened')), 'open never ran');

  // ---- tools.core changed: the conversation keeps its list; the next fresh one takes the new
  const d = readSettings(home); d.tools = { core: [...CORE, 'draw'] }; writeSettings(home, d);
  n = anthropic.bodies.length;
  from = await typed('anything new');
  await waitFor((t) => done(t, 4), 20_000, 'the request');
  assert.deepEqual(toolsOf(anthropic.bodies.at(-1)), first, 'unchanged during the conversation');
  tell({ type: 'menu', id: 'new' }); await log.settled();
  from = await typed('anything new');
  await waitFor((t) => done(t, 5), 20_000, 'the request');
  const now = toolsOf(anthropic.bodies.at(-1));
  assert.ok(now.includes('draw') && !now.some((x) => /^web_search/.test(x)), 'the new core set: draw sent, web search off (not in it)');
  assert.doesNotMatch(descOf(anthropic.bodies.at(-1), 'more_tools'), /draw \(/);
  assert.deepEqual((await sessionFile(2)).core, [...CORE, 'draw']);
  // what was sent, on the Tools page
  tell({ type: 'mission_open', page: 'systems', tab: 'tools' }); await log.settled(); // round 3, item 5: Systems → Tools
  const tp = out.filter((o) => o.type === 'mission' && o.msg?.kind === 'page' && o.msg.page?.tab === 'tools').at(-1)?.msg.page;
  assert.match(tp.columns.flat().find((b) => b.title === 'What is sent').rows[0].v, /^30 tools, about [\d,]+ tokens$/); // round 4, E5: two more
  assert.match(tp.columns.flat().find((b) => b.title === 'What is sent').rows[1].v, /^21 tools, about [\d,]+ tokens$/); // through the look-up: the core set stays as it was (round 4, E6b: change_task and add_to_project are two more rare ones)
  // ---- a title where an id is expected (the owner's 2b): one open to-do with it, taken; two, or a private one, not
  const mem = () => JSON.parse(fs.readFileSync(memFile, 'utf8')).commitments;
  from = await typed('mark it done by title');
  await waitFor((t) => done(t, 6), 20_000, 'the request');
  await log.has(/ todo_by_title \{"tool":"update_commitment","count":1\}/, 'the title taken as its id');
  assert.equal(mem().find((c) => c.id === 'c_grant').status, 'done', '"the grant report" was Grant report');
  from = await typed('lab order done');
  await waitFor((t) => done(t, 7), 20_000, 'the request');
  await log.has(/ tool_error \{"turn":\d+,"id":"[^"]+","name":"update_commitment",/);
  assert.match(anthropic.bodies.at(-1), /No commitment with id Lab order/, 'two have it: the tool\'s own error, as before');
  assert.deepEqual(mem().filter((c) => c.text === 'Lab order').map((c) => c.status), ['open', 'open']);
  from = await typed('dentist done');
  await waitFor((t) => done(t, 8), 20_000, 'the request');
  assert.match(anthropic.bodies.at(-1), /No commitment with id Dentist/, 'a private to-do isn\'t matched on Claude\'s route');
  assert.equal(mem().find((c) => c.id === 'c_dent').status, 'open');
  assert.equal(count(await log.settled(), / todo_by_title /g), 1);
  assert.doesNotMatch(await log.settled(), /questions are|grant urgent|anything new|draw it|grant report|lab order|dentist/i, 'no words in the log');
  console.log('the core set and the look-up, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
