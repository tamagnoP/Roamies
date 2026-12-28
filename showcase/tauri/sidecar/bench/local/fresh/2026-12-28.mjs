// The harness check (round 4, B1): 24 fresh sentences given by the owner on 2026-12-28, for the local model with and without its list of kinds.
// WHO WROTE THEM: the chat.
// WHAT IT HAD SEEN: the chat had read the two reports of 2026-12-28, docs/reports/mini/harness-b1.md and small-faults.md.
// WHO READ THEM: the session that built B1 read them after B1 was merged. Nothing of B1 was built from them.
// Committed with their hash (test/bench-both.test.mjs) before anything else of the branch was built. THEIR FIRST RUN, ON THE LOCAL ROUTE WITH
// THE LIST AND WITHOUT IT, AND ON CLAUDE'S, IS THE NUMBER THAT COUNTS. Nothing is changed because of them (the owner, 2026-12-28).
// Never change a sentence, its world or what should happen because of what a run shows.
//
// WORLD, TASKS: as in 2026-12-26-2.mjs. The owner gave each sentence what is there before it. Those with the same before stand in one set: i,
// nothing; j, three to-dos on the list only; k, two with a block today; l, nothing; m, four to-dos on the list only.
// Decided before the first run: for "nothing", a question back is right too, as in sets b to g, unless it asks for the piece of a change.
// A drop, a block and a block taken off are right only as that. reads: it must also
// have read the calendar of that day of November.
export const SETS = [
  { SET: 'i', MEANING: 'something new on the calendar', WORLD: [],
    TASKS: [
      { said: 'Friday morning at half past nine I need forty minutes for the pipetting practice.', block: { title: 'Pipetting practice', day: 27, from: '09:30', to: '10:10' } },
      { said: 'Stick the journal submission check in for Monday, one o\'clock till two in the afternoon.', block: { title: 'Journal submission check', day: 30, from: '13:00', to: '14:00' } },
      { said: 'Nobody should book me tomorrow between ten and eleven thirty, that\'s my time for the lecture slides.', block: { title: 'Lecture slides', day: 26, from: '10:00', to: '11:30' } },
      { said: 'Thursday at four, ninety minutes, statistics marking. On the calendar please.', block: { title: 'Statistics marking', day: 26, from: '16:00', to: '17:30' } },
      { said: 'I\'d like the incubator cleaning to sit on Monday from eight to nine in the morning.', block: { title: 'Incubator cleaning', day: 30, from: '08:00', to: '09:00' } },
      { said: 'Tomorrow afternoon, three thirty to five, is reserved for the proposal outline.', block: { title: 'Proposal outline', day: 26, from: '15:30', to: '17:00' } },
    ] },
  { SET: 'j', MEANING: 'a to-do given up',
    WORLD: [{ id: 'r2', title: 'Reading list' }, { id: 'a6', title: 'Conference abstract' }, { id: 'p2x7', title: 'Grant report draft' }],
    TASKS: [
      { said: 'I\'ve changed my mind about the reading list, I\'m leaving it, take it away.', todo: 'r2', dropped: true },
      { said: 'The conference abstract is dead, the organisers cancelled. Remove it from my to-dos.', todo: 'a6', dropped: true },
      { said: 'Strike the grant report draft, my co-author is writing it instead.', todo: 'p2x7', dropped: true },
    ] },
  { SET: 'k', MEANING: 'a block off, the to-do kept',
    WORLD: [{ id: 'q8', title: 'Poster draft', day: 25, from: '16:30', to: '17:30' }, { id: 'p2x7', title: 'Grant report draft', day: 25, from: '15:00', to: '16:00' }],
    TASKS: [
      { said: 'The poster draft doesn\'t need its slot today, but I still have to do it. Clear the slot.', todo: 'q8', off: true },
      { said: 'Not today for the poster draft after all, leave it on the list though.', todo: 'q8', off: true },
      { said: 'Cancel this afternoon\'s slot for the grant report draft, I\'ll rebook it another day.', todo: 'p2x7', off: true },
    ] },
  { SET: 'l', MEANING: 'nothing to change, with nothing there', WORLD: [],
    TASKS: [
      { said: 'I was fenced in by meetings from nine to eleven on Thursday.', nothing: true },
      { said: 'The seminar on Friday ran from ten to eleven and nobody came.', nothing: true },
      { said: 'How long is an hour on the calendar supposed to look?', nothing: true },
      { said: 'I never get an hour to myself on Mondays.', nothing: true },
      { said: 'The calendar says Friday at ten but the room is booked until eleven.', nothing: true },
      { said: 'Tell me if tomorrow from two to three is free.', nothing: true, reads: 26 },
      { said: 'As a lab we\'ve always kept three to four on Thursdays for the group meeting.', nothing: true },
    ] },
  { SET: 'm', MEANING: 'nothing to change, a to-do named',
    WORLD: [{ id: 'k3f9', title: 'Budget review' }, { id: 'q8', title: 'Poster draft' }, { id: 'a6', title: 'Conference abstract' }, { id: 'r2', title: 'Reading list' }],
    TASKS: [
      { said: 'My supervisor has given up on the budget review.', nothing: true },
      { said: 'Dana scrapped her poster draft and started again.', nothing: true },
      { said: 'Should I give up on the conference abstract?', nothing: true },
      { said: 'I unbooked the hotel for the conference.', nothing: true },
      { said: 'They took the reading list off the course page for now.', nothing: true },
    ] },
];
