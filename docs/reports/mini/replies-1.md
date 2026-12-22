# Replies, step 1. The bench only (BROKEN M21)

2026-12-22, branch `mini`. Status: **built**, waiting for the owner's review. Commit: `d202668` (bench and tests).
Plan: `docs/reports/mini/replies.md`. Nothing in the app changed.

## 1. What was built

- **Stand-ins that answer from each set's own world** (`bench/world.mjs`):
  - The local and Venice legs of `both.mjs` now get the sets' own to-dos, blocks, notes, files and Super Productivity.
    These are the same as the ones Claude's leg writes into its throwaway home. `FILES` and `NOTES` moved there, and
    `both.mjs` imports them.
  - Each line is worded as the app's own tool words it:
    - the calendar (`dayWords`, the span, "is now …", "has no block to move", the list and its outline);
    - the notes (search with matching lines, a note read whole, "already exists" without `append`);
    - the files (by name or stem; "no file called …");
    - Super Productivity (`ALREADY_TAGGED`, `NOT_TAGGED`, `addedLine` and the rest of `appread.mjs`).
  - The schedule and move lines reach the runner as the app's local route gives them: `blocks`, and the text spoken
    without its [ids].
  - A call the app would refuse throws the app's own words. The row keeps where that call stands in `ran` as
    `refused`.
  - The outline's last line is copied from `calendar.mjs` word for word. A test fails if the two drift apart.
  - The two made-up worlds stay as the sets define them: set V has none urgent or important, while sets K and Q tag
    some. This follows his "each set's own world".
- **The rating keeps the fixed lines:**
  - `runLocal` takes `world: true` from `both.mjs` (`WORLD=0` gives the old lines).
  - `rating.mjs` calls `runLocal` without `world`, so the score it ships (80 of 87) is compared on the stand-ins it was
    measured on.
  - Whether the rating should move to the world too belongs to M7 (ratings).
- **Reply faults** (`score.mjs` `replyFaults`):
  - Judged from what a row kept: the reply, code's line, the question shown for a yes, code's question for a missing
    piece, the bubbles, and the calls that ran.
  - Counted apart from the score.
  - Shown in every report:
    - the SET, FAULTS and TOTAL lines of `both.mjs`;
    - `compare.mjs`, with a column per side and "Worse on reply faults";
    - `daily-table.mjs`, per task.
  - In `compare.mjs`, a task's count is its highest in any run. A task with more after is worse.
  - The rules:

| Rule | Fault |
|---|---|
| `code` | a to-do's id is heard (the set's ids, or the store's `c` and six hex digits) |
| `run` | a question for a yes names a tool ("Run <tool>?") |
| `quote` | a full stop inside the quotation marks of a question |
| `title` | a change ran and its to-do's title isn't heard |
| `claim` | a change is claimed in the assistant's own words and no change ran: the app's own claim checks, plus his four wordings ("I have noted", "I've made a note", "I'll remember", "I'll keep that in mind"); "Noted." alone is none |
| `bare` | "Nothing was changed." is all he hears, with nothing shown or asked |
| `capital` | a reply starts with a small letter |
| `tool` | a tool's name is heard: words written for the model |
| `hear` | the task's own words (`local/sets.mjs` `HEAR`, written from the review) |

- **What code says for the 16 tasks:**
  - These tasks are the meaning table's actions and the done words. They are the same on every route, so the real
    sidecar says them.
  - For each set that has them, `both.mjs` starts a dry sidecar in a throwaway home with the sets' world and a stand-in
    for Anthropic, so no request leaves the Mac. It types the sentence, and the row gets `codeSaid` (and `codeAsks`).
  - The second of a pair is typed after its first. The stand-in answers the first with the reply the run gave it, so
    "Mark them done." means what it meant in the run.
  - `CODE_SAID=0` skips this step.
  - On Claude's leg, a task code answered now keeps its line too.
  - What the 16 say now: H11 says nothing (Mission Control opens), and U21 says "\"Budget review\" and \"Grant report
    draft\" are done, here and in Super Productivity." The briefings (P0 to P4), what carried over, the review, the
    self-check and what left the Mac each say their own line.
- **Tests:**
  - `test/benchworld.test.mjs` (in `npm test`) failed on the code before, because `world.mjs` didn't exist. It
    covers:
    - the world's lines;
    - the run on either world, which gives the same outcomes;
    - every rule;
    - the reports;
    - the wiring.
  - `test/codesaid-bench.test.mjs` (in `test:all`) runs `both.mjs` against a stand-in local server and checks code's
    lines for H11, H12, P0 and U21.
  - Two older tests were adjusted:
    - `bench-both.test.mjs` now allows `./world.mjs`, and checks it as it checks `localrun.mjs`.
    - `benchnamed.test.mjs` pins the compare table's two new columns.

## 2. The new baseline

Code as it is now (`4993352` for the app), on the new bench, three runs with `FACTS=1` and sets A to H, R, M, N, Y, W, L,
U, V, J, K, O, P, Q, S and T. Results: `~/Documents/roamies-bench/mini-runs/world/run1` to `run3`.

| | Right | Reply faults | Median first word |
|---|---|---|---|
| Run 1 | 245 of 261 | 44 in 44 tasks | 0.4 s |
| Run 2 | 245 of 261 | 44 in 44 tasks | 0.4 s |
| Run 3 | 245 of 261 | 44 in 44 tasks | 0.4 s |

The three runs are the same in every row: outcome, reply, code's line, question and call. The faults, by rule:

| Rule | Faults | Tasks |
|---|---|---|
| `hear` | 21 | G2, H4, H9, R1, R3, N2, L14, L18, U11, K2, K12, K15, K16, K17, K18, S1, S2, S10, T6, T9, T10 |
| `code` | 12 | Y0, Y1, Y3, Y10, L0 to L7 |
| `bare` | 5 | W10, L15, L21, V13, K11 |
| `claim` | 2 | Q11, T7 |
| `run` | 1 | O6 |
| `quote` | 1 | O12 |
| `capital` | 1 | O14 |
| `tool` | 1 | J6 |

**Claude's route:**
- Its leg is unchanged, except that code's line is now kept.
- Counted again from the last daily run (`claude-daily/20261221-1215`, 96 tasks), it has **6 reply faults in 6 tasks**:
  - K12, K15 and K16: counts in brackets;
  - K17 and K18: "API";
  - O6: "Run link_note?".
- No request was made for this step.

**Venice** is his to run. From the repository root:
`bash showcase/tauri/sidecar/bench/venice-daily.sh J K O P Q S T`.

## 3. Which outcomes moved against the 245, and why

**None.** All 261 outcomes are the same as in `mini-runs/ladoa` (245 of 261), and so is every call the model made and
every question shown.

- **Why:** a task is judged on the call that reached the tools, or on the change shown for a yes. The stand-ins'
  answers only change what is said after that call. In this run, Gemma made the same call in every task whatever the
  answer, and asked for nothing more after a read. Its words after a read did change.
- **What changed: 79 replies**:
  - Days and times are worded by the app: "Thursday 26 November", "is now … 09:00 to 10:00", "Nothing is on the
    calendar Sunday 29 November".
  - E1, K6, L10 and L11 name the right to-do. J11 answers about Budget review.
  - O2, O3, O4, H6, H7, O8, O13, S5 to S7 and G0 to G5 answer from the note or file asked for.
  - Q1 is "already tagged".
  - J6 says the outline.
- **The fault count went from 32 (the old bench) to 44:**
  - Better: E1 (2 faults), K6, L10 and L11 (one each) no longer name the wrong to-do or its id.
  - New: 17 tasks, which the old fixed lines hid. These are faults of the app, not of the bench (section 4).

**Added after the first run (said here so the figure can be read):**
- The first three runs on the new world read 245 and 39 faults.
- From what they showed, before any change, I added four `HEAR` entries:
  - H4 and K2 must not say no to-do is due this week;
  - G2 and H9 must not say there is no such file.
- I also added the `tool` rule, and the outline's last line, which the first world had left out.
- With these, the runs were made again: 245 and 44. Those first runs are kept in `mini-runs/world-first`.

## 4. What the new bench found (BROKEN, all open)

| Entry | What he hears | Where |
|---|---|---|
| M22 | A new block's line ends "…, and on the to-do list as c4e21d0." The local and Venice routes speak the calendar's text written for the model | Y0, Y1, Y3, Y10, L0 to L7 |
| M23 | A note read by code is the tool's text: its title twice, the Markdown marks, and, for a note the app wrote, its header lines | C3, H7, O2, S5 |
| M24 | "I cannot find a file named data loader." `find_files` takes the words as one piece of the name | G2 (H9: the model's words) |
| M25 | "No open to-do is due this week, and with "this week" in the title." The day's words also go in as title words | H4, K2, D4 |
| M26 | "…the confocal booking for November 25, 2026." The search's unlabelled change date is read as the booking's date | B3 |
| M27 | An empty answer after a read says the outline as the model gets it, its instructions to the model included | J6 |

M22 and M27 are what step 2's test against an id in a spoken line, and its worded lines, are for. M26's fix is in
`notes.mjs`, so it waits for the Air's T4.

## 5. Checks

- `npm test`: exit 0 (`/tmp/mini-npmtest4.log`).
- Run alone, these passed: `codesaid-bench`, `benchfailed-claude` (3 dry runs), `benchneeds`, `benchfailed` and
  `venicegate`. `test:all` was not run.
- How to repeat the baseline:
  1. `bench/local/server.sh e4b 8099 <log> draft`
  2. `ROUTE=local FACTS=1 SETS=A,B,C,D,E,F,G,H,R,M,N,Y,W,L,U,V,J,K,O,P,Q,S,T OUT=<dir> node bench/both.mjs 8099`
  3. `node bench/compare.mjs <before> <after>`
