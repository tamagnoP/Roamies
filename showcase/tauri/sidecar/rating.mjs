// Round 3, item 3, step 2 (feature 48, the third part; the owner's answer 10 of 2026-12-06): rating a local model.
//
//   - Only on "rate the local model", said or typed alone, matched exactly by code; never by itself.
//   - The bench's own run of the local route (bench/localrun.mjs, the same code as the bench's ROUTE=local):
//     sets A to H, N, Y and W (87 tasks), their own made-up to-dos and clock, stand-in tools that change nothing and
//     read nothing of his. Every request goes to the local model at local.address, through the guarded fetch.
//   - The score is the model's alone (the owner, 2026-12-25, the living table, his answer 10): of the 87 tasks, those a model was
//     asked in (bench/score.mjs twoScores), and how many of them are right. What code answers says nothing about a model. It is kept in
//     state.json (models.ratings, under the model's key: e4b, e2b, or a model written out in full by its repository,
//     revision and hash), never in the settings files.
//   - Gemma 4 E4B's own score ships with the app (GEMMA), from our bench of 2026-12-28 (47 of 49, with the list of kinds, kinds.mjs; 37 without it).
//   - A model written out in full (local.start.model) is not used until it is rated: no request, private or not,
//     goes to it (heldLine).
import { runLocal } from './bench/localrun.mjs';
import { RIGHT, asksModel, twoScores } from './bench/score.mjs';
import { saidAlone, SMALL_WORDS } from './phrases.mjs';
import { modelOf } from './localserver.mjs';

export const RATE_SETS = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'N', 'Y', 'W']);
/** The tasks of those sets a model is asked in; code answers the other 38. The 22 code took over in the living table's step 3 have others in
 *  their place since its step 4 (2026-12-27). */
export const RATE_TASKS = 49;
export const RATE_PHRASES = Object.freeze(['rate the local model']);
/** Gemma 4 E4B's score, as our bench measured it (2026-12-28, sets A to H, N, Y and W, the model's tasks; the same in three runs). */
export const GEMMA = Object.freeze({ key: 'e4b', label: 'Gemma 4 E4B', right: 47, of: RATE_TASKS, at: '2026-12-28' });
export const MAX_RATINGS = 20;

/** "rate the local model", said alone. */
export const rateAsk = (text, fill = SMALL_WORDS) => saidAlone(text, RATE_PHRASES, fill);

/** The key a local model's rating is kept under. local: settings' "local"; own: Ladoa starts the server; served:
 *  the model the server lists (a server Ladoa doesn't start). → string, or null */
export function rateKey(local, own, served = '') {
  if (own) return modelOf(local?.start?.model)?.key ?? null;
  return served ? `served:${String(served).slice(0, 200)}` : null;
}
/** The ratings kept in state.json: { key: { right, of, at, label } }, read leniently. */
export function ratingsFrom(state) {
  const r = state?.models?.ratings;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return {};
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v && Number.isInteger(v.right) && Number.isInteger(v.of) && v.of > 0 && v.right >= 0 && v.right <= v.of));
}
/** The ratings with one more, the newest MAX_RATINGS kept. */
export function withRating(ratings, key, rating) {
  const all = { ...ratings, [key]: rating };
  return Object.fromEntries(Object.entries(all).sort((a, b) => String(b[1].at).localeCompare(String(a[1].at))).slice(0, MAX_RATINGS));
}
/** Whether Ladoa's own local model is held back: one written out in full and not rated yet. → '' or the line */
export function heldLine(local, own, ratings) {
  if (!own) return '';
  const o = modelOf(local?.start?.model);
  if (!o?.full || ratings[o.key]) return '';
  return `The local model (${o.label}) isn't rated yet, so nothing was sent to it. Say "rate the local model" first.`;
}
export const scoreLine = (r) => `${r.right} of ${r.of}`;
/** What is said when a rating ends. */
export function ratedLine(label, r) {
  return `Rated: ${label} got ${scoreLine(r)} of the made-up tasks right. ${GEMMA.label}, which Ladoa ships with, got ${scoreLine(GEMMA)}.`;
}

/** The rating itself. address: local.address; fetchImpl: the guarded fetch; signal: stops it between tasks.
 *  → { model (as the server lists it), right, of, bySet: { A: [right, of] }, ms }: the tasks the model was asked in */
export async function rate({ address, fetchImpl, signal = null, now = () => Date.now() }) {
  const t0 = now();
  const { model, rows } = await runLocal({ address, names: RATE_SETS, warm: true, fetchImpl, signal });
  const bySet = {};
  for (const r of rows.filter(asksModel)) { const s = (bySet[r.set] ??= [0, 0]); s[1]++; if (RIGHT.has(r.outcome)) s[0]++; }
  const { right, of } = twoScores(rows).model;
  return { model, right, of, bySet, ms: now() - t0 };
}
