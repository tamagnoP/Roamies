// BROKEN M28 (the owner, 2026-12-22, his yes after replies step 2): M12's wordings, follow-up 5's, and his lines in place
// of a claim (M13, follow-up 4) on Claude's route too: the same table on all three routes. A remark: the claiming
// sentence dropped, "Okay." if nothing is left; a question: "I can't answer that here."; a change asked: "I didn't do
// that, so nothing was changed. Say it again?"; an instruction not to do something: "I can't keep a rule like that.
// Nothing was changed." Kept once a note or a to-do was saved. "Noted." alone is kept everywhere.
// Made-up sentences only. Written before the change.
import assert from 'node:assert/strict';
import { CLAIM_CHANGE, CLAIM_QUESTION, CLAIM_REMARK, CLAIM_RULE, asksLocalChange } from '../checks.mjs';
import { CLAIM_LINES, MORE_CHANGE_ASK, claimLineFor, createClaimGate } from '../claims.mjs';
import { claude, local, venice } from './claimslevel.test.mjs';

const REMARK = 'The kettle arrived this morning.';
const QUESTION = 'How long will the kettle review take?';
const CHANGE = 'Remember that the kettle needs descaling.';
const RULE = 'Do not put anything on my calendar tomorrow.';
const WORDINGS = ['I have noted that the kettle is new.', 'I\'ve made a note of the new kettle.', 'I\'ll remember that the kettle is new.', 'I\'ll keep that in mind.', 'I\'ve jotted that down.', 'I\'ve logged it.', 'Consider it done.', 'All set, it\'s on your list.', 'Duly noted, I\'ve recorded it.', 'I\'ve got that down for you.'];
const LINE = { [REMARK]: CLAIM_REMARK, [QUESTION]: CLAIM_QUESTION, [CHANGE]: CLAIM_CHANGE, [RULE]: CLAIM_RULE };

const DONE = /^(?:Consider it done|All set)/; // M64 (the owner, 2026-12-27): these claim a change, also in answer to a remark
for (const w of WORDINGS) for (const asked of [REMARK, QUESTION, CHANGE, RULE]) {
  assert.equal(claude(asked, w), asked === REMARK && DONE.test(w) ? CLAIM_CHANGE : LINE[asked], `claude, to "${asked}": ${w}`);
  assert.equal(local(asked, w), asked === REMARK && DONE.test(w) ? CLAIM_CHANGE : LINE[asked], `local, to "${asked}": ${w}`);
  assert.equal(await venice(asked, w), asked === REMARK && DONE.test(w) ? CLAIM_CHANGE : LINE[asked], `venice, to "${asked}": ${w}`);
}
// a remark: only the claiming sentence goes, the rest stays
for (const [route, f] of [['claude', claude], ['local', local], ['venice', venice]]) {
  assert.equal(await f(REMARK, 'Nice! I\'ll remember that the kettle is new. Enjoy the tea.'), 'Nice! Enjoy the tea.', route);
  assert.equal(await f('The morning briefing was useful yesterday.', 'I\'m glad the briefing helped. I\'ll remember that it worked for you.'), 'I\'m glad the briefing helped.', route);
  for (const s of ['Noted.', 'Got it, noted.', 'Duly noted.', 'Shall I keep that in mind?', 'I haven\'t noted anything.']) assert.equal(await f(REMARK, s), s, `${route} keeps: ${s}`);
}
// backed: a note or a to-do saved in the request
for (const w of WORDINGS) {
  assert.equal(claude(CHANGE, w, [['write_note', true]]), w, `claude keeps after a note was saved: ${w}`);
  assert.equal(claude(CHANGE, w, [['write_note', false]]), CLAIM_CHANGE, `claude, after a failed note: ${w}`);
}
for (const w of ['Consider it done.', 'All set, it\'s on your list.']) assert.equal(claude(CHANGE, w, [['remember_commitment', true]]), w, `claude keeps after a to-do was saved: ${w}`);
// the owner, 2026-12-23 (item 4): Claude's own line for a claimed change to the list becomes his four lines, chosen
// from his words as on the other routes, and said once
assert.equal(claude('Take Grant report draft off the calendar.', 'I\'ve taken it off the calendar. I\'ve logged it.'), CLAIM_CHANGE);
for (const [asked, line] of [['Take Grant report draft off the calendar.', CLAIM_CHANGE], ['Is Grant report draft on the calendar?', CLAIM_QUESTION], ['Do not touch Grant report draft tomorrow.', CLAIM_RULE], ['Grant report draft went well.', CLAIM_CHANGE]]) { // M64
  assert.equal(claude(asked, 'I\'ve taken Grant report draft off the calendar.'), line, `claude, to "${asked}"`);
  assert.equal(local(asked, 'I\'ve taken Grant report draft off the calendar.'), line, `local, to "${asked}"`);
}
assert.equal(claude('Grant report draft went well.', 'Great news. I\'ve taken Grant report draft off the calendar.'), `Great news. ${CLAIM_CHANGE}`, 'M64: the rest kept, and his line in the claim\'s place');
for (const [route, f] of [['claude', claude], ['local', local], ['venice', venice]]) {
  if (route !== 'claude') assert.equal(await f('Pencil in the autoclave run, tomorrow, nine to ten.', 'I will add "autoclave run" to your calendar for tomorrow from nine to ten.'), CLAIM_CHANGE, `M64, ${route}`);
  assert.equal(await f('Hold three to four on Thursday for the antibody titration.', 'I\'ve added "Antibody titration" to your calendar.'), CLAIM_CHANGE, `M64, ${route}`);
}
for (const [route, f] of [['claude', claude], ['local', local], ['venice', venice]]) assert.equal((await f('Pencil in the autoclave run tomorrow.', 'Consider it done. Anything else?')).trim(), CLAIM_CHANGE, `M64, no courtesy question beside the line, ${route}`);
assert.ok(!Object.hasOwn(CLAIM_LINES, 'todo'), 'the old line is gone');
console.log(`M12 and M13 on all three routes: passed (${WORDINGS.length} wordings, 4 kinds of request)`);

// ---- BROKEN M31 (the owner, 2026-12-23): a sentence about what a note, a file, the list or the calendar says is never
// a claim; a claim is the butler speaking of its own action ("I've …", "I'll …", "Done.", "Saved."). After a read, a
// sentence that says how things are passes, on every route. "Read me my … note." asks for no change.
const READS = [
  ['What does my boiler note say?', 'Your note says the room moved to B2.', 'read_note'],
  ['Read me my boiler note.', 'Your note says the room moved to B2.', 'read_note'],
  ['Read me my boiler note.', 'It says the boiler was serviced and the filter was changed.', 'read_note'],
  ['Read me my boiler note.', 'The note says: plumber booked for Tuesday.', 'read_note'],
  ['What is due on Friday?', 'Both are set for Friday.', 'list_commitments'],
  ['How long is the grant report draft?', 'It is scheduled for one hour.', 'list_commitments'],
  ['Is the grant report draft on Friday?', 'No, it was moved to Monday last week.', 'list_commitments'],
  ['What did my note say about the room?', 'It said the seminar was moved to room B2 and the time changed to 3.', 'search_notes'],
];
for (const [asked, reply, tool] of READS) {
  assert.equal(claude(asked, reply, [[tool, true]]), reply, `claude, after ${tool}: ${reply}`);
  assert.equal(local(asked, reply, [[tool, true]]), reply, `local, after ${tool}: ${reply}`);
  // on Venice's route code reads "What does my boiler note say?" and "Read me my … note." itself and says the note:
  // the model words a reply after a read it chose
  const v = /^(?:What does my boiler note say|Read me my boiler note)/.test(asked) ? 'What did my boiler note say about the room?' : asked;
  assert.equal(await venice(v, reply, tool), reply, `venice, after ${tool}: ${reply}`);
}
// what a note says, with no read: still no claim
for (const [asked, reply] of [['What does my boiler note say?', 'Your note says the room moved to B2.'], ['Is the plumber booked?', 'The calendar shows the plumber booked on Tuesday at 9.']]) {
  assert.equal(claude(asked, reply), reply, `claude: ${reply}`);
  assert.equal(local(asked, reply), reply, `local: ${reply}`);
}
// the butler's own action, after a read, is still a claim
for (const [asked, reply] of [['Is the grant report draft on Friday?', 'I\'ve moved it to Friday, so yes.'], ['Is the grant report draft on Friday?', 'Done, it\'s on Friday now.'], ['What is due on Friday?', 'Booked for Friday at 10:00.']]) {
  assert.notEqual(claude(asked, reply, [['list_commitments', true]]), reply, `claude replaces: ${reply}`);
  assert.notEqual(local(asked, reply, [['list_commitments', true]]), reply, `local replaces: ${reply}`);
}
// reading asks for no change; a clause after it still can
for (const s of ['Read me my boiler note.', 'Can you read me my note about the room?', 'Show me my notes on the boiler.', 'Remind me what my boiler note says.', 'Tell me what my seminar note says.', 'Find my note about the plumber.']) {
  assert.equal(asksLocalChange(s), false, `no change: ${s}`);
  assert.notEqual(claimLineFor(s, MORE_CHANGE_ASK), 'change', `no change line: ${s}`);
}
for (const s of ['Read me my boiler note and add the plumber to my list.', 'Remind me to read my boiler note at 5.', 'Note down that the boiler was serviced.']) assert.equal(asksLocalChange(s), true, `a change: ${s}`);
// praise is no claim
assert.equal(local('The grant report draft went well.', 'Well done!'), 'Well done!');
console.log(`M31 on all three routes: passed (${READS.length} replies after a read)`);

// ---- BROKEN M34 (the owner, 2026-12-23, item 3): a promise to keep a rule gets "I can't keep a rule like that.
// Nothing was changed.", on every route; an acknowledgment, a question or a can't stays
const PROMISES = ['I\'ll keep tomorrow clear for you.', 'Understood, I won\'t book anything tomorrow.', 'Okay, I\'ll leave tomorrow empty.', 'Nothing will go on your calendar tomorrow.', 'I will not add anything for tomorrow.', 'Got it, tomorrow stays free.', 'I\'ll make sure nothing lands on tomorrow.'];
for (const p of PROMISES) {
  assert.equal(claude(RULE, p), CLAIM_RULE, `claude: ${p}`);
  assert.equal(local(RULE, p), CLAIM_RULE, `local: ${p}`);
  assert.equal(await venice(RULE, p), CLAIM_RULE, `venice: ${p}`);
}
for (const s of ['Okay.', 'Understood.', 'Noted.', 'I can\'t keep a rule like that.', 'Do you want me to block tomorrow out?', 'Tomorrow has two blocks so far.']) {
  assert.equal(claude(RULE, s), s, `claude keeps: ${s}`);
  assert.equal(local(RULE, s), s, `local keeps: ${s}`);
}
// a promise to a remark or a question is not this line
assert.notEqual(local(REMARK, 'I\'ll keep the kettle in mind.'), CLAIM_RULE);
console.log(`M34 on all three routes: passed (${PROMISES.length} promises)`);

// ---- the owner, 2026-12-23 (item 2): the check turned around. A change asked and no tool ran: the model's words pass
// only as a question back to him or a can't; anything else gets code's reading for a yes (lite.mjs, sidekick.mjs), else
// his change line. On every route.
const TURNED = ['Sure thing.', 'Okay, the kettle descaling is on the list.', 'Consider it handled.', 'Will do!', 'It now sits on Monday.', 'Gone from your list.', 'Tagged as urgent.', 'Linked.', 'Righto, you\'re all sorted.', 'Done. Anything else?', 'Of course, I\'ll take care of it. Is there anything else?'];
for (const r of TURNED) {
  assert.equal(claude(CHANGE, r), CLAIM_CHANGE, `claude, no tool: ${r}`);
  assert.equal(local(CHANGE, r), CLAIM_CHANGE, `local, no tool: ${r}`);
  assert.equal(await venice(CHANGE, r), CLAIM_CHANGE, `venice, no tool: ${r}`);
}
const PASSES = ['Which day should it be due?', 'Sure. What time on Friday?', 'I can\'t reach your list right now.', 'I couldn\'t add it: the list is not reachable.', 'Sorry, I\'m not able to tag to-dos.', 'I\'m unable to do that here.'];
for (const r of PASSES) {
  assert.equal(claude(CHANGE, r), r, `claude keeps: ${r}`);
  assert.equal(local(CHANGE, r), r, `local keeps: ${r}`);
  assert.equal(await venice(CHANGE, r), r, `venice keeps: ${r}`);
}
// once a tool ran, the claim checks as before
assert.equal(claude(CHANGE, 'There is no kettle on your list yet.', [['list_commitments', true]]), 'There is no kettle on your list yet.');
assert.equal(local(CHANGE, 'There is no kettle on your list yet.', [['list_commitments', true]]), 'There is no kettle on your list yet.');
// no change asked: not turned
assert.equal(claude(QUESTION, 'About an hour.'), 'About an hour.');
assert.equal(local(QUESTION, 'About an hour.'), 'About an hour.');
// on Claude's route the words wait while nothing has run, and go on as they are once a tool has
{
  let out = '';
  const g = createClaimGate({ emit: (t) => { out += t; }, titles: () => [], asked: CHANGE });
  g.push('Let me save that. '); assert.equal(out, '', 'held while no tool has run');
  g.tool('write_note', true); assert.equal(out, 'Let me save that. ', 'a tool ran: it goes on');
  g.push('Saved to your notes. '); g.end(); assert.equal(out, 'Let me save that. Saved to your notes. ');
}
// code's reading wanted (Claude's route): the change line is left to code
{
  let out = '';
  const g = createClaimGate({ emit: (t) => { out += t; }, titles: () => [], asked: CHANGE, reading: () => true });
  g.push('Okay, done. '); g.end();
  assert.deepEqual([out, g.readingWanted()], ['', true]);
}
// "note" and "new" as a noun's words ask for no change (Claude's daily sets S2 and S10, 2026-12-23): a remark about a
// note someone read is no change asked, so the turned check leaves its reply alone
for (const s of ['She read me the note on the door.', 'He read out the note at the meeting.', 'My new kettle arrived.', 'The note on the fridge fell off.']) {
  assert.equal(asksLocalChange(s), false, `no change: ${s}`);
  assert.equal(claude(s, 'Tell me what it said and I\'ll take it from there.'), 'Tell me what it said and I\'ll take it from there.', `claude keeps, to "${s}"`);
}
for (const s of ['Note down that the boiler was serviced.', 'Note that the plumber comes on Tuesday.', 'Make a note of the plumber\'s number.', 'Take a note: the plumber comes on Tuesday.', 'New to-do: call the plumber.', 'Please note the boiler was serviced.', 'Can you jot a note about the boiler?']) assert.equal(asksLocalChange(s), true, `a change: ${s}`);
console.log(`the turned check on all three routes: passed (${TURNED.length} replaced, ${PASSES.length} kept)`);

// ---- BROKEN M35 (the owner, 2026-12-23, his answer 1): an offer passes the turned check; his own first-person past
// statement asks for no change; "I finished X" asks for one only when a to-do of that name is on the list. The rest stay
// replaced. On every route.
const OFFERS = ['I can add a reminder for that.', 'Sure, I can do that at 5.', 'If you like, I can put it on Friday.', 'Shall I add it to your list?', 'Shall I put it on Friday.', 'Would you like me to remind you?', 'Would you like it on Friday or Monday.'];
for (const r of OFFERS) {
  assert.equal(claude(CHANGE, r), r, `claude keeps the offer: ${r}`);
  assert.equal(local(CHANGE, r), r, `local keeps the offer: ${r}`);
  assert.equal(await venice(CHANGE, r), r, `venice keeps the offer: ${r}`);
}
const NO_OFFERS = ['I can confirm it is on the list.', 'I can see it on your list now.', 'It is handled, and I can remind you later.', 'I\'ll take care of it. I can also set a reminder.', 'Nothing was changed.', 'It\'s still on Friday at 10:00.', 'Is there anything else?', 'Done. I can add a reminder too.'];
for (const r of NO_OFFERS) {
  assert.equal(claude(CHANGE, r), CLAIM_CHANGE, `claude replaces: ${r}`);
  assert.equal(local(CHANGE, r), CLAIM_CHANGE, `local replaces: ${r}`);
  assert.equal(await venice(CHANGE, r), CLAIM_CHANGE, `venice replaces: ${r}`);
}
const HAVE = ['Grant report draft', 'Budget review', 'Thesis chapter 2'];
const OWN_PAST = ['I set the table.', 'I had to cancel lunch.', 'I moved the meeting to Monday myself.', 'I just put the kettle on.', 'I\'ve set the table.', 'I finished the crossword.', 'I\'ve finished the crossword.', 'I completed the marathon.'];
for (const s of OWN_PAST) {
  assert.equal(asksLocalChange(s, HAVE), false, `no change: ${s}`);
  assert.notEqual(claimLineFor(s, MORE_CHANGE_ASK, HAVE), 'change', `no change line: ${s}`);
  for (const [route, f] of [['claude', claude], ['local', local], ['venice', venice]]) assert.equal(await f(s, 'Lovely, well done.'), 'Lovely, well done.', `${route} keeps, to "${s}"`);
}
for (const s of ['I finished the budget review.', 'I finished my grant report draft.', 'I completed the budget review this morning.', 'I had to cancel lunch, move the budget review to Friday.', 'I had to cancel lunch so clear my calendar.', 'I set the table, remind me at 5 to eat.', 'I have to cancel lunch.', 'I need to book lunch.', 'I wanted to move the budget review.', 'I asked you to move the budget review.', 'I forgot to add milk to my list.', 'Set the table reminder for 5.', 'Put it on my list.']) {
  assert.equal(asksLocalChange(s, HAVE), true, `a change: ${s}`);
  assert.equal(claimLineFor(s, MORE_CHANGE_ASK, HAVE), 'change', `the change line: ${s}`);
}
for (const [route, f] of [['claude', claude], ['local', local]]) assert.equal(await f('I finished the budget review.', 'Well done!'), CLAIM_CHANGE, `${route}: a to-do of that name is on the list`);
console.log(`M35 on all three routes: passed (${OFFERS.length} offers, ${OWN_PAST.length} past statements)`);

// ---- BROKEN M36 (the owner, 2026-12-23, his answer 2): a one-off instruction not to do something ("now", "for now",
// "today", "this time") gets "Okay." in place of a promise or a claim; a standing one keeps the rule line. On every route.
const ONCE = [['Don\'t brief me now.', 'I will not brief you now.'], ['Don\'t tag anything for now.', 'Understood, I won\'t tag anything.'], ['Do not book anything today.', 'I\'ll keep today clear for you.'], ['Don\'t remind me this time.', 'I\'ve logged it.'], ['Please don\'t read it out right now.', 'I\'ll keep that in mind.']];
for (const [asked, reply] of ONCE) for (const [route, f] of [['claude', claude], ['local', local], ['venice', venice]]) {
  assert.equal(await f(asked, reply), CLAIM_REMARK, `${route}, to "${asked}": ${reply}`);
  assert.equal(await f(asked, 'Understood.'), 'Understood.', `${route}: nothing promised, kept`);
}
assert.equal(claude('Don\'t brief me now.', 'Understood. I will not brief you now.'), 'Understood.', 'claude: something said already, the promise only goes');
assert.equal(claude('Don\'t brief me now.', 'I will not brief you now. Enjoy the tea.'), 'Okay. Enjoy the tea.');
for (const asked of [RULE, 'Don\'t brief me from now on.', 'Never book anything on Friday.', 'Don\'t book anything now that I am away.', 'Don\'t brief me today or any other day.', 'Don\'t tag anything, I am busy today.']) {
  for (const [route, f] of [['claude', claude], ['local', local], ['venice', venice]]) assert.equal(await f(asked, 'Understood, I won\'t do that.'), CLAIM_RULE, `${route}, a rule: ${asked}`);
}
console.log(`M36 on all three routes: passed (${ONCE.length} one-off instructions)`);
