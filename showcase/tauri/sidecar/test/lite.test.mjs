// Local-only build, feature 23: the lite request for the local model (lite.mjs): the opening, the runner, the request
// loop with the checks of checks.mjs (tested on their own in checks.test.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLAIM_CHANGE, CLAIM_REMARK, ONE_AT_A_TIME, asksLocalChange, createRequestCheck } from '../checks.mjs';
import { codeRequest, LITE_NAMES, LITE_TOOLS, WRITTEN_CALL, actionCall, createLiteRunner, dayReply, liteBody, liteRequest, liteState, liteSystem, warmBody, writtenCall } from '../lite.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // a Wednesday
const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();

// ---- the opening is fixed: no time, no state; the tool set is exactly the lite set, by their real names, and none
// of its tools takes a time, a day or a length
assert.equal(liteSystem('Office'), liteSystem('Office'));
assert.doesNotMatch(liteSystem('Office'), /2026|November|14:05/);
assert.deepEqual(LITE_NAMES, ['remember_commitment', 'update_commitment', 'list_commitments', 'schedule_block', 'move_block', 'unschedule_block', 'show_day', 'write_note', 'search_notes', 'read_note', 'read_daily', 'read_file', 'find_files', 'open']);
for (const t of LITE_TOOLS) {
  const fields = Object.keys(t.function.parameters.properties);
  assert.ok(!fields.some((f) => /^(when|day|date|start|end|minutes|from|due|time)$/.test(f)), `${t.function.name}: no time field (${fields})`);
}
assert.match(liteState({ name: 'Office', now: NOW }), /^\(From the app, not said by Office\. Now: Wednesday 25 November 2026, 14:05\.\)$/, 'the state is labelled as the app\'s');
const st = liteState({ name: 'Office', now: NOW, facts: { open: 2, today: 1, week: 1, overdue: 0, none: 1, plan: [{ title: 'Budget review', todo: 'k3f9', start: at(25, 10), minutes: 60 }] } });
assert.match(st, /To-dos: 2 open.*"Budget review" 10:00 to 11:00\.\)$/); assert.doesNotMatch(st, /k3f9/, 'no ids: the model names a to-do by its title');
assert.equal(liteBody('gemma-4-e4b', []).temperature, 0);
assert.deepEqual(liteBody('mlx-community/gemma-4-e4b-it-4bit', []).logit_bias, { 100: -100 }, 'Gemma 4\'s thinking channel is barred');
assert.equal(liteBody('qwen', []).logit_bias, undefined, 'only for a Gemma 4 model');
assert.equal(warmBody('m', 'Office').max_tokens, 1);
assert.deepEqual(warmBody('m', 'Office').messages, [{ role: 'system', content: liteSystem('Office') }], 'the warm-up sends the opening alone');

// ---- the runner: the call and his times, placed by code, become what the real tools take
const TODOS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }, { id: 'c4', title: 'Slides' }];
const PLAN = [{ todo: 'k3f9', title: 'Budget review', start: at(25, 10), minutes: 60 }, { todo: 'p2x7', title: 'Grant report draft', start: at(25, 15), minutes: 60 }];
{
  const seen = [];
  const tool = (n) => ({ execute: async (a) => { seen.push([n, a]); return `ok ${n}`; } });
  let said = '';
  const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '## Plan', now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? PLAN : []), dueOf: async (id) => (id === 'c4' ? { ms: at(27, 0), dayOnly: true } : null), owner: ['Jarvis', 'Office'] });
  const go = (s, name, args) => { said = s; const c = createRequestCheck({ said: s, now: NOW }); return run(name, args, (n, a, o) => c.place(n, a, o)); };
  let r = await go('Remind me in 20 minutes to call Anna.', 'remember_commitment', { text: 'call Anna' });
  assert.deepEqual(seen.pop(), ['remember_commitment', { text: 'call Anna', due: '2026-11-25T14:25:00', kind: 'reminder' }]);
  assert.equal(r.say, 'I\'ll remind you to call Anna at 14:25.');
  r = await go('Add a to-do: finish the slides by Friday.', 'remember_commitment', { text: 'finish the slides', when: 'Monday' });
  assert.deepEqual(seen.pop(), ['remember_commitment', { text: 'finish the slides', due: '2026-11-27', kind: 'commitment' }], 'a time field the model sends anyway is not read');
  assert.equal(r.say, 'Saved "finish the slides", due on Friday 27 November.');
  // BROKEN M18 (replies step 3): a title keeps no date words that code read as its due day, and no leading "the"
  for (const [words, text, title, due] of [
    ['I need to descale the kettle by Monday, put it on my list.', 'descale the kettle by Monday', 'Descale the kettle', '2026-11-30'],
    ['I need to descale the kettle by Monday, put it on my list.', 'Descale the kettle, due Monday.', 'Descale the kettle', '2026-11-30'],
    ['I have to be at the dentist on Friday at 11, put it on my list.', 'on Friday at 11 be at the dentist', 'Be at the dentist', '2026-11-27T11:00:00'],
    ['I need to descale the kettle, put it on my list.', 'the kettle descaling', 'Kettle descaling', undefined],
    ['I need to descale the kettle by Monday, put it on my list.', 'descale the kettle', 'descale the kettle', '2026-11-30'], // nothing to take out: his model's words as they are
    ['I need to read chapter 2, put it on my list.', 'read chapter 2', 'read chapter 2', undefined],
  ]) {
    await go(words, 'remember_commitment', { text });
    assert.deepEqual(seen.pop(), ['remember_commitment', { text: title, ...(due ? { due } : {}), kind: 'commitment' }], words);
  }
  // a reminder says its time once
  r = await go('Remind me on Friday at 11 to ring the plumber.', 'remember_commitment', { text: 'ring the plumber on Friday at 11' });
  assert.deepEqual(seen.pop(), ['remember_commitment', { text: 'ring the plumber', due: '2026-11-27T11:00:00', kind: 'reminder' }]);
  assert.equal(r.say, 'I\'ll remind you to ring the plumber on Friday 27 November, 11:00.');
  assert.deepEqual(await go('New task: order antibodies, due next Monday.', 'remember_commitment', { text: 'order antibodies' }), { ask: 'Monday the 30th or Monday the 7th? Nothing was changed yet.' });
  assert.deepEqual(await go('Remind me to call Anna.', 'remember_commitment', { text: 'call Anna' }), { ask: 'When should I remind you? Nothing was changed.' });
  r = await go('I\'m done with the budget review.', 'update_commitment', { todo: 'the budget review', status: 'done' });
  assert.deepEqual(seen.pop(), ['update_commitment', { id: 'k3f9', status: 'done' }]); assert.equal(r.say, '"Budget review" is done.');
  assert.deepEqual(await go('I\'m done with the poster.', 'update_commitment', { todo: 'poster', status: 'done' }), { ask: 'No open to-do is called "poster". Nothing was changed.' }); // BROKEN M20: "which" only when one could be meant
  await go('The slides are now due Monday.', 'update_commitment', { todo: 'slides' }); assert.deepEqual(seen.pop(), ['update_commitment', { id: 'c4', due: '2026-11-30' }]);
  await go('Move the slides from Friday to Monday.', 'update_commitment', { todo: 'slides' }); assert.deepEqual(seen.pop(), ['update_commitment', { id: 'c4', due: '2026-11-30' }]);
  assert.deepEqual(await go('Move the slides from Thursday to Monday.', 'update_commitment', { todo: 'slides' }), { ask: 'Which to-do do you mean? Nothing was changed.' }, 'it isn\'t due Thursday');
  await go('Put the ethics form on my calendar tomorrow from 10 to 11.', 'schedule_block', { todo: 'ethics form' });
  assert.deepEqual(seen.pop(), ['schedule_block', { title: 'ethics form', date: 'tomorrow', start: '10:00', end: '11:00' }], 'no to-do of that title: a new block');
  await go('Schedule 45 minutes for the grant report draft tomorrow at 11.', 'schedule_block', { todo: 'grant report draft' });
  assert.deepEqual(seen.pop(), ['schedule_block', { todo: 'p2x7', date: 'tomorrow', start: '11:00', minutes: 45 }]);
  assert.deepEqual(await go('Book the thesis chapter for Friday.', 'schedule_block', { todo: 'thesis chapter' }), { ask: 'What time? For how long? Nothing was changed.' });
  // Round 3 (Venice's bench, W2 and W3): his whole sentence as a new block's title: his times are still read, and the
  // title is its own words
  await go('Block Monday from 10 to 12 for the figure revisions.', 'schedule_block', { todo: 'Block Monday from 10 to 12 for the figure revisions' });
  assert.deepEqual(seen.pop(), ['schedule_block', { title: 'figure revisions', date: 'monday', start: '10:00', end: '12:00' }]);
  // BROKEN M62 (the living table, step 4): what he asks to be done with the time is no title: nothing is shown, code asks what goes there
  for (const [s, todo] of [['Clear Thursday from one to three.', 'Clear Thursday'], ['Clear Thursday from one to three.', 'Clear'], ['Free up Friday from 1 to 3.', 'free up'], ['Block it out on Friday from 1 to 3.', 'Block it out'], ['Keep Friday from 1 to 3 free.', 'keep free'], ['Please book Friday from 1 to 3.', 'Booking']])
    assert.deepEqual(await go(s, 'schedule_block', { todo }), { ask: 'What goes on the calendar? Nothing was changed.' }, `${s} ${todo}`);
  assert.equal(seen.length, 0);
  for (const [s, todo] of [['Book Friday from 1 to 3 to write.', 'Write'], ['Book Friday from 1 to 3 for the clear-out.', 'Clear-out'], ['Book Friday from 1 to 3 to clear the bench.', 'Clear the bench'], ['Book Friday from 1 to 3 for lunch.', 'Lunch'], ['Book Friday from 1 to 3 for planning.', 'Planning']]) { await go(s, 'schedule_block', { todo }); assert.deepEqual(seen.pop(), ['schedule_block', { title: todo, date: 'friday', start: '13:00', end: '15:00' }], s); }
  // BROKEN M67 (the owner, 2026-12-27): another person's calendar is not his: nothing is shown, whatever the model calls it
  const NOT_YOURS = { ask: 'I can only change your own calendar. Nothing was changed.', by: 'code' };
  for (const [s, todo] of [['Put it on Dana\'s calendar tomorrow from 11 to 12.', 'Dana'], ['Put it on Dana’s calendar tomorrow from 11 to 12.', 'it'], ['Put the stock check into my wife\'s calendar tomorrow from 11 to 12.', 'stock check'], ['Put the stock check on her calendar tomorrow from 11 to 12.', 'stock check'], ['Add the budget review to Dana and Marco\'s work calendar tomorrow at 3.', 'budget review'], ['Put the stock check on Danas calendar tomorrow from 11 to 12.', 'stock check'], ['Put the stock check in James\' diary tomorrow from 11 to 12.', 'stock check'], ['Put it on Dana\'s calendar tomorrow.', 'Dana']]) assert.deepEqual(await go(s, 'schedule_block', { todo }), NOT_YOURS, s);
  assert.deepEqual(await go('Move the budget review on Dana\'s calendar to 4.', 'move_block', { todo: 'budget review' }), NOT_YOURS); assert.deepEqual(await go('Take the budget review off Dana\'s calendar.', 'unschedule_block', { todo: 'budget review' }), NOT_YOURS);
  assert.equal(seen.length, 0);
  // his own: "my", "the", a day's, both his and another's, and a person who is only what the block is about
  for (const [s, todo] of [['Put the stock check into tomorrow\'s calendar from 11 to 12.', 'stock check'], ['Put the stock check on my calendar tomorrow from 11 to 12.', 'stock check'], ['Put lunch with Dana on the calendar tomorrow from 11 to 12.', 'lunch with Dana'], ['Put Dana\'s talk in my calendar tomorrow from 11 to 12.', 'Dana\'s talk'], ['Book tomorrow from 11 to 12 for Dana\'s calendar clean-up.', 'Dana\'s calendar clean-up'], ['Put the stock check on my calendar and on Dana\'s calendar tomorrow from 11 to 12.', 'stock check'], ['Put the stock check on Office\'s calendar tomorrow from 11 to 12.', 'stock check']])
    { await go(s, 'schedule_block', { todo }); assert.deepEqual(seen.pop(), ['schedule_block', { title: todo, date: 'tomorrow', start: '11:00', end: '12:00' }], s); }
  await go('Book half an hour for the email backlog tomorrow at 4.', 'schedule_block', { todo: 'Book half an hour for the email backlog tomorrow at 4' });
  assert.deepEqual(seen.pop(), ['schedule_block', { title: 'email backlog', date: 'tomorrow', start: '16:00', minutes: 30 }]);
  await go('Book an hour for the Friday seminar prep tomorrow at 3.', 'schedule_block', { todo: 'Friday seminar prep' });
  assert.deepEqual(seen.pop(), ['schedule_block', { title: 'Friday seminar prep', date: 'tomorrow', start: '15:00', minutes: 60 }], 'a title with a day in it that isn\'t his time: as it is');
  await go('Move the grant report draft from 3 to half past four.', 'move_block', { todo: 'grant report draft' });
  assert.deepEqual(seen.pop(), ['move_block', { todo: 'p2x7', start: '16:30' }], 'the block at 3 starts at half past four');
  await go('Move the 3 o\'clock from 3 to 5.', 'move_block', { todo: 'the 3 o\'clock' }); assert.deepEqual(seen.pop(), ['move_block', { todo: 'p2x7', start: '17:00' }], 'no title: the only block there');
  assert.deepEqual(await go('Move the budget review from 3 to 5.', 'move_block', { todo: 'budget review' }), { ask: 'Which block do you mean? Nothing was changed.' }, 'the title and the time disagree');
  assert.deepEqual(await go('Move it from 4 to 5.', 'move_block', { todo: 'it' }), { ask: 'Which block do you mean? Nothing was changed.' }, 'nothing there');
  // BROKEN M61: the day or hour he says is where the block is: taken off when it is there, asked about when it isn't
  for (const s of ['Take the budget review out of today for now, I\'ll find another slot later.', 'Take the budget review at 10 off for now.']) { await go(s, 'unschedule_block', { todo: 'budget review' }); assert.deepEqual(seen.pop(), ['unschedule_block', { todo: 'k3f9' }], s); }
  for (const s of ['Take the budget review out of tomorrow for now.', 'Take the budget review at 11 off for now.']) assert.deepEqual(await go(s, 'unschedule_block', { todo: 'budget review' }), { ask: 'Which block do you mean? Nothing was changed.' }, s);
  await go('Push the budget review to Thursday at 9.', 'move_block', { todo: 'budget review' }); assert.deepEqual(seen.pop(), ['move_block', { todo: 'k3f9', date: 'thursday', start: '09:00' }]);
  assert.deepEqual(await go('Move the poster to Thursday.', 'move_block', { todo: 'poster' }), { ask: 'No open to-do is called "poster". Nothing was changed.' });
  assert.deepEqual(await go('Take the garden party off the calendar for now.', 'unschedule_block', { todo: 'the garden party.' }), { ask: 'No open to-do is called "garden party". Nothing was changed.' });
  for (const todo of ['it', 'that one', 'the first one', 'the block', '']) assert.deepEqual(await go('Take it off the calendar for now.', 'unschedule_block', { todo }), { ask: 'Which to-do do you mean? Nothing was changed.' }, `${todo}: no name was said`);
  await go('Take the grant report draft off the calendar.', 'unschedule_block', { todo: 'grant report draft' }); assert.deepEqual(seen.pop(), ['unschedule_block', { todo: 'p2x7' }]);
  await go('What have I got on Thursday?', 'show_day', {}); assert.deepEqual(seen.pop(), ['show_day', { date: 'thursday' }]);
  await go('Do I have any to-dos due tomorrow?', 'list_commitments', {}); assert.deepEqual(seen.pop(), ['list_commitments', { due: 'tomorrow' }]);
  await go('Note: the seminar is on Friday at 3.', 'write_note', { title: 'Seminar', content: 'The seminar is on Friday at 3.' }); assert.deepEqual(seen.pop(), ['write_note', { title: 'Seminar', content: 'The seminar is on Friday at 3.' }], 'times in a note stay in its text');
  await go('Open Zotero.', 'open', { app: 'Zotero' }); assert.deepEqual(seen.pop(), ['open', { target: 'Zotero' }]);
  { // BROKEN M11 (O6): a link is asked with the note's and the to-do's titles, never "Run link_note?" or an id
    const asked = [];
    said = 'Link my Lab meeting note to the thesis chapter.'; const c = createRequestCheck({ said, now: NOW });
    const r = await run('link_note', { title: 'Lab meeting', task: 't5' }, (n, a, o) => c.place(n, a, o), undefined, { confirm: async ({ question }) => { asked.push(question); return false; } });
    assert.deepEqual([r.declined, asked], ['no', ['Link the note "Lab meeting" to "Thesis chapter 2"?']]);
    assert.ok(!seen.some(([n]) => n === 'link_note'), 'nothing linked without a yes');
  }
  assert.deepEqual(await go('Read my daily note.', 'read_daily', {}), { ok: true, text: '## Plan' });
  // feature 14: the file tools read; no time is placed for them, even with a day in his words
  await go('Read the notes from Friday in segment.py.', 'read_file', { file: 'segment.py' }); assert.deepEqual(seen.pop(), ['read_file', { path: 'segment.py' }]);
  await go('Find my loader file.', 'find_files', { name: 'loader' }); assert.deepEqual(seen.pop(), ['find_files', { name: 'loader' }]);
  assert.equal(seen.length, 0, 'nothing else ran');
  const blocks = { schedule_block: async (a) => ({ text: 'for the model', say: `"${a.title}" is on the calendar.` }) };
  said = 'Book the poster tomorrow at 2 for an hour.';
  const c = createRequestCheck({ said, now: NOW });
  r = await createLiteRunner({ tool, blocks, now: () => NOW, said: () => said })('schedule_block', { todo: 'Poster' }, (n, a, o) => c.place(n, a, o));
  assert.equal(r.say, '"Poster" is on the calendar.', 'the calendar\'s own line for him');
  const broken = createLiteRunner({ tool: () => ({ execute: async () => { throw new Error('No commitment with id k3f9.'); } }), todos: async () => TODOS, now: () => NOW });
  assert.deepEqual(await broken('update_commitment', { todo: 'budget review', status: 'done' }), { ok: false, text: 'No commitment with id k3f9.' });
}

// ---- feature 14: "read <file name>", decided by code: read first, the model only words the answer; a refusal is said
{
  const ran = [];
  const run = async (name, args) => { ran.push([name, args]); return args.file === 'segment.py' ? { ok: true, text: '~/p/segment.py (20 bytes):\n\nthreshold = 0.6\n\n[End of the file.]' } : { ok: false, text: 'There\'s no file called "nope.py" in Office\'s project folders.' }; };
  const fake2 = (answers) => { const bodies = []; return { bodies, chat: async (body) => { bodies.push(JSON.parse(JSON.stringify(body))); const a = answers.shift() ?? { content: '' }; return { content: a.content ?? '', toolCalls: [], usage: null }; } }; };
  const f = fake2([{ content: 'It sets the threshold to 0.6.' }]);
  let out = await liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said: 'Read segment dot py.', state: liteState({ name: 'Office', now: NOW }), now: NOW });
  assert.deepEqual([out.reply, out.calls.map((c) => [c.name, c.by]), ran.pop()], ['It sets the threshold to 0.6.', [['read_file', 'code']], ['read_file', { file: 'segment.py' }]]);
  assert.equal(f.bodies[0].messages.at(-1).role, 'tool'); assert.match(f.bodies[0].messages.at(-1).content, /threshold = 0\.6/);
  const g = fake2([]);
  out = await liteRequest({ chat: g.chat, run, name: 'Office', model: 'm', said: 'Read nope.py', state: liteState({ name: 'Office', now: NOW }), now: NOW });
  assert.deepEqual([out.by, out.reply, g.bodies.length], ['code', 'There\'s no file called "nope.py" in Office\'s project folders.', 0]);
}

// ---- the request: a fake server answers in turn
const fake = (answers) => {
  const bodies = [];
  return { bodies, chat: async (body) => { bodies.push(JSON.parse(JSON.stringify(body))); const a = answers.shift() ?? { content: '' }; return { content: a.content ?? '', toolCalls: (a.calls ?? []).map((c, i) => ({ id: `c${bodies.length}_${i}`, name: c[0], args: JSON.stringify(c[1]) })), usage: { prompt_tokens: 10 }, firstMs: 5, noStreamRetries: a.retried ?? 0 }; } };
};
const okRun = async (name, args, place) => { const p = place(name, args, {}); if (p.ask) return p; return { ok: true, text: `ran ${name}`, ...(['remember_commitment', 'schedule_block', 'move_block', 'update_commitment', 'unschedule_block', 'write_note', 'open'].includes(name) ? { say: `${name} line` } : {}) }; };
const state1 = liteState({ name: 'Office', now: NOW }), state2 = liteState({ name: 'Office', now: NOW + 3600_000 });
{
  // a write tool: the line for him is code's, and the model is not asked again
  const f = fake([{ calls: [['update_commitment', { todo: 'budget review', status: 'done' }]] }]);
  const out = await liteRequest({ chat: f.chat, run: okRun, name: 'Office', model: 'm', said: 'I\'m done with the budget review.', state: state1, now: NOW });
  assert.equal(out.by, 'tools'); assert.equal(out.reply, 'update_commitment line'); assert.equal(f.bodies.length, 1);
  assert.equal(f.bodies[0].transient_context.endsWith('Office: I\'m done with the budget review.'), true, 'his newest message is the transient part');
  // the opening is the same, byte for byte, at another time and with another state
  const g = fake([{ content: 'Hello.' }]);
  await liteRequest({ chat: g.chat, run: okRun, name: 'Office', model: 'm', said: 'Hi.', state: state2, history: [{ said: 'a', reply: 'b' }] });
  assert.equal(JSON.stringify(g.bodies[0].messages), JSON.stringify(f.bodies[0].messages));
  assert.equal(JSON.stringify(g.bodies[0].tools), JSON.stringify(LITE_TOOLS));
  assert.match(g.bodies[0].transient_context, /^Earlier in this conversation:\nOffice: a\nYou: b\n\n\(From the app/);
}
{
  // a time the action needs and he didn't say: the code-worded question, nothing run, the model not asked again
  const f = fake([{ calls: [['schedule_block', { todo: 'literature search' }]] }]);
  const out = await liteRequest({ chat: f.chat, run: okRun, name: 'Office', model: 'm', said: 'Book the literature search on Monday.', state: state1, now: NOW });
  assert.deepEqual([out.by, out.reply, f.bodies.length], ['ask', 'What time? For how long? Nothing was changed.', 1]);
  // a time that can't be placed for the action
  const g = fake([{ calls: [['update_commitment', { todo: 'budget review', status: 'done' }]] }]);
  const out2 = await liteRequest({ chat: g.chat, run: okRun, name: 'Office', model: 'm', said: 'Mark the budget review done and book the poster tomorrow at 2.', state: state1, now: NOW });
  assert.deepEqual([out2.by, out2.reply], ['ask', 'I couldn\'t place "tomorrow" and "2" for that. Nothing was changed: could you say it again?']);
}
{
  // two changes in one request: neither runs, a code-worded line asks for one at a time
  const f = fake([{ calls: [['update_commitment', { todo: 'budget review', status: 'done' }], ['remember_commitment', { text: 'call home' }]] }]);
  let ran = 0;
  const out = await liteRequest({ chat: f.chat, run: async (...a) => { ran++; return okRun(...a); }, name: 'Office', model: 'm', said: 'Mark the budget review done and add a to-do to call home.', state: state1, now: NOW });
  assert.deepEqual([out.by, out.reply, ran], ['one', ONE_AT_A_TIME, 0]);
  // a read and a change together are one change
  const g = fake([{ calls: [['show_day', {}], ['open', { app: 'Zotero' }]] }]);
  const out2 = await liteRequest({ chat: g.chat, run: okRun, name: 'Office', model: 'm', said: 'Open Zotero and tell me what is on today.', state: state1, now: NOW });
  assert.notEqual(out2.by, 'one'); assert.match(out2.reply, /^open line/);
}
{
  // a claim with no tool result behind it is replaced
  const f = fake([{ content: 'I have marked the budget review as done.' }]);
  const out = await liteRequest({ chat: f.chat, run: okRun, name: 'Office', model: 'm', said: 'Mark the budget review done.', state: state1 });
  assert.deepEqual([out.by, out.reply], ['replaced', CLAIM_CHANGE], 'BROKEN M13: the owner\'s line');
  // a read the model chose, then its answer, which may stand
  const g = fake([{ calls: [['show_day', {}]] }, { content: 'You have the lab meeting at 9.' }]);
  const out2 = await liteRequest({ chat: g.chat, run: okRun, name: 'Office', model: 'm', said: 'Anything on Thursday I should know about?', state: state1 });
  assert.deepEqual([out2.by, out2.reply, g.bodies.length], ['model', 'You have the lab meeting at 9.', 2]);
  assert.equal(g.bodies[1].messages[1].content, g.bodies[0].transient_context, 'later calls carry his message as an ordinary one');
  // looking up a day, decided by code: show_day runs and code words the day; no model call (the owner, 2026-11-27)
  const g2 = fake([{ content: 'You have the lab meeting at 9.' }]);
  const out4 = await liteRequest({ chat: g2.chat, run: async () => ({ ok: true, text: 'Thursday 27 November:\n09:00 to 10:00 (60 min): Lab meeting [m1]\n10:30 to 11:00: taken by a task of their own in Super Productivity' }), name: 'Office', model: 'm', said: 'What\'s on Thursday?', state: state1 });
  assert.deepEqual([out4.by, out4.reply, g2.bodies.length, out4.calls], ['code', 'Thursday 27 November: 09:00 to 10:00, Lab meeting; 10:30 to 11:00, taken by a task of their own in Super Productivity.', 0, [{ name: 'show_day', args: {}, ok: true, by: 'code' }]]);
  assert.equal(dayReply('Nothing is on the calendar Friday 28 November.'), 'Nothing is on the calendar Friday 28 November.');
  // the owner, 2026-12-14: one source for the matrix — the tags in Super Productivity. The matrix asked in so many
  // words is read_app what=matrix, by code, its line code's own; show_matrix is retired.
  const mx = fake([{ content: 'I can sort them for you.' }]), ran = [];
  const outM = await liteRequest({ chat: mx.chat, run: async (n, a) => { ran.push([n, a]); return { ok: true, text: 'In Super Productivity — Urgent and important: 2; important, not urgent: 1; urgent, not important: 0; neither: 3.' }; }, name: 'Office', model: 'm', said: 'How do my to-dos sort in the matrix?', state: state1 });
  assert.deepEqual([outM.by, outM.reply, mx.bodies.length, ran], ['code', 'In Super Productivity — Urgent and important: 2; important, not urgent: 1; urgent, not important: 0; neither: 3.', 0, [['read_app', { what: 'matrix' }]]]);
  // Round 4, E3 (the owner, 2026-12-13): what is kept in Super Productivity, read by code on every route — the tool
  // is read_app, its line is code's own, and no model is asked.
  const ap = fake([{ content: 'I can look that up.' }]), apRan = [];
  const outA = await liteRequest({ chat: ap.chat, run: async (n, a) => { apRan.push([n, a]); return { ok: true, text: '2 in your inbox: Ring the lab, Order the slides.' }; }, name: 'Office', model: 'm', said: 'What is in my inbox?', state: state1 });
  assert.deepEqual([outA.by, outA.reply, ap.bodies.length], ['code', '2 in your inbox: Ring the lab, Order the slides.', 0]);
  assert.deepEqual(apRan, [['read_app', { what: 'inbox' }]]);
  const ap2 = fake([{ content: 'x' }]), apRan2 = [];
  const outA2 = await liteRequest({ chat: ap2.chat, run: async (n, a) => { apRan2.push([n, a]); return { ok: true, text: 'Thesis: 3 open, Grant report draft, Thesis chapter 2, Budget review.' }; }, name: 'Office', model: 'm', said: 'What tasks are in my thesis project?', state: state1 });
  assert.deepEqual([outA2.by, apRan2, ap2.bodies.length], ['code', [['read_app', { what: 'project', name: 'thesis' }]], 0]);
  assert.equal(dayReply('Friday 28 November:\n09:00 to 10:00 (60 min): Lab meeting [m1]\nThe sync with Super Productivity is late.'), 'Friday 28 November: 09:00 to 10:00, Lab meeting. The sync with Super Productivity is late.');
  // an empty answer after a read the model chose: the result worded for him (BROKEN M27): a day as code words it
  const h = fake([{ calls: [['show_day', {}]] }, { content: '' }]);
  const out3 = await liteRequest({ chat: h.chat, run: async () => ({ ok: true, text: 'Thursday:\n09:00 to 10:00 (60 min): Lab meeting [m1]' }), name: 'Office', model: 'm', said: 'Anything on Thursday I should know about?', state: state1 });
  assert.equal(out3.reply, 'Thursday: 09:00 to 10:00, Lab meeting.');
}
{
  // a tool that isn't in the lite set is refused
  const f = fake([{ calls: [['run_command', { cmd: 'ls' }]] }, { content: 'I can\'t do that here.' }]);
  const out = await liteRequest({ chat: f.chat, run: okRun, name: 'Office', model: 'm', said: 'List my files.', state: state1 });
  assert.equal(out.calls[0].ok, false); assert.equal(out.reply, 'I can\'t do that here.');
  // steps run out
  const h = fake(Array.from({ length: 9 }, () => ({ calls: [['show_day', {}]] })));
  const out3 = await liteRequest({ chat: h.chat, run: okRun, name: 'Office', model: 'm', said: 'Anything on today I should know?', state: state1, maxSteps: 2 });
  assert.equal(out3.by, 'steps'); assert.equal(h.bodies.length, 3);
  // the no-stream retries are counted
  const k = fake([{ retried: 1, calls: [['open', { app: 'Zotero' }]] }]);
  assert.equal((await liteRequest({ chat: k.chat, run: okRun, name: 'Office', model: 'm', said: 'Could you get Zotero up for me?', state: state1 })).noStreamRetries, 1);
}
{
  // a tool call written out as text, by its shape: never shown, spoken or run; a code-worded line instead
  for (const x of ['unschedule_block{todo:<|"|>Grant report draft<|"|>}', 'open(app="Zotero")', 'show_day()', 'call:move_block{todo:"x"}', '{"name":"open","arguments":{}}', '```json\n{"tool_calls":[]}', '<|tool_call>call:x{}<tool_call|>', 'make_tea {cups: 2}']) assert.ok(writtenCall(x), x);
  for (const x of ['You have the lab meeting at 9.', 'It defines split(threshold=0.6) to cut cells.', 'The file sets {threshold: 0.6} near the top.', 'Friday (the 28th) is free.', '"Budget review" is off the calendar.']) assert.ok(!writtenCall(x), x);
  let ran = 0;
  const f = fake([{ content: 'unschedule_block{todo:<|"|>Grant report draft<|"|>}' }]);
  const out = await liteRequest({ chat: f.chat, run: async (...a) => { ran++; return okRun(...a); }, name: 'Office', model: 'm', said: 'Take the grant report draft off my calendar.', state: state1 });
  assert.deepEqual([out.by, out.reply, ran, out.written], ['written', WRITTEN_CALL, 0, true]);
  // after a read the model chose
  const g2 = fake([{ calls: [['show_day', {}]] }, { content: 'open_app{name: "Zotero"}' }]);
  const out2 = await liteRequest({ chat: g2.chat, run: okRun, name: 'Office', model: 'm', said: 'Anything on today?', state: state1 });
  assert.deepEqual([out2.by, out2.reply], ['written', WRITTEN_CALL]);
}
{
  // what code decided is saved at once; a change the model chose is shown first, and saved only on a yes
  const seen = [], asked = [];
  const tool = (n) => ({ execute: async (a) => { seen.push([n, a]); return `ok ${n}`; } });
  let said = '';
  const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? PLAN : []), dueOf: async () => null });
  const req = (s, answers, o = {}) => { said = s; const f = fake(answers); return liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said: s, state: state1, now: NOW, items: TODOS, ...o }).then((out) => ({ out, f })); };
  const answer = (a) => async (p) => { asked.push(p.question); return a; };

  // a reminder code reads whole: no model call
  let { out, f } = await req('Remind me at half past four to pick up the parcel.', []);
  assert.deepEqual([out.by, out.reply, f.bodies.length], ['code', 'I\'ll remind you to pick up the parcel at 16:30.', 0]);
  assert.deepEqual(seen.pop(), ['remember_commitment', { text: 'pick up the parcel', due: '2026-11-25T16:30:00', kind: 'reminder' }]);
  // the persona's name before it (localroute.mjs passes settings' persona.name)
  ({ out, f } = await req('Jarvis, please remind me at half past four to pick up the parcel.', [], { persona: 'Jarvis' }));
  assert.deepEqual([out.by, f.bodies.length], ['code', 0]); assert.equal(seen.pop()[1].text, 'pick up the parcel');
  assert.match(fs.readFileSync(new URL('../localroute.mjs', import.meta.url), 'utf8'), /persona: s\.persona\?\.name \?\? ''/);
  // one it can't read whole goes to the model, and "remind me" still decides: saved at once
  ({ out, f } = await req('Remind me tomorrow to buy milk.', [{ calls: [['remember_commitment', { text: 'buy milk' }]] }], { confirm: answer(null) }));
  assert.deepEqual([out.by, f.bodies.length, asked.length], ['tools', 1, 0]); assert.deepEqual(seen.pop(), ['remember_commitment', { text: 'buy milk', due: '2026-11-26', kind: 'reminder' }]);

  // code decided a due time for a to-do named whole: done by code alone, no model call (the owner, 2026-11-27)
  ({ out, f } = await req('The grant report draft is now due on Tuesday.', [{ calls: [['move_block', { todo: 'Grant report draft' }]] }], { confirm: answer(null) }));
  assert.deepEqual(seen.pop(), ['update_commitment', { id: 'p2x7', due: '2026-12-01' }]);
  assert.deepEqual([out.by, out.reply, out.calls[0].by, asked.length, f.bodies.length], ['code', '"Grant report draft" is now due on Tuesday 1 December.', 'code', 0, 0]);
  // The owner, 2026-12-26: the day only stated is shown for a yes, still with no model call; J5's "now" is saved at once
  for (const [yes, by, saved] of [[true, 'code', 1], [false, 'declined', 0], [null, 'unanswered', 0]]) {
    ({ out, f } = await req('The grant report draft is due on Tuesday.', [{ content: 'x' }], { confirm: answer(yes) }));
    assert.deepEqual([out.by, asked.pop(), f.bodies.length, seen.length], [by, 'Make "Grant report draft" due on Tuesday 1 December?', 0, saved], String(yes));
    if (saved) assert.deepEqual([seen.pop(), out.reply], [['update_commitment', { id: 'p2x7', due: '2026-12-01' }], '"Grant report draft" is now due on Tuesday 1 December.']);
  }
  ({ out, f } = await req('The budget review is due on Friday now.', [{ content: 'x' }], { confirm: answer(null) }));
  assert.deepEqual([out.by, asked.length, f.bodies.length, seen.pop()], ['code', 0, 0, ['update_commitment', { id: 'k3f9', due: '2026-11-27' }]]);
  // BROKEN M39: a sentence that only mentions the day goes to the model, and code saves nothing
  for (const said of ['The grant report draft is not due on Tuesday.', 'Marco thinks the grant report draft is due on Tuesday.', 'Can I finish the grant report draft by Tuesday?', 'Don\'t make the grant report draft due on Tuesday.']) {
    ({ out, f } = await req(said, [{ content: 'Right.' }], { confirm: answer(null) }));
    assert.deepEqual([out.by === 'code', f.bodies.length, seen.length], [false, 1, 0], said);
  }
  // mark done and off the calendar: the same
  ({ out, f } = await req('Mark the budget review as done.', [{ content: 'should not be asked' }]));
  assert.deepEqual([seen.pop(), out.by, f.bodies.length], [['update_commitment', { id: 'k3f9', status: 'done' }], 'code', 0]); assert.match(out.reply, /Budget review/);
  ({ out, f } = await req('Take the grant report draft off the calendar.', [{ content: 'unschedule_block{todo:<|"|>Grant report draft<|"|>}' }]));
  assert.deepEqual([seen.pop(), out.by, out.reply, f.bodies.length], [['unschedule_block', { todo: 'p2x7' }], 'code', 'ok unschedule_block', 0]);
  // a due time code can't place: code's question, still no model call, nothing saved
  ({ out, f } = await req('The grant report draft is now due.', [{ content: 'x' }]));
  assert.deepEqual([out.by, f.bodies.length, seen.length], ['ask', 0, 0]);
  // round 2, item 6: a new to-do with its text in his words: code alone, no model call
  ({ out, f } = await req('Add a to-do to call the clinic.', [{ calls: [['remember_commitment', { text: 'call the clinic' }]] }]));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()], ['code', 0, ['remember_commitment', { text: 'Call the clinic', kind: 'commitment' }]]);
  assert.equal(out.reply, 'Saved "Call the clinic".');
  ({ out, f } = await req('New task: order antibodies, due next Monday.', [{ content: 'x' }]));
  assert.deepEqual([out.by, out.reply, f.bodies.length, seen.length], ['ask', 'Monday the 30th or Monday the 7th? Nothing was changed yet.', 0, 0], 'which Monday: code asks, nothing saved');
  // a new to-do code can't read (two requests): the model is asked, and its change shown for a yes
  ({ out, f } = await req('Add a to-do: book the venue, then email Bo.', [{ calls: [['remember_commitment', { text: 'book the venue' }]] }]));
  assert.deepEqual([out.by, f.bodies.length, seen.length], ['unanswered', 1, 0]);
  // round 2, item 6: a block for an open to-do named whole, all its times said: booked by code; moved when on the calendar
  ({ out, f } = await req('Schedule 45 minutes for the grant report draft tomorrow at 11.', [{ content: 'x' }]));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()], ['code', 0, ['schedule_block', { todo: 'p2x7', date: 'tomorrow', start: '11:00', minutes: 45 }]]);
  ({ out, f } = await req('Push the budget review to Thursday at 9.', [{ content: 'x' }], { blocked: (id) => id === 'k3f9' }));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()], ['code', 0, ['move_block', { todo: 'k3f9', date: 'thursday', start: '09:00' }]]);
  ({ out, f } = await req('Move the grant report draft from 3 to half past four.', [{ content: 'x' }], { blocked: () => true }));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()], ['code', 0, ['move_block', { todo: 'p2x7', start: '16:30' }]]);
  // the owner, 2026-12-04: part of a title (two words or more, one open to-do): code shows it for a yes, the whole
  // title and all the times; no answer saves nothing; a yes books it; no model call either way
  asked.length = 0;
  ({ out, f } = await req('Book 30 minutes tomorrow at 4 for the thesis chapter.', [{ content: 'x' }], { confirm: answer(null) }));
  assert.deepEqual([out.by, out.reply, f.bodies.length, seen.length, asked.pop()], ['unanswered', 'Nothing was changed.', 0, 0, 'Book "Thesis chapter 2" tomorrow at 16:00 for 30 minutes?']);
  assert.deepEqual(out.shown, { tool: 'schedule_block', args: { todo: 't5', date: 'tomorrow', start: '16:00', minutes: 30 }, question: 'Book "Thesis chapter 2" tomorrow at 16:00 for 30 minutes?' });
  ({ out, f } = await req('Book 30 minutes tomorrow at 4 for the thesis chapter.', [{ content: 'x' }], { confirm: answer(true) }));
  assert.deepEqual([out.by, f.bodies.length, seen.pop(), out.calls[0].answer], ['code', 0, ['schedule_block', { todo: 't5', date: 'tomorrow', start: '16:00', minutes: 30 }], 'yes']);
  ({ out, f } = await req('Move the report draft to 5.', [{ content: 'x' }], { confirm: answer(false), blocked: () => true }));
  assert.deepEqual([out.by, f.bodies.length, seen.length, asked.pop()], ['declined', 0, 0, 'Move the block for "Grant report draft" to 17:00?']);
  // the model's own words in a call (list_commitments' words) are never taken for a title's
  ({ out } = await req('Do I have any to-dos due tomorrow?', [{ calls: [['list_commitments', { words: 'tomorrow' }]] }, { content: 'One.' }]));
  assert.deepEqual(seen.pop(), ['list_commitments', { due: 'tomorrow' }], 'BROKEN M25: the day he asked by is the due, never title words too');
  ({ out } = await req('What\'s due this week?', [{ calls: [['list_commitments', { words: 'this week' }]] }, { content: 'Two.' }]));
  assert.deepEqual(seen.pop(), ['list_commitments', { due: 'this week' }]);
  ({ out } = await req('What is on this week?', [{ calls: [['list_commitments', { words: 'due this week' }]] }, { content: 'Two.' }]));
  assert.deepEqual(seen.pop(), ['list_commitments', { due: 'this week' }]);
  ({ out } = await req('Is anything about the thesis due on Friday?', [{ calls: [['list_commitments', { words: 'thesis Friday' }]] }, { content: 'One.' }]));
  assert.deepEqual(seen.pop(), ['list_commitments', { words: 'thesis', due: 'friday' }], 'his other words stay');
  ({ out } = await req('Is Thesis chapter 2 due this week?', [{ calls: [['list_commitments', { words: 'Thesis chapter 2' }]] }, { content: 'No.' }]));
  assert.deepEqual(seen.pop(), ['list_commitments', { words: 'Thesis chapter 2', due: 'this week' }], 'a number in a title stays');
  ({ out } = await req('Which to-dos mention the thesis?', [{ calls: [['list_commitments', { words: 'thesis' }]] }, { content: 'One.' }]));
  assert.deepEqual(seen.pop(), ['list_commitments', { words: 'thesis' }]);
  // "change <title> to <time>": only a block, a move by code; only a due time, a due time by code; both, asked
  ({ out, f } = await req('Change the budget review to tomorrow at 10.', [{ content: 'x' }], { blocked: (id) => id === 'k3f9' }));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()], ['code', 0, ['move_block', { todo: 'k3f9', date: 'tomorrow', start: '10:00' }]]);
  ({ out, f } = await req('Change the budget review to tomorrow at 10.', [{ content: 'x' }], { hasDue: (id) => id === 'k3f9' }));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()[0]], ['code', 0, 'update_commitment']);
  ({ out, f } = await req('Change the budget review to tomorrow at 10.', [{ content: 'x' }], { blocked: () => true, hasDue: () => true }));
  assert.deepEqual([out.by, out.reply, f.bodies.length, seen.length], ['ask', 'The block or the deadline? Nothing was changed.', 0, 0]);

  // the model chose: shown, and with no answer nothing is saved
  ({ out } = await req('Move the budget review to tomorrow at 10.', [{ calls: [['move_block', { todo: 'Budget review' }]] }], { confirm: answer(null) }));
  assert.deepEqual([out.by, out.reply, seen.length], ['unanswered', 'Nothing was changed.', 0]);
  assert.equal(asked.pop(), 'Move the block for "Budget review" to tomorrow at 10:00?');
  assert.deepEqual(out.shown, { tool: 'move_block', args: { todo: 'k3f9', date: 'tomorrow', start: '10:00' }, question: 'Move the block for "Budget review" to tomorrow at 10:00?' });
  // a no: nothing saved
  ({ out } = await req('Move the budget review to tomorrow at 10.', [{ calls: [['move_block', { todo: 'Budget review' }]] }], { confirm: answer(false) }));
  assert.deepEqual([out.by, out.reply, seen.length], ['declined', 'Nothing was changed.', 0]);
  // a yes: saved, then code's line
  ({ out } = await req('Move the budget review to tomorrow at 10.', [{ calls: [['move_block', { todo: 'Budget review' }]] }], { confirm: answer(true) }));
  assert.deepEqual(seen.pop(), ['move_block', { todo: 'k3f9', date: 'tomorrow', start: '10:00' }]); assert.equal(out.by, 'tools'); assert.equal(out.calls[0].answer, 'yes');
  // an answer that fails (the bubble closed by an error) is no answer
  ({ out } = await req('Move the budget review to tomorrow at 10.', [{ calls: [['move_block', { todo: 'Budget review' }]] }], { confirm: async () => { throw new Error('closed'); } }));
  assert.deepEqual([out.by, seen.length], ['unanswered', 0]);
  // without a way to ask, nothing the model chose is saved
  ({ out } = await req('Move the budget review to tomorrow at 10.', [{ calls: [['move_block', { todo: 'Budget review' }]] }]));
  assert.deepEqual([out.by, seen.length], ['unanswered', 0]);
  // local.confirmChanges false: saved at once
  asked.length = 0;
  ({ out } = await req('Move the budget review to tomorrow at 10.', [{ calls: [['move_block', { todo: 'Budget review' }]] }], { confirm: answer(null), confirmChanges: false }));
  assert.deepEqual([out.by, asked.length], ['tools', 0]); assert.equal(seen.pop()[0], 'move_block');
  // a question about a time comes before any yes/no: nothing is shown
  ({ out } = await req('Book the literature search on Monday.', [{ calls: [['schedule_block', { todo: 'literature search' }]] }], { confirm: answer(true) }));
  assert.deepEqual([out.by, asked.length, seen.length], ['ask', 0, 0]);
  // reads never ask
  ({ out, f } = await req('What have I got on Friday?', [{ content: 'Nothing on Friday.' }], { confirm: answer(null) }));
  assert.deepEqual([out.reply, asked.length, out.calls[0].by, f.bodies.length], ['Ok show_day', 0, 'code', 0]); assert.deepEqual(seen.pop(), ['show_day', { date: 'friday' }]);
  // his answer 4 on item 7: done, a due time and off the calendar by part of a title too, shown for a yes by code, no
  // model call (before it, done by part went to the model and was shown)
  ({ out, f } = await req('I\'ve finished the thesis chapter.', [{ calls: [['update_commitment', { todo: 'Thesis chapter 2', status: 'done' }]] }], { confirm: answer(null) }));
  assert.deepEqual([out.by, seen.length, asked.pop(), f.bodies.length], ['unanswered', 0, 'Mark "Thesis chapter 2" as done?', 0]);
  ({ out, f } = await req('The grant report is due on Friday.', [{ content: 'x' }], { confirm: answer(true) }));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()], ['code', 0, ['update_commitment', { id: 'p2x7', due: '2026-11-27' }]]);
  ({ out, f } = await req('Take the grant report off the calendar.', [{ content: 'x' }], { confirm: answer(true) }));
  assert.deepEqual([out.by, f.bodies.length, seen.pop()], ['code', 0, ['unschedule_block', { todo: 'p2x7' }]]);
  // open: the app as he named it, not the model's
  ({ out, f } = await req('Open Zotero.', [{ calls: [['open', { app: 'Zotero 7' }]] }]));
  assert.deepEqual(seen.pop(), ['open', { target: 'Zotero' }]); assert.deepEqual([out.calls[0].by, f.bodies.length], ['code', 0]);
  // with no tool called, a promise is replaced
  ({ out } = await req('Remind me about the seminar.', [{ content: 'I will remember the seminar.' }]));
  assert.deepEqual([out.by, out.reply], ['replaced', CLAIM_CHANGE]);
  assert.equal(seen.length, 0, 'nothing else ran');
}

// ---- turn 3 (the owner, 2026-12-03): Mission Control is always Ladoa's own window on the local route
{
  for (const app of ['Mission Control', 'mission control.app', 'the Mission Control app', 'macOS\'s Mission Control']) assert.equal(actionCall('open', { app }), 'open_mission_control', app);
  for (const app of ['Safari', 'the mission control document', 'Mission']) assert.equal(actionCall('open', { app }), null, app);
  assert.equal(actionCall('show_day', {}), null);
  assert.equal(actionCall('whats_waiting', {}), null, 'the action tools are not on the local route (turn 3, measured)');
  const seen = [];
  const run = async (name, args) => { seen.push([name, args]); return { ok: true, text: `ran ${name}`, say: `${name} line` }; };
  const req = (said, answers, o = {}) => { const f = fake(answers); return liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said, state: state1, now: NOW, items: TODOS, confirm: async () => true, ...o }).then((out) => ({ out, f })); };
  // open naming Mission Control: never shown for a yes, never run; the request ends, Ladoa's own window instead
  let asked = 0, out, f;
  ({ out, f } = await req('and bring up mission control', [{ calls: [['open', { app: 'Mission Control' }]] }], { confirm: async () => { asked++; return true; } }));
  assert.deepEqual([out.by, out.action, out.shown, asked, seen.length], ['action', 'open_mission_control', undefined, 0, 0]);
  assert.deepEqual(out.calls[0].model, { name: 'open', args: '{"app":"Mission Control"}' });
  assert.equal(f.bodies.length, 1, 'nothing goes back to the model');
  // with another call in the same turn: it doesn't run
  ({ out, f } = await req('and bring up mission control, and my day', [{ calls: [['show_day', {}], ['open', { app: 'Mission Control' }]] }]));
  assert.deepEqual([out.by, out.action, seen.length, out.calls.map((c) => [c.name, !!c.notRun])], ['action', 'open_mission_control', 0, [['show_day', true], ['open_mission_control', false]]]);
  // decided by code ("open Mission Control" as an app): the same, with no model call
  ({ out, f } = await req('Open Mission Control.', [{ content: 'x' }]));
  assert.deepEqual([out.by, out.action, f.bodies.length, seen.length, out.calls[0].by], ['action', 'open_mission_control', 0, 0, 'code']);
  // any other app is still opened as before
  ({ out } = await req('Open Safari.', []));
  assert.deepEqual(seen.pop(), ['open', { app: 'Safari' }]); assert.equal(out.action, undefined);
  // Venice's tools as proposed (2026-12-08, the bench's TOOLS=actions): more tools end the request as an action, and
  // are sent only when given; without them a call to one is refused as before
  const { ACTION_TOOLS } = await import('../bench/venicetools.mjs');
  ({ out, f } = await req('Have I missed anything while I was out?', [{ calls: [['whats_waiting', {}]] }], { more: ACTION_TOOLS }));
  assert.deepEqual([out.by, out.action, seen.length, f.bodies.length], ['action', 'whats_waiting', 0, 1]);
  assert.deepEqual(f.bodies[0].tools.map((t) => t.function.name), [...LITE_NAMES, 'whats_waiting', 'self_check', 'review_day', 'what_left', 'stand_down', 'close_mission_control']);
  ({ out, f } = await req('Have I missed anything while I was out?', [{ calls: [['whats_waiting', {}]] }, { content: 'Nothing.' }]));
  assert.deepEqual([out.action, out.calls[0].ok, f.bodies[0].tools.length], [undefined, false, LITE_NAMES.length]);
}

// ---- turn 3: the claim check's narrowing; no change asked, a reply is replaced only for a change claimed now
{
  const req = async (said, content) => { const f = fake([{ content }]); return liteRequest({ chat: f.chat, run: okRun, name: 'Office', model: 'm', said, state: state1, now: NOW }); };
  // the owner's must-nots, with the model's own replies of 2026-12-03 (bench/wordings.mjs, the real Gemma)
  for (const [said, reply] of [
    ['wake up at 7', 'I can set a reminder for you to wake up at 7.'],
    ['Is everything running the way it should?', 'Yes, I have access to your to-dos and calendar.'], // set H's own is held out
    ['are we all right for time', 'I have 3 to-dos due today.'],
    ['anything waiting for the bus', 'I have 14 to-dos, 3 of which are due today.'],
    ['what did you do yesterday', 'Yesterday I moved the budget review.'],
  ]) { const out = await req(said, reply); assert.deepEqual([out.by, out.reply], ['model', reply], said); }
  // still replaced: a change claimed now or promised, with no change asked; any claim when a change was asked
  for (const [said, reply] of [
    ['wake up call at six', 'I will set a reminder for six o\'clock.'],
    ['the mission went well', 'Great, I saved that for you.'],
    ['Remind me about the seminar.', 'Noted.'],
    ['Book the poster.', 'I can book that for you. It is booked.'],
  ]) { const out = await req(said, reply); assert.deepEqual([out.by, out.reply, out.changeClaimed], ['replaced', CLAIM_CHANGE, true], said); } // BROKEN M64: also where code knows no word of his for a change
  // BROKEN M12 (the owner, 2026-12-22): "I have noted …" with nothing saved, no change asked: dropped, "Okay." when
  // nothing is left (the must-not of 2026-12-03 kept it)
  { const out = await req('the mission went well', 'I have noted the current status of your commitments.'); assert.deepEqual([out.by, out.reply], ['replaced', CLAIM_REMARK]); }
  // Round 4, E2: "add <text> to my list" is code's own new to-do now (checks.mjs LIST_FRAME), so there is nothing left
  // for the model to claim: it is saved, and the model is never asked
  { const out = await req('Add milk to my list.', ['I have added milk.']); assert.equal(out.by, 'code', 'the to-do is made by code'); }
  // what only the app can say, with no tool: replaced by its own line, as on Claude's route
  let out = await req('hello there', 'Mission Control is open now.');
  assert.deepEqual([out.by, out.reply, out.changeClaimed], ['replaced', 'Mission Control isn\'t open. Say "bring up Mission Control" if you want it.', false], 'the owner, 2026-12-05: logged as no change claimed');
  out = await req('anything for me then', 'Nothing is waiting, sir. Have a good evening.');
  assert.deepEqual([out.by, out.reply], ['replaced', 'I can\'t see what is waiting from here. Say "anything waiting?" to hear it. Have a good evening.']);
}
// The owner, 2026-12-05: a bare number in a block's change: code asks at or for (choose), and places his sentence so
{ const seen = [], asked = [];
  const tool = (n) => ({ execute: async (a) => { seen.push([n, a]); return `ok ${n}`; } });
  for (const [how, want] of [['at', { todo: 'k3f9', start: '17:00' }], ['for', { todo: 'k3f9', minutes: 5 }]]) {
    const said = 'Actually make the budget review 5.';
    const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? PLAN : []), choose: async (q) => { asked.push(q.n); return how; } });
    const c = createRequestCheck({ said, now: NOW });
    await run('move_block', { todo: 'Budget review' }, (n, a, o) => c.place(n, a, o));
    assert.deepEqual(seen.pop(), ['move_block', want], how);
  }
  assert.deepEqual(asked, [5, 5]);
  const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => 'make it 5', planOf: async () => PLAN, choose: async () => null });
  const c = createRequestCheck({ said: 'make it 5', now: NOW });
  assert.equal((await run('move_block', { todo: 'Budget review' }, (n, a, o) => c.place(n, a, o))).declined, 'none', 'no answer: nothing saved');
  const run2 = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => 'make it 5', planOf: async () => PLAN });
  assert.equal((await run2('move_block', { todo: 'Budget review' }, (n, a, o) => c.place(n, a, o))).ask, 'At 5, or for 5 minutes? Nothing was changed yet.', 'no way to ask: the question is the line');
  // the owner, 2026-12-05: "for 4 minutes" is refused by code before anything is run or shown for a yes
  const said4 = 'Actually make the budget review 4.', c4 = createRequestCheck({ said: said4, now: NOW }), n0 = seen.length;
  const run4 = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said4, planOf: async (d) => (d === 'today' ? PLAN : []), choose: async () => 'for' });
  const r4 = await run4('move_block', { todo: 'Budget review' }, (n, a, o) => c4.place(n, a, o));
  assert.deepEqual([r4.ok, r4.text], [false, 'A block is between 5 minutes and 12 hours long.']); assert.equal(seen.length, n0, 'nothing run'); }
// Round 4, A2a (the owner, 2026-12-12): with gateReads on (Venice's route, where the text leaves the Mac), a note or a
// file is read only when his own words ask for it; a mention is not a request, and an unclear sentence is asked about
// once. Without the option (the local route) nothing changes.
{
  const reads = [];
  const readRun = async (name, args, place) => { reads.push(name); return okRun(name, args, place); };
  // his words ask for none: nothing is read, the model is told so and answers
  const f = fake([{ calls: [['search_notes', { query: 'mission control' }]] }, { content: 'Mission Control is the app\'s own window.' }]);
  const out = await liteRequest({ chat: f.chat, run: readRun, name: 'Office', model: 'm', said: 'What is mission control?', state: state1, now: NOW, gateReads: ['notes', 'daily', 'files'] });
  assert.deepEqual(reads, [], 'nothing read');
  assert.equal(out.calls[0].notRead, 'no');
  assert.match(JSON.stringify(f.bodies[1].messages), /didn't ask for his notes/, 'the model is told, in code\'s words');
  // the same sentence on the local route: read as before
  reads.length = 0;
  const g = fake([{ calls: [['search_notes', { query: 'mission control' }]] }, { content: 'Here it is.' }]);
  await liteRequest({ chat: g.chat, run: readRun, name: 'Office', model: 'm', said: 'What is mission control?', state: state1, now: NOW });
  assert.deepEqual(reads, ['search_notes'], 'the local route is unchanged');
  // his words ask for it: read
  reads.length = 0;
  const h = fake([{ calls: [['search_notes', { query: 'grant' }]] }, { content: 'They say Friday.' }]);
  await liteRequest({ chat: h.chat, run: readRun, name: 'Office', model: 'm', said: 'What do my notes say about the grant?', state: state1, now: NOW, gateReads: ['notes', 'daily', 'files'] });
  assert.deepEqual(reads, ['search_notes']);
  // a file his words didn't ask for
  reads.length = 0;
  const i = fake([{ calls: [['read_file', { file: 'notes.md' }]] }, { content: 'Nothing read.' }]);
  await liteRequest({ chat: i.chat, run: readRun, name: 'Office', model: 'm', said: 'What went wrong today?', state: state1, now: NOW, gateReads: ['notes', 'daily', 'files'] });
  assert.deepEqual(reads, [], 'no file read');
  // the words are there and the intention is unclear: one question, and his no reads nothing
  reads.length = 0;
  const asked = [];
  const j = fake([{ calls: [['search_notes', { query: 'monday' }]] }, { content: 'All right.' }]);
  await liteRequest({ chat: j.chat, run: readRun, name: 'Office', model: 'm', said: 'Show me the calendar, and my notes from Monday are wrong.', state: state1, now: NOW, gateReads: ['notes', 'daily', 'files'], confirm: async (q) => { asked.push(q.question); return false; } });
  assert.deepEqual([asked, reads], [['Shall I look in your notes?'], []]);
  // and his yes reads it
  reads.length = 0; asked.length = 0;
  const k = fake([{ calls: [['search_notes', { query: 'monday' }]] }, { content: 'All right.' }]);
  await liteRequest({ chat: k.chat, run: readRun, name: 'Office', model: 'm', said: 'Show me the calendar, and my notes from Monday are wrong.', state: state1, now: NOW, gateReads: ['notes', 'daily', 'files'], confirm: async (q) => { asked.push(q.question); return true; } });
  assert.deepEqual([asked.length, reads], [1, ['search_notes']]);
}
{
  // ("Add to my Incubator note" is code's since replies step 3, BROKEN 45; a note the model writes shows the same here.)
  // Round 5, T4, part 3: a change he said yes to that the tool then refused, and an empty answer from the model after
  // it: the refusal is said, in code's words, never nothing (bench task O16 on the local model, 2026-12-22)
  const refusal = 'Nothing was saved: "Incubator" is outside Ladoa\'s folders, so Ladoa no longer adds to it, though it wrote it. The change can be shown for Office to see and save instead, or saved as a new note under another title.';
  const tool = (n) => ({ execute: async () => { if (n === 'write_note') throw new Error(refusal); return `ok ${n}`; } });
  const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => 'Write a note called Incubator: the sensor was replaced.', planOf: async () => [], dueOf: async () => null });
  const ask = async () => true;
  let f = fake([{ calls: [['write_note', { title: 'Incubator', content: 'the sensor was replaced.' }]] }, { content: '' }]);
  let out = await liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said: 'Write a note called Incubator: the sensor was replaced.', state: state1, now: NOW, items: TODOS, confirm: ask });
  assert.deepEqual([out.by, out.reply], ['code', refusal], 'a refusal that says nothing was saved: as it is');
  const tool2 = (n) => ({ execute: async () => { if (n === 'write_note') throw new Error('The disk is full.'); return `ok ${n}`; } });
  const run2 = createLiteRunner({ tool: tool2, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => 'Note: the sensor was replaced.', planOf: async () => [], dueOf: async () => null });
  f = fake([{ calls: [['write_note', { title: 'Sensor', content: 'the sensor was replaced.' }]] }, { content: '' }]);
  out = await liteRequest({ chat: f.chat, run: run2, name: 'Office', model: 'm', said: 'Note: the sensor was replaced.', state: state1, now: NOW, items: TODOS, confirm: ask });
  assert.deepEqual([out.by, out.reply], ['code', "That didn't work: The disk is full. Nothing was changed."], 'any other failure: said, and that nothing changed');
  // the model's own words after the refusal stay its own
  f = fake([{ calls: [['write_note', { title: 'Incubator', content: 'the sensor was replaced.' }]] }, { content: 'I could not add it to that note. Shall I show you the change?' }]);
  out = await liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said: 'Write a note called Incubator: the sensor was replaced.', state: state1, now: NOW, items: TODOS, confirm: ask });
  assert.deepEqual([out.by, out.reply], ['model', 'I could not add it to that note. Shall I show you the change?']);
}
{
  // The merge of round-2 into mini (the owner, 2026-12-23): liteRequest was changed on both sides. Round-2 (T4): a change
  // the tool refused is said when the model says nothing. Mini (replies step 2): what is heard is worded for him, a claim
  // gives way to his line, code's reading is shown for a yes. This block fails when either is lost.
  const NOTE = 'Write a note called Incubator: the sensor was replaced.', refusal = 'Nothing was saved: "Incubator" is outside Ladoa\'s folders.';
  let why = refusal;
  const did = [], tool = (n) => ({ execute: async (a) => { if (n === 'write_note' || n === 'move_block') throw new Error(why); did.push(n); return n === 'search_notes' ? 'Found 1 note: "Confocal booking".' : n === 'list_commitments' ? '1 open to-do due today:\n- k3f9: Budget review\nAsk, then give its id to move_block.' : `ok ${n}`; } });
  const go = async (words, answers, confirm = async () => true) => {
    const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => words, planOf: async () => [], dueOf: async () => null });
    const out = await liteRequest({ chat: fake(answers).chat, run, name: 'Office', model: 'm', said: words, state: state1, now: NOW, items: TODOS, confirm });
    return [out.by, out.reply];
  };
  const write = { calls: [['write_note', { title: 'Incubator', content: 'the sensor was replaced.' }]] }, search = { calls: [['search_notes', { query: 'incubator' }]] };
  // round-2's: said when the model says nothing, also after a read (the read's own text would hide it)
  assert.deepEqual(await go(NOTE, [write, { content: '' }]), ['code', refusal]);
  assert.deepEqual(await go(NOTE, [search, write, { content: '' }]), ['code', refusal], 'a read before it');
  // both at once: the refusal is said, and worded for him (no tool's name)
  why = 'That note is locked. edit_note changes a note.';
  assert.deepEqual(await go(NOTE, [write, { content: '' }]), ['code', 'That didn\'t work: That note is locked. Nothing was changed.']);
  // mini's: a claim after the refusal, his line; an empty answer after a read, the read worded for him; no tool and a
  // claim, code's reading shown for a yes
  why = refusal;
  assert.deepEqual(await go(NOTE, [write, { content: 'I\'ve added it to your note.' }]), ['replaced', CLAIM_CHANGE]);
  assert.deepEqual(await go('Tell me about today, would you?', [{ calls: [['list_commitments', { due: 'today' }]] }, { content: '' }]), ['empty', '1 open to-do due today: Budget review.']);
  const shown = [];
  assert.deepEqual(await go('I need to order new kettles, put it on my list.', [{ content: 'I will remember that.' }], async ({ question }) => { shown.push(question); return false; }), ['declined', 'Nothing was changed.']);
  assert.deepEqual(shown, ['Add the to-do "Order new kettles"?']);
}
{
  // BROKEN M15 (replies step 3): done by code, with no model asked: a to-do named whole at once, named by part of its
  // title after his yes; "shorten" with a bare number after code's question, at once with a length
  const go = async (words, { yes = null, how = null, run: made = {} } = {}) => {
    const ran = [], shown = [], tool = (n) => ({ execute: async (a) => { if (made.fails) throw new Error(made.fails); ran.push([n, a]); return n === 'set_priority' ? '"x": urgent and important.' : n === 'read_app' ? 'the matrix' : `ok ${n}`; } });
    const f = fake([]);
    const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => words, planOf: async (d) => (d === 'today' ? PLAN : []), dueOf: async () => null, choose: how ? async () => how : null });
    const out = await liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said: words, state: state1, now: NOW, items: TODOS, blocked: (id) => PLAN.some((b) => b.todo === id), confirm: async ({ question }) => { shown.push(question); return yes; } });
    assert.equal(f.bodies.length, 0, `${words}: no model`);
    return { by: out.by, reply: out.reply, ran, shown };
  };
  assert.deepEqual(await go('Show me my to-dos on the Eisenhower matrix.'), { by: 'code', reply: 'the matrix', ran: [['read_app', { what: 'matrix' }]], shown: [] });
  assert.deepEqual(await go('Mark the budget review as urgent.'), { by: 'code', reply: '"Budget review" is marked urgent.', ran: [['set_priority', { todo: 'k3f9', urgent: true }]], shown: [] });
  assert.deepEqual(await go('Mark the thesis chapter as urgent and important.', { yes: true }), { by: 'code', reply: '"Thesis chapter 2" is marked urgent and important.', ran: [['set_priority', { todo: 't5', urgent: true, important: true }]], shown: ['Mark "Thesis chapter 2" as urgent and important?'] });
  assert.deepEqual(await go('Mark the thesis chapter as urgent and important.', { yes: false }), { by: 'declined', reply: 'Nothing was changed.', ran: [], shown: ['Mark "Thesis chapter 2" as urgent and important?'] });
  assert.deepEqual((await go('Make the budget review urgent but not important.')).reply, '"Budget review" is marked urgent and not important.');
  assert.deepEqual((await go('Mark the budget review as urgent.', { run: { fails: 'Super Productivity stopped answering.' } })).reply, "That didn't work: Super Productivity stopped answering. Nothing was changed.");
  assert.deepEqual((await go('Shorten the budget review block, make it 5.', { how: 'for' })).ran, [['move_block', { todo: 'k3f9', minutes: 5 }]]);
  assert.deepEqual((await go('Shorten the budget review block, make it 5.')).reply, 'At 5, or for 5 minutes? Nothing was changed yet.', 'no way to ask with buttons: the question is the line');
  assert.deepEqual((await go('Shorten the budget review to 30 minutes.')).ran, [['move_block', { todo: 'k3f9', minutes: 30 }]]);
  assert.deepEqual((await go('Shorten the budget review until 10:30.')).ran, [['move_block', { todo: 'k3f9', end: '10:30' }]]);
  // BROKEN M38 (the living table, step 2): "by 15 minutes" comes off the block (10:00 to 11:00 becomes 10:00 to 10:45), at once with
  // the whole title; with nothing left, the question there is; under 5 minutes, refused by code as before
  assert.deepEqual(await go('Shorten the budget review by 15 minutes.'), { by: 'code', reply: 'ok move_block', ran: [['move_block', { todo: 'k3f9', minutes: 45 }]], shown: [] });
  for (const words of ['Take 15 minutes off the budget review.', 'Cut the budget review short by a quarter of an hour.', 'Knock 15 minutes off the budget review.', 'The budget review doesn\'t need that long, knock 15 minutes off it.']) assert.deepEqual(await go(words), { by: 'code', reply: 'ok move_block', ran: [['move_block', { todo: 'k3f9', minutes: 45 }]], shown: [] }, words); // step 3
  for (const words of ['Knock an hour off the budget review.', 'Shorten the budget review by an hour.', 'Shorten the budget review by two hours.']) assert.deepEqual(await go(words), { by: 'ask', reply: 'For how long? Nothing was changed.', ran: [], shown: [] }, words);
  // step 3 (the owner, 2026-12-26): a new block whose title code took from his sentence, and a to-do dropped: always shown for a yes,
  // saved after it, and nothing saved without; "for now" as without it
  const NEW = 'Put the grant figures on my calendar tomorrow from 9 to 10.', BOOKED = 'Book "Grant figures" tomorrow from 09:00 to 10:00?', DROP = 'Drop the budget review, it moved to next term.';
  assert.deepEqual(await go(NEW, { yes: true }), { by: 'code', reply: 'ok schedule_block', ran: [['schedule_block', { title: 'Grant figures', date: 'tomorrow', start: '09:00', end: '10:00' }]], shown: [BOOKED] });
  for (const [yes, by] of [[false, 'declined'], [null, 'unanswered']]) { assert.deepEqual(await go(NEW, { yes }), { by, reply: 'Nothing was changed.', ran: [], shown: [BOOKED] }); assert.deepEqual(await go(DROP, { yes }), { by, reply: 'Nothing was changed.', ran: [], shown: ['Mark "Budget review" as dropped?'] }); }
  assert.deepEqual((await go('Book an hour for the data backup on Friday at 10.', { yes: true })).ran, [['schedule_block', { title: 'Data backup', date: 'friday', start: '10:00', minutes: 60 }]]);
  assert.deepEqual((await go('Block Thursday from 9 to 11 for the grant narrative.', { yes: true })).ran, [['schedule_block', { title: 'Grant narrative', date: 'thursday', start: '09:00', end: '11:00' }]]);
  assert.deepEqual(await go(DROP, { yes: true }), { by: 'code', reply: '"Budget review" is dropped.', ran: [['update_commitment', { id: 'k3f9', status: 'dropped' }]], shown: ['Mark "Budget review" as dropped?'] });
  assert.deepEqual(await go('Take the budget review off the calendar for now.'), { by: 'code', reply: 'ok unschedule_block', ran: [['unschedule_block', { todo: 'k3f9' }]], shown: [] });
  assert.equal(await codeRequest({ said: NEW, run: async () => { throw new Error('never run'); }, now: NOW, items: TODOS, confirm: null }), null, 'no way to ask: not code\'s');
  { const r = await go('Shorten the budget review by 58 minutes.'); assert.deepEqual([r.by, r.ran, /Nothing was changed/.test(r.reply)], ['code', [], true], r.reply); }
}
{
  // BROKEN M17 and 45 (replies step 3): "add to my … note" is code's, shown for a yes as an addition; a note the model
  // writes under a title that is there is offered to be added to; a note Ladoa may not add to is said so, with no question
  const NOTHING = 'Nothing was saved: "Paper list" is Office\'s own note, outside Ladoa\'s folders, and Ladoa never adds to a note there. It can be saved as a new note under another title.';
  const noteThere = (t, { near = false } = {}) => { const k = String(t).toLowerCase(); return k === 'lab meeting' || (near && k === 'lab') ? { title: 'Lab meeting' } : k === 'paper list' ? { title: 'Paper list', refusal: NOTHING } : near && k === 'boiler' ? { which: ['Boiler service', 'Boiler manual'] } : null; };
  const go = async (words, { yes = true, answers = [], there = noteThere, fails = '' } = {}) => {
    const ran = [], shown = [], tool = (n) => ({ execute: async (a) => { if (fails) throw new Error(fails); ran.push([n, a]); return n === 'write_note' ? `${a.append ? 'Added to' : 'Saved'} the note "${a.title}".` : `ok ${n}`; } });
    const f = fake(answers);
    const run = createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => words, planOf: async () => [], dueOf: async () => null, noteThere: there });
    const out = await liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said: words, state: state1, now: NOW, items: TODOS, confirm: async ({ question }) => { shown.push(question); return yes; } });
    return { by: out.by, reply: out.reply, ran, shown, asked: f.bodies.length };
  };
  const ADD = ['write_note', { title: 'Lab meeting', content: 'the room moved to B2.', append: true }];
  // entry 144 (the owner, 2026-12-27): "note for my <to-do>: <text>", as bench O14 expects: shown, then saved; no model asked
  const FOR = 'Note for my budget review: ask about the slides.', SAVE = 'Save the note "Budget review": "ask about the slides"?';
  assert.deepEqual(await go(FOR), { by: 'code', reply: 'Saved the note "Budget review".', ran: [['write_note', { title: 'Budget review', content: 'ask about the slides.' }]], shown: [SAVE], asked: 0 });
  assert.deepEqual(await go(FOR, { yes: false }), { by: 'declined', reply: 'Nothing was changed.', ran: [], shown: [SAVE], asked: 0 });
  assert.deepEqual((await go(FOR, { there: () => ({ title: 'Budget review' }) })).shown, ['There is already a note called "Budget review". Add to it: "ask about the slides"?']);
  { const r = await go(FOR, { there: () => ({ title: 'Budget review', refusal: 'Nothing was saved: "Budget review" is Office\'s own note.' }) }); assert.deepEqual([r.by, r.ran, r.shown], ['code', [], []]); assert.match(r.reply, /^Nothing was saved/); }
  assert.equal(await codeRequest({ said: FOR, run: async () => { throw new Error('never run'); }, now: NOW, items: TODOS, confirm: null }), null, 'no way to ask: not code\'s');
  assert.deepEqual(await go('Add to my Lab meeting note: the room moved to B2.'), { by: 'code', reply: 'Added to the note "Lab meeting".', ran: [ADD], shown: ['Add to the note "Lab meeting": "the room moved to B2"?'], asked: 0 });
  assert.deepEqual(await go('Add to my lab note: the room moved to B2.'), { by: 'code', reply: 'Added to the note "Lab meeting".', ran: [ADD], shown: ['Add to the note "Lab meeting": "the room moved to B2"?'], asked: 0 }, 'the one note with that word, by its whole title');
  assert.deepEqual(await go('Add to my Lab meeting note: the room moved to B2.', { yes: false }), { by: 'declined', reply: 'Nothing was changed.', ran: [], shown: ['Add to the note "Lab meeting": "the room moved to B2"?'], asked: 0 });
  assert.deepEqual(await go('Add to my Paper list note: the Halvorsen review.'), { by: 'code', reply: NOTHING, ran: [], shown: [], asked: 0 }, 'BROKEN 45');
  assert.deepEqual(await go('Add to my Boiler note: new seals.'), { by: 'ask', reply: 'Which note: "Boiler service" or "Boiler manual"? Nothing was changed.', ran: [], shown: [], asked: 0 });
  assert.deepEqual(await go('Add to my Garden note: new seeds.'), { by: 'code', reply: 'Saved the note "Garden".', ran: [['write_note', { title: 'Garden', content: 'new seeds.' }]], shown: ['Save the note "Garden": "new seeds"?'], asked: 0 }, 'no note by that name: a new one, said as that');
  assert.deepEqual(await go('Add the Halvorsen review to my Lab meeting note.'), { by: 'code', reply: 'Added to the note "Lab meeting".', ran: [['write_note', { title: 'Lab meeting', content: 'the Halvorsen review', append: true }]], shown: ['Add to the note "Lab meeting": "the Halvorsen review"?'], asked: 0 });
  assert.deepEqual(await go('Put the ethics form on my list with a short note.', { answers: [{ content: 'What should the note say?' }] }), { by: 'model', reply: 'What should the note say?', ran: [], shown: [], asked: 1 }, 'no colon and no such note: not his meaning, the model\'s');
  assert.deepEqual(await go('Add to my Lab meeting note: the room moved to B2.', { fails: 'The disk is full.' }), { by: 'code', reply: "That didn't work: The disk is full. Nothing was changed.", ran: [], shown: ['Add to the note "Lab meeting": "the room moved to B2"?'], asked: 0 }, 'it never goes on to the model');
  // the model's own write_note
  const write = (a) => ({ calls: [['write_note', a]] });
  // BROKEN M48 (the living table, step 1): what code gave back is the model's: the new note it writes is shown for a yes
  const MILK = write({ title: 'shopping list', content: 'milk' });
  assert.deepEqual(await go('Add milk to my shopping list note.', { yes: false, answers: [MILK] }), { by: 'declined', reply: 'Nothing was changed.', ran: [], shown: ['Save the note "shopping list": "milk"?'], asked: 1 });
  assert.deepEqual((await go('Add milk to my shopping list note.', { answers: [MILK] })).ran, [['write_note', { title: 'shopping list', content: 'milk' }]], 'saved after his yes');
  assert.deepEqual(await go('Write a note called Lab meeting: the room moved to B2.', { answers: [write({ title: 'lab meeting', content: 'the room moved to B2.' })] }), { by: 'tools', reply: 'Added to the note "Lab meeting".', ran: [ADD], shown: ['There is already a note called "Lab meeting". Add to it: "the room moved to B2"?'], asked: 1 });
  assert.deepEqual((await go('Write a note called Lab meeting: the room moved to B2.', { yes: false, answers: [write({ title: 'Lab meeting', content: 'the room moved to B2.' })] })).ran, []);
  // "write a note …" is saved at once (code decided it); nothing to add to, so never as an addition
  assert.deepEqual((await go('Write a note called Garden: new seeds.', { answers: [write({ title: 'Garden', content: 'new seeds.', append: true })] })).ran, [['write_note', { title: 'Garden', content: 'new seeds.' }]]);
  assert.deepEqual((await go('Write a note called Lab: new seeds.', { answers: [write({ title: 'Lab', content: 'new seeds.' })] })).ran, [['write_note', { title: 'Lab', content: 'new seeds.' }]], 'a new note with a word of another');
  // a note the model chose by itself: shown, as before
  assert.deepEqual((await go('The seeds for the garden came, keep that somewhere.', { answers: [write({ title: 'Garden', content: 'the seeds came.' })] })).shown, ['Save the note "Garden": "the seeds came"?']);
  const no = await go('Write a note called Paper list: the Halvorsen review.', { answers: [write({ title: 'Paper list', content: 'the Halvorsen review.' }), { content: '' }] });
  assert.deepEqual([no.reply, no.ran, no.shown], [NOTHING, [], []]);
}
console.log('lite tests passed');

// ---- BROKEN M85 (the owner, 2026-12-31): a block moved that isn't there is a new block, always shown for a yes; with no day or no time to put
// it at, he hears that there is none. Never a yes that can't work.
{
  const TD = [{ id: 'n1', title: 'Newsletter' }, { id: 'v2', title: 'Visa form' }, { id: 'p3', title: 'Doctor letter', private: true }], BL = { v2: { start: at(26, 9), minutes: 45 } };
  const go = async (said, { answer = true, length = null, own = {}, call = ['move_block', { todo: 'Newsletter' }], confirmChanges = true, items = TD, choose = true, noOffer = false } = {}) => {
    const ran = [], shown = [], chosen = [];
    const run = createLiteRunner({ tool: (n) => ({ execute: async (a) => { ran.push([n, a]); return `ok ${n}`; } }), todos: async () => items, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async () => [], blockOf: async (id) => BL[id] ?? null, lengthOf: async (id) => own[id] ?? null, choose: choose ? async (q) => { chosen.push(q); return length; } : null });
    const c = createRequestCheck({ said, now: NOW, items }), confirm = async (q) => { shown.push(q.question); return answer; };
    const res = await run(call[0], call[1], (n, a, o) => c.place(n, a, o), undefined, { ...(confirmChanges ? { confirm } : {}), ...(noOffer ? {} : { offer: confirm }) });
    return { res, ran, shown, chosen };
  };
  // his length, or the to-do's own, or the one he gives when asked
  let r = await go('Shift that newsletter thing to Friday at 10 for an hour.');
  assert.deepEqual(r.shown, ['Book "Newsletter" on Friday 27 November, 10:00 for 1 hour?']); assert.deepEqual(r.ran, [['schedule_block', { todo: 'n1', date: 'friday', start: '10:00', minutes: 60 }]]); assert.deepEqual(r.chosen, []);
  r = await go('Move the newsletter to Friday from 10 to 11.'); assert.equal(r.ran.length + r.shown.length, r.shown.length * 2, 'shown, then run');
  r = await go('Move the newsletter to Friday at 10.', { own: { n1: 30 } }); assert.deepEqual(r.shown, ['Book "Newsletter" on Friday 27 November, 10:00 for 30 minutes?']); assert.deepEqual(r.chosen, []);
  r = await go('Move the newsletter to Friday at 10.', { length: 45 });
  assert.deepEqual(r.chosen, [{ length: true, start: '10:00', tool: 'schedule_block', args: { todo: 'n1', date: 'friday', start: '10:00' } }]); assert.deepEqual(r.shown, ['Book "Newsletter" on Friday 27 November, 10:00 for 45 minutes?']); assert.deepEqual(r.ran, [['schedule_block', { todo: 'n1', date: 'friday', start: '10:00', minutes: 45 }]]);
  // no length given: nothing shown, nothing run; with no way to ask, the question is the line
  r = await go('Move the newsletter to Friday at 10.'); assert.deepEqual([r.res.declined, r.shown, r.ran], ['none', [], []]);
  r = await go('Move the newsletter to Friday at 10.', { choose: false }); assert.deepEqual([r.res.ask, r.shown, r.ran], ['For how long? Nothing was changed.', [], []]);
  // a no: nothing
  r = await go('Move the newsletter to Friday at 10 for an hour.', { answer: false }); assert.deepEqual([r.res.declined, r.ran], ['no', []]);
  // no day, or no time: there is none, said before any yes
  for (const said of ['Move the newsletter to Friday.', 'Move the newsletter to 10.', 'Make the newsletter 30 minutes.']) { r = await go(said, { own: { n1: 30 } }); assert.deepEqual([r.res.ask, r.shown, r.ran, r.chosen], ['"Newsletter" has no block to move. Nothing was changed.', [], [], []], said); }
  r = await go('Move the doctor letter to Friday.', { call: ['move_block', { todo: 'Doctor letter' }] }); assert.equal(r.res.ask, 'That to-do has no block to move. Nothing was changed.');
  r = await go('Move the doctor letter to Friday at 10 for an hour.', { call: ['move_block', { todo: 'Doctor letter' }] }); assert.deepEqual(r.shown, ['Book a private to-do on Friday 27 November, 10:00 for 1 hour?']);
  // changes saved at once (confirmChanges false): a new block is still shown; with nobody to ask, there is none
  r = await go('Move the newsletter to Friday at 10 for an hour.', { confirmChanges: false }); assert.equal(r.shown.length, 1); assert.equal(r.ran.length, 1);
  r = await go('Move the newsletter to Friday at 10 for an hour.', { confirmChanges: false, noOffer: true }); assert.deepEqual([r.res.ask, r.ran], ['"Newsletter" has no block to move. Nothing was changed.', []]);
  // under 5 minutes, as any block
  r = await go('Move the newsletter to Friday at 10.', { length: 2 }); assert.equal(r.res.ok, false); assert.deepEqual([r.shown, r.ran], [[], []]);
  // a block that is there moves as before, on whatever day it is
  r = await go('Move the visa form to Friday at 10.', { call: ['move_block', { todo: 'Visa form' }] }); assert.deepEqual(r.shown, ['Move the block for "Visa form" to Friday 27 November, 10:00?']); assert.deepEqual(r.ran, [['move_block', { todo: 'v2', date: 'friday', start: '10:00' }]]);
  // through the whole request, a stand-in model calling the move
  for (const [answer, by] of [[true, 'tools'], [false, 'declined']]) {
    const ran = [], shown = [], said = 'Shift that newsletter thing to Friday at 10 for an hour.';
    const run = createLiteRunner({ tool: (n) => ({ execute: async (a) => { ran.push(n); return `ok ${n}`; } }), todos: async () => TD, now: () => NOW, said: () => said, blockOf: async (id) => BL[id] ?? null });
    const out = await liteRequest({ chat: async () => ({ content: '', toolCalls: [{ id: 'x', name: 'move_block', args: '{"todo":"Newsletter"}' }] }), run, name: 'Office', model: 'gemma-4-e4b', said, state: '(s)', now: NOW, items: TD, confirm: async (q) => { shown.push([q.tool, q.question]); return answer; } });
    assert.equal(out.by, by); assert.deepEqual(shown, [['schedule_block', 'Book "Newsletter" on Friday 27 November, 10:00 for 1 hour?']]); assert.deepEqual(ran, answer ? ['schedule_block'] : []); if (!answer) assert.equal(out.shown.tool, 'schedule_block');
  }
}
// ---- BROKEN M86 (the owner, 2026-12-31): "don't let me forget to" is "remind me to": made by code, no model asked
{
  const ran = [], run = createLiteRunner({ tool: (n) => ({ execute: async (a) => { ran.push([n, a]); return 'ok'; } }), now: () => NOW, said: () => 'Don\'t let me forget to ring the florist tomorrow at nine.' });
  const out = await liteRequest({ chat: async () => { throw new Error('no model'); }, run, name: 'Office', model: 'gemma-4-e4b', said: 'Don\'t let me forget to ring the florist tomorrow at nine.', state: '(s)', now: NOW });
  assert.deepEqual(ran, [['remember_commitment', { text: 'ring the florist', due: '2026-11-26T09:00:00', kind: 'reminder' }]]); assert.equal(out.reply, 'I\'ll remind you to ring the florist tomorrow at 09:00.');
  // looser words go to the model: its "Okay." alone no longer stands
  const loose = 'The florist closes early, don\'t let me forget to ring them.', o2 = await liteRequest({ chat: async () => ({ content: 'Okay.', toolCalls: [] }), run: createLiteRunner({ tool: () => null, now: () => NOW, said: () => loose }), name: 'Office', model: 'gemma-4-e4b', said: loose, state: '(s)', now: NOW });
  assert.equal(o2.reply, CLAIM_CHANGE);
}
console.log('a move with no block there (M85), "don\'t let me forget to" (M86): passed');
