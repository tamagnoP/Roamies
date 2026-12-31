// Local-only build (feature 23): the checks on a request, worked out by code. They take what he said, the tool calls
// and the tool results, and know nothing of which model made the calls: the local model uses them now (lite.mjs), the
// Claude route is to use them in a later feature.
//   - Times are not the model's: code reads every time, day and length from his own sentence with the parsers the
//     tools use (`timesIn`) and places them by the action's rules (`PLACES`). What can't be placed, or a time the
//     action needs and he didn't say: nothing is saved, and a code-worded question names what is missing.
//   - One change per request: a request that asks for two gets a code-worded line asking for one at a time.
//   - The to-do is named by its title; code finds it (`matchTitle`), or asks which.
//   - Actions decided by code from fixed words in his sentence (`DECIDED`): "remind me" is a reminder, "is due",
//     "deadline", "by <day>" a due time, and a few more whose words leave no doubt. What code decided is saved at once;
//     a change the model chose is first shown to him as a code-worded question (`changeQuestion`) for a yes. A
//     reminder whose time and text code can read is made by code alone (`reminderByCode`), and so is a new to-do
//     (`todoByCode`; round 2, item 6). A block booked, moved or taken off, a due time or done, for a to-do named by part
//     of its title (two words or more, one open to-do has them), is decided too, and shown first for a yes (`partIn`;
//     the owner, 2026-12-04; due, off the calendar and done: his answer 4 on item 7).
//     "Change <title> to <time>" is a move when the to-do has only a block, a due time when it has only that, and is
//     asked about when it has both (the owner, 2026-12-04).
//   - A reply that says something was done, moved, booked or saved without a tool result in that request confirming
//     it is replaced by a code-worded line saying nothing was changed; with no tool called at all, so is one that
//     promises an action ("I'll", "I will", "noted", "I have").
//   - After a tool that changes something, what he is told is a code-worded line from its result.
import { dayChoice, dayFrom, nextDays } from './calendar.mjs';
import { clockSaid, parseWhen, stretchStart, writtenTimes, ymd } from './daily.mjs';
import { CHANGE_KINDS, CLAIM_CHANGE, CLAIM_LINES, CLAIM_QUESTION, CLAIM_REMARK, CLAIM_RULE, asksBackOrCant, asksChange, asksChangeIn, asksEarlier, asksQuestion, bareDone, claimOf, claimsChange, forbidsChange as forbidsLocal, forbidsOnce, KEPT_BY, keptClaimOf, MORE_CHANGE_ASK, namesEarlier, politeAsk, promisesRule, READ_TOOLS, saysNow, statesHowThingsAre, onlyCourtesy, onlyOffers, stillClaims, withoutOffers } from './claims.mjs';
import { nearTitles } from './hearing.mjs';
import { editDistance, lettersOff } from './meaning.mjs';
import { notARead } from './readsask.mjs'; // round 4, E6c: the word "note" that is not his vault (BROKEN 3, 4 and 34)

const written = (t) => writtenTimes(t, { spans: true });
/** Words as they are compared: lower case, spacing and punctuation aside (a colon between digits stays: "16:30"). */
export const normal = (t) => String(t ?? '').toLowerCase().replace(/[’‘`]/g, '\'').replace(/(\d):(\d)/g, '$1\u0000$2').replace(/[^\p{L}\p{N}'\u0000]+/gu, ' ').replace(/\u0000/g, ':').replace(/\s+/g, ' ').trim();
// ---- his sentence: the times, days and lengths in it ----
const LEN_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, fifty: 50, sixty: 60, ninety: 90 };
const LEN_UNIT = { minute: 1, minutes: 1, min: 1, mins: 1, hour: 60, hours: 60, hr: 60, hrs: 60 };
/** A length as said ("an hour", "90 minutes", "half an hour", "an hour and a half", "for two hours"). → minutes, or
 *  null when it is not a length alone. */
export function lengthSaid(text) {
  const t = normal(text).replace(/^for /, '');
  if (/^half an? hour$/.test(t)) return 30;
  if (/^(?:a )?quarter of an hour$/.test(t)) return 15;
  let m = /^(an?|one|two|three|four|\d{1,2}) hours? and a half$/.exec(t) ?? /^(one|two|three|four|\d{1,2}) and a half hours?$/.exec(t);
  if (m) { const n = /^\d+$/.test(m[1]) ? +m[1] : LEN_NUM[m[1]]; return n ? n * 60 + 30 : null; }
  m = /^(\d{1,3}|[a-z]+(?: five)?) (minutes?|mins?|hours?|hrs?)$/.exec(t);
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? +m[1] : LEN_NUM[m[1]];
  return n ? n * LEN_UNIT[m[2]] : null;
}
const HOUR_NAMES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const FULL_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const MONTH_WORDS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
// Round 4, E3: 'this' is clock vocabulary too, so "4 this afternoon" is read as one time, as "4 in the afternoon" is.
const DAY_VOCAB = new Set(['today', 'tonight', 'tomorrow', 'next', 'the', 'of', 'day', 'after', 'st', 'nd', 'rd', 'th', ...FULL_DAYS, ...MONTH_WORDS]);
const CLOCK_VOCAB = new Set(['half', 'past', 'quarter', 'to', 'am', 'pm', 'o', 'clock', 'oclock', 'noon', 'midday', 'in', 'the', 'this', 'morning', 'afternoon', 'evening', 'at', 'night', 'oh', 'fifteen', 'twenty', 'thirty', 'forty', ...HOUR_NAMES]);
const isNum = (w) => /^\d{1,2}(?::\d{2})?$/.test(w);
const isDayWord = (w) => DAY_VOCAB.has(w) || /^\d{1,2}(?:st|nd|rd|th)?$/.test(w);
// A bare number ("2", "four") is a time only after one of these: "figure 3" is not a time.
const BEFORE_A_TIME = new Set(['at', 'from', 'to', 'until', 'till', 'by', 'around', 'before', 'after', 'about', 'between', 'and', 'or']);
// A span never starts with these: the words around a time are not part of it.
const LEAD = new Set(['at', 'from', 'to', 'until', 'till', 'by', 'around', 'before', 'after', 'about', 'between', 'and', 'on', 'this', 'due', 'for', 'the', 'of', 'past', 'o', 'clock', 'am', 'pm']);
// Words that say something about time: one of them left over, not placed, means a time code couldn't read.
const ALWAYS_TIME = new Set([...FULL_DAYS, ...MONTH_WORDS.filter((m) => m !== 'may'), 'today', 'tonight', 'tomorrow', 'yesterday', 'noon', 'midday', 'midnight', 'morning', 'afternoon', 'evening', 'night', 'tonight', 'weekend', 'week', 'weeks', 'fortnight', 'month', 'months', 'am', 'pm', 'oclock', 'o\'clock', 'lunchtime', 'eod', 'mon', 'tue', 'tues', 'wed', 'thu', 'thur', 'thurs', 'fri', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec']);
const UNIT_WORDS = new Set(['minute', 'minutes', 'min', 'mins', 'hour', 'hours', 'hr', 'hrs', 'day', 'days']);
const COUNT_WORDS = new Set(['a', 'an', 'half', 'couple', 'few', 'several', ...Object.keys(LEN_NUM)]);
const isCount = (x) => /^\d+(?:[.:]\d+)?$/.test(x) || COUNT_WORDS.has(x) || HOUR_NAMES.includes(x);
// Round 4, E2 (2026-12-13): "am" and "pm" say something about time only after a number ("9 am", "half past 9 pm").
// The verb carries no time at all: "I am done with it", "I am not doing it", "Am I busy on Monday?" were refused on
// every route before this, by code and before any model (BROKEN 5 and 10).
const AM_PM = new Set(['am', 'pm']);
const afterClock = (prev) => /^\d{1,2}(?::\d{2})?$/.test(prev) || HOUR_NAMES.includes(prev) || ['oclock', "o'clock", 'noon', 'midday', 'midnight'].includes(prev);
function strayAt(w, j) {
  const x = w[j], prev = w[j - 1] ?? '', next = w[j + 1] ?? '';
  if (AM_PM.has(x)) return afterClock(prev);
  if (ALWAYS_TIME.has(x)) return true;
  if (x === 'may' && (isCount(prev) || isCount(next))) return true;
  if (UNIT_WORDS.has(x)) return isCount(prev) || isCount(w[j - 2] ?? '');
  if (x === 'half' || x === 'quarter') return isCount(next) || ['past', 'to', 'an', 'hour'].includes(next);
  if (/^\d{1,2}:\d{2}$/.test(x) || /^\d{1,2}(?:st|nd|rd|th)$/.test(x)) return true;
  return (/^\d{1,2}$/.test(x) || HOUR_NAMES.includes(x)) && BEFORE_A_TIME.has(prev);
}
const NAME_BEFORE = new Set(['the', 'a', 'my', 'our', 'your', 'his', 'her']);
// BROKEN M60 (the living table, step 4): an hour with nothing in front of it ("tomorrow, eleven to twelve") is a time when it starts its
// part of the sentence, or follows a day, and "to", "until" or "till" and another time come after it.
const OCLOCK = new Set(['oclock', 'o\'clock']);
const SPAN_WORDS = new Set(['to', 'until', 'till']), PART_END = /[,;!?–—]+|:(?!\d)|\.(?!\d)|\s-\s/;
// Y10 (the owner, 2026-12-28): or right after a verb that keeps or books it ("hold two to three on Friday"), when nothing counted follows
// ("hold two to three samples"). After "me", "want" and "need" a day must follow.
const KEEPS = new Set(['hold', 'keep', 'block', 'book', 'reserve', 'schedule']), ASKS_FOR = new Set(['me', 'want', 'need']), A_DAY = new Set([...FULL_DAYS, 'today', 'tonight', 'tomorrow', 'next', 'this']), AFTER_STRETCH = new Set(['for', 'free', 'open', 'clear', 'as', 'please', 'in']);
const keepsIt = (w, i) => KEEPS.has(w[i - 1]) || (['out', 'off'].includes(w[i - 1]) && ['block', 'book'].includes(w[i - 2])) || (w[i - 1] === 'aside' && w[i - 2] === 'set');
/** The places in his words where a part of the sentence starts: after a comma, a colon, a full stop, a dash. */
function partStarts(text, count) {
  const at = new Set([0]);
  let k = 0;
  for (const part of String(text ?? '').split(PART_END)) { k += normal(part).split(' ').filter(Boolean).length; at.add(k); }
  return k === count ? at : new Set([0]);
}
/** His sentence with a title's words as "it", his commas kept where the title has none (BROKEN M60: they say where a part starts). */
function withoutTitle(said, title) {
  if (!title || !` ${normal(said)} `.includes(` ${title} `)) return said;
  const parts = ` ${String(said).split(PART_END).map(normal).filter(Boolean).join(' , ')} `, plain = ` ${normal(said)} `;
  return (parts.includes(` ${title} `) ? parts : plain).replace(` ${title} `, ' it ').trim();
}
// BROKEN M61: a part of the day said after its day ("Monday morning from nine to eleven") says which hours they are. Read so when the
// hours he said fall in it (a morning from five); when they don't, or he said none, it stays a word code can't place.
const DAY_PARTS = { morning: ['in the morning', 300, 720], afternoon: ['in the afternoon', 720, 1080], evening: ['in the evening', 1020, 1440], night: ['at night', 1080, 1800] };
function dayPartRead(w, out, used, o) {
  const days = out.filter((x) => x.kind === 'day'), clocks = out.filter((x) => x.kind === 'clock'), i = days[0]?.end, part = DAY_PARTS[w[i]];
  if (days.length !== 1 || !part || used.has(i) || !clocks.length || out.some((x) => x.kind === 'rel')) return;
  const [words, from, until] = part, mins = (t) => clockSaid(t, { ...o, asWritten: false, laterDay: true }), texts = [];
  let last = -1;
  for (const c of clocks) {
    const text = [`${c.text} ${words}`, c.text].find((t) => { const m = mins(t); return m !== null && (last < 0 ? m >= from && m < until : m > last); });
    if (!text) return;
    last = mins(text); texts.push(text);
  }
  clocks.forEach((c, k) => { c.text = texts[k]; });
  used.add(i);
}
// BROKEN M81 (the owner, 2026-12-28): "tonight" says which hours the ones he gives are ("tonight at 8" is 20:00), as in "at 8 tonight".
// Not one that says where the thing is now, before "to tonight".
function tonightRead(out) {
  const days = out.filter((x) => x.kind === 'day'), k = out.indexOf(days[0]);
  if (days.length !== 1 || days[0].text !== 'tonight') return;
  out.forEach((x, i) => { if (x.kind === 'clock' && !(i < k && days[0].before === 'to') && !/ (?:am|pm|morning|afternoon|evening|night|tonight)$/.test(x.text) && clockSaid(`${x.text} tonight`, { asWritten: false }) !== null) x.text = `${x.text} tonight`; });
}
/** The times, days and lengths in what he said, read by the parsers the tools use, in order, and the words about
 *  time that none of them read (`stray`). A weekday after "the", "a", "my" ("the Friday seminar") is a name, not a
 *  day: it is not read, and is stray. span: an hour with nothing in front of it, the start of a stretch (BROKEN M60).
 *  → { times: [{ kind: 'day' | 'clock' | 'rel' | 'length', text (his words), before and after (the words beside it), minutes (a
 *  length) }], stray: [words], words: [his words as read], used: Set of the indices of the words in a time } */
export function readTimes(said, { now = Date.now(), dayStart = 540, dayEnd = 1080 } = {}) {
  const w = normal(written(said)).split(' ').filter(Boolean).map((x) => x.replace(/^(today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)'s$/, '$1')), out = [];
  const used = new Set(), starts = partStarts(written(said), w.length);
  /** BROKEN M60: whether the hour at i starts a stretch ("eleven to twelve"), with nothing in front of it. */
  const opens = (i) => {
    const to = OCLOCK.has(w[i + 1]) ? i + 2 : i + 1; // BROKEN M63: "nine o'clock to ten"
    const last = [4, 3, 2, 1].find((n) => to + 1 + n <= w.length && w.slice(to + 1, to + 1 + n).every((x) => CLOCK_VOCAB.has(x) || isNum(x)) && startSaid(w.slice(to + 1, to + 1 + n).join(' '), { dayStart, dayEnd }));
    if (!SPAN_WORDS.has(w[to]) || !last) return false;
    const next = to + 1 + last + (OCLOCK.has(w[to + 1 + last]) ? 1 : 0), day = A_DAY.has(w[w[next] === 'on' ? next + 1 : next]);
    if (keepsIt(w, i) && (day || next === w.length || starts.has(next) || AFTER_STRETCH.has(w[next]))) return true;
    if (ASKS_FOR.has(w[i - 1]) && day) return true;
    return starts.has(i) || (used.has(i - 1) && out.at(-1)?.kind === 'day') || (!!DAY_PARTS[w[i - 1]] && out.at(-1)?.kind === 'day' && out.at(-1).end === i - 1);
  };
  for (let i = 0; i < w.length;) {
    let found = null;
    for (let n = Math.min(6, w.length - i); n >= 1 && !found; n--) {
      const part = w.slice(i, i + n), span = part.join(' '), prev = w[i - 1] ?? '';
      if (w[i] === 'in' && n > 1 && /^in /.test(span) && !/^in the /.test(span) && whenSaid(span, { now, dayStart, dayEnd })?.at != null) { found = { kind: 'rel', text: span, n }; break; }
      if (LEAD.has(w[i]) && !(w[i] === 'the' && /^\d/.test(w[i + 1] ?? ''))) continue;
      const len = prev === 'in' ? null : lengthSaid(span);
      if (len) { found = { kind: 'length', text: span, minutes: len, n }; break; }
      if (n === 1 && FULL_DAYS.includes(span) && NAME_BEFORE.has(prev)) break;
      if (part.every(isDayWord) && !part.every((x) => /^\d+$/.test(x)) && (nextDays(span, now) || daySaid(span, { now }))) { found = { kind: 'day', text: span.replace(/^the (?=\d)/, ''), n }; break; }
      if (part.every((x) => CLOCK_VOCAB.has(x) || isNum(x)) && startSaid(span, { dayStart, dayEnd })) {
        const bare = n === 1 && (/^\d{1,2}$/.test(span) || HOUR_NAMES.includes(span));
        if (!bare || BEFORE_A_TIME.has(prev)) found = { kind: 'clock', text: span, n };
        else if (opens(i)) found = { kind: 'clock', text: span, n, span: true };
        break;
      }
    }
    if (found) { found.before = w[i - 1] ?? ''; found.after = w[i + found.n] ?? ''; found.end = i + found.n; out.push(found); for (let k = i; k < i + found.n; k++) used.add(k); i += found.n; delete found.n; } else i++;
  }
  dayPartRead(w, out, used, { dayStart, dayEnd });
  tonightRead(out);
  for (const x of out) delete x.end;
  // "o'clock", "am" and "pm" after a time read, and "the"/"of" inside a date, are part of it.
  const stray = w.filter((x, j) => !used.has(j) && strayAt(w, j) && !(['oclock', 'o\'clock', 'am', 'pm'].includes(x) && used.has(j - 1)));
  return { times: out, stray, words: w, used };
}
// The owner, 2026-12-05 ("actually make it 5"): a bare number in a change, with no unit and no time word in his
// sentence, could be a time or a length: code asks which, with buttons, on both routes, before anything is placed.
const NOT_BARE_BEFORE = new Set(['the', 'that', 'this', 'those', 'these', 'which', 'each', 'every', 'both', 'all', 'chapter', 'figure', 'section', 'part', 'page', 'number', 'no', 'version', 'step', 'item', 'room', 'table', 'week', 'day', 'top', 'first', 'last']);
/** The bare number in his sentence: one number from 2 to 12 (digits, or a word; "1" as digits), not read as a time,
 *  day or length, with no time word and no unit in the sentence, and not part of a name ("chapter 2", "those two").
 *  title: a to-do's title, whose words are left out. → the number, or null. */
export function bareNumber(said, { title = '', now = Date.now(), dayStart = 540, dayEnd = 1080 } = {}) {
  const t = title ? normal(title) : '', text = t && ` ${normal(said)} `.includes(` ${t} `) ? ` ${normal(said)} `.replace(` ${t} `, ' it ').trim() : said;
  const r = readTimes(text, { now, dayStart, dayEnd });
  if (r.times.length || r.stray.length || r.words.some((x, i) => UNIT_WORDS.has(x) || (AM_PM.has(x) ? afterClock(r.words[i - 1] ?? '') : ALWAYS_TIME.has(x)) || ['oclock', 'o\'clock'].includes(x))) return null;
  const at = r.words.map((x, i) => ((/^\d{1,2}$/.test(x) || (HOUR_NAMES.includes(x) && x !== 'one')) && !NOT_BARE_BEFORE.has(r.words[i - 1] ?? '') ? i : -1)).filter((i) => i >= 0);
  if (at.length !== 1) return null;
  const x = r.words[at[0]], n = /^\d+$/.test(x) ? +x : HOUR_NAMES.indexOf(x) + 1;
  return n >= 1 && n <= 12 ? n : null;
}
/** The question for a bare number, and its two readings as words added to his sentence. */
export const bareQuestion = (n) => `At ${n}, or for ${n} minutes?`;
export const bareChoices = (n) => [`At ${n}`, `For ${n} minutes`];
/** His sentence with the bare number read one way ('at': "at N", 'for': "for N minutes"). */
export function bareFilled(said, n, how) {
  const words = new Set([String(n), HOUR_NAMES[n - 1]]);
  let done = false;
  const out = String(said).replace(/[\p{L}\p{N}']+/gu, (w) => { if (done || !words.has(w.toLowerCase())) return w; done = true; return how === 'at' ? `at ${n}` : `for ${n} minutes`; });
  return done ? out : null;
}
/** What was said or clicked to the bare-number question: 'at', 'for', or null. */
export function bareAnswer(text, n) {
  const t = normal(text).replace(/\b(?:um|uh|please|sir|jarvis|then|so|well|oh)\b/g, ' ').replace(/\s+/g, ' ').trim(), num = `(?:${n}|${HOUR_NAMES[n - 1]})`;
  if (new RegExp(`^(?:at ${num}(?: o ?clock)?|at|the time|a time|the first|first)$`).test(t)) return 'at';
  if (new RegExp(`^(?:for ${num} minutes?|${num} minutes?|for|minutes|the length|the second|second)$`).test(t)) return 'for';
  return null;
}
/** The times, days and lengths in what he said (readTimes without the stray words). */
export const timesIn = (said, opts) => readTimes(said, opts).times;
/** "Remind me" makes a reminder; anything else a to-do. */
export const kindFor = (said) => (/\bremind me\b|\b(?:give me a (?:nudge|shout)|nudge me)\b|\b(?:don't|dont|do not) let me forget to\b/.test(normal(said)) ? 'reminder' : 'commitment'); // E2: his other wording for a reminder

// ---- the reply check ----
// What a sentence claims, and the tools whose result in that request confirms it.
const CLAIMS = [
  [/\b(marked|finished|completed|ticked)\b/, ['update_commitment']],
  [/\bdone\b/, ['update_commitment', 'remember_commitment', 'schedule_block', 'move_block', 'unschedule_block', 'write_note', 'open']],
  [/\b(dropped|removed|deleted|cancell?ed|cleared|taken (?:it )?off|took (?:it )?off)\b|\b(?:taken|took) (?:\S+ ){1,5}?off (?:the |your |my )?(?:calendar|list|schedule|diary|to ?dos?)\b/, ['update_commitment', 'unschedule_block']],
  [/\b(moved|pushed|rescheduled|changed|updated|shifted)\b/, ['move_block', 'update_commitment', 'schedule_block']],
  [/\b(booked|scheduled|blocked|put (?:it |that )?(?:on|in))\b|\bput (?:\S+ ){1,5}?(?:on|in|into|onto) (?:the |your |my )?(?:calendar|list|schedule|diary|to ?dos?)\b/, ['schedule_block', 'move_block']],
  [/\b(saved|added|noted|created|written|wrote|set|stored|remembered|logged)\b|\b(?:i'll|i will|will) remind\b/, ['remember_commitment', 'write_note', 'update_commitment', 'schedule_block']],
  [/\b(opened|opening)\b/, ['open']],
];
const PRAISE = /\b(?:well|nicely|good|great) done\b/g; // BROKEN M31: praise ("Well done!") is no claim
const NOT_A_CLAIM = /\?\s*$|\b(not|no|nothing|never|cannot|can't|couldn't|won't|wasn't|isn't|didn't|unable|shall i|should i|do you want|would you like|want me to|if you)\b|n't\b/;
/** The sentences of a reply that claim something no tool result in the request confirms. `confirmed`: the names of
 *  the tools that succeeded. → the claiming sentences ([] when the reply may stand). */
export function unconfirmed(reply, confirmed) {
  const out = [];
  for (const s of String(reply ?? '').split(/(?<=[.!?])\s+|\n+/)) {
    const t = normal(withoutOffers(s)).replace(PRAISE, ' ') + (/\?\s*$/.test(s) ? '?' : '');
    if (!t.trim() || NOT_A_CLAIM.test(t) || onlyOffers(s)) continue;
    for (const [re, tools] of CLAIMS) if (re.test(t) && !tools.some((n) => confirmed.has(n))) { out.push(s.trim()); break; }
  }
  return out;
}
export const NOTHING_CHANGED = 'Nothing was changed.';
// BROKEN M12 (the owner, 2026-12-22): "I have noted", "I've made a note", "I'll remember" and "I'll keep that in mind"
// claim something was kept; with no note or to-do saved in the request they are claims. "Noted." alone stays an
// acknowledgment.
// Follow-up 5: and the wordings of claims.mjs keptClaimOf ("I've jotted that down", "Consider it done." …), the same on
// every route.
/** The sentences of a reply that say something was noted, kept or done, with nothing saved to back them. */
export function notedClaims(reply, confirmed) {
  const out = [];
  for (const s of String(reply ?? '').split(/(?<=[.!?])\s+|\n+/)) {
    const t = normal(withoutOffers(s)) + (/\?\s*$/.test(s) ? '?' : '');
    if (!t || NOT_A_CLAIM.test(t)) continue;
    const kind = keptClaimOf(s);
    if (kind && ![...KEPT_BY[kind], ...(kind === 'doneSaid' ? WRITE_TOOLS : [])].some((n) => confirmed.has(n))) out.push(s.trim());
  }
  return out;
}
// BROKEN M13 and follow-up 4: the lines said in place of a claim, and which one (claims.mjs, for every route).
export { CLAIM_CHANGE, CLAIM_QUESTION, CLAIM_REMARK, CLAIM_RULE, asksQuestion };
// With no tool called, a sentence that promises or reports an action is a claim too.
const PROMISE = /\b(i'll|i will|i've|i have|i'm going to|i am going to|i shall|noted|will remember|will remind|got it|all set|on it)\b/;
/** The sentences of a reply given with no tool called that promise or report an action ("I will remember …",
 *  "I'll …", "Noted.", "I have …"). A negative sentence or a question is none. → the sentences ([] when none). */
export function promised(reply) {
  const out = [];
  for (const s of String(reply ?? '').split(/(?<=[.!?])\s+|\n+/)) {
    const t = normal(withoutOffers(s)) + (/\?\s*$/.test(s) ? '?' : '');
    if (t && !NOT_A_CLAIM.test(t) && PROMISE.test(t)) out.push(s.trim());
  }
  return out;
}

// The owner, 2026-12-03 (turn 3): the narrowing Claude's route has had since 2026-12-02 (claims.mjs). The check above
// holds when his words ask for a change; when they don't, a sentence is replaced only when it says a change was made
// now, or promises one. Not a claim then: an offer ("I can set …"), "I have" saying what is there ("I have 14
// to-dos"), an acknowledgment alone ("noted", "got it"), a recount of an earlier time (one it names, or when he asked
// about one; a past tense alone, "I saved that", is still a claim here). The owner, 2026-12-10 (his answer after items 1
// to 4), level with Claude's route: a day named in a sentence that says "I've", "now" or "has been" ("I've shifted it to
// 10:00 on Friday") is not an earlier time; and a title between the verb and "off" or "in" the calendar or the list
// ("I've taken Grant report draft off your calendar") is still a claim.
/** The local tools' change words, beside claims.mjs's (remind me, save, note, add …). */
// BROKEN M13: what is said in place of a claim depends on whether a change was asked, so a change asked in other
// words counts too ("… should go to Friday at 10 instead", "… needs an hour at 15:00 today").
const LOCAL_CHANGE_ASK = MORE_CHANGE_ASK; // claims.mjs: Claude's route chooses its line with the same words (BROKEN M28)
/** Whether his words ask for a change, on the local route. titles: the open to-dos' ("I finished <X>", BROKEN M35). */
// BROKEN M13 (K11): "Do not put anything on my calendar" asks for no change; "don't forget to …" still asks for one.
// The owner, 2026-12-22 (follow-up 3): clause by clause (claims.mjs asksChangeIn).
export const asksLocalChange = (said, titles = []) => { try { return asksChangeIn(said, LOCAL_CHANGE_ASK, titles); } catch { return true; } };
/** Whether his words tell the app not to do something, on the local route (follow-up 4). */
export const forbidsChange = (said) => { try { return forbidsLocal(said, LOCAL_CHANGE_ASK); } catch { return false; } };
const OFFER = /\b(?:i can|i could|i may|i might|i would|i'd|i can help|can i|could i|shall i|you can|you could)\b/;
const ACK = /\b(?:all set|got it|noted|on it|logged|remembered|understood)\b/g;
const NOW_CLAIMS = CLAIMS.filter(([re]) => !re.test('done')).map(([re, tools]) => [re, tools]);
const PROMISE_CHANGE = /\b(?:i'll|i will|i'm going to|i am going to|i shall|let me)\b.*\b(?:set|save|add|remind|book|schedule|block|move|reschedule|mark|tick|remove|delete|drop|cancel|create|write|note down|put|open|close|change|update)\b/;
// BROKEN M32, two wordings only (the owner, 2026-12-27): "I have forgotten <X>." to "Forget <X>", and "I will mark <X> as …". His words may
// be none code knows for a change ("scrap", "forget"), or name an earlier time ("Dana did it yesterday").
const FORGOTTEN = /^(?:i have|i've) (?:now )?forgotten (?:the|your|that|it|about)\b/, WILL_MARK = /\b(?:i'll|i will) mark\b.* as\b/;
const saysGivenUp = (s, said) => { const t = normal(withoutOffers(s)); return !/\?\s*$/.test(s) && !NOT_A_CLAIM.test(t) && (WILL_MARK.test(t) || (FORGOTTEN.test(t) && /\bforget\b/.test(normal(said)) && !asksQuestion(said))); };
/** With no change asked: the sentences that say a change was made now (a tool's result in the request may confirm it)
 *  or, with no tool called, promise one. */
export function claimedNow(reply, confirmed, { called = 0, said = '', states = false } = {}) { // states: a sentence about how things are isn't one (no change tool called; the owner, 2026-12-10)
  const out = [], earlier = asksEarlier(said), noted = new Set(notedClaims(reply, confirmed));
  for (const s of String(reply ?? '').split(/(?<=[.!?])\s+|\n+/)) {
    if (noted.has(s.trim()) || (!called && saysGivenUp(s, said))) { out.push(s.trim()); continue; }
    const t = normal(withoutOffers(s)).replace(ACK, ' ').replace(PRAISE, ' ').replace(/\s+/g, ' ').trim() + (/\?\s*$/.test(s) ? '?' : '');
    if (!t || t === '?' || NOT_A_CLAIM.test(t) || OFFER.test(t) || earlier || (namesEarlier(s) && !saysNow(s)) || (states && statesHowThingsAre(s))) continue;
    if (NOW_CLAIMS.some(([re, tools]) => re.test(t) && !tools.some((n) => confirmed.has(n))) || (!called && PROMISE_CHANGE.test(t)) || (bareDone(s) && ![...WRITE_TOOLS].some((n) => confirmed.has(n)))) out.push(s.trim()); // BROKEN M31: "Done." is the butler's own action
  }
  return out;
}
/** What only the app can say (claims.mjs: Mission Control open or closed, stood down, the review, what is waiting, what
 *  left the Mac, the self-check), claimed in the reply: no tool on the local route backs one in its reply (an action
 *  tool ends the request), so each is replaced in its place by its kind's line, once. A claim of a change that recounts
 *  an earlier time (named, or asked about), with no change asked, is left. → { text, kinds, rest (the other
 *  sentences, joined) } */
export function appClaims(reply, { changeAsked = true, said = '' } = {}) {
  const kinds = [], parts = [], rest = [], earlier = asksEarlier(said);
  for (const s of String(reply ?? '').split(/(?<=[.!?])\s+|\n+/)) {
    let kind = null;
    try { kind = claimOf(s); } catch { kind = null; }
    if (kind === 'todo' || (kind && CHANGE_KINDS.has(kind) && !changeAsked && (earlier || namesEarlier(s)))) kind = null;
    if (!kind) { parts.push(s); rest.push(s); continue; }
    if (!kinds.includes(kind)) { kinds.push(kind); parts.push(CLAIM_LINES[kind]); }
  }
  return kinds.length ? { text: parts.join(' ').trim(), kinds, rest: rest.join(' ').trim() } : { text: String(reply ?? '').trim(), kinds, rest: String(reply ?? '').trim() };
}

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---- said words, read by code ----
const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, fifty: 50, ninety: 90 };
const UNIT_MS = { minute: 60_000, min: 60_000, hour: 3_600_000, hr: 3_600_000, day: 86_400_000, week: 604_800_000 };
/** A time or deadline as said, read by code. → { at } (ms, a day and a time), { day } (a Date at 00:00), { ask } (a
 *  code-worded question: which of two days), or null when code can't read it. */
export function whenSaid(text, { now = Date.now(), dayStart = 540, dayEnd = 1080 } = {}) {
  let t = normal(text).replace(/^(?:by|due|on|before|for|at)\s+/, '').trim();
  if (!t) return null;
  if (/^in half an? hour$/.test(t)) return { at: now + 30 * 60_000 };
  const rel = /^in (\d+|[a-z]+(?: five)?) (minute|min|hour|hr|day|week)s?$/.exec(t);
  if (rel) { const n = /^\d+$/.test(rel[1]) ? +rel[1] : NUMBER_WORDS[rel[1]]; return n ? { at: now + n * UNIT_MS[rel[2]] } : null; }
  const two = nextDays(t, now);
  if (two) return { ask: dayChoice(two).question };
  const w = parseWhen(t, { now, dayStart, dayEnd });
  if (w?.kind === 'at') return { at: w.start };
  if (w?.kind === 'day') return { day: w.day };
  return null;
}
/** A day as said, as the calendar tools take it: the words they read themselves ("today", "tomorrow", a weekday,
 *  "next friday"), else a date worked out here. → { date } or { ask } or null */
export function daySaid(text, { now = Date.now() } = {}) {
  const t = normal(text).replace(/^(?:on|this)\s+/, '').trim();
  if (/^(today|tomorrow|(?:next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun))$/.test(t)) return { date: t };
  const w = parseWhen(t, { now });
  if (w?.kind === 'day') return { date: ymd(w.day) };
  return null;
}
/** A clock time as said, as HH:MM, from his sentence after writtenTimes (readTimes). → string or null */
export function startSaid(text, opts = {}) {
  const m = clockSaid(normal(text).replace(/^(?:at|from)\s+/, ''), { ...opts, asWritten: false });
  return m === null ? null : hhmm(m);
}

/** BROKEN M78: a stretch's start, with what its end says of the part of the day (daily.mjs stretchStart). → HH:MM or null */
const startBefore = (first, last, opts) => { const m = stretchStart(first.text, last.text, opts); return m === null ? null : hhmm(m); };
/** When a time falls, said back by code: "at 14:25", "tomorrow at 09:00", "on Friday 27 November", "on Friday 27
 *  November, 11:00". */
export function whenLine(ms, dayOnly, now = Date.now()) {
  const d = new Date(ms), n = new Date(now);
  const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  const day = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `on ${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (dayOnly) return day;
  const at = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return days === 0 ? `at ${at}` : days === 1 ? `${day} at ${at}` : `${day}, ${at}`; // the owner, 2026-12-02: "on Friday 27 November, 11:00"
}
/** The tools that change something: after one of them succeeds, what he is told is worded by code from its result,
 *  and the model is not asked again. */
export const WRITE_TOOLS = new Set(['remember_commitment', 'update_commitment', 'schedule_block', 'move_block', 'unschedule_block', 'write_note', 'open']);

const quoted = (t) => `"${String(t).trim().replace(/^"|"$/g, '')}"`;
/** The line he is told after a to-do or reminder is saved. ms/dayOnly: its due time as code read it, if any. */
export function reminderLine({ text, kind, ms = null, dayOnly = false, now = Date.now() }) {
  const t = String(text ?? '').trim(), when = ms != null ? whenLine(ms, dayOnly, now) : '';
  return kind === 'reminder' && ms != null && !dayOnly ? `I'll remind you to ${t.replace(/[.!]+$/, '')} ${when}.` : `Saved ${quoted(t)}${when ? `, due ${when}` : ''}.`;
}
/** The line he is told after a to-do is marked or given a new time. */
export function updateLine({ title = '', status = '', ms = null, dayOnly = false, now = Date.now() }) {
  const what = title ? quoted(title) : 'It';
  return [status ? `${what} is ${status}.` : '', ms != null ? `${status ? 'It' : what} is now due ${whenLine(ms, dayOnly, now)}.` : ''].filter(Boolean).join(' ') || `${what} is updated.`;
}

// ---- placing his times by the action ----
const FROM_WORDS = new Set(['from', 'between']);
const TO_WORDS = new Set(['to', 'until', 'till']);
const END_WORDS = new Set(['until', 'till']);
/** His times in groups: after "from" or "between" the *from* group, after "to", "until", "till" (or "and" after
 *  "between ...") the *to* group; a time with no such word before it stays in the group before it ('none' at first). */
export function grouped(times) {
  let g = 'none';
  return times.map((t) => {
    if (FROM_WORDS.has(t.before)) g = 'from';
    else if (TO_WORDS.has(t.before) || (t.before === 'and' && g === 'from')) g = 'to';
    return { ...t, group: g };
  });
}
/** The end of a stretch whose start had nothing in front of it ("to Friday, two to three"). */
const spanEnd = (g, x) => x.kind === 'clock' && !!g[g.indexOf(x) - 1]?.span;
const ofKind = (xs, kind) => xs.filter((x) => x.kind === kind);
/** One of a kind at most: → the one, null, or false when there are more. */
const one = (xs, kind) => { const k = ofKind(xs, kind); return k.length > 1 ? false : k[0] ?? null; };
const has = (xs, kind) => xs.some((x) => x.kind === kind);

/** A due time from a group of his times: a time from now alone, or a day and a clock time, either. → { due: { ms,
 *  dayOnly } | null, used: [the times used], ask } */
function dueFrom(xs, opts) {
  const rel = one(xs, 'rel'), day = one(xs, 'day'), clock = one(xs, 'clock');
  if (rel === false || day === false || clock === false || (rel && (day || clock))) return { due: null, used: [] };
  if (rel) return { due: { ms: whenSaid(rel.text, opts).at, dayOnly: false }, used: [rel] };
  if (!day && !clock) return { due: null, used: [] };
  const w = whenSaid([day?.text, clock ? `at ${clock.text}` : ''].filter(Boolean).join(' '), opts);
  if (w?.ask) return { due: null, used: [day, clock].filter(Boolean), ask: w.ask };
  if (!w) return { due: null, used: [] };
  return { due: w.at != null ? { ms: w.at, dayOnly: false } : { ms: w.day.getTime(), dayOnly: true }, used: [day, clock].filter(Boolean) };
}
/** A day for the calendar tools ("tomorrow", "thursday", "2026-12-04"). → { date } | { ask } | null */
function calendarDay(x, opts) {
  if (!x) return null;
  const two = nextDays(x.text, opts.now);
  if (two) return { ask: dayChoice(two).question };
  return daySaid(x.text, opts);
}
/** Whether a calendar day (calendarDay's date) is after today: its bare hours are read as on a later day (daily.mjs). */
const laterDay = (date, now = Date.now()) => { if (!date) return false; const d = dayFrom(date, now), n = new Date(now); return !!d && d > new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
/** Where an old and a new group are: with a *to* group, the times before it are where the thing is now. */
const oldNew = (g) => (g.some((x) => x.span) && g.some((x) => x.group === 'to') && !g.some((x) => x.group === 'from') ? [[], g] : g.some((x) => x.group === 'to') ? [g.filter((x) => x.group !== 'to'), g.filter((x) => x.group === 'to')] : [g.filter((x) => x.group === 'from'), g.filter((x) => x.group !== 'from')]);

// BROKEN M57 (the living table, step 3): a length is a block's own only when he gives it as that. One said beside these words is a
// difference (taken away, added, later), and for a block that is there it needs a word that gives it ("to", "for", "it"), another
// time before it, or a verb that sets it ("make", "shorten"). Any other isn't placed: code says so, and a model's own length stands.
const DIFF_BEFORE = new Set(['by', 'back', 'forward', 'another', 'extra', 'further', 'less', 'minus', 'plus', 'knock', 'cut', 'trim', 'lose', 'remove', 'add', 'gain', 'save']);
const DIFF_AFTER = new Set(['off', 'from', 'shorter', 'longer', 'less', 'more', 'extra', 'later', 'earlier', 'sooner', 'early', 'late', 'back', 'forward', 'too']);
const isDifference = (x, g = []) => DIFF_BEFORE.has(x.before) || (DIFF_AFTER.has(x.after) && !(x.after === 'from' && g.some((y) => y !== x && y.before === 'from'))); // "an hour from 2" is its start
/** For a block booked, only what is taken away or moved: "another 45 minutes" and "45 minutes more" are a length to book. */
const TAKEN = new Set(['by', 'knock', 'trim', 'lose', 'less', 'minus']), TAKEN_AFTER = new Set(['off', 'shorter', 'longer', 'less', 'later', 'earlier', 'sooner', 'early', 'late']);
const GIVES_LENGTH = new Set(['', 'to', 'for', 'it', 'be', 'is', 'just', 'only', 'takes', 'take', 'needs', 'need', 'lasts', 'last']);
const SETS_LENGTH = /\b(?:make|set|shorten|change|keep)\b/;
const isNewLength = (x, g, said) => !isDifference(x, g) && (GIVES_LENGTH.has(x.before) || /^\d/.test(x.before) || DAY_VOCAB.has(x.before) || CLOCK_VOCAB.has(x.before) || SETS_LENGTH.test(normal(said)));
/** The rules, one row per action: what it takes of his times, what it needs, and how they are placed. Each place()
 *  gets his times in groups and returns { places, used (the times placed), missing (what it needs and lacks), ask }.
 *  Times he said that are not in `used` can't be placed: nothing is saved. */
export const PLACES = {
  // "remind me ...": a day, a clock time or a time from now; one is needed.
  remind: { takes: 'day, clock, from now', needs: 'when', place: (g, o) => { const d = dueFrom(g, o); return { places: { due: d.due }, used: d.used, ask: d.ask, missing: d.due || d.ask ? [] : ['when'] }; } },
  // a to-do: "by DAY", "due DAY", "on DAY at X" is its due time; none is a to-do without a date.
  todo: { takes: 'day, clock, from now', needs: '', place: (g, o) => { const d = dueFrom(g, o); return { places: { due: d.due }, used: d.used, ask: d.ask, missing: [] }; } },
  // a new due time; "from DAY to DAY": the first is where it is now (code checks it).
  due: { takes: 'day, clock, from now; from', needs: 'by when', place: (g, o) => {
    const [was, next] = oldNew(g), d = dueFrom(next, o), f = was.length ? dueFrom(was, o) : null;
    return { places: { due: d.due, ...(f?.due ? { from: f.due } : {}) }, used: [...d.used, ...(f?.used ?? [])], ask: d.ask ?? f?.ask, missing: d.due || d.ask ? [] : ['due'] };
  } },
  // marked done or dropped: no time.
  mark: { takes: '', needs: '', place: () => ({ places: {}, used: [], missing: [] }) },
  // booked: one day; "from X to Y" is start and end, "at X for N" start and length, "X until Y" start and end.
  book: { takes: 'day, clock, clock, length', needs: 'day, start, length', place: (g, o) => {
    const day = one(g, 'day'), starts = g.filter((x) => x.kind === 'clock' && x.group !== 'to'), ends = g.filter((x) => x.kind === 'clock' && x.group === 'to'), said1 = one(g, 'length'), len = said1 && (TAKEN.has(said1.before) || TAKEN_AFTER.has(said1.after)) ? null : said1; // BROKEN M57
    const d = day ? calendarDay(day, o) : null, oo = { ...o, laterDay: laterDay(d?.date, o.now) }, end = ends.length === 1 ? startSaid(ends[0].text, oo) : null, start = starts.length !== 1 ? null : end ? startBefore(starts[0], ends[0], oo) : startSaid(starts[0].text, oo);
    const used = [...(d && !d.ask ? [day] : []), ...(start ? starts : []), ...(end && !len ? ends : []), ...(len && !ends.length ? [len] : [])];
    const missing = [...(day === null ? ['day'] : []), ...(!starts.length ? ['start'] : []), ...(!ends.length && !len ? ['length'] : [])];
    return { places: { date: d?.date, start, ...(used.includes(ends[0]) ? { end } : {}), ...(len && used.includes(len) ? { minutes: len.minutes } : {}) }, used, ask: d?.ask, missing };
  } },
  // moved: "from X to Y" is the block at X starting at Y; "to DAY at X" the new day and start; "until Y" a new end;
  // a length a new length; the *from* group is where the block is now (code checks it against the calendar).
  // BROKEN M38 (the living table, step 2): "by <length>" is a difference, never the new length: what "shorten" takes off (less,
  // worked out against the block by lite.mjs), as "cut … short by", "take … off" and "knock … off" do (step 3). Any other difference isn't placed (BROKEN M57).
  move: { takes: 'from: day, clock; to: day, clock, end or length; shorten by: length', needs: 'something new', place: (g, o, said) => {
    const [was, next] = oldNew(g);
    const wd = one(was, 'day'), wc = one(was, 'clock');
    const nd = one(next, 'day'), ends = (x) => END_WORDS.has(x.before) || spanEnd(g, x), ns = next.filter((x) => x.kind === 'clock' && !ends(x)), ne = next.filter((x) => x.kind === 'clock' && ends(x)), nl = one(next, 'length');
    const d = nd ? calendarDay(nd, o) : null, fd = wd ? calendarDay(wd, o) : null;
    const on = { ...o, laterDay: laterDay(d?.date, o.now) }, end = ne.length === 1 ? startSaid(ne[0].text, on) : null, start = ns.length !== 1 ? null : end ? startBefore(ns[0], ne[0], on) : startSaid(ns[0].text, on), from = wc ? startSaid(wc.text, { ...o, laterDay: laterDay(fd?.date ?? d?.date, o.now) }) : null;
    const by = !!nl && !isNewLength(nl, g, said), less = !!nl && !end && (nl.before === 'by' ? /\bshorten\b|\bcut\b.* short by\b/.test(normal(said)) : nl.after === 'off' && ['take', 'knock'].includes(nl.before));
    const places = { ...(d?.date ? { date: d.date } : {}), ...(start ? { start } : {}), ...(end && !nl ? { end } : {}), ...(nl && !end && !by ? { minutes: nl.minutes } : {}), ...(less ? { less: nl.minutes } : {}) };
    if (wd || wc) places.from = { date: fd?.date ?? d?.date ?? 'today', ...(from ? { clock: from } : {}) };
    const used = [...(d?.date ? [nd] : []), ...(start ? ns : []), ...(places.end ? ne : []), ...(places.minutes || places.less ? [nl] : []), ...(fd?.date ? [wd] : []), ...(from ? [wc] : [])];
    return { places, used, ask: d?.ask ?? fd?.ask, missing: next.length ? [] : ['new'] };
  } },
  // taken off the calendar: a day or an hour he says is where the block is now (BROKEN M61; code checks it against the calendar).
  unbook: { takes: 'day, clock', needs: '', place: (g, o) => {
    const day = one(g, 'day'), clock = one(g, 'clock');
    if (day === false || clock === false || (!day && !clock)) return { places: {}, used: [], missing: [] };
    const d = day ? calendarDay(day, o) : null, at = clock ? startSaid(clock.text, { ...o, laterDay: laterDay(d?.date, o.now) }) : null;
    if (d?.ask) return { places: {}, used: [], ask: d.ask, missing: [] };
    return { places: { from: { date: d?.date ?? 'today', ...(at ? { clock: at } : {}) } }, used: [...(d?.date ? [day] : []), ...(at ? [clock] : [])], missing: [] };
  } },
  // what is on a day: one day, today when none is said.
  show: { takes: 'day', needs: '', place: (g, o) => { const day = one(g, 'day'), d = day ? calendarDay(day, o) : null; return { places: { date: d?.date ?? (day ? undefined : 'today') }, used: d?.date ? [day] : [], ask: d?.ask, missing: [] }; } },
  // to-dos found by a day he names, "this week" or "overdue".
  find: { takes: 'day', needs: '', words: (said) => (/\bthis week\b/.test(normal(said)) ? ['week'] : []), place: (g, o, said) => {
    const day = one(g, 'day'), d = day ? calendarDay(day, o) : null, word = /\bthis week\b/.test(normal(said)) ? 'this week' : /\boverdue\b/.test(normal(said)) ? 'overdue' : '';
    return { places: { due: d?.date ?? (word || undefined) }, used: d?.date ? [day] : [], ask: d?.ask, missing: [] };
  } },
  // notes, the daily note, opening an app: no time is set; times he said stay in his words in the text.
  none: { takes: 'none (times stay in the text)', needs: '', place: (g) => ({ places: {}, used: g, missing: [] }) },
};
/** The action of a call of the lite tools. */
export const ACTION_OF = (name, args, said) => ({
  remember_commitment: kindFor(said) === 'reminder' ? 'remind' : 'todo',
  update_commitment: args?.status ? 'mark' : 'due',
  schedule_block: 'book', move_block: 'move', unschedule_block: 'unbook', show_day: 'show', list_commitments: 'find',
}[name] ?? 'none');

export const QUESTIONS = { day: 'Which day?', start: 'What time?', length: 'For how long?', when: 'When should I remind you?', due: 'By when?', new: 'To when?' };
const quoteList = (xs, word = 'and') => xs.map((x) => `"${x}"`).join(xs.length === 2 ? ` ${word} ` : ', ');
/** Places his times for an action. title: a to-do's title to leave out of his sentence (its words are not times).
 *  → { places } or { ask: a code-worded line, nothing to be saved } */
export function placeTimes(action, said, opts = {}) { const { missing, partial, ...p } = readPlaces(action, said, opts); return p; }
/** Round 2, item 5: placeTimes, and, when it asks for what is missing, what that is (missing) and what was placed
 *  (partial), for pieces.mjs. */
export function readPlaces(action, said, { now = Date.now(), dayStart = 540, dayEnd = 1080, title = '' } = {}) {
  const o = { now, dayStart, dayEnd };
  const t = title ? normal(title) : '';
  const text = withoutTitle(said, t);
  const read = readTimes(text, o), g = grouped(read.times), rule = PLACES[action] ?? PLACES.none;
  if ((action === 'book' || action === 'move') && !g.length) { const n = bareNumber(said, { ...o, title }); if (n) return { ask: `${bareQuestion(n)} Nothing was changed yet.`, bare: n }; }
  const r = rule.place(g, o, said);
  if (r.ask) return { ask: `${r.ask} Nothing was changed yet.` };
  const stray = action === 'none' ? [] : read.stray.filter((x) => !(rule.words?.(said) ?? []).includes(x));
  const left = [...g.filter((x) => !r.used.includes(x)).map((x) => x.text), ...stray];
  if (left.length) return { ask: `I couldn't place ${quoteList([...new Set(left)])} for that. Nothing was changed: could you say it again?` };
  if (r.missing.length) return { ask: `${r.missing.map((m) => QUESTIONS[m]).join(' ')} Nothing was changed.`, missing: r.missing, partial: r.places };
  return atMidnight(r.places, now) ?? { ask: `I couldn't place ${quoteList(g.filter((x) => x.kind === 'clock').map((x) => x.text).slice(-1))} for that. Nothing was changed: could you say it again?` };
}
/** BROKEN M82: a block's hours at or after midnight (24:00 on) as the calendar takes them: one that starts there is on the next day, one
 *  that ends there has its length. An end before its start ("tonight from 11 to 1") isn't placed. → { places } or null */
function atMidnight(p, now) {
  const mins = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null), a = mins(p.start), b = mins(p.end);
  if (!((a ?? 0) >= 1440 || (b ?? 0) >= 1440 || (/^\d{4}-/.test(p.date ?? '') && b !== null && a !== null && b <= a))) return { places: p };
  if (a === null || (b !== null && b <= a)) return null;
  const { end, ...q } = p;
  if (b !== null) q.minutes = b - a;
  if (a < 1440) return { places: q };
  const d = p.date ? dayFrom(p.date, now) : null;
  return d ? { places: { ...q, date: ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)), start: hhmm(a - 1440) } } : null;
}

const BOOK_VERB = /^(?:book|schedule|block(?: out)?|reserve|set aside|put|plan|make)\s+/;
/** Round 3 (Venice's bench, W2 and W3): the title the model gave a new block, when it holds his times (his whole
 *  sentence as the title), so that leaving it out of his sentence would take his times away. → null when it doesn't
 *  (the title as it is), else the title without his times and the words around them ("figure revisions" from "Block
 *  Monday from 10 to 12 for the figure revisions"), in his capitals, or '' when nothing of it is left. */
export function newBlockTitle(given, said, { now = Date.now(), dayStart = 540, dayEnd = 1080 } = {}) {
  const o = { now, dayStart, dayEnd }, t = normal(given);
  if (!t || !` ${normal(said)} `.includes(` ${t} `)) return null;
  const stripped = ` ${normal(said)} `.replace(` ${t} `, ' it ').trim();
  if (readTimes(stripped, o).times.length >= readTimes(said, o).times.length) return null;
  const r = readTimes(given, o), left = r.words.filter((_, j) => !r.used.has(j));
  const fr = left.lastIndexOf('for'), part = fr >= 0 && fr < left.length - 1 ? left.slice(fr + 1) : left;
  let s = part.join(' ').replace(/\b(?:on|in) (?:my|the) calendar\b/g, ' ').replace(/\s+/g, ' ').trim().replace(BOOK_VERB, '');
  const edge = (w) => LEAD.has(w) || ['my', 'a', 'an', 'it'].includes(w);
  const ws = s.split(' ').filter(Boolean);
  while (ws.length && edge(ws[0])) ws.shift();
  while (ws.length && edge(ws.at(-1))) ws.pop();
  s = ws.join(' ');
  return s ? hisWords(given, s) : '';
}

// BROKEN M62 (the living table, step 4; the owner, 2026-12-27): what he asks to be done with the time ("Clear Thursday from one to three.") is
// no title: a new block needs a thing it is for. On every route; a word he gives with "for" ("for moving") is one.
const CALENDAR_VERBS = /^(?:clear|free|keep|hold|block|book|reserve|schedule|reschedule|put|set|save|move|push|shift|cancel|delete|remove|drop|take|add|make|leave|open)(?:d|ed|ing|p?ed|pp?ing)?$|^(?:booking|clearing|blocking|scheduling|cancell?ing|moving|reserving|removing|shifting|making|taking|setting|putting|saving|leaving|kept|held)$/;
const VERB_FILLERS = new Set(['it', 'that', 'this', 'them', 'out', 'off', 'up', 'in', 'aside', 'away', 'the', 'my', 'a', 'an', 'please', 'calendar', 'on', 'free', 'clear', 'open']);
/** Whether a new block's title is only the verb of his request. said: his sentence. */
export function verbAlone(title, said = '') {
  const w = normal(title).split(' ').filter(Boolean);
  if (!w.length || !w.some((x) => CALENDAR_VERBS.test(x)) || !w.every((x) => CALENDAR_VERBS.test(x) || VERB_FILLERS.has(x))) return false;
  return !new RegExp(`\\bfor (?:the |my |a |an )?${w.join(' ')}\\b`).test(normal(said));
}
// BROKEN M67 (the owner, 2026-12-27): another person's calendar is not his. "Put it on Dana's calendar …" is never a block of his own, whatever
// the model calls it: refused on every route before anything is shown. A day's ("tomorrow's calendar") is his, and so is one he names as
// his own beside it ("on my calendar and on Dana's calendar").
const OF_CALENDAR = String.raw`(?:(?!(?:on|in|into|onto|to|from|off|for|and|my|the|with|about)\b)[\p{L}\p{N}]+ ){0,2}(?:calendar|diary|agenda|schedule)(?![\p{L}\p{N}'])`;
const TO_CALENDAR = String.raw`\b(?:on|in|into|onto|to|from|off|out of) `;
const THEIR_CALENDAR = new RegExp(`${TO_CALENDAR}(?:(?:his|her|their)|(?:(?!(?:on|in|into|onto|to|from|off|for|with|about|at|by)\\b)[\\p{L}\\p{N}]+ ){0,3}?(?<who>[\\p{L}\\p{N}]+)(?:'s|(?<=s)')) ${OF_CALENDAR}`, 'gu');
const MY_CALENDAR = /\b(?:on|in|into|onto|to|from|off) (?:my|the) (?:own |work )?(?:calendar|diary|agenda|schedule)(?![\p{L}'])/u;
const BARE_S = /\b(?:on|in|into|onto|to|from|off) (\p{Lu}\p{L}*s) (?:calendar|diary)\b/u; // "Danas calendar", as it may be heard
const OF_TIME = /^(?:today|tomorrow|tonight|yesterday|day|week|weekend|weekday|month|year|morning|afternoon|evening|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)$/;
/** Whether his sentence is about another person's calendar. owner: the names that are his own (his, and the persona's). */
export function othersCalendar(said, owner = []) {
  const t = normal(said), own = new Set(owner.map(normal).filter(Boolean)), other = (who) => !OF_TIME.test(who) && !own.has(who);
  if (MY_CALENDAR.test(t)) return false;
  if ([...t.matchAll(THEIR_CALENDAR)].some((m) => !m.groups.who || other(m.groups.who))) return true;
  const bare = BARE_S.exec(String(said ?? ''))?.[1].toLowerCase();
  return !!bare && other(bare) && other(bare.slice(0, -1));
}
export const NOT_YOUR_CALENDAR = 'I can only change your own calendar.';
/** What Claude is told, whose call is refused before he is shown it. */
export const OTHERS_CALENDAR_LINE = 'Not run: they asked for another person\'s calendar, and you can only change their own. Nothing was changed. Say so.';
export const NOTHING_BOOKED = 'What goes on the calendar?';
/** What Claude is told, whose call is refused before he is shown it. */
export const verbTitleLine = (title) => `Not run: "${String(title).trim()}" is what they asked you to do, not what the block is for. Nothing was changed. Ask them what goes there, or say you can't.`;

/** A to-do named by its title, among items [{ id, title }]: an id, an exact title, or the one title that holds his
 *  words (one word only as a title's first word: "thesis" is "Thesis chapter 2", "review" is not "Budget review"),
 *  or whose words he used in full. → the item, { none: true }, or { ask } when more than one fits. */
export function matchTitle(given, items) {
  const bare = (x) => normal(x).replace(/^(?:the|my|a|an)\s+/, '').replace(/\s+(?:block|to do|todo|task|one)$/, '');
  const g = bare(given);
  if (!g) return { none: true };
  const byId = items.find((i) => i.id === String(given).trim());
  if (byId) return byId;
  const uniq = (xs) => [...new Map(xs.map((x) => [x.id, x])).values()];
  const exact = uniq(items.filter((i) => bare(i.title) === g));
  if (exact.length === 1) return exact[0];
  const part = exact.length ? exact : uniq(items.filter((i) => { const t = bare(i.title); return (g.includes(' ') ? ` ${t} `.includes(` ${g} `) : t.split(' ')[0] === g) || (t.includes(' ') && ` ${g} `.includes(` ${t} `)); }));
  if (part.length === 1) return part[0];
  if (part.length > 1) return { ask: `Which one: ${quoteList(part.slice(0, 3).map((x) => x.title), 'or')}? Nothing was changed.` };
  return { none: true };
}

// ---- actions decided by code, from fixed words in his sentence
// Each row is a frame his whole sentence must fit (polite words aside, before and after), never a part of it. A
// change to an open to-do needs its whole title in the sentence; a slot for free words (a reminder's, a new to-do's,
// a note's) may not carry a second request ("then", "also", "after that"). Anything looser goes to the model, and a
// change it chooses is shown for a yes.
const POLITE_LEAD = String.raw`(?:(?:please|can you|could you|would you|will you|hey|ok|okay|oh|right|so|and)\s+)*`;
const POLITE_TAIL = String.raw`(?:\s+(?:please|thanks|thank you|cheers))*`;
const frame = (body) => new RegExp(`^${POLITE_LEAD}(?:${body})${POLITE_TAIL}$`, 'u');
// BROKEN M40 (the living table, step 1): a new to-do needs the words that ask for one: "add a to-do / task" with "to", "for",
// "called" or a colon after it, or "to-do:" and "new task:" with their colon (or comma). Without them "Task Manager is
// frozen." and "To do that I need a key." are remarks: the model's, and a to-do it makes is shown for a yes.
const NEW_TODO = (() => {
  const thing = String.raw`(?:to[- ]?do|task)`, verb = String.raw`(?:add|make|create|put down)`, one = String.raw`(?:\s+(?:a|an|another))?`, more = String.raw`(?:called|that says|saying|for|to(?!\s+(?:the|my|a|an|this|that|it|our|your)\b))`;
  return [new RegExp(String.raw`^(?:(?:${verb}|new)${one}\s+)?${thing}(?:\s*[:,–—]|\s+-)\s*(\S.*)$`, 'is'), new RegExp(String.raw`^${verb}${one}\s+${thing}\s+${more}\s*[:,-]?\s+(\S.*)$`, 'is'), new RegExp(String.raw`^new\s+${thing}\s+(?!for\b)${more}\s*[:,-]?\s+(\S.*)$`, 'is'), new RegExp(String.raw`^new\s+${thing}\s+for\s+[^:]{1,30}:\s*(\S.*)$`, 'is')];
})();
/** The words of the new to-do his sentence asks for, as normal() gives them, or null. */
function newTodoIn(said, name = '') {
  const raw = String(said ?? '').trim().replace(politeStart(name), '');
  for (const f of NEW_TODO) { const m = f.exec(raw); if (m) return normal(m[1]); }
  return null;
}
/** The polite words and the persona's name before a request, in his sentence as he wrote it. */
const politeStart = (name = '') => { const n = String(name ?? '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp(`^\\s*(?:(?:please|can you|could you|would you|will you|hey|ok|okay|oh|right|so|and${n ? `|${n}` : ''})[\\s,]+)+`, 'i'); };
// Round 4, E2: his other wording for a reminder, seen in the daily bench ("give me a nudge at 4 to …", "nudge me …"):
// the same frame, the same tool, so code makes it itself (BROKEN 9).
const REMIND_FRAME = [String.raw`remind me (?!(?:(?:again|once more) )?(?:what|when|where|who|whose|which|why|how)\b)(?<slot>.+?)`, /* BROKEN M43 and M56: "remind me why …", "remind me again how …" are questions */ String.raw`(?:give me a (?:nudge|shout)|nudge me) (?<slot>.+?)`, /* BROKEN M86 (the owner, 2026-12-31) */ String.raw`(?:don't|dont|do not) let me forget (?<slot>to (?!dos\b).+?)`].map(frame);
// Round 4, E2 (2026-12-13): "put <text> on my list", "add <text> to my to-do list" (BROKEN 8). The same words A2a
// keeps code's changes away from (ON_LIST): here they make the new to-do, code's own, never a change to an open one.
const LIST_FRAME = frame(String.raw`(?:put|add|stick|pop|chuck|throw|pencil) (?<slot>.+?) (?:on|onto|in|into|to) (?:my|the) (?:to ?do |todo |task )?(?:list|lists|to ?dos|todos|tasks)(?<tail>\s+(?:for|by|on|due)\s+.+?)?`);
/** The text of "put <text> on my list", with nothing after the list but a day he named ("for Thursday"). */
const listTodo = (t, o) => { const m = LIST_FRAME.exec(t); if (!m) return null; const tail = (m.groups.tail ?? '').trim().replace(/^(?:for|by|on|due)\s+/, ''); return !tail || isDay(tail, o) ? m.groups.slot.trim() : null; };
const MARK_FRAMES = [
  String.raw`mark (?<slot>.+?) (?:as )?(?:done|finished|complete|completed)`,
  String.raw`(?:tick|check|cross) off (?<slot>.+?)(?: (?:as )?(?:done|finished|complete|completed))?`,
  String.raw`(?:i'm|i am) (?:all )?done with (?<slot>.+?)`,
  String.raw`(?<slot>.+?) (?:is|are) (?:now )?(?:done|finished|complete|completed)`,
  String.raw`i(?:'ve| have) (?:now |just )?(?:finished|completed|done) (?<slot>.+?)`,
].map(frame);
const UNBOOK_FRAMES = [String.raw`(?:take|get|move|put|clear) (?<slot>.+?) off (?:my|the) calendar`, String.raw`(?:remove|clear) (?<slot>.+?) from (?:my|the) calendar`, /* the living table, step 3, the plan's entry 6 */ String.raw`take (?<slot>.+?) off (?:my|the) calendar for now`].map(frame);
// Round 2, item 6: booking an open to-do and moving its block. The whole sentence is the verb, the to-do's whole title
// (or "the block for" it), his times, and only the small words of BOOK_WORDS or MOVE_WORDS; anything else is the model's.
const BOOK_START = new RegExp(`^${POLITE_LEAD}(?:book|schedule|block out|block|reserve|set aside|make time|find time|put)\\b`, 'u');
const PUT_START = new RegExp(`^${POLITE_LEAD}put\\b`, 'u');
const POLITE_WORDS = ['please', 'can', 'could', 'would', 'will', 'you', 'hey', 'ok', 'okay', 'oh', 'right', 'so', 'and', 'thanks', 'thank', 'cheers'];
const TIME_LEADS = ['at', 'from', 'to', 'until', 'till', 'between', 'on', 'for', 'this', 'the'];
const BOOK_WORDS = new Set(['book', 'schedule', 'block', 'out', 'reserve', 'set', 'aside', 'make', 'find', 'time', 'put', 'me', 'a', 'an', 'some', 'my', 'in', 'calendar', 'slot', ...TIME_LEADS, ...POLITE_WORDS]);
const MOVE_START = new RegExp(`^${POLITE_LEAD}(?:move|push|shift|reschedule)\\b`, 'u');
const MOVE_WORDS = new Set(['move', 'push', 'shift', 'reschedule', 'block', 'for', 'back', 'forward', 'my', ...TIME_LEADS, ...POLITE_WORDS]);
const NOT_PLACED = /\b(?:remind me|off|cancel|delete|remove|drop|due|deadline|then|also|after that|instead)\b/;
/** His sentence (normal()) is the verb, the to-do's whole title (or the words of it he said) once, at least one time
 *  read, and only the words in allowed besides. */
function onlyTitleAndTimes(t, title, allowed, o) {
  const bare = normal(title).replace(/^(?:the|my|a|an)\s+/, ''), x = ` ${t} `;
  if (!bare) return false;
  if (!bare || x.split(` ${bare} `).length !== 2) return false;
  const r = readTimes(x.replace(` ${bare} `, ' it ').trim(), o);
  if (!r.times.length || r.stray.length) return false;
  const left = r.words.filter((_, i) => !r.used.has(i));
  return left.filter((w) => w === 'it').length === 1 && left.every((w) => w === 'it' || allowed.has(w));
}
// The owner, 2026-12-04: "change <title> to <time>" (or "update"), the title and his times only.
const CHANGE_START = new RegExp(`^${POLITE_LEAD}(?:change|update)\\b`, 'u');
const CHANGE_WORDS = new Set(['change', 'update', 'my', ...TIME_LEADS, ...POLITE_WORDS]);
export const BLOCK_OR_DEADLINE = 'The block or the deadline?';
// BROKEN M39 (the living table, step 1): a due time is set by code only by a sentence that says so and nothing else, whole
// title or part of one (round 2, item 7, his answer 4). His sentence is read with the to-do as "it" and every time he said
// as "#", and what is left must be one of these. A question, a refusal ("is not due"), what someone thinks and a remark that
// only names the day fit none: the model's, and a change it chooses is shown for a yes.
const DUE_AT = String.raw`(?:(?:on|by|at|for|to|in) )?(?:this )?#`;
// The owner, 2026-12-26: a sentence that only states the day (DUE_STATED: "<to-do> is due on Friday") is shown for a yes; it is
// saved at once with a clear change word ("now", "instead", "from now on"), or when he sets, moves or changes it (DUE_SET).
const DUE_STATED = [
  String.raw`it (?:is|are) (?:now )?due(?: ${DUE_AT})?`, String.raw`it due ${DUE_AT}`,
  String.raw`(?:the |a )?(?:new )?(?:deadline|due date) (?:for|of|on) (?:the |my )?it is (?:now )?${DUE_AT}`, String.raw`it (?:deadline|due date) (?:is )?(?:now )?${DUE_AT}`,
  String.raw`(?:i (?:need to|have to|must|should|'ve got to|have got to) )?(?:finish|get|complete|do) (?:the |my )?it (?:done |finished |completed )?by (?:this )?#`,
  String.raw`it (?:should|must|has to|have to|needs to|need to) be (?:done|finished|complete|completed|ready) by (?:this )?#`, String.raw`it (?:done |finished )?by (?:this )?#`,
];
const DUE_SET = [
  String.raw`(?:set|change|move|push|put|shift|make|extend|book)(?: the| a)?(?: new)? (?:deadline|due date) (?:for|of|on) (?:the |my )?it(?: ${DUE_AT})?`,
  String.raw`(?:set|change|move|push|put|shift|make|extend|book) (?:the |my )?it (?:deadline|due date)(?: ${DUE_AT})?`,
  String.raw`(?:make|set|mark) (?:the |my )?it (?:to be )?(?:now )?due ${DUE_AT}`,
];
const [STATED, SET] = [DUE_STATED, DUE_SET].map((fs) => fs.map((b) => frame(String.raw`(?:from now on )?(?:the |my )?(?:${b})(?: now| instead| from now on| then| actually)?`)));
const CHANGE_WORD = /\b(?:now|instead)\b/; // "from now on" too
const ASKED_TO = new RegExp(`^${POLITE_LEAD}(?:can|could|would|will) you\\b`, 'u');
/** Whether his sentence (t, as normal() gives it; raw: as he wrote it) gives a due time to the to-do whose title, or the words of it
 *  he said, is given: 'set' (he changes it), 'stated' (it only says the day: shown for a yes) or null. */
const dueLeft = (t, title, o) => {
  const bare = normal(title).replace(/^(?:the|my|a|an)\s+/, ''), x = ` ${t} `;
  if (!bare || x.split(` ${bare} `).length !== 2) return null;
  const r = readTimes(x.replace(` ${bare} `, ' it ').trim(), o), stray = new Set(r.stray);
  return r.words.map((w, i) => (r.used.has(i) || stray.has(w) || (['am', 'pm', 'oclock', "o'clock"].includes(w) && r.used.has(i - 1)) ? '#' : w)).join(' ').replace(/#(?: (?:(?:at|on|in|by|of|the|this) )*#)+/g, '#');
};
function setsDue(t, raw, title, o) {
  if (/\?["'”’)\s]*$/.test(String(raw ?? '')) && !ASKED_TO.test(t)) return null; // "The budget review is due on Friday?"
  const left = dueLeft(t, title, o);
  if (left == null) return null;
  return SET.some((f) => f.test(left)) ? 'set' : STATED.some((f) => f.test(left)) ? (CHANGE_WORD.test(left) ? 'set' : 'stated') : null;
}
// BROKEN M15 (replies step 3): "shorten <title> to <length>", "shorten <title>, make it 5": a new length (or an end, after
// "until") for its block. "By 15 minutes" is a difference, not a length: shortensBy.
const SHORTEN_START = new RegExp(`^${POLITE_LEAD}shorten\\b`, 'u');
const SHORTEN_WORDS = new Set(['shorten', 'block', 'for', 'to', 'until', 'till', 'make', 'it', 'just', 'actually', 'only', 'my', 'the', ...POLITE_WORDS]);
function shortens(t, title, o) {
  const bare = normal(title).replace(/^(?:the|my|a|an)\s+/, ''), x = ` ${t} `;
  if (!SHORTEN_START.test(t) || !bare || x.split(` ${bare} `).length !== 2) return false;
  const r = readTimes(x.replace(` ${bare} `, ' it ').trim(), o), n = r.times.length ? null : bareNumber(t, { ...o, title });
  if (r.stray.length || r.times.length > 1 || (!r.times.length && !n)) return false;
  const len = r.times[0];
  if (len && !(len.kind === 'length' ? len.before !== 'by' : len.kind === 'clock' && END_WORDS.has(len.before))) return false;
  return r.words.every((w, i) => r.used.has(i) || SHORTEN_WORDS.has(w) || (n && (w === String(n) || w === HOUR_NAMES[n - 1])));
}
// BROKEN M38 (the living table, step 2): "shorten <title> by <length>": its block ends that much earlier; it starts when it did.
const SHORTEN_BY_WORDS = new Set(['shorten', 'block', 'for', 'by', 'just', 'my', 'the', ...POLITE_WORDS]);
function shortensBy(t, title, o) {
  const bare = normal(title).replace(/^(?:the|my|a|an)\s+/, ''), x = ` ${t} `;
  if (!SHORTEN_START.test(t) || !bare || x.split(` ${bare} `).length !== 2) return false;
  const r = readTimes(x.replace(` ${bare} `, ' it ').trim(), o);
  if (r.stray.length || r.times.length !== 1 || r.times[0].kind !== 'length' || r.times[0].before !== 'by') return false;
  return r.words.every((w, i) => r.used.has(i) || w === 'it' || SHORTEN_BY_WORDS.has(w)) && r.words.filter((w, i) => w === 'it' && !r.used.has(i)).length === 1;
}
// The living table, step 3 (the owner, 2026-12-26): three more wordings that take a length off a block, from the chat's sentences.
// The whole sentence, read with the to-do as "it" and the one length he said as "#".
const THE_BLOCK = String.raw`(?:(?:the |my )?block for )?(?:the |my )?it(?: block)?`;
const OFF_FRAMES = Object.freeze({
  'take-off': [frame(String.raw`take # off ${THE_BLOCK}`)],
  'cut-short': [frame(String.raw`cut ${THE_BLOCK} short by #`)],
  'knock-off': [frame(String.raw`knock # off ${THE_BLOCK}`), frame(String.raw`${THE_BLOCK} (?:doesn't|does not) need that long (?:(?:so|and|just) )*knock # off it`)],
});
/** Whether his sentence takes one length off the block of the to-do with that title, in the wording by. */
function takesOff(by, t, raw, title, o) {
  if (/\?["'”’)\s]*$/.test(String(raw ?? '')) && !ASKED_TO.test(t)) return false;
  const left = dueLeft(t, title, o);
  if (left == null || !OFF_FRAMES[by].some((f) => f.test(left))) return false;
  const r = readTimes(` ${t} `.replace(` ${normal(title).replace(/^(?:the|my|a|an)\s+/, '')} `, ' it ').trim(), o);
  return !r.stray.length && r.times.length === 1 && r.times[0].kind === 'length';
}
// The living table, step 3 (the owner, 2026-12-26; the plan's entries 2 to 4): a new block on the calendar, for something that isn't on
// his list. The title is code's from his sentence, so it is always shown for a yes. The whole sentence, every time he said read
// as "#"; a day, a start and an end or a length are all there, or it is the model's.
const TIMES = String.raw`(?<times>(?: (?:on|at|from|to|until|till|between|and|for|this|the|#))+)`;
const NEW_BLOCK_FRAMES = Object.freeze({
  'new-put': [frame(String.raw`put (?<slot>.+?) (?:on|in) (?:my|the) calendar${TIMES}`)],
  'new-book': [frame(String.raw`book # for (?<slot>.+?)${TIMES}`)],
  'new-block': [frame(String.raw`block${TIMES} for (?<slot>.+?)`)],
});
/** His sentence with each run of the times he said as "#", or null when one of them can't be read. */
const timesOut = (t, o) => { const r = readTimes(t, o); return r.stray.length ? null : r.words.map((w, i) => (r.used.has(i) || (['am', 'pm', 'oclock', "o'clock"].includes(w) && r.used.has(i - 1)) ? '#' : w)).join(' ').replace(/#(?: #)+/g, '#'); };
const NO_NEW_TITLE = /^(?:me|us|him|her|you|two|three|four|five|six|seven|eight|nine|ten|\d+)$|\b(?:calendar|list)\b/;
/** A title heard a few letters off ("the budged review"). "Budget figures" is not "Budget review", though they sound alike in part. */
const lettersNear = (slot, title) => { const [a, b] = [slot, title].map((x) => normal(x).replace(/^(?:the|my|a|an) /, '').replace(/ /g, '')); return editDistance(a, b) <= lettersOff(b.length); };
/** The title of the new block his sentence asks for in the wording by, in his own words, or null. items: the open to-dos (one whose
 *  title the words name, or are near, is not new: the rows for an open to-do, or the model's). */
function newBlockIn(by, t, raw, o) {
  if (/\?["'”’)\s]*$/.test(String(raw ?? '')) && !ASKED_TO.test(t)) return null;
  const left = timesOut(t, o), slot = left == null ? null : fit(NEW_BLOCK_FRAMES[by], left)?.replace(/^(?:the|my|a|an) /, '');
  if (!slot || slot.includes('#') || slot.split(' ').length > 8 || BARE_WORD.test(slot) || NO_NEW_TITLE.test(slot) || !ONE_REQUEST(slot)) return null;
  const items = o.items ?? [], own = slot.split(' ').filter((w) => !SMALL.has(w)); // "the review", with "Budget review" on the list, may be that one
  if (!matchTitle(slot, items).none || items.some((i) => i?.title && lettersNear(slot, i.title)) || items.some((i) => { const has = normal(i.title).split(' '); return own.every((w) => has.includes(w)); })) return null;
  const as = new RegExp(`(?<![\\p{L}\\p{N}])${slot.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’‘`]")).join('[^\\p{L}\\p{N}]+')}(?![\\p{L}\\p{N}])`, 'iu').exec(String(raw ?? '')); // in his own words, capitals and hyphens
  const title = (as?.[0] ?? slot).replace(/\s+/g, ' '), p = readPlaces('book', raw, { now: o.now, dayStart: o.dayStart, dayEnd: o.dayEnd, title }).places;
  return p?.date && p.start && (p.end || p.minutes) ? title.charAt(0).toUpperCase() + title.slice(1) : null;
}
// The plan's entry 5: "drop <title>, <why>": he gives a to-do up and says why in the same breath: always shown for a yes. A why that
// says when, that it is done, or that asks for something else is no reason to drop it: the model's.
const DROP_FRAME = frame(String.raw`drop (?<slot>.+?) (?<why>(?:(?:because|since|as) )?(?:it|it's|its|that's|i|i'm|i'll|i've|we|we're|we'll|we've|they|there's) .+?)`);
const NOT_A_WHY = /\b(?:done|finished|complete|completed|later|instead|for now|also|then|calendar|list|remind|add|put|book|move|mark|schedule|block)\b/;
/** The to-do's words in "drop <title>, <why>", or null. */
function droppedIn(t, raw, o) {
  if (/\?["'”’)\s]*$/.test(String(raw ?? ''))) return null;
  const m = DROP_FRAME.exec(t);
  if (!m || NOT_A_WHY.test(m.groups.why)) return null;
  const slot = m.groups.slot.trim(), r = readTimes(m.groups.why, o);
  // "drop the review they sent me" gives no why: it follows a comma, or "because"
  const apart = /^(?:because|since) /.test(m.groups.why) || [...String(raw ?? '').matchAll(/[,;:–—]|\s-\s/g)].some((x) => normal(raw.slice(0, x.index)).endsWith(`drop ${slot}`));
  return !apart || r.times.length || r.stray.length ? null : slot;
}
// BROKEN M15: "mark <title> as urgent and important" (the two tags of the matrix, set_priority).
const PRIORITY_FRAME = new RegExp(`^${POLITE_LEAD}(?:mark|make|flag|set) (?<slot>.+?) (?:(?:as|to be|to|both) )*(?<what>(?:not )?(?:urgent|important)(?: (?:and|but) (?:not )?(?:urgent|important))?)${POLITE_TAIL}$`, 'u');
/** → { slot, urgent?, important? } as he said them, or null ("not urgent and important" can be heard two ways). */
function priorityAsked(t) {
  const m = PRIORITY_FRAME.exec(t);
  if (!m) return null;
  const parts = m.groups.what.split(/ (?:and|but) /), out = { slot: m.groups.slot };
  if (parts.length === 2 && parts[0].startsWith('not ') && !parts[1].startsWith('not ') && / and /.test(m.groups.what)) return null;
  for (const p of parts) { const k = p.replace('not ', ''); if (k in out) return null; out[k] = !p.startsWith('not '); }
  return out;
}
/** What he hears once it is done, and in its question: "urgent and not important". */
export const priorityWords = ({ urgent, important }) => [urgent === undefined ? '' : `${urgent ? '' : 'not '}urgent`, important === undefined ? '' : `${important ? '' : 'not '}important`].filter(Boolean).join(' and ');
// BROKEN M46: "a note of <a tone>" (caution, thanks) asks for no note; "a note of the room number" does.
const NOTE_FRAME = frame(String.raw`(?:note down|(?:make|take|write|add) a note(?! of (?:caution|warning|thanks|gratitude|apology|humou?r|sarcasm|irony|doubt|hope|optimism|panic|regret|sadness|alarm|urgency|respect|sympathy|encouragement|welcome)\b)|jot down)(?: (?:that|of|to say|about|saying))? (?<slot>.+?)`);
const OPEN_FRAME = frame(String.raw`open (?:up )?(?<slot>(?!(?:the|a|an|my|this|that|it|up)\b)[\p{L}\p{N}']+(?: [\p{L}\p{N}']+){0,2}?)(?: app)?`);
// BROKEN M42 (the living table, step 1): one word after "open" is an app's name. Two or three are when he wrote them as a name
// ("Visual Studio Code"), said "app", or they are, or nearly are, an app code knows: his own window, Super Productivity and
// the apps he has opened before (apps). "Open questions remain." and "Open access is expensive." open nothing: the model's.
const APPS_KNOWN = ['Super Productivity'], OWN_WINDOW = 'mission control';
const NAMED_LIKE = /^[\p{Lu}\p{N}][\p{L}\p{N}']*(?: (?:(?:of|the|and|for) )*[\p{Lu}\p{N}][\p{L}\p{N}']*)+$/u;
/** Whether his sentence is "open <one to three words>", an app's name or not (mentioned.mjs: a to-do's title is never opened). */
export const saysOpen = (said, name = '') => !!fit(OPEN_FRAME, nameAside(normal(said), name));
/** The app his sentence asks to open, as normal() gives it, or null. t: his sentence (nameAside(normal())); raw: as he wrote it. */
function openAsked(t, raw, apps = []) {
  const slot = fit(OPEN_FRAME, t);
  if (!slot) return null;
  if (!slot.includes(' ') || slot === OWN_WINDOW || new RegExp(`${slot} app(?:\\s|$)`).test(t) || NAMED_LIKE.test(hisWords(raw, slot))) return slot;
  const known = [...APPS_KNOWN, ...apps].map((n) => ({ id: n, title: n }));
  return known.some((x) => normal(x.title) === slot) || nearTitles(slot, known).length ? slot : null;
}
const SHOW_FRAMES = [
  String.raw`what(?:'s| is|s) (?:on|happening)(?: (?:my|the) calendar)?(?: (?:on|for))? (?<slot>.+?)`,
  String.raw`what (?:have i|'ve i|i've|do i have|have i got|i have)(?: got)?(?: on| going on)?(?: (?:on|for))? (?<slot>.+?)`,
  String.raw`show me(?: (?:my|the) calendar| my day| what's on)?(?: (?:on|for))? (?<slot>.+?)`,
  // Round 4, E3 (BROKEN 17 and 29): the same day, asked the other way round. A day must still be named.
  String.raw`when am i free(?: (?:on|for))? (?<slot>.+?)`,
  String.raw`am i (?:busy|free)(?: (?:on|for))? (?<slot>.+?)`,
  String.raw`(?:have i got|do i have) anything(?: (?:on|for))? (?<slot>.+?)`,
].map(frame);
// The owner, 2026-12-05: how the to-dos sort in the Eisenhower matrix, asked in so many words (the whole sentence):
// answered by code. Round 4, E3 (the owner, 2026-12-14): from one source, the tags in Super Productivity, read now
// (read_app what=matrix); show_matrix, which counted Ladoa's mirror, is retired.
const MATRIX_THING = String.raw`(?:the |my )?(?:eisenhower )?matrix`;
const MATRIX_FRAMES = [
  String.raw`how (?:do|are|would|will|did) (?:my|the|all my) (?:to dos|todos|to do list|tasks|list|open to dos) (?:sort|sorted|fall|fit|look|break down|split|spread)(?: out| up)? (?:in|into|across|on|over) ${MATRIX_THING}`,
  String.raw`(?:show me|show|what's in|whats in|what is in|give me|read me|tell me|read out) ${MATRIX_THING}`,
  // BROKEN M15: his to-dos in the sentence, or "on" it
  String.raw`(?:show me|show|read me|read out|tell me|give me|list) (?:(?:my|the|all my) )?(?:to dos|todos|to do list|tasks|open to dos) (?:in|on) ${MATRIX_THING}`,
  String.raw`(?:what's|whats|what is|what do i have|what have i got) on ${MATRIX_THING}`,
  String.raw`(?:what does|how does|how's|hows|how is) ${MATRIX_THING} look(?: like)?(?: now| today)?`,
  String.raw`(?:what does|what's|whats|what is) ${MATRIX_THING} (?:look like|say)(?: now| today)?`,
  String.raw`how many (?:to dos|todos|tasks) (?:are )?(?:there )?in each (?:quadrant|box)(?: of ${MATRIX_THING})?`,
].map(frame);
/** Feature 14: the file a request to read names, when the whole sentence is "read <file>" (polite words and the
 *  persona's name aside): a name with an extension ("segment.py", "segment dot py", "notes/plan.md"), or a name
 *  followed or led by "file" ("the README file", "file README"). → the name as he wrote it, or null. */
export function fileAsked(said, name = '') {
  const n = String(name ?? '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lead = `^\\s*(?:(?:please|can you|could you|would you|will you|hey|ok|okay|so|and${n ? `|${n}` : ''})[\\s,]+)*`;
  const raw = String(said ?? '').trim().replace(/\s+dot\s+(?=[A-Za-z0-9]{1,8}\b)/gi, '.');
  const m = new RegExp(`${lead}read(?:\\s+me|\\s+out)?\\s+(.+?)(?:[\\s,]+(?:please|thanks|thank you))?[\\s.!?]*$`, 'i').exec(raw);
  if (!m) return null;
  let slot = m[1].trim().replace(/^(?:the|my)\s+/i, '');
  const byWord = /^file\s+(.+)$/i.exec(slot) ?? /^(.+?)\s+file$/i.exec(slot);
  if (byWord) slot = byWord[1].trim().replace(/^(?:the|my)\s+/i, '');
  if (!slot || slot.length > 120 || /\b(?:and|then|also)\b/i.test(slot)) return null;
  if (/^[^\s]+$/.test(slot) && (byWord || /[^./\s]\.(?=[A-Za-z0-9]{0,7}[A-Za-z])[A-Za-z0-9]{1,8}$/.test(slot))) return slot;
  return null;
}
/** His sentence (as normal() gives it) with the persona's name taken out of the polite words before the request
 *  ("Jarvis, please remind me …", "please Jarvis remind me …"); anywhere else it stays. */
export function nameAside(t, name = '') {
  const n = normal(name);
  if (!n) return t;
  const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return t.replace(new RegExp(`^(?:(?:please|can you|could you|would you|will you|hey|ok|okay|oh|right|so|and|${esc})\\s+)*`, 'u'), (lead) => lead.replace(new RegExp(`(?:^|(?<=\\s))${esc}\\s+`, 'gu'), ''));
}
const fit = (frames, t) => { for (const f of [].concat(frames)) { const m = f.exec(t); if (m) return m.groups.slot.trim(); } return null; };
const ONE_REQUEST = (slot) => !!slot && !/^(?:and|then|also)\b/.test(slot) && !/\b(?:and then|then|also|after that|as well as)\b/.test(slot);
const bareTitle = (x) => normal(x).replace(/^(?:the|my)\s+/, '');
/** The slot is the open to-do's whole title (a leading "the" or "my" aside), or "the block / time for" it. */
const isTitle = (slot, item, prefixes = []) => !!item && slot != null && [bareTitle(slot), ...prefixes.map((p) => (bareTitle(slot).startsWith(`${p} `) ? bareTitle(bareTitle(slot).slice(p.length + 1)) : null))].includes(bareTitle(item.title));
/** The slot is a day and nothing else ("Friday", "tomorrow", "next Monday", "the 4th of December"). */
const isDay = (slot, o) => { const r = readTimes(slot, o); return !r.stray.length && r.times.length > 0 && r.times.every((x) => x.kind === 'day') && r.words.every((w, i) => r.used.has(i) || (i === 0 && w === 'this')); };
/** The to-do a row names: the one whose whole title is in his sentence, else the one (or the ones, part.which) that
 *  have the words of it he said (partIn). */
const named = (c) => c.title ?? c.part?.item ?? c.part?.which?.[0] ?? null;
/** The slot is the to-do's whole title, or the words of it he said (part of a title, the owner, 2026-12-04). */
const isNamed = (slot, c, prefixes = []) => isTitle(slot, c.title, prefixes) || (!c.title && !!c.part && isTitle(slot, { title: c.part.words }, prefixes));
const namedWords = (c) => (c.title ? c.title.title : c.part?.words ?? '');
const SMALL = new Set(['the', 'a', 'an', 'of', 'to', 'for', 'and', 'my', 'on', 'in', 'at', 'with', 'by', 'from', 'it']);
/** The owner, 2026-12-04: a to-do named by part of its title, two words or more in a row of it (not the whole title,
 *  not small words only), the longest such run in his sentence. → null, { item, words } when one open to-do has those
 *  words, or { which: [up to three items], words } when more do. items: [{ id, title }] */
export function partIn(said, items = []) {
  const t = ` ${normal(said)} `, runs = [];
  for (const i of items) {
    if (!i?.id) continue;
    const w = normal(i.title).replace(/^(?:the|my|a|an)\s+/, '').split(' ').filter(Boolean);
    for (let n = w.length - 1; n >= 2; n--) for (let s0 = 0; s0 + n <= w.length; s0++) { const part = w.slice(s0, s0 + n); if (!part.every((x) => SMALL.has(x)) && t.includes(` ${part.join(' ')} `)) runs.push(part.join(' ')); }
  }
  if (!runs.length) return null;
  const words = runs.sort((a, b) => b.split(' ').length - a.split(' ').length)[0];
  const has = [...new Map(items.filter((i) => i?.id && ` ${normal(i.title)} `.includes(` ${words} `)).map((i) => [i.id, i])).values()];
  return has.length === 1 ? { item: has[0], words } : has.length > 1 ? { which: has.slice(0, 3), words } : null;
}
/** The rows: the action, the real tool it runs, the frame his sentence must fit (test(said, ctx) on his words as
 *  normal() gives them; ctx: { times: readTimes's times, title: the one open to-do whose whole title is in his
 *  sentence, or null, now, dayStart, dayEnd, blocked(id): whether that to-do has a block }), and what the call gets
 *  (status). Two rows that fit decide nothing. "Drop" is not here: it also names other actions ("drop the block").
 *  "Book" and "move" (round 2, item 6) only for an open to-do named by its whole title, with his times and small words
 *  and nothing else; "move" only when that to-do is on the calendar ("push the deadline" is a due time). show is a
 *  read: it never asks. */

// Round 4, E3 (the owner, 2026-12-13): what is kept in Super Productivity, asked for in his own words. Code reads it
// from the app on every route; nothing is ever answered from a screenshot. A project is named only when his sentence
// says "project", so his project folders (pi's) are never meant.
// BROKEN M41 (the living table, step 1): the whole sentence, every word of it. "Board", "tag", "inbox" or "projects" somewhere
// in a question ("What time is the board meeting?") is no read of the app: the model's.
const APP_FRAMES = (() => {
  const show = '(?:show me|show|list|read me|read out|read|tell me|give me)', things = '(?:tasks|to dos|todos|things|items)', state = '(?: still)?(?: left| new| open| waiting| else)?', end = '(?: (?:in super productivity|now|right now|today|at the moment))*';
  const inside = `(?:${show} )?(?:what(?:'s|s| is| do i have| have i got)${state}|(?:is there |have i got |do i have )?anything${state}|(?:what|which|how many)(?: open)? ${things}(?: are there| are| do i have| have i got)?${state}|${show}(?: all)?(?: the| my)?(?: open)? ${things}${state})`;
  const own = (nouns) => [`(?:what|which|how many) ${nouns} (?:do i have|do i use|have i got|am i using|are there)`, `(?:what|which) are my ${nouns}`, `${show}(?: all)? (?:my|the) ${nouns}`, `(?:${show} )?(?:what|which) ${nouns} i (?:have|use)`, `(?:do i have|have i got) any ${nouns}`];
  const of = (what, bodies) => bodies.map((b) => ({ what, re: frame(`(?:${b})${end}`) }));
  return [
    // round 4, E3 (the owner, 2026-12-14): the matrix is one of the app's reads now, from its own two tags
    ...MATRIX_FRAMES.map((re) => ({ what: 'matrix', re })),
    ...of('inbox', [`${inside} in (?:my |the )?(?:super productivity )?inbox`, `${show} (?:my|the) (?:super productivity )?inbox`]),
    ...of('boards', [`${inside} on (?:my (?:super productivity )?(?:kanban )?|the (?:super productivity )?kanban )boards?`, `${show} (?:my|the) (?:super productivity )?kanban board`, ...own('(?:kanban )?boards')]),
    ...of('tags', [...own('tags'), '(?:what|which) tags are on (?:my|the) (?:tasks|to dos|todos)', '(?:what|which) tags do my (?:tasks|to dos|todos) have']),
    ...of('projects', own('projects')),
    ...of('project', [`${inside} (?:in|on|of|for) (?:my|the) (?<name>[\\p{L}\\p{N}'’-]+(?: [\\p{L}\\p{N}'’-]+)?) project`]),
  ];
})();
/** His sentence asks for something kept in Super Productivity. → { what, name } or null. */
export function appAsked(t) {
  if (/\b(?:file|files|folder|note|notes)\b/.test(t)) return null; // his files and his vault are not the app
  for (const f of APP_FRAMES) {
    const m = f.re.exec(t);
    if (!m) continue;
    if (f.what === 'project' && !/\b(?:task|tasks|to ?dos?|left|open)\b/.test(t) && !/super productivity/.test(t)) return null; // his project folder may be meant
    return { what: f.what, name: m.groups?.name ?? '' };
  }
  return null;
}
// Round 4, E4 (the owner, 2026-12-14): his sentence names a note of his vault and what to do with it — read it,
// change a piece of it he quotes, or link it to a to-do. Decided here, so the three work on every route; the words
// are his own, and nothing is guessed when a frame doesn't fit.
// BROKEN M50 (the living table, step 2): each is the whole sentence, with only polite words or the persona's name around it. Found
// anywhere in it, "Don't link my … note to …" linked it and "Marco read my note about …" read it out.
const READ_NOTE_FRAMES = [
  String.raw`(?:read me|read out|read|show me|open|bring up)(?: me)? (?:my|the) note (?:about|on|called|titled|named|for) (?<slot>.+?)`,
  String.raw`(?:read me|read out|read|show me|open|bring up)(?: me)? (?:my|the) (?<slot>.+?) note`,
  String.raw`(?:tell me )?(?:what's|whats|what is|what does|what do) (?:in )?(?:my|the) (?<slot>.+?) note(?: say)?`,
].map(frame);
const EDIT_NOTE_FRAME = /^in\s+(?:my|the)\s+(.+?)\s+note[,:]?\s+(?:please\s+)?(?:change|replace)\s+['"‘“](.+?)['"’”]\s+(?:to|with)\s+['"‘“](.+?)['"’”]\s*(?:,?\s*please)?\s*[.!?]?\s*$/i;
const LINK_NOTE_FRAME = frame(String.raw`link (?:my|the) (?<slot>.+?) note to (?:my |the )?(?<to>.+?)`);
// BROKEN 45 and M17 (replies step 3): "add to my <title> note: <text>", "add to my note about <title>: <text>", "add <text> to
// my <title> note", in his own words and capitals. Nothing vague ("add a line to my … note") and never the day's note.
const ADD_TO = String.raw`(?:add|append|write|put)`, INTO = String.raw`(?:to|into|in|onto|on)`;
const ADD_NOTE_FRAMES = [
  new RegExp(`^${ADD_TO}(?: this| the following)? ${INTO} (?:my|the) note (?:about|on|called|titled|named|for) (?<note>[^:]+?)\\s*:\\s*(?<text>\\S[\\s\\S]*)$`, 'i'),
  new RegExp(`^${ADD_TO}(?: this| the following)? ${INTO} (?:my|the) (?<note>[^:]+?) note(?:\\s*[:,–—-]\\s*|\\s+(?:that|saying)\\s+|\\s+)(?<text>[^\\s:][\\s\\S]*)$`, 'i'),
  new RegExp(`^${ADD_TO} (?<text>[^:]+) ${INTO} (?:my|the) (?<note>[^:]+?) note[\\s.!]*$`, 'i'),
];
const ANY_TEXT = /^(?:something|stuff|more|it|that|this|them|these|those|one|please|(?:a|an|another|the|one more|some)\s+(?:line|note|paragraph|section|entry|thing|bit|item|point|text|heading|link|to-?do|todo|task|reminder))[\s.!?]*$/i;
const NO_TITLE = /^(?:daily|today['’]?s|days?|day['’]s|new|same|last|other|first|next|previous|this|that)$|\b(?:a|an|the|my|this|that|another)$/i; // "on the calendar and add a note" names none
function noteAddedTo(said, name = '') {
  const n = String(name ?? '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lead = new RegExp(`^\\s*(?:(?:please|can you|could you|would you|will you|hey|ok|okay|so|and${n ? `|${n}` : ''})[\\s,]+)+`, 'i');
  const raw = String(said ?? '').trim().replace(lead, '').replace(/[\s,]+(?:please|thanks|thank you)[\s.!]*$/i, '');
  for (const f of ADD_NOTE_FRAMES) {
    const m = f.exec(raw);
    if (!m) continue;
    const note = m.groups.note.replace(/^(?:the|my)\s+/i, '').trim(), text = m.groups.text.trim();
    if (!note || note.length > 100 || NO_TITLE.test(note) || /\bnotes?\b/i.test(note) || ANY_TEXT.test(text)) return null;
    return { what: 'addnote', note, text, ...(/^[^:]*\bnote\b[^:]*:/i.test(raw) ? {} : { loose: true }) }; // loose: no colon after the note, so only a note that is there is meant
  }
  return null;
}
// The living table's entry 144 (the owner, 2026-12-27): "note for my <to-do>: <text>": a note under his own words for an open to-do, its
// whole title or two words of it or more. What follows the colon is his. Any other name before it ("my landlord") is the model's.
const NOTE_FOR_FRAME = /^note for my (?<slot>[^:]+?)\s*:\s*(?<text>\S[\s\S]*)$/i;
function noteForIn(said, { items = [], name = '' } = {}) {
  const m = NOTE_FOR_FRAME.exec(String(said ?? '').trim().replace(politeStart(name), ''));
  if (!m || ANY_TEXT.test(m.groups.text.trim())) return null;
  const slot = m.groups.slot.trim(), its = bareTitle(slot);
  if (!items.some((i) => i?.id && bareTitle(i.title) === its) && partIn(slot, items)?.words !== its) return null;
  return { note: `${slot.charAt(0).toUpperCase()}${slot.slice(1)}`, text: m.groups.text.trim() };
}
const NOTE_WORD = /\bnote\b/;
/** What his sentence asks of one note: { what: 'readnote' | 'editnote' | 'linknote' | 'addnote', note, find?, replace?,
 *  text? }, or null. said: his sentence as he wrote it (the quotes of an edit are his own); name: the persona's. */
export function noteAsked(said, name = '') {
  const added = noteAddedTo(said, name);
  if (added) return added;
  const raw = String(said ?? '').trim().replace(/[.!?]+$/, '');
  const t = nameAside(normal(said), name);
  if (!NOTE_WORD.test(t) || /\bnotes\b/.test(t)) return null;
  if (notARead(said, 'notes')) return null; // round 4, E6c: someone else read it, or the word is a tone (BROKEN 3 and 34)
  const e = EDIT_NOTE_FRAME.exec(String(said ?? '').trim().replace(politeStart(name), ''));
  if (e) return { what: 'editnote', note: e[1].trim(), find: e[2].trim(), replace: e[3].trim() };
  const l = LINK_NOTE_FRAME.exec(t);
  if (l) return { what: 'linknote', note: hisWords(raw, l.groups.slot.trim()), to: l.groups.to.trim() };
  for (const f of READ_NOTE_FRAMES) {
    const m = f.exec(t);
    if (!m) continue;
    const note = m.groups.slot.replace(/^(?:the|my|a|an)\s+/, '').trim();
    if (!note || /\b(?:to ?do|todo|task|calendar|day|list)\b/.test(note)) return null;
    return { what: 'readnote', note: hisWords(raw, note) };
  }
  return null;
}
// Round 4, E6b (the owner's yes to guarantee 1's new wording, 2026-12-17): a task's tags and the project it is in,
// changed by code on every route, for a task he names in his own words. A tag or a project that is already in the
// app only: Ladoa creates neither and deletes neither, and every tag he did not ask about is kept (appread.mjs).
const TAG_ON_FRAMES = [
  /^(?:please\s+)?tag\s+(?:my\s+|the\s+)?(.+?)\s+(?:as|with)\s+(.+?)$/,
  /^(?:please\s+)?(?:add|put)\s+(?:the\s+|a\s+)?tag\s+(.+?)\s+(?:to|on)\s+(?:my\s+|the\s+)?(.+?)$/,
];
const TAG_OFF_FRAMES = [
  /^(?:please\s+)?(?:take|get)\s+(?:the\s+)?tag\s+(.+?)\s+(?:off|off of)\s+(?:my\s+|the\s+)?(.+?)$/,
  /^(?:please\s+)?remove\s+(?:the\s+)?tag\s+(.+?)\s+from\s+(?:my\s+|the\s+)?(.+?)$/,
  /^(?:please\s+)?untag\s+(?:my\s+|the\s+)?(.+?)\s+(?:as|from)\s+(.+?)$/,
];
const IN_PROJECT_FRAME = /^(?:please\s+)?(?:put|move|file)\s+(?:my\s+|the\s+)?(.+?)\s+(?:in|into|in to|to|under)\s+(?:my|the)\s+(.+?)\s+project$/;
/** BROKEN M50: the whole sentence (the polite words before it taken off by the caller: toProject). "Add a to-do to my thesis project: finish the figures" — his own words after the colon (or "saying", "called"). */
export const TO_PROJECT_FRAME = /^(?:add|put|make|create|new)\s+(?:a\s+|an\s+|another\s+)?(?:to[- ]?do|todo|task)\s+(?:to|in|into|under)\s+(?:my|the)\s+(.+?)\s+project\s*[:,-]?\s*(?:called|saying|that says)?\s*[:,-]?\s+(.+?)\s*[.!]?$/i;
const tidy = (s) => String(s ?? '').replace(/^[\s:,-]+|[\s,;:.!?-]+$/g, '').replace(/^(?:the|my|a|an)\s+/, '').trim();
const sane = (s) => !!s && s.length <= 120 && !/\b(?:and then|also|after that)\b/.test(s);
const toProject = (said, name = '') => TO_PROJECT_FRAME.exec(String(said ?? '').trim().replace(politeStart(name), ''));
/** What his sentence asks of a task's tags or its project: { what: 'tagon' | 'tagoff' | 'inproject' |
 *  'projecttodo', tag?, project?, todo?, text? }, in his own words and capitals, or null. */
export function taskAsked(said, name = '') {
  const raw = String(said ?? '').trim();
  const t = normal(said).replace(/[\s.!?]+$/, '');
  const made = toProject(raw, name);
  if (made && sane(tidy(made[1])) && sane(tidy(made[2]))) return { what: 'projecttodo', project: tidy(made[1]), text: tidy(made[2]).replace(/^./, (c) => c.toUpperCase()) };
  for (const f of TAG_ON_FRAMES) {
    const m = f.exec(t);
    if (!m) continue;
    const [todo, tag] = f === TAG_ON_FRAMES[0] ? [tidy(m[1]), tidy(m[2])] : [tidy(m[2]), tidy(m[1])];
    if (!sane(todo) || !sane(tag)) continue;
    return { what: 'tagon', todo: hisWords(raw, todo), tag: hisWords(raw, tag) };
  }
  for (const f of TAG_OFF_FRAMES) {
    const m = f.exec(t);
    if (!m) continue;
    const [tag, todo] = f === TAG_OFF_FRAMES[2] ? [tidy(m[2]), tidy(m[1])] : [tidy(m[1]), tidy(m[2])];
    if (!sane(todo) || !sane(tag)) continue;
    return { what: 'tagoff', todo: hisWords(raw, todo), tag: hisWords(raw, tag) };
  }
  const p = IN_PROJECT_FRAME.exec(t);
  if (p && sane(tidy(p[1])) && sane(tidy(p[2]))) return { what: 'inproject', todo: hisWords(raw, tidy(p[1])), project: hisWords(raw, tidy(p[2])) };
  return null;
}
/** "Mark <title> as done" and the like are not a tag: the done words decide those (DECIDED's mark row). */
const DONE_AS = /\b(?:done|finished|complete|completed|dealt with|sorted)\b/;
const asksTag = (t, said, what, name = '') => { const a = taskAsked(said, name); return a?.what === what && !(what === 'tagon' && DONE_AS.test(normal(a.tag))); };

export const DECIDED = [
  { action: 'remind', tool: 'remember_commitment', words: '"remind me …", "don\'t let me forget to …" (the whole sentence)', test: (t) => !!fit(REMIND_FRAME, t) },
  { action: 'todo', tool: 'remember_commitment', words: '"add a to-do to / for / called <text>", "new task: <text>", "to-do: <text>" (BROKEN M40), "put / add / stick / pop <text> on my (to-do) list" (the whole sentence, one request)', test: (t, c) => !toProject(c.said, c.name) && (ONE_REQUEST(newTodoIn(c.said, c.name)) || (!named(c) && ONE_REQUEST(listTodo(t, c)))) }, // A2a's guard stands: with an open to-do named in the sentence, code decides nothing and the model's call is shown for a yes; round 4, E6b: a to-do for a project is that row's
  { action: 'due', tool: 'update_commitment', words: '"<title> is (now) due …", "the deadline for <title> is …", "set / push the deadline for <title> to …", "make <title> due …", "finish <title> by …": the whole sentence (the whole title, or two words of it or more, shown for a yes; BROKEN M39); one that only states the day ("<title> is due on Friday") is shown for a yes, saved at once with "now", "instead" or "from now on", or when he sets the deadline',
    test: (t, c) => !!named(c) && (!!c.title || c.times.length > 0) && !!setsDue(t, c.said, namedWords(c), c) },
  { action: 'mark', tool: 'update_commitment', status: 'done', words: '"mark <title> (as) done", "tick off <title>", "I\'m done with <title>", "<title> is done", "I\'ve finished <title>" (the whole title, or two words of it or more, shown for a yes)',
    test: (t, c) => MARK_FRAMES.some((f) => isNamed(fit(f, t), c)) },
  { action: 'mark', by: 'drop', tool: 'update_commitment', status: 'dropped', words: '"drop <title>, <why>" (always shown for a yes; the whole title, or two words of it or more; the living table, step 3)',
    test: (t, c) => isNamed(droppedIn(t, c.said, c), c) },
  { action: 'unbook', tool: 'unschedule_block', words: '"take <title> off the calendar", "remove <title> from my calendar", "take <title> off the calendar for now" (the whole title, or "the block for <title>"; or two words of it or more, shown for a yes)',
    test: (t, c) => UNBOOK_FRAMES.some((f) => isNamed(fit(f, t), c, ['block for', 'time for', 'slot for'])) },
  { action: 'book', tool: 'schedule_block', words: '"book / schedule / block (out) / reserve / set aside / put … on my calendar" with an open to-do\'s whole title (or two words of it or more, shown for a yes), his times and small words only (round 2, item 6)',
    test: (t, c) => !!named(c) && (c.part?.which || (named(c).kind ?? 'commitment') === 'commitment') && BOOK_START.test(t) && !NOT_PLACED.test(t) && (!PUT_START.test(t) || /\b(?:on|in) (?:my|the) calendar\b/.test(t)) && onlyTitleAndTimes(t, namedWords(c), BOOK_WORDS, c) },
  ...[['new-put', '"put <new> on my calendar <day> from <time> to <time>"'], ['new-book', '"book <length> for <new> <day> at <time>"'], ['new-block', '"block <day> from <time> to <time> for <new>"']].map(([by, words]) => ({ action: 'book', by, tool: 'schedule_block', words: `${words}: a new block for something that is not on the list, always shown for a yes (the living table, step 3)`,
    test: (t, c) => !!newBlockIn(by, t, c.said, c) })),
  { action: 'move', tool: 'move_block', words: '"move / push / shift / reschedule <title> (or the block for it) to / from …", the to-do on the calendar, his times and small words only (round 2, item 6; part of a title: shown for a yes)',
    test: (t, c) => !!named(c) && (c.part?.which || !!c.blocked?.(named(c).id)) && MOVE_START.test(t) && !NOT_PLACED.test(t) && onlyTitleAndTimes(t, namedWords(c), MOVE_WORDS, c) },
  { action: 'move', by: 'shorten', tool: 'move_block', words: '"shorten <title> to <length>", "shorten <title>, make it 5" (a bare number is asked about), the to-do on the calendar (BROKEN M15; part of a title: shown for a yes)',
    test: (t, c) => !!named(c) && (c.part?.which || !!c.blocked?.(named(c).id)) && !NOT_PLACED.test(t.replace(/\bactually\b/, '')) && shortens(t, namedWords(c), c) },
  { action: 'move', by: 'shorten-by', tool: 'move_block', words: '"shorten <title> by <length>": the to-do on the calendar, its block that much shorter (BROKEN M38; part of a title: shown for a yes)',
    test: (t, c) => !!named(c) && (c.part?.which || !!c.blocked?.(named(c).id)) && !NOT_PLACED.test(t) && shortensBy(t, namedWords(c), c) },
  ...[['take-off', '"take <length> off <title>"'], ['cut-short', '"cut <title> short by <length>"'], ['knock-off', '"knock <length> off <title>", "<title> doesn\'t need that long, knock <length> off it"']].map(([by, words]) => ({ action: 'move', by, tool: 'move_block', words: `${words}: as "shorten <title> by <length>" (the living table, step 3)`,
    test: (t, c) => !!named(c) && (c.part?.which || !!c.blocked?.(named(c).id)) && takesOff(by, t, c.said, namedWords(c), c) })),
  { action: 'priority', tool: 'set_priority', words: '"mark / make / set <title> (as) urgent", "important", "not urgent", or both (the whole title, or two words of it or more, shown for a yes; BROKEN M15)',
    test: (t, c) => (named(c)?.kind ?? 'commitment') === 'commitment' && isNamed(priorityAsked(t)?.slot, c) },
  { action: 'change', tool: null, words: '"change / update <title> to <time>", his times and small words only: a move when the to-do has only a block, a due time when it has only that, asked when it has both (the owner, 2026-12-04)',
    test: (t, c) => !!named(c) && CHANGE_START.test(t) && /\bto\b/.test(t) && !NOT_PLACED.test(t) && onlyTitleAndTimes(t, namedWords(c), CHANGE_WORDS, c) },
  { action: 'note', tool: 'write_note', words: '"note down / make a note / jot down <text>" (the whole sentence, one request)', test: (t) => ONE_REQUEST(fit(NOTE_FRAME, t)) },
  { action: 'readnote', tool: 'read_note', words: '"read me my note about <title>", "read my <title> note", "what does my <title> note say" (round 4, E4)', test: (t, c) => noteAsked(c.said, c.name)?.what === 'readnote' },
  { action: 'editnote', tool: 'edit_note', words: '"in my <title> note, change \'<text>\' to \'<text>\'" — his own quoted words, shown before anything is saved (round 4, E4)', test: (t, c) => noteAsked(c.said, c.name)?.what === 'editnote' },
  { action: 'linknote', tool: 'link_note', words: '"link my <title> note to <the to-do>" (the to-do\'s whole title, or two words of it or more, shown for a yes; round 4, E4)', test: (t, c) => { const n = noteAsked(c.said, c.name); return n?.what === 'linknote' && isNamed(n.to, c); } },
  { action: 'addnote', tool: 'write_note', words: '"add to my <title> note: <text>", "add <text> to my <title> note" (always shown for a yes first; BROKEN 45 and M17)', test: (t, c) => noteAsked(c.said, c.name)?.what === 'addnote' },
  { action: 'notefor', tool: 'write_note', words: '"note for my <to-do>: <text>" (a note under his words for the to-do, its whole title or two words of it or more; always shown for a yes; the living table, entry 144)', test: (t, c) => !!noteForIn(c.said, c) },
  { action: 'open', tool: 'open', words: '"open <app>": the whole sentence, the app named in one word, or in two or three written as a name or known to code (BROKEN M42)', test: (t, c) => !!openAsked(t, c.said, c.apps) },
  { action: 'read', tool: 'read_file', words: '"read <file name>": the whole sentence, a name with an extension ("segment.py", "segment dot py") or "the <name> file" (feature 14)', test: (t, c) => !!fileAsked(c.said, c.name) },
  { action: 'app', tool: 'read_app', words: '"what is in my inbox", "which projects do I have", "what tasks are in my thesis project", "what tags do I use", "what is on my kanban board" (the whole sentence; round 4, E3)', test: (t) => !!appAsked(t) },
  // Round 4, E6b: the tags and the project of a task in Super Productivity, for a task he names himself.
  { action: 'tagon', tool: 'change_task', words: '"tag <task> as <tag>", "tag <task> with <tag>", "add the tag <tag> to <task>" (the whole sentence; the tag must already be in the app)', test: (t, c) => asksTag(t, c.said, 'tagon', c.name) },
  { action: 'tagoff', tool: 'change_task', words: '"take the tag <tag> off <task>", "remove the tag <tag> from <task>", "untag <task> as <tag>" (the tag stays in the app; only this task loses it)', test: (t, c) => asksTag(t, c.said, 'tagoff', c.name) },
  { action: 'inproject', tool: 'change_task', words: '"put <task> in my <name> project", "move <task> to my <name> project" (the project must already be in the app: Ladoa makes none)', test: (t, c) => asksTag(t, c.said, 'inproject', c.name) },
  { action: 'projecttodo', tool: 'add_to_project', words: '"add a to-do to my <name> project: <text>" (the project must already be in the app)', test: (t, c) => asksTag(t, c.said, 'projecttodo', c.name) },
  { action: 'show', tool: 'show_day', words: '"what\'s on <day>", "what have I got on <day>", "show me <day>" (the whole sentence, a day and nothing else)', test: (t, c) => { const d = fit(SHOW_FRAMES, t); return !!d && isDay(d, c); } },
];
/** The living table, step 2: the frames of each row, by the name living-table.json has for them ("mark.3" is the third of mark's).
 *  A frame added here fails test/living-table.test.mjs until an entry names it. The rows that go by a list of words, with no
 *  frame, count as one (WORD_ROWS). */
export const ROW_FRAMES = Object.freeze({
  remind: REMIND_FRAME, todo: [...NEW_TODO, LIST_FRAME], due: [...STATED, ...SET], mark: MARK_FRAMES, unbook: UNBOOK_FRAMES, priority: [PRIORITY_FRAME], note: [NOTE_FRAME],
  readnote: READ_NOTE_FRAMES, editnote: [EDIT_NOTE_FRAME], linknote: [LINK_NOTE_FRAME], addnote: ADD_NOTE_FRAMES, notefor: [NOTE_FOR_FRAME], open: [OPEN_FRAME], app: APP_FRAMES.map((f) => f.re),
  ...OFF_FRAMES, ...NEW_BLOCK_FRAMES, drop: [DROP_FRAME], tagon: TAG_ON_FRAMES, tagoff: TAG_OFF_FRAMES, inproject: [IN_PROJECT_FRAME], projecttodo: [TO_PROJECT_FRAME], show: SHOW_FRAMES,
});
export const WORD_ROWS = Object.freeze(['book', 'move', 'shorten', 'shorten-by', 'change', 'read']);
/** The frame a decision came from, by the name living-table.json has for it ("mark.3"), or the row's own name where it goes by words
 *  ("book"); null when none fits. d: decideAction's; said, and the rest, as it was given. */
export function frameOf(d, said, { name = '', now = Date.now(), dayStart = 540, dayEnd = 1080 } = {}) {
  if (!d) return null;
  const row = d.changed || d.action === 'change' ? 'change' : d.by ?? d.action, frames = ROW_FRAMES[row];
  if (!frames) return WORD_ROWS.includes(row) ? row : null;
  const t = nameAside(normal(said), name), raw = String(said ?? '').trim().replace(politeStart(name), '');
  const texts = row === 'due' || OFF_FRAMES[row] ? [dueLeft(t, d.words ?? d.title?.title ?? '', { now, dayStart, dayEnd }) ?? ''] : NEW_BLOCK_FRAMES[row] ? [timesOut(t, { now, dayStart, dayEnd }) ?? ''] : [t, raw];
  const i = frames.findIndex((f) => texts.some((x) => f.test(x)));
  return i < 0 ? null : `${row}.${i + 1}`;
}
/** The words of a slot as he said them (his capitals), or the slot. */
function hisWords(said, slot) {
  const toks = String(said ?? '').split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')).filter(Boolean), want = slot.split(' ');
  for (let i = 0; i + want.length <= toks.length; i++) if (want.every((w, k) => normal(toks[i + k]) === w)) return toks.slice(i, i + want.length).join(' ');
  return slot;
}
/** The open to-do whose whole title is in his sentence (a leading "the" aside), when exactly one is. → the item or
 *  null. items: [{ id, title }] */
export function titleIn(said, items = []) {
  const t = ` ${normal(said)} `, bare = (x) => normal(x).replace(/^(?:the|my|a|an)\s+/, '');
  const hit = [...new Map(items.filter((i) => i.id && bare(i.title) && t.includes(` ${bare(i.title)} `)).map((i) => [i.id, i])).values()];
  return hit.length === 1 ? hit[0] : null;
}
// Round 4, A2a (the owner, 2026-12-12): his sentence asks for a to-do to be put on the list ("put it on my list",
// "add that to my to-do list", "stick the ethics form on the list"). Code never changes an open to-do for such a
// sentence, however near a title in it looks: the change the model chooses is shown for a yes as before.
const ON_LIST = new RegExp(String.raw`\b(?:put|add|stick|pop|chuck|throw|get|pencil)\s+(?:(?:it|that|this|them|these|those)|(?:[\p{L}\p{N}'’-]+\s+){1,6}?)(?:on|onto|in|into|to)\s+(?:my|the)\s+(?:to ?do |todo |task )?(?:list|lists|to ?dos|todos|tasks)\b`, 'u');
/** His sentence asks for something to go on the to-do list. Code's own near-match then changes nothing. */
export const asksNewTodo = (said) => ON_LIST.test(normal(said));
// Round 4, E6c (BROKEN 31): the words of a to-do that name nothing at all.
const BARE_WORD = /^(?:it|that|this|them|these|those|one|something|stuff|the thing|(?:(?:a|an|another|new|a new) )?(?:to do|todo|task))$/; // BROKEN M40: "add a to-do to my list"
/** The question code asks when his sentence asks for something to go on the list but names nothing. */
export const NOTHING_NAMED = 'What goes on the list?';
/** The actions that change a to-do or its calendar block; "open", "show", "matrix", "read" and the two that make a new
 *  to-do or note are not among them. */
const CHANGE_ACTIONS = new Set(['due', 'mark', 'unbook', 'book', 'move', 'priority', 'change']);
/** Round 4, E4: the actions about one note of his vault (its title and his quoted words come from noteAsked). */
const NOTE_ACTIONS = new Set(['readnote', 'editnote', 'linknote', 'addnote']);
/** Round 4, E6b: the actions about a task's tags or its project (taskAsked gives their words). */
export const TASK_ACTIONS = new Set(['tagon', 'tagoff', 'inproject', 'projecttodo']);
/** The action code decides from his words. items: the open to-dos [{ id, title }]. → { action, tool, status, title }
 *  (title: the one open to-do named in his sentence, or null; fresh: the title of a new block; stated: a due day only stated, shown for a yes), or null when no row matches or more than one does. */
export function decideAction(said, { items = [], now = Date.now(), dayStart = 540, dayEnd = 1080, name = '', blocked = () => false, hasDue = () => false, apps = [] } = {}) { // apps: the names of the apps he has opened before
  const t = nameAside(normal(said), name), title = titleIn(said, items), part = title ? null : partIn(said, items), times = readTimes(said, { now, dayStart, dayEnd }).times;
  const ctx = { times, title, part, now, dayStart, dayEnd, said, name, blocked, apps, items };
  const rows = DECIDED.filter((r) => r.test(t, ctx));
  const added = rows.find((r) => r.action === 'notefor' || (r.action === 'addnote' && !noteAsked(said, name).loose)); // what follows the colon is the note's text, never a second action
  if (rows.length !== 1 && !added) return null;
  const r = added ?? rows[0];
  if (r.action === 'notefor') return { action: r.action, tool: r.tool, title: null, ...noteForIn(said, ctx), yes: true };
  if (CHANGE_ACTIONS.has(r.action) && asksNewTodo(t)) return null; // round 4, A2a: his sentence asks for a new to-do

  // The living table, step 3: a new block, its title from his sentence: always shown for a yes
  if (NEW_BLOCK_FRAMES[r.by]) return { action: r.action, tool: r.tool, by: r.by, title: null, fresh: newBlockIn(r.by, t, said, ctx) };
  // Part of a title (the owner, 2026-12-04): for a block booked, moved, changed or taken off, a due time and done (his
  // answer 4 on item 7); the one to-do with those words (partial: shown for a yes), or which of them (which).
  const BY_PART = ['book', 'move', 'priority', 'change', 'due', 'mark', 'unbook', 'linknote']; // round 4, E4: a note is linked to the to-do his words name, whole or in part
  const byPart = !title && BY_PART.includes(r.action) ? part : null;
  if (!title && !byPart && BY_PART.includes(r.action)) return null;
  const it = title ?? byPart?.item ?? null;
  const more = byPart ? { words: byPart.words, ...(byPart.which ? { which: byPart.which } : { partial: true }) } : {};
  if (r.by === 'drop') more.yes = true; // a to-do given up: always shown for a yes (the owner, 2026-12-25, his answer 6)
  if (r.action === 'due' && setsDue(t, said, namedWords(ctx), ctx) === 'stated') more.stated = true; // the owner, 2026-12-26: shown for a yes
  if (r.action === 'change' && it) {
    const b = !!blocked(it.id), d = !!hasDue(it.id);
    if (!b && !d) return null;
    const as = b && d ? { action: 'change', tool: null, both: true } : b ? { action: 'move', tool: 'move_block' } : { action: 'due', tool: 'update_commitment' };
    return { ...as, title: it, ...more, changed: true };
  }
  if (r.action === 'change') return { action: 'change', tool: null, title: null, ...more };
  return { action: r.action, tool: r.tool, ...(r.by ? { by: r.by } : {}), ...(r.status ? { status: r.status } : {}), title: it, ...more, ...(r.action === 'app' ? appAsked(t) : {}), ...(r.action === 'priority' ? (({ urgent, important }) => ({ urgent, important }))(priorityAsked(t)) : {}), ...(r.action === 'open' ? { app: hisWords(said, fit(OPEN_FRAME, t)) } : {}), ...(r.action === 'read' ? { file: fileAsked(said, name) } : {}), ...(NOTE_ACTIONS.has(r.action) ? noteAsked(said, name) : {}), ...(TASK_ACTIONS.has(r.action) ? taskAsked(said, name) : {}) };
}
const POLITE = /^(?:(?:please|can you|could you|would you|will you|hey|ok|okay|oh|and)\s+)*$/;
const BEFORE_TIME = new Set(['at', 'on', 'by', 'this', 'for', 'around', 'about', 'due']);
/** A reminder code can make alone: "remind me" (only polite words before it), a time code places, and a text: what
 *  is left once the time words, the word before each ("at", "on"), "remind me to" and a closing "please" or "thanks" are taken out, in his
 *  own words and capitals. → { text, due: { ms, dayOnly } } or null (the request then goes to the model). */
export function reminderByCode(said, { items = [], now = Date.now(), dayStart = 540, dayEnd = 1080, name = '' } = {}) {
  const d = decideAction(said, { items, now, dayStart, dayEnd, name });
  if (d?.action !== 'remind') return null;
  const p = placeTimes('remind', said, { now, dayStart, dayEnd });
  if (!p.places?.due || p.places.due.dayOnly) return null;
  const words = withoutTimes(said, { now, dayStart, dayEnd });
  if (words == null) return null;
  const m = /^(.*?)\b(?:remind me|give me a (?:nudge|shout)|nudge me|(?:don['’‘`]?t|do not) let me forget)\s+to\s+(.+)$/i.exec(words.replace(/(?:[\s,]+(?:please|thanks|thank you|cheers))+$/i, '')); // E2: his other wording for a reminder
  if (!m || !POLITE.test(nameAside(normal(m[1]) ? `${normal(m[1])} ` : '', name))) return null;
  const text = m[2].replace(/[\s,]+$/, '').trim();
  if (!text || readTimes(text, { now, dayStart, dayEnd }).times.length) return null;
  return { text, due: p.places.due };
}
/** Round 2, item 6: a new to-do code can make alone: "add a to-do / new task / to-do: <text>" (DECIDED's todo row: the
 *  whole sentence, one request), the due time code places from his words or none, and the text: what is left once the
 *  time words, the word before each ("by", "due", "on"), the frame's words and a closing "please" or "thanks" are taken
 *  out, in his own words, its first letter a capital. → { text, due: { ms, dayOnly } | null }, { ask } (a time code
 *  can't place, or which of two days: nothing is saved), or null (the request goes on to the model). */
export function todoByCode(said, { items = [], now = Date.now(), dayStart = 540, dayEnd = 1080, name = '' } = {}) {
  const d = decideAction(said, { items, now, dayStart, dayEnd, name });
  if (d?.action !== 'todo') return null;
  const p = placeTimes('todo', said, { now, dayStart, dayEnd });
  if (p.ask) return { ask: p.ask };
  const words = withoutTimes(said, { now, dayStart, dayEnd });
  if (words == null) return null;
  const plain = words.replace(/(?:[\s,]+(?:please|thanks|thank you|cheers))+$/i, '');
  // Round 4, E2: "put <text> on my list" and the like (LIST_FRAME): the text is what stands between the verb and the list
  const onList = /^(.*?)\b(?:put|add|stick|pop|chuck|throw|pencil)\s+(.+?)\s+(?:on|onto|in|into|to)\s+(?:my|the)\s+(?:to[- ]?do\s|todo\s|task\s)?(?:list|lists|to[- ]?dos|todos|tasks)\s*[.!]?$/i.exec(plain);
  const m = onList ?? /^(.*?)\b(?:(?:add|new|make|create|put down)(?: a| an| another)? (?:to[- ]?do|todo|task)|to[- ]?do|todo|task)(?:\s+(?:called|for|to|that says|saying))?\s*[:,-]?\s+(.+)$/i.exec(plain);
  if (!m || !POLITE.test(nameAside(normal(m[1]) ? `${normal(m[1])} ` : '', name))) return null;
  const text = m[2].replace(/^[\s:,-]+|[\s,;:-]+$/g, '').trim();
  if (!text || readTimes(text, { now, dayStart, dayEnd }).times.length || /\b(?:and then|then|also|after that)\b/i.test(text)) return null;
  // Round 4, E6c (BROKEN 31, the owner, 2026-12-13): "Put it on the list." with nothing mentioned says nothing about
  // what goes on it. Code asks instead of saving a to-do called "it". (A to-do just mentioned is put in its place
  // before this, by mentioned.mjs, so a bare word here really is nothing.)
  if (BARE_WORD.test(normal(text))) return { ask: NOTHING_NAMED };
  return { text: noThe(text.charAt(0).toUpperCase() + text.slice(1)), due: p.places?.due ?? null };
}
/** BROKEN M18 (replies step 3): a title without its leading "the" ("The ethics form" is "Ethics form"). */
const noThe = (t) => { const x = t.replace(/^the\s+(?=\S)/i, ''); return x === t ? t : x.charAt(0).toUpperCase() + x.slice(1); };
/** BROKEN M18: the words of a to-do or reminder the model gave, as they are saved: without the date words that are in his
 *  sentence too, which code has read as its due time (due: whether it has one), and a to-do's without a leading "the".
 *  Nothing to take out, or nothing left: as given. */
export function givenTitle(text, said, { due = false, kind = 'commitment', now = Date.now(), dayStart = 540, dayEnd = 1080 } = {}) {
  const o = { now, dayStart, dayEnd }, t = String(text ?? '').trim();
  let out = t;
  if (due) {
    const own = readTimes(t, o).times, his = readTimes(said, o).times;
    const cut = own.length && own.every((x) => his.some((h) => h.kind === x.kind && h.text === x.text)) ? withoutTimes(t, o)?.replace(/[\s,]+(?:due|by|on|at|for|before)$/i, '').trim() : '';
    if (cut) out = cut;
  }
  if (kind === 'reminder') return out;
  if (out !== t) out = out.charAt(0).toUpperCase() + out.slice(1);
  return noThe(out);
}
/** The owner, 2026-12-22 (follow-up 1) and 2026-12-23 (item 5): the one open to-do whose title is these words ("the",
 *  "my", "a" or "an" in front aside), or null (none, or more than one). items: [{ id, title }]. */
export function sameNamed(text, items = []) {
  const key = (x) => normal(x).replace(/^(?:the|my|a|an)\s+/, '');
  if (!key(text)) return null;
  const hit = items.filter((i) => i?.title && key(i.title) === key(text));
  return hit.length === 1 ? hit[0] : null;
}
/** Item 5: what he hears when the model makes a to-do already on the list and there is nothing to change. */
export const alreadyLine = (title, priv = false) => `${priv ? 'That to-do' : quoted(title)} is already on your list. ${NOT_SAVED_LINE}`;
const NOT_SAVED_LINE = 'Nothing was changed.';
/** BROKEN M13 (the owner, 2026-12-22): code's own reading of a change the model claimed and didn't make, to show him
 *  for a yes (never saved without one): "I need to <text> [by <day>], put it on my list" and the like, read as the
 *  new to-do code would make of "Add a to-do: <text> [by <day>]". → { tool, args, action, due } or null. */
export function readingForYes(said, { items = [], now = Date.now(), dayStart = 540, dayEnd = 1080, name = '' } = {}) {
  const s = String(said ?? '').replace(name ? new RegExp(`^\\s*(?:please\\s+)?${String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[,\\s]+`, 'i') : /^$/, '');
  // The owner, 2026-12-22 (follow-up 1): a to-do of the same name already on the list is offered its due date, never
  // made again; with no day in his words there is nothing to offer. → the reading, null, or undefined (no such to-do).
  const existing = (text, due) => {
    const hit = sameNamed(text, items);
    if (!hit) return undefined;
    return due ? { tool: 'update_commitment', args: { todo: hit.title }, action: 'due', due } : null;
  };
  const m = /^\s*(?:i (?:need|have|want|ought) to|i've got to|i have got to|i must|i should|i gotta)\s+(.+?)[,;]?\s+(?:so\s+|and\s+|please\s+)*(?:put|add|stick|pop|pencil)\s+(?:it|that|this)\s+(?:on|onto|in|into|to)\s+(?:my|the)\s+(?:to[- ]?do\s+|task\s+)?(?:list|to[- ]?dos|todos|tasks)(?:,?\s+please)?\s*[.!]?\s*$/i.exec(s);
  if (m) {
    if (BARE_WORD.test(normal(m[1]))) return null;
    const t = todoByCode(`Add a to-do: ${m[1].trim()}.`, { items, now, dayStart, dayEnd });
    if (!t || t.ask || !t.text) return null;
    const ex = existing(t.text, t.due);
    if (ex !== undefined) return ex;
    return { tool: 'remember_commitment', args: { text: t.text }, action: 'todo', due: t.due ?? null };
  }
  // "Put <a to-do already there> on my list [for <day>]": only that to-do's due date is offered.
  const words = withoutTimes(s, { now, dayStart, dayEnd });
  const l = words == null ? null : /^(.*?)\b(?:put|add|stick|pop|chuck|throw|pencil)\s+(.+?)\s+(?:on|onto|in|into|to)\s+(?:my|the)\s+(?:to[- ]?do\s|todo\s|task\s)?(?:list|lists|to[- ]?dos|todos|tasks)\s*[.!]?$/i.exec(words.replace(/(?:[\s,]+(?:please|thanks|thank you|cheers))+$/i, ''));
  if (!l || !POLITE.test(nameAside(normal(l[1]) ? `${normal(l[1])} ` : '', name))) return null;
  const p = placeTimes('todo', s, { now, dayStart, dayEnd });
  return existing(l[2], p.ask ? null : p.places?.due ?? null) ?? null;
}
/** His sentence, in his own words and capitals, without the words of the times code read and the word before each
 *  ("at", "on", "by", "due"); punctuation at its ends aside. → the words, or null when they can't be lined up. */
function withoutTimes(said, { now, dayStart, dayEnd }) {
  const r = readTimes(said, { now, dayStart, dayEnd });
  // His own tokens, each with the indices of the words normal() makes of it.
  const tokens = written(said).split(/\s+/).filter(Boolean), of = [];
  let k = 0;
  for (const tok of tokens) { const n = normal(tok.replace(/^(today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)['’]s$/i, '$1')).split(' ').filter(Boolean).length; of.push([...Array(n).keys()].map((x) => x + k)); k += n; }
  if (k !== r.words.length) return null;
  const drop = new Set(r.used);
  for (const j of r.used) if (!r.used.has(j - 1) && BEFORE_TIME.has(r.words[j - 1])) drop.add(j - 1);
  const keep = tokens.filter((_, i) => of[i].length > 0 && of[i].every((j) => !drop.has(j)));
  return keep.join(' ').replace(/[\s,;:.!?]+$/, '').replace(/^[\s,]+/, '');
}

// ---- the question that shows a change the model chose, before anything is saved
const dayWords = (date, now) => { const d = dayFrom(date, now); return d ? whenLine(d.getTime(), true, now) : String(date ?? ''); };
const lengthWords = (m) => (m % 60 === 0 ? `${m / 60} hour${m === 60 ? '' : 's'}` : m > 60 ? `${Math.floor(m / 60)} hour${m < 120 ? '' : 's'} ${m % 60} minutes` : `${m} minutes`);
const whenOf = (due, now) => { const ms = typeof due === 'number' ? due : dueMs(due); return ms == null ? '' : whenLine(ms, /^\d{4}-\d{2}-\d{2}$/.test(String(due)), now); };
const dueMs = (due) => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(due ?? '')); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)).getTime() : null; };
/** What would be saved, said back by code from the real tool's arguments, as a question for a yes: the to-do's
 *  title, the action and the times as code read them. tool: the real tool; args: its arguments; title: the to-do's
 *  title (for a call by id). → the question. */
export function changeQuestion({ tool, args = {}, title = '', now = Date.now(), private: priv = false, exists = false }) { // exists: a note by that title is there, and he asked for a new one (BROKEN M17)
  const idLike = (v) => /^[\w-]+$/.test(String(v ?? '')) && /\d/.test(String(v)); // BROKEN M11: a to-do's id is never said
  const given = title || args.title || args.text || (idLike(args.todo) ? '' : args.todo) || '';
  const said = (t) => quoted(String(t ?? '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '')); // his words, without their full stop
  const name = priv ? 'a private to-do' : given ? said(given) : 'the to-do';
  const plain = (t) => String(t ?? '').trim().replace(/[.!?]+$/, '');
  const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const dated = (d) => /\d [A-Z][a-z]+$/.test(d); // the owner, 2026-12-02: after a date, the time follows a comma ("Friday 4 December, 09:00")
  const at = (a) => { const d = a.date ? dayWords(a.date, now).replace(/^on /, '') : ''; return !a.start ? d : !d ? a.start : `${d}${dated(d) ? ',' : ' at'} ${a.start}`; };
  switch (tool) {
    case 'remember_commitment': {
      const when = args.due ? whenOf(args.due, now) : '';
      return args.kind === 'reminder' && when && !/^\d{4}-\d{2}-\d{2}$/.test(args.due) ? `Remind you to ${String(args.text).replace(/[.!]+$/, '')} ${when}?` : `Add the to-do ${said(args.text)}${when ? `, due ${when}` : ''}?`;
    }
    case 'update_commitment': return args.status ? `Mark ${name} as ${args.status}?` : args.due ? `Make ${name} due ${whenOf(args.due, now)}?` : `Change ${name}?`;
    case 'schedule_block': {
      const day = args.date ? dayWords(args.date, now) : 'today';
      const t = dated(day) ? ',' : ' at';
      const span = args.end ? ` from ${args.start} to ${args.end}` : args.minutes ? `${t} ${args.start} for ${lengthWords(args.minutes)}` : args.start ? `${t} ${args.start}` : '';
      return `Book ${name} ${day}${span}?`;
    }
    case 'move_block': {
      const to = at(args), more = [args.end ? `until ${args.end}` : '', args.minutes ? `for ${lengthWords(args.minutes)}` : ''].filter(Boolean).join(' ');
      return `Move the block for ${name}${to ? ` to ${to}` : ''}${more ? ` ${more}` : ''}?`;
    }
    case 'unschedule_block': return `Take the block for ${name} off the calendar?`;
    case 'write_note': { const c = String(args.content ?? '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, ''); return `${exists ? `There is already a note called ${quoted(args.title ?? '')}. Add to it` : `${args.append ? 'Add to' : 'Save'} the note ${quoted(args.title ?? '')}`}: "${c.length > 140 ? `${c.slice(0, 139)}…` : c}"?`; }
    case 'open': return plain(args.target) ? `Open ${plain(args.target)}?` : 'Open that?';
    // BROKEN M11 (the owner, 2026-12-22): a worded question for every tool, never "Run <tool>?".
    case 'link_note': return `Link ${args.title ? `the note ${said(args.title)}` : 'the note'} to ${priv ? name : title ? said(title) : 'the to-do'}?`;
    case 'edit_note': {
      const note = args.title ? ` the note ${said(args.title)}` : ' a note', ch = Array.isArray(args.changes) ? args.changes : [];
      if (ch.length === 1) return `Change ${said(ch[0].find)} to ${said(ch[0].replace)} in${note}?`;
      if (ch.length > 1) return `Make ${count(ch.length, 'change')} to${note}?`;
      return `Rewrite${note}?`;
    }
    case 'undo_note_edit': return `Undo the last change to ${args.title ? `the note ${said(args.title)}` : 'a note'}?`;
    case 'change_task': {
      if (args.tag && args.off) return `Take the tag ${plain(args.tag)} off ${name}?`;
      if (args.tag) return `Tag ${name} ${plain(args.tag)}?`;
      if (args.project) return `Put ${name} in the project ${plain(args.project)}?`;
      return `Change ${name} in Super Productivity?`;
    }
    case 'add_to_project': return `Add the to-do ${said(args.text)}${args.project ? ` to the project ${plain(args.project)}` : ''}?`;
    case 'set_priority': {
      const parts = [args.urgent === true ? 'urgent' : args.urgent === false ? 'not urgent' : '', args.important === true ? 'important' : args.important === false ? 'not important' : ''].filter(Boolean);
      return parts.length ? `Mark ${name} as ${parts.join(' and ')}?` : `Change how urgent and important ${name} is?`;
    }
    case 'sort_tasks': { const n = Array.isArray(args.proposals) ? args.proposals.length : 0; return n ? `Sort ${count(n, 'to-do')} into the matrix?` : 'Sort the to-dos into the matrix?'; }
    case 'plan_day': { const n = Array.isArray(args.items) ? args.items.length : 0; const day = args.date ? dayWords(args.date, now) : 'today'; return `Plan ${n ? count(n, 'to-do') : 'the to-dos'} ${day}?`; }
    case 'sync_todos': return 'Sync the to-do list with Super Productivity now?';
    case 'forget_fact': return 'Forget that?';
    case 'write_file': { const f = String(args.path ?? '').split('/').filter(Boolean).pop(); return f ? `Write the file ${said(f)}?` : 'Write that file?'; }
    case 'run_command': return args.command ? `Start the command ${said(args.command)} in your home folder?` : 'Start a command in your home folder?';
    case 'act_in_app': { const n = Array.isArray(args.steps) ? args.steps.length : 0; return `Do ${n ? count(n, 'step') : 'that'} in ${plain(args.target) || 'the app'}?`; }
    case 'ask_pi': return `${args.mode === 'edit' ? 'Have pi change files' : 'Ask pi'}${args.prompt ? `: ${said(args.prompt)}` : ''}?`;
    case 'stop_pi': return 'Stop pi?';
    case 'switch_project': return args.name ? `Switch pi to the project ${said(args.name)}?` : 'Switch pi to another project?';
    case 'draw': return 'Draw on the screen?';
    case 'plan_steps': return 'Show the steps?';
    case 'list_commitments': return 'Look at the to-do list?';
    case 'show_list': return 'Show the to-do list?';
    case 'show_day': return `Look at the calendar ${args.date ? dayWords(args.date, now) : 'today'}?`;
    case 'search_notes': return args.query ? `Search your notes for ${said(args.query)}?` : 'Search your notes?';
    case 'read_note': return args.title ? `Read the note ${said(args.title)}?` : 'Read the note?';
    case 'read_daily': return 'Read today\'s note?';
    case 'notes_for': return `Find the notes for ${priv ? name : title ? said(title) : 'the to-do'}?`;
    case 'read_file': { const f = String(args.path ?? args.file ?? '').split('/').filter(Boolean).pop(); return f ? `Read the file ${said(f)}?` : 'Read the file?'; }
    case 'find_files': return args.name ? `Look for the file ${said(args.name)}?` : 'Look for the file?';
    case 'list_files': return args.dir ? `List the files in ${said(args.dir)}?` : 'List your files?';
    case 'search_files': return args.text ? `Search your files for ${said(args.text)}?` : 'Search your files?';
    case 'read_app': return 'Read Super Productivity?';
    case 'list_windows': return 'Look at the open windows?';
    case 'read_window': return `Read ${plain(args.target) ? `the window of ${plain(args.target)}` : 'the window'}?`;
    case 'take_screenshot': return 'Take a screenshot?';
    case 'see_photo': return args.query ? `Look up a photo of ${said(args.query)}?` : 'Look at the photo?';
    case 'open_mission_control': return 'Open Mission Control?';
    case 'close_mission_control': return 'Close Mission Control?';
    case 'give_briefing': return 'Give the briefing now?';
    case 'item_dealt_with': return 'Mark that as dealt with?';
    case 'review_day': return 'Review the day now?';
    case 'self_check': return 'Check that everything works?';
    case 'show_pending': case 'whats_waiting': return 'Say what is waiting?';
    case 'stand_down': return 'Stand down?';
    case 'what_carried_over': return 'Say what carried over from yesterday?';
    case 'what_left': return 'Say what left the Mac today?';
    default: return 'Go ahead with that?';
  }
}
export const NOT_SAVED = 'Nothing was changed.';

export const ONE_AT_A_TIME = 'One change at a time, please. Nothing was changed: say the first one again.';
/** One change per request: → the line asking for one at a time, when the calls change more than one thing. */
export const oneChange = (names, changes = WRITE_TOOLS) => (names.filter((n) => changes.has(n)).length > 1 ? ONE_AT_A_TIME : '');

/** The checks for one request. said: what he said.
 *  turn(names) → the line asking for one change at a time, or '' (a model turn's calls, before any runs);
 *  place(name, args, { title }) → { action, places } or { ask }: his times placed for that call's action;
 *  result(name, { ok, text, say }) → the code-worded line for him after a change, or '';
 *  finish(reply) → { reply, by: 'model' | 'replaced', replaced, changeClaimed (replaced: whether it claimed a change), kinds }: the lines after changes first; a reply with a
 *    claim nothing confirmed is replaced, and with no tool called (result() or called() never), one that promises an
 *    action; with no change asked (asksLocalChange), only a claim of a change made now, or promised (claimedNow). A
 *    claim only the app can make is replaced by its own line (appClaims; kinds).
 *  decided: the action code decided from his words (items: the open to-dos, for a title in his sentence). */
export function createRequestCheck({ said, now = Date.now(), hours = { dayStart: 540, dayEnd: 1080 }, actionOf = ACTION_OF, changes = WRITE_TOOLS, items = [], name = '', blocked = () => false, hasDue = () => false, apps = [] }) {
  const confirmed = new Set(), lines = [];
  let changed = 0, called = 0, changeCalled = false;
  const changeAsked = asksLocalChange(said, items.map((i) => i.title));
  const decided = decideAction(said, { items, now, ...hours, name, blocked, hasDue, apps });
  return {
    /** The action code decided from his words (decideAction), or null: the model's choice is shown for a yes. */
    decided,
    changeAsked,
    get lines() { return [...lines]; },
    /** Whether a change tool was called in the request (it may have been refused or not run). */
    get changeCalled() { return changeCalled; },
    changes: (name) => changes.has(name),
    turn: (names) => (changed && names.some((n) => changes.has(n)) ? ONE_AT_A_TIME : oneChange(names, changes)),
    place(name, args, { title = '', words = said } = {}) { // words: his sentence, or it completed by code (a bare number read)
      const action = actionOf(name, args, words), p = placeTimes(action, words, { now, ...hours, title });
      return p.ask ? { action, ask: p.ask, ...(p.bare ? { bare: p.bare } : {}) } : { action, places: p.places };
    },
    result(name, res) {
      called++;
      if (changes.has(name)) changeCalled = true;
      if (!res?.ok) return '';
      confirmed.add(name);
      if (!changes.has(name)) return '';
      changed++;
      const line = String(res.say || res.text || '');
      lines.push(line);
      return line;
    },
    called: () => { called++; },
    finish(reply) {
      const app = appClaims(String(reply ?? '').trim(), { changeAsked, said }), rest = app.rest;
      // BROKEN M31: what a note, a file, the list or the calendar says is no claim; after a read, with no change asked,
      // only the butler's own action is one.
      const readRan = [...confirmed].some((n) => READ_TOOLS.has(n));
      const claims = [...new Set(changeAsked ? [...unconfirmed(rest, confirmed), ...(called ? [] : promised(rest)), ...notedClaims(rest, confirmed)] : claimedNow(rest, confirmed, { called, said, states: !changeCalled }))].filter((x) => stillClaims(x, { readRan, changeAsked }));
      // The owner, 2026-12-23 (item 2): a change asked and no tool ran: the reply passes only as a question back, an
      // offer or a can't; anything else is replaced (code's reading for a yes first, lite.mjs).
      const turned = changeAsked && !called && !claims.length && !asksBackOrCant(rest);
      if (turned) claims.push(rest || '(nothing)');
      if (!changeAsked && forbidsChange(said)) for (const x of rest.split(/(?<=[.!?])\s+|\n+/)) if (promisesRule(x) && !claims.includes(x.trim())) claims.push(x.trim()); // BROKEN M34
      if (claims.length) {
        const kindLines = app.kinds.map((k) => CLAIM_LINES[k]), claimed = (x) => claimsChange(x, items.map((i) => i.title)); // BROKEN M64
        let words;
        if (changeAsked) words = [...lines, lines.length ? NOTHING_CHANGED : CLAIM_CHANGE, ...kindLines];
        else if (forbidsChange(said)) words = [...lines, !forbidsOnce(said, LOCAL_CHANGE_ASK) ? CLAIM_RULE : !changed && claims.some((x) => !promisesRule(x) && claimed(x)) ? CLAIM_CHANGE : CLAIM_REMARK, ...kindLines];
        else if (asksQuestion(said) && !(!changed && politeAsk(said) && claims.some(claimed))) words = [...lines, CLAIM_QUESTION, ...kindLines];
        else if (claims.some((x) => saysGivenUp(x, said))) words = [...lines, CLAIM_CHANGE, ...kindLines]; // BROKEN M32: "Okay." would sound like a yes
        else { const told = !changed && claims.some(claimed), kept = app.text.split(/(?<=[.!?])\s+|\n+/).filter((x) => x.trim() && !claims.includes(x.trim()) && !(told && onlyCourtesy(x))).join(' ').trim(); words = [...lines, kept, told ? CLAIM_CHANGE : kept || lines.length ? '' : CLAIM_REMARK]; }
        return { reply: words.filter(Boolean).join(' '), by: 'replaced', replaced: claims.length + app.kinds.length, changeClaimed: true, ...(turned ? { turned: true } : {}), ...(app.kinds.length ? { kinds: app.kinds } : {}) };
      }
      return { reply: [...lines, app.text].filter(Boolean).join(' '), by: app.kinds.length ? 'replaced' : 'model', replaced: app.kinds.length, ...(app.kinds.length ? { changeClaimed: false, kinds: app.kinds } : {}) };
    },
  };
}
