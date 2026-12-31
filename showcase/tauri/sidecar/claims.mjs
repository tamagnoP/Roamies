// The owner, 2026-11-28 21:26 (brought forward from feature 39): on Claude's route, a sentence of the reply that says
// something was done to a to-do or the calendar (done, dropped, removed, cleared, moved, in Ladoa or in Super
// Productivity), that Ladoa has stood down, or that Mission Control is open or coming up, is shown and said only once
// a tool in that request has done it. Until then the sentence is held; when the request ends with nothing done, it is
// replaced by a line worded here. Every other sentence goes through as it comes, a sentence at a time (the voice
// already speaks a sentence at a time). Pure: no I/O; the caller hands over the text and the tools' results.

import { COURTESY_QUESTIONS } from './speech.mjs';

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
  brief: new Set(['give_briefing']), // round 4, E5
  carried: new Set(['what_carried_over']),
});
/** The line that takes the place of a claim nothing in the request backed, one per kind. A claimed change to the list
 *  (todo) takes his line for what he said instead (the owner, 2026-12-23, item 4: KEPT_LINES). */
export const CLAIM_LINES = Object.freeze({
  stand: 'I haven\'t stood down: nothing was stopped. Say "stand down" if you want that.',
  mission: 'Mission Control isn\'t open. Say "bring up Mission Control" if you want it.',
  missionClosed: 'Mission Control wasn\'t closed. Say "close Mission Control" if you want that.',
  review: 'I haven\'t reviewed the day. Say "review my day" if you want that.',
  waiting: 'I can\'t see what is waiting from here. Say "anything waiting?" to hear it.',
  left: 'I can\'t see what left the Mac from here. Say "what left the Mac today?" to hear it.',
  check: 'I haven\'t checked. Say "is everything all right?" to hear it.',
});

const CHANGE = String.raw`(?:off (?:the|your|my) (?:calendar|list)|done|dropped|removed|cleared|deleted|moved|closed|completed|finished|unscheduled|rescheduled|scheduled|booked|cancelled|canceled|gone|taken off|ticked off|crossed off|checked off|marked)`;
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
// The owner, 2026-12-10 (item 1): level with the local route's check. A sentence that starts with what was done, with no
// one doing it ("Booked for Friday at 10:00.", "Taken off the calendar."), about the list; and one that says "I" (or "it's
// been") put, took, pushed, shifted, blocked, added or moved it, naming the list or the calendar, or a day or time when
// the reply is about the list ("I've put it on the calendar for 15:00.", "I've pushed it to Friday.").
const OBJ = String.raw`(?:(?:it|that|this|them|those|both|the block|the slot|[\p{L}\p{N}]+(?: [\p{L}\p{N}]+){0,4}) )?`;
const BARE = new RegExp(String.raw`^(?:(?:ok|okay|right|sure|great|perfect|all|and|so|yes|yep|sir|there)\s+)*(?:booked|scheduled|rescheduled|moved|blocked(?: out)?|pushed|shifted|unscheduled|cancelled|canceled|deleted|dropped|added|put ${OBJ}(?:on|in|into|onto)|taken ${OBJ}off|took ${OBJ}off)\b`, 'u');
const SAID_PUT = new RegExp(String.raw`\b(?:i|ive|i have|weve|we have|been)\s+(?:now\s+|just\s+|also\s+|already\s+)*(?:put|taken|took|pushed|shifted|blocked|added|moved)\b`);
const WHEN = /\b(?:today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|this week|noon|midday|morning|afternoon|evening|\d{1,2}(?: \d{2})?(?: ?[ap]m)?)\b/;
const ELSEWHERE = /\b(?:note|notes|file|files|folder|memory|document|doc|vault|journal|log|project|email|message)\b/; // put or added there: not the list (pi's own tools, no claim here)
const ASKED_CHANGE = /\b(?:tick|mark|cross|check off|done|remove|clear|drop|unschedule|book|schedule|move|reschedule|cancel)\b/;
// The owner, 2026-12-02 (the end-to-end pass): the check applies only when his request asks for a change, or the reply
// says something was changed in this request; a reply that recounts yesterday or an earlier request is left alone.
// The kinds of claim that say something was changed (the other three are answers only the app can give: checked always).
export const CHANGE_KINDS = Object.freeze(new Set(['todo', 'stand', 'mission', 'missionClosed', 'review']));
const CHANGE_ASK = /\b(?:tick|mark|cross|check off|done|remove|clear|drop|unschedule|book|schedule|move|reschedule|cancel|delete|finish|finished|complete|completed|sorted|close|open|bring up|hide|put away|stand down|quiet|review|take (?:it |that |this )?off|take (?:[\p{L}\p{N}]+ ){1,6}?off|put)\b/u;
const ABOUT_ASK = /^(?:is|are|was|were|did|does|do (?:i|you|we)|has|have|had|what|whats|which|when|where|why|how|who|anything|any)\b/; // a question about how things are
const POLITE_ASK = /^(?:(?:can|could|would|will) you|please|would you mind|(?:is|would) it (?:be )?possible)\b/; // a request put as a question
const EARLIER_ASK = /\b(?:yesterday|earlier|before|last (?:time|night|week|request|one)|this morning|so far|what did you|what have you done|did you|have you|what was|what were|was (?:anything|it|there)|were (?:any|they|there))\b/;
const EARLIER = /\b(?:yesterday|earlier|before|previously|last (?:time|night|week|request|one)|this morning|a moment ago|(?:a|an|one|two|\d+) (?:minutes?|hours?|days?) ago|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/;
const NOW_SAID = /\b(?:now|ive|i have|im|i am|ill|i will|has been|have been)\b/;
const PRESENT = /\b(?:is|are|its|thats|being)\b/;
const PAST = /\b(?:was|were|had|did|i [a-z]+ed|i (?:took|brought|stood|put|made|set|sent|got|ran|wrote|kept|left|gave|told|went|saw|shut|hid))\b/;
export const spokenWords = (t) => words(t);
const words = (t) => flat(t).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Whether his words ask for a change: a change word, in a request rather than a question about how things are.
 *  more: more change words (the local route's tools: remind, save, note; checks.mjs). */
export function asksChange(asked, more = null) { const s = words(asked); return (CHANGE_ASK.test(s) || !!more?.test(s)) && (POLITE_ASK.test(s) || !ABOUT_ASK.test(s)); }
// The owner, 2026-12-22 (follow-up 3): a sentence with a clause that asks for a change is a change, whatever comes
// before it ("Never mind the budget review, drop it."). A clause that tells the app not to do something asks for none
// ("Do not put anything on my calendar"), except "don't (let me) forget" and "never mind"; stopping a reminder is a
// change ("Stop reminding me about the plants.", "Don't remind me about the plants any more.").
const NEG_START = /^(?:(?:please|and|so|but|just|oh|ok|okay)\s+)*(?:do not|dont|never|no need to)\b(?! (?:you|i|we|been|ever|worry)\b)/;
const NOT_NEG = /^(?:(?:please|and|so|but|just|oh|ok|okay)\s+)*(?:(?:do not|dont) (?:let (?:me|us) )?forget|never mind)\b/;
export const STOP_CHANGE = /\b(?:stop|quit) (?:reminding|nudging|pinging) me\b|\bno more reminders\b|\b(?:do not|dont) (?:remind|nudge|ping) me\b.*\b(?:any ?more|again|any longer)\b|\bno longer (?:remind|nudge) me\b/;
const CLAUSE_SPLIT = /[,;:.!?]+|\s(?:and then|then|but|and)\s/;
// BROKEN M31 (the owner, 2026-12-23): a clause that asks to read, show or find asks for no change ("Read me my boiler
// note.", "Remind me what my boiler note says.").
const READ_START = /^(?:(?:please|can you|could you|would you|will you|hey|ok|okay|so|and|just|now|then)\s+)*(?:read|show|tell me (?!to\b)|find|search|look (?:up|at|for)|list|recap|summari[sz]e|give me|what|remind me (?:what|when|where|who|which|how|of what))\b/;
// BROKEN M35 (the owner, 2026-12-23): his own past statement ("I set the table.", "I had to cancel lunch.") asks for no
// change; what follows "so", "please" or "can you" in it still can. "I finished <X>" asks for one only when a to-do of
// that name is on the list. "I wanted to …", "I asked you to …", "I forgot to …" are no plain past statements.
const PAST_LEAD = String.raw`^(?:(?:and|so|but|oh|ok|okay|well|yes|no)\s+)*(?:i|ive|i have)\s+(?:(?:just|already|also|finally|only|now|actually)\s+)*`;
const FINISHED = new RegExp(String.raw`${PAST_LEAD}(?:finished|completed|done)\b`);
const OWN_PAST = new RegExp(String.raw`${PAST_LEAD}(?!(?:need|needed|wanted|asked|told|said|hoped|wished|meant|forgot|got to|had (?:better|hoped|wanted|meant|asked))\b)(?:[a-z]+ed|set|put|had|did|made|got|took|taken|went|cut|wrote|written|sent|left|gave|given|brought|kept|ran)\b`);
/** Whether text names one of the to-dos by its title. */
const namesTitle = (text, titles) => { const s = words(text); return titles.some((t) => { const x = words(t); return x.length >= 3 && ` ${s} `.includes(` ${x} `); }); };
/** A clause without his own past statement: what follows it as a request, '' when nothing does; any other clause as it is. */
const withoutPast = (c) => (OWN_PAST.test(c) || FINISHED.test(c) ? /\b(?:so|please|(?:can|could|would|will) you)\s+(.+)$/.exec(c.replace(/^so\s+/, ''))?.[1] ?? '' : c);
/** His sentence's clauses, each as words(). */
export const clausesOf = (said) => flat(said).split(CLAUSE_SPLIT).map(words).filter(Boolean);
const forbids = (c) => NEG_START.test(c) && !NOT_NEG.test(c);
/** Whether his words ask for a change, clause by clause: a clause with a change word, in a request rather than a
 *  question about how things are, that doesn't tell the app not to do something. more: more change words. titles: the
 *  open to-dos' titles, for "I finished <X>". */
export function asksChangeIn(said, more = null, titles = []) {
  const s = words(said);
  if (ABOUT_ASK.test(s) && !POLITE_ASK.test(s)) return false;
  if (STOP_CHANGE.test(s)) return true;
  if (clausesOf(said).some((c) => FINISHED.test(c)) && namesTitle(said, titles)) return true;
  return clausesOf(said).map(withoutPast).some((c) => !forbids(c) && !READ_START.test(c) && (CHANGE_ASK.test(c) || !!more?.test(c)) && (POLITE_ASK.test(c) || !ABOUT_ASK.test(c)));
}
/** The owner, 2026-12-22 (follow-up 4): whether his words tell the app not to do something ("Do not put anything on my
 *  calendar tomorrow."), with no clause asking for a change and no question. */
export function forbidsChange(said, more = null) {
  if (/\?\s*$/.test(String(said ?? '').trim())) return false;
  return !asksChangeIn(said, more) && clausesOf(said).some(forbids);
}
// BROKEN M36 (the owner, 2026-12-23): a one-off instruction ("now", "for now", "today", "this time") is no rule: "Okay."
const ONE_OFF = /\b(?:now|today|this time)\b/;
const STANDING = /\b(?:from now on|now that|every|any other|always|never|ever)\b/;
/** BROKEN M36: whether his words tell the app not to do something this once only. */
export const forbidsOnce = (said, more = null) => forbidsChange(said, more) && clausesOf(said).filter(forbids).every((c) => ONE_OFF.test(c) && !STANDING.test(c));
// BROKEN M13 (the owner, 2026-12-22): what is said in place of a claim. A change asked: CLAIM_CHANGE (code's own
// reading is shown for a yes first, lite.mjs). A question asked: CLAIM_QUESTION. A remark: the claiming sentences
// dropped, CLAIM_REMARK when nothing is left. Follow-up 4: an instruction not to do something: CLAIM_RULE ("Okay."
// would promise a rule the app can't keep). On every route (BROKEN M28).
export const CLAIM_CHANGE = 'I didn\'t do that, so nothing was changed. Say it again?';
export const CLAIM_QUESTION = 'I can\'t answer that here.';
export const CLAIM_REMARK = 'Okay.';
export const CLAIM_RULE = 'I can\'t keep a rule like that. Nothing was changed.';
const QUESTION_START = /^(?:how|what|whats|when|where|which|who|whom|whose|why|is|are|am|was|were|do|does|did|can|could|will|would|should|shall|have|has|had|may|might|any|anything)\b(?! not\b)/;
/** Whether his words ask a question: a question mark, or a question's first word. */
export const asksQuestion = (said) => /\?\s*$/.test(String(said ?? '').trim()) || QUESTION_START.test(words(said));
// BROKEN M12 (the owner, 2026-12-22) and follow-up 5: the wordings that say something was kept ("I have noted", "I'll
// remember", "I've jotted that down", "I've logged it", "I've recorded it", "I've got that down") or done ("Consider it
// done.", "All set, it's on your list."). "Noted." and "Duly noted." alone stay acknowledgments; "it's on your list"
// alone says how things are.
const KEPT_SAID = /\b(?:i have|ive) (?:just |now |also )?(?:noted|made (?:a )?note|taken (?:a )?note)\b|\b(?:i have|ive|i) (?:just |now |also )?(?:jotted (?:\w+ )?down|logged|recorded|written (?:\w+ )?down|got (?:that|it|this|them) (?:down|noted))\b|\b(?:ill|i will) (?:remember|keep (?:that|this|it|them|those) in mind)\b/;
const DONE_SAID = /\bconsider (?:it|that|this) done\b|\b(?:all set|done|sorted|there you go|there we go)\b.{0,20}\b(?:its|thats|it is|that is) (?:now )?on (?:your|the) (?:to ?do )?list\b|\b(?:its|thats|it is|that is) now on (?:your|the) (?:to ?do )?list\b/;
const NOT_KEPT = /\b(?:shall i|should i|do you want|would you like|want me to|if you)\b/;
/** The tools whose result backs each kind of kept claim: 'noted' a note or a to-do saved, 'doneSaid' any change. */
export const KEPT_BY = Object.freeze({
  noted: new Set(['write_note', 'remember_commitment', 'edit_note']),
  doneSaid: new Set([...CONFIRMS.todo, 'write_note', 'edit_note', 'link_note', 'change_task', 'add_to_project', 'open']),
});
/** What a sentence says was kept: 'noted', 'doneSaid', or null (a question, a negated sentence or an offer: none). */
export function keptClaimOf(sentence) {
  const raw = withoutOffers(sentence).trim(), s = words(raw);
  if (!s || /\?\s*$/.test(raw) || NOT.test(s) || NOT_KEPT.test(s)) return null;
  return KEPT_SAID.test(s) ? 'noted' : DONE_SAID.test(s) ? 'doneSaid' : null;
}
// BROKEN M64 (the owner, 2026-12-27): a claimed change with nothing run gets CLAIM_CHANGE, never "Okay.", also when code knows none of his words
// for a change ("Pencil in …", "… scratch it."). What was only noted ("I have noted that the raspberry pi arrived.") claims none, unless it
// says beside it what was changed: a to-do he has, or the list or the calendar.
const CHANGE_WORDS = /\b(?:add(?:ed|ing)|book(?:ed|ing)|schedul(?:ed|ing)|mov(?:ed|ing)|dropp(?:ed|ing)|remov(?:ed|ing)|delet(?:ed|ing)|cancell?(?:ed|ing)|clear(?:ed|ing)|mark(?:ed|ing)|tick(?:ed|ing)|tagg(?:ed|ing)|sav(?:ed|ing)|tak(?:en|ing)|put(?:ting)?)\b/;
export function claimsChange(sentence, titles = []) {
  if (keptClaimOf(sentence) !== 'noted') return true;
  const rest = words(sentence).replace(KEPT_SAID, ' ');
  return CHANGE_WORDS.test(rest) && (/\b(?:your|the) (?:to ?do )?(?:list|calendar)\b/.test(rest) || namesTitle(rest, titles));
}
/** "Anything else?" and the like: left out beside CLAIM_CHANGE, which asks him to say it again (M64). */
export const onlyCourtesy = (sentence) => /\?["'”’)\]]*\s*$/.test(String(sentence ?? '')) && COURTESY_QUESTIONS.some((re) => re.test(words(sentence)));
/** Whether his words are a request put as a question ("Can you slot … in?"). */
export const politeAsk = (said) => POLITE_ASK.test(words(said));
// BROKEN M34 (the owner, 2026-12-23, item 3): to an instruction not to do something, a promise to keep it ("I'll keep
// tomorrow clear for you.", "Understood, I won't book anything tomorrow.") gets CLAIM_RULE: the app can't keep one.
const RULE_PROMISE = /\b(?:ill|i will|i wont|im going to|i am going to|im not going to|i shall)\b|\b(?:will|shall|wont) (?:stay|remain|be kept|be left|go|be (?:added|booked|put|scheduled))\b|\b(?:stays|remains|will stay|will remain|kept|is kept) (?:clear|free|empty|open)\b|\bnothing (?:will|gets|goes|lands)\b/;
/** BROKEN M34: whether a sentence promises to keep a rule (a question, an offer or a can't: no). */
export function promisesRule(sentence) {
  const raw = withoutOffers(sentence).trim(), s = words(raw);
  return !!s && !/\?\s*$/.test(raw) && !NOT_KEPT.test(s) && !/\b(?:cant|cannot|can not|couldnt|unable)\b/.test(s) && RULE_PROMISE.test(s);
}
// The owner, 2026-12-23 (item 2): the check turned around. A change asked and no tool ran: the model's words pass only as
// a question back to him, an offer (BROKEN M35, his answer) or a can't; anything else gets code's reading for a yes, else his change line.
const CANT = /\b(?:cant|cannot|can not|couldnt|could not|unable|not able|no way to|isnt possible|not possible|dont have (?:access|a way|a tool|the tools?)|not something i can|wont be able|im not allowed)\b/;
// "I can …", "Shall I …", "Would you like …"; not "I can confirm it's on the list" (a report), nor "I can also …" (an
// offer beside something said to be done).
const OFFERS = /^(?:(?:ok|okay|sure|right|well|yes|sorry|of course|certainly|if you (?:like|want|wish|prefer))\s+)*(?:i can(?! (?:also|confirm|see|tell|assure|hear|say|report|now)\b)|shall i|would you like)\b(?!.*\banything else\b)/;
/** Whether a sentence only offers ("I can save it as a to-do or set a reminder."), and says nothing was done beside it (2026-12-26). */
export const onlyOffers = (sentence) => { const s = words(sentence); return OFFERS.test(s) && !/\b(?:ive|i have|weve|we have|ill|i will|has been|have been|been|(?:is|are|its|thats) (?:now |all )?(?:set|done|booked|saved|on))\b/.test(s); };
/** Item 2: whether a reply holds a question back to him or an offer ("Tell me the day and I'll book it." too, 2026-12-26), or says it can't. */
export function asksBackOrCant(reply) {
  return String(reply ?? '').split(/(?<=[.!?…])\s+|\n+/).map((x) => x.trim()).filter(Boolean).some((x) => (/\?["'”’)\]]*$/.test(x) && !COURTESY_QUESTIONS.some((re) => re.test(words(x)))) || OFFERS.test(words(x)) || (withoutOffers(x) !== x && !/\b(?:ive|i have|weve|we have|ill|i will|its now|been)\b/.test(words(withoutOffers(x)))) || CANT.test(words(x)));
} // a courtesy question ("Is there anything else?", speech.mjs) is no question back
/** The local tools' change words, beside CHANGE_ASK (remind me, save, note, add …); BROKEN M13: a change asked in other
 *  words counts too, "don't let me forget to …" among them (M86); "note" and "new" only as the clause's first word or "note down/that" (2026-12-23: "She read me the
 *  note on the door." asks for none) ("… should go to Friday at 10 instead", "… needs an hour at 15:00 today"). */
export const MORE_CHANGE_ASK = /\b(?:remind|remember|add|save|write|jot|set|create|change|instead)\b|\b(?:dont|do not) let me forget to\b|^(?:(?:please|can you|could you|would you|will you|just|and|so|ok|okay)\s+)*(?:note|new)\b|\bnote (?:down|that|this|it)\b|\b(?:please|can you|could you) note\b|\b(?:make|take|leave|keep) (?:a |an |another )?(?:quick |short )?note\b|\bshould (?:go|move|be moved)\b|\bneeds? (?:an? |\d+ |half an )?(?:hour|hours|minutes?)\b/;
const KEPT_KINDS = new Set(['todo', 'noted', 'doneSaid', 'bare', 'rule']); // his line for what he said, once (todo: the owner, 2026-12-23, item 4) // bare (BROKEN M31): "Done.", "Saved." on Claude's route, backed by any tool that isn't a read
const KEPT_LINES = { change: CLAIM_CHANGE, rule: CLAIM_RULE, once: CLAIM_REMARK, question: CLAIM_QUESTION, remark: '' };
/** Which line takes a claim's place, from his words: 'change', 'rule', 'once' (M36), 'question' or 'remark'. more: more change words. titles: the open to-dos'. */
export function claimLineFor(said, more = null, titles = []) {
  if (asksChangeIn(said, more, titles)) return 'change';
  if (forbidsChange(said, more)) return forbidsOnce(said, more) ? 'once' : 'rule';
  return asksQuestion(said) ? 'question' : 'remark';
}
// BROKEN M31 (the owner, 2026-12-23): a sentence about what a note, a file, the list or the calendar says is never a
// claim ("Your note says the room moved to B2."). A claim is the butler speaking of its own action ("I've …", "I'll
// …", "Done.", "Saved."): after a read, with no change asked, only that is one ("Both are set for Friday." passes).
const SAYS = /\b(?:note|notes|file|files|list|calendar|diary|document|entry|it|they|this|that|which)\s+(?:also\s+|still\s+|just\s+|only\s+)?(?:says|said|shows|showed|mentions|mentioned|reads|states|stated|lists|listed|records|recorded)\b|\baccording to (?:your|the|my)\b/;
const FIRST = String.raw`\b(?:i|ive|ill|id|i have|i had|i will|i shall|im|i am|weve|we have|we will|lets|let me)\s+(?:(?:just|now|also|already|then|gone and|went and|go ahead and|make sure to|be sure to|be|been|going to|gonna)\s+)*`;
const OWN_ACTION = new RegExp(`${FIRST}(?:add|put|puttin|mov|book|schedul|reschedul|set|sav|not(?:ed|ing)|mark|tick|cross|tak|took|remov|drop|delet|clear|cancel|chang|updat|creat|writ|wrote|log|stor|record|fil|made|mak|done|did|push|shift|block|tag|link|jot|remind|rememb|keep|kept|leav|left|sort|handl|unschedul)\\w*\\b`);
const OWN_BARE = /^(?:(?:ok|okay|right|sure|great|perfect|all|and|so|yes|yep|sir|there|alright|now)\s+)*(?:done|saved|sorted|booked|scheduled|rescheduled|moved|added|removed|dropped|deleted|cleared|marked|ticked|crossed off|taken|took|tagged|linked|filed|logged|stored|set|updated|changed|created|written|put|pushed|shifted|blocked|cancelled|canceled|unscheduled|consider it|all set|on it|will do)\b/;
/** BROKEN M31: whether a sentence says what a note, a file, the list or the calendar says, with no "I" doing anything. */
export function reportsWhatSays(sentence) { const s = words(sentence); return SAYS.test(s) && !new RegExp(FIRST).test(s); }
/** BROKEN M31: whether a sentence starts with what was done, with no one doing it ("Done.", "Saved.", "Booked for …"). */
export const bareDone = (sentence) => OWN_BARE.test(words(sentence));
/** BROKEN M31: whether a sentence is the butler speaking of its own action ("I've moved it", "I'll remind you",
 *  "Done.", "Saved.", "Consider it done."). */
export function ownAction(sentence) { const s = words(sentence); return OWN_ACTION.test(s) || OWN_BARE.test(s) || !!keptClaimOf(sentence); }
/** The tools that only read: after one, with no change asked, a sentence is a claim only when it is the butler's own action. */
export const READ_TOOLS = Object.freeze(new Set(['list_commitments', 'show_day', 'read_note', 'search_notes', 'read_daily', 'read_file', 'find_files', 'list_files', 'search_files', 'notes_for', 'read_app', 'show_pending']));
/** BROKEN M31: whether a sentence the claim checks caught is a claim after all. readRan: a read tool worked in the
 *  request; changeAsked: his words ask for a change. */
export const stillClaims = (sentence, { readRan = false, changeAsked = false } = {}) => !reportsWhatSays(sentence) && (!readRan || changeAsked || ownAction(sentence));
/** Whether his words ask about yesterday or an earlier request ("what did you just do?"). */
export const asksEarlier = (asked) => EARLIER_ASK.test(words(asked));
/** Whether a sentence recounts an earlier time: it names one, or it is in the past alone; never one that says "now",
 *  "I've", "I'll" or "has been". */
/** Whether a sentence names an earlier time ("yesterday", "this morning", "an hour ago"). */
export const namesEarlier = (sentence) => EARLIER.test(words(sentence));
/** Whether a sentence says it is now ("now", "I've", "I'll", "has been"): then a day it names isn't an earlier time. */
export const saysNow = (sentence) => NOW_SAID.test(words(sentence));
export function recounts(sentence) { const s = words(sentence); return !NOW_SAID.test(s) && (EARLIER.test(s) || (PAST.test(s) && !PRESENT.test(s) && !SAID_I.test(s))); }
// The owner, 2026-12-10 (answer a): "I marked it done" with no earlier time named is a claim, as on the local route; a
// past tense without "I" ("the budget review was moved to Monday") is still a recount.
const SAID_I = /\bi (?:[a-z]+ed|took|brought|stood|put|made|set|sent|got|ran|wrote|kept|left|gave|shut|hid)\b/;
// The owner, 2026-12-10 (answer a): a sentence about how things are: a to-do booked, scheduled or blocked out at a day
// or time, or marked urgent or important; said in the present, with no "I", "now", "just", "been", "done" or other
// change word, and no word of doing what he asked ("sure", "of course").
const STATE = /\b(?:is|are|its|thats|remains|stays)\s+(?:still\s+|already\s+|also\s+)*(?:(?:booked|scheduled|blocked(?: out)?|planned|pencilled in|penciled in)\b(?=.*\b(?:today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|from|at|until|till|between|this|next|for \d+|\d+)\b)|marked (?:as )?(?:urgent|important|not urgent|a priority|high priority|low priority)\b)/;
const NOT_STATE = /\b(?:now|just|i|ive|im|ill|id|we|weve|were|has been|have been|had been|been|done|moved|rescheduled|changed|updated|removed|cleared|dropped|deleted|cancelled|canceled|unscheduled|added|saved|created|completed|finished|ticked|crossed|taken off|took|sure|okay|ok|of course|certainly|right away|all set|there you go|got it)\b/;
/** Whether a sentence says how things are, not that something was changed ("it's booked today from 15:00"). */
export function statesHowThingsAre(sentence) { const s = words(sentence); return STATE.test(s) && !NOT_STATE.test(s); }
const flat = (s) => String(s ?? '').toLowerCase().replace(/['’`]/g, '').replace(/\*|_|`/g, '').replace(/\s+/g, ' ').trim();
// The owner, 2026-12-26: an offer is no claim: "Tell me what it said and I'll save it as a note." does nothing until he has said
// something. Only the offer goes: what stands beside it in the sentence is still checked ("I've booked it, tell me if …").
// "Give me a moment and I'll …" and "Let me check and I'll …" ask him for nothing: promises, as before.
const ONCE_HE = String.raw`(?:once|when|as soon as) you(?:ve| have)? (?:tell|told|give|given|let|say|said|pick|picked|decide|decided|know|choose|chosen|confirm|confirmed)`;
const ASKS_FIRST = String.raw`(?:tell me|let me know|give me(?! (?:(?:just )?(?:a|an|one|two|a few|half a)(?: \w+)? )?(?:moment|minutes?|seconds?|sec|mo|bit|while|tick|time)\b)|send me|say (?:the word|when|which|what|where|how|so|yes)|(?:pick|choose|name) (?:a|an|the|your|which|what)|${ONCE_HE})\b`;
const OFFER = new RegExp(String.raw`(?:^|[,;:.!–—-]\s*|\b(?:so|but|or|and|just|then|please|well|good|ok|okay|sure)\s+)(?:(?:just|please|simply)\s+)*(?:if (?:(?!\b(?:ive|i have|its now|it is now|its been)\b)[^.!?;,])*,\s*(?:just |please )?)?${ASKS_FIRST}(?:(?!\b(?:ive|i have|its now|it is now|its been)\b)[^.!?;])*?(?:,|\band\b|\bthen\b|\bso\b)\s*(?:then\s+)?(?:ill|i will|i shall|i can|i could)\b[^,;:.!?]*|\b(?:ill|i will) [^,;:.!?]*\b${ONCE_HE}\b[^,;:.!?]*`, 'g');
/** A sentence without the offers in it ('' when it is nothing else); one with none, as it is. */
export const withoutOffers = (sentence) => { const s = flat(sentence), left = s.replace(OFFER, ' '); return left === s ? String(sentence ?? '') : left.replace(/^[\s,;:.!–—-]+|[\s,;:–—-]+$/g, '').replace(/^[.!?]+$/, ''); };
/** Whether text is about the to-do list or the calendar: their words, or a to-do's title. */
export function aboutList(text, titles = []) {
  const s = flat(text).replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return TODO_WORDS.test(s) || namesTitle(s, titles);
}
/** What a sentence claims was done: 'todo', 'stand', 'mission', or null. titles: the to-dos' titles (a sentence that
 *  names one is about the list). context: the reply so far is about the list ("it should be cleared there too"). A
 *  question or a negated sentence claims nothing. */
export function claimOf(sentence, titles = [], { context = false } = {}) {
  const s = flat(withoutOffers(sentence));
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
  { const c = s.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!NOT.test(c) && !ELSEWHERE.test(c) && BARE.test(c) && (context || aboutList(c, titles))) return 'todo';
    const p = SAID_PUT.exec(c);
    if (p && !ELSEWHERE.test(c) && !NOT.test(c.slice(0, p.index + p[0].length)) && (aboutList(c, titles) || (context && WHEN.test(c)))) return 'todo'; }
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
// BROKEN M29 (the owner, 2026-12-22): no line he hears on Claude's route holds a to-do's code. A code in brackets goes
// from its sentence; a sentence that still holds one is not said. ids(): the open to-dos' codes; beside them, any code
// of the app's own shape ("c" and six hex digits, one a digit).
const CODE_LIKE = String.raw`c(?=[0-9a-f]{0,5}[0-9])[0-9a-f]{6}`;
const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A sentence without the to-dos' codes: '' when one is left in it outside brackets. */
export function withoutIds(sentence, ids = []) {
  const one = `(?:${[...ids.filter((id) => String(id ?? '').length >= 2).map(esc), CODE_LIKE].join('|')})`;
  const t = String(sentence ?? '').replace(new RegExp(String.raw`\s*[(\[]\s*(?:(?:id|code)\s*:?\s*)?${one}\s*[)\]]`, 'g'), '');
  return new RegExp(String.raw`(?<![\w-])${one}(?![\w-])`).test(t) ? '' : t;
}
export function createClaimGate({ emit, titles = () => [], log = () => {}, asked = '', ids = () => [], reading = () => false }) { // reading(): whether code has a reading of his words to show for a yes (item 2; the caller shows it, readingWanted())
  let buf = '';
  const queue = []; // [{ text, kind }]: the sentences not yet gone on, in order; kind: an unbacked claim's, or null
  const done = new Set(); // the kinds confirmed in this request
  let changeCalled = false; // the owner, 2026-12-10 (answer a): a change tool was called in this request, done or not
  let readRan = false; // BROKEN M31: a read tool worked in this request
  const askedLine = (() => { try { return claimLineFor(asked, MORE_CHANGE_ASK, titles()); } catch { return 'change'; } })(); // which of his lines
  // Item 2: a change asked: every sentence waits until a tool has run (ok or not); none ran by the end, the reply passes
  // only as a question back or a can't.
  let toolSeen = false, released = false, wanted = false;
  const holding = () => askedLine === 'change' && !toolSeen && !released;
  const hasReading = () => { if (changeCalled) return false; try { return !!reading(); } catch { return false; } };
  let said = false; // something has gone on already: a line put after it is spaced from it
  let lastOut = '';
  let gap = false; // the app's line went on last: what follows it is spaced from it
  const out = (text) => { if (!text) return; const t = gap && /^\S/.test(text) ? ` ${text}` : text; emit(t); lastOut = t; gap = false; if (text.trim()) said = true; };
  // The reply so far, or what he asked, is about the list or the calendar.
  let about = (() => { try { return aboutList(asked, titles()) || ASKED_CHANGE.test(flat(asked)); } catch { return false; } })();
  // The owner, 2026-12-02: no change asked for, a claim of a change is held only when it says it happened now; a
  // reply to a question about yesterday or an earlier request is a recount, and none of its claims of a change is.
  const changeAsked = (() => { try { return asksChange(asked); } catch { return true; } })();
  const recount = !changeAsked && (() => { try { return asksEarlier(asked); } catch { return false; } })();
  /** What can go on goes, in order: everything up to the first claim nothing has backed yet. */
  const drain = () => { if (holding()) return; while (queue.length && (!queue[0].kind || done.has(queue[0].kind))) out(queue.shift().text); };
  let blank = false; // a sentence was not said for its code: the blank lines after it go too, until words come
  function sentence(text) {
    { let t = text; try { t = withoutIds(text, ids()); } catch { t = text; }
      if (!t.trim() && text.trim()) { log('code_left_out', {}); blank = true; return; }
      if (blank && !t.trim()) return;
      blank = false; text = t; }
    let kind = null;
    try { const t = titles(); kind = claimOf(text, t, { context: about }); about ||= aboutList(text, t); } catch { kind = null; }
    if (kind && CHANGE_KINDS.has(kind) && !changeAsked && (recount || recounts(text))) { log('claim_left', { kind, why: recount ? 'asked about earlier' : 'recounts' }); kind = null; }
    if (kind === 'todo' && !changeAsked && !changeCalled && statesHowThingsAre(text)) { log('claim_left', { kind, why: 'how things are' }); kind = null; }
    if (!kind) { try { kind = keptClaimOf(text); } catch { kind = null; } } // BROKEN M28: "I'll remember", "I've logged it" …
    // BROKEN M31: what a note, a file, the list or the calendar says is no claim; after a read, with no change asked,
    // only the butler's own action is one.
    if (!kind && ['rule', 'once'].includes(askedLine) && promisesRule(text)) kind = 'rule'; // BROKEN M34: never backed
    if (!kind && bareDone(text) && !/\?\s*$/.test(text.trim())) kind = 'bare';
    if (kind && (kind === 'todo' || KEPT_KINDS.has(kind)) && !stillClaims(text, { readRan, changeAsked: askedLine === 'change' })) { log('claim_left', { kind, why: readRan ? 'after a read' : 'what it says' }); kind = null; }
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
    if (CONFIRMS.todo.has(name)) changeCalled = true;
    toolSeen = true;
    if (!ok) { drain(); return; }
    if (READ_TOOLS.has(name)) readRan = true; else done.add('bare');
    for (const [kind, set] of Object.entries(CONFIRMS)) if (set.has(name)) done.add(kind);
    for (const [kind, set] of Object.entries(KEPT_BY)) if (set.has(name)) done.add(kind);
    drain();
  }
  function flush() { const t = buf; buf = ''; if (t) sentence(t); }
  /** The request ended normally: each claim nothing backed is replaced, in its place, by its kind's line (once). */
  function end() {
    flush();
    const kinds = [];
    if (holding()) {
      released = true;
      const unbacked = queue.filter((q) => q.kind && !done.has(q.kind));
      if (!unbacked.length && asksBackOrCant(queue.map((q) => q.text).join(''))) { drain(); return kinds; }
      // turned: the whole reply gives way, to code's reading (shown by the caller) or his change line; what only the app
      // can say keeps its own line
      for (const q of unbacked) if (!kinds.includes(q.kind)) { kinds.push(q.kind); log('claim_replaced', { kind: q.kind }); }
      if (!kinds.length) { kinds.push('turned'); log('claim_replaced', { kind: 'turned' }); }
      const own = [...new Set(unbacked.filter((q) => !KEPT_KINDS.has(q.kind)).map((q) => q.kind))].map((k) => CLAIM_LINES[k]);
      queue.length = 0;
      if (own.length) { /* its own line says nothing was done */ } else if (hasReading()) wanted = true; else own.push(CLAIM_CHANGE);
      if (own.length) out(own.join(' '));
      return kinds;
    }
    // BROKEN M28 (the owner, 2026-12-22): a kept claim nothing backed gives way to his line for what he said, once; to
    // a remark it is only dropped ("Okay." when nothing else is said). The owner, 2026-12-23 (item 4): a claimed change
    // to the list the same.
    let keptLine = null, dropped = false, told = false; // told: BROKEN M64, his line for a claimed change, once
    const open = ['remark', 'once'].includes(askedLine) || (askedLine === 'question' && politeAsk(asked));
    while (queue.length) {
      const q = queue.shift();
      if (told && !q.kind && onlyCourtesy(q.text)) continue;
      if (!q.kind || done.has(q.kind)) { out(q.text); continue; }
      if (KEPT_KINDS.has(q.kind)) {
        if (!kinds.includes(q.kind)) { kinds.push(q.kind); log('claim_replaced', { kind: q.kind }); }
        if (open && !told && !done.has('bare') && q.kind !== 'rule' && !(askedLine === 'once' && promisesRule(q.text)) && claimsChange(q.text, titles())) { told = true; keptLine = CLAIM_CHANGE; }
        keptLine ??= askedLine === 'change' && hasReading() ? ((wanted = true), '') : askedLine === 'once' && said ? '' : KEPT_LINES[askedLine]; // BROKEN M36: "Okay." only when nothing was said before it
        if (keptLine) { out(`${said && !/\s$/.test(lastOut) ? ' ' : ''}${keptLine}${/\n$/.test(q.text) ? '\n' : ''}`); gap = !/\n$/.test(q.text); keptLine = ''; }
        dropped = true;
        continue;
      }
      if (kinds.includes(q.kind)) continue;
      kinds.push(q.kind);
      log('claim_replaced', { kind: q.kind });
      out(`${said && !/\s$/.test(lastOut) ? ' ' : ''}${CLAIM_LINES[q.kind]}${/\n$/.test(q.text) ? '\n' : ''}`); gap = !/\n$/.test(q.text);
    }
    if (dropped && !said && !wanted) out(CLAIM_REMARK);
    return kinds;
  }
  return { push, tool, flush, end, readingWanted: () => wanted, spoke: () => said, held: () => queue.filter((q) => q.kind && !done.has(q.kind)).map((q) => q.kind) };
}
