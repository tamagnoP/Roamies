// Local-only build, round 3, item 2: the change shown for a yes, said in the model's own words only when code's checks
// pass (worded.mjs). The sets' clock: Wednesday 25 November 2026, 14:05.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ASK_FIELD, WHY, wordedQuestion } from '../worded.mjs';

const now = new Date(2026, 10, 25, 14, 5).getTime();
const FIELDS = { schedule_block: ['date', 'start', 'end', 'minutes'], move_block: ['date', 'start', 'end', 'minutes'], remember_commitment: ['due'], update_commitment: ['due'], unschedule_block: [] };
const others = ['Budget review', 'Grant report draft', 'Thesis chapter 2'];
const check = (tool, args, title, ask, more = {}) => wordedQuestion({ ask, tool, given: args, args, title, now, others, strip: ['sir', 'Jarvis'], timeFields: FIELDS[tool], ...more });
const ok = (r, text) => { assert.equal(r.ok, true, JSON.stringify(r)); if (text) assert.equal(r.text, text); };
const no = (r, why) => assert.deepEqual(r, { ok: false, why });

// a booking: every piece, in the forms code accepts
const book = { title: 'Data cleaning', date: '2026-11-30', start: '15:00', minutes: 60 };
ok(check('schedule_block', book, 'Data cleaning', 'Shall I book "Data cleaning" on Monday at 3 pm for an hour, sir?'), 'Shall I book "Data cleaning" on Monday at 3 pm for an hour?');
// the owner, 2026-12-06: the clipped form is not used: the bubble's own question, or a sentence starting with the bare verb
no(check('schedule_block', book, 'Data cleaning', 'Book "Data cleaning" on Monday 30 November, 15:00 for 1 hour?'), 'clipped');
no(check('schedule_block', book, 'Data cleaning', 'Okay, put "Data cleaning" on the calendar on Monday at 3 pm for an hour?'), 'clipped');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book "Data cleaning" on Monday 30 November, 15:00 for 1 hour?', { bubble: 'Shall I book "Data cleaning" on Monday 30 November, 15:00 for 1 hour?' }), 'clipped');
no(check('schedule_block', book, 'Data cleaning', 'Sir, Book "Data cleaning" on Monday 30 November, 15:00 for 1 hour?', { bubble: 'Book "Data cleaning" on Monday 30 November, 15:00 for 1 hour?' }), 'clipped');
ok(check('schedule_block', book, 'Data cleaning', '"Data cleaning" on Monday at 3 pm for an hour: shall I book it?', { bubble: 'Book "Data cleaning" on Monday 30 November, 15:00 for 1 hour?' }));
ok(check('schedule_block', { ...book, title: 'Book club' }, 'Book club', '"Book club" on Monday at 3 pm for an hour: shall I put it in?'), undefined);
ok(check('schedule_block', book, 'Data cleaning', 'Sir, shall I put data cleaning on the calendar on the 30th at 3 o\'clock for sixty minutes?'), 'Shall I put data cleaning on the calendar on the 30th at 3 oclock for sixty minutes?'.replace('oclock', 'o\'clock'));
ok(check('schedule_block', book, 'Data cleaning', 'Shall I block Monday from 3 pm to 4 pm for Data cleaning?', { args: { ...book, minutes: undefined, end: '16:00' }, given: { ...book, minutes: undefined, end: '16:00' } }));
ok(check('schedule_block', { title: 'Poster printing', date: '2026-11-26', start: '09:00', end: '10:00' }, 'Poster printing', 'Shall I put "Poster printing" in tomorrow from 9 to 10?'));
ok(check('schedule_block', { title: 'Methods section', date: '2026-11-26', start: '10:00', minutes: 120 }, 'Methods section', 'Shall I book two hours for "Methods section" on Thursday at 10 am?'));
ok(check('schedule_block', { title: 'Lab inventory', date: '2026-11-25', start: '16:00', minutes: 30 }, 'Lab inventory', 'Shall I book half an hour for Lab inventory at 4 pm?'), undefined);
// each piece missing, or something more
no(check('schedule_block', book, 'Data cleaning', ''), 'none');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book it on Monday at 3 pm for an hour?'), 'title');
no(check('schedule_block', book, 'Data cleaning', 'Data cleaning, Monday at 3 pm for an hour?'), 'verb');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning at 3 pm for an hour?'), 'day');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday for an hour?'), 'start');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm?'), 'length');
// the owner, 2026-12-06: an end equal to the start plus the length says the length; another end doesn't
ok(check('schedule_block', book, 'Data cleaning', 'Shall I book "Data cleaning" on Monday from 15:00 to 16:00?'));
ok(check('schedule_block', { title: 'Lab notebook', date: '2026-11-27', start: '09:00', minutes: 60 }, 'Lab notebook', 'Shall I book "lab notebook" on Friday from 09:00 to 10:00?'));
ok(check('schedule_block', { title: 'Email backlog', date: '2026-11-26', start: '16:00', minutes: 30 }, 'Email backlog', 'Shall I book "email backlog" tomorrow from 16:00 to 16:30?'));
no(check('schedule_block', book, 'Data cleaning', 'Shall I book "Data cleaning" on Monday from 15:00 to 17:00?'), 'length');
no(check('schedule_block', { title: 'Late shift', date: '2026-11-26', start: '23:30', minutes: 60 }, 'Late shift', 'Shall I book "Late shift" tomorrow from 23:30 to 00:30?'), 'length');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Tuesday at 3 pm for an hour?'), 'day');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour, before your 5 pm call?'), 'extra');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour, after Budget review?'), 'other');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour, in ~/Projects?'), 'path');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour with Anna?', { masked: (t) => (/anna/i.test(t) ? 1 : 0) }), 'masked');
no(check('schedule_block', book, 'Data cleaning', "I've booked Data cleaning on Monday at 3 pm for an hour?"), 'claim');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour, or later?'), 'kind');
no(check('schedule_block', book, 'Data cleaning', 'Which Monday: shall I book Data cleaning at 3 pm for an hour?'), 'kind');
no(check('schedule_block', book, 'Data cleaning', "Shall I book Data cleaning on Monday at 3 pm for an hour, or not?"), 'kind');
no(check('schedule_block', book, 'Data cleaning', "Shall I book Data cleaning on Monday at 3 pm for an hour, not tomorrow?"), 'no');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour. Good?'), 'form');
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour.'), 'form');
no(check('schedule_block', book, 'Data cleaning', `Shall I book Data cleaning on Monday at 3 pm for an hour${', truly'.repeat(40)}?`), 'long');
// code placed his times differently from the model's: its sentence would describe another call
no(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour?', { given: { ...book, start: '16:00' } }), 'placed');
ok(check('schedule_block', book, 'Data cleaning', 'Shall I book Data cleaning on Monday at 3 pm for an hour?', { given: { ...book, date: 'monday', minutes: undefined, end: '16:00' } }), undefined);
// "May I" is no month
ok(check('schedule_block', book, 'Data cleaning', 'May I book Data cleaning on Monday at 3 pm for an hour?'));
// a title with a number in it is the title's
ok(check('update_commitment', { id: 't5', status: 'dropped' }, 'Thesis chapter 2', 'Shall I drop "Thesis chapter 2"?'));
// the other actions
ok(check('update_commitment', { id: 'k3f9', status: 'done' }, 'Budget review', 'Shall I mark Budget review as done?'));
no(check('update_commitment', { id: 'k3f9', status: 'done' }, 'Budget review', 'Tick off "Budget review"?'), 'clipped');
ok(check('update_commitment', { id: 'k3f9', status: 'done' }, 'Budget review', 'Shall I tick off "Budget review"?'));
no(check('update_commitment', { id: 'k3f9', status: 'done' }, 'Budget review', 'Shall I drop Budget review?'), 'verb');
no(check('update_commitment', { id: 'p2x7', status: 'dropped' }, 'Grant report draft', 'Grant report draft is dropped now, all right?'), 'claim');
ok(check('update_commitment', { id: 'p2x7', due: '2026-11-27' }, 'Grant report draft', 'Shall I make Grant report draft due on Friday?'));
no(check('update_commitment', { id: 'p2x7', due: '2026-11-27' }, 'Grant report draft', 'Shall I make Grant report draft due on Friday at 5 pm?'), 'extra');
ok(check('move_block', { todo: 'k3f9', date: '2026-11-26', start: '11:00' }, 'Budget review', 'Shall I move Budget review to tomorrow at 11 am?'));
ok(check('move_block', { todo: 'k3f9', start: '17:00' }, 'Budget review', 'Shall I push Budget review to 5 pm?'));
no(check('move_block', { todo: 'k3f9', start: '17:00' }, 'Budget review', 'Shall I move Budget review to 5 pm tomorrow?'), 'extra');
ok(check('unschedule_block', { todo: 'p2x7' }, 'Grant report draft', 'Shall I take Grant report draft off the calendar?'));
no(check('unschedule_block', { todo: 'p2x7' }, 'Grant report draft', 'Shall I take Grant report draft off the calendar for today?'), 'extra');
ok(check('remember_commitment', { text: 'call Anna', kind: 'reminder', due: '2026-11-25T14:25' }, 'call Anna', 'Shall I remind you to call Anna at 14:25?'));
no(check('remember_commitment', { text: 'call Anna', kind: 'reminder', due: '2026-11-25T14:25' }, 'call Anna', 'Remind you at 2:25 pm to call Anna?'), 'clipped');
ok(check('remember_commitment', { text: 'call Anna', kind: 'reminder', due: '2026-11-25T14:25' }, 'call Anna', 'Call Anna at 2:25 pm: shall I remind you?'));
no(check('remember_commitment', { text: 'call Anna', kind: 'reminder', due: '2026-11-25T14:25' }, 'call Anna', 'Shall I remind you to call Anna in 20 minutes?'), 'start');
ok(check('remember_commitment', { text: 'finish the slides', due: '2026-11-27' }, 'finish the slides', 'Shall I add "finish the slides" to your list, due Friday?'));
no(check('remember_commitment', { text: 'finish the slides', due: '2026-11-27' }, 'finish the slides', 'Shall I remind you to finish the slides on Friday?'), 'verb');
// every reason is named, and nothing else
assert.ok(['none', 'placed', 'form', 'long', 'clipped', 'title', 'verb', 'day', 'start', 'length', 'extra', 'other', 'path', 'masked', 'claim', 'kind', 'no'].every((w) => WHY.includes(w)));
assert.match(ASK_FIELD, /^How you would ask him for a yes to exactly this call/);
assert.ok(ASK_FIELD.includes('Ask it as a question, "Shall I book …?" or "…: shall I book it?", never as the bare action ("Book …?"). Always fill it.'), 'the field asks for the "Shall I" form (the owner, 2026-12-06)');

// the sidecar: Claude's route only, the bubble keeps code's question, and the field is never part of the call
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  assert.match(side, /const \{ ask: modelAsk, \.\.\.args \} = args0 \?\? \{\};/, 'the field is taken off before anything runs');
  assert.match(side, /try \{ yes = \(await askChange\(\{ tool: t\.name, args: p\.args, said: askNow\?\.text \}, \{ placeholder: question, spoken, choices: \['Yes', 'No'\], limit: true \}/, 'the bubble: code\'s question; said: the model\'s when it passed');
  assert.match(side, /logLine\('question_worded', \{ tool, by: w\.ok \? 'model' : 'code', why: w\.ok \? null : w\.why \}\);/, 'logged without the words');
  assert.match(side, /const sentTools = wordQuestionTools\(/, 'the field only in what is sent to Claude');
  const lite = fs.readFileSync(new URL('../lite.mjs', import.meta.url), 'utf8');
  assert.ok(!/wordQuestion|ASK_FIELD/.test(lite), 'never on the local route');
}
console.log('questions worded by the model (round 3, item 2): passed');
