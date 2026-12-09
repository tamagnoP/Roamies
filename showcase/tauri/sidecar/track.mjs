// Local-only build (Mission Control's new look, the owner's yes of 2026-12-09): Jarvis's track on Now.
//
// What he did today, kept in memory as { at, kind, n }: the kind from the fixed list below, the time, and a count. It
// comes from the activity log only: read once at start (today's lines), then handed each new line by logLine. From a
// line only its kind and the few flags the table names are read (a briefing's kind, stalled, cut, answered, ok, a
// status, a turn number); never a text, a title, an id or a tool's arguments (code_did's args are never read). Nothing
// is written. The day turn (calendar.dayTurnsAt) empties it.
//
// What he will do comes from the settings and today's plan only (coming), never from a guess: nothing is shown as
// coming that isn't scheduled. Like mission.mjs, this module imports nothing (test/track.test.mjs checks it).

/** What each mark says on the track (addition b: on hover and keyboard focus, and in the line under the tracks). */
export const DONE_WORDS = Object.freeze({
  handover: 'handover written', plan: "the day's plan", briefingMorning: 'morning briefing', briefingEvening: 'evening briefing',
  reminder: 'reminder', checkIn: 'check-in', layingOut: 'laid out', deadline: 'deadline warning', calendarLine: 'calendar line',
  welcome: 'welcome back', answered: 'answered you', piSent: 'sent to pi', piDone: 'pi finished', piStopped: 'pi stopped', review: "the day's review",
  selfCheck: 'self-check ok', selfCheckProblems: 'self-check',
});
export const KINDS = Object.freeze(Object.keys(DONE_WORDS));

/** The activity log's kinds that make a mark, and the mark each makes (null: none), from the line's flags only. */
export const LOG_KINDS = Object.freeze({
  handover: () => 'handover',
  daily_plan: () => 'plan',
  briefing: (d) => (d.kind === 'morning' ? 'briefingMorning' : d.kind === 'evening' ? 'briefingEvening' : null),
  nudge: () => 'reminder',
  settings_reminder: () => 'reminder',
  checkin: () => 'checkIn',
  laying_out: () => 'layingOut',
  deadline_at_risk_said: () => 'deadline',
  calendar_lines: () => 'calendarLine',
  welcome_back: () => 'welcome',
  // A stall or a Stop that ends the request is not an answer. A line from before the stalled field: a stalled line of
  // the same turn says so.
  request_done: (d, t) => (d.stalled === true || d.cut === true || (d.stalled == null && t.stalledTurn != null && d.turn === t.stalledTurn) ? null : 'answered'),
  local_done: (d) => (d.answered === true ? 'answered' : null),
  venice_done: (d) => (d.answered === true ? 'answered' : null),
  code_did: (d) => (d.ok === true ? 'answered' : null),
  done_by_code: () => 'answered',
  queue_asked: () => 'answered',
  review_asked: () => 'answered',
  self_check_asked: () => 'answered',
  left_asked: () => 'answered',
  pi_start: () => 'piSent',
  pi_end: (d) => (d.status === 'done' ? 'piDone' : 'piStopped'),
  daily_review: () => 'review',
});
/** Answers within this of each other are one mark. */
export const MERGE_MS = 5 * 60_000;

/** Only the flags the table reads, each of its own type: nothing else of a line is kept, even for a moment. */
function flags(raw) {
  const d = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  if (d.kind === 'morning' || d.kind === 'evening') out.kind = d.kind;
  for (const k of ['stalled', 'cut', 'answered', 'ok']) if (typeof d[k] === 'boolean') out[k] = d[k];
  if (typeof d.status === 'string') out.status = d.status === 'done' ? 'done' : 'other';
  if (Number.isFinite(d.turn)) out.turn = d.turn;
  return out;
}
const pad = (n) => String(n).padStart(2, '0');
export const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** When the day that holds `ms` began: today at dayTurnsAt (minutes since midnight), or yesterday's before it. */
export function dayStartOf(ms, turnsAt = 240) {
  const d = new Date(ms), t = Number.isFinite(turnsAt) ? turnsAt : 240;
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(t / 60), t % 60).getTime();
  return ms >= s ? s : new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, Math.floor(t / 60), t % 60).getTime();
}

/** The track: { feed(kind, data, at), load(text), done() → [{ at, kind, n }], count(kind) }. */
export function createTrack({ dayTurnsAt = () => 240, now = () => Date.now() } = {}) {
  let day = null, marks = [];
  const t = { stalledTurn: null };
  const turnsAt = () => { try { const v = dayTurnsAt(); return Number.isFinite(v) ? v : 240; } catch { return 240; } };
  const turn = () => { const s = dayStartOf(now(), turnsAt()); if (s !== day) { day = s; marks = []; t.stalledTurn = null; } return s; };
  function feed(kind, data, at = now()) {
    try {
      const start = turn();
      if (!Number.isFinite(at) || at < start || typeof kind !== 'string') return;
      const d = flags(data);
      if (kind === 'stalled') { if (Number.isFinite(d.turn)) t.stalledTurn = d.turn; return; }
      const rule = Object.hasOwn(LOG_KINDS, kind) ? LOG_KINDS[kind] : null;
      const mark = rule ? rule(d, t) : null;
      if (!mark) return;
      const last = marks.findLast((m) => m.kind === mark);
      if (mark === 'answered' && last && Math.abs(at - last.at) <= MERGE_MS) { last.at = Math.max(last.at, at); last.n += 1; return; }
      marks.push({ at, kind: mark, n: 1 });
      marks.sort((a, b) => a.at - b.at);
    } catch { /* a mark is left out; the log is untouched */ }
  }
  /** Today's activity log as read at start: "<ISO time> <kind> <JSON>" per line. */
  function load(text) {
    for (const line of String(text ?? '').split('\n')) {
      const m = /^(\S+) (\S+)(?: (.*))?$/.exec(line);
      if (!m) continue;
      let data = {};
      try { data = m[3] ? JSON.parse(m[3]) : {}; } catch { data = {}; }
      feed(m[2], data, Date.parse(m[1]));
    }
  }
  return {
    feed, load,
    done: () => { turn(); return marks.map((m) => ({ at: m.at, kind: m.kind, n: m.n })); },
    count: (kind) => { turn(); return marks.filter((m) => m.kind === kind).length; },
    day: () => turn(),
  };
}

// ---- coming: from the settings and today's plan only
const clip = (s, n) => { const x = String(s ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };
const PRIVATE = '[private]';
const isPrivate = (b) => !!b.private || b.title === PRIVATE;
/** A block as named on the track and in Jarvis's lines; a private one never by its title. */
export const blockName = (b, n = 26) => (isPrivate(b) ? 'a private block' : clip(b.title, n));
/**
 * What is scheduled for the rest of today, soonest first. → [{ at, kind, text (short, for the track), long (Jarvis's
 * line) }]. i: { now, at (minutes since midnight → ms today), blocks [{ id, start, end, title, private, open }],
 * layingOut { on, minutesBefore } | null, laidOut (keys "<id>@<start>"), checkIn { on, perDay, today },
 * dueToday [{ at, title, private }] (to-dos due later today with no block today), reminders [{ at, private }],
 * briefings { on, morning, evening (ms today or null), given { morning, evening }, morningUntil (ms) }, reviewAt (ms or
 * null), reviewDone, stood, settingsProblem }.
 */
export function coming(i) {
  const now = i.now, out = [];
  const blocks = (i.blocks ?? []).filter((b) => b && Number.isFinite(b.start) && b.open !== false && !b.done).sort((a, b) => a.start - b.start);
  const lo = i.layingOut;
  if (lo?.on) for (const b of blocks) {
    const at = b.start - (lo.minutesBefore ?? 5) * 60_000;
    if (at > now && !(i.laidOut ?? new Set()).has(`${b.id}@${b.start}`)) out.push({ at, kind: 'layingOut', text: `laying out ${blockName(b)}`, long: `${hm(at)} · Laying out ${isPrivate(b) ? 'a private block' : `“${clip(b.title, 40)}”`}` });
  }
  const ci = i.checkIn;
  if (ci?.on) {
    const review = Number.isFinite(i.reviewAt) ? i.reviewAt : Infinity;
    const due = [
      ...blocks.filter((b) => Number.isFinite(b.end) && b.end > now).map((b) => ({ at: b.end, long: `${hm(b.end)} · A check-in as ${isPrivate(b) ? 'the private block' : `“${clip(b.title, 30)}”`} ends` })),
      ...(i.dueToday ?? []).filter((x) => Number.isFinite(x.at) && x.at > now).map((x) => ({ at: x.at, long: `${hm(x.at)} · A check-in on ${x.private || x.title === PRIVATE ? 'a private to-do' : `“${clip(x.title, 30)}”`}` })),
    ].filter((x) => x.at < review).sort((a, b) => a.at - b.at);
    const left = Math.max(0, (ci.perDay ?? 0) - (ci.today ?? 0));
    for (const x of due.slice(0, left)) out.push({ at: x.at, kind: 'checkIn', text: 'check-in', long: x.long });
  }
  for (const r of i.reminders ?? []) if (Number.isFinite(r.at) && r.at > now) out.push({ at: r.at, kind: 'reminder', text: r.private ? 'a private reminder' : 'reminder', long: `${hm(r.at)} · ${r.private ? 'A private reminder' : 'A reminder'}` });
  const br = i.briefings;
  if (br?.on) for (const [k, until] of [['morning', br.morningUntil], ['evening', null]]) {
    const start = br[k];
    if (!Number.isFinite(start) || br.given?.[k]) continue;
    const end = k === 'evening' ? new Date(new Date(now).setHours(24, 0, 0, 0)).getTime() : until;
    if (!(now < end)) continue;
    const at = Math.max(start, now);
    out.push({ at, kind: 'briefing', text: `${k} briefing`, long: `${hm(at)} · The ${k} briefing` });
  }
  if (Number.isFinite(i.reviewAt) && !i.reviewDone) { const at = Math.max(i.reviewAt, now); out.push({ at, kind: 'review', text: "the day's review", long: `${hm(at)} · The day's review` }); }
  const kept = out.filter((c) => (i.settingsProblem ? c.kind === 'reminder' : i.stood ? c.kind === 'review' : true));
  return kept.sort((a, b) => a.at - b.at);
}

/** What a done mark says, with the block laid out named (the first of today's blocks starting within minutesBefore
 *  and a minute after the mark), and the self-check's count. */
export function doneWords(m, { blocks = [], minutesBefore = 5, problems = 0 } = {}) {
  if (m.kind === 'layingOut') {
    const b = blocks.filter((x) => Number.isFinite(x.start) && x.start > m.at && x.start - m.at <= (minutesBefore + 1) * 60_000).sort((a, c) => a.start - c.start)[0];
    return b ? `laid out ${blockName(b)}` : 'laid out a block';
  }
  if (m.kind === 'selfCheckProblems') return `self-check: ${problems} problem${problems === 1 ? '' : 's'}`;
  if (m.kind === 'answered' && m.n > 1) return `answered you (${m.n} times)`;
  return DONE_WORDS[m.kind] ?? m.kind;
}

/** The mono line under the tracks: the last four done marks, then "next" and the mark after it, at most `max`
 *  characters, the oldest done mark dropped first, so "next" is never cut. */
export function trackLine(done, next, max = 128) {
  const d = done.map((m) => `${hm(m.at)} ${m.words}`), nx = next.slice(0, 2).map((c, k) => `${k ? '' : 'next '}${hm(c.at)} ${c.text}`);
  const parts = [...d.slice(-4), ...nx];
  while (parts.join(' · ').length > max && parts.length > nx.length) parts.shift();
  let line = parts.join(' · ');
  if (line.length > max) line = `${line.slice(0, max - 1)}…`;
  return line;
}
