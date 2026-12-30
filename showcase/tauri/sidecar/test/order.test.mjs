// The living table, step 2 (the owner, 2026-12-26): the order code reads his sentence in is written once (order.mjs), for typed and
// for spoken words, and the sidecar uses it. The orders are those of before, word for word. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FIRST, ON_ROUTE, SPOKEN, TYPED, firstOf } from '../order.mjs';

assert.deepEqual(TYPED, ['done', 'which', 'review', 'waiting', 'left', 'check', 'meaning', 'mentioned', 'find', 'vault', 'correct', 'undo', 'piece']);
assert.deepEqual(SPOKEN, ['review', 'waiting', 'left', 'check', 'meaning', 'done', 'which', 'mentioned', 'find', 'vault', 'correct', 'undo', 'piece']);
assert.deepEqual([...TYPED].sort(), [...SPOKEN].sort(), 'the same readers');
{ // the first that takes it ends it; the ones after aren't asked
  const asked = [], takers = Object.fromEntries(TYPED.map((n) => [n, () => { asked.push(n); return n === 'left'; }]));
  assert.equal(firstOf(TYPED, takers), 'left'); assert.deepEqual(asked, ['done', 'which', 'review', 'waiting', 'left']);
  assert.equal(firstOf(SPOKEN, {}), null);
}
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
const readers = side.slice(side.indexOf('function readersOf('), side.indexOf('async function onSpoken('));
for (const n of TYPED) assert.match(readers, new RegExp(`^    ${n}: \\(\\) =>`, 'm'), `${n}: the sidecar has it`);
assert.equal((readers.match(/^    \w+: \(\) =>/gm) ?? []).length, TYPED.length, 'and no other');
assert.equal((side.match(/firstOf\(TYPED, /g) ?? []).length, 1); assert.equal((side.match(/firstOf\(SPOKEN, /g) ?? []).length, 1);
// what comes before them and on the route is one piece of code for both: these are its steps, in their order
const inOrder = (text, steps, what) => { let at = -1; for (const s of steps) { const i = text.indexOf(s, at + 1); assert.ok(i > at, `${what}: ${s}`); at = i; } };
const body = (from) => side.slice(side.indexOf(from), side.indexOf('\n}\n', side.indexOf(from)));
for (const [fn, who] of [['async function typeToAsk(', 'typed'], ['async function onSpoken(', 'spoken']]) inOrder(body(fn), ['isStandDown(text', 'missionPhrase(text', 'companyPhrase(text', 'isFillerOnly(text', 'isWake(text', 'flow.closing(text)', 'firstOf('], who);
assert.equal(FIRST.length, 6);
inOrder(body('async function promptRun('), ['privateAsk(text)', 'useAsk(text', 'rateAsk(text', 'thinkAsk(text', 'liftAsk(text)', 'piAsked(text)', 'codeDid(text', 'shapeDid(text'], 'the route');
const lite = fs.readFileSync(new URL('../lite.mjs', import.meta.url), 'utf8');
inOrder(lite.slice(lite.indexOf('export async function codeRequest(')), ['fieldAnswer(said', 'reminderByCode(said', 'todoByCode(said', 'c.decided'], 'codeRequest');
inOrder(lite.slice(lite.indexOf('async function liteRequestOnce(')), ['await codeRequest(', 'await shapeRequest(', 'pointsAtNothing(said'], 'the local and Venice routes');
assert.deepEqual(ON_ROUTE, ['private', 'use', 'rate', 'think', 'lift', 'pi', 'field', 'reminder', 'todo', 'decided', 'shape', 'nothing']);
console.log('one order for typed and spoken words: passed');
