// BROKEN M27 (the owner, 2026-12-22, replies step 2): no spoken line holds a to-do's code, a tool's name or text
// written for the model.
//   M27: an empty answer after a read is the read worded for him: no ids, no tool's name, no instructions to the model.
// Every read and change the local route can make runs here against the sets' own made-up world (bench/world.mjs, worded
// as the app's tools word theirs), with the model giving no words of its own after a read.
// Made-up sentences only. Written before the change.
import assert from 'node:assert/strict';
import { createLiteRunner, heardText, liteRequest, liteState } from '../lite.mjs';
import { NOW, NEW_ID, PLAN, TODOS, TODOS_L, standIns } from '../bench/world.mjs';

const IDS = [...new Set([...TODOS, ...TODOS_L].map((t) => t.id)), NEW_ID, 'c12', 'x1'];
const TOOL_NAME = /\b[a-z]+_[a-z_]+\b/;
const FOR_MODEL = /This outline is all you are given|\bwhen they ask\b|\bAsk, then\b|\bGive (?:either|its|todo)\b|\(an id\)/i;
const clean = (line, what) => {
  for (const id of IDS) assert.doesNotMatch(line, new RegExp(`(?:^|[^\\w-])${id}(?![\\w-])`), `${what}: no to-do's code (${id}) in "${line}"`);
  assert.doesNotMatch(line, TOOL_NAME, `${what}: no tool's name in "${line}"`);
  assert.doesNotMatch(line, FOR_MODEL, `${what}: nothing written for the model in "${line}"`);
  assert.doesNotMatch(line, /\[[\w-]+\]/, `${what}: no bracketed id in "${line}"`);
};

// ---- heardText, alone
assert.equal(heardText('2 open to-dos due this week:\n- k3f9: Budget review (due today, 18:00)\n- p2x7: Grant report draft (due Friday 27 November, 18:00)'), '2 open to-dos due this week: Budget review (due today, 18:00); Grant report draft (due Friday 27 November, 18:00).');
assert.equal(heardText('To-do list, in outline: 14 open: 3 due today.\nPlanned for today: 10:00 to 11:00 "Budget review" [k3f9].\nThis outline is all you are given of the list: no other title is sent to you. When they ask what is open, find it with list_commitments.'), 'To-do list, in outline: 14 open: 3 due today. Planned for today: 10:00 to 11:00 "Budget review".');
assert.equal(heardText('"Thesis chapter 2" has no block to move. schedule_block places one.'), '"Thesis chapter 2" has no block to move.');
assert.equal(heardText('How long does "Kettle descaling" take? Ask, then give minutes.'), 'How long does "Kettle descaling" take?');
assert.equal(heardText('- Lab meeting (2026-11-25)\n  Bring the slides.'), '- Lab meeting (2026-11-25) Bring the slides.', 'a note\'s title is no id');

// ---- every read with an empty answer after it, and every change, through the lite request on the sets' world
for (const set of ['A', 'L', 'U']) {
  const { tools, blocks } = standIns(set);
  const items = (set === 'L' ? TODOS_L : TODOS).map((t) => ({ ...t }));
  let said = '';
  const tool = (n) => (tools[n] ? { execute: async (a) => tools[n](a) } : null);
  const run = createLiteRunner({ tool, blocks: { schedule_block: async (a) => blocks.schedule_block(a), move_block: async (a) => blocks.move_block(a) }, todos: async () => items, readDaily: async () => '## Plan\n- [ ] Budget review', now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? PLAN : []), dueOf: async () => null });
  const ask = async (s, calls) => {
    said = s;
    const answers = [{ calls }, { content: '' }];
    const chat = async () => { const a = answers.shift() ?? { content: '' }; return { content: a.content ?? '', toolCalls: (a.calls ?? []).map((c, i) => ({ id: `c${i}`, name: c[0], args: JSON.stringify(c[1]) })), usage: null, firstMs: 1 }; };
    return liteRequest({ chat, run, name: 'Office', model: 'm', said: s, state: liteState({ name: 'Office', now: NOW }), now: NOW, items, confirm: async () => true });
  };
  for (const [s, calls] of [
    ['Show me my to-dos.', [['list_commitments', {}]]],
    ['What\'s due this week?', [['list_commitments', { words: 'this week' }]]],
    ['Which to-dos mention the thesis?', [['list_commitments', { words: 'thesis' }]]],
    ['Anything for the kettle?', [['list_commitments', { words: 'kettle' }]]],
    ['Anything on today I should know about?', [['show_day', {}]]],
    ['What do my notes say about the confocal?', [['search_notes', { query: 'confocal' }]]],
    ['Look in the notes for the kettle.', [['search_notes', { query: 'kettle' }]]],
    ['Look at my seminar note for me.', [['read_note', { title: 'Seminar' }]]],
    ['Look at the kettle note for me.', [['read_note', { title: 'Kettle' }]]],
    ['Look at segment.py for me.', [['read_file', { file: 'segment.py' }]]],
    ['Look at kettle.py for me.', [['read_file', { file: 'kettle.py' }]]],
    ['Where would the loader file be?', [['find_files', { name: 'loader' }]]],
    ['Where would the kettle file be?', [['find_files', { name: 'kettle' }]]],
    ['Anything in today\'s note?', [['read_daily', {}]]],
    ['Book an hour for the budget review tomorrow at 11.', [['schedule_block', { todo: 'budget review' }]]],
    ['Move the grant report draft block to 5 pm.', [['move_block', { todo: 'grant report draft' }]]],
    ['Move the thesis chapter block to Friday at 10.', [['move_block', { todo: 'thesis chapter' }]]],
    ['Take the budget review off the calendar.', [['unschedule_block', { todo: 'budget review' }]]],
  ]) {
    const out = await ask(s, calls);
    clean(out.reply, `set ${set}, "${s}" (${out.by})`);
    if (out.shown?.question) clean(out.shown.question, `set ${set}, "${s}", the question`);
  }
}

console.log('spoken ok');
