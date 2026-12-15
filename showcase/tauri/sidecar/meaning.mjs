// Queue item 10's plan (39a), built in the owner's second queue, item 5 (2026-11-30): understanding what he means for
// the harmless actions answered by code (wake up, open and close Mission Control, review my day, anything waiting?,
// what left the Mac today?, is everything all right?). Each action is written in meanings.json as what it needs, not as
// sentences; a sentence matches when every word of it is accounted for (saidAlone widened from sentences to slots).
// Three layers: the recogniser is told the words and gives its alternatives (voice/main.swift; tried here for matching
// only, never sent, logged or kept); near words, in code (one target word exact, the other near by letters or by a sound
// key); and the wordings he taught (learned after the model's tool did the action and he said yes, matched whole only).
// Not sure (a word left over, two actions, a must-not word): null, and the sentence goes to the model as before, which
// has a tool for each action. Pure: no state and no I/O; the caller keeps the learned wordings (state.json).
import { createHash } from 'node:crypto';
import TABLE from './meanings.json' with { type: 'json' };
import { SMALL_PAIRS, SMALL_WORDS, phraseWords, saidAlone } from './phrases.mjs';

const split = (s) => String(s).split(' ').filter(Boolean);
function compile(a) {
  return Object.freeze({
    label: a.label,
    targets: a.targets.map((t) => ({ parts: t.parts.map((p) => p.map(split)), gap: !!t.gap, near: new Set(t.near ?? []), needs: t.needs ? new Set(t.needs) : null })),
    verbs: a.verbs.map((v) => { const [head, tail = ''] = v.split('…'); return { head: split(head), tail: split(tail) }; }).sort((x, y) => (y.head.length + y.tail.length) - (x.head.length + x.tail.length)),
    frame: new Set(a.frame), mustNot: new Set(a.mustNot), verbWords: new Set(a.verbs.flatMap((v) => split(v.replace('…', ' ')))), default: a.default !== false && !a.needsVerb, needsVerb: !!a.needsVerb,
  });
}
export const MEANINGS = TABLE;
export const ACTIONS = Object.freeze(Object.fromEntries(Object.entries(TABLE.actions).map(([k, a]) => [k, compile(a)])));
export const ACTION_NAMES = Object.freeze(Object.keys(ACTIONS));
export const NEVER_NEAR = Object.freeze(TABLE.neverNear.map(split));
export const VERB_CLASSES = Object.freeze(Object.fromEntries(Object.entries(TABLE.verbClasses).map(([k, v]) => [k, Object.freeze([...v])])));
/** The tool the model has for each action (wake has none: any request already ends stand down). */
export const TOOL_OF = Object.freeze({ missionOpen: 'open_mission_control', missionClose: 'close_mission_control', review: 'review_day', waiting: 'whats_waiting', left: 'what_left', check: 'self_check', brief: 'give_briefing', carried: 'what_carried_over' }); // round 4, E5: the briefing he asks for and what carried over
export const ACTION_OF_TOOL = Object.freeze(Object.fromEntries(Object.entries(TOOL_OF).map(([a, t]) => [t, a])));
/** Whether an app named for the open tool is Mission Control: in Roamies it is always Roamies' own window, never macOS's
 *  (the owner, 2026-12-03, turn 3). "Mission Control", "Mission Control.app", "the Mission Control app", "macOS's
 *  Mission Control". */
export function isMissionControl(target) {
  const t = String(target ?? '').toLowerCase().replace(/[’`]/g, "'").replace(/["“”]/g, '').replace(/\.app$/, '').replace(/\s+/g, ' ').trim()
    .replace(/^(?:the |my |your )?(?:(?:apple|mac ?os|os ?x|the mac|mac|roamies|jarvis)(?:'s|')? )?/, '').replace(/ (?:app|application|window)$/, '');
  return t === 'mission control' || t === 'missioncontrol';
}
/** What a learned wording may hold at most, and how many are kept. */
export const LEARN = Object.freeze({ maxWords: 8, keep: 50, askAgainDays: 30 });
const NUMBER_WORDS = new Set(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand', 'million', 'first', 'second', 'third', 'fourth', 'fifth', 'half', 'quarter', 'noon', 'midnight']);

// ---------- near words: letters, and a sound key ----------
/** Damerau–Levenshtein distance (optimal string alignment). */
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
/** How many letters a single word may be off by: 4 letters or fewer none, 5 to 7 one, 8 or more two. */
export const lettersOff = (n) => (n <= 4 ? 0 : n <= 7 ? 1 : 2);
const VOWEL = /[aeiouy]/;
/** A sound key in the style of Metaphone: consonant classes, vowels dropped, repeats collapsed ("mission" MXN, "mix shop
 *  and" MKSXPNT, "should" XLT, "control" KNTRL). */
export function soundKey(text) {
  const s = String(text).toLowerCase().replace(/[^a-z]/g, '');
  let out = '';
  const put = (c) => { if (c && out.at(-1) !== c) out += c; };
  for (let i = 0; i < s.length;) {
    const r = s.slice(i), next = s[i + 1] ?? '';
    if (i === 0 && /^(kn|gn|pn|wr)/.test(r)) { i += 1; continue; }
    const sh = i > 0 ? /^(ssi|si|ti|ci)[aou]/.exec(r) : null;
    if (sh) { put('X'); i += sh[0].length; continue; }
    if (/^(sch)/.test(r)) { put('S'); put('K'); i += 3; continue; }
    if (/^(tch|sh|ch)/.test(r)) { put('X'); i += r.startsWith('tch') ? 3 : 2; continue; }
    if (r.startsWith('ph')) { put('F'); i += 2; continue; }
    if (r.startsWith('th')) { put('0'); i += 2; continue; }
    if (r.startsWith('ck')) { put('K'); i += 2; continue; }
    if (r.startsWith('gh')) { i += 2; continue; }
    if (r.startsWith('dg')) { put('J'); i += 2; continue; }
    if (r.startsWith('ng')) { put('N'); put('K'); i += 2; continue; }
    const c = s[i];
    if (VOWEL.test(c)) { i++; continue; }
    if (c === 'c') put(/[eiy]/.test(next) ? 'S' : 'K');
    else if (c === 'g') put(/[eiy]/.test(next) ? 'J' : 'K');
    else if (c === 'q' || c === 'k') put('K');
    else if (c === 'x') { put('K'); put('S'); }
    else if (c === 'z' || c === 's') put('S');
    else if (c === 'v' || c === 'f') put('F');
    else if (c === 'b' || c === 'p') put('P');
    else if (c === 'd' || c === 't') put('T');
    else if (c === 'h' || c === 'w') { if (VOWEL.test(next) && (i === 0 || !VOWEL.test(s[i - 1]))) put(c.toUpperCase()); }
    else put(c.toUpperCase());
    i++;
  }
  return out;
}
function lcs(a, b) {
  const d = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
  return d[a.length][b.length];
}
/** Whether heard words (1 to 3) stand near one target word: one word a few letters off, or the span's sound key holding
 *  two thirds of the target's, in order, with about as many letters (within half). */
export function nearWord(span, target) {
  if (!span.length || span.length > 3) return false;
  if (span.length === 1 && span[0] === target) return false;
  const off = lettersOff(target.length);
  if (span.length === 1 && off > 0 && editDistance(span[0], target) <= off) return true;
  const joined = span.join(''), key = soundKey(joined), want = soundKey(target);
  if (want.length < 3) return false;
  if (joined.length < target.length * 0.5 || joined.length > target.length * 1.5) return false;
  return lcs(key, want) >= Math.ceil((2 * want.length) / 3);
}
const holds = (words, phrase) => { for (let i = 0; i + phrase.length <= words.length; i++) if (phrase.every((x, j) => words[i + j] === x)) return true; return false; };

// ---------- the rule ----------
/** The positions the small pairs ("can you") take. */
function pairsAt(w) {
  const used = new Set();
  for (let i = 0; i < w.length;) {
    const p = SMALL_PAIRS.find((x) => x.every((y, j) => w[i + j] === y));
    if (p) { for (let j = 0; j < p.length; j++) used.add(i + j); i += p.length; } else i++;
  }
  return used;
}
const at = (w, i, seq, used) => seq.length > 0 && seq.every((x, j) => w[i + j] === x && !used.has(i + j));
/** Every place the target's parts are found, in order: [[positions…]]. gap: frame words may stand between the parts. */
function placesOf(w, t, used, frame, fill) {
  const out = [];
  const between = (i) => frame.has(w[i]) || fill.has(w[i]) || used.has(i);
  const walk = (k, from, taken) => {
    if (k === t.parts.length) { out.push(taken); return; }
    for (let i = from; i < w.length; i++) {
      if (k > 0 && i > from && (!t.gap || !between(i - 1))) break;
      for (const opt of t.parts[k]) if (at(w, i, opt, used)) walk(k + 1, i + opt.length, [...taken, ...opt.map((_, j) => i + j)]);
    }
  };
  walk(0, 0, []);
  return out;
}
/** With the target at taken: the rest accounted for by at most one verb, the frame words and the small words. */
function restFits(w, a, used, fill, t) {
  if (t.needs && !w.some((x) => t.needs.has(x))) return false;
  const ok = (u) => w.every((x, i) => u.has(i) || a.frame.has(x) || fill.has(x));
  if (!a.needsVerb && ok(used)) return true;
  for (const v of a.verbs) {
    for (let i = 0; i < w.length; i++) {
      if (!at(w, i, v.head, used)) continue;
      const u = new Set(used);
      v.head.forEach((_, j) => u.add(i + j));
      let fine = true, from = i + v.head.length;
      for (const tw of v.tail) { let j = from; while (j < w.length && (u.has(j) || w[j] !== tw)) j++; if (j >= w.length) { fine = false; break; } u.add(j); from = j + 1; }
      if (fine && ok(u)) return true;
    }
  }
  return false;
}
const mustNotIn = (w, a, pairs) => w.some((x, i) => !pairs.has(i) && a.mustNot.has(x));
/** One action against words: 'exact', 'near' (when near is allowed), 'seen' (its target is there, the rest isn't
 *  accounted for), or null. */
function judge(w, a, fill, near) {
  const pairs = pairsAt(w);
  let seen = false;
  for (const t of a.targets) {
    for (const taken of placesOf(w, t, pairs, a.frame, fill)) {
      seen = true;
      if (mustNotIn(w, a, new Set([...pairs, ...taken]))) continue; // item 3a/3b (2026-12-10): a must-not word that is part of the target itself ("you with me") doesn't refuse it
      if (restFits(w, a, new Set([...pairs, ...taken]), fill, t)) return 'exact';
    }
  }
  if (!near) return seen ? 'seen' : null;
  for (const t of a.targets) {
    if (t.parts.length !== 2) continue;
    for (const k of [0, 1]) {
      if (!t.near.has(1 - k)) continue; // the part that may be near is the other one
      const other = t.parts[1 - k].filter((o) => o.length === 1).map((o) => o[0]);
      for (const opt of t.parts[k]) {
        for (let p = 0; p < w.length; p++) {
          if (!at(w, p, opt, pairs)) continue;
          for (let len = 1; len <= 3; len++) {
            const s = k === 1 ? p - len : p + opt.length, e = s + len;
            if (s < 0 || e > w.length) continue;
            const span = w.slice(s, e);
            if (span.some((_, j) => pairs.has(s + j))) continue;
            // a span is only the misheard words: never the target word itself, and never starting or ending with a word
            // the rule accounts for anyway (a frame word, a small word, a verb's word): "bring me should control" stays out
            if (span.some((x) => other.includes(x) || opt.includes(x)) || [span[0], span.at(-1)].some((x) => a.frame.has(x) || fill.has(x) || a.verbWords.has(x))) continue;
            if (!other.some((o) => nearWord(span, o))) continue;
            const seq = k === 1 ? [...span, ...opt] : [...opt, ...span];
            if (NEVER_NEAR.some((n) => holds(seq, n))) continue;
            seen = true;
            const taken = [...opt.map((_, j) => p + j), ...span.map((_, j) => s + j)];
            if (w.some((x, i) => !pairs.has(i) && !taken.includes(i) && a.mustNot.has(x))) continue; // the must-not words count outside what was misheard
            if (restFits(w, a, new Set([...pairs, ...taken]), fill, t)) return 'near';
          }
        }
      }
    }
  }
  return seen ? 'seen' : null;
}

/** What a sentence means, by the table. fill: the small words (smallFill). near: layer 2 allowed.
 *  → { action, by: 'exact' | 'near' } | { unsure: 'two' | 'left over' } | null (none of the actions) */
export function meaningOf(text, { fill = SMALL_WORDS, near = true, actions = ACTION_NAMES } = {}) {
  const w = phraseWords(text), f = new Set(fill);
  if (!w.length || w.every((x) => f.has(x))) return null;
  const exact = [], nearly = [];
  let seen = false;
  for (const name of actions) {
    const r = judge(w, ACTIONS[name], f, false);
    if (r === 'exact') exact.push(name); else if (r === 'seen') seen = true;
  }
  if (exact.length === 1) return { action: exact[0], by: 'exact' };
  if (exact.length > 1) return { unsure: 'two' };
  if (near) for (const name of actions) { const r = judge(w, ACTIONS[name], f, true); if (r === 'near') nearly.push(name); else if (r === 'seen') seen = true; }
  if (nearly.length === 1) return { action: nearly[0], by: 'near' };
  if (nearly.length > 1) return { unsure: 'two' };
  return seen ? { unsure: 'left over' } : null;
}

// ---------- learned wordings ----------
/** His words as a wording is kept: lower case, apostrophes dropped, the small words and pairs taken out. */
export function wordingWords(text, fill = SMALL_WORDS) {
  const w = phraseWords(text), f = new Set(fill), pairs = pairsAt(w);
  return w.filter((x, i) => !pairs.has(i) && !f.has(x));
}
/** A key for a wording that was asked about (state.json keeps the key, never the words). */
export const wordingKey = (words) => createHash('sha256').update(words.join(' ')).digest('hex').slice(0, 16);
/** The learned wording a sentence is, whole (the small words aside), or null. */
export function learnedOf(text, wordings = [], fill = SMALL_WORDS) {
  for (const x of wordings) if (Array.isArray(x?.words) && x.words.length && ACTIONS[x.action] && saidAlone(text, [x.words], fill)) return x;
  return null;
}
/**
 * Whether his sentence may be learned as a wording of action, after the model's tool did it. → its words, or null.
 * titles: the to-dos' titles; masked: the words on his masking list; fixed(text): one of the fixed phrases (fixed.mjs:
 * stand down, company, private mode, back to Claude, alone again, "use Claude", "use Venice", "use the local model"); wordings: those kept already.
 */
export function learnable(text, action, { fill = SMALL_WORDS, titles = [], masked = [], fixed = () => false, wordings = [] } = {}) {
  const a = ACTIONS[action];
  if (!a || !TOOL_OF[action]) return null;
  const words = wordingWords(text, fill);
  if (!words.length || words.length > LEARN.maxWords) return null;
  if (words.some((x) => /\d/.test(x) || NUMBER_WORDS.has(x))) return null;
  if (words.some((x) => a.mustNot.has(x))) return null;
  if (fixed(text)) return null;
  const inIt = (s) => { const p = phraseWords(s); return p.length > 0 && holds(words, p); };
  if (titles.some((t) => phraseWords(t).join('').length >= 3 && inIt(t))) return null;
  if (masked.some((m) => inIt(m))) return null;
  const m = meaningOf(text, { fill, near: false });
  if (m?.action) return null; // code already takes it (as this action or another)
  const targetsOf = (x) => JSON.stringify(x.targets.map((t) => t.parts));
  if (ACTION_NAMES.some((n) => n !== action && targetsOf(ACTIONS[n]) !== targetsOf(a) && judge(words, ACTIONS[n], new Set(fill), false) === 'seen')) return null; // it names another action's target
  if (learnedOf(text, wordings, fill)) return null;
  return words;
}
/** The list with a wording added (or, already there, kept as it is): at most LEARN.keep, the oldest unused dropped first. */
export function addWording(list, words, action, now = Date.now(), id = `w${now.toString(36)}`) {
  const l = (Array.isArray(list) ? list : []).filter((x) => x?.words?.join(' ') !== words.join(' '));
  l.push({ id, words: [...words], action, learned: now, used: 0, lastUsed: null });
  while (l.length > LEARN.keep) {
    const unused = l.filter((x) => !x.used), pool = unused.length ? unused : l;
    const old = pool.reduce((o, x) => ((x.lastUsed ?? x.learned) < (o.lastUsed ?? o.learned) ? x : o));
    l.splice(l.indexOf(old), 1);
  }
  return l;
}
/** The list with one use of a wording counted. */
export const usedWording = (list, id, now = Date.now()) => (Array.isArray(list) ? list : []).map((x) => (x?.id === id ? { ...x, used: (x.used ?? 0) + 1, lastUsed: now } : x));

/**
 * What he means, all layers: a learned wording, the table (exact, then near when allowed), then the recogniser's
 * alternatives (learned or exact, one action among them). alts are used here only. on: false: nothing (today's tables
 * only). → { action, by: 'learned' | 'exact' | 'near' | 'alternative', wording? } | { unsure } | null
 */
export function understand(text, { alts = [], wordings = [], fill = SMALL_WORDS, on = true, nearly = true } = {}) {
  if (!on) return null;
  const learned = learnedOf(text, wordings, fill);
  if (learned) return { action: learned.action, by: 'learned', wording: learned };
  const m = meaningOf(text, { fill, near: nearly });
  if (m?.action) return m;
  const found = new Map();
  for (const alt of (Array.isArray(alts) ? alts : []).slice(0, 10)) {
    if (typeof alt !== 'string' || !alt.trim()) continue;
    const l = learnedOf(alt, wordings, fill);
    const a = l ? { action: l.action, wording: l } : meaningOf(alt, { fill, near: false });
    if (a?.action && !found.has(a.action)) found.set(a.action, a.wording ?? null);
  }
  if (found.size === 1) { const [[action, wording]] = [...found]; return { action, by: 'alternative', ...(wording ? { wording } : {}) }; }
  return m;
}
