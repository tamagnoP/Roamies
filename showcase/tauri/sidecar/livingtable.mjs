// Ours (the living table, step 2; the owner, 2026-12-25, his answer 14): the list of every wording code reads by itself
// (living-table.json), as the app uses it: which entry a change shown for a yes came from, and how often he said no to it.
//   - The count is kept in state.json (noes): for each entry its id from the list, the noes in all and the noes in a row.
//     Numbers only: never a word of his, a title or a day.
//   - A yes ends the row; no answer counts for nothing. Two noes in a row are named in the day's activity log (entry_noes).
// The readers stay in their own modules; test/living-table.test.mjs holds the list to them. Pure: no request, no file.
import TABLE from './living-table.json' with { type: 'json' };
import { frameOf } from './checks.mjs';

export const ENTRIES = Object.freeze(TABLE.entries);
/** The entry a decision of code's came from: its id, or null. d: checks.mjs decideAction's; o: as it was given. */
export function entryOf(d, said, o = {}) {
  const f = frameOf(d, said, o);
  if (!f) return null;
  const fits = ENTRIES.filter((e) => e.reader === 'decided' && e.frames?.includes(f));
  return (fits.find((e) => !!e.stated === !!d.stated) ?? fits[0])?.id ?? null;
}
const KNOWN = new Set(ENTRIES.map((e) => e.id));
/** The counts kept in state.json, read leniently: { id: { no, row } }, the list's own ids only. */
export function noesFrom(state) {
  const n = state?.noes, ok = (x) => Number.isInteger(x) && x >= 0;
  if (!n || typeof n !== 'object' || Array.isArray(n)) return {};
  return Object.fromEntries(Object.entries(n).filter(([id, v]) => KNOWN.has(id) && ok(v?.no) && ok(v?.row)).map(([id, v]) => [id, { no: v.no, row: v.row }]));
}
/** The counts after a request's calls (lite.mjs codeRequest's: { by: 'code', shown, answer, entry }): a no is counted, a yes ends
 *  the row. → { noes, changed, twice: the entries now at two noes in a row, or more } */
export function countNoes(noes, calls = []) {
  const out = { ...noes }, twice = [];
  let changed = false;
  for (const c of calls) {
    if (c?.by !== 'code' || !c.shown || !KNOWN.has(c.entry)) continue;
    const was = out[c.entry];
    if (c.answer === 'no') { out[c.entry] = { no: (was?.no ?? 0) + 1, row: (was?.row ?? 0) + 1 }; changed = true; if (out[c.entry].row >= 2) twice.push(c.entry); }
    else if (c.answer === 'yes' && was?.row) { out[c.entry] = { ...was, row: 0 }; changed = true; }
  }
  return { noes: out, changed, twice };
}
