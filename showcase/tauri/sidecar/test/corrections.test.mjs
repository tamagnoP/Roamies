// A correction put right, nothing kept (docs/reports/mini/memory-plan.md, step 2.1): what is read as one, and what isn't. In the real
// sidecar: corrections-run.test.mjs. Made-up to-dos only. Run: npm test
import assert from 'node:assert/strict';
import { goesBack, readCorrection, redone, stillLine } from '../corrections.mjs';

const items = [{ id: 'b', title: 'Budget review' }, { id: 'g', title: 'Grant report draft' }, { id: 'l', title: 'Lab report' }, { id: 'v', title: 'Visa form' }];
const moved = { tool: 'move_block', id: 'b', title: 'Budget review', said: 'Move the report to Friday at 10.', args: { todo: 'b', date: 'friday', start: '10:00' }, done: true };
const read = (said, o = {}) => readCorrection(said, { last: moved, items, ...o });

// ---- a name
for (const x of ['No, I meant the grant report draft.', 'no I meant grant report draft', 'No, sorry, I meant the grant report draft.', 'Oh no, I meant my Grant report draft', 'Jarvis, no, I meant the grant report draft please.', 'No. I meant the grant report draft.', 'Nope, I meant the grant report.']) assert.deepEqual(read(x), { how: 'name', to: items[1] }, x);
// ---- the other one: one other it could have been is taken, more are asked about, none is no correction
assert.deepEqual(read('No, I meant the other task.', { near: ['b', 'v'] }), { how: 'other', to: items[3] }, 'nothing shared with the words he used: the ones just named');
{ const last = { ...moved, id: 'l', title: 'Lab report', args: { todo: 'l', start: '10:00' } }; assert.deepEqual(readCorrection('No, I meant the other one.', { last, items }), { how: 'other', to: items[1] }, 'both are reports'); 
  const four = [...items, { id: 'r', title: 'Annual report' }]; assert.deepEqual(readCorrection('No, I meant the other task.', { last, items: four }).which.map((x) => x.id), ['g', 'r'], 'three it could have been: which one is asked'); }
assert.equal(read('No, I meant the other task.'), null);
// ---- not corrections: his words go on as they are
for (const x of ['No, I meant it kindly.', 'I meant to call Marco.', 'No, I meant to call Marco.', 'No, I meant Friday.', 'No, I meant next week for the visa form.', 'I meant the grant report draft.', 'No, I meant the garden fence.', 'No, I meant the budget review.', 'No.', 'No, not the grant report draft.',
  'Did I mean the grant report draft?', 'No, I meant the grant report draft?', 'She said no, I meant the grant report draft.', 'No, I meant what I said about the grant report draft.', 'No, I meant a report.', 'No, I meant the other day.', 'No, I meant the other side of the visa form.', '', null]) assert.equal(read(x), null, String(x));
// ---- nothing before it to correct, or something a to-do can't be changed for
assert.equal(readCorrection('No, I meant the grant report draft.', { last: null, items }), null);
for (const tool of ['write_note', 'remember_commitment', 'open', 'show_day']) assert.equal(read('No, I meant the grant report draft.', { last: { ...moved, tool } }), null, tool);
assert.equal(read('No, I meant the grant report draft.', { items: items.filter((x) => x.id !== 'g') }), null, 'a private to-do isn\'t given on Claude\'s or Venice\'s route: as said');

// ---- the same change, with the one he meant
assert.deepEqual(redone(moved, items[1]), { tool: 'move_block', args: { todo: 'g', date: 'friday', start: '10:00' } });
assert.deepEqual(redone({ tool: 'update_commitment', args: { id: 'b', status: 'dropped' } }, items[1]), { tool: 'update_commitment', args: { id: 'g', status: 'dropped' } });
assert.deepEqual(redone({ tool: 'schedule_block', args: { title: 'the report', date: 'friday', start: '10:00', minutes: 60 } }, items[1]), { tool: 'schedule_block', args: { todo: 'g', date: 'friday', start: '10:00', minutes: 60 } });
// ---- what was already changed is said
const when = () => 'Friday 27 November, 10:00', now = { title: 'Budget review', status: 'open', due: 1, start: 1 };
assert.equal(stillLine(moved, now, when), '"Budget review" is still on the calendar, Friday 27 November, 10:00.');
assert.equal(stillLine({ ...moved, done: false }, now, when), '', 'it was only shown');
assert.equal(stillLine({ ...moved, tool: 'update_commitment' }, { ...now, status: 'done' }, when), '"Budget review" is still done.'); assert.equal(stillLine({ ...moved, tool: 'update_commitment' }, now, when), '"Budget review" is still due Friday 27 November, 10:00.');
assert.equal(stillLine({ ...moved, tool: 'unschedule_block' }, { ...now, start: null }, when), '"Budget review" is still off the calendar.'); assert.match(stillLine(moved, { ...now, private: true }, when), /^The other one is still/);
assert.equal(stillLine({ ...moved, tool: 'set_priority', args: { todo: 'b', urgent: true } }, now, when), '"Budget review" is still marked urgent.');
// ---- guarantee 1 (his words of 2026-12-31): a correction puts urgent and important back too; any other tag, and a project, only "undo"
assert.deepEqual([{ back: { due: 1 } }, { back: { start: null, minutes: null } }, { back: { status: 'open' } }, { back: { urgent: false, sorted: false } }, { back: { important: true } }, { back: { due: 1, urgent: false } }, { back: {}, task: { tag: {} } }].map(goesBack), [true, true, true, true, true, true, false]);
console.log('a correction put right: passed');
