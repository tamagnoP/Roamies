// Ours (round 2, item 7: the rest of feature 39 on Claude's route). The changes Claude chooses to the to-dos and the
// calendar go through the same code layer as the local route's (checks.mjs), so Claude's route keeps the local route's
// checks and the local route doesn't change:
//   - Times and days read and placed by code: the times, days and lengths in his own sentence are read and placed by
//     the action's rules (readPlaces) and put in place of the model's. What his sentence doesn't hold (a request that
//     follows a question, "actually make it 5", a time code can't read) stays the model's. So does a length the model
//     gives for a block that is there, when it isn't the one he said (BROKEN M57; the owner, 2026-12-26): it may have
//     worked it out ("take twenty minutes off"), and he sees it before his yes. A new block's length is his words'.
//   - Reminders and due times by code: a reminder's or a to-do's due time from his words, "remind me" makes the kind a
//     reminder.
//   - One change per request: a model turn that calls two changes runs neither, and the request ends with code's line
//     asking for one at a time; a change that ran ends the request (sidekick.mjs, endsHere), so no second follows.
//   - Code-worded lines after every change: the line onecall.mjs words from the tool's result, alone in its turn or not.
//   - A change the model chose is shown for a yes (as on the local route): code's question, from the call as it would
//     run (changeQuestion: the to-do's title, the action, the times as code placed them); a no or no answer saves
//     nothing, and the request ends with "Nothing was changed.".
// Pure: no request, no file, no setting.
import { minutesBetween } from './calendar.mjs';
import { ACTION_OF, NOT_SAVED, ONE_AT_A_TIME, kindFor, readPlaces } from './checks.mjs';
import { NO_ANSWER } from './answers.mjs';
import { ymd } from './daily.mjs';

/** The tools whose calls by the model are checked here: those that change a to-do or the calendar. */
export const MODEL_CHANGES = new Set(['remember_commitment', 'update_commitment', 'schedule_block', 'move_block', 'unschedule_block']);
/** The arguments that are times, by tool. */
export const TIME_FIELDS = { remember_commitment: ['due'], update_commitment: ['due'], schedule_block: ['date', 'start', 'end', 'minutes'], move_block: ['date', 'start', 'end', 'minutes'], unschedule_block: [] };
/** What a turn's second change gets back instead of running: nothing was changed. */
export const ONE_CHANGE_RESULT = `Not run: one change per request. Nothing was changed. The app has told them: "${ONE_AT_A_TIME}"`;
/** What a change shown for a yes gets back when he said no or didn't answer: nothing was changed. */
export const NOT_SAVED_RESULT = `Not saved: the app showed them this change and they didn't say yes. Nothing was changed. The app has told them: "${NOT_SAVED}"`;
/** The owner, 2026-12-05: what a change shown for a yes gets back when its question ran out of time
 *  (limits.questionSeconds): nothing was changed, and the request ends with NO_ANSWER. */
export const NO_ANSWER_RESULT = `Not saved: the app showed them this change and the question ran out of time. Nothing was changed. The app has told them: "${NO_ANSWER}"`;
/** The owner, 2026-12-05: what a tool gets back when a question of its own inside a request (the calendar's, files'
 *  "read these?", forget) ran out of time: nothing was done, and the request ends with NO_ANSWER. */
export const QUESTION_LATE_RESULT = `Not done: the app asked them a question and it ran out of time. Nothing was changed. The app has told them: "${NO_ANSWER}"`;
export { NOT_SAVED, ONE_AT_A_TIME };

const pad = (n) => String(n).padStart(2, '0');
const isoAt = (ms) => { const d = new Date(ms); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const dueArg = (due) => (due.dayOnly ? ymd(new Date(due.ms)) : isoAt(due.ms));

/** The owner, 2026-12-05: new entries in one request, on Claude's route: when every change of a model turn is a new to-do
 *  or reminder (remember_commitment), two or three of them, they are shown together as one question and saved on one
 *  yes. calls: the turn's calls [{ id, name, args }]. → those calls, or null (one change at a time, as before). A change
 *  to an existing to-do or block stays one per request. */
export const MAX_NEW_ENTRIES = 3;
export function newEntries(calls) {
  if (!Array.isArray(calls)) return null;
  const changes = calls.filter((c) => MODEL_CHANGES.has(c.name));
  if (changes.length < 2 || changes.length > MAX_NEW_ENTRIES || !changes.every((c) => c.name === 'remember_commitment' && c.args && typeof c.args.text === 'string' && c.args.text.trim())) return null;
  return changes;
}
/** The one question for new entries: each as changeQuestion words it, its title and time. lines: those words. */
export function entriesQuestion(lines) {
  const all = lines.length === 2 ? 'both' : `all ${lines.length}`;
  return { shown: `Save ${all}?\n${lines.map((l) => `- ${l.replace(/\?$/, '')}`).join('\n')}`, spoken: `${lines.map((l) => l.replace(/\?$/, '')).join('; ')}. Save ${all}?` };
}
/** What the first call of new entries gets back once they were saved together, and the others. */
export const ENTRIES_RESULT = (line) => `Saved together, after one yes. The app has told them: "${line}"`;
export const ENTRY_WITH_OTHERS = 'Saved with the others in this turn, after one yes.';
export const ENTRY_NOT_SAVED = 'Not saved, with the others in this turn: they didn\'t say yes. Nothing was changed.';
/** Whether a model turn's calls change more than one thing: → the line asking for one at a time, or ''. */
export const twoChanges = (names) => ((names ?? []).filter((n) => MODEL_CHANGES.has(n)).length > 1 ? ONE_AT_A_TIME : '');

/** The length a call gives a block: { minutes } (minutes, or its start to its end), { minutes: null } for an end alone (its length
 *  is the block's to say), or null when it gives none. */
function ownLength(a) {
  if (Number.isFinite(Number(a.minutes)) && a.minutes != null && a.minutes !== '') return { minutes: Number(a.minutes) };
  if (!a.end) return null;
  try { return { minutes: a.start ? minutesBetween(a.start, a.end) : null }; } catch { return { minutes: null }; }
}
/** The model's call with code's times in place of its own, where his sentence holds them. said: his words in this
 *  request ('' for one the app made: nothing is placed); title: the to-do's title, so its words aren't read as times; booked: the to-do has a
 *  block, so its length is one the model may have worked out (move_block's always is).
 *  → { args, placed: [the fields code set], kept: [the time fields left as the model gave them] } */
export function placeModelTimes(name, args = {}, { said = '', now = Date.now(), hours = { dayStart: 540, dayEnd: 1080 }, title = '', booked = name === 'move_block' } = {}) {
  const a = { ...(args ?? {}) }, fields = TIME_FIELDS[name] ?? [], placed = [];
  if (!MODEL_CHANGES.has(name) || !String(said ?? '').trim()) return { args: a, placed, kept: fields.filter((f) => a[f] != null) };
  // "remind me": a reminder, whatever kind the model gave
  if (name === 'remember_commitment' && kindFor(said) === 'reminder' && a.kind !== 'reminder') { a.kind = 'reminder'; placed.push('kind'); }
  // a due time only where the model's call gives one, or makes a to-do; a status change takes no time
  if (name === 'update_commitment' && (a.status || a.due == null)) return { args: a, placed, kept: [] };
  if (!fields.length) return { args: a, placed, kept: [] };
  const action = ACTION_OF(name, a, said), r = readPlaces(action, said, { now, ...hours, title });
  const got = r.places ?? r.partial ?? null; // all of it, or what he said when a piece is missing; a time code can't place: none
  // BROKEN M57: a length the model gives a block that is there, other than the one he said, is the model's
  const own = booked ? ownLength(a) : null, mine = own && got?.minutes && own.minutes !== got.minutes ? own : null;
  const any = !!got && ['due', 'date', 'start', 'end', 'minutes'].some((f) => got[f] != null);
  if (r.places && any) for (const f of fields) if (!mine || !['minutes', 'end'].includes(f)) delete a[f]; // his sentence holds all of it: none of the model's times stay (none in it: the model's, from the conversation)
  if (got) {
    if (got.due) { a.due = dueArg(got.due); placed.push('due'); }
    if (got.date) { a.date = got.date; placed.push('date'); }
    if (got.start) { a.start = got.start; placed.push('start'); }
    if (got.end) { a.end = got.end; delete a.minutes; placed.push('end'); }
    if (got.minutes && !mine) { a.minutes = got.minutes; delete a.end; placed.push('minutes'); }
    if (mine?.minutes && a.end != null) { if (got.start) { a.minutes = mine.minutes; delete a.end; } else if (args.start) a.start = args.start; } // a start and an end that gave it: from his start, or as they were
  }
  return { args: a, placed, kept: fields.filter((f) => a[f] != null && !placed.includes(f)) };
}
