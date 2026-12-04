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
//   - What is said counts only when it is a button's label, "the first" to "the third", "never mind", or a piece that
//     completes his sentence by checks.mjs's own reading (placeTimes); anything else leaves the question open.
import { dayFrom } from './calendar.mjs';
import { QUESTIONS, decideAction, nameAside, normal, placeTimes, readPlaces } from './checks.mjs';
import { hm, WEEKDAYS } from './when.mjs';

export const NEVER_MIND = 'Never mind';
const NONE_WORDS = /^(?:never mind|nevermind|none|none of these|neither|no|nope|cancel|forget it|nothing)$/;
const ORDINALS = { first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2 };
const POLITE = String.raw`(?:(?:please|can you|could you|would you|will you|hey|ok|okay|oh|right|so|and)\s+)*`;
const BOOK = new RegExp(`^${POLITE}(?:book|schedule|block out|block|reserve|set aside|make time|find time)\\b`, 'u');
const PUT = new RegExp(`^${POLITE}put\\b.+\\b(?:on|in) (?:my|the) calendar\\b`, 'u');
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
  if (d?.action === 'remind' || d?.action === 'due') { action = d.action; title = d.action === 'due' ? d.title?.title ?? '' : ''; }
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
  const complete = (fill) => { const s = `${base(said)} ${fill}`; return placeTimes(action, s, { ...hours, title }).places ? `${s}.` : null; };
  const kept = offers.filter(([, fill]) => complete(fill)).slice(0, 3);
  const choices = [...kept.map(([label]) => label), NEVER_MIND];
  const parse = (text) => {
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
  const fill = (a) => (a?.kind === 'pick' && kept[a.row] ? complete(kept[a.row][1]) : a?.kind === 'said' ? complete(a.fill) : null);
  return {
    action, piece, question: QUESTIONS[piece], choices,
    clicks: [...kept.map((_, row) => ({ kind: 'pick', row })), { kind: 'none' }],
    hint: kept.length ? `"the first", ${piece === 'length' ? 'a length' : piece === 'day' || piece === 'due' ? 'a day' : 'a time'}, or "never mind"` : `${piece === 'length' ? 'a length' : piece === 'day' || piece === 'due' ? 'a day' : 'a time'}, or "never mind"`,
    parse, fill,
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
