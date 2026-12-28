// Learned routines, the counting only (docs/reports/mini/memory-plan.md, step 3.2): how often he asks for the same things in the same order.
// Only requests code reads by itself and that only show something. Nothing is offered, said or run; the activity log says when it would have
// been offered. state/routines.json holds a one-way key of each sequence, how many steps it has and the days it was seen: never a word of
// his. Nothing is counted in private mode. Pure but for load() and save().
import { createHash } from 'node:crypto';

export const MIN_STEPS = 2, MAX_STEPS = 6;
export const keyOf = (steps, salt = '') => createHash('sha256').update(JSON.stringify([salt, ...steps])).digest('hex').slice(0, 24);
const DAY = 864e5, dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** What the file holds, with anything else in it dropped, and nothing older than keepDays. */
export function seenFrom(data, now = Date.now(), keepDays = 30) {
  const out = { salt: /^[0-9a-f]{16}$/.test(data?.salt ?? '') ? data.salt : null, seen: {} }, oldest = dayOf(now - keepDays * DAY);
  for (const [k, v] of Object.entries(data?.seen && typeof data.seen === 'object' ? data.seen : {})) {
    if (!/^[0-9a-f]{24}$/.test(k) || !Array.isArray(v?.days)) continue;
    const days = [...new Set(v.days.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= oldest))].sort();
    if (days.length) out.seen[k] = { steps: Number(v.steps) || MIN_STEPS, days, ...(v.counted ? { counted: true } : {}) };
  }
  return out;
}
/** load() → the file's data, save(data); newSalt() → 16 hex digits; limits() → { gapMinutes, days, keepDays }; log(kind, data). */
export function createRoutineCount({ load, save, newSalt, limits = () => ({ gapMinutes: 2, days: 3, keepDays: 30 }), log = () => {}, now = Date.now }) {
  let run = [], at = 0, asked = false;
  /** The run is over: when a sequence in it has now been seen on enough days, that is noted once, for the longest one. */
  function end() {
    const steps = run; run = []; asked = false;
    if (steps.length < MIN_STEPS) return;
    try {
      const l = limits(), d = seenFrom(load(), now(), l.keepDays);
      d.salt ??= newSalt();
      const subs = [];
      for (let n = Math.min(MAX_STEPS, steps.length); n >= MIN_STEPS; n--) for (let i = 0; i + n <= steps.length; i++) subs.push(steps.slice(i, i + n));
      const day = dayOf(at);
      for (const s of subs) { const k = keyOf(s, d.salt), e = d.seen[k] ?? { steps: s.length, days: [] }; if (!e.days.includes(day)) e.days.push(day); d.seen[k] = e; }
      const ripe = subs.filter((s) => { const e = d.seen[keyOf(s, d.salt)]; return e.days.length >= l.days && !e.counted; });
      if (ripe.length) {
        const best = ripe[0];
        for (let n = best.length; n >= MIN_STEPS; n--) for (let i = 0; i + n <= best.length; i++) { const e = d.seen[keyOf(best.slice(i, i + n), d.salt)]; if (e) e.counted = true; }
        log('routine_seen', { steps: best.length, days: l.days });
      }
      save(d);
    } catch { /* never stops a request */ }
  }
  const over = () => run.length && now() - at > limits().gapMinutes * 60_000;
  return {
    /** Each request of his, before it is answered. The one before it that showed nothing code read breaks the run; so does a long gap. */
    request() { if (asked || over()) end(); asked = true; },
    /** It was one code read, and it only showed something. what: the tool and what it was about, never his words. */
    step(what) { if (over()) end(); asked = false; run.push(String(what)); at = now(); if (run.length > 40) end(); },
    /** Private mode: nothing is counted, and what came before isn't carried past it. */
    skip() { run = []; asked = false; },
    end,
  };
}
