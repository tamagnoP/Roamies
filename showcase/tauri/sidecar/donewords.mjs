// The owner, 2026-11-28 21:26 (item 1 of 20:17): "tick it off", "mark it done", "that's done", "<title> is done" and
// the like are decided by code before any request, on Claude's route and the local route alike, and mark the to-do
// done here and its task in Super Productivity. Brought forward from feature 39 (checks.mjs's "mark" row on Claude's
// route), with "it" and "that", and the small words every phrase answered by code shares (phrases.mjs).
//
// Only the first clause is judged: for him "tick it off" means close it, whatever reason follows ("tick it off, I won't
// manage it"), as long as what follows asks for nothing (no question, no request). "Done" said alone is not here: it
// is the answer to a check-in (checkin.mjs), as before. Pure: no state and no I/O.
import { VERB_CLASSES } from './meaning.mjs';
import { SMALL_PAIRS, SMALL_WORDS, phraseWords, saidAlone } from './phrases.mjs';
import { nearTitles } from './hearing.mjs';

export const DONE_WORDS = Object.freeze([
  'tick it off', 'tick that off', 'tick off <title>', 'tick <title> off', 'check it off', 'check that off', 'check off <title>', 'check <title> off',
  'cross it off', 'cross that off', 'cross off <title>', 'cross <title> off', 'mark it done', 'mark it as done', 'mark that done', 'mark that as done', 'mark <title> (as) done',
  "that's done", "it's done", "that one's done", '<title> is done', "I've finished <title>", "I'm done with it", "I'm done with that", "I'm done with <title>",
]);
const IT = new Set(['it', 'that', 'that one']);
// The owner's second queue, item 5 (39a): the verbs by meaning, from meanings.json's classes (markOff: tick, check,
// cross, strike; doneWords: done, finished, complete, completed); the title in the slot stays exact.
const OFF = VERB_CLASSES.markOff.join('|'), DONE = VERB_CLASSES.doneWords.join('|'), HAVE_DONE = VERB_CLASSES.doneWords.filter((w) => w !== 'complete').join('|');
export const FRAMES = [
  new RegExp(`^(?:${OFF}) (?<it>it|that) off$`),
  new RegExp(`^(?:${OFF}) off (?<slot>.+)$`),
  new RegExp(`^(?:${OFF}) (?<slot>.+) off$`),
  new RegExp(`^mark (?<it>it|that) (?:as )?(?:${DONE})$`),
  new RegExp(`^mark (?<slot>.+?) (?:as )?(?:${DONE})$`),
  new RegExp(`^(?<it>thats|its|that ones) (?:${DONE})$`),
  new RegExp(`^(?<slot>.+) is (?:${DONE})$`),
  new RegExp(`^(?:ive|i have) (?:${HAVE_DONE}) (?<slot>.+)$`),
  new RegExp(`^(?:im|i am) (?:done|finished) with (?<it>it|that)$`),
  new RegExp(`^(?:im|i am) (?:done|finished) with (?<slot>.+)$`),
];
// What may follow a title in the slot without making it another thing: a description of it ("the test number one that
// we had scheduled for today"), or the day.
const DESCRIBED = /^(?:(?:that|which|we|i) .+|(?:for|from|on) (?:today|tonight|this morning|this afternoon|the calendar|my calendar|my list)|today|tonight)$/;
// What makes the rest of the sentence ask for something: a question, a request said to him, or a clause that starts
// with what to do.
const ASKING_PAIRS = /\b(?:can|could|would|will) you\b/;
const ASKING_START = new Set(['book', 'schedule', 'add', 'remind', 'move', 'put', 'make', 'create', 'open', 'show', 'tell', 'send', 'ask', 'take', 'mark', 'tick', 'check', 'cross', 'delete', 'remove', 'drop', 'write', 'note', 'call', 'email', 'find', 'search', 'read', 'set', 'change', 'rename', 'plan', 'sort', 'list', 'reschedule', 'push', 'cancel', 'clear', 'give', 'let', 'please', 'what', 'when', 'where', 'which', 'who', 'how', 'why', 'is', 'are', 'do', 'does', 'did', 'can', 'could', 'should', 'shall', 'would', 'will', 'then', 'also', 'instead', 'and']);

const words = (t) => phraseWords(t).join(' ');
const bare = (t) => words(t).replace(/^(?:the|my) /, '');
/** Round 2, item 3 (the owner, 2026-12-03): the exact-title rule the done words use, for a title given where a to-do's id
 *  is expected: the same words, "the" or "my" at the start aside. */
export const sameTitle = (a, b) => { const k = bare(String(a ?? '')); return !!k && k === bare(String(b ?? '')); };
/** The small words and pairs at the start (and the small words at the end) of a clause taken off. */
function core(clause, fill) {
  const w = phraseWords(clause), f = new Set(fill);
  let a = 0, b = w.length;
  for (;;) {
    const pair = SMALL_PAIRS.find((p) => p.every((x, j) => w[a + j] === x));
    if (pair) { a += pair.length; continue; }
    if (a < b && f.has(w[a])) { a++; continue; }
    break;
  }
  while (b > a && f.has(w[b - 1])) b--;
  return w.slice(a, b).join(' ');
}
/** The sentence cut after its first clause: [first, rest]. The small words and the persona's name at its start (with
 *  their commas) don't end it. */
export function firstClause(text, fill = SMALL_WORDS) {
  const raw = String(text ?? '').trim(), f = new Set(fill);
  let i = 0;
  // the small words at the start, with what follows them (commas, spaces), are passed over
  for (const m of raw.matchAll(/[\p{L}\p{N}'’`]+|[^\p{L}\p{N}'’`]+/gu)) {
    const tok = m[0];
    if (/^[\p{L}\p{N}'’`]+$/u.test(tok) && !f.has(tok.toLowerCase().replace(/['’`]/g, '')) && !['can', 'could', 'you'].includes(tok.toLowerCase())) break;
    if (!/^[\p{L}\p{N}'’`]+$/u.test(tok) && /[.?!;]/.test(tok)) break;
    i = m.index + tok.length;
  }
  const after = raw.slice(i);
  const cut = new RegExp(`[.?!;]|,\\s|\\s(?:because|cause|since)\\s|\\sas\\s(?!(?:${DONE})\\b)|\\s[-–—]\\s`, 'iu').exec(after); // "as done" (and the other done words) doesn't end it
  return cut ? [raw.slice(0, i + cut.index), after.slice(cut.index).replace(/^[\s.?!;,:–—-]+/u, '')] : [raw, ''];
}
/** Whether what follows the first clause asks for nothing: no question mark, no request said to him, and no clause of
 *  it that starts with something to do or a question word. */
export function asksNothing(rest, fill = SMALL_WORDS) {
  const r = String(rest ?? '');
  if (!r.trim()) return true;
  if (/[?？]/.test(r) || ASKING_PAIRS.test(words(r))) return false;
  const f = new Set(fill);
  for (const clause of r.split(/[,.;!:]|\s(?:and|but|so|then)\s/u)) {
    const w = phraseWords(clause).filter((x) => !f.has(x));
    if (w.length && ASKING_START.has(w[0])) return false;
  }
  return true;
}

/**
 * What his words ask to mark done. items: the to-dos that can be marked ([{ id, title }]: the open ones and those
 * dropped here whose tasks are still open in Super Productivity). fill: the small words (smallFill). near: the to-dos
 * whose title may be heard near (the owner's second queue, item 6, step 5: the word list's; none by default).
 * → null (not the done words: the request goes on as before), { it: true } (it, that: the caller works out which),
 *   { id, title } (one to-do), { which: [{ id, title }] } (more than one has that title), or { which, near: true } (no
 *   title is what was said, and one to three of near are near it: asked about, never marked without his pick).
 */
export function doneAsk(text, { items = [], fill = SMALL_WORDS, near = [] } = {}) {
  const [first, rest] = firstClause(text, fill);
  if (!asksNothing(rest, fill)) return null;
  const c = core(first, fill);
  if (!c) return null;
  for (const re of FRAMES) {
    const m = re.exec(c);
    if (!m) continue;
    if (m.groups.it) return { it: true };
    const slot = bare(m.groups.slot);
    if (IT.has(slot)) return { it: true };
    const hits = [...new Map(items.filter((i) => {
      const t = bare(i.title);
      return t && (slot === t || (slot.startsWith(`${t} `) && DESCRIBED.test(slot.slice(t.length + 1))));
    }).map((i) => [i.id, i])).values()];
    if (hits.length === 1) return { id: hits[0].id, title: hits[0].title };
    if (hits.length > 1) return { which: hits.slice(0, 3) };
    const close = nearTitles(slot, near);
    if (close.length) return { which: close.map(({ id, title }) => ({ id, title })), near: true };
    return null;
  }
  return null;
}

/** Which to-do "it" or "that" means, by code: the first level that has exactly one wins; a level with two or three
 *  is asked about; none: null (the request goes on as before). levels: [[{ id, title }], …], most likely first (the
 *  to-do a check-in has just asked about; a block under way or just ended; what the last request's tools touched).
 *  → { id, title } | { which: [...] } | null */
export function whichIt(levels) {
  for (const level of levels) {
    const uniq = [...new Map((level ?? []).filter((x) => x?.id).map((x) => [x.id, x])).values()];
    if (uniq.length === 1) return uniq[0];
    if (uniq.length > 1) return { which: uniq.slice(0, 3) };
  }
  return null;
}

/** The line said after it is done, worded by code. where: 'both' (here and in the app), 'here' (the app gets it when
 *  it's open), 'only' (it has no task in the app). */
export function doneLine(title, where) {
  const q = `"${String(title).replace(/\s+/g, ' ').trim()}"`;
  return where === 'both' ? `${q} is done, here and in Super Productivity.` : where === 'here' ? `${q} is done here; Super Productivity gets it when it's open.` : `${q} is done.`;
}
/** The question when more than one to-do could be meant. */
export const whichQuestion = (list) => `Which one is done: ${list.map((x) => `"${x.title}"`).join(list.length > 2 ? ', ' : ' or ').replace(/, ([^,]*)$/, ' or $1')}?`;
/** The question when no title is what was said, and one to three are near it (item 6, step 5). */
export const nearQuestion = (list) => `Did you mean ${list.map((x) => `"${x.title}"`).join(list.length > 2 ? ', ' : ' or ').replace(/, ([^,]*)$/, ' or $1')}? Nothing is marked done until you ${list.length === 1 ? 'say yes' : 'pick one'}.`;
/** The owner, 2026-11-29: the "which one?" question's last button, which changes nothing and ends the exchange. */
export const WHICH_NONE = 'None of these';
/** The buttons of the "which one?" question: the titles, then "None of these". */
export const whichChoices = (list) => [...list.map((x) => x.title), WHICH_NONE];
/** Whether what was said to the "which one?" question is its last button, said: "none of these", "none", "neither"
 *  and the like, alone with the small words. */
export const isWhichNone = (text, fill = SMALL_WORDS) => saidAlone(text, ['none of these', 'none of them', 'neither of these', 'neither of them', 'none', 'neither'], fill);
