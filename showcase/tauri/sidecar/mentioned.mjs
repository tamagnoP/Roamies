// Follow-ups (the owner, 2026-12-09 15:41, item 3): what was just mentioned, by code, on all three routes. When Jarvis
// names or shows to-dos (code's lines, the local and Venice replies, Claude's reply), code keeps which ones: their ids,
// in the order named, in memory only, never logged, written or sent. His next request, within
// limits.mentionedMinutes, may then say "that one", "that task", "the first one", "the second", "the last one", "both",
// or, where the sentence is about a to-do, "it" and "them": code puts the whole title in their place before any model
// is asked. One candidate: taken. Several, and his words don't pick one: "Which one?" with their titles. None kept: as
// before. Never across a private-mode boundary, and never for pi, "forget" or the fixed phrases (the caller checks the
// fixed phrases and private requests; the words here). Pure, apart from createMentions' own memory.
import { decideAction, nameAside, normal, saysOpen } from './checks.mjs';
import { doneAsk } from './donewords.mjs';
import { phraseWords } from './phrases.mjs';

export const WHICH_ONE = 'Which one?';
const TODO_TOOLS = new Set(['update_commitment', 'schedule_block', 'move_block', 'unschedule_block']);
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bare = (t) => phraseWords(t).join(' ').replace(/^(?:the|my) /, '');

/** The to-dos a text names, by whole title (case and punctuation aside, "the" or "my" before it aside), in the order
 *  named; where two titles overlap, the longer. items: [{ id, title, private? }]. → [{ id, title, private? }] */
export function namedIn(text, items = []) {
  const t = ` ${phraseWords(text).join(' ')} `;
  if (!t.trim()) return [];
  const hits = [];
  for (const i of items) {
    const b = bare(i?.title ?? '');
    if (!i?.id || b.length < 3) continue;
    for (let at = t.indexOf(` ${b} `); at >= 0; at = t.indexOf(` ${b} `, at + 1)) hits.push({ item: i, at, end: at + b.length + 1 });
  }
  hits.sort((x, y) => x.at - y.at || (y.end - y.at) - (x.end - x.at));
  const out = [], taken = [];
  for (const h of hits) {
    if (taken.some((s) => h.at < s.end && s.at < h.end)) continue;
    taken.push(h);
    if (!out.some((o) => o.id === h.item.id)) out.push(h.item);
  }
  return out;
}

/** The done words' and "move it"'s third level of "it" (donewords.mjs whichIt): what this request's tools touched, else
 *  what was just mentioned. Ids. */
export const thirdLevel = (touched = [], mentioned = []) => (touched.length ? touched : mentioned);

/**
 * The memory of what was just mentioned. minutes() → limits.mentionedMinutes (0: off); now() → ms.
 * turn(): his own request starts. saw(text, items, priv): a line Jarvis said or showed (its to-dos replace what was kept
 * from an earlier exchange, and add to what this exchange named; a line naming none changes nothing). resolved(ids,
 * priv): this request was resolved to these. list(priv) → the ids his request may refer to: named during the exchange
 * before this one (or the lines since), within the minutes, with private mode as it was; else [].
 */
export function createMentions({ minutes = () => 5, now = () => Date.now() } = {}) {
  let n = 0, kept = null; // { ids, turn, at, priv, byResolve }
  return {
    turn() { n++; },
    saw(text, items, priv = false) {
      const ids = namedIn(text, items).map((i) => i.id);
      if (!ids.length) return;
      if (kept && kept.turn === n && kept.priv === !!priv && !kept.byResolve) kept = { ...kept, ids: [...new Set([...kept.ids, ...ids])], at: now() };
      else kept = { ids, turn: n, at: now(), priv: !!priv, byResolve: false };
    },
    resolved(ids, priv = false) { if (ids?.length) kept = { ids: [...ids], turn: n, at: now(), priv: !!priv, byResolve: true }; },
    list(priv = false) {
      const m = Number(minutes()) || 0;
      if (!kept || m <= 0 || kept.turn !== n - 1 || kept.priv !== !!priv || now() - kept.at > m * 60_000) return [];
      return [...kept.ids];
    },
    clear() { kept = null; },
  };
}

// The words. Ordinals: "the first (one)" and the like, "one" or the end of the sentence after it, or a word that can't
// be what the ordinal counts ("the first to Friday", "the second urgent?").
const ORD = { first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2, last: -1 };
const AFTER_ORD = new Set(['to', 'off', 'on', 'for', 'at', 'from', 'is', 'was', 'done', 'due', 'urgent', 'important', 'please', 'and', 'then', 'as', 'by', 'until', 'till', 'now', 'today', 'tomorrow']);
const NOT_FOR = /\b(?:forget|forgot|pi|hand(?:ed|ing)? (?:it |this |that )?(?:off|over)|handoff|hand-off)\b/;
// "it" and "them" only in these frames, besides a to-do action code decides once the title is in (decideAction) and
// the done words (doneAsk).
// BROKEN M44: nothing may follow but a day or a small word ("Is that one done cooking?" is no question about a to-do).
const AFTER_IT = String.raw`(?: (?:yet|already|still|now|then|today|tonight|tomorrow|please|thanks|or not|this week|next week|and (?:important|urgent)|or (?:important|urgent)|(?:(?:on|by|for|this|next) )?(?:today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)|(?:at|by) \d{1,2}(?::\d{2})?(?: ?[ap]m)?))*$`;
export // BROKEN M51 (the living table, step 2): each ends where the question or the change does: "drop it at the front desk", "make it important
// looking" and "when is it on the news" are about something else.
const IT_FRAMES = [
  new RegExp(String.raw`^(?:and |so |then )?(?:is|was|are|were) (?:it|they|them) (?:still )?(?:urgent|important|due|overdue|done|finished|scheduled|booked|on (?:the|my) (?:calendar|list))` + AFTER_IT),
  new RegExp(String.raw`^(?:and |so |then )?when (?:is|are) (?:it|they|them) (?:due|scheduled|booked|on(?: (?:the|my) calendar)?)` + AFTER_IT),
  /^(?:and |so |then )?what about (?:it|them)$/,
  /^(?:drop|rename) (?:it|them)\b(?! (?:at|in|into|onto|on|near|by the|over|down)\b)/,
  new RegExp(String.raw`^make (?:it|them) (?:not )?(?:urgent|important)(?: (?:and|but) (?:not )?(?:urgent|important))?` + AFTER_IT),
];

/** The referring words in his sentence: { kind: 'ord' | 'one' | 'both' | 'it' | 'them', index (ord), re } or null. */
function referOf(t) {
  const ord = /\bthe (first|1st|second|2nd|third|3rd|last)(?: (one|task|todo|to do|item|block))?\b(?: (\w+))?/.exec(t);
  if (ord?.[3] === 'of' || /\bthat one of\b/.test(t)) return null; // BROKEN M51: "that one of yours"
  if (ord && (ord[2] || !ord[3] || AFTER_ORD.has(ord[3]))) return { kind: 'ord', index: ORD[ord[1]], re: new RegExp(`\\bthe (?:${esc(ord[1])})(?:${ord[2] ? `[\\s-]+${ord[2].split(' ').map(esc).join('[\\s-]*')}` : ''})\\b`, 'i') };
  if (/\bthat (?:one|task)\b/.test(t)) return { kind: 'one', re: /\bthat (?:one|task)\b/i };
  if (/\bboth\b/.test(t) && !/\bboth of (?:us|you)\b/.test(t)) return { kind: 'both', re: /\bboth(?: of them)?\b/i };
  if (/\bthem\b/.test(t)) return { kind: 'them', re: /\bthem\b/i };
  if (/\bit\b/.test(t)) return { kind: 'it', re: /\bit\b/i };
  return null;
}
/** BROKEN M16 (replies step 3): his words are about a to-do he names only as "the first one", "the last one" or "that one"
 *  (a change to it, or whether it is due, urgent, booked or done), and code put no title in their place (referTo): nothing
 *  was listed to point at, so he is asked which (lite.mjs), and no model guesses. Anything looser ("what about the first
 *  one?", "read me the first one") may be about what was said before, and goes on. */
export function pointsAtNothing(said, { now = Date.now(), dayStart = 540, dayEnd = 1080, name = '' } = {}) {
  const raw = String(said ?? '').trim(), t = normal(raw);
  if (!t || NOT_FOR.test(t)) return false;
  const r = referOf(t);
  if (!r || !['ord', 'one'].includes(r.kind)) return false;
  const any = { id: 'any', title: 'Quokka ledger' }, text = finish(raw.replace(r.re, any.title)); // a title no one has: would code know what to do with one?
  const d = decideAction(text, { items: [any], now, dayStart, dayEnd, name, blocked: () => true });
  if (d?.title?.id === any.id && (TODO_TOOLS.has(d.tool) || d.tool === 'set_priority')) return true;
  if (doneAsk(text, { items: [any] })?.id === any.id) return true;
  const it = nameAside(normal(raw.replace(r.re, 'it')), name);
  return !/^(?:and |so |then )?what about\b/.test(it) && IT_FRAMES.some((re) => re.test(it));
}
/** The follow-ups' review (the owner, 2026-12-09, item 1): when code has put a title in place of his words, the request
 *  that sends his sentence carries one line, worded by code, so the reply names that to-do (on every route). titles:
 *  the whole titles, in his sentence's order. → the line, or null. */
export function nameNote(titles = []) {
  const list = [...new Set(titles.map((t) => String(t ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean))];
  if (!list.length) return null;
  const q = list.map((t) => `"${t}"`);
  return list.length === 1 ? `(From the app: ${q[0]} is the to-do he means; name it in your answer.)` : `(From the app: ${joinTitles(q)} are the to-dos he means; name them in your answer.)`;
}
/** The follow-ups' second review (the owner, 2026-12-10, answer b): on the local route, a reply that leaves out the one
 *  to-do code resolved gets its title in front ("Grant report draft: it is scheduled for 15:00 to 16:00 today."); a reply
 *  that names it, or an empty one, is left as it is. → the reply. */
export function withName(reply, title) {
  const r = String(reply ?? '').trim(), t = String(title ?? '').replace(/\s+/g, ' ').trim();
  if (!r || !t) return r;
  const flat = (x) => ` ${String(x).toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  if (flat(r).includes(flat(t))) return r;
  const first = r.split(/\s/)[0];
  const keep = /^I(?:['’](?:m|ve|ll|d))?[,.!?]?$/.test(first) || /^\p{Lu}{2}/u.test(first);
  return `${t}: ${keep ? r : r.charAt(0).toLowerCase() + r.slice(1)}`;
}
const joinTitles = (list) => (list.length <= 2 ? list.join(' and ') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const finish = (s) => { const x = String(s).trim(); return /[.?!]$/.test(x) ? x : `${x}.`; };

/**
 * What his words refer to, by code. list: the ids kept (createMentions().list); items: the open to-dos [{ id, title,
 * private? }]; the rest as decideAction takes it (now, dayStart, dayEnd, name, blocked, hasDue), and fill (the small
 * words, for the done words).
 * → null (nothing to refer to, or not these words: as before), { text, ids } (his sentence with the whole title(s) in
 *   place), { texts, ids } (a change to each of several: one sentence each), or { which: [{ id, title, private? }],
 *   question, fill(item) → text }.
 */
export function referTo(said, { list = [], items = [], now = Date.now(), dayStart = 540, dayEnd = 1080, name = '', fill, blocked = () => false, hasDue = () => false } = {}) {
  const cands = list.map((id) => items.find((i) => i.id === id)).filter(Boolean);
  if (!cands.length) return null;
  const raw = String(said ?? '').trim(), t = normal(raw);
  if (!t || NOT_FOR.test(t)) return null;
  const r = referOf(t);
  if (!r) return null;
  const put = (titles) => finish(raw.replace(r.re, joinTitles(titles)));
  const decided = (text, item) => {
    const d = decideAction(text, { items, now, dayStart, dayEnd, name, blocked, hasDue });
    if (d?.title?.id === item.id && TODO_TOOLS.has(d.tool)) return true; // a change to that to-do, never open or show
    const done = doneAsk(text, { items, ...(fill ? { fill } : {}) });
    return done?.id === item.id;
  };
  // An app is only ever the one he named (guarantee 6, item 5): a sentence that would open a to-do's title is left as said.
  if (saysOpen(put([cands[0].title]), name)) return null;
  const framed = (item) => decided(put([item.title]), item) || IT_FRAMES.some((re) => re.test(t));
  const one = (item) => ({ text: put([item.title]), ids: [item.id] });
  const several = (group) => {
    const texts = group.map((i) => put([i.title]));
    return group.every((i, k) => decided(texts[k], i)) ? { texts, ids: group.map((i) => i.id) } : { text: put(group.map((i) => i.title)), ids: group.map((i) => i.id) };
  };
  const ask = (group) => ({ which: group.slice(0, 3), question: WHICH_ONE, fill: (item) => put([item.title]) });
  switch (r.kind) {
    case 'ord': { const item = r.index < 0 ? cands.at(-1) : cands[r.index]; return item ? one(item) : null; }
    case 'one': return cands.length === 1 ? one(cands[0]) : ask(cands);
    case 'both': return cands.length === 2 ? several(cands) : null;
    case 'them': { if (!framed(cands[0])) return null; return cands.length === 1 ? one(cands[0]) : several(cands.slice(0, 5)); }
    case 'it': { if (!framed(cands[0])) return null; return cands.length === 1 ? one(cands[0]) : ask(cands); }
    default: return null;
  }
}
