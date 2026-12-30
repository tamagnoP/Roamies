// "Undo" (the owner, 2026-12-28; docs/reports/mini/undo.md; round 4, A5): a change code made from his words is done at once and announced,
// and "undo" or "undo that", said or typed alone, puts the last one back as it was. By code, on every route, with no model asked.
// Never a change he said yes to, never anything sent to pi, and nothing is ever deleted in Super Productivity: a to-do he had just made is
// taken off the list, and its task there goes the way of any dropped one. Urgent, important, a tag and a project go back too (his yes to
// guarantee 1's words, 2026-12-30): a task's tags and its project are not kept here, so the calendar says what it changed (calendar.mjs
// changeTask, onWas) and writes it back (putBack), that tag or that project alone.
// What was there before the change is noted by code before it runs, in memory only, for limits.mentionedMinutes; the newest change takes the
// place of the one before, so an older one is never put back in its stead. Pure: the caller reads the state and writes it.
import { hm, dayWords } from './when.mjs';
import { saidAlone } from './phrases.mjs';
import { priorityWords } from './checks.mjs';

export const UNDO_PHRASES = Object.freeze(['undo', 'undo that', 'undo it', 'undo this', 'undo that one', 'undo the last one', 'undo the last change', 'undo that last change'].map((p) => Object.freeze(p.split(' '))));
export const isUndoAsk = (text, fill) => saidAlone(text, UNDO_PHRASES, fill);

/** What is noted of a to-do. */
export const FIELDS = Object.freeze(['status', 'due', 'start', 'minutes', 'urgent', 'important', 'sorted']);
const pick = (x) => (x ? Object.fromEntries(FIELDS.map((f) => [f, x[f] ?? null])) : null);
// Urgent, important and the matrix are known only while a to-do is tied to its task: not known, before or after, is no change.
const MATRIX = new Set(['urgent', 'important', 'sorted']);
const UNASKED = Symbol('not what the change was about'); // a field another hand may have changed meanwhile: never put back
const like = (a, b, f) => a?.[f] === UNASKED || (MATRIX.has(f) && (a?.[f] == null || b?.[f] == null)) || (a?.[f] ?? null) === (b?.[f] ?? null);
const same = (a, b, fields = FIELDS) => fields.every((f) => like(a, b, f));
/** The fields that say where a block is count only while there is one. */
const block = (x) => (x?.start == null ? null : `${x.start}/${x.minutes ?? null}`);

export const NOTHING_TO_UNDO = 'There\'s no change of mine to undo. Nothing was changed.';
export const UNDO_YES = 'The last change was one you said yes to, so I leave it. Say what it should be. Nothing was changed.';
export const UNDO_PI = 'I can\'t undo what went to pi. Nothing was changed.';
export const UNDO_CANT = 'I can\'t undo that one myself. Say what it should be. Nothing was changed.';
export const UNDO_FAILED = 'I couldn\'t undo all of that. Look at the list.';

export const UNDO_CLOSED = 'Super Productivity isn\'t answering, so I can\'t undo that now. Nothing was changed.';
export const changedSince = (x) => `${nameOf(x)} has changed since, so I left it as it is. Nothing was changed.`;

/** The last change. read(id) → { title, private, status, due, start, minutes, urgent, important, sorted, remindedAt, … } or null (no such
 *  to-do). minutes() → limits.mentionedMinutes. turn() → which of his requests: what one request changed goes back together. */
export function createUndo({ read, minutes = () => 5, now = Date.now, turn = () => null }) {
  let last = null;
  const fresh = () => (last && now() - last.at <= minutes() * 60_000 ? last : null);
  return {
    /** Before a change to these to-dos (none for one about to be made). → done(ids, recs) to call once it was made: ids, the new ones; recs,
     *  the tags and projects the calendar wrote ({ todo, task, tag | project }), and what it found urgent and important before it set them
     *  ({ todo, matrix }). fields: what the change is about; anything else that changes meanwhile (a sync) is his own, and stays */
    before(ids = [], fields = FIELDS) {
      const was = new Map(ids.map((id) => [id, read(id)]));
      return (made = null, recs = []) => {
        const own = (id, w) => {
          if (!w) return w;
          const m = recs.find((t) => t.todo === id && t.matrix)?.matrix, x = { ...w, ...m };
          for (const f of FIELDS) if (!fields.includes(f) || (m && MATRIX.has(f) && !(f in m))) x[f] = UNASKED;
          return x;
        };
        const list = [...was].filter(([id]) => !recs.some((t) => t.todo === id && !t.matrix)).map(([id, w]) => ({ id, was: own(id, w), is: pick(read(id)) })).filter((x) => x.was && !same(x.was, x.is));
        for (const t of recs.filter((x) => !x.matrix)) list.push({ id: t.todo, was: was.get(t.todo) ?? read(t.todo), task: t });
        for (const id of [].concat(made ?? [])) if (!was.has(id) && read(id)) list.push({ id, was: null, is: pick(read(id)) });
        if (!list.length) return false;
        const n = turn(), old = last?.list && n !== null && last.turn === n ? last.list : [];
        const twin = (x, xs) => (!x.task && x.was ? xs.find((y) => !y.task && y.was && y.id === x.id) : undefined); // changed twice: its first state goes back
        const first = (x, y) => ({ ...x, was: { ...x.was, ...Object.fromEntries(FIELDS.filter((f) => x.was[f] === UNASKED).map((f) => [f, y.was[f]])) }, is: y.is });
        last = { at: now(), turn: n, list: [...old.map((x) => { const y = twin(x, list); return y ? first(x, y) : x; }), ...list.filter((y) => !twin(y, old))] };
        return true;
      };
    },
    /** A change that "undo" leaves alone: 'yes' (shown for a yes), 'pi', 'note' (a note has its own way back), 'other'. */
    other(why) { last = { at: now(), why }; },
    clear() { last = null; },
    /** What ask() gave couldn't be put back now (Super Productivity closed): it can still be asked for. */
    hold() { const l = last; last = null; return () => { last ??= l; }; },
    /** What "undo" does now. → { pass: true } (a note's change: the request goes on as before), { line } (nothing to do), or { list: [{ id,
     *  title, private, made, back: the fields to put back }], turn } */
    ask() {
      const l = fresh();
      if (l?.why === 'note') return { pass: true };
      if (!l) return { line: NOTHING_TO_UNDO };
      if (l.why) return { line: { yes: UNDO_YES, pi: UNDO_PI }[l.why] ?? UNDO_CANT };
      const out = [];
      for (const x of l.list) {
        const cur = read(x.id);
        if (x.task) { if (!cur) return { line: changedSince(x.was) }; out.push({ id: x.id, title: cur.title, private: !!cur.private, made: false, task: x.task, back: {} }); continue; }
        const keep = x.was ? FIELDS.filter((f) => !like(x.was, x.is, f)) : ['status'];
        const moved = keep.some((f) => f === 'start' || f === 'minutes');
        if (x.was ? !keep.every((f) => f === 'sorted' || (f === 'start' || f === 'minutes' ? block(cur) === block(x.is) : (cur?.[f] ?? null) === (x.is?.[f] ?? null))) : !cur || !same(cur, x.is, ['status', 'due']) || block(cur) !== block(x.is)) return { line: changedSince(cur ?? x.was) };
        if (moved && x.was.kept) return { line: UNDO_CANT };
        out.push({ id: x.id, title: (cur ?? x.was).title, private: !!(cur ?? x.was).private, made: !x.was, back: x.was ? { ...Object.fromEntries(keep.map((f) => [f, x.was[f] ?? null])), ...(moved ? { start: x.was.start ?? null, minutes: x.was.minutes ?? null } : {}), ...(keep.includes('due') ? { remindedAt: x.was.remindedAt ?? null } : {}) } : { status: 'dropped' } });
      }
      return { list: out, turn: l.turn };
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
  if (x.task?.tag) { const t = x.private ? '' : ` ${x.task.tag.title}`; return x.task.tag.off ? `${n} has the tag${t} again.` : `The tag${t} is off ${x.private ? 'that to-do' : n} again.`; }
  if (x.task?.project) return x.private ? `${n} is back in the project it was in.` : `${n} is back in ${x.task.project.title || 'the inbox'}.`;
  const parts = [];
  if ('status' in b) parts.push(`${n} is ${b.status === 'open' ? 'open' : b.status} again.`);
  if ('due' in b) parts.push(b.due === null ? `${n} has no due time, as before.` : `${n} is due ${dueOf(b.due, dayEnd)}, as before.`);
  if ('start' in b) parts.push(b.start === null ? `${n} is off the calendar again. It is still on the list.` : `${'status' in b ? 'Its block' : `The block for ${n}`} is back: ${spanOf(b)}.`);
  if ('urgent' in b || 'important' in b) parts.push(`${n} is marked ${priorityWords(b)} again.`);
  else if ('sorted' in b) parts.push(`${n} has no place in the matrix, as before.`);
  return parts.join(' ');
}
export const undoneLines = (list, o) => list.map((x) => undoneLine(x, o)).join(' ');
