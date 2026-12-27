// Ours (the owner's second queue, item 4; his yes to Q23, 2026-11-30): the morning and evening briefings worded by
// code, with no request. What they say is what the model was given to word them (the to-do list's numbers and
// today's plan, what pi did, the questions waiting), in a few wordings each, in the persona's manner (calm, brief,
// exact; the form of address is added by the app's own rule), so it doesn't sound the same every day. The same words
// with Claude, the local model or no network. "briefingWords": "worded" goes back to the model's wording.
// Pure: the facts come in, the text goes out.

export const BRIEFING_WORDS = ['plain', 'worded'];

// Round 4, E5 (BROKEN 22 and 23): the briefing he asks for, and what carried over from yesterday. Both are worded
// here, from facts the app holds, with no request; what carries over is what was worth remembering and what is still
// open, never the to-dos ticked off or added (his words of 2026-12-12, note 10).
export const CARRIED = {
  hello: ['From yesterday', 'Carried over from yesterday', 'From the day before'],
  nothing: ['Nothing carried over from yesterday.', 'Yesterday left nothing open and nothing to remember.', 'There is nothing carried over from yesterday.'],
  open: ['Still open:', 'Open from then:', 'Left open:'],
  none: ['Nothing is still open.', 'Nothing was left open.', 'Nothing of it is still open.'],
};
const NOTHING_KEPT = 'Nothing was written down as worth remembering.';
export const OPEN_MOST = 5; // the open items named; the rest are counted
const MORNING_WORDS = /\b(?:morning|first thing|start of the day)\b/;
const EVENING_WORDS = /\b(?:evening|tonight|end of (?:the )?day|night)\b/;
/** Which briefing he means: his own word first, then the clock (before the evening briefing's time, the morning's).
 *  said: his words. now: the moment. morning, evening: the briefings' times, in minutes after midnight. */
export function briefingAsked(said, { now = Date.now(), evening = 18 * 60 } = {}) {
  const t = String(said ?? '').toLowerCase();
  if (EVENING_WORDS.test(t)) return 'evening';
  if (MORNING_WORDS.test(t)) return 'morning';
  const d = new Date(now);
  return d.getHours() * 60 + d.getMinutes() >= evening ? 'evening' : 'morning';
}

const n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A day key ("2026-11-30") as it is said. */
const dayLong = (key) => { const [y, m, d] = String(key).split('-').map(Number); const x = new Date(y, (m ?? 1) - 1, d); return Number.isNaN(x.getTime()) ? String(key) : `${WEEKDAY[x.getDay()]} ${x.getDate()} ${MONTH[x.getMonth()]}`; };
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
/** The day as a number, so the wording turns over day by day and stays the same within a day. */
export const daySeed = (ms) => { const d = new Date(ms); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const pick = (list, seed, k) => list[(seed + k) % list.length];

export const MORNING = {
  hello: ['Good morning.', 'Good morning. Here is the day.', 'Good morning. The day, briefly.'],
  clear: ['Nothing is open on your list.', 'Your list is clear.', 'There is nothing open on your list.'],
  open: [(o, p) => `You have ${n(o, 'to-do')} open${p}.`, (o, p) => `${n(o, 'to-do')} ${o === 1 ? 'is' : 'are'} open${p}.`, (o, p) => `Your list has ${o} open${p}.`],
  free: ['Nothing is planned for today.', 'The calendar is clear today.', 'Nothing is on the calendar today.'],
  plan: [(x) => `Planned for today: ${x}.`, (x) => `On the calendar today: ${x}.`, (x) => `Today's plan: ${x}.`],
};
export const EVENING = {
  hello: ['Good evening.', 'That is the day.', 'The day is nearly done.'],
  none: ['Pi had nothing to do today.', 'Pi wasn\'t asked for anything today.', 'No work went to pi today.'],
};

const piParts = (tasks) => {
  const c = (s) => tasks.filter((t) => t.status === s).length;
  return [c('done') && `${c('done')} finished`, c('stopped') && `${c('stopped')} stopped`, c('error') && `${c('error')} hit a problem`, c('unfinished') && `${c('unfinished')} not finished`].filter(Boolean);
};
const PLAN_MAX = 6;

/** facts: { todos: { open, today, overdue }, plan: [{ title, start, kept, private }], taken, pi: [{ status }] (yesterday's
 *  hand-offs), newTime, waiting, kept } → the morning briefing, a few short sentences. */
export function morningText(f, seed) {
  const t = f.todos ?? {}, out = [pick(MORNING.hello, seed, 0)];
  if (f.listUnread) out.push('I couldn\'t read your to-do list, so I don\'t know what is open.'); // BROKEN M75
  else if (!t.open) out.push(pick(MORNING.clear, seed, 1));
  else {
    const due = [t.today ? `${t.today} due today` : '', t.overdue ? `${t.overdue} overdue` : ''].filter(Boolean);
    out.push(pick(MORNING.open, seed, 1)(t.open, due.length ? `: ${and(due)}` : ', none due today'));
  }
  const plan = f.plan ?? [];
  if (f.planUnread) out.push('I couldn\'t read today\'s plan.');
  else if (!plan.length) out.push(pick(MORNING.free, seed, 2));
  else {
    const items = plan.slice(0, PLAN_MAX).map((b) => `${b.private ? 'a private block' : `"${b.title}"`} at ${hm(b.start)}${b.kept ? ', not booked yet' : ''}`);
    out.push(pick(MORNING.plan, seed, 2)(and(plan.length > PLAN_MAX ? [...items, `${plan.length - PLAN_MAX} more`] : items)));
  }
  if (f.taken) out.push(`Super Productivity has ${n(f.taken, 'other stretch', 'other stretches')} taken by tasks of your own.`);
  const pi = f.pi ?? [];
  if (pi.unread) out.push('I couldn\'t read what pi was asked yesterday.');
  else if (pi.length) out.push(`Yesterday pi had ${n(pi.length, 'task')}: ${and(piParts(pi))}.`);
  if (f.newTime) out.push(`${n(f.newTime, 'to-do')} ${f.newTime === 1 ? 'needs' : 'need'} a new time; I'll ask about ${f.newTime === 1 ? 'it' : 'each'} in a moment.`);
  if (f.waiting) out.push(`${cap(n(f.waiting, 'question'))} ${f.waiting === 1 ? 'is' : 'are'} still waiting for your answer.`);
  if (f.kept) out.push(`${cap(n(f.kept, 'block'))} ${f.kept === 1 ? 'waits' : 'wait'} for Super Productivity to open.`);
  return out.join(' ');
}

/** facts: { pi: [{ status }] (today's hand-offs) } → the evening briefing. The day's review and its counts are said by
 *  the app on their own, as before. */
export function eveningText(f, seed) {
  const pi = f.pi ?? [];
  return [pick(EVENING.hello, seed, 0), pi.unread ? 'I couldn\'t read what pi was asked today.' : pi.length ? `Pi was asked for ${n(pi.length, 'thing')} today: ${and(piParts(pi))}.` : pick(EVENING.none, seed, 1)].join(' ');
}

/** facts: { day (the key of the day it came from), decided: [], remember: [], items: [{ text, day }] (open, oldest
 *  first), notes: [titles] (the notes captured that day) } → what carried over from yesterday, a few short sentences:
 *  what was worth remembering, the notes captured and what is still open. Never what was ticked off or added. */
export function carriedText(f, seed) {
  const decided = (f.decided ?? []).filter(Boolean), remember = (f.remember ?? []).filter(Boolean);
  const items = (f.items ?? []).filter((i) => i?.text), notes = (f.notes ?? []).filter(Boolean);
  const shut = f.notes?.unread ? 'I couldn\'t read that day\'s note.' : ''; // BROKEN M75
  if (!shut && !decided.length && !remember.length && !items.length && !notes.length) return pick(CARRIED.nothing, seed, 0);
  const out = [`${pick(CARRIED.hello, seed, 0)}${f.day ? `, ${dayLong(f.day)}` : ''}:`];
  const kept = [...decided, ...remember].map((x) => String(x).replace(/\s+/g, ' ').trim().replace(/\.$/, ''));
  if (kept.length) out.push(`${and(kept.map((k) => `${k}`))}.`);
  if (notes.length) out.push(`You wrote ${and(notes.map((n) => `"${n}"`))}.`);
  if (shut) out.push(shut); else if (!kept.length && !notes.length) out.push(NOTHING_KEPT);
  if (!items.length) out.push(pick(CARRIED.none, seed, 1));
  else {
    const named = items.slice(0, OPEN_MOST).map((i) => `"${String(i.text).replace(/\s+/g, ' ').trim()}"${i.day ? ` (since ${dayLong(i.day)})` : ''}`);
    out.push(`${pick(CARRIED.open, seed, 1)} ${and(items.length > OPEN_MOST ? [...named, `${items.length - OPEN_MOST} more`] : named)}.`);
  }
  return out.join(' ');
}
