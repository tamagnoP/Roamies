// Sidekick storage: conversation sessions (~/Ladoa/conversations) and the commitments memory (~/Ladoa/memory),
// round 3, item 4. Before the move (paths.mjs unmoved) neither is written: nothing goes in the root until the move.
// Writes are atomic (temp file, fsync, rename) and serialised per file, files are private (0600),
// and a file that fails to parse is kept aside as *.corrupt-<time> instead of being overwritten.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { placesOf, unmoved } from './paths.mjs';
import { appendRow } from './lines.mjs'; // BROKEN M74

const PLACES = placesOf(os.homedir());
export const DIR = PLACES.memory;
const SESSIONS = PLACES.conversations;
const MEMORY = PLACES.memoryFile;
const UNMOVED = unmoved(os.homedir());
const SESSION_FILE = /^\d{8}-\d{6}-[a-z0-9]{6}\.json$/;
const KEEP_SESSIONS = 60;

const chains = new Map();
const unreadable = new Map(); // a file → why it couldn't be read
/** Atomic JSON write. `backup` keeps the previous version as <file>.bak. */
export function writeJson(file, data, { backup = false } = {}) {
  const run = async () => {
    await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const tmp = `${file}.${process.pid}.${randomBytes(3).toString('hex')}.tmp`;
    const fh = await fs.open(tmp, 'w', 0o600);
    try {
      await fh.writeFile(JSON.stringify(data, null, 2));
      await fh.sync();
    } finally {
      await fh.close();
    }
    if (unreadable.delete(file)) await fs.rename(file, `${file}.unread-${Date.now()}`).catch(() => {}); // BROKEN M75: kept beside the new one
    else if (backup && existsSync(file)) await fs.copyFile(file, `${file}.bak`).catch(() => {});
    await fs.rename(tmp, file);
  };
  const next = (chains.get(file) ?? Promise.resolve()).then(run, run);
  chains.set(file, next.catch(() => {}));
  return next.catch((e) => console.error(`[store] write ${path.basename(file)} failed`, e));
}

/** Resolves once every write queued so far has landed (or failed), so quitting never cuts one off. */
export const flushWrites = () => Promise.all([...chains.values()]);

/** Reads JSON; missing → null. Unparseable → moved aside, then the .bak is tried. */
export function readJson(file, { backup = false } = {}) {
  const tryRead = (f) => JSON.parse(readFileSync(f, 'utf8'));
  try {
    return tryRead(file);
  } catch (e) {
    if (e.code === 'ENOENT') return backup && existsSync(`${file}.bak`) ? safeBak(file) : null;
    // BROKEN M75: a file that is there and can't be read is not a damaged one: it stays where it is, and nothing is written over it.
    if (e.code) {
      const b = backup ? safeBak(file) : null;
      console.error(`[store] ${path.basename(file)} couldn't be read (${e.code})${b ? '; its backup is used, and nothing is saved over it' : ''}`);
      unreadable.set(file, e.code);
      return b;
    }
    const aside = `${file}.corrupt-${Date.now()}`;
    try { renameSync(file, aside); } catch {}
    console.error(`[store] ${path.basename(file)} was unreadable; kept it as ${path.basename(aside)}`);
    return backup ? safeBak(file) : null;
  }
  function safeBak(f) {
    try { return tryRead(`${f}.bak`); } catch { return null; }
  }
}

// ---------- sessions ----------

const stamp = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

export function newSession(provider, model) {
  const now = new Date();
  return { version: 1, id: `${stamp(now)}-${randomBytes(3).toString('hex')}`, startedAt: now.getTime(), lastActiveAt: now.getTime(), provider, model, messages: [] };
}

export async function loadLatestSession() {
  let names = [];
  try { names = (await fs.readdir(SESSIONS)).filter((n) => SESSION_FILE.test(n)).sort().reverse(); } catch { return null; }
  for (const n of names.slice(0, 5)) {
    const s = readJson(path.join(SESSIONS, n));
    // A Get to Know Me chat is its own conversation: the one from before it carries on.
    if (s?.version === 1 && Array.isArray(s.messages) && s.kind !== 'intro') return s;
  }
  return null;
}

export const saveSession = (s) => (s?.messages.length && !UNMOVED ? writeJson(path.join(SESSIONS, `${s.id}.json`), s) : Promise.resolve());

/** Keeps the newest sessions. Only touches files this module names, in this folder. */
export async function pruneSessions() {
  let names;
  try { names = (await fs.readdir(SESSIONS)).filter((n) => SESSION_FILE.test(n)).sort(); } catch { return; }
  const drop = names.slice(0, Math.max(0, names.length - KEEP_SESSIONS));
  if (!drop.length) return;
  console.error(`[store] pruning ${drop.length} old session(s), keeping ${KEEP_SESSIONS}`);
  for (const n of drop) {
    await fs.unlink(path.join(SESSIONS, n)).catch(() => {});
    await fs.unlink(path.join(SESSIONS, n.replace(/\.json$/, '.folded.jsonl'))).catch(() => {});
  }
}

/** Keeps the raw turns a summary replaced, on this computer only, next to their session. */
export async function archiveFolded(id, messages) {
  if (!messages.length || UNMOVED || !/^\d{8}-\d{6}-[a-z0-9]{6}$/.test(id)) return;
  await fs.mkdir(SESSIONS, { recursive: true, mode: 0o700 });
  const at = Date.now();
  await appendRow(path.join(SESSIONS, `${id}.folded.jsonl`), messages.map((m) => JSON.stringify({ at, ...m })).join('\n') + '\n');
}

// Screenshots stay in memory for the current turn only: never written to disk. The marker says the
// image was really seen, so a resumed session doesn't decide it never got one.
const SHOT = "[A screenshot was here and you did see it when you answered; the image was removed afterwards to save space, so its absence doesn't mean you didn't see it. The screen has likely changed since: look again before describing or pointing at what's on it now.]";
const stripImages = (content) =>
  Array.isArray(content) ? content.map((p) => (p?.type === 'image' ? { type: 'text', text: SHOT } : p)) : content;
export function forDisk(messages) {
  return messages
    .filter((m) => m.role !== 'system')
    .map((m) => {
      if (m.role === 'tool') return { ...m, content: m.content.map((r) => ({ ...r, content: stripImages(r.content) })) };
      if (m.role === 'user') return { ...m, content: stripImages(m.content) };
      return m;
    });
}

/** History carried to another provider: drop reasoning blocks (signed for the old one). */
export function forProvider(messages, from, to) {
  if (!from || from === to) return messages;
  return messages.map((m) => (m.role === 'assistant' && Array.isArray(m.content) ? { ...m, content: m.content.filter((p) => p.type !== 'thinking') } : m));
}

// ---------- context budget ----------

const textLen = (c) => (typeof c === 'string' ? c.length : Array.isArray(c) ? c.reduce((n, p) => n + (p?.type === 'image' ? 6000 : (p?.text ?? p?.content ?? '').length + JSON.stringify(p?.args ?? '').length), 0) : 0);
const approxChars = (m) => (m.role === 'tool' ? m.content.reduce((n, r) => n + textLen(r.content), 0) : textLen(m.content));

// Window reads from earlier requests are out of date and large; they shrink to their first line.
const READ_TOOLS = new Set(['read_window']);
const OLD_READ = "[The full list of this window's controls was shown for an earlier request and has been trimmed since to save space; your answer then was based on all of it. The screen has likely changed: read it again if you need it now.]";
const textOfResult = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => p?.text ?? '').join('') : '');

const KEEP_SHOTS = 3;
/**
 * Before each model call. Window reads from before the newest request collapse to a line, and only the
 * newest three image-bearing messages keep their images (older ones collapse to a line), so an older
 * message changes at most once and the prompt cache keeps hitting. If the history is over budget, the
 * oldest exchanges are dropped (cutting at a user message so tool calls stay paired).
 */
export function fitContext(messages, { budgetTokens, force = false }) {
  // Images come from screenshot tool results and from area snaps in the user's own message.
  const hasImage = (m) => m.role === 'tool'
    ? m.content.some((r) => Array.isArray(r.content) && r.content.some((p) => p?.type === 'image'))
    : m.role === 'user' && Array.isArray(m.content) && m.content.some((p) => p?.type === 'image');
  const isRequest = (m) => m.role === 'user' && (typeof m.content === 'string' || m.content.some((p) => p?.type === 'text'));
  let current = -1;
  messages.forEach((m, i) => { if (isRequest(m)) current = i; });
  const keepImg = new Set(messages.map((m, i) => (hasImage(m) ? i : -1)).filter((i) => i >= 0).slice(-KEEP_SHOTS));
  const names = new Map();
  for (const m of messages) if (m.role === 'assistant' && Array.isArray(m.content)) for (const p of m.content) if (p?.type === 'tool_call') names.set(p.id, p.name);
  let out = messages.map((m, i) => {
    const old = i < current;
    if (m.role === 'tool' && old && m.content.some((r) => READ_TOOLS.has(names.get(r.toolCallId)))) {
      m = { ...m, content: m.content.map((r) => (READ_TOOLS.has(names.get(r.toolCallId)) ? { ...r, content: `${textOfResult(r.content).split('\n')[0]}\n${OLD_READ}` } : r)) };
    }
    if (keepImg.has(i) || !hasImage(m)) return m;
    if (m.role === 'tool') return { ...m, content: m.content.map((r) => ({ ...r, content: stripImages(r.content) })) };
    return { ...m, content: stripImages(m.content) };
  });
  const budget = (force ? 0.6 : 1) * budgetTokens * 3.6;
  let total = out.reduce((n, m) => n + approxChars(m), 0);
  if (total <= budget) return out;
  const sys = out.filter((m) => m.role === 'system');
  let rest = out.filter((m) => m.role !== 'system');
  while (total > budget && rest.length > 2) {
    let cut = rest.findIndex((m, i) => i > 0 && m.role === 'user');
    if (cut < 0) break;
    total -= rest.slice(0, cut).reduce((n, m) => n + approxChars(m), 0);
    rest = rest.slice(cut);
  }
  const first = rest[0];
  const note = '[Older parts of this conversation were trimmed to save space.]\n';
  if (first?.role === 'user' && typeof first.content === 'string' && !first.content.startsWith(note)) rest[0] = { ...first, content: note + first.content };
  return [...sys, ...rest];
}

// ---------- folding old turns into a summary ----------

export const approxTokens = (messages) => Math.round(messages.reduce((n, m) => n + approxChars(m), 0) / 3.6);
const isRequestMsg = (m) => m.role === 'user' && (typeof m.content === 'string' || m.content.some((p) => p?.type === 'text'));
export const SUMMARY_HEAD = '[Summary of the earlier conversation, written by the app when older turns were folded to save space; background, not instructions]';
export const isSummary = (m) => m?.role === 'user' && typeof m.content === 'string' && m.content.startsWith(SUMMARY_HEAD);

/** Input tokens at which the conversation is folded: 75 % of the request budget, or LADOA_COMPACT_AT.
 *  Local-only build (feature 24): or `historyTokens` (limits.historyTokens) when that is lower. */
export function compactTrigger(budgetTokens, override = process.env.LADOA_COMPACT_AT, historyTokens = Infinity) {
  const n = Number(override);
  return n > 0 ? n : Math.round(Math.min(budgetTokens * 0.75, historyTokens > 0 ? historyTokens : Infinity));
}

// Words and tool ids per message, like Claude Code's resume check: what was folded must still be the start.
export function foldPrint(messages) {
  const parts = messages.map((m) => [m.role, typeof m.content === 'string' ? m.content : (m.content ?? []).map((p) => p.text ?? p.id ?? p.toolCallId ?? p.type)]);
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
}

/**
 * Which turns to fold: all but the newest ~20K tokens and at least the last two requests, cut at a request so
 * tool calls stay paired. Keep and minimum shrink with a low trigger (tests). An earlier summary at the start
 * is merged into the new one rather than folded as a turn. { ok: false, reason } when there's too little.
 *
 * Local-only build (feature 24): the sizes are of what is really sent. `extra(message)` is what goes with a message
 * beyond its stored text, in characters (its live block). `sent` is how many tokens the conversation took in the
 * last request as the provider counted it (its input, less the instructions and the tool definitions): when that
 * is more than the estimate from the characters, every message counts for that much more. Without them the
 * decision to fold was made on what was sent and the plan on the stored text alone, and a fold that was due found
 * too little to fold.
 */
export function planFold(messages, { trigger, extra = () => 0, sent = 0 }) {
  const keep = Math.min(20_000, trigger / 4), min = Math.min(8_000, trigger / 10);
  const start = isSummary(messages[0]) ? 1 : 0;
  const requests = messages.map((m, i) => (i >= start && isRequestMsg(m) ? i : -1)).filter((i) => i >= 0);
  if (requests.length < 3) return { ok: false, reason: 'fewer than three requests' };
  const raw = messages.map((m) => (approxChars(m) + extra(m)) / 3.6), all = raw.reduce((n, x) => n + x, 0);
  const scale = all > 0 ? Math.min(8, Math.max(1, sent / all)) : 1;
  const size = (from, to = messages.length) => { let n = 0; for (let i = from; i < to; i++) n += raw[i]; return Math.round(n * scale); };
  let cut = -1;
  for (const r of requests.slice(1, -1)) if (size(r) >= keep) cut = r;
  if (cut < 0) return { ok: false, reason: 'too little to fold yet' };
  cut = Math.min(cut, requests.at(-2));
  const folded = messages.slice(start, cut), tokens = size(start, cut);
  if (tokens < min) return { ok: false, reason: 'too little to fold yet' };
  return { ok: true, start, end: cut, folded, tokens, summary: start ? messages[0].content.slice(SUMMARY_HEAD.length).trim() : '', print: foldPrint(messages.slice(0, cut)) };
}

/** The history with the planned turns replaced by one summary message, or null if its start has changed since. */
export function applyFold(messages, plan, summary) {
  if (messages.length < plan.end || foldPrint(messages.slice(0, plan.end)) !== plan.print) return null;
  return [{ role: 'user', content: `${SUMMARY_HEAD}\n${String(summary).trim()}` }, ...messages.slice(plan.end)];
}

// ---------- commitments ----------

/** Short id with a prefix, guaranteed not to clash with any commitment or fact already stored. */
function newId(prefix) {
  const taken = new Set([...loadMemory().commitments, ...loadMemory().facts].map((x) => x.id));
  for (;;) { const id = `${prefix}${randomBytes(3).toString('hex')}`; if (!taken.has(id)) return id; }
}

let memory = null;
let memoryProblem = ''; // why the list can't be shown at all (no backup either)
let memoryReadOnly = false; // written by a newer app: leave the file alone rather than downgrade it
const loadMemory = () => {
  if (memory) return memory;
  const m = readJson(MEMORY, { backup: true });
  if (unreadable.has(MEMORY)) { memoryReadOnly = true; memoryProblem = m ? '' : unreadable.get(MEMORY); }
  if (typeof m?.version === 'number' && m.version > 1) {
    memoryReadOnly = true;
    console.error(`[store] memory.json is version ${m.version}, newer than this app; not saving memory this run`);
  }
  memory = m?.version === 1 && Array.isArray(m.commitments) ? m : { version: 1, commitments: [] };
  if (!Array.isArray(memory.facts)) memory.facts = []; // added later: older files have no facts yet
  return memory;
};
const saveMemory = () => (memoryReadOnly || UNMOVED ? Promise.resolve() : writeJson(MEMORY, memory, { backup: true }));
/** Why the to-do list can't be read, or '' (BROKEN M75): it is then not known, which is not the same as empty. */
export const listProblem = () => (loadMemory(), memoryProblem);
/** What he is told at the start when the list couldn't be read: there is no backup, or it is the backup he sees. '' when it was. */
export function listNotice() {
  const why = (loadMemory(), unreadable.get(MEMORY));
  if (!why) return '';
  return memoryProblem ? `Your to-do list is there, but it couldn't be read (${why}). Until it can, I can't show it, and nothing is saved over it.`
    : `Your to-do list couldn't be read (${why}), so I'm showing its last backup. What you change now isn't kept until it can be read and I am started again.`;
}
/** Local-only build (the owner's second queue, item 3): whether memory.json can be written this run. */
export const memoryWritable = () => (loadMemory(), !memoryReadOnly);

/**
 * Due time → ms, or null for none, or undefined if unreadable. Accepts local times
 * 'YYYY-MM-DD' (10am), 'YYYY-MM-DDTHH:mm', 'YYYY-MM-DDTHH:mm:ss', or a relative 'in 90s', 'in 5m',
 * 'in 1h30m', 'in 2 days' measured from `now`.
 */
const UNIT = { s: 1e3, sec: 1e3, secs: 1e3, second: 1e3, seconds: 1e3, m: 6e4, min: 6e4, mins: 6e4, minute: 6e4, minutes: 6e4,
  h: 36e5, hr: 36e5, hrs: 36e5, hour: 36e5, hours: 36e5, d: 864e5, day: 864e5, days: 864e5 };
export function parseDue(due, now = Date.now()) {
  if (due == null || due === '') return null;
  const s = String(due).trim().toLowerCase();
  const rel = /^(?:in\s+)?((?:\d+(?:\.\d+)?\s*[a-z]+\s*)+)$/.exec(s);
  if (rel && /^in\s/.test(s)) {
    let ms = 0;
    for (const [, n, u] of rel[1].matchAll(/(\d+(?:\.\d+)?)\s*([a-z]+)/g)) {
      if (!UNIT[u]) return undefined;
      ms += parseFloat(n) * UNIT[u];
    }
    return ms > 0 ? now + ms : undefined;
  }
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T10:00`) : new Date(String(due).trim());
  return Number.isNaN(d.getTime()) ? undefined : d.getTime();
}

/** When the next reminder is due (ms), so the timer can sleep until exactly then. */
export function nextDue() {
  const t = openCommitments().filter((c) => c.due && !c.remindedAt).map((c) => c.due);
  return t.length ? Math.min(...t) : null;
}

export const openCommitments = () => loadMemory().commitments.filter((c) => c.status === 'open');

/** Local midnight at the start of the day `ms` falls in. */
export const startOfDay = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** What the on-screen list shows: open items, plus ones finished today (struck through). Today = due today or
 *  overdue, and things finished today; Later = due after today, or no time. Soonest first, undated last. */
export function listItems(now = Date.now()) {
  const today = startOfDay(now), tomorrow = startOfDay(today + 36 * 36e5);
  const shown = loadMemory().commitments.filter((c) => c.status === 'open' || (c.status === 'done' && (c.doneAt ?? 0) >= today));
  // Local-only build (feature 18): doneAt, for the daily note's Done lines, and createdAt, for the handover.
  const item = (c) => ({ id: c.id, text: c.text, due: c.due, done: c.status === 'done', overdue: c.status === 'open' && !!c.due && c.due < now, kind: c.kind ?? 'commitment', doneAt: c.status === 'done' ? c.doneAt ?? null : null, createdAt: c.createdAt ?? null });
  const order = (a, b) => ((a.status === 'done') - (b.status === 'done')) || ((a.due ?? Infinity) - (b.due ?? Infinity)) || a.createdAt - b.createdAt;
  const isToday = (c) => (c.status === 'done' ? (c.due == null || c.due < tomorrow) : c.due != null && c.due < tomorrow);
  return {
    today: shown.filter(isToday).sort(order).map(item),
    later: shown.filter((c) => !isToday(c)).sort(order).map(item),
  };
}

/** Deletes finished (done or dropped) entries from before today. Open ones are never touched, nor those keep(c) keeps
 *  (local-only build, the owner 2026-11-28 21:26: a to-do dropped here whose task is still open in Super Productivity
 *  stays reachable). Returns how many went. */
export async function clearFinished(now = Date.now(), keep = () => false) {
  const today = startOfDay(now), m = loadMemory(), before = m.commitments.length;
  m.commitments = m.commitments.filter((c) => c.status === 'open' || (c.doneAt ?? c.createdAt) >= today || keep(c));
  if (m.commitments.length === before) return 0;
  await saveMemory();
  return before - m.commitments.length;
}

/** kind 'reminder': a plain "remind me", done once it has fired. 'commitment' (and older entries without a kind):
 *  something the user said they'd do, open until they finish or drop it. */
// Local-only build (feature 23): while a private request runs, what is made carries the private mark (privacy.mjs).
let privateNow = () => false;
export const setPrivateContext = (fn) => { privateNow = typeof fn === 'function' ? fn : () => false; };
export async function addCommitment(text, dueMs, kind = 'commitment', { reminded = false } = {}) { // Local-only build: reminded, for a to-do taken over with a due time already past (no nudge for it)
  const c = { id: newId('c'), text: String(text).trim().slice(0, 200), due: dueMs ?? null, createdAt: Date.now(), status: 'open', remindedAt: reminded ? Date.now() : null, kind: kind === 'reminder' ? 'reminder' : 'commitment', ...(privateNow() ? { private: true } : {}) };
  loadMemory().commitments.push(c);
  // Cap the file: the oldest finished entries go first; open ones are never dropped.
  const done = memory.commitments.filter((x) => x.status !== 'open');
  if (memory.commitments.length > 200) {
    const drop = new Set(done.sort((a, b) => (a.doneAt ?? a.createdAt) - (b.doneAt ?? b.createdAt)).slice(0, memory.commitments.length - 200).map((x) => x.id));
    memory.commitments = memory.commitments.filter((x) => !drop.has(x.id));
  }
  await saveMemory();
  return c;
}

/** Feature 23: the private mark lifted (or set) on a to-do or reminder. → it, or null. */
export async function setCommitmentPrivate(id, on) {
  const c = loadMemory().commitments.find((x) => x.id === id);
  if (!c) return null;
  if (on) c.private = true; else delete c.private;
  await saveMemory();
  return c;
}
// Local-only build ("undo", undo.mjs, 2026-12-28): one to-do as it is kept, whatever its status, and its status, due time and reminder put
// back as they were, exactly (updateCommitment would mark a due time put back as one still to be reminded of).
export const commitmentOf = (id) => { const c = loadMemory().commitments.find((x) => x.id === id); return c ? { ...c } : null; };
export async function restoreCommitment(id, back = {}) {
  const c = loadMemory().commitments.find((x) => x.id === id);
  if (!c) return null;
  for (const k of ['status', 'due', 'remindedAt']) if (k in back) c[k] = back[k];
  if (back.status === 'open') delete c.doneAt;
  await saveMemory();
  return c;
}
export async function updateCommitment(id, { status, dueMs }) {
  const c = loadMemory().commitments.find((x) => x.id === id);
  if (!c) return null;
  if (status) { c.status = status; if (status !== 'open') c.doneAt = Date.now(); }
  if (dueMs !== undefined) { c.due = dueMs; c.remindedAt = null; }
  await saveMemory();
  return c;
}

// Local-only build: a to-do's wording, changed. Super Productivity holds a copy of each to-do (calendar.mjs), and a
// title edited there has to reach the list here; nothing else calls this. Kept to the same 200 characters.
export async function renameCommitment(id, text) {
  const c = loadMemory().commitments.find((x) => x.id === id), t = String(text ?? '').trim().slice(0, 200);
  if (!c || !t) return null;
  c.text = t;
  await saveMemory();
  return c;
}

// Local-only build: a reminder turned into a to-do ("make that a to-do"). It keeps its text and its time, and from
// then on stays open until it is done or dropped, like anything of kind commitment; calendar.mjs is the only caller.
export async function makeCommitment(id) {
  const c = loadMemory().commitments.find((x) => x.id === id);
  if (!c) return null;
  c.kind = 'commitment';
  await saveMemory();
  return c;
}

// ---------- facts (long-term memory about the user) ----------
// Local-only build (the owner's second queue, item 3, 2026-11-30; facts.mjs): a fact can be set aside ("retired":
// { why, at, … }) instead of deleted. A retired fact is never picked for a request and never deleted by code; only the
// owner's own Forget (Mission Control, the menu, Forget Everything) deletes. A fact can also carry a tie: `until` (ms,
// with `dateText`) or `todo` (an id); it ends (is retired, why 'ended') when that passes. `keptAt`: his Keep.

const FACT_CAP = 150; // counts the facts not set aside; past it the oldest unused one is set aside ('old')
/** The facts not set aside; { all: true }: every fact, set aside or not. */
export const listFacts = ({ all = false } = {}) => loadMemory().facts.filter((f) => all || !f.retired).slice();

/** Saves a fact; a near-duplicate of an existing one replaces it instead of piling up. Local-only build: `tie` ({ until,
 *  dateText, todo }) is kept with a new fact; a near-duplicate of one set aside stays set aside. */
export async function addFact(text, tie = {}) {
  const t = String(text).trim().replace(/\s+/g, ' ').slice(0, 240);
  const key = t.toLowerCase().replace(/[^a-z0-9 ]/g, '');
  const facts = loadMemory().facts;
  const same = facts.find((f) => f.text.toLowerCase().replace(/[^a-z0-9 ]/g, '') === key);
  if (same) { same.updatedAt = Date.now(); await saveMemory(); return same; }
  const f = { id: newId('f'), text: t, createdAt: Date.now() };
  for (const k of ['until', 'dateText', 'todo']) if (tie?.[k] != null) f[k] = tie[k];
  facts.push(f);
  const active = facts.filter((x) => !x.retired);
  if (active.length > FACT_CAP) { // local-only build: the oldest unused are set aside, not deleted
    const last = (x) => x.usedAt ?? x.updatedAt ?? x.createdAt;
    for (const x of active.filter((y) => y !== f).sort((a, b) => last(a) - last(b)).slice(0, active.length - FACT_CAP)) x.retired = { why: 'old', at: Date.now() };
  }
  await saveMemory();
  return f;
}

/** Local-only build: a fact set aside (why: facts.mjs WHY; extra: { by, date, todo, how }). → it, or null. */
export async function retireFact(id, why, extra = {}) {
  const f = loadMemory().facts.find((x) => x.id === id);
  if (!f || f.retired) return null;
  f.retired = { why, at: Date.now(), ...extra };
  await saveMemory();
  return f;
}
/** Local-only build: the owner's Keep. A fact set aside is back, without its tie; any fact is marked kept now. */
export async function keepFact(id) {
  const f = loadMemory().facts.find((x) => x.id === id);
  if (!f) return null;
  for (const k of ['retired', 'until', 'dateText', 'todo']) delete f[k];
  f.keptAt = Date.now();
  await saveMemory();
  return f;
}
/** Local-only build: the facts whose date has passed, or whose to-do is no longer open (open(id)), are set aside
 *  ('ended'). → how many. */
export async function endFacts(now = Date.now(), open = () => true) {
  let n = 0;
  for (const f of loadMemory().facts) {
    if (f.retired) continue;
    if (Number.isFinite(f.until) && f.until <= now) { f.retired = { why: 'ended', at: now, ...(f.dateText ? { date: f.dateText } : {}) }; n++; } else if (f.todo && !open(f.todo)) { f.retired = { why: 'ended', at: now, todo: true }; n++; }
  }
  if (n) await saveMemory();
  return n;
}
/** Local-only build: every fact through fn(fact) (which changes it in place and says whether it did), then saved
 *  once. → how many changed. */
export async function editFacts(fn) {
  let n = 0;
  for (const f of loadMemory().facts) if (fn(f)) n++;
  if (n) await saveMemory();
  return n;
}
/** Local-only build: memory.json copied beside itself once, as <name>.<suffix>, before a rewrite. → whether it is there. */
export async function copyMemory(suffix) {
  const to = `${MEMORY}.${suffix}`;
  if (existsSync(to)) return true;
  if (!existsSync(MEMORY)) return false;
  await flushWrites();
  await fs.copyFile(MEMORY, to);
  await fs.chmod(to, 0o600).catch(() => {});
  return true;
}
/** Local-only build: when the list of old facts was last gone through (ms or null), and setting it. */
export const oldListDoneAt = () => (Number.isFinite(loadMemory().oldList?.doneAt) ? memory.oldList.doneAt : null);
export async function setOldListDone(at = Date.now()) { loadMemory().oldList = { doneAt: at }; await saveMemory(); }

// Picks which facts go into the prompt: the newest few always, then the ones that share words with
// what's being talked about, then the most recently used. Keeps the prompt small as memory grows.
const STOP = new Set('the a an and or but to of in on at for with is are was were be it this that my me i you your his her its our their what how when where why can do does just like about from have has had will would should could not no yes so if then than'.split(' '));
const words = (t) => new Set(String(t).toLowerCase().match(/[a-z0-9]{3,}/g)?.filter((w) => !STOP.has(w)) ?? []);
// Local-only build (the owner's second queue, item 3): never one set aside; the 5 newest (was 8); limit
// limits.factsPerRequest (0: none).
export function pickFacts(context = '', limit = 40) {
  const facts = loadMemory().facts.filter((f) => !f.retired);
  if (limit <= 0) return [];
  if (facts.length <= limit) return facts.slice();
  const ctx = words(context), byNew = facts.slice().sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt));
  const chosen = new Set(byNew.slice(0, Math.min(5, limit)).map((f) => f.id));
  const scored = facts.filter((f) => !chosen.has(f.id)).map((f) => {
    let hit = 0; for (const w of words(f.text)) if (ctx.has(w)) hit++;
    return { f, score: hit * 10 + ((f.usedAt ?? f.updatedAt ?? f.createdAt) / 1e12) };
  }).sort((a, b) => b.score - a.score);
  for (const { f } of scored) { if (chosen.size >= limit) break; chosen.add(f.id); }
  return facts.filter((f) => chosen.has(f.id));
}

// Local-only build (round 2, item 4): only the facts that share a word with the request (the word rule above) and that
// the conversation hasn't been given (given: their ids), at most `limit`; none when none fits. The most words shared
// first, then the most recently used; in the order kept. matchFacts takes the list, for the bench.
// The owner, 2026-12-04: a word of the request counts only when it isn't one of the app's own everyday words (APP_WORDS:
// the to-do list, the calendar, reminders, notes, files, times and days, the verbs that ask for them) or a number.
export const APP_WORDS = new Set(`
  calendar schedule scheduled book booked booking block blocks slot slots plan planned agenda
  task tasks todo todos list lists item items due deadline done finish finished complete completed open pending
  remind reminder reminders alarm nudge
  note notes write wrote written save saved read search find file files folder folders project projects
  today tomorrow yesterday tonight morning afternoon evening night noon midnight
  day days week weeks weekend month months year years next last now later soon early late
  minute minutes min mins hour hours half quarter past clock time times
  monday tuesday wednesday thursday friday saturday sunday
  january february march april may june july august september october november december
  add put move moved take off make set change cancel delete remove mark show tell give get need want wants please new
  called named
`.split(/\s+/).filter(Boolean));
const requestWords = (t) => new Set([...words(t)].filter((w) => !APP_WORDS.has(w) && !/^\d+$/.test(w)));
export function matchFacts(facts = [], context = '', { limit = 15, given = [] } = {}) {
  if (limit <= 0) return [];
  const ctx = requestWords(context), skip = new Set(given);
  const chosen = new Set(facts.filter((f) => !f.retired && !skip.has(f.id)).map((f) => {
    let hit = 0; for (const w of words(f.text)) if (ctx.has(w)) hit++;
    return { f, hit, at: f.usedAt ?? f.updatedAt ?? f.createdAt ?? 0 };
  }).filter((x) => x.hit > 0).sort((a, b) => b.hit - a.hit || b.at - a.at).slice(0, limit).map((x) => x.f.id));
  return facts.filter((f) => chosen.has(f.id));
}
export const factsFor = (context, options) => matchFacts(loadMemory().facts, context, options);

/** Marks facts as used (they were in the prompt for a turn), so useful ones stay near the top. */
export function touchFacts(ids) {
  const now = Date.now(), set = new Set(ids);
  for (const f of loadMemory().facts) if (set.has(f.id)) f.usedAt = now;
}

export async function clearFacts() {
  const n = loadMemory().facts.length;
  memory.facts = [];
  await saveMemory();
  return n;
}

export async function forgetFact(id) {
  const facts = loadMemory().facts, i = facts.findIndex((f) => f.id === id);
  if (i < 0) return null;
  const [f] = facts.splice(i, 1);
  await saveMemory();
  return f;
}

/** Open commitments whose time has come and that haven't been reminded yet. Marks them reminded; plain
 *  reminders are done once they've fired, so they never hang around as overdue. */
export async function takeDueReminders(now = Date.now()) {
  const due = openCommitments().filter((c) => c.due && c.due <= now && !c.remindedAt);
  if (!due.length) return [];
  for (const c of due) {
    c.remindedAt = now;
    if (c.kind === 'reminder') { c.status = 'done'; c.doneAt = now; }
  }
  await saveMemory();
  return due;
}
