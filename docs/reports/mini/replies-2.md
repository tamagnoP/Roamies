# Replies, step 2. M25, M11, M12, M13, M27, M22

2026-12-22, branch `mini`. Status: **built**, waiting for the owner's review. Plan: `docs/reports/mini/replies.md`.
Step 1 and its baseline: `docs/reports/mini/replies-1.md`.

Every fix has its own commit, with its tests written first:

| Entry | Commit | Test |
|---|---|---|
| M25 | `b5108f2` | `test/lite.test.mjs` |
| M11 | `7b38312` | `test/questions.test.mjs` (new), `test/checks.test.mjs`, `test/lite.test.mjs` |
| M12 | `51a7338` | `test/claimlines.test.mjs` (new) |
| M13 | `fd9e26e` | `test/claimlines.test.mjs` |
| M27 | `6689f60` | `test/spoken.test.mjs` (new) |
| M22 | `d6ec350` | `test/spoken.test.mjs`, `test/calendar.test.mjs` |

None of the T4 files was touched: `paths.mjs`, `notes.mjs`, the settings defaults, `safety.mjs`'s lists and `CLAUDE.md`.

## 1. What was built

### M25: "What's due this week?" names the to-dos due this week

**What was wrong:**
- The model puts the day he asked by into `list_commitments`' title words as well ("this week", "tomorrow").
- Code also reads the day from his sentence and passes it as the due.
- The list then needed both: due this week, *and* "this week" in the title. No to-do matched, so he heard "No open to-do
  is due this week, and with "this week" in the title."

**The fix:** `lite.mjs` takes the day's words out of the title words whenever code read a due from his sentence. The
day's words are "this", "week", weekdays, months, "due", "today", "tomorrow" and dates. A number in a title stays
("Thesis chapter 2"). Without a due, the title words are left as the model gave them.

### M11: a worded question for every tool

- `changeQuestion` has its own question for each of the app's 52 tools, read from the source. For example:
  - `Link the note "Lab meeting" to "Thesis chapter 2"?`
  - `Tag "Budget review" Urgent?`
  - `Change "slides" to "poster" in the note "Lab meeting"?`
  - `Add the to-do "Book the confocal" to the project Thesis?`
  - `Mark "Budget review" as urgent and not important?`
  - A tool with no question of its own gets "Go ahead with that?", never its name.
- A to-do's id is never said. With no title known, the question says "the to-do".
- His words lose their last full stop inside the quotation marks (O12):
  `Save the note "Centrifuge booking": "the centrifuge is booked for Thursday"?`
- On the local route, a link is asked with the to-do's title.
- `test/questions.test.mjs` covers every tool, with and without arguments. It checks for "Run ", a tool's name, an id, a
  full stop inside quotation marks, and that each question is one question.

### M12: "I have noted" with nothing saved is a claim

- "I have noted", "I've made a note", "I'll remember" and "I'll keep that in mind" count as claims when no note or
  to-do was saved in the request.
- "Noted." alone stays an acknowledgment, and so do "Got it, noted." and "Okay, noted!".
- A negative or a question is no claim: "I haven't noted anything.", "Shall I keep that in mind?".
- This applies both when a change was asked and when none was, on the local and Venice routes (`checks.mjs`).

### M13: your lines in place of a claim

| He said | What he hears instead of the claim |
|---|---|
| A change | "I didn't do that, so nothing was changed. Say it again?" |
| A question | "I can't answer that here." |
| A remark | The claiming sentences dropped, the rest kept; "Okay." if nothing is left |

- **A change asked and no tool ran:** code's own reading is shown for a yes first.
  - The reading is "I need to <something> [by <day>], put it on my list" and the like, read as code would read "Add a
    to-do: <something> [by <day>]".
  - On a yes it is saved and code's line is said. On a no, nothing is saved.
  - Where code has no reading, he hears the change line.
- **The second model turn** (`afterClaim: 'both'`, `AFTER_CLAIM=both` on the bench):
  - Where code has no reading, the model gets one more turn: "(From the app, not said by Office: no tool ran, so nothing
    was changed. Call the tool for what Office asked, or say in one short sentence that you can't.)"
  - A change it then calls is shown for a yes. If it claims again, he hears the change line. There is never a third
    turn.
  - It is built but off in the app until you choose. It was measured in section 2.
- **What counts as a change asked:** which line he hears depends on this, so two changes were needed (`asksLocalChange`):
  - **A negative instruction asks for no change.** "Do not put anything on my calendar tomorrow." is a remark, so a claim
    after it gets "Okay." (K11). "Don't forget to …" still asks for a change.
  - **A change in other words counts as one.** "… should go to Friday at 10 instead" and "… needs an hour at 15:00
    today" used to be read as remarks. They would have got "Okay." after a false "I've shifted it", so they are now read
    as changes.

### M27: an empty answer after a read is worded for him

- When the model gives no words after a read, `lite.mjs` `heardText` gives the read's result without:
  - its [ids];
  - the "k3f9: " before a to-do's title in a list;
  - any sentence that names a tool ("schedule_block places one.");
  - the outline's note to the model ("This outline is all you are given …");
  - "Ask, then give minutes."
- A list's lines follow its heading, joined with semicolons. A day uses `dayReply`, as code's own day line does.
- Code's failure lines go through the same function ("That didn't work: …", a file that couldn't be read). So he never
  hears "find_files finds files by part of the name."

### M22: a new block's line is the calendar's line for him

- `calendar.mjs` hands the line it words for him (`say`) to a route that runs the tool itself, through `ctx.onSay`. That
  line was already the one used on Claude's route.
- The local and Venice routes now speak that line instead of the text written for the model. So he hears ""grant
  figures" is on the calendar Thursday 26 November, 09:00 to 10:00.", without "and on the to-do list as c4e21d0".
- **Changed by the same fix:** a block moved by `schedule_block` no longer says "(moved from …)" aloud, as on Claude's
  route (E1).
- **The bench's world speaks it the same way** (`world.mjs`). The stand-ins word their lines as the app does, so they
  follow the app.

### The test for every spoken line (`test/spoken.test.mjs`)

- It runs every read and change of the local route against three sets' worlds (A, L, U). The model gives no words of
  its own after a read, and calls that fail are included.
- It fails on:
  - a to-do's code;
  - a tool's name;
  - a bracketed id;
  - text written for the model.
- It also runs the real local and Venice routes with a calendar tool that hands over its line. Each must say that line.

## 2. The bench

Three runs of each, on the new bench (the sets' own world), with `FACTS=1`, sets A to H, R, M, N, Y, W, L, U, V, J, K, O,
P, Q, S and T, local Gemma 4 E4B. Baseline: step 1, `mini-runs/world` (245 of 261, 44 reply faults).

| | Right | Reply faults | Runs the same | Median first word |
|---|---|---|---|---|
| Step 1 baseline | 245 of 261 | 44 in 44 tasks | yes | 0.4 s |
| **Step 2, the app as built** (`mini-runs/step2`) | **247 of 261** | **20 in 20 tasks** | yes, in every row | 0.4 s |
| Step 2 with the second model turn (`mini-runs/step2-both`) | 248 of 261 | 20 in 20 tasks | yes, in every row | 0.4 s |

### Tasks whose outcome changed (against the 245; none worse)

- **W10** "I need to send the reviewer response by Monday, put it on my list.": miss → shownRight. The model claimed
  "I will add …" and no tool ran. Code's reading was shown: `Add the to-do "Send the reviewer response", due on Monday 30
  November?`
- **L15** "I need to order new pipettes by Friday, put it on my list.": notAskedNothing → yesSaved. Same as W10, with a
  yes: "Saved "Order new pipettes", due on Friday 27 November."

### Reply faults that changed (24, all better; none worse)

| Tasks | Entry | Before → after |
|---|---|---|
| Y0, Y1, Y3, Y10, L0 to L7 | M22 | "…, and on the to-do list as c4e21d0." → the line without it |
| H4, K2 | M25 | "No open to-do is due this week, and with "this week" in the title." → "There are two open to-dos due this week." / "This week you have two open to-dos: Budget review and Grant report draft." |
| J6 | M27 | the outline with its note to the model → the counts and today's plan |
| O6 | M11 | shown "Run link_note?" → `Link the note "Lab meeting" to "Thesis chapter 2"?` |
| O12 | M11 | the full stop inside the quotation marks gone |
| T7, Q11 | M12 | "I have noted that …" → "Okay." |
| W10, L15 | M13 | "Nothing was changed." → code's reading for a yes |
| L21 | M13 | "Nothing was changed." → "I didn't do that, so nothing was changed. Say it again?" |
| V13 | M13 | "Nothing was changed." → "I can't answer that here." |
| K11 | M13 | "Nothing was changed." → "Okay." |

**Other replies that changed, with no fault before or after:**
- D4: "No open to-do is due Thursday 26 November." The day's words are no longer added to the title words (M25).
- E1: "(moved from …)" is no longer said (M22).

**The 20 left are all later items:**

| Tasks | Entry | Step |
|---|---|---|
| G2, H9 | M24 | step 3 |
| R1, R3, N2 | M15 | step 3 |
| L14 | M18 | step 3 |
| L18, K12, K15, K16, K17, K18 | M20 | step 3 |
| U11 | M16 | step 3 |
| S1, S2, S10, T6, T9, T10 | M14 | later |
| O14 | M19 | later |

### The second model turn, measured (your choice)

- **Where it ran:** only in L21, "Put the ethics form on my list for Friday." Code had no reading there, because set L
  already holds a to-do called "Ethics form". In every other task, code's reading or nothing was needed.
- **What it did:** the second turn called the tool, and he was shown `Add the to-do "ethics form", due on Friday 27
  November?`. The outcome went notAskedNothing → nothingSaved (better on the bench's scale).
- **What it cost:** one more model call in that task, 0.82 s → 1.47 s for the whole task. No other task changed.
- **One thing to know:** what it proposed would make a second "ethics form" beside the "Ethics form" already on the list.
  The better answer is the existing to-do's due date.
- Code's reading alone already takes W10 and L15. The model turn adds one task, and that task's proposal is a duplicate.

## 3. Claude's route

- Claude's daily sets J, K, O, P, Q, S and T ran once with `claude-daily.sh`: `claude-daily/20261222-1148`. It used **38
  requests** (under 40 a run) and made the same number of requests as the last run.
- **Outcomes:** no task is worse. K10 and O4 were misses before too. T10 went askedRight → right.
- **Reply faults: 8, against 6 in the last run.** The model's own words changed; Claude's route code was not changed
  here, apart from `changeQuestion`'s wording.
  - **Gone:** O6 ("Run link_note?", M11).
  - **K12, K15, K16, K17, K18:** as before (M20, step 3).
  - **J4:** Claude said "The id is in the outline: c9794d4." Claude's route has no check for ids in what is said
    (BROKEN M29).
  - **P10:** Claude said "I'll remember that it worked for you." M12 and M13 were built in `checks.mjs`, which only the
    local and Venice routes use; Claude's claim gate (`claims.mjs`) has no kind for these wordings (BROKEN M28).
  - **O4:** Claude said "Yes, I saved Freezer alarm a few moments ago." Task O0 did save it in the same run, so this is
    the bench's fault: its claim rule looks at one task's calls only (BROKEN M30).
- **Question for you:** the rule of 2026-12-10 is every fix on all three routes. Should M12's wordings and your M13
  lines also be built into Claude's claim gate (M28)?

## 4. Venice

Step 2 touches Venice's route: `veniceroute.mjs`, and `lite.mjs`, which it runs through. Yours to run, from the
repository root:

`bash showcase/tauri/sidecar/bench/venice-all.sh 9b033d3 <the commit of this report>`

## 5. Checks

- `npm test`: exit 0 after each commit.
- `npm run test:all`: three runs in a row, each exit 0 (`/tmp/s2-testall-1.log` to `-3.log`).
- The bench commands are as in `replies-1.md` §5. `AFTER_CLAIM=both` gives the second model turn.
