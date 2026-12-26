// The living table, step 2 (the owner, 2026-12-25, his answer 14): how often he says no to what an entry of the list showed, in state.json:
// the entry's id and two numbers, never a word of his. The three routes count the same way. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decideAction } from '../checks.mjs';
import { ENTRIES, countNoes, entryOf, noesFrom } from '../livingtable.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(), ITEMS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }];
const O = { items: ITEMS, now: NOW, name: 'Jarvis', blocked: () => true }, of = (s) => entryOf(decideAction(s, O), s, O);
// which entry it was
for (const [said, id] of [['The budget review is due on Friday.', 'due.stated'], ['Jarvis, the grant report is now due on Friday, please.', 'due.now'], ['Set the deadline for the grant report to Monday.', 'due.set'], ['Mark the grant report as done.', 'mark.mark'], ['I\'ve finished the grant report.', 'mark.finished'],
  ['Take the grant report off my calendar.', 'calendar.off'], ['Move the grant report to Friday at 2.', 'calendar.move'], ['Shorten the grant report to 45 minutes.', 'calendar.shorten-to'], ['Mark the grant report as urgent.', 'priority.set'], ['Add to my Lab meeting note: book the room.', 'note.add-to'], ['Hello there.', null]]) assert.equal(of(said), id, said);

// the count
const call = (answer, entry = 'due.stated', more = {}) => ({ name: 'update_commitment', args: { id: 'k3f9' }, ok: answer === 'yes', by: 'code', shown: true, answer, entry, ...more });
let r = countNoes({}, [call('no')]);
assert.deepEqual(r, { noes: { 'due.stated': { no: 1, row: 1 } }, changed: true, twice: [] });
r = countNoes(r.noes, [call('no')]); assert.deepEqual([r.noes['due.stated'], r.twice], [{ no: 2, row: 2 }, ['due.stated']], 'two in a row: named');
r = countNoes(r.noes, [call('yes')]); assert.deepEqual([r.noes['due.stated'], r.twice], [{ no: 2, row: 0 }, []], 'a yes ends the row, the noes in all stay');
assert.equal(countNoes(r.noes, [call('yes')]).changed, false, 'a yes with no row writes nothing');
for (const c of [call('none'), call('no', undefined, { entry: undefined }), call('no', 'made.up'), call('no', 'due.stated', { by: 'model' }), call('no', 'due.stated', { by: 'shape' }), call('no', 'due.stated', { shown: false })]) assert.deepEqual(countNoes({}, [c]), { noes: {}, changed: false, twice: [] }, 'no answer, no entry, or not code\'s own: not counted');
assert.deepEqual(countNoes({}).noes, {});
// kept as numbers only, read leniently
assert.deepEqual(noesFrom({ noes: { 'due.stated': { no: 2, row: 1, said: 'x' }, 'Budget review': { no: 1, row: 1 }, 'due.now': { no: '1', row: 0 }, 'due.set': 3 } }), { 'due.stated': { no: 2, row: 1 } });
for (const st of [{}, { noes: [] }, { noes: 'x' }, null]) assert.deepEqual(noesFrom(st), {});
assert.ok(ENTRIES.length > 100);
// the three routes
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8'), fn = (from) => side.slice(side.indexOf(from), side.indexOf('\n}\n', side.indexOf(from)));
for (const f of ['async function codeDid(', 'async function localPrompt(', 'async function venicePrompt(']) assert.match(fn(f), /noesCounted\(out\.calls\);/, f);
assert.match(fn('function noesCounted('), /writeState\(DIR, \{ \.\.\.st, noes: r\.noes \}\)/);
assert.match(fn('function noesCounted('), /logLine\('entry_noes', \{ entry, row: r\.noes\[entry\]\.row, no: r\.noes\[entry\]\.no \}\)/, 'the log: the entry and numbers');
console.log('the count of noes, numbers only: passed');
