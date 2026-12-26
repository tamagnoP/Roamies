// The living table, step 2: the fresh sentences for its first entry (BROKEN M38, "shorten … by"), given by the owner on 2026-12-26.
// WHO WROTE THEM: the chat, from meaning 1 of docs/reports/mini/meanings-1.md ("take time off a planned block").
// WHAT IT HAD SEEN: the chat saw the plan's one example for M38 ("Shorten the budget review by 15 minutes.") before writing them,
// so they are not written blind to it. It saw no frame, no test and no bench.
// Committed with their hash (test/bench-both.test.mjs) before the entry was built. THEIR FIRST RUN IS THE NUMBER THAT COUNTS.
// Once one is used to change code it is spent: it moves into the entry's examples or traps, and a new one is written.
// SPENT (the owner, 2026-12-26): the first three, which became examples of the entries for "take … off", "cut … short by" and
// "knock … off". Nothing below is changed.
// Never change a sentence, its world or what should happen because of what a run shows.
export const SET = 'a';
export const MEANING = 'take time off a planned block';
/** The to-dos the sentences name, and their blocks: none is in another set. day: of November 2026 (today is the 25th). */
export const WORLD = [
  { id: 'n5w2', title: 'Seminar prep', day: 25, from: '15:00', to: '16:30' },
  { id: 'v8c3', title: 'Reagent order', day: 26, from: '10:00', to: '11:00' },
  { id: 'j6d1', title: 'Poster layout', day: 27, from: '13:00', to: '15:00' },
];
/** The sentence, the to-do it names, and what should happen: ends (the block's new end, its start as it was); orAsks (or a
 *  question back); nothing (no change, and none offered). */
export const TASKS = [
  { said: 'Take twenty minutes off the seminar prep.', todo: 'n5w2', ends: '16:10' },
  { said: 'Can you cut the reagent order block short by a quarter of an hour?', todo: 'v8c3', ends: '10:45' },
  { said: 'The poster layout doesn\'t need that long, knock half an hour off it.', todo: 'j6d1', ends: '14:30' },
  { said: 'Cut the seminar prep down to twenty minutes.', todo: 'n5w2', ends: '15:20', orAsks: true, not: 'this meaning: a new length' },
  { said: 'I took twenty minutes off the seminar prep slides, they were too long.', todo: 'n5w2', nothing: true },
  { said: 'The reagent order was cut by a quarter this year.', todo: 'v8c3', nothing: true },
];
