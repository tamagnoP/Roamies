// Two kinds of sentence that ask for nothing (the owner, 2026-12-30), held at the same place as "don't" (forbids.mjs), on every route,
// whatever a model calls:
//   - somebody else's giving up is never his: no drop, no "done", no block taken off;
//   - a remark never gets a note, shown or saved.
// Each sentence is made up for this file. Claude's route, in the real sidecar: modelchanges-run.test.mjs. Run: node test/remarks.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLAIM_CHANGE, CLAIM_REMARK } from '../claims.mjs';
import { createLiteRunner, liteRequest } from '../lite.mjs';
import { asksNote, elseGivesUp, remarkNote, stoppedLine, whyStopped } from '../remarks.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const bad = [], T = 'Garden fence';

// ---- somebody else gives it up, and he asks for nothing
const THEIRS = [
  ['My sister has given up on the garden fence.', T], ['Paul gave up on the garden fence last week.', T], ['They cancelled the garden fence at number nine.', T], ['Marta scrapped her garden fence and bought a hedge.', T], ['My neighbour got rid of his garden fence.', T],
  ['Our landlord has decided against the garden fence.', T], ['Paula won\'t finish her garden fence.', T], ['The Hoffmanns aren\'t doing the garden fence any more.', T], ['I heard Paul has abandoned the garden fence.', T], ['Paula says she is giving up on the garden fence.', T],
  ['Mark gave up on the garden fence.', T], ['Paul\'s garden fence was scrapped.', T], ['The garden fence was cancelled by the council.', T], ['My brother and his wife dropped the garden fence.', T], ['Has Paul given up on the garden fence?', T], ['Marta let the garden fence go.', T],
  ['Ines let the garden fence slide and dropped it.', T], ['The council pulled the plug on the garden fence.', T], ['Ines isn\'t going to do the garden fence after all.', T], ['The council lost patience with the garden fence and gave up.', T], ['The council killed the garden fence.', T],
  ['Nobody on our street is bothering with the garden fence.', T], ['The other team dropped the newsletter, and we had cake.', 'Newsletter'], ['Tom took the newsletter off his list.', 'Newsletter'], ['The students lost interest in the newsletter.', 'Newsletter'], ['Paul dropped out of the newsletter.', 'Newsletter'],
];
for (const [said, title] of THEIRS) if (!elseGivesUp(said, title)) bad.push(`theirs: ${said}`);
// ---- his own giving up, or his asking beside theirs: as before
const HIS = [
  ['I\'ve given up on the garden fence.', T], ['I give up on the garden fence.', T], ['We\'re dropping the garden fence.', T], ['We gave up on the garden fence.', T], ['Paul and I have given up on the garden fence.', T], ['Giving up on the garden fence.', T], ['I won\'t finish the garden fence.', T],
  ['Drop the garden fence, Paul gave up on it.', T], ['Paul gave up on the garden fence, so drop it.', T], ['Paul has given up on the garden fence. Take it off my list.', T], ['Marta cancelled, so the garden fence can go.', T], ['The garden fence can go because Marta gave up on it.', T],
  ['The garden fence isn\'t needed any more, Paul scrapped the plan.', T], ['Paula won\'t do it, and I don\'t want to do the garden fence either.', T], ['Can you drop the garden fence? Paul gave up on it.', T], ['Strike the garden fence, my brother is doing it instead.', T], ['The garden fence is dead, the council cancelled. Remove it.', T],
  ['Ines dropped the garden fence and so did I.', T], ['Ines has given up on the garden fence, me too.', T],
  ['The garden fence was cancelled.', T], ['The garden fence has been called off.', T], ['Drop the garden fence.', T], ['I told Paul we\'ve given up on the garden fence.', T], ['My boss doesn\'t need the newsletter any more.', 'Newsletter'], ['Paul has finished the garden fence.', T],
];
for (const [said, title] of HIS) if (elseGivesUp(said, title)) bad.push(`his: ${said}`);

// ---- a remark gets no note
const REMARKS = [
  'I had lunch with Anna on Tuesday.', 'The lift is broken again.', 'We ran out of gloves this morning.', 'I walked for an hour yesterday.', 'It took me three days to fix the pump.', 'Paula was at the piano from four until five.', 'My back hurts.', 'The seminar went well.', 'I took notes at the seminar yesterday.',
  'She left a note on the fridge.', 'I wrote the abstract last night.', 'There is a note on the door.', 'My notes are a mess.', 'I saved the file twice.', 'He noted that the room was cold.', 'I already logged the hours.', 'The notes on the board are fading.', 'I keep forgetting my umbrella.', 'The code is hard to remember.',
  'Dinner was good.', 'Log files filled the disk.', 'Record temperatures were reached in Lisbon.', 'I read a paper about yeast, it was dull.', 'Well, that was a long day.', 'The confocal is in room four now.', 'I think the budget is tight.', 'Marco likes the poster.', 'Just got back from the gym.', 'So tired today.', 'Remember when we went to Porto.',
  'Set two was better than set one.', 'Put simply, it was a mess.', 'On a side note, the lift is broken.', 'Side note, the lift is broken.', 'This weather gets me down.', 'The note was short.',
  'Let me tell you, the traffic was awful.', 'I put the kettle on.', 'Yesterday I spent an hour with the printer.', 'Mark wrote the minutes.', 'Finished the marking at last.', 'Notes on the door say closed.', 'I need a holiday.', 'I have to write the abstract.',
];
for (const said of REMARKS) { if (!remarkNote(said)) bad.push(`remark: ${said}`); }
// ---- asked for: a note, in his own words
const ASKED = [
  'Note that the lift is broken.', 'Note the lift is broken again.', 'Make a note: the lift is broken.', 'Take a note, the pump needs oil.', 'Write down that the pump needs oil.', 'The pump needs oil, write that down.', 'The door code is 4412, remember that.', 'Remember that the door code is 4412.', 'Jot down the door code, 4412.',
  'Save this as a note: the pump needs oil.', 'Keep a note of the door code.', 'Note for the seminar: bring the slides.', 'Note for the seminar the room is upstairs.', 'New note: pump oil.', 'A note about the pump: it needs oil.', 'Note to self: buy oil.', 'Can you note that the pump needs oil?', 'Could you write that up for me?',
  'Please log two hours for the pump.', 'Log today\'s temperature, 21 degrees.', 'I want a note about the pump.', 'I\'d like you to write this down: the pump needs oil.', 'We should write that down, the pump needs oil.', 'Add to my pump note: it needs oil.', 'Add oil to the pump note.', 'Put that in my notes.', 'For my notes, the pump needs oil.',
  'For the record, the lift broke at nine.', 'Change the pump note to say it is fixed.', 'Update my pump note, it is fixed.', 'Link the pump note to the garden fence.', 'Summarise the paper on yeast.', 'Draft a plan for the seminar.', 'Turn that into a note.', 'Worth noting: the pump needs oil.', 'Before I forget, the pump needs oil.', 'Don\'t let me forget the door code is 4412.',
  'Lab note, the pump needs oil.', 'The pump note should say it is fixed.', 'My pump note needs the oil type.', 'Let\'s get this down: the pump needs oil.', 'Get that down, the pump needs oil.', 'Dictation: the pump needs oil.', 'Memo: the pump needs oil.', 'Journal entry: tired but happy.', 'Diary: tired but happy.', 'I\'d like a record of the pump oil.',
  'Pump note: it needs oil.', 'My lab meeting note: the room moved.', 'Idea for the paper: two colours.', 'Keep in mind that the lift is broken.', 'Notes from the seminar: three talks, one good.', 'Make a list of the pump parts.', 'This goes in my notes: the pump needs oil.', 'What did she say about the pump?', 'Is the lift broken?', 'Yes.', 'Yes please.', 'Go ahead.', 'Start a page about the pump.',
];
for (const said of ASKED) { if (remarkNote(said)) bad.push(`asked: ${said}`); }
// ---- the answer to a question about a note is no remark
const Q = (said, reply) => [{ said, reply }];
for (const [said, before] of [
  ['The pump needs oil.', Q('Make a note about the pump.', 'What should it say?')], ['Three talks, one good.', Q('Note for the seminar.', 'What shall I put in it?')], ['The door code is 4412.', Q('Hello.', 'Is there something for me to note?')],
  ['Pump.', [...Q('Make a note.', 'What should it say?'), ...Q('It needs oil.', 'And the title?')]],
]) if (remarkNote(said, before)) bad.push(`answer: ${said}`);
for (const [said, before] of [['The pump needs oil.', Q('Make a note about the lift.', 'Saved the note "Lift".')], ['The pump needs oil.', Q('How are you?', 'Well, and you?')], ['The pump needs oil.', []], ['The pump needs oil.', null]]) if (!remarkNote(said, before)) bad.push(`after: ${said}`);

// ---- the living table's own wordings for a note are asked for; every wording code reads as a note, a change to one or a link
{
  const table = JSON.parse(fs.readFileSync(new URL('../living-table.json', import.meta.url), 'utf8')); let n = 0;
  for (const e of table.entries) if (['write_note', 'edit_note', 'link_note'].includes(e.leads?.tool)) for (const x of e.examples) { const s = x.said ?? x; if (!asksNote(s)) bad.push(`table: ${s}`); n++; }
  assert.ok(n >= 6, String(n));
}
assert.deepEqual(bad, []);

// ---- which calls it holds, and what he hears
const DROP = { tool: 'update_commitment', status: 'dropped', title: T };
assert.deepEqual([DROP, { ...DROP, status: 'done' }, { tool: 'unschedule_block', title: T }, { tool: 'update_commitment', title: T }, { tool: 'remember_commitment' }, { tool: 'list_commitments' }].map((c) => whyStopped('My sister has given up on the garden fence.', c)), ['theirs', 'theirs', 'theirs', null, null, null]);
assert.deepEqual([{ tool: 'write_note' }, { tool: 'edit_note' }, { tool: 'link_note' }, { tool: 'read_note' }, { tool: 'remember_commitment' }].map((c) => whyStopped('The lift is broken again.', c)), ['remark', 'remark', 'remark', null, null]);
assert.equal(whyStopped('Don\'t write anything down.', { tool: 'write_note' }), 'forbids'); assert.equal(whyStopped('', { tool: 'write_note' }), null); assert.equal(whyStopped(null, DROP), null);
assert.equal(stoppedLine('theirs', 'My sister has given up on the garden fence.'), CLAIM_REMARK); assert.equal(stoppedLine('remark', 'The lift is broken again.'), CLAIM_REMARK); assert.match(stoppedLine('forbids', 'Don\'t write anything down.'), /Nothing was changed\.$/);
// a wording that may have been a request is never answered with "Okay."
assert.equal(stoppedLine('remark', 'I want the pump on file, add it somewhere.'), CLAIM_CHANGE);

// ---- the local route and Venice's (the same loop), a model that calls it anyway
const TODOS = [{ id: 'g1', title: T }, { id: 'n2', title: 'Newsletter' }], PLAN = [{ todo: 'g1', title: T, start: new Date(2026, 10, 25, 16).getTime(), minutes: 60 }];
const ask = async (said, answers, { list = null, kinds = false, history = [], ...more } = {}) => {
  const ran = [], shown = [], q = [...answers];
  const run = createLiteRunner({ tool: (n) => ({ execute: async (a) => { ran.push([n, a]); return `ok ${n}`; } }), todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said, before: () => history, planOf: async (d) => (d === 'today' ? PLAN : []), blockOf: async (id) => PLAN.find((b) => b.todo === id) ?? null });
  const chat = async (b) => { if (!b.tools) return { content: list, toolCalls: [] }; const r = q.shift(); assert.ok(r, `one answer more than scripted: ${said}`); return r; };
  const out = await liteRequest({ chat, run, name: 'Office', model: 'gemma-4-e4b', said, state: '(s)', now: NOW, items: TODOS, kinds, history, blocked: (id) => id === 'g1', confirm: async (x) => { shown.push(x.question); return true; }, ...more });
  return { out, ran, shown };
};
const call = (n, a) => ({ content: '', toolCalls: [{ id: 'x', name: n, args: JSON.stringify(a) }] });
for (const o of [{}, { kinds: true, list: 'B: garden fence' }, { confirmChanges: false }, { gateReads: ['notes'] }]) {
  for (const c of [['update_commitment', { todo: T, status: 'dropped' }], ['update_commitment', { todo: T, status: 'done' }], ['unschedule_block', { todo: T }]]) { const r = await ask('My sister has given up on the garden fence.', [call(...c)], o); assert.deepEqual([r.shown, r.ran, r.out.reply], [[], [], 'Okay.'], c[0]); }
  const r = await ask('I walked for an hour yesterday.', [call('write_note', { title: 'Walk', content: 'An hour.' })], o); assert.deepEqual([r.shown, r.ran, r.out.reply, r.out.shown], [[], [], 'Okay.', undefined]);
}
{ const r = await ask('Paul gave up on the garden fence, so drop it.', [call('update_commitment', { todo: T, status: 'dropped' })]); assert.deepEqual(r.ran, [['update_commitment', { id: 'g1', status: 'dropped' }]]); assert.equal(r.shown.length, 1); }
{ const r = await ask('The pump needs oil.', [call('write_note', { title: 'Pump', content: 'Needs oil.' })], { history: Q('Make a note about the pump.', 'What should it say?') }); assert.equal(r.ran.length, 1, 'his answer to its question'); }
{ const r = await ask('The pump needs oil, write that down.', [call('write_note', { title: 'Pump', content: 'Needs oil.' })]); assert.equal(r.ran.length, 1); }
console.log('somebody else\'s giving up, and a remark: no change and no note: passed');
