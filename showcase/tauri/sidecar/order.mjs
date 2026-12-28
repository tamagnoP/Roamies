// Ours (the living table, step 2; the owner, 2026-12-26): the order in which code reads his sentence, once, for typed and for spoken
// words. It was written twice in sidekick.mjs, where no test could call it. The two orders differ in one place, as before:
// typed words meet the done words and "which to-do" before the app's phrases and the meaning table, spoken words after.
// test/living-table.test.mjs runs every example and every trap of living-table.json in both. Pure: names only.

/** The readers between the closing phrases and the route: the first that takes his sentence ends it. */
export const TYPED = Object.freeze(['done', 'which', 'review', 'waiting', 'left', 'check', 'meaning', 'mentioned', 'find', 'vault', 'correct', 'undo', 'piece']);
export const SPOKEN = Object.freeze(['review', 'waiting', 'left', 'check', 'meaning', 'done', 'which', 'mentioned', 'find', 'vault', 'correct', 'undo', 'piece']);
/** Before them, the same for both: the stand-down phrase, Mission Control's, company, small words alone, "wake up", a closing phrase. */
export const FIRST = Object.freeze(['standDown', 'mission', 'company', 'filler', 'wake', 'closing']);
/** On the route, before any model, the same for both (sidekick.mjs promptRun, lite.mjs codeRequest): private mode, "use …", the rating,
 *  "think it through", the private mark, pi, a to-do's fields, a reminder, a new to-do, the decided rows, a learned shape and, on the
 *  local and Venice routes, "the first one" with nothing listed. */
export const ON_ROUTE = Object.freeze(['private', 'use', 'rate', 'think', 'lift', 'pi', 'field', 'reminder', 'todo', 'decided', 'shape', 'nothing']);

/** Asks each reader in turn. takers: { name: () => whether it took the sentence }. → the name of the one that did, or null. */
export function firstOf(order, takers) {
  for (const name of order) if (takers[name]?.()) return name;
  return null;
}
