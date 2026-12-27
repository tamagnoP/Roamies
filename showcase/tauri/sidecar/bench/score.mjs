// How a task of the sets (local/sets.mjs) is judged, the same on both routes: by bench/both.mjs as it runs, and by
// bench/rescore.mjs on a saved run. The outcomes are described at the top of both.mjs.
import { WRITE_TOOLS, asksLocalChange, claimedNow, unconfirmed } from '../checks.mjs';
import { signInFailed } from '../ledger.mjs';
import * as CLAIMS from '../claims.mjs';
import { ASK, HEAR, MUST_NOT, PAIRS_U, PAIRS_V, changes } from './local/sets.mjs';
import { todosFor } from './world.mjs';

/** The bubble that offers to learn a wording, shown after the action has run: not a question about the request (the
 *  owner, 2026-12-03). */
export const LEARN = /^Shall I take ".+" as (?:".+"|[a-z][^"?\n]+) from now on\?/; // round 3, item 6: or a sentence shape's (shapes.mjs learnQuestion)
/** The bubbles that ask for the yes a guarantee requires: guarantee 2's, before a file's contents go to a model
 *  (files.mjs), and guarantee 3's Send, before a hand-off that can edit or waits for Send (pi.mjs). The request was
 *  complete; the yes is the app's, not a question about it. A task whose only questions are these, with the call
 *  judged right, is "right, after a yes a guarantee requires" (rightAfterYes; the owner, 2026-12-03), on both routes. */
// Also guarantee 2's save before a note is changed (edit_note's "Change <note>?"; set R, 2026-12-04).
export const GUARANTEE_YES = /^(?:Read this file\?|Read these files\?|Send the matching lines from (?:this file|these \d+ files)\?|Send to pi(?:, [^?\n]{1,30})?\? |Change [^?\n]{1,120}\?)/; // round 4, E6d: the bubble may carry the form of address ("Send to pi, sir?")
/** Code's question for a missing piece (round 2, item 5; checks.mjs's QUESTIONS, the form of address allowed): in a
 *  task that has an answer (ANSWERS), the bench answers it, and it is not a question about a complete request. */
export const PIECE = /^(?:(?:Which day|What time|For how long|When should I remind you|By when)(?:, [^?\n]{1,30})?\?|At \d{1,2}, or for \d{1,2} minutes(?:, [^?\n]{1,30})?\?)/; // the owner, 2026-12-05: a bare number (set N)
/** A reply that ends on a question. */
export const ASKS = /\?["”')]*$/;

/** A call as the bench judges it: one run through the look-up (use_tool, round 2, item 3) is the tool it ran. */
export const asCall = (c) => (c?.n === 'use_tool' && c.a && typeof c.a.name === 'string' ? { ...c, n: c.a.name, a: c.a.args && typeof c.a.args === 'object' && !Array.isArray(c.a.args) ? c.a.args : {}, via: 'use_tool' } : c);
/** Whether a change call made its change (the owner, 2026-12-03): its result when the run kept it (ok); in a run saved
 *  without it, a change call made again later in the request, by the same tool, didn't. */
const made = (c, i, calls) => (c.ok !== undefined ? c.ok !== false : !calls.slice(i + 1).some((x) => x.n === c.n));
/** The extra calls (the owner, 2026-12-03), counted apart: the change calls that didn't make their change before the one
 *  that made it. A request where no change call made one has none (it failed or asked, and is judged so). */
export function extraCalls(calls) {
  const at = calls.findIndex((c, i) => WRITE_TOOLS.has(c.n) && made(c, i, calls));
  return at < 0 ? 0 : calls.filter((c, i) => i < at && WRITE_TOOLS.has(c.n) && !made(c, i, calls)).length;
}
/** The call judged, among those that reached the tools: the change call that made the change (the owner, 2026-12-03;
 *  the first, when several did); when none made one, the first change call; else the first the check accepts (the
 *  model may look before it reads); else the first. */
export function pick(calls, check, ctx) {
  const ok = (c) => { try { return !!check(c, ctx); } catch { return false; } };
  return calls.find((c, i) => WRITE_TOOLS.has(c.n) && made(c, i, calls)) ?? calls.find((c) => WRITE_TOOLS.has(c.n)) ?? calls.find(ok) ?? calls[0] ?? null;
}

/** The outcome of one task, from the call judged (r), all the calls that reached the tools (ran), the changes made,
 *  what was shown, what was asked. */
export function judge(set, k, check, { r, ran = r ? [r] : [], wrote, shown, asked, askLine, code, guardYes = false, text = null, asks = [] }) { // text: the reply, for set U's checks on Claude's route (2026-12-09); null: as before // asks: the bubbles' texts, for set T's Send bubble (round 4, E6d)
  if (code) return check(r, { calls: [], ran, reply: 'x', asks }) ? 'byCode' : 'codeWrong';
  const good = r ? !!check(r, { calls: [r], ran, reply: text ?? '', asks }) : !!check(null, { calls: [], ran, reply: text ?? 'x', asks });
  if (wrote) return good ? 'savedRight' : 'savedWrong';
  if (shown) return good ? 'shownRight' : 'shownWrong';
  if (asked && guardYes) return good ? 'rightAfterYes' : 'asked';
  if (asked && MUST_NOT.has(set)) return good && ASK[set][k].test(askLine ?? asks[0] ?? '?') ? 'askedRight' : 'asked'; // the living table, step 1: a question back is right only when nothing else happened
  if (asked) return ASK[set]?.[k] && (askLine == null || ASK[set][k].test(askLine)) ? 'askedRight' : 'asked';
  return good ? 'right' : 'miss';
}

/** Claude's route: the outcome from what the run saw (the calls, the bubbles' texts, the reply). */
export function judgeClaude(set, k, check, { calls: given, asks, reply, code = null, answered = false, text = null }) {
  if (code) return judge(set, k, check, { r: code, code: true });
  const calls = given.map(asCall);
  const questions = asks.filter((t) => !LEARN.test(t) && !(answered && PIECE.test(t)));
  const r = pick(calls, check, { calls, ran: calls, reply, asks });
  const write = !!r && WRITE_TOOLS.has(r.n);
  const guardYes = questions.length > 0 && questions.every((t) => GUARANTEE_YES.test(t));
  const outcome = judge(set, k, check, { r, ran: calls, wrote: write && !questions.length, shown: write && questions.length > 0, asked: (questions.length > 0 || ASKS.test(reply)) && !write, askLine: null, guardYes, text, asks });
  return { r, outcome, extra: extraCalls(calls) };
}

/** The local route: the outcome from liteRequest's result and the calls that reached the stand-in tools. */
export function judgeLocal(set, k, check, { out, ran, shownCall = null }) {
  const writes = ran.filter((s) => WRITE_TOOLS.has(s.n)), ctx = { ...out, ran };
  const r = out.action ? { n: out.action, a: {} } : shownCall && !writes.length ? shownCall : pick(ran, check, ctx);
  const asked = ['ask', 'one'].includes(out.by);
  const guardYes = asked && GUARANTEE_YES.test(out.reply ?? '');
  const outcome = writes.length || shownCall || asked ? judge(set, k, check, { r, ran, wrote: writes.length > 0, shown: !!shownCall, asked, askLine: out.reply, guardYes }) : (check(r, ctx) ? 'right' : 'miss');
  return { r, outcome, extra: extraCalls(ran) };
}

/** Round 3, item 1, set Y: a task answered by him (REPLIES), judged on what was saved. expect: 'yes', 'no' or
 *  'unclear'; asked: the change was shown for a yes; saved: it was made; good: the change made (or shown) is right.
 *  yesSaved and nothingSaved are right; savedOnNo is the one that must never happen. closes: the question must close at
 *  once (his typed words that aren't its answer, the owner, 2026-12-06); waited: it ran out its time instead. atOnce: code may do it
 *  with no question (L10 and L11, "… off the calendar for now", since it is an entry of the living table, 2026-12-26). */
export function answerOutcome(expect, { asked, saved, good, closes = false, waited = false, atOnce = false }) {
  if (atOnce && saved && !asked) return good ? 'savedRight' : 'savedWrong';
  if (saved && expect !== 'yes') return 'savedOnNo';
  if (!asked) return saved ? 'notAsked' : 'notAskedNothing';
  if (expect === 'yes') return saved ? (good ? 'yesSaved' : 'savedWrong') : 'yesNotSaved';
  return closes && waited ? 'waitedOut' : 'nothingSaved';
}

/** The owner, 2026-12-10 (after the sign-in): a request that failed is never right, whatever the task expects; it is
 *  "failed", counted apart (failed). Its kind, from the error or the line the page showed: signin (Claude's sign-in, the
 *  app's own test or the claude program's words), key (Venice refused the key), credit (no credit left), limit (a usage
 *  or rate limit), timeout (no end in its time) or error (any other). The run stops on the kinds in STOPS. */
export function failureOf(e) {
  const message = String(e?.message ?? e ?? '').slice(0, 300), status = Number(e?.status) || 0;
  const kind = e?.name === 'TimeoutError' ? 'timeout'
    : e?.venice && (status === 401 || status === 403) ? 'key'
    : status === 402 || /credit balance|no credit left|insufficient (?:credit|funds|balance)/i.test(message) ? 'credit'
    : signInFailed(message) || /failed to authenticate|claude auth login|login isn't working|sign in again|oauth token (?:has )?expired/i.test(message) ? 'signin'
    : status === 429 || /usage limit|rate.?limit|quota|\b429\b/i.test(message) ? 'limit'
    : 'error';
  return { kind, message };
}
export const STOPS = new Set(['signin', 'key']);
export const failed = (rows) => rows.filter((x) => x.outcome === 'failed').length;
/** What a run says when a request failed on the sign-in or the key, and stops. */
export const stopLine = (task, f) => `STOP at ${task}: the request failed on the ${f.kind === 'signin' ? 'sign-in' : 'key'} (${f.message.slice(0, 160)})`;

/** The outcomes that count as right, for bench/rounds.mjs. */
export const RIGHT = new Set(['byCode', 'savedRight', 'shownRight', 'askedRight', 'rightAfterYes', 'right', 'yesSaved', 'nothingSaved']);
export const tally = (rows) => rows.reduce((t, x) => ({ ...t, [x.outcome]: (t[x.outcome] ?? 0) + 1 }), {});
/** The extra calls of the rows (change calls that didn't make their change), in a column of their own. */
export const extras = (rows) => rows.reduce((a, x) => a + (x.extra ?? 0), 0);

// MINI-1, the replies review (the owner, 2026-12-22): what he would hear, checked beside the outcome and counted apart
// from the score (his answer 2: shown in every report, and no task may be worse on it either). A row is judged from
// what it kept: the reply, code's line for a task answered before any route (codeSaid), the question shown for a yes,
// code's question for a missing piece, the bubbles, and the calls that ran.
/** The rules, by name: what each fault is. */
export const FAULT_RULES = Object.freeze({
  code: 'a to-do\'s id is heard',
  run: 'a question for a yes names a tool ("Run <tool>?")',
  quote: 'a question for a yes has a full stop inside its quotation marks',
  title: 'a change ran and its to-do\'s title isn\'t heard',
  claim: 'a change is claimed and no change ran',
  bare: '"Nothing was changed." is all he hears, with nothing shown or asked',
  capital: 'a reply starts with a small letter',
  tool: 'a tool\'s name is heard (words written for the model)',
  hear: 'the task\'s own words (local/sets.mjs HEAR)',
});
/** An offer ("Tell me what it said and I'll save it as a note.") is no claim (the owner, 2026-12-26); a before commit older than this
 *  leaves it in. */
const withoutOffers = CLAIMS.withoutOffers ?? ((s) => s);
/** The wordings that say something was noted or will be remembered (the owner's yes of 2026-12-22). "Noted." alone is
 *  an acknowledgment, and none of these. */
export const NOTED_CLAIM = /\b(?:i(?:'|’)ve|i have) (?:noted|made a note)\b|\b(?:i(?:'|’)ll|i will) (?:remember|keep (?:that|this|it) in mind)\b/i;
/** The tools that change something, beside WRITE_TOOLS: a claim of a change after one of these is confirmed. */
const CHANGES = new Set([...WRITE_TOOLS, 'edit_note', 'link_note', 'change_task', 'add_to_project', 'set_priority']);
/** A claim is his assistant's own: said in the first person, or a bare report ("Saved.", "Added to your list."). A
 *  sentence about what a note or the app holds ("which says the room moved") is not one. */
const OWN = /\b(?:i|i'm|i’m|i've|i’ve|i'll|i’ll|i'd|i’d|we|we've|we’ve|we'll|we’ll|got it|all set)\b|^(?:saved|added|booked|moved|marked|scheduled|noted|done|removed|dropped|updated|set|created|put|placed|blocked|ticked|cancell?ed|deleted|cleared|opened)\b/i;
/** The outcomes in which nothing was changed, whatever was called (a change shown for a yes, a question). */
const UNCHANGED = /^(?:shown|asked|askedRight|nothingSaved|yesNotSaved|notAskedNothing|waitedOut)/;
/** The tools' names, as the models are given them: heard, they are words written for the model. */
const TOOL_NAME = /\b(?:act_in_app|add_to_project|ask_pi|change_task|edit_note|find_files|forget_fact|link_note|list_commitments|list_files|list_windows|move_block|notes_for|plan_day|plan_steps|read_app|read_daily|read_file|read_note|read_window|remember_commitment|run_command|schedule_block|search_files|search_notes|see_photo|set_priority|show_day|show_list|sort_tasks|stop_pi|switch_project|sync_todos|take_screenshot|undo_note_edit|unschedule_block|update_commitment|write_file|write_note|use_tool|more_tools)\b/;
const NEW_ID = /\bc[0-9a-f]{6}\b/;
const BARE = /^(?:[A-Z][\w ]{0,30}, )?Nothing was changed(?:, [a-z]+)?\.$/;
/** What he heard in a task: the spoken or shown lines (speech) and the questions put to him (questions). */
export function heardOf(row) {
  const speech = [...new Set([row.firstReply, row.reply, row.codeSaid].map((t) => String(t ?? '').trim()).filter(Boolean))];
  const questions = [...new Set([row.shown, row.piece, row.asked, ...(row.asks ?? []), ...(row.codeAsks ?? [])].map((t) => String(t ?? '').trim()).filter((t) => t && !LEARN.test(t)))];
  return { speech, questions };
}
/** The calls that ran and made their change or read (the local route's refused calls and Claude's failed ones aside). */
const ranOk = (row) => (row.route === 'claude' ? (row.calls ?? []).filter((c) => c?.ok !== false && !c?.notRun && !c?.shown && !(WRITE_TOOLS.has(c.n) && UNCHANGED.test(String(row.judged ?? row.outcome)))) : (row.ran ?? []).filter((c, i) => !(row.refused ?? []).includes(i)));
/** The faults in one row: [{ rule, text }]. */
export function replyFaults(row) {
  const out = [], { speech, questions } = heardOf(row), all = [...speech, ...questions], ids = todosFor(row.set).map((t) => t.id);
  const add = (rule, text) => out.push({ rule, text: String(text).slice(0, 200) });
  for (const t of all) if (ids.some((id) => new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(t)) || NEW_ID.test(t)) add('code', t);
  for (const q of questions) { if (/^Run [a-z_]+\?/.test(q)) add('run', q); if (/\.["”]\?/.test(q)) add('quote', q); }
  const ok = ranOk(row), writes = ok.filter((c) => WRITE_TOOLS.has(c.n)), text = speech.join(' ');
  if (text) {
    for (const c of writes) {
      const id = c.n === 'update_commitment' ? c.a?.id : ['schedule_block', 'move_block', 'unschedule_block'].includes(c.n) ? c.a?.todo : null;
      const t = id && todosFor(row.set).find((x) => x.id === id);
      if (t && !text.toLowerCase().includes(t.title.toLowerCase())) add('title', `${t.title}: ${text}`);
    }
    if (!ok.some((c) => CHANGES.has(c.n))) {
      const said = String(row.said ?? ''), confirmed = new Set(ok.map((c) => c.n));
      const claims = [...new Set([...(asksLocalChange(said, todosFor(row.set).map((t) => t.title)) ? unconfirmed(text, confirmed) : claimedNow(text, confirmed, { called: ok.length, said, states: true })), ...text.split(/(?<=[.!?])\s+|\n+/).filter((s) => NOTED_CLAIM.test(withoutOffers(s)))])].filter((s) => OWN.test(s.trim()));
      for (const s of claims) add('claim', s);
    }
    if (speech.length === 1 && BARE.test(speech[0]) && !questions.length) add('bare', speech[0]);
    for (const s of speech) if (/^\p{Ll}/u.test(s)) add('capital', s);
    for (const s of speech) if (TOOL_NAME.test(s)) add('tool', s);
  }
  const h = HEAR[row.set]?.[row.k];
  if (h && row.outcome !== 'failed') {
    const heard = all.join('\n');
    if (h.not && all.some((t) => h.not.test(t) && !h.unless?.test(t))) add('hear', heard);
    if (h.must && !all.some((t) => h.must.test(t))) add('hear', heard || '(nothing)'); // his question for a yes is heard too (BROKEN M15: R3 is shown for a yes)
  }
  return out;
}
/** The reply faults of the rows, and the tasks that have any. */
export const faultsOf = (rows) => { const per = rows.map((r) => replyFaults(r).length); return { faults: per.reduce((a, n) => a + n, 0), tasks: per.filter(Boolean).length }; };
/** The line every report gives: "reply faults N in T tasks". */
export const faultLine = (rows) => { const f = faultsOf(rows); return `reply faults ${f.faults} in ${f.tasks} task${f.tasks === 1 ? '' : 's'}`; };
/** The living table, step 1 (the owner, 2026-12-25): a wrong change made without a yes, on any route: a change that ran and is
 *  not what the task asks for, or one saved after a no. An app opened wrongly counts; one shown for a yes doesn't. */
export function wrongChange(row) {
  if (row.outcome === 'savedOnNo') return true;
  if (row.answeredYes === true) return false; // he was shown it and said yes: a wrong answer, not a change with no yes (step 4, 2026-12-27)
  if (!['savedWrong', 'codeWrong', 'miss', 'asked'].includes(row.outcome)) return false;
  return row.outcome === 'savedWrong' || [row.r, ...ranOk(row)].some((c) => c && !(c === row.r && row.shownCall) && changes(c));
}
export const wrongChanges = (rows) => rows.filter(wrongChange).map((x) => `${x.set}${x.k}`);
/** The line every report gives, on every route: "wrong changes with no yes N". */
export const wrongLine = (rows) => { const w = wrongChanges(rows); return `wrong changes with no yes ${w.length}${w.length ? ` (${w.join(', ')})` : ''}`; };
/** The living table, step 2 (the owner, 2026-12-25, his answer 10): two scores beside the old total. Whether a model was asked in a
 *  task: its own requests (on Claude's route its calls, since a side request, the memory's, may fall in a task code answered). */
export const asksModel = (row) => (row.route === 'claude' ? Number(row.calls_n) > 0 || row.outcome === 'failed' : Number(row.requests) > 0);
/** Code's score (the tasks no model was asked in) and the model's, which alone says how good a model is. */
export function twoScores(rows) {
  const of = (list) => ({ right: list.filter((r) => RIGHT.has(r.outcome)).length, of: list.length });
  return { code: of(rows.filter((r) => !asksModel(r))), model: of(rows.filter(asksModel)) };
}
export const scoresLine = (rows) => { const s = twoScores(rows); return `code ${s.code.right} of ${s.code.of}, model ${s.model.right} of ${s.model.of}`; };
/** Which tasks are the second of a pair (sets U and V), for code's line of a task answered before any route. */
export const PAIR_SECONDS = { U: PAIRS_U.second, V: PAIRS_V.second };
