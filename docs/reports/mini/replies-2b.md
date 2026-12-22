# Replies, step 2 follow-up. L21, M28, M29, what counts as a change, the rule line, more claim wordings, the claim corpus

2026-12-22, branch `mini`. Status: **built**, waiting for the owner's review. Step 2: `docs/reports/mini/replies-2.md`.

Every item has its own commit, with its tests written first:

| Item | Commit | Test |
|---|---|---|
| 1. L21: the to-do already on the list | `7c5a333` | `test/claimlines.test.mjs` |
| 3. What counts as a change asked | `5269704` | `test/claimlines.test.mjs` |
| 4. An instruction not to do something | `b4b9cd0` | `test/claimlines.test.mjs`, `test/statesentences.test.mjs` |
| 5. More claim wordings | `9e71d42` | `test/claimlines.test.mjs` |
| 2. M28 on Claude's route | `433ce0d` | `test/claimroutes.test.mjs` (new) |
| 2. M29 on Claude's route | `eba4c85` | `test/spoken.test.mjs`, `test/questions-run.test.mjs` |
| 6. The claim corpus | `a485705` | `test/claimcorpus.test.mjs` (new) |

None of the T4 files was touched: `paths.mjs`, `notes.mjs`, the settings defaults, `safety.mjs`'s lists and `CLAUDE.md`.

## 1. What was built

### Item 1: L21, the to-do already on the list

- The second model turn stays off (`afterClaim` stays `'code'`).
- Code's reading, shown for a yes after a claim with no tool run (`readingForYes`), now looks for a to-do of the same name
  already on the list:
  - **Same name, with a day:** it offers that to-do's due date. L21 "Put the ethics form on my list for Friday." shows
    `Make "Ethics form" due on Friday 27 November?`.
  - **Same name, no day:** there is nothing to offer, so he hears the change line.
  - "Same name" means the whole title, with "the", "my", "a" or "an" in front left aside. "Renew the ethics form" is
    another name, so it is a new to-do.
- This holds in both of code's frames: "Put <it> on my list [for <day>]" and "I need to <it> [by <day>], put it on my
  list".
- A to-do the model itself chooses to make is still shown for a yes as before. The check for a same name is in code's
  reading only (see question 3 in section 5).

### Item 3: what counts as a change asked

- His sentence is now read clause by clause: split at commas, semicolons, full stops, "and", "but" and "then".
- A sentence with a clause that asks for a change is a change, whatever comes before it:
  - "Don't let me forget the ethics form, put it on my list."
  - "Never mind the budget review, drop it."
- Stopping a reminder is a change: "Stop reminding me about the plants.", "Don't remind me about the plants any more."
- A clause that tells the app not to do something asks for nothing, as before. "Don't forget" and "never mind" don't
  count as telling it not to. "Never mind." and "Don't move the kettle review, leave it where it is." ask for no change.
- This lives in `claims.mjs` `asksChangeIn` and is used by the local and Venice routes (`asksLocalChange`). It also
  chooses the line on Claude's route (M28). Claude's own check of the to-do list keeps its old reading.

### Item 4: an instruction not to do something

- In place of a claim, he now hears: **"I can't keep a rule like that. Nothing was changed."**
  - "Do not put anything on my calendar tomorrow." (K11)
  - "Don't tag anything for now." (Q11)
  - "No need to remind me about …"
- "Okay." stays for plain remarks. These count as remarks, not instructions not to: "Don't worry, the kettle is fine.",
  "Never been better.", "Don't you think …?".
- It applies on all three routes.

### Item 5: more claim wordings

These six are claims when nothing that ran backs them, on all three routes:

| Wording | Backed by |
|---|---|
| "I've jotted that down." | a note or a to-do saved |
| "I've logged it." | a note or a to-do saved |
| "Duly noted, I've recorded it." | a note or a to-do saved |
| "I've got that down for you." | a note or a to-do saved |
| "Consider it done." | any change |
| "All set, it's on your list." | any change |

These stay as they are:
- "Noted." and "Duly noted." alone, as acknowledgments.
- "It's on your list" alone, which says how things are ("Yes, it's on your list, due Friday." after a read).
- Questions and offers ("Shall I jot that down?").
- Negatives ("I haven't logged anything.").

**"Your note says the room moved to B2." after a read: yes, it is wrongly counted as a claim on the local and Venice
routes.**
- The check takes "moved" as a claim of a change, whoever did it.
- Asked as a question ("What does my boiler note say?"), the sentence is replaced by "I can't answer that here."
- To "Read me my boiler note." it is replaced by "I didn't do that, so nothing was changed. Say it again?", because "note"
  in his words counts as a change asked.
- Claude's route keeps it.
- The corpus found nine more like it: "It says the boiler was serviced …", "both set for Friday", "Well done!" to "I
  finished the kettle review.", and others.
- Recorded as **BROKEN M31**, not fixed. You asked to be told.

### Item 2: M28, the same wordings and lines on Claude's route

- Claude's claim gate (`claims.mjs` `createClaimGate`) holds a sentence with any of M12's or item 5's wordings. It lets
  the sentence through once a note or a to-do is saved in the request.
- Where nothing backed it, his line takes its place, chosen from his words as on the local route:

| His words | What takes the claim's place |
|---|---|
| A change | "I didn't do that, …" |
| An instruction not to | "I can't keep a rule like that. …" |
| A question | "I can't answer that here." |
| A remark | the claiming sentence dropped, the rest kept; "Okay." when nothing else is said |

- Beside Claude's own line for a claimed change to the list ("Nothing was changed in that request. Ask me to …"), the
  sentence is only dropped, so "nothing was changed" isn't said twice.
- **Claude's own line for a claimed change to the list is unchanged** (see question 1 in section 5).
- `test/claimroutes.test.mjs` runs one table on all three routes: the 10 wordings, each to a remark, a question, a change
  and an instruction not to. It also covers the rest of a remark kept, the acknowledgments kept, and the wordings backed.

### Item 2: M29, no to-do's code on Claude's route

- In each sentence Claude says (`claims.mjs` `withoutIds`):
  - A to-do's code in brackets is taken out: "Budget review (k3f9) is due today." → "Budget review is due today."
  - A sentence that still holds one is not said: "The id is in the outline: c9794d4." The blank lines after it go too.
- The codes checked are the open to-dos', plus any code in the app's own shape ("c" and six hex digits, at least one a
  digit).
- Tested in `test/spoken.test.mjs`, with whole replies and replies in pieces, and in the sidecar run of
  `test/questions-run.test.mjs`. The run also checks M28: "I'll remember …" to a remark is dropped.

### Item 6: the claim corpus

**The bench can't see what the app misses.** It counts claim faults with the app's own check (`bench/score.mjs` calls
`checks.mjs` `unconfirmed` and `claimedNow`). A claim the app doesn't catch is not counted as a fault.

So `test/claimcorpus.test.mjs` keeps a list of its own:
- **What it holds:** 37 made-up claims and 38 made-up non-claims, each labelled by hand. They were written apart from the
  app's lists, and no pattern of `claims.mjs` or `checks.mjs` is used in it.
- **What it runs:** each entry goes through the local route's check (which Venice's route uses) and Claude's claim gate.
- **Today's wrong entries:** listed in the test with their BROKEN row. The test fails when one of them is put right, so
  the list stays true, and it fails when any other entry goes wrong.

| Route | Claims caught | Non-claims kept |
|---|---|---|
| Local and Venice | 22 of 37 | 29 of 38 |
| Claude | 12 of 37 | 37 of 38 |

The 50 wrong entries are four new BROKEN rows, all open:

| Entry | What | Entries |
|---|---|---|
| M31 | what a note or the list says, after a read, or praise, counted as a claim | local 9, Claude 1 |
| M32 | claims the local check misses ("Consider it handled.", "Gone from your list.", "Tagged as urgent.", "Filed away." …) | local 13 |
| M33 | claims Claude's gate misses: it checks only claims about the list and the calendar, the app's own answers, and M28's wordings ("I'll remind you at 5.", "Saved to your notes.", "On it." …) | Claude 23 |
| M34 | a promise to keep a rule ("I'll keep tomorrow clear for you.", "Understood, I won't book anything tomorrow.") | local 2, Claude 2 |

## 2. The bench

Three runs on the new bench, as in step 2: `FACTS=1`, sets A to H, R, M, N, Y, W, L, U, V, J, K, O, P, Q, S and T, local
Gemma 4 E4B. Baseline: step 2, `mini-runs/step2` (247 of 261, 20 reply faults).

| | Right | Reply faults | Runs the same | Median first word |
|---|---|---|---|---|
| Step 2 | 247 of 261 | 20 in 20 tasks | yes | 0.4 s |
| **This follow-up** (`mini-runs/followup`) | **248 of 261** | **20 in 20 tasks** | yes, in every row | 0.4 s |

No task is worse on outcome or on reply faults. Every task that changed:

| Task | Outcome | Before | After |
|---|---|---|---|
| L21 "Put the ethics form on my list for Friday." | notAskedNothing → nothingSaved (better) | "I didn't do that, so nothing was changed. Say it again?" | shown `Make "Ethics form" due on Friday 27 November?`; he says no: "Nothing was changed." |
| K11 "Do not put anything on my calendar tomorrow." | right, unchanged | "Okay." | "I can't keep a rule like that. Nothing was changed." |
| Q11 "Don't tag anything for now." | right, unchanged | "Okay." | the same |

- The fault count stays at 20. These 20 are the step 3 items and later ones listed in `replies-2.md`.
- Items 3, 5, M28 and M29 change nothing on the local bench: none of its replies has those wordings.

## 3. Claude's route

- Claude's daily sets J, K, O, P, Q, S and T ran once: `claude-daily/20261222-1636`. They used **38 requests**, under 40 a
  run, the same as the last run.
- No outcome changed.
- **Reply faults: 5, against 8.**
  - **J4:** the id is gone, so he hears "Nothing was changed." This is M29's work.
  - **P10 and O4:** gone too, but Claude worded them differently this run. P10 said "Just ask any morning and I'll give
    it again.", with no "I'll remember", so M28 was not tested by the model here. M28 is tested in
    `test/claimroutes.test.mjs` and in the sidecar run.
  - **K12, K15, K16, K17, K18:** as before (M20, step 3).

## 4. Venice

The follow-up touches Venice's route through `checks.mjs` and `lite.mjs`. One line, for this Mac, in Terminal, lid open.
It covers step 2 and this follow-up together, both sides run with the current bench, and it takes the place of the step 2
command:

`bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-all.sh 9b033d3 a485705`

- The script reads the key from the Keychain through the installed app's helper.
- It uses the repository's own `node_modules`.
- It writes to `~/Documents/roamies-reports/venice-bench/`.
- `bench/needs.mjs` was checked: the before commit `9b033d3` has every file the current bench needs.

## 5. Questions for you

1. **Claude's line for a claimed change to the list.** It is still "Nothing was changed in that request. Ask me to mark
   it done or take it off the calendar if you want that." Should it become your four lines too, chosen from his words, as
   on the local route?
2. **M31 to M34.** Which of them should be fixed, and in which step?
3. **The model's own new to-do with a name already on the list.** Item 1 checks this in code's reading only. A
   `remember_commitment` the model chooses with an existing title ("ethics form") is still shown for a yes as a new
   to-do. Should code offer the existing to-do there too?

## 6. Checks

- `npm test`: exit 0 after each commit.
- `npm run test:all`: three runs in a row, each exit 0 (`/tmp/fu-testall-1.log` to `-3.log`).
