// Two kinds of sentence that ask for nothing, held at the same place as "don't" (forbids.mjs; the owner, 2026-12-30), on every route and
// whatever tool a model calls: in the runner of the local model, Venice's and code's own calls (lite.mjs createLiteRunner), and before
// Claude's (sidekick.mjs).
//   - Somebody else's giving up is never his ("My sister has given up on the garden fence."): no drop, no "done", no block taken off.
//     Unless he asks for it beside that ("…, so drop it", "… it can go").
//   - A remark never gets a note, shown or saved ("I walked for an hour yesterday."): a note is written, changed or linked only when his
//     words ask for one, or answer a question about one.
// Pure: no I/O.
import { CLAIM_CHANGE, CLAIM_REMARK, MORE_CHANGE_ASK, asksQuestion, claimLineFor, spokenWords } from './claims.mjs';
import { spokenAnswer } from './answers.mjs';
import { askedIn, forbidLine, stopsChange } from './forbids.mjs';
import { hisOwn } from './kinds.mjs';

const plain = (x) => spokenWords(x);
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---- somebody else's giving up
const PARTS = /([,;:.!?]+(?!\d)|\s(?:and then|then|but|and|so|because|since)\s)/i, ME_TOO = /\b(?:so (?:did|do|have|am|will) i|me too|i (?:did|have|do|am) too)\b/;
const GIVES_UP = new RegExp(`\\b(?:${[
  '(?:given|gave|giving|gives|give) up', '(?:dropped|drops|dropping|scrapped|scraps|scrapping|abandoned|abandons|abandoning|cancell?ed|cancels|cancell?ing|ditched|ditching|shelved|binned|axed|quit)',
  'call(?:ed|ing) (?:it |that )?off', '(?:pull|back)(?:ed|ing) out', '(?:got|gotten|getting|gets) rid of', 'let(?:ting)? (?:[\\p{L}\\p{N}]+ ){1,6}(?:go|slide|drop)', 'pull(?:ed|ing) the plug', 'kill(?:ed|ing)', 'decid(?:ed|ing) (?:against|not to)', '(?:lost|losing) (?:interest|patience)', '(?:cross|struck|crossed|crossing) (?:[\\p{L}\\p{N}]+ ){0,6}(?:out|off)',
  '(?:took|taken|taking) (?:[\\p{L}\\p{N}]+ ){1,6}off', '(?:isnt|arent|wasnt|werent|not|no longer|never) (?:really )?(?:doing|writing|finishing|going ahead|carrying on|continuing|interested|bothering|working on)', '(?:is|are) bothering', '(?:isnt|arent|wasnt|werent) going to (?:be )?(?:do|doing|write|writing|finish|finishing|continue|continuing|bother|bothering)',
  '(?:wont|will not|will never|never going to|not going to) (?:be )?(?:do|doing|write|writing|finish|finishing|continue|continuing|bother|bothering)', 'stopped (?:doing|writing|working)', 'walk(?:ed|ing) away', 'changed (?:his|her|their) minds?', 'had enough',
].join('|')})\\b`, 'u');
const PASSIVE = /\b(?:was|were|is|are|been|got|be|being)(?: \w+ly| now| already| just| finally)?$/;
const REPORTS = /^.*\b(?:heard|hear|think|thinks|thought|said|says|say|know|knows|guess|suppose|reckon|told me|tells me|believe|see|saw|apparently|now that|when|if|after|that)\b/;
const HIMSELF = /(?:^|\s)(?:i|ive|im|id|ill|we|weve|well|you|youve)\b|^were\b/, AROUND = /\b(?:the|my|our|a|an|that|this|it|has|have|had|is|are|was|were|been|just|finally|already|also|now|really|all|yet|still|probably|officially|almost|basically)\b/g;
const THEIR = /\b(?:his|her|their|someones|somebodys|everyones)\b/;
const OTHERS_NAME = /\b(?!(?:it|that|this|what|there|here|let|he|she|who|where|how|when|today|tomorrow)['’]s\b)\p{L}+['’]s\b/iu;
/** Whether a clause says that somebody else gave something up. title: the to-do it would change. */
function theirClause(c, title) {
  const s = plain(c), m = GIVES_UP.exec(s);
  if (!m) return false;
  const before = s.slice(0, m.index).trim(), after = s.slice(m.index + m[0].length), t = plain(title).replace(/^(?:the|my|a|an) /, '');
  const mine = REPORTS.exec(before), who = (mine ? before.slice(mine[0].length).trim() : '') || before;
  if (!who || HIMSELF.test(who)) return false;
  if (PASSIVE.test(before) && !/^(?:giving|dropping|scrapping|abandoning|cancell?ing|ditching|calling|pulling|backing|getting|letting|deciding|losing|crossing|taking|walking|bothering|not|no longer)/.test(m[0])) return THEIR.test(who) || OTHERS_NAME.test(c) || /^ (?:\w+ )?by (?!me\b|us\b|\d|(?:mon|tues|wednes|thurs|fri|satur|sun)day\b)/.test(after);
  const rest = (t ? who.replace(new RegExp(`\\b${esc(t)}\\b`), ' ') : who).replace(AROUND, ' ').trim();
  return !!rest;
}
/** Whether his sentence only says that somebody else gave it up: no word of his asks for anything, and he doesn't give it up himself. */
export function elseGivesUp(said, title = '') {
  if (ME_TOO.test(plain(said))) return false;
  const all = String(said ?? '').split(PARTS), parts = [], rest = [];
  let last = false; // "… let it slide and dropped it": who, from the clause before
  all.forEach((c, i) => {
    if (i % 2 || !c.trim()) return;
    last = theirClause(c, title) || (last && /^\s*(?:and|and then|then)\s*$/i.test(all[i - 1] ?? '') && GIVES_UP.exec(plain(c))?.index === 0);
    parts.push(c);
    if (!last) rest.push(c);
  });
  return rest.length < parts.length && !(rest.length && (askedIn(rest.join(', ')) || hisOwn('giveup', rest.join(', '), title)));
}

// ---- a remark, and a note
/** The tools that write a note. */
export const NOTE_TOOLS = Object.freeze(new Set(['write_note', 'edit_note', 'link_note']));
const LEAD = '^(?:(?:please|and|so|but|just|oh|ok|okay|no|yes|well|right|hey|actually|listen|ladoa|jarvis|sir|then|now|also|quick|quickly|maybe|perhaps)\\s+)*(?:(?:(?:can|could|would|will) you|id like you to|i (?:would like|want|need) you to|go ahead and|lets|let me|help me)\\s+(?:please\\s+|just\\s+)?)*';
const VERB = 'write|note|jot|log|record|save|store|keep|remember|put|add|append|include|insert|attach|make|create|start|draft|take|capture|copy|paste|file|document|summari[sz]e|sum up|outline|list|collect|gather|compile|turn|update|edit|change|correct|fix|rewrite|rename|expand|extend|link|tie|connect|set|describe|transcribe|type|track|register|enter|stick|prepare|plan|book|replace';
// An order: the verb, and then something it is done to; "Log files filled the disk" and "Record temperatures were reached" are none.
const GIVEN = '(?:the|a|an|my|our|your|his|her|their|this|that|these|those|it|them|down|up|to|in|into|on|for|some|all|both|another|any|what|who|how|me|\\d+|one|two|three|four|five|six|seven|eight|nine|ten|half|todays|yesterdays|tomorrows)';
const FINITE = '(?:is|was|are|were|has|had|have|went|got|came|took|gave|fell|broke|ran|says|said|say|wants|will|can|\\p{L}{2,}ed)';
const ORDER = new RegExp(`${LEAD}(?!(?:remember (?:when|how|the (?:time|day|days))|note taking|make sense|put simply|put (?:it )?another way|(?:set|file|record|list|plan|track|log) (?:\\d+|one|two|three|four|five|six) (?:is|was|were|has|had))\\b)(?:${VERB})\\b(?:$| ${GIVEN}\\b|(?! (?:[\\p{L}\\p{N}]+ ){0,2}${FINITE}\\b))`, 'u');
const POLITE = /^(?:(?:please|and|so|ok|okay|hey|ladoa|jarvis) )*(?:can|could|would|will) you (?!believe\b|imagine\b)/;
const NOTE = '(?:notes?|memo|vault|diary|journal|log(?:book)?|lab ?book|records?)';
const OPENS_NOTE = new RegExp(`${LEAD}(?:(?:a|an|another|new|one|short|quick|my|first|second|heres|this is)\\s+)*(?:note(?: (?:to self|to myself|for|about|that|of)\\b|$)|(?:notes|note|memo) (?:for|from|on|about|of)\\b(?!.*\\b${FINITE}\\b)|(?:note|entry|line|paragraph|point|page|list)$|(?:idea|ideas|thought|thoughts|observation)(?: (?:for|on|about)\\b|$))`, 'u');
const FOR_NOTES = new RegExp(`${LEAD}(?:this |that |these |it |one |something )?(?:(?:goes|go|belongs|should go) )?(?:for|in|into|to) (?:my|the|our) (?:[\\p{L}\\p{N}]+ ){0,3}${NOTE}\\b|\\bfor the record\\b|\\b(?:one|something) for (?:my|the|our) ${NOTE}\\b`, 'u');
const WANTS = new RegExp(`\\b(?:i|we) (?:want|need|would like|should|must|ought to|have to|had better|better)\\b.*\\b(?:a note|note|noted|written down|write (?:it|that|this|them|these|those) (?:down|up)|write down|jot|remember that|in (?:my|the|our) ${NOTE})\\b|\\bid like (?:a (?:note|record)|(?:it|that|this) (?:noted|written down|saved))\\b|\\b(?:should|must|needs? to|has to|ought to) (?:be|go) (?:noted|written down|saved|recorded|in (?:my|the|our) ${NOTE})\\b`);
const KEEP_IT = /\bget (?:it|this|that|these|those|them) (?:all )?down\b|\bnotes? (?:should|must|needs?|has to|ought to)\b|\bworth (?:noting|writing down|remembering|recording|keeping)\b|\b(?:before|so|lest|in case) i (?:dont )?forget\b|^(?:something |one thing |things? |important )?to (?:remember|note)\b/;
// "Pump note: it needs oil": a note named, and what goes in it
const NAMED = /^\s*(?:[\p{L}\p{N}'’-]+\s+){0,6}(?:notes?|memo|dictation|(?:journal|diary|log)(?: entry)?)\s*:|^\s*(?!(?:on|a|side)\b)[\p{L}\p{N}'’-]+\s+note\s*,/iu, TELLS = /\b(?:he|she|they|i|we|it|there|left|wrote|found|got|read|sent|gave|saw|says|said)\b/i;
// Words that open an order and a remark alike ("Mark wrote the minutes"): read clause by clause as an order (ORDER)
const TWO_WAYS = /^(?:(?:log|record|plan|note|book|list|file|mark)\b|put (?:simply|(?:it )?another way)\b)/;
/** Whether his words ask for a note to be written, changed or linked, or for anything else to be done: then it is no remark. */
export function asksNote(said) {
  const text = String(said ?? ''), whole = plain(text), named = NAMED.exec(text);
  if (named && !TELLS.test(named[0])) return true;
  if (WANTS.test(whole) || KEEP_IT.test(whole) || (askedIn(text) && !TWO_WAYS.test(whole))) return true;
  return text.split(/[,;:.!?]+(?!\d)|\s(?:and then|then|but|and)\s/i).map(plain).filter(Boolean).some((c) => ORDER.test(c) || POLITE.test(c) || OPENS_NOTE.test(c) || FOR_NOTES.test(c));
}
const ASKS_BACK = /\?["'”’)\]]*\s*$/, OF_NOTES = /\b(?:notes?|write|save|keep|jot|remember|record)\b/i;
/** Whether his sentence is a remark that asks for no note. before: the exchanges before it, oldest first [{ said, reply }]: what answers a
 *  question about a note is no remark. A question of his isn't either. */
export function remarkNote(said, before = []) {
  const s = String(said ?? '').trim();
  if (!s || asksQuestion(s) || spokenAnswer(s) === 'yes' || asksNote(s)) return false;
  for (const x of [...(before ?? [])].reverse()) {
    if (!ASKS_BACK.test(String(x?.reply ?? '').trim())) break;
    const last = String(x.reply).trim().split(/(?<=[.!?])\s+/).at(-1);
    if (OF_NOTES.test(last) || asksNote(x.said)) return false;
  }
  return true;
}

// ---- the one question both routes ask before a change is shown or made
/** Why a call must be stopped, from his words: 'forbids' (forbids.mjs), 'theirs', 'remark', or null. */
export function whyStopped(said, { tool = '', status = '', title = '' } = {}, before = []) {
  const s = String(said ?? '').trim();
  if (!s) return null;
  if (stopsChange(s, { tool, status, title })) return 'forbids';
  if (((tool === 'update_commitment' && ['dropped', 'done'].includes(status)) || tool === 'unschedule_block') && elseGivesUp(s, title)) return 'theirs';
  return NOTE_TOOLS.has(tool) && remarkNote(s, before) ? 'remark' : null;
}
/** What he hears then: for a remark "Okay."; when his words may have asked for something after all, that it wasn't done. */
export const stoppedLine = (why, said) => (why === 'forbids' ? forbidLine(said) : claimLineFor(said, MORE_CHANGE_ASK) === 'change' && why === 'remark' ? CLAIM_CHANGE : CLAIM_REMARK);
