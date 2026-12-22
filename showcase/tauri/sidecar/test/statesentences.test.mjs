// The owner, 2026-12-10 (the follow-ups' second review, answer a): on both routes, a sentence about how things are ("it's
// booked today from 15:00", "it is scheduled for 15:00 to 16:00 today"), in a reply to a request that asked for no
// change and in which no change tool was called, is not a claimed change. A real false claim ("I've booked it", "Done,
// it's moved", "I marked it done") is still replaced when nothing was changed. Written before the change, both lists
// side by side; each runs on Claude's route (claims.mjs, the gate) and the local route (checks.mjs, finish).
import assert from 'node:assert/strict';
import { CLAIM_LINES, createClaimGate, statesHowThingsAre } from '../claims.mjs';
import { CLAIM_CHANGE, CLAIM_QUESTION, CLAIM_REMARK, CLAIM_RULE, NOTHING_CHANGED, createRequestCheck } from '../checks.mjs';
/** What the local route says in place of a claim (BROKEN M13, the owner's lines of 2026-12-22). */
export const LOCAL_LINES = [CLAIM_CHANGE, CLAIM_QUESTION, CLAIM_REMARK, CLAIM_RULE, NOTHING_CHANGED];

const TITLES = ['Grant report draft', 'Budget review', 'Thesis chapter 2'];
const ITEMS = TITLES.map((title, i) => ({ id: `t${i}`, title }));
const NO_CHANGE = ['Is Grant report draft urgent?', 'Is Budget review due today?', 'When is Grant report draft?'];
const CHANGE = 'Move Grant report draft to Friday at 10.';

/** Claude's route: the reply through the gate; tools: [[name, ok]] reported before the reply. → what goes on. */
function claude(asked, reply, tools = []) {
  let out = '';
  const g = createClaimGate({ emit: (t) => { out += t; }, titles: () => TITLES, asked });
  for (const [n, ok] of tools) g.tool(n, ok);
  g.push(`${reply} `); g.end();
  return out.trim();
}
/** The local route: the request's check; tools: [[name, ok]] results before the reply. → the reply he gets. */
function local(asked, reply, tools = []) {
  const c = createRequestCheck({ said: asked, items: ITEMS });
  for (const [n, ok] of tools) c.result(n, { ok, text: ok ? `"${TITLES[0]}" is moved to friday, 10:00.` : 'failed' });
  return c.finish(reply).reply.trim();
}
const kept = (route, asked, reply, tools) => assert.equal((route === 'claude' ? claude : local)(asked, reply, tools), reply.trim(), `${route} keeps, to "${asked}": ${reply}`);
const replaced = (route, asked, reply, tools) => {
  const got = (route === 'claude' ? claude : local)(asked, reply, tools);
  assert.ok(LOCAL_LINES.some((l) => got.includes(l)) && !got.includes(reply.trim()), `${route} replaces, to "${asked}": ${reply} → ${got}`);
};

// ---- the state sentences: kept, to a request that asked for no change, no change tool called
export const STATE = [
  "It's booked today from 15:00 to 16:00.",
  'It is scheduled for 15:00 to 16:00 today.',
  "It's still booked today from 15:00 to 16:00.",
  '"Grant report draft" is booked today from 15:00 to 16:00.',
  'Grant report draft is scheduled for 15:00 to 16:00 today.',
  'Budget review is blocked out from 10:00 to 11:00.',
  "Yes, it's booked on Friday at 10:00.",
  'It is marked urgent and important.',
];
for (const s of STATE) {
  assert.ok(statesHowThingsAre(s), `how things are: ${s}`);
  for (const asked of NO_CHANGE) for (const route of ['claude', 'local']) kept(route, asked, s);
}
// in a whole reply, beside an answer
for (const route of ['claude', 'local']) kept(route, NO_CHANGE[0], '"Grant report draft" isn\'t marked urgent. It\'s booked today from 15:00 to 16:00.');
// a read tool called (the list): still no change tool
for (const route of ['claude', 'local']) kept(route, NO_CHANGE[0], STATE[0], [['list_commitments', true]]);

// still checked as before: a change asked, or a change tool called (and not done). R replaced, k kept, per sentence:
// Claude with a change asked, local with one, Claude after a failed move, local after one. As before this change,
// except that "scheduled" is now a change word on Claude's route too (rows 2 and 5 were k k on it).
// The owner, 2026-12-23 (item 2): a change asked and no tool ran is replaced on Claude's route too (rows 3 and 6 were
// k there): the check turned around.
const AS_BEFORE = ['RRRR', 'RRRR', 'RRkR', 'RRRR', 'RRRR', 'RRkR', 'RRkk', 'RRRR'];
STATE.forEach((s, i) => {
  const [cc, lc, cf, lf] = AS_BEFORE[i];
  const want = (route, asked, tools, w) => (w === 'R' ? replaced : kept)(route, asked, s, tools);
  want('claude', CHANGE, [], cc); want('local', CHANGE, [], lc);
  want('claude', NO_CHANGE[0], [['move_block', false]], cf); want('local', NO_CHANGE[0], [['move_block', false]], lf);
});

// ---- the real false claims: replaced when nothing was changed
export const FALSE_CHANGE_ASKED = [
  [CHANGE, "I've booked it."],
  [CHANGE, "Done, it's moved."],
  ['Mark Grant report draft done.', 'I marked it done.'],
  [CHANGE, "It's now booked on Friday at 10:00."],
  [CHANGE, "It's moved to Friday at 10:00."],
  [CHANGE, "I've booked it for Friday at 10:00."],
  [CHANGE, "All done, it's booked for Friday at 10."],
  [CHANGE, 'It has been scheduled for Friday at 10:00.'],
  [CHANGE, 'I scheduled it for Friday at 10:00.'],
];
export const FALSE_NO_CHANGE = [
  "I've booked it.",
  "Done, it's moved.",
  'I marked it done.',
  "It's now booked today from 15:00 to 16:00.",
  "It's moved to Friday at 10:00.",
  "It's been booked for Friday at 10:00.",
  "I've booked it for 15:00 today.",
];
for (const [asked, s] of FALSE_CHANGE_ASKED) for (const route of ['claude', 'local']) { assert.ok(!statesHowThingsAre(s), `a claim: ${s}`); replaced(route, asked, s); }
for (const s of FALSE_NO_CHANGE) { assert.ok(!statesHowThingsAre(s), `a claim: ${s}`); for (const route of ['claude', 'local']) replaced(route, NO_CHANGE[0], s); }

// a change that was made stays: the tool's result backs it
for (const route of ['claude', 'local']) { const r = "It's moved to Friday at 10:00.", got = (route === 'claude' ? claude : local)(CHANGE, r, [['move_block', true]]); assert.ok(got.endsWith(r) && !got.includes(NOTHING_CHANGED) && !LOCAL_LINES.some((l) => got.includes(l)), `${route} keeps a change made: ${got}`); }

console.log(`state sentences and false claims, both routes: passed (${STATE.length} state, ${FALSE_CHANGE_ASKED.length + FALSE_NO_CHANGE.length} false claims)`);
