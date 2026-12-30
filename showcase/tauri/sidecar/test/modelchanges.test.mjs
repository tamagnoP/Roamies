// Round 2, item 7 (the rest of feature 39 on Claude's route): a change Claude chose, with code's times (modelchanges.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MODEL_CHANGES, ONE_AT_A_TIME, ONE_CHANGE_RESULT, entriesQuestion, newEntries, placeModelTimes, twoChanges } from '../modelchanges.mjs';
import { createOneCall } from '../onecall.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const P = (name, args, said, title = '') => placeModelTimes(name, args, { said, now: NOW, title });

// his sentence holds the times: code's, the model's put aside
assert.deepEqual(P('schedule_block', { todo: 'p2x7', date: 'tomorrow', start: '14:00', minutes: 90 }, 'Could you find an hour tomorrow at 3 for the grant report draft?', 'Grant report draft'),
  { args: { todo: 'p2x7', date: 'tomorrow', start: '15:00', minutes: 60 }, placed: ['date', 'start', 'minutes'], kept: [] });
assert.deepEqual(P('move_block', { todo: 'k3f9', start: '10:00', end: '11:45' }, 'Move the budget review from 10 to quarter to twelve.', 'Budget review').args, { todo: 'k3f9', start: '11:45' }, 'from 10: where it is now; the model\'s end goes');
assert.deepEqual(P('schedule_block', { todo: 't5', date: 'friday', start: '13:00', minutes: 60 }, 'Put the thesis chapter on my calendar on Friday from 1 to 3.', 'Thesis chapter 2').args, { todo: 't5', date: 'friday', start: '13:00', end: '15:00' });
// BROKEN M78 (the owner, 2026-12-28): his "pm" holds for both hours, so code no longer puts 07:00 over Claude's 19:00
for (const said of ['Put the stock check on my calendar on Saturday from 7 to 8 pm.', 'The stock check is on Saturday, seven to eight in the evening, calendar it.']) assert.deepEqual(P('schedule_block', { title: 'Stock check', date: 'saturday', start: '19:00', end: '20:00' }, said, 'Stock check').args, { title: 'Stock check', date: 'saturday', start: '19:00', end: '20:00' }, said);
// a reminder: its kind and due time from his words
assert.deepEqual(P('remember_commitment', { text: 'Call the bank', due: '2030-01-01T09:00:00' }, 'I need to call the bank, remind me at 4.').args, { text: 'Call the bank', due: '2026-11-25T16:00:00', kind: 'reminder' });
assert.deepEqual(P('remember_commitment', { text: 'Call Anna', kind: 'reminder', due: 'in 20m' }, 'Remind me in 20 minutes to call Anna.').args, { text: 'Call Anna', kind: 'reminder', due: '2026-11-25T14:25:00' });
assert.deepEqual(P('remember_commitment', { text: 'Finish the slides', due: '2026-11-27T10:00:00' }, 'Add a to-do: finish the slides by Friday.').args, { text: 'Finish the slides', due: '2026-11-27' }, 'a due day, no hour the model made up');
// a due time for a to-do; a status change takes none
assert.deepEqual(P('update_commitment', { id: 'k3f9', due: 'Monday' }, 'Set the deadline for the budget review to Monday.', 'Budget review').args, { id: 'k3f9', due: '2026-11-30' });
assert.deepEqual(P('update_commitment', { id: 'k3f9', status: 'done' }, 'I finished the budget review yesterday at 5.', 'Budget review'), { args: { id: 'k3f9', status: 'done' }, placed: [], kept: [] });
// what his sentence doesn't hold stays the model's: an answer, "actually make it 5", a piece missing, a time code can't place
// BROKEN M38: "by 15 minutes" is no new length: what Claude worked out from the block stays, and code sets none
for (const said of ['Trim the budget review by 15 minutes.', 'Shorten the budget review a little, by 15 minutes.']) assert.deepEqual(P('move_block', { todo: 'k3f9', minutes: 45 }, said, 'Budget review'), { args: { todo: 'k3f9', minutes: 45 }, placed: [], kept: ['minutes'] }, said);
// BROKEN M57 (the living table, step 3; the owner, 2026-12-26): code never puts a number from his sentence over a length Claude worked
// out for a block that is there: minutes, an end, or a start and an end; the day and the start he said are still code's
for (const said of ['Take twenty minutes off the budget review.', 'Knock twenty minutes off the budget review.', 'The budget review can be twenty minutes shorter.', 'I need twenty minutes back from the budget review.', 'Give the budget review twenty minutes less.', 'Make the budget review twenty minutes longer.', 'The budget review was down for twenty minutes too long.'])
  for (const a of [{ minutes: 40 }, { end: '10:40' }, { start: '10:00', end: '10:40' }]) assert.deepEqual(P('move_block', { todo: 'k3f9', ...a }, said, 'Budget review').args, { todo: 'k3f9', ...a }, `${said} ${JSON.stringify(a)}`);
assert.deepEqual(P('move_block', { todo: 'k3f9', minutes: 40 }, 'Take twenty minutes off the budget review.', 'Budget review'), { args: { todo: 'k3f9', minutes: 40 }, placed: [], kept: ['minutes'] });
assert.deepEqual(P('move_block', { todo: 'k3f9', date: 'thursday', start: '09:00', end: '09:40' }, 'Move the budget review to Friday at 2 for an hour, less the twenty minutes we saved.', 'Budget review').args.end, '09:40', 'two lengths: none is placed');
assert.deepEqual(P('move_block', { todo: 'k3f9', date: 'thursday', start: '09:00', minutes: 40 }, 'Move the budget review to Friday at 2 for an hour.', 'Budget review'), { args: { todo: 'k3f9', date: 'friday', start: '14:00', minutes: 40 }, placed: ['date', 'start'], kept: ['minutes'] }, 'his day and start are code\'s, the length Claude\'s: he sees it before his yes');
assert.deepEqual(P('move_block', { todo: 'k3f9', start: '09:00', end: '09:40' }, 'Move the budget review to Friday at 2 for an hour.', 'Budget review').args, { todo: 'k3f9', date: 'friday', start: '14:00', minutes: 40 }, 'its start and end were a length: at his start');
assert.deepEqual(P('move_block', { todo: 'k3f9' }, 'Make the budget review forty minutes.', 'Budget review').args, { todo: 'k3f9', minutes: 40 }, 'Claude gave none: his');
assert.deepEqual(P('move_block', { todo: 'k3f9', minutes: 40 }, 'Make the budget review forty minutes.', 'Budget review'), { args: { todo: 'k3f9', minutes: 40 }, placed: ['minutes'], kept: [] }, 'the same length');
// a block that is there, booked again: the same rule; a new block's length is his, as before (above: "an hour", not 90)
assert.deepEqual(placeModelTimes('schedule_block', { todo: 'k3f9', date: 'today', start: '10:00', minutes: 40 }, { said: 'Take twenty minutes off the budget review.', now: NOW, title: 'Budget review' }).args.minutes, 40, 'taken away: no length of a block');
assert.deepEqual(placeModelTimes('schedule_block', { todo: 'k3f9', date: 'today', start: '10:00', minutes: 45 }, { said: 'The budget review needs only half of its ninety minutes.', now: NOW, title: 'Budget review', booked: true }).args.minutes, 45);
assert.deepEqual(P('move_block', { todo: 'k3f9', start: '17:00' }, 'Actually make it 5.', 'Budget review'), { args: { todo: 'k3f9', start: '17:00' }, placed: [], kept: ['start'] });
assert.deepEqual(P('remember_commitment', { text: 'Buy milk', due: '2026-11-27' }, 'Yes please.'), { args: { text: 'Buy milk', due: '2026-11-27' }, placed: [], kept: ['due'] });
assert.deepEqual(P('schedule_block', { todo: 't5', date: '2026-11-27', start: '09:00', minutes: 30 }, 'Two hours.', 'Thesis chapter 2'), { args: { todo: 't5', date: '2026-11-27', start: '09:00', minutes: 120 }, placed: ['minutes'], kept: ['date', 'start'] });
assert.deepEqual(P('schedule_block', { todo: 't5', date: 'tomorrow', start: '13:00', minutes: 60 }, 'Book the thesis chapter tomorrow after lunch for an hour.', 'Thesis chapter 2').args, { todo: 't5', date: 'tomorrow', start: '13:00', minutes: 60 }, 'after lunch: code can\'t place it, the model\'s stands');
assert.deepEqual(P('schedule_block', { todo: 't5', start: '09:00' }, '').args, { todo: 't5', start: '09:00' }, 'a request the app made: nothing placed');
assert.deepEqual(P('unschedule_block', { todo: 'k3f9' }, 'Take the budget review off on Friday.', 'Budget review'), { args: { todo: 'k3f9' }, placed: [], kept: [] });
// one change per request
assert.equal(twoChanges(['schedule_block', 'remember_commitment']), ONE_AT_A_TIME);
assert.equal(twoChanges(['list_commitments', 'move_block']), '');
assert.equal(twoChanges(null), '');
assert.ok(ONE_CHANGE_RESULT.startsWith('Not run: one change per request. Nothing was changed.'));
assert.deepEqual([...MODEL_CHANGES], ['remember_commitment', 'update_commitment', 'schedule_block', 'move_block', 'unschedule_block']);
// the tools of a model call, kept by onecall.mjs
{
  const o = createOneCall({ waitMs: 50 });
  o.begin(); o.turnEnd(['a', 'b'], ['list_commitments', 'move_block']);
  assert.deepEqual(await o.turnNames('b'), ['list_commitments', 'move_block']);
  assert.equal(await o.turnNames('z'), null);
  assert.equal(await o.single('a'), false);
}
// the wiring: inside the title-to-id wrapper, his own requests only; endsHere ends after a change, alone or not
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.ok(side.indexOf('tools.map((t) => (!MODEL_CHANGES.has(t.name)') < side.indexOf('tools.map((t) => (!TODO_ARGS[t.name]'), 'it sees ids');
  assert.match(side, /if \(!ctx\?\.toolCallId \|\| ctx\?\.seePrivate \|\| !askNow\?\.own\) return t\.execute\(args, ctx, \.\.\.rest\);/);
  // claude.confirmChanges false (the owner, 2026-12-04): saved at once, after code's times and the one-change check
  assert.match(side, /if \(tryv\(\(\) => settingsNow\(\)\.claude\?\.confirmChanges, true\) === false\) \{ logLine\('model_change', \{ tool: t\.name, how: 'run', asked: false, [^\n]*return t\.execute\(p\.args, ctx, \.\.\.rest\); \}\n\s*const question = changeQuestion/);
  // the tools of a turn come with its end (claudecode.mjs), since the claude program runs them after it
  assert.match(side, /const names = Array\.isArray\(e\.toolCallNames\) && e\.toolCallNames\.length === ids\?\.length \? e\.toolCallNames : /);
  assert.match(side, /oneCall\.turnEnd\(ids, names, args\);/, 'with each call\'s arguments (the owner, 2026-12-05: new entries together)');
  assert.match(fs.readFileSync(new URL('../claudecode.mjs', import.meta.url), 'utf8'), /type: 'turn_end', turn: this\.turn, stopReason: this\.#stopReason, usage, toolCalls, toolCallNames, toolCallArgs,/);
  assert.match(side, /const change = MODEL_CHANGES\.has\(name\) && !!askNow\?\.own;\n\s*if \(!change && raw !== QUESTION_LATE_RESULT && !\(await oneCall\.single\(ctx\.toolCallId\)\)\)/);
  assert.match(side, /const line = entryLines\.has\(ctx\.toolCallId\) \? entryLines\.get\(ctx\.toolCallId\) : raw === ENTRY_WITH_OTHERS \|\| raw === ENTRY_NOT_SAVED \? null : raw === ONE_CHANGE_RESULT \? ONE_AT_A_TIME : raw === NOT_SAVED_RESULT \? NOT_SAVED : raw === NO_ANSWER_RESULT \|\| raw === QUESTION_LATE_RESULT \? NO_ANSWER : lineFor\(/);
  // a change Claude chose: shown for a yes first, code's question from the call as it would run; nothing saved without it
  assert.match(side, /const askChange = \(\{ tool, args, said \}, opts, signal\) => answers\.ask\(\{ \.\.\.opts, instead: /, 'the same question, and "No, I meant …" while it is on screen');
  assert.match(side, /const question = changeQuestion\(\{ tool: t\.name, args: p\.args, [^\n]*\n[^\n]*\n[^\n]*\n\s*try \{ yes = \(await askChange\(\{ tool: t\.name, args: p\.args, said: askNow\?\.text \}, \{ placeholder: question, spoken, choices: \['Yes', 'No'\], limit: true \}, controller\?\.signal\)\) === 'yes'; \}/);
  assert.match(side, /if \(yes !== true\) \{ logLine\('model_change', [^\n]*return late \? NO_ANSWER_RESULT : NOT_SAVED_RESULT; \}\n\s*logLine\('model_change', \{ tool: t\.name, how: 'run'[^\n]*\n(?:\s*const learnt = await claudeShape\(t\.name, args, \{ tool: t\.name, args: p\.args \}\);[^\n]*\n)\s*const result = await t\.execute\(p\.args, ctx, \.\.\.rest\);/, 'after the yes: logged, the shape it teaches replayed (round 3, item 6), then run');
  assert.ok(!/logLine\('model_change', \{[^}]*(?:said|text|title)\b/.test(side), 'times and ids only in the log');
  assert.match(side, /const known = \(v\) => \(typeof v === 'string' && titleOf\(v\) != null \? v : 'unknown'\);/, 'an id that is no to-do\'s is not logged');
}
// The owner, 2026-12-05: two or three new entries in one turn are shown together, saved on one yes; a change to an
// existing to-do or block, or more than three, stays one per request
{
  const R = (text, due) => ({ name: 'remember_commitment', args: { text, ...(due ? { due } : {}) } });
  assert.equal(newEntries(null), null, 'arguments not known: one at a time');
  assert.deepEqual(newEntries([{ id: 'a', ...R('Talk at the institute', '2026-12-08') }, { id: 'b', ...R('Grant due', '2026-12-11') }]).map((c) => c.id), ['a', 'b']);
  assert.equal(newEntries([{ id: 'a', ...R('Talk') }, { id: 'b', name: 'move_block', args: { todo: 'c1' } }]), null, 'a change to an existing one');
  assert.equal(newEntries([1, 2, 3, 4].map((i) => ({ id: `x${i}`, ...R(`T${i}`) }))), null, 'four');
  assert.equal(newEntries([{ id: 'a', ...R('Talk') }, { id: 'b', name: 'list_commitments', args: {} }]), null, 'one change only: not a group');
  assert.equal(newEntries([{ id: 'a', ...R('Talk') }, { id: 'b', name: 'remember_commitment', args: { text: ' ' } }]), null, 'an entry with no text');
  const q = entriesQuestion(['Add the to-do "Talk", due on Tuesday 8 December?', 'Add the to-do "Grant", due on Friday 11 December?']);
  assert.equal(q.shown, 'Save both?\n- Add the to-do "Talk", due on Tuesday 8 December\n- Add the to-do "Grant", due on Friday 11 December');
  assert.equal(q.spoken, 'Add the to-do "Talk", due on Tuesday 8 December; Add the to-do "Grant", due on Friday 11 December. Save both?');
  assert.match(entriesQuestion(['a?', 'b?', 'c?']).shown, /^Save all 3\?/);
  const o = createOneCall();
  o.turnEnd(['a', 'b'], ['remember_commitment', 'remember_commitment'], [{ text: 'x' }, { text: 'y' }]);
  assert.deepEqual(await o.turnCalls('b'), [{ id: 'a', name: 'remember_commitment', args: { text: 'x' } }, { id: 'b', name: 'remember_commitment', args: { text: 'y' } }]);
  o.turnEnd(['c'], ['open'], null); assert.equal(await o.turnCalls('c'), null, 'no arguments: none');
}
console.log('model changes (feature 39 on Claude\'s route): passed');
