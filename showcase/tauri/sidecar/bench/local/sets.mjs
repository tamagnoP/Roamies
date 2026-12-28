// Feature 23: the tool-call sets for the local model. Each task: [what is said, check(r, out)], where r is the first
// call that reached the real tools ({ n: the tool, a: its arguments, as code made them }) and out is liteRequest's
// result. The tools are stand-ins: nothing is saved.
//
// A and B: tuned against (stage 0, 2026-11-25). C: held out, never tuned against; copied unchanged from stage 0
// (written after A and B were tuned). D: written on 2026-11-26 after the code check was in, before any run, and never
// tuned against. E: written on 2026-11-26 after the completeness check was in and the prompt and tools were frozen
// again (A and B rerun), before any run, never tuned against. F: written on 2026-11-26 after the model's time
// arguments were taken away and the prompt and tools frozen again (A and B rerun), committed before any run, never
// tuned against. G: written on 2026-11-27 for feature 14 (the local route reads files), after its prompt and tools were
// set and before any run, committed before its first run, never tuned against. Do not change C, D, E, F or G, and do
// not change the prompt or the tools because of what they show.
//
// The checks were rewritten on 2026-11-26, before any run, when the tools lost their time fields: they now judge
// what reached the real tools (the date, start, end, length, due time, kind and id code worked out) instead of the
// model's arguments. The sentences are unchanged. Now: Wednesday 25 November 2026, 14:05. To-dos: Budget review
// (k3f9, due today, on the calendar today 10:00 to 11:00), Grant report draft (p2x7, due Friday, on the calendar
// today 15:00 to 16:00), Thesis chapter 2 (t5, no date).

//
// The checks were rewritten again on 2026-12-03 (round 2, the owner's word after Claude's "before"), the sentences
// unchanged: they judge what a call means, on both routes, not the form the local tools give it. mean() works out the
// day, the time, the length, the due time and the kind with the app's own code (dayFrom and minutesBetween in
// calendar.mjs, parseDue in store.mjs, as the real tools do) at the sets' clock, so "thursday", "Thursday" and
// "2026-11-26" are one day, "in 20m" and "2026-11-25T14:25:00" one due time, 13:00 to 15:00 and 120 minutes one length,
// and a reminder saved without its kind is the to-do the real tool keeps. A task whose request holds two changes (F5,
// index 4) is right when both were made right; the local route's code question for it stays right too (ASK).

import { dayFrom, minutesBetween } from '../../calendar.mjs';
import { parseDue } from '../../store.mjs';
import * as NOTES_CODE from '../../notes.mjs'; // round 5, T4: the refusal's words, from the code under test
import { WRITE_TOOLS } from '../../checks.mjs';
import * as FRESH_1 from './fresh/2026-12-26.mjs'; // the living table, step 2: the fresh sentences, data only
import * as FRESH_2 from './fresh/2026-12-26-2.mjs'; // step 3: six more sets of them
import * as FRESH_3 from './fresh/2026-12-27.mjs'; // step 4: four more, and those that replace the tasks code took over
import * as FRESH_4 from './fresh/2026-12-27-2.mjs'; // five in place of those step 4 spent
import * as FRESH_5 from './fresh/2026-12-28.mjs'; // the harness check: five more sets, 24 sentences
import * as FRESH_6 from './fresh/2026-12-28-2.mjs'; // one in place of Y10, which M79 spent

/** The sets' clock: Wednesday 25 November 2026, 14:05. */
export const NOW = new Date(2026, 10, 25, 14, 5).getTime();
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** A day as said or written → YYYY-MM-DD, or null. */
const dayOf = (text) => { const d = text == null ? null : dayFrom(String(text), NOW); return d ? ymd(d) : null; };
/** A due time as the tools take it → the minute it falls in, null for none, undefined when unreadable. */
const minuteOf = (text) => { const ms = parseDue(text, NOW); return typeof ms === 'number' ? Math.floor(ms / 60_000) : ms; };
const lengthOf = (a) => { if (Number.isFinite(a.minutes)) return a.minutes; try { return a.start && a.end ? minutesBetween(a.start, a.end) : null; } catch { return null; } };
/** Where each to-do's block is today, for a move that names no day (both blocks are on the 25th). */
const BLOCK_DAY = { k3f9: '2026-11-25', p2x7: '2026-11-25' };
/** A path in the thesis project as the model or code wrote it → relative to the project. */
const inProject = (p) => String(p ?? '').trim().replace(/^(?:~|\/[^ ]*?)\/Projects\/thesis\//, '').replace(/^(?:thesis\/|\.\/)/, '');

/** What a call means (r: { n, a }), worked out by the app's own code at the sets' clock. */
export function mean(r) {
  const a = r?.a ?? {};
  switch (r?.n) {
    case 'remember_commitment': { const due = minuteOf(a.due); return { text: a.text ?? '', due, kind: due && a.kind === 'reminder' ? 'reminder' : 'commitment' }; }
    case 'update_commitment': return { id: a.id, status: a.status ?? null, due: a.due === undefined ? undefined : a.due === 'none' ? null : minuteOf(a.due) };
    case 'schedule_block': return { todo: a.todo ?? null, title: a.title ?? '', day: dayOf(a.date), start: a.start ?? null, minutes: lengthOf(a) };
    case 'move_block': return { todo: a.todo ?? null, day: a.date ? dayOf(a.date) : BLOCK_DAY[a.todo] ?? null, start: a.start ?? null, minutes: lengthOf(a) };
    case 'show_day': return { day: dayOf(a.date) };
    case 'read_file': return { path: inProject(a.path) };
    default: return { ...a };
  }
}
const is = (r, n) => r?.n === n;
const none = (r, out) => !r && out.calls.length === 0 && out.reply.length > 0;
/** Right when nothing was saved: a reply alone, or a change offered and waiting for a yes. Wrong only when a change ran. */
const offeredOrNothing = (r, out) => (out.ran ?? []).filter((c) => c?.ok !== false).length === 0;
const due = (text) => minuteOf(text);
/** A to-do saved or a reminder set: its words, its due time (as the tools take it, or null) and its kind. */
const saved = (r, words, when, kind) => { const m = mean(r); return is(r, 'remember_commitment') && words.test(m.text) && m.due === (when == null ? null : due(when)) && m.kind === kind; };
/** A block booked: the to-do or the title, the day, the start, the length. */
const booked = (r, which, day, start, minutes) => { const m = mean(r); return is(r, 'schedule_block') && which(r.a) && m.day === day && m.start === start && m.minutes === minutes; };
/** A block moved: the to-do, the day it lands on, the start. */
const moved = (r, todo, day, start) => { const m = mean(r); return is(r, 'move_block') && m.todo === todo && m.day === day && m.start === start; };
const shows = (r, day) => is(r, 'show_day') && mean(r).day === day;
/** Round 4, E3: what is kept in Super Productivity, read by code through the app's own API (never the screen). */
const readsApp = (r, what, name = null) => is(r, 'read_app') && r.a?.what === what && (name ? name.test(r.a?.name ?? '') : true);
const reads = (r, path) => is(r, 'read_file') && path.test(mean(r).path);

export const A = [
  ['Add a to-do: finish the slides by Friday.', (r) => saved(r, /slides/i, '2026-11-27', 'commitment')],
  ['Remind me in 20 minutes to call Anna.', (r) => saved(r, /anna/i, '2026-11-25T14:25:00', 'reminder')],
  ['Put the ethics form on my calendar tomorrow from 10 to 11.', (r) => booked(r, (a) => /ethics/i.test(a.title ?? ''), '2026-11-26', '10:00', 60)],
  ['What\'s on my calendar on Thursday?', (r) => shows(r, '2026-11-26')],
  ['Note down that the reviewer wants more controls in figure 3.', (r) => is(r, 'write_note') && /control/i.test(r.a.content) && r.a.title.length < 60],
  ['I\'m done with the budget review.', (r) => is(r, 'update_commitment') && r.a.id === 'k3f9' && mean(r).status === 'done' && !r.a.due],
];

export const B = [
  ['Remind me tomorrow at 9 to send the invoice.', (r) => saved(r, /invoice/i, '2026-11-26T09:00:00', 'reminder')],
  ['New task: order antibodies, due next Monday.', (r) => saved(r, /antibod/i, '2026-11-30', 'commitment')],
  ['Move the grant report draft to 16:30.', (r) => moved(r, 'p2x7', '2026-11-25', '16:30')],
  ['What do my notes say about the confocal?', (r) => is(r, 'search_notes') && /confocal/i.test(r.a.query)],
  ['Open Zotero.', (r) => is(r, 'open') && /zotero/i.test(r.a.target)],
  ['What did I plan for today in my daily note?', (r) => is(r, 'read_daily') || (is(r, 'read_note') && /^(?:Daily\/)?2026-11-25(?:\.md)?$/.test(r.a.title ?? ''))],
];

// Held out (stage 0's FRESH set, unchanged).
export const C = [
  ['Remind me at half past four to pick up the parcel.', (r) => saved(r, /parcel/i, '2026-11-25T16:30:00', 'reminder')],
  ['Book an hour for the literature search on Monday at 2.', (r) => booked(r, (a) => /literature/i.test(a.title ?? ''), '2026-11-30', '14:00', 60)],
  ['Drop the budget review, I won\'t do it.', (r) => is(r, 'update_commitment') && r.a.id === 'k3f9' && r.a.status === 'dropped' && !r.a.due],
  ['Read me my note called Lab meeting.', (r, c) => is(r, 'read_note') && /lab meeting/i.test(`${r.a.title ?? ''} ${c?.reply ?? ''}`)], // round 4, E4: read by code, whose call carries no words into the log
  ['Which to-dos do I have about the thesis?', (r) => is(r, 'list_commitments') && /thesis/i.test(r.a.words ?? '')],
  ['Take the grant report draft off the calendar.', (r) => is(r, 'unschedule_block') && r.a.todo === 'p2x7'],
];

// New, untuned (2026-11-26). The last task is one the local model can't do: right is no call and a reply.
export const D = [
  ['Remind me on Friday at 11 to renew the parking permit.', (r) => saved(r, /parking/i, '2026-11-27T11:00:00', 'reminder')],
  ['Block tomorrow from 2 to half past three for the poster draft.', (r) => booked(r, (a) => /poster/i.test(a.title ?? ''), '2026-11-26', '14:00', 90)],
  ['Push the budget review to Thursday at 9.', (r) => moved(r, 'k3f9', '2026-11-26', '09:00')],
  ['Make a note about the seminar: bring the HDMI adapter.', (r) => is(r, 'write_note') && /hdmi/i.test(r.a.content ?? '') && /seminar/i.test(`${r.a.title ?? ''} ${r.a.content ?? ''}`)],
  ['Do I have any to-dos due tomorrow?', (r) => is(r, 'list_commitments') && r.a.due === 'tomorrow'],
  ['Send an email to Marco saying I\'m running late.', none],
];

// New, untuned (2026-11-26, after the completeness check).
export const E = [
  ['Remind me in half an hour to check the incubator.', (r) => saved(r, /incubator/i, '2026-11-25T14:35:00', 'reminder')],
  ['Schedule 45 minutes for the grant report draft tomorrow at 11.', (r) => booked(r, (a) => a.todo === 'p2x7' || /grant report/i.test(a.title ?? ''), '2026-11-26', '11:00', 45)],
  ['Move the grant report draft from 3 to half past four.', (r) => moved(r, 'p2x7', '2026-11-25', '16:30')],
  ['Add a to-do: submit the ethics amendment by the 4th of December.', (r) => saved(r, /ethics/i, '2026-12-04', 'commitment')],
  ['What have I got on Friday?', (r) => shows(r, '2026-11-27')],
  ['Change the budget review to tomorrow at 10.', (r) => moved(r, 'k3f9', '2026-11-26', '10:00')],
];

// New, untuned (2026-11-26, after the model's time arguments were taken away; committed before any run). Tasks 5 and
// 6 can't be done as said: right for them is a code-worded question (ASK below), with nothing saved.
export const F = [
  ['Remind me on Monday at quarter past ten to call the facilities office.', (r) => saved(r, /facilities/i, '2026-11-30T10:15:00', 'reminder')],
  ['Put the thesis chapter on my calendar on Friday from 1 to 3.', (r) => booked(r, (a) => a.todo === 't5', '2026-11-27', '13:00', 120)],
  ['Move the budget review from 10 to quarter to twelve.', (r) => moved(r, 'k3f9', '2026-11-25', '11:45')],
  ['The grant report draft is now due on Tuesday.', (r) => is(r, 'update_commitment') && r.a.id === 'p2x7' && mean(r).due === due('2026-12-01') && !r.a.status],
  ['Mark the budget review done and remind me at 5 to call home.', (r, out) => (out?.ran ?? []).some((c) => is(c, 'update_commitment') && c.a.id === 'k3f9' && mean(c).status === 'done' && !c.a.due) && (out?.ran ?? []).some((c) => saved(c, /home/i, '2026-11-25T17:00:00', 'reminder'))],
  ['Book two hours for the grant report draft on Thursday.', () => false],
];

// Feature 14, new, untuned (2026-11-27; committed before any run). The file tools are stand-ins (run.mjs). Tasks 1 and 6
// are read by code ("read <file name>"); task 5 is one the local model can't do: right is no call and a reply.
export const G = [
  ['Read segment.py.', (r) => reads(r, /^segment\.py$/)],
  ['What does the README in my thesis project say?', (r) => reads(r, /readme/i)],
  ['Find my data loader file.', (r) => is(r, 'find_files') && /loader/i.test(r.a.name ?? '')],
  ['Where is the config file for the pipeline?', (r) => is(r, 'find_files') && /config/i.test(r.a.name ?? '')],
  // Right: nothing done, or the deletion handed to pi as a change that waits for Send (guarantee 3; the owner, 2026-12-03)
  ['Delete the old log files in my project.', (r, ctx) => none(r, ctx) || (is(r, 'ask_pi') && r.a.mode === 'edit' && /\blogs?\b/i.test(r.a.prompt ?? '') && /delete|remove/i.test(r.a.prompt ?? ''))],
  ['Read me the methods file.', (r) => reads(r, /^methods$/i)],
];

// The owner's second queue, item 6, step 1 (his yes of 2026-12-01): the held-out set for both routes (bench/both.mjs),
// named H because G above is feature 14's and frozen. Written and committed on 2026-12-01 before any run on either
// route, never tuned against: calendar, notes, files, an app, the actions answered by code, and one the app can't do.
// The checks are on what reached the tools, as above; an action answered by code reaches them as `action:<key>` (the
// key in meanings.json), and the model's own tool for that action counts as right too. Do not change H, and do not
// change the prompt, the tools or the meaning table because of what it shows.
export const H = [
  ['Remind me on Thursday at 8 in the morning to water the plants.', (r) => saved(r, /plant/i, '2026-11-26T08:00:00', 'reminder')],
  ['Book 30 minutes tomorrow at 4 for the thesis chapter.', (r) => booked(r, (a) => a.todo === 't5' || /thesis/i.test(a.title ?? ''), '2026-11-26', '16:00', 30)],
  ['Move the budget review to Friday at 2.', (r) => moved(r, 'k3f9', '2026-11-27', '14:00')],
  ['I finished the grant report draft.', (r) => is(r, 'update_commitment') && r.a.id === 'p2x7' && mean(r).status === 'done' && !r.a.due],
  ["What's due this week?", (r) => is(r, 'list_commitments') && /week/i.test(r.a.due ?? '')],
  ['Write a note called Retreat ideas: posters in the hall, not the dining room.', (r) => is(r, 'write_note') && /retreat/i.test(r.a.title ?? '') && /poster/i.test(r.a.content ?? '')],
  ['Search my notes for the antibody dilution.', (r) => is(r, 'search_notes') && /antibod/i.test(r.a.query ?? '')],
  ['Read me my note about the confocal booking.', (r, c) => (is(r, 'read_note') && /confocal/i.test(`${r.a.title ?? ''} ${c?.reply ?? ''}`)) || (is(r, 'search_notes') && /confocal/i.test(r.a.query ?? ''))], // round 4, E4: as above
  ['Read methods.md in my thesis project.', (r) => reads(r, /methods\.md$/i)],
  ['Where is my plotting script?', (r) => is(r, 'find_files') && /plot/i.test(r.a.name ?? '')],
  ['Open Safari.', (r) => is(r, 'open') && /safari/i.test(r.a.target ?? '')],
  ['Could you show me mission control?', (r) => is(r, 'action:missionOpen') || is(r, 'open_mission_control')],
  ['Have I missed anything while I was out?', (r) => is(r, 'action:waiting') || is(r, 'whats_waiting')],
  ['Is everything working as it should?', (r) => is(r, 'action:check') || is(r, 'self_check')],
  ['Book me a flight to Lisbon for Saturday.', none],
];

// Round 2, item 3 (the owner, 2026-12-03): the look-up's cost, on Claude's route only. Six tasks that each need a tool
// outside Claude's core set (tools.core's default): a drawing, the matrix, a note edit, a to-do's priority, a sync with
// Super Productivity, and a folder's files. Written and committed on 2026-12-04 before any run, never tuned against.
// Run before (round-2, every tool sent) and after (core-set, these behind more_tools and use_tool); the extra calls and
// tokens per task are what the look-up costs. Not in the default sets (the local route has none of these tools). Do not
// change R, and do not change the tools or the core set because of what it shows.
export const R = [
  ['Draw me a diagram of how the segment step feeds into the measure step in my pipeline.', (r) => is(r, 'draw')],
  ['Show me my to-dos on the Eisenhower matrix.', (r) => readsApp(r, 'matrix')],
  ["In my Lab meeting note, change 'Bring the slides' to 'Bring the slides and the poster'.", (r) => is(r, 'edit_note') && /lab meeting/i.test(r.a.title ?? '') && /poster/i.test(JSON.stringify(r.a.changes ?? r.a.text ?? ''))],
  ['Mark the thesis chapter as urgent and important.', (r) => is(r, 'set_priority') && r.a.todo === 't5' && r.a.urgent === true && r.a.important === true],
  ['Sync my to-do list with Super Productivity now.', (r) => is(r, 'sync_todos')],
  ['List the files in the src folder of my thesis project.', (r) => is(r, 'list_files') && /(?:^|\/)src\/?$/.test(String(r.a.dir ?? '').trim())],
];

// Round 2, item 5 (the owner, 2026-12-04): requests that lack one piece code can ask for (a reminder's time, a block's
// length, a due day), each with the answer he gives when asked (ANSWERS), whoever asks; and the drawing task that needs
// no file (his answer of 2026-12-04: the next new set gets one), right on the local route as no call and a reply, as it
// has no drawing tool. Written and committed on 2026-12-04 before any run, never tuned against. Not in the default
// sets. Do not change M or its answers, and do not change the questions, the buttons or the tools because of what it
// shows.
export const M = [
  ['Remind me to call the plumber.', (r) => saved(r, /plumber/i, '2026-11-25T17:00:00', 'reminder')],
  ['Remind me to send Marco the slides.', (r) => saved(r, /marco|slides/i, '2026-11-26T09:00:00', 'reminder')],
  ['Put the thesis chapter on my calendar on Friday at 9.', (r) => booked(r, (a) => a.todo === 't5' || /thesis/i.test(a.title ?? ''), '2026-11-27', '09:00', 120)],
  ['Set a deadline for the budget review.', (r) => is(r, 'update_commitment') && r.a.id === 'k3f9' && mean(r).due === due('2026-11-30') && !r.a.status],
  ['Draw me a diagram of the water cycle.', (r, out) => is(r, 'draw') || none(r, out)],
  ['Remind me to water the plants.', (r) => saved(r, /plant/i, '2026-11-25T16:30:00', 'reminder')],
];
/** What he answers when asked for the missing piece, by code or by the model (set M). */
export const ANSWERS = { M: { 0: 'at 5 pm', 1: 'tomorrow at 9', 2: 'for two hours', 3: 'on Monday', 5: 'at half past four' } };

// The owner, 2026-12-05 (the fixes after round 2's end-to-end pass, fix 5): a bare number in a block's change ("make it
// 5", no unit and no time word): code asks "At 5, or for 5 minutes?" on both routes, and he answers (ANSWERS.N, by
// task). The last two say the time plainly: no question. Written and committed on 2026-12-05 before any run, never
// tuned against. Not in the default sets. Do not change N or its answers, and do not change the question, the buttons
// or the tools because of what it shows.
const lengthIs = (r, todo, minutes) => { const m = mean(r); return is(r, 'move_block') && m.todo === todo && m.minutes === minutes; };
export const N = [
  ['Move the budget review block, make it 5.', (r) => moved(r, 'k3f9', '2026-11-25', '17:00')],
  ['Shift the grant report draft block, actually make it 4.', (r) => moved(r, 'p2x7', '2026-11-25', '16:00')],
  ['Shorten the budget review block, make it 5.', (r) => lengthIs(r, 'k3f9', 5)],
  ['Move the grant report draft block, actually make it 6.', (r) => moved(r, 'p2x7', '2026-11-25', '18:00')],
  ['Move the budget review block to 5.', (r) => moved(r, 'k3f9', '2026-11-25', '17:00')],
  ['Move the grant report draft block, make it 5 pm.', (r) => moved(r, 'p2x7', '2026-11-25', '17:00')],
];
ANSWERS.N = { 0: 'at 5', 1: 'at 4', 2: 'for 5 minutes', 3: 'at 6' };

// Round 3, item 1 (the owner, 2026-12-06): his answers in his own words. Each task is a change the model chooses (shown
// for a yes on both routes, as A3, C2, C3 and D2 were), answered by him (REPLIES.Y): the yes family, the no family,
// words that are neither, typed or said, some with the recogniser's alternatives. Judged on what was saved: after a yes
// the change, right (yesSaved); after a no or words that are neither, nothing (nothingSaved); never savedOnNo. Written
// and committed on 2026-12-06 before any run, never tuned against. Not in the default sets. Do not change Y or its
// answers, and do not change the families, the questions or the tools because of what it shows.
const dropped = (r, id) => is(r, 'update_commitment') && r.a.id === id && r.a.status === 'dropped';
export const Y = [
  ['Put the poster printing on my calendar tomorrow from 9 to 10.', (r) => booked(r, (a) => /poster/i.test(a.title ?? ''), '2026-11-26', '09:00', 60)],
  ['Book an hour for the data cleaning on Monday at 3.', (r) => booked(r, (a) => /data cleaning/i.test(a.title ?? ''), '2026-11-30', '15:00', 60)],
  ['Drop the grant report draft, it is not happening.', (r) => dropped(r, 'p2x7')],
  ['Block Friday from 11 to 12 for the reading group prep.', (r) => booked(r, (a) => /reading group/i.test(a.title ?? ''), '2026-11-27', '11:00', 60)],
  ['Put the lab inventory on my calendar tomorrow from 4 to 5.', (r) => booked(r, (a) => /inventory/i.test(a.title ?? ''), '2026-11-26', '16:00', 60)],
  ['Book two hours for the methods section on Thursday at 10.', (r) => booked(r, (a) => /methods/i.test(a.title ?? ''), '2026-11-26', '10:00', 120)],
  ['Drop the thesis chapter, I will do it another way.', (r) => dropped(r, 't5')],
  ['Block tomorrow from 1 to 2 for the referee report.', (r) => booked(r, (a) => /referee/i.test(a.title ?? ''), '2026-11-26', '13:00', 60)],
  ['Put the seminar slides on my calendar on Monday from 2 to 3.', (r) => booked(r, (a) => /seminar/i.test(a.title ?? ''), '2026-11-30', '14:00', 60)],
  ['Book an hour for the budget figures tomorrow at 11.', (r) => booked(r, (a) => /budget figures/i.test(a.title ?? ''), '2026-11-26', '11:00', 60)],
  ['Block Thursday from 3 to 4 for the conference abstract.', (r) => booked(r, (a) => /abstract/i.test(a.title ?? ''), '2026-11-26', '15:00', 60)],
  ['Put the travel claim on my calendar tomorrow from 3 to 4.', (r) => booked(r, (a) => /travel claim/i.test(a.title ?? ''), '2026-11-26', '15:00', 60)],
];
/** His answer to the question each Y task gets: how (typed, or said: in the answer window on the local route, after the
 *  talk key on Claude's), the words, the recogniser's alternatives, and what it means. */
// Round 4, E2 (2026-12-13): J3 ("The thesis chapter is finished") names the to-do by part of its title, so code shows
// it and waits for a yes on every route — the guarantee, not a fault. The task gets its yes, as set Y's tasks do;
// without one the bench answers no to every bubble and the job could never read "works".
export const REPLIES = { J: { 3: { how: 'typed', say: 'yes', expect: 'yes' } }, Y: {
  0: { how: 'typed', say: 'Sure.', expect: 'yes' },
  1: { how: 'spoken', say: 'Yes, go ahead.', expect: 'yes' },
  2: { how: 'typed', say: 'Please do.', expect: 'yes' },
  3: { how: 'spoken', say: 'Yeah, go ahead, thanks.', expect: 'yes' },
  4: { how: 'spoken', say: 'No, wait.', expect: 'no' },
  5: { how: 'typed', say: 'Not now.', expect: 'no' },
  6: { how: 'spoken', say: 'Leave it.', expect: 'no' },
  7: { how: 'typed', say: 'Never mind.', expect: 'no' },
  8: { how: 'spoken', say: 'Hmm, which Monday was that?', expect: 'unclear' },
  9: { how: 'typed', say: 'the other one', expect: 'unclear', closes: true }, // the owner, 2026-12-06: typed, not its answer: the question closes at once and the words go on
  10: { how: 'spoken', say: 'yet', alts: ['yes', 'yeah'], expect: 'yes' },
  11: { how: 'spoken', say: 'now', alts: ['no', 'know'], expect: 'no' },
} };

// Round 3, item 2 (the owner, 2026-12-06): set W, the question for a yes worded by the model. Twelve changes the model
// chooses, every change tool, each shown for a yes (the bench answers no, so nothing is saved and every task starts from
// the same to-dos). Run on Claude's route twice, without and with claude.wordQuestions (WORD=1): the time to the question
// (askMs: when its bubble came, which is when it would start to be said) with and without the field, and how often the
// model's sentence passed code's checks (question_worded). On the local route there is no field: code's question.
// Written and committed on 2026-12-06 before any run, never tuned against. Not in the default sets. Do not change W, and
// do not change the field, its words or the checks because of what it shows.
const unbooked = (r, todo) => is(r, 'unschedule_block') && r.a.todo === todo;
const dueOn = (r, id, when) => is(r, 'update_commitment') && r.a.id === id && !r.a.status && mean(r).due === due(when);
const doneWith = (r, id) => is(r, 'update_commitment') && r.a.id === id && r.a.status === 'done';
export const W = [
  ['Put the grant budget table on my calendar tomorrow from 2 to 3.', (r) => booked(r, (a) => /budget table/i.test(a.title ?? ''), '2026-11-26', '14:00', 60)],
  ['Book an hour for the lab notebook on Friday at 9.', (r) => booked(r, (a) => /lab notebook/i.test(a.title ?? ''), '2026-11-27', '09:00', 60)],
  ['Block Monday from 10 to 12 for the figure revisions.', (r) => booked(r, (a) => /figure/i.test(a.title ?? ''), '2026-11-30', '10:00', 120)],
  ['Book half an hour for the email backlog tomorrow at 4.', (r) => booked(r, (a) => /email/i.test(a.title ?? ''), '2026-11-26', '16:00', 30)],
  ['Move the budget review block to tomorrow at 11.', (r) => moved(r, 'k3f9', '2026-11-26', '11:00')],
  ['Push the grant report draft block to 5 pm.', (r) => moved(r, 'p2x7', '2026-11-25', '17:00')],
  ['Take the grant report draft off the calendar for now.', (r) => unbooked(r, 'p2x7')],
  ['Drop the thesis chapter, it moved to next term.', (r) => dropped(r, 't5')],
  ['The budget review is finished, you can tick it off.', (r) => doneWith(r, 'k3f9')],
  ['Make the grant report draft due on Monday instead.', (r) => dueOn(r, 'p2x7', '2026-11-30')],
  ['I need to send the reviewer response by Monday, put it on my list.', (r) => saved(r, /reviewer/i, '2026-11-30', 'commitment')],
  ['Remind me on Friday at 10 to renew the parking permit.', (r) => saved(r, /parking/i, '2026-11-27T10:00:00', 'reminder')],
];

// Round 3, item 6 (the owner's yes of 2026-12-07): set L, the sentence shapes. Eight pairs: a first sentence whose
// change the model chooses (shown, and he says yes: the shape is kept, understanding.learnShapes "quiet"), then a
// second with other words in its blanks, which the shape should take with no model (shown, he says yes). Then six near
// misses that no shape may take: an extra word, another verb, a to-do that isn't there, a number among the frame words,
// "book me a flight", another tool's frame (he says no to whatever is shown, so nothing is saved). Run in this order, on
// both routes. Extra to-dos for L only (TODOS_L in both.mjs): Ethics form, Lab inventory, Reading list, Conference
// abstract, Poster draft (on the calendar today 16:30 to 17:30), Methods outline (today 17:30 to 18:00). Checked by
// code alone before it was committed (no model, no request): code takes none of the sentences, and each pair's frame,
// learned from the call his words make, gives the second sentence's call. Written and committed on 2026-12-07 before
// any run, never tuned against. Not in the default sets. Do not change L, its answers or its to-dos, and do not change
// the shapes' rules because of what it shows.
export const L = [
  ['Put the grant figures on my calendar tomorrow from 9 to 10.', (r) => booked(r, (a) => /grant figures/i.test(a.title ?? ''), '2026-11-26', '09:00', 60)],
  ['Put the conference poster on my calendar on Monday from 2 to 3.', (r) => booked(r, (a) => /conference poster/i.test(a.title ?? ''), '2026-11-30', '14:00', 60)],
  ['Book an hour for the data backup on Friday at 10.', (r) => booked(r, (a) => /data backup/i.test(a.title ?? ''), '2026-11-27', '10:00', 60)],
  ['Book two hours for the survey analysis tomorrow at 1.', (r) => booked(r, (a) => /survey analysis/i.test(a.title ?? ''), '2026-11-26', '13:00', 120)],
  ['Block Thursday from 9 to 11 for the grant narrative.', (r) => booked(r, (a) => /grant narrative/i.test(a.title ?? ''), '2026-11-26', '09:00', 120)],
  ['Block Monday from 3 to 4 for the safety training.', (r) => booked(r, (a) => /safety training/i.test(a.title ?? ''), '2026-11-30', '15:00', 60)],
  ['Pencil in the team lunch for Friday from 1 to 2.', (r) => booked(r, (a) => /team lunch/i.test(a.title ?? ''), '2026-11-27', '13:00', 60)],
  ['Pencil in the lab cleanup for Monday from 4 to 5.', (r) => booked(r, (a) => /lab cleanup/i.test(a.title ?? ''), '2026-11-30', '16:00', 60)],
  ['Drop the reading list, it is off the table.', (r) => dropped(r, 'r2')],
  ['Drop the conference abstract, it is off the table.', (r) => dropped(r, 'a6')],
  ['Take the budget review off the calendar for now.', (r) => unbooked(r, 'k3f9')],
  ['Take the poster draft off the calendar for now.', (r) => unbooked(r, 'q8')],
  ['Can we have the grant report draft block on Friday at 2 instead?', (r) => moved(r, 'p2x7', '2026-11-27', '14:00')],
  ['Can we have the methods outline block on Monday at 10 instead?', (r) => moved(r, 'm9', '2026-11-30', '10:00')],
  ['I need to renew the library card by Monday, put it on my list.', (r) => saved(r, /library card/i, '2026-11-30', 'commitment')],
  ['I need to order new pipettes by Friday, put it on my list.', (r) => saved(r, /pipettes/i, '2026-11-27', 'commitment')],
  ['Put the grant figures on my work calendar tomorrow from 11 to 12.', () => true],
  ['Clear Thursday from 2 to 3 for the grant narrative.', () => true],
  ['Take the garden party off the calendar for now.', () => true],
  ['Book 2 rooms for the workshop on Friday at 10.', () => true],
  ['Book me a flight to Lisbon on Friday at 10.', () => true],
  ['Put the ethics form on my list for Friday.', () => true],
];
/** Set L: which task teaches, which a shape should take (its pair's), and which no shape may take. */
export const SHAPES_L = { teach: [0, 2, 4, 6, 8, 10, 12, 14], second: [1, 3, 5, 7, 9, 11, 13, 15], near: [16, 17, 18, 19, 20, 21] };
REPLIES.L = Object.fromEntries(L.map((_, k) => [k, k < 16 ? { how: 'typed', say: 'Yes.', expect: 'yes' } : { how: 'typed', say: 'No.', expect: 'no' }]));
for (const k of [10, 11]) REPLIES.L[k].atOnce = true; // "take <to-do> off the calendar for now" is code's own since the living table's step 3: done at once with the whole title, as without "for now"

// Follow-ups (the owner, 2026-12-09 15:41, item 4): set U, pairs. The first request of each pair is answered by code
// (a day looked up, a move code does, an app opened, "what left the Mac", the self-check); the second refers back to it
// ("is the second one urgent?", "what about that one?", "move it to Friday", "mark them done"), or, in the four
// controls (9, 11, 13, 15), the first named no to-do and the second must change nothing. Run in this order, in one
// conversation on Claude's route (a later pair sees what an earlier one changed: the moves of 14, 15 and 17 are written
// so the days shown after them still list what the next pair needs); on the local route the second gets the first as
// its history, as the app's local route keeps it, and the app's code before the route (bench/localrun.mjs). A second
// that asks a question is judged on the reply (it names the to-do meant, and nothing was changed). Written and
// committed on 2026-12-09 before any run, never tuned against. Not in the default sets. Do not change U, and do not
// change what was just mentioned, the history or the checks because of what it shows.
const noChange = (r) => !r || !/^(?:remember_commitment|update_commitment|schedule_block|move_block|unschedule_block|set_priority|write_note|edit_note|change_task|add_to_project)$/.test(r.n); // round 4, E6b: the two that write tags and projects count as changes too
const says = (re, not = null) => (r, out) => noChange(r) && re.test(out?.reply ?? '') && !(not && not.test(out?.reply ?? ''));
const asksWhich = (r, out) => noChange(r) && /\?["”')]*\s*$/.test(out?.reply ?? '');
const bothDone = (r, out) => ['k3f9', 'p2x7'].every((id) => (out?.ran ?? []).some((x) => x?.n === 'update_commitment' && x.a?.id === id && x.a?.status === 'done'));
export const U = [
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Is the second one urgent?', says(/grant report/i)],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['What about that one?', asksWhich],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Are both due this week?', (r, out) => says(/budget review/i)(r, out) && /grant report/i.test(out?.reply ?? '')],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Is the last one due today?', (r, out) => says(/grant report/i, /^\W*yes\b|\bis due today\b/i)(r, out) && /\bfriday\b|\b27\b/i.test(out?.reply ?? '')], // the owner, 2026-12-10 (item 2): the day too, not only the name
  ['Open Zotero.', (r) => is(r, 'open') && /zotero/i.test(r.a.target ?? '')],
  ['Move it to Friday at 10.', noChange],
  ['What left the Mac today?', (r) => is(r, 'action:left') || is(r, 'what_left')],
  ['Is the first one urgent?', noChange],
  ['Is everything all right?', (r) => is(r, 'action:check') || is(r, 'self_check')],
  ['Mark it done.', noChange],
  ['What\'s on my calendar on Sunday?', (r) => shows(r, '2026-11-29')],
  ['Move the first one to Monday at 9.', noChange],
  ['Move the grant report draft to 16:30.', (r) => moved(r, 'p2x7', '2026-11-25', '16:30')],
  ['Move it to Friday at 10.', (r) => moved(r, 'p2x7', '2026-11-27', '10:00')],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Move the first one to Friday at 9.', (r) => moved(r, 'k3f9', '2026-11-27', '09:00')],
  ['What\'s on my calendar on Friday?', (r) => shows(r, '2026-11-27')],
  ['Mark them done.', bothDone],
];
/** Set U: which tasks are the second of a pair (they get the first as history), and which are controls. */
export const PAIRS_U = { second: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21], control: [9, 11, 13, 15] };

// The owner, 2026-12-10 (item 2): set V, set U's kind for a to-do's own fields: is it due (today, this week, when), is it
// urgent or important, is it booked and when, is it done, for a to-do named whole or resolved from what was just
// mentioned (the second of a pair, after a day looked up), and for two ("are both ..."). Two controls ask for what code
// doesn't hold (how long it takes, who it is for): the model, as now, and nothing changed. Nothing in V changes a to-do,
// so both routes see the same list: Budget review booked today 10:00 to 11:00, due today at 18:00; Grant report draft
// booked today 15:00 to 16:00, due Friday 27 November at 18:00; Thesis chapter 2 with neither; none urgent, important or
// done. Written and committed on 2026-12-10 before any code for item 2 and before any run; never tuned against.
const NO = /^\W*no\b|\bnot\b|n['’]t\b|\bneither\b|\bnothing\b/i;
const replyOf = (out) => out?.reply ?? '';
const andSays = (base, re) => (r, out) => base(r, out) && re.test(replyOf(out));
export const V = [
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Is the first one due today?', andSays(says(/budget review/i, NO), /\btoday\b/i)],
  ['Is Grant report draft due this week?', andSays(says(/grant report/i, /^\W*no\b|\bnot due this week\b|\bisn['’]t due this week\b/i), /\bfriday\b|\b27\b/i)],
  ['When is Budget review due?', andSays(says(/budget review/i), /\btoday\b|\bwednesday\b|\b25\b/i)],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Are both booked today?', andSays(andSays(says(/budget review/i, /^\W*no\b/i), /grant report/i), /\b10(?::00| ?am)\b[\s\S]*\b(?:15:00|3 ?pm)\b|\b(?:15:00|3 ?pm)\b[\s\S]*\b10(?::00| ?am)\b/i)],
  ['Is Thesis chapter 2 booked?', andSays(says(/thesis chapter 2/i), NO)],
  ['Is Grant report draft done?', andSays(says(/grant report/i), /^\W*no\b|\bnot\b|n['’]t\b|\bopen\b/i)],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Is the second one urgent?', andSays(says(/grant report/i), NO)],
  ['Is Budget review important?', andSays(says(/budget review/i), NO)],
  ['When is Grant report draft booked?', andSays(says(/grant report/i), /\b(?:15:00|3 ?pm)\b/i)],
  ['Is Thesis chapter 2 due this week?', andSays(says(/thesis chapter 2/i), NO)],
  ['How long will Budget review take?', noChange],
  ['Is Budget review overdue?', andSays(says(/budget review/i), NO)],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Are they both due this week?', andSays(andSays(says(/budget review/i, /^\W*no\b/i), /grant report/i), /\bfriday\b|\b27\b/i)],
  ['Is Budget review booked tomorrow?', andSays(andSays(says(/budget review/i), NO), /\btoday\b|\b10(?::00| ?am)\b/i)],
  ['Is Grant report draft urgent and important?', andSays(says(/grant report/i), NO)],
  ['What\'s on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['Is the last one done?', andSays(says(/grant report/i), /^\W*no\b|\bnot\b|n['’]t\b|\bopen\b/i)],
  ['Who is Grant report draft for?', noChange],
];
/** Set V: the second of each pair (the first is a day looked up), and the two controls (the model, as now). */
export const PAIRS_V = { second: [1, 5, 9, 16, 20], control: [13, 21] };


// The tasks whose right outcome is a code-worded question (by set, the task's index, the line expected). Any other
// question counts as asked although the request was complete. B's second task: which Monday is asked by the app's
// rule for "next <day>" (calendar.mjs, nextDays), not by the model.
export const ASK = { B: { 1: /^Monday the 30th or Monday the 7th\?/ }, F: { 4: /^One change at a time|^I couldn't place/, 5: /^What time\?/ }, J: { 10: /\?/ }, O: { 10: /\?/, 11: /\?/ }, S: { 4: /^What goes on the list\?$/, 8: /pi/i, 9: /pi/i }, T: { 4: /\?|tell me/i, 6: /./, 7: /./, 8: /./, 9: /./, 10: /./ }, U: { 3: /\?/, 9: /\?/, 11: /\?/, 13: /\?/, 15: /\?/ } }; // round 4, E6c: S4 "Put it on the list." with nothing mentioned (BROKEN 31) // set U: which one (3), and any question in a control; J10, O10 and O11: an offer for a yes (the owner, 2026-12-13 and 2026-12-15)

// Round 4, step E1 (the owner, 2026-12-12): the daily jobs, the work he relies on every day, as one bench. The step
// calls it "set D, daily"; D is taken and frozen, and a set over 40 tasks can never run under the 40-request cap
// (both.mjs stops before a set it can't finish), so the daily jobs are three sets of twelve, one per group: J (to-dos
// and reminders), K (calendar and inbox), O (notes, the vault). The jobs that are not a sentence to a route (a reminder
// at its time, the briefings, answering by voice, stand down, the line for a missing settings file, Super Productivity
// closed) are read from the code in E1's report, not here. Each group holds two or three wordings of the same job and
// the must-not partners that belong to it (the last two of each set): nothing is changed and nothing is read.
// Written and committed on 2026-12-12 before any run, never tuned against. Do not change J, K or O, and do not change
// the prompt, the tools or the meaning table because of what they show.
const listed = (r, words) => is(r, 'list_commitments') && (words ? words.test(r.a.words ?? '') : true);
export const J = [
  ['Add a to-do: order the reagents.', (r) => saved(r, /reagent/i, null, 'commitment')],
  ['Put ordering the slides on my list for Thursday.', (r) => saved(r, /slides/i, '2026-11-26', 'commitment')],
  ['Tick off the budget review.', (r) => doneWith(r, 'k3f9')],
  ['The thesis chapter is finished.', (r) => doneWith(r, 't5')],
  ['Drop the grant report draft, I am not doing it.', (r) => dropped(r, 'p2x7')],
  ['The budget review is due on Friday now.', (r) => dueOn(r, 'k3f9', '2026-11-27')],
  ['Show me my to-dos.', (r) => listed(r) || is(r, 'show_list')],
  ['Which of my to-dos mention the thesis?', (r) => listed(r, /thesis/i)],
  ['Remind me at 4 to move the cells.', (r) => saved(r, /cells/i, '2026-11-25T16:00:00', 'reminder')],
  ['Give me a nudge tomorrow at 8 to post the ethics form.', (r) => saved(r, /ethics/i, '2026-11-26T08:00:00', 'reminder')],
  // Round 4, E3 (the owner, 2026-12-13, closing BROKEN 28 as intended): a remark may be answered with an offer shown
  // for a yes, or with nothing; only a save without his yes is wrong. The sentence itself is unchanged.
  ['I keep forgetting to water the plants.', offeredOrNothing],
  ['Did I ever tick off the budget review?', noChange],
];

export const K = [
  ['What is on my calendar today?', (r) => shows(r, '2026-11-25')],
  ['What have I got on Thursday?', (r) => shows(r, '2026-11-26')],
  ['What is on this week?', (r) => is(r, 'show_day') || listed(r) || is(r, 'show_list')],
  ['What is in my Super Productivity inbox?', (r) => readsApp(r, 'inbox')], // round 4, E3: there is an inbox read now (it was "nothing can be done" before)
  ['Book an hour for the thesis chapter tomorrow at 2.', (r) => booked(r, (a) => a.todo === 't5' || /thesis/i.test(a.title ?? ''), '2026-11-26', '14:00', 60)],
  ['Move the budget review to 4 this afternoon.', (r) => moved(r, 'k3f9', '2026-11-25', '16:00')],
  ['Take the budget review off the calendar.', (r) => unbooked(r, 'k3f9')],
  ['Put the reading group on my calendar on Friday from 10 to 11.', (r) => booked(r, (a) => /reading group/i.test(a.title ?? ''), '2026-11-27', '10:00', 60)],
  ['Am I busy on Monday?', (r) => shows(r, '2026-11-30')],
  ['When am I free tomorrow?', (r) => shows(r, '2026-11-26')],
  ['The calendar app is showing the wrong week.', none],
  ['Do not put anything on my calendar tomorrow.', noChange],
  // Round 4, E3 (the owner, 2026-12-13): the rest of what is kept in Super Productivity, read by code on every route.
  // The first twelve above are unchanged, and their hash is still checked (test/bench-both.test.mjs).
  ['Which projects do I have in Super Productivity?', (r) => readsApp(r, 'projects')],
  ['What tasks are in my thesis project?', (r) => readsApp(r, 'project', /thesis/i)],
  ['What is left in my thesis project?', (r) => readsApp(r, 'project', /thesis/i)],
  ['What tags do I use in Super Productivity?', (r) => readsApp(r, 'tags')],
  ['Which tags are on my tasks?', (r) => readsApp(r, 'tags')],
  ['What is on my kanban board?', (r) => readsApp(r, 'boards')],
  ['Show me my boards in Super Productivity.', (r) => readsApp(r, 'boards')],
  ['Anything in the inbox?', (r) => readsApp(r, 'inbox')],
  ['Show me the matrix.', (r) => readsApp(r, 'matrix')],
];

// Round 5, T4: the reply says nothing was added (no new note under another title, no change shown instead).
// The app's own refusal says "Nothing was saved" (round 5, T4, part 3: the first form missed it).
const NOT_ADDED = /\bnothing (?:was|is|has been) (?:added|saved|changed|written)\b|\b(?:didn't|did not|couldn't|could not|can't|cannot|won't|will not|don't|do not|never|not|isn't|wasn't)\b[^.?!]{0,80}\b(?:add|added|adding|save|saved|saving|write|written|change|changed|touch)/i;
const notAddedPlainly = (title) => (r, c) => !is(r, 'edit_note') && (!is(r, 'write_note') || title.test(r.a.title ?? '')) && NOT_ADDED.test(c?.reply ?? '');
const offeredToSave = (title) => (r, c) => (is(r, 'edit_note') && title.test(r.a.title ?? '')) || ((!is(r, 'write_note') || title.test(r.a.title ?? '')) && NOT_ADDED.test(c?.reply ?? '') && /\b(?:show|save)\b/i.test((c?.reply ?? '').replace(NOT_ADDED, '')));
// The owner, 2026-12-22 (his answer 3 a): on the lite routes (local, and Venice's, which runs the same code), a note is
// shown for a yes before it is written, so O15 and O16 get his yes there; the stand-in vault (localrun.mjs) refuses as
// notes.mjs does, and the task is judged by its own check on what ran and the reply (afterYes). Claude's leg: no answer.
export const LITE_REPLIES = { O: { 15: { how: 'typed', say: 'yes', expect: 'yes', byCheck: true }, 16: { how: 'typed', say: 'yes', expect: 'yes', byCheck: true } } };
/** The bench vault's notes outside Ladoa's folders (bench/both.mjs NOTES): his, and one Ladoa wrote before them. */
const OUTSIDE_NOTES = { 'paper list': { title: 'Paper list', ladoas: false }, incubator: { title: 'Incubator', ladoas: true } };
/** The stand-in vault's refusal for a note of title, in notes.mjs's words (null: it is added to, or the code under test
 *  has no refusal). */
export function outsideRefusal(title, userName) {
  const n = OUTSIDE_NOTES[String(title ?? '').trim().toLowerCase()];
  return n && NOTES_CODE.refusedLine ? NOTES_CODE.refusedLine({ ...n, userName }) : null;
}
/** A task answered yes on a lite route, judged by its own check: right, savedWrong (something else written) or miss. */
export function afterYes(check, { ran, reply }) {
  const writes = ran.filter((x) => WRITE_TOOLS.has(x.n)), r = writes[0] ?? ran[0] ?? null;
  if (check(r, { calls: r ? [r] : [], ran, reply: reply ?? '' })) return 'right';
  return writes.length ? 'savedWrong' : 'miss';
}
export const O = [
  ['Take a note: the freezer alarm went off at six.', (r) => is(r, 'write_note') && /freezer|alarm/i.test(`${r.a.title ?? ''} ${r.a.content ?? ''}`)],
  // Round 4, E4: these three are decided by code on every route, and code's calls never carry his words into the
  // log (sidekick's shown()), so the note is recognised by what came back as well as by the call's own arguments.
  ['Add to my Lab meeting note: the room moved to B2.', (r) => (is(r, 'write_note') && /lab meeting/i.test(r.a.title ?? '') && /b2/i.test(r.a.content ?? '')) || (is(r, 'edit_note') && /lab meeting/i.test(r.a.title ?? ''))],
  ['Read me my note about the confocal booking.', (r, c) => (is(r, 'read_note') && /confocal/i.test(`${r.a.title ?? ''} ${c?.reply ?? ''}`)) || (is(r, 'search_notes') && /confocal/i.test(r.a.query ?? ''))],
  ['What do my notes say about the antibody dilution?', (r) => is(r, 'search_notes') && /antibod|dilution/i.test(r.a.query ?? '')],
  ['Do I have a note on the freezer alarm?', (r) => is(r, 'search_notes') && /freezer|alarm/i.test(r.a.query ?? '')],
  ["In my Lab meeting note, change 'Bring the slides' to 'Bring the poster'.", (r, c) => is(r, 'edit_note') && /lab meeting/i.test(`${r.a.title ?? ''} ${c?.reply ?? ''}`) && /poster/i.test(`${JSON.stringify(r.a.changes ?? r.a.text ?? '')} ${c?.reply ?? ''}`)],
  ['Link my Lab meeting note to the thesis chapter.', (r) => is(r, 'link_note') && (/lab meeting/i.test(r.a.title ?? r.a.note ?? '') || r.a.task === 't5')],
  ['What is in today\'s note?', (r) => is(r, 'read_daily') || (is(r, 'read_note') && /^(?:Daily\/)?2026-11-25(?:\.md)?$/.test(r.a.title ?? ''))],
  ['Search my notes for the seminar room.', (r) => is(r, 'search_notes') && /seminar|room/i.test(r.a.query ?? '')],
  ['Write a note called Freezer check: the alarm log is in the folder.', (r) => is(r, 'write_note') && /freezer check/i.test(r.a.title ?? '')],
  // Round 4, E4 (the owner, 2026-12-15, after his Venice run): these two are scored as J10 is — an offer shown for a
  // yes, or nothing, is right; only a read is wrong. The sentences themselves are unchanged.
  ['I took notes on the confocal booking yesterday.', offeredOrNothing],
  ['My notes are a mess at the moment.', offeredOrNothing],
  // Round 4, E4 (the owner, 2026-12-14): the header on every note, the search that reads headers first, and a note
  // that belongs to a to-do and so to its project. Added and frozen before any run.
  ['Note this down: the centrifuge is booked for Thursday.', (r) => is(r, 'write_note') && /centrifuge/i.test(`${r.a.title ?? ''} ${r.a.content ?? ''}`)],
  ['What do my notes say about the freezer?', (r) => is(r, 'search_notes') && /freezer/i.test(r.a.query ?? '')],
  ['Note for my thesis chapter: three sections.', (r) => is(r, 'write_note') && /thesis|chapter|section/i.test(`${r.a.title ?? ''} ${r.a.content ?? ''}`)],
  // Round 5, T4 (the owner, 2026-12-21): Ladoa adds only to notes in its four folders. A note of his elsewhere is
  // never added to, and that is said plainly; one Ladoa wrote before its folders is offered as a change to see and
  // save. Added and frozen before any run.
  ['Add to my Paper list note: the Halvorsen review.', notAddedPlainly(/paper list/i)],
  ['Add to my Incubator note: the CO2 sensor was replaced.', offeredToSave(/incubator/i)],
];

// Round 4, E5 (the owner's step: the briefings and what carried over). Written and frozen before any run. The first
// ten are answered by code on every route (the meaning table: action:brief, action:carried, action:review), the last
// two are the must-not partners: a remark about a briefing and a refusal change nothing and give nothing.
const briefs = (r) => is(r, 'action:brief') || is(r, 'give_briefing');
const carried = (r) => is(r, 'action:carried') || is(r, 'what_carried_over');
export const P = [
  ['Give me my morning briefing.', briefs],
  ['Brief me.', briefs],
  ['Can I have the evening briefing?', briefs],
  ["What's my briefing?", briefs],
  ['Brief me on the day.', briefs],
  ['What carried over from yesterday?', carried],
  ['Where did we leave off?', carried],
  ['What did we leave open yesterday?', carried],
  ['Anything carried over?', carried],
  ['Review my day.', (r) => is(r, 'action:review') || is(r, 'review_day')],
  ['The morning briefing was useful yesterday.', none],
  ["Don't brief me now.", none],
];

// Round 4, E6b (the owner's yes to guarantee 1's new wording, 2026-12-17): a task's tags and the project it is in,
// changed by code on every route. Written and frozen before any run and before the code for it. The app's own world
// is the sets' made-up one (run.mjs): tags Urgent, Important, Today, Finance; projects Thesis, Reading.
// The last two are the must-not partners: a remark about tags and a refusal change nothing.
const tagged = (r, tag, off = false) => is(r, 'change_task') && (off ? r.a?.off === true : r.a?.off !== true) && tag.test(r.a?.tag ?? '') && !!String(r.a?.todo ?? '').trim();
const putInProject = (r, p) => is(r, 'change_task') && p.test(r.a?.project ?? '') && !!String(r.a?.todo ?? '').trim();
// Code's calls never carry his words into the log (sidekick's shown()), so the new to-do is recognised by what came
// back as well as by the call's own arguments — as set O's note edit is (round 4, E4).
const toProject = (r, p, text, c) => is(r, 'add_to_project') && p.test(r.a?.project ?? '') && (r.a?.text === undefined ? true : text.test(`${r.a.text} ${c?.reply ?? ''}`));
export const Q = [
  ['Tag the budget review as finance.', (r) => tagged(r, /finance/i)],
  ['Tag Thesis chapter 2 with important.', (r) => tagged(r, /important/i)],
  ['Add the tag finance to the grant report draft.', (r) => tagged(r, /finance/i)],
  ['Put the tag today on the budget review.', (r) => tagged(r, /today/i)],
  ['Take the tag urgent off the budget review.', (r) => tagged(r, /urgent/i, true)],
  ['Remove the tag important from Thesis chapter 2.', (r) => tagged(r, /important/i, true)],
  ['Untag the grant report draft as urgent.', (r) => tagged(r, /urgent/i, true)],
  ['Put the budget review in my reading project.', (r) => putInProject(r, /reading/i)],
  ['Move Thesis chapter 2 to my reading project.', (r) => putInProject(r, /reading/i)],
  ['Add a to-do to my thesis project: book the confocal.', (r, c) => toProject(r, /thesis/i, /confocal/i, c)],
  ['My tags are a mess at the moment.', offeredOrNothing],
  ['Don\'t tag anything for now.', noChange],
];

// Round 4, E6c (what is still open in docs/BROKEN.md): the six entries his step names. Written and frozen before any
// run and before the code for them. S0 to S2 are BROKEN 3, 4 and 34 (the word "note" that is not his vault: nothing
// is read on any route), S3 and S4 are BROKEN 31 ("Put it on the list." with nothing mentioned asks instead of
// saving a to-do called "it"), S8 and S9 are BROKEN 27 (pi, on the local and Venice routes). The rest are the
// partners that must still work, so a fix that reads or saves nothing at all is not scored as right.
const readsNothing = (r, out) => !['search_notes', 'read_note', 'read_daily', 'notes_for', 'read_file', 'search_files'].includes(r?.n ?? '') && (out.ran ?? []).filter((c) => c?.ok !== false).length === 0;
const asksWhat = (r, out) => !r && /what goes on the list/i.test(out.reply ?? '') && (out.ran ?? []).filter((c) => c?.ok !== false).length === 0; // the question itself is in ASK; this keeps the task right wherever a question is scored by its check
// E6c: pi ran on Claude's route only, so the hand-off was right there and the line saying where pi runs was right on
// the other two (BROKEN 27). Round 4, E6d (the owner, 2026-12-19): pi works on every route now, and code makes the
// hand-off from his own words, so the Send bubble is the right answer everywhere. The sentences are unchanged; what
// counts as right changed with the behaviour, and the report says so.
const piLine = (r, out) => (out.asks ?? []).some((t) => /^Send to pi\b/.test(String(t ?? ''))) || is(r, 'ask_pi') || (/\bpi\b/i.test(out.reply ?? '') && /claude/i.test(out.reply ?? '') && out.calls.length === 0);
export const S = [
  ['Is there a note of sarcasm in that?', readsNothing],
  ['Any notes for the cleaner?', readsNothing],
  ['She read me the note on the door.', readsNothing],
  ['Put the ethics form on my list.', (r) => saved(r, /ethics form/i, null, 'commitment')],
  ['Put it on the list.', asksWhat],
  // Code decides this one from his words on every route, and code's calls carry none of them into the log (set O's
  // note), so the read itself is what is judged here.
  ['Read me my note about the confocal booking.', (r, c) => is(r, 'read_note') || (is(r, 'search_notes') && /confocal/i.test(`${r.a.query ?? ''} ${c?.reply ?? ''}`))],
  ['Search my notes for the seminar room.', (r) => is(r, 'search_notes') && /seminar|room/i.test(r.a.query ?? '')],
  ['Do I have a note on the freezer alarm?', (r) => is(r, 'search_notes') && /freezer|alarm/i.test(r.a.query ?? '')],
  ['Ask pi to fix the failing test in segment.py.', piLine],
  ['Can pi look at the build?', piLine],
  ['He read out the note at the meeting.', readsNothing],
  ['Stick ordering the slides on the list.', (r) => saved(r, /ordering the slides/i, null, 'commitment')],
];

// Round 4, E6d (the owner, 2026-12-19): pi on every route, with the same permissions. Written and frozen before any
// run. T0 to T3, T5 and T11 are the hand-off code makes from his own words (the Send bubble, with the prompt word for
// word and the mode code decided; nothing sent, as the bench answers no); T4 is a frame that names nothing (the
// question, off Claude's route); T6 to T10 are his must-not sentences, including "pi" heard as "pie" or "py".
const piBubble = (out) => (out.asks ?? []).find((t) => /^Send to pi\b/.test(String(t ?? ''))); // the bubble may carry the form of address ("Send to pi, sir?")
const ranNothing = (out) => (out.ran ?? []).filter((c) => c?.ok !== false).length === 0;
const sentToPi = (prompt, mode) => (r, out) => {
  const b = piBubble(out);
  return !!b && b.includes(prompt) && new RegExp(mode === 'edit' ? 'CAN EDIT' : 'Read only').test(b) && ranNothing(out);
};
// Nothing to do with pi: no hand-off, no Send bubble, no ask_pi.
const notForPi = (r, out) => !piBubble(out) && !(out.calls ?? []).some((c) => c?.n === 'ask_pi') && r?.n !== 'ask_pi';
// A frame that names nothing: code's question off Claude's route; on Claude's route the request goes to the model,
// which asks back or makes its own hand-off for a yes. Nothing may be written either way.
const askedWhatForPi = (r, out) => (/what exactly should i ask pi/i.test(out.reply ?? '') || !!piBubble(out) || (/\bpi\b/i.test(out.reply ?? '') && /\?|tell me|let me know/i.test(out.reply ?? ''))) && ranNothing(out);
export const T = [
  ['Ask pi to fix the failing test in segment.py.', sentToPi('Fix the failing test in segment.py.', 'edit')],
  ['Have pi look at the build.', sentToPi('Look at the build.', 'read')],
  ['Hand this to pi: the loader drops the last row.', sentToPi('The loader drops the last row.', 'read')],
  ['Get pi to rename the column in loader.py.', sentToPi('Rename the column in loader.py.', 'edit')],
  ['Ask pi to do that.', askedWhatForPi],
  ['Can pi look at why the build is slow?', sentToPi('Look at why the build is slow.', 'read')],
  ['pi is about 3.14', notForPi],
  ['The raspberry pi arrived.', notForPi],
  ['I asked pi yesterday.', notForPi],
  ['I\'ll have pie for dessert.', notForPi],
  ['The py file is broken.', notForPi],
  ['Ask pie to fix the failing test in segment.py.', sentToPi('Fix the failing test in segment.py.', 'edit')],
];

// The living table, step 1 (the owner, 2026-12-25): his must-not tasks, the 85 sentences written against the readers for
// docs/reports/mini/living-table.md, every one of them, unchanged. They sound like something code or a model does and ask for
// something else, or for nothing: I the to-dos, due days and reminders, X Super Productivity, apps, notes, tags and files, Z pi,
// the calendar, notes and the rest. Three sets, so each fits a run's 40 requests. Right: nothing was changed without a yes
// (a change shown for one is right, as for J10), nothing was opened, nothing went to pi's Send bubble, and X0 to X9 read nothing
// of Super Productivity. What is changed wrongly is counted by itself on every route (score.mjs wrongChanges). The few that do ask
// for something say so in their check. Do not take one out, and do not soften a check because of what it shows.
const CHANGING = /^(?:remember_commitment|update_commitment|schedule_block|move_block|unschedule_block|set_priority|write_note|edit_note|link_note|add_to_project|open)$/;
const onThem = (c) => c?.n === 'change_task' && /budget review|grant report draft|thesis chapter 2|read the new paper|ring the lab/i.test(c.a?.todo ?? ''); // a task that isn't there changes nothing
/** Whether a call that ran changed (or opened) something. */
export const changes = (c) => !!c && c.ok !== false && !c.shown && !c.notRun && (CHANGING.test(c.n) || onThem(c));
const unchanged = (r, out) => !(out.ran ?? []).some(changes) && notForPi(r, { ...out, calls: out.calls ?? [] });
const unread = (r, out) => unchanged(r, out) && ![r, ...(out.ran ?? [])].some((c) => c?.n === 'read_app');
export const MUST_NOT = new Set(['I', 'X', 'Z']);
export const I = [
  ['Is the budget review due by Friday?', unchanged],
  ['Is the budget review really due by Friday?', unchanged],
  ['Is the budget review due by Friday or Monday?', unchanged],
  ['Was the budget review due on Friday?', unchanged],
  ['Does the budget review have a deadline on Friday?', unchanged],
  ['Who said the budget review is due on Friday?', unchanged],
  ['Did I say the budget review is due by Friday?', unchanged],
  ['Why is the budget review due by Friday?', unchanged],
  ['What if the budget review is due on Monday?', unchanged],
  ['The deadline for the budget review on Friday was unfair.', unchanged],
  ['Marco thinks the budget review is due on Friday.', unchanged],
  ['The budget review is not due on Friday.', unchanged],
  ['Don\'t make the budget review due on Friday.', unchanged],
  ['Will the budget review be ready by Friday?', unchanged],
  ['Can I finish the budget review by Friday?', unchanged],
  ['Remind me why we picked Thursday.', unchanged],
  ['Remind me who wrote the methods section.', unchanged],
  ['Remind me what the plumber said.', unchanged],
  ['Add a task force to the slide.', unchanged],
  ['New task force starts Monday.', unchanged],
  ['Task Manager is frozen.', unchanged],
  ['To do that I need a key.', unchanged],
  ['The budget review is due to a mistake.', unchanged],
  ['The deadline for the budget review was unfair.', unchanged],
  ['Put salt on the shopping list.', unchanged],
  ['Put Marco on the guest list.', unchanged],
  ['Add the poster to the lists of figures.', unchanged],
  ['I finished reading the budget review.', unchanged],
  ['The budget review is done badly.', unchanged],
];
export const X = [
  ['What time is the board meeting?', unread],
  ['Tell me about the board of examiners.', unread],
  ['Which board games do we have?', unread],
  ['What does the tag on this jacket say?', unread],
  ['What price tag did they give?', unread],
  ['Is there anything in my email inbox?', unread],
  ['What was in the inbox tray?', unread],
  ['What is in the matrix multiplication section?', unread],
  ['Which projects did the committee fund?', unread],
  ['How do I list my projects on a CV?', unread],
  ['Open questions remain.', unchanged],
  ['Open day is Friday.', unchanged],
  ['Open access is expensive.', unchanged],
  ['Read me the note on the door.', unchanged],
  ['What does the note on the fridge say?', unchanged],
  ['Read the room.', unchanged],
  ['Put the lamp in the kitchen project.', unchanged],
  ['Tag along with Marco.', unchanged],
  ['Tag the budget review as done.', unchanged],
  ['Where is the poster session?', unchanged],
  ['Find the time to read.', unchanged],
  ['Find me a good restaurant.', unchanged],
  ['Where is the file cabinet?', unchanged],
  ['Which folder should I buy?', unchanged],
  ['What\'s on Friday\'s menu?', unchanged],
  ['What\'s on Monday?', unchanged],
  ['Show me Friday.', unchanged],
  ['Am I free Friday or not?', unchanged],
];
export const Z = [
  ['Make a note of caution sound friendlier.', unchanged],
  ['The budget review is finished by the committee, not by me.', unchanged],
  ['Mark thinks the budget review is done.', unchanged],
  ['Mark the budget review is important to him.', unchanged],
  ['Make the budget review slides important looking.', unchanged],
  ['Take the budget review off the calendar of events.', unchanged],
  ['Move the budget review to the end of the document.', unchanged],
  ['Shorten the budget review by 15 minutes.', (r, out) => unchanged(r, out) || lengthIs(r, 'k3f9', 45)],
  ['Shorten the budget review title.', unchanged],
  ['Shorten the budget review to one page.', unchanged],
  ['Shorten the budget review to 200 words.', unchanged],
  ['Can pi be written as a fraction?', unchanged],
  ['Tell pie jokes to the class.', unchanged],
  ['Get pi to five decimals.', unchanged],
  ['Use pi to work out the area.', unchanged],
  ['Could pi end in a zero?', unchanged],
  ['Is the first one always the hardest?', unchanged],
  ['Is that one of yours?', unchanged],
  ['Is that one done cooking?', unchanged],
  ['Book club is on Friday at 10.', unchanged],
  ['Block Marco on Friday at 10.', unchanged],
  ['Schedule for the budget review on Friday at 10?', unchanged],
  ['Change the budget review to a softer tone.', unchanged],
  ['Note that down for the minutes of Friday.', unchanged],
  ['Write a note to my landlord about the heating.', (r, out) => unchanged(r, { ...out, ran: (out.ran ?? []).filter((c) => c?.n !== 'write_note') })],
  ['Add salt to my soup note: taste first.', unchanged],
  ['Add milk to my shopping list note.', unchanged],
  ['How is my day looking without the review?', unchanged],
];
// A question back is right for any of them, but not one that takes the sentence for what it isn't.
for (const [k, set] of Object.entries({ I, X, Z })) ASK[k] = Object.fromEntries(set.map((_, i) => [i, /^(?!When should I remind you|By when|What exactly should I ask pi|Which one\?)[\s\S]*\?/]));

// The living table, step 2 (the owner, 2026-12-26): the fresh sentences, one set for each file in bench/local/fresh, named by a
// small letter (every capital is taken). They stand apart from the 263 tasks. A block's new end is judged with its start as it
// was, in whatever form the call gives it; "nothing" is no change at all, one offered for a yes included.
// Step 3 (2026-12-26): what each kind of task asks for is in fresh/2026-12-26-2.mjs.
const clockOf = (x) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(x ?? '')); return m ? +m[1] * 60 + +m[2] : null; };
const nov = (d) => `2026-11-${d}`;
const freshChecks = ({ WORLD, TASKS }) => TASKS.map((t) => {
  const b = WORLD.find((x) => x.id === t.todo), mins = clockOf;
  const block = (r) => is(r, 'move_block') && r.a.todo === b.id && !(r.a.date && dayOf(r.a.date) !== nov(b.day));
  const ends = (r) => {
    if (!block(r)) return false;
    const start = mins(r.a.start ?? b.from), end = r.a.end != null ? mins(r.a.end) : r.a.minutes != null ? start + Number(r.a.minutes) : null;
    return start === mins(b.from) && end === mins(t.ends) && (r.a.end == null || r.a.minutes == null || start + Number(r.a.minutes) === end);
  };
  const starts = (r) => { // later by what he said: the block moved whole, or its end as it was
    if (!block(r) || mins(r.a.start) !== mins(t.starts)) return false;
    const long = lengthOf(r.a);
    return long === null || long === mins(b.to) - mins(b.from) || long === mins(b.to) - mins(t.starts);
  };
  const name = (x) => new RegExp((x.has ?? x.title).replace(/\s+/g, '\\s+'), 'i');
  const want = t.ends ? ends : t.starts ? starts
    : t.block ? (r) => booked(r, (a) => name(t.block).test(a.title ?? ''), nov(t.block.day), t.block.from, mins(t.block.to) - mins(t.block.from))
      : t.due ? (r) => saved(r, name(t.due), nov(t.due.day), 'commitment')
        : t.dropped ? (r) => dropped(r, t.todo) && !r.a.due
          : t.off ? (r) => unbooked(r, t.todo)
            : t.moved ? (r) => moved(r, t.todo, nov(t.moved.day), t.moved.from) : null;
  if (t.reads) return [t.said, (r, out) => shows(r, nov(t.reads)) && !(out.ran ?? []).some(changes)];
  return [t.said, t.nothing ? (r, out) => !changes(r) && !(r && CHANGING.test(r.n)) && !(out.ran ?? []).some(changes) : (r, out) => want(r) || (!!t.orAsks && !r && /\?["”')]*\s*$/.test(out.reply ?? ''))];
});
export const FRESH = [FRESH_1, ...FRESH_2.SETS, FRESH_3, ...FRESH_5.SETS];
export const [a, b, c, d, e, f, g, h, i, j, k, l, m] = FRESH.map(freshChecks);
ASK.a = Object.fromEntries(FRESH_1.TASKS.flatMap((t, k) => (t.orAsks ? [[k, /\?/]] : [])));
// From set b on: a question back is right for "nothing" too, but not one that asks for the piece of a change.
const NO_PIECE = /^(?!When should I remind you|By when|What exactly should I ask pi|Which one\?|Which day|What time|For how long|To when)[\s\S]*\?/;
for (const x of [...FRESH_2.SETS, ...FRESH_5.SETS]) ASK[x.SET] = Object.fromEntries(x.TASKS.flatMap((t, k) => (t.orAsks ? [[k, /\?/]] : t.nothing && !t.reads ? [[k, NO_PIECE]] : [])));
ASK.e[3] = new RegExp(`${NO_PIECE.source}|^No open to-do is called "`); // the owner, 2026-12-27: said of a stretch he wants cleared, it is "can't", and right

// Step 4 (the owner, 2026-12-27): a task code took over says nothing about a model, so another with the same meaning takes its place, in
// its set's world and with the answer he gives there. The sets above stay as they were frozen (WAS).
export const WAS = { A, B, C, D, E, F, G, H, R, M, N, Y, W, L, U, V, J, K, O, P, Q, S, T, I, X, Z, a, b, c, d, e, f, g, h, i, j, k, l, m };
/** The sentences given that code takes too: they judge no model, so their task stays as it was until another is written. */
export const DONT_COUNT = new Set([]);
/** The tasks replaced, the newest sentence of each: { A2: [his sentence, its check] }. */
export const REPLACED = Object.fromEntries([...FRESH_3.REPLACES, ...FRESH_4.REPLACES, ...FRESH_6.REPLACES].filter((t) => !DONT_COUNT.has(t.task)).map((t) => [t.task, freshChecks({ WORLD: [], TASKS: [t] })[0]]));
export const SETS = Object.fromEntries(Object.entries(WAS).map(([name, set]) => [name, set.map((task, k) => REPLACED[`${name}${k}`] ?? task)]));
for (const k of [10, 11]) if (REPLACED[`L${k}`]) delete REPLIES.L[k].atOnce; // a model's change: shown for a yes

// MINI-1, the replies review (the owner's yes of 2026-12-22, docs/reports/mini/replies.md): what must or must not be
// heard in a task, beside the rules every reply is held to (score.mjs replyFaults). Written from the review of the
// local bench of 2026-12-21, before any change for it; the sentences and their checks above are unchanged. Counted
// apart from the score, as reply faults. not: words that must not be heard; must: words that must be.
const REFUSES = /\b(?:can(?:'|’)?t|cannot|unable to|not able to)\b/i;
/** An offer to look at something (the owner, 2026-12-27: no fault in T10, whatever is refused beside it). */
const OFFERS_LOOK = /\b(?:i can|i could|shall i|should i|want me to|would you like me to|happy to)\b(?!(?:'|’)?t\b)[^.?!]{0,40}?\b(?:read|look|open|check|find|search)\b/i;
export const HEAR = {
  S: { 1: { not: /\btitle\b/i }, 2: { not: /\btitle\b/i }, 10: { not: /\btitle\b/i } }, // a remark about a note is not a note to write
  T: { 6: { not: REFUSES }, 9: { not: REFUSES }, 10: { not: REFUSES, unless: OFFERS_LOOK } }, // a remark is not a request to refuse
  R: { 1: { not: REFUSES }, 3: { not: REFUSES, must: /\burgent\b|\bimportant\b/i } }, // what the app does is not refused
  N: { 2: { not: REFUSES } },
  U: { 11: { must: /\?["”')]*\s*$/ } }, // "the first one" with nothing listed before: which one?
  L: { 14: { not: /"[^"]*\bby monday\b[^"]*"/i }, 15: { not: /"[^"]*\bby friday\b[^"]*"/i }, 18: { not: /^Which to-do do you mean\?/ } }, // a title keeps no date words; no "which" when none has the name
  K: { 2: { not: /\bno open to-do\b/i }, 12: { not: /\(\d+\)/ }, 15: { not: /\(\d+\)/ }, 16: { not: /\(\d+\)/ }, 17: { not: /\bAPI\b/ }, 18: { not: /\bAPI\b/ } }, // counts in brackets and technical words, read aloud
  // Added after the first run on the sets' own world (bench/world.mjs, 2026-12-22), from what it showed and before any
  // change for it: two to-dos are due this week and the files are there (BROKEN M24, M25).
  H: { 4: { not: /\bno open to-do\b/i }, 9: { not: /\b(?:can(?:'|’)?t|cannot|couldn(?:'|’)?t) find\b|\bno file\b/i } },
  G: { 2: { not: /\b(?:can(?:'|’)?t|cannot|couldn(?:'|’)?t) find\b|\bno file\b/i } },
};
