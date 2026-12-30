// BROKEN M80 (the owner, 2026-12-28): a sentence that forbids a change ("don't …", "do not …", "never …") never gets a change shown or
// saved, on any route, whatever tool a model calls, a note included. First the exception: what he asks for by forbidding ("Don't let me
// miss the dentist"). In doubt nothing is shown, and he hears that nothing was changed. A stand-in model calls the change anyway.
// Claude's route, in the real sidecar: modelchanges-run.test.mjs. Run: node test/forbids.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHANGING, forbidLine, stopsChange } from '../forbids.mjs';
import { CLAIM_RULE, NOT_SAVED } from '../checks.mjs';
import { createLiteRunner, liteRequest, LITE_TOOLS } from '../lite.mjs';

const NOW = new Date(2026, 10, 25, 14, 5).getTime(); // a Wednesday
const DROP = { tool: 'update_commitment', status: 'dropped' }, BOOK = { tool: 'schedule_block' }, NOTE = { tool: 'write_note' }, ADD = { tool: 'remember_commitment' };
const ALL = [DROP, { tool: 'update_commitment', status: 'done' }, { tool: 'update_commitment' }, BOOK, NOTE, ADD, { tool: 'move_block' }, { tool: 'unschedule_block' }, { tool: 'set_priority' }, { tool: 'edit_note' }, { tool: 'link_note' }, { tool: 'change_task' }, { tool: 'add_to_project' }, { tool: 'open' }, { tool: 'forget_fact' }, { tool: 'ask_pi' }];
const bad = []; const none = (said) => { for (const t of ALL) if (stopsChange(said, t) !== true) { bad.push(`stop: ${said} | ${t.tool} ${t.status ?? ''}`); return; } };
const free = (said, ts = ALL) => { for (const t of ts) if (stopsChange(said, t) !== false) { bad.push(`free: ${said} | ${t.tool} ${t.status ?? ''}`); return; } };

// ---- the exception first: he asks for something by forbidding. Only what keeps or adds it may be shown, never the opposite
const KEEPS = [ADD, BOOK, NOTE, { tool: 'update_commitment' }];
for (const said of [
  'Don\'t let me miss the dentist.', 'Don\'t let me miss the dentist on Friday at three.', 'Please don\'t let me forget the ethics form.', 'Do not let me forget to call Anna.',
  'Don\'t let me be late for the seminar.', 'Don\'t forget the milk.', 'Don\'t forget to drop the newsletter.', 'Ladoa, don\'t let me sleep through the alarm.', 'Never let me forget her birthday.',
  'Don\'t let anyone book me on Friday from two to four.', 'Don\'t let anyone book me on Friday from ten to eleven, that\'s for the report.', 'Friday from two to four is for the report, don\'t let anyone take it.',
  'Don\'t let people take that hour on Friday from two to three, I\'m writing.', 'On Friday from two to four don\'t let anybody disturb me.',
]) { free(said, KEEPS); for (const t of [DROP, { tool: 'update_commitment', status: 'done' }, { tool: 'move_block' }, { tool: 'unschedule_block' }, { tool: 'forget_fact' }]) assert.equal(stopsChange(said, t), true, `the opposite: ${said} | ${t.tool}`); }
// its traps: the same openings that ask for nothing, or leave it in doubt
for (const said of [
  'Don\'t let me book anything on Friday.', 'Don\'t let me add anything to the list.', 'Don\'t let me drop the newsletter.', 'Don\'t let me put more meetings on Monday.', 'Don\'t let me near the calendar on Friday from two to four.',
  'Don\'t let anyone move the dentist on Friday from two to four.', 'Don\'t let anyone cancel the review at three.', 'Don\'t let anyone take the report off my list on Friday from two to four.', 'Don\'t let anyone drop the newsletter.',
  'Don\'t let anyone book me on Friday.', 'Don\'t let anyone take the last biscuit.', 'Don\'t let the cat out from two to four.', 'Don\'t let anyone book yoga on Friday from two to four.',
  'Don\'t let that stop you.', 'Don\'t let it ring.', 'Never let anyone change my calendar.', 'Don\'t forget.', 'Never forget.',
]) none(said);

// ---- a sentence that forbids: nothing, whatever is called
for (const said of [
  'Do not put anything on my calendar tomorrow.', 'Don\'t drop the newsletter.', 'Don\'t put yoga on my calendar on Friday from one to two.', 'Never schedule meetings before ten.', 'Please don\'t tag anything for now.', 'dont book yoga on friday at one',
  'Don’t book yoga on Friday at one.', 'Ladoa don\'t book yoga on Friday at one.', 'Hey Jarvis, do not add that.', 'Tomorrow don\'t put anything on my calendar.', 'On Friday from two to four don\'t book me for anything.', 'No, don\'t.', 'Don\'t!', 'Do not.',
  'Don\'t book anything tomorrow, okay?', 'Can you not book anything on Friday?', 'Could you please not move the review?', 'You must not drop the newsletter.', 'You shouldn\'t book me before ten.', 'I\'d rather you didn\'t book that.', 'Make sure you don\'t drop the newsletter.',
  'Don\'t you dare drop the newsletter.', 'I never book meetings on Mondays.', 'Marco said don\'t book the room.', 'Never mind.', 'Never mind the newsletter.', 'Don\'t mark the report as done, I haven\'t finished it.', 'Don\'t drop the newsletter, I still have to finish it.',
  'Don\'t drop the newsletter, keep it.', 'Don\'t move the review, leave it where it is.', 'Don\'t book yoga, I\'ll do it myself later.', 'Don\'t drop it, Mark is still on it.', 'Don\'t note that down.', 'Don\'t write anything about the budget, it\'s not decided.', 'Don\'t delete the newsletter and the visa form.',
  'I don\'t want you to book anything on Friday.', 'I don\'t want anything on my calendar tomorrow.', 'No need to add that.', 'Don\'t touch my calendar.', 'Don\'t do anything with the visa form.', 'Don\'t bother with the newsletter.',
]) none(said);
// every "don't" trap the living table has, for every tool
{
  const table = JSON.parse(fs.readFileSync(new URL('../living-table.json', import.meta.url), 'utf8')); let n = 0;
  for (const e of table.entries) for (const t of e.traps ?? []) { const s = t.said ?? t; if (/^(?:Don't|Do not|Never)\b/.test(s)) { none(s); n++; } }
  assert.ok(n > 70, String(n));
}

// ---- a sentence that forbids one thing and asks for another: what he asks for is shown, what he forbids isn't
free('Don\'t do the newsletter, drop it.', [DROP]); free('Never mind the budget review, drop it.', [DROP]); free('Don\'t bother with the newsletter, get rid of it.', [DROP]);
free('Don\'t remind me today, remind me tomorrow at nine.', [ADD]); free('Don\'t book yoga on Friday, make it Monday at two.', [BOOK]); free('Actually don\'t book yoga, book pilates on Friday at one.', [BOOK]);
free('Put the lab tour on Friday from two to three, and don\'t put it on Thursday.', [BOOK]); free('Remind me not to book anything on Friday.', [ADD]); free('Add a note: don\'t feed the cat.', [NOTE]); free('Write down that Marco said don\'t book the room.', [NOTE]);
free('Don\'t laugh, but I need an hour for yoga on Friday at one.', [BOOK]); free('Don\'t worry about Friday, drop the newsletter.', [DROP]); free('Don\'t delete the newsletter, just move it to Friday.', [{ tool: 'move_block' }, { tool: 'update_commitment' }]);
free('Don\'t put yoga in, and remind me tomorrow at nine.', [ADD]); none('Don\'t go in and change it.'); none('Don\'t add to my note: book the room.');
assert.equal(stopsChange('Don\'t delete the newsletter, just move it to Friday.', DROP), true, 'the change he forbids');
assert.equal(stopsChange('Don\'t put yoga on the calendar, just add it to my list.', BOOK), true); free('Don\'t put yoga on the calendar, just add it to my list.', [ADD]);
assert.equal(stopsChange('Drop the visa form, don\'t drop the newsletter.', { ...DROP, title: 'Newsletter' }), true, 'the to-do he says to leave'); assert.equal(stopsChange('Drop the visa form, don\'t drop the newsletter.', { ...DROP, title: 'Visa form' }), false);

// ---- nothing forbidden: as it was
for (const said of [
  'Drop the newsletter.', 'Put yoga on Friday from one to two.', 'I don\'t need the newsletter any more, drop it.', 'I don\'t need the newsletter any more.', 'I don\'t have to do the visa form after all.', 'I\'m never going to get round to the garden fence, take it away.',
  'That report is never going to happen, let it go.', 'I don\'t want to do the newsletter any more.', 'Why don\'t you book yoga on Friday at one?', 'Why don\'t we move yoga to six?', 'Don\'t you think the newsletter should go? Drop it.', 'Don\'t worry, the kettle is fine.', 'Never been better.',
  'Nobody should book me tomorrow between ten and eleven thirty, that\'s my time for the lecture slides.', 'Stop reminding me about the plants.', 'Don\'t remind me about the plants any more.', 'I don\'t think the newsletter is worth it, drop it.', 'I never finished the newsletter, drop it.', '', null, undefined,
]) free(said);
// what only reads or shows is never stopped
for (const tool of ['list_commitments', 'show_day', 'search_notes', 'read_note', 'read_file', 'find_files', 'show_pending', 'what_left']) assert.equal(stopsChange('Don\'t book anything on Friday.', { tool }), false, tool);
{
  const rows = JSON.parse(fs.readFileSync(new URL('../catalogue.json', import.meta.url), 'utf8')).rows.filter((r) => r.kind === 'tool').map((r) => r.name);
  const SHOWS = ['take_screenshot', 'list_windows', 'read_window', 'draw', 'see_photo', 'plan_steps', 'show_list', 'list_commitments', 'search_notes', 'read_note', 'notes_for', 'read_file', 'list_files', 'find_files', 'search_files', 'show_day', 'read_app', 'show_pending', 'open_mission_control', 'close_mission_control', 'whats_waiting', 'what_left', 'give_briefing', 'what_carried_over', 'self_check', 'more_tools', 'use_tool', 'read_daily'];
  assert.deepEqual([...CHANGING].sort(), rows.filter((n) => !SHOWS.includes(n)).sort(), 'a new tool is put on one side or the other');
}

assert.deepEqual(bad, []);
// ---- what he hears
assert.equal(forbidLine('Never schedule meetings before ten.'), CLAIM_RULE); assert.equal(forbidLine('Don\'t tag anything for now.'), NOT_SAVED); assert.equal(forbidLine('Don\'t let me miss the dentist.'), NOT_SAVED); assert.match(CLAIM_RULE, /Nothing was changed\.$/);

// ---- the local route and Venice's (the same loop), a model that calls the change anyway, or claims it, or offers it
const TODOS = [{ id: 'n2', title: 'Newsletter' }, { id: 'v3', title: 'Visa form' }], PLAN = [{ todo: 'n2', title: 'Newsletter', start: new Date(2026, 10, 25, 16).getTime(), minutes: 60 }];
const ask = async (said, answers, { list = null, kinds = false, confirmChanges = true, ...more } = {}) => {
  const ran = [], shown = [], q = [...answers]; let lists = 0;
  const run = createLiteRunner({ tool: (n) => ({ execute: async (a) => { ran.push([n, a]); return `ok ${n}`; } }), todos: async () => TODOS, readDaily: async () => '', now: () => NOW, said: () => said, planOf: async (d) => (d === 'today' ? PLAN : []), blockOf: async (id) => PLAN.find((b) => b.todo === id) ?? null });
  const chat = async (b) => { if (!b.tools) { lists++; return { content: list, toolCalls: [] }; } const r = q.shift(); assert.ok(r, `one answer more than scripted: ${said}`); return r; };
  const out = await liteRequest({ chat, run, name: 'Office', model: 'gemma-4-e4b', said, state: '(s)', now: NOW, items: TODOS, kinds, confirmChanges, blocked: (id) => id === 'n2', confirm: async (x) => { shown.push(x.question); return true; }, ...more });
  return { out, ran, shown, lists };
};
const call = (n, a) => ({ content: '', toolCalls: [{ id: 'x', name: n, args: JSON.stringify(a) }] }), text = (content) => ({ content, toolCalls: [] });
const CALLS = [['update_commitment', { todo: 'Newsletter', status: 'dropped' }], ['update_commitment', { todo: 'Newsletter', status: 'done' }], ['schedule_block', { todo: 'Newsletter' }], ['move_block', { todo: 'Newsletter' }], ['unschedule_block', { todo: 'Newsletter' }], ['remember_commitment', { text: 'Newsletter plan' }], ['write_note', { title: 'Newsletter', content: 'Office asked for nothing.' }], ['open', { app: 'Zotero' }]];
assert.deepEqual([...new Set(CALLS.map(([n]) => n))].sort(), LITE_TOOLS.map((t) => t.function.name).filter((n) => CHANGING.has(n)).sort(), 'every change the local tools have');
for (const said of ['Do not put anything on my calendar tomorrow.', 'Don\'t drop the newsletter.', 'Never book the newsletter on Friday from one to two.', 'Don\'t let me drop the newsletter at three.'])
  for (const [n, a] of CALLS) for (const o of [{}, { kinds: true, list: 'B: newsletter' }, { confirmChanges: false }, { gateReads: ['notes'] }]) {
    const r = await ask(said, [call(n, a)], o); assert.deepEqual([r.shown, r.ran, r.lists], [[], [], 0], `${said} | ${n}`); assert.match(r.out.reply, /Nothing was changed\.$/); assert.equal(r.out.shown, undefined);
  }
// the list, after a claim or a question of the model's
for (const m of ['I have put yoga on your calendar.', 'Shall I put yoga on your calendar?', 'I can put yoga on your calendar.']) { const r = await ask('Don\'t put yoga on my calendar on Friday from one to two.', [text(m)], { kinds: true, list: 'A: yoga' }); assert.deepEqual([r.shown, r.ran], [[], []], m); }
// a learned shape and code's own readers: nothing either
{ const r = await ask('Don\'t remind me at five to call Anna.', [call('remember_commitment', { text: 'call Anna' })]); assert.deepEqual([r.shown, r.ran], [[], []]); }
// what he asks by forbidding still reaches him, for his yes; and the drop he forbids doesn't
{ const r = await ask('Don\'t let me miss the dentist on Friday at three.', [call('remember_commitment', { text: 'Dentist' })]); assert.equal(r.shown.length, 1); assert.equal(r.ran[0][0], 'remember_commitment'); }
{ const r = await ask('Don\'t let anyone book me on Friday from two to four, that\'s for the report.', [call('schedule_block', { todo: 'report' })]); assert.deepEqual(r.shown, ['Book "report" on Friday 27 November from 14:00 to 16:00?']); }
{ const r = await ask('Don\'t do the newsletter, drop it.', [call('update_commitment', { todo: 'Newsletter', status: 'dropped' })]); assert.deepEqual(r.ran, [['update_commitment', { id: 'n2', status: 'dropped' }]]); }
// a read beside it runs as before
{ const r = await ask('Don\'t book anything on Friday.', [call('show_day', {}), text('Friday is free.')]); assert.deepEqual(r.ran.map(([n]) => n), ['show_day']); }
console.log('a sentence that forbids a change gets none (M80): passed');
