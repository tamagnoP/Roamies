// BROKEN M72 (the owner, 2026-12-27): a run of refused or malformed tool calls stops early, on every route, instead of going on
// to the route's last step. Counted in the model's turns: one in which every call failed adds one, a call that worked starts
// the count again. Several calls in one turn count once, and nothing is stopped while one of them still runs.
export const MOST_REFUSED = 3; // the local model and Venice (local.maxSteps, 4, is the most they take in all)
export const MOST_REFUSED_CLAUDE = 5; // of the 24 turns a request may take
export const refusedLine = (n, changed = false) => `I tried that ${n} times and each try was refused, so I stopped. ${changed ? 'Nothing more was changed.' : 'Nothing was changed.'}`;

/** turn(): the model has begun another turn. start(id), end(id, ok): a call of it. end gives true when the run is long enough. */
export function createRefusals({ most = MOST_REFUSED } = {}) {
  const open = new Set();
  let count = 0, counted = false, worked = false;
  return {
    turn() { counted = false; worked = false; },
    start(id) { open.add(id); },
    end(id, ok) {
      open.delete(id);
      if (ok) { worked = true; count = 0; } else if (!worked && !counted) { counted = true; count++; }
      return !open.size && count >= most;
    },
    get count() { return count; },
  };
}
