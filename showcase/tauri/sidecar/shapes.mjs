// Round 3, item 6 (the owner's yes of 2026-12-07, answers 1 to 8): the sentence shapes Jarvis learns. A shape is the
// frame of a sentence he typed or said whose one change, chosen by the model, he said yes to and that ran: its fixed
// words in order, where a time stands ([when]: a run of day, time and length words, placed by code as always) and where
// the free text stands ([text]: a to-do's title or a new entry's words, never kept). A later sentence that fits a shape
// gets the shape's call without a model, shown first for his yes, always. Pure: what is kept and where is sidekick.mjs's
// (shapes.json beside state.json), what runs the call is lite.mjs's.
import { createHash } from 'node:crypto';
import { SMALL_PAIRS, phraseWords } from './phrases.mjs';

/** The five tools a shape may stand for (answer 1): to-do and calendar changes. */
export const SCOPE = Object.freeze(['remember_commitment', 'update_commitment', 'schedule_block', 'move_block', 'unschedule_block']);
/** Where each tool's free text goes. */
export const TEXT_ARG = Object.freeze({ remember_commitment: 'text', update_commitment: 'todo', schedule_block: 'todo', move_block: 'todo', unschedule_block: 'todo' });
/** keep: at most this many, the oldest unused dropped first; maxFixed: frame words; maxText: the words [text] may hold;
 *  askAgainDays: a shape he declined to keep isn't offered again for this long (only a key of it is kept); noes: the
 *  noes to a fit that forget the shape (answer 3). */
/** Calls that change nothing (round 3, item 6, the owner's answer 3 of 2026-12-07): they don't stop a shape being
 *  learned; any other call is another change, and none is learned. */
export const READS = Object.freeze(new Set(['list_commitments', 'show_list', 'show_day', 'show_matrix', 'show_pending', 'search_notes', 'read_note', 'read_daily', 'notes_for', 'read_file', 'find_files', 'list_files', 'search_files']));
/** The one change among a request's calls (by name), when every other call is a read. → the name, or null. */
export const oneChangeOf = (names) => { const ch = (names ?? []).filter((n) => !READS.has(n)); return ch.length === 1 ? ch[0] : null; };
export const SHAPES = Object.freeze({ keep: 50, maxFixed: 12, maxText: 8, askAgainDays: 30, noes: 2 });
export const SHAPE_MODES = Object.freeze(['ask', 'quiet', 'off']);

// ---- [when]: a run of day, time and length words (the rule measured for the plan, unchanged) ----
const NUMW = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty ninety'.split(' ');
const STRONG = new Set([...'today tonight tomorrow monday tuesday wednesday thursday friday saturday sunday weekend week month january february march april may june july august september october november december morning afternoon evening noon midnight am pm oclock half quarter hour hours minute minutes min mins'.split(' '), ...NUMW]);
const GLUE = new Set('at on from to by in for an a of and past this next the until till'.split(' '));
const NEAR_DIGIT = new Set(['at', 'from', 'to', 'by', 'until', 'till', 'past', 'am', 'pm', 'oclock', 'hour', 'hours', 'minute', 'minutes', 'min', 'mins', 'half', 'quarter']);
const NUMBER = new Set([...NUMW, 'zero', 'seventy', 'eighty', 'hundred', 'thousand', 'first', 'second', 'third', 'fourth', 'fifth', 'half', 'quarter', 'noon', 'midnight']);
function strongAt(w, i) {
  const x = w[i];
  if (STRONG.has(x) || /^\d+(st|nd|rd|th)$/.test(x) || /^\d{3,4}$/.test(x)) return true;
  if (/^\d{1,2}$/.test(x)) return NEAR_DIGIT.has(w[i - 1]) || NEAR_DIGIT.has(w[i + 1]) || /^\d{2}$/.test(w[i + 1] ?? '') || (/^\d{2}$/.test(x) && /^\d{1,2}$/.test(w[i - 1] ?? '')) || STRONG.has(w[i - 1]) || STRONG.has(w[i + 1]);
  return false;
}
/** The words with each [when] run as one item: [{ w, at } | { when: [words], at, end }] (at, end: word indexes). */
export function items(words) {
  const strong = words.map((_, i) => strongAt(words, i)), out = [];
  for (let i = 0; i < words.length;) {
    if (strong[i] || GLUE.has(words[i])) {
      let j = i; while (j < words.length && (strong[j] || GLUE.has(words[j]))) j++;
      let e = j; while (e > i && !strong[e - 1]) e--;
      if (e > i) {
        let s2 = i; while (s2 < e && !strong[s2]) s2++;
        const lead = []; for (let k = s2 - 1; k >= i && GLUE.has(words[k]) && !['the', 'and', 'of'].includes(words[k]); k--) lead.unshift(k);
        const from = lead.length ? lead[0] : s2;
        for (let k = i; k < from; k++) out.push({ w: words[k], at: k });
        out.push({ when: words.slice(from, e), at: from, end: e });
        i = e; continue;
      }
      for (let k = i; k < j; k++) out.push({ w: words[k], at: k });
      i = j; continue;
    }
    out.push({ w: words[i], at: i }); i++;
  }
  return out;
}

/** His sentence's words as compared, each with where it is in what he wrote (so [text] keeps his capitals), the small
 *  words and pairs at either end aside (fill: phrases.mjs smallFill, with the persona's name and address). */
export function tokens(said, fill = []) {
  const raw = String(said ?? ''), re = /[\p{L}\p{N}'’`]+/gu, out = [];
  let m;
  while ((m = re.exec(raw))) for (const w of phraseWords(m[0])) out.push({ w, from: m.index, to: re.lastIndex });
  const f = new Set(fill), pairAt = (i, dir) => SMALL_PAIRS.find((p) => p.every((x, j) => out[dir > 0 ? i + j : i - p.length + 1 + j]?.w === x));
  let s = 0, e = out.length;
  for (;;) { if (s < e && f.has(out[s].w)) { s++; continue; } const p = pairAt(s, 1); if (p && s + p.length <= e) { s += p.length; continue; } break; }
  for (;;) { if (e > s && f.has(out[e - 1].w)) { e--; continue; } const p = pairAt(e - 1, -1); if (p && e - p.length >= s) { e -= p.length; continue; } break; }
  return { raw, list: out.slice(s, e) };
}

const bare = (ws) => (['the', 'a', 'an', 'my'].includes(ws[0]) ? ws.slice(1) : ws);
/** Where the call's free text is among the items, word for word: [start, end) over items, or null. A to-do's title may
 *  be said in part ("the thesis chapter" for Thesis chapter 2): the longest run of its words. */
function spanOf(its, text, isTodo) {
  const want = bare(phraseWords(text));
  if (!want.length) return null;
  const flat = its.map((x) => x.w ?? null);
  for (let i = 0; i < flat.length; i++) if (want.every((x, k) => flat[i + k] === x)) return [i, i + want.length];
  if (!isTodo) return null;
  let best = null;
  for (let i = 0; i < flat.length; i++) { let k = i; while (k < flat.length && flat[k] && want.includes(flat[k]) && flat[k] !== 'the') k++; if (k > i && (!best || k - i > best[1] - best[0])) best = [i, k]; }
  return best;
}
const holds = (words, part) => part.length > 0 && words.some((_, i) => part.every((x, j) => words[i + j] === x));

/**
 * The shape a change he said yes to teaches. call: the local tool's form { n, a } (a.todo: the title as the model gave
 * it; a.text: a new entry's words; a.status). The never rules: not one of the five tools; the free text not his words;
 * a frame word that is a number outside [when], or holds a to-do's title or a word on his masking list (titles, masked);
 * more than SHAPES.maxFixed frame words; fewer than two, or only glue words (a frame that would fit almost anything).
 * → { tool, parts: [{ w } | { when: 1 } | { text: 1 }], fixed: { status? } } or { why }.
 */
export function shapeOf(said, call, { fill = [], titles = [], masked = [] } = {}) {
  if (!call || !SCOPE.includes(call.n)) return { why: 'scope' };
  const key = TEXT_ARG[call.n], text = String(call.a?.[key] ?? '');
  const its = items(tokens(said, fill).list.map((t) => t.w));
  const sp = spanOf(its, text, key === 'todo');
  if (!sp) return { why: 'text' };
  const part = (x) => (x.when ? { when: 1 } : { w: x.w });
  const parts = [...its.slice(0, sp[0]).map(part), { text: 1 }, ...its.slice(sp[1]).map(part)];
  const fixed = parts.filter((p) => p.w).map((p) => p.w);
  if (fixed.length > SHAPES.maxFixed) return { why: 'long' };
  if (fixed.length < 2 || fixed.every((w) => GLUE.has(w))) return { why: 'short' };
  if (fixed.some((w) => /\d/.test(w) || NUMBER.has(w))) return { why: 'number' };
  for (const t of titles) { const p = phraseWords(t); if (p.join('').length >= 3 && holds(fixed, p)) return { why: 'title' }; }
  for (const m of masked) if (holds(fixed, phraseWords(m))) return { why: 'masked' };
  const status = call.n === 'update_commitment' && ['done', 'dropped'].includes(call.a?.status) ? call.a.status : null;
  if (call.n === 'update_commitment' && !status) return { why: 'scope' }; // a due day changed: code's own rules, not a shape
  return { tool: call.n, parts, fixed: status ? { status } : {} };
}

/** Whether a sentence fits a shape: its fixed words in order, one [when] run wherever the shape has one, and 1 to
 *  SHAPES.maxText words, none of them a time, where [text] is. → { text: the words as he wrote them } or null. */
export function fitShape(shape, said, fill = []) {
  if (!shape || !Array.isArray(shape.parts)) return null;
  const tk = tokens(said, fill), its = items(tk.list.map((t) => t.w));
  const ti = shape.parts.findIndex((p) => p.text), before = shape.parts.slice(0, ti), after = shape.parts.slice(ti + 1);
  const same = (p, x) => (p.when ? !!x?.when : !!p.w && x?.w === p.w);
  if (its.length < before.length + after.length + 1) return null;
  if (!before.every((p, i) => same(p, its[i]))) return null;
  const tail = its.length - after.length;
  if (!after.every((p, i) => same(p, its[tail + i]))) return null;
  const mid = its.slice(before.length, tail);
  if (mid.length < 1 || mid.length > SHAPES.maxText || mid.some((x) => x.when)) return null;
  const first = tk.list[mid[0].at], last = tk.list[mid.at(-1).at];
  return { text: tk.raw.slice(first.from, last.to).replace(/^(?:the|a|an|my)\s+/i, '').trim() };
}

/** The call a fit stands for, in the local tool's form. */
export const argsOf = (shape, text) => ({ [TEXT_ARG[shape.tool]]: text, ...(shape.fixed ?? {}) });

/** The one shape a sentence fits, or none. Two that fit differently (another tool, other words in [text], another
 *  status): neither is used, and the sentence goes to the model. → { shape, text } | { conflict: true } | null */
export function fitAll(shapes, said, fill = []) {
  const found = [];
  for (const s of Array.isArray(shapes) ? shapes : []) { const f = fitShape(s, said, fill); if (f) found.push({ shape: s, text: f.text }); }
  if (!found.length) return null;
  const sig = (x) => JSON.stringify([x.shape.tool, x.text.toLowerCase(), x.shape.fixed ?? {}]);
  return found.every((x) => sig(x) === sig(found[0])) ? found[0] : { conflict: true };
}

/** A shape as words: "…" where [text] is, "[when]" (Mission Control) or "…" (the bubble) where a time is. */
export const shapeWords = (shape, when = '[when]') => (shape?.parts ?? []).map((p) => (p.text ? '…' : p.when ? when : p.w)).join(' ');
/** The key a declined shape is kept by, never its words. */
export const shapeKey = (shape) => createHash('sha256').update(JSON.stringify([shape.tool, shapeWords(shape), shape.fixed ?? {}])).digest('hex').slice(0, 16);
/** What the shape does, in words, for the bubble and Mission Control. */
export function shapeAction(shape) {
  switch (shape?.tool) {
    case 'remember_commitment': return 'adding a to-do';
    case 'update_commitment': return shape.fixed?.status === 'dropped' ? 'dropping a to-do' : 'ticking off a to-do';
    case 'schedule_block': return 'booking a block';
    case 'move_block': return 'moving a block';
    case 'unschedule_block': return 'taking a block off the calendar';
    default: return 'a change';
  }
}
/** The question that offers to keep a shape (understanding.learnShapes "ask"). */
export const learnQuestion = (shape) => `Shall I take "${shapeWords(shape, '…')}" as ${shapeAction(shape)} from now on?`;
/** The line when two noes forget a shape (answer 3). */
export const forgotLine = (shape) => `You've said no to "${shapeWords(shape, '…')}" twice, so I won't take it that way again.`;

// ---- the list kept in shapes.json: { shapes: [...], asked: { key: when } } ----
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && SCOPE.includes(x.tool) && Array.isArray(x.parts) && x.parts.filter((p) => p?.text).length === 1) : []);
/** What shapes.json holds, read leniently: an unreadable entry is left out. */
export const shapesFrom = (j) => ({ shapes: list(j?.shapes), asked: j?.asked && typeof j.asked === 'object' && !Array.isArray(j.asked) ? { ...j.asked } : {} });
/** The keys of the shapes declined in the last SHAPES.askAgainDays days. */
export const askedNow = (asked, now = Date.now()) => Object.fromEntries(Object.entries(asked ?? {}).filter(([, at]) => Number(at) > now - SHAPES.askAgainDays * 864e5));
/** The list with a shape added (a shape already there is kept as it is): at most SHAPES.keep, the oldest unused first. */
export function addShape(shapes, shape, now = Date.now(), id = `s${now.toString(36)}`) {
  const k = shapeKey(shape), l = list(shapes);
  if (l.some((x) => shapeKey(x) === k)) return l;
  l.push({ id, tool: shape.tool, parts: shape.parts.map((p) => ({ ...p })), fixed: { ...(shape.fixed ?? {}) }, learned: now, used: 0, lastUsed: null, yes: 0, no: 0 });
  while (l.length > SHAPES.keep) {
    const unused = l.filter((x) => !x.used), pool = unused.length ? unused : l;
    const old = pool.reduce((o, x) => ((x.lastUsed ?? x.learned) < (o.lastUsed ?? o.learned) ? x : o));
    l.splice(l.indexOf(old), 1);
  }
  return l;
}
/** His answer to a fit, counted (answer 3, counts only): yes counts a use; the second no forgets the shape. →
 *  { shapes, forgotten: the shape, or null } */
export function answered(shapes, id, yes, now = Date.now()) {
  const l = list(shapes), s = l.find((x) => x.id === id);
  if (!s) return { shapes: l, forgotten: null };
  const n = { ...s, ...(yes ? { yes: (s.yes ?? 0) + 1, used: (s.used ?? 0) + 1, lastUsed: now } : { no: (s.no ?? 0) + 1 }) };
  if (!yes && n.no >= SHAPES.noes) return { shapes: l.filter((x) => x.id !== id), forgotten: n };
  return { shapes: l.map((x) => (x.id === id ? n : x)), forgotten: null };
}
