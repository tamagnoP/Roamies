// The owner, 2026-12-11: the claude program's words for a login that ran out ("Failed to authenticate: this login
// reached its time limit …") are a failed sign-in. The real sidecar in a throwaway home, with the stand-in for the
// claude program (fake-claude.mjs) refusing each request with the words in a file (FAKE_CLAUDE_FAIL). Run: npm run
// test:all. Nothing leaves the Mac.
//   - those words: the sign-in line on the page, the ledger's own kind (signInFailed), and the self-check says it
//   - another failure with "time limit" in it: "Something went wrong", a plain request line, no sign-in in the self-check
//   - a request that works clears the self-check's sign-in note, as before
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { keepErr } from './keeperr.mjs';
import { activityLog, ledgerOf } from './runlog.mjs';
import { fixedClock, started, stopSidecar } from './runclock.mjs';
import { runPlaces } from './settingsfiles.mjs';

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock();
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'signin-run-')));
const failFile = path.join(home, 'fail.txt');
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1', ROAMIES_FAKE_CLAUDE: path.join(SIDECAR, 'test', 'fake-claude.mjs'), FAKE_CLAUDE_FAIL: failFile };
const P = runPlaces(home), dir = P.state;
fs.mkdirSync(P.records, { recursive: true }); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(P.vault, { recursive: true });
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import os from 'node:os';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:9' }); // never used: the route is the stand-in program
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.briefings = {}; d.selfCheck.on = false; // clock-driven, off (LESSONS.md)
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(P.memoryFile, JSON.stringify({ version: 1, commitments: [], facts: [] }));
fs.writeFileSync(P.appFile, JSON.stringify({ provider: 'anthropic', model: 'claude-opus-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, replies: 'text' }));

const EXPIRED = 'Failed to authenticate: this login reached its time limit and cannot be renewed. Run `claude auth login` to sign in again, or use `claude setup-token` and set CLAUDE_CODE_OAUTH_TOKEN for unattended jobs';
const OTHER = 'This request reached its time limit.';
const out = [];
const side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
readline.createInterface({ input: side.stdout }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; }
  out.push(m);
  if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
  if (m.type === 'ui' && m.msg?.kind === 'ask' && !m.msg.bar) tell({ type: 'answer', id: m.msg.id, text: 'no' });
});
const log = activityLog(P.records);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const page = (from = 0) => out.slice(from).filter((o) => o.type === 'ui').map((o) => o.msg);
const said = (from) => page(from).filter((m) => m.kind === 'say').map((m) => m.text).join('\n');
const errorLine = (from) => page(from).find((m) => m.kind === 'agent' && m.e?.type === 'error')?.e.message ?? null;
const ledger = ledgerOf(P.records);
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
  return from;
}
const failing = async (words) => {
  fs.writeFileSync(failFile, words);
  const from = await typed('Say hello.');
  await waitFor(() => errorLine(from), 20_000, 'the error line');
  return errorLine(from);
};
const checked = async () => {
  const from = await typed('is everything all right?');
  await waitFor(() => said(from), 8000, "the self-check's answer");
  return said(from);
};
let timer = null;
try {
  await started(log, tell); timer = setInterval(() => tell({ type: 'presence', idle: 1, mic: false, net: true }), 1000);
  await log.settled();

  // the login that ran out
  const line = await failing(EXPIRED);
  assert.match(line, /^My Anthropic login isn't working\. Sign in again in the setup guide \(Sign In… in .+\)\.$/, `the sign-in line (${line})`);
  const failedLine = await ledger.has((l) => l.kind === 'signInFailed', 'its own kind in the ledger');
  assert.equal(failedLine.where, 'provider');
  assert.equal((await ledger.settled()).filter((l) => l.kind === 'request').length, 0, 'not recorded as a request');
  assert.match(await checked(), /Claude's sign-in has expired/, 'the self-check flags it');

  // a request that works: the note is cleared, as before
  fs.writeFileSync(failFile, '');
  const ok = await typed('Say hello.');
  await waitFor(() => page(ok).some((m) => m.kind === 'agent' && m.e?.type === 'text'), 20_000, 'a reply');
  await ledger.waitFor((L) => L.some((l) => l.kind === 'request'), 5000, 'a request line');
  assert.doesNotMatch(await checked(), /sign-in/, 'cleared by the request that worked');

  // another failure, with "time limit" in it: not a sign-in
  const other = await failing(OTHER);
  assert.equal(other, `Something went wrong: ${OTHER}`, 'the plain line');
  await ledger.waitFor((L) => L.filter((l) => l.kind === 'request').length === 2, 5000, 'a plain request line');
  assert.equal((await ledger.settled()).filter((l) => l.kind === 'signInFailed').length, 1, 'no second sign-in line in the ledger');
  assert.doesNotMatch(await checked(), /sign-in/, 'the self-check says nothing of the sign-in');
  assert.ok(!/ uncaught| unhandled/.test(await log.settled()), 'nothing uncaught');
  console.log('a login that ran out is a failed sign-in (the line, the ledger, the self-check), the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exit(0);
