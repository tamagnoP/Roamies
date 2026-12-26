// Round 3, item 6 (the owner's yes of 2026-12-07): the sentence shapes (shapes.mjs) and their place in the lite request
// (lite.mjs: shapeRequest, shapeReplay, liteRequest's learn), with stand-in tools. Run: node test/shapes.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCOPE, SHAPES, addShape, answered, argsOf, askedNow, fitAll, fitShape, forgotLine, learnQuestion, oneChangeOf, shapeAction, shapeKey, shapeOf, shapeWords, shapesFrom, tokens } from '../shapes.mjs';
import { createLiteRunner, liteRequest, sameCall, shapeReplay, shapeRequest } from '../lite.mjs';
import { smallFill } from '../phrases.mjs';

const fill = smallFill({ name: 'Jarvis', address: 'sir' });
const put = shapeOf('Put the grant figures on my calendar tomorrow from 9 to 10.', { n: 'schedule_block', a: { todo: 'grant figures' } }, { fill });
const book = shapeOf('Book an hour for the data backup on Friday at 10.', { n: 'schedule_block', a: { todo: 'data backup' } }, { fill });
const done = shapeOf('The ethics form is finished, you can tick it off.', { n: 'update_commitment', a: { todo: 'Ethics form', status: 'done' } }, { fill });

// ---- what a shape holds: the frame only (answer 2's "never kept": the words in [text])
assert.deepEqual(SCOPE, ['remember_commitment', 'update_commitment', 'schedule_block', 'move_block', 'unschedule_block'], 'answer 1: the five tools');
assert.deepEqual(put, { tool: 'schedule_block', parts: [{ w: 'put' }, { w: 'the' }, { text: 1 }, { w: 'on' }, { w: 'my' }, { w: 'calendar' }, { when: 1 }], fixed: {} });
assert.equal(shapeWords(put), 'put the … on my calendar [when]'); assert.equal(shapeWords(book), 'book [when] for the … [when]');
assert.deepEqual(done.fixed, { status: 'done' }); assert.equal(shapeWords(done), 'the … is finished you can tick it off');
assert.ok(!JSON.stringify([put, book, done]).match(/grant|figures|backup|ethics|friday|tomorrow|\b9\b|10/i), 'no word of [text] or of a time is kept');
assert.equal(learnQuestion(put), 'Shall I take "put the … on my calendar …" as booking a block from now on?', 'the plan\'s bubble');
assert.equal(forgotLine(book), 'You\'ve said no to "book … for the … …" twice, so I won\'t take it that way again.');
assert.deepEqual(['remember_commitment', 'update_commitment', 'schedule_block', 'move_block', 'unschedule_block'].map((tool) => shapeAction({ tool })), ['adding a to-do', 'ticking off a to-do', 'booking a block', 'moving a block', 'taking a block off the calendar']);
assert.equal(shapeAction({ tool: 'update_commitment', fixed: { status: 'dropped' } }), 'dropping a to-do');
// The small words at either end aside (the persona's name, "please", "can you")
assert.deepEqual(tokens('Jarvis, can you put it there please?', fill).list.map((t) => t.w), ['put', 'it', 'there']);

// ---- the never rules (answer 2; the plan's C.2)
const why = (said, call, o = {}) => shapeOf(said, call, { fill, ...o }).why;
assert.equal(why('Write a note: the slides are done.', { n: 'write_note', a: { title: 'slides' } }), 'scope', 'notes: never');
assert.equal(why('Read me segment.py.', { n: 'read_file', a: { file: 'segment.py' } }), 'scope');
assert.equal(why('Put the grant figures on my calendar tomorrow.', { n: 'schedule_block', a: { todo: 'slides' } }), 'text', 'the free text not his words: nothing learned (a part of them: code\'s replay, below)');
assert.equal(why('Book 2 rooms for the workshop on Friday at 10.', { n: 'schedule_block', a: { todo: 'workshop' } }), 'number', 'a number outside [when]');
assert.equal(why('Book a slot for the workshop with the budget review team on Friday at 10.', { n: 'schedule_block', a: { todo: 'workshop' } }, { titles: ['Budget review'] }), 'title', 'a to-do\'s title among the frame words');
assert.equal(why('Book a slot for the workshop with Mara on Friday at 10.', { n: 'schedule_block', a: { todo: 'workshop' } }, { masked: ['Mara'] }), 'masked', 'a word on his masking list');
assert.equal(why('So I was thinking that maybe it would be good if you could book the workshop for me on Friday at 10 please.', { n: 'schedule_block', a: { todo: 'workshop' } }), 'long', `more than ${SHAPES.maxFixed} frame words`);
assert.equal(why('The workshop, on Friday at 10.', { n: 'schedule_block', a: { todo: 'workshop' } }), 'short', 'a frame of glue words would fit almost anything');
assert.equal(why('Make the grant report draft due on Monday instead.', { n: 'update_commitment', a: { todo: 'grant report draft' } }), 'scope', 'a due day: code\'s own rules');
assert.equal(SHAPES.maxFixed, 12); assert.equal(SHAPES.keep, 50); assert.equal(SHAPES.askAgainDays, 30); assert.equal(SHAPES.noes, 2);

// ---- a fit: the fixed words in order, one [when] where the shape has one, 1 to 8 words in [text], his capitals kept
assert.deepEqual(fitShape(put, 'Put the Conference Poster on my calendar on Monday from 2 to 3.', fill), { text: 'Conference Poster' });
assert.deepEqual(fitShape(put, 'Jarvis, put the conference poster on my calendar on Monday from 2 to 3, please.', fill), { text: 'conference poster' });
assert.deepEqual(fitShape(book, 'Book two hours for the survey analysis tomorrow at 1.', fill), { text: 'survey analysis' });
assert.deepEqual(fitShape(done, 'The lab inventory is finished, you can tick it off.', fill), { text: 'lab inventory' });
// near misses (set L's kinds): none fits
for (const [s, said] of [[put, 'Put the grant figures on my work calendar tomorrow from 11 to 12.'], [put, 'Put the ethics form on my list for Friday.'], [put, 'Put the grant figures on my calendar.'],
  [book, 'Book 2 rooms for the workshop on Friday at 10.'], [book, 'Book me a flight to Lisbon on Friday at 10.'], [book, 'Book an hour for the one two three four five six seven eight nine on Friday at 10.'],
  [shapeOf('Block Thursday from 9 to 11 for the grant narrative.', { n: 'schedule_block', a: { todo: 'grant narrative' } }, { fill }), 'Clear Thursday from 2 to 3 for the grant narrative.']]) assert.equal(fitShape(s, said, fill), null, said);
assert.deepEqual(argsOf(done, 'lab inventory'), { todo: 'lab inventory', status: 'done' });
// two shapes that fit differently: neither
const put2 = shapeOf('Put the poster on my calendar tomorrow from 9 to 10.', { n: 'unschedule_block', a: { todo: 'poster' } }, { fill });
assert.deepEqual(fitAll([put, put2], 'Put the slides on my calendar tomorrow at 9.', fill), { conflict: true });
assert.equal(fitAll([put, book], 'Put the slides on my calendar tomorrow at 9.', fill).shape, put);
assert.equal(fitAll([], 'anything'), null);

// ---- the list in shapes.json: at most 50, the oldest unused dropped first; a shape there is kept as it is
let l = [];
for (let i = 0; i < 52; i++) l = addShape(l, { ...put, parts: [{ w: `w${i}` }, ...put.parts] }, 1000 + i, `s${i}`);
assert.equal(l.length, 50); assert.ok(!l.some((x) => x.id === 's0' || x.id === 's1'), 'the oldest unused went');
assert.equal(addShape(l, { ...put, parts: [{ w: 'w5' }, ...put.parts] }, 9e9, 'again').length, 50, 'the same frame again: not added twice');
assert.deepEqual(Object.keys(l[0]).sort(), ['fixed', 'id', 'lastUsed', 'learned', 'no', 'parts', 'tool', 'used', 'yes']);
// answer 3: yes and no counted, counts only; the second no forgets it
let s = addShape([], put, 1, 'p1');
s = answered(s, 'p1', true, 5).shapes; assert.deepEqual([s[0].yes, s[0].used, s[0].lastUsed, s[0].no], [1, 1, 5, 0]);
let r = answered(s, 'p1', false); assert.equal(r.forgotten, null); assert.equal(r.shapes[0].no, 1);
r = answered(r.shapes, 'p1', false); assert.equal(r.forgotten.id, 'p1'); assert.deepEqual(r.shapes, [], 'two noes: forgotten');
// declined: only a key, for 30 days
assert.match(shapeKey(put), /^[0-9a-f]{16}$/);
assert.deepEqual(Object.keys(askedNow({ a: Date.now() - 29 * 864e5, b: Date.now() - 31 * 864e5 })), ['a']);
assert.deepEqual(shapesFrom({ shapes: [put, { tool: 'write_note', parts: [{ text: 1 }] }, { tool: 'schedule_block', parts: [{ w: 'x' }] }], asked: [] }), { shapes: [put], asked: {} }, 'read leniently: what isn\'t a shape is left out');

// ---- lite.mjs: the replay, the fit before the model, and learning after a yes (stand-in tools)
const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const TODOS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'e1', title: 'Ethics form' }, { id: 'l4', title: 'Lab inventory' }];
const ran = [];
const tool = (n) => ({ execute: async (a) => { ran.push({ n, a }); return n === 'schedule_block' ? `"${a.title ?? a.todo}" is on the calendar ${a.date}, ${a.start}.` : `${a.id} is now ${a.status}.`; } });
const runner = (said) => createLiteRunner({ tool, todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async () => [], dueOf: async () => null });
const shapes = { list: addShape(addShape([], put, 1, 'p1'), done, 2, 'd1'), fill, use: true, learn: true, titles: TODOS.map((t) => t.title), masked: [] };
{
  const said = 'Put the conference poster on my calendar on Monday from 2 to 3.', run = runner(said);
  const dry = await run.dry('schedule_block', { todo: 'conference poster' }, () => ({ places: { date: '2026-11-30', start: '14:00', end: '15:00' } }));
  assert.deepEqual(dry, { dry: { tool: 'schedule_block', args: { title: 'conference poster', date: '2026-11-30', start: '14:00', end: '15:00' } } }, 'dry: the call as it would run, nothing run');
  assert.equal(ran.length, 0);
  assert.ok(sameCall({ tool: 'schedule_block', args: { title: 'Conference Poster', date: 'monday', start: '14:00' } }, { tool: 'schedule_block', args: { title: 'conference poster', date: '2026-11-30', start: '14:00' } }, NOW), 'the same day, said or written');
  assert.ok(!sameCall({ tool: 'schedule_block', args: { title: 'poster', start: '14:00' } }, { tool: 'schedule_block', args: { title: 'poster', start: '15:00' } }));
  // the owner's answer 2 (2026-12-07): the same length in another form is the same call; another length isn't
  const B = (args) => ({ tool: 'schedule_block', args: { title: 'poster', date: '2026-11-26', ...args } });
  assert.ok(sameCall(B({ start: '09:00', minutes: 120 }), B({ start: '09:00', end: '11:00' }), NOW), '120 minutes from 9 is 9 to 11');
  assert.ok(sameCall(B({ start: '9:00', end: '11:00' }), B({ start: '09:00', minutes: '120' }), NOW));
  assert.ok(!sameCall(B({ start: '09:00', minutes: 60 }), B({ start: '09:00', end: '11:00' }), NOW), 'another length');
  assert.ok(!sameCall(B({ start: '10:00', minutes: 60 }), B({ start: '09:00', end: '10:00' }), NOW), 'another start');
  assert.ok(!sameCall(B({ minutes: 120 }), B({ start: '09:00', end: '11:00' }), NOW), 'no start is not a start');
  assert.ok(!sameCall(B({ start: '09:00', end: '11:00', minutes: 60 }), B({ start: '09:00', end: '11:00' }), NOW), 'a call that disagrees with itself');
  // the owner's answer 3: reads don't stop a shape being learned; any other call is another change
  assert.equal(oneChangeOf(['list_commitments', 'update_commitment']), 'update_commitment');
  assert.equal(oneChangeOf(['update_commitment', 'show_day']), 'update_commitment');
  assert.equal(oneChangeOf(['update_commitment', 'schedule_block']), null);
  assert.equal(oneChangeOf(['list_commitments', 'take_screenshot', 'update_commitment']), null, 'a call not known as a read counts as another');
  assert.equal(oneChangeOf(['list_commitments']), null);
  let asked = null;
  const out = await shapeRequest({ said, run, shapes, now: NOW, items: TODOS, confirm: async ({ question }) => { asked = question; return true; } });
  assert.equal(out.by, 'shape'); assert.equal(out.answer, 'yes'); assert.equal(out.shape.id, 'p1');
  assert.match(asked, /^Book "conference poster" on Monday 30 November from 14:00 to 15:00\?$/, 'always shown for his yes (answer 3), code\'s question');
  assert.equal(ran.length, 1); assert.deepEqual(ran[0].a, { title: 'conference poster', date: 'monday', start: '14:00', end: '15:00' });
  ran.length = 0;
  const no = await shapeRequest({ said, run: runner(said), shapes, now: NOW, items: TODOS, confirm: async () => false });
  assert.equal(no.by, 'declined'); assert.equal(no.answer, 'no'); assert.equal(ran.length, 0, 'a no saves nothing');
  assert.equal(await shapeRequest({ said, run: runner(said), shapes, now: NOW, items: TODOS, confirm: null }), null, 'no way to ask: not used');
  assert.equal(await shapeRequest({ said: 'The garden party is finished, you can tick it off.', run: runner(''), shapes, now: NOW, items: TODOS, confirm: async () => true }), null, 'no such to-do: the model\'s, as before');
  assert.equal(ran.length, 0);
}
// liteRequest: code first, then the shape, then the model; a fit makes no model call
{
  const said = 'The lab inventory is finished, you can tick it off.';
  let chats = 0;
  const out = await liteRequest({ chat: async () => { chats++; return { content: 'x', toolCalls: [] }; }, run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes });
  assert.equal(chats, 0, 'no model call'); assert.equal(out.by, 'shape'); assert.deepEqual(out.shape, { id: 'd1', tool: 'update_commitment', answer: 'yes' });
  assert.deepEqual(ran.at(-1), { n: 'update_commitment', a: { id: 'l4', status: 'done' } }); ran.length = 0;
  const off = await liteRequest({ chat: async () => { chats++; return { content: 'Noted.', toolCalls: [] }; }, run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes: { ...shapes, use: false } });
  assert.equal(chats, 1, 'shapes off: the model is asked (the mutation check)'); assert.equal(off.shape, undefined);
}
// Learning: one change the model chose, shown, his yes, it ran, and code's replay gives the same call
{
  const said = 'Keep Thursday from 9 to 11 for the grant narrative.'; // "block … for" is code's own since the living table's step 3
  const model = (calls) => { let n = 0; return async () => (n++ ? { content: '', toolCalls: [] } : { content: '', toolCalls: calls.map(([name, a], i) => ({ id: `c${i}`, name, args: JSON.stringify(a) })) }); };
  const out = await liteRequest({ chat: model([['schedule_block', { todo: 'grant narrative' }]]), run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes: { ...shapes, list: [] } });
  assert.equal(shapeWords(out.learn), 'keep [when] for the …'); assert.equal(out.learn.tool, 'schedule_block');
  const no = await liteRequest({ chat: model([['schedule_block', { todo: 'grant narrative' }]]), run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => false, shapes: { ...shapes, list: [] } });
  assert.equal(no.learn, undefined, 'a no: nothing learned');
  const other = await liteRequest({ chat: model([['schedule_block', { todo: 'the narrative for the grant' }]]), run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes: { ...shapes, list: [] } });
  assert.equal(other.learn, undefined, 'the free text not his words: nothing learned');
  const quiet = await liteRequest({ chat: model([['schedule_block', { todo: 'grant narrative' }]]), run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes: { ...shapes, list: [], learn: false } });
  assert.equal(quiet.learn, undefined, 'learn off (company, stood down, private, an answer): nothing');
  // the owner's answer 3 (2026-12-07): a read before the change doesn't stop it; a second change does
  const read = await liteRequest({ chat: model([['read_daily', {}], ['schedule_block', { todo: 'grant narrative' }]]), run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes: { ...shapes, list: [] } });
  assert.equal(read.calls.length, 2); assert.equal(shapeWords(read.learn), 'keep [when] for the …', 'a read first: still learned');
  const two = await liteRequest({ chat: model([['schedule_block', { todo: 'grant narrative' }], ['remember_commitment', { text: 'grant narrative' }]]), run: runner(said), name: 'Office', said, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes: { ...shapes, list: [] } });
  assert.equal(two.learn, undefined, 'two changes: nothing learned');
  const coded = 'I\'m done with the budget review.';
  const byCode = await liteRequest({ chat: model([['update_commitment', { todo: 'budget review', status: 'done' }]]), run: runner(coded), name: 'Office', said: coded, state: '', now: NOW, items: TODOS, confirm: async () => true, shapes: { ...shapes, list: [] } });
  assert.equal(byCode.learn, undefined, 'what code decided from his words isn\'t the model\'s choice: nothing learned');
  // the replay itself: a candidate whose call isn't the one that ran
  assert.equal(await shapeReplay({ said, shape: shapeOf(said, { n: 'schedule_block', a: { todo: 'grant narrative' } }, { fill }), real: { tool: 'schedule_block', args: { title: 'grant narrative', date: '2026-11-26', start: '10:00', end: '11:00' } }, run: runner(said), fill, now: NOW, items: TODOS }), false, 'another time: not the same call');
}

// ---- where it is wired (sidekick.mjs, lite.mjs): the order, the setting, the file, the logs
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8'), lite = fs.readFileSync(new URL('../lite.mjs', import.meta.url), 'utf8'), pi = fs.readFileSync(new URL('../pi.mjs', import.meta.url), 'utf8');
assert.match(lite, /const coded = await codeRequest\([^\n]*\n[^\n]*\n  \/\/ Round 3, item 6: a learned shape, before the model\.\n  if \(shapes\?\.use\) \{/, 'local route: code, then the shape, then the model');
assert.match(side, /await codeDid\(text, byVoice\)\) return; \/\/ round 2, item 6: no request\n  if \(ownAsk && !briefing && kind === 'request' && !image && !note && await shapeDid\(text, byVoice\)\) return;/, "Claude's route: the same order");
assert.match(pi, /learnShapes: \{ default: 'ask', ok: \(v\) => LEARN_MODES\.includes\(v\) \}/, 'answer 4: its own setting, "ask" by default');
assert.match(pi, /'understanding\.learn', 'understanding\.learnShapes'/, 'protecting');
assert.match(pi, /const PATHS = \{ state: 'state\.json', shapes: 'shapes\.json'/, 'answer 5: shapes.json beside state.json (both in ~/Ladoa/state, round 3, item 4)');
for (const k of ['shape_learned', 'shape_used', 'shape_forgotten', 'shape_asked']) assert.match(side, new RegExp(`logLine\\('${k}', \\{ tool: `), `${k}: the tool, never the words`);
assert.match(side, /if \(mode === 'off' \|\| company\.on\(\) \|\| stood\?\.on\(\)\) return;/, 'nothing learned with company or stood down, in either mode');
console.log('the sentence shapes: passed');
