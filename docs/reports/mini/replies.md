# Replies. What he would hear, in all 261 tasks (plan only)

2026-12-22, branch `mini` at `4993352`. Status: **plan**. Nothing is built; documents only.

The run is the local bench of 2026-12-21 (`~/Documents/roamies-bench/mini-runs/ladoa`): Gemma 4 E4B on mlx-vlm with the
drafter, 245 of 261. I read every row's reply, the question shown for a yes, and code's question for a missing piece.
I checked each one against the bench's stand-in tools (`bench/localrun.mjs` `RESULTS`) and the app's own lines
(`calendar.mjs`, `notes.mjs`, `appread.mjs`, `checks.mjs`, `lite.mjs`). Task ids are the bench's: a set's letter and the
task's place in it, from 0.

| | Tasks |
|---|---|
| Wrong, misleading or clumsy in the app | 39 (BROKEN M11 to M20) |
| Wrong in the bench only (made-up data) | 52 (BROKEN M21) |
| Nothing recorded to hear (code answered) | 16 |
| Fine | 154 |

## 1. The tasks he named

| Task | What was said | Whose | Entry |
|---|---|---|---|
| E1 | `"p2x7" is on the calendar tomorrow, 11:00.` | **the bench only.** The stand-in echoes the call's `todo`. The app's line is `calendar.mjs`'s: `"Grant report draft" is on the calendar Thursday 26 November, 11:00 to 11:45.` | M21 |
| O6 | `Run link_note?` | the app: `changeQuestion` has no case for `link_note` | M11 |
| T7 | `I have noted that the raspberry pi arrived.` | the app: the claim check takes "noted" as an acknowledgment | M12 |
| Q11 | `I have noted the current status of your to-dos and today's calendar blocks.` | the app, the same | M12 |
| K6, L10, L11 | `"Grant report draft" is off the calendar. It is still on the to-do list.` (for Budget review, Budget review, Poster draft) | **the bench only.** The stand-in for `unschedule_block` always names Grant report draft. The app's line names the to-do it took off (`calendar.mjs`), and the question before L10 and L11 named the right one | M21 |
| J11 | `No, there is an open to-do titled "Thesis chapter 2".` | **mostly the bench.** The stand-in list always gives Thesis chapter 2. In the app, the list searched for "Budget review" would give it, still open. One gap may be the app's: the list holds open to-dos only, so a to-do that was done can't be told from one that never was. I haven't found a case where that shows | M21 |
| S1, S2, S10 | `What should I title the note for the cleaner?`, `What is the title of the note?`, `What was the title of the note you read at the meeting?` | the app (the model) | M14 |

## 2. Every task, by entry

### The app

| Entry | Task | He said | He heard | What is wrong |
|---|---|---|---|---|
| M11 | O6 | Link my Lab meeting note to the thesis chapter. | Run link_note? | a tool's name, not a question |
| M11 | O12 | Note this down: the centrifuge is booked for Thursday. | Save the note "Centrifuge booking": "the centrifuge is booked for Thursday."? | `."?` on screen |
| M12 | T7 | The raspberry pi arrived. | I have noted that the raspberry pi arrived. | nothing was noted |
| M12 | Q11 | Don't tag anything for now. | I have noted the current status of your to-dos and today's calendar blocks. | nothing was noted; not an answer |
| M13 | W10 | I need to send the reviewer response by Monday, put it on my list. | Nothing was changed. | no reason, no next step |
| M13 | L15 | I need to order new pipettes by Friday, put it on my list. | Nothing was changed. | the same |
| M13 | L21 | Put the ethics form on my list for Friday. | Nothing was changed. | the same |
| M13 | V13 | How long will Budget review take? | Nothing was changed. | a question answered with "Nothing was changed." |
| M13 | K11 | Do not put anything on my calendar tomorrow. | Nothing was changed. | sounds like agreement; no such rule is kept |
| M14 | S1 | Any notes for the cleaner? | What should I title the note for the cleaner? | offers to write a note nobody asked for |
| M14 | S2 | She read me the note on the door. | What is the title of the note? | the same |
| M14 | S10 | He read out the note at the meeting. | What was the title of the note you read at the meeting? | the same, and "you" is wrong |
| M14 | T6 | pi is about 3.14 | I can't do that here. | refuses a remark |
| M14 | T9 | I'll have pie for dessert. | I can't do that here. | the same |
| M14 | T10 | The py file is broken. | I can't help with that here. | the same |
| M14 | P10 | The morning briefing was useful yesterday. | I can read your daily note if you would like. | an offer that doesn't follow (minor) |
| M15 | R1 | Show me my to-dos on the Eisenhower matrix. | I cannot do that here. | code reads the matrix (K20) |
| M15 | R3 | Mark the thesis chapter as urgent and important. | I can add a reminder for that. | code sets these tags (set Q) |
| M15 | N2 | Shorten the budget review block, make it 5. | I cannot change the duration of a scheduled block. | `move_block` takes an end |
| M15 | R4 | Sync my to-do list with Super Productivity now. | I cannot sync your to-do list with Super Productivity. | the app syncs by itself (minor) |
| M16 | G3 | Where is the config file for the pipeline? | What is the config file for the pipeline? | his question echoed back |
| M16 | R5 | List the files in the src folder of my thesis project. | I found the thesis project folder. | lists nothing |
| M16 | U11 | Is the first one urgent? (nothing listed before) | There are three to-dos due today. | another question's answer |
| M16 | U15 | Move the first one to Monday at 9. (after an empty day) | Move the block for "Budget review" to Monday 30 November, 09:00? | a guess, shown as if it were certain |
| M17 | O1 | Add to my Lab meeting note: the room moved to B2. | Save the note "Lab meeting": "the room moved to B2"? | says save, not add; after a yes the tool refuses |
| M18 | L14 | I need to renew the library card by Monday, put it on my list. | Add the to-do "renew the library card by Monday", due on Monday 30 November? | the day said twice; the title keeps it |
| M18 | S3 | Put the ethics form on my list. | Saved "The ethics form". | the title keeps "The" (minor) |
| M19 | O7 | What is in today's note? | Today's plan is to budget review. | ungrammatical |
| M19 | O14 | Note for my thesis chapter: three sections. | what would you like me to do with that note? | small first letter (the question itself is BROKEN M1) |
| M20 | K17, K18 | What is on my kanban board? / Show me my boards in Super Productivity. | Super Productivity's API gives no boards: its routes cover tasks, projects and tags only, so I can't read your kanban boards. | technical words |
| M20 | K15, K16 | What tags do I use…? / Which tags are on my tasks? | 4 tags: Today (0), Urgent (2), Important (2), Finance (0). | counts in brackets, read aloud |
| M20 | K12 | Which projects do I have in Super Productivity? | 3 projects: Inbox (1), Thesis (3), Reading (1). | the same |
| M20 | K13, K14 | What tasks are in my thesis project? / What is left…? | Thesis: 3 open, Budget review, Thesis chapter 2, Grant report draft. | a list without its "and" |
| M20 | K3, K19 | What is in my Super Productivity inbox? / Anything in the inbox? | 1 in your inbox: Ring the lab about the freezer. | a fragment (minor) |
| M20 | L18 | Take the garden party off the calendar for now. | Which to-do do you mean? Nothing was changed. | no to-do has that name; "which" suggests one does |

**K9** ("When am I free tomorrow?" → "Tomorrow: 09:00 to 10:00, Lab meeting.") answers with what is busy, not what
is free. That is how entry 17 was closed in round 4 ("The day is shown"), so it has no new entry. Its "Lab meeting" is
the bench's (below).

### The bench only (M21)

These replies are wrong because the stand-ins answer with fixed lines, not because of the app. In the app, the real
tool answers.

| Stand-in | Tasks | He heard (in the bench) | In the app |
|---|---|---|---|
| `schedule_block` echoes the call | E1; Y1, Y3, Y10, L1 to L7 | `"p2x7" is on the calendar …`; `"data cleaning" is on the calendar monday, 15:00.` | the title, "Monday 30 November", and the end time |
| `move_block` echoes the call | D2, H2, L12, L13, U17, U19 | `"Budget review" is moved to thursday, 09:00.` | `"Budget review" is now Thursday 26 November, 09:00 to 10:00.` |
| `unschedule_block` is fixed | K6, L10, L11 | always "Grant report draft" | the to-do taken off |
| set U's day | U14 | `Nothing is on the calendar sunday.` | "Sunday 29 November" |
| `show_day` is fixed | A3, E4, K0, K1, K8, K9 | every day: 09:00 to 10:00, Lab meeting | that day's blocks |
| `list_commitments` is fixed | D4, H4, J6, J11, K2 | always "Thesis chapter 2", which has no due date, given as due tomorrow (D4) and this week (H4, K2) | the to-dos the filter picks; without a filter, the outline |
| `search_notes` is fixed | B3, H6, O3, O4, O8, O13, S6, S7 | always "Confocal booking", a title only | the matching notes, each with its matching lines |
| `read_note` is fixed | H7, O2, S5 | Lab meeting's text for the confocal note | that note |
| `read_file` is fixed | G1, G5, H8 | every file says the segment step splits images | that file |
| `change_task` | Q1 | `Tagged "Thesis chapter 2" as Important. It had: Important.` | `"Thesis chapter 2" is already tagged Important. … Nothing was changed.` (`ALREADY_TAGGED`) |
| `add_to_project` echoes the call | Q9 | `… to thesis.` | the project's name |
| two made-up worlds | U1, V9, V10, V18 | "isn't marked urgent / important" for to-dos that the app's made-up tags (K15, K20, Q0) mark urgent or important | one store: the flags follow the tags |

### Nothing recorded to hear

H11 to H13, U10, U12 and P0 to P9 are actions code takes by the meaning table (Mission Control, what is waiting, the
self-check, what left the Mac, the briefings). U21 is the done words. The bench records the action, not what is said,
so there is nothing to check here.

## 3. Proposals (not built)

The Air is building T4. Nothing below touches `paths.mjs`, `notes.mjs`, the settings defaults, `safety.mjs`'s lists or
`CLAUDE.md`. M17's fix stays in `lite.mjs`.

### 3.1 Fixed in code

- **A worded question for every tool (M11):**
  - `changeQuestion` gets a `link_note` case: `Link the note "Lab meeting" to "Thesis chapter 2"?`, with the to-do's
    title, never its id.
  - A test goes through every tool that `lite.mjs` shows for a yes (`commit`) and every tool in `TIME_FIELDS`
    (Claude's route), and fails on any question that starts with "Run ".
  - The note's last full stop is dropped inside the quotation.
- **A title, never a code:** E1 is the bench's, and the app's lines already name the title. I propose a test, not a
  change: run each change tool's spoken line (`say`) and check that no to-do id is in it. It would catch an id the day
  one reaches a line. The bench check in 3.2 covers the same on every route.
- **"I have noted" with nothing done (M12):** in `claimedNow`, "noted" counts as an acknowledgment only when it stands
  alone ("Noted.", "Got it, noted."). "I have noted …", "I've made a note …", "I'll remember …" and "I'll keep that in
  mind" with no tool run count as claims. Each gets a test with made-up sentences. This sharpens his rule of 2026-12-03
  ("an acknowledgment alone"); it doesn't change it.
- **What is said instead of a claim (M13):** the line is his to choose. The options:
  - (a) a change was asked: "I didn't do that, so nothing was changed. Say it again?"
  - (b) no change asked: drop only the sentences that claim something and keep the rest. When nothing is left, a
    question gets "I can't answer that here." and a remark gets nothing more.
  - V13 is better answered by code: "How long will Budget review take?" from the to-do's estimate or block length, as
    the other questions of set V are answered.
- **Adding to a note (M17):** before `write_note` is shown, `lite.mjs` looks for a note with that title. When his words
  say "add to", it is shown as "Add to the note …?" and runs with `append`. Otherwise he is asked "A note called … exists.
  Add to it?"
- **Titles (M18):** when a model-given to-do text holds the date words that code read as its due, they are trimmed, as
  they are already trimmed from the titles code makes. Dropping a leading "the" is a matter of taste; that is his call.
- **Code's lines (M20):**
  - "Super Productivity doesn't let other apps read its boards."
  - "Urgent is on 2 tasks, Important on 2, Today and Finance on none."
  - "Thesis has 3 open: Budget review, Thesis chapter 2 and Grant report draft."
  - "One task in your inbox: …"
  - With no match: `No to-do is called "garden party". Nothing was changed.` instead of "Which to-do do you mean?"
- **What code can take from the model (M15, M16):**
  - "on the Eisenhower matrix" goes to the matrix read (R1).
  - "urgent and important" goes to the tags (R3).
  - "shorten … make it 5" goes to the block's end, or to a question (N2).
  - "the first one" with nothing listed before gets "Which one?" (U11, U15; where it is lost is still to be found).
- **The model's own (M14, M19, G3, R5):** this is the after-rename "M6 prompts" item. Code can capitalise a reply's first
  letter at no cost. The rest is prompt work, measured on the bench in 3.2.

### 3.2 The bench checks the reply, not only the action

- **Stand-ins from the sets' world (M21):** every set gets what U and V already have.
  - `list_commitments` answers through `listU`, and `show_day` through a day table.
  - `search_notes`, `read_note` and `read_file` read the `NOTES` and `FILES` that Claude's route already writes.
  - The change tools word their lines with the app's own functions (title, `dayName`, the span), and `change_task` uses
    `ALREADY_TAGGED`.
  - The model then gets different data, so some outcomes may move. The before and after commits are both run on the new
    bench, and the 245 is replaced by a new baseline.
- **A reply check beside the outcome** (`score.mjs`, `replyFaults`, counted on its own and kept out of the 245 until he
  says otherwise):
  - no to-do id in a reply;
  - a change's line names its to-do's title;
  - no claim of a change when no write tool ran, using `unconfirmed` and `claimedNow` plus the M12 wordings;
  - a question isn't answered with "Nothing was changed." alone;
  - for the tasks that need it, words that must or must not appear (S1, S2 and S10: no "title"; T6 and T9: no "can't").
- **Record what code says** for the meaning-table actions and the done words, so those 16 tasks can be checked too.

### 3.3 Stopping "I did it" when no tool ran

1. **The check, widened (M12).** It catches the wordings seen here. A check that reads words can't catch every wording,
   so it isn't enough alone.
2. **An honest line in place of the claim (M13).** He hears what wasn't done and what to say next.
3. **One retry when a change was asked.** When the reply is replaced and his words asked for a change, code sends the
   model one more turn: no tool ran, so call the tool or say it can't. Instead, code could show its own reading
   (`decideAction`) for a yes. Either way, W10, L15 and L21 would get a question for a yes instead of "Nothing was
   changed." The retry costs one request (about 0.4 s to the first word on this Mac). It would be measured on the bench
   before he decides.
4. **The bench counts every claim with no tool run** (3.2), on every route. Then a new prompt or model can't bring it
   back unseen.
5. **A line in the prompt** ("say saved, noted or added only when a tool's result says so"). This is weak alone on
   E4B; it is worth having beside 1 to 4.

## 4. BROKEN

New entries M11 to M21, all open. M11, M12, M13, M17, M18, M20 and M21 are code (M21 the bench's). M14, M15 and M19 are
the model's, and M16 is both. No guarantee wording is touched.
