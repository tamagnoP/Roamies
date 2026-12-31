// Ours (round 2, item 5; the catalogue plan's point 3): code asks for a missing piece. When code knows the action from
// his words and exactly one piece it needs is missing (a day, a time, a length, a reminder's time, a due day), code
// asks with buttons and no model is called; the answer, clicked or said, completes his sentence in his own words, and
// the request then goes on as if he had said it whole (on either route). Pure: no request, no file, no setting.
//   - The actions: those code decides from his words (checks.mjs, DECIDED: "remind me …", a to-do's due day), and a
//     block for an open to-do named by its whole title ("book / schedule / block out … for <title>", "put <title> on my
//     calendar"), asked about only; booking itself stays the model's.
//   - The questions are checks.mjs's own (QUESTIONS), and no question or button holds a to-do's title, so a private
//     title is never shown or spoken here.
//   - A day: Today (until the working day ends), Tomorrow, then the next weekday names. A time: the next free starts
//     in that day's plan (free(day, minutes, n), the calendar's), or in today's (a reminder; tomorrow's once today's
//     working day is over). A length: 30 minutes, an hour, two hours. The last button, "Never mind", changes nothing.
//   - Round 2, item 6 (the owner, 2026-12-04): which to-do, for a block moved or taken off and a due day, as the done
//     words have it (whichToDo): "it" or "that" (the caller works out which, as for the done words), a title two or
//     three open to-dos share, or one to three near what was heard (the word list's to-dos). The spoken question holds
//     no title; the buttons hold the titles, a private to-do's as "A private to-do". The pick completes his sentence
//     with the to-do's whole title.
//   - The owner, 2026-12-04: a block booked or moved for a to-do named by part of its title that two or three open
//     to-dos have is asked about the same way ("Which one?"); "change <title> to <time>" for a to-do with a block and a
//     due time asks "The block or the deadline?" (blockOrDeadline), and the answer makes his sentence a move or a new
//     deadline.
//   - What is said counts only when it is a button's label, "the first" to "the third", "never mind", or a piece that
//     completes his sentence by checks.mjs's own reading (placeTimes); anything else leaves the question open.
import { dayFrom, minutesBetween } from './calendar.mjs';
import { nearTitles } from './hearing.mjs';
import { BLOCK_OR_DEADLINE, QUESTIONS, decideAction, nameAside, normal, placeTimes, readPlaces, readTimes } from './checks.mjs';
import { hm, WEEKDAYS } from './when.mjs';

export const NEVER_MIND = 'Never mind';
const NONE_WORDS = /^(?:never mind|nevermind|none|none of these|neither|no|nope|cancel|forget it|nothing)$/;
const ORDINALS = { first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2 };
const POLITE = String.raw`(?:(?:please|can you|could you|would you|will you|hey|ok|okay|oh|right|so|and)\s+)*`;
export const BOOK = new RegExp(`^${POLITE}(?:book|schedule|block out|block|reserve|set aside|make time|find time)\\b`, 'u');
export const PUT = new RegExp(`^${POLITE}put\\b.+\\b(?:on|in) (?:my|the) calendar\\b(?! (?:page|photo|picture|app|of)\\b)`, 'u'); // BROKEN M52: "on the calendar page"
const NOT_BOOK = /\b(?:remind me|off|move|push|cancel|delete|remove|due|deadline|then|also)\b/;
const LENGTHS = [['30 minutes', 'for 30 minutes'], ['1 hour', 'for an hour'], ['2 hours', 'for two hours']];
const BEFORE = { start: ['at '], when: ['at ', 'in '], day: ['on '], due: ['on ', 'by '], length: ['for '] };

const base = (said) => String(said ?? '').trim().replace(/[\s.!?,;:]+$/, '');
const cleanAnswer = (text) => String(text ?? '').trim().replace(/^(?:(?:um|uh|er|well|so|ok|okay|please|make it|let's say|say)[\s,]+)+/i, '').replace(/[\s.!?,;:]+$/, '').replace(/(?:[\s,]+(?:please|thanks|thank you))+$/i, '');

/** The action code knows and the one piece it lacks, for his sentence. items: the open to-dos [{ id, title, kind }];
 *  free(dayMs, minutes, n) → up to n free starts (ms) on that day. → null, or { action, piece, question, choices (the
 *  buttons, "Never mind" last), clicks, hint, parse(text) → { kind: 'pick', row } | { kind: 'said', fill } |
 *  { kind: 'none' } | null, fill(answer) → his sentence completed, or null }. */
export function missingPiece(said, { items = [], now = Date.now(), dayStart = 540, dayEnd = 1080, name = '', free = () => [] } = {}) {
  const hours = { now, dayStart, dayEnd };
  const t = nameAside(normal(said), name);
  let action = null, title = '';
  const d = decideAction(said, { items, ...hours, name });
  if (d?.which) return null; // which to-do first (whichToDo)
  if (d?.action === 'remind' || d?.action === 'due' || d?.action === 'book') { action = d.action; title = d.action === 'remind' ? '' : d.words ?? d.title?.title ?? ''; }
  else if (!d && (BOOK.test(t) || PUT.test(t)) && !NOT_BOOK.test(t)) {
    const hit = toDoIn(t, items.filter((i) => (i.kind ?? 'commitment') === 'commitment'));
    if (hit) { action = 'book'; title = hit.words; }
  }
  if (!action) return null;
  const p = readPlaces(action, said, { ...hours, title });
  if (!p.missing || p.missing.length !== 1) return null;
  const piece = p.missing[0];
  const offers = piece === 'length' ? LENGTHS
    : piece === 'day' || piece === 'due' ? dayOffers(now, dayEnd)
      : piece === 'start' ? timeOffers(free, dayFrom(p.partial?.date ?? '', now)?.getTime() ?? null, p.partial?.minutes ?? 60, now, 'today')
        : piece === 'when' ? reminderOffers(free, now, dayEnd) : [];
  const complete = (fill) => { const s = `${base(said)} ${fill}${d?.stated ? ' now' : ''}`; return placeTimes(action, s, { ...hours, title }).places ? `${s}.` : null; };
  const kept = offers.filter(([, fill]) => complete(fill)).slice(0, 3);
  const choices = [...kept.map(([label]) => label), NEVER_MIND];
  const parse = pieceParser(piece, kept, complete);
  const fill = (a) => (a?.kind === 'pick' && kept[a.row] ? complete(kept[a.row][1]) : a?.kind === 'said' ? complete(a.fill) : null);
  return {
    action, piece, question: QUESTIONS[piece], choices,
    clicks: [...kept.map((_, row) => ({ kind: 'pick', row })), { kind: 'none' }],
    hint: kept.length ? `"the first", ${piece === 'length' ? 'a length' : piece === 'day' || piece === 'due' ? 'a day' : 'a time'}, or "never mind"` : `${piece === 'length' ? 'a length' : piece === 'day' || piece === 'due' ? 'a day' : 'a time'}, or "never mind"`,
    parse, fill,
  };
}

/** His answer to a question for a piece: a button's label, "the first", "never mind", or words that complete his sentence. */
const pieceParser = (piece, kept, complete) => (text) => {
  const said2 = cleanAnswer(text), p2 = said2.toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9:]+/g, ' ').trim();
  if (!p2) return null;
  if (NONE_WORDS.test(p2)) return { kind: 'none' };
  const ord = /^(?:the )?(first|second|third|1st|2nd|3rd)(?: one)?$/.exec(p2);
  if (ord) return ORDINALS[ord[1]] < kept.length ? { kind: 'pick', row: ORDINALS[ord[1]] } : null;
  const row = kept.findIndex(([label]) => label.toLowerCase().replace(/[^a-z0-9:]+/g, ' ').trim() === p2);
  if (row >= 0) return { kind: 'pick', row };
  const leads = /^(?:at|in|on|by|for|from|today|tomorrow|tonight|next)\b/i.test(said2) ? [''] : [...(BEFORE[piece] ?? []), ''];
  for (const lead of leads) if (complete(`${lead}${said2}`)) return { kind: 'said', fill: `${lead}${said2}` };
  return null;
};
/** BROKEN M85 (the owner, 2026-12-31): a block moved that isn't there is a new one; how long it is, when neither his words nor the to-do says:
 *  the same buttons as for a booking. start: HH:MM, for "until 11". minutes(answer) → the length, or null. */
export function lengthPiece(start) {
  const said = (fill) => { const p = placeTimes('book', `tomorrow at ${start} ${fill}`).places; try { return p ? p.minutes ?? minutesBetween(p.start, p.end) : null; } catch { return null; } };
  return {
    question: `That has no block yet. ${QUESTIONS.length}`, choices: [...LENGTHS.map(([label]) => label), NEVER_MIND], clicks: [...LENGTHS.map((_, row) => ({ kind: 'pick', row })), { kind: 'none' }],
    hint: '"the first", a length, or "never mind"', parse: pieceParser('length', LENGTHS, said),
    minutes: (a) => (a?.kind === 'pick' ? said(LENGTHS[a.row][1]) : a?.kind === 'said' ? said(a.fill) : null),
  };
}

/** The open to-do his sentence names for a block: its whole title, or its first two words or more ("the thesis
 *  chapter" for "Thesis chapter 2"), when exactly one to-do fits. → { item, words: what of it he said } or null */
function toDoIn(t, items) {
  const s = ` ${t} `, hits = [];
  for (const i of items) {
    const w = normal(i.title).replace(/^(?:the|my|a|an)\s+/, '').split(' ').filter(Boolean);
    for (let n = w.length; n >= Math.min(2, w.length) && n > 0; n--) { const words = w.slice(0, n).join(' '); if (s.includes(` ${words} `)) { hits.push({ item: i, words }); break; } }
  }
  return hits.length === 1 ? hits[0] : null;
}
/** Today (while the working day lasts), Tomorrow, then the next weekday names. → [[label, fill]] */
function dayOffers(now, dayEnd) {
  const n = new Date(now), mins = n.getHours() * 60 + n.getMinutes(), out = [];
  if (mins < dayEnd) out.push(['Today', 'today']);
  out.push(['Tomorrow', 'tomorrow']);
  for (let i = 2; out.length < 4 && i < 8; i++) { const w = WEEKDAYS[(n.getDay() + i) % 7]; out.push([w, `on ${w}`]); }
  return out;
}
/** The free starts on a day, as buttons. → [[label, fill]] */
function timeOffers(free, dayMs, minutes, now, which) {
  if (dayMs == null) return [];
  let starts = [];
  try { starts = free(dayMs, minutes, 4) ?? []; } catch { starts = []; }
  return starts.map((ms) => (which === 'tomorrow' ? [`Tomorrow, ${hm(ms)}`, `tomorrow at ${hm(ms)}`] : [hm(ms), `at ${hm(ms)}`]));
}
/** A reminder: the next free starts today, or tomorrow's once today's working day is over. */
function reminderOffers(free, now, dayEnd) {
  const n = new Date(now), today = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  const left = n.getHours() * 60 + n.getMinutes() < dayEnd ? timeOffers(free, today, 30, now, 'today') : [];
  return left.length ? left : timeOffers(free, new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1).getTime(), 30, now, 'tomorrow');
}

// ---- round 2, item 6: which to-do
export const WHICH_FRAMES = [
  ['unbook', /^(?:take|get|move|put|clear) (?<slot>.+?) off (?:my|the) calendar$/],
  ['unbook', /^(?:remove|clear) (?<slot>.+?) from (?:my|the) calendar$/],
  ['move', /^(?:move|push|shift|reschedule) (?<slot>.+?) (?<rest>(?:to|from|until|till) .+)$/],
  ['due', /^(?<slot>.+?)(?:'s| is) (?<how>now )?due (?<rest>.+)$/],
  ['due', /^(?<how>make) (?<slot>.+?) due (?<rest>.+)$/],
  ['due', /^(?<how>set|move|push|change) the deadline (?:for|of|on) (?<slot>.+?) to (?<rest>.+)$/],
];
const TIME_SMALL = new Set(['on', 'by', 'at', 'in', 'for', 'this', 'the', 'end', 'of', 'before', 'now', 'instead', 'then', 'am', 'pm', 'oclock', "o'clock"]);
/** Whether words are a time and nothing else. */
const aTime = (rest, o) => { const r = readTimes(rest, o), stray = new Set(r.stray); return r.times.length + r.stray.length > 0 && r.words.every((w, i) => r.used.has(i) || stray.has(w) || TIME_SMALL.has(w)); };
/** What a block is moved to: a time (a day, an hour, a bare number, "next week"), or a project (changed by code too, or the model's). */
const aMove = (rest, o) => aTime(rest, o) || /\bproject$/.test(rest) || readTimes(rest, o).times.length > 0 || /\b(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midday|midnight|morning|afternoon|evening|tonight|lunch|week|weekend|month|later|earlier|another (?:day|time))\b/.test(rest);
const IT_SLOT = new Set(['it', 'that', 'that one', 'this', 'this one']);
const TAIL = /(?:\s+(?:please|thanks|thank you|cheers))+$/;
const bareOf = (x) => normal(x).replace(/^(?:the|my|a|an)\s+/, '').replace(/^(?:the )?(?:block|time|slot) for (?:the |my )?/, '');
export const WHICH_QUESTION = 'Which one?';
export const PRIVATE_LABEL = 'A private to-do';
/** Which to-do his sentence means, when it asks to move a block, take one off the calendar or give a due day and names
 *  the to-do as "it" or "that", by a title more than one open to-do has, or by words near one to three titles (near:
 *  the to-dos whose titles may be heard near, as the done words have them). items: the open to-dos [{ id, title }].
 *  → null (named whole and alone, or not one of these: the words go on as before), or { action, it: true } (the
 *  caller works out which) | { action, which: [{ id, title }], near }, with fill(item) → his sentence completed with
 *  the to-do's whole title. */
export function whichToDo(said, { items = [], near = [], name = '', now = Date.now(), dayStart = 540, dayEnd = 1080 } = {}) {
  const t = nameAside(normal(said), name).replace(new RegExp(`^${POLITE}`, 'u'), '').replace(TAIL, '').trim();
  // The owner, 2026-12-04: part of a title that more than one open to-do has, for a block booked, moved or changed (and,
  // his answer 4 on item 7, a due time, off the calendar and done).
  const d = decideAction(said, { items, now, dayStart, dayEnd, name });
  if (d?.which) return { action: d.action, which: d.which.map(({ id, title, private: p }) => ({ id, title, ...(p ? { private: true } : {}) })), near: false, fill: (item) => withTitle(said, d.words, item.title) };
  if (d?.partial) return null; // one open to-do has those words: code shows it for a yes (codeRequest), no near titles asked
  for (const [action, re] of WHICH_FRAMES) {
    const m = re.exec(t);
    if (!m) continue;
    const slot = bareOf(m.groups.slot), rest = m.groups.rest ?? '';
    if (!slot || /\b(?:and|then|also|remind me)\b/.test(rest)) return null;
    if (action === 'due' && !aTime(rest, { now, dayStart, dayEnd })) return null; // BROKEN M39: "that is due to a mistake"
    if (action === 'move' && !aMove(rest, { now, dayStart, dayEnd })) return null; // BROKEN M51: "move it to the left a bit"
    const fill = (item) => (action === 'unbook' ? `Take ${item.title} off the calendar.` : action === 'move' ? `Move ${item.title} ${rest}.` : `${item.title} is ${m.groups.how && !/\b(?:now|instead)\b/.test(rest) ? 'now ' : ''}due ${rest}.`); // the owner, 2026-12-26: his change word stays, so a day he sets isn't shown for a yes after the pick
    if (IT_SLOT.has(slot) || IT_SLOT.has(normal(m.groups.slot))) return { action, it: true, fill };
    const hits = [...new Map(items.filter((i) => i?.id && bareOf(i.title) === slot).map((i) => [i.id, i])).values()];
    if (hits.length === 1) return null;
    if (hits.length > 1) return { action, which: hits.slice(0, 3).map(({ id, title, private: p }) => ({ id, title, ...(p ? { private: true } : {}) })), near: false, fill };
    const close = nearTitles(slot, near);
    return close.length ? { action, which: close.map(({ id, title, private: p }) => ({ id, title, ...(p ? { private: true } : {}) })), near: true, fill } : null;
  }
  return null;
}
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** His sentence with the words he said of a title (normal()'s) in place of the whole title. */
function withTitle(said, words, title) {
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${words.split(' ').map(esc).join('[\\s\\W]+')}(?![\\p{L}\\p{N}])`, 'iu');
  return `${base(said).replace(re, title)}.`;
}
const BLOCK_WORDS = /^(?:the )?(?:block|calendar|slot|time|first|1st|first one|the first one)$/;
const DEADLINE_WORDS = /^(?:the )?(?:deadline|due date|due day|due time|due|second|2nd|second one|the second one)$/;
/** The owner, 2026-12-04: "change <title> to <time>" when the to-do has a block and a due time: which of them. → null,
 *  or { question, choices, clicks, hint, parse(text) → { kind: 'pick', row: 0 (the block) | 1 (the deadline) } |
 *  { kind: 'none' } | null, fill(answer) → his sentence as a move ("Move …") or a new deadline ("Set the deadline for
 *  …"), or null }. blocked(id), hasDue(id): what the to-do has. */
export function blockOrDeadline(said, { items = [], name = '', now = Date.now(), dayStart = 540, dayEnd = 1080, blocked = () => false, hasDue = () => false } = {}) {
  const d = decideAction(said, { items, now, dayStart, dayEnd, name, blocked, hasDue });
  if (!(d?.action === 'change' && d.both)) return null;
  const m = /^(.*?)\b(?:change|update)\b\s+(.+)$/i.exec(base(said));
  if (!m) return null;
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const as = [`${cap(`${m[1]}move ${m[2]}`)}.`, `${cap(`${m[1]}set the deadline for ${m[2]}`)}.`];
  return {
    question: BLOCK_OR_DEADLINE, choices: ['The block', 'The deadline', NEVER_MIND],
    clicks: [{ kind: 'pick', row: 0 }, { kind: 'pick', row: 1 }, { kind: 'none' }],
    hint: '"the block", "the deadline", or "never mind"',
    parse: (text) => {
      const p = cleanAnswer(text).toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
      if (!p) return null;
      if (NONE_WORDS.test(p)) return { kind: 'none' };
      return BLOCK_WORDS.test(p) ? { kind: 'pick', row: 0 } : DEADLINE_WORDS.test(p) ? { kind: 'pick', row: 1 } : null;
    },
    fill: (a) => (a?.kind === 'pick' ? as[a.row] ?? null : null),
  };
}
/** The buttons for which to-do: the titles (a private to-do's as PRIVATE_LABEL, numbered when there are more), then
 *  "Never mind". */
export function whichLabels(which) {
  const priv = which.filter((x) => x.private).length;
  let n = 0;
  return [...which.map((x) => (x.private ? (priv > 1 ? `${PRIVATE_LABEL} (${++n})` : PRIVATE_LABEL) : x.title)), NEVER_MIND];
}
/** His answer to which to-do: a button's label or its words, "the first" to "the third", "never mind". → { kind:
 *  'pick', row } | { kind: 'none' } | null */
export function whichAnswer(text, which) {
  const p = cleanAnswer(text).toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  if (!p) return null;
  if (NONE_WORDS.test(p) || /^none of (?:these|them)$/.test(p)) return { kind: 'none' };
  const ord = /^(?:the )?(first|second|third|1st|2nd|3rd)(?: one)?$/.exec(p);
  if (ord) return ORDINALS[ord[1]] < which.length ? { kind: 'pick', row: ORDINALS[ord[1]] } : null;
  const labels = whichLabels(which).slice(0, -1).map((l) => l.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
  const exact = labels.indexOf(p.replace(/^(?:the|my) /, ''));
  if (exact >= 0) return { kind: 'pick', row: exact };
  const words = p.split(' ').filter((w) => !['the', 'my', 'one'].includes(w));
  const hit = labels.map((l, i) => [i, l.split(' ')]).filter(([, own]) => words.length && words.every((w) => own.includes(w)));
  return hit.length === 1 ? { kind: 'pick', row: hit[0][0] } : null;
}
