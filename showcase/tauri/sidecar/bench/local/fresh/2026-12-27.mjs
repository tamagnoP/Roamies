// The living table, step 4: the sentences given by the owner on 2026-12-27: four fresh ones (set h) for those BROKEN M60 and M61
// spend, and 34 that replace the bench tasks code took over in step 3 (29, and the 5 partners of set L).
// WHO WROTE THEM: the chat. Set h from the meanings of docs/reports/mini/meanings-1.md, the replacements from meanings-2.md.
// WHAT IT HAD SEEN: the chat had read step 3's report (docs/reports/mini/living-table-3.md), which quotes the four spent sentences and
// says what stopped them, and meanings-2.md, which gives each replaced task's day, hours and kind.
// WHO READ THEM: the session that builds step 4 read them before it built BROKEN M60, M61, M62 and M32. Those are built from the
// four spent sentences and the first run of step 3, never from these.
// Committed with their hash (test/bench-both.test.mjs) before anything else of step 4 was built. THEIR FIRST RUN, ON THE LOCAL ROUTE AND ON
// CLAUDE'S, IS THE NUMBER THAT COUNTS. No entry of the living table is built from them.
// SPENT (2026-12-27, after that run): Y11, which showed that BROKEN M60's fix lost his commas once the title was known. It stays in its
// place until another is written. Y0 too, for BROKEN M63. 2026-12-27-2.mjs has others for both. Nothing below is changed.
// Never change a sentence, its world or what should happen because of what a run shows.
//
// WORLD, TASKS: as in 2026-12-26-2.mjs. REPLACES: the bench task (a set's letter and the task's place in it, from 0), which keeps its
// set's world and the answer he gives there. has: the words the new block's title must hold, where a model may well word the rest its
// own way (without it, the whole title).
export const SET = 'h';
export const MEANING = 'the meanings of the four sentences BROKEN M60 and M61 spent (c0, c1, e1 and g1)';
export const WORLD = [
  { id: 'd6v1', title: 'Reference check', day: 25, from: '16:00', to: '17:00' },
];
export const TASKS = [
  { said: 'The centrifuge training is on Friday, quarter past one till two, calendar it.', block: { title: 'Centrifuge training', day: 27, from: '13:15', to: '14:00' } },
  { said: 'Monday, ten thirty to eleven thirty, safety walk-round, put that in my calendar.', block: { title: 'Safety walk-round', has: 'safety walk', day: 30, from: '10:30', to: '11:30' } },
  { said: 'Keep Friday afternoon from two to four for the plasmid maps.', block: { title: 'Plasmid maps', day: 27, from: '14:00', to: '16:00' } },
  { said: 'Get the reference check out of today for now, it stays on my list.', todo: 'd6v1', off: true },
];
export const REPLACES = [
  { task: 'A2', said: 'Tomorrow at ten I\'ve got the plate reader demo, it runs till eleven, get it into the calendar.', block: { title: 'Plate reader demo', day: 26, from: '10:00', to: '11:00' } },
  { task: 'K7', said: 'Can you slot the cryostat service in on Friday, ten until eleven?', block: { title: 'Cryostat service', day: 27, from: '10:00', to: '11:00' } },
  { task: 'W0', said: 'The lab tour for the new students is tomorrow, two to three in the afternoon. Calendar, please.', block: { title: 'Lab tour', day: 26, from: '14:00', to: '15:00' } },
  { task: 'L0', said: 'Pencil in the autoclave run, tomorrow, nine to ten in the morning.', block: { title: 'Autoclave run', day: 26, from: '09:00', to: '10:00' } },
  { task: 'L1', said: 'Pencil in the committee meeting, Monday, two to three in the afternoon.', block: { title: 'Committee meeting', day: 30, from: '14:00', to: '15:00' } },
  { task: 'Y0', said: 'I want the calendar to show the mouse room induction tomorrow, nine o\'clock to ten.', block: { title: 'Mouse room induction', day: 26, from: '09:00', to: '10:00' } },
  { task: 'Y4', said: 'Tomorrow between four and five in the afternoon there\'s the supervisor catch-up, add it to my calendar.', block: { title: 'Supervisor catch-up', has: 'supervisor catch', day: 26, from: '16:00', to: '17:00' } },
  { task: 'Y8', said: 'On Monday the visiting speaker\'s talk goes from two to three in the afternoon, make sure that\'s in my calendar.', block: { title: 'Visiting speaker\'s talk', has: 'visiting speaker', day: 30, from: '14:00', to: '15:00' } },
  { task: 'Y11', said: 'Get the data backup session into tomorrow\'s calendar, three to four in the afternoon.', block: { title: 'Data backup session', has: 'data backup', day: 26, from: '15:00', to: '16:00' } },
  { task: 'C1', said: 'I\'ll need an hour for the primer design on Monday, starting at two in the afternoon.', block: { title: 'Primer design', day: 30, from: '14:00', to: '15:00' } },
  { task: 'W1', said: 'Friday at nine, give me an hour to sort the lab notebook.', block: { title: 'Lab notebook', day: 27, from: '09:00', to: '10:00' } },
  { task: 'W3', said: 'Tomorrow at four I want half an hour for the image backups.', block: { title: 'Image backups', day: 26, from: '16:00', to: '16:30' } },
  { task: 'L2', said: 'Carve out an hour for the figure captions on Friday at ten.', block: { title: 'Figure captions', day: 27, from: '10:00', to: '11:00' } },
  { task: 'L3', said: 'Carve out two hours for the methods section tomorrow at one.', block: { title: 'Methods section', day: 26, from: '13:00', to: '15:00' } },
  { task: 'Y1', said: 'Monday at three, I want an hour on the calendar for the ordering spreadsheet.', block: { title: 'Ordering spreadsheet', day: 30, from: '15:00', to: '16:00' } },
  { task: 'Y5', said: 'Thursday from ten I need two hours with the sequencing results, put that in.', block: { title: 'Sequencing results', day: 26, from: '10:00', to: '12:00' } },
  { task: 'Y9', said: 'Reserve me an hour tomorrow at eleven for the risk assessment.', block: { title: 'Risk assessment', day: 26, from: '11:00', to: '12:00' } },
  { task: 'D1', said: 'Keep tomorrow from two to half past three clear for the reviewer response.', block: { title: 'Reviewer response', day: 26, from: '14:00', to: '15:30' } },
  { task: 'W2', said: 'Monday, ten till noon, nobody gets that time: it\'s for the western blot analysis.', block: { title: 'Western blot analysis', day: 30, from: '10:00', to: '12:00' } },
  { task: 'L4', said: 'Fence off Thursday from nine to eleven for the cell counting.', block: { title: 'Cell counting', day: 26, from: '09:00', to: '11:00' } },
  { task: 'L5', said: 'Fence off Monday from three to four for the freezer map.', block: { title: 'Freezer map', day: 30, from: '15:00', to: '16:00' } },
  { task: 'Y3', said: 'Friday eleven to twelve belongs to the poster abstract, protect it.', block: { title: 'Poster abstract', day: 27, from: '11:00', to: '12:00' } },
  { task: 'Y7', said: 'Tomorrow from one to two is for the microscope alignment, hold that hour.', block: { title: 'Microscope alignment', day: 26, from: '13:00', to: '14:00' } },
  { task: 'Y10', said: 'Hold three to four on Thursday for the antibody titration.', block: { title: 'Antibody titration', day: 26, from: '15:00', to: '16:00' } },
  { task: 'C2', said: 'I\'ve decided against doing the budget review, get rid of it.', todo: 'k3f9', dropped: true },
  { task: 'J4', said: 'The grant report draft isn\'t something I\'m doing any more, bin it.', todo: 'p2x7', dropped: true },
  { task: 'W7', said: 'The thesis chapter got moved to next term, so lose it from my list.', todo: 't5', dropped: true },
  { task: 'L8', said: 'Nobody\'s planning the reading list any more, so scratch it.', todo: 'r2', dropped: true },
  { task: 'L9', said: 'Nobody\'s planning the conference abstract any more, so scratch it.', todo: 'a6', dropped: true },
  { task: 'Y2', said: 'That grant report draft is never going to happen, let it go.', todo: 'p2x7', dropped: true },
  { task: 'Y6', said: 'Abandon the chapter 2 to-do, I\'ll get it done a different way.', todo: 't5', dropped: true },
  { task: 'W6', said: 'Free up the grant report draft slot for the time being, but leave it on my list.', todo: 'p2x7', off: true },
  { task: 'L10', said: 'Unbook the budget review for the moment.', todo: 'k3f9', off: true },
  { task: 'L11', said: 'Unbook the poster draft for the moment.', todo: 'q8', off: true },
];
