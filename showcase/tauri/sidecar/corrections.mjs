// A correction put right, nothing kept (docs/reports/mini/memory-plan.md, step 2.1). "No, I meant the grant report draft." and "No, I meant
// the other task.", in his next request after a change to a to-do or its block: the same change is shown for a yes with the to-do he meant.
// What was already changed goes back where "undo" can put it back (the owner, 2026-12-30), and else is said and stays. By code, on every route, with no model asked; the last change is in memory only, and
// nothing is written to any file but the change he says yes to. Every other "I meant …" goes on as he said it. One reader, for the
// mishearings too when they are built. Pure: the caller reads the list and makes the change.
import { matchTitle, normal, priorityWords } from './checks.mjs';

/** The changes that are about one to-do and can be made again with another. */
export const REDOES = Object.freeze(new Set(['update_commitment', 'schedule_block', 'move_block', 'unschedule_block', 'set_priority']));
const LEAD = '(?:(?:oh|ah|um|uh|sorry|wait|well|hey|jarvis|ladoa|sir)[, ]+)*';
export const FRAMES = Object.freeze([
  new RegExp(`^${LEAD}(?:no|nope)(?:[, ]+(?:no|sorry|wait|sir|not that one))*[,.;:!\\s-]+i meant (?:the |my )?other (?:one|task|to-?do|block)$`, 'i'),
  new RegExp(`^${LEAD}(?:no|nope)(?:[, ]+(?:no|sorry|wait|sir|not that one))*[,.;:!\\s-]+i meant (?<what>.+)$`, 'i'),
]);
const SMALL = new Set(['the', 'my', 'a', 'an', 'for', 'and', 'of', 'to', 'on', 'in', 'with', 'about', 'at']);
const content = (x) => normal(x).split(' ').filter((w) => w.length > 2 && !SMALL.has(w));

/** What he corrects. last: { tool, args, id, title, said } (the last change shown or made), items: the open to-dos this route may name
 *  [{ id, title }], near: the to-dos just named, by id. → { how: 'name' | 'other', to: { id, title } }, { how: 'other', which: [...] }, or
 *  null: no correction, his words go on as they are. */
export function readCorrection(said, { last = null, items = [], near = [] } = {}) {
  if (!last || !REDOES.has(last.tool)) return null;
  const s = String(said ?? '').trim().replace(/[\s.!]+$/, '').replace(/[,\s]+(?:please|sir|sorry)$/i, '');
  if (!s || /\?$/.test(s)) return null;
  const rest = items.filter((x) => x.id !== last.id);
  if (FRAMES[0].test(s)) {
    // the ones it could have been: those that share a word he used for the one that was taken, else those just named
    const his = new Set(content(last.said)), shared = new Set(content(last.title).filter((w) => his.has(w)));
    let out = rest.filter((x) => content(x.title).some((w) => shared.has(w)));
    if (!out.length) out = near.map((id) => rest.find((x) => x.id === id)).filter(Boolean);
    return out.length === 1 ? { how: 'other', to: out[0] } : out.length ? { how: 'other', which: out.slice(0, 3) } : null;
  }
  const what = FRAMES[1].exec(s)?.groups.what;
  if (!what) return null;
  const m = matchTitle(what, rest), words = content(what);
  if (m?.id && words.length && words.every((w) => content(m.title).includes(w) || ['task', 'todo', 'block', 'one'].includes(w))) return { how: 'name', to: m };
  return null;
}
/** The same call for the to-do he meant. */
export function redone(last, to) {
  const { id: _i, todo: _t, title: _n, ...rest } = last.args ?? {};
  return { tool: last.tool, args: last.tool === 'update_commitment' ? { id: to.id, ...rest } : { todo: to.id, ...rest } };
}
/** Whether a correction puts it back. x: what undo.mjs ask() gave of it. A task's tags (urgent, important, any other) and its project go back
 *  only when he says "undo": guarantee 1's words. */
export const goesBack = (x) => !x.task && !['urgent', 'important', 'sorted'].some((f) => f in x.back);
/** What stays as it was changed: '' when nothing was. now: the to-do as it is { title, private, status, due, start }; when: ms → words. */
export function stillLine(last, now, when) {
  if (!last.done || !now) return '';
  const n = now.private ? 'The other one' : `"${String(now.title).replace(/\s+/g, ' ').trim()}"`;
  if (last.tool === 'unschedule_block') return now.start == null ? `${n} is still off the calendar.` : '';
  if (last.tool === 'schedule_block' || last.tool === 'move_block') return now.start != null ? `${n} is still on the calendar, ${when(now.start)}.` : '';
  if (last.tool === 'set_priority') return `${n} is still marked ${priorityWords(last.args ?? {})}.`;
  if (now.status !== 'open') return `${n} is still ${now.status}.`;
  return now.due != null ? `${n} is still due ${when(now.due)}.` : '';
}
