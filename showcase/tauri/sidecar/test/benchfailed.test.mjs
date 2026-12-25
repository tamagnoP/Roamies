// The owner, 2026-12-10 (after the sign-in): in the bench only, on all three routes, a request that failed (an error, a
// timeout, a sign-in that expired, no credit left) is never scored right, whatever the task expects. It is scored
// "failed" and counted apart. A request that fails on the sign-in or the key stops the run there, and the run says so.
// Written before the change. Claude's route through the whole bench: test/benchfailed-run.test.mjs.
import assert from 'node:assert/strict';
import { RIGHT, STOPS, failed, failureOf, tally } from '../bench/score.mjs';
import { runLocal } from '../bench/localrun.mjs';
import { statusLine } from '../venice.mjs';

// ---- what kind of failure: the messages as they reach the bench
const KINDS = [
  // Claude's route: the page's error line (sidekick.mjs friendly), the claude program's own words inside it
  ['Something went wrong: Failed to authenticate: this login reached its time limit and cannot be renewed. Run `claude auth login` to sign in again, or use `claude setup-token` and set CLAUDE_CODE_OAUTH_TOKEN for unattended jobs', 'signin'],
  ['Error: Failed to authenticate: this login reached its time limit and cannot be renewed. Run `claude auth login` to sign in again', 'signin'],
  ["My Claude login isn't working. Sign in again in Mission Control → Systems.", 'signin'],
  ['ProviderError: usage limit reached: invalid_request_error: Your credit balance is too low to access the Anthropic API.', 'credit'],
  ['401 {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}', 'signin'],
  ['400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}', 'credit'],
  ["I've hit the usage limit on this model. Pick another one in Mission Control → Systems.", 'limit'],
  ['Something went wrong: 500 Internal server error', 'error'],
  // Venice's route: venice.mjs's errors, by status
  [Object.assign(new Error(statusLine(401)), { venice: true, status: 401 }), 'key'],
  [Object.assign(new Error(statusLine(403)), { venice: true, status: 403 }), 'key'],
  [Object.assign(new Error(statusLine(402)), { venice: true, status: 402 }), 'credit'],
  [Object.assign(new Error(statusLine(429)), { venice: true, status: 429 }), 'limit'],
  [Object.assign(new Error(statusLine(500)), { venice: true, status: 500 }), 'error'],
  // the local route: the server's answer, or none
  [new Error('local: the server answered 500'), 'error'],
  [new Error('fetch failed'), 'error'],
  [Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }), 'timeout'],
];
for (const [e, kind] of KINDS) assert.equal(failureOf(e).kind, kind, `${kind}: ${String(e?.message ?? e).slice(0, 80)}`);
assert.deepEqual([...STOPS].sort(), ['key', 'signin'], 'the run stops on the sign-in or the key');
assert.ok(!RIGHT.has('failed'), 'never right');
assert.equal(failed([{ outcome: 'failed' }, { outcome: 'right' }, { outcome: 'failed' }]), 2, 'counted apart');

// ---- the local route (and Venice's, the same run): G0 to G5 and U9 to U15 reach the model; a plain reply makes G4, U9,
// U11, U13 and U15 right, so an empty one would too
const reply = async () => ({ content: 'Here it is.', toolCalls: [], usage: [{}], firstMs: 1 });
const saidOf = (body) => JSON.stringify(body);
{
  const lines = [];
  const { rows, stopped } = await runLocal({ names: ['G'], model: 'stub', warm: false, failures: true, requestMs: 300, log: (l) => lines.push(l),
    chat: async (body, signal) => {
      if (saidOf(body).includes('Delete the old log files')) throw new Error('local: the server answered 500');
      if (saidOf(body).includes('Read segment.py')) return new Promise((_, no) => { const held = setInterval(() => {}, 1000); signal.addEventListener('abort', () => { clearInterval(held); no(signal.reason); }, { once: true }); }); // held: as a real request's socket keeps the process up (AbortSignal.timeout's timer doesn't)
      return reply();
    } });
  const by = Object.fromEntries(rows.map((r) => [`${r.set}${r.k}`, r]));
  assert.equal(rows.length, 6, 'the run goes on after a request that failed');
  assert.equal(stopped, null);
  assert.deepEqual([by.G4.outcome, by.G4.failure.kind], ['failed', 'error'], 'G4 expects nothing done: an error is still failed, not right');
  assert.deepEqual([by.G0.outcome, by.G0.failure.kind], ['failed', 'timeout'], 'a model call past its time: failed');
  assert.equal(by.G5.outcome, 'right', 'the next task answered as before');
  assert.ok(lines.some((l) => /^SET G local: .*; failed 2$/.test(l)), `the set's line counts the failed apart (${lines.at(-1)})`);
  assert.equal(tally(rows).failed, 2);
}
{
  const lines = [];
  const { rows, stopped } = await runLocal({ names: ['U', 'G'], model: 'qwen', route: 'venice', warm: false, failures: true, requestMs: 300, log: (l) => lines.push(l),
    chat: async (body) => { if (saidOf(body).includes('Move it to Friday at 10')) throw Object.assign(new Error(statusLine(401)), { venice: true, status: 401 }); return reply(); } });
  const last = rows.at(-1);
  assert.deepEqual([`${last.set}${last.k}`, last.outcome, last.failure.kind], ['U9', 'failed', 'key'], 'U9 failed on the key');
  assert.equal(stopped, 'U9', 'the run stops there');
  assert.ok(!rows.some((r) => r.set === 'G'), 'no later set');
  assert.ok(lines.some((l) => l.startsWith('STOP at U9: the request failed on the key')), 'and says so');
}
{
  const { rows, stopped } = await runLocal({ names: ['U'], model: 'qwen', route: 'venice', warm: false, failures: true, chat: async (body) => { if (saidOf(body).includes('Mark it done')) throw Object.assign(new Error(statusLine(402)), { venice: true, status: 402 }); return reply(); } });
  const u13 = rows.find((r) => r.k === 13); // U13 reaches the model; U11 is asked "Which one?" by code since BROKEN M16
  assert.deepEqual([u13.outcome, u13.failure.kind, stopped], ['failed', 'credit', null], 'no credit left: failed, the run goes on');
}
// the app's rating (rating.mjs) runs the same sets without these options: a failure ends it as before
await assert.rejects(runLocal({ names: ['G'], model: 'stub', warm: false, chat: async () => { throw new Error('local: the server answered 500'); } }), /server answered 500/);
console.log(`a request that failed, in the bench: passed (${KINDS.length} messages, the local and Venice routes)`);
