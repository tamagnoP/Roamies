// Round 2 (2026-12-03): a request an action tool ends, on Claude's route ("Sign in with Claude"), is counted in the
// ledger with the tokens it sent. The real sidecar in a throwaway home, with the stand-in for the claude program
// (fake-claude.mjs) calling the tool as soon as its block has come, before the model call's last events, as the program
// can (FAKE_CLAUDE_EARLY), and stopping there when it is interrupted. Run: npm run test:all. Nothing leaves the Mac.
//   - the request whats_waiting ends: request_done and its ledger line have the call's tokens, not 0
//   - "What left the Mac today?" counts them
//   - a request that ends by itself is counted once, as before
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
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-cc-run-')));
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1', ROAMIES_FAKE_CLAUDE: path.join(SIDECAR, 'test', 'fake-claude.mjs'), FAKE_CLAUDE_EARLY: '1' };
const dir = path.join(home, 'Documents', 'roamies-pi'), side_ = path.join(home, '.gg', 'sidekick');
fs.mkdirSync(side_, { recursive: true }); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.join(home, 'Documents', 'roamies-vault'), { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:9' }); // never used: the route is the stand-in program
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
  if (m.type === 'ui' && m.msg?.kind === 'ask' && !m.msg.bar) tell({ type: 'answer', id: m.msg.id, text: 'no' }); // "Shall I take … from now on?": no
});
const log = activityLog(side_);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text).join('\n');
const ledger = () => { const f = path.join(side_, 'ledger.jsonl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []; };
const doneLines = (t) => t.split('\n').filter((l) => / request_done \{/.test(l)).map((l) => JSON.parse(l.slice(l.indexOf('{'))));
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

  // an action tool ends the request while its model call is still streaming
  await typed('Run the early tool check, please.');
  const t = await waitFor((x) => doneLines(x).length >= 1, 20_000, 'the request ended');
  await log.has(/ phrase_tool \{"tool":"whats_waiting"\}/, 'the action tool ran');
  await log.has(/ late_usage \{"calls":1\}/, 'its model call counted after the stop');
  const [ended] = doneLines(t);
  assert.deepEqual([ended.calls, ended.in], [1, 40], `the request's own call and tokens, not 0 (${JSON.stringify(ended)})`);
  await waitFor(() => ledger().some((l) => l.kind === 'request'), 5000, 'its ledger line');
  const line = ledger().find((l) => l.kind === 'request');
  assert.deepEqual(line.tokens, { new: 40, cacheRead: 0, cacheWrite: 0, out: 0 }, 'the ledger has what it sent');

  // "What left the Mac today?" counts them
  const from = await typed('What left the Mac today?');
  await waitFor(() => /Sent to /.test(said(from)), 8000, 'the answer by code');
  const sent = Number(/; ([\d,]+) tokens sent/.exec(said(from))?.[1]?.replace(/,/g, ''));
  const total = ledger().filter((l) => l.where === 'provider' && l.kind !== 'pi').reduce((a, l) => a + l.tokens.new + l.tokens.cacheRead + l.tokens.cacheWrite, 0);
  assert.ok(sent >= 40 && sent === total, `counted (${sent} of ${total})`);

  // a request that ends by itself: counted once, as before
  const before = ledger().filter((l) => l.kind === 'request').length;
  await typed('Say hello.');
  const t2 = await waitFor((x) => doneLines(x).length >= 2, 20_000, 'the second request ended');
  assert.deepEqual([doneLines(t2)[1].calls, doneLines(t2)[1].in], [1, 40], 'one call, its tokens once');
  assert.equal(ledger().filter((l) => l.kind === 'request').length, before + 1);
  assert.equal((await log.settled()).match(/ late_usage /g).length, 1, 'nothing late when nothing was stopped');
  assert.ok(!/ uncaught| unhandled/.test(await log.settled()), 'nothing uncaught');
  console.log('a request an action tool ends, counted in the ledger (Claude\'s route), the sidecar run: passed');
} finally {
  clearInterval(timer);
  try { side.kill('SIGKILL'); } catch { /* gone */ }
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exit(0);
