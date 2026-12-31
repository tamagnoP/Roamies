// Round 2, item 5 (the catalogue plan's point 3): code asks for a missing piece (pieces.mjs), and the sidecar's wiring.
import assert from 'node:assert/strict';
import { SPOKEN, TYPED } from '../order.mjs';
import fs from 'node:fs';
import { NEVER_MIND, PRIVATE_LABEL, blockOrDeadline, lengthPiece, missingPiece, whichAnswer, whichLabels, whichToDo } from '../pieces.mjs';
import { SETS } from '../bench/local/sets.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(), at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
const items = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }, { id: 'r1', title: 'Call the bank', kind: 'reminder' }];
const asked = [];
const free = (day, minutes, n) => { asked.push([new Date(day).getDate(), minutes, n]); return [at(new Date(day).getDate(), 9), at(new Date(day).getDate(), 11), at(new Date(day).getDate(), 13), at(new Date(day).getDate(), 15)].slice(0, n); };
const ask = (said, o = {}) => missingPiece(said, { items, now: NOW, free, name: 'Jarvis', ...o });

// a reminder with no time: today's free starts, "Never mind" last; said or clicked, his sentence completed
{
  const m = ask('Remind me to call the plumber.');
  assert.deepEqual([m.action, m.piece, m.question], ['remind', 'when', 'When should I remind you?']);
  assert.deepEqual(m.choices, ['09:00', '11:00', '13:00', NEVER_MIND]);
  assert.deepEqual(asked.at(-1), [25, 30, 4], 'today, half an hour');
  assert.deepEqual(m.clicks, [{ kind: 'pick', row: 0 }, { kind: 'pick', row: 1 }, { kind: 'pick', row: 2 }, { kind: 'none' }]);
  assert.equal(m.fill({ kind: 'pick', row: 1 }), 'Remind me to call the plumber at 11:00.');
  assert.equal(m.fill(m.parse('at 5 pm')), 'Remind me to call the plumber at 5 pm.');
  assert.equal(m.fill(m.parse('5 pm')), 'Remind me to call the plumber at 5 pm.', '"at" put before a bare time');
  assert.equal(m.fill(m.parse('tomorrow at 9')), 'Remind me to call the plumber tomorrow at 9.');
  assert.equal(m.fill(m.parse('um, half past four please')), 'Remind me to call the plumber at half past four.');
  assert.deepEqual(m.parse('the second one'), { kind: 'pick', row: 1 });
  assert.deepEqual(m.parse('13:00'), { kind: 'pick', row: 2 });
  for (const w of ['never mind', 'None', 'no', 'cancel']) assert.deepEqual(m.parse(w), { kind: 'none' }, w);
  for (const w of ['the plumber', 'yes', '', 'the fourth']) assert.equal(m.parse(w), null, `"${w}" leaves it open`);
  assert.equal(m.fill(null), null);
}
// Jarvis, please …: the persona's name and polite words aside
assert.equal(ask('Jarvis, please remind me to water the plants.').piece, 'when');
// after the working day: tomorrow's starts
{
  const late = at(25, 19);
  const m = ask('Remind me to call the plumber.', { now: late });
  assert.deepEqual(m.choices, ['Tomorrow, 09:00', 'Tomorrow, 11:00', 'Tomorrow, 13:00', NEVER_MIND]);
  assert.equal(m.fill({ kind: 'pick', row: 0 }), 'Remind me to call the plumber tomorrow at 09:00.');
}
// a block for an open to-do (its whole title, or its first two words): the time, on the day he said
{
  const m = ask('Book two hours for the grant report draft on Thursday.');
  assert.deepEqual([m.action, m.piece, m.question], ['book', 'start', 'What time?']);
  assert.deepEqual(asked.at(-1), [26, 120, 4], 'Thursday, two hours');
  assert.equal(m.fill({ kind: 'pick', row: 0 }), 'Book two hours for the grant report draft on Thursday at 09:00.');
  const l = ask('Put the thesis chapter on my calendar on Friday at 9.');
  assert.deepEqual([l.action, l.piece, l.question, l.choices], ['book', 'length', 'For how long?', ['30 minutes', '1 hour', '2 hours', NEVER_MIND]]);
  assert.equal(l.fill(l.parse('for two hours')), 'Put the thesis chapter on my calendar on Friday at 9 for two hours.');
  assert.equal(l.fill(l.parse('2 hours')), 'Put the thesis chapter on my calendar on Friday at 9 for two hours.', 'a button said: its words'); assert.equal(l.fill(l.parse('45 minutes')), 'Put the thesis chapter on my calendar on Friday at 9 for 45 minutes.');
  const d = ask('Schedule an hour for the thesis chapter at 10.');
  assert.deepEqual([d.piece, d.question, d.choices], ['day', 'Which day?', ['Today', 'Tomorrow', 'Friday', NEVER_MIND]]);
  assert.equal(d.fill(d.parse('Monday')), 'Schedule an hour for the thesis chapter at 10 on Monday.');
}
// a due day for a to-do code knows by its whole title
{
  const m = ask('Set a deadline for the budget review.');
  assert.deepEqual([m.action, m.piece, m.question, m.choices], ['due', 'due', 'By when?', ['Today', 'Tomorrow', 'Friday', NEVER_MIND]]);
  assert.equal(m.fill(m.parse('on Monday')), 'Set a deadline for the budget review on Monday.');
  // the owner, 2026-12-26: a day he gives as the answer is a day he sets: not shown for a second yes
  const s = ask('The budget review is due.');
  assert.deepEqual([s.question, s.fill(s.parse('on Monday')), s.fill({ kind: 'pick', row: 0 })], ['By when?', 'The budget review is due on Monday now.', 'The budget review is due today now.']);
}
// BROKEN M52: the calendar's page, photo or app is no calendar
for (const said of ['Put the thesis chapter poster on the calendar page tomorrow at 9.', 'Put the thesis chapter photo on my calendar app tomorrow at 9.']) assert.equal(ask(said), null, said);
// not asked: complete, more than one piece missing, a reminder's title, no to-do named, another action, a time code
// can't place, two requests
for (const said of ['Book 30 minutes tomorrow at 4 for the thesis chapter.', 'Book an hour for the thesis chapter.', 'Book two hours on Thursday for call the bank.',
  'Book two hours on Thursday.', 'Move the grant report draft to Friday.', 'Remind me in 20 minutes to call Anna.', 'Remind me at the weekend to call Anna.',
  'Book two hours for the grant report draft on Thursday and then remind me.', 'What is on my calendar?', 'Draw me a diagram of the water cycle.']) assert.equal(ask(said), null, said);
// of the bench's sets A to H and R, only F5 lacks one piece code can ask for
{
  const hits = [];
  for (const [set, tasks] of Object.entries(SETS)) if (set !== 'M') tasks.forEach(([said], k) => { if (ask(said)) hits.push(`${set}${k}`); });
  assert.deepEqual(hits, ['F5', 'Z21'], 'Z21, "Schedule for the budget review on Friday at 10?", is asked for how long, and nothing is saved');
}
// no question or button holds a to-do's title (a private title is never shown or spoken here)
{
  const all = ['Remind me to call the plumber.', 'Book two hours for the grant report draft on Thursday.', 'Put the thesis chapter on my calendar on Friday at 9.', 'Set a deadline for the budget review.'].map((s) => ask(s));
  for (const m of all) for (const t of [m.question, ...m.choices, m.hint]) for (const i of items) assert.ok(!t.toLowerCase().includes(i.title.toLowerCase().split(' ')[0]), `${t}: no title`);
}
// nothing offered, nothing to click but "Never mind"; a time can still be said
{
  const m = missingPiece('Remind me to call the plumber.', { items, now: NOW, free: () => [], name: '' });
  assert.deepEqual(m.choices, [NEVER_MIND]);
  assert.equal(m.fill(m.parse('at 6')), 'Remind me to call the plumber at 6.');
}

// ---- the sidecar: after the code that answers by itself, before the request is made, on both routes; typed answers
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /piece: \(\) => pieceAsked\(byVoice \? text : text\.trim\(\), byVoice\),/);
assert.deepEqual([TYPED.at(-1), SPOKEN.at(-1)], ['piece', 'piece'], 'typed and spoken: asked last, before the request');
assert.match(side, /  if \(!area\?\.file && firstOf\(SPOKEN, readersOf\(text, true, alts\)\)\) return;[^\n]*\n  if \(!area\?\.file\) return enqueue\(/, 'spoken: then the request');
assert.match(side, /  if \(text\?\.trim\(\) && pieceTyped\(text\)\) return;[^\n]*\n  if \(text\?\.trim\(\) && !pieceOpen && answers\.open\(\)\) \{ if \(answers\.taken\(text\)\) return; answers\.drop\(\); \}[^\n]*\n  if \(text\?\.trim\(\)\) \{ standUp\('typed'\);/, 'typed while it is open: the answer, else a new request (round 3, item 1: typed while any other question is open, its answer when it is one; else it closes at once, the owner, 2026-12-06)');
assert.match(side, /function pieceTyped\(text\) \{\n  if \(!pieceOpen\) return false;\n  if \(answers\.taken\(text\)\) return true;\n  logLine\('piece_dropped', \{\}\);\n  pieceCtl\?\.abort\(\);\n  return false;\n\}/, 'not an answer: the question dropped, the words go on (the owner, 2026-12-04)');
assert.match(side, /free: \(day, minutes, n\) => cal\.freeStarts\(day, minutes, n\)/, 'the calendar\'s free starts');
const fn = side.slice(side.indexOf('async function askPiece('), side.indexOf('\n}\n', side.indexOf('async function askPiece(')));
assert.match(fn, /answers\.ask\(\{ placeholder: m\.question, spoken: m\.question, choices: m\.choices, clicks: m\.clicks, hint: m\.hint, parse: m\.parse, limit: true \}, ctl\.signal\)/, 'with the time limit (the owner, 2026-12-05)');
assert.match(fn, /if \(late\) \{ logLine\(logKind, \{ by: 'time' \}\); (?:codeExchange\(text, [^;]*\); )?aloud\(sir\(NO_ANSWER\), 'concerned'\); flow\.settle\(\); return; \}/, 'its time ran out: one line, nothing changed');
assert.match(fn, /if \(a\?\.kind === 'none'\) \{ (?:codeExchange\(text, [^;]*\); )?flow\.endNow\('none'\); return; \}/, 'never mind: nothing changed, nothing said');
assert.match(fn, /enqueue\(filled, \{ interrupt: true, byVoice \}\);/, 'then his sentence, completed, as a request');
assert.ok(!/logLine\('piece_[a-z]+', \{[^}]*(?:text|filled|question)/.test(side), 'the log has the action, the piece and how it was answered, never the words');

// ---- round 2, item 6: which to-do; the owner, 2026-12-04: part of a title more than one has, and the block or the deadline
{
  const NOW2 = new Date(2026, 10, 25, 14, 5).getTime();
  const ITEMS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }, { id: 't6', title: 'Thesis chapter 3', private: true }, { id: 'q1', title: 'Poster' }, { id: 'q2', title: 'Poster' }];
  const W = (s) => whichToDo(s, { items: ITEMS, now: NOW2 });
  assert.equal(W('Take it off the calendar').it, true);
  assert.deepEqual(W('Move the poster to Friday at 2').which.map((x) => x.id), ['q1', 'q2']);
  assert.equal(W('Move the poster to Friday at 2').fill(ITEMS[4]), 'Move Poster to friday at 2.');
  assert.equal(W('Take the budget review off the calendar'), null, 'named whole and alone');
  const b = W('Book 30 minutes tomorrow at 4 for the thesis chapter.');
  assert.deepEqual([b.action, b.which.map((x) => x.id), b.near], ['book', ['t5', 't6'], false]);
  assert.equal(b.fill(ITEMS[2]), 'Book 30 minutes tomorrow at 4 for the Thesis chapter 2.');
  assert.deepEqual(whichLabels(b.which), ['Thesis chapter 2', PRIVATE_LABEL, NEVER_MIND], 'a private title is never a button');
  assert.deepEqual(whichAnswer('the second', b.which), { kind: 'pick', row: 1 });
  assert.equal(W('Move the thesis chapter to Friday at 3.').action, 'move');
  assert.equal(W('Book 30 minutes tomorrow at 4 for the grant report.'), null, 'one to-do has those words: shown for a yes instead');
  // his answer 4 on item 7: a due time, off the calendar and done by part of a title; one to-do: no near titles asked
  assert.equal(W('Take the grant report off the calendar.'), null, 'one to-do has those words: shown for a yes');
  assert.equal(W('The grant report is due on Friday.'), null);
  // BROKEN M39: "due" with a time after it, and nothing else
  for (const said of ['That is due to a mistake.', 'It is due to the weather.', 'That is due to a mistake on Friday.', 'It is due any minute.']) assert.equal(W(said), null, said);
  for (const said of ['That is due on Friday.', 'It is now due tomorrow at 10.', 'Make it due by the end of the week.', 'Set the deadline for it to Monday.']) assert.deepEqual([W(said)?.action, W(said)?.it], ['due', true], said);
  // BROKEN M51: "move it to" a time, or into a project; a place is no time
  for (const said of ['Move it to the left a bit.', 'Move it to the end of the document.', 'Push it from the table.']) assert.equal(W(said), null, said);
  for (const said of ['Move it to Friday at 2.', 'Move it to 5.', 'Push it to next week.', 'Move it from 3 to 4.', 'Move it to my thesis project.', 'Shift it to the afternoon.']) assert.equal(W(said)?.it, true, said);
  // the owner, 2026-12-26: a day he sets keeps its change word, a day he only states has none (shown for a yes)
  for (const [said, want] of [['That is due on Friday.', 'Budget review is due on friday.'], ['It is now due tomorrow at 10.', 'Budget review is now due tomorrow at 10.'], ['Make it due on Monday.', 'Budget review is now due on monday.'], ['Make it due on Monday instead.', 'Budget review is due on monday instead.'], ['Set the deadline for it to Monday.', 'Budget review is now due monday.']]) assert.equal(W(said).fill(ITEMS[0]), want);
  const u = W('Take the thesis chapter off my calendar');
  assert.deepEqual([u.action, u.which.map((x) => x.id)], ['unbook', ['t5', 't6']]);
  assert.equal(u.fill(ITEMS[2]), 'Take the Thesis chapter 2 off my calendar.');
  assert.deepEqual(W('I\'m done with the thesis chapter').which.map((x) => x.id), ['t5', 't6']);
  const C = (s, o = {}) => blockOrDeadline(s, { items: ITEMS, now: NOW2, blocked: () => true, hasDue: () => true, ...o });
  const m = C('Please change the budget review to tomorrow at 10.');
  assert.deepEqual([m.question, m.choices], ['The block or the deadline?', ['The block', 'The deadline', NEVER_MIND]]);
  assert.equal(m.fill(m.parse('the block')), 'Please move the budget review to tomorrow at 10.');
  assert.equal(m.fill(m.parse('deadline')), 'Please set the deadline for the budget review to tomorrow at 10.');
  assert.deepEqual([m.parse('never mind'), m.parse('the first'), m.parse('due date'), m.parse('what?')], [{ kind: 'none' }, { kind: 'pick', row: 0 }, { kind: 'pick', row: 1 }, null]);
  assert.equal(m.fill({ kind: 'pick', row: 1 }).includes('Budget review'), false, 'his own words, no title added');
  assert.equal(C('Change the budget review to tomorrow at 10.', { hasDue: () => false }), null, 'only a block: code moves it');
  assert.equal(C('Change the thesis chapter 2 to Friday.', { blocked: () => false, hasDue: () => false }), null, 'neither: the model\'s');
}

// BROKEN M86: "don't let me forget to" with no time: asked as for "remind me"
{ const m = ask('Don\'t let me forget to call the plumber.'); assert.deepEqual([m.action, m.piece, m.question], ['remind', 'when', 'When should I remind you?']); assert.equal(m.fill(m.parse('5 pm')), 'Don\'t let me forget to call the plumber at 5 pm.'); }
// BROKEN M85: how long a new block is, asked with the same buttons, for a move of a to-do that has none
{
  const q = lengthPiece('14:00');
  assert.equal(q.question, 'That has no block yet. For how long?'); assert.deepEqual(q.choices, ['30 minutes', '1 hour', '2 hours', NEVER_MIND]); assert.equal(q.clicks.length, 4);
  for (const [t, m] of [['an hour', 60], ['1 hour', 60], ['the first', 30], ['for 45 minutes', 45], ['um, two hours please', 120], ['until 3', 60], ['half an hour', 30]]) assert.equal(q.minutes(q.parse(t)), m, t);
  assert.deepEqual(q.parse('never mind'), { kind: 'none' }); assert.equal(q.minutes({ kind: 'none' }), null); assert.equal(q.minutes(null), null); assert.equal(q.minutes({ kind: 'pick', row: 1 }), 60);
  for (const t of ['yes', 'the plumber', '', 'tomorrow', 'No, I meant the grant report draft.']) assert.equal(q.parse(t), null, t);
}
console.log('missing pieces tests: passed');
