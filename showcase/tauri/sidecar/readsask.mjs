// Round 4, A2a (the owner, 2026-12-12): a note's text, a file or the day's note is read for a model only when his own
// words ask for it. A2 found that on Venice's route a model read notes and files to answer sentences that asked for
// none ("what is mission control", "what went wrong today"), and the text left the Mac.
//
// Two things must both be in his sentence, found here by code, never by a model:
//   1. he names them: his notes, a note, the day's note, a file, a folder, a name with an extension;
//   2. he asks for them to be looked in, searched, found or read.
// A mention alone is not a request ("I took notes on that yesterday", "note that the meeting moved"): nothing is read.
// With the words there and the intention unclear, code asks one short question and reads only after his yes.
//
// Used on the routes where the text would leave the Mac: Claude's (sidekick.mjs, around the real tools) and Venice's
// (lite.mjs, the runner's reads option). On the local route the text stays on the Mac and nothing changes.
// Pure: no state, no settings, no model.

const flat = (s) => String(s ?? '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

/** The kinds gated where the text would leave the Mac. A file is here only when the app's own "Read this file?" bubble
 *  is off (fileContents "free"): with it on, guarantee 2 already names the file and waits for his yes. */
export const gatedKinds = (fileContents = 'ask') => (fileContents === 'free' ? ['notes', 'daily', 'files'] : ['notes', 'daily']);
/** Which kind of read a tool makes. */
export const READ_KIND = Object.freeze({ search_notes: 'notes', read_note: 'notes', notes_for: 'notes', read_daily: 'daily', read_file: 'files', search_files: 'files' });

const EXT = String.raw`[\p{L}\p{N}_./-]+\.[\p{L}\p{N}]{1,8}`;
// A word or two may stand between the article and the thing: "my daily note", "the lab meeting notes", "my project files".
const MOD = String.raw`(?:[\p{L}][\p{L}'-]* ){0,2}`;
const THING = {
  notes: String.raw`(?:(?:my |the |his |her |their |our )${MOD})?(?:notes?|notebook|note ?book|vault|journal)`,
  // The day's note by any of its names: "my daily note", "the day's note", "today's note", "the note for today"
  // (the owner, 2026-12-15, after E4's Venice run).
  daily: String.raw`(?:(?:my |the |today'?s |todays |this day'?s )?(?:daily note|day'?s note|daily|journal)|(?:today'?s|todays) note|note for today)`,
  files: String.raw`(?:${EXT}|(?:(?:my |the |that |this |his |her )${MOD})?(?:files?|folders?|documents?|readme|scripts?|code|source|codebase|repo|repository|project))`,
};
// Reading, searching, looking in, finding, going through, opening, pulling up: the words that ask for it.
const LOOK = String.raw`(?:read|re-?read|search|look|looking|check|see|show|find|pull up|bring up|dig|go through|going through|went through|open|print|list|what'?s? in|whats in)`;
const SAYS = String.raw`(?:says?|said|say|mention(?:s|ed)?|cover(?:s|ed)?|tell(?:s)? (?:me|us)|about)`;
const GAP = String.raw`(?:[\p{L}\p{N}'’-]+ ){0,6}`; // words only: a comma or a full stop ends the clause

const yesFrames = (kind) => {
  const thing = THING[kind];
  return [
    // "search my notes for …", "read me the note on …", "look in my notes", "check the daily note", "open the readme file"
    new RegExp(String.raw`\b${LOOK}\b(?: me| us| out| up| through| in| into| at| inside| within| for| the| my)*\s+${GAP}${thing}\b`, 'u'),
    // "what do my notes say about …", "does the daily note mention …", "my notes on X — what do they say"
    new RegExp(String.raw`\b${thing}\b\s+${GAP}\b${SAYS}\b`, 'u'),
    // "in my notes", "from my notes", "anything in my notes about …"
    new RegExp(String.raw`\b(?:in|inside|from|within|through|out of)\s+${thing}\b`, 'u'),
    // "what's in the daily note", "what is in segment.py"
    new RegExp(String.raw`\bwhat(?:'?s| is| was)\b\s+(?:in|inside)\s+${GAP}${thing}\b`, 'u'),
    // His own wordings (the owner, 2026-12-12): asking whether one exists is asking to look.
    // "do I have a note on …", "have I got notes on …", "is there a note about …", "any notes on …"
    new RegExp(String.raw`\b(?:do|did) (?:i|we) have\b(?: any| a| an| some| the| my)*\s+${GAP}${thing}\b`, 'u'),
    new RegExp(String.raw`\bhave (?:i|we) (?:got|taken|made|kept)\b(?: any| a| an| some| the| my)*\s+${GAP}${thing}\b`, 'u'),
    new RegExp(String.raw`\b(?:is|are) there\b(?: any| a| an| some| the)*\s+${GAP}${thing}\b`, 'u'),
    new RegExp(String.raw`\bany\s+${GAP}${thing}\b`, 'u'),
  ];
};
// "did I write anything about …", "where did I write about …", "what did I write about …", "find where I wrote about …":
// he asks about his own writing without naming his notes (the owner, 2026-12-12). Not enough to read: one question
// first. A statement in the same words is a mention and reads nothing ("I wrote about that yesterday").
const ASK_WRITE = /\b(?:what|where|when|which)? ?(?:did|do|does) (?:i|we) (?:ever )?(?:write|wrote|jot|note|put)\b|\bwhere (?:i|we) (?:wrote|noted|jotted)\b/u;
// "I don't have any notes on that": a denial is never a request.
const DENIED = /\b(?:don'?t|do not|didn'?t|did not|haven'?t|have not|hasn'?t|no) (?:have |got |see |keep )?(?:any |a |an |some )?(?:notes?|files?|documents?)\b/u;
// Enough of an intention for a question, not enough to read: the words are there and so is a looking word, but not in
// one of the frames above ("check the time, my notes are a mess").
const LOOSE = new RegExp(String.raw`\b${LOOK}\b`, 'u');
const thingRe = (kind) => new RegExp(String.raw`\b${THING[kind]}\b`, 'u');
// A mention that is never a request, whatever else the sentence holds: "note that …", "noted", "I took notes".
const MENTION_ONLY = /\b(?:note|noting) that\b|\b(?:took|take|taking|make|made|making|write|wrote|writing|keep|kept) (?:a |some |my |the )?notes?\b|\bnoted\b/u;

// Round 4, E6c (BROKEN 3, 4 and 34): three sentences where the word "note" is not his vault at all. They are not a
// question of intention, so no question is asked: nothing is read, on every route (checks.mjs noteAsked and
// lite.mjs use this too, not the gate above, which is Claude's and Venice's alone).
const NOT_VAULT = [
  // A tone, not a note: "a note of sarcasm", "a note of panic in her voice" (BROKEN 3, the owner, 2026-12-12).
  /\b(?:a|the|some|any|that|this|no) (?:slight |faint |real |certain |sharp |little )?note of \p{L}+/u,
  // Notes left for someone, not his vault: "any notes for the cleaner" (BROKEN 4). A looking word in the sentence
  // ("search my notes for …") keeps it a search: this frame wants "notes for <someone>" and nothing else.
  new RegExp(String.raw`^(?:are |is )?(?:there )?any notes? for (?:the|a|my|our|his|her|their) [\p{L}'-]+\s*\??$`, 'u'),
  // Someone else did the reading: "She read me the note on the door." (BROKEN 34, the owner, 2026-12-15).
  /\b(?:she|he|they|we|someone|somebody|everyone|my [\p{L}'-]+|his [\p{L}'-]+|her [\p{L}'-]+|their [\p{L}'-]+) (?:read|reads|was reading|were reading|read out|read me)\b/u,
];
/** Round 4, E6c: his words hold the word but ask for no read of his vault, whatever else is in the sentence.
 *  Code's own, no model, the same on all three routes. kind: 'notes' | 'daily' | 'files'. */
export function notARead(said, kind = 'notes') {
  if (kind === 'files') return false;
  const t = flat(said).replace(/[.!]+$/, '');
  return NOT_VAULT.some((re) => re.test(t));
}

/**
 * Whether his words ask for his notes, the day's note or a file to be read.
 * said: his own words in this request (never a model's). kind: 'notes' | 'daily' | 'files'.
 * → 'yes' (read it), 'ask' (one question first), 'no' (read nothing).
 */
export function readAsk(said, kind) {
  const t = flat(said);
  if (!t || !THING[kind]) return 'no';
  if (notARead(said, kind)) return 'no'; // round 4, E6c: the word is not his vault (BROKEN 3, 4 and 34)
  if (!thingRe(kind).test(t)) return kind === 'notes' && ASK_WRITE.test(t) ? 'ask' : 'no';
  if (DENIED.test(t)) return 'no';
  if (yesFrames(kind).some((re) => re.test(t))) return 'yes';
  if (ASK_WRITE.test(t)) return 'ask';
  if (MENTION_ONLY.test(t)) return 'no';
  return LOOSE.test(t) ? 'ask' : 'no';
}

/** The one question code asks when the words are there and the intention is unclear. Fixed, never a model's. */
export const READ_QUESTION = Object.freeze({
  notes: 'Shall I look in your notes?',
  daily: "Shall I look in today's note?",
  files: 'Shall I read that file?',
});
/** What the model is told when his words asked for no read. One line, the same on both routes. */
export const READ_REFUSED = Object.freeze({
  notes: 'His words didn\'t ask for his notes to be searched or read, so nothing was read. Answer from what you have, and offer to look in his notes if that would help.',
  daily: 'His words didn\'t ask for today\'s note to be read, so nothing was read. Answer from what you have, and offer to look in it if that would help.',
  files: 'His words didn\'t ask for a file to be read, so nothing was read. Answer from what you have, and offer to read it if that would help.',
});
/** What the model is told when he said no to the question, or answered nothing. */
export const READ_NOT_NOW = Object.freeze({
  notes: 'He didn\'t want his notes looked in, so nothing was read. Say so in a few words.',
  daily: 'He didn\'t want today\'s note read, so nothing was read. Say so in a few words.',
  files: 'He didn\'t want the file read, so nothing was read. Say so in a few words.',
});
