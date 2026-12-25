// Local-only build, feature 23 (stage 4): which model answers a request, decided by code.
//
//   - The provider can't be reached: the Mac has no network (the shell's reading, presence.rs), or the request fails
//     with a network error before any reply. Then that request goes to the local model, with a line saying so. A slow
//     provider never switches.
//   - Private: "keep this private" at the start of a request makes that request private; said alone it is a mode
//     that never ends by itself (not at the day turn, not at a restart), only on "back to Claude". Private requests
//     go to the local model only; when it can't be reached nothing is sent anywhere.
//   - Never silent: the first local reply after a switch starts with a code-worded line, every local bubble carries
//     the "local" tag, and "Claude is answering again." starts the first reply after.
//   - No automatic fallback otherwise: the local model failing never sends a request to the provider, and a reply
//     the provider has begun is never taken over.
//   - Asks for pi, the screen, drawing or clicking are refused on the local route by a code-worded line.
//   - Chosen (round 3, item 3, step 1): with the local model chosen (models.mjs), every request goes to it, as it does
//     offline; it isn't private mode. Off (no local.address): nothing is sent anywhere.
//   - Venice chosen (round 3, item 3, step 4): every request goes to Venice, never in place of another provider that
//     failed; a private request still goes to the local model alone, and with no network at all and local.whenOffline
//     on, the local model answers, as it does for Claude.
import { plainNum } from './answers.mjs';
import { SMALL_WORDS, afterSmall, phraseWords, saidAlone } from './phrases.mjs';
import { piAsked, pisNumber } from './piframe.mjs'; // round 4, E6d: the hand-off to pi, found by code on every route

export const PRIVATE_PHRASES = ['keep this private', 'keep it private', 'this is private', 'private mode', 'go private', 'private mode on', 'privately'];
export const BACK_PHRASES = ['back to claude', 'go back to claude', 'private mode off', 'end private mode', 'stop private mode', 'leave private mode'];
const words = (t) => plainNum(t);
/** What he said about private mode. → { mode: true } (a private phrase alone: the mode), { request: text } (one at
 *  the start of a request: that request is private; text: the rest, as he said it), { back: true } ("back to
 *  Claude" alone), or null. fill: the small words every phrase answered by code shares (phrases.mjs smallFill), which
 *  may also come before a private phrase that opens a request. */
export function privateAsk(text, fill = SMALL_WORDS) {
  if (saidAlone(text, PRIVATE_PHRASES, fill, { repeat: true })) return { mode: true };
  if (saidAlone(text, BACK_PHRASES, fill, { repeat: true })) return { back: true };
  const raw = afterSmall(text, fill);
  for (const p of [...PRIVATE_PHRASES].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`^${phraseWords(p).join('\\s+')}\\b[\\s,.:;!-]*`, 'i');
    const m = re.exec(raw);
    if (m && raw.slice(m[0].length).trim()) return { request: raw.slice(m[0].length).trim() };
  }
  return null;
}

// Round 4, E6c (BROKEN 27, the owner, 2026-12-13): asked for pi on the local or Venice route, the reply says what pi
// is, that it runs on Claude's route only, and how to switch. Before this the model answered for itself and said it
// could only keep to-dos, reminders and notes, which says nothing true about pi.
// Round 4, E6d (the owner, 2026-12-19): pi works on every route now, so this line no longer sends him to Claude. It
// is for what is about pi but is no hand-off ("what is pi?"): what pi is, and how to hand it something.
export const PI_WHAT = 'pi writes and runs code for you, in the folder your pi settings name. Say "ask pi to" and what you want done, and you see the exact words before anything is sent.';
export const PI_ELSEWHERE = Object.freeze({ local: PI_WHAT, venice: PI_WHAT });
// Every way he asks for pi: a hand-off, a question about what it is doing, or pi addressed by name.
const PI_ASK = new RegExp([
  String.raw`\b(?:ask|tell|get|have|use|let|start|run|give)\s+(?:a\s+)?pi\b`,
  String.raw`\bpi\s+(?:task|job|run)\b`,
  String.raw`\b(?:hand|send|pass|give|throw)\s+(?:it|this|that|the \w+)?\s*(?:over\s+)?(?:to|off to)\s+pi\b`,
  String.raw`\b(?:is|was|can|could|will|would|should|does|did)\s+pi\b`,
  String.raw`\bwhat\s+(?:is|'?s)\s+pi\b|\bhow\s+(?:is|'?s)\s+pi\b`,
  String.raw`\bpi\s+(?:is|was)\s+(?:still\s+)?(?:working|running|busy|on it)\b`,
  String.raw`\bstop\s+pi\b|\bpi'?s\s+task\b`,
  // Round 4, E6d: "pi, fix the script" is a hand-off now (piframe.mjs), and a sentence that merely opens with the
  // word ("pi is about 3.14") is nothing to do with pi at all, so the bare opening is no longer one of these.
].join('|'), 'u');

// What the local model can't do here, found by code in what he said, each with its line.
const ASK = '^ (?:(?:please|can you|could you|would you|will you|ok|okay|hey|now|then|and) )*';
const CANT = [
  [PI_ASK, 'pi'],
  [/\b(?:on|at|of) (?:my|the|this) (?:screen|display)\b|\bscreenshot\b|\bscreen shot\b|\bwhat am i looking at\b|\b(?:this|that|the front) window\b/, 'looking at the screen'],
  [new RegExp(`${ASK}(?:draw|sketch|illustrate|diagram|plot)\\b|\\b(?:draw|sketch) (?:me|a|an|the|it|this|that)\\b|\\b(?:make|show me|give me|create) (?:a |me a )?(?:diagram|chart|graph|plot)\\b`), 'drawing'],
  [new RegExp(`${ASK}(?:click|double click|right click|press|type)\\b|\\bclick (?:on|the)\\b|\\btype (?:it |this |that )?in(?:to)? \\w`), 'clicking or typing in an app'],
];
/** The code-worded refusal for an ask the local model can't do, or ''. A hand-off to pi is not one of them any more
 *  (round 4, E6d): code makes the hand-off itself, the same on every route. */
export function cantLocally(text) {
  if (piAsked(text) || pisNumber(text)) return ''; // BROKEN 36: the number is the model's
  const t = ` ${words(text)} `.replace(/ (?:pi|pie) day /g, ' the day '); // BROKEN 37: Pi Day is no ask for pi
  for (const [re, what] of CANT) if (re.test(t)) return what === 'pi' ? PI_ELSEWHERE.local : `That needs Claude: ${what} can't be done with the local model. Nothing was sent.`;
  return '';
}
/** The same, on Venice's route (it has the local route's tools only). */
export function cantOnVenice(text) {
  if (piAsked(text) || pisNumber(text)) return ''; // BROKEN 36: the number is the model's
  const t = ` ${words(text)} `.replace(/ (?:pi|pie) day /g, ' the day '); // BROKEN 37: Pi Day is no ask for pi
  for (const [re, what] of CANT) if (re.test(t)) return what === 'pi' ? PI_ELSEWHERE.venice : `That needs Claude: ${what} can't be done with Venice. Nothing was sent.`;
  return '';
}

export const SWITCH_OFFLINE = 'Claude can\'t be reached, so the local model on this Mac is answering.';
export const SWITCH_PRIVATE = 'Private: the local model on this Mac is answering, and nothing goes to Claude.';
export const SWITCH_CHOSEN = 'The local model on this Mac is answering, as you chose.';
export const SWITCH_VENICE_OFFLINE = 'Venice can\'t be reached, so the local model on this Mac is answering.';
export const SWITCH_VENICE = 'Venice is answering, as you chose.';
export const PRIVATE_ON = 'Private mode is on: the local model on this Mac answers, and nothing goes to Claude until you say "back to Claude".';
// Round 4, E6c (BROKEN 20, the owner's note 11): the local model's process is stopped while an online model answers,
// so private mode may have to wake it. The line says what that costs, in whole seconds, and only while it is asleep.
export const wakeNote = (seconds = 0) => (seconds > 0 ? `It is asleep, so the first answer takes about ${Math.round(seconds)} seconds.` : '');
/** The line for "keep this private", with the wake's cost when the local model is asleep. */
export const privateOnLine = (seconds = 0) => [PRIVATE_ON, wakeNote(seconds)].filter(Boolean).join(' ');
/** Whether the local model's process is needed at all: private mode, the local model chosen, or no network with
 *  local.whenOffline on. Nothing else keeps it running (BROKEN 20). */
export const localNeeded = ({ chosen = 'claude', privateMode = false, offline = false, whenOffline = false } = {}) => !!privateMode || chosen === 'local' || (!!offline && !!whenOffline);
export const PRIVATE_OFF = 'Private mode is off.';
export const BACK_AGAIN = 'Claude is answering again.';
export const LOCAL_TAG = 'local';
/** Mission Control's new look, addition (a) (the owner, 2026-12-09): a line that says who answers names the model and
 *  where it runs, never a bare "the local model". names: { local, claude, venice } (each a name, or empty to keep the
 *  line as above). */
export function named(line, names = {}) {
  let t = String(line ?? '');
  if (names.local) t = t.replace(/\b([Tt])he local model on this Mac\b/g, `${names.local} on this Mac`);
  if (names.venice) t = t.replace(/^Venice is answering\b/, `${names.venice} at Venice is answering`);
  if (names.claude) t = t.replace(/\bClaude is answering again\b/, `${names.claude} at Anthropic is answering again`);
  return t;
}
export const PRIVATE_TAG = 'local · private';

/** Where a request goes. privateMode: the mode is on; privateThis: this request is private; offline: the shell says
 *  the Mac has no network; local: loadSettings().local; chosen: 'local' when the local model is the one chosen,
 *  'venice' when a Venice model is. → 'local' | 'claude' | 'venice' | 'none' (private or chosen, and the local model
 *  is off: nothing is sent anywhere). */
export function routeFor({ privateMode = false, privateThis = false, offline = false, local = {}, chosen = 'claude' }) {
  const on = !!local.address;
  if (privateMode || privateThis) return on ? 'local' : 'none';
  if (chosen === 'local') return on ? 'local' : 'none';
  if (chosen === 'venice') return offline && on && local.whenOffline ? 'local' : 'venice';
  if (offline && on && local.whenOffline) return 'local';
  return 'claude';
}

/** A failure that means the provider can't be reached, before any reply: no network, no name, no route, refused.
 *  A timeout, a stall or an answer from the provider (an error status) is not one: a slow provider never switches. */
export function isNetworkError(err) {
  const codes = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'ECONNREFUSED', 'ENETDOWN', 'EADDRNOTAVAIL', 'ECONNRESET']);
  for (let e = err, k = 0; e && k < 5; e = e.cause, k++) {
    if (codes.has(e.code) || codes.has(e.errno)) return true;
    if (/\b(?:getaddrinfo|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|ECONNREFUSED|network is unreachable|internet connection appears to be offline)\b/i.test(String(e.message ?? ''))) return true;
  }
  return false;
}

/** The lines that say which model is answering, kept across requests. → { before(route, why) → the line to say first
 *  ('' when none), state() } */
export function createAnnouncer({ names = () => ({}) } = {}) {
  let last = 'claude', lastWhy = '';
  const said = (line) => { if (!line) return ''; let n = {}; try { n = names() ?? {}; } catch { n = {}; } return named(line, n); };
  function raw(route, why) {
    if (route === 'claude') { const was = last; last = 'claude'; lastWhy = ''; return was === 'local' || was === 'venice' ? BACK_AGAIN : ''; }
    if (route === 'venice') { const line = last !== 'venice' ? SWITCH_VENICE : ''; last = 'venice'; lastWhy = why; return line; }
    if (route !== 'local') return '';
    const line = last !== 'local' || lastWhy !== why ? (why === 'private' ? SWITCH_PRIVATE : why === 'chosen' ? SWITCH_CHOSEN : why === 'venice-offline' ? SWITCH_VENICE_OFFLINE : SWITCH_OFFLINE) : '';
    last = 'local'; lastWhy = why;
    return line;
  }
  return {
    before: (route, why = '') => said(raw(route, why)),
    state: () => ({ last, why: lastWhy }),
  };
}
