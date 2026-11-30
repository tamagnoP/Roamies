// Local-only build, feature 43 (queue item 8d): welcome back. After a real absence (no keyboard or mouse input for
// "welcomeBack.afterMinutes", by the shell's idle reading, presence.rs), when input comes again, one line worded by code
// says what happened meanwhile: what pi finished, the reminders that came due, and how many things wait in the quiet
// queue. Nothing happened: nothing is said. It is never queued (the owner, queue item 8, answer 4): when it can't be
// given (stood down, stand down ended by itself during the absence, a call, a request begun within SETTLE_SECONDS of the return,
// the hour's budget, the one-a-minute gap), it is dropped, and what it would have named stays where it was.
// What it gathers is kept in memory only, never written; the log gets counts and one-word reasons, never a title.

/** Input again after an absence: the idle reading drops below this. */
export const RETURN_IDLE_SECONDS = 5;
/** The greeting waits this long after the return: a request begun meanwhile drops it. */
export const SETTLE_SECONDS = 10;
/** Why a greeting was dropped, logged as one word. */
export const SKIP_WHY = ['nothing', 'stood', 'busy', 'away', 'call', 'budget', 'gap'];
const KEEP = 50;

const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "a", "a and b", "a, b, and c". */
const joined = (parts) => (parts.length < 3 ? parts.join(' and ') : `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}`);

/**
 * The line: pi, how each of pi's tasks ended ('done' | 'error' | 'stopped'); reminders, [{ due, text, private }];
 * queued, how many things wait. → { shown, said } or null when there is nothing to say. A private reminder is never
 * named; the said line is the shown one (company's neutral line takes its place in the speaker, feature 44).
 */
export function welcomeLine({ pi = [], reminders = [], queued = 0 } = {}) {
  const parts = [];
  const n = pi.length, bad = pi.filter((s) => s !== 'done').length;
  if (n === 1) parts.push(bad ? 'pi stopped with a problem' : 'pi finished');
  else if (n > 1) parts.push(`pi finished ${n} tasks${bad ? ` (${bad} with a problem)` : ''}`);
  if (reminders.length === 1) {
    const r = reminders[0], at = Number.isFinite(r.due) ? ` at ${hm(r.due)}` : '';
    parts.push(r.private || !oneLine(r.text) ? `a private reminder came due${at}` : `a reminder came due${at} (${oneLine(r.text)})`);
  } else if (reminders.length > 1) parts.push(`${reminders.length} reminders came due`);
  if (queued > 0) parts.push(`${plural(queued, 'thing')} ${queued === 1 ? 'is' : 'are'} waiting`);
  if (!parts.length) return null;
  const text = `Welcome back. While you were away, ${joined(parts)}.`;
  return { shown: text, said: text };
}

/**
 * settings(): loadSettings (its "welcomeBack"). log(kind, data): the activity log.
 * → { idle(seconds), piDone(status), reminded(list), standEnded(), gather(back), away() }
 */
export function createWelcome({ settings = () => ({}), log = () => {}, now = () => Date.now() } = {}) {
  let away = null, lastBack = -Infinity;
  const pis = [], reminders = [], stands = [];
  const keep = (list, x) => { list.push(x); if (list.length > KEEP) list.splice(0, list.length - KEEP); };
  const conf = () => { try { const w = settings().welcomeBack; return w && w.on === true ? w : null; } catch { return null; } };
  return {
    /** The shell's idle reading (seconds since the last input). → the return ({ since, at }) when input has come
     *  again after an absence, else null. Each absence gives at most one return, and starts no earlier than the last. */
    idle(seconds) {
      const c = conf();
      if (!c || !Number.isFinite(seconds)) { if (!c) away = null; return null; }
      const t = now();
      if (!away && seconds >= c.afterMinutes * 60) { away = { since: Math.max(t - seconds * 1000, lastBack) }; log('away_seen', {}); return null; }
      if (away && seconds < RETURN_IDLE_SECONDS) { const back = { since: away.since, at: t - seconds * 1000 }; away = null; lastBack = back.at; return back; }
      return null;
    },
    piDone(status) { keep(pis, { at: now(), status: ['done', 'error', 'stopped'].includes(status) ? status : 'error' }); },
    reminded(list) { for (const c of list ?? []) keep(reminders, { at: now(), due: Number.isFinite(c?.due) ? c.due : null, text: String(c?.text ?? ''), private: !!c?.private }); },
    /** Stand down ended (by: 'voice' | 'typed' | 'day'). Only an end by itself (the day turn) can fall in an absence:
     *  one by the owner's own words is his input, and the sidecar notes it a moment after the key or the last word, so
     *  it could land just inside the absence that follows and drop its greeting (the owner, 2026-11-30). */
    standEnded(by = 'day') { if (by !== 'voice' && by !== 'typed') keep(stands, now()); },
    /** What happened between the last input before the absence and the return. */
    gather(back) {
      const within = (t) => t >= back.since && t <= back.at;
      return { pi: pis.filter((p) => within(p.at)).map((p) => p.status), reminders: reminders.filter((r) => within(r.at)).map(({ due, text, private: p }) => ({ due, text, private: p })), stood: stands.some(within) };
    },
    away: () => !!away,
  };
}
