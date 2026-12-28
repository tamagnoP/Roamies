// "Undo" (the owner, 2026-12-28; docs/reports/mini/undo.md; round 4, A5): a change code made from his words is done at once and announced,
// and "undo" or "undo that", said or typed alone, puts the last one back as it was. By code, on every route, with no model asked.
// Never a change he said yes to, never anything sent to pi, and nothing is ever deleted in Super Productivity: a to-do he had just made is
// taken off the list, and its task there goes the way of any dropped one.
// What was there before the change is noted by code before it runs, in memory only, for limits.mentionedMinutes; the newest change takes the
// place of the one before, so an older one is never put back in its stead. Pure: the caller reads the state and writes it.
import { hm, dayWords } from './when.mjs';
import { saidAlone } from './phrases.mjs';

export const UNDO_PHRASES = Object.freeze(['undo', 'undo that', 'undo it', 'undo this', 'undo that one', 'undo the last one', 'undo the last change', 'undo that last change'].map((p) => Object.freeze(p.split(' '))));
export const isUndoAsk = (text, fill) => saidAlone(text, UNDO_PHRASES, fill);

/** What is noted of a to-do. */
export const FIELDS = Object.freeze(['status', 'due', 'start', 'minutes', 'urgent', 'important']);
const pick = (x) => (x ? Object.fromEntries(FIELDS.map((f) => [f, x[f] ?? null])) : null);
const same = (a, b, fields = FIELDS) => fields.every((f) => (a?.[f] ?? null) === (b?.[f] ?? null));
/** The fields that say where a block is count only while there is one. */
const block = (x) => (x?.start == null ? null : `${x.start}/${x.minutes ?? null}`);

export const NOTHING_TO_UNDO = 'There\'s no change of mine to undo. Nothing was changed.';
export const UNDO_YES = 'The last change was one you said yes to, so I leave it. Say what it should be. Nothing was changed.';
export const UNDO_PI = 'I can\'t undo what went to pi. Nothing was changed.';
export const UNDO_CANT = 'I can\'t undo that one myself. Say what it should be. Nothing was changed.';
export const UNDO_FAILED = 'I couldn\'t undo all of that. Look at the list.';

/** The last change. read(id) → { title, private, status, due, start, minutes, urgent, important, remindedAt, … } or null (no such to-do).
 *  minutes() → limits.mentionedMinutes. */
export function createUndo({ read, minutes = () => 5, now = Date.now }) {
  let last = null;
  const fresh = () => (last && now() - last.at <= minutes() * 60_000 ? last : null);
  return {
    /** Before code's change to these to-dos (none for one it is about to make). → done(ids) to call once it was made */
    before(ids = []) {
      const was = new Map(ids.map((id) => [id, read(id)]));
      return (made = null) => {
        const list = [...was].map(([id, w]) => ({ id, was: w, is: pick(read(id)) })).filter((x) => x.was && !same(x.was, x.is));
        for (const id of [].concat(made ?? [])) if (!was.has(id) && read(id)) list.push({ id, was: null, is: pick(read(id)) });
        if (list.length) last = { at: now(), list };
        return list.length > 0;
      };
    },
    /** A change that "undo" leaves alone: 'yes' (shown for a yes), 'pi', 'note' (a note has its own way back), 'other'. */
    other(why) { last = { at: now(), why }; },
    clear() { last = null; },
    /** What "undo" does now. → { pass: true } (a note's change: the request goes on as before), { line } (nothing to do), or { list: [{ id,
     *  title, private, made, back: the fields to put back }] } */
    ask() {
      const l = fresh();
      if (l?.why === 'note') return { pass: true };
      if (!l) return { line: NOTHING_TO_UNDO };
      if (l.why) return { line: { yes: UNDO_YES, pi: UNDO_PI }[l.why] ?? UNDO_CANT };
      const out = [];
      for (const x of l.list) {
        const cur = read(x.id), name = nameOf(cur ?? x.was);
        const keep = x.was ? FIELDS.filter((f) => (x.was[f] ?? null) !== (x.is?.[f] ?? null)) : ['status'];
        if (keep.some((f) => ['urgent', 'important'].includes(f))) return { line: UNDO_CANT }; // a task's tags: guarantee 1 (the report)
        const moved = keep.some((f) => f === 'start' || f === 'minutes');
        if (x.was ? !keep.every((f) => (f === 'start' || f === 'minutes' ? block(cur) === block(x.is) : (cur?.[f] ?? null) === (x.is?.[f] ?? null))) : !cur || !same(cur, x.is, ['status', 'due']) || block(cur) !== block(x.is)) return { line: `${name} has changed since, so I left it as it is. Nothing was changed.` };
        if (moved && x.was.kept) return { line: UNDO_CANT };
        out.push({ id: x.id, title: (cur ?? x.was).title, private: !!(cur ?? x.was).private, made: !x.was, back: x.was ? { ...Object.fromEntries(keep.map((f) => [f, x.was[f] ?? null])), ...(moved ? { start: x.was.start ?? null, minutes: x.was.minutes ?? null } : {}), ...(keep.includes('due') ? { remindedAt: x.was.remindedAt ?? null } : {}) } : { status: 'dropped' } });
      }
      return { list: out };
    },
  };
}
const nameOf = (x) => (x?.private ? 'That to-do' : `"${String(x?.title ?? '').replace(/\s+/g, ' ').trim()}"`);
const spanOf = (b) => `${dayWords(b.start)}, ${hm(b.start)}${b.minutes ? ` to ${hm(b.start + b.minutes * 60_000)}` : ''}`;
const dueOf = (ms, dayEnd) => { const d = new Date(ms); return [dayEnd, 600].includes(d.getHours() * 60 + d.getMinutes()) ? dayWords(ms) : `${dayWords(ms)}, ${hm(ms)}`; };
/** The line for one to-do put back: what it is again. dayEnd: a due time at it, or at 10:00
 *  (store.mjs parseDue), is a day alone. */
export function undoneLine(x, { dayEnd = 1080 } = {}) {
  const n = nameOf(x), b = x.back;
  if (x.made) return `${n} is off the list again.`;
  const parts = [];
  if ('status' in b) parts.push(`${n} is ${b.status === 'open' ? 'open' : b.status} again.`);
  if ('due' in b) parts.push(b.due === null ? `${n} has no due time, as before.` : `${n} is due ${dueOf(b.due, dayEnd)}, as before.`);
  if ('start' in b) parts.push(b.start === null ? `${n} is off the calendar again. It is still on the list.` : `${'status' in b ? 'Its block' : `The block for ${n}`} is back: ${spanOf(b)}.`);
  return parts.join(' ');
}
export const undoneLines = (list, o) => list.map((x) => undoneLine(x, o)).join(' ');
