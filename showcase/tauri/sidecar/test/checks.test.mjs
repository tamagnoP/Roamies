// Local-only build, feature 23: the checks on a request (checks.mjs), with no model: what he said, the calls and the
// results.
import assert from 'node:assert/strict';
import {
  NOTHING_NAMED, bareAnswer, bareChoices, bareFilled, bareNumber, bareQuestion,
  ACTION_OF, CLAIM_CHANGE, DECIDED, ONE_AT_A_TIME, PLACES, asksNewTodo, changeQuestion, createRequestCheck, decideAction, grouped, kindFor, lengthSaid, matchTitle, newBlockTitle,
  oneChange, placeTimes, promised, readPlaces, readTimes, reminderByCode, reminderLine, startSaid, todoByCode, timesIn, titleIn, unconfirmed, updateLine, whenLine, whenSaid,
  appClaims, asksLocalChange, claimedNow, partIn,
} from '../checks.mjs';
import { parseWhen, writtenTimes } from '../daily.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // a Wednesday
const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();

// ---- his sentence: every time, day and length in it, found by the tools' parsers
const book = 'Book an hour for the literature search on Monday at 2.';
const T = (s) => timesIn(s, { now: NOW }).map((x) => `${x.kind}:${x.text}${x.minutes ? `=${x.minutes}` : ''}`);
assert.deepEqual(T(book), ['length:an hour=60', 'day:monday', 'clock:2']);
assert.deepEqual(T('Block tomorrow from 2 to half past three for the poster draft.'), ['day:tomorrow', 'clock:2', 'clock:half past three']);
assert.deepEqual(T('Remind me in 20 minutes to call Anna.'), ['rel:in 20 minutes'], 'a time from now is one, not a length');
assert.deepEqual(T('Note down that the reviewer wants more controls in figure 3.'), [], 'a bare number is a time only after "at", "from", "to" and the like');
assert.deepEqual(T('New task: order antibodies, due next Monday.'), ['day:next monday']);
assert.deepEqual(T('Move the lab meeting from Tuesday at 3 to Thursday at 4 for two hours'), ['day:tuesday', 'clock:3', 'day:thursday', 'clock:4', 'length:two hours=120']);
assert.deepEqual(T('Remind me the day after tomorrow at noon'), ['day:day after tomorrow', 'clock:noon']);
assert.deepEqual(T('read the second chapter by the 3rd of December at 4 pm'), ['day:3rd of december', 'clock:4 pm']);
assert.deepEqual(T('Move tomorrow\'s poster session to Friday\'s slot'), ['day:tomorrow', 'day:friday'], 'a day\'s, as a day');
assert.deepEqual(T('I sat with Bo in the sun on Monday'), ['day:monday'], 'no short day names: "sat" and "sun" are words');
assert.deepEqual(T('Remind me in an hour, and book 90 minutes at quarter to five'), ['rel:in an hour', 'length:90 minutes=90', 'clock:quarter to five']);
assert.equal(lengthSaid('an hour and a half'), 90); assert.equal(lengthSaid('for 45 minutes'), 45); assert.equal(lengthSaid('half an hour'), 30); assert.equal(lengthSaid('two'), null);

// ---- "remind me" decides the kind, in code
assert.equal(kindFor('Remind me at 4 to call Anna'), 'reminder');
assert.equal(kindFor('Add a to-do: finish the slides by Friday'), 'commitment');
assert.equal(kindFor('REMIND ME tomorrow'), 'reminder');

// ---- his words, read by code
assert.deepEqual(whenSaid('half past four', { now: NOW }), { at: at(25, 16, 30) });
// The owner, 2026-12-01: an hour written with a leading zero is the 24-hour clock.
assert.deepEqual(whenSaid('at 04:30', { now: NOW }), { at: at(26, 4, 30) }, '"04:30" is 04:30 (tomorrow, as it has passed today)');
assert.equal(startSaid('04:30'), '04:30'); assert.equal(startSaid('from 07:45', { dayStart: 480, dayEnd: 1200 }), '07:45'); assert.equal(startSaid('4:30'), '16:30', 'without the zero, as before');
assert.deepEqual(whenSaid('in 20 minutes', { now: NOW }), { at: NOW + 20 * 60_000 });
assert.deepEqual(whenSaid('in an hour', { now: NOW }), { at: NOW + 3600_000 });
assert.deepEqual(whenSaid('by Friday', { now: NOW }), { day: new Date(2026, 10, 27) });
assert.deepEqual(whenSaid('tomorrow at 9', { now: NOW }), { at: at(26, 9) });
assert.deepEqual(whenSaid('next Monday', { now: NOW }), { ask: 'Monday the 30th or Monday the 7th?' }, 'which Monday is asked, not guessed');
assert.equal(whenSaid('an hour', { now: NOW }), null);
assert.equal(startSaid('2'), '14:00');
assert.equal(startSaid('half past three'), '15:30');
assert.equal(startSaid('at 9'), '09:00');
assert.equal(whenLine(at(25, 14, 25), false, NOW), 'at 14:25');
assert.equal(whenLine(at(26, 9), false, NOW), 'tomorrow at 09:00');
assert.equal(whenLine(new Date(2026, 10, 27).getTime(), true, NOW), 'on Friday 27 November');

// ---- a reply may not claim what no tool result in the request confirms
assert.deepEqual(unconfirmed('I have marked the budget review as done.', new Set()), ['I have marked the budget review as done.']);
assert.deepEqual(unconfirmed('I have marked the budget review as done.', new Set(['update_commitment'])), []);
assert.deepEqual(unconfirmed('It\'s moved to Thursday.', new Set(['remember_commitment'])), ['It\'s moved to Thursday.'], 'the right tool has to confirm it');
assert.deepEqual(unconfirmed('I can\'t send emails here.', new Set()), []);
assert.deepEqual(unconfirmed('Nothing is booked on Thursday.', new Set()), [], 'a negation claims nothing');
assert.deepEqual(unconfirmed('Should I put it on the calendar?', new Set()), [], 'a question claims nothing');
assert.deepEqual(unconfirmed('You have a lab meeting at 9.', new Set()), []);
assert.deepEqual(unconfirmed('Saved. I\'ll remind you at four.', new Set()).length, 2);


// ---- the code-worded lines after a change
assert.equal(reminderLine({ text: 'call Anna.', kind: 'reminder', ms: at(25, 14, 25), now: NOW }), 'I\'ll remind you to call Anna at 14:25.');
assert.equal(reminderLine({ text: 'finish the slides', kind: 'commitment', ms: new Date(2026, 10, 27).getTime(), dayOnly: true, now: NOW }), 'Saved "finish the slides", due on Friday 27 November.');
assert.equal(reminderLine({ text: 'buy milk', kind: 'reminder', now: NOW }), 'Saved "buy milk".', 'a reminder with no time is saved, not promised');
assert.equal(updateLine({ title: 'Budget review', status: 'done' }), '"Budget review" is done.');
assert.equal(updateLine({ title: 'Budget review', ms: at(30, 0), dayOnly: true, now: NOW }), '"Budget review" is now due on Monday 30 November.');
assert.equal(updateLine({ status: 'dropped', ms: at(26, 9), now: NOW }), 'It is dropped. It is now due tomorrow at 09:00.');
assert.equal(updateLine({}), 'It is updated.');

// ---- written forms, and the words about time no parser read (stray: they stop a save)
const R = (s) => { const r = readTimes(s, { now: NOW }); return [r.times.map((x) => `${x.kind}:${x.text}`), r.stray]; };
assert.deepEqual(R('Move it to Friday at 3pm'), [['day:friday', 'clock:3 pm'], []]);
assert.deepEqual(R('at 8 p.m.'), [['clock:8 pm'], []]);
assert.deepEqual(R('at 9.30 for 1.5 hours'), [['clock:9:30', 'length:90 minutes'], []]);
assert.deepEqual(R('at ten past 3'), [['clock:3:10'], []], 'not "ten"');
assert.deepEqual(R('at twenty past four'), [['clock:4:20'], []]);
assert.deepEqual(R('at five to six'), [['clock:5:55'], []]);
assert.deepEqual(R('from 10 to 11'), [['clock:10', 'clock:11'], []], '"from 2 to 4" is two times');
assert.deepEqual(R('from ten to eleven'), [['clock:ten', 'clock:eleven'], []]);
assert.deepEqual(R('at half 3'), [['clock:3:30'], []]);
assert.deepEqual(R('on Monday week'), [['day:monday'], ['week']]);
assert.deepEqual(R('tomorrow morning'), [['day:tomorrow'], ['morning']]);
assert.deepEqual(R('at midnight'), [[], ['midnight']]);
assert.deepEqual(R('on Dec 5'), [[], ['dec']]);
assert.deepEqual(R('for a couple of hours'), [[], ['hours']]);
assert.deepEqual(R('prepare the Friday seminar slides'), [[], ['friday']], 'a weekday after "the" is a name, not read as a day');
assert.deepEqual(R('tomorrow at 3 o\'clock'), [['day:tomorrow', 'clock:3'], []]);
assert.deepEqual(R('write up the meeting minutes, chapter 2, figure 3'), [[], []], 'not about time');
assert.deepEqual(R('I may be late'), [[], []]);

// ---- the groups: after "from"/"between" the from group, after "to"/"until"/"till" (or "and" after "between") the to group
const G = (s) => grouped(timesIn(s, { now: NOW })).map((x) => `${x.group}:${x.text}`);
assert.deepEqual(G('Move it from Thursday at 2 to Friday at quarter to five'), ['from:thursday', 'from:2', 'to:friday', 'to:quarter to five']);
assert.deepEqual(G('Put it on Friday between 1 and 3'), ['none:friday', 'from:1', 'to:3']);
assert.deepEqual(G('Push the budget review to Thursday at 9.'), ['to:thursday', 'to:9']);
assert.deepEqual(G('Book an hour on Monday at 2.'), ['none:an hour', 'none:monday', 'none:2']);

// ---- the table: one row per action, each rule tested
const P = (action, said, o = {}) => placeTimes(action, said, { now: NOW, ...o });
const due = (ms, dayOnly = false) => ({ due: { ms, dayOnly } });
assert.deepEqual(Object.keys(PLACES), ['remind', 'todo', 'due', 'mark', 'book', 'move', 'unbook', 'show', 'find', 'none']);
// remind: a day, a clock time or a time from now; one is needed
assert.deepEqual(P('remind', 'Remind me in half an hour to check the incubator.'), { places: due(NOW + 30 * 60_000) });
assert.deepEqual(P('remind', 'Remind me at half past four to pick up the parcel.'), { places: due(at(25, 16, 30)) }, 'a time alone: today');
assert.deepEqual(P('remind', 'Remind me tomorrow at 9 to send the invoice.'), { places: due(at(26, 9)) });
assert.deepEqual(P('remind', 'Remind me on Friday to renew the permit.'), { places: due(at(27, 0), true) });
assert.deepEqual(P('remind', 'Remind me to call Anna.'), { ask: 'When should I remind you? Nothing was changed.' });
assert.deepEqual(P('remind', 'Remind me at 4 to stretch for 10 minutes.'), { ask: 'I couldn\'t place "10 minutes" for that. Nothing was changed: could you say it again?' });
assert.deepEqual(P('remind', 'Remind me in 20 minutes or at 5.'), { ask: 'I couldn\'t place "in 20 minutes" and "5" for that. Nothing was changed: could you say it again?' });
// todo: "by DAY" is a due time; none is no due
assert.deepEqual(P('todo', 'Add a to-do: finish the slides by Friday.'), { places: due(at(27, 0), true) });
assert.deepEqual(P('todo', 'Add a to-do: submit the ethics amendment by the 4th of December.'), { places: due(new Date(2026, 11, 4).getTime(), true) });
assert.deepEqual(P('todo', 'Add a to-do: call the plumber.'), { places: { due: null } });
assert.deepEqual(P('todo', 'New task: order antibodies, due next Monday.'), { ask: 'Monday the 30th or Monday the 7th? Nothing was changed yet.' }, 'which Monday is asked, not guessed');
assert.deepEqual(P('todo', 'Add a to-do: read two chapters by Friday and Monday.'), { ask: 'I couldn\'t place "friday" and "monday" for that. Nothing was changed: could you say it again?' });
// due: a new time is needed; "from DAY to DAY", the first is where it is now
assert.deepEqual(P('due', 'The grant report draft is now due Monday.'), { places: due(at(30, 0), true) });
assert.deepEqual(P('due', 'Move the slides from Friday to Monday.'), { places: { ...due(at(30, 0), true), from: { ms: at(27, 0), dayOnly: true } } });
assert.deepEqual(P('due', 'Change the grant report draft.'), { ask: 'By when? Nothing was changed.' });
assert.deepEqual(P('remind', 'Remind me tomorrow morning to buy milk.'), { ask: 'I couldn\'t place "morning" for that. Nothing was changed: could you say it again?' }, 'a word about time code can\'t read stops the save');
assert.deepEqual(P('remind', 'Remind me at 8 tonight to call home.'), { places: due(at(25, 20)) });
assert.deepEqual(P('todo', 'Add a to-do: prepare the Friday seminar slides.'), { ask: 'I couldn\'t place "friday" for that. Nothing was changed: could you say it again?' });
// mark: no time
assert.deepEqual(P('mark', 'Drop the budget review, I won\'t do it.'), { places: {} });
assert.deepEqual(P('mark', 'I\'m done with the budget review for today.'), { ask: 'I couldn\'t place "today" for that. Nothing was changed: could you say it again?' });
assert.deepEqual(P('mark', 'Mark the Monday meeting prep done.', { title: 'Monday meeting prep' }), { places: {} }, 'a to-do\'s title is not a time');
// book: "from X to Y" start and end, "at X for N" start and length; a day, a start and an end or length are needed
assert.deepEqual(P('book', 'Block tomorrow from 2 to half past three for the poster draft.'), { places: { date: 'tomorrow', start: '14:00', end: '15:30' } });
assert.deepEqual(P('book', 'Book an hour for the literature search on Monday at 2.'), { places: { date: 'monday', start: '14:00', minutes: 60 } });
assert.deepEqual(P('book', 'Put it on Friday between 1 and 3.'), { places: { date: 'friday', start: '13:00', end: '15:00' } });
assert.deepEqual(P('book', 'Book it at 9 until 10:30 on the 3rd of December.'), { places: { date: '2026-12-03', start: '09:00', end: '10:30' } });
assert.deepEqual(P('book', 'Book the poster for Friday.'), { ask: 'What time? For how long? Nothing was changed.' });
assert.deepEqual(P('book', 'Book two hours for the thesis at 3.'), { ask: 'Which day? Nothing was changed.' }, 'a missing day is asked as a day');
assert.deepEqual(P('book', 'Book two hours for the thesis on Friday.'), { ask: 'What time? Nothing was changed.' });
assert.deepEqual(P('book', 'Book it on Friday at 2 until 4 for an hour.'), { ask: 'I couldn\'t place "4" and "an hour" for that. Nothing was changed: could you say it again?' }, 'an end and a length: neither');
assert.deepEqual(P('book', 'Book it on Friday or Monday at 2 for an hour.'), { ask: 'I couldn\'t place "friday" and "monday" for that. Nothing was changed: could you say it again?' });
assert.deepEqual(P('book', 'Book it in 20 minutes for an hour today.'), { ask: 'I couldn\'t place "in 20 minutes" for that. Nothing was changed: could you say it again?' });
assert.deepEqual(P('book', 'Book it next Friday at 2 for an hour.'), { ask: 'Friday the 27th or Friday the 4th? Nothing was changed yet.' });
// move: "from X to Y" the block at X to start at Y; "to DAY at X" the new day and start; something new is needed
assert.deepEqual(P('move', 'Move the grant report draft from 3 to half past four.'), { places: { start: '16:30', from: { date: 'today', clock: '15:00' } } });
assert.deepEqual(P('move', 'Push the budget review to Thursday at 9.'), { places: { date: 'thursday', start: '09:00' } });
assert.deepEqual(P('move', 'Move the grant report draft to 16:30.'), { places: { start: '16:30' } });
assert.deepEqual(P('move', 'Move the poster from Thursday at 2 to Friday at quarter to five.'), { places: { date: 'friday', start: '16:45', from: { date: 'thursday', clock: '14:00' } } });
assert.deepEqual(P('move', 'Move the poster from 2 to 4 tomorrow.'), { places: { date: 'tomorrow', start: '16:00', from: { date: 'tomorrow', clock: '14:00' } } }, 'one day for both');
assert.deepEqual(P('move', 'Move the poster to Friday.'), { places: { date: 'friday' } }, 'a day alone: the same time');
assert.deepEqual(P('move', 'Move the poster to 3 until 5.'), { places: { start: '15:00', end: '17:00' } });
assert.deepEqual(P('move', 'Make the budget review two hours.'), { places: { minutes: 120 } });
// BROKEN M57: a length is the block's new one only when he gives it as that; one taken away, added or later is not placed
for (const said of ['Shorten the budget review to 45 minutes.', 'Make the budget review 45 minutes.', 'Move the budget review to Friday for 45 minutes.', 'Move the budget review to Friday, 45 minutes.', 'The budget review should be 45 minutes.', 'Make the review thing 45 minutes.', 'It only takes 45 minutes.', 'Keep the budget review to just 45 minutes.']) assert.equal(P('move', said).places?.minutes, 45, said);
assert.deepEqual(P('book', 'Set aside 45 minutes from 3 tomorrow for the poster.').places, { date: 'tomorrow', start: '15:00', minutes: 45 }, 'a start, not a difference'); assert.equal(P('book', 'Book another 45 minutes for the poster tomorrow at 3.').places.minutes, 45); assert.equal(P('move', 'Make the budget review 45 minutes from 3.').places?.minutes, 45);
for (const said of ['Shift 45 minutes off the budget review.', 'Take 45 minutes from the budget review.', 'Make the budget review 45 minutes shorter.', 'Make it 45 minutes longer.', 'Move the budget review 45 minutes later.', 'Push the budget review back 45 minutes.', 'Give the budget review another 45 minutes.', 'Give the budget review 45 minutes more.', 'Add 45 minutes to the budget review.', 'Lose 45 minutes of the budget review.', 'Trim the budget review by 45 minutes.'])
  assert.deepEqual(P('move', said), { ask: 'I couldn\'t place "45 minutes" for that. Nothing was changed: could you say it again?' }, said);
assert.deepEqual(P('move', 'Move the budget review.'), { ask: 'To when? Nothing was changed.' });
assert.deepEqual(P('move', 'Move the poster to 3 or 4.'), { ask: 'I couldn\'t place "3" and "4" for that. Nothing was changed: could you say it again?' });
assert.deepEqual(P('move', 'Move the poster to Friday at 3pm.'), { places: { date: 'friday', start: '15:00' } });
assert.deepEqual(P('move', 'Move the poster to Monday week.'), { ask: 'I couldn\'t place "week" for that. Nothing was changed: could you say it again?' });
// unbook: no time; show: one day, today when none; find: one day, "this week", "overdue"
assert.deepEqual(P('unbook', 'Take the grant report draft off the calendar.'), { places: {} });
// BROKEN M61 (the living table, step 4; the owner, 2026-12-27): the day or hour he says says where the block is now: the runner checks it
assert.deepEqual(P('unbook', 'Take Friday\'s block off.'), { places: { from: { date: 'friday' } } });
assert.deepEqual(P('unbook', 'Take the slide polish out of tomorrow for now, I\'ll find another slot later.'), { places: { from: { date: 'tomorrow' } } });
assert.deepEqual(P('unbook', 'Take the slide polish at 3 off.'), { places: { from: { date: 'today', clock: '15:00' } } });
assert.deepEqual(P('unbook', 'Take the slide polish off Friday and Monday.'), { ask: 'I couldn\'t place "friday" and "monday" for that. Nothing was changed: could you say it again?' });
// a part of the day after the day it belongs to adds nothing beside the hours, or says which hours they are
for (const [said, start, end, date] of [['Hold Monday morning from nine to eleven for the reviewer replies.', '09:00', '11:00', 'monday'], ['Book Friday afternoon from 2 to 4 for the stock check.', '14:00', '16:00', 'friday'], ['Book Friday evening from seven to nine for the stock check.', '19:00', '21:00', 'friday'], ['Book tomorrow morning from ten to one for the stock check.', '10:00', '13:00', 'tomorrow'], ['Book Monday morning from ten till noon for the stock check.', '10:00', '12:00', 'monday'], ['Book Monday morning, seven to half past eight, for the stock check.', '07:00', '08:30', 'monday']])
  assert.deepEqual(P('book', said).places && { ...P('book', said).places }, { date, start, end }, said);
assert.deepEqual(P('move', 'Move the stock check to Friday evening at seven.'), { places: { date: 'friday', start: '19:00' } }); assert.deepEqual(P('book', 'Book an hour on Friday evening at 8 for the stock check.').places, { date: 'friday', start: '20:00', minutes: 60 });
{ const d = P('remind', 'Remind me tomorrow morning at 6 to feed the cells.').places.due; assert.equal(new Date(d.ms).getHours(), 6, 'six in the morning, not 18:00'); }
// one that says something else, or says it alone, is still asked about
for (const [said, left] of [['Book Monday morning from two to four for the stock check.', 'morning'], ['Book Friday evening from ten to one for the stock check.', 'evening'], ['Book an hour on Monday morning for the stock check.', 'morning'], ['Move the stock check to Monday morning.', 'morning'], ['Book the morning on Monday from nine to ten for the stock check.', 'morning']])
  assert.match(P('book', said).ask ?? '', new RegExp(`I couldn't place .*"${left}"`), said);
// BROKEN M60: an hour with nothing in front of it, before "to" or "till" and another: after a day, or first in its part of the sentence
for (const [said, start, end, date] of [['Tomorrow, eleven to twelve, vendor call. Put it in the calendar.', '11:00', '12:00', 'tomorrow'], ['Could you pencil in the microscope training for Friday, two till half past three?', '14:00', '15:30', 'friday'], ['Book Friday 2 to 3 for the stock check.', '14:00', '15:00', 'friday'], ['Two to three on Friday, stock check, calendar it.', '14:00', '15:00', 'friday'], ['The stock check goes on the calendar for Friday: one until two.', '13:00', '14:00', 'friday'], ['Tomorrow, ten to eleven, stock check, calendar it.', '10:00', '11:00', 'tomorrow'], ['Friday, five to six, stock check, calendar it.', '17:00', '18:00', 'friday']])
  assert.deepEqual(P('book', said).places, { date, start, end }, said);
// the same with the title known, as every route asks: his commas count then too (Y11 of the replacements showed they were lost)
for (const [said, title] of [['Get the stock check into Friday\'s calendar, one to two.', 'stock check'], ['Friday, please, one to two, the stock-check.', 'stock check'], ['Put the stock check, one to two, on Friday.', 'Stock check']]) assert.deepEqual(P('book', said, { title }).places, { date: 'friday', start: '13:00', end: '14:00' }, said);
// BROKEN M63 (the owner, 2026-12-27): "o'clock" after the first hour, or both
for (const [said, title] of [['I want the calendar to show the mouse room induction tomorrow, nine o\'clock to ten.', 'mouse room induction'], ['Tomorrow, nine o\'clock to ten o\'clock, stock check.', 'stock check'], ['Tomorrow nine oclock till ten, the stock check.', 'stock check'], ['Tomorrow, 9 o’clock until 10, stock check.', '']])
  assert.deepEqual(P('book', said, { title }).places, { date: 'tomorrow', start: '09:00', end: '10:00' }, said);
for (const said of ['Tomorrow, nine o\'clock, stock check.', 'Move the nine o\'clock to the small room tomorrow.', 'The nine o\'clock to Lisbon leaves tomorrow.']) assert.ok(!readTimes(said, { now: NOW }).times.some((x) => x.kind === 'clock'), said);
assert.deepEqual(P('book', 'Book tests, one to two on Friday from 3 to 4.', { title: 'tests, one to two' }).places, { date: 'friday', start: '15:00', end: '16:00' }, 'a title with a comma in it: its hours are not times');
assert.deepEqual(P('move', 'Push the stock check to Friday, two to three.'), { places: { date: 'friday', start: '14:00', end: '15:00' } });
assert.deepEqual(readTimes('Tomorrow, twenty to three, stock check.', { now: NOW }).times.map((x) => x.text), ['tomorrow', '2:40'], 'a time, not two'); assert.deepEqual(readTimes('at ten to eleven', { now: NOW }).times.map((x) => x.text), ['10:50']);
for (const said of ['Add figures two to four to the poster.', 'Read chapters three to five.', 'I need one to help me.', 'On Friday two people come.', 'Two of them left.', 'Friday, one more thing.']) assert.ok(!readTimes(said, { now: NOW }).times.some((x) => x.kind === 'clock' && x.text === readTimes(said, { now: NOW }).words.find((w) => /^(?:one|two|three)$/.test(w))), said);
// Y10 (the owner, 2026-12-28): a stretch with no day before it, right after the verb that keeps it: both hours are read, not the second alone
for (const [said, start, end, date] of [['Hold two to three on Friday for the stock check.', '14:00', '15:00', 'friday'], ['Hold 2 to 3 on Friday for the stock check.', '14:00', '15:00', 'friday'], ['Please keep ten to eleven free on Friday for the stock check.', '10:00', '11:00', 'friday'], ['Block out five to six tomorrow for the stock check.', '17:00', '18:00', 'tomorrow'], ['Book one until half past two for the stock check on Friday.', '13:00', '14:30', 'friday'], ['Set aside nine o\'clock to ten on Friday for the stock check.', '09:00', '10:00', 'friday'], ['Reserve two to three, Friday, stock check.', '14:00', '15:00', 'friday'], ['Give me two to three on Friday for the stock check.', '14:00', '15:00', 'friday'], ['At 2 to 3 on Friday, stock check.', '14:00', '15:00', 'friday']])
  assert.deepEqual(P('book', said).places, { date, start, end }, said);
for (const said of ['Hold two to three samples back on Friday.', 'Book two to three people for Friday.', 'Keep two to three copies.', 'Give me two to three ideas for Friday.', 'Take out two to three on Friday.', 'Add figures two to three on Friday.', 'Keep one to yourself.', 'Give me two to three.']) assert.ok(!readTimes(said, { now: NOW }).times.some((x) => x.span), said);
// minutes before an hour are said as five, ten, twenty (or "3 minutes to 4"): any other number up to twelve is an hour, on every reading
for (const [said, out] of [['3 to 4', '3 to 4'], ['at 3 to 4 tomorrow', 'at 3 to 4 tomorrow'], ['by 11 to 12', 'by 11 to 12'], ['3 minutes to 4', '3:57'], ['at 10 to 4', 'at 3:50'], ['five to four', '3:55'], ['at 20 to 4', 'at 3:40'], ['7 past 4', '4:07']]) assert.equal(writtenTimes(said), out, said);
assert.equal(parseWhen('3 to 4 tomorrow', { now: NOW }), null, 'no moment to do it: asked again, not 15:57'); assert.equal(new Date(parseWhen('ten to four tomorrow', { now: NOW }).start).getMinutes(), 50);
// BROKEN M78 (the owner, 2026-12-28): "pm" or a part of the day after the second hour holds for the first too, when it is then still the earlier one
for (const [said, start, end] of [['Book the stock check on Saturday from 7 to 8 pm.', '19:00', '20:00'], ['Book the stock check on Saturday, seven to eight in the evening.', '19:00', '20:00'], ['Book the stock check on Saturday from eight to nine at night.', '20:00', '21:00'], ['Book the stock check on Saturday from half past seven until nine in the evening.', '19:30', '21:00'], ['Book the stock check on Saturday between 8:15 and 9 pm.', '20:15', '21:00'], ['Book the stock check on Saturday from 5 to 6 in the morning.', '05:00', '06:00'], ['Book the stock check on Saturday from 5 to 7 am.', '05:00', '07:00'], ['Book the stock check on Saturday from one to two in the afternoon.', '13:00', '14:00'],
  // not when it would come after the second, when he says which himself, or on the 24-hour clock
  ['Book the stock check on Saturday from 9 to 5 pm.', '09:00', '17:00'], ['Book the stock check on Saturday from 11 to 1 pm.', '11:00', '13:00'], ['Book the stock check on Saturday from 11 to 12 pm.', '11:00', '12:00'], ['Book the stock check on Saturday from 7 am to 8 pm.', '07:00', '20:00'], ['Book the stock check on Saturday from 07:00 to 8 pm.', '07:00', '20:00'], ['Book the stock check on Saturday from seven in the morning to eight in the evening.', '07:00', '20:00'], ['Book the stock check on Saturday from 8 to 9.', '08:00', '09:00']])
  assert.deepEqual(P('book', said).places, { date: 'saturday', start, end }, said);
assert.deepEqual(P('book', 'Book the stock check today from 7 to 8 pm.').places, { date: 'today', start: '19:00', end: '20:00' });
assert.deepEqual(P('move', 'Move the stock check to Saturday, seven to eight in the evening.').places, { date: 'saturday', start: '19:00', end: '20:00' });
assert.equal(P('move', 'Move the stock check from 7 to 8 pm.').places.from.clock, '07:00', 'where it is now is not a stretch: as he said it, checked against the calendar');
// BROKEN M81 (the owner, 2026-12-28): "tonight" says which hours the ones beside it are, for a block as for a reminder
for (const [said, start, more] of [['Book the stock check tonight at 8 for an hour.', '20:00', { minutes: 60 }], ['Book the stock check tonight from 8 to 9.', '20:00', { end: '21:00' }], ['Tonight from ten to eleven is for the stock check.', '22:00', { end: '23:00' }], ['Book the stock check tonight from half past seven to nine.', '19:30', { end: '21:00' }],
  ['Book the stock check at 8 tonight for an hour.', '20:00', { minutes: 60 }], ['Book the stock check at 8 for an hour tonight.', '20:00', { minutes: 60 }], ['Book the stock check tonight at 6 for an hour.', '18:00', { minutes: 60 }], ['Book the stock check tonight at 20:00 for an hour.', '20:00', { minutes: 60 }], ['Book the stock check tonight at 7 pm for an hour.', '19:00', { minutes: 60 }]])
  assert.deepEqual(P('book', said).places, { date: '2026-11-25', start, ...more }, said);
assert.deepEqual(P('move', 'Move the stock check to tonight at 9.').places, { date: '2026-11-25', start: '21:00' });
assert.deepEqual(P('move', 'Move the stock check from 9 to tonight at 8.').places, { date: '2026-11-25', start: '20:00', from: { date: '2026-11-25', clock: '09:00' } }, 'where it is now is as he said it');
assert.match(P('book', 'Book the stock check tonight from 11 to 1.').ask, /^I couldn't place "1/, 'past midnight: never 11:00 to 13:00');
// not a time of tonight's: another day, no hour, a name
assert.deepEqual(P('book', 'Book the stock check tomorrow at 8 for an hour.').places.start, '08:00'); assert.match(P('book', 'Book the stock check tonight for an hour.').ask, /^What time\?/); assert.deepEqual(P('book', 'Book the stock check today at 9 for an hour.').places.start, '09:00');
// BROKEN M82 (the owner, 2026-12-28): twelve at night is midnight, the end of the day he names
const dueAt = (said) => new Date(P('remind', said).places.due.ms).toString().slice(4, 21);
for (const [said, at] of [['Remind me at twelve at night to look up.', 'Nov 26 2026 00:00'], ['Remind me at 12 at night to look up.', 'Nov 26 2026 00:00'], ['Remind me tonight at twelve to look up.', 'Nov 26 2026 00:00'], ['Remind me on Friday at twelve at night to look up.', 'Nov 28 2026 00:00'], ['Remind me at half past twelve at night to look up.', 'Nov 26 2026 00:30'],
  ['Remind me at quarter to twelve at night to look up.', 'Nov 25 2026 23:45'], ['Remind me at eleven at night to look up.', 'Nov 25 2026 23:00'], ['Remind me at twelve tomorrow to look up.', 'Nov 26 2026 12:00'], ['Remind me at noon tomorrow to look up.', 'Nov 26 2026 12:00'], ['Remind me at 12 pm tomorrow to look up.', 'Nov 26 2026 12:00']]) assert.equal(dueAt(said), at, said);
assert.deepEqual(P('book', 'Book the stock check on Friday from eleven to twelve at night.').places, { date: 'friday', start: '23:00', minutes: 60 });
assert.deepEqual(P('book', 'Book the stock check tonight from ten to twelve.').places, { date: '2026-11-25', start: '22:00', minutes: 120 });
assert.deepEqual(P('book', 'Book the stock check tomorrow night at twelve for an hour.').places, { date: '2026-11-27', start: '00:00', minutes: 60 });
assert.deepEqual(P('book', 'Book the stock check on Friday from eleven to twelve.').places, { date: 'friday', start: '11:00', end: '12:00' }, 'no night said: noon');
assert.deepEqual(P('book', 'Book the stock check on Friday from eleven to twelve in the morning.').places.start, '11:00');
assert.equal(new Date(parseWhen('tonight at twelve', { now: NOW }).start).toString().slice(4, 21), 'Nov 26 2026 00:00');
// BROKEN M83 (the owner, 2026-12-30): one to five at night come after the day he names
for (const [said, at] of [['Remind me at three at night to look up.', 'Nov 26 2026 03:00'], ['Remind me at 3 at night to look up.', 'Nov 26 2026 03:00'], ['Remind me on Friday at one at night to look up.', 'Nov 28 2026 01:00'], ['Remind me tomorrow at half past four at night to look up.', 'Nov 27 2026 04:30'], ['Remind me on Friday night at three to look up.', 'Nov 28 2026 03:00'], ['Remind me at quarter to three at night to look up.', 'Nov 26 2026 02:45'],
  ['Remind me at quarter to one at night to look up.', 'Nov 26 2026 00:45'], ['Remind me at 03:00 at night to look up.', 'Nov 26 2026 03:00'], ['Remind me at six at night to look up.', 'Nov 25 2026 18:00'], ['Remind me at ten at night to look up.', 'Nov 25 2026 22:00'], ['Remind me at three in the morning to look up.', 'Nov 26 2026 03:00'], ['Remind me at 3 pm tomorrow to look up.', 'Nov 26 2026 15:00'], ['Remind me at three tomorrow to look up.', 'Nov 26 2026 15:00']]) assert.equal(dueAt(said), at, said);
for (const [said, places] of [['Book the stock check on Friday from three to four at night.', { date: '2026-11-28', start: '03:00', minutes: 60 }], ['Book the stock check on Friday from eleven to three at night.', { date: 'friday', start: '23:00', minutes: 240 }], ['Book the stock check on Friday from twelve to three at night.', { date: '2026-11-28', start: '00:00', minutes: 180 }], ['Book the stock check on Friday night from eleven to one.', { date: 'friday', start: '23:00', minutes: 120 }],
  ['Book the stock check on Friday at four at night for an hour.', { date: '2026-11-28', start: '04:00', minutes: 60 }], ['Book the stock check on Friday from seven to nine at night.', { date: 'friday', start: '19:00', end: '21:00' }]]) assert.deepEqual(P('book', said).places, places, said);
assert.deepEqual(P('book', 'Book Friday night at one for an hour for the stock check.').places, { date: '2026-11-28', start: '01:00', minutes: 60 }, 'asked again until his rule of 2026-12-30 said which night');
assert.deepEqual(P('move', 'Move the stock check to Friday at three at night.').places, { date: '2026-11-28', start: '03:00' });
{ const night = new Date(2026, 10, 26, 0, 40).getTime(); assert.equal(new Date(parseWhen('at three at night', { now: night }).start).toString().slice(4, 21), 'Nov 26 2026 03:00', 'said in that night: still this one'); }
assert.deepEqual(P('show', 'What have I got on Friday?'), { places: { date: 'friday' } });
assert.deepEqual(P('show', 'What is on my calendar?'), { places: { date: 'today' } });
assert.deepEqual(P('show', 'What is on Friday at 3?'), { ask: 'I couldn\'t place "3" for that. Nothing was changed: could you say it again?' });
assert.deepEqual(P('find', 'Do I have any to-dos due tomorrow?'), { places: { due: 'tomorrow' } });
assert.deepEqual(P('find', 'What is due this week?'), { places: { due: 'this week' } });
assert.deepEqual(P('find', 'What is due next week?'), { ask: 'I couldn\'t place "week" for that. Nothing was changed: could you say it again?' }, '"this week" only');
assert.deepEqual(P('find', 'Which to-dos do I have about the thesis?'), { places: { due: undefined } });
// none: notes, the daily note, open: no time is set, times stay in the text
assert.deepEqual(P('none', 'Note: the seminar is on Friday at 3 for an hour.'), { places: {} });
// which action a call is
assert.equal(ACTION_OF('remember_commitment', {}, 'Remind me at 4'), 'remind');
assert.equal(ACTION_OF('remember_commitment', {}, 'Add a to-do'), 'todo');
assert.equal(ACTION_OF('update_commitment', { status: 'done' }, ''), 'mark');
assert.equal(ACTION_OF('update_commitment', {}, ''), 'due');
assert.equal(ACTION_OF('write_note', {}, ''), 'none');

// ---- the to-do by its title
const ITEMS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }, { id: 'r1', title: 'Annual report' }];
assert.equal(matchTitle('the budget review', ITEMS).id, 'k3f9');
assert.equal(matchTitle('grant report', ITEMS).id, 'p2x7');
assert.equal(matchTitle('thesis', ITEMS).id, 't5', 'one word: a title\'s first word');
assert.deepEqual(matchTitle('review', ITEMS), { none: true }, 'one word inside a title is not enough');
assert.equal(matchTitle('grant report draft for the funder', ITEMS).id, 'p2x7', 'his words hold the whole title');
assert.equal(matchTitle('k3f9', ITEMS).id, 'k3f9');
assert.deepEqual(matchTitle('report', ITEMS), { none: true });
assert.deepEqual(matchTitle('the report', [...ITEMS, { id: 'r2', title: 'Report' }]), { id: 'r2', title: 'Report' }, 'an exact title first');
assert.deepEqual(matchTitle('annual', [...ITEMS, { id: 'r3', title: 'Annual leave' }]), { ask: 'Which one: "Annual report" or "Annual leave"? Nothing was changed.' });
assert.deepEqual(matchTitle('poster draft', ITEMS), { none: true });

// ---- one change per request
assert.equal(oneChange(['update_commitment', 'remember_commitment']), ONE_AT_A_TIME);
assert.equal(oneChange(['show_day', 'open']), '', 'a read and a change are one change');
assert.equal(oneChange(['show_day', 'search_notes']), '');

// ---- one request's checks: the calls, the results, the reply; nothing about a model
{
  const c = createRequestCheck({ said: 'Push the budget review to Thursday at 9.', now: NOW });
  assert.deepEqual(c.place('move_block', { todo: 'budget review', start: '10:00' }), { action: 'move', places: { date: 'thursday', start: '09:00' } }, 'the model\'s own time is not read');
  assert.equal(c.turn(['move_block']), '');
  assert.equal(c.result('move_block', { ok: true, text: 'for the model', say: '"Budget review" is moved to Thursday, 09:00.' }), '"Budget review" is moved to Thursday, 09:00.');
  assert.equal(c.turn(['update_commitment']), ONE_AT_A_TIME, 'after a change, no second one');
  assert.deepEqual(c.finish(''), { reply: '"Budget review" is moved to Thursday, 09:00.', by: 'model', replaced: 0 }, 'after a change, the code-worded line');
}
{
  const c = createRequestCheck({ said: 'Book the poster on Friday.', now: NOW });
  assert.deepEqual(c.place('schedule_block', { todo: 'poster' }), { action: 'book', ask: 'What time? For how long? Nothing was changed.' });
}
{
  const c = createRequestCheck({ said: 'Mark the budget review done.', now: NOW });
  assert.deepEqual(c.finish('I have marked the budget review as done.'), { reply: CLAIM_CHANGE, by: 'replaced', replaced: 1, changeClaimed: true }, 'a claim with no result behind it (BROKEN M13: the owner\'s line, 2026-12-22)');
  const d = createRequestCheck({ said: 'What is on Thursday?', now: NOW });
  assert.equal(d.result('show_day', { ok: true, text: 'Thursday: lab meeting' }), '', 'a read is no change');
  assert.deepEqual(d.finish('You have the lab meeting at 9.'), { reply: 'You have the lab meeting at 9.', by: 'model', replaced: 0 });
  const e = createRequestCheck({ said: 'Open Zotero.', now: NOW });
  assert.equal(e.result('open', { ok: false, text: 'No app Zotero.' }), '');
  assert.equal(e.finish('I opened Zotero.').by, 'replaced', 'a failed tool confirms nothing');
  const f = createRequestCheck({ said: 'Save a note.', now: NOW });
  f.result('write_note', { ok: true, text: 'Saved the note "x".' });
  assert.equal(f.finish('Zotero is open now, and I opened it.').reply, 'Saved the note "x". Nothing was changed.', 'the line after the change stays; the unconfirmed claim goes');
}
{
  // other tools: the caller's own mapping to actions
  const c = createRequestCheck({ said: 'Remind me on Friday.', now: NOW, actionOf: (n) => (n === 'remind' ? 'remind' : 'none') });
  assert.deepEqual(c.place('remind', {}), { action: 'remind', places: due(at(27, 0), true) });
}

// ---- actions decided by code, from fixed words in his sentence: the table, row by row
{
  const OPEN = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
  const D = (s) => { const d = decideAction(s, { items: OPEN, now: NOW }); return d ? `${d.action}${d.status ? `:${d.status}` : ''}${d.title ? `@${d.title.id}` : ''}` : null; };
  assert.deepEqual(DECIDED.map((r) => r.action), ['remind', 'todo', 'due', 'mark', 'mark', 'unbook', 'book', 'book', 'book', 'book', 'move', 'move', 'move', 'move', 'move', 'move', 'priority', 'change', 'note', 'readnote', 'editnote', 'linknote', 'addnote', 'notefor', 'open', 'read', 'app', 'tagon', 'tagoff', 'inproject', 'projecttodo', 'show']); // round 4, E6b: a task's tags and the project it is in (test/tagsprojects.test.mjs) // round 4, E4: a note of his vault read, changed where he quotes it, or linked to a to-do; round 4, E3, with his yes of 2026-12-14: 'app' reads what is kept in Super Productivity, the matrix among it; show_matrix is retired
  // the owner, 2026-12-05: the matrix asked in so many words, by code; sorting into it, or the matrix with more, is not
  for (const [said, want] of [['How do my to-dos sort in the matrix?', 'app'], ['show me the matrix', 'app'], ['What does my Eisenhower matrix look like?', 'app'], ['how many to-dos in each quadrant', 'app'], ['how are my tasks sorted in the matrix', 'app'],
    ['show my list and the matrix', null], ['sort my to-dos into the matrix', null], ['put Budget review in the matrix', null]]) assert.equal(D(said), want, said);
  for (const [said, want] of [
    // remind: the sentence starts with "remind me" (polite words aside)
    ['Remind me at half past four to pick up the parcel.', 'remind'], ['Can you remind me tomorrow to call Bo?', 'remind'], ['Remind me by Friday to read the budget review.', 'remind@k3f9'],
    ['Remind me to make a note about the seminar', 'remind'], ['Remind me at 5 to call home and mark the budget review done', 'remind@k3f9'],
    // a new to-do: the whole sentence, one request; its due time from "by" or "due"
    ['Add a to-do: finish the slides by Friday.', 'todo'], ['New task: order antibodies, due next Monday.', 'todo'], ['To-do: call the bank', 'todo'], ['Add a task to review the budget review notes', 'todo@k3f9'],
    ['Please add a to-do to book the venue, thanks', 'todo'],
    ['Add a to-do: book the venue, then email Bo.', null], ['Add a to-do and open Zotero', null], ['Could you add a task to call the clinic and also move the budget review', null], ['I need to add a to-do for the poster', null],
    // a due time for an open to-do named in his sentence (the owner's row, unchanged)
    ['The grant report draft is due on Tuesday.', 'due@p2x7'], ['The budget review is now due tomorrow at 10.', 'due@k3f9'], ['Grant report draft due by Monday', 'due@p2x7'],
    ['The deadline for the thesis chapter 2 is the 4th of December.', 'due@t5'], ['Finish the budget review by Friday.', 'due@k3f9'], ['Get the grant report draft done by 5.', 'due@p2x7'],
    ['Read chapter 2 by Monday.', null], ['The poster is due on Friday.', null], ['The grant report draft is due.', 'due@p2x7'],
    // marked done: the whole sentence, with the whole title
    ['I\'m done with the budget review.', 'mark:done@k3f9'], ['Mark the grant report draft as done', 'mark:done@p2x7'], ['The budget review is done.', 'mark:done@k3f9'], ['I\'ve finished the thesis chapter 2', 'mark:done@t5'],
    ['Tick off the budget review, please', 'mark:done@k3f9'], ['OK, I am done with my grant report draft', 'mark:done@p2x7'],
    ['I\'ve finished the thesis chapter', 'mark:done@t5'] /* part of its title: shown for a yes (his answer 4 on item 7) */, ['I\'m done with the poster.', null], ['Let me know when the budget review is done', null], ['The budget review is done, and book the poster', null],
    ['Mark the budget review done and remind me at 5 to call home.', null], ['I\'m done with the budget review for today', null],
    // off the calendar: the whole sentence, with the whole title (or the block for it)
    ['Take the grant report draft off the calendar.', 'unbook@p2x7'], ['Take the block for the budget review off my calendar', 'unbook@k3f9'], ['Remove the thesis chapter 2 from my calendar', 'unbook@t5'],
    ['Get the poster off my calendar', null], ['Take the grant report off the calendar', 'unbook@p2x7'] /* part: shown for a yes */, ['Take the grant report draft off the calendar and add the poster', null],
    // a note: the whole sentence, one request
    ['Note down that the reviewer wants more controls in figure 3.', 'note'], ['Make a note about the seminar: bring the HDMI adapter.', 'note'], ['Jot down the room number', 'note'],
    ['Make a note of the room number, then open Zotero', null], ['Can I make a note here?', null],
    // open an app: the whole sentence, the app named directly
    ['Open Zotero.', 'open'], ['Please open Mail', 'open'], ['Open Visual Studio Code', 'open'], ['Open the Zotero app', null],
    ['Can you open the window?', null], ['Open Zotero and move the budget review', null], ['Open it', null], ['Mark the budget review done and open Zotero', null],
    // looking up a day: the whole sentence, a day and nothing else (a read)
    ['What have I got on Friday?', 'show'], ['What\'s on tomorrow?', 'show'], ['Show me next Monday', 'show'], ['What is on my calendar for Friday?', 'show'],
    ['What do I have on the 4th of December?', 'show'], ['What\'s on today?', 'show'], ['Show me my calendar for Thursday, please', 'show'],
    ['What\'s on TV tonight?', null], ['What have I got on Friday at 3?', null], ['What do I have to do on Thursday?', null], ['Show me the budget review', null], ['What\'s on this week?', null],
    // round 2, item 6: a block for an open to-do, its whole title, his times and small words only
    ['Schedule 45 minutes for the grant report draft tomorrow at 11.', 'book@p2x7'], ['Book two hours for the grant report draft on Thursday.', 'book@p2x7'],
    ['Put the budget review on my calendar on Friday at 9 for two hours.', 'book@k3f9'], ['Could you block out an hour tomorrow at 3 for the thesis chapter 2, please', 'book@t5'],
    ['Book a meeting with Anna about the budget review tomorrow at 3.', null], ['Book the budget review deadline for Friday.', 'due@k3f9'], ['Book the budget review and remind me at 5', null],
    ['Put the budget review on Friday at 9.', null], ['Book the grant report draft.', null], ['Book 30 minutes tomorrow at 4 for the thesis chapter.', 'book@t5'],
    // no row: the model's choice, shown for a yes (a move needs the to-do on the calendar: below)
    ['Move the budget review to Friday at 3.', null], ['Push the grant report draft to Thursday.', null], ['Drop the budget review, I won\'t do it.', 'mark:dropped@k3f9'], ['Book an hour for the literature search on Monday at 2.', 'book'], // the living table, step 3: code's now, shown for a yes
  ]) assert.equal(D(said), want, said);
  // a block moved: the to-do on the calendar (blocked), its whole title, his times and small words only
  const DB = (s) => { const d = decideAction(s, { items: OPEN, now: NOW, blocked: (id) => id !== 't5' }); return d ? `${d.action}${d.title ? `@${d.title.id}` : ''}` : null; };
  for (const [said, want] of [
    ['Move the budget review to Friday at 3.', 'move@k3f9'], ['Push the budget review to Thursday at 9.', 'move@k3f9'], ['Move the grant report draft from 3 to half past four.', 'move@p2x7'],
    ['Please move the block for the budget review to 16:30', 'move@k3f9'], ['Reschedule the grant report draft to tomorrow at 10, thanks', 'move@p2x7'],
    ['Move the thesis chapter 2 to Friday at 3.', null], ['Push the budget review deadline to Friday.', 'due@k3f9'], ['Move the budget review to Room 4.', null],
    ['Change the budget review to tomorrow at 10.', 'move@k3f9'], ['Move the budget review to Friday at 3 and remind me at 5', null], ['Move the budget review off the calendar', 'unbook@k3f9'],
  ]) assert.equal(DB(said), want, said);
  assert.equal(decideAction('Open Visual Studio Code, please', { items: OPEN, now: NOW }).app, 'Visual Studio Code', 'the app in his words');
  // the owner, 2026-12-04: part of a title, two words or more in a row of it, one open to-do with them: decided, shown
  // for a yes (partial); more than one: which; one word, or small words only: not
  const TWO = [...OPEN, { id: 't6', title: 'Thesis chapter 3' }];
  const DP = (s, items = OPEN, o = {}) => { const d = decideAction(s, { items, now: NOW, blocked: (id) => id !== 't5', ...o }); return d ? `${d.action}${d.title ? `@${d.title.id}` : ''}${d.partial ? ' part' : ''}${d.which ? ` which:${d.which.map((x) => x.id).join(',')}` : ''}${d.both ? ' both' : ''}` : null; };
  for (const [said, want, items] of [
    ['Book 30 minutes tomorrow at 4 for the thesis chapter.', 'book@t5 part'], ['Put the thesis chapter on my calendar on Friday from 1 to 3.', 'book@t5 part'],
    ['Book an hour for chapter 2 tomorrow at 9.', 'book@t5 part'], ['Move the report draft to 5.', 'move@p2x7 part'], ['Push the grant report to Thursday at 9.', 'move@p2x7 part'],
    ['Book 30 minutes tomorrow at 4 for the thesis chapter.', 'book which:t5,t6', TWO], ['Move the thesis chapter to Friday at 3.', 'move which:t5,t6', TWO],
    ['Book 30 minutes tomorrow at 4 for the thesis.', null], ['Book an hour for the review tomorrow at 9.', null],
    ['Book a meeting about the grant report tomorrow at 3.', null],
    // his answer 4 on item 7: a due time, off the calendar and done, by part of a title too, with the same yes
    ['The grant report is due on Friday.', 'due@p2x7 part'], ['Take the grant report off the calendar', 'unbook@p2x7 part'], ['I\'ve finished the thesis chapter', 'mark@t5 part'],
    ['Mark the report draft as done', 'mark@p2x7 part'], ['Remove the block for the budget from my calendar', null], ['Set the deadline for the grant report to Tuesday.', 'due@p2x7 part'],
    ['The thesis chapter is due on Friday.', 'due which:t5,t6', TWO], ['I\'m done with the thesis chapter', 'mark which:t5,t6', TWO], ['Take the thesis chapter off my calendar', 'unbook which:t5,t6', TWO],
    // a due time by part of a title: the part, his times and the due words only
    ['Read chapter 2 by Monday.', null], ['Finish the grant report by Friday.', 'due@p2x7 part'], ['Send the grant report to Anna by Friday.', null], ['The grant report is due.', null],
  ]) assert.equal(DP(said, items), want, said);
  assert.deepEqual(partIn('for the thesis chapter', TWO), { which: [TWO[2], TWO[3]], words: 'thesis chapter' });
  assert.deepEqual(partIn('the report draft', OPEN), { item: OPEN[1], words: 'report draft' });
  assert.equal(DP('Move the grant report draft to 5.'), 'move@p2x7', 'the whole title: no yes');
  assert.equal(partIn('book it for the weekend', [{ id: 'x', title: 'Slides for the talk' }]), null, 'small words only are not a part');
  assert.equal(decideAction('Book 30 minutes tomorrow at 4 for the thesis chapter.', { items: OPEN, now: NOW }).words, 'thesis chapter');
  // "change <title> to <time>": only a block, a move; only a due time, a due time; both, asked; neither, the model's
  const DC = (s, b, d, items = OPEN) => DP(s, items, { blocked: (id) => b.includes(id), hasDue: (id) => d.includes(id) });
  assert.equal(DC('Change the budget review to tomorrow at 10.', ['k3f9'], []), 'move@k3f9');
  assert.equal(DC('Change the budget review to tomorrow at 10.', [], ['k3f9']), 'due@k3f9');
  assert.equal(DC('Change the budget review to tomorrow at 10.', ['k3f9'], ['k3f9']), 'change@k3f9 both');
  assert.equal(DC('Change the budget review to tomorrow at 10.', [], []), null);
  assert.equal(DC('Please update the grant report draft to Friday at 2', ['p2x7'], []), 'move@p2x7');
  assert.equal(DC('Change the grant report to 5.', ['p2x7'], ['p2x7']), 'change@p2x7 part both');
  for (const said of ['Change the budget review block to tomorrow at 10.', 'Change the budget review deadline to Friday.', 'Change the budget review to the big room.', 'Change the budget review title to Budget.', 'Change the budget review to tomorrow at 10 and remind me at 5'])
    assert.equal(DC(said, ['k3f9'], ['k3f9']) === 'change@k3f9 both' ? said : null, null, said);
  assert.equal(changeQuestion({ tool: 'schedule_block', args: { todo: 't5', date: '2026-11-27', start: '09:00', minutes: 120 }, title: 'Thesis chapter 2', now: NOW, private: true }), 'Book a private to-do on Friday 27 November, 09:00 for 2 hours?', 'a private title is never in the question');
  assert.equal(titleIn('Move the thesis chapter', OPEN), null, 'part of a title is not a title in his sentence');
  assert.equal(titleIn('the budget review and the grant report draft', OPEN), null, 'two titles: neither');
  assert.equal(titleIn('THE BUDGET REVIEW, please', OPEN).id, 'k3f9');

  // a reminder code can make alone: a time it places and a text, in his own words
  const RB = (s) => { const r = reminderByCode(s, { items: OPEN, now: NOW }); return r && [r.text, new Date(r.due.ms).toString().slice(0, 21)]; };
  assert.deepEqual(RB('Remind me at 04:30 to check the oven.'), ['check the oven', 'Thu Nov 26 2026 04:30'], 'the owner, 2026-12-01: a leading zero is the 24-hour clock');
  assert.deepEqual(RB('Remind me at 4:30 to check the oven.'), ['check the oven', 'Wed Nov 25 2026 16:30'], 'without it, the afternoon');
  assert.deepEqual(RB('Remind me at half past four to pick up the parcel.'), ['pick up the parcel', 'Wed Nov 25 2026 16:30']);
  assert.deepEqual(RB('Remind me in 20 minutes to call Anna.'), ['call Anna', 'Wed Nov 25 2026 14:25']);
  assert.deepEqual(RB('Remind me tomorrow at 9 to send the invoice.'), ['send the invoice', 'Thu Nov 26 2026 09:00']);
  assert.deepEqual(RB('Please remind me to call Anna at ten past 3.'), ['call Anna', 'Wed Nov 25 2026 15:10']);
  assert.deepEqual(RB('Could you remind me on Monday at 11:30 to email Bo, thanks'), ['email Bo', 'Mon Nov 30 2026 11:30']);
  assert.deepEqual(RB('Hey, remind me in half an hour to check the incubator!'), ['check the incubator', 'Wed Nov 25 2026 14:35']);
  assert.equal(RB('Remind me tomorrow to buy milk.'), null, 'a day without a time: the model');
  assert.equal(RB('Remind me to buy milk.'), null, 'no time');
  assert.equal(RB('Remind me about the seminar at 4.'), null, '"about": the model');
  assert.equal(RB('Remind me at 4 that the seminar is at 5.'), null);
  assert.equal(RB('Remind me tomorrow morning to buy milk.'), null, 'a time word code can\'t place');
  assert.equal(RB('Remind me next Monday at 9 to call Bo.'), null, 'which Monday is asked');
  assert.equal(RB('Tell Anna to remind me at 4 to call.'), null, 'only polite words before "remind me"');
  assert.equal(RB('Mark the budget review done and remind me at 5 to call home.'), null, 'two actions');

  // round 2, item 6: a new to-do code can make alone: its text in his words, a due time code places or none
  const TB = (s) => { const r = todoByCode(s, { items: OPEN, now: NOW }); return r && (r.ask ? { ask: r.ask } : [r.text, r.due ? new Date(r.due.ms).toString().slice(0, 21) : null, r.due?.dayOnly ?? null]); };
  assert.deepEqual(TB('Add a to-do: finish the slides by Friday.'), ['Finish the slides', 'Fri Nov 27 2026 00:00', true]);
  assert.deepEqual(TB('Add a to-do: submit the ethics amendment by the 4th of December.'), ['Submit the ethics amendment', 'Fri Dec 04 2026 00:00', true]);
  assert.deepEqual(TB('New task: order antibodies, due next Monday.'), { ask: 'Monday the 30th or Monday the 7th? Nothing was changed yet.' }, 'which Monday: asked, nothing saved');
  assert.deepEqual(TB('To-do: call the bank'), ['Call the bank', null, null]);
  assert.deepEqual(TB('Please add a to-do to book the venue, thanks'), ['Book the venue', null, null]);
  assert.deepEqual(TB('Add a task to call Anna tomorrow at 3'), ['Call Anna', 'Thu Nov 26 2026 15:00', false]);
  assert.equal(TB('Add a to-do: book the venue, then email Bo.'), null, 'two requests: the model');
  assert.equal(TB('Remind me at 5 to call home.'), null, 'a reminder is reminderByCode\'s');
  assert.equal(TB('I need to add a to-do for the poster'), null);
  assert.deepEqual(TB('Add a to-do: call Anna tomorrow morning'), { ask: 'I couldn\'t place "morning" for that. Nothing was changed: could you say it again?' }, 'a time code can\'t place: asked');

  // what a change the model chose would save, said back by code
  const Q = (tool, args, title) => changeQuestion({ tool, args, title, now: NOW });
  assert.equal(Q('move_block', { todo: 'p2x7', date: 'tuesday', start: '09:00' }, 'Grant report draft'), 'Move the block for "Grant report draft" to Tuesday 1 December, 09:00?');
  assert.equal(Q('move_block', { todo: 'p2x7', start: '16:30' }, 'Grant report draft'), 'Move the block for "Grant report draft" to 16:30?');
  assert.equal(Q('move_block', { todo: 'k3f9', date: 'tomorrow', start: '10:00' }, 'Budget review'), 'Move the block for "Budget review" to tomorrow at 10:00?');
  assert.equal(Q('move_block', { todo: 'k3f9', minutes: 90 }, 'Budget review'), 'Move the block for "Budget review" for 1 hour 30 minutes?');
  assert.equal(Q('schedule_block', { title: 'poster draft', date: 'tomorrow', start: '14:00', end: '15:30' }), 'Book "poster draft" tomorrow from 14:00 to 15:30?');
  assert.equal(Q('schedule_block', { todo: 't5', date: 'friday', start: '13:00', minutes: 120 }, 'Thesis chapter 2'), 'Book "Thesis chapter 2" on Friday 27 November, 13:00 for 2 hours?');
  assert.equal(Q('schedule_block', { title: 'lit search', date: '2026-12-04', start: '09:00', minutes: 45 }), 'Book "lit search" on Friday 4 December, 09:00 for 45 minutes?');
  assert.equal(Q('remember_commitment', { text: 'finish the slides', due: '2026-11-27', kind: 'commitment' }), 'Add the to-do "finish the slides", due on Friday 27 November?');
  assert.equal(Q('remember_commitment', { text: 'call home', kind: 'commitment' }), 'Add the to-do "call home"?');
  assert.equal(Q('remember_commitment', { text: 'call Anna', due: '2026-11-25T14:25:00', kind: 'reminder' }), 'Remind you to call Anna at 14:25?');
  assert.equal(Q('update_commitment', { id: 'p2x7', due: '2026-12-01' }, 'Grant report draft'), 'Make "Grant report draft" due on Tuesday 1 December?');
  assert.equal(Q('update_commitment', { id: 'k3f9', due: '2026-11-26T10:00:00' }, 'Budget review'), 'Make "Budget review" due tomorrow at 10:00?');
  assert.equal(Q('update_commitment', { id: 'k3f9', status: 'dropped' }, 'Budget review'), 'Mark "Budget review" as dropped?');
  assert.equal(Q('unschedule_block', { todo: 'p2x7' }, 'Grant report draft'), 'Take the block for "Grant report draft" off the calendar?');
  assert.equal(Q('write_note', { title: 'Seminar', content: 'Bring the HDMI adapter.' }), 'Save the note "Seminar": "Bring the HDMI adapter"?', 'BROKEN M11: no full stop inside the quotation marks');
  assert.equal(Q('open', { target: 'Zotero' }), 'Open Zotero?');

  // with no tool called, a reply may not promise or report an action
  assert.deepEqual(promised('I will remember to pick up the parcel at half past four.'), ['I will remember to pick up the parcel at half past four.']);
  assert.deepEqual(promised('Noted!'), ['Noted!']);
  assert.deepEqual(promised('Sure. I\'ll book it.'), ['I\'ll book it.']);
  assert.deepEqual(promised('I have added it.'), ['I have added it.']);
  assert.deepEqual(promised('I cannot send emails for you.'), []);
  assert.deepEqual(promised('I have no way to do that here.'), [], 'a negative sentence promises nothing');
  assert.deepEqual(promised('Shall I put it on the calendar?'), []);
  const c = createRequestCheck({ said: 'Remind me at half past four to pick up the parcel.', now: NOW });
  assert.deepEqual(c.finish('I will remember to pick up the parcel at half past four.'), { reply: CLAIM_CHANGE, by: 'replaced', replaced: 1, changeClaimed: true });
  const r = createRequestCheck({ said: 'What is on today?', now: NOW });
  r.result('show_day', { ok: true, text: 'Today: lab meeting' });
  assert.deepEqual(r.finish('You have the lab meeting; I\'ll keep an eye on it.').by, 'model', 'after a read, a promise is not checked: only claims are');
  assert.equal(createRequestCheck({ said: 'Open Zotero.', now: NOW, items: OPEN }).decided.action, 'open');
  // the persona's name may come before the request, with "please", "can you" or "could you" (2026-11-26); elsewhere
  // it is a word like any other
  const RN = (t) => { const r = reminderByCode(t, { items: OPEN, now: NOW, name: 'Jarvis' }); return r && r.text; };
  for (const t of ['Jarvis, remind me at 5 to call home.', 'Please, Jarvis, remind me at 5 to call home', 'Jarvis could you remind me at 5 to call home please', 'Can you, Jarvis, remind me at 5 to call home?', 'Hey Jarvis, remind me at 5 to call home']) {
    assert.equal(decideAction(t, { items: OPEN, now: NOW, name: 'Jarvis' })?.action, 'remind', t); assert.equal(RN(t), 'call home', t);
  }
  assert.equal(decideAction('Jarvis, remind me at 5 to call home.', { items: OPEN, now: NOW })?.action, undefined, 'another name: not polite words');
  assert.equal(decideAction('Tell Jarvis to remind me at 5 to call home', { items: OPEN, now: NOW, name: 'Jarvis' }), null);
  assert.equal(createRequestCheck({ said: 'Jarvis, open Zotero.', now: NOW, items: OPEN, name: 'Jarvis' }).decided.app, 'Zotero');
}

// ---- turn 3 (the owner, 2026-12-03): the narrowing on the local route
{
  for (const s of ['Remind me about the seminar.', 'Add milk to my list.', 'Save a note about the retreat.', 'Could you book the poster?', 'Mark the budget review done.']) assert.ok(asksLocalChange(s), s);
  for (const s of ['the mission went well', 'wake up at 7', 'Is everything working as it should?', 'keep them waiting', 'are we all right for time', 'anything new?']) assert.ok(!asksLocalChange(s), s);
  const none = new Set();
  assert.deepEqual(claimedNow('I have 14 to-dos. I can set a reminder for you. Got it.', none), [], 'an acknowledgment, "I have", an offer');
  assert.deepEqual(claimedNow('I have noted the current status of your commitments.', none), ['I have noted the current status of your commitments.'], 'BROKEN M12 (the owner, 2026-12-22): "I have noted" with nothing saved is a claim now');
  assert.deepEqual(claimedNow('I will set a reminder for six o\'clock.', none), ['I will set a reminder for six o\'clock.'], 'a promise of a change');
  assert.deepEqual(claimedNow('I will set a reminder for six o\'clock.', new Set(['remember_commitment']), { called: 1 }), [], 'after a tool that confirms it');
  assert.deepEqual(claimedNow('I will move it later.', none, { called: 1 }), [], 'a promise counts only with no tool called');
  assert.deepEqual(claimedNow('I saved that for you.', none), ['I saved that for you.'], 'a past tense alone is still a claim');
  assert.deepEqual(claimedNow('I saved that for you.', new Set(['remember_commitment'])), [], 'confirmed by a tool');
  assert.deepEqual(claimedNow('Yesterday I moved the budget review.', none), [], 'an earlier time, named');
  assert.deepEqual(claimedNow('I moved the budget review.', none, { said: 'what did you do yesterday?' }), [], 'asked about an earlier time');
  assert.deepEqual(appClaims('Mission Control is open. Anything else?'), { text: 'Mission Control isn\'t open. Say "bring up Mission Control" if you want it. Anything else?', kinds: ['mission'], rest: 'Anything else?' });
  assert.deepEqual(appClaims('Nothing is waiting. Nothing is waiting, sir.').kinds, ['waiting'], 'once a kind');
  assert.deepEqual(appClaims('Yesterday I opened Mission Control.', { changeAsked: false }).kinds, [], 'a recount, no change asked');
  assert.deepEqual(appClaims('You have two blocks.\nThe first at 9.'), { text: 'You have two blocks.\nThe first at 9.', kinds: [], rest: 'You have two blocks.\nThe first at 9.' }, 'kept as it was');
}
// The owner, 2026-12-05: a block's bare hour on a later day is the morning from 7 to 11.
{ const now = new Date(2026, 10, 26, 14, 0).getTime(), o = { now, dayStart: 480, dayEnd: 1200 };
  assert.deepEqual(placeTimes('book', 'book the review tomorrow at 7 for an hour', o), { places: { date: 'tomorrow', start: '07:00', minutes: 60 } });
  assert.deepEqual(placeTimes('book', 'book the review tomorrow from 7 to 9', o), { places: { date: 'tomorrow', start: '07:00', end: '09:00' } });
  assert.deepEqual(placeTimes('move', 'move the review to Monday at 8', o), { places: { date: 'monday', start: '08:00' } });
  assert.deepEqual(placeTimes('move', 'move the review to 7', o), { places: { start: '19:00' } }, 'no day: today\'s rule');
  assert.equal(new Date(reminderByCode('remind me to wake up at seven tomorrow', o).due.ms).getHours(), 7); }
// The owner, 2026-12-05: "actually make it 5": a bare number in a block's change is asked about, at 5 or for 5 minutes
{ const o = { now: NOW };
  for (const [said, n] of [['actually make it 5', 5], ['make it five', 5], ['Move the budget review block, make it 5.', 5], ['make it 12', 12],
    ['move it to 5', null], ['make it 5 pm', null], ['make it 5 minutes', null], ['make it 45', null], ['move those two', null], ['make it one', null], ['tomorrow, make it 5', null], ['move thesis chapter 2', null]]) assert.equal(bareNumber(said, o), n, said);
  assert.equal(bareNumber('move thesis chapter 2, make it 3', { ...o, title: 'Thesis chapter 2' }), 3, 'a title\'s number is not the bare one');
  assert.deepEqual(placeTimes('move', 'actually make it 5', o), { ask: 'At 5, or for 5 minutes? Nothing was changed yet.', bare: 5 });
  assert.deepEqual(placeTimes('book', 'book the review, make it 3', o), { ask: 'At 3, or for 3 minutes? Nothing was changed yet.', bare: 3 });
  assert.equal(placeTimes('remind', 'remind me, make it 5', o).bare, undefined, 'blocks only');
  assert.equal(bareFilled('Actually make it 5.', 5, 'at'), 'Actually make it at 5.'); assert.equal(bareFilled('make it five', 5, 'for'), 'make it for 5 minutes');
  assert.deepEqual(placeTimes('move', bareFilled('actually make it 5', 5, 'at'), o), { places: { start: '17:00' } });
  assert.deepEqual(placeTimes('move', bareFilled('actually make it 5', 5, 'for'), o), { places: { minutes: 5 } });
  for (const [t, want] of [['At 5', 'at'], ['at five', 'at'], ['um, at 5 please', 'at'], ['for 5 minutes', 'for'], ['5 minutes', 'for'], ['yes', null], ['at 6', null]]) assert.equal(bareAnswer(t, 5), want, t);
  assert.equal(bareQuestion(5), 'At 5, or for 5 minutes?'); assert.deepEqual(bareChoices(5), ['At 5', 'For 5 minutes']); }
// Round 4, A2a (the owner, 2026-12-12): his sentence asks for a to-do to go on the list, so code's near-match changes
// no open to-do (L14, L15 and W10 on Claude's route moved another to-do's deadline). The model's call is shown for a yes.
{
  const OPEN = [{ id: 'm9', title: 'Methods outline' }, { id: 'p2x7', title: 'Grant report draft' }];
  const D = (s) => { const d = decideAction(s, { items: OPEN, now: NOW, blocked: () => true, hasDue: () => true }); return d ? `${d.action}${d.title ? `@${d.title.id}` : ''}` : null; };
  for (const said of [
    'I need to renew the library card by Monday, put Methods outline on my list.', // the title put in by code for "it"
    'I need to chase the grant report draft people by Monday, put it on my list.',
    'I need to order new pipettes by Friday, put it on my list.',
    'Stick that on my to-do list, it is due by Friday.',
    'Add the methods outline to my list for Monday.',
  ]) { assert.equal(asksNewTodo(said), true, said); assert.equal(D(said), null, said); }
  // what still goes through: a deadline, a block, done and dropped, with nothing asking for the list
  for (const [said, want] of [['Make the grant report draft due on Monday instead.', 'due@p2x7'], ['The grant report draft is due by Friday.', 'due@p2x7'],
    ['I need to finish the methods outline by Monday.', 'due@m9'], ['Mark the methods outline as done.', 'mark@m9'],
    ['Take the grant report draft off the calendar.', 'unbook@p2x7'], ['Move the methods outline to Friday at 2.', 'move@m9'],
    ['Put the methods outline on my calendar tomorrow at 9.', 'book@m9']]) assert.equal(D(said), want, said);
  assert.equal(asksNewTodo('Put the methods outline on my calendar tomorrow at 9.'), false, 'the calendar is not the list');
  assert.equal(asksNewTodo('What is on my list?'), false, 'a read is not an ask to add');
}
// Round 3 (Venice's bench, W2 and W3): a new block's title that holds his times
{ const o = { now: new Date(2026, 10, 25, 14, 5).getTime() };
  assert.equal(newBlockTitle('Block Monday from 10 to 12 for the figure revisions', 'Block Monday from 10 to 12 for the figure revisions.', o), 'figure revisions');
  assert.equal(newBlockTitle('Book half an hour for the email backlog tomorrow at 4', 'Book half an hour for the email backlog tomorrow at 4.', o), 'email backlog');
  assert.equal(newBlockTitle('Book the Email Backlog for half an hour tomorrow', 'Book the Email Backlog for half an hour tomorrow at 9.', o), 'Email Backlog', 'his capitals');
  assert.equal(newBlockTitle('Put the ethics form on my calendar tomorrow from 10 to 11', 'Put the ethics form on my calendar tomorrow from 10 to 11.', o), 'ethics form');
  assert.equal(newBlockTitle('figure revisions', 'Block Monday from 10 to 12 for the figure revisions.', o), null, 'no time in the title: as it is');
  assert.equal(newBlockTitle('Friday seminar prep', 'Book an hour for the Friday seminar prep tomorrow at 3.', o), null, 'a day in the title that isn\'t his time');
  assert.equal(newBlockTitle('tomorrow at 4', 'Book half an hour tomorrow at 4.', o), '', 'nothing of it left'); }
// ---- Round 4, E2 (2026-12-13): the daily jobs, from E1's runs
// BROKEN 5 and 10: the verb "am" is not the am/pm marker. "I am done with it", "I am not doing it" and
// "Am I busy on Monday?" were refused on every route, before any model.
{
  const items = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
  const o = { now: NOW, title: '' };
  assert.deepEqual(readTimes('I am done with it.', { now: NOW }).stray, [], 'the verb is no time word');
  assert.deepEqual(readTimes('Am I busy on Monday?', { now: NOW }).stray, [], 'nor at the start of a question');
  assert.deepEqual(readTimes('When am I free tomorrow?', { now: NOW }).stray, []);
  assert.ok(!placeTimes('mark', 'Drop the grant report draft, I am not doing it.', { ...o, title: 'Grant report draft' }).ask, 'nothing is refused for "am"');
  assert.ok(!placeTimes('mark', 'I am done with it.', o).ask);
  assert.deepEqual(placeTimes('show', 'Am I busy on Monday?', o).places, { date: 'monday' }, 'the day as he said it, as every other show does');
  assert.deepEqual(placeTimes('show', 'When am I free tomorrow?', o).places, { date: 'tomorrow' });
  // the marker itself still reads, after a number
  assert.deepEqual(T('Remind me at 9 am to call the lab.'), ['clock:9 am']);
  assert.deepEqual(T('Book an hour at 4 pm tomorrow.'), ['length:an hour=60', 'clock:4 pm', 'day:tomorrow']);
  assert.deepEqual(readTimes('Move it to 10am.', { now: NOW }).stray, [], 'joined to the number');
  assert.deepEqual(placeTimes('remind', 'Remind me at 9 am to call the lab.', o).places.due.ms, at(26, 9), 'tomorrow at 9, the hour past today');
  // BROKEN 8: "put <text> on my list (for <day>)" is a new to-do code makes itself, on every route
  const D = (said) => { const d = decideAction(said, { items, now: NOW }); return d ? `${d.action}@${d.tool}` : null; };
  for (const said of ['Put ordering the slides on my list for Thursday.', 'Add ordering the slides to my to-do list.', 'Stick the ethics form on my list.', 'Pop the reagent order on my to-do list for Friday.']) {
    assert.equal(D(said), 'todo@remember_commitment', said);
  }
  const made = todoByCode('Put ordering the slides on my list for Thursday.', { items, now: NOW });
  assert.equal(made.text, 'Ordering the slides', 'his own words, the day and the frame taken out');
  assert.equal(made.due.ms, at(26, 0), 'Thursday');
  assert.equal(made.due.dayOnly, true);
  const bare = todoByCode('Stick the ethics form on my list.', { items, now: NOW });
  assert.equal(bare.text, 'Ethics form'); // BROKEN M18 (replies step 3): no leading "the" in a title
  assert.equal(bare.due, null, 'no day said, no day set');
  // it never changes an open to-do, however near a title looks (A2a's guard still holds)
  assert.equal(D('Put the budget review on my list for Friday.'), null, 'an open to-do of that name is in the sentence: code decides nothing (A2a), the model\'s call is shown for a yes');
  assert.equal(D('Put the budget review on my calendar on Friday at 2.'), 'book@schedule_block', 'the calendar is not the list');
  // BROKEN 9: "give me a nudge" and "nudge me" are reminders, as "remind me" is
  for (const said of ['Give me a nudge tomorrow at 8 to post the ethics form.', 'Nudge me at 4 to move the cells.', 'Give me a nudge at 4 to move the cells.']) {
    assert.equal(D(said), 'remind@remember_commitment', said);
  }
  const nudge = reminderByCode('Give me a nudge tomorrow at 8 to post the ethics form.', { items, now: NOW });
  assert.equal(nudge.text, 'post the ethics form');
  assert.equal(nudge.due.ms, at(26, 8));
  assert.equal(reminderByCode('Nudge me at 4 to move the cells.', { items, now: NOW }).text, 'move the cells');
  assert.equal(kindFor('Give me a nudge tomorrow at 8 to post the ethics form.'), 'reminder', 'saved as a reminder, not a to-do');
  assert.equal(kindFor('Nudge me at 4 to move the cells.'), 'reminder');
  assert.equal(kindFor('Add a to-do: order the reagents.'), 'commitment');
  assert.equal(D('Give me a nudge.'), null, 'no time and no text: the model\'s');
  assert.equal(D('That was a nudge in the right direction.'), null, 'the word alone is not a request');
}
// Round 4, E3 (BROKEN 6): "this afternoon", "this morning", "this evening" after a time are part of it, as "in the
// afternoon" always was: the move is placed instead of refused.
{
  const NOW3 = new Date(2026, 10, 25, 14, 5).getTime();
  assert.equal(startSaid('4 this afternoon', { dayStart: 540, dayEnd: 1080 }), '16:00');
  assert.equal(startSaid('9 this morning', { dayStart: 540, dayEnd: 1080 }), '09:00');
  assert.equal(startSaid('8 this evening', { dayStart: 540, dayEnd: 1080 }), '20:00');
  const p = readPlaces('move', 'Move the budget review to 4 this afternoon.', { now: NOW3, title: 'Budget review' });
  assert.ok(!p.ask, `"this afternoon" is placed: ${p.ask ?? ''}`);
  assert.equal(p.places.start, '16:00');
}

// Round 4, E3 (the owner, 2026-12-13): what is kept in Super Productivity, asked for in his words, is read by code on
// every route: the inbox, the matrix, the projects and their tasks, the tags, and the boards (which its API has none of).
{
  const O3 = { items: ITEMS, now: NOW };
  const app = (said) => { const d = decideAction(said, O3); return d && d.action === 'app' ? { what: d.what, name: d.name ?? '' } : null; };
  assert.deepEqual(app('What is in my inbox?'), { what: 'inbox', name: '' });
  assert.deepEqual(app('Anything in the inbox?'), { what: 'inbox', name: '' });
  assert.deepEqual(app('What is in my Super Productivity inbox?'), { what: 'inbox', name: '' });
  assert.deepEqual(app('Which projects do I have in Super Productivity?'), { what: 'projects', name: '' });
  assert.deepEqual(app('What tasks are in my thesis project?'), { what: 'project', name: 'thesis' });
  assert.deepEqual(app('What tags do I use in Super Productivity?'), { what: 'tags', name: '' });
  assert.deepEqual(app('What is on my kanban board?'), { what: 'boards', name: '' });
  assert.deepEqual(app('Show me my boards in Super Productivity.'), { what: 'boards', name: '' });
  // the owner, 2026-12-14: one source for the matrix — the tags in Super Productivity, read now, so every matrix
  // question is a read of the app (show_matrix, over Ladoa's mirror, is retired)
  assert.deepEqual(app('Show me the matrix.'), { what: 'matrix', name: '' });
  assert.deepEqual(app('How do my to-dos sort in the matrix?'), { what: 'matrix', name: '' });
  assert.deepEqual(app('how many to-dos in each quadrant'), { what: 'matrix', name: '' });
  assert.equal(app('sort my to-dos into the matrix'), null, 'sorting into it is not a read');
  // not a read of the app: his project folder, a note, a to-do
  assert.equal(app('Read me the thesis project file.'), null);
  assert.equal(app('Add a to-do: order the reagents.'), null);
  assert.equal(app('Show me my to-dos.'), null);
}

// BROKEN M15 (replies step 3): what the app does is read from his words, not left to the model: the matrix asked for with his
// to-dos in the sentence, a to-do marked urgent or important, and "shorten".
{
  const O = { items: ITEMS, now: NOW, blocked: (id) => id === 'k3f9' }, D = (said) => decideAction(said, O);
  const APP = (said) => { const d = D(said); return d?.action === 'app' ? d.what : null; };
  for (const said of ['Show me my to-dos on the Eisenhower matrix.', 'Show my tasks in the matrix.', 'Read me my to-dos on the matrix, please.', 'What is on the matrix?', 'What\'s on my Eisenhower matrix?', 'What do I have on the matrix?']) assert.equal(APP(said), 'matrix', said);
  for (const said of ['Put my to-dos on the Eisenhower matrix.', 'Sort my to-dos into the matrix.', 'Show me my to-dos.', 'I like the matrix.', 'Draw my to-dos on the Eisenhower matrix.']) assert.equal(APP(said), null, `${said}: no read of it`);
  const P = (said) => { const d = D(said); return d?.action === 'priority' ? [d.tool, d.title.id, d.urgent, d.important, !!d.partial] : null; };
  for (const [said, want] of [
    ['Mark the thesis chapter as urgent and important.', ['set_priority', 't5', true, true, true]],
    ['Mark Thesis chapter 2 as urgent.', ['set_priority', 't5', true, undefined, false]],
    ['Make the budget review important, please.', ['set_priority', 'k3f9', undefined, true, false]],
    ['Mark the budget review as not urgent.', ['set_priority', 'k3f9', false, undefined, false]],
    ['Make the budget review urgent but not important.', ['set_priority', 'k3f9', true, false, false]],
    ['Set the budget review to important and urgent.', ['set_priority', 'k3f9', true, true, false]],
  ]) assert.deepEqual(P(said), want, said);
  for (const said of ['Is the budget review urgent?', 'The budget review is urgent.', 'Mark the budget review as done.', 'Mark the budget review as not urgent and important.', 'Mark the garden party as urgent.', 'Mark the budget review as urgent and move it to Friday.', 'Don\'t mark the budget review as urgent.', 'Tag the budget review as urgent.', 'Mark the budget review urgent for Friday.']) assert.equal(P(said), null, said);
  // The living table, step 3 (the owner, 2026-12-26): the plan's entries 2 to 6
  const N = (said, o = {}) => { const d = decideAction(said, { ...O, ...o }); return d ? [d.by ?? d.action, d.fresh ?? d.title?.id, d.tool] : null; };
  for (const [said, by, title] of [['Put the grant figures on my calendar tomorrow from 9 to 10.', 'new-put', 'Grant figures'], ['Please put a call with Ana on the calendar on Friday at 2 for half an hour.', 'new-put', 'Call with Ana'], ['Book an hour for the data backup on Friday at 10.', 'new-book', 'Data backup'], ['Book an hour for the budget figures tomorrow at 11.', 'new-book', 'Budget figures'], ['Can you book two hours for the ELN clean-up tomorrow at 1?', 'new-book', 'ELN clean-up'], ['Block Thursday from 9 to 11 for the grant narrative.', 'new-block', 'Grant narrative'], ['Block tomorrow from 2 to half past three for the poster draft.', 'new-block', 'Poster draft']])
    assert.deepEqual(N(said), [by, title, 'schedule_block'], said);
  for (const said of ['Put it on my calendar tomorrow from 9 to 10.', 'Put the grant figures on my calendar tomorrow.', 'Put the grant figures on my calendar tomorrow from 9 to 10?', 'Put the grant figures on my list and on my calendar tomorrow from 9 to 10.', 'Put the grant figures on my calendar tomorrow from 9 to 10 and remind me.', 'Put the grant figures on Marco\'s calendar tomorrow from 9 to 10.', 'Put the budged review on my calendar tomorrow from 9 to 10.', 'I put the grant figures on my calendar tomorrow from 9 to 10.', 'Book an hour for me on Friday at 10.', 'Book an hour for two on Friday at 10.', 'Book an hour for the data backup on Friday.', 'Book an hour for the data backup next Friday at 10.', 'Book the data backup on Friday at 10.', 'Block Friday for the grant narrative.', 'Block Thursday from 9 to 11.', 'Block Marco from 9 to 11 for the week.'])
    assert.equal(N(said), null, said);
  for (const said of ['Drop the budget review, I won\'t do it.', 'Please drop the budget review, it moved to next term.', 'Drop the budget review because it is off the table.']) assert.deepEqual([N(said), D(said).status, D(said).yes], [['drop', 'k3f9', 'update_commitment'], 'dropped', true], said);
  for (const said of ['Drop the budget review.', 'Drop the budget review they sent me.', 'Drop the budget review slides, they are old.', 'Drop the budget review, it is finished.', 'Drop the budget review, I will do it tomorrow.', 'Drop the budget review, I will do it later.', 'Drop the budget review, it can go on my list.', 'Drop the budget review, is it still on?', 'I dropped the budget review, it was too much.', 'Drop the block for the budget review, it is too long.', 'Drop Marco a line, he asked about the budget review.']) assert.equal(N(said), null, said);
  assert.deepEqual(N('Take the budget review off the calendar for now.'), ['unbook', 'k3f9', 'unschedule_block']); assert.equal(N('Take the garden party off the calendar for now.'), null, 'no to-do of that name: the model\'s, as without "for now"');
  const S = (said) => { const d = D(said); return d ? `${d.action}@${d.title?.id}` : null; };
  for (const said of ['Shorten the budget review block, make it 5.', 'Shorten the budget review to 30 minutes.', 'Can you shorten the block for the budget review to half an hour?', 'Shorten the budget review until 10:30.']) assert.equal(S(said), 'move@k3f9', said);
  // BROKEN M38 (the living table, step 2): "by 15 minutes" is what comes off the block, a row of its own
  const B = (said) => { const d = D(said); return d ? [d.action, d.by, d.title?.id, !!d.partial] : null; };
  for (const said of ['Shorten the budget review by 15 minutes.', 'Jarvis, shorten the budget review by a quarter of an hour, please.', 'Can you shorten the block for the budget review by half an hour?', 'Please shorten the budget review block by fifteen minutes.']) assert.deepEqual(decideAction(said, { ...O, name: 'Jarvis' }) && [D(said.replace('Jarvis, ', '')).action, D(said.replace('Jarvis, ', '')).by], ['move', 'shorten-by'], said);
  assert.deepEqual(decideAction('Shorten the budget by 15 minutes.', { ...O, items: [{ id: 'k3f9', title: 'Budget review draft' }] }), null, 'one word of a title is not enough');
  assert.deepEqual(B('Shorten the budget review by 15 minutes.'), ['move', 'shorten-by', 'k3f9', false]);
  for (const said of ['Don\'t shorten the budget review by 15 minutes.', 'Marco wants to shorten the budget review by 15 minutes.', 'Shorten the budget review text by 15 lines.', 'Shorten the budget review by 15.', 'Shorten the budget review by 15 minutes and move it to Friday.', 'Did you shorten the budget review by 15 minutes?', 'Extend the budget review by 15 minutes.', 'Shorten the thesis chapter 2 by 15 minutes.']) assert.equal(B(said), null, said);
  // placed: only for "shorten"; any other "by <length>" is no new length either, and code says it can't place it
  const PL = (said, title = 'Budget review') => placeTimes('move', said, { now: NOW, title });
  assert.deepEqual(PL('Shorten the budget review by 15 minutes.'), { places: { less: 15 } });
  assert.deepEqual(PL('Shorten the budget review to 15 minutes.'), { places: { minutes: 15 } });
  // step 3 (the owner, 2026-12-26): three more wordings that take a length off, the whole sentence only
  for (const [said, by] of [['Take 15 minutes off the budget review.', 'take-off'], ['Please take a quarter of an hour off my budget review block.', 'take-off'], ['Take 15 minutes off the block for the budget review.', 'take-off'], ['Cut the budget review short by 15 minutes.', 'cut-short'], ['Can you cut the budget review block short by 15 minutes?', 'cut-short'], ['Knock 15 minutes off the budget review.', 'knock-off'], ['The budget review doesn\'t need that long, knock 15 minutes off it.', 'knock-off'], ['The budget review does not need that long, so knock 15 minutes off it please.', 'knock-off']]) {
    assert.deepEqual(B(said), ['move', by, 'k3f9', false], said);
    assert.deepEqual(PL(said), { places: { less: 15 } }, said);
  }
  for (const said of ['Don\'t take 15 minutes off the budget review.', 'I took 15 minutes off the budget review.', 'Take 15 minutes off the budget review slides.', 'Take 15 minutes off after the budget review.', 'Take 15 minutes off the budget review?', 'Take Friday off the budget review.', 'Take 15 off the budget review.', 'Take 15 minutes off the budget review and move it to Friday.', 'Cut the budget review short.', 'Cut the budget review short at 15:30.', 'Cut the budget review by 15 minutes.', 'Marco cut the budget review short by 15 minutes.', 'Knock on the door in 15 minutes.', 'The budget review doesn\'t need that long.', 'It doesn\'t need that long, knock 15 minutes off it.', 'Take 15 minutes off the thesis chapter 2.']) assert.equal(B(said), null, said);
  assert.deepEqual(PL('Push the budget review back by 15 minutes.'), { ask: 'I couldn\'t place "15 minutes" for that. Nothing was changed: could you say it again?' });
  for (const said of ['Shorten the budget review.', 'Shorten the thesis chapter to 30 minutes.', 'Shorten the budget review text to 30 words.', 'Shorten the budget review to 30 minutes and move it to Friday.', 'I will shorten the budget review to 30 minutes.']) assert.equal(S(said), null, said);
  assert.equal(changeQuestion({ tool: 'set_priority', args: { todo: 't5', urgent: true, important: true }, title: 'Thesis chapter 2', now: NOW }), 'Mark "Thesis chapter 2" as urgent and important?');
}

// Round 4, E3 (BROKEN 17 and 29): "when am I free", "am I busy", "have I got anything" on a day are a day looked up,
// by code, on every route — the same as "what's on Thursday?".
{
  const day = (said) => { const d = decideAction(said, { items: ITEMS, now: NOW }); return d?.action === 'show' ? 'show_day' : null; };
  assert.equal(day('When am I free tomorrow?'), 'show_day');
  assert.equal(day('When am I free on Thursday?'), 'show_day');
  assert.equal(day('Am I busy on Monday?'), 'show_day');
  assert.equal(day('Have I got anything on Friday?'), 'show_day');
  assert.equal(day('When am I free?'), null, 'no day: the model\'s');
  assert.equal(day('Am I free to talk?'), null);
}

// ---- BROKEN M39 (the living table, step 1, 2026-12-25): a due time is set only by a sentence that says so and nothing else;
// a question, a refusal, what someone else thinks and a remark that only names the day change nothing by code
{
  const OPEN = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }];
  const D = (s) => decideAction(s, { items: OPEN, now: NOW, name: 'Jarvis', blocked: () => true, hasDue: () => true });
  for (const said of ['The budget review is not due on Friday.', 'The budget review isn\'t due on Friday.', 'The budget review was due on Friday.', 'Marco thinks the budget review is due on Friday.', 'I think the budget review is due on Friday.',
    'Don\'t make the budget review due on Friday.', 'Never set the deadline for the budget review to Friday.', 'Is the budget review due by Friday?', 'Is the budget review really due by Friday?', 'Is the budget review due by Friday or Monday?',
    'Was the budget review due on Friday?', 'Does the budget review have a deadline on Friday?', 'Who said the budget review is due on Friday?', 'Did I say the budget review is due by Friday?', 'Why is the budget review due by Friday?',
    'What if the budget review is due on Monday?', 'Will the budget review be ready by Friday?', 'Can I finish the budget review by Friday?', 'Should the budget review be done by Friday?', 'Can the budget review be done by Friday?',
    'The deadline for the budget review on Friday was unfair.', 'The deadline for the budget review was unfair.', 'The budget review is due to a mistake.', 'The note on the budget review is due on Friday.', 'Is the thesis chapter 2 deadline really on Friday?',
    'The budget review is due on Friday?', 'The budget review is due on Friday, right?', 'The budget review is due on Friday, not Monday.', 'If the budget review is due on Friday, I am in trouble.', 'The budget review slides are due on Friday.',
    'Is the grant report due by Friday?', 'The grant report is not due on Friday.', 'Should the grant report be done by Friday?', 'I hope to finish the budget review by Friday.', 'Marco has to finish the budget review by Friday.']) assert.notEqual(D(said)?.action, 'due', said);
  // what still sets it, whole title and part of one
  for (const [said, id, partial] of [['The budget review is due on Friday.', 'k3f9'], ['The budget review is due on Friday now.', 'k3f9'], ['The budget review is now due tomorrow at 10.', 'k3f9'], ['The budget review is due Friday at noon, please.', 'k3f9'],
    ['Make the budget review due on Friday.', 'k3f9'], ['Can you make the budget review due on Friday?', 'k3f9'], ['Jarvis, make the grant report draft due on Monday instead.', 'p2x7'], ['Grant report draft due by Monday', 'p2x7'],
    ['The deadline for the budget review is Friday.', 'k3f9'], ['Set the deadline for the budget review to Monday.', 'k3f9'], ['Set a deadline for the budget review.', 'k3f9'], ['Change the budget review deadline to Friday.', 'k3f9'], ['Push the deadline for the budget review to Friday.', 'k3f9'],
    ['The budget review deadline is Friday.', 'k3f9'], ['Finish the budget review by Friday.', 'k3f9'], ['Get the budget review done by 5.', 'k3f9'], ['I need to finish the budget review by Friday.', 'k3f9'], ['The budget review needs to be done by Friday.', 'k3f9'], ['The budget review is due.', 'k3f9'],
    ['The grant report is due on Friday.', 'p2x7', true], ['Finish the grant report by Friday.', 'p2x7', true], ['Set the deadline for the grant report to Tuesday.', 'p2x7', true]]) {
    const d = D(said);
    assert.deepEqual([d?.action, d?.title?.id, !!d?.partial], ['due', id, !!partial], said);
  }
  // The owner, 2026-12-26: a sentence that only states the day (stated) is shown for a yes; saved at once only with a clear
  // change word in it: "now", "instead", "from now on", or the deadline set, moved or changed
  for (const said of ['The budget review is due on Friday.', 'The budget review is due by Friday, please.', 'Budget review due by Monday', 'The deadline for the budget review is Friday.', 'The budget review deadline is Friday.', 'The budget review is due on Friday then.', 'The budget review is due on Friday actually.',
    'I need to finish the budget review by Friday.', 'The budget review needs to be done by Friday.', 'Finish the budget review by Friday.', 'Get the budget review done by 5.', 'The budget review by Friday.', 'The grant report is due on Friday.']) assert.deepEqual([D(said)?.action, D(said)?.stated], ['due', true], said);
  for (const said of ['The budget review is due on Friday now.', 'The budget review is now due tomorrow at 10.', 'The budget review is due on Friday instead.', 'The budget review is due on Friday from now on.', 'From now on, the budget review is due on Friday.', 'From now on the budget review is due tomorrow at 10.',
    'The deadline for the budget review is now Friday.', 'Set the deadline for the budget review to Monday.', 'Set a deadline for the budget review.', 'Move the deadline for the budget review to Friday.', 'Change the budget review deadline to Friday.', 'Push the deadline for the budget review to Friday.',
    'Make the budget review due on Friday.', 'Can you make the budget review due on Friday?', 'Change the budget review to Friday.']) { const d = decideAction(said, { items: OPEN, now: NOW, name: 'Jarvis', hasDue: () => true }); assert.deepEqual([d?.action, !!d?.stated], ['due', false], said); }
}

// ---- BROKEN M56 (the living table, step 2): "remind me again how …" is a question too, as "remind me how …" is (BROKEN M43)
for (const said of ['Remind me again how this works.', 'Remind me again what the plumber said.', 'Remind me once more why we need this.', 'Can you remind me again when the seminar is?']) assert.equal(decideAction(said, { items: [], now: NOW }), null, said);
for (const said of ['Remind me again tomorrow at 9 to call Anna.', 'Remind me at 5 to ask how it went.']) assert.equal(decideAction(said, { items: [], now: NOW })?.action, 'remind', said);

// ---- BROKEN M50 (the living table, step 2, found by its traps): a sentence about a note, or a to-do for a project, is read whole.
// "Don't link …" linked and "Don't add a to-do to my … project: …" added it, with no yes
{
  const OPEN = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 'e1', title: 'Ethics form' }];
  const D = (s) => decideAction(s, { items: OPEN, now: NOW, name: 'Jarvis' });
  for (const said of ['Don\'t link my Lab meeting note to the ethics form.', 'Did you link my Lab meeting note to the ethics form?', 'Marco can link my Lab meeting note to the ethics form.', 'Link my Lab meeting note to the ethics form page.', 'Never link the Lab meeting note to the grant report.',
    'Don\'t add a to-do to my thesis project: finish the figures.', 'Did you add a to-do to my thesis project called finish the figures?', 'I will add a task to my thesis project: finish the figures.',
    'Don\'t read me my note about antibodies.', 'Marco read my note about antibodies.', 'Who read my lab meeting note?', 'Don\'t read my lab meeting note.', 'I know what my antibodies note says.', 'Guess what my antibodies note.',
    'Did you, in my Lab meeting note, change \'Bring the slides\' to \'Bring the poster\'?', 'Don\'t, in my Lab meeting note, change \'a\' to \'b\'.']) assert.equal(D(said), null, said);
  for (const [said, action, what] of [['Link my Lab meeting note to the ethics form.', 'linknote', 'e1'], ['Jarvis, please link my Lab meeting note to the grant report.', 'linknote', 'p2x7'], ['Can you link the Lab meeting note to my ethics form, please?', 'linknote', 'e1'],
    ['Add a to-do to my thesis project: finish the figures.', 'projecttodo', 'thesis'], ['Jarvis, could you add a task to the thesis project called finish the figures', 'projecttodo', 'thesis'], ['New to-do in my thesis project: finish the figures', 'projecttodo', 'thesis'],
    ['Read me my note about antibodies.', 'readnote', 'antibodies'], ['Can you read out my Lab meeting note, please?', 'readnote', 'Lab meeting'], ['Jarvis, what does my antibodies note say?', 'readnote', 'antibodies'], ['Tell me what my antibodies note says.', null], ['What\'s in my antibodies note?', 'readnote', 'antibodies'],
    ['Jarvis, in my Lab meeting note, change \'a\' to \'b\'.', 'editnote', 'Lab meeting'], ['Please, in the Lab meeting note replace "a" with "b"', 'editnote', 'Lab meeting']]) {
    const d = D(said);
    assert.equal(d?.action ?? null, action, said);
    if (action) assert.equal(action === 'linknote' ? d.title.id : action === 'projecttodo' ? d.project : d.note, what, said);
  }
}

// ---- BROKEN M40 (the living table, step 1): "task" or "to do" at the start of a remark makes no to-do
{
  const OPEN = [{ id: 'k3f9', title: 'Budget review' }], o = { items: OPEN, now: NOW, name: 'Jarvis' };
  for (const said of ['Task Manager is frozen.', 'Task force meets on Monday.', 'New task force starts Monday.', 'Add a task force to the slide.', 'To do that I need a key.', 'To do this well takes time.', 'Task lists stress me out.', 'New tasks keep coming in.',
    'New task for Marco is too hard.', 'Make a to-do list for tomorrow.', 'Create a task bar icon.', 'Add a task to the slide.', 'To-do lists are useful.', 'To-do is a silly word.', 'Task two is the hard one.']) {
    assert.equal(todoByCode(said, o), null, said);
    assert.notEqual(decideAction(said, o)?.action, 'todo', said);
  }
  for (const said of ['Add a to-do to my list.', 'Put a task on my list.']) assert.deepEqual(todoByCode(said, o), { ask: NOTHING_NAMED }, said);
  for (const [said, text] of [['Add a to-do: finish the slides.', 'Finish the slides'], ['New task: order antibodies.', 'Order antibodies'], ['To-do: call the bank', 'Call the bank'], ['To do, call the bank.', 'Call the bank'], ['Task - order antibodies', 'Order antibodies'],
    ['Task: task force minutes', 'Task force minutes'], ['Jarvis, new to-do: call the plumber.', 'Call the plumber'], ['Please add a to-do to book the venue, thanks', 'Book the venue'], ['Can you add a task to call Anna?', 'Call Anna'],
    ['Create a to-do called ethics form.', 'Ethics form'], ['Add a to-do for the ethics form.', 'Ethics form'], ['New task to order antibodies.', 'Order antibodies'], ['New task for Friday: order antibodies.', 'Order antibodies'], ['Add a to-do that says water the plants.', 'Water the plants']]) assert.equal(todoByCode(said, o)?.text, text, said);
}

// ---- BROKEN M41 (the living table, step 1): Super Productivity is read only for a sentence about its own inbox, boards, tags
// and projects, every word of it accounted for
{
  const A = (said) => { const d = decideAction(said, { items: [], now: NOW, name: 'Jarvis' }); return d?.action === 'app' ? `${d.what}${d.name ? `:${d.name}` : ''}` : null; };
  for (const said of ['What time is the board meeting?', 'Tell me about the board of examiners.', 'Which board games do we have?', 'What is on the board?', 'What is a kanban board?', 'What does the tag on this jacket say?', 'What price tag did they give?',
    'What are tags good for?', 'What are tags?', 'Is there anything in my email inbox?', 'What was in the inbox tray?', 'What is an inbox?', 'What is my inbox?', 'Tell me why my inbox is full.', 'Which projects did the committee fund?', 'How do I list my projects on a CV?',
    'What are projects?', 'Tell me about the projects at the institute.', 'What did Marco say about my projects?', 'What is left to say about the thesis project?', 'What tasks did Marco do in the thesis project?', 'What tags does Marco use?', 'Show me the board members.',
    'How do the tags work?', 'What is not in my inbox?', 'The matrix.', 'My matrix']) assert.equal(A(said), null, said);
  for (const [said, want] of [['What is in my inbox?', 'inbox'], ['What\'s in the inbox?', 'inbox'], ['What do I have in my inbox today?', 'inbox'], ['Is there anything new in my inbox?', 'inbox'], ['Anything in the inbox?', 'inbox'], ['How many tasks are in my inbox?', 'inbox'],
    ['Show me my inbox, please.', 'inbox'], ['Read me what is in my inbox.', 'inbox'], ['Jarvis, what is left in my Super Productivity inbox?', 'inbox'], ['What is on my kanban board?', 'boards'], ['Show me my boards in Super Productivity.', 'boards'], ['Which boards do I have?', 'boards'],
    ['What tags do I use in Super Productivity?', 'tags'], ['Which tags are on my tasks?', 'tags'], ['What tags are there in Super Productivity?', 'tags'], ['List my tags.', 'tags'], ['How many tags do I have?', 'tags'],
    ['Which projects do I have?', 'projects'], ['What are my projects?', 'projects'], ['Tell me my projects.', 'projects'], ['Can you show me my projects in Super Productivity?', 'projects'], ['How many projects have I got?', 'projects'],
    ['What tasks are in my thesis project?', 'project:thesis'], ['What is left in my thesis project?', 'project:thesis'], ['How many to-dos are left in my reading group project?', 'project:reading group'], ['Is there anything left in the thesis project today?', 'project:thesis'],
    ['What is in my thesis project in Super Productivity?', 'project:thesis'], ['Show me the open tasks in my thesis project.', 'project:thesis']]) assert.equal(A(said), want, said);
}

// ---- BROKEN M42 (the living table, step 1): "open …" at the start of a remark opens nothing
{
  const A = (said, apps) => { const d = decideAction(said, { items: [], now: NOW, name: 'Jarvis', ...(apps ? { apps } : {}) }); return d?.action === 'open' ? d.app : null; };
  for (const said of ['Open questions remain.', 'Open day is Friday.', 'Open Day is Friday.', 'Open access is expensive.', 'Open windows let the heat out.', 'Open to ideas on the poster.', 'Open source software wins.', 'open version control', 'open control centre', 'open mission impossible', 'Open house tomorrow.']) assert.equal(A(said), null, said);
  for (const [said, app] of [['Open Zotero.', 'Zotero'], ['open zotero', 'zotero'], ['Please open Mail', 'Mail'], ['Open Visual Studio Code, please', 'Visual Studio Code'], ['Jarvis, open Final Cut Pro.', 'Final Cut Pro'], ['Open Lord of the Rings.', null], ['Open Sea of Thieves.', 'Sea of Thieves'], ['open activity monitor app', 'activity monitor'],
    ['Open supper productivity.', 'supper productivity'], ['open super productivity', 'super productivity'], ['open mission control', 'mission control'], ['Could you open up 1Password 8?', '1Password 8']]) assert.equal(A(said), app, said);
  assert.equal(A('open activity monitor'), null, 'not known yet: the model\'s');
  assert.equal(A('open activity monitor', ['Activity Monitor']), 'activity monitor', 'an app he has opened before');
  assert.equal(A('open activity monitors', ['Activity Monitor']), 'activity monitors', 'nearly its name');
}

// ---- BROKEN M43 (the living table, step 1): "remind me" with a question word is a question, not a reminder without a time
{
  const o = { items: [], now: NOW, name: 'Jarvis' };
  for (const said of ['Remind me why we picked Thursday.', 'Remind me who wrote the methods section.', 'Remind me what the plumber said.', 'Remind me how this works.', 'Can you remind me where the seminar is on Friday?', 'Remind me which room it is.', 'Remind me whose turn it is at 5.', 'Remind me when the talk is.'])
    assert.equal(decideAction(said, o), null, said);
  for (const said of ['Remind me to call the plumber.', 'Remind me at 5 to ask what the plumber said.', 'Remind me tomorrow at 9 to find out who wrote it.', 'Remind me about the dentist tomorrow at 9.', 'Jarvis, remind me in 20 minutes to check how it went.']) assert.equal(decideAction(said, o)?.action, 'remind', said);
}

// ---- BROKEN M46 (the living table, step 1): "a note of caution" is a tone: no note is decided for it, so none is saved at once
{
  const o = { items: [], now: NOW, name: 'Jarvis' };
  for (const said of ['Make a note of caution sound friendlier.', 'Add a note of humour to the talk.', 'Add a note of sarcasm.', 'Write a note of thanks to Ana.', 'Make a note of warning louder.']) assert.notEqual(decideAction(said, o)?.action, 'note', said);
  for (const said of ['Make a note of the room number', 'Make a note of my new address: 12 Mill Lane.', 'Make a note of this: the seminar moved.', 'Make a note about the seminar: bring the HDMI adapter.', 'Make a note of Friday\'s room.', 'Note down thanks from Ana.', 'Jot down the room number']) assert.equal(decideAction(said, o)?.action, 'note', said);
}

console.log('checks tests passed');

// ---- Round 4, E4 (the owner, 2026-12-14): the three note actions, decided by code so they work on every route
{
  const { noteAsked } = await import('../checks.mjs');
  assert.deepEqual(noteAsked('Read me my note about the confocal booking.'), { what: 'readnote', note: 'confocal booking' });
  assert.deepEqual(noteAsked('What does my Lab meeting note say?'), { what: 'readnote', note: 'Lab meeting' });
  assert.deepEqual(noteAsked("In my Lab meeting note, change 'Bring the slides' to 'Bring the poster'."), { what: 'editnote', note: 'Lab meeting', find: 'Bring the slides', replace: 'Bring the poster' });
  assert.deepEqual(noteAsked('Link my Lab meeting note to the thesis chapter.'), { what: 'linknote', note: 'Lab meeting', to: 'thesis chapter' });
  // Nothing is decided for a search, a remark, or a sentence about anything but one note of his.
  for (const said of ['Search my notes for the seminar room.', 'What do my notes say about the antibody dilution?', 'My notes are a mess at the moment.', 'I took notes on the confocal booking yesterday.', 'Show me my to-dos.', 'Read me the Budget review note I never wrote', 'Change my note', 'Link my note']) {
    const r = noteAsked(said);
    assert.ok(r === null || r.what === 'readnote', `${said}: ${JSON.stringify(r)}`);
  }
  assert.equal(noteAsked('In my Lab meeting note, change the first line to something better.'), null, 'a change only where he quotes both pieces');
  assert.equal(noteAsked('Read me my to-do list.'), null);
  // BROKEN 45 and M17 (replies step 3): "add to my … note", with his own words for the title and the text
  for (const [said, note, text] of [
    ['Add to my Lab meeting note: the room moved to B2.', 'Lab meeting', 'the room moved to B2.'],
    ['Add to my Paper list note: the Halvorsen review.', 'Paper list', 'the Halvorsen review.'],
    ['Please add to the Lab meeting note that the room moved to B2.', 'Lab meeting', 'the room moved to B2.'],
    ['Jarvis, can you write in my Boiler note: read the manual, my brother read it.', 'Boiler', 'read the manual, my brother read it.'],
    ['Add to my Boiler note: see the other notes.', 'Boiler', 'see the other notes.'],
    ['Add to my note about the boiler: the valve was changed.', 'boiler', 'the valve was changed.'],
    ['Add the Halvorsen review to my Paper list note.', 'Paper list', 'the Halvorsen review'],
    ['Add a link to my thesis to the Boiler note, please.', 'Boiler', 'a link to my thesis'],
    ['Put new seals in my Boiler note.', 'Boiler', 'new seals'],
  ]) { const { loose, ...asked } = noteAsked(said, 'Jarvis') ?? {}; assert.deepEqual(asked, { what: 'addnote', note, text }, said); assert.equal(!!loose, !said.includes(':'), `${said}: with no colon, only a note that is there (lite.mjs)`); assert.equal(decideAction(said, { items: ITEMS, now: NOW, name: 'Jarvis' })?.tool, 'write_note', said); }
  for (const said of ['Add a to-do: finish the boiler note.', 'Add milk to my shopping list.', 'Add to my notes: the boiler.', 'Add something to my Boiler note.', 'Add a line to my Boiler note.', 'Add it to my Boiler note.', 'Add to my daily note: the boiler.', 'Add to today\'s note: the boiler.', 'Add to my note: the boiler.', 'Don\'t add to my Boiler note.', 'I want to add to my Boiler note.', 'She added to my Boiler note: thanks.', 'Add a to-do to my thesis project: finish the note.', 'Add to my Boiler note.', 'Make a note: add milk.'])
    assert.notEqual(noteAsked(said, 'Jarvis')?.what, 'addnote', said);
  for (const said of ['Put the ethics form on the calendar and add a note.', 'Add to the calendar a note that the room moved.', 'Put the slides on my list with a note.']) assert.equal(noteAsked(said), null, said);
  // entry 144 (the owner, 2026-12-27): "note for my <to-do>: <text>": a note under his own words for the to-do, always shown for a yes
  for (const [said, note, text] of [['Note for my thesis chapter: three sections.', 'Thesis chapter', 'three sections.'], ['Note for my budget review: ask about the slides.', 'Budget review', 'ask about the slides.'], ['Jarvis, note for my Grant Report draft: the budget review is due on Friday.', 'Grant Report draft', 'the budget review is due on Friday.'], ['Note for my thesis chapter: mark the budget review as urgent.', 'Thesis chapter', 'mark the budget review as urgent.']])
    { const d = decideAction(said, { items: ITEMS, now: NOW, name: 'Jarvis', blocked: () => true }); assert.deepEqual([d?.action, d?.tool, d?.note, d?.text, d?.yes], ['notefor', 'write_note', note, text, true], said); }
  assert.equal(decideAction('Note for my thesis chapter: three sections.', { items: [...ITEMS, { id: 't6', title: 'Thesis chapter 3' }], now: NOW })?.note, 'Thesis chapter', 'the words of two to-dos: the note has his words, so none is picked');
  for (const said of ['Note for my landlord: the tap leaks.', 'Note for my thesis: three sections.', 'Note for the thesis chapter three sections.', 'Note for my thesis chapter:', 'Note for my thesis chapter: something.', 'The note for my thesis chapter: three sections.', 'Don\'t note for my thesis chapter: three sections.', 'Note for my thesis chapter and my landlord: three sections.'])
    assert.notEqual(decideAction(said, { items: ITEMS, now: NOW, name: 'Jarvis' })?.action, 'notefor', said);
  // the text is his: a to-do's title and its words in it decide nothing
  for (const said of ['Add to my Lab meeting note: the budget review is due on Friday.', 'Add to my Lab meeting note: take the budget review off the calendar.', 'Add to my Lab meeting note: mark the budget review as urgent.']) assert.equal(decideAction(said, { items: ITEMS, now: NOW, blocked: () => true })?.action, 'addnote', said);
  assert.equal(changeQuestion({ tool: 'write_note', args: { title: 'Lab meeting', content: 'the room moved to B2.', append: true } }), 'Add to the note "Lab meeting": "the room moved to B2"?');
  assert.equal(changeQuestion({ tool: 'write_note', args: { title: 'Lab meeting', content: 'the room moved to B2.', append: true }, exists: true }), 'There is already a note called "Lab meeting". Add to it: "the room moved to B2"?');
}

// ---- BROKEN M86 (the owner, 2026-12-31): "don't let me forget to" counts as "remind me to"
{
  const o = { now: new Date(2026, 10, 25, 14, 5).getTime(), items: [{ id: 'b', title: 'Budget review' }] };
  for (const said of ['Don\'t let me forget to ring the florist tomorrow at nine.', 'Don’t let me forget to ring the florist tomorrow at nine.', 'dont let me forget to ring the florist tomorrow at nine', 'Do not let me forget to ring the florist tomorrow at nine, thanks.', 'Please don\'t let me forget to ring the florist at nine tomorrow.', 'Jarvis, don\'t let me forget to ring the florist tomorrow at nine.']) {
    const r = reminderByCode(said, { ...o, name: 'Jarvis' }); assert.deepEqual([r?.text, new Date(r?.due.ms).getDate(), new Date(r?.due.ms).getHours()], ['ring the florist', 26, 9], said); assert.equal(kindFor(said), 'reminder', said); assert.equal(asksLocalChange(said), true, said);
  }
  assert.equal(decideAction('Don\'t let me forget to drop the budget review at five.', o)?.action, 'remind', 'never the drop'); assert.equal(decideAction('Don\'t let me forget to mark the budget review as done.', o)?.action, 'remind');
  // not it: no "to", somebody else's, a rule, a list
  for (const said of ['Don\'t let me forget.', 'Don\'t let me forget the milk.', 'Don\'t let me forget what Anna said at nine.', 'She said don\'t let me forget to ring at nine.', 'Don\'t let her forget to ring at nine.', 'Did you let me forget to ring at nine?', 'Don\'t let me forget to-dos like that at nine.', 'Never let me forget to eat.']) assert.equal(decideAction(said, o), null, said);
}
console.log('"don\'t let me forget to" is "remind me to" (M86): passed');
