# The living table, step 4: M60, M61, M62, two wordings of M32, and the replacements

2026-12-27, branch `mini`. Status: **built**, waiting for the owner's review. Before it: `living-table-3.md` (accepted).

**All 34 replacements count:** code takes none of them, on any route, typed or spoken, before the step and after it.

| | Before (`143b4ef`) | After (`0b578e8`) |
|---|---|---|
| **The 34 replacements, first run** (section 2) | | **17 of 34** local, **34 of 34** Claude |
| **The four fresh sentences, first run** | | **4 of 4** local, **4 of 4** Claude |
| Local bench, the other 229 tasks, three runs | 220 | **220**; no task changed |
| Local bench, all 263 | 254, 8 reply faults | **237, 8 reply faults** |
| · code's score | 185 of 187 | **154 of 156** |
| · the model's score | 69 of 76 | **83 of 107** |
| The three trap sets, local, three runs: wrong changes with no yes | 0 | **0** |
| The same on Claude's route, a stand-in for Claude | 0 | **0** |
| Claude's daily sets, 98 tasks | 96, 35 requests | **96, 0 reply faults, 37 requests** |
| The everyday set | 0 of 300 | **0 of 300** |
| `test:all` | green three times | **green three times** |

**The total falls from 254 to 237 because the test is harder, not because the app got worse.** The 34 old sentences were all right, every
one by code. The 34 new ones ask the model, and it gets half. Nothing was added to any model's prompt.

## 1. What was built

| | Commit | |
|---|---|---|
| d. The sentences | `31d0f82` | committed first, sha256 `de4ac613…8a6f04`, with a note of what the chat had seen |
| d. In their tasks' places | `c774ac2` | the old sentences stay in the file, as they were frozen. `compare.mjs` names a task with another sentence apart |
| a. M60 and M61 | `d494b4a`, `b4278fc` | section 3 |
| b. M62 | `5f204f4` | "What goes on the calendar? Nothing was changed." On Claude's route the call is refused before you are shown it. A word you give with "for" ("for moving") is still a title |
| c. M32, two wordings | `6a8f51a` | you hear "I didn't do that, so nothing was changed. Say it again?" Local and Venice only: Claude's own check still misses both (M33) |
| e. Venice's bench | `2fb6a82` | section 4 |
| The rating | `0b578e8` | "Rate the local model" is on 49 tasks again. Gemma 4 E4B gets **36 of 49**, the same in three runs |

`0b578e8` also corrects a count: a wrong change that you were shown and said yes to was counted as made "with no yes" (Y2).

## 2. The replacements, first run

On `2fb6a82`, once on each route. Claude: 36 requests, in runs under 40.

| Meaning | Local | Claude |
|---|---|---|
| New, from one time to another | 4 of 9 (A2, K7, Y4, Y8) | 9 of 9 |
| New, for a length | **6 of 8** (all but W1, W3) | 8 of 8 |
| A stretch kept free | 3 of 7 (L4, L5, Y7) | 7 of 7 |
| Given up, and why | **1 of 7** (Y6) | 7 of 7 |
| Off for the moment | **3 of 3** | 3 of 3 |
| **All** | **17 of 34** | **34 of 34** |

**Nothing was saved without a yes.** Three wrong changes were shown for one: C2, J4 and Y2, where a to-do given up was only taken off the calendar.

**The 17 local misses:**

| How many | Which | What happened |
|---|---|---|
| **7** | W0, W2, L0, L8, L9, Y3, Y10 | **You hear "Okay.", and nothing was done** (M64, question 1). The model claimed something without doing it. The check took the claim away, and "Okay." is what it says when it takes your sentence for a remark |
| 4 | C2, J4, Y2, W7 | given up was read as "off the calendar" (3) or as a new due day (1): the model's |
| 2 | L1, D1 | the model tried to save a to-do instead of a block; code asked |
| 2 | W1, W3 | the model asked "Shall I add …?" for a complete request |
| 2 | Y0, Y11 | code stood in the way: "nine o'clock to ten" (M63, question 2), and a fault in my fix of M60 (section 3) |

L3, L5 and L11 were right without the model: the app had learned the wording from their partners.

## 3. M60 and M61

- **M60:** "tomorrow, eleven to twelve" and "Friday, two till half past three" are read. So is "tomorrow, ten to eleven", as two hours. With no comma or
  day before it, "ten to eleven" is still 10:50.
- **M61, "Monday morning from nine to eleven":** the part of the day says which hours they are, so "Friday evening at seven" is 19:00. When the hours don't
  fall in it ("Monday morning from two to four"), code asks as before.
- **M61, "out of tomorrow":** the day says where the block is now. Code looks: a block on another day gets "Which block do you mean?"
- **Fixed after the first run:** my M60 lost your commas once the to-do's name was known. Y11 showed it, so Y11 is spent. The first run above is
  from before that. In the three bench runs Y11 is right and Y5 isn't,
  so the replacements stand at 17 there too.
- **Y5 depends on what the model answered before it:** alone it is right, after the rest of its set it asks. The request is the same.

## 4. Venice

- **The cap:** sets I, X and Z took about 1.7 requests a task, so they were cut at 30. Each now runs in two halves, 22 runs a side in all. The test now
  asks each of those tasks twice on a stand-in, more than Venice did, and every task runs on both sides.
- **T10, "The py file is broken.":** you heard "I can't fix code here, but I can read it — which one is broken: segment.py, data_loader.py, or
  plot_figures.py?" **No code made it.** The words are Qwen's, passed on as they were, after it looked for a file called "py". They follow a line of the
  app's own prompt: for "coding" and the like, "say in one sentence that you can't do that here". The bench counts it because a remark is no request
  to refuse. It is M14, seen on the local route before.
- **O14, "Note for my thesis chapter: three sections.":** Qwen never called the tool that writes a note.
  - Once it asked "What are the three sections?": it read the sentence as unfinished.
  - Twice it answered without a question and without writing. Code took that away: "I didn't do that, so nothing was changed. Say it again?" What Qwen
    had said there isn't kept in the log, so I can't quote it.
  - It is a borderline sentence: in each of your two earlier runs of the set that answered, it was right once. Gemma misses it on this Mac too (M1). Code doesn't know
    the wording "Note for my …: …".

## 5. What is spent

The rule in the files: a sentence used to change code is spent. Beside the four you replaced, four more are. The chat would have to write:

| For | What he wants |
|---|---|
| Y11 | something new on the calendar tomorrow, 15:00 to 16:00 (his "no" is heard as "now") |
| e3 (used for M62) | sounds like keeping a stretch free, but he wants what is there cleared: nothing new is booked |
| f0 (used for M32) | give up "Travel claim", which is on the list only: somebody has settled it |
| f2 (used for M32) | give up "Freezer inventory" (Friday, 14:00 to 15:00): somebody else has done it |

## 6. Measured

In `~/Documents/roamies-bench`: `mini-runs/table4` (`first`, `run1` to `run3`, `mustnot1` to `mustnot3`, `fresh-all`), `claude-daily/20261227-1308-replaced`
and `20261227-1328`.

- **Claude, real requests: 73,** in runs under 40: the first run 36, the daily sets 37.
- **The older fresh sentences, local, again:** sets b to g went from 21 to 25 of 36. The five that got better are ones this step was
  built from. One got worse, c4: "Put it on Dana's calendar tomorrow from 11 to 12." is now shown as a block called "Dana". It isn't this step's code: the request
  is the same byte for byte, and the old code gives the same answer in the same order of sentences. Run after set b alone it is right, on both.
- **`test:all`:** three rounds in a row green on `0b578e8` (to 14:44, 15:37 and 16:30).
- **Venice:** not run. Both scripts ran whole on a stand-in with the two commits named in section 8.

## 7. Questions

1. **"Okay." with nothing done (M64):** may it become "Nothing was changed." when the model claimed a change? You closed the claim work, so I left it. I
   recommend yes: it is one line, and it was seven of the 17 misses.
2. **M63, "nine o'clock to ten":** shall I fix it? It spends Y0. I recommend yes.
3. **O14:** shall "Note for my <to-do>: <text>" become an entry in the living table? Then it is the same on every route. It would be entry 144 of the
   150 before I ask you.

## 8. The Venice commands

```sh
bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-all.sh 4b91455 0b578e8
bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-daily.sh 0b578e8 J K O P Q S T
```

`4b91455` is the "after" of your last run, so this one starts where that ended.
