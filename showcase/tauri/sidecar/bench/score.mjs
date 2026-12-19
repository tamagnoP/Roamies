// How a task of the sets (local/sets.mjs) is judged, the same on both routes: by bench/both.mjs as it runs, and by
// bench/rescore.mjs on a saved run. The outcomes are described at the top of both.mjs.
import { WRITE_TOOLS } from '../checks.mjs';
import { signInFailed } from '../ledger.mjs';
import { ASK } from './local/sets.mjs';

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
export const PIECE = /^(?:(?:Which day|What time|For how long|When should I remind you|By when)(?:, [^?\n]{1,30})?\?|At \d{1,2}, or for \d{1,2} minutes\?)/; // the owner, 2026-12-05: a bare number (set N)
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
 *  once (his typed words that aren't its answer, the owner, 2026-12-06); waited: it ran out its time instead. */
export function answerOutcome(expect, { asked, saved, good, closes = false, waited = false }) {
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
