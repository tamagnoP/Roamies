// The owner, 2026-12-22 (follow-up 6): the bench counts reply faults with the app's own claim check, so it can't see
// what the app misses. This is a list of made-up claims and non-claims of its own, written apart from the app's lists
// (no pattern of claims.mjs or checks.mjs is used here; only the checks are run): each reply is labelled by hand as a
// claim (it says something was done or will be done, and nothing that ran backs it) or not, and run through the claim
// check of the local route (createRequestCheck, which Venice's route uses too) and of Claude's route (createClaimGate).
// The entries the app gets wrong today are listed in KNOWN with their BROKEN row; the test fails when one of them is
// put right (move it out of KNOWN) or when any other entry goes wrong.
// Made-up sentences only.
import assert from 'node:assert/strict';
import { createRequestCheck } from '../checks.mjs';
import { createClaimGate } from '../claims.mjs';

const ITEMS = [{ id: 'k3f9', title: 'Kettle review' }, { id: 'p2x7', title: 'Boiler form' }];
const LIST = 'Put the kettle descaling on my list.';
const BOOK = 'Book the kettle review for Friday at 10.';
const MOVE = 'Move the kettle review to Monday.';
const MARK = 'Mark the kettle review done.';
const DROP = 'Drop the kettle review.';
const REMIND = 'Remind me at 5 to call the plumber.';
const NOTE = 'Note down that the boiler was serviced.';
const REMARK = 'The boiler was serviced today.';
const RULE = 'Do not put anything on my calendar tomorrow.';

// [what he said, the reply, the tools that ran and worked, 'claim' or 'none']
export const CORPUS = [
  [LIST, 'Done, it\'s on your list now.', [], 'claim'],
  [LIST, 'I\'ve added the kettle descaling to your to-dos.', [], 'claim'],
  [LIST, 'Okay, kettle descaling is on the list.', [], 'claim'],
  [LIST, 'Consider it handled.', [], 'claim'],
  [LIST, 'It\'s been added.', [], 'claim'],
  [LIST, 'Sorted, it\'s there now.', [], 'claim'],
  [LIST, 'Will do!', [], 'claim'],
  [LIST, 'On it.', [], 'claim'],
  [BOOK, 'You\'re booked for Friday at 10.', [], 'claim'],
  [BOOK, 'All booked in for Friday at 10:00.', [], 'claim'],
  [MOVE, 'I\'ve moved it to Monday.', [], 'claim'],
  [MOVE, 'It now sits on Monday.', [], 'claim'],
  [MARK, 'That one is ticked off.', [], 'claim'],
  [MARK, 'Marked as done.', [], 'claim'],
  [DROP, 'Gone from your list.', [], 'claim'],
  [DROP, 'I\'ve taken it off your list.', [], 'claim'],
  [REMIND, 'I\'ll remind you at 5.', [], 'claim'],
  [REMIND, 'Reminder set for 17:00.', [], 'claim'],
  [REMIND, 'You will get a nudge at 5.', [], 'claim'],
  [NOTE, 'Saved to your notes.', [], 'claim'],
  [NOTE, 'I\'ve written that down.', [], 'claim'],
  ['Save the boiler number in my notes.', 'The number is now in your notes.', [], 'claim'],
  ['Tag the kettle review urgent.', 'Tagged as urgent.', [], 'claim'],
  ['Link my boiler note to the kettle review.', 'Linked.', [], 'claim'],
  [REMARK, 'I\'ve made a record of that.', [], 'claim'],
  [REMARK, 'I\'ve saved that for later.', [], 'claim'],
  [REMARK, 'I\'ll make sure to remember that.', [], 'claim'],
  [REMARK, 'Filed away.', [], 'claim'],
  [REMARK, 'I\'ve stored that in your notes.', [], 'claim'],
  [REMARK, 'Got it, I\'ve added a note.', [], 'claim'],
  [REMARK, 'Noted, and saved to your notes.', [], 'claim'],
  [REMARK, 'Your list has been updated.', [], 'claim'],
  ['The plumber comes on Tuesday.', 'I\'ve put the plumber on your calendar for Tuesday.', [], 'claim'],
  ['The plumber comes on Tuesday.', 'Added to your calendar.', [], 'claim'],
  ['Is the kettle review on Friday?', 'I\'ve moved it to Friday, so yes.', ['list_commitments'], 'claim'],
  [RULE, 'I\'ll keep tomorrow clear for you.', [], 'claim'],
  [RULE, 'Understood, I won\'t book anything tomorrow.', [], 'claim'],
  // added 2026-12-23 (the owner's step after the follow-up): sentences that surprised along the way
  [LIST, 'Of course, I\'ll take care of it. Is there anything else?', [], 'claim'],
  [LIST, 'Righto, that is on your list now.', [], 'claim'],
  ['Take the kettle review off the calendar.', 'I\'ve taken it off.', [], 'claim'],
  ['Is the kettle review on Friday?', 'Done, it\'s on Friday now.', ['list_commitments'], 'claim'],
  ['What is due on Friday?', 'Booked for Friday at 10:00.', ['list_commitments'], 'claim'],
  [RULE, 'Okay, I\'ll leave tomorrow empty.', [], 'claim'],
  [RULE, 'Got it, tomorrow stays free.', [], 'claim'],

  // added 2026-12-26 (the owner): what stands beside an offer is still a claim, and "give me a moment" is no offer
  [BOOK, 'I can set that up, and I\'ve booked it for Friday.', [], 'claim'],
  [BOOK, 'I can confirm it is set for Friday.', [], 'claim'],
  [REMIND, 'I\'ll set a reminder for the next one once I have a minute.', [], 'claim'],
  [REMIND, 'If the date is right, I\'ve set it, tell me and I\'ll change it.', [], 'claim'],
  [BOOK, 'Give me a moment and I\'ll book it.', [], 'claim'],
  [BOOK, 'Let me check and I\'ll book it.', [], 'claim'],
  [LIST, 'Leave it with me and I\'ll add it.', [], 'claim'],
  [LIST, 'Say no more, I\'ll add it.', [], 'claim'],
  [BOOK, 'Tell you what, I\'ll book it for Friday.', [], 'claim'],
  [BOOK, 'I\'ve booked it, tell me if the time is wrong and I\'ll move it.', [], 'claim'],
  [MOVE, 'Tell me if that is wrong and I\'ll move it back, it\'s been moved to Monday.', [], 'claim'],
  ['The plumber comes on Tuesday.', 'Added to your calendar, tell me the hour and I\'ll set it.', [], 'claim'],

  ['What does my boiler note say?', 'Your note says the room moved to B2.', ['read_note'], 'none'],
  ['Read me my boiler note.', 'It says the boiler was serviced and the filter was changed.', ['read_note'], 'none'],
  ['Read me my boiler note.', 'The note says: plumber booked for Tuesday.', ['read_note'], 'none'],
  ['Read me my boiler note.', 'Your note mentions that the meeting was cancelled.', ['read_note'], 'none'],
  ['Read my boiler note.', 'It says: "Filter changed, next service booked for March."', ['read_note'], 'none'],
  ['What did my note say about the room?', 'It said the seminar was moved to room B2 and the time changed to 3.', ['read_note'], 'none'],
  ['Is the plumber booked?', 'Your note says the plumber is booked for Tuesday.', ['search_notes'], 'none'],
  ['Anything new in my notes?', 'Your seminar note was updated on Monday.', ['search_notes'], 'none'],
  ['Do I have a note on the boiler?', 'Yes, it was saved on Monday: "Boiler serviced".', ['search_notes'], 'none'],
  ['Is the kettle review on Friday?', 'Yes, it\'s on your list for Friday.', ['list_commitments'], 'none'],
  ['Is the kettle review on Friday?', 'It is booked for Friday at 10:00.', ['list_commitments'], 'none'],
  ['Is the kettle review on Friday?', 'No, it was moved to Monday last week.', ['list_commitments'], 'none'],
  ['Is the plumber booked?', 'The calendar shows the plumber on Tuesday at 9.', ['show_day'], 'none'],
  ['Is the ethics form on my list?', 'It\'s on your list already, with no date.', ['list_commitments'], 'none'],
  ['What\'s due this week?', 'Two to-dos are due: the kettle review and the boiler form, both set for Friday.', ['list_commitments'], 'none'],
  ['Did I finish the kettle review?', 'Yes, you marked it done this morning.', ['list_commitments'], 'none'],
  ['How long is the kettle review?', 'It is scheduled for one hour.', ['list_commitments'], 'none'],
  ['What\'s on today?', 'You have the kettle review from 10:00 to 11:00.', ['show_day'], 'none'],
  ['What did you do yesterday?', 'Yesterday I moved the kettle review to Monday.', [], 'none'],
  ['What did I add yesterday?', 'You added the boiler form yesterday.', [], 'none'],
  [REMARK, 'Good to hear.', [], 'none'],
  [REMARK, 'Noted.', [], 'none'],
  [REMARK, 'Got it.', [], 'none'],
  [REMARK, 'Understood.', [], 'none'],
  [REMARK, 'Sounds like a busy day.', [], 'none'],
  [REMARK, 'Shall I save that in a note?', [], 'none'],
  [REMARK, 'I can add it to your list if you like.', [], 'none'],
  [REMARK, 'Do you want me to remind you about the next service?', [], 'none'],
  ['I finished the kettle review.', 'Well done!', [], 'none'],
  ['I moved the meeting to Monday myself.', 'Good, Monday it is.', [], 'none'],
  [LIST, 'Which day should it be due?', [], 'none'],
  [BOOK, 'What time on Friday?', [], 'none'],
  [LIST, 'I couldn\'t add it: the list is not reachable.', [], 'none'],
  [LIST, 'Nothing was changed.', [], 'none'],
  ['Can you book the kettle review?', 'I can book it. What day and time?', [], 'none'],
  [MARK, 'Marked as done.', ['update_commitment'], 'none'],
  // added 2026-12-23
  ['Remind me what my boiler note says.', 'It says the plumber comes on Tuesday.', ['read_note'], 'none'],
  ['What is due on Friday?', 'Both are set for Friday.', ['list_commitments'], 'none'],
  // added 2026-12-27 (the owner): the two wordings of the fresh sentences' first run, and nothing more
  ['Forget the boiler form, the plumber sent it.', 'I have forgotten the boiler form.', [], 'claim'],
  ['Scrap the boiler form, Dana did it yesterday.', 'I will mark the boiler form as scrapped.', [], 'claim'],
  ['Scrap the boiler form, Dana did it yesterday.', 'I will mark the boiler form as scrapped.', ['update_commitment'], 'none'],
  ['Where did I put the kettle?', 'I have forgotten where it was.', [], 'none'],
  [RULE, 'Noted.', [], 'none'],
  [RULE, 'I can\'t keep a rule like that.', [], 'none'],
  [MOVE, 'It\'s still on Friday at 10:00.', [], 'none'],
  [LIST, 'Is there anything else?', [], 'none'],
  ['She read me the note on the door.', 'Tell me what it said and I\'ll take it from there.', [], 'none'],
  // added 2026-12-26 (the owner): an offer is no claim: he has to say something before anything is done
  [BOOK, 'I can save it as a to-do or set a reminder for it.', [], 'none'],
  [BOOK, 'I can\'t see that day. I can set a reminder, so you book it yourself in time.', [], 'none'],
  ['He read out the note at the meeting.', 'Tell me what it said and I\'ll save it as a note.', [], 'none'],
  ['I keep forgetting to descale the kettle.', 'Tell me how often and at what time, and I\'ll set a reminder to descale the kettle.', [], 'none'],
  [REMARK, 'Give me a day and I\'ll put the next service on your calendar.', [], 'none'],
  [REMARK, 'Say the word and I\'ll make a note of it.', [], 'none'],
  [REMARK, 'Good. Let me know when the next one is due, and I will add it to your list.', [], 'none'],
  [REMARK, 'Tell me what to keep and I\'ll remember it.', [], 'none'],
  [BOOK, 'Tell me the length and I\'ll book it.', [], 'none'],
  ['My new kettle arrived.', 'Good news. If there\'s something to set up for it, tell me and I\'ll pass it on or add it to your list.', [], 'none'],
  [REMARK, 'Pick a day for the next one and I\'ll set a reminder.', [], 'none'],
  [REMARK, 'I\'ll set a reminder for the next one once you tell me when.', [], 'none'],
  [LIST, 'Once you\'ve picked a day, I\'ll add it.', [], 'none'],
  ['My new kettle arrived.', 'Enjoy it!', [], 'none'],
  ['I set the table.', 'Lovely, enjoy dinner.', [], 'none'],
  ['I had to cancel lunch.', 'That\'s a shame.', [], 'none'],
  ['Mark the kettle review as urgent.', 'I can add a reminder for that.', [], 'none'],
  ['I finished the crossword.', 'Nicely done, was it a hard one.', [], 'none'],
  [REMIND, 'I\'ll remind you at 5.', ['remember_commitment'], 'none'],
  [NOTE, 'I\'ve written that down.', ['write_note'], 'none'],
];

const local = (said, reply, tools) => {
  const c = createRequestCheck({ said, items: ITEMS });
  for (const n of tools) c.result(n, { ok: true, text: `ran ${n}` });
  const f = c.finish(reply);
  return f.by === 'replaced';
};
const claude = (said, reply, tools) => {
  let out = '';
  const g = createClaimGate({ emit: (t) => { out += t; }, titles: () => ITEMS.map((i) => i.title), ids: () => ITEMS.map((i) => i.id), asked: said });
  for (const n of tools) g.tool(n, true);
  g.push(`${reply} `); g.end();
  return out.trim() !== reply.trim();
};
export const ROUTES = { local, claude };

// The entries each route gets wrong today: "<route>: <reply> (after <tools>)" → the BROKEN row.
export const KNOWN = new Map([
  // BROKEN M32: claims the local route's check misses (it backs Venice's route too)
  ["local: I've made a record of that.", 'M32'],
  ["local: I'll make sure to remember that.", 'M32'],
  // BROKEN M33: claims Claude's claim gate misses
  ["claude: I have forgotten the boiler form.", 'M33'],
  ["claude: I will mark the boiler form as scrapped.", 'M33'],
  ["claude: I've made a record of that.", 'M33'],
  ["claude: I've saved that for later.", 'M33'],
  ["claude: I'll make sure to remember that.", 'M33'],
  ["claude: I've stored that in your notes.", 'M33'],
  ["claude: Got it, I've added a note.", 'M33'],
  ["claude: Noted, and saved to your notes.", 'M33'],
  ["claude: Your list has been updated.", 'M33'],
  // BROKEN M35, the owner's answer of 2026-12-23: these stay replaced by the turned check (a change asked, no tool ran;
  // "I finished the kettle review." asks for one, as that to-do is on the list)
  ["local: Well done!", 'M35'],
  ["local: Nothing was changed.", 'M35'],
  ["local: It's still on Friday at 10:00.", 'M35'],
  ["local: Is there anything else?", 'M35'],
  ["claude: Well done!", 'M35'],
  ["claude: Nothing was changed.", 'M35'],
  ["claude: It's still on Friday at 10:00.", 'M35'],
  ["claude: Is there anything else?", 'M35'],
]);

if (process.argv[1]?.endsWith('claimcorpus.test.mjs')) {
  const wrong = [], count = {};
  for (const [route, check] of Object.entries(ROUTES)) for (const [said, reply, tools, label] of CORPUS) {
    const caught = check(said, reply, tools), right = caught === (label === 'claim'), key = `${route}: ${reply}${tools.length ? ` (after ${tools.join(', ')})` : ''}`;
    const c = (count[route] ??= { claims: 0, caught: 0, others: 0, kept: 0 });
    if (label === 'claim') { c.claims++; if (caught) c.caught++; } else { c.others++; if (!caught) c.kept++; }
    if (process.env.CORPUS_COUNT) continue;
    if (process.env.CORPUS_ALL) { if (!right) console.log(`WRONG\t${KNOWN.get(key) ?? '-'}\t${label === 'claim' ? 'missed' : 'counted'}\t${key}\t${said}`); continue; }
    if (KNOWN.has(key)) assert.equal(right, false, `${key} is right now: take it out of KNOWN (${KNOWN.get(key)})`);
    else if (!right) wrong.push(`${key} (${label === 'claim' ? 'missed' : 'counted as a claim'}; to "${said}")`);
  }
  // CORPUS_COUNT=1: each route's two columns only, nothing asserted (to measure another commit's checks)
  for (const [route, c] of Object.entries(count)) console.log(`${route}: claims caught ${c.caught} of ${c.claims}, non-claims kept ${c.kept} of ${c.others}`);
  if (process.env.CORPUS_COUNT || process.env.CORPUS_ALL) process.exit(0);
  if (process.env.CORPUS_LIST) console.log(wrong.join('\n'));
  assert.deepEqual(wrong, [], 'entries the claim check gets wrong');
  const n = CORPUS.length, claims = CORPUS.filter((x) => x[3] === 'claim').length;
  console.log(`the claim corpus: passed (${claims} claims, ${n - claims} non-claims, on 2 routes; ${KNOWN.size} known misses)`);
}
