// Local-only build, round 3, item 2 (the owner, 2026-12-06): the change shown for a yes, said in the model's own words.
//
// On Claude's route, with "claude.wordQuestions" on, the change tools take one more field, ask: how the model would ask
// him for a yes to that call, in one short sentence. Code still decides that a question is needed, what it holds and
// whether his answer was a yes; the bubble keeps code's question word for word. The model's sentence is only said, and
// only when every check below passes; otherwise code's question is said. A yes runs code's call as the bubble shows it,
// whatever was said. The local route never gets the field.
//
// The checks (wordedQuestion), each failure named by one word (WHY) and logged without the words:
//   1. the same call: code placed no time differently from the model's (round 2's rule), so the sentence describes
//      what would run;
//   2. every piece is there, in a form code accepts: the to-do's title as it is (case and quotes aside), the action's
//      verb (VERBS), the day, the start, and the end or the length;
//   3. nothing else: no other number, time, weekday, month or date, no other to-do's title, no path or web address, no
//      word on the masking list outside the title;
//   4. the right form: one sentence ending in "?", within limits.spokenQuestionChars; nothing that claims it is done; no
//      other kind of question (which, when, what, where, how, or); no word of the no family;
//   5. the form of address is code's: the persona's name and address are taken out, and the clock adds them back;
//   6. not the clipped form (the owner, 2026-12-06): neither the bubble's own question nor a sentence that starts with
//      the bare verb ("Book …?", "Take … off the calendar?"); it is asked, "Shall I …?" or "…: shall I …?".
import { dayFrom, minutesBetween } from './calendar.mjs';

export const ASK_FIELD = 'How you would ask him for a yes to exactly this call, in one short spoken sentence in your manner, ending in "?": the action, the to-do\'s title as it is, and the day and times of the call. Nothing else: no other date, time or title. Ask it as "Shall I book …?" or "…: shall I book it?"; a sentence that is the bare action ("Book …?") is not used. Always fill it. The app checks it and says it; the bubble shows its own question.';
export const WHY = ['none', 'placed', 'form', 'long', 'clipped', 'title', 'verb', 'day', 'start', 'length', 'extra', 'other', 'path', 'masked', 'claim', 'kind', 'no'];

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const TENS = { thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90 };
// "may" is a month only beside a number: "May I book…?" is no date.
const TIME_WORDS = new Set(['today', 'tomorrow', 'tonight', 'yesterday', 'morning', 'afternoon', 'evening', 'noon', 'midday', 'midnight', 'am', 'pm', 'oclock', 'week', 'weekend', 'next', 'hour', 'hours', 'minute', 'minutes', 'half', 'quarter', 'day', 'days', 'month', 'year', ...WEEKDAYS, ...MONTHS.filter((m) => m !== 'may'), ...NUMBER_WORDS, ...Object.keys(TENS), 'hundred']);
/** The verbs each action may be asked with. */
export const VERBS = {
  schedule_block: /\b(?:book|block|schedule|pencil|put)\b/,
  move_block: /\b(?:move|push|shift|reschedule|bring)\b/,
  unschedule_block: /\b(?:take\b.*\boff|remove|unschedule|clear)\b/,
  done: /\b(?:mark\b.*\bdone|tick\b.*\boff|done|complete|finished)\b/,
  dropped: /\b(?:drop|let\b.*\bgo|mark\b.*\bdropped)\b/,
  open: /\b(?:reopen|open|back)\b/,
  due: /\b(?:due|deadline)\b/,
  reminder: /\bremind\b/,
  todo: /\b(?:add|put|note|make|keep)\b/,
};
const CLAIM = ['ive', 'i have', 'already', 'has been', 'have been', 'is now', 'are now', 'is done', 'are done', 'is dropped', 'is off', 'is booked', 'is moved', 'booked', 'scheduled', 'moved', 'added', 'saved', 'removed', 'ticked', 'marked', 'dropped', 'done'];
const OTHER_KIND = /\b(?:which|when|what|where|how|or)\b/;
const NO_WORD = /\b(?:no|not|dont|never|cancel|nope|nah)\b/;
// The owner, 2026-12-06: the verbs a clipped question starts with, bare ("Book …?"); the words that may come before one.
const BARE_VERBS = new Set(['book', 'block', 'schedule', 'pencil', 'put', 'slot', 'reserve', 'move', 'push', 'shift', 'reschedule', 'bring', 'take', 'remove', 'unschedule', 'clear', 'cancel', 'delete', 'mark', 'tick', 'complete', 'finish', 'close', 'drop', 'let', 'reopen', 'open', 'make', 'set', 'change', 'update', 'remind', 'add', 'note', 'keep', 'save', 'create', 'log', 'record', 'list', 'plan']);
const LEAD_WORDS = new Set(['ok', 'okay', 'right', 'alright', 'so', 'then', 'now', 'well', 'and', 'just']);
const plainQuestion = (t) => flat(t).replace(/["“”]/g, '').replace(/[^a-z0-9:]+/g, ' ').trim();

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const word = (n) => NUMBER_WORDS[n] ?? Object.entries(TENS).find(([, v]) => v === n)?.[0] ?? null;
/** What was written, in the plain form the checks read: lower case, apostrophes out, "3 p.m." as "3pm". */
const flat = (t) => String(t ?? '').toLowerCase().replace(/[‘’`']/g, '').replace(/\b([ap])\.m\.?/g, '$1m').replace(/\b(\d{1,2}(?::\d{2})?)\s+([ap]m)\b/g, '$1$2').replace(/o\s*clock/g, 'oclock');
const tokens = (t) => t.split(/[^a-z0-9:]+/).filter(Boolean).map((x) => x.replace(/:$/, ''));
const timeLike = (x) => /\d/.test(x) || TIME_WORDS.has(x);

/** A clock time ("15:00") → the tokens it may be said with, and a test that it was said. */
function clockForms(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? '').trim());
  if (!m) return null;
  const h = +m[1], min = +m[2], h12 = h % 12 || 12, ap = h < 12 ? 'am' : 'pm', mm = m[2];
  const allowed = new Set([`${h}:${mm}`, `${String(h).padStart(2, '0')}:${mm}`, `${h12}:${mm}`, `${h12}:${mm}${ap}`, `${h12}${ap}`, ap, word(h12), String(h12), ...(min === 0 ? ['oclock', String(h)] : []), ...(h === 12 && min === 0 ? ['noon', 'midday'] : []), ...(h === 0 && min === 0 ? ['midnight'] : []), ...(min === 30 ? ['half', 'past'] : []), ...(min === 15 || min === 45 ? ['quarter', 'past'] : []), ...(min ? [String(min), word(min)] : [])].filter(Boolean));
  const said = (toks) => toks.some((x) => [`${h}:${mm}`, `${String(h).padStart(2, '0')}:${mm}`, `${h12}:${mm}${ap}`, `${h12}${ap}`, ...(min === 0 ? [String(h12), word(h12)] : [`${h12}:${mm}`]), ...(h === 12 && min === 0 ? ['noon', 'midday'] : [])].includes(x));
  return { allowed, said };
}
/** A day (YYYY-MM-DD) → the tokens it may be said with, and a test that it was said. */
function dayForms(date, now) {
  const d = dayFrom(String(date ?? ''), now);
  if (!d) return null;
  const today = new Date(now), t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime(), dd = d.getDate();
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), dd).getTime() - t0) / 864e5);
  const named = [WEEKDAYS[d.getDay()], ...(diff === 0 ? ['today', 'tonight'] : []), ...(diff === 1 ? ['tomorrow'] : [])];
  const allowed = new Set([...named, MONTHS[d.getMonth()], String(dd), ordinal(dd), 'the', 'morning', 'afternoon', 'evening']);
  const said = (toks, text) => toks.some((x) => named.includes(x)) || new RegExp(`\\b(?:the ${ordinal(dd)}|${dd}(?:st|nd|rd|th)? ${MONTHS[d.getMonth()]}|${MONTHS[d.getMonth()]} ${dd}(?:st|nd|rd|th)?)\\b`).test(text);
  return { allowed, said, today: diff === 0 };
}
/** A length in minutes → the tokens it may be said with, and a test that it was said. */
function lengthForms(n) {
  if (!Number.isFinite(n) || n <= 0) return null;
  const h = Math.floor(n / 60), m = n % 60;
  const allowed = new Set([String(n), word(n), 'minutes', 'minute', 'hour', 'hours', 'half', 'quarter', String(h), word(h), String(m), word(m)].filter(Boolean));
  const count = (k) => `(?:${k}|${word(k) ?? k}${k === 1 ? '|an|a' : ''})`;
  const said = (text) => new RegExp(`\\b(?:${n}|${word(n) ?? n}) minutes?\\b`).test(text)
    || (m === 0 && new RegExp(`\\b${count(h)} hours?\\b`).test(text))
    || (n === 30 && /\bhalf an hour\b/.test(text))
    || (m === 30 && h > 0 && new RegExp(`\\b${count(h)} and a half hours?\\b|\\b${count(h)} hours? and a half\\b`).test(text))
    || (m > 0 && h > 0 && new RegExp(`\\b${count(h)} hours? (?:and )?(?:${m}|${word(m) ?? m}) minutes?\\b`).test(text));
  return { allowed, said };
}
/** What a call's times mean, to compare the model's call with code's: the day, the start, the length, the due time. */
function meaning(args, now) {
  const a = args ?? {}, ymd = (d) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : null), hm = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t ?? '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
  let length = Number.isFinite(Number(a.minutes)) && a.minutes != null ? Number(a.minutes) : null;
  if (length == null && a.start && a.end) { try { length = minutesBetween(a.start, a.end); } catch { length = null; } }
  return JSON.stringify([a.date ? ymd(dayFrom(String(a.date), now)) ?? String(a.date) : null, hm(a.start), length, a.due == null ? null : String(a.due).replace(/:00(?:\.000)?Z?$/, '')]);
}
/** The owner, 2026-12-06: an end equal to the start plus the length says the length ("from 09:00 to 10:00" for an hour). */
const endOf = (start, minutes) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(start ?? '').trim());
  if (!m || !Number.isFinite(minutes) || minutes <= 0) return null;
  const t = +m[1] * 60 + +m[2] + minutes;
  return t < 24 * 60 ? `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` : null;
};
const dueParts = (due) => { const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/.exec(String(due ?? '')); return m ? { date: m[1], time: m[2] ?? null } : null; };

/**
 * Whether the model's sentence may be said for this change. ask: its sentence; tool: the real tool; given: the model's
 * arguments as it made them; args: the call as code will run it; title: the to-do's title code's question names;
 * others: the other open to-dos' titles; masked(text) → how many words on the masking list text holds; strip: the
 * persona's name and form of address; max: limits.spokenQuestionChars.
 * → { ok: true, text } (the sentence, the address taken out) or { ok: false, why } (one of WHY).
 */
export function wordedQuestion({ ask, tool, given = {}, args = {}, title = '', bubble = '', now = Date.now(), others = [], masked = () => 0, strip = [], max = 200, timeFields = [] }) {
  if (typeof ask !== 'string' || !ask.trim()) return { ok: false, why: 'none' };
  if (timeFields.length && meaning(given, now) !== meaning(args, now)) return { ok: false, why: 'placed' };
  let text = ask.replace(/\s+/g, ' ').trim();
  for (const w of strip.filter(Boolean)) text = text.replace(new RegExp(`(?:,\\s*)?\\b${esc(w)}\\b(?:\\s*,)?`, 'gi'), ' ');
  text = text.replace(/\s+([,?])/g, '$1').replace(/^[\s,]+/, '').replace(/\s{2,}/g, ' ').trim();
  text = text.charAt(0).toUpperCase() + text.slice(1);
  if (text.length > max) return { ok: false, why: 'long' };
  if (bubble && plainQuestion(text) === plainQuestion(bubble)) return { ok: false, why: 'clipped' };
  // the title, as it is (case and quotes aside), then taken out so its own words don't count
  const name = String(title ?? '').trim();
  let rest = flat(text);
  if (name) {
    const at = rest.replace(/["“”]/g, '').indexOf(flat(name).replace(/["“”]/g, ''));
    if (at < 0) return { ok: false, why: 'title' };
    rest = rest.replace(/["“”]/g, '');
    rest = `${rest.slice(0, at)} TITLE ${rest.slice(at + flat(name).replace(/["“”]/g, '').length)}`;
  }
  if (!/^[^.!?]*\?$/.test(rest.trim())) return { ok: false, why: 'form' };
  { const first = tokens(rest).find((x) => !LEAD_WORDS.has(x)); if (first && BARE_VERBS.has(first)) return { ok: false, why: 'clipped' }; }
  if (/https?:|www\.|[/\\]|~\//.test(rest)) return { ok: false, why: 'path' };
  if (masked(rest.replace('TITLE', ' ')) > 0) return { ok: false, why: 'masked' };
  const low = rest.replace('TITLE', ' ').toLowerCase();
  for (const o of others) { const f = flat(o).replace(/["“”]/g, '').trim(); if (f.length >= 4 && f !== flat(name).replace(/["“”]/g, '').trim() && low.includes(f)) return { ok: false, why: 'other' }; }
  const toks = tokens(low);
  // the action's verb, and the words that would say it is done already
  const status = tool === 'update_commitment' ? (args.status ?? null) : null;
  const verb = tool === 'remember_commitment' ? (args.kind === 'reminder' ? VERBS.reminder : VERBS.todo) : tool === 'update_commitment' ? (status ? VERBS[status] ?? null : args.due ? VERBS.due : null) : VERBS[tool];
  const own = status === 'done' ? ['done'] : status === 'dropped' ? ['dropped'] : [];
  if (CLAIM.filter((c) => !own.includes(c)).some((c) => new RegExp(`\\b${c}\\b`).test(low))) return { ok: false, why: 'claim' };
  if (!verb || !verb.test(low)) return { ok: false, why: 'verb' };
  if (OTHER_KIND.test(low)) return { ok: false, why: 'kind' };
  if (NO_WORD.test(low)) return { ok: false, why: 'no' };
  // the day, the start, the end or the length: each said, and nothing else that is a time
  const allowed = new Set();
  const due = tool === 'remember_commitment' || tool === 'update_commitment' ? dueParts(args.due) : null;
  const date = due ? due.date : args.date ?? null, start = due ? due.time : args.start ?? null;
  if (date) {
    const f = dayForms(date, now);
    if (!f) return { ok: false, why: 'day' };
    f.allowed.forEach((x) => allowed.add(x));
    if (!f.today && !f.said(toks, low)) return { ok: false, why: 'day' };
  }
  if (start) {
    const f = clockForms(start);
    if (!f) return { ok: false, why: 'start' };
    f.allowed.forEach((x) => allowed.add(x));
    if (!f.said(toks)) return { ok: false, why: 'start' };
  }
  if (!due && (args.end || args.minutes)) {
    const e = clockForms(args.end ?? endOf(start, Number(args.minutes))), l = lengthForms(Number(args.minutes));
    e?.allowed.forEach((x) => allowed.add(x)); l?.allowed.forEach((x) => allowed.add(x));
    if (!((e && e.said(toks.slice(toks.findIndex((x) => ['to', 'until', 'till'].includes(x)) + 1 || toks.length))) || (l && l.said(low)))) return { ok: false, why: 'length' };
  }
  if (toks.some((x) => timeLike(x) && !allowed.has(x) && x !== 'title')) return { ok: false, why: 'extra' };
  return { ok: true, text };
}
