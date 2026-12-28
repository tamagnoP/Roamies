// The owner's second queue, item 6, step 5 (2026-12-01, moved up): correct the hearing before any model sees it.
// Three parts, all pure (no state, no I/O):
// - wordList: the words the Mac's recogniser is told to expect, made from his data (the persona's name and his, the
//   fixed phrases, the apps he has opened through Jarvis, his project folders, the masking list's names, the open to-dos' titles, soonest due first, and the
//   titles of the notes changed last; private titles only with understanding.privateTitles, and never where a provider's model answers). At most 100 (Apple's advice for contextual strings). The voice helper
//   keeps it in memory for its next session; it is never logged, kept on disk or sent anywhere.
// - nearTitles: a title near what he said where a title is expected (the done words' slot). Code never acts on one:
//   it is shown for a yes ("Did you mean …?").
// - looseName: the persona's name heard near ("Travis, …", "…, Jervis") where a name is said to Ladoa: at the start
//   before a comma, at the end after one, or alone. Heard words only, never typed ones.
import { editDistance, lettersOff, soundKey } from './meaning.mjs';
import { phraseWords } from './phrases.mjs';

export const WORD_LIST = Object.freeze({ most: 100, longest: 60, notes: 25 }); // notes: places kept for his notes' titles, when he has that many
/** The fixed words: the app's names and the phrases answered by code that hold a name or an unusual word. */
export const FIXED_WORDS = Object.freeze(['Mission Control', 'Super Productivity', 'Claude', 'private mode', 'back to Claude', 'we have company', 'alone again']);

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const base = (p) => clean(String(p ?? '').replace(/\/+$/, '').split('/').pop());

/**
 * The word list, in order of weight, without repeats (case aside), each at most WORD_LIST.longest letters.
 * todos: [{ text, due, private }] (open ones); due: a time in ms or null (no date: after the dated ones, in the order
 * given). privateTitles: include the private to-dos' titles (default: left out). notes: his notes' titles, the last changed first, the
 * private ones left out by whoever gives them; they take what the to-dos leave, and at least WORD_LIST.notes places.
 */
export function wordList({ persona = '', owner = '', standDown = '', apps = [], projects = [], masked = [], todos = [], notes = [], privateTitles = false } = {}) {
  const out = [], seen = new Set();
  const add = (s, most = WORD_LIST.most) => {
    const w = clean(s);
    if (!w || w.length > WORD_LIST.longest || !/\p{L}/u.test(w) || seen.has(w.toLowerCase()) || out.length >= most) return;
    seen.add(w.toLowerCase());
    out.push(w);
  };
  add(persona); add(owner);
  for (const w of FIXED_WORDS) add(w);
  add(standDown);
  for (const a of apps) add(a); // follow-ups (the owner, 2026-12-09, item 5): the apps he has opened through Jarvis
  for (const p of projects) add(base(p));
  for (const m of masked) add(m);
  const open = todos.filter((t) => t && clean(t.text) && (privateTitles || !t.private));
  const dated = open.filter((t) => Number.isFinite(t.due)).sort((a, b) => a.due - b.due), undated = open.filter((t) => !Number.isFinite(t.due));
  const kept = Math.min(WORD_LIST.notes, notes.filter((n) => clean(n) && clean(n).length <= WORD_LIST.longest && /\p{L}/u.test(n)).length);
  for (const t of [...dated, ...undated]) add(t.text, WORD_LIST.most - kept);
  for (const n of notes) add(n);
  return out;
}

const lcs = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
  return d[a.length][b.length];
};
const bare = (t) => phraseWords(t).join(' ').replace(/^(?:the|my) /, '');

/** Whether what was said (the slot) is near a title, and not the title itself: about as many words (one more or fewer),
 *  about as many letters (within a quarter), and either the letters a few off (as near words: lettersOff of the whole)
 *  or the sound keys (of four sounds or more) three quarters alike, with one word of 3 letters or more heard exactly when the title has two or
 *  more words. */
export function nearTitle(said, title) {
  const s = bare(said), t = bare(title);
  if (!s || !t || s === t) return false;
  const sw = s.split(' '), tw = t.split(' '), sj = sw.join(''), tj = tw.join('');
  if (tj.length < 4 || Math.abs(sw.length - tw.length) > 1) return false;
  if (Math.abs(sj.length - tj.length) > tj.length / 4) return false;
  if (sj === tj || editDistance(sj, tj) <= lettersOff(tj.length)) return true;
  if (tw.length > 1 && !tw.some((w) => w.length >= 3 && sw.includes(w))) return false;
  const ks = soundKey(sj), kt = soundKey(tj);
  return kt.length >= 4 && Math.abs(ks.length - kt.length) <= Math.ceil(kt.length / 3) && lcs(ks, kt) >= Math.ceil((3 * kt.length) / 4);
}
/** The titles near what was said, at most three: [{ id, title }]. */
export const nearTitles = (said, items = []) => items.filter((i) => i?.id && nearTitle(said, i.title)).slice(0, 3);

/** Whether heard words (one or two) stand near the name: the letters a few off (as near words), or at most a third of
 *  them off with the sound key holding all but one of the name's and ending as it does. Never the name itself. */
export function nearName(span, name) {
  const n = phraseWords(name).join(''), h = span.join('');
  if (n.length < 4 || !h || h === n) return false;
  if (Math.abs(h.length - n.length) > Math.ceil(n.length / 3)) return false;
  const off = editDistance(h, n);
  if (off <= Math.max(1, lettersOff(n.length))) return true;
  if (off > Math.ceil(n.length / 3)) return false;
  const kh = soundKey(h), kn = soundKey(n);
  return kn.length >= 3 && kh.length <= kn.length + 1 && lcs(kh, kn) >= kn.length - 1 && kh[kh.length - 1] === kn[kn.length - 1];
}
/** The heard text with the persona's name put back where it was heard near: the first one or two words before a comma,
 *  the last one or two after one, or the whole text. → the text, changed or not. */
export function looseName(text, name) {
  const raw = String(text ?? ''), n = clean(name);
  if (!n || !raw.trim()) return raw;
  const whole = phraseWords(raw);
  if (whole.length && whole.length <= 2 && nearName(whole, n)) return raw.replace(/[\p{L}\p{N}'’`]+(?:\s+[\p{L}\p{N}'’`]+)?/u, n);
  const start = /^(\s*(?:(?:hey|hi|ok|okay|so|well|um|uh)[\s,]+)?)([\p{L}\p{N}'’`]+(?:\s+[\p{L}\p{N}'’`]+)?)(\s*,)/iu.exec(raw);
  if (start && nearName(phraseWords(start[2]), n)) return start[1] + n + raw.slice(start[1].length + start[2].length);
  const end = /(,\s*)([\p{L}\p{N}'’`]+(?:\s+[\p{L}\p{N}'’`]+)?)([\s.?!]*)$/u.exec(raw);
  if (end && nearName(phraseWords(end[2]), n)) return raw.slice(0, end.index) + end[1] + n + end[3];
  return raw;
}
