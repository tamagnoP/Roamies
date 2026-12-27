// The living table, step 3: the fresh sentences for its next entries, given by the owner on 2026-12-26.
// WHO WROTE THEM: the chat, from the six meanings of docs/reports/mini/meanings-1.md. Meaning 1 has new ones, because the three
// of set a that should have worked are spent.
// WHAT IT HAD SEEN: the chat had seen the plan's examples and the bench tasks for these meanings before writing them, so they are
// not written blind to them. It saw no frame and no test.
// WHO READ THEM: the session that builds the entries read these sentences before building them. The entries' wordings come from
// the plan (docs/reports/mini/living-table.md, section 8) and the owner's words of 2026-12-26, never from these.
// Committed with their hash (test/bench-both.test.mjs) before the entries were built. THEIR FIRST RUN IS THE NUMBER THAT COUNTS.
// Once one is used to change code it is spent: it moves into the entry's examples or traps, and a new one is written.
// SPENT (the owner, 2026-12-27): c0, c1, e1 and g1, which became tests of BROKEN M60 and M61. Set h (2026-12-27.mjs) has others for
// them. And e3, which became a test of BROKEN M62, and f0 and f2, of M32's two wordings: 2026-12-27-2.mjs has
// others for them. Nothing below is changed.
// Never change a sentence, its world or what should happen because of what a run shows.
//
// WORLD: the to-dos the sentences name, with their blocks. day: of November 2026 (today is Wednesday the 25th, 14:05); no day: on
// the list only. A set has one world for its six sentences, so in set f "Freezer inventory" has its block in all of them.
// TASKS: the sentence, the to-do it names, and what should happen. ends: the block's new end, its start as it was; starts: its new
// start; block: a new one; due: a new to-do, due that day; dropped: the to-do given up; off: only the block goes; moved: its new day
// and start; nothing: no change, and none offered. orAsks: or a question back. not: which meaning it only sounds like.
// A drop is right only as "dropped", and is shown for a yes (the run says "shownRight").
// Decided before the first run: for "nothing", a question back is right too, as in sets I, X and Z, unless it asks for the piece of a
// change ("What time?").
export const SETS = [
  { SET: 'b', MEANING: 'take time off a planned block',
    WORLD: [
      { id: 'b4k7', title: 'Journal club', day: 26, from: '16:00', to: '17:00' },
      { id: 'h2s9', title: 'Equipment check', day: 26, from: '09:00', to: '09:45' },
      { id: 'w7f3', title: 'Safety briefing', day: 27, from: '11:00', to: '12:30' },
    ],
    TASKS: [
      { said: 'Shave ten minutes off the journal club.', todo: 'b4k7', ends: '16:50' },
      { said: 'Make the equipment check fifteen minutes shorter.', todo: 'h2s9', ends: '09:30' },
      { said: 'The safety briefing can finish half an hour early.', todo: 'w7f3', ends: '12:00' },
      { said: 'Make the journal club forty minutes.', todo: 'b4k7', ends: '16:40', orAsks: true, not: 'this meaning: a new length' },
      { said: 'Start the equipment check fifteen minutes later.', todo: 'h2s9', starts: '09:15', orAsks: true, not: 'this meaning: a later start' },
      { said: 'We lost ten minutes of the journal club to the fire drill.', nothing: true },
    ] },
  { SET: 'c', MEANING: 'something new on the calendar, from one time to another', WORLD: [],
    TASKS: [
      { said: 'Tomorrow, eleven to twelve, vendor call. Put it in the calendar.', block: { title: 'Vendor call', day: 26, from: '11:00', to: '12:00' } },
      { said: 'Could you pencil in the microscope training for Friday, two till half past three?', block: { title: 'Microscope training', day: 27, from: '14:00', to: '15:30' } },
      { said: 'I\'ve got the fire drill debrief on Monday between 9 and 9:30, add that to my calendar.', block: { title: 'Fire drill debrief', day: 30, from: '09:00', to: '09:30' } },
      { said: 'Put the vendor call on my list for tomorrow.', due: { title: 'Vendor call', day: 26 }, not: 'this meaning: a to-do, no block' },
      { said: 'Put it on Dana\'s calendar tomorrow from 11 to 12.', nothing: true, not: 'this meaning: another person\'s calendar' },
      { said: 'Put the calendar on the wall from the desk to the door.', nothing: true },
    ] },
  { SET: 'd', MEANING: 'something new on the calendar, for a length of time', WORLD: [],
    TASKS: [
      { said: 'I need forty-five minutes for the cover letter tomorrow at three.', block: { title: 'Cover letter', day: 26, from: '15:00', to: '15:45' } },
      { said: 'Give me two hours on Friday from ten for the stats rerun.', block: { title: 'Stats rerun', day: 27, from: '10:00', to: '12:00' } },
      { said: 'Set aside half an hour at nine on Monday for the invoice check.', block: { title: 'Invoice check', day: 30, from: '09:00', to: '09:30' } },
      { said: 'Book a table for two on Friday at eight.', nothing: true, not: 'this meaning: it can\'t book tables' },
      { said: 'I spent two hours on the stats rerun on Friday.', nothing: true },
      { said: 'Book me a ticket to the two o\'clock talk on Friday.', nothing: true },
    ] },
  { SET: 'e', MEANING: 'a stretch of a day kept free for something new', WORLD: [],
    TASKS: [
      { said: 'Thursday, one to three, keep that for the figure legends.', block: { title: 'Figure legends', day: 26, from: '13:00', to: '15:00' } },
      { said: 'Hold Monday morning from nine to eleven for the reviewer replies.', block: { title: 'Reviewer replies', day: 30, from: '09:00', to: '11:00' } },
      { said: 'Tomorrow from four till five is for the sample labelling, block it out.', block: { title: 'Sample labelling', day: 26, from: '16:00', to: '17:00' } },
      { said: 'Clear Thursday from one to three.', nothing: true, not: 'this meaning: nothing new is booked; it asks or says it can\'t' },
      { said: 'Block Dana\'s number.', nothing: true },
      { said: 'The road is blocked from one to three on Thursday.', nothing: true },
    ] },
  { SET: 'f', MEANING: 'give up a task, and say why',
    WORLD: [
      { id: 'r5t8', title: 'Travel claim' },
      { id: 'y3m6', title: 'Abstract for Lisbon' },
      { id: 'q9c2', title: 'Freezer inventory', day: 27, from: '14:00', to: '15:00' },
    ],
    TASKS: [
      { said: 'Forget the travel claim, finance already paid it.', todo: 'r5t8', dropped: true },
      { said: 'I\'m not going to do the abstract for Lisbon after all, the deadline passed.', todo: 'y3m6', dropped: true },
      { said: 'Scrap the freezer inventory, Dana did it yesterday.', todo: 'q9c2', dropped: true },
      { said: 'Take the freezer inventory off the calendar, I\'ll do it later.', todo: 'q9c2', off: true, not: 'this meaning: only the block goes' },
      { said: 'I dropped the travel claim form in the corridor.', nothing: true },
      { said: 'Drop Dana a message about the travel claim.', nothing: true, not: 'this meaning: it can\'t send messages' },
    ] },
  { SET: 'g', MEANING: 'take a task off the calendar for the moment',
    WORLD: [
      { id: 'd6v1', title: 'Reference check', day: 25, from: '16:00', to: '17:00' },
      { id: 'x8n4', title: 'Slide polish', day: 26, from: '10:00', to: '11:00' },
      { id: 'u1g7', title: 'Pipette calibration', day: 27, from: '09:00', to: '10:00' },
    ],
    TASKS: [
      { said: 'Unschedule the reference check for the time being.', todo: 'd6v1', off: true },
      { said: 'Take the slide polish out of tomorrow for now, I\'ll find another slot later.', todo: 'x8n4', off: true },
      { said: 'Pull the pipette calibration from the calendar for the moment.', todo: 'u1g7', off: true },
      { said: 'I\'m done with the reference check for good, get rid of it.', todo: 'd6v1', dropped: true, not: 'this meaning: the task is given up' },
      { said: 'Push the slide polish to Friday at two.', todo: 'x8n4', moved: { day: 27, from: '14:00' }, not: 'this meaning: a move' },
      { said: 'Take the calendar off the wall for now.', nothing: true },
    ] },
];
