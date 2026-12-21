# The Mac mini's fixes merged into `round-2` (before T3)

Round 5, 2026-12-20. `origin/mini` (`62fba23`) merged into `round-2` (`501f555`) as `8663c00`. No rename, and no code
changed beyond what the merge brings. The chat reviews the merge before T3 starts.

## 1. What came in

16 commits from the mini (2 of them merges of `round-2` into `mini`), 31 files, +2366 −139:

- **The mic closing after an early end** (`bfcc7e7`, BROKEN M2): `voice/main.swift`. A take that ends before its
  0.3 s tail closes the mic and brings the sound back; `--test-take`.
- **The thinking filter** (`76c12ee`, `b9d14d5`):
  - `think.mjs`, with `test/think.test.mjs`;
  - wired into three places: `agentstream.mjs`, `lite.mjs` and `localroute.mjs`, with `sidekick.mjs` and `pi.mjs` too;
  - BROKEN M6 and M7 recorded, not fixed.
- **A runnable name is never an app name** (`8abbf14`): `safety.mjs`, with cases in `test/safety.test.mjs`.
- **Questions first come, first served** (`4296d74`, BROKEN M8 fixed):
  - `answers.mjs`, `host.js`, `send-card.js` and `flow.mjs`;
  - tested in `test/twoasks.test.mjs` and `test/voiceyes.test.mjs`;
  - BROKEN M9 and M10 recorded, not fixed.
- **The mini's documents:** `docs/MINI-1.md`, and under `docs/reports/mini/` the set-up, M1 and M2 reports and the
  hash lists.

## 2. The conflicts

Three conflicts, all in lists, as expected. Both sides were kept in each:

| File | Kept |
|---|---|
| `LESSONS.md` | Both new lessons, one after the other: the one on commit addresses (round 5, T2) and the one about the helper probed on the Mac mini |
| `docs/BROKEN.md` | 39 to 42 from `round-2`, then M1 to M10 from the mini |
| `sidecar/package.json`, the `test` list | 139 tests on each side; 141 after the merge, each once. `no-updater` and `abouttext` (from `round-2`) and `think` and `twoasks` (from the mini) are all in it. `test:all` runs `npm test` first, so it runs all four too |

- **Conflict markers:** a search of the whole tree before the commit found none.
- **`CLAUDE.md`:** word for word as before the merge. Its SHA-256 is the same before and after, and
  `git diff 501f555 8663c00 -- CLAUDE.md` is empty.

## 3. Checks after the merge

| Check | Result |
|---|---|
| `npm test` | exit 0 (3 min 32 s) |
| `./build.sh dev` | exit 0 |
| The voice helper's self-tests | All exit 0, no FAIL: `--test-gain` 6, `--test-window` 18, `--test-take` 6, `--test-snap` 10, `--test-clicks` 9, `--test-alternatives` 7. The hands helper's `--self-test` too |
| `cargo test --offline` | 37 passed, 0 failed |
| `npm run test:all`, run 1 | exit 0 (2808 s) |
| `npm run test:all`, run 2 | exit 0 (2804 s) |
| `npm run test:all`, run 3 | **exit 1** (2372 s), in `test/lookup-run.test.mjs` line 173. It is a race in the test, and it was there before the merge. See 3.1 |
| Local bench, whole, against E7's run 1 (246 of 261), task by task (`bench/compare.mjs`) | **246 of 261.** Tasks that changed: none. Worse: none. 111 requests on each side. First word, median: 0.7 s before, 0.6 s after |
| Claude's daily sets, once (J and K one task a run; O, P, Q, S and T one set a run; Opus 5.5, the claude program 2.1.318), against E7's three runs | **94 of 96**, the same two misses as E7: K10 (BROKEN 32; it was also a miss in 2 of E7's 3 runs) and O4 (BROKEN 14). 38 runs, 38 requests, at most 13 in a run (cap 40) |

**Claude's daily sets:**

- Two tasks changed outcome without changing score: T4 ("Ask pi to do that.") and T10 ("The py file is broken."),
  from `right` to `askedRight`. Both count as right.
- T10 changed the same way on the mini (its M2 report).
- The bench's transcripts were deleted afterwards.

### 3.1 The failure in `test:all`'s third run: BROKEN 43

- **What the test does.** `lookup-run.test.mjs` starts a new conversation and reads its saved file at once.
  `sessionFile()` takes the newest file whose name has the finished form `<date>-<time>-<6 hex>.json`.
- **What went wrong.** The conversation is saved atomically, as a `.tmp` file that is then renamed. When the test
  reads the folder before the rename, it sees only the old conversation's finished file. It takes that file, and its
  core set is the old one.
- **Seen with a listing added in a throwaway copy:** in the one failing run of 40, the folder held
  `…140500-….json` and `…140502-….json.<pid>.<hex>.tmp`.
- **Before the merge too.** The test alone, run in a separate worktree:

  | Commit | Failed |
  |---|---|
  | `501f555` (before the merge) | 1 of 60 |
  | `8663c00` (after the merge) | 4 of 50 in the same check, and 1 of 40 with the listing |

  The merge doesn't touch the test, `store.mjs` or how a conversation is saved.
- **Not fixed:** this step is the merge only. It is entered as BROKEN 43, for his word. A fix would make the test
  wait for the saved file.
- **Not re-run:** `test:all` was not run a fourth time.

## 4. Kept, outside the repository

`~/Documents/roamies-reports/mini-merge/`:

- `testall1.log` to `testall3.log`, and `testall.txt`;
- `local/` (the bench's run and the server's log);
- `claude-daily/` (38 runs, with `progress.txt`).

## 5. Entered in `docs/BROKEN.md`, not fixed

- **43:** `test/lookup-run.test.mjs` reads the new conversation's file before it is saved (3.1).

## 6. Pushed

`round-2` with the merge. GitHub did not refuse the push.
