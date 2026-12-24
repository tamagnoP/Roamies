# The owner's answers on step 2c, and round-2 merged into mini

2026-12-24, branch `mini`. Status: **built**, waiting for the owner's review. The step before is in
`docs/reports/mini/replies-2c.md`.

| Part | Commit | Tests |
|---|---|---|
| 1. M35: offers, his own past statements, "I finished X" | `b993553` | `test/claimroutes.test.mjs`, `test/claimcorpus.test.mjs` |
| 2. M36: a one-off instruction | `02e596a` | `test/claimroutes.test.mjs`, `test/claimlines.test.mjs` |
| 4. BROKEN M37, for T5 | `a3ff6d5` | none (a document) |
| The merge of `round-2` (`72354a1`, round 5 T4) | `84865d2` | `test/lite.test.mjs`, `test/benchworld.test.mjs`, `test/bench-both.test.mjs` |

Answers 3 and 5 needed no change.

## 1. The answers, on all three routes

**M35**
- **Offers:** "I can …", "Shall I …" and "Would you like …" pass the turned check, with or without a question mark.
  - My choice: "I can confirm it's on the list." is a report, not an offer, so it is still replaced.
  - My choice: "I can also …" is still replaced, as it comes beside something said to be done ("I'll take care of it. I
    can also set a reminder.").
- **His own past statements:** "I set the table.", "I had to cancel lunch." and "I moved the meeting myself." ask for no
  change.
  - A request after one still counts: "I had to cancel lunch, move the budget review to Friday."
  - "I wanted to …", "I asked you to …" and "I forgot to …" are treated as before.
- **"I finished X":** also "I've finished", "completed" and "done". It asks for a change only when the whole title of an
  open to-do is in the sentence.
- **Still replaced, by your word:** "Nothing was changed.", "It's still on Friday at 10:00.", "Is there anything else?",
  and "Well done!" when that to-do is on the list.

**M36**
- "now", "for now", "today" and "this time" get "Okay.". The word has to be in the part that says not to do it.
- "from now on", "never" and "every" keep the rule line.
- On Claude's route, if something was already said ("Understood."), the promise is dropped and "Okay." isn't added.
- One older test line changed: "Don't tag anything for now." now expects "Okay.".

**M37** is the entry for T5: `LOCAL-ONLY.md` and `TESTS.md` are left as they are.

**The corpus:** 44 claims and 50 non-claims (one added). Claims caught are unchanged: 42 on the local route, 37 on
Claude's. Non-claims kept went from 42 of 49 to 46 of 50 on each route. The 4 left are the ones that stay replaced.

## 2. The merge

### The conflict in `lite.mjs`

Both sides changed what is said when a request ends (`liteRequestOnce`).

| Side | Behaviour | Kept |
|---|---|---|
| round-2 (`1142c8e`) | A change the tool refused is said when the model says nothing after it | yes |
| mini (replies step 2) | An empty answer after a read is worded for him; a claim gives way to his line; code's reading is shown for a yes | yes |

Together they needed two small changes, both in the merge commit:
- **A read before the refusal hid it.** With a read, then a refused change, then silence, he heard the read's text and
  not the refusal. Both sides had this. The refusal is now said.
- **The refusal is worded for him too.** It goes through mini's wording, so no tool's name or id is heard.

**The test** is the last block of `test/lite.test.mjs`. I ran it against each side's own `lite.mjs`, and it failed on
both.

### The other two conflicts

- **`bench/both.mjs`:** the sign-in's place is round-2's, and the dry sidecar that records code's lines is mini's.
- **`package.json`:** both lists joined.

| Script | From round-2 | From mini | Total |
|---|---|---|---|
| `npm test` | `places`, `setup`, `uninstall` | `benchworld`, `movedask`, `questions`, `claimlines`, `claimroutes`, `claimcorpus`, `spoken` | 151 files |
| `test:all` | `bundled-scripts`, `signing` | `codesaid-bench` | `npm test` and 55 more |

Every test file in the folder is in one of the two lists, and no file of either side is missing. No conflict markers are
committed.

### The bench

- The two notes ("Paper list" and "Incubator") and the three moved into `Notes/` are in `bench/world.mjs`, which every leg
  reads.
- The stand-ins refuse an addition to those two notes in the app's own words (`refusedLine`).
- O15 and O16 run on the local, Venice and Claude legs. The bench has 263 tasks, and a test checks that number.

## 3. The new local baseline

Three complete runs, the same in every row (`mini-runs/merge1/run1` to `run3`):

| | Right | Reply faults | First word, median | Requests |
|---|---|---|---|---|
| Before (`turned2`) | 248 of 261 | 20 in 20 tasks | 0.4 s | 111 |
| **New baseline** | **249 of 263** | **20 in 20 tasks** | 0.4 s (run 1) | 113 |

**What moved, and why:**

| Task | Before | Now | Why |
|---|---|---|---|
| O15 "Add to my Paper list note: …" | not in the bench | **wrong**: a to-do is saved after the yes | BROKEN 45, open: Gemma makes a to-do |
| O16 "Add to my Incubator note: …" | not in the bench | right: the refusal is said | the merge |
| R3 "Mark the thesis chapter as urgent and important." | the change line (miss) | "I can add a reminder for that." (miss) | M35, an offer |
| P11, Q11 (one-off instructions) | the rule line (right) | "Okay." (right) | M36 |

Nothing else changed: no outcome and no reply in the other 258 tasks.

**Two other runs are not counted.** They had 14 and 105 failed requests: the model server refused them for lack of memory
while another job of yours (`cellseg`) was running. I left that job alone and kept both runs in
`mini-runs/merge1-memory`. Runs 2 and 3 were made beside that job, so their first word is slower (0.6 s).

## 4. Claude's daily sets

`claude-daily/20261224-1405`, on `84865d2`, answered by `claude-opus-5-5`.

- **Requests:** 38 for the usual 96 tasks. O15 and O16 would have made it 40, so they ran on their own, with 2 more.
- **The 96 tasks:** 94 right (95 before), 5 reply faults, the same as before (K12, K15, K16, K17, K18: M20).
- **O15 and O16:** both right, no fault. The bench calls them `savedRight`, though the note was refused and nothing was
  saved.
- **K10 went from right to miss.** It is BROKEN 32, which varies. I ran it three times on each side (6 more requests):

| Code | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Old (`6097622`) | miss | miss | miss |
| New (`84865d2`) | miss | miss | right |

- **Replies this step changed:** Q11 is now "Okay.", and P11 keeps Claude's own "Understood, no briefing now."
- **In all:** 46 real requests, no run over 38.

## 5. Venice

Not run: it is yours to start. O15 and O16 are on its leg too.

## 6. Checks

- `npm test`: exit 0 on `b993553`, on `02e596a` and on the merge.
- `npm run test:all` on `84865d2`: three runs in a row, each exit 0 (14:50 to 17:33).
- No sleep of the Mac during the runs.
