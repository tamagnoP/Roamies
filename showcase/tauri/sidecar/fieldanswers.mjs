// The owner, 2026-12-10 (item 2): a question about a to-do's own fields, answered by code on all three routes (lite.mjs
// codeRequest, which the local route, Venice's and Claude's codeDid all run): is it due (today, tomorrow, this week, on
// a day, by a day, at all, when), is it overdue, is it urgent or important, is it booked and when, is it done. The to-do
// is named whole in his words, or was put there by code from what was just mentioned (mentioned.mjs). Two or more ("are
// both due this week?"): each answered, in one line. The whole sentence must be such a question (a few small words
// aside), and every to-do in it must have the field held by code; otherwise null, and the request goes on as before (to
// the model). Pure: the caller gives the to-dos and their fields.
import { whenLine } from './checks.mjs';
import { dayFrom } from './calendar.mjs';
import { namedIn } from './mentioned.mjs';
import { phraseWords } from './phrases.mjs';

const pad = (n) => String(n).padStart(2, '0');
const clock = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dayStart = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
const quote = (t) => `"${String(t).replace(/\s+/g, ' ').trim()}"`;
/** A time said back: "today at 18:00", "tomorrow at 18:00", "on Friday 27 November, 18:00" (checks.mjs whenLine). */
const whenAt = (ms, now) => { const w = whenLine(ms, false, now); return w.startsWith('at ') ? `today ${w}` : w; };
/** A block said back: "today from 15:00 to 16:00", "on Friday 27 November from 10:00 to 11:00". */
const blockAt = (b, now) => `${whenLine(b.start, true, now)} from ${clock(b.start)} to ${clock(b.start + (Number(b.minutes) || 0) * 60_000)}`;

const DAYS = 'today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const WINDOW = `(?: (?<when>this week|(?:on |by )?(?:${DAYS})))?`;
const LEAD = /^(?:(?:and|so|then|ok|okay|hey|um|uh|well|oh|sir|jarvis)\s+)+/;
const TAIL = /(?:\s+(?:please|sir|jarvis|then|now|again|thanks|thank you))+$/;
/** The questions, over his words with each to-do as "x" (several: "x"). field: due, overdue, urgent, important,
 *  both (urgent and important), booked, done; ask: yes (a yes or no) or when. */
export const FRAMES = [
  [new RegExp(`^(?:is|are) x (?:still )?due${WINDOW}$`), 'due', 'yes'],
  [/^(?:when (?:is|are)|whens) x due$/, 'due', 'when'],
  [/^(?:when (?:is|s)|whens|what (?:is|s)|whats) the (?:deadline|due date) (?:for|of|on) x$/, 'due', 'when'],
  [/^(?:is|are) x overdue$/, 'overdue', 'yes'],
  [/^(?:is|are) x (?:marked )?(?:urgent and important|important and urgent)$/, 'both', 'yes'],
  [/^(?:is|are) x (?:marked )?urgent$/, 'urgent', 'yes'],
  [/^(?:is|are) x (?:marked )?important$/, 'important', 'yes'],
  [new RegExp(`^(?:is|are) x (?:still )?(?:booked|scheduled|blocked(?: out)?|on (?:the|my) calendar)${WINDOW}$`), 'booked', 'yes'],
  [/^(?:when (?:is|are)|whens) x (?:booked|scheduled|blocked(?: out)?|on (?:the|my) calendar)$/, 'booked', 'when'],
  [/^(?:is|are) x (?:done|finished|complete|completed)(?: yet| already)?$/, 'done', 'yes'],
  [/^(?:have|did) i (?:finish|finished|complete|completed) x(?: yet| already)?$/, 'done', 'yes'],
];
const needs = { due: 'due', overdue: 'due', urgent: 'urgent', important: 'important', both: 'urgent', booked: 'block', done: 'done' };

/** His words with each named to-do as "x", or null when the to-dos named don't stand alone as one list ("x and x"). */
function framed(said, named) {
  let t = ` ${phraseWords(said).join(' ')} `;
  for (const i of named) {
    const b = phraseWords(i.title).join(' ').replace(/^(?:the|my) /, '');
    t = t.split(` the ${b} `).join(' x ').split(` my ${b} `).join(' x ').split(` ${b} `).join(' x ');
  }
  t = t.replace(/ x(?: and x| x)+ /g, ' x ').replace(/ (?:they|them) (?:both )?x /g, ' x ').replace(/ both x /g, ' x ').replace(/ x both /g, ' x ');
  t = t.trim().replace(LEAD, '').replace(TAIL, '').trim();
  return (t.match(/\bx\b/g) ?? []).length === 1 ? t : null;
}
/** The window said ("today", "this week", "on Friday", "by Friday"): { from, until } in ms, or null (none said). */
function windowOf(when, now) {
  if (!when) return null;
  const by = when.startsWith('by '), w = when.replace(/^(?:on|by) /, '');
  if (w === 'this week') { const d0 = dayStart(now), wd = new Date(d0).getDay(); return { from: d0, until: addDays(d0, ((8 - wd) % 7) || 7), said: 'this week' }; }
  const d = dayFrom(w === 'tonight' ? 'today' : w, now);
  if (!d) return undefined;
  const from = d.getTime();
  return { from: by ? -Infinity : from, until: addDays(from, 1), said: when };
}

/**
 * said: his sentence (titles whole). items: the to-dos code may answer about [{ id, title, private? }], open and done.
 * of(id) → { done, due (ms | null), block ({ start, minutes } | null; undefined: not held), urgent, important (booleans;
 * undefined: not held) } or null. now: ms.
 * → { reply, field, ids } or null.
 */
export function fieldAnswer(said, { items = [], of = () => null, now = Date.now() } = {}) {
  const named = namedIn(said, items);
  if (!named.length || named.length > 5) return null;
  const t = framed(said, named);
  if (!t) return null;
  const hit = FRAMES.map(([re, field, ask]) => ({ m: re.exec(t), field, ask })).find((x) => x.m);
  if (!hit) return null;
  const win = windowOf(hit.m.groups?.when ?? null, now);
  if (win === undefined) return null;
  const recs = named.map((i) => ({ i, f: of(i.id) }));
  if (recs.some(({ f }) => !f || f[needs[hit.field]] === undefined || (hit.field === 'both' && f.important === undefined))) return null;
  const one = recs.length === 1;
  const answers = recs.map(({ i, f }) => clause(hit.field, hit.ask, f, win, now));
  const reply = one
    ? `${answers[0].yes == null ? '' : answers[0].yes ? 'Yes, ' : 'No, '}${quote(named[0].title)} ${answers[0].text}.`
    : `${recs.map(({ i }, k) => `${quote(i.title)}${answers[k].yes == null ? '' : `: ${answers[k].yes ? 'yes' : 'no'}, it`} ${answers[k].text}`).join('; ')}.`;
  return { reply, field: hit.field, ids: named.map((i) => i.id) };
}

/** One to-do's answer: { yes (true, false, or null for a when-question), text (after its title: "is due today at
 *  18:00", "has no block on the calendar") }. */
function clause(field, ask, f, win, now) {
  const yn = (yes, text) => ({ yes: ask === 'when' ? null : yes, text });
  switch (field) {
    case 'due': {
      if (f.due == null) return yn(false, 'has no due date');
      const text = `${f.due < now && !f.done ? 'was' : 'is'} due ${whenAt(f.due, now)}`;
      return yn(win ? f.due >= win.from && f.due < win.until : true, text);
    }
    case 'overdue': {
      if (f.due == null) return yn(false, 'has no due date');
      if (f.done) return yn(false, 'is done');
      return yn(f.due < now, `${f.due < now ? 'was' : 'is'} due ${whenAt(f.due, now)}`);
    }
    case 'urgent': return yn(!!f.urgent, f.urgent ? 'is marked urgent' : "isn't marked urgent");
    case 'important': return yn(!!f.important, f.important ? 'is marked important' : "isn't marked important");
    case 'both': return yn(!!(f.urgent && f.important), f.urgent && f.important ? 'is urgent and important' : f.urgent ? 'is urgent but not important' : f.important ? 'is important but not urgent' : 'is neither urgent nor important');
    case 'booked': {
      if (!f.block) return yn(false, 'has no block on the calendar');
      return yn(win ? f.block.start >= win.from && f.block.start < win.until : true, `is booked ${blockAt(f.block, now)}`);
    }
    case 'done': return yn(!!f.done, f.done ? 'is done' : 'is still open');
    default: return yn(null, '');
  }
}
