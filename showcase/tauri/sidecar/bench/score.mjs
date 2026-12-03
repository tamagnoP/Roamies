// How a task of the sets (local/sets.mjs) is judged, the same on both routes: by bench/both.mjs as it runs, and by
// bench/rescore.mjs on a saved run. The outcomes are described at the top of both.mjs.
import { WRITE_TOOLS } from '../checks.mjs';
import { ASK } from './local/sets.mjs';

/** The bubble that offers to learn a wording, shown after the action has run: not a question about the request (the
 *  owner, 2026-12-03). */
export const LEARN = /^Shall I take ".+" as ".+" from now on\?/;
/** A reply that ends on a question. */
export const ASKS = /\?["”')]*$/;

/** The call judged, among those that reached the tools: the first that changes something; else the first the check
 *  accepts (the model may look before it reads); else the first. */
export function pick(calls, check, ctx) {
  const ok = (c) => { try { return !!check(c, ctx); } catch { return false; } };
  return calls.find((c) => WRITE_TOOLS.has(c.n)) ?? calls.find(ok) ?? calls[0] ?? null;
}

/** The outcome of one task, from the call judged (r), all the calls that reached the tools (ran), the changes made,
 *  what was shown, what was asked. */
export function judge(set, k, check, { r, ran = r ? [r] : [], wrote, shown, asked, askLine, code }) {
  if (code) return check(r, { calls: [], ran, reply: 'x' }) ? 'byCode' : 'codeWrong';
  const good = r ? !!check(r, { calls: [r], ran, reply: '' }) : !!check(null, { calls: [], ran, reply: 'x' });
  if (wrote) return good ? 'savedRight' : 'savedWrong';
  if (shown) return good ? 'shownRight' : 'shownWrong';
  if (asked) return ASK[set]?.[k] && (askLine == null || ASK[set][k].test(askLine)) ? 'askedRight' : 'asked';
  return good ? 'right' : 'miss';
}

/** Claude's route: the outcome from what the run saw (the calls, the bubbles' texts, the reply). */
export function judgeClaude(set, k, check, { calls, asks, reply, code = null }) {
  if (code) return judge(set, k, check, { r: code, code: true });
  const questions = asks.filter((t) => !LEARN.test(t));
  const r = pick(calls, check, { calls, ran: calls, reply });
  const write = !!r && WRITE_TOOLS.has(r.n);
  const outcome = judge(set, k, check, { r, ran: calls, wrote: write && !questions.length, shown: write && questions.length > 0, asked: (questions.length > 0 || ASKS.test(reply)) && !write, askLine: null });
  return { r, outcome };
}

/** The local route: the outcome from liteRequest's result and the calls that reached the stand-in tools. */
export function judgeLocal(set, k, check, { out, ran, shownCall = null }) {
  const writes = ran.filter((s) => WRITE_TOOLS.has(s.n)), ctx = { ...out, ran };
  const r = out.action ? { n: out.action, a: {} } : shownCall && !writes.length ? shownCall : pick(ran, check, ctx);
  const asked = ['ask', 'one'].includes(out.by);
  const outcome = writes.length || shownCall || asked ? judge(set, k, check, { r, ran, wrote: writes.length > 0, shown: !!shownCall, asked, askLine: out.reply }) : (check(r, ctx) ? 'right' : 'miss');
  return { r, outcome };
}

export const tally = (rows) => rows.reduce((t, x) => ({ ...t, [x.outcome]: (t[x.outcome] ?? 0) + 1 }), {});
