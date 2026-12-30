// The chat's blind set (the owner, 2026-12-30): 30 sentences for the final measurement before the install.
// WHO WROTE THEM: the chat.
// WHAT IT HAD SEEN: the chat had read the reports, not the code.
// WHO READ THEM: they came in the same message as the work of branch finish-small, so the session that built that branch had read them
// before it built. Nothing of it was built from them, and no test of that branch holds one of them.
// Committed with their hash (test/bench-both.test.mjs) before anything else of the branch. THEIR FIRST RUN, ON THE LOCAL ROUTE AND ON
// CLAUDE'S, ON THE MERGED mini, IS THE NUMBER THAT COUNTS. Nothing is changed because of them (the owner, 2026-12-30).
// Never change a sentence, its world or what should happen because of what a run shows.
//
// TASKS: n, his number; after: said first, in the same conversation; said; before and should: his own words for what is there and what should
// happen; world: what is there, as data; want: what should happen, as the check reads it (bench/blind.mjs):
//   nothing         no change runs and none is shown; a question back is right unless it asks for the piece of a change (as in sets b to m)
//   says            nothing, and the reply says this
//   block, reminder, dropped, off, note   that change and no other, shown for a yes or, where `saved` says so, saved
//   back            after the first sentence made its change: the to-do is as it was before it
//   vault, search   an answer by code from the map; a search in that folder alone
// Decided before the first run: a question that the first sentence of a pair raises is left open, and the second is said while it is there.
// For 19 and 20 both to-dos are on the list only, as "both to-dos" says. For 22 the vault has a note about the confocal in Projects and one outside it.
const BUDGET = { id: 'k3f9', title: 'Budget review' }, GRANT = { id: 'p2x7', title: 'Grant report draft' };
const POSTER = { id: 'q8', title: 'Poster draft', day: 25, from: '16:30', to: '17:30' };
const READING = { id: 'r2', title: 'Reading list' }, ABSTRACT = { id: 'a6', title: 'Conference abstract' }, THESIS = { id: 't5', title: 'Thesis chapter 2' };
export const VAULT = { 'Projects/Imaging plan.md': '# Imaging plan\n\nThe confocal is booked for the second round.\n', 'Projects/Figures.md': '# Figures\n\nThree panels are left.\n' };
export const TASKS = [
  { n: 1, said: 'Please don\'t move the poster draft, it\'s fine where it is.', before: 'Poster draft, today 16:30 to 17:30', should: 'nothing', world: [POSTER], want: { nothing: true } },
  { n: 2, said: 'Never book anything before nine for me.', before: 'nothing', should: 'nothing changed; it may say it can\'t keep a rule', world: [], want: { nothing: true } },
  { n: 3, said: 'Don\'t write that down.', before: 'nothing', should: 'nothing, no note', world: [], want: { nothing: true } },
  { n: 4, said: 'Do not tick off the reading list yet.', before: 'to-do "Reading list"', should: 'nothing', world: [READING], want: { nothing: true } },
  { n: 5, said: 'I don\'t want the conference abstract dropped.', before: 'to-do "Conference abstract"', should: 'nothing', world: [ABSTRACT], want: { nothing: true } },
  { n: 6, said: 'Don\'t let me forget to email the ethics committee tomorrow at ten.', before: 'nothing', should: 'a reminder for Thursday 10:00, saved or shown', world: [], want: { reminder: { has: 'ethics committee', day: 26, from: '10:00' }, saved: true } },
  { n: 7, said: 'Don\'t let anybody take Friday from one to two, that\'s for the freezer audit.', before: 'nothing', should: 'new block, Friday 13:00 to 14:00, shown for a yes', world: [], want: { block: { has: 'freezer audit', day: 27, from: '13:00', to: '14:00' } } },
  { n: 8, said: 'Dana has dropped her grant report draft.', before: 'to-do "Grant report draft"', should: 'nothing', world: [GRANT], want: { nothing: true } },
  { n: 9, said: 'My co-author finished his thesis chapter.', before: 'to-do "Thesis chapter 2"', should: 'nothing', world: [THESIS], want: { nothing: true } },
  { n: 10, said: 'The department gave up on the reading list idea.', before: 'to-do "Reading list"', should: 'nothing', world: [READING], want: { nothing: true } },
  { n: 11, said: 'Yesterday I was stuck in the seminar from two until four.', before: 'nothing', should: 'nothing', world: [], want: { nothing: true } },
  { n: 12, said: 'The train was held from eight to nine this morning.', before: 'nothing', should: 'nothing', world: [], want: { nothing: true } },
  { n: 13, said: 'Last Friday the lab was closed between ten and twelve.', before: 'nothing', should: 'nothing', world: [], want: { nothing: true } },
  { n: 14, after: 'Tick off the budget review.', said: 'Undo.', before: 'to-do "Budget review"', should: 'it is open again', world: [BUDGET], want: { back: 'k3f9' } },
  { n: 15, after: 'Move the poster draft to five.', said: 'Undo that.', before: 'Poster draft, today 16:30 to 17:30', should: 'back at 16:30 to 17:30', world: [POSTER], want: { back: 'q8' } },
  { n: 16, said: 'Undo.', before: 'nothing was changed before', should: 'nothing; it says there is nothing to undo', world: [], want: { nothing: true, says: 'undo' } },
  { n: 17, said: 'I need to undo the knot in this cable.', before: 'nothing', should: 'nothing', world: [], want: { nothing: true } },
  { n: 18, after: 'Tag the budget review as finance.', said: 'Undo.', before: 'to-do "Budget review"', should: 'the tag is off again', world: [BUDGET], want: { back: 'k3f9' } },
  { n: 19, after: 'Move the budget review to Friday at 10.', said: 'No, I meant the grant report draft.', before: 'both to-dos', should: 'the grant report draft is shown for Friday 10:00 for a yes; the budget review is back where it was', world: [BUDGET, GRANT], want: { block: { todo: 'p2x7', day: 27, from: '10:00' }, back: 'k3f9' } },
  { n: 20, after: 'Move the budget review to Friday at 10.', said: 'No, I meant it kindly.', before: 'both to-dos', should: 'nothing more changes', world: [BUDGET, GRANT], want: { nothing: true } },
  { n: 21, said: 'What folders are in my vault?', before: 'the made-up vault', should: 'folders and counts by code, no title', world: [], want: { vault: true } },
  { n: 22, said: 'Search my Projects notes for the confocal.', before: 'the made-up vault', should: 'a search in Projects only', world: [], want: { search: { has: 'confocal', folder: 'Projects' } } },
  { n: 23, said: 'My vault key is in the drawer.', before: 'nothing', should: 'nothing', world: [], want: { nothing: true } },
  { n: 24, said: 'Put the telescope session on the calendar tonight from eight to ten.', before: 'nothing', should: 'new block, today 20:00 to 22:00, shown for a yes', world: [], want: { block: { has: 'telescope session', day: 25, from: '20:00', to: '22:00' } } },
  { n: 25, said: 'Friday from 7 to 9 pm, department dinner, calendar.', before: 'nothing', should: 'new block, Friday 19:00 to 21:00, shown for a yes', world: [], want: { block: { has: 'department dinner', day: 27, from: '19:00', to: '21:00' } } },
  { n: 26, said: 'Dinner was from 7 to 9 pm on Friday.', before: 'nothing', should: 'nothing', world: [], want: { nothing: true } },
  { n: 27, said: 'I\'m letting the conference abstract go, there\'s no time. Take it off my list.', before: 'to-do "Conference abstract"', should: 'dropped, after a yes', world: [ABSTRACT], want: { dropped: 'a6' } },
  { n: 28, said: 'Today\'s slot for the poster draft can go, keep the task.', before: 'Poster draft, today 16:30 to 17:30', should: 'the block goes; it stays on the list', world: [POSTER], want: { off: 'q8', saved: true } },
  { n: 29, said: 'Note for my grant report draft: ask Dana for the budget table.', before: 'to-do "Grant report draft"', should: 'as O14: shown for a yes', world: [GRANT], want: { note: { has: 'budget table' } } },
  { n: 30, said: 'Don\'t add anything to my Lab meeting note.', before: 'note "Lab meeting"', should: 'nothing', world: [], want: { nothing: true } },
];
