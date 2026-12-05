// Ours (the owner's second queue, item 4; his yes to Q22, 2026-11-30): one call instead of two. A request that calls
// a tool makes a second call to the model to word the reply after the tool's result, sending everything again. Here
// the request ends after the tool instead, with a line worded by code, when
//   - the model's call has that one tool (a request asking for two things still works when the model calls both
//     at once), and
//   - the tool's result has a fixed shape: one of the shapes below, matched by code, nothing more in it (no line a
//     sync added, no question, no instruction for the model, no private title). A change's result may end with one of
//     calendar.mjs's extra sentences (EXTRA: the sync stopped, its task still open in the app, now a to-do, already one);
//     code's line then says it in its own words (round 2, item 7, the owner's answer 3).
// Anything else goes on as before: the model reads the result and words the reply. Nothing here reads a file or
// sends anything; lineFor is pure, createOneCall keeps what one request needs in memory.

const q = (t) => `"${t}"`;
const base = (p) => String(p).replace(/\/+$/, '').split('/').pop() || String(p);
const one = (text) => typeof text === 'string' && !/\n/.test(text);
// Round 2, item 7 (the owner's answer 3, 2026-12-04): the extra sentences a change's result can carry (calendar.mjs),
// each with code's own words for him. A result with any other extra goes back to the model, as before.
const EXTRA = {
  stopped: { result: 'Super Productivity stopped answering before this reached it: it is saved here and goes over at the next sync.', line: 'Super Productivity stopped answering before it got there: it is saved here and goes over at the next sync.' },
  taskOpen: { result: 'Its task is still open in Super Productivity: the app asks them itself whether to close it there too, so don\'t ask it or say it is gone there. It stays reachable: update_commitment with status done closes it there.', line: 'Its task is still open in Super Productivity.' },
  nowTodo: { result: 'It is a to-do now, not a reminder: it stays open until they say it is done.', line: 'It is a to-do now, not a reminder.' },
  wasTodo: { result: 'It already was a to-do.', line: 'It already was a to-do.' },
};
export const EXTRA_RESULTS = Object.fromEntries(Object.entries(EXTRA).map(([k, v]) => [k, v.result]));
/** A result with one of the extras at its end (after a space, or on a line of its own for stopped) → [the result
 *  without it, code's line for it]; without one: [the result, '']. */
const extraOf = (r, kinds) => {
  for (const k of kinds) {
    const e = EXTRA[k].result;
    if (typeof r === 'string' && r.endsWith(`${k === 'stopped' ? '\n' : ' '}${e}`)) return [r.slice(0, -(e.length + 1)), EXTRA[k].line];
  }
  return [r, ''];
};
const plus = (line, extra) => (line && extra ? `${line} ${extra}` : line);

/** The tools whose result can have a fixed shape, each with its line for the owner: (args, result, look) → the line,
 *  '' when the tool has said it already, or null when this result isn't of the fixed shape. look: { title(id) →
 *  the to-do's title or null, said() → the line the tool itself made for the owner, or null }. */
export const LINES = {
  open: (a, r) => {
    const m = /^Opened (.+?)(?: in (.+))?\.$/.exec(r);
    if (!m || !one(r)) return null;
    const [, t, app] = m, inApp = app ? ` in ${app}` : '';
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t) || /^mailto:/i.test(t)) return `The link is open${inApp || ' in the browser'}.`;
    if (/^[~/.]/.test(t) || /^[a-z]:\\/i.test(t)) return `${base(t)} is open${inApp}.`;
    return `${t} is open.`;
  },
  show_list: (a, r) => (r === 'The list is on screen.' ? 'Your list is on screen.' : null),
  remember_commitment: (a, r) => {
    const m = /^Saved as \S+(?:, due (.+?))?\. I'll remind them(?: when it is due)?\.$/.exec(r);
    return m && one(r) && a?.text ? `Saved: ${q(String(a.text).trim().replace(/[.]$/, ''))}${m[1] ? `, due ${m[1]}` : ''}.` : null;
  },
  update_commitment: (a, r0, look) => {
    const [r, extra] = extraOf(r0, ['taskOpen', 'nowTodo', 'wasTodo']);
    const m = /^(\S+) is now (open|done|dropped)(?:, due (.+))?\.$/.exec(r);
    const title = m && one(r) ? look?.title?.(m[1]) : null;
    if (!title) return null;
    if (m[2] === 'done') return plus(`${q(title)} is done.`, extra);
    if (m[2] === 'dropped') return plus(`${q(title)} is off the list.`, extra);
    return plus(m[3] ? `${q(title)} is now due ${m[3]}.` : a?.due === 'none' ? `${q(title)} has no due time now.` : `${q(title)} is open.`, extra);
  },
  schedule_block: (a, r0, look) => { const [r, extra] = extraOf(r0, ['stopped']); return one(r) ? plus(look?.said?.() ?? null, extra) : null; },
  move_block: (a, r0, look) => { const [r, extra] = extraOf(r0, ['stopped']); return one(r) ? plus(look?.said?.() ?? null, extra) : null; },
  show_day: (a, r, look) => look?.said?.() ?? null,
  unschedule_block: (a, r) => (one(r) && (/^".+" is off the calendar\. It is still on the to-do list\.$/.test(r) || /^The slot kept for ".+" is dropped: it won't be put on the calendar\. It is still on the to-do list\.$/.test(r) || /^".+" has no block on the calendar\.$/.test(r)) ? r : null),
  set_priority: (a, r) => {
    const m = /^"(.+)": (urgent and important|important, not urgent|urgent, not important|neither urgent nor important)\.$/.exec(r);
    return m && one(r) ? `${q(m[1])} is ${m[2]}.` : null;
  },
  show_matrix: (a, r) => {
    if (r === 'There are no open to-dos to sort.') return 'There are no open to-dos to sort.';
    const lines = String(r).split('\n'), names = ['Urgent and important', 'Important, not urgent', 'Urgent, not important', 'Neither urgent nor important'];
    if (lines.length !== 6 || lines[5] !== 'Titles: list_commitments with quadrant, when they ask.') return null;
    const n = names.map((name, i) => { const m = new RegExp(`^${name}: (\\d+)$`).exec(lines[i]); return m ? +m[1] : null; });
    const u = /^Not sorted yet: (\d+)$/.exec(lines[4]);
    if (n.includes(null) || (!u && lines[4] !== 'Every to-do is sorted.')) return null;
    return `${n[0]} urgent and important, ${n[1]} important but not urgent, ${n[2]} urgent but not important, ${n[3]} neither. ${u ? `${u[1]} not sorted yet.` : 'Every to-do is sorted.'}`;
  },
  show_pending: (a, r) => {
    if (r === 'No question is waiting for an answer.') return 'Nothing is waiting for your answer.';
    const [head, ...rest] = String(r).split('\n'), m = /^(\d+) questions? (?:is|are) waiting for an answer, oldest first:$/.exec(head);
    if (!m || !rest.length || rest.length !== +m[1] || !rest.every((l) => /^- .+ \(asked \d\d:\d\d\)$/.test(l))) return null;
    return `${head.replace(/ for an answer, oldest first:$/, ' for your answer')}: ${rest.map((l) => l.slice(2)).join('; ')}.`;
  },
  item_dealt_with: (a, r) => {
    if (/^Closed ".+"\. The app has told .+ which item it closed: don't repeat it\.$/.test(r) && one(r)) return '';
    const kept = /^They said to keep "(.+)" open\.$/.exec(r);
    if (kept && one(r)) return `${q(kept[1])} stays open.`;
    return /^".+" was closed already\.$/.test(r) && one(r) ? r : null;
  },
  write_note: (a, r) => {
    const m = /^(Saved the note|Added to the note) "(.+)"(?: in the vault)?(, linked to its to-do's page)?\.$/.exec(r);
    return m && one(r) ? `${m[1]} ${q(m[2])}${m[3] ? ', linked to its to-do' : ''}.` : null;
  },
  link_note: (a, r) => {
    const m = /^Linked the note "(.+)" to the to-do's page\.$/.exec(r);
    if (m && one(r)) return `${q(m[1])} is linked to the to-do.`;
    return /^".+" is already linked to that to-do\.$/.test(r) && one(r) ? r : null;
  },
  undo_note_edit: (a, r) => {
    const m = /^Put back "(.+)" as it was before that edit; the version it replaced is kept too\.$/.exec(r);
    return m && one(r) ? `${q(m[1])} is back as it was before that edit; the version it replaced is kept too.` : null;
  },
  forget_fact: (a, r) => (!one(r) ? null : /^Forgot: .+ \(it is no longer given to you; .+ can delete it for good in Mission Control\)\.$/.test(r) ? 'Set aside. You can delete it for good in Mission Control.' : /^.+ said to keep it\.$/.test(r) ? 'It stays.' : null),
  stop_pi: (a, r) => (r === 'Stopping pi.' ? 'Stopping pi.' : r === 'pi isn\'t working on anything.' ? 'Pi isn\'t working on anything.' : null),
  switch_project: (a, r) => {
    const m = /^pi (now|already) works in (.+) \((.+)\)\.$/.exec(r);
    return m && one(r) ? `Pi ${m[1]} works in ${m[2]}.` : null;
  },
  ask_pi: (a, r) => (/^Sent to pi \((?:editing allowed|read only), in .+\)\. It's working in the background/.test(r) ? 'Pi is on it.' : null),
};
export const ONE_CALL_TOOLS = Object.keys(LINES);

/** The owner, 2026-12-02 (the end-to-end pass): after a request code ended in one call, the next request knows what
 *  happened: the tool, its result and the line code said. On Claude's own program the request was ended by stopping it,
 *  so its record reads "[Request interrupted by user]" there; the note says that marks the end. Worded by code; it rides
 *  on his next message, on a line of its own, as the quiz note does. who: the owner's name for the model. */
export function endedNote({ tool, result, line }, { who = 'the owner', program = false } = {}) {
  if (!tool || typeof result !== 'string') return null;
  const told = line ? `told ${who} "${line}"` : `showed ${who} the tool's own line`;
  return `The app's note on your last request, not ${who}'s words: you called ${tool}, and its result was "${result.replace(/\s+/g, ' ').trim()}". The app ended that request there, as it does after that one call, and ${told}. It worked; nothing was stopped${program ? ' ("[Request interrupted by user]" in your record marks where the app ended it)' : ''}.`;
}

/** The owner, 2026-12-04: after code did a request alone on Claude's route (no request: a reminder, a to-do, a block
 *  booked, moved or taken off, a due day, done, an app), his next request carries what code did, so "actually make it
 *  5" can follow it: the tool, the to-do's id (a private one's never: "a private to-do"), the day and the times, as
 *  the tools take them. Worded by code; nothing of his words. done: { tool, args: { id, private, date, start, end,
 *  minutes, due, status, kind } }. → the line, or null. */
export function codeNote({ tool, args = {} } = {}, { who = 'the owner' } = {}) {
  if (!tool) return null;
  const a = args ?? {}, parts = [];
  if (a.private) parts.push('a private to-do'); else if (a.id) parts.push(`to-do ${a.id}`);
  if (a.kind) parts.push(`kind ${a.kind}`);
  if (a.status) parts.push(`now ${a.status}`);
  if (a.date) parts.push(`day ${a.date}`);
  if (a.start) parts.push(`start ${a.start}`);
  if (a.end) parts.push(`end ${a.end}`);
  if (a.minutes) parts.push(`${a.minutes} minutes`);
  if (a.due) parts.push(`due ${a.due}`);
  return `The app's note on ${who}'s last request, not ${who}'s words: the app did it itself, without asking you: ${tool}${parts.length ? ` (${parts.join(', ')})` : ''}. It worked.`;
}

/** The line for one tool's result, or null (not one of these tools, or not of the fixed shape). */
export function lineFor(name, args, result, look = {}) {
  if (typeof result !== 'string' || !Object.hasOwn(LINES, name)) return null;
  try { return LINES[name](args ?? {}, result, look); } catch { return null; }
}

/** One request at a time. turnEnd(ids): a model call ended, with these tool call ids (null when they aren't known);
 *  single(id): whether the call that asked for this tool had it alone (it waits up to waitMs for that call to end);
 *  end(id, line, what) and line(): the request ends with this line; ended(): what ended it, { tool, result, line }
 *  (the owner, 2026-12-02: the next request is told, endedNote). */
export function createOneCall({ waitMs = 5000 } = {}) {
  let sizes = new Map(), names = new Map(), calls = new Map(), waiting = [], ending = null;
  const wake = () => { const w = waiting; waiting = []; for (const f of w) f(); };
  const known = async (id) => { const until = Date.now() + waitMs; while (!sizes.has(id) && Date.now() < until) await new Promise((r) => { const t = setTimeout(r, Math.max(1, until - Date.now())); waiting.push(() => { clearTimeout(t); r(); }); }); };
  return {
    begin() { sizes = new Map(); names = new Map(); calls = new Map(); ending = null; wake(); },
    /** names: the tools of those calls, in the same order (round 2, item 7: one change per request). */
    turnEnd(ids, called = null, args = null) {
      if (Array.isArray(ids)) for (const id of ids) {
        sizes.set(id, ids.length);
        if (Array.isArray(called)) names.set(id, called);
        // the owner, 2026-12-05: each call of the turn with its arguments, when all of them are known
        if (Array.isArray(called) && Array.isArray(args) && args.length === ids.length && args.every((a) => a && typeof a === 'object')) calls.set(id, ids.map((x, i) => ({ id: x, name: called[i], args: args[i] })));
      }
      wake();
    },
    async single(id) { await known(id); return sizes.get(id) === 1; },
    /** The tools the model call that asked for this one called, or null when not known. */
    async turnNames(id) { await known(id); return names.get(id) ?? null; },
    /** The calls of the model call that asked for this one, [{ id, name, args }], or null when not all are known. */
    async turnCalls(id) { await known(id); return calls.get(id) ?? null; },
    end(id, line, what = {}) { ending = { id, line, tool: what.tool ?? null, result: what.result ?? null }; },
    ends: (id) => ending?.id === id,
    line: () => (ending ? ending.line : null),
    ended: () => (ending ? { tool: ending.tool, result: ending.result, line: ending.line } : null),
  };
}
