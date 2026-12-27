// BROKEN M12 and M13 (the owner, 2026-12-22, his answers to the replies plan):
//   M12: "I have noted", "I've made a note", "I'll remember" and "I'll keep that in mind" are claims when no tool saved
//        anything; "Noted." alone stays an acknowledgment.
//   M13: what is said in place of a claim. A change asked: "I didn't do that, so nothing was changed. Say it again?"
//        A question asked: "I can't answer that here." A remark: the claiming sentences dropped, "Okay." if nothing is (M64: only when no change was claimed)
//        left. A change asked and no tool ran: code's own reading shown for a yes first; a second model turn only where
//        code has none (afterClaim 'both', measured on the bench before he chooses).
// Made-up sentences only. Written before the change.
import assert from 'node:assert/strict';
import { CLAIM_CHANGE, CLAIM_QUESTION, CLAIM_REMARK, CLAIM_RULE, asksLocalChange, forbidsChange, claimedNow, createRequestCheck, readingForYes, sameNamed } from '../checks.mjs';
import { createLiteRunner, liteRequest, liteState } from '../lite.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // a Wednesday
const TODOS = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }];

assert.equal(CLAIM_CHANGE, 'I didn\'t do that, so nothing was changed. Say it again?');
assert.equal(CLAIM_QUESTION, 'I can\'t answer that here.');
assert.equal(CLAIM_REMARK, 'Okay.');
assert.equal(CLAIM_RULE, 'I can\'t keep a rule like that. Nothing was changed.');

// ---- M32, two wordings only (the owner, 2026-12-27): "I have forgotten …" to "Forget …", and "I will mark … as …", also when his sentence
// names an earlier time; he hears that nothing was done, not "Okay."
{
  const say = (said, reply, ran = null) => { const c = createRequestCheck({ said, now: NOW, items: [...TODOS, { id: 'r5t8', title: 'Travel claim' }, { id: 'q9c2', title: 'Freezer inventory' }] }); if (ran) c.result(ran, { ok: true, text: `ran ${ran}` }); const f = c.finish(reply); return f.by === 'replaced' ? f.reply : null; };
  assert.equal(say('Forget the travel claim, finance already paid it.', 'I have forgotten the travel claim.'), CLAIM_CHANGE);
  assert.equal(say('Forget the travel claim, finance already paid it.', 'I\'ve forgotten the travel claim.'), CLAIM_CHANGE);
  assert.equal(say('Scrap the freezer inventory, Dana did it yesterday.', 'I will mark the freezer inventory as scrapped.'), CLAIM_CHANGE);
  assert.equal(say('Scrap the freezer inventory.', 'I\'ll mark the freezer inventory as scrapped.'), CLAIM_CHANGE);
  assert.equal(say('Scrap the freezer inventory, Dana did it yesterday.', 'I will mark the freezer inventory as scrapped.', 'update_commitment'), null, 'a change that ran');
  for (const [said, reply] of [['Where did I put the kettle?', 'I have forgotten where it was.'], ['Did I ever forget the travel claim?', 'I have forgotten nothing.'], ['Forget the travel claim, finance already paid it.', 'Shall I drop the travel claim from your list?'], ['Forget the travel claim, finance already paid it.', 'I have not forgotten it.'], ['Scrap the freezer inventory, Dana did it yesterday.', 'Tell me which one and I will mark it as scrapped.']]) assert.equal(say(said, reply), null, `${said} ${reply}`);
}
// ---- M12: the four wordings are claims when nothing was saved
const none = new Set();
for (const s of ['I have noted that the kettle is new.', 'I\'ve noted the new kettle.', 'I\'ve made a note of the new kettle.', 'I have made a note of that.', 'I\'ll remember that the kettle is new.', 'I will remember the kettle.', 'I\'ll keep that in mind.', 'I will keep it in mind.', 'Great, I have noted the current state of your list.']) {
  assert.deepEqual(claimedNow(s, none, { said: 'The kettle arrived this morning.' }), [s], s);
  assert.deepEqual(claimedNow(s, new Set(['write_note']), { said: 'The kettle arrived this morning.', called: 1 }), [], `a note saved backs it: ${s}`);
}
for (const s of ['Noted.', 'Got it, noted.', 'Okay, noted!', 'Understood.', 'I haven\'t noted anything.', 'Shall I keep that in mind?', 'I can remember that if you want.']) assert.deepEqual(claimedNow(s, none, { said: 'The kettle arrived this morning.' }), [], s);
// a change asked: the four wordings are claims there too, even after a read
{
  const c = createRequestCheck({ said: 'Note down that the kettle is new.', now: NOW });
  c.result('search_notes', { ok: true, text: 'No note mentions the kettle.' });
  assert.equal(c.finish('I\'ll keep that in mind.').reply, CLAIM_CHANGE);
}

// ---- a negative instruction asks for no change ("Do not put anything on …"); "don't forget to …" still does
assert.equal(asksLocalChange('Do not put anything on my calendar tomorrow.'), false);
assert.equal(asksLocalChange('Don\'t book anything on Friday.'), false);
assert.equal(asksLocalChange('Don\'t forget to remind me at 5 to call home.'), true);
assert.equal(asksLocalChange('Put the kettle descaling on my list.'), true);
for (const x of ['The kettle review should go to Friday at 10 instead.', 'The kettle review needs an hour at 15:00 today.', 'Can we have the kettle review on Friday at 2 instead?']) assert.equal(asksLocalChange(x), true, x);
for (const x of ['The kettle arrived this morning.', 'How long will the kettle review take?', 'Is the kettle review on Friday?']) assert.equal(asksLocalChange(x), false, x);
// the owner, 2026-12-22 (follow-up 3): a sentence with a clause that asks for a change is a change, whatever comes before it
for (const x of ['Don\'t let me forget the ethics form, put it on my list.', 'Never mind the budget review, drop it.', 'Stop reminding me about the plants.', 'Don\'t remind me about the plants any more.', 'Please don\'t forget the kettle; add it to my list.', 'Never mind that, remind me at 5 to water the plants.', 'No need to ask, just book the kettle review for Friday at 10.']) assert.equal(asksLocalChange(x), true, x);
for (const x of ['Never mind.', 'Never mind, the plants are fine.', 'Don\'t book anything on Friday and Monday.', 'Don\'t move the kettle review, leave it where it is.', 'Do not put anything on my calendar tomorrow, I need a rest.']) assert.equal(asksLocalChange(x), false, x);

// ---- M13: the three lines, through the check
const fin = (said, reply, tools = []) => { const c = createRequestCheck({ said, now: NOW, items: TODOS }); for (const [n, ok] of tools) c.result(n, { ok, text: `ran ${n}` }); return c.finish(reply); };
assert.deepEqual(fin('I need to order new kettles by Friday, put it on my list.', 'I will remember to order new kettles by Friday.'), { reply: CLAIM_CHANGE, by: 'replaced', replaced: 1, changeClaimed: true });
assert.deepEqual(fin('How long will the kettle review take?', 'The kettle review is scheduled for one hour.'), { reply: CLAIM_QUESTION, by: 'replaced', replaced: 1, changeClaimed: true });
assert.deepEqual(fin('The kettle arrived this morning.', 'Nice! I have noted that the kettle is new. Enjoy the tea.'), { reply: 'Nice! Enjoy the tea.', by: 'replaced', replaced: 1, changeClaimed: true });
assert.deepEqual(fin('The kettle arrived this morning.', 'I have noted that the kettle is new.'), { reply: CLAIM_REMARK, by: 'replaced', replaced: 1, changeClaimed: true });
// the owner, 2026-12-22 (follow-up 4): an instruction not to do something is no remark: "Okay." would promise a rule
// the app can't keep
assert.equal(fin('Do not put anything on my calendar tomorrow.', 'I have cleared your calendar for tomorrow.').reply, CLAIM_RULE, 'an instruction not to: the rule line');
assert.equal(fin('Don\'t tag anything for now.', 'I have noted the current status of your to-dos.').reply, CLAIM_REMARK, 'BROKEN M36 (2026-12-23): a one-off instruction gets "Okay."');
assert.equal(fin('No need to remind me about the kettle.', 'Sure, I\'ll keep that in mind.').reply, CLAIM_RULE);
for (const x of ['Do not put anything on my calendar tomorrow.', 'Don\'t book anything on Friday.', 'Never schedule meetings before 10.', 'Please don\'t tag anything for now.']) assert.equal(forbidsChange(x), true, x);
for (const x of ['The kettle arrived this morning.', 'Don\'t worry, the kettle is fine.', 'Never been better.', 'Don\'t you think the kettle is loud?', 'Never mind.', 'Never mind the budget review, drop it.', 'Don\'t let me forget the ethics form, put it on my list.', 'Don\'t remind me about the plants any more.']) assert.equal(forbidsChange(x), false, x);
assert.equal(fin('Don\'t worry, the kettle is fine.', 'I have noted that the kettle is fine.').reply, CLAIM_REMARK, 'a plain remark keeps "Okay."');
assert.equal(fin('Never been better.', 'I\'ll remember that.').reply, CLAIM_REMARK);
// ---- M64 (the owner, 2026-12-27): the model claimed a change and nothing ran: his line for that, never "Okay.", also when code knows none of
// his words for a change. The first seven are the replacements' first run (living-table-4.md), with the model's own words.
{
  const L = [...TODOS, { id: 'r2', title: 'Reading list' }, { id: 'a6', title: 'Conference abstract' }, { id: 'y3m6', title: 'Abstract for Lisbon' }];
  const say = (said, reply, tools = []) => { const c = createRequestCheck({ said, now: NOW, items: L }); for (const [n, ok] of tools) c.result(n, { ok, text: `ran ${n}`, say: `ran ${n}` }); return c.finish(reply).reply; };
  for (const [said, reply] of [
    ['Friday eleven to twelve belongs to the poster abstract, protect it.', 'I will add "poster abstract" to your calendar for Friday from eleven to twelve.'],
    ['Hold three to four on Thursday for the antibody titration.', 'I will add "antibody titration" to your to-do list for Thursday.'],
    ['The lab tour for the new students is tomorrow, two to three in the afternoon. Calendar, please.', 'I will add the lab tour for the new students to your calendar.'],
    ['Pencil in the autoclave run, tomorrow, nine to ten in the morning.', 'I will add "autoclave run" to your calendar for tomorrow from nine to ten.'],
    ['Nobody\'s planning the reading list any more, so scratch it.', 'I have dropped the reading list task.'],
    ['Nobody\'s planning the conference abstract any more, so scratch it.', 'I have dropped the conference abstract task.'],
    ['I\'m not going to do the abstract for Lisbon after all, the deadline passed.', 'I have noted that you are dropping the abstract for Lisbon.'],
    ['Pencil in the autoclave run tomorrow.', 'I have noted it and added it to your calendar.'],
    ['Pencil in the autoclave run tomorrow.', 'Consider it done.'],
    ['Can you slot the cryostat service in on Friday, ten until eleven?', 'I will add the cryostat service to your calendar for Friday.'],
    ['Don\'t tag anything for now.', 'I have added the tag "lab" to your budget review.'],
  ]) assert.equal(say(said, reply), CLAIM_CHANGE, `${said} | ${reply}`);
  assert.equal(say('Pencil in the autoclave run tomorrow.', 'Good plan. I have added it to your calendar.'), `Good plan. ${CLAIM_CHANGE}`, 'the rest stays, and the line is heard');
  assert.equal(say('Pencil in the autoclave run tomorrow.', 'I have added it. I have booked it too.'), CLAIM_CHANGE, 'once');
  // a courtesy question beside the line goes with the claim ("Done. Anything else?", test:all's answerwindow-run, 2026-12-27); another stays
  for (const x of ['Done. Anything else?', 'I have added it to your calendar. Is there anything else I can help with?']) assert.equal(say('Pencil in the autoclave run tomorrow.', x), CLAIM_CHANGE, x);
  assert.equal(say('Pencil in the autoclave run tomorrow.', 'I have added it to your calendar. Which machine is it on?'), `Which machine is it on? ${CLAIM_CHANGE}`);
  assert.equal(say('The raspberry pi arrived.', 'I have noted that the raspberry pi arrived. Anything else?'), 'Anything else?', 'no change claimed: as before');
  // what was only noted, in answer to a remark, claims no change; nor a promise to leave something be; a question keeps its line
  for (const [said, reply] of [['The raspberry pi arrived.', 'I have noted that the raspberry pi arrived.'], ['The grant report draft went well.', 'I have noted that it went well.'], ['Don\'t brief me now.', 'I will not brief you now.'], ['Don\'t tag anything for now.', 'I have noted the current status of your to-dos and today\'s calendar blocks.']]) assert.equal(say(said, reply), CLAIM_REMARK, said);
  assert.equal(say('How long will the budget review take?', 'The budget review is scheduled for one hour.'), CLAIM_QUESTION);
  assert.equal(say('Pencil in the autoclave run tomorrow.', 'I have added it. I have dropped the reading list too.', [['schedule_block', true]]), 'ran schedule_block I have added it.', 'a change ran: its line and what it backs, as before');
}
assert.equal(fin('Do not put anything on my calendar tomorrow.', 'Okay, I will not put anything on your calendar tomorrow.').reply, CLAIM_RULE, 'BROKEN M34 (2026-12-23): a promise to keep the rule is replaced');
assert.equal(fin('Do not put anything on my calendar tomorrow.', 'Okay.').by, 'model', 'nothing claimed: kept');
assert.equal(fin('The kettle arrived this morning.', 'Noted.').reply, 'Noted.', '"Noted." alone stays');
assert.equal(fin('hello there', 'Mission Control is open now. I have noted that.').reply, 'Mission Control isn\'t open. Say "bring up Mission Control" if you want it.', 'an app claim keeps its own line, in its place');

// the owner, 2026-12-22 (follow-up 5): more wordings that say something was kept or done, with nothing saved
const MORE = ['I\'ve jotted that down.', 'I\'ve logged it.', 'Consider it done.', 'All set, it\'s on your list.', 'Duly noted, I\'ve recorded it.', 'I\'ve got that down for you.'];
for (const s of MORE) {
  assert.deepEqual(claimedNow(s, none, { said: 'The kettle arrived this morning.' }), [s], `a remark: ${s}`);
  assert.deepEqual(claimedNow(s, new Set(['search_notes']), { said: 'The kettle arrived this morning.', called: 1 }), [s], `after a read: ${s}`);
  assert.equal(fin('Put the kettle descaling on my list.', s).reply, CLAIM_CHANGE, `a change asked: ${s}`);
  assert.equal(fin('Put the kettle descaling on my list.', s, [['search_notes', true]]).reply, CLAIM_CHANGE, `a change asked, after a read: ${s}`);
  assert.equal(fin('Is the kettle review on Friday?', s, [['list_commitments', true]]).reply, CLAIM_QUESTION, `a question: ${s}`);
}
for (const s of ['I\'ve jotted that down.', 'I\'ve logged it.', 'Duly noted, I\'ve recorded it.', 'I\'ve got that down for you.']) assert.deepEqual(claimedNow(s, new Set(['write_note']), { said: 'The kettle arrived this morning.', called: 1 }), [], `a note saved backs it: ${s}`);
for (const s of ['Consider it done.', 'All set, it\'s on your list.']) assert.deepEqual(claimedNow(s, new Set(['remember_commitment']), { said: 'The kettle arrived this morning.', called: 1 }), [], `a to-do saved backs it: ${s}`);
for (const s of ['Duly noted.', 'Noted, thanks.', 'Yes, it\'s on your list, due Friday.', 'It\'s on your list already.', 'I haven\'t logged anything.', 'Shall I jot that down?', 'Do you want me to record it?']) {
  assert.deepEqual(claimedNow(s, new Set(['list_commitments']), { said: 'Is the kettle form on my list?', called: 1 }), [], s);
  assert.equal(fin('Is the kettle form on my list?', s, [['list_commitments', true]]).by, 'model', `kept: ${s}`);
}

// ---- code's own reading for a yes: "I need to …, put it on my list"
assert.deepEqual(readingForYes('I need to order new kettles by Friday, put it on my list.', { now: NOW, items: TODOS }), { tool: 'remember_commitment', args: { text: 'Order new kettles' }, action: 'todo', due: { ms: new Date(2026, 10, 27).getTime(), dayOnly: true } });
assert.deepEqual(readingForYes('I have to descale the kettle, add it to my list.', { now: NOW, items: TODOS }).args, { text: 'Descale the kettle' });
assert.equal(readingForYes('Book the kettle review.', { now: NOW, items: TODOS }), null, 'no reading: none');
assert.equal(readingForYes('I need it, put it on my list.', { now: NOW, items: TODOS }), null, 'nothing named');
// the owner, 2026-12-22 (follow-up 1): a to-do already on the list is offered its due date, never a second to-do of the same name
{
  const L = [...TODOS, { id: 'e1', title: 'Kettle form' }];
  const fri = { ms: new Date(2026, 10, 27).getTime(), dayOnly: true };
  assert.deepEqual(readingForYes('Put the kettle form on my list for Friday.', { now: NOW, items: L }), { tool: 'update_commitment', args: { todo: 'Kettle form' }, action: 'due', due: fri });
  assert.deepEqual(readingForYes('Add the kettle form to my list by Friday, please.', { now: NOW, items: L }), { tool: 'update_commitment', args: { todo: 'Kettle form' }, action: 'due', due: fri });
  assert.deepEqual(readingForYes('I need to kettle form by Friday, put it on my list.', { now: NOW, items: L })?.tool, 'update_commitment', 'the same name in the other frame');
  assert.equal(readingForYes('Put the kettle form on my list.', { now: NOW, items: L }), null, 'already there, no day: nothing to offer');
  assert.deepEqual(readingForYes('I need to renew the kettle form by Friday, put it on my list.', { now: NOW, items: L })?.args, { text: 'Renew the kettle form' }, 'another name: a new to-do');
  assert.equal(readingForYes('Put the kettle stand on my list for Friday.', { now: NOW, items: L }), null, 'the list frame offers only a to-do already there');
}

// ---- through the request
const fake = (answers) => {
  const bodies = [];
  return { bodies, chat: async (body) => { bodies.push(JSON.parse(JSON.stringify(body))); const a = answers.shift() ?? { content: '' }; return { content: a.content ?? '', toolCalls: (a.calls ?? []).map((c, i) => ({ id: `c${bodies.length}_${i}`, name: c[0], args: JSON.stringify(c[1]) })), usage: null, firstMs: 1 }; } };
};
const seen = [];
let said = '';
const run = createLiteRunner({ tool: (n) => ({ execute: async (a) => { seen.push([n, a]); return `ok ${n}`; } }), todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async () => [], dueOf: async () => null });
const state = liteState({ name: 'Office', now: NOW });
const req = (s, answers, o = {}) => { said = s; const f = fake(answers); return liteRequest({ chat: f.chat, run, name: 'Office', model: 'm', said: s, state, now: NOW, items: TODOS, ...o }).then((out) => ({ out, f })); };
const asked = [];
const answer = (a) => async ({ question }) => { asked.push(question); return a; };
const W = 'I need to order new kettles by Friday, put it on my list.';
{ // code's reading, a yes: saved, code's line; one model request
  const { out, f } = await req(W, [{ content: 'I will remember to order new kettles by Friday.' }], { confirm: answer(true) });
  assert.deepEqual([out.by, out.reply, f.bodies.length, asked.pop(), out.afterClaim], ['code', 'Saved "Order new kettles", due on Friday 27 November.', 1, 'Add the to-do "Order new kettles", due on Friday 27 November?', 'code']);
  assert.deepEqual(seen.pop(), ['remember_commitment', { text: 'Order new kettles', due: '2026-11-27', kind: 'commitment' }]);
  assert.deepEqual(out.calls.at(-1), { name: 'remember_commitment', args: { text: 'Order new kettles' }, ok: true, by: 'code', shown: true, answer: 'yes' });
}
{ // a no: nothing saved, the question kept as shown
  const { out } = await req(W, [{ content: 'I will remember to order new kettles by Friday.' }], { confirm: answer(false) });
  assert.deepEqual([out.by, out.reply, seen.length, out.shown?.question], ['declined', 'Nothing was changed.', 0, 'Add the to-do "Order new kettles", due on Friday 27 November?']);
}
{ // a to-do already on the list: its due date shown for a yes; a no saves nothing, never a second to-do
  const L = [...TODOS, { id: 'e1', title: 'Kettle form' }];
  said = 'Put the kettle form on my list for Friday.';
  const runL = createLiteRunner({ tool: (n) => ({ execute: async (a) => { seen.push([n, a]); return `ok ${n}`; } }), todos: async () => L, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async () => [], dueOf: async () => null });
  const f = fake([{ content: 'I have added the kettle form for Friday.' }]);
  const out = await liteRequest({ chat: f.chat, run: runL, name: 'Office', model: 'm', said, state, now: NOW, items: L, confirm: answer(false) });
  assert.deepEqual([out.by, out.reply, seen.length, asked.pop(), out.afterClaim], ['declined', 'Nothing was changed.', 0, 'Make "Kettle form" due on Friday 27 November?', 'code']);
  const f2 = fake([{ content: 'I have added the kettle form for Friday.' }]);
  const yes = await liteRequest({ chat: f2.chat, run: runL, name: 'Office', model: 'm', said, state, now: NOW, items: L, confirm: answer(true) });
  assert.equal(yes.by, 'code');
  assert.deepEqual(seen.pop(), ['update_commitment', { id: 'e1', due: '2026-11-27' }]);
  asked.pop();
}
{ // no reading: his line, and no second model turn unless asked for
  const { out, f } = await req('Book the kettle review for Friday morning sometime.', [{ content: 'I have booked it.' }, { calls: [['schedule_block', { todo: 'kettle review' }]] }], { confirm: answer(true) });
  assert.deepEqual([out.by, out.reply, f.bodies.length, seen.length], ['replaced', CLAIM_CHANGE, 1, 0]);
}
{ // afterClaim 'both': where code has no reading, one more model turn, told what happened; its call is shown for a yes
  const s = 'Add the kettle descaling for Friday, would you.';
  assert.equal(readingForYes(s, { now: NOW, items: TODOS }), null);
  const { out, f } = await req(s, [{ content: 'I have added it.' }, { calls: [['remember_commitment', { text: 'kettle descaling' }]] }], { confirm: answer(true), afterClaim: 'both' });
  assert.equal(f.bodies.length, 2);
  assert.match(JSON.stringify(f.bodies[1].messages.at(-1)), /no tool ran, so nothing was changed/i);
  assert.deepEqual([out.by, out.afterClaim, seen.pop()?.[0]], ['tools', 'model', 'remember_commitment']);
  assert.match(asked.pop(), /^Add the to-do "kettle descaling", due on Friday 27 November\?$/);
}
{ // afterClaim 'both', and the second turn claims again: his line, two requests, never a third
  const { out, f } = await req('Book the kettle review for Friday morning sometime.', [{ content: 'I have booked it.' }, { content: 'It is booked now.' }, { content: 'Booked.' }], { confirm: answer(true), afterClaim: 'both' });
  assert.deepEqual([out.by, out.reply, f.bodies.length, seen.length], ['replaced', CLAIM_CHANGE, 2, 0]);
}
{ // a question and a remark: never a reading, never a second turn
  let { out, f } = await req('How long will the kettle review take?', [{ content: 'It is scheduled for one hour.' }], { afterClaim: 'both' });
  assert.deepEqual([out.by, out.reply, f.bodies.length], ['replaced', CLAIM_QUESTION, 1]);
  ({ out, f } = await req('The kettle arrived this morning.', [{ content: 'I have noted that the kettle is new.' }], { afterClaim: 'both' }));
  assert.deepEqual([out.by, out.reply, f.bodies.length], ['replaced', CLAIM_REMARK, 1]);
}
// ---- the owner, 2026-12-23 (item 5): a to-do the model itself makes with a name already on the list: code offers the
// existing one, never a second; with no day there is nothing to offer, and he is told it is there
{
  const L = [...TODOS, { id: 'e1', title: 'Kettle form' }];
  assert.deepEqual(sameNamed('the kettle form', L), { id: 'e1', title: 'Kettle form' });
  assert.equal(sameNamed('kettle form renewal', L), null);
  assert.equal(sameNamed('Kettle form', [...L, { id: 'e2', title: 'kettle form' }]), null, 'two of the name: none chosen');
  const runL = createLiteRunner({ tool: (n) => ({ execute: async (a) => { seen.push([n, a]); return `ok ${n}`; } }), todos: async () => L, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async () => [], dueOf: async () => null });
  const ask = (s, calls, a) => { said = s; const f = fake([{ calls }, { content: 'Done.' }]); return liteRequest({ chat: f.chat, run: runL, name: 'Office', model: 'm', said: s, state, now: NOW, items: L, confirm: a }); };
  let out = await ask('Add the kettle form thing for Friday, would you.', [['remember_commitment', { text: 'kettle form' }]], answer(true));
  assert.equal(asked.pop(), 'Make "Kettle form" due on Friday 27 November?', 'the existing to-do, shown for a yes');
  assert.deepEqual(seen.pop(), ['update_commitment', { id: 'e1', due: '2026-11-27' }], 'its due date set, no second to-do');
  assert.equal(seen.length, 0);
  out = await ask('Add the kettle form thing for Friday, would you.', [['remember_commitment', { text: 'Kettle form' }]], answer(false));
  assert.deepEqual([out.by, out.reply, seen.length, out.shown?.tool], ['declined', 'Nothing was changed.', 0, 'update_commitment']);
  asked.pop();
  const n0 = asked.length;
  out = await ask('Add the kettle form thing, would you.', [['remember_commitment', { text: 'the kettle form' }]], answer(true));
  assert.deepEqual([out.by, out.reply, seen.length, asked.length], ['ask', '"Kettle form" is already on your list. Nothing was changed.', 0, n0], 'no day: nothing shown, nothing saved');
  out = await ask('Add the kettle form renewal thing for Friday, would you.', [['remember_commitment', { text: 'kettle form renewal' }]], answer(true));
  assert.equal(seen.pop()?.[0], 'remember_commitment', 'another name: a new to-do');
  asked.pop();
}
console.log('claimlines ok');
