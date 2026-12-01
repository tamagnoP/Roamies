// Ours (the owner's second queue, item 4; his yes to Q23, 2026-11-30): the morning and evening briefings worded by
// code, with no request. What they say is what the model was given to word them (the to-do list's numbers and
// today's plan, what pi did, the questions waiting), in a few wordings each, in the persona's manner (calm, brief,
// exact; the form of address is added by the app's own rule), so it doesn't sound the same every day. The same words
// with Claude, the local model or no network. "briefingWords": "worded" goes back to the model's wording.
// Pure: the facts come in, the text goes out.

export const BRIEFING_WORDS = ['plain', 'worded'];

const n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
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
  if (!t.open) out.push(pick(MORNING.clear, seed, 1));
  else {
    const due = [t.today ? `${t.today} due today` : '', t.overdue ? `${t.overdue} overdue` : ''].filter(Boolean);
    out.push(pick(MORNING.open, seed, 1)(t.open, due.length ? `: ${and(due)}` : ', none due today'));
  }
  const plan = f.plan ?? [];
  if (!plan.length) out.push(pick(MORNING.free, seed, 2));
  else {
    const items = plan.slice(0, PLAN_MAX).map((b) => `${b.private ? 'a private block' : `"${b.title}"`} at ${hm(b.start)}${b.kept ? ', not booked yet' : ''}`);
    out.push(pick(MORNING.plan, seed, 2)(and(plan.length > PLAN_MAX ? [...items, `${plan.length - PLAN_MAX} more`] : items)));
  }
  if (f.taken) out.push(`Super Productivity has ${n(f.taken, 'other stretch', 'other stretches')} taken by tasks of your own.`);
  const pi = f.pi ?? [];
  if (pi.length) out.push(`Yesterday pi had ${n(pi.length, 'task')}: ${and(piParts(pi))}.`);
  if (f.newTime) out.push(`${n(f.newTime, 'to-do')} ${f.newTime === 1 ? 'needs' : 'need'} a new time; I'll ask about ${f.newTime === 1 ? 'it' : 'each'} in a moment.`);
  if (f.waiting) out.push(`${cap(n(f.waiting, 'question'))} ${f.waiting === 1 ? 'is' : 'are'} still waiting for your answer.`);
  if (f.kept) out.push(`${cap(n(f.kept, 'block'))} ${f.kept === 1 ? 'waits' : 'wait'} for Super Productivity to open.`);
  return out.join(' ');
}

/** facts: { pi: [{ status }] (today's hand-offs) } → the evening briefing. The day's review and its counts are said by
 *  the app on their own, as before. */
export function eveningText(f, seed) {
  const pi = f.pi ?? [];
  return [pick(EVENING.hello, seed, 0), pi.length ? `Pi was asked for ${n(pi.length, 'thing')} today: ${and(piParts(pi))}.` : pick(EVENING.none, seed, 1)].join(' ');
}
