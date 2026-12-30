// Local-only build: a yes/no bubble that also takes a spoken answer.
//
// The bubbles Ladoa opens itself with two buttons (the to-do list going into Super Productivity for the first
// time, a block that overlaps something, a day plan, a sorting proposal, a task deleted in the app) can be answered
// by clicking or by saying yes or no. What is fixed here, in code:
//   - Words count only while such a bubble is open, and only when they are made of the phrases below and nothing
//     else: one of them, or several of the same kind ("no, no", "yes, go ahead"), with filler words around them and a
//     "thanks" after (round 3, item 1: the yes and no families, said or typed, hands-free too; the recogniser's
//     alternatives when the words heard are neither). Anything else leaves the bubble open and changes nothing, and
//     the bubble is then as ready for an answer as when it opened. In an answer window it says so once (UNCLEAR_LINE).
//   - While a bubble is open, starting to talk doesn't cancel what Ladoa is doing, and what is said after a key press
//     is taken as its answer when it is one. When it isn't, the bubble is closed unanswered (nothing is saved; a
//     question that is kept when unanswered is kept) and the words go on as a new request (the owner, 2026-12-05: a
//     question left open used to take every later spoken request; 2026-12-06: typed words the same, drop()).
//     Hands-free, in an answer window, what isn't an answer still goes nowhere (flow.mjs); "okay" alone heard there
//     is counted (okay_alone, no words).
//   - A request's question (opts.limit) waits limit() seconds at most, spoken or typed (the owner, 2026-12-05,
//     limits.questionSeconds): then it closes, nothing is saved, and ask() rejects with Unanswered marked timedOut;
//     the caller ends the request with NO_ANSWER.
//   - A click answers as it always did.
//   - Feature 22 (flow.mjs). In an exchange started by voice the question is also said, and the microphone then opens
//     by itself for a set time (the answer window). What is heard there hands-free is judged by the phrases alone;
//     after a key press, filler words before or after an answer ("um, yes", "no then") don't spoil it. A phrase
//     that wasn't taken is shown as the bubble's last line until the next one, on screen only. When the window runs
//     out with no answer the bubble closes, the question is kept for later, and ask() rejects with Unanswered.
//   - A question between two things ("Friday the 20th or Friday the 27th?", opts.which). Its two buttons are the
//     two things; the caller gives the phrases that name each, and what is said counts only when it is made of one
//     side's phrases and nothing else. Digits count there ("the 20th"). A no word answers neither. Otherwise it is a
//     bubble like the others: said, with an answer window, kept when unanswered.
//   - Feature 18: a question whose answer is judged by the caller's own code (opts.parse: "When will you do it?",
//     daily.mjs). What is said counts only when parse() takes it; its two buttons answer by position (opts.clicks).
//     Feature 25: a check-in has three (checkin.mjs); the third answers with THIRD.
//   - MINI-1, M2 (the owner, 2026-12-20): one question at a time, first come, first served. A question asked while
//     another is open waits in line: it is shown and said only after the one before it is answered, and the bubble on
//     screen says how many wait. A yes or a no, spoken, typed or clicked, only ever goes to the question on screen; a
//     spoken one only once that question has been said, and not while something of his own (the typing bar, a box
//     to paste into) has taken it off the screen. pi's Send bubble takes its turn in the same line (turn()).

// A click is never judged by words. The overlay answers a bubble with buttons by which button it was: FIRST for the
// first one (also the Y key), nothing for any other. Should a page ever hand back the button's label instead, the
// first label is still the first button, whatever it says.
export const FIRST = 'yes';
// The second button of a question between two things (opts.which). Of a yes/no bubble the second button is a no.
export const SECOND = 'second';
// Feature 25: the third button of a question judged by the caller's code with three buttons (a check-in).
export const THIRD = 'third';
// The owner, 2026-11-29: the fourth, for a "which one?" question with three titles and "None of these" (donewords.mjs).
export const FOURTH = 'fourth';
/** The answer to a question between two things, by which button it was: FIRST, SECOND, or null for neither. */
export const whichButton = (answer, choices = []) => (firstButton(answer, choices) ? FIRST : answer === SECOND || (typeof answer === 'string' && choices.length > 1 && answer === choices[1]) ? SECOND : null);
export const firstButton = (answer, choices = []) => answer === FIRST || (typeof answer === 'string' && choices.length > 0 && answer === choices[0]);
/** A question bubble with buttons, answered by position: (opts, signal) → true when the first button was pressed. */
export const byButton = (ask) => async (opts, signal) => firstButton(await ask(opts, signal), opts.choices);

import { SMALL_WORDS, saidAlone } from './phrases.mjs';

// Round 3, item 1 (the owner, 2026-12-06): a family of answers each way, the same on both routes, decided by code. His
// own words first, then their near forms. One phrase, or several of the same family ("yes, go ahead", "no, wait"),
// with the filler words around them and "thanks" after; anything else, a mix of the two families included ("no, go
// ahead"), is neither: never a yes. "Forget it" is in neither (it is a yes to "Forget <fact>?"). pi's Send bubble keeps
// its own words (pi.mjs).
export const YES_WORDS = ['yes', 'yes please', 'sure', 'go ahead', 'yes go ahead', 'do it', 'please do',
  'yeah', 'yep', 'yup', 'yes sure', 'sure thing', 'sure go ahead', 'go on', 'go for it', 'yes do it', 'yes do', 'yes please do', 'please go ahead', 'do it please', 'of course', 'absolutely', 'certainly', 'ok go ahead', 'okay go ahead', 'ok do it', 'okay do it', 'ok sure', 'okay sure', 'ok yes', 'okay yes', 'yes ok', 'yes okay', 'that would be great',
  // The owner, 2026-12-10 (item 3a): widened from the tuning third of the decision-model experiment's everyday answers,
  // each a near form of one of its yes rows ("Sounds good.", "Mm-hmm.", "Yeah, sure, whatever.", "That works."); "Okay
  // then." stays no answer ("okay" alone, his answer 6 of 2026-12-06); "whatever" alone is none.
  'sounds good', 'sounds great', 'sounds good to me', 'that sounds good', 'that sounds great', 'mm hmm', 'mhm', 'uh huh', 'sure whatever', 'yeah whatever', 'that works', 'that works for me', 'works for me'];
export const NO_WORDS = ['no', 'no wait', 'not now', 'leave it', "don't", 'never mind',
  'nope', 'nah', 'no thanks', 'no thank you', 'wait no', 'not yet', 'not right now', 'not at the moment', 'not today', 'leave it for now', 'leave it for later', 'do not', "don't do it", 'do not do it', "don't bother", 'nevermind', 'no need', 'cancel', 'cancel it', 'no dont', 'no not now', 'better not', 'rather not', 'id rather not',
  // Item 3a, from its no rows ("Not really.", "I'd rather you didn't.", "Hold off for now.").
  'not really', 'id rather you didnt', 'i would rather not', 'i would rather you didnt', 'id prefer not', 'id prefer you didnt', 'hold off', 'hold off for now', 'hold off on it', 'hold off on that'];
/** What a yes/no question says, once, when the words in its answer window were neither family. */
export const UNCLEAR_LINE = "I didn't catch a yes or a no.";
/** The same, for a question with answers of its own (two things, a check-in, the open items). */
export const UNCLEAR_OTHER = "I didn't catch that.";
export const SPOKEN_HINT = 'Say yes or no, or click.';
// "Move it, or make a second one?" (calendar.mjs: a block asked for by the title of a to-do that is already booked):
// the phrases that answer it, alone or several of one side together. A no word answers neither.
export const MOVE_WORDS = ['move it', 'move', 'move that one', 'move the same one', 'the same one', 'same one', 'the same', 'same'];
export const SECOND_WORDS = ['a new one', 'new one', 'a new', 'new', 'make a new one', 'a second one', 'second one', 'a second', 'make a second one', 'another one', 'another'];
// "Is this <title>, or a new task?" (calendar.mjs: a block asked for by a title that contains an open to-do's title,
// or is contained in one): the phrases that answer it. A yes or a no word answers neither.
export const THAT_WORDS = ['that one', 'that', 'this one', 'it is that one', 'the same one', 'same one', 'the same', 'same', 'the existing one', 'the old one'];
export const NEW_WORDS = ['a new task', 'new task', 'a new one', 'new one', 'a new', 'new', 'make a new one', 'make a new task', 'another one', 'another', 'a second one', 'second one'];

export const plain = (t) => String(t ?? '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z]+/g, ' ').trim();
// Longest first, so "yes please" is one phrase and not "yes" followed by something else.
export const only = (words, norm = plain) => new RegExp(`^(?:(?:${words.map(norm).sort((a, b) => b.length - a.length).join('|')})(?: |$))+$`);
/** As plain(), with the digits kept: for the answers that name a date. */
export const plainNum = (t) => String(t ?? '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const YES = only(YES_WORDS), NO = only(NO_WORDS);
const TRAIL = / (?:thanks|thank you|cheers)$/;
// "okay" alone is no answer (the owner, 2026-12-06, his answer 6); how often it is heard in a yes/no window is counted.
const OKAY = new Set(['ok', 'okay', 'o k']);
export const okayAlone = (text) => [plain(text), unfilled(text)].some((p) => OKAY.has(p) || OKAY.has(p.replace(TRAIL, '')) || OKAY.has(unfilled(p.replace(TRAIL, ''))));
/** One reading of what was said: 'yes', 'no' or null. As it is, then without the filler words around it, then without
 *  a "thanks" after it. */
function familyOf(text) {
  for (const p of new Set([plain(text), unfilled(text)])) {
    for (const q of new Set([p, p.replace(TRAIL, ''), unfilled(p.replace(TRAIL, ''))])) {
      if (!q) continue;
      if (YES.test(q)) return 'yes';
      if (NO.test(q)) return 'no';
    }
  }
  return null;
}
/** What was said, as an answer to a yes/no bubble: 'yes', 'no', or null when it isn't clearly either. alts: the
 *  recogniser's alternatives (said, not typed): when the words heard are neither, the family every alternative that
 *  is one agrees on; two families among them is neither. Used here only: never sent, logged or kept. */
export function spokenAnswer(text, { alts = [] } = {}) {
  const top = familyOf(text);
  if (top) return top;
  const found = new Set();
  for (const alt of (Array.isArray(alts) ? alts : []).slice(0, 10)) { if (typeof alt !== 'string') continue; const f = familyOf(alt); if (f) found.add(f); }
  return found.size === 1 ? [...found][0] : null;
}

// Words that may come before or after an answer said after a key press, without changing it. Never in the middle,
// and never hands-free for a hand-off that can edit (pi.mjs).
export const FILLER_WORDS = ['and', 'um', 'uh', 'now', 'so', 'well', 'just', 'please', 'then', 'sir', 'jarvis', 'ladoa'];
const FILLERS = new Set(FILLER_WORDS.map(plain));
/** What was said, in plain words, without the filler words at its start and end. */
export function unfilled(text, norm = plain) {
  const w = norm(text).split(' ').filter(Boolean);
  let a = 0, b = w.length;
  while (a < b && FILLERS.has(w[a])) a++;
  while (b > a && FILLERS.has(w[b - 1])) b--;
  return w.slice(a, b).join(' ');
}
// Said alone, these end the exchange: answered by the app itself, never sent to the model (flow.mjs).
// Said with the small words every phrase answered by code shares (phrases.mjs; fill: smallFill for the persona).
export const CLOSING_PHRASES = ['thanks', 'thank you', 'thanks mate', "that's all"];
export const isClosing = (text, fill = SMALL_WORDS) => saidAlone(text, CLOSING_PHRASES, fill, { repeat: true });
// The owner, 2026-11-28 20:17: said alone while the reply that asked him a question is still on screen, these drop
// it: the card closes, the exchange ends, nothing is said and nothing goes to the model (flow.mjs).
export const DISMISS_PHRASES = ['never mind', 'nevermind', 'forget it', 'forget about it', "it doesn't matter", "doesn't matter", 'leave it'];
export const isDismissal = (text, fill = SMALL_WORDS) => saidAlone(text, DISMISS_PHRASES, fill, { repeat: true });
// The owner, 2026-11-28 21:26: a bare "no" said alone, with no question with buttons open, ends the exchange by code
// with a short line, so he knows he was heard; it never goes to the model.
export const BARE_NO_PHRASES = ['no', 'no thanks', 'no thank you', 'nope', 'nothing', 'all good'];
export const BARE_NO_LINE = 'Very good.';
export const isBareNo = (text, fill = SMALL_WORDS) => saidAlone(text, BARE_NO_PHRASES, fill, { repeat: true });
// Hesitation alone ("so", "um"): never sent to a model and nothing said (the owner, 2026-11-28 21:26). The persona's
// name and form of address count with them; "okay", "please" and the other small words don't, since "okay" alone
// can be an answer.
export const FILLER_ONLY_WORDS = ['so', 'um', 'uh', 'umm', 'uhm', 'er', 'erm', 'hmm', 'mm', 'ah', 'oh', 'well', 'and', 'then', 'just'];
/** Whether text is nothing but hesitation (persona: the name and form of address that may stand with it). */
export function isFillerOnly(text, persona = []) {
  const w = String(text ?? '').toLowerCase().replace(/['’`]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const f = new Set([...FILLER_ONLY_WORDS, ...persona]);
  return w.length > 0 && w.every((x) => f.has(x)) && w.some((x) => FILLER_ONLY_WORDS.includes(x));
}
/** The bubble's last line after a phrase that wasn't taken: what was heard, and what can be said. Screen only. */
/** What was said, as the answer to a question between two things: FIRST, SECOND, 'no' (neither), or null. A phrase
 *  that names both sides is given to neither. */
export function whichAnswer(text, which) {
  const p = plainNum(text);
  if (!p) return null;
  const both = new Set(which.first.map(plainNum).filter((w) => which.second.map(plainNum).includes(w)));
  const side = (words) => { const mine = words.filter((w) => plainNum(w) && !both.has(plainNum(w))); return mine.length > 0 && only(mine, plainNum).test(p); };
  return side(which.first) ? FIRST : side(which.second) ? SECOND : NO.test(plain(text)) ? 'no' : null;
}
export const heardLine = (text, hint, max = 80) => { const t = String(text ?? '').replace(/\s+/g, ' ').trim(); return `Heard "${t.length > max ? `${t.slice(0, max - 1)}…` : t}". Say ${hint}.`; };
/** ask() rejects with this when the answer window ran out with no answer: nothing was changed, and the question is
 *  kept (state.json) and asked again by the app when the exchange ends. Its message is what the model is told. */
export class Unanswered extends Error {
  constructor(what = 'nothing was changed') {
    super(`They gave no answer, so ${what}. The app has kept the question and asks it again by itself later: don't ask it again, don't call this tool again for it, and say in a few words that you'll come back to it.`);
    this.name = 'Unanswered';
  }
}
/** BROKEN M68 (the owner, 2026-12-27): words typed and sent within this of a question being shown were on their way before
 *  he could read it: a new request, never its answer (the page does the same for clicks and keys, host.js). */
export const EARLY_MS = 250;
/** The one line after a request's question ran out of time (the owner, 2026-12-05). */
export const NO_ANSWER = 'No answer, so nothing was changed.';
/** What a question says aloud when it gives no wording of its own: its first line. */
export const briefOf = (placeholder) => String(placeholder ?? '').split('\n').map((l) => l.trim()).find(Boolean) ?? '';

/** What is safe to log about something said: its size, and whether a yes or a no word was in it. Never the words. */
export const heardShape = (text) => { const w = plain(text).split(' ').filter(Boolean); return { chars: String(text ?? '').trim().length, words: w.length, yesWord: w.some((x) => x === 'yes'), noWord: w.some((x) => x === 'no' || x === 'dont' || x === 'cancel') }; };

/**
 * ask: the overlay's question bubble, (opts, signal) → Promise<'yes' | null | text>; an aborted signal closes it.
 * → { ask, listening(), heard(text), unheard(), taken(text), open(), state() }
 *   ask(opts, signal): the same bubble, with the hint under the question; resolves 'yes' or null, like a click.
 *     opts.which: { first: [phrases], second: [phrases], hint }: a question between two things. choices are the two;
 *     resolves FIRST, SECOND, or null for neither.
 *     opts.instead(text): for words that are no answer: what to do in place of the question, or null (a change he puts right, "No, I meant …").
 *     opts.spoken: what is said aloud for it (else its first line). opts.always: said whenever replies are spoken,
 *     not only in an exchange started by voice (outside one it gets no answer window). opts.pending: { kind, brief, data }, what is kept
 *     when the answer window runs out; ask() then rejects with Unanswered.
 *   listening(): the owner has started talking. True when a bubble is open, which is when the caller must not
 *     cancel the turn or close anything.
 *   heard(text, { handsFree, alts }): what they said. True when the words were for the open bubble: its answer, or,
 *     hands-free, anything. After a key press, words that aren't its answer close it and give false: they are a new
 *     request. handsFree: heard in an answer window, not after a key press: words that aren't its answer leave it open,
 *     with one line said once (the question's window has again(), flow.mjs). alts: the recogniser's alternatives.
 *   unheard(): they stopped and nothing was heard. True when a bubble is open.
 *   state(): null (no bubble), 'listening' (a bubble is open and they are talking) or 'idle' (open, waiting).
 *     After words that were not an answer, and after nothing was heard, it is 'idle' again: nothing is carried
 *     over from one thing said to the next.
 *   turn(signal, kept): a place in the line for a question shown by someone else (pi's Send bubble): resolves to
 *     release() when it is that one's turn, to a no-op when signal ends first, and to null at stand down (kept, its
 *     pending question, is then kept).
 *   cover(on): something of his own has taken the page's bubble (on), or given it back. While it has, no question
 *     is shown and nothing spoken reaches one.
 *   standDown(): the questions still waiting are closed unanswered and kept (keep()); → how many were kept.
 */
export function createAnswers({ ask, log = () => {}, question = null, retext = () => {}, heardChars = () => 80, limit = () => 120, more = () => {}, keep = () => false, now = () => Date.now() }) {
  // question: flow.mjs's (says the question, opens the answer window, keeps it when unanswered). retext(text): the
  // open bubble's text, changed on screen. Without them it is the bubble as it was before feature 22. more(n): how
  // many questions wait behind the one on screen. keep(pending): flow.mjs's, for one closed at stand down unshown.
  const line = []; // every question asked and not yet answered, the one on screen first
  let talking = false, covered = 0;
  const top = () => (line[0]?.up && !line[0].other ? line[0] : null); // this file's question on screen
  let told = -1;
  const count = () => { const n = Math.max(0, line.length - 1); if (n !== told) { told = n; more(n); } };
  function next() { const h = line[0]; if (h && !h.up && !covered) { h.up = true; h.at = now(); h.show(); } count(); } // none is shown while he has the page
  function leave(x) { const i = line.indexOf(x); if (i < 0) return false; line.splice(i, 1); if (i === 0) next(); else count(); return true; }
  function join(x) { line.push(x); if (line.length === 1) next(); else count(); }
  function askSpoken(opts, signal) {
    const closing = new AbortController();
    const inner = signal ? AbortSignal.any([signal, closing.signal]) : closing.signal;
    const { spoken, pending, which = null, always = false, parse = null, clicks = [], hint = '', limit: limited = false, instead = null, ...shown } = opts;
    const button = (a) => { const w = whichButton(a, opts.choices); return w === FIRST ? clicks[0] ?? null : w === SECOND ? clicks[1] ?? null : a === THIRD ? clicks[2] ?? null : a === FOURTH ? clicks[3] ?? null : null; };
    return new Promise((resolve, reject) => {
      let timer = null;
      const entry = {
        own: !!(which || parse), // a question with answers of its own, not a yes/no
        instead,
        up: false,
        pending: pending ?? null,
        // A spoken answer is taken once its question has been said (flow.mjs), or at once when it isn't said.
        ready: () => entry.window?.ready?.() !== false,
        settle(answer, by) {
          if (!leave(entry)) return;
          clearTimeout(timer);
          log('bubble_answer', { by, ...(parse ? { kind: answer?.kind ?? null } : { yes: answer === FIRST, ...(which ? { second: answer === SECOND } : {}) }) });
          resolve(answer);
          entry.window?.close(!signal?.aborted); // an answer clears every pending copy of the question (flow.mjs); a bubble taken down with its request is not one
          closing.abort(); // answered by voice: the bubble is taken down
        },
        // The answer window ran out: the bubble closes, nothing is changed, and the caller is told so.
        unanswered() {
          if (!leave(entry)) return;
          clearTimeout(timer);
          log('bubble_answer', { by: 'nobody' });
          reject(new Unanswered());
          closing.abort();
        },
        // The owner, 2026-12-05: closed without an answer, by words after a key press that weren't one (by 'dropped'),
        // or by its time running out (by 'time'): as when its answer window runs out, nothing is changed and a question
        // that is kept when unanswered is kept.
        closed(by) {
          if (!leave(entry)) return;
          clearTimeout(timer);
          log('bubble_answer', { by });
          entry.window?.unanswered?.(by);
          const e = new Unanswered(); if (by === 'time') e.timedOut = true; if (by === 'dropped') e.dropped = true; if (by === 'corrected') e.corrected = true;
          reject(e);
          closing.abort();
        },
        // What was heard and not taken, as the bubble's last line (in place of the hint) until the next phrase.
        refused(text) { retext(`${opts.placeholder}\n${heardLine(text, which ? which.hint : parse ? hint : 'yes or no', heardChars())}`); },
        // What was said, as an answer to this bubble: → [answer] when it is one, else null. alts: the recogniser's.
        judge(text, handsFree, alts = []) {
          if (parse) { const v = parse(text, { alts }); return v ? [v] : null; }
          const a = which ? whichAnswer(handsFree ? text : unfilled(text, plainNum), which) : spokenAnswer(text, { alts });
          return !a ? null : [a === 'no' ? null : a === 'yes' ? FIRST : a];
        },
        // Round 3, item 1 (the owner, 2026-12-06): words in its answer window that are no answer: one short line, said
        // once, and the question stays open for the rest of its window (flow.mjs pauses the window while it is said).
        unclear() {
          if (entry.toldUnclear || !entry.window?.again) return;
          entry.toldUnclear = true;
          if (entry.window.again(which || parse ? UNCLEAR_OTHER : UNCLEAR_LINE)) log('answer_unclear', {});
        },
      };
      // Shown when its turn comes: then said, its time counted, and the bubble put on the page.
      entry.show = () => {
        if (limited) { const sec = Number(limit()); if (sec > 0) timer = setTimeout(() => entry.closed('time'), sec * 1000); }
        entry.window = question?.({ brief: spoken ?? briefOf(opts.placeholder), pending: pending ?? null, always, onTimeout: () => entry.unanswered() }) ?? null;
        // which: the overlay answers the second button with SECOND instead of nothing (host.js).
        Promise.resolve(ask({ ...shown, ...(which || parse ? { second: SECOND } : {}), ...(parse && clicks.length > 2 ? { third: THIRD } : {}), ...(parse && clicks.length > 3 ? { fourth: FOURTH } : {}), placeholder: `${opts.placeholder}\n${which ? `Say ${which.hint}, or click.` : parse ? `Say ${hint}, or click.` : SPOKEN_HINT}`, inLine: true }, inner))
          // The owner, 2026-12-02: a bubble its caller took down (its signal: a block that started, a request stopped) was
          // closed, not answered by a click.
          .then((a) => (signal?.aborted ? entry.settle(null, 'closed') : entry.settle(parse ? button(a) : which ? whichButton(a, opts.choices) : firstButton(a, opts.choices) ? FIRST : null, 'click')), () => entry.settle(null, signal?.aborted ? 'closed' : 'click'));
      };
      if (signal?.aborted) { resolve(null); return; }
      // Taken down by its caller while it waited: closed, never shown.
      signal?.addEventListener('abort', () => { if (!entry.up) entry.settle(null, 'closed'); }, { once: true });
      join(entry);
    });
  }
  // What is said or typed goes only to this file's question on screen; a spoken word only when nothing of his own
  // covers it.
  const heardBy = () => (covered > 0 ? null : top());
  /** The owner, 2026-12-30: words that are no answer but put the change asked about right ("No, I meant …"): the question gives way to what
   *  its caller does with them (opts.instead). By code: none of them goes to a model. → whether they were */
  const corrected = (e, text) => {
    let go = null;
    try { go = String(text ?? '').trim() ? e.instead?.(text) ?? null : null; } catch { go = null; }
    if (!go) return false;
    e.closed('corrected');
    go();
    return true;
  };
  return {
    ask: askSpoken,
    open: () => line.some((x) => !x.other),
    state: () => (heardBy() ? (talking ? 'listening' : 'idle') : null),
    listening() { talking = !!heardBy(); return talking; },
    heard(text, { handsFree = false, alts = [] } = {}) {
      talking = false;
      const e = heardBy();
      if (!e) return false;
      const a = e.judge(text, handsFree, alts);
      if (a && !e.ready()) { log('bubble_heard', { taken: false, early: true, ...heardShape(text) }); return true; } // its question is still being said
      if (a) { e.settle(a[0], 'voice'); return true; }
      if (e.ready() && corrected(e, text)) return true;
      log('bubble_heard', { taken: false, ...heardShape(text), ...(handsFree ? { handsFree: true } : {}) });
      if (handsFree && !e.own && okayAlone(text)) log('okay_alone', {}); // a count, never the words
      // The owner, 2026-12-05: after a key press, words that aren't its answer close it, and go on as a new request.
      if (!handsFree && String(text ?? '').trim()) { e.closed('dropped'); return false; }
      if (String(text ?? '').trim()) { e.refused(text); e.unclear(); }
      return true;
    },
    unheard() { talking = false; return !!heardBy(); },
    /** Round 2, item 5 (the owner, 2026-12-04): typed while a bubble is open: true when it answers the one on screen
     *  (it is settled); false otherwise, with nothing shown (the caller drops the question and the words go on). */
    taken(text) {
      const e = top();
      if (!e || now() - e.at < EARLY_MS) return false;
      const a = e.judge(text, false);
      if (!a) return corrected(e, text);
      e.settle(a[0], 'typed');
      return true;
    },
    /** The owner, 2026-12-06: typed words that weren't its answer close the bubble on screen at once (nothing is
     *  changed), as words after a key press do; the caller sends them on as a new request. */
    drop() { top()?.closed('dropped'); },
    turn(signal, kept = null) {
      return new Promise((resolve) => {
        if (signal?.aborted) { resolve(() => {}); return; }
        const t = { other: true, up: false, pending: kept, show: () => resolve(() => leave(t)), stood: () => resolve(null) };
        signal?.addEventListener('abort', () => { if (!t.up && leave(t)) resolve(() => {}); }, { once: true });
        join(t);
      });
    },
    cover(on) { covered = Math.max(0, covered + (on ? 1 : -1)); if (!covered) next(); },
    covered: () => covered > 0,
    standDown() {
      let n = 0;
      for (const x of line.filter((y) => !y.up)) {
        if (x.pending && keep(x.pending)) n++;
        if (x.other) { leave(x); x.stood(); } else x.closed('stand');
      }
      return n;
    },
  };
}
