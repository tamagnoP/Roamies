// BROKEN M22 and M27 (the owner, 2026-12-22, replies step 2): no spoken line holds a to-do's code, a tool's name or
// text written for the model. BROKEN M29 (his yes after step 2): on Claude's route too, no line holds a to-do's code.
//   M22: a new block's line on the local and Venice routes is the calendar's line for him (its say), never its text
//        for the model ("…, and on the to-do list as c4e21d0").
//   M27: an empty answer after a read is the read worded for him: no ids, no tool's name, no instructions to the model.
// Every read and change the local route can make runs here against the sets' own made-up world (bench/world.mjs, worded
// as the app's tools word theirs), with the model giving no words of its own after a read.
// Made-up sentences only. Written before the change.
import assert from 'node:assert/strict';
import { createLocalRoute } from '../localroute.mjs';
import { createVeniceRoute } from '../veniceroute.mjs';
import { createLiteRunner, heardText, liteRequest, liteState } from '../lite.mjs';
import { createClaimGate } from '../claims.mjs';
import { settingsDefaults } from '../pi.mjs';
import { NOW, NEW_ID, PLAN, TODOS, TODOS_L, standIns } from '../bench/world.mjs';
import { startFakeLocal } from './fakelocal.mjs';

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
    ['Put the poster printing on my calendar tomorrow from 9 to 10.', [['schedule_block', { todo: 'poster printing' }]]],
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

// ---- M22 on the real routes: the calendar's line for him, never its text for the model
const SAY = '"Kettle descaling" is on the calendar Thursday 26 November, 09:00 to 10:00.';
const TEXT = `"Kettle descaling" is on the calendar Thursday 26 November, 09:00 to 10:00, and on the to-do list as ${NEW_ID}.`;
const blockTool = (name) => ({ execute: async (a, ctx) => { if (name === 'schedule_block') { ctx?.onSay?.(SAY); return TEXT; } return `done ${name}`; } });
{
  const fake = await startFakeLocal();
  const d = settingsDefaults('/tmp/x'), s = { ...d, calendar: { ...d.calendar, dayStart: 540, dayEnd: 1080 }, local: { ...d.local, address: fake.address } };
  const route = createLocalRoute({ settings: () => s, userName: 'Office', tool: blockTool, todos: () => [], blocks: () => ({}), confirm: async () => true, now: () => NOW });
  fake.answers.push({ calls: [['schedule_block', { todo: 'kettle descaling' }]] });
  const out = await route.request('Put the kettle descaling on my calendar tomorrow from 9 to 10.');
  assert.equal(out.reply, SAY, 'the local route');
  await fake.close();
}
{
  let n = 0;
  const route = createVeniceRoute({
    venice: { check: async () => null, markOf: () => ({ privacy: 'private', tools: true }), chat: async () => (n++ === 0 ? { content: '', toolCalls: [{ id: 'c1', name: 'schedule_block', args: JSON.stringify({ todo: 'kettle descaling' }) }], usage: null } : { content: '', toolCalls: [], usage: null }) },
    settings: () => settingsDefaults('/tmp/x'), todos: () => [], blocks: () => ({}), now: () => NOW, confirm: async () => true, tool: blockTool,
  });
  const out = await route.request('Put the kettle descaling on my calendar tomorrow from 9 to 10.', { id: 'qwen' });
  assert.equal(out.reply, SAY, 'Venice\'s route');
}
// BROKEN M20: "No open to-do is called …" is never said of a private one, which Venice's route doesn't see
for (const [todos, want] of [
  [[{ id: 'x1', title: 'Boiler service', due: null }], 'No open to-do is called "garden party". Nothing was changed.'],
  [[{ id: 'x1', title: 'Garden party', due: null, private: true }], 'Which to-do do you mean? Nothing was changed.'],
]) {
  const route = createVeniceRoute({
    venice: { check: async () => null, markOf: () => ({ privacy: 'private', tools: true }), chat: async () => ({ content: '', toolCalls: [{ id: 'c1', name: 'unschedule_block', args: JSON.stringify({ todo: 'garden party' }) }], usage: null }) },
    settings: () => settingsDefaults('/tmp/x'), todos: () => todos, blocks: () => ({}), now: () => NOW, confirm: async () => true, tool: blockTool,
  });
  assert.equal((await route.request('Take the garden party off the calendar for now.', { id: 'qwen' })).reply, want);
}
// ---- M29: Claude's route. A bracketed code goes; a sentence that still holds one is not said
{
  const claude = (reply, ids = ['k3f9', 'p2x7', 'c9794d4'], chunks = 0) => {
    let out = '';
    const g = createClaimGate({ emit: (t) => { out += t; }, titles: () => ['Budget review', 'Grant report draft'], ids: () => ids, asked: 'Which of my to-dos are due?' }); // a question: the turned check (2026-12-23, item 2) is not what is tested here
    if (chunks) for (let i = 0; i < reply.length; i += chunks) g.push(reply.slice(i, i + chunks)); else g.push(reply);
    g.end();
    return out;
  };
  for (const [reply, heard] of [
    ['The id is in the outline: c9794d4.\n\nNothing was changed.', 'Nothing was changed.'],
    ['Budget review (k3f9) is due today.', 'Budget review is due today.'],
    ['Budget review [k3f9] is due today. Grant report draft (id: p2x7) is due Friday.', 'Budget review is due today. Grant report draft is due Friday.'],
    ['Your to-do k3f9 is due today. Anything else?', 'Anything else?'],
    ['The new one is c4e21d0. It is due Friday.', 'It is due Friday.'],
    ['Room B2 is free, and Thesis chapter 2 is open. segment.py ran at 10:00.', 'Room B2 is free, and Thesis chapter 2 is open. segment.py ran at 10:00.'],
  ]) for (const n of [0, 3]) {
    const got = claude(reply, undefined, n);
    assert.equal(got.trim(), heard, `claude, "${reply}"${n ? ' in pieces' : ''}`);
    for (const id of ['k3f9', 'p2x7', 'c9794d4', 'c4e21d0']) assert.doesNotMatch(got, new RegExp(`(?:^|[^\\w-])${id}(?![\\w-])`), `claude: no to-do's code in "${got}"`);
    assert.doesNotMatch(got, /^\s/, `claude: nothing blank before the first words of "${got}"`);
  }
}
console.log('spoken ok');
