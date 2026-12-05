// Local-only build, the owner's second queue, item 3 (2026-11-30): memory, the plan of queue item 6 with his answers.
// Pure rules, decided by code, for what is remembered about the owner (facts) and the handover's open items:
//   - names: "the owner" on disk instead of the Mac account's name, the persona's name instead of "the companion"
//     (backstop), and "the owner" shown with his form of address ("Sir prefers short replies.", shown);
//   - a fact tied to a date (dateTie) or to an open to-do (todoTie) ends when the date passes or the to-do is done;
//   - a new fact replaces the one it corrects (corrects), look-alikes are only listed (lookAlike);
//   - nothing about testing Jarvis or the app is kept (aboutTesting);
//   - the model's forget_fact sets a fact aside at once only when the owner's own words say forget (saysForget),
//     otherwise after his yes (createForget);
//   - the old facts listed for keep or forget in Mission Control (oldFacts).
// Nothing here reads or writes a file, and nothing goes to a model.
import { dayWords } from './when.mjs';

export const OWNER = 'the owner';
/** Why a fact was set aside (retired): never sent to a model again, never deleted by code, listed for keep or forget. */
export const WHY = ['ended', 'replaced', 'testing', 'old', 'forget'];
export const STALE_DAYS = 60; // a lasting fact saved this long ago and not sent for as long is listed
export const KEEP_DAYS = 90; // Keep on a lasting fact: not listed again for this long
export const LIST_AGAIN_DAYS = 30; // the list shows again this long after it was gone through (or on the 1st)
export const STATE_WORDS = ['due', 'submitted', 'sent', 'done', 'finished', 'cancelled', 'canceled', 'postponed', 'moved', 'booked', 'confirmed', 'deadline'];
export const TEST_WORDS = ['test', 'tests', 'testing', 'tested', 'trial', 'try out', 'trying out', 'tried out', 'debug', 'debugging', 'bug'];
// The owner's own words that set a fact aside without a question (forget_fact). Not after a "not" (or the like) in the
// three words before, and not in a question.
export const FORGET_WORDS = ['forget it', 'forget that', 'forget this', 'forget about it', 'forget about that', 'forget what i said', 'forget i said', 'stop remembering', 'dont remember that', 'delete that', 'delete it', 'remove that', 'remove it', 'thats wrong', 'thats not true', 'thats not right', 'not true anymore', 'no longer true', 'isnt true anymore'];
const NEGATIONS = new Set(['not', 'dont', 'never', 'didnt', 'wont', 'cant', 'shouldnt', 'mustnt', 'doesnt']);

const DAY = 864e5;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
const monthOf = (m) => MONTHS.findIndex((x) => x.slice(0, 3) === m.slice(0, 3));
const startOfDay = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const atStart = (s, i) => i === 0 || /[.!?]\s+$/.test(s.slice(0, i));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plainWords = (t) => String(t ?? '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z]+/g, ' ').trim();

// ---- names

/**
 * The names on disk: each of `names` (the Mac account's, the ownerName setting; whole words, as written, and only
 * those that start with a capital) → "the owner"; "the companion", "the assistant", "his/her/their (desktop)
 * companion" → `self`, the persona's name. A name inside a longer proper name ("Microsoft Office", "Office 365") is
 * left alone.
 */
export function backstop(text, { names = [], self = 'Jarvis' } = {}) {
  let out = String(text ?? '');
  for (const n of [...new Set(names.map((x) => String(x ?? '').trim()))].filter((x) => x.length >= 2 && /^\p{Lu}/u.test(x))) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${esc(n)}(['’]s)?(?![\\p{L}\\p{N}])`, 'gu');
    out = out.replace(re, (m, s, i, all) => {
      const before = all.slice(0, i), after = all.slice(i + m.length);
      const prev = /(\S+)\s+$/u.exec(before)?.[1];
      if (prev && /^\p{Lu}/u.test(prev) && !/[.!?:]$/.test(prev) && prev !== 'The') return m;
      if (/^\s*\d/.test(after)) return m;
      return `${atStart(all, i) ? 'The owner' : OWNER}${s ? "'s" : ''}`;
    });
  }
  const who = String(self ?? '').trim() || 'Jarvis';
  return out.replace(/\b(?:the|his|her|their)(?: desktop)? companion\b|\bthe assistant\b/gi, who);
}

/** A text from disk as shown to the owner: "the owner" → his form of address ("sir"), capitalised at a sentence's
 *  start, "the owner's" → "sir's". With no form of address, as it is. */
export function shown(text, address) {
  const a = String(address ?? '').trim(), s = String(text ?? '');
  if (!a) return s;
  return s.replace(/\bthe owner(['’]s)?\b/gi, (m, p, i, all) => `${atStart(all, i) ? cap(a) : a}${p ? "'s" : ''}`);
}

// ---- dates (K1)

const NOT_TIED = /\b(?:born|birthday|birthdays|anniversary|since|founded|every|each|weekly|daily|monthly|yearly|annually)\b|\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days\b/i;

/** The dates in a text, as local midnights, counted from the day it was saved (savedAt) for "tomorrow", a weekday
 *  and the like. A date without a year is this year's, or next year's when this year's is over a month gone. */
export function datesIn(text, savedAt) {
  const t = String(text ?? ''), day = startOfDay(savedAt), year = new Date(day).getFullYear(), out = [];
  const ymd = (y, m, d) => { const x = new Date(y, m, d); return x.getMonth() === m && x.getDate() === d ? x.getTime() : null; };
  const noYear = (m, d) => { const a = ymd(year, m, d); if (a === null) return null; return a < addDays(day, -31) ? ymd(year + 1, m, d) : a; };
  const push = (ms) => { if (ms !== null && Number.isFinite(ms)) out.push(ms); };
  for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) push(ymd(+m[1], +m[2] - 1, +m[3]));
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MON}(?![a-z])(?:,? (\\d{4})\\b)?`, 'g'))) push(m[3] ? ymd(+m[3], monthOf(m[2]), +m[1]) : noYear(monthOf(m[2]), +m[1]));
  for (const m of t.matchAll(new RegExp(`\\b${MON} (\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:,? (\\d{4})\\b)?`, 'g'))) push(m[3] ? ymd(+m[3], monthOf(m[1]), +m[2]) : noYear(monthOf(m[1]), +m[2]));
  const wd = new Date(day).getDay();
  for (const m of t.matchAll(/\b(?:(next) )?(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b(?!s)/g)) {
    const diff = (WEEKDAYS.indexOf(m[2]) - wd + 7) % 7;
    push(addDays(day, m[1] ? diff + 7 : diff));
  }
  for (const m of t.matchAll(/\b(today|tonight|tomorrow|this week|next week)\b/gi)) {
    const w = m[1].toLowerCase(), sunday = (7 - wd) % 7;
    push(addDays(day, w === 'tomorrow' ? 1 : w === 'this week' ? sunday : w === 'next week' ? sunday + 7 : 0));
  }
  return out;
}
// the owner, 2026-12-02: one wording for dates, "Tuesday 8 December" (when.mjs dayWords)

/** A fact tied to a date: { until, date } (until: the end of the day after its latest date, when it ends; date: that
 *  date in words), or null. Not tied: no date, only dates before the day it was saved (history), a birthday, an
 *  anniversary, "since", "founded", anything repeating, a month or a year alone. */
export function dateTie(text, savedAt) {
  if (NOT_TIED.test(String(text ?? ''))) return null;
  const day = startOfDay(savedAt), ahead = datesIn(text, savedAt).filter((d) => d >= day);
  if (!ahead.length) return null;
  const last = Math.max(...ahead);
  return { until: addDays(last, 2), date: dayWords(last) };
}

// ---- words (K2, K3)

const STOP = new Set('the a an and or but to of in on at for with by from is are was were be been being it its this that these those my me i you your he him his she her they them their our we us what how when where why can do does did just like about have has had will would should could shall may might must not no yes so if then than as into onto over under up down out also very still now owner owners sir st nd rd th'.split(' '));
const DATE_WORDS = new Set([...MONTHS, ...WEEKDAYS].flatMap((x) => [x.toLowerCase(), x.slice(0, 3).toLowerCase()]).concat(['sept', 'tues', 'thur', 'thurs', 'today', 'tonight', 'tomorrow', 'week', 'next']));
/** A text's content words: lower case, without small words, dates, numbers and "the owner". */
export function contentWords(text) {
  const all = String(text ?? '').toLowerCase().replace(/['’]s\b/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(all.filter((w) => w.length >= 2 && !STOP.has(w) && !DATE_WORDS.has(w) && !/^\d+(?:st|nd|rd|th)?$/.test(w)));
}
const shared = (a, b) => [...a].filter((w) => b.has(w)).length;

/** A fact tied to a to-do: the id of the open to-do whose title shares at least 2 content words with it, and at least
 *  60 % of the title's; the closest when more than one does. todos: [{ id, text }]. */
export function todoTie(text, todos = []) {
  const f = contentWords(text);
  let best = null, score = 0;
  for (const t of todos) {
    const w = contentWords(t?.text), n = shared(f, w);
    if (n >= 2 && n >= 0.6 * w.size && n / w.size > score) { best = t.id; score = n / w.size; }
  }
  return best;
}

// ---- a date he gave, kept by code (the owner, 2026-12-02, after the end-to-end pass)

/** His own messages in a conversation, as the memory pass read them: [{ text, at }] (at: when he said it, from the
 *  stamp code puts on each message; else null). Notes the app added (a line starting "(") and the live state are left
 *  out, and so are the app's own requests ("(System, …"). */
export function saidFrom(messages = []) {
  const out = [];
  for (const m of messages) {
    if (m?.role !== 'user') continue;
    const raw = typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.filter((p) => p?.type === 'text').map((p) => p.text).join('\n') : '';
    let t = String(raw).replace(/<live-state>[\s\S]*?<\/live-state>/g, '').trim();
    const stamp = /^\[([^\]\n]{6,80})\]\s*/.exec(t);
    let at = null;
    if (stamp) { t = t.slice(stamp[0].length); at = stampTime(stamp[1]); }
    t = t.split('\n').filter((l) => !/^\s*\(/.test(l)).join('\n').trim();
    if (t) out.push({ text: t, at });
  }
  return out;
}
/** When a message's stamp says it was sent: "Wednesday 2 December 2026, 19:20:00 Europe/Lisbon", or the locale's older
 *  form ("Wed, Dec 2, 2026, 7:20:00 PM Europe/Lisbon"). → ms, or null. */
function stampTime(s) {
  const t = String(s).replace(/\s+\S*\/\S*$/, '').trim(); // the time zone's name
  const m = /^[A-Za-z]+ (\d{1,2}) ([A-Za-z]+) (\d{4}), (\d{1,2}):(\d{2})/.exec(t);
  if (m && monthOf(m[2]) >= 0) return new Date(+m[3], monthOf(m[2]), +m[1], +m[4], +m[5]).getTime();
  const ms = Date.parse(t);
  return Number.isFinite(ms) ? ms : null;
}
const PAST_SAID = /\b(?:was|were|had|did|went|gave|yesterday|last|ago)\b/i; // a clause about what is past: its weekday is not one ahead
const stem = (set) => new Set([...set].map((w) => w.replace(/(?<=[a-z]{3})s$/, '')));
const CAP = (t) => t.replace(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|january|february|march|april|june|july|august|september|october|november|december)\b/gi, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
/** The days a clause of his names ahead of when he said it: one, or for "next Tuesday" the two it can be (the coming
 *  one and the one after, as the calendar asks), or none. */
function daysSaid(clause, at) {
  const c = CAP(clause), day = startOfDay(at);
  const next = /\bnext (Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/.exec(c);
  if (next) { const d = addDays(day, (WEEKDAYS.indexOf(next[1]) - new Date(day).getDay() + 7) % 7 || 7); return [d, addDays(d, 7)]; }
  const ds = [...new Set(datesIn(c, at))].filter((d) => d >= day);
  return ds.length === 1 ? ds : [];
}
/** A fact the memory pass kept without the date he gave gets it back, worked out by code from his own words (said:
 *  saidFrom): a clause of his with one day ahead of when he said it, sharing at least two content words with the fact,
 *  gives ", on Tuesday 8 December" ("next Tuesday": ", on Tuesday 8 December or Tuesday 15 December"). Left as it is: a
 *  fact that has a date already, a birthday or anything repeating, a clause in the past, none such clause, or two that
 *  give different days. */
export function withSaidDate(fact, said = []) {
  const f = String(fact ?? '').trim();
  if (!f || NOT_TIED.test(f) || datesIn(CAP(f), Date.now()).length) return f;
  const words = stem(contentWords(f));
  const found = new Map();
  for (const { text, at } of said) {
    if (!Number.isFinite(at)) continue;
    for (const clause of String(text).split(/[.;!?\n]+|,\s*(?:and|but|while)\s+|\s+(?:and|but)\s+(?=(?:the|my|our|i|we|it|its|her|his|their)\b)/i)) {
      if (!clause.trim() || NOT_TIED.test(clause) || PAST_SAID.test(clause) || shared(words, stem(contentWords(clause))) < 2) continue;
      const days = daysSaid(clause, at);
      if (days.length) found.set(days.join(','), days);
    }
  }
  if (found.size !== 1) return f;
  const [days] = found.values();
  return `${f.replace(/[.\s]+$/, '')}, on ${days.map((d) => dayWords(d)).join(' or ')}.`;
}

/** Two facts that look alike: they share at least half their content words (counted on both sides). */
export function lookAlike(a, b) {
  const x = contentWords(a), y = contentWords(b);
  return x.size + y.size > 0 && (2 * shared(x, y)) / (x.size + y.size) >= 0.5;
}
const hasState = (t) => STATE_WORDS.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(String(t ?? '')));
/** Whether a new fact corrects an older one: they look alike, and both are tied to a date or both hold a state word
 *  (due, submitted, cancelled, …). facts: { text, until }. */
export function corrects(fresh, old) {
  if (!lookAlike(fresh.text, old.text)) return false;
  return (Number.isFinite(fresh.until) && Number.isFinite(old.until)) || (hasState(fresh.text) && hasState(old.text));
}

// ---- testing (K4)

/** Whether a fact or a "Left open" line is about testing Jarvis or the app: it names one of Roamies' tools (a name
 *  with an underscore, `tools`), or it names Jarvis (`self`), Roamies, Mission Control, pi, the app, the assistant or
 *  the companion together with a word of TEST_WORDS. */
export function aboutTesting(text, { self = 'Jarvis', tools = [] } = {}) {
  const t = String(text ?? '');
  const named = new Set(tools.filter((n) => /_/.test(n)));
  for (const m of t.matchAll(/\b[a-z]+(?:_[a-z]+)+\b/g)) if (named.has(m[0])) return true;
  const who = [String(self ?? '').trim() || 'Jarvis', 'Roamies', 'Mission Control', 'the app', 'the assistant', 'the companion'].map(esc).join('|');
  const ours = new RegExp(`\\b(?:${who})\\b`, 'i').test(t) || /\bpi\b/.test(t);
  return ours && new RegExp(`\\b(?:${TEST_WORDS.map((w) => w.replace(' ', '\\s+')).join('|')})\\b`, 'i').test(t);
}

// ---- forgetting (K7)

/** Whether the owner's own words say to forget something (FORGET_WORDS). */
export function saysForget(text) {
  if (/\?\s*$/.test(String(text ?? '').trim())) return false;
  const w = plainWords(text).split(' ').filter(Boolean);
  for (const phrase of FORGET_WORDS) {
    const p = phrase.split(' ');
    for (let i = 0; i + p.length <= w.length; i++) {
      if (p.some((x, j) => w[i + j] !== x)) continue;
      if (!w.slice(Math.max(0, i - 3), i).some((x) => NEGATIONS.has(x))) return true;
    }
  }
  return false;
}

/**
 * The model's forget_fact, narrowed (in gateTools): the fact is set aside (retired, never deleted), at once when the
 * owner's own words in this request say forget, otherwise after his yes in a bubble. find(id) → the fact (not set
 * aside); retire(id, how); heard() → his words ('' for a request the app made); ask(opts) → the bubble's answer;
 * show(text) → as shown; userName for the result's words.
 */
export function createForget({ find, retire, heard = () => '', ask = async () => null, show = (t) => t, log = () => {}, userName = OWNER } = {}) {
  return async ({ id }) => {
    const f = find(String(id ?? '').trim());
    if (!f) throw new Error(`No fact with id ${id}.`);
    let how = 'words';
    if (!saysForget(heard())) {
      let a;
      try { a = await ask({ placeholder: `Forget "${show(f.text)}"?`, choices: ['Forget it', 'Keep it'] }); } catch (e) { if (e?.name !== 'Unanswered' || e.timedOut) throw e; log('fact_forget_asked', { answer: 'none' }); return `They gave no answer, so the fact stays. Don't ask about it again now.`; }
      log('fact_forget_asked', { answer: a ? 'yes' : 'no' });
      if (!a) return `${userName} said to keep it.`;
      how = 'yes';
    }
    await retire(f.id, how);
    log('fact_set_aside', { how });
    return `Forgot: ${f.text} (it is no longer given to you; ${userName} can delete it for good in Mission Control).`;
  };
}

// ---- the list of old facts (K6)

const startOfMonth = (ms) => { const d = new Date(ms); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** Why a fact set aside is on the list, in words. */
export function reason(f, all = [], address = '') {
  const r = f.retired ?? {};
  if (r.why === 'ended') return r.date ? `its date, ${r.date}, has passed` : 'its to-do is done or dropped';
  if (r.why === 'replaced') { const by = all.find((x) => x.id === r.by); return by ? `replaced by: ${shown(by.text, address)}` : 'replaced by a newer fact'; }
  if (r.why === 'testing') return 'about testing Jarvis or the app';
  if (r.why === 'old') return 'the oldest unused one when there were too many';
  if (r.why === 'forget') return 'set aside when you asked to forget it';
  return 'set aside';
}

/**
 * The monthly "Old facts: keep or forget?" list: the facts set aside, the lasting ones saved over STALE_DAYS ago and
 * not sent for as long, and look-alike pairs; a lasting one kept in the last KEEP_DAYS isn't listed. → { due, items:
 * [{ id, text, why }] }. due: there is something on it, and a month has begun, or LIST_AGAIN_DAYS have passed, since
 * it was last gone through (doneAt; never: at once).
 */
export function oldFacts(facts = [], { now = Date.now(), address = '', doneAt = null } = {}) {
  const items = new Map();
  const add = (f, why) => { const x = items.get(f.id); if (x) x.why = `${x.why}; ${why}`; else items.set(f.id, { id: f.id, text: shown(f.text, address), why }); };
  const kept = (f) => Number.isFinite(f.keptAt) && now - f.keptAt < KEEP_DAYS * DAY;
  const active = facts.filter((f) => !f.retired);
  for (const f of facts) if (f.retired) add(f, reason(f, facts, address));
  for (const f of active) {
    if (kept(f)) continue;
    const saved = f.createdAt ?? now, used = f.usedAt ?? saved;
    if (now - saved >= STALE_DAYS * DAY && now - used >= STALE_DAYS * DAY) add(f, `saved ${Math.floor((now - saved) / DAY)} days ago and not used for ${Math.floor((now - used) / DAY)} days`);
  }
  for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
    const a = active[i], b = active[j];
    if (!lookAlike(a.text, b.text)) continue;
    if (!kept(a)) add(a, `looks like: ${shown(b.text, address)}`);
    if (!kept(b)) add(b, `looks like: ${shown(a.text, address)}`);
  }
  const list = [...items.values()];
  const due = list.length > 0 && (!Number.isFinite(doneAt) || startOfMonth(now) > doneAt || now - doneAt >= LIST_AGAIN_DAYS * DAY);
  return { due, items: list };
}
