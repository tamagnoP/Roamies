// The owner, 2026-11-28 21:26 (brought forward from feature 39): on Claude's route, a sentence of the reply that says
// something was done to a to-do or the calendar (done, dropped, removed, cleared, moved, in Roamies or in Super
// Productivity), that Roamies has stood down, or that Mission Control is open or coming up, is shown and said only once
// a tool in that request has done it. Until then the sentence is held; when the request ends with nothing done, it is
// replaced by a line worded here. Every other sentence goes through as it comes, a sentence at a time (the voice
// already speaks a sentence at a time). Pure: no I/O; the caller hands over the text and the tools' results.

/** The tools whose result confirms each kind of claim. */
export const CONFIRMS = Object.freeze({
  todo: new Set(['update_commitment', 'remember_commitment', 'schedule_block', 'move_block', 'unschedule_block', 'set_priority', 'sort_tasks', 'plan_day', 'sync_todos', 'item_dealt_with']),
  stand: new Set(['stand_down']),
  mission: new Set(['open_mission_control']),
  // the owner's second queue, item 5 (39a): the other harmless actions, each with its tool
  missionClosed: new Set(['close_mission_control']),
  review: new Set(['review_day']),
  waiting: new Set(['whats_waiting']),
  left: new Set(['what_left']),
  check: new Set(['self_check']),
});
/** The line that takes the place of a claim nothing in the request backed, one per kind. */
export const CLAIM_LINES = Object.freeze({
  todo: 'Nothing was changed in that request. Ask me to mark it done or take it off the calendar if you want that.',
  stand: 'I haven\'t stood down: nothing was stopped. Say "stand down" if you want that.',
  mission: 'Mission Control isn\'t open. Say "bring up Mission Control" if you want it.',
  missionClosed: 'Mission Control wasn\'t closed. Say "close Mission Control" if you want that.',
  review: 'I haven\'t reviewed the day. Say "review my day" if you want that.',
  waiting: 'I can\'t see what is waiting from here. Say "anything waiting?" to hear it.',
  left: 'I can\'t see what left the Mac from here. Say "what left the Mac today?" to hear it.',
  check: 'I haven\'t checked. Say "is everything all right?" to hear it.',
});

const CHANGE = String.raw`(?:off (?:the|your|my) (?:calendar|list)|done|dropped|removed|cleared|deleted|moved|closed|completed|finished|unscheduled|rescheduled|booked|cancelled|canceled|gone|taken off|ticked off|crossed off|checked off|marked)`;
const SAID_DONE = new RegExp(String.raw`(?:\b(?:is|are|was|were|has been|have been|now|i|ive|i have|should be|should now be|seems to have|appears to have|it has|its|thats)|['’]s)\s+(?:now\s+|just\s+|also\s+|already\s+|been\s+)*(?:marked\s+(?:as\s+)?)?${CHANGE}\b`);
const TODO_WORDS = /\b(?:calendar|to ?dos?|todos?|tasks?|list|super ?productivity|blocks?|slots?)\b/;
const MARK_VERBS = /\b(?:marked (?:as )?(?:done|dropped|complete|completed|finished)|ticked off|crossed off|checked off|taken off the calendar|booked|unscheduled|rescheduled)\b/;
const NOT = /\b(?:not|never|nothing|no longer|isnt|arent|wasnt|werent|hasnt|havent|didnt|wont|cant|couldnt)\b/;
const STAND = /\b(?:standing down|stood down|i(?:ll| will)? stand down)\b/;
const MISSION = /\bmission control\b/;
const MISSION_UP = /\b(?:bringing|brought|opening|opened|showing|is (?:now )?(?:open|up|on screen|coming up)|its (?:now )?(?:open|up|on screen))\b/;

// The owner's second queue, item 5 (39a): what only the app can say, claimed in a short sentence of the reply.
const MISSION_CLOSED = /\b(?:closing|closed|hiding|hidden|put away|is (?:now )?(?:gone|away))\b/;
const REVIEW_CLAIM = /^(?:(?:ill|i will|im|i am|ive|i have|lets) )?(?:(?:now|just) )?(?:run|running|ran|start|starting|started|do|doing|did|done|write|writing|wrote|written)\b.{0,40}\breview\b|\b(?:the|your|todays|the days) review (?:is|has been) (?:written|done|ready|running|in (?:the|your) (?:daily )?note)\b/;
const WAITING_CLAIM = /^(?:(?:yes|no|nope|sir) )*(?:nothing|nothing new|nothing else|something|one thing|\d+ things?|a few things) (?:is |are )?(?:waiting|in the queue|queued)\b|^(?:the |your )?queue is (?:empty|clear)\b|^you (?:didnt|did not|havent|have not) miss(?:ed)? anything\b/;
const LEFT_CLAIM = /\b(?:nothing|no requests?|\d+ requests?|one request|a request|requests) (?:has |have |had )?(?:left|gone out|went out|been sent|was sent|were sent)\b|\bleft (?:the|this|your) mac today\b/;
const CHECK_CLAIM = /^(?:(?:yes|yep|sir) )*(?:everything|all systems?|it all|all) (?:is |are |looks |seems |appears )?(?:all right|alright|fine|ok|okay|good|in order|working|running|go|well)(?: (?:sir|here|on my end|on my side))?$/;
const ASKED_CHANGE = /\b(?:tick|mark|cross|check off|done|remove|clear|drop|unschedule|book|schedule|move|reschedule|cancel)\b/;
const flat = (s) => String(s ?? '').toLowerCase().replace(/['’`]/g, '').replace(/\*|_|`/g, '').replace(/\s+/g, ' ').trim();
/** Whether text is about the to-do list or the calendar: their words, or a to-do's title. */
export function aboutList(text, titles = []) {
  const s = flat(text).replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return TODO_WORDS.test(s) || titles.some((t) => { const x = flat(t).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim(); return x.length >= 3 && ` ${s} `.includes(` ${x} `); });
}
/** What a sentence claims was done: 'todo', 'stand', 'mission', or null. titles: the to-dos' titles (a sentence that
 *  names one is about the list). context: the reply so far is about the list ("it should be cleared there too"). A
 *  question or a negated sentence claims nothing. */
export function claimOf(sentence, titles = [], { context = false } = {}) {
  const s = flat(sentence);
  if (!s || /\?\s*$/.test(s)) return null;
  if (STAND.test(s) && !NOT.test(s)) return 'stand';
  if (MISSION.test(s) && MISSION_UP.test(s) && !NOT.test(s)) return 'mission';
  if (MISSION.test(s) && MISSION_CLOSED.test(s) && !NOT.test(s)) return 'missionClosed';
  { const c = s.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim(); // the owner's second queue, item 5 (39a): a negated one is a claim too ("nothing is waiting")
    if (WAITING_CLAIM.test(c)) return 'waiting';
    if (LEFT_CLAIM.test(c)) return 'left';
    if (CHECK_CLAIM.test(c)) return 'check';
    if (REVIEW_CLAIM.test(c) && /\b(?:daily|evening|day|days|todays) review\b|\breview (?:of )?(?:your|the|my) day\b|\breview of today\b/.test(c) && !NOT.test(c)) return 'review'; }
  if (context && /^(?:all )?(?:done|sorted|marked|ticked off|crossed off|removed|cleared)\b/.test(s.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim()) && !NOT.test(s)) return 'todo';
  const m = SAID_DONE.exec(s.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' '));
  if (!m) return null;
  const before = s.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').slice(0, m.index + m[0].length);
  if (NOT.test(before)) return null;
  return context || MARK_VERBS.test(s) || aboutList(s, titles) ? 'todo' : null;
}

/**
 * emit(text): where the text goes on (the reply's stream). titles(): the to-dos' titles. log(kind, data). asked: his
 * words in this request (asking to change the list makes "Done." a claim).
 * → { push(text), tool(name, ok), flush(), end(), held() }
 *   push: text as it streams; tool: a tool's result in this request (ok: it didn't fail); flush: the end of a turn
 *   (a sentence still open goes on); end: the request ended normally: what is still held is replaced, one line a kind.
 */
export function createClaimGate({ emit, titles = () => [], log = () => {}, asked = '' }) {
  let buf = '';
  const queue = []; // [{ text, kind }]: the sentences not yet gone on, in order; kind: an unbacked claim's, or null
  const done = new Set(); // the kinds confirmed in this request
  let said = false; // something has gone on already: a line put after it is spaced from it
  let lastOut = '';
  let gap = false; // the app's line went on last: what follows it is spaced from it
  const out = (text) => { if (!text) return; const t = gap && /^\S/.test(text) ? ` ${text}` : text; emit(t); lastOut = t; gap = false; if (text.trim()) said = true; };
  // The reply so far, or what he asked, is about the list or the calendar.
  let about = (() => { try { return aboutList(asked, titles()) || ASKED_CHANGE.test(flat(asked)); } catch { return false; } })();
  /** What can go on goes, in order: everything up to the first claim nothing has backed yet. */
  const drain = () => { while (queue.length && (!queue[0].kind || done.has(queue[0].kind))) out(queue.shift().text); };
  function sentence(text) {
    let kind = null;
    try { const t = titles(); kind = claimOf(text, t, { context: about }); about ||= aboutList(text, t); } catch { kind = null; }
    queue.push({ text, kind });
    drain();
  }
  function push(text) {
    buf += String(text ?? '');
    for (;;) {
      const m = /[.!?…]+["'”’)\]]*(?=\s)|\n/u.exec(buf);
      if (!m) break;
      let end = m.index + m[0].length;
      while (end < buf.length && /\s/.test(buf[end]) && buf[end] !== '\n') end++;
      if (buf[end] === '\n') end++;
      sentence(buf.slice(0, end));
      buf = buf.slice(end);
    }
  }
  function tool(name, ok) {
    if (!ok) return;
    for (const [kind, set] of Object.entries(CONFIRMS)) if (set.has(name)) done.add(kind);
    drain();
  }
  function flush() { const t = buf; buf = ''; if (t) sentence(t); }
  /** The request ended normally: each claim nothing backed is replaced, in its place, by its kind's line (once). */
  function end() {
    flush();
    const kinds = [];
    while (queue.length) {
      const q = queue.shift();
      if (!q.kind || done.has(q.kind)) { out(q.text); continue; }
      if (kinds.includes(q.kind)) continue;
      kinds.push(q.kind);
      log('claim_replaced', { kind: q.kind });
      out(`${said && !/\s$/.test(lastOut) ? ' ' : ''}${CLAIM_LINES[q.kind]}${/\n$/.test(q.text) ? '\n' : ''}`); gap = !/\n$/.test(q.text);
    }
    return kinds;
  }
  return { push, tool, flush, end, held: () => queue.filter((q) => q.kind && !done.has(q.kind)).map((q) => q.kind) };
}
