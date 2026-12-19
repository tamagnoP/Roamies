// Feature 23 stage 4, which model answers: the real sidecar, in a throwaway home folder, with a stand-in for the
// provider (bench/fake-model.mjs) and one for the local model server (fakelocal.mjs), both on 127.0.0.1, and the
// shell and the page on its input. Run: npm run test:all. Nothing leaves the Mac.
//   - With a network: the provider answers; the local model is not asked.
//   - The shell says there is no network: the request goes to the local model, the reply starts with the switch line
//     and carries the "local" tag; the provider gets nothing. Back online: "Claude Haiku 5.5 at Anthropic is answering again." first.
//   - "Keep this private." alone: the mode, its mark; private requests go to the local model only, and the ledger
//     marks them private and "this Mac"; the provider gets nothing, online as it is.
//   - Private, and the local model not answering: a code-worded line, and nothing is sent anywhere (no fallback).
//   - Private mode is kept across a restart; "back to Claude" ends it.
//   - "What left the Mac today?" is answered by code from the ledger: no request to either model.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { startModel } from '../bench/fake-model.mjs';
import { startFakeLocal } from './fakelocal.mjs';
import { keepErr } from './keeperr.mjs';
import { activityLog, ledgerOf } from './runlog.mjs';
import { fixedClock, started, stopSidecar, ticks, waitUntil } from './runclock.mjs';
import { runPlaces } from './settingsfiles.mjs'; // round 3, item 4: the shared settings helper

const SIDECAR = new URL('..', import.meta.url).pathname;
const clock = fixedClock(); // the sidecar's clock: Wednesday 25 November 2026, 14:05 (test/runclock.mjs)
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'local-run-')));
const env = { HOME: home, PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8', ROAMIES_VERSION: '0.0.0', ROAMIES_SP_PORT: '1' };
process.env.DUMP_BODY = '1'; // the stand-in keeps what each request held, to check no private word is in it
const provider = []; const model = await startModel({ onRequest: (r) => provider.push(r), answer: (t) => (/What is open today\?/.test(t) ? 'Two to-dos are open, sir, none of them due today.' : /How is the weather\?/.test(t) ? 'Mild and dry.' : null) });
const local = await startFakeLocal();
const P = runPlaces(home);
execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { AuthStorage } from '@kenkaiiii/gg-core';
  import { settingsDefaults } from './pi.mjs'; import { writeSettings } from './test/settingsfiles.mjs';
  await new AuthStorage().setCredentials('anthropic', { accessToken: 'test', refreshToken: '', expiresAt: Date.now() + 864e8, baseUrl: 'http://127.0.0.1:${model.port}' });
  const d = JSON.parse(JSON.stringify(settingsDefaults(os.homedir())));
  d.voiceEngine = 'system'; d.calendar.syncSeconds = 3600; d.calendar.reviewAt = ''; d.local.address = '${local.address}'; d.measureRequests = true;
  writeSettings(os.homedir(), d);
`], { cwd: SIDECAR, env, stdio: ['ignore', 'inherit', 'inherit'] });
fs.writeFileSync(P.stateFile, JSON.stringify({ calendar: { started: true, adopt: true } }));
fs.writeFileSync(P.appFile, JSON.stringify({ provider: 'anthropic', model: 'claude-haiku-5-5', sound: false, allowActions: false, voice: false, onboarded: true, onboardStep: 0, filesAsked: true, autoListen: false, setupVersion: 2, size: 'default', look: 'jarvis', introDone: true, replies: 'text' }));

const out = [];
let side = null, net = true;
const tell = (m) => side.stdin.write(`${JSON.stringify(m)}\n`);
function start() {
  side = keepErr(spawn(process.execPath, clock.args(), { cwd: SIDECAR, env: clock.env(env), stdio: ['pipe', 'pipe', 'pipe'] }));
  readline.createInterface({ input: side.stdout }).on('line', (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    out.push({ at: Date.now(), m });
    if (m.type === 'ui' && m.msg?.kind === 'speech' && m.msg.mark) tell({ type: 'speech_mark', mark: m.msg.mark });
  });
}
const beat = () => tell({ type: 'presence', idle: 1, mic: false, net });
const page = (from = 0) => out.slice(from).filter((o) => o.m.type === 'ui').map((o) => o.m.msg);
const log = activityLog(P.records);
const waitFor = (ok, ms, what) => log.waitFor(ok, ms, what);
const ledger = ledgerOf(P.records);
async function typed(text) {
  const from = out.length;
  tell({ type: 'menu', id: 'ask' });
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && m.bar), 3000, 'the ask field');
  tell({ type: 'answer', id: page(from).find((m) => m.kind === 'ask' && m.bar).id, text });
}
const said = (from, re) => page(from).find((m) => m.kind === 'say' && re.test(m.text));
const replied = (from) => page(from).some((m) => m.kind === 'agent' && m.e?.type === 'done');
let timer = null;
try {
  start(); timer = setInterval(beat, 1000);
  await started(log, tell); beat(); await log.settled();

  // online: the provider answers, the local model isn't asked
  let from = out.length;
  await typed('Hello there.');
  await waitFor(() => replied(from), 20_000, 'the provider\'s reply');
  assert.equal(provider.filter((r) => !r.fold).length, 1); assert.equal(local.requests.length, 0);
  // the phrases answered by code, typed as spoken: no model asked (2026-11-26)
  for (const [ask, re] of [['Review my day.', /^Day review/], ['Anything waiting?', /^Nothing is waiting\./], ['What left the Mac today?', /^Sent to anthropic today/]]) {
    from = out.length; const n = provider.length;
    await typed(ask);
    await waitFor(() => said(from, re), 10_000, `typed "${ask}": the app's answer`);
    await log.settled(); assert.equal(provider.length, n, `typed "${ask}": nothing to the provider`); assert.equal(local.requests.length, 0);
  }

  // no network: the local model answers, said so first, tagged "local"; the provider gets nothing
  net = false; beat(); await log.settled();
  from = out.length; const sent = provider.length;
  local.answers.push({ calls: [['show_day', {}]] }, { content: 'Nothing is on today.' });
  await typed('Anything on my calendar today?'); // not a day decided by code, which the model isn't asked about
  await waitFor(() => said(from, / on this Mac is answering/), 20_000, 'the local reply');
  const r1 = said(from, / on this Mac is answering/);
  assert.match(r1.text, /^Claude can't be reached, so (?:the model at 127\.0\.0\.1:\d+|[\w.-]+) on this Mac is answering\. /); assert.equal(r1.tag, 'local');
  assert.equal(provider.length, sent, 'nothing to the provider');
  await ledger.waitFor((L) => L.some((l) => l.kind === 'warmup' && l.where === 'mac') && L.some((l) => l.kind === 'request' && l.where === 'mac' && !l.private), 5000, 'the warm-up and the request on the Mac');
  // measuring is on: a timing line for it (numbers and tool names), and the shell is asked for memory
  await waitFor((t) => /timing \{"route":"local"/.test(t), 15_000, 'the timing line');
  assert.ok(out.some((o) => o.m.type === 'measure_memory'), 'the shell is asked');
  tell({ type: 'memory', processes: [{ pid: 1, parent: null, name: 'roamies', mb: 100 }], webkit: [], pressure: 1, swapMB: 0 });
  await waitFor((t) => / memory \{"mb":\{"shell":100\}/.test(t), 5000, 'the memory line');
  // a second local reply: no switch line again
  from = out.length; local.answers.push({ content: 'You are welcome.' });
  await typed('Thanks for that, and one more thing: say hi.');
  await waitFor(() => said(from, /welcome/), 20_000, 'the second local reply');
  assert.doesNotMatch(said(from, /welcome/).text, /can't be reached/); assert.equal(said(from, /welcome/).tag, 'local');
  // round 4, E6d: an ask for pi is the hand-off itself here, made by code from his own words: the Send bubble, with
  // the prompt word for word and the mode code decided, and nothing sent to any model until he says send.
  from = out.length; const asks = local.requests.length;
  await typed('Ask pi to fix the failing tests.');
  await waitFor(() => page(from).some((m) => m.kind === 'ask' && /^Send to pi\?/.test(m.placeholder ?? '')), 10_000, 'the Send bubble');
  {
    const bubble = page(from).find((m) => m.kind === 'ask' && /^Send to pi\?/.test(m.placeholder ?? ''));
    assert.match(bubble.placeholder, /CAN EDIT files and run commands/, 'the mode code decided');
    assert.match(bubble.placeholder, /Fix the failing tests\./, 'his own words, as the prompt');
    assert.equal(local.requests.length, asks); assert.equal(provider.length, sent);
    tell({ type: 'answer', id: bubble.id, text: "Don't send" });
    await waitFor(() => said(from, /Nothing went to pi/), 10_000, 'nothing went to pi');
  }
  assert.equal(local.requests.length, asks); assert.equal(provider.length, sent);

  // back online: "Claude Haiku 5.5 at Anthropic is answering again." first
  net = true; beat(); await log.settled();
  from = out.length;
  await typed('Hello again.');
  await waitFor(() => replied(from), 20_000, 'the provider again');
  assert.ok(said(from, /^Claude Haiku 5\.5 at Anthropic is answering again\./), 'said first, by its name and where it runs (addition a)');

  // private mode: the mark; requests go local only, private in the ledger; the provider gets nothing
  from = out.length;
  await typed('Keep this private.');
  await waitFor(() => said(from, /^Private mode is on/), 10_000, 'private mode on');
  assert.ok(page(from).some((m) => m.kind === 'private' && m.on === true), 'the mark');
  const before = provider.length;
  from = out.length; local.answers.push({ content: 'Here is a private answer.' });
  await typed('What should I say to the doctor?');
  await waitFor(() => said(from, /private answer/), 20_000, 'the private reply');
  assert.equal(said(from, /private answer/).tag, 'local · private');
  await ledger.has((l) => l.kind === 'request' && l.where === 'mac' && l.private === true, 'the private request on the Mac');
  assert.equal(provider.length, before, 'online, and still nothing to the provider');
  // a reminder made in private mode carries the mark (made by code, no model call)
  from = out.length;
  await typed('Remind me in 2 hours to call the clinic.');
  await waitFor(() => said(from, /remind you to call the clinic/), 10_000, 'the private reminder');
  const mem = JSON.parse(fs.readFileSync(P.memoryFile, 'utf8'));
  assert.equal(mem.commitments.find((c) => /clinic/.test(c.text)).private, true, 'the private mark, in memory.json');

  // a restart keeps the mode
  clearInterval(timer); await stopSidecar(side);
  start(); timer = setInterval(beat, 1000);
  from = out.length; await started(log, tell, { n: 2 }); beat(); await log.settled();
  assert.ok(page(from).some((m) => m.kind === 'private' && m.on === true), 'still private after a restart');

  // private, and the local model not answering: a line, and nothing sent anywhere
  await local.close();
  from = out.length;
  await typed('Remind me about the doctor tomorrow at 9.'); // complete: a reminder with no time is asked about by code first (round 2, item 5)
  await waitFor(() => said(from, /isn't answering; nothing was sent/), 20_000, 'the line');
  assert.match(said(from, /isn't answering; nothing was sent/).text, /^The local model isn't answering; nothing was sent(, sir)?\.$/, 'only what is true: never that it is answering');
  assert.equal(provider.length, before, 'no fallback to the provider');

  // "what left the Mac today?": by code, no model
  from = out.length;
  await typed('What left the Mac today?');
  await waitFor(() => said(from, /^Sent to anthropic today/), 10_000, 'the answer');
  assert.match(said(from, /^Sent to anthropic today/).text, /request(s)? stayed on this Mac/);
  assert.equal(provider.length, before);

  // back to Claude
  from = out.length;
  await typed('Back to Claude.');
  await waitFor(() => said(from, /Private mode is off\. Claude Haiku 5\.5 at Anthropic is answering again\./), 10_000, 'the mode ends');
  assert.ok(page(from).some((m) => m.kind === 'private' && m.on === false));
  assert.equal(JSON.parse(fs.readFileSync(P.stateFile, 'utf8')).privateMode, false);
  // round 2 (the owner, 2026-12-03): the two phrases, counted as code's uses of the private_mode row
  assert.deepEqual(JSON.parse(fs.readFileSync(P.stateFile, 'utf8')).toolUse?.private_mode, { model: 0, code: 2, last: new Date(clock.now()).toLocaleDateString('en-CA') });
  // Claude's next request: the private reminder only as a count, never its words
  from = out.length; const n0 = provider.length;
  await typed('What is open today?');
  await waitFor(() => replied(from), 20_000, 'the provider\'s reply');
  const body = JSON.stringify(provider.slice(n0).map((r) => r.body));
  assert.doesNotMatch(body, /clinic|doctor/i, 'no private word reaches Claude');
  assert.match(body, /Private: 1 to-do or reminder made in private mode/);
  assert.match(body, /To-do list, in outline: 0 open:/, 'the outline\'s numbers leave the private one out');
  // a reply that counts the to-dos: the app's own line after it, with how many are private; Claude never says it
  await waitFor(() => page(from).some((m) => m.kind === 'agent' && m.e?.type === 'text' && /There is 1 private to-do or reminder; only the local model can show it\./.test(m.e.text)), 5000, 'the app\'s line after the reply');
  assert.doesNotMatch(body, /only the local model can show/, 'Claude is not asked to say it');
  from = out.length;
  await typed('How is the weather?');
  await waitFor(() => replied(from), 20_000, 'a reply about something else');
  assert.ok(!page(from).some((m) => m.kind === 'agent' && /private to-do/.test(m.e?.text ?? '')), 'no line after a reply that gives no list or count');
  // nothing private in the log or the ledger
  assert.doesNotMatch((await log.settled()) + (await ledger.settledText()), /doctor|clinic/);
  console.log('which model answers, the sidecar run: passed');
} finally {
  clearInterval(timer);
  await stopSidecar(side);
  model.close();
  fs.rmSync(home, { recursive: true, force: true });
}
process.exit(0);
