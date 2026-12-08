// The owner, 2026-12-05 (round 2's end-to-end pass): the day's handover starts with the first request of the day, whatever
// answers it, not only one that goes to a model. The real sidecar, signed in to a stand-in Anthropic, with a
// conversation from two days ago; the shell and the page played by this test. Run: npm run test:all. Clock-driven
// settings are off (LESSONS.md).
//   - "Remind me in 20 minutes to call Anna.", typed, is made by code with no request of its own, and the handover
//     starts with it: "One moment" shown, part two asked (one request), the new conversation started.
//   - The next request answered by code starts nothing more.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks } from './runclock.mjs';
import { placesIn, readSettings, runPlaces, writeSettings } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Not across 04:00, when the day turns (the old conversation is two days old either way).
{ const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m >= 235 && m < 242) await sleep((242 - m) * 60_000); }

async function standIn() {
  const bodies = [];
  const answer = (j) => {
    const sys = JSON.stringify(j.system ?? '');
    if (/pick out what to remember/.test(sys)) return { side: true, text: '{"facts": []}' };
    if (/You compress the older part/.test(sys)) return { side: true, text: '{"summary": "A short talk.", "facts": []}' };
    if (/end-of-day handover/.test(sys)) return { text: 'Decided:\n- The poster goes to print on Monday.\nLeft open:\n- (none)\nWorth remembering:\n- (none)' };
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

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'handover-code-run-')));
const tmp = path.join(home, 'tmp'); fs.mkdirSync(tmp);
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: tmp, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const anthropic = await standIn();
const P = runPlaces(home), dir = P.state, sideDir = P.records;
fs.mkdirSync(P.conversations, { recursive: true }); fs.mkdirSync(P.piRecords, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  import { newSession } from './store.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${anthropic.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.sandbox = false; d.briefings = {}; // clock-driven, off (LESSONS.md)
  d.selfCheck.on = false; d.layingOut.on = false; d.welcomeBack.on = false;
  writeSettings(os.homedir(), d);
  const s = newSession('anthropic', 'claude-haiku-5-5'), old = Date.now() - 2 * 864e5;
  s.startedAt = old; s.lastActiveAt = old;
  s.messages = [{ role: 'user', content: 'The poster goes to print on Monday.' }, { role: 'assistant', content: [{ type: 'text', text: 'Noted.' }] }];
  fs.writeFileSync(path.join(os.homedir(), '.gg', 'sidekick', 'sessions', s.id + '.json'), JSON.stringify(s));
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
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text);
const activity = activityLog(P.records);
const waitFor = (ok, ms, what) => activity.waitFor(ok, ms, what);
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
  await sleep(1000);
  assert.equal(anthropic.bodies.length, 0, 'nothing before his first request');

  // the first request of the day, answered by code: the handover starts with it
  let from = await typed('Remind me in 20 minutes to call Anna.');
  await activity.has(/ code_did \{"tool":"remember_commitment","by":"code","ok":true/, 'made by code', 10_000);
  await waitFor(() => /I'll remind you to call Anna/.test(said(from).join(' ')), 10_000, 'code\'s line');
  await activity.has(/ handover_soon \{"route":"claude"\}/, 'the handover started with it', 10_000);
  await activity.has(/ handover \{"model":/, 'part two written', 20_000);
  await waitFor(() => said(from).some((t) => /^One moment(?:, sir)?: I'm wrapping up/.test(t)), 5000, 'the one-moment line');
  assert.equal(anthropic.bodies.length, 1, 'one request: part two, none for the reminder');
  assert.match(JSON.parse(anthropic.bodies[0]).system?.[0]?.text ?? JSON.stringify(JSON.parse(anthropic.bodies[0]).system), /end-of-day handover/);
  await sleep(1500);

  // the next one by code: nothing more
  from = await typed('Remind me in 40 minutes to stretch.');
  await waitFor(() => /I'll remind you to stretch/.test(said(from).join(' ')), 10_000, 'code\'s line');
  await sleep(1500);
  assert.equal(anthropic.bodies.length, 1, 'no second handover');
  const log = await activity.settled();
  assert.equal(log.split('\n').filter((l) => / handover \{/.test(l)).length, 1);
  for (const w of ['Anna', 'stretch', 'poster']) assert.ok(!log.includes(w), `not in the log: ${w}`);
  console.log('the handover starts with the first request answered by code, the sidecar run: passed');
} finally {
  clearInterval(timer);
  side.stdin.end(); await sleep(500); try { side.kill('SIGKILL'); } catch { /* gone */ }
  anthropic.server.close();
  fs.rmSync(home, { recursive: true, force: true });
}
