// Round 2 (the owner, 2026-12-03, answer 3 (c)): a Stop in the middle of a model call on the API route is counted in the
// ledger as an estimate (characters ÷ 4), marked so, and "what left the Mac today?" says how much of it is an estimate.
// The real sidecar in a throwaway home, the stand-in model (bench/fake-model.mjs) streaming a long answer. Run: npm run
// test:all. Nothing leaves the Mac.
//   - Stop while the answer streams: an estimated_usage line, and the request's ledger line with its estimate
//   - "What left the Mac today?" says the estimate
//   - a request that ends by itself has no estimate
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog } from './runlog.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = new Date(), left = (24 * 60 - (d.getHours() * 60 + d.getMinutes())) * 60_000 - d.getSeconds() * 1000; if (left < 4 * 60_000) await sleep(left + 30_000); }
{ const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m >= 3 * 60 + 55 && m < 4 * 60 + 5) await sleep((4 * 60 + 5 - m) * 60_000); } // away from the 04:00 day turn
process.env.REPLY_CHARS = '6000'; // about 15 s of streaming: time to stop it
const { startModel } = await import('../bench/fake-model.mjs');
const provider = []; const model = await startModel({ onRequest: (r) => provider.push(r) });
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-api-stop-run-')));
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
const dir = path.join(home, 'Documents', 'roamies-pi'), side_ = path.join(home, '.gg', 'sidekick');
fs.mkdirSync(side_, { recursive: true }); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.join(home, 'Documents', 'roamies-vault'), { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${model.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.briefings = {}; d.selfCheck.on = false; // clock-driven, off (LESSONS.md)
  fs.writeFileSync(path.join(os.homedir(), 'Documents', 'roamies-pi', 'settings.json'), JSON.stringify(d, null, 2));
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(path.join(side_, 'memory.json'), JSON.stringify({ version: 1, commitments: [], facts: [] }));
fs.writeFileSync(path.join(home, '.gg', 'sidekick.json'), JSON.stringify({ provider: 'anthropic', model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const out = [];
const side = keepErr(spawn(process.execPath, ['sidekick.mjs'], { cwd: SIDECAR, env, stdio: ['pipe', 'pipe', 'pipe'] }));
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
  if (m.type === 'ui' && m.msg?.kind === 'ask' && !m.msg.bar) tell({ type: 'answer', id: m.msg.id, text: 'no' });
});
const log = activityLog(side_);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text).join('\n');
const ledger = () => { const f = path.join(side_, 'ledger.jsonl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []; };
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
let timer = null;
try {
  await sleep(2500); tell({ type: 'ui_ready' }); timer = setInterval(() => tell({ type: 'presence', idle: 1, mic: false, net: true }), 1000);
  await sleep(1500);

  // Stop while the answer streams
  const from = await typed('Tell me about the afternoon.');
  await waitFor(() => page(from).filter((m) => m.kind === 'agent' && m.e?.type === 'text').length >= 5, 20_000, 'the answer streaming');
  tell({ type: 'menu', id: 'stop' });
  await log.has(/ estimated_usage \{"calls":1,"in":\d+,"out":\d+\}/, 'the stopped call estimated');
  await waitFor(() => ledger().some((l) => l.kind === 'request'), 8000, 'its ledger line');
  const line = ledger().find((l) => l.kind === 'request');
  const sent = provider.find((r) => !r.fold && r.stream);
  assert.ok(line.estimate, `the line has its estimate (${JSON.stringify(line)})`);
  assert.equal(line.estimate.calls, 1);
  assert.ok(Math.abs(line.estimate.new - (sent.sys + sent.tools + sent.msgs) / 4) / line.estimate.new < 0.1, `about what was sent ÷ 4 (${line.estimate.new}; sent ${sent.sys + sent.tools + sent.msgs} characters)`);
  assert.ok(line.estimate.out > 0 && line.estimate.out < 6000 / 4, `what streamed before the stop (${line.estimate.out})`);
  assert.deepEqual([line.tokens.new, line.tokens.out], [line.estimate.new, line.estimate.out], 'nothing reported, so all of it is the estimate');

  // "What left the Mac today?" says the estimate
  const asked = await typed('What left the Mac today?');
  await waitFor(() => /Sent to /.test(said(asked)), 8000, 'the answer by code');
  assert.match(said(asked), new RegExp(`Of the tokens sent and answered, ${(line.estimate.new + line.estimate.out).toLocaleString('en-GB')} are an estimate \\(characters ÷ 4\\), for 1 model call stopped before the provider reported its count\\.`));

  // a request that ends by itself: no estimate
  process.env.REPLY_CHARS = '0';
  const n0 = ledger().filter((l) => l.kind === 'request').length;
  const again = await typed('Say hello.');
  await waitFor(() => page(again).some((m) => m.kind === 'agent' && m.e?.type === 'done'), 30_000, 'the second answer');
  await waitFor(() => ledger().filter((l) => l.kind === 'request').length > n0, 8000, 'its ledger line');
  assert.equal(ledger().filter((l) => l.kind === 'request').at(-1).estimate, undefined, 'a call that reported its tokens is not estimated');
  assert.equal((await log.settled()).match(/ estimated_usage /g).length, 1, 'nothing estimated when nothing was stopped');
  assert.ok(!/ uncaught| unhandled/.test(await log.settled()), 'nothing uncaught');
  console.log('a Stop mid-call on the API route, counted as an estimate, the sidecar run: passed');
} finally {
  clearInterval(timer);
  try { side.kill('SIGKILL'); } catch { /* gone */ }
  model.close();
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exit(0);
