// The owner, 2026-12-10 (item 2): a question about a to-do's own fields is answered by code (fieldanswers.mjs), on all
// three routes (lite.mjs codeRequest: the local route, Venice's, and Claude's codeDid). A field code doesn't hold, or a
// sentence that is more than the question: null, and the request goes on to the model as before.
import assert from 'node:assert/strict';
import { fieldAnswer } from '../fieldanswers.mjs';
import { codeRequest } from '../lite.mjs';
import { createLocalRoute } from '../localroute.mjs';
import { createVeniceRoute } from '../veniceroute.mjs';
import { settingsDefaults } from '../pi.mjs';
import { startFakeLocal } from './fakelocal.mjs';

const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime(), NOW = at(25, 14, 5); // Wednesday 25 November 2026
const items = [{ id: 'k3f9', title: 'Budget review' }, { id: 'p2x7', title: 'Grant report draft' }, { id: 't5', title: 'Thesis chapter 2' }, { id: 'd1', title: 'Ethics form' }];
const F = {
  k3f9: { done: false, due: at(25, 18), block: { start: at(25, 10), minutes: 60 }, urgent: true, important: false },
  p2x7: { done: false, due: at(27, 18), block: { start: at(25, 15), minutes: 60 }, urgent: false, important: false },
  t5: { done: false, due: null, block: null, urgent: false, important: true },
  d1: { done: true, due: at(23, 18), block: null, urgent: false, important: false },
};
const of = (id) => F[id] ?? null;
const ask = (said, o = {}) => fieldAnswer(said, { items, of, now: NOW, ...o })?.reply ?? null;

// ---- answered: one to-do
const ONE = [
  ['Is Budget review due today?', 'Yes, "Budget review" is due today at 18:00.'],
  ['Is the budget review due tomorrow?', 'No, "Budget review" is due today at 18:00.'],
  ['Is Grant report draft due this week?', 'Yes, "Grant report draft" is due on Friday 27 November, 18:00.'],
  ['Is Grant report draft due on Monday?', 'No, "Grant report draft" is due on Friday 27 November, 18:00.'],
  ['Is Grant report draft due by Friday?', 'Yes, "Grant report draft" is due on Friday 27 November, 18:00.'],
  ['Is Thesis chapter 2 due this week?', 'No, "Thesis chapter 2" has no due date.'],
  ['Is Thesis chapter 2 due?', 'No, "Thesis chapter 2" has no due date.'],
  ['When is Budget review due?', '"Budget review" is due today at 18:00.'],
  ["What's the deadline for Grant report draft?", '"Grant report draft" is due on Friday 27 November, 18:00.'],
  ['Is Budget review overdue?', 'No, "Budget review" is due today at 18:00.'],
  ['Is Ethics form overdue?', 'No, "Ethics form" is done.'],
  ['Is Budget review urgent?', 'Yes, "Budget review" is marked urgent.'],
  ['Is Grant report draft urgent?', 'No, "Grant report draft" isn\'t marked urgent.'],
  ['Is Thesis chapter 2 important?', 'Yes, "Thesis chapter 2" is marked important.'],
  ['Is Budget review urgent and important?', 'No, "Budget review" is urgent but not important.'],
  ['Is Grant report draft booked?', 'Yes, "Grant report draft" is booked today from 15:00 to 16:00.'],
  ['Is Budget review booked tomorrow?', 'No, "Budget review" is booked today from 10:00 to 11:00.'],
  ['Is Thesis chapter 2 on my calendar?', 'No, "Thesis chapter 2" has no block on the calendar.'],
  ['When is Grant report draft booked?', '"Grant report draft" is booked today from 15:00 to 16:00.'],
  ['Is Grant report draft done?', 'No, "Grant report draft" is still open.'],
  ['Is Ethics form done?', 'Yes, "Ethics form" is done.'],
  ['Have I finished Ethics form?', 'Yes, "Ethics form" is done.'],
  ['So is Budget review due today, sir?', 'Yes, "Budget review" is due today at 18:00.'],
];
for (const [said, want] of ONE) assert.equal(ask(said), want, said);
// ---- two or more: each answered, one line
assert.equal(ask('Are Budget review and Grant report draft due this week?'), '"Budget review": yes, it is due today at 18:00; "Grant report draft": yes, it is due on Friday 27 November, 18:00.');
assert.equal(ask('Are they Budget review and Grant report draft booked today?'), '"Budget review": yes, it is booked today from 10:00 to 11:00; "Grant report draft": yes, it is booked today from 15:00 to 16:00.');
assert.equal(ask('Are Budget review and Thesis chapter 2 due today?'), '"Budget review": yes, it is due today at 18:00; "Thesis chapter 2": no, it has no due date.');
assert.equal(ask('When are Budget review and Grant report draft due?'), '"Budget review" is due today at 18:00; "Grant report draft" is due on Friday 27 November, 18:00.');
assert.ok(!/\n/.test(ask('Are Budget review, Grant report draft and Thesis chapter 2 done?')), 'one line');

// ---- not answered: a field code doesn't hold, or more than the question
const held = (id) => ({ ...F[id], urgent: undefined, important: undefined, block: undefined });
for (const said of ['Is Budget review urgent?', 'Is Budget review important?', 'Is Budget review urgent and important?', 'Is Budget review booked?', 'When is Budget review booked?']) assert.equal(ask(said, { of: held }), null, `not held: ${said}`);
assert.equal(ask('Are Budget review and Grant report draft urgent?', { of: (id) => (id === 'p2x7' ? held(id) : F[id]) }), null, 'one of two not held: the model, for both');
const NOT = [
  'Is it due today?', // no title: what was just mentioned puts it in first, or it isn't one
  'Is the budget due today?', // part of a title
  'Is Budget review due today, and move it to Friday?',
  'Is Budget review due today or should I move it?',
  'When is Budget review due and what is on Friday?',
  'Why is Budget review urgent?',
  'Is Budget review urgent for Anna?',
  'How long will Budget review take?',
  'Who is Grant report draft for?',
  'Is Budget review due today? Mark it done.',
  'Budget review is done.',
  'Mark Budget review done.',
  'Is Budget review due on the 3rd?',
  'Is Lab meeting booked?',
];
for (const said of NOT) assert.equal(ask(said), null, `not a field question code answers: ${said}`);

// ---- the routes: codeRequest (local, Venice, Claude's codeDid) answers with no call and no model
{
  const run = async () => { throw new Error('no tool runs'); };
  let out = await codeRequest({ said: 'Is Grant report draft due this week?', run, now: NOW, items, fields: { items, of } });
  assert.deepEqual([out.by, out.reply, out.calls.length, out.fields], ['code', 'Yes, "Grant report draft" is due on Friday 27 November, 18:00.', 0, 'due']);
  out = await codeRequest({ said: 'Is Grant report draft due this week?', run, now: NOW, items });
  assert.equal(out, null, 'without fields: as before');
}
// the local route and Venice's pass the request's own to-dos to fields(); Venice's leave out a private one
{
  const s = { local: { address: 'http://127.0.0.1:1/v1', historyExchanges: 2, maxSteps: 4, confirmChanges: true, model: 'm' }, calendar: { dayStart: 540, dayEnd: 1080 }, venice: { maxTokens: 512 } };
  const TODOS = [{ id: 'p2x7', title: 'Grant report draft', due: at(27, 18) }, { id: 'sx', title: 'Secret plan', private: true }];
  const seen = [];
  const fields = (list) => { seen.push(list.map((i) => i.id)); return { items: list, of }; };
  const fake = await startFakeLocal();
  const d = settingsDefaults('/tmp/x'), sl = { ...d, calendar: { ...d.calendar, dayStart: 540, dayEnd: 1080 }, local: { ...d.local, address: fake.address } };
  const local = createLocalRoute({ settings: () => sl, tool: () => null, todos: () => TODOS, fields, now: () => NOW });
  const lo = await local.request('Is Grant report draft due this week?');
  assert.deepEqual([lo.by, lo.reply, fake.requests.length], ['code', 'Yes, "Grant report draft" is due on Friday 27 November, 18:00.', 0], 'the local route: no model request');
  assert.deepEqual(seen.at(-1), ['p2x7', 'sx'], "the local route's: the private one too");
  await fake.close?.();
  const venice = createVeniceRoute({ venice: { check: async () => null, markOf: () => ({ privacy: 'private', tools: true }), chat: async () => { throw new Error('no request'); } }, settings: () => s, todos: () => TODOS, fields, now: () => NOW });
  const ve = await venice.request('Is Grant report draft due this week?', { id: 'qwen' });
  assert.deepEqual([ve.by, ve.reply], ['code', 'Yes, "Grant report draft" is due on Friday 27 November, 18:00.']);
  assert.deepEqual(seen.at(-1), ['p2x7'], "Venice's: no private to-do");
}
console.log(`a to-do's own fields, answered by code: passed (${ONE.length} one, 5 several, ${NOT.length} not)`);
