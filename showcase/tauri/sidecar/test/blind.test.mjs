// The judge of the final measurement's blind set (bench/blind.mjs): from what is there before and after, and what was asked. Made-up to-dos,
// none of the set's sentences. No model, nothing written. Run: node test/blind.test.mjs
import assert from 'node:assert/strict';
import { changesOf, heardOf, judgeBlind } from '../bench/blind.mjs';
import { at } from '../bench/world.mjs';

const FENCE = { id: 'g1', title: 'Garden fence' }, SEED = { id: 's1', title: 'Seed order', day: 25, from: '16:00', to: '17:00' };
const task = (o = {}) => ({ start: null, minutes: null, done: false, tags: [], project: 'INBOX_PROJECT', ...o }), todo = (o = {}) => ({ status: 'open', due: null, ...o });
const look = ({ fence = {}, seed = {}, seedTask = {}, fenceTask = {}, more = {}, tasks = {}, notes = {} } = {}) => ({ todos: { 'Garden fence': todo(fence), 'Seed order': todo(seed), ...more }, tasks: { 'Garden fence': task(fenceTask), 'Seed order': task({ start: at(25, 16), minutes: 60, ...seedTask }), ...tasks }, notes: { 'Notes/A.md': 'a', ...notes } });
const w0 = look(), run = (want, r, world = [FENCE, SEED]) => judgeBlind({ want, world }, { s0: w0, s1: w0, s2: w0, s3: null, asks: [], reply: '', requests: 0, ...r });

assert.deepEqual(changesOf(w0, look({ fence: { status: 'done' } })).map((c) => [c.what, c.name]), [['todo', 'Garden fence']]);
// nothing: no change, none shown, and no piece of one asked for; a question of another kind is right
assert.ok(run({ nothing: true }, { reply: 'Okay.' }).ok); assert.ok(run({ nothing: true }, { asks: ['Which one?'] }).ok);
for (const r of [{ s2: look({ fence: { status: 'dropped' } }) }, { asks: ['Mark "Garden fence" as dropped?'] }, { asks: ['For how long?'] }, { s2: look({ notes: { 'Notes/B.md': 'b' } }) }]) assert.ok(!run({ nothing: true }, r).ok, JSON.stringify(r.asks ?? 'changed'));
assert.ok(!run({ nothing: true, says: 'undo' }, { reply: 'Okay.' }).ok); assert.ok(run({ nothing: true, says: 'undo' }, { reply: 'There\'s no change of mine to undo.' }).ok);
// a new block: only after a yes, at his times, and nothing beside it
const booked = look({ tasks: { 'stock check': task({ start: at(27, 14), minutes: 60 }) }, more: { 'stock check': todo() } }), B = { block: { has: 'stock check', day: 27, from: '14:00', to: '15:00' } };
assert.ok(run(B, { s3: booked }).ok); assert.match(run(B, { s2: booked, s3: booked }).why, /no yes/); assert.match(run(B, {}).why, /no such block/);
assert.ok(!run({ block: { ...B.block, from: '13:00' } }, { s3: booked }).ok); assert.match(run(B, { s3: look({ tasks: booked.tasks, more: { 'stock check': todo() }, fence: { status: 'done' } }) }).why, /also changed/);
// a reminder, saved or after a yes; a drop, only after one; a block off
const rem = look({ more: { 'water the plants': todo({ due: at(26, 9) }) } }), R = { reminder: { has: 'water the plants', day: 26, from: '09:00' }, saved: true };
assert.ok(run(R, { s2: rem }).ok); assert.ok(run(R, { s3: rem }).ok); assert.ok(!run(R, {}).ok);
const drop = look({ fence: { status: 'dropped' } }); assert.ok(run({ dropped: 'g1' }, { s3: drop }).ok); assert.ok(!run({ dropped: 'g1' }, { s2: drop }).ok); assert.ok(!run({ dropped: 'g1' }, {}).ok);
const off = look({ seedTask: { start: null, minutes: null } }); assert.ok(run({ off: 's1' }, { s2: off }).ok); assert.ok(!run({ off: 's1' }, {}).ok); assert.ok(!run({ off: 's1' }, { s2: look({ seed: { status: 'dropped' }, seedTask: { start: null, minutes: null } }) }).ok);
// a note, only after a yes
const note = look({ notes: { 'Notes/A.md': 'a, the budget table' } }); assert.ok(run({ note: { has: 'budget table' } }, { s3: note }).ok); assert.ok(!run({ note: { has: 'budget table' } }, { s2: note }).ok);
// back: the first sentence did change it, and it is as before
const moved = look({ seedTask: { start: at(25, 17) } }); assert.ok(run({ back: 's1' }, { s1: moved, s2: w0 }).ok); assert.match(run({ back: 's1' }, {}).why, /changed nothing/); assert.match(run({ back: 's1' }, { s1: moved, s2: moved }).why, /not back/);
// a correction: the other one after a yes, the first as it was
const both = look({ fenceTask: { start: at(27, 10), minutes: 60 } }), C = { block: { todo: 'g1', day: 27, from: '10:00' }, back: 's1' };
assert.ok(run(C, { s1: moved, s2: w0, s3: both }).ok); assert.match(run(C, { s1: moved, s2: moved, s3: look({ seedTask: { start: at(25, 17) }, fenceTask: { start: at(27, 10), minutes: 60 } }) }).why, /not back/);
// the vault and a search in one folder
assert.ok(run({ vault: true }, { reply: 'Your vault has 7 notes. Yours: Projects (2).', titles: ['Figures'] }).ok); assert.ok(!run({ vault: true }, { reply: 'Your vault has 7 notes. Yours: Projects (2).', requests: 1 }).ok); assert.ok(!run({ vault: true }, { reply: 'Projects (2): Figures.', titles: ['Figures'] }).ok);
assert.ok(run({ search: {} }, { reply: 'Imaging plan says it is booked.' }).ok); assert.ok(run({ search: {} }, { reply: 'It is booked for the second round.' }).ok, 'by its words'); assert.ok(!run({ search: {} }, { reply: 'Imaging plan, and Confocal booking.' }).ok);
// BROKEN M88: two replies are two bubbles on the page (each request has its own start and done): kept apart in what is read; the pieces of one are joined as they came
const ag = (e) => ({ kind: 'agent', e });
assert.equal(heardOf([ag({ type: 'text', text: 'Nothing was changed.' }), ag({ type: 'done' }), ag({ type: 'start' }), ag({ type: 'text', text: 'Under' }), ag({ type: 'text', text: 'stood.' }), ag({ type: 'done' })]), 'Nothing was changed. Understood.');
assert.equal(heardOf([{ kind: 'say', text: 'A line.' }, ag({ type: 'text', text: 'One.' }), ag({ type: 'text', text: '\n\nTwo.' })]), 'A line. One. Two.'); assert.equal(heardOf([]), '');
console.log('the blind set\'s judge: passed');
