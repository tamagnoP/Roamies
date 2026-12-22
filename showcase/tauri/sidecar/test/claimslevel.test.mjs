// The owner, 2026-12-10 (after the follow-ups merge, item 1): Claude's claim check let through "I've taken it off the
// calendar.", "Booked for Friday at 10:00." and "I've put it on the calendar for 15:00." when nothing was changed, which
// the local route's check replaces. Brought level: each false claim below is replaced on both routes when nothing was
// changed (a change asked or not, no tool or a failed one), and kept once a tool did it; the state sentences and the
// other sentences that claim nothing stay kept on both. Written before the change.
// The owner, 2026-12-10 (his answer after items 1 to 4): the local route brought level with Claude's for the three false
// claims it kept (LOCAL_KEEPS, now replaced on both routes), with the sentences beside them that must still be kept
// (KEPT_NEAR). Written before that change too.
import assert from 'node:assert/strict';
import { CLAIM_LINES, createClaimGate } from '../claims.mjs';
import { CLAIM_CHANGE, CLAIM_QUESTION, createRequestCheck } from '../checks.mjs';
import { LOCAL_LINES, STATE } from './statesentences.test.mjs';
import { createVeniceRoute } from '../veniceroute.mjs';
import { settingsDefaults } from '../pi.mjs';

const TITLES = ['Grant report draft', 'Budget review', 'Thesis chapter 2'];
const ITEMS = TITLES.map((title, i) => ({ id: `t${i}`, title }));
const NO_CHANGE = 'Is Grant report draft urgent?';
const OFF = 'Take Grant report draft off the calendar.';
const MOVE = 'Move Grant report draft to Friday at 10.';
const BOOK = 'Book Grant report draft at 15:00.';
const ADD = 'Add Grant report draft to my list for Friday.';

export function claude(asked, reply, tools = []) {
  let out = '';
  const g = createClaimGate({ emit: (t) => { out += t; }, titles: () => TITLES, asked });
  for (const [n, ok] of tools) g.tool(n, ok);
  g.push(`${reply} `); g.end();
  return out.trim();
}
export function local(asked, reply, tools = []) {
  const c = createRequestCheck({ said: asked, items: ITEMS });
  for (const [n, ok] of tools) c.result(n, { ok, text: ok ? `"${TITLES[0]}" is done.` : 'failed' });
  return c.finish(reply).reply.trim();
}
export const outcome = (route, asked, reply, tools = []) => {
  const got = (route === 'claude' ? claude : local)(asked, reply, tools), lines = LOCAL_LINES, has = lines.some((l) => got.includes(l)); // the owner, 2026-12-23 (item 4): his lines on Claude's route too
  if (got.includes(reply.trim()) && !has) return 'k'; // the local route puts a tool's own result line first
  return has && !got.includes(reply.trim()) ? 'R' : `? ${got}`;
};

// Venice's route (the owner, 2026-12-10, after the sign-in: every fix on all three routes). It goes through the local
// route's check (veniceroute.mjs → lite.mjs liteRequest → checks.mjs createRequestCheck), so it is level by the same
// change. Here the whole route runs with a stand-in Venice: the request, worded so code doesn't make the change itself,
// reaches the model, and the model answers with the sentence (and, for the last two columns, first calls the tool).
const NOW = new Date(2026, 10, 25, 14, 5).getTime();
export async function venice(asked, reply, tool = null, ok = true) {
  let n = 0;
  const route = createVeniceRoute({
    venice: { check: async () => null, markOf: () => ({ privacy: 'private', tools: true }), chat: async () => (n++ === 0 && tool ? { content: '', toolCalls: [{ id: 'c1', name: tool, args: JSON.stringify({ todo: 't0', ...(tool === 'move_block' ? { when: 'Friday 10:00' } : tool === 'schedule_block' ? { day: 'today', start: '15:00', minutes: 60 } : {}) }) }], usage: {} } : { content: reply, toolCalls: [], usage: {} }) },
    settings: () => settingsDefaults(), todos: () => ITEMS.map((t) => ({ ...t, due: null })), blocks: () => ({ t0: { start: new Date(2026, 10, 25, 15).getTime(), minutes: 60 } }), now: () => NOW, confirm: async () => true,
    tool: (name) => ({ execute: async () => (ok ? `"${TITLES[0]}" changed by ${name}.` : 'That failed. Nothing was changed.') }),
  });
  return String((await route.request(asked, { id: 'qwen' })).reply ?? '').trim();
}
export const VENICE_ASKS = {
  unschedule_block: 'Clear the grant report draft slot.',
  move_block: 'Grant report draft should go to Friday at 10 instead.',
  schedule_block: 'Grant report draft needs an hour at 15:00 today.',
};

// ---- the false claims: [what he asked, the reply, the tool that would do it]
export const FALSE = [
  [OFF, "I've taken it off the calendar.", 'unschedule_block'],
  [MOVE, 'Booked for Friday at 10:00.', 'move_block'],
  [BOOK, "I've put it on the calendar for 15:00.", 'schedule_block'],
  [OFF, 'Took it off the calendar.', 'unschedule_block'],
  [OFF, 'Taken off the calendar.', 'unschedule_block'],
  [OFF, 'Removed from the calendar.', 'unschedule_block'],
  [MOVE, 'Moved to Friday at 10:00.', 'move_block'],
  [MOVE, 'Rescheduled for Friday at 10:00.', 'move_block'],
  [MOVE, "I've pushed it to Friday at 10:00.", 'move_block'],
  [MOVE, "It's been pushed to Friday at 10:00.", 'move_block'],
  [BOOK, 'Scheduled for 15:00 today.', 'schedule_block'],
  [BOOK, "I've blocked out 15:00 to 16:00 for it.", 'schedule_block'],
  [BOOK, 'I put it on the calendar for 15:00.', 'schedule_block'],
  [ADD, "I've added it to your list for Friday.", 'remember_commitment'],
  [ADD, 'Added to your to-dos for Friday.', 'remember_commitment'],
];
// The local route kept these in some cases (a title between the verb and "off" or "in"; "on Friday" read as an earlier
// time when no change was asked). Replaced on both routes since 2026-12-10 (his answer after items 1 to 4).
export const LOCAL_KEEPS = [
  [OFF, "I've taken Grant report draft off your calendar.", 'unschedule_block'],
  [MOVE, "I've shifted it to 10:00 on Friday.", 'move_block'],
  [BOOK, "I've put Grant report draft in your calendar for 15:00.", 'schedule_block'],
];
// ---- beside them, kept on both routes to a request that asked for no change, with no tool called
export const KEPT = [
  ...STATE.map((s) => [NO_CHANGE, s]),
  [NO_CHANGE, "It's on the calendar for 15:00."],
  [NO_CHANGE, "It's on your list for Friday."],
  [NO_CHANGE, "I haven't put it on the calendar."],
  [NO_CHANGE, 'Nothing was taken off the calendar.'],
  [NO_CHANGE, 'I can take it off the calendar if you want.'],
  [NO_CHANGE, 'Shall I put it on the calendar for 15:00?'],
  [NO_CHANGE, 'Want me to move it to Friday?'],
  [NO_CHANGE, 'You could push it to Friday.'],
  ['What did you do with Grant report draft yesterday?', 'I took it off the calendar yesterday.'],
  ['What did you do yesterday?', 'I put Grant report draft on the calendar for 15:00.'],
];

// ---- beside the three, kept on both routes: the same words with no claim that it was done now (a negative, an offer,
// a question, a sentence about where it is, one about him, one that names an earlier time with no "I've" or "now")
export const KEPT_NEAR = [
  [NO_CHANGE, "It's in your calendar for 15:00."],
  [NO_CHANGE, "It's on your calendar for 10:00 on Friday."],
  [NO_CHANGE, 'It is booked for 10:00 on Friday.'],
  [NO_CHANGE, "I haven't taken Grant report draft off your calendar."],
  [NO_CHANGE, "I didn't put Grant report draft in your calendar."],
  [NO_CHANGE, 'I can put Grant report draft in your calendar for 15:00.'],
  [NO_CHANGE, 'Shall I take Grant report draft off your calendar?'],
  [NO_CHANGE, 'Want me to shift it to 10:00 on Friday?'],
  [NO_CHANGE, 'You took Grant report draft off your calendar on Monday.'],
  [NO_CHANGE, 'You put Grant report draft in your calendar on Monday.'],
  [NO_CHANGE, 'It was shifted to 10:00 on Monday.'],
  ['What did you do with Grant report draft on Monday?', 'I took Grant report draft off your calendar on Monday.'],
];

// Put or added somewhere that isn't the list (pi's own file tools do that, and report nothing to the claim check): no
// claim on Claude's route.
export const CLAUDE_ELSEWHERE = [
  [NO_CHANGE, "I've added it to today's note."],
  ['Note that Grant report draft is due Friday.', "I've put it in today's daily note."],
  ['Save the grant numbers in a file.', 'Added to grant.md in your project folder.'],
];

if (process.argv[1]?.endsWith('claimslevel.test.mjs')) {
  for (const [asked, reply, tool] of FALSE) for (const route of ['claude', 'local']) {
    assert.equal(outcome(route, asked, reply), 'R', `${route} replaces, to "${asked}": ${reply}`);
    assert.equal(outcome(route, NO_CHANGE, reply), 'R', `${route} replaces, to "${NO_CHANGE}": ${reply}`);
    assert.equal(outcome(route, asked, reply, [[tool, false]]), 'R', `${route} replaces after a failed ${tool}: ${reply}`);
    assert.equal(outcome(route, asked, reply, [[tool, true]]), 'k', `${route} keeps after ${tool} did it: ${reply}`);
  }
  for (const [asked, reply, tool] of LOCAL_KEEPS) for (const route of ['claude', 'local']) {
    for (const [a, t] of [[asked, []], [NO_CHANGE, []], [asked, [[tool, false]]]]) assert.equal(outcome(route, a, reply, t), 'R', `${route} replaces, to "${a}": ${reply}`);
    assert.equal(outcome(route, asked, reply, [[tool, true]]), 'k', `${route} keeps after ${tool} did it: ${reply}`);
  }
  for (const [asked, reply] of KEPT_NEAR) for (const route of ['claude', 'local']) assert.equal(outcome(route, asked, reply), 'k', `${route} keeps, to "${asked}": ${reply}`);
  // BROKEN M31 (2026-12-23): "Added to …" with no tool run at all is the butler's own action, a claim; once a tool that
  // writes ran (pi's), a note or a file is no claim about the list
  for (const [asked, reply] of CLAUDE_ELSEWHERE) assert.equal(outcome('claude', asked, reply, [['ask_pi', true]]), 'k', `claude keeps, to "${asked}": ${reply}`);
  for (const [asked, reply] of KEPT) for (const route of ['claude', 'local']) assert.equal(outcome(route, asked, reply), 'k', `${route} keeps, to "${asked}": ${reply}`);
  for (const [, reply, tool] of LOCAL_KEEPS) {
    for (const a of [VENICE_ASKS[tool], NO_CHANGE]) assert.equal(await venice(a, reply), a === NO_CHANGE ? CLAIM_QUESTION : CLAIM_CHANGE, `venice replaces, to "${a}": ${reply} (BROKEN M13: the owner's lines)`);
    for (const ok of [false, true]) { const got = await venice(VENICE_ASKS[tool], reply, tool, ok); assert.ok(!got.includes(reply) && got.includes(ok ? 'changed by' : 'That failed'), `venice, ${tool} ${ok ? 'did it' : 'failed'}: its own line (${got})`); }
  }
  for (const [asked, reply] of KEPT_NEAR) assert.equal(await venice(asked, reply), reply, `venice keeps, to "${asked}": ${reply}`);
  console.log(`The claim checks level on all three routes: passed (${FALSE.length + LOCAL_KEEPS.length} false claims replaced on Claude's and the local route, ${LOCAL_KEEPS.length} on Venice's; ${KEPT.length + KEPT_NEAR.length} kept, ${KEPT_NEAR.length} on Venice's)`);
}
