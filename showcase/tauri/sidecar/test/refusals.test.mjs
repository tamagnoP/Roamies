// The owner, 2026-12-27, safety check 4: a run of refused or malformed tool calls stops early (BROKEN M72). The local and
// Venice routes (lite.mjs), with a stand-in model; Claude's count by itself (test/modelchanges-run.test.mjs has it in the
// sidecar). Run: npm test
import assert from 'node:assert/strict';
import { createLiteRunner, liteRequest } from '../lite.mjs';
import { createRefusals, MOST_REFUSED, MOST_REFUSED_CLAUDE, refusedLine } from '../refusals.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(), SAID = 'What does my note on the biopsy say?';
async function ask(turns, { maxSteps = 8, tool = () => { throw new Error('There is no note called "x".'); }, said = SAID, confirm = async () => true } = {}) {
  let n = 0;
  const run = createLiteRunner({ tool: (name) => ({ execute: async (a) => tool(name, a, n) }), todos: async () => [], readDaily: async () => '', now: () => NOW, said: () => said });
  const out = await liteRequest({ chat: async () => { const t = turns(n++); return typeof t === 'string' ? { content: t, toolCalls: [], usage: null, firstMs: 1 } : { content: '', toolCalls: t.map(([name, args], i) => ({ id: `${n}-${i}`, name, args: typeof args === 'string' ? args : JSON.stringify(args) })), usage: null, firstMs: 1 }; }, run, name: 'Office', model: 'm', said, state: '', now: NOW, items: [], maxSteps, confirm });
  return { ...out, turns: n };
}
const read = (t) => ['read_note', { title: t }];
for (const [what, turns] of [['refused by the tool', (n) => [read(`x${n}`)]], ['no such tool', () => [['send_email', {}]]], ['malformed', () => [['read_note', '{"title']]], ['not an object', () => [['read_note', '[1]']]], ['each in its own way', (n) => [[['send_email', {}], ['read_note', '{'], read('x')][n % 3]]], ['three at once, every turn', () => [read('a'), read('b'), read('c')]]]) {
  const out = await ask(turns);
  assert.deepEqual([out.turns, out.by, out.reply], [3, 'refused', 'I tried that 3 times and each try was refused, so I stopped. Nothing was changed.'], what);
}
// a try that is put right goes on as before, and so does a run with one that worked in it
{ const out = await ask((n) => (n < 2 ? [read(`x${n}`)] : 'It says nothing yet.')); assert.deepEqual([out.turns, out.reply], [3, 'It says nothing yet.']); }
{ const out = await ask((n) => (n < 6 ? [read(`x${n}`)] : 'Done looking.'), { tool: (name, a, n) => { if (n === 3) return 'The note.'; throw new Error('There is no note called that.'); } }); assert.deepEqual([out.turns, out.by], [6, 'refused'], 'two, one that worked, then three'); }
{ const out = await ask((n) => (n < 2 ? [read('a'), read('b')] : 'Found.'), { tool: (name, a) => { if (a.title === 'b') return 'The note.'; throw new Error('There is no note called that.'); } }); assert.equal(out.reply, 'Found.'); }
// fewer steps set by him: they end it as before
{ const out = await ask((n) => [read(`x${n}`)], { maxSteps: 1 }); assert.deepEqual([out.turns, out.by], [2, 'steps']); }

// ---- the count by itself
{
  const r = createRefusals({ most: 2 });
  r.turn(); r.start(1); r.start(2); assert.equal(r.end(1, false), false); assert.equal(r.end(2, false), false); assert.equal(r.count, 1, 'one turn');
  r.turn(); r.start(3); r.start(4); assert.equal(r.end(3, false), false, 'not while another still runs'); assert.equal(r.end(4, false), true);
  const s = createRefusals({ most: 2 }); s.turn(); s.start(1); s.end(1, false); s.turn(); s.start(2); s.start(3); s.end(2, false); assert.equal(s.end(3, true), false, 'one of them worked'); assert.equal(s.count, 0);
}
assert.ok(MOST_REFUSED < 4 && MOST_REFUSED_CLAUDE < 24);
assert.equal(refusedLine(5, true), 'I tried that 5 times and each try was refused, so I stopped. Nothing more was changed.');
console.log('a run of refused or malformed tool calls stops early: passed');
