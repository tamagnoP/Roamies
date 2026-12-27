// Local-only build, feature 23 (stage 4), the owner's answer 4: what is made in private mode is hidden from Claude for
// good. A to-do, reminder or note made in a private request carries a private mark; Claude gets a count of the
// private items, never their titles or text. The local model sees them, and check-ins, the daily note and task pages
// work for them as for any other. The owner lifts the mark by asking, with a yes.
//
// Where the mark is kept:
//   - a to-do or reminder: `private: true` on it, in ~/Ladoa/memory/memory.json (store.mjs);
//   - a note: `private: true` in the note's own front matter, and its title in state.json under "privateNotes" (the
//     list the count and the redaction use, so the vault isn't read for every request).
// Every place that must respect it (each tested):
//   1. the live state (the outline, today's blocks): titles hidden, a count line (sidekick.mjs, livePrompt);
//   2. list_commitments: private ones left out, with a count (calendar.mjs);
//   3. search_notes, read_note, notes_for, link_note: private notes left out or refused, with a count (notes.mjs);
//   4. every other tool result Claude gets (show_day, plan_day, show_pending, a daily note found by search): the
//      private titles replaced (redact, below, wrapped round each tool for Claude in sidekick.mjs);
//   5. the side calls: the fold, the memory update, the handover's part two (their inputs), and the handover message
//      that opens Claude's new conversation;
//   6. after a Claude reply given a list or count of the to-dos, the app's own line says how many are private
//      (listedTodos, privateAfter; sidekick.mjs);
//   7. the private exchanges themselves: answered by the local model only, kept in its own history, never placed in
//      Claude's conversation (localroute.mjs, route.mjs).
// The local route's tool calls carry { seePrivate: true }; anything without it is Claude's, and sees no private item.
import fs from 'node:fs';
import { plainNum, unfilled } from './answers.mjs';

export const PRIVATE_WORD = '[private]';
/** The activity log's view of a tool call (the owner, 2026-11-26): each argument by its length only, never a title,
 *  a name, a path or any text. A value that isn't text is measured as JSON. */
export const argLengths = (args) => Object.fromEntries(Object.entries(args && typeof args === 'object' ? args : {}).map(([k, v]) => [k, typeof v === 'string' ? v.length : (JSON.stringify(v) ?? '').length]));
/** A tool's result (or error), for the activity log: its length only. */
export const resultLength = (r) => (typeof r === 'string' ? r : (JSON.stringify(r ?? '') ?? '')).length;
const MARKED = /^private:\s*(["']?)(?:true|yes)\1\s*$/i; // `private: true`, as Ladoa writes it; True, yes, and either in quotes too (the owner, 2026-12-27)
/** The private mark in a note's front matter (BROKEN M65): 'private', 'open', or 'unknown' when the header doesn't end within
 *  the text. whole: the text is the whole file (its last line counts too). Only the header is looked at, never the body. */
function markIn(text, whole) {
  const lines = String(text ?? '').replace(/^\uFEFF/, '').split('\n');
  if (!whole) lines.pop(); // it may be cut
  if (!lines.length) return 'unknown';
  if (!/^---\s*$/.test(lines[0])) return 'open';
  let mark = 'open';
  for (const line of lines.slice(1)) {
    if (/^---\s*$/.test(line)) return mark;
    if (MARKED.test(line)) mark = 'private';
  }
  return mark === 'private' ? mark : 'unknown';
}
/** Whether a note's text marks it private (its front matter has `private: true`), or its header never ends. */
export const privateNote = (text) => markIn(text, true) !== 'open';
export const HEADER_MOST = 1 << 20; // of a note's file, the most read to find its header's end
/** A note file's mark: 'private', 'open', or 'unknown' when it can't be read or its header doesn't end within HEADER_MOST. */
export function markOf(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    for (let most = 4096; ; most *= 16) {
      const b = Buffer.alloc(Math.min(most, HEADER_MOST, size)), n = fs.readSync(fd, b, 0, b.length, 0);
      if (n < b.length) return 'unknown';
      const mark = markIn(b.toString('utf8'), n === size);
      if (mark !== 'unknown' || n === size || n >= HEADER_MOST) return mark;
    }
  } catch { return 'unknown'; } finally { if (fd !== undefined) { try { fs.closeSync(fd); } catch { /* read already */ } } }
}
/** Whether a note file counts as private: marked, or not known (the owner, 2026-12-27). */
export const privateFile = (file) => markOf(file) !== 'open';

const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Text for Claude with every private title in it replaced by PRIVATE_WORD (any case, whole words; titles under 3
 *  characters are left alone). */
export function redact(text, titles = []) {
  const list = [...new Set(titles.map((t) => String(t ?? '').trim()).filter((t) => t.length >= 3))].sort((a, b) => b.length - a.length);
  if (!list.length || typeof text !== 'string') return text;
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(esc).join('|')})(?![\\p{L}\\p{N}])`, 'giu'), PRIVATE_WORD);
}
/** A tool result for Claude, redacted: a string, or the text parts of a result with content. */
export function redactResult(r, titles) {
  if (typeof r === 'string') return redact(r, titles);
  if (r && typeof r === 'object' && Array.isArray(r.content)) return { ...r, content: r.content.map((p) => (p?.type === 'text' ? { ...p, text: redact(p.text, titles) } : p)) };
  return r;
}
/** The line Claude gets about what it can't see. → '' when nothing is private. */
export function privateCount(todos, notes) {
  if (!todos && !notes) return '';
  const parts = [todos ? `${todos} to-do${todos === 1 ? '' : 's'} or reminder${todos === 1 ? '' : 's'}` : '', notes ? `${notes} note${notes === 1 ? '' : 's'}` : ''].filter(Boolean);
  return `- Private: ${parts.join(' and ')} made in private mode; you never see their titles or text (shown as ${PRIVATE_WORD}).`;
}

// Feature 23 (2026-11-26): after a Claude reply that was given a list or a count of the to-dos while private ones were
// left out, the app adds one line of its own; Claude is never asked to say it. Given: one of these tools ran in that
// request, or the reply itself counts to-dos or reminders (it had the outline, whose numbers leave private ones out).
export const TODO_LIST_TOOLS = new Set(['list_commitments', 'show_day', 'plan_day', 'read_app']);
const COUNTED = /\b(?:\d+|no|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|a few|several)\s+(?:[a-z]+\s+){0,2}(?:to-?dos?|reminders?)\b/i;
/** Whether a Claude request gave a list or a count of the to-dos: tools (the names it called), reply (its text). */
export const listedTodos = (tools = [], reply = '') => tools.some((t) => TODO_LIST_TOOLS.has(t)) || COUNTED.test(String(reply ?? ''));
/** The app's line after such a reply. n: the private to-dos and reminders. → '' when there are none. */
export const privateAfter = (n) => (n > 0 ? `${n === 1 ? 'There is 1 private to-do or reminder' : `There are ${n} private to-dos or reminders`}; only the local model can show ${n === 1 ? 'it' : 'them'}.` : '');

// Lifting the mark: said by the owner, matched by code, then a yes in a bubble.
export const LIFT = [
  /^(?:please )?(?:lift|remove|take off|drop) the private mark (?:from|on|off) (.+)$/,
  /^(?:please )?make (.+?) (?:not private|public|visible to claude)$/,
  /^(.+?) (?:is|isn t|isnt) (?:no longer private|not private any ?more|not private)$/,
];
/** "Lift the private mark from <title>": → { title } (his words for the item), or null. */
export function liftAsk(text) {
  const t = unfilled(text, plainNum);
  for (const re of LIFT) { const m = re.exec(t); if (m) return { title: m[1].replace(/^(?:the|my) /, '').trim() }; }
  return null;
}
export const liftQuestion = (title) => `Lift the private mark from "${title}"? Claude will see it from then on.`;
export const LIFT_NONE = 'No private to-do or note has that title. Nothing was changed.';

/** The note's text with its private mark lifted (`private: true` becomes `private: false` in the front matter). */
export const unmarkNote = (text) => String(text).replace(/^(---\r?\n(?:[^\n]*\r?\n)*?)private:\s*(?:(["']?)(?:true|yes)\2)(\s*\r?\n)/i, '$1private: false$3');
