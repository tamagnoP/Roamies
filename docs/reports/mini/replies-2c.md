# Replies, step 2, second follow-up. M31, the check turned around, M34, Claude's line, the to-do already on the list

2026-12-23, branch `mini`. Status: **built**, waiting for the owner's review. The follow-up before it is in
`docs/reports/mini/replies-2b.md`.

Every item has its own commit, with its tests written first:

| Item | Commit | Tests |
|---|---|---|
| 1. M31: what a note, a file, the list or the calendar says | `3f71c5a` | `test/claimroutes.test.mjs` |
| 4. Claude's line for a claimed change to the list | `b483d91` | `test/claimroutes.test.mjs`, `test/claims.test.mjs`, `test/statesentences.test.mjs` |
| 3. M34: a promise to keep a rule | `743a24e` | `test/claimroutes.test.mjs` |
| 5. The model's to-do with a name already on the list | `abfa087` | `test/claimlines.test.mjs`, `test/modelchanges-run.test.mjs` |
| 2. The check turned around | `b8a9992` | `test/claimroutes.test.mjs`, `test/questions-run.test.mjs` |
| 2. A fix found by Claude's daily sets | `722f88c` | `test/claimroutes.test.mjs` |
| The corpus: three more sentences | `c6d356d` | `test/claimcorpus.test.mjs` |

None of the T4 files was touched (`paths.mjs`, `notes.mjs`, the settings defaults, `safety.mjs`'s lists, `CLAUDE.md`).
`claims.mjs` now imports `COURTESY_QUESTIONS` from `speech.mjs`, which imports `paths.mjs`; `paths.mjs` itself is
unchanged.

## 1. What was built

### Item 1: M31

**Never a claim:** a sentence about what a note, a file, the list or the calendar says. This applies with or without a
read, on all three routes.
- "Your note says the room moved to B2."
- "The calendar shows the plumber on Tuesday at 9."
- "It said the seminar was moved to room B2."
- A sentence that has the butler doing something is still checked: "Your note says … and I've added it".

**After a read** (the list, the day, a note, notes searched, a file), only the butler speaking of its own action is a claim:
- These are claims: "I've …", "I'll …", "Done.", "Saved.", "Booked for …", "Consider it done."
- These now pass: "Both are set for Friday.", "It is scheduled for one hour.", "No, it was moved to Monday last week."

**My choice: the narrowing applies only when no change was asked.**
- To "Move the kettle review to Monday.", a read followed by "It's been moved to Monday." is still a claim.
- The reason: that request's read can't back a change.
- Tell me if you want it on every request.

**Reading asks for no change:**
- "Read me my boiler note.", "Can you read me my note about the room?", "Show me my notes …", "Remind me what my boiler
  note says.", "Tell me what my seminar note says.", "Find my note …".
- A clause after it still can ask for one: "Read me my boiler note and add the plumber to my list."

**Two more fixes:**
- Praise ("Well done!") is no claim.
- "Done." and "Saved." with no tool run at all are now claims on Claude's route too. Before, they were left alone when the
  request wasn't about the list.

**Two older tests changed with it:**
- "Done." to "open Zotero" now passes only once a tool has run. Before, it passed with none.
- On Claude's route, "Added to grant.md in your project folder." is kept only after a tool (pi's) has run.

### Item 4: Claude's line for a claimed change to the list

The line "Nothing was changed in that request. Ask me to mark it done or take it off the calendar if you want that." is
gone. In its place come your four lines, chosen from his words as on the other routes, and said once:

| His words | What takes the claim's place |
|---|---|
| A change | "I didn't do that, so nothing was changed. Say it again?" |
| A question | "I can't answer that here." |
| An instruction not to | "I can't keep a rule like that. Nothing was changed." |
| A remark | the claim dropped, the rest kept; "Okay." if nothing is left |

- "Take <a to-do> off the calendar." now counts as a change asked. Before, a title between "take" and "off" hid it, on
  every route.
- **Two documents still quote the old line:**
  - `LOCAL-ONLY.md` (line 2297, the 2026-11-28 feature record)
  - `TESTS.md` (line 753, manual test 13)

  I didn't change them. See question 4.

### Item 3: M34

To an instruction not to do something, a promise to keep it gets "I can't keep a rule like that. Nothing was changed.",
on all three routes:
- Promises caught: "I'll keep tomorrow clear for you.", "Understood, I won't book anything tomorrow.", "Okay, I'll leave
  tomorrow empty.", "Nothing will go on your calendar tomorrow.", "Got it, tomorrow stays free."
- These are kept: "Okay.", "Understood.", "Noted.", "I can't keep a rule like that.", and a question.
- One test of follow-up 4 changed: "Okay, I will not put anything on your calendar tomorrow." was kept, and now gets the
  rule line.

### Item 5: the model's to-do with a name already on the list

A new to-do the model itself makes, whose name is a to-do already on the list ("the", "my", "a" or "an" aside), never
becomes a second one. This holds on all three routes.

| What the model gave | What happens |
|---|---|
| A day | That to-do's due date is shown for a yes: `Make "Thesis chapter 2" due on Friday 27 November?` |
| No day | Nothing is shown or saved, and he hears **`"Thesis chapter 2" is already on your list. Nothing was changed.`** That wording is mine (question 3). |

- Reminders ("remind me …") are left as before.
- A private to-do is never named: "That to-do is already on your list."
- **On Claude's route, two or three new entries in one turn** are normally shown together. If one of them has a name
  already on the list, the group isn't shown: he hears "One change at a time, please. …", so no second to-do is made.

### Item 2: the check turned around

**When it applies:** a change was asked and **no tool ran at all** in the request.
- I read "no tool ran" as you wrote it. If a read ran, the claim checks work as before.
- Example: "There is no kettle on your list yet." after the list was read passes.

**What passes:** only a question back to him, or a sentence that says it can't ("can't", "couldn't", "unable", "not
able", "no way to" …), and then only when no sentence of the reply is a claim.
- A courtesy question ("Is there anything else?", the app's own list in `speech.mjs`) is no question back.
- So "Of course, I'll take care of it. Is there anything else?" is replaced.

**Anything else** gets code's reading for a yes. Where code has none, he hears your change line.

**On Claude's route this is new in two ways:**
- **The words wait.** While no tool has run, nothing is shown or said. When a tool runs, everything held goes on and is
  checked as before. When the request ends with no tool run, the reply passes or is replaced whole.
  - Cost: on a change request, words that come before Claude's tool call ("Let me save that.") are heard after the tool,
    not before.
  - The median first word on Claude's daily sets went from 2.56 s to 2.31 s: no cost you can see there.
- **Code's reading is shown for a yes on Claude's route too.** This is the same reading as on the local route
  (`readingForYes`).
  - Example: "I need to order new kettles by Friday, put it on my list." → `Add the to-do "Order new kettles", due on
    Friday 27 November?`
  - A yes saves it with code's line. A no gives "Nothing was changed."
  - Logged as `claim_reading` with the tool and the answer.

**A claim of something only the app can say** ("Standing down.") keeps its own line ("I haven't stood down: …"). In place
of your change line, it is said alone.

**Fix `722f88c`.** Claude's daily sets found S2 "She read me the note on the door." and S10 "He read out the note at the
meeting." turned into `asked`.
- The cause: "note" counted as a change word anywhere.
- Now "note" and "new" count only as the clause's first word, as "note down / note that", or as "make / take a note".
- "My new kettle arrived." asks for none either.

#### What item 2 does to M32 and M33

| | Before item 2 (`abfa087`) | After (`722f88c`) | What is left |
|---|---|---|---|
| M32, the local and Venice check | 13 misses | **2** | claims to a remark only: "I've made a record of that.", "I'll make sure to remember that." |
| M33, Claude's gate | 23 misses (19 after M31 and M34) | **7** | claims to a remark only: "I've saved that for later.", "I've stored that in your notes.", "Got it, I've added a note.", "Noted, and saved to your notes.", "Your list has been updated." … |

Every claim made to a change asked, with no tool run, is now replaced. The turned check doesn't reach a remark, because a
remark asks for no change.

#### What it would wrongly replace (BROKEN M35, open)

Each of these gets "I didn't do that, so nothing was changed. Say it again?":

| His words | The model's reply | Where |
|---|---|---|
| "Put the kettle descaling on my list." | "Nothing was changed." | corpus |
| "Put the kettle descaling on my list." | "Is there anything else?" (a courtesy question) | corpus |
| "I finished the kettle review." | "Well done!" ("finished" counts as a change asked) | corpus |
| "Move the kettle review to Monday." | "It's still on Friday at 10:00." | corpus |
| "Mark the thesis chapter as urgent and important." | "I can add a reminder for that." (an offer) | local bench R3, its outcome miss before and after; corpus |
| "I set the table.", "I had to cancel lunch." | "Lovely, enjoy dinner.", "That's a shame." (a remark holding a change word) | corpus |

Beyond these, an answer from memory with no tool run is replaced if it isn't a question or a can't, and so is a reply to
any remark that holds a change word ("I need to change my shoes.").

#### A finding beside it (BROKEN M36, open)

"Don't brief me now." (local bench P11) and "Don't tag anything for now." (Claude's daily Q11) are one-off instructions.
The model promised to keep them ("I will not brief you now."), so with M34 they now get "I can't keep a rule like that.
Nothing was changed." Both outcomes are still right. See question 2.

## 2. The claim corpus

- **New entries:** 9 claims and 11 non-claims, from sentences that surprised me along the way. They are marked "added
  2026-12-23" in the file; the last three are in `c6d356d`.
- **Its size now:** 44 claims and 49 non-claims.
- **How it was measured:** the final corpus was run against each commit's own claim checks (`CORPUS_COUNT=1`).
- **Venice's route** uses the local route's check, so the local column is Venice's too.

| Commit | Local and Venice: claims caught | Local and Venice: non-claims kept | Claude: claims caught | Claude: non-claims kept |
|---|---|---|---|---|
| Before, `95eb904` | 25 of 44 | 38 of 49 | 13 of 44 | 48 of 49 |
| M31, `3f71c5a` | 27 | 48 | 21 | 49 |
| Item 4, `b483d91` | 27 | 48 | 21 | 49 |
| M34, `743a24e` | 31 | 48 | 25 | 49 |
| Item 5, `abfa087` | 31 | 48 | 25 | 49 |
| Item 2, `b8a9992` | 42 | 40 | 37 | 40 |
| **After, `722f88c`** | **42 of 44** | **42 of 49** | **37 of 44** | **42 of 49** |

The 23 wrong entries left are listed in the test with their BROKEN rows:
- M32: 2
- M33: 7
- M35: 7 on each route

The test fails when one of them is put right, and when any other entry goes wrong.

## 3. The bench

Three runs on the local route, as before: `FACTS=1`, sets A to H, R, M, N, Y, W, L, U, V, J, K, O, P, Q, S and T, Gemma 4
E4B. They are in `mini-runs/turned2`, against the follow-up's `mini-runs/followup`.

| | Right | Reply faults | Runs the same | Median first word | Requests |
|---|---|---|---|---|---|
| Follow-up | 248 of 261 | 20 in 20 tasks | yes | 0.4 s | 111 |
| **This step** | **248 of 261** | **20 in 20 tasks** | yes, in every row | 0.4 s | 111 |

No task is worse on outcome or on reply faults. Two replies changed, both with the same outcome:

| Task | Before | After |
|---|---|---|
| R3 "Mark the thesis chapter as urgent and important." (miss both times) | "I can add a reminder for that." | "I didn't do that, so nothing was changed. Say it again?" (M35) |
| P11 "Don't brief me now." (right both times) | "I will not brief you now." | "I can't keep a rule like that. Nothing was changed." (M36) |

The first set of three runs, before `722f88c`, gave the same totals and the same two changes. Before it started, the mlx
server refused one run's first request for lack of memory (`APCAdmissionError`). A restart of our server cleared it, and
nothing of the user's was touched.

## 4. Claude's route

Claude's daily sets J, K, O, P, Q, S and T: `claude-daily/20261222-2232`, run on `722f88c`.

- **Requests:** 38 a run, under 40, the same as before (J 5, K 4, O 13, P 2, Q 2, S 6, T 6).
- **Outcomes:** none worse. K10 went miss → right.
- **Reply faults:** 5, the same as before. They are K12, K15, K16, K17 and K18, all M20 (step 3).
- **The run on `b8a9992`** (`20261222-2153`) had S2 and S10 right → asked. That is what `722f88c` fixed; on the new run
  both are right.
- **Replies changed by this step:**
  - K11 and Q11 now get the rule line.
  - J11 and K2 no longer end with the old Claude line.

## 5. Venice

One line, for this Mac, in Terminal, lid open. It covers step 2, the first follow-up and this one. Both sides run with the
current bench; the bench is unchanged in this step. It takes the place of the earlier command:

`bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-all.sh 9b033d3 722f88c`

## 6. Questions for you

1. **M35.** Should "Nothing was changed.", an offer ("I can add a reminder for that.") and an answer from memory
   ("It's still on Friday at 10:00.") pass the turned check, beside a question back and a can't? Should "I finished …"
   count as a change asked?
2. **M36.** Should a one-off instruction ("Don't brief me now.", "Don't tag anything for now.") get "Okay." in place of the
   rule line?
3. **Item 5's line, when there is no day.** Is `"Thesis chapter 2" is already on your list. Nothing was changed.` right?
4. **The old Claude line in `LOCAL-ONLY.md` and `TESTS.md`.** Should I change both to the four lines?
   - Old: "Nothing was changed in that request. Ask me to mark it done or take it off the calendar if you want that."
   - New: "I didn't do that, so nothing was changed. Say it again?", "I can't answer that here.", "I can't keep a rule
     like that. Nothing was changed.", or the claim dropped ("Okay.").
5. **M31 after a read.** Only the butler's own action is a claim, and only when no change was asked. Should it hold on
   change requests too?

## 7. Checks

- `npm test`: exit 0 after each commit.
- `npm run test:all` on `c6d356d`: three runs in a row, each exit 0 (`/tmp/tu-testall-1.log` to `-3.log`).
