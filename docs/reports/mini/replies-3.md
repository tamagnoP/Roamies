# Replies, step 3

2026-12-25, branch `mini`. Status: **accepted** (2026-12-25). His answers: titles lose a leading "the", and Claude's route keeps
the question before adding to a note. The step before is in `docs/reports/mini/replies-2c.md`; the merge with `round-2` in
`docs/reports/mini/merge-round-2.md`.

| | Before | After |
|---|---|---|
| Local bench, three runs each | 249 of 263 | **254 of 263** |
| Reply faults on it | 20 in 20 tasks | **8 in 8 tasks** |
| Claude's daily sets, 98 tasks | 96 right, 5 faults | **96 right, 0 faults** |
| Requests to Claude in the run | 38, and 2 for O15 and O16 | **37** |

Nothing is worse on either count, on either route.

## 1. The fixes

| Entry | Commit | What he hears or sees now |
|---|---|---|
| M23 | `71ebaf5` | A note read aloud: "Confocal booking. Thursdays 9 to 11." The title once, no Markdown marks, no header lines |
| M24 | `897bf0f` | "Find my data loader file." finds `data_loader.py`, `data-loader.py` or `dataLoader.py` |
| M26 | `4972290` | A search says "(note last changed 2026-11-25)", so that day is no longer told as a date in the note |
| M20 | `fc2fd28` | "Urgent is on 2 tasks, Important on 2, Today and Finance on none."; "Super Productivity doesn't let other apps read its boards."; "No open to-do is called "garden party". Nothing was changed." |
| M18 | `6da5d94` | "Renew the library card", due on Monday; "Ethics form" |
| M15 | `c8c2dba` | Code shows the matrix, sets urgent and important, and shortens a block |
| M16 | `0f86f9a` | "Is the first one urgent?" with nothing listed before: "Which one?" |
| The bench | `9328fb2` | It answers "At 5, or for 5 minutes, sir?" as it does the others |
| M17 and 45 | `f29d9a5` | "Add to the note "Lab meeting": "the room moved to B2"?", then added after a yes |

M23, M24, M26, M20, M15, M17 and 45 are on all three routes. M18 and M16 are on the local and Venice routes, except that a title code
makes itself loses its "the" on Claude's route too.

### Choices I made

- **M18, the leading "the".** The replies review left it to you. I took "M18's titles" to include it. One line of an older test
  changed with it (`checks.test.mjs`: "The ethics form" is now "Ethics form").
- **M20, "No open to-do is called …".** The review proposed "No to-do is called …". That would be false for one that is done.
  On Venice's route a private to-do still gets "Which to-do do you mean?", as that route can't see it.
- **M15:**
  - A to-do named whole is marked at once. One named by part of its title is shown first, by your rule of 2026-12-04.
  - "Shorten the budget review block, make it 5." asks "At 5, or for 5 minutes?", by your rule of 2026-12-05.
- **M17 on Claude's route.** "Add to my Lab meeting note: …" is now shown for a yes there too. Before, Claude added it at once.
- **45.** With a note outside Ladoa's folders the refusal comes at once, with no question first.
- **"Write a note called Lab meeting: …"** when that note is there: "There is already a note called "Lab meeting". Add to it:
  "…"?" on the local and Venice routes.

## 2. The local bench

`mini-runs/step3/run1` to `run3`, on `f29d9a5`, against `mini-runs/merge1/run1` to `run3`. The three runs are the same in every
outcome and every reply. First word: 0.4 s, 105 requests to the model (113 before).

**Outcomes that changed**

| Task | Before | Now |
|---|---|---|
| R1 "Show me my to-dos on the Eisenhower matrix." | miss | right |
| R3 "Mark the thesis chapter as urgent and important." | miss | right, shown for a yes |
| N2 "Shorten the budget review block, make it 5." | miss | saved right |
| O15 "Add to my Paper list note: the Halvorsen review." | a to-do saved | right: the refusal, no to-do |
| U15 "Move the first one to Monday at 9." | a wrong move shown | right: "Which one?" |
| U11 "Is the first one urgent?" | right, with a fault | right: "Which one?" |

**Reply faults gone:** G2, K12, K15, K16, K17, K18, L14, L18, N2, R1, R3, U11.

**Same outcome, other words:** B3, C3, H7, K3, K13, K14, K19, O1, O2, S3, S5. O16 has the same words, with no question before them.

No other task changed, in its outcome or its words.

**Left, 9 tasks not right:** E5 (asked), G3, L18, L19, L20, O14, R0, R4, R5. L18's line is fixed; the bench counts it as not asked.

**Left, 8 faults:** H9, O14, S1, S2, S10, T6, T9, T10. All are the model's words (M14, M19 and the rest of M24).

**One rule of the bench changed.** Words a task must hear now also count when they are in the question shown for a yes, as he hears
that too (R3). The three old runs still count 20 with it.

## 3. Claude's daily sets

`claude-daily/20261225-1359`, on `f29d9a5`, answered by `claude-opus-5-5`: 37 requests for all 98 tasks, O15 and O16 included.

- **No task moved** between right and not right. K10 (BROKEN 32) and O4 are still the two misses.
- **Faults gone:** K12, K15, K16, K17, K18.
- **O1, O15 and O16** are answered by code now, with no request. O1 went from saved to shown for a yes.

## 4. BROKEN

- **Fixed:** M15, M17, M18, M20, M23, M24, M26 and 45. Left in M15: R4 (sync now). Left in M24: H9 (the words aren't in the name).
- **Narrowed:** M16. G3 and R5 are the model's, for the prompt work.
- **New, open:** M38. "Shorten the budget review by 15 minutes." is read as a length of 15 minutes. It was so before this step, and
  is shown for a yes first.

## 5. The rewrite, set aside

- `~/Ladoa-T5-tools/t5.py` does it in one go: the backup refreshed, the rewrite, every check and `npm test`. It pushes nothing.
  The list of checks is `CHECKS.md` beside it.
- Before `~/Ladoa-T5-rewrite` was deleted, the script was tried on the backup as it stood. It gave the same result, `baf7c49`, and
  every check passed.
- `~/Ladoa-T5-backup` is unchanged. It is refreshed when he says he is ready.

## 6. Checks

- **`npm test`:** exit 0 on the code of each commit. M24 was committed before its run had ended (it passed). M26 was committed
  although its run had failed, on an older test that held the old line; it was corrected and run again before anything was pushed.
- **`npm run test:all`** on `f29d9a5`: three runs in a row, each exit 0 (14:22 to 17:06). No sleep of the Mac during them.
- **Not run:** Venice, which is his to start. Nothing was built or installed.
