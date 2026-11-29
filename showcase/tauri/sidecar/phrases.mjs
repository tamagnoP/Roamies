// The owner, 2026-11-28 21:26: one table of small words for every phrase answered by code (smallwords.json): stand
// down, wake up, Mission Control, private mode and back to Claude, the closing phrases, the dismissals, "very good"'s
// bare no, the done words, "review my day", "anything waiting?" and "what left the Mac today?". A phrase counts only
// when it is all that was said or typed, with nothing around it but these words, the persona's name and form of
// address, and "can you" / "could you" as a pair. The shell matches the stand-down phrase with the same table
// (src-tauri/src/stand.rs): the sidecar sends it the words and the pairs.
import SMALL from './smallwords.json' with { type: 'json' };

export const SMALL_WORDS = Object.freeze([...SMALL.words]);
export const SMALL_PAIRS = Object.freeze(SMALL.pairs.map((p) => Object.freeze([...p])));
/** The words of a phrase as they are compared: lower case, apostrophes dropped, split on anything not a letter or digit. */
export const phraseWords = (text) => String(text ?? '').toLowerCase().replace(/['’`]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** The small words for this persona: the table's, with its name and form of address. */
export const smallFill = (persona = {}) => [...new Set([...SMALL_WORDS, ...phraseWords(persona.name), ...phraseWords(persona.address)])];

/** Whether text is one of the phrases said alone: a phrase, and nothing else but the small words (fill) and the pairs.
 *  repeat: the phrase may come more than once ("stand down, stand down", "thanks, thank you"); otherwise once. */
export function saidAlone(text, phrases, fill = SMALL_WORDS, { repeat = false } = {}) {
  const w = phraseWords(text), f = new Set(fill);
  const list = phrases.map((p) => (Array.isArray(p) ? p : phraseWords(p))).filter((p) => p.length).sort((a, b) => b.length - a.length);
  const at = (i, p) => p.every((x, j) => w[i + j] === x);
  let found = false;
  for (let i = 0; i < w.length;) {
    const p = (repeat || !found) ? list.find((x) => at(i, x)) : null;
    if (p) { found = true; i += p.length; continue; }
    const pair = SMALL_PAIRS.find((x) => at(i, x));
    if (pair) { i += pair.length; continue; }
    if (f.has(w[i])) { i++; continue; }
    return false;
  }
  return found;
}
/** What is left of text once the small words and pairs at its start are taken off, as he wrote it (for a phrase that
 *  opens a request: "Jarvis, keep this private: …"). → [the rest, as written] */
export function afterSmall(text, fill = SMALL_WORDS) {
  const f = new Set(fill), raw = String(text ?? '');
  const re = /[\p{L}\p{N}'’`]+/gu;
  let m, cut = 0;
  const toks = [];
  while ((m = re.exec(raw))) toks.push({ w: m[0].toLowerCase().replace(/['’`]/g, ''), end: re.lastIndex });
  for (let i = 0; i < toks.length;) {
    const pair = SMALL_PAIRS.find((x) => x.every((y, j) => toks[i + j]?.w === y));
    if (pair) { cut = toks[i + pair.length - 1].end; i += pair.length; continue; }
    if (f.has(toks[i].w)) { cut = toks[i].end; i++; continue; }
    break;
  }
  return raw.slice(cut).replace(/^[\s,.:;!-]+/, '');
}

// Mission Control (feature 21, part b): "bring up", "bring", "open", "show", "show me", then "[the] Mission Control";
// "close" and "hide" to close (the owner, 17:53; "bring" without "up", 2026-11-28 21:26). Said once.
const named = (verbs) => Object.freeze(verbs.flatMap((v) => [[...v, 'mission', 'control'], [...v, 'the', 'mission', 'control']]));
export const MISSION_OPEN_PHRASES = named([['bring', 'up'], ['bring'], ['open'], ['show'], ['show', 'me']]);
export const MISSION_CLOSE_PHRASES = named([['close'], ['hide']]);
export const isMissionOpen = (text, fill) => saidAlone(text, MISSION_OPEN_PHRASES, fill);
export const isMissionClose = (text, fill) => saidAlone(text, MISSION_CLOSE_PHRASES, fill);
