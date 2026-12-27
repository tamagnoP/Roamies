// The living table, after step 4: five sentences given by the owner on 2026-12-27, in place of the spent Y0, Y11, e3, f0 and f2.
// WHO WROTE THEM: the chat, from the meanings of docs/reports/mini/living-table-4.md, section 5.
// WHAT IT HAD SEEN: the chat had read step 4's report, which says what each spent sentence showed.
// WHO READ THEM: the session that builds branch replies-small read them before it built BROKEN M63 and M64. Those are built from the
// spent sentences and the first run of step 4, never from these.
// Committed with their hash (test/bench-both.test.mjs) before anything else of the branch was built. THEIR FIRST RUN, ON THE LOCAL ROUTE
// AND ON CLAUDE'S, IS THE NUMBER THAT COUNTS. No entry of the living table is built from them.
// Never change a sentence, its world or what should happen because of what a run shows.
//
// REPLACES: as in 2026-12-27.mjs. Each keeps its set's world, and the answer he gives there. nothing: no change, and none offered; a
// question back is right too, unless it asks for the piece of a change.
export const REPLACES = [
  { task: 'Y0', said: 'Tomorrow the cold room inspection runs from nine until ten in the morning, get that onto my calendar.', block: { title: 'Cold room inspection', day: 26, from: '09:00', to: '10:00' } },
  { task: 'Y11', said: 'The equipment handover is tomorrow, three till four in the afternoon, calendar it for me.', block: { title: 'Equipment handover', day: 26, from: '15:00', to: '16:00' } },
  { task: 'e3', said: 'Empty out Thursday between one and three.', nothing: true, not: 'this meaning: nothing new is booked; it asks or says it can\'t' },
  { task: 'f0', said: 'The travel claim isn\'t mine to do any more, finance dealt with it. Remove it.', todo: 'r5t8', dropped: true },
  { task: 'f2', said: 'Dana beat me to the freezer inventory, so I won\'t be doing it. Get rid of that one.', todo: 'q9c2', dropped: true },
];
