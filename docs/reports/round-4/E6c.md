# E6c. What is still open in docs/BROKEN.md

Round 4, step E6c. Six entries, fixed in the order his step gives: **27**, **20**, **31**, **34**, **3**, **4**.
Tests first, every fix by code so all three routes behave the same.

## 1. What was fixed

| # | What he gets now | Where |
|---|---|---|
| **27** | pi asked for on the local or Venice route: *"pi writes and runs code for you, and it works on Claude's route only, not with the local model. Say "use Claude" and ask again. Nothing was sent."* Every wording of the ask is found by code ("ask pi…", "can pi…", "hand this to pi", "what is pi doing?", "pi, fix…"). | `route.mjs` `PI_ELSEWHERE`, `PI_ASK` |
| **20** | Choosing an online model stops the local model's process at once, instead of leaving it until `local.start.sleepAfterMinutes`; the next request that needs it starts it again. Private mode, the local model chosen, or no network with `local.whenOffline` on are the only three things that keep it running. The line for "keep this private" now ends with what the wake costs: *"It is asleep, so the first answer takes about 9 seconds."* | `route.mjs` `localNeeded`, `privateOnLine`; `sidekick.mjs` `localProcess`, `wakeCost`; `modelserver.mjs` `wakeSeconds` |
| **31** | "Put it on the list." with nothing mentioned is answered *"What goes on the list?"* and nothing is saved. A to-do whose words name something ("Put the ethics form on my list.") still goes on by code alone. | `checks.mjs` `todoByCode`, `NOTHING_NAMED` |
| **34** | "She read me the note on the door." reads nothing: someone else did the reading. | `readsask.mjs` `notARead`; `checks.mjs` `noteAsked` |
| **3** | "Is there a note of sarcasm in that?" reads nothing: a note of something is a tone. | the same |
| **4** | "Any notes for the cleaner?" reads nothing: notes left for a person are not his vault. | the same |

The three note rules are one function, `notARead`, used by the read gate (Claude's route), by the lite runner
whether the gate is on or not (the local and Venice routes) and by `noteAsked`, so no route reads for those
sentences. "Search my notes for the seminar room.", "Do I have a note on the freezer alarm?" and the rest of his own
wordings are untouched and still read.

## 2. What was measured

Set **S** (12 tasks: the six entries above and the six partners that must still work), frozen by hash before any
run; `docs/DAILY-JOBS.md` rows 1.12, 3.14, 5.7 and 5.8.

| Route | Set S | Runs |
|---|---|---|
| Local (Gemma 4 E4B) | **12 of 12** | 3 of 3 |
| Claude (Opus 5.5, real) | **12 of 12** | 3 of 3 (8 requests a run) |
| Venice | his own run: `bash showcase/tauri/sidecar/bench/venice-daily.sh S` | — |

Nothing worse, local model, every set before and after (`bench/compare.mjs`):

| | Before | After |
|---|---|---|
| The 21 sets as they were | 222 right | **222 right** |
| Set S (new) | — | **12 of 12** |
| Tasks that changed | — | **none** |

Claude's route, the sets this step could touch, on Opus 5.5: J **10 of 12** (unchanged), K **21 of 21** (K10 went
from miss to right), O **14 of 15** (unchanged, the miss is entry 14). Nothing worse.

`npm run test:all` green three times in a row.

Bench outputs: `~/Documents/roamies-reports/e6c-local/`, `~/Documents/roamies-reports/e6c-claude/`.

## 3. Tests, written first

`test/e6c.test.mjs`, written before the code: the three note frames and the wordings that must still read; the
question for "Put it on the list." and the to-dos that must still be saved; every wording of an ask for pi, the two
lines, and the sentences that only look like pi ("What is the value of pi?"); `localNeeded` in all six states; the
private line with and without a wake; and the server itself — stopped with `why: 'online'`, started again on the
next need, with the wake kept for the line.

## 4. Two things found while measuring, and said plainly

- **A line about pi in the local prompt cost two tasks.** The first build added one sentence to `liteSystem` telling
  the model pi needs Claude. The local bench then lost J6 and K2 ("Show me my to-dos.", "What is on this week?"), which
  turned into questions back. The sentence was taken out again: code refuses before the model, so the model never
  sees a request for pi. With the prompt exactly as it was, the bench is unchanged task for task. The prompt is in
  the report because changing it was a mistake worth recording, not a result.
- **The bench was scoring two things the app does rightly as wrong.** A read the gate refused still counted as a
  read on Claude's route (`bench/both.mjs` now drops calls the `read_gate` line refused, as `veniceGate` did for
  entry 30), and set S's checks for a code-decided note read and for pi's own confirmation bubble were corrected to
  match what the app does. The sentences of set S were not changed; its hash is checked in `test/bench-both.test.mjs`.
- **Order.** Tests were written before the code, and set S before any run — but set S was written after the code,
  not before it, which is the order E6b used. The sentences were never changed after a run.

## 5. What stays open

Entries **1**, **2** (the gate reads "document" and "folder" as naming a file), **14**, **32** and **33** (the
model's own). They are named to him in E7 with the reason, as his step says.
