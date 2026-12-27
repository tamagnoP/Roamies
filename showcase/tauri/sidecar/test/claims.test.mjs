// The owner, 2026-11-28 21:26 (brought forward from feature 39, extended): on Claude's route a sentence that says a
// to-do or the calendar was changed, that Ladoa stood down, or that Mission Control is open, waits for a tool in the
// request to have done it; never done, it is replaced by the app's line. The replies seen on 28 November among them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLAIM_CHANGE, CLAIM_QUESTION, CLAIM_LINES, CONFIRMS, aboutList, asksChange, asksEarlier, claimOf, createClaimGate, namesEarlier, recounts } from '../claims.mjs';

const T = ['Test number one', 'Report'];
// ---- 1. what is a claim
for (const [s, kind] of [
  ["'Test number one' is marked as dropped rather than done, sir, since you won't be doing it.", 'todo'],
  ['The sync seems to have removed it from Super Productivity as well.', 'todo'],
  ['Test number one is done.', 'todo'], ['The block is off your calendar now.', 'todo'], ["I've booked an hour for it tomorrow at nine.", 'todo'],
  ['I have ticked off the report.', 'todo'], ['Your task has been moved to Friday.', 'todo'],
  ['Standing down. ', 'stand'], ['Standing down, sir.', 'stand'], ["I'll stand down now.", 'stand'],
  ['Bringing up Mission Control now, sir.', 'mission'], ['Mission Control is open.', 'mission'], ['Opening Mission Control.', 'mission'],
]) assert.equal(claimOf(s, T), kind, s);
for (const s of ['Done.', 'Super Productivity is open, sir.', 'Nothing was changed.', 'Is it done?', 'The report is due on Friday.', "It isn't on the calendar.", 'Your list has ten open to-dos.',
  'Mission Control shows the safeguards.', "I can't bring up Mission Control from here.", 'Paris is done for the day.', 'Call me when you need me.', 'Shall I mark it done?', 'It is not done yet.', 'I have not removed it from your list.', 'Zotero is open.', ''])
  assert.equal(claimOf(s, T), null, `not: ${s}`);
// after the list has come up in the reply (or in what he asked), a short claim counts too
assert.equal(claimOf('It should be cleared there too.', T, { context: true }), 'todo', 'the 20:10:44 reply');
assert.equal(claimOf('It should be cleared there too.', T), null);
assert.equal(claimOf('Done.', T, { context: true }), 'todo'); assert.equal(claimOf('Done, sir.', T, { context: true }), 'todo');
assert.ok(aboutList('Super Productivity has it.', [])); assert.ok(aboutList('the report', T)); assert.ok(!aboutList('the weather', T));

// ---- 2. the gate: everything else goes on as it comes, a sentence at a time, in order
function gate(asked = '') { const out = [], logs = []; const g = createClaimGate({ emit: (t) => out.push(t), titles: () => T, log: (k, d) => logs.push([k, d]), asked }); return { g, out, logs, text: () => out.join('') }; }
{
  const { g, out, text } = gate();
  g.push('Your list has ten '); assert.deepEqual(out, [], 'a sentence goes on when it is whole');
  g.push('open to-dos. Three are due today.'); assert.equal(text(), 'Your list has ten open to-dos. ');
  g.flush(); assert.equal(text(), 'Your list has ten open to-dos. Three are due today.', 'the end of a turn lets the rest go');
  assert.deepEqual(g.end(), []);
}
// a claim backed by its tool goes on, in its place
{
  const { g, text, logs } = gate();
  g.push('Bringing up Mission Control now. One moment. '); assert.equal(text(), '', 'held, and what follows waits behind it (order kept)');
  g.tool('open_mission_control', true); assert.equal(text(), 'Bringing up Mission Control now. One moment. ');
  g.end(); assert.deepEqual(logs, []);
}
// a failed tool backs nothing; at the end the claim is replaced, once a kind, where it stood
{
  const { g, text, logs } = gate();
  g.push('Test number one is marked as dropped. Its block is off the calendar too. Call me when you need me.');
  g.tool('update_commitment', false);
  assert.deepEqual(g.end(), ['todo']);
  assert.equal(text(), `${CLAIM_CHANGE} Call me when you need me.`, 'BROKEN M64 (the owner, 2026-12-27): a change claimed and none made gets his line for that, also after a remark; the rest stays');
  assert.deepEqual(logs, [['claim_replaced', { kind: 'todo' }]]);
}
{
  const { g, text } = gate('tick off the report');
  g.push('Done.'); g.end(); assert.equal(text(), CLAIM_CHANGE, 'asked to change the list: "Done." with no tool is a claim');
}
{
  // BROKEN M31 (2026-12-23): "Done." is the butler's own action: it goes on once a tool did something, never with none
  const { g, text } = gate('open Zotero');
  g.tool('open', true); g.push('Done.'); g.end(); assert.equal(text(), 'Done.', 'asked something else: "Done." goes on after its tool');
  const n = gate('open Zotero'); n.g.push('Done.'); n.g.end(); assert.equal(n.text(), CLAIM_CHANGE, 'no tool ran: "Done." is a claim');
}
{
  const { g, text } = gate();
  g.push('Standing down. Call me when you need me.'); g.end();
  assert.equal(text(), `${CLAIM_LINES.stand} Call me when you need me.`);
  const m = gate(); m.g.push('Sure. Bringing up Mission Control.'); m.g.end(); assert.equal(m.text(), `Sure. ${CLAIM_LINES.mission}`);
}
// ---- the owner, 2026-12-02 (the end-to-end pass): the claim line never goes into a reply that only recounts. The
// three replies of the pass, as sentences of their shape (their words weren't logged and the transcripts are deleted).
{
  // "What was left open yesterday?": he named the open item with no tool; a sentence about what was moved then
  const r = gate('What was left open yesterday?');
  r.g.push("Yesterday's open item was to ask Anna who presents the poster at the retreat. The budget review was moved to Monday. Test number one was marked done in the afternoon.");
  assert.deepEqual(r.g.end(), []); assert.equal(r.text(), "Yesterday's open item was to ask Anna who presents the poster at the retreat. The budget review was moved to Monday. Test number one was marked done in the afternoon.");
  assert.deepEqual(r.logs.map(([k]) => k), ['claim_left'], 'logged as left, once a sentence');
  // "Is anything from yesterday done already?"
  const d = gate('Is anything from yesterday done already?');
  d.g.push('Yes: Test number one is done, and its block is off your calendar. The report is still open.');
  assert.deepEqual(d.g.end(), []); assert.equal(d.text(), 'Yes: Test number one is done, and its block is off your calendar. The report is still open.');
  // "what did you just do?", after "show my list" that code ended in one call
  const j = gate('what did you just do?');
  j.g.push("I saved a reminder to call the bank tomorrow at nine and moved it to Thursday after it first came out on the wrong day. I've put your list on screen. Mission Control is open.");
  assert.deepEqual(j.g.end(), []); assert.ok(![CLAIM_CHANGE, CLAIM_QUESTION].some((l) => j.text().includes(l)) && !j.text().includes(CLAIM_LINES.mission), j.text());
}
// still replaced: a change asked for and not made, in the past or not; a change claimed now with none asked
for (const [asked, said, kind] of [
  ['mark the report done', 'I marked the report done.', 'todo'],
  ['could you take the report off the calendar?', 'The report is off your calendar.', 'todo'],
  ['Could you go quiet for a while?', 'Standing down.', 'stand'],
  ["how's my day looking?", "I've moved the report to Friday.", 'todo'],
  ["how's my day looking?", 'The report is now done.', 'todo'],
  ['', 'Test number one is marked as dropped.', 'todo'],
  ['what did you just do?', 'Nothing is waiting.', 'waiting'],
]) { const g = gate(asked); g.g.push(said); assert.deepEqual(g.g.end(), [kind], `${asked} → ${said}`); }
// left: no change asked, and the sentence is a recount
for (const [asked, said] of [["how's my day looking?", 'I moved the report to Friday yesterday.'], ["how's my day looking?", 'Test number one was dropped this morning.'], ['tell me about the budget', 'The budget review was moved to Monday.']]) {
  const g = gate(asked); g.g.push(said); assert.deepEqual(g.g.end(), [], `${asked} → ${said}`);
}
assert.ok(asksChange('mark the report done') && asksChange('Could you go quiet for a while?') && asksChange('please drop the report') && asksChange('that one is sorted'));
assert.ok(!asksChange('Is anything from yesterday done already?') && !asksChange('What was left open yesterday?') && !asksChange('what did you just do?') && !asksChange('what is on my list?'));
assert.ok(asksEarlier('what did you just do?') && asksEarlier('What was left open yesterday?') && !asksEarlier('mark it done'));
assert.ok(recounts('The budget review was moved to Monday.') && recounts('I moved it yesterday.') && !recounts("I've moved it to Friday.") && !recounts('It was moved and is now on Friday.') && !recounts('The report is done.'));

// the tools that back each kind
assert.ok(CONFIRMS.todo.has('update_commitment') && CONFIRMS.todo.has('unschedule_block') && CONFIRMS.stand.has('stand_down') && CONFIRMS.mission.has('open_mission_control'));
assert.ok(!CONFIRMS.todo.has('open') && !CONFIRMS.todo.has('list_commitments'), 'reading the list backs no change');

// ---- 3. where it sits: between the reply's text and the screen and voice, on Claude's route; the tools report to it
const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.match(side, /const claims = claimGateNow = createClaimGate\(\{ emit: \(t\) => reply\.push\(t\),/);
assert.match(side, /const toScreen = \(raw\) => \{ const t = echo\.push\(raw\); claims\.push\(t\);/);
assert.match(side, /claims\.tool\(toolNames\.get\(e\.toolCallId\) \?\? '', !e\.isError\);/);
assert.match(side, /claims\.end\(\); claimGateNow = null;/);
assert.match(side, /claimGateNow\?\.tool\('stand_down', true\); standDownNow\('tool'\);/);
assert.match(side, /claimGateNow\?\.tool\('open_mission_control', true\); send\(\{ type: 'mission_show' \}\); setImmediate\(interruptQuietly\);/);

// the two tools (the owner, 2026-11-28 21:26): no arguments, each what its phrase does, then the request ends; allowed
// while pi works, like stopping pi
assert.match(side, /\{ name: 'stand_down', description: `Stand down: [^`]*Never say you are standing down without calling it\.`,\n\s*parameters: z\.object\(\{\}\), execute: async \(\) => \{ logLine\('phrase_tool', \{ tool: 'stand_down' \}\); claimGateNow\?\.tool\('stand_down', true\); standDownNow\('tool'\); return 'Stood down\.'; \} \},/);
assert.match(side, /\{ name: 'open_mission_control', description: `Open the Mission Control window [^`]*without calling it\.`,\n\s*parameters: z\.object\(\{\}\), execute: async \(\) => \{ logLine\('mission_phrase', \{ open: true, by: 'tool' \}\);/);
assert.match(side, /\.\.\.flow\.tools, \.\.\.handover\.tools, \.\.\.PHRASE_TOOLS\], \{ forgetFact: forgetTool, missionControl: \(\.\.\.a\) => PHRASE_TOOLS\.find\(\(t\) => t\.name === 'open_mission_control'\)\.execute\(\.\.\.a\) \}\)\);/); // turn 3: open naming Mission Control opens Ladoa's own // the owner's second queue, item 3: forget_fact narrowed
assert.match(fs.readFileSync(new URL('../pi.mjs', import.meta.url), 'utf8'), /const DURING = new Set\(\[[^\]]*'stand_down', 'open_mission_control'\]\);/);

// turn 3: more change words for the local route, Claude's own unchanged; an earlier time named
assert.ok(!asksChange('Remind me about the seminar.') && asksChange('Remind me about the seminar.', /\bremind\b/));
assert.ok(!asksChange('Is it time to remind him?', /\bremind\b/), 'a question about how things are');
assert.ok(namesEarlier('Yesterday I moved it.') && namesEarlier('I did it an hour ago.') && !namesEarlier('I saved that for you.'));
console.log('claims nothing backed are replaced: passed');
