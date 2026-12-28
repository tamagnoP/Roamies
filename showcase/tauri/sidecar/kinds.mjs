// Round 4, B1 (the owner, 2026-12-27; docs/reports/mini/harness-plan.md): the kinds of request there are, as a fixed list the local
// model picks one from, "none of these" in it. It is asked in a request of its own, only where the model's own answer can't stand
// (lite.mjs), so nothing is added to the model's prompt. Its answer is a letter and a name; code checks both, finds the to-do, reads
// the times and shows the change for his yes. The list knows kinds, never sentences: no bench sentence's words are in it
// (test/kinds.test.mjs). The server can't force the answer's shape while its drafter runs, so what isn't on the list is dropped here.
import { newBlockTitle, normal, readTimes, verbAlone } from './checks.mjs';
import { askedIn } from './forbids.mjs';

export const KINDS = Object.freeze([
  { letter: 'A', key: 'block', says: 'he gives a stretch of time, or a start and a length, for something. It goes on his calendar, or that time is kept for it.' },
  { letter: 'B', key: 'giveup', says: 'something on his list will not be done by him after all, or is no longer needed, for whatever reason. It leaves the list for good.' },
  { letter: 'C', key: 'offcalendar', says: 'something loses its time on the calendar, but he will still do it later.' },
  { letter: 'D', key: 'done', says: 'he has done a to-do.' },
  { letter: 'E', key: 'move', says: 'something on his calendar goes to another time.' },
  { letter: 'F', key: 'due', says: 'a to-do gets another day to be finished by.' },
  { letter: 'G', key: 'new', says: 'a new to-do without a stretch of time, or a reminder.' },
  { letter: 'H', key: 'none', says: 'none of these. He remarks on something, asks something, has not decided, tells what somebody else does or said, or wants a job done that is not about his own list or calendar.' },
].map(Object.freeze));

// Examples of the kinds, made up for this list. They show what a name is, and what asks for nothing.
export const KIND_EXAMPLES = Object.freeze([
  ['Piano practice goes from four until five on Sunday, note that.', 'A: piano practice'],
  ['Friday between ten and noon belongs to the tax return, don\'t let anyone take it.', 'A: tax return'],
  ['Next Tuesday at six I want forty minutes for the bicycle repair.', 'A: bicycle repair'],
  ['The attic isn\'t worth clearing out now, lose that one.', 'B: attic'],
  ['Paula is handling the tax return, so it doesn\'t have to stay there.', 'B: tax return'],
  ['The bicycle repair loses its hour, some other week will do.', 'C: bicycle repair'],
  ['The attic is cleared out.', 'D: attic'],
  ['Piano practice moves to six.', 'E: piano practice'],
  ['The tax return may take until March.', 'F: tax return'],
  ['Light bulbs, I have to buy some.', 'G: light bulbs'],
  ['Paula was at the piano from four until five.', 'H: -'],
  ['The pool opens between six and nine.', 'H: -'],
  ['Is Sunday any good for the attic?', 'H: -'],
  ['Order a pizza for seven.', 'H: -'],
  ['Paula says the tax return can go.', 'H: -'],
  ['If Paula moves away I may stop the piano.', 'H: -'],
]);
export const KINDS_SYSTEM = `You sort one sentence that a man says to his assistant. Answer with the letter of what he wants, a colon, and what it is about: its name only, in his own words, without the time.\n${KINDS.map((k) => `${k.letter}: ${k.says}`).join('\n')}\n\nExamples:\n${KIND_EXAMPLES.map(([said, answer]) => `"${said}" → ${answer}`).join('\n')}`;

/** The list's request for one sentence. extra: what the model's every request carries (lite.mjs NO_THINKING). */
export const kindBody = (model, said, extra = /gemma-4/i.test(String(model ?? '')) ? { logit_bias: { 100: -100 } } : {}) => ({ ...(model ? { model } : {}), temperature: 0, max_tokens: 24, enable_thinking: false, ...extra, messages: [{ role: 'system', content: KINDS_SYSTEM }, { role: 'user', content: `He says: "${String(said ?? '').replace(/\s+/g, ' ').trim()}"` }] });

const WARM_WORDS = Object.freeze('Apple Bread Cloud Door Eagle Flute Glass Horse Ink Jam Kite Lemon Moon Nest Olive Paper Queen River Salt Tiger Umbrella Violin Window Zebra'.split(' '));
/** The list's opening alone, sent now and then so the server still has it when it is needed (localroute.mjs). n: a count. The word
 *  after the opening is another each time: the server keeps an opening only up to where two requests part, and one word sent again
 *  before it is forgotten would be found whole, and the opening let go. Nothing of his is in it. */
export const kindWarm = (model, n = 0) => ({ ...kindBody(model, WARM_WORDS[n % WARM_WORDS.length]), max_tokens: 1 });

/** Keeps the list's opening ready on the server, and knows whether it is. Read anew it takes 1.1 s; ready, the list answers in 0.4 s. The
 *  server keeps 12 checkpoints, so some requests later it is gone. send(body) → { usage }.
 *  → { ready(): ask the list now?; used(n): n requests of the model's were made; asked(): the list was; keep(model): send the opening;
 *  reset(): the server was started again } */
export function createListKeeper(send) {
  let n = 0, since = Infinity;
  const one = async (model) => (await send(kindWarm(model, n++)))?.usage?.prompt_tokens_details?.cached_tokens ?? 0;
  return {
    ready: () => since < READY_FOR,
    used: (k) => { since += k; },
    asked: () => { since = 0; },
    reset: () => { since = Infinity; },
    async keep(model) { if (!await one(model)) await one(model); since = 0; }, // kept apart from the words after it only from the second on
  };
}
const READY_FOR = 4;

/** Its answer → { key, name } or null (no letter of the list, or more than one). */
export function readKind(text) {
  const m = /^\s*([A-Z])\s*(?:[:.)]\s*([^\n]*))?\s*(?:\n|$)/.exec(String(text ?? '')), k = m && KINDS.find((x) => x.letter === m[1]);
  return k ? { key: k.key, name: String(m[2] ?? '').trim().replace(/^["'“‘-]+|["'”’.!,;:\s]+$/g, '') } : null;
}

/** Whether he names the calendar himself: what is taken off it is not given up. */
export const namesCalendar = (said) => /\b(?:calendar|diary|agenda|schedule|planner|slots?|blocks?|unbook|unblock|unschedule)\b/.test(normal(said));
/** What each kind may take the place of: the model's own calls, and its question or offer ('question'). An opposite reading never does: what he would take off is not booked. */
export const INSTEAD_OF = Object.freeze({ block: ['remember_commitment', 'schedule_block', 'question'], giveup: ['unschedule_block', 'update_commitment'] });

const POINTERS = new Set(['it', 'that', 'this', 'them', 'these', 'those', 'one', 'thing', 'something', 'time', 'the', 'my', 'a', 'an']);
/** What a new block is called: the name the list gave when it is in his own words, without the times and small words round it;
 *  '' when nothing of it is left, when it isn't his words, or when a time is still in it. */
export function blockName(name, said, o = {}) {
  const words = normal(name).split(' ').filter(Boolean), his = new Set(normal(said).split(' '));
  if (!words.length || !words.every((w) => his.has(w))) return '';
  const t = String(newBlockTitle(name, said, o) ?? name).trim().replace(/^(?:the|my|a|an)\s+/i, '');
  const left = normal(t).split(' ').filter(Boolean);
  if (!left.some((w) => !POINTERS.has(w)) || readTimes(t, o).times.length || verbAlone(t, said)) return '';
  return t;
}

// The owner, 2026-12-28: the list never offers a block or a dropped to-do for a remark: something that already happened ("We were booked
// solid from nine to one"), or that is said about somebody else ("My aunt dropped her allotment"). A small model can't be relied
// on for that, so code asks for the words that make it his request now: what to do, time he wants or gives, or that he gives the to-do up.
const MY_TIME = /\b(?:belongs? to|goes to|is (?:all )?(?:mine|for|reserved for|taken for|kept for|set aside for|blocked for|taken))\b/;
const PLEASE = /\b(?:calendar|diary|agenda) please\b|\b(?:needs? to be|has to be|should be|must be|belongs?) (?:on|in) (?:my|the) (?:calendar|diary|agenda)\b/;
const I_WANT = /\b(?:i (?:need|want|must have|would like)|id like|any chance of|can i have|could i have)\b/, NOBODY = /^(?:.*\b(?:day|noon|till|until|to) )?(?:nobody|no one) (?:gets|should|can|may|is to)\b/;
const ELSE_FOR = /\b(?:for|to) (?:(?:his|her|their|him|them|us)\b|(?:the |my |our )?[\p{L}\p{N}]+'s\b|the [\p{L}\p{N}]+s (?:in|at|from|of)\b)/u;
const I_GIVE_UP = /\b(?:im|i am) (?:not (?:going to|doing|bothering)|never going to|done (?:with|trying)|giving up)\b|\bi (?:wont|will not|will never|no longer|dont|do not|give up)\b|\bive (?:given up|decided against|decided not|changed my mind|had enough)\b|\b(?:im|i am) doing any ?more\b/;
const IT_GOES = /\b(?:can go|can come off|(?:doesnt|does not|dont) (?:have|need) to (?:stay|be there|be on)|(?:isnt|is not|is no longer|no longer) (?:needed|worth|mine|my job|necessary|relevant|happening)|is dead|is off|wont happen)\b/;
const SOMEONE_SAYS = /\b(?:says|said|thinks|thought|told|asked|wants|if|when|maybe|perhaps|may|might)\b/;
const theirs = (s, title) => { const t = spoken(title); return !!t && new RegExp(`\\b(?:his|her|their|[\\p{L}\\p{N}]+'s) (?:[\\p{L}\\p{N}]+ )?${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'u').test(normal(s)); };
const spoken = (x) => normal(x).replace(/^(?:the|my|a|an) /, '');
const plain = (x) => normal(x).replace(/['’]/g, '');

// More that opens as an order here, where the sentence already holds a time or a to-do of his; and any other word right before a day
// ("Ringfence Friday morning"), unless it tells of the past or is somebody.
const ORDER = /^(?:(?:please|and|so|but|just|ok|okay|then|now)\s+)*(?:give|get|keep (?:it|that|this|them)|forget (?:it|that|about))\b/;
const BEFORE_DAY = /^(?!(?:he|she|they|we|i|you|it|last|every|each|on|by|from|this|that|the|a|my|his|her|their|our|spent|had|was|were|took|got|ran|lost|went|made|kept|held)\b)(?!\p{L}+ed\b)\p{L}+ (?:on )?(?:today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b(?!.*\b(?:was|were|is|are|had|has|ran|went)\b)/u;
/** Whether his own words make it his request, for the two kinds the list may offer. title: the to-do it would drop. */
export function hisOwn(kind, said, title = '') {
  if (askedIn(said)) return true;
  const parts = String(said ?? '').split(/[;.!?]+(?!\d)|,/).map(plain).filter(Boolean), s = plain(said);
  if (parts.some((c) => ORDER.test(c))) return true;
  if (kind === 'block') {
    if (BEFORE_DAY.test(s)) return true;
    if (PLEASE.test(s) || parts.some((c) => I_WANT.test(c) && !SOMEONE_SAYS.test(c.split(I_WANT)[0])) || parts.some((c) => NOBODY.test(c))) return true;
    // a time that is given to something: nothing but the time stands before it, and it isn't somebody else's
    const m = MY_TIME.exec(s);
    if (!m || ELSE_FOR.test(normal(said))) return false;
    const r = readTimes(s.slice(0, m.index)); return r.times.some((x) => x.kind === 'clock') && !r.words.some((w, i) => !r.used.has(i) && r.stray.includes(w)) && r.words.every((w, i) => r.used.has(i) || TIME_SMALL.has(w));
  }
  if (kind === 'giveup') return !theirs(said, title) && parts.some((c) => (I_GIVE_UP.test(c) || IT_GOES.test(c)) && !SOMEONE_SAYS.test(c));
  return false;
}
const TIME_SMALL = new Set(['from', 'to', 'till', 'until', 'between', 'and', 'on', 'at', 'the', 'morning', 'afternoon', 'evening', 'that', 'time', 'it', 'oclock', 'noon']);
