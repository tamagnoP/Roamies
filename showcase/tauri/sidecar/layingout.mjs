// Local-only build, feature 45 (queue item 8c): laying things out. "layingOut.minutesBefore" before each of today's
// blocks starts, one line, worded here: the block, when it starts, and how many notes are linked to it, with an offer
// to show them ("Grant budget starts at 14:00. 2 notes are linked to it. Shall I show them?"). Nothing goes to a model.
//   - The notes are the ones notes_for finds (notes.mjs, linkedNotes): the to-do's task page and the notes linking to
//     it. Only their count is said; Show puts their titles on a card (feature 40's), and a pick shows that note in
//     Finder, selected (the owner, queue item 8, answer 6). Nothing is opened or read aloud.
//   - A private to-do's block is said as "A private block starts at 14:00."; its title is shown, except while there
//     is company (feature 44), when it is shown that way too and private notes stay off the card.
//   - Skipped, and logged with one word: a block already under way (started), and one whose to-do was named in the
//     last "layingOut.spokeMinutes" by him (typed or said) or by a check-in, a reminder or a briefing (spoke).
//   - It goes through the speaking budget as "layingOut" (quiet.mjs); in the queue it is out of date once its block
//     starts, moves, or its to-do is done.
//   - What was laid out is kept in state.json under "layingOut" by to-do id and start time only. What was named
//     recently is kept in memory only, and never logged.
// The log: laying_out {notes}, laying_out_skipped {why}.

/** Why a block was skipped, as the log has it. */
export const SKIP_WHY = Object.freeze(['started', 'spoke']);
/** What the bubble's two buttons say when notes are linked. */
export const SHOW_CHOICES = Object.freeze(['Show', 'Not now']);
const KEEP_MS = 864e5; // what was laid out is remembered this long

const pad = (n) => String(n).padStart(2, '0');
const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const words = (t) => String(t ?? '').toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const bare = (t) => words(t).replace(/^(?:the|my|a|an) /, '');
const oneLine = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

/** Whether text names a to-do: the title's words, in full and in order ("the" or "my" before it aside). */
export function namedIn(text, title) {
  const t = bare(title);
  return !!t && ` ${words(text)} `.includes(` ${t} `);
}

/** The line: { shown, said }. hidden: a private block (said without its title); company: shown without it too. */
export function layLine({ title, start, notes = 0, hidden = false, company = false }) {
  const at = hm(start), name = oneLine(title);
  const tail = notes > 0 ? ` ${notes === 1 ? '1 note is' : `${notes} notes are`} linked to it. Shall I show ${notes === 1 ? 'it' : 'them'}?` : '';
  const anon = `A private block starts at ${at}.${tail}`;
  return { shown: hidden && company ? anon : `${name} starts at ${at}.${tail}`, said: hidden ? anon : `${name} starts at ${at}.${tail}` };
}

const keyOf = (id, start) => `${id}@${start}`;

/**
 * settings(): loadSettings(home). blocks(): { to-do id: { start, minutes, kept } } (calendar.mjs). todos(): the to-dos
 * and reminders ([{ id, text, kind, status, private }]). read() / write(v): the "layingOut" entry of state.json.
 * → { due(), item(b), stale(item), block(item), heard(text), named(id), namedText(text), next(), state() }
 */
export function createLayingOut({ settings, blocks = () => ({}), todos = () => [], read = () => undefined, write = () => {}, log = () => {}, now = () => Date.now() } = {}) {
  const conf = () => { try { return settings().layingOut; } catch { return null; } };
  let done = {};
  try { const v = read(); if (v && typeof v === 'object' && v.done && typeof v.done === 'object') for (const [k, s] of Object.entries(v.done)) if (Number.isFinite(s)) done[k] = s; } catch { done = {}; }
  const save = () => { const t = now(); done = Object.fromEntries(Object.entries(done).filter(([, s]) => t - s < KEEP_MS)); try { write({ done: { ...done } }); } catch (e) { console.error('laying out', e); } };
  let mentions = []; // { at, id?, text? }: what named a to-do lately, in memory only
  const remember = (m) => { const t = now(); mentions = [...mentions.filter((x) => t - x.at < 120 * 60_000), { at: t, ...m }]; };
  const open = () => { const all = todos(); return new Map((Array.isArray(all) ? all : []).filter((t) => t && t.kind === 'commitment' && t.status === 'open').map((t) => [t.id, t])); };
  const list = () => { const out = []; const b = blocks() ?? {}, o = open(); for (const [id, x] of Object.entries(b)) { const t = o.get(id); if (t && x && Number.isFinite(x.start)) out.push({ id, title: oneLine(t.text), start: x.start, minutes: Math.max(1, x.minutes ?? 0), private: !!t.private }); } return out.sort((a, c) => a.start - c.start); };
  const spoke = (b, mins) => { const t = now(); return mins > 0 && mentions.some((m) => t - m.at <= mins * 60_000 && (m.id === b.id || (m.text && namedIn(m.text, b.title)))); };
  /** The block an item is about, as it is now, or null when it went out of date (started, moved, done). */
  const block = (item) => { const d = item?.data; if (!d || !(d.start > now())) return null; return list().find((b) => b.id === d.id && b.start === d.start) ?? null; };
  return {
    /** The blocks to lay out now, soonest first; the ones skipped are marked, and logged once. */
    due() {
      const c = conf();
      if (!c?.on) return [];
      const t = now(), out = [];
      let changed = false;
      for (const b of list()) {
        const k = keyOf(b.id, b.start);
        if (k in done || b.start - c.minutesBefore * 60_000 > t || b.start + b.minutes * 60_000 <= t) continue;
        const why = b.start <= t ? 'started' : spoke(b, c.spokeMinutes) ? 'spoke' : null;
        if (why) { done[k] = b.start; changed = true; log('laying_out_skipped', { why }); continue; }
        out.push(b);
      }
      if (changed) save();
      return out;
    },
    /** A block is on its way (given now or queued): not due again. → the queue item (no title in it). */
    item(b) { done[keyOf(b.id, b.start)] = b.start; save(); return { kind: 'layingOut', until: b.start, data: { id: b.id, start: b.start } }; },
    block,
    stale: (item) => !block(item),
    /** His own words, typed or said. */
    heard(text) { if (String(text ?? '').trim()) remember({ text: String(text) }); },
    /** A check-in about this to-do. */
    named(id) { if (id) remember({ id: String(id) }); },
    /** A reminder's or a briefing's words. */
    namedText(text) { if (String(text ?? '').trim()) remember({ text: String(text) }); },
    /** Milliseconds until the next block is due to be laid out (null: none today). */
    next() { const c = conf(); if (!c?.on) return null; const t = now(); const w = list().filter((b) => !(keyOf(b.id, b.start) in done) && b.start > t).map((b) => b.start - c.minutesBefore * 60_000 - t); return w.length ? Math.max(0, Math.min(...w)) : null; },
    state: () => ({ done: { ...done } }),
  };
}
