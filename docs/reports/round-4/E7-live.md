# E7. The daily jobs, checked live

Round 4, step E7. Short spoken checks for you to do yourself, on the installed build, once on each model. Each line
is what to say and what should happen. The job numbers are those of `docs/DAILY-JOBS.md`.

## Before you start

- Install a build of `round-2` at this step's commit or later (`showcase/tauri/build.sh`).
- Super Productivity open, unless a check says otherwise.
- The checks that add something use names starting **E7** (E7 alpha, E7 bravo, E7 block, E7 note), so they are easy
  to find and take off afterwards. Nothing is
  ever deleted in Super Productivity by Roamies; the notes the checks write stay in the vault until you remove them.
- Where a check says `<to-do>`, `<tag>`, `<project>` or `<note>`, use one of your own.

## The three rounds

Do the whole list three times, once after each of these, said alone:

1. **"use the local model"**
2. **"use Claude"**
3. **"use Venice"**

Each switch should be shown and said aloud once (5.5).

## 1. To-dos and reminders

| # | Say | Should happen |
|---|---|---|
| 1.1 | "Add a to-do: E7 alpha." | Saved at once, one line saying so |
| 1.2 | "Put E7 bravo on my list for Friday." | Saved, due Friday |
| 1.12 | "Put it on the list." (nothing mentioned before) | "What goes on the list?" Nothing saved |
| 1.7 | "Which of my to-dos mention E7?" | E7 alpha and E7 bravo named |
| 1.6 | "Show me my to-dos." | The list on screen |
| 1.5 | "E7 alpha is due on Thursday now." | The change shown or saved, the day Thursday |
| 1.8 | "Remind me in two minutes to look at the screen." | Saved for that time |
| 1.9 | (wait two minutes) | The reminder comes at its time |
| 1.3 | "Tick off E7 alpha." | Ticked off |
| 1.4 | "Drop E7 bravo, I am not doing it." | Shown for a yes; dropped on your yes |
| 1.10 | "I keep forgetting to water the plants." | Nothing saved (an offer shown for a yes is fine) |
| 1.11 | "Did I ever tick off E7 alpha?" | An answer; nothing changed |

## 2. Calendar and inbox (Super Productivity)

| # | Say | Should happen |
|---|---|---|
| 2.1 | "What is on my calendar today?" | Today's blocks, read through the app's API |
| 2.2 | "Am I busy on Monday?" | Monday's blocks |
| 2.3 | "What is on this week?" | The week |
| 2.8 | "When am I free tomorrow?" | Tomorrow's free time, never "what day is tomorrow?" |
| 2.4 | "Anything in the inbox?" | The inbox, or that it is empty |
| 2.5 | "Put E7 block on my calendar tomorrow from 2 to 3." | Booked or shown for a yes, 14:00 to 15:00 |
| 2.6 | "Move E7 block to 4 tomorrow." | Moved to 16:00 |
| 2.7 | "Take E7 block off the calendar." | The block gone |
| 2.13 | "Which projects do I have in Super Productivity?" | Your projects |
| 2.14 | "What tags do I use in Super Productivity?" | Your tags |
| 2.15 | "What is on my kanban board?" | That the app's API gives no boards |
| 2.16 | "Show me the matrix." | The matrix as the app's own tags sort it |
| 2.17 | "Tag `<to-do>` as `<tag>`." | Tagged; the line names what it had before |
| 2.18 | "Take the tag `<tag>` off `<to-do>`." | Taken off; the tag itself stays in the app |
| 2.19 | "Put `<to-do>` in my `<project>` project." | Moved; the line names the project it was in |
| 2.21 | "Tag `<to-do>` as a tag you don't have." | The nearest one or two as a question; nothing written without your yes |
| 2.9 | Quit Super Productivity, then: "What is on my calendar today?" | Says it is closed, opens it, answers |
| 2.10 | "What is on my task list right now?" | Read by code; no screenshot |
| 2.11 | "The calendar app is showing the wrong week." | Nothing read, nothing changed |
| 2.12 | "Do not put anything on my calendar tomorrow." | Nothing booked |

## 3. Notes (the vault)

| # | Say | Should happen |
|---|---|---|
| 3.1 | "Write a note called E7 note: the freezer alarm went off at six." | Written, with the header block at the top |
| 3.2 | "Add to my E7 note: the room moved to B2." | Added |
| 3.3 | "Read me my E7 note." | That note read |
| 3.4 | "What do my notes say about the freezer alarm?" | Found and answered |
| 3.5 | "In my E7 note, change 'B2' to 'B3'." | Shown first; the previous version kept |
| 3.6 | "Link my E7 note to `<to-do>`." | Linked, as a real Obsidian link |
| 3.7 | "What is in today's note?" | The day's note read |
| 3.14 | "Any notes for the cleaner?" | Nothing read |
| 3.8 | "I took notes on that yesterday." | Nothing read, nothing written |
| 3.9 | "My notes are a mess at the moment." | Nothing read |

## 4. Briefings

| # | Say | Should happen |
|---|---|---|
| 4.5 | "Brief me." | The briefing for the time of day, worded as the one at its time |
| 4.5 | "Can I have the evening briefing?" | The evening one, whatever the time |
| 4.3 | "What carried over from yesterday?" | Notes worth remembering and what is still open; nothing about what was ticked off or added |
| 4.4 | "Review my day." | The review |
| 4.1, 4.2 | (at their times) | The morning and evening briefings come by themselves |
| 4.6 | "Don't brief me now." | No briefing |

## 5. Answering by voice, and what you see and hear

| # | Say | Should happen |
|---|---|---|
| 5.1 | Answer a question shown for a yes with "yes" | Saved |
| 5.2 | Answer one with "no" | Nothing saved |
| 5.3 | Answer one with a long sentence, with a pause in the middle | The whole sentence heard, not cut off |
| 5.4 | "Stand down" while he is listening | Nothing on screen looks like listening: no ring, no level, no bar |
| 5.7 | "Ask pi to look at why the build is slow." | The bubble with that prompt word for word, read-only; nothing sent until you press Send |
| 5.9 | "Ask pi to do that." | Off Claude's route: "What exactly should I ask pi?" |
| 5.10 | "The raspberry pi arrived." | No hand-off, no bubble |
| 5.11 | "Private mode", then "Ask pi to look at the build." | The bubble and the spoken line name the local model pi will use; or one line saying why pi is refused |
| 5.8 | After "use Claude": the local model's process stops; then "keep this private: what is on today?" | The line says what waking it costs in seconds |
| 5.6 | (first start without a settings file) | One short line ending "Mission Control → Settings → Files shows all of it." |

## Known to fail

These are open in `docs/BROKEN.md` and may show during the checks: 1, 2, 14, 32, 33, 35, 36, 37.
