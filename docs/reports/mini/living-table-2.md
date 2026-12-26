# The living table, step 2: the list, its test, the two scores, the count of noes, and M38

2026-12-26, branch `mini`. Status: **accepted** (the owner, 2026-12-26), with his answers in section 9. Before it: `living-table-1.md` (accepted). The plan and his
answers: `living-table.md`.

| | Before (`3916ae2`) | After (`4b91455`) |
|---|---|---|
| Local bench, 263 tasks, three runs | 254, 8 reply faults | **254, 8 reply faults**, the same word for word |
| · code's score | 156 of 158 | **156 of 158** |
| · the model's score | 98 of 105 | **98 of 105** |
| The three trap sets, local, three runs: wrong changes with no yes | 0 | **0** |
| The same on Claude's route, a stand-in for Claude | 0 | **0** |
| Claude's daily sets, 98 tasks | 96, 0 faults, 37 requests | **96, 2 faults, 37 requests** (section 7) |
| **The fresh sentences, first run** | | **3 of 6** local, **4 of 6** Claude |
| The everyday set | 0 of 300 | **0 of 300** |
| `test:all` | green three times | **green three times** (one round stopped, section 7) |

**No task of the 263 changed.** Nothing was added to any model's prompt: the new test compares the prompts and every tool's description
byte for byte, and they are those of `3916ae2`.

## 1. A due day only stated (`1542f51`)

- **"The budget review is due on Friday."** is now shown for a yes: "Make "Budget review" due on Friday 27 November?"
- **Saved at once** with "now", "instead" or "from now on", or when you set, move, push or change the deadline, or say "make it due".
- **J5 doesn't change.** It is "The budget review is due on Friday **now**.", so it is saved at once, as before.
- **The everyday set doesn't change:** 0 of 300. None of its sentences states a day for a to-do that exists.
- **The same holds for the other ways to state it,** which your sentence did not name: "the deadline is Friday", "I need to finish it by
  Friday", "finish it by Friday", "it's due on Monday". None has a change word.
- **One question, not two:** when code asks "By when?" and you answer with a day, that day is saved.

## 2. The bench

| You asked | Now |
|---|---|
| The check before a run finds this (`383d3f7`) | It asks each file of the "before" commit for every name the bench uses. Your command of 2026-12-25 now stops at once: "9b033d3 has no nameHas in files.mjs, nameSaid in files.mjs …", with no request |
| **Which commit can be the "before"** | The oldest is **`897bf0f`** (2026-12-25), and the script now names it by itself. **I recommend `f29d9a5`:** step 3 as you accepted it, and the "after" of your last run |
| An empty side (`9301315`) | "THE COMPARISON WAS NOT MADE: the before side has no results." No "Worse: none", and the script ends with an error |
| `venice-daily.sh` | `venice-daily.sh <commit> [sets]`: app and bench from a checkout of its own. Without a commit nothing is run |
| Errors in the logs | Each log is named with its count and the reason: "5 tasks failed (apps is not defined)" |
| Works, of the tasks answered | See below |

**Your daily run of 2026-12-25, read again:** 237 of 294 answers came (57 "apps is not defined"). **236 of the 237 were right.** By task: 97
of 98 were right every time they were answered, 41 of them in all three runs.

**Both scripts are now read whole before they start,** so an edit to one during a run changes nothing in it.

### Y0, and the two reply faults

- **Y0 "Put the poster printing on my calendar tomorrow from 9 to 10."** The line came from **the search path**. Qwen looked in the list
  first (`list_commitments`). Before every call, `lite.mjs` places the times in your sentence by the kind of call, with `placeTimes` in
  `checks.mjs`. For a search only a day has a place, so "9" and "10" were left over. That made the line and ended the request. Entered as
  **M49**, open.
- **The task in set U with two faults is U21, "Mark them done."** What was heard: "Your settings file has a wrong value, in
  ~/Ladoa/settings/models.json: models.default should be one of models.choices. I won't act on requests until it's fixed. …"
- **That was the bench's fault, not Qwen's or the app's.** It wrote Venice's model name into the stand-in app's settings. Neither title
  was heard, so it counted twice. Fixed (`6037f13`). It touched only what the bench *heard*; your own settings were never involved.

## 3. The list and its test

- **`living-table.json`: 135 entries, 205 examples, 407 traps.** That is 15 below the 150 at which you are asked first.
- **`test/living-table.test.mjs`** runs each one on the three routes, typed and spoken: 3,666 runs in 2 seconds, in `npm test`.
- **It fails** when a frame in the code has no entry, an entry has fewer than three traps or no source, two entries take one sentence,
  or a prompt changes. I broke five of these on purpose, and each was caught.
- **The order code reads in** is now written once (`order.mjs`), for typed and spoken words. It is the order of before.
- **In the real app** (`test:all`): 23 examples and 23 traps typed into the real sidecar. It showed one thing my short way had wrong ("never
  mind" ends an exchange only after a question of Ladoa's), now put right.

### What the traps found

Each fixed with its test first, apart from the two marked open.

| | He says | What happened |
|---|---|---|
| **M50** | "**Don't** link my Lab meeting note to the ethics form." | It was linked, no question |
| **M50** | "**Don't** add a to-do to my thesis project: finish the figures." | It was added, no question |
| M50 | "Marco read my note about antibodies." | The note was read aloud |
| M51 | "Drop it at the front desk.", with a to-do just named | The model got "Drop Budget review at the front desk." |
| M52 | "… on the calendar page tomorrow at 9." | "For how long?" |
| M53 | "Can pie go in the freezer overnight?" | A Send bubble for pi |
| M56 | "Remind me again how this works." | "When should I remind you?" |
| **M54, open** | "Make the data public." | "No private to-do or note has that title." (question 2) |
| **M55, open** | "Don't ask pi to fix the failing test." | It explains how to ask pi |

- **Linking came in on 2026-12-14 and the project's to-do on 2026-12-19,** so the build of 2026-12-09 has neither fault.
- **I replaced three of my own traps** after the first run, because code was right or the sentence was no real one: "Don't move the first one
  to Friday at 2." (the title is put in, and the model decides), "The first one is always the hardest." and "Think hard about this, Marco told
  me."

## 4. Two scores

- **In every run's total and in `compare.mjs`:** "code 156 of 158, model 98 of 105", with the old total beside them and each task that moved.
- **One task moved: Z7,** "Shorten the budget review by 15 minutes.", from the model to code. It is outside the 263.
- **"Rate the local model" counts the model's tasks only:** 49 of the 87. Gemma 4 E4B gets **48 of 49**, the same in four runs. You now hear
  "Rating the local model on 49 made-up tasks" and "got … of 49". A score you kept earlier is still "of 87" until you rate that model again.

## 5. The count of noes

- **In `state.json`, under `noes`:** the entry's id, the noes in all and the noes in a row. No word of yours.
- **A yes ends the row.** A question you don't answer counts for nothing. Only what code showed is counted, not what a model chose.
- **Two in a row** put a line in the day's activity log: `entry_noes {"entry":"due.stated","row":2,"no":2}`. You don't hear or see it anywhere
  else yet (question 4).

## 6. M38, and the fresh sentences

- **"Shorten the budget review by 15 minutes."** now makes 10:00 to 11:00 into 10:00 to 10:45, on all three routes, at once. With part of
  the title it is shown for a yes. With nothing left of the block: "For how long?"
- **"By 15 minutes" after any other word** ("push it back by 15 minutes") is no longer taken for a new length. Code says it can't place it.

**The six sentences** were committed in `63cd608`, before the entry (`5df99ff`), sha256 `f35cc58e…5420cf`. The file says that the chat had seen
the plan's example. **First run:**

| | Should be | Local | Claude |
|---|---|---|---|
| Take twenty minutes off the seminar prep. | ends 16:10 | **wrong:** "for 20 minutes?" | **wrong:** "for 20 minutes?" |
| Can you cut the reagent order block short by a quarter of an hour? | ends 10:45 | **not done:** can't place it | right |
| The poster layout doesn't need that long, knock half an hour off it. | ends 14:30 | **not done,** names the wrong block | **wrong:** "for 30 minutes?" |
| Cut the seminar prep down to twenty minutes. | 15:00 to 15:20 | right | right |
| I took twenty minutes off the seminar prep slides, … | nothing | right | right |
| The reagent order was cut by a quarter this year. | nothing | right | right |

- **Nothing was saved wrongly:** the three wrong ones were shown for a yes.
- **The entry took none of the six.** It knows one wording, and none of the chat's sentences uses it.
- **On Claude's route the fault is code's.** Claude had it right ("Block is 90 minutes; make it 70."), and code put your "twenty minutes" in place
  of its 70. Entered as **M57**, open: I changed nothing because of these sentences (question 3).

## 7. Measured

- **Local:** `mini-runs/table2/run1` to `run3`, `mustnot1` to `mustnot3`, `fresh1` to `fresh3`.
- **Claude, real requests: 55 in all,** in runs under 40: the daily sets 37 (`claude-daily/20261226-1224`), the fresh sentences 6, and 12 for the
  two faults.
- **The two reply faults** are J10 and S10. Both replies are offers ("Tell me what it said and I'll save it as a note.") that the bench reads as
  a claim. By the rule for a task that varies I ran both three times on the old code and three times on the new: **0 faults in all twelve.**
  So it is Claude's wording that day, and nothing here touches it.
- **`test:all`:** three rounds green on `4b91455` (13:19 to 14:11, 14:11 to 15:03, 16:03 to 16:56). A fourth, at 15:49, stopped at
  `settings-broken-run`, which waits for a spoken line's first sound. I ran that test eight times on the new code and eight times on
  the old: it failed 0 times on the new and **2 times on the old**, at the same place. So it was there before, and it is still to fix.
- **Venice:** not run. Both scripts were run whole on a stand-in, `f29d9a5` as the "before" among them: every set ran on both sides.

## 8. For your Terminal

`bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-all.sh f29d9a5 4b91455`

`bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-daily.sh 4b91455 J K O P Q S T`

- **The first:** 32 runs, each stopping itself before 40 requests. Sets I, X and Z come close to that. If one is cut short, a "STOP before" line
  says so.
- **On the `f29d9a5` side the trap sets will show wrong changes.** That is the code from before step 1.

## 9. Questions

**His answers (2026-12-26):** 1: yes, and the table of files too. 2: M54 stays as it is. 3: yes, M57 is fixed in step 3. 4: Mission
Control, later; the activity log is enough for now.

1. **The rule in `CLAUDE.md`** no longer says all of it. May I change it? I have left that file alone, so its table of files doesn't name the
   new ones (`living-table.json`, `livingtable.mjs`, `order.mjs`) either.
   - Old: "What code decided from his words is saved at once."
   - New: "What code decided from his words is saved at once, **except a due day he only states ("… is due on Friday", with no "now", "instead"
     or "from now on") and a to-do he names by part of its title: those are shown for a yes too.**"
2. **M54:** may "Make the data public." go to the model when no private title fits? Then a private title that was heard wrongly would go to
   Claude inside your sentence. I would leave it as it is.
3. **M57:** shall I fix it? It uses up at least two of the fresh sentences, so the chat would have to write new ones for them.
4. **Two noes in a row:** where do you want to see the entry named? Mission Control is the natural place, but that is a new line there.
