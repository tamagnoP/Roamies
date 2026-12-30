// BROKEN M80 (the owner, 2026-12-28): a sentence that forbids a change ("don't …", "do not …", "never …") never gets a change shown or
// saved, on any route, whatever tool a model calls, a note included. Asked before anything is shown or written: in the runner of the
// local model, Venice's and code's own calls (lite.mjs createLiteRunner), and before every tool of Claude's (sidekick.mjs).
// The exception: what he asks for by forbidding ("Don't let me miss the dentist", "Don't let anyone book me on Friday from two to four").
// Only what keeps or adds it may then be shown, never the opposite. In doubt nothing is shown, and he hears that nothing was changed.
// Pure: no I/O.
import { CLAIM_RULE, NOT_SAVED, readTimes } from './checks.mjs';
import { STOP_CHANGE, forbidsOnce, spokenWords } from './claims.mjs';

/** The tools that change something: his list, his calendar, his notes, his memory, an app, or work handed over. The others read or show. */
export const CHANGING = Object.freeze(new Set(['remember_commitment', 'update_commitment', 'forget_fact', 'schedule_block', 'move_block', 'unschedule_block', 'plan_day', 'set_priority', 'sort_tasks', 'sync_todos', 'change_task', 'add_to_project', 'item_dealt_with',
  'write_note', 'edit_note', 'undo_note_edit', 'link_note', 'open', 'act_in_app', 'ask_pi', 'stop_pi', 'switch_project', 'stand_down', 'review_day']));
/** What may be shown for a thing he asks to be kept: added, given its time, or written down. */
const keeps = (tool, status) => ['remember_commitment', 'schedule_block', 'write_note'].includes(tool) || (tool === 'update_commitment' && !status);

const LEAD = '^(?:(?:please|and|so|but|just|oh|ok|okay|no|yes|well|right|hey|actually|listen|ladoa|jarvis|sir|then|now|also)\\s+)*';
const NEG = '(?:do not|dont|never)';
const VERBS = 'add|put|book|schedule|reschedule|move|shift|push|bring|cancel|drop|delete|remove|clear|mark|tick|cross|check off|take|cut|shorten|change|set|make|create|save|write|note|jot|log|record|remind|nudge|tag|untag|link|edit|update|unbook|unschedule|unblock|block|plan|sort|open|send|hand|touch|forget to';
// Where he forbids: a clause that opens with it, or has it right before what would change something, whoever says so ("Marco said don't book the room").
const OPENS = new RegExp(`${LEAD}(?:${NEG}|no need to)\\b(?! (?:you (?!dare\\b|ever\\b)|i\\b|we\\b|been\\b|worry\\b|panic\\b|laugh\\b|get me wrong\\b))`);
const WITHIN = new RegExp(`\\b(?:${NEG}|must not|mustnt|should not|shouldnt|(?:can|could|would|will) you (?:please )?not|rather you (?:didnt|did not)|(?:you|sure|careful|please|said) not to)\\s+(?:(?:you (?:dare|ever)|ever|even|just|please|go and|go)\\s+)*(?:${VERBS}|let)\\b`);
const WANTS_NONE = /\bi (?:do not|dont) want (?:you to|any|anything|anyone|anybody)\b/;
const WHY_NOT = /\bwhy (?:dont|do not) (?:you|we|i)\b/;
// The exception, by what he says must not happen: that he forgets or misses it, or that somebody takes the time he keeps.
const NOT_FORGET = new RegExp(`\\b${NEG} (?:(?:you |ever )?forget|let me (?:forget|miss|skip|overlook|neglect|oversleep|be late|run late|lose track|sleep (?:through|in|past)))\\s+\\S`);
const LET_ANYONE = new RegExp(`\\b${NEG} let (?:anyone|anybody|people|them|others|the others|everyone|everybody|someone|somebody|the team|the lab|the students|the group) (?:else )?(.+)$`);
const TAKES_TIME = /^(?:book me|(?:take|touch|have|steal|grab|use|claim|fill|get) (?:it|that|this|those|them|me|my time|the time|(?:that|this|those|my) (?:hours?|time|slot|morning|afternoon|evening))|disturb|interrupt|bother)\b(?!.*\b(?:off|away|out)\b)/;
const FOR_WHAT = /\b(?:thats|that is|its|it is|theyre) (?:for|my|the)\b/, TAKES_ANY = /^(?:book|put|schedule|plan) (?:anything|something)\b/;
// Where he asks: a clause that opens with what to do. "Mark is still on it" and "book club is on Friday" don't.
const ASKS = new RegExp(`${LEAD}(?:(?:(?:can|could|would|will) you|please|just|instead|rather|go ahead and|lets|i (?:need|want) you to|(?:i would|id) like you to)\\s+)*(?:${VERBS.replace('|touch|forget to', '')}|stick|pencil|slot|pop|squeeze|fit|scrap|scratch|strike|bin|lose|wipe|ditch|get rid of|let (?:it|that|them) go|give me|hold|reserve|guard|protect|free up|free|swap|hand over)\\b(?! (?:not|sure (?:you|not|that you|nobody|no one))\\b)(?!(?: \\w+){0,2} (?:is|was|are|were|has|had|says|said|wants|will)\\b)`);
const GIVE_TIME = /^(?:.*\bi (?:need|want|would like)|.*\bid like|keep|.*(?<!\bto )\bkeep)\b/;

const PARTS = /([,;.!?]+(?!\d)|:(?!\d)|\s(?:and then|then|but|and)\s)/i;
/** His sentence's clauses, sorted: what he asks for (wants), what he forbids (not), what he asks for by forbidding (kept). What follows a
 *  forbidding clause after "and" or a colon belongs to it: "Don't go in and change it", "Don't add to my note: book the room". */
function sorted(said) {
  const all = spokenWords(said), out = { all, wants: [], not: [], kept: [] };
  let last = '', by = '';
  String(said ?? '').split(PARTS).forEach((x, i) => {
    if (i % 2) { by ||= x.trim().toLowerCase(); return; }
    const c = spokenWords(x);
    if (!c) return;
    const carried = last === 'not' && (by === 'and' || by === ':') && !NEG_ANY.test(c);
    by = '';
    last = carried ? 'not' : asks(c) ? 'wants' : keepsBy(c, String(said), all) ? 'kept' : forbids(c) ? 'not' : '';
    if (last) out[last].push(c);
  });
  return out;
}
const NEG_ANY = new RegExp(`\\b${NEG}\\b`);
const hasLength = (c) => readTimes(c).times.some((x) => x.kind === 'length');
const hasClock = (c) => readTimes(c).times.some((x) => x.kind === 'clock');
const asks = (c) => !NOT_FORGET.test(c) && (ASKS.test(c) || (!OPENS.test(c) && !WITHIN.test(c) && GIVE_TIME.test(c) && (hasLength(c) || (/\bkeep\b/.test(c) && hasClock(c)))));
const forbids = (c) => !WHY_NOT.test(c) && (OPENS.test(c) || WITHIN.test(c) || WANTS_NONE.test(c));
/** Whether a clause of his sentence asks for something by forbidding: kept only when what he fears is that he forgets it, or that the time
 *  he names is taken. A change to what is there ("don't let anyone move the dentist") is no such thing. */
function keepsBy(c, said, all) {
  if (NOT_FORGET.test(c)) return true;
  const m = LET_ANYONE.exec(c);
  if (!m) return false;
  return (TAKES_TIME.test(m[1]) || (TAKES_ANY.test(m[1]) && FOR_WHAT.test(all))) && readTimes(said).times.some((x) => x.kind === 'clock');
}

// What a tool does, in his words: a change he forbids by name isn't what he asks for beside it ("Don't delete it, move it to Friday").
const KIND = {
  dropped: /\b(?:drop|delete|remove|cancel|scrap|scratch|cross|strike|bin|lose|wipe|clear|ditch|get rid)\b/, done: /\b(?:mark|tick|cross|check|finish|done|complete)\b/, due: /\b(?:due|deadline)\b/,
  schedule_block: /\b(?:book|schedule|block|calendar|diary|slot|pencil)\b/, move_block: /\b(?:move|reschedule|shift|push|change|bring)\b/, unschedule_block: /\b(?:unbook|unschedule|unblock|off|remove|clear|cancel|free)\b/,
  remember_commitment: /\b(?:remind|nudge|list|to ?do|remember)\b/, write_note: /\b(?:note|write|jot|log|record)\b/, edit_note: /\b(?:edit|change|write|note)\b/, open: /\bopen\b/, ask_pi: /\b(?:ask|pi|hand)\b/,
};
const SAME = /\b(?:make|instead|rather|swap)\b/, POINTS = /\b(?:it|that|this|them|those|one)\b/;

/** Whether a clause of his sentence says what to do ("keep that", "get rid of it"), and nothing in it says it is over. */
export const askedIn = (said) => { const { wants, kept } = sorted(said); return kept.length > 0 || wants.some((c) => !/\b(?:was|were|had|ran|went)\b/.test(c)); };
/** Whether a call must be stopped because his sentence forbids it. tool: the tool's name; status: 'done' or 'dropped'; title: the to-do
 *  it is about, when there is one. */
export function stopsChange(said, { tool = '', status = '', title = '' } = {}) {
  if (!CHANGING.has(tool)) return false;
  const { all, wants, not, kept } = sorted(said);
  if (!all || STOP_CHANGE.test(all)) return false;
  if (!not.length && !kept.length) return false;
  if (!wants.length) return not.length ? true : !keeps(tool, status);
  if (!not.length) return false;
  const kind = KIND[tool === 'update_commitment' ? status || 'due' : tool], has = (list, re) => list.some((c) => re.test(c));
  if (kind && has(not, kind) && !has(wants, kind) && !has(wants, SAME)) return true;
  const t = spokenWords(title), names = (list) => list.some((c) => ` ${c} `.includes(` ${t} `));
  return !!t && names(not) && !names(wants) && !has(wants, POINTS);
}
/** What he hears when a call was stopped: for a rule, that the app can't keep one; always that nothing was changed. */
export const forbidLine = (said) => { const { not, kept } = sorted(said); return not.length && !kept.length && !forbidsOnce(said) ? CLAIM_RULE : NOT_SAVED; };
