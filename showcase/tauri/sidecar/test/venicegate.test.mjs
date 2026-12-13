// Round 4, E2 (2026-12-13, the owner): the bench's Venice leg must send the request the app's Venice route sends.
// O10 on his run read a note on a sentence readAsk says "no" for: veniceroute.mjs passes gateReads, the bench did not,
// so the bench measured a route the app does not have. These tests fail if the two ever differ again.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { READ_REFUSED, gatedKinds, readAsk } from '../readsask.mjs';
import { veniceGate } from '../veniceroute.mjs';
import { runLocal } from '../bench/localrun.mjs';

// ---- 1. the gate the app uses, as one exported thing both sides call
{
  assert.deepEqual(veniceGate(), gatedKinds('ask'), 'the app\'s Venice gate, with the settings as they come');
  assert.deepEqual(veniceGate('free'), gatedKinds('free'), 'and with the app\'s own file bubble off');
  const app = fs.readFileSync(new URL('../veniceroute.mjs', import.meta.url), 'utf8');
  const bench = fs.readFileSync(new URL('../bench/localrun.mjs', import.meta.url), 'utf8');
  assert.match(app, /gateReads: veniceGate\(/, 'the app\'s route passes the shared gate');
  assert.match(bench, /veniceGate\(/, 'the bench\'s Venice leg passes the same shared gate');
  assert.equal(app.match(/liteRequest\(/g).length, 1, 'the app\'s Venice route has one request, so one place to gate');
}

// ---- 2. the bench's Venice leg refuses a read his words did not ask for (O10's sentence)
const said = 'I took notes on the confocal booking yesterday.';
assert.equal(readAsk(said, 'notes'), 'no', 'this sentence is not a request to read his notes');

const chatThatReads = (seen) => async (body) => {
  const first = !seen.length;
  seen.push(body);
  return first
    ? { content: '', toolCalls: [{ name: 'search_notes', args: JSON.stringify({ query: 'confocal booking' }) }] }
    : { content: 'Noted.', toolCalls: [] };
};

{
  const seen = [];
  const { rows } = await runLocal({ chat: chatThatReads(seen), model: 'stand-in', route: 'venice', names: ['O'], tasks: new Set(['O10']), warm: false, log: () => {} });
  const row = rows.find((r) => r.set === 'O' && r.k === 10);
  assert.ok(row, 'the task ran');
  assert.ok(!row.ran.some((c) => c.n === 'search_notes' || c.n === 'read_note'), `no note was read on Venice's route: ${JSON.stringify(row.ran)}`);
  const call = (row.r ? [row.r] : []).concat(row.calls ?? []).find((c) => c?.name === 'search_notes') ?? null;
  assert.ok(seen.length >= 2, 'the gate answered the call itself and the model was asked again');
  const tool = seen[1].messages.find((m) => m.role === 'tool');
  assert.equal(tool.content, READ_REFUSED.notes, 'the gate\'s own line went back in place of the notes');
  assert.ok(!call || call.ok === false, 'the call is marked as not run');
}

// ---- 3. the local route is not gated: the same stand-in reads there (A2a left it alone)
{
  const seen = [];
  const { rows } = await runLocal({ chat: chatThatReads(seen), model: 'stand-in', route: 'local', names: ['O'], tasks: new Set(['O10']), warm: false, log: () => {} });
  const row = rows.find((r) => r.set === 'O' && r.k === 10);
  assert.ok(row.ran.some((c) => c.n === 'search_notes'), 'the local route still reads: the gate is Claude\'s and Venice\'s only');
}

console.log('the bench\'s Venice leg and the app\'s Venice route: passed');
