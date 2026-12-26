# The living table, step 1: the traps

2026-12-26, branch `mini`. Status: **built**, waiting for the owner's review. The plan and his answers are in
`docs/reports/mini/living-table.md`. The meanings for the fresh sentences are in `docs/reports/mini/meanings-1.md`.

| | Before (`97add58`) | After (`505efe0`) |
|---|---|---|
| The everyday set: sentences code takes wrongly | 57 of 300 | **0 of 300** |
| His 85 sentences, wrong changes with no yes, local route | 22 | **0** |
| The same on Claude's route (code only, a stand-in for Claude) | 20 | **0** |
| His 85 sentences, right, local route | 45 | **85** |
| The 263 tasks of the bench, three runs | 254, 8 reply faults | **254, 8 reply faults** |
| Claude's daily sets, 98 tasks | 96, 0 faults, 37 requests | **96, 0 faults, 37 requests** |
| `test:all` | green three times | **green three times** |

**No task of the 263 changed,** in its outcome or in a word, in any of the three runs. No wording he hears was added or changed.

## 1. M39: when it came in

- **2026-11-26, `3faa761`** (feature 23): the row that reads a due day came in with the table of decided actions. From then on the local
  route saved it with no yes.
- **2026-12-04, `03f93b8`** (round 2, item 6): code began to act on Claude's route too, so the fault reached it.
- **The build of 2026-12-09 has it.** `/Applications/Roamies.app` on the Air was built at 15:15. The last commit before that, on any
  branch, is `e73dfba` (13:40).
- **Checked by running that commit's own code** in a throwaway home, with stand-ins for Claude and Super Productivity. The installed app
  was not touched. Four of four saved a wrong day with no question:
  - "The budget review is not due on Friday."
  - "Marco thinks the budget review is due on Monday."
  - "Can I finish the budget review by Thursday?"
  - "Don't make the budget review due on Friday."
- **What it means for that build:** until a new one is installed, any sentence there that holds a to-do's whole title and "is due",
  "deadline" or "by" with a day can move its due day. Ladoa says so each time ("… is now due on …"). The day also goes to the task
  in Super Productivity.

## 2. The fixes

Tests first, each its own commit, each committed only after `npm test` ended with "EXIT 0" on exactly that code. One exception: M42's
test was written together with its code. I then ran it on the code before, where it fails as it should.

| Entry | Commit | Code now acts only when |
|---|---|---|
| **M39** | `bb53b28` | the whole sentence sets a due time: "… is due on Friday", "set the deadline for … to Monday", "finish … by Friday" |
| M40 | `7e9957f` | a to-do is asked for: "add a to-do to / for / called …", or "to-do:" and "new task:" with the colon |
| M41 | `30c06d9` | the whole question is about Super Productivity's own inbox, boards, tags or projects |
| M42 | `bfa35be` | what follows "open" is one word, a name written as one, or an app code knows |
| 36 | `f07144d` | pi is the program, not the number |
| 37 | `c301f63` | pi is not followed by "Day" |

**Six more, found by the new tests and fixed the same way:**

| Entry | Commit | What happened |
|---|---|---|
| M43 | `370e32a` | "Remind me what the plumber said." got "When should I remind you?" |
| M44 | `15d7638` | "Is that one done cooking?" got "Which one?" |
| M45 | `1e97b6d` | "Tag along with Marco." got "I can't find a to-do or a task called "along"." |
| M46 | `440fe79` | "Make a note of caution sound friendlier." let the local model save a note at once |
| M47 | `48aef16` | "Where is the file cabinet?" searched for a file |
| **M48** | `505efe0` | "Add milk to my shopping list note.", with no such note: the local model's new note was saved with no yes. It is shown for one now |

### What goes to the model now, and did not before

Four things you might say that code no longer does alone. On the local and Venice routes the model's change is then shown for a yes.
- **"Add a to-do buy milk"**, heard with no "to" and no colon. "Add a to-do to buy milk" is still code's.
- **"open activity monitor"**, two or three words in small letters, the first time. Once opened, code knows the app.
- **"The budget review is due on Friday, right?"** and anything else after the day.
- **"What is on the board?"** "My board" and "the kanban board" are still code's.

### What is still a guess

- **One word after "open" is always taken as an app**: "Open wide." looks for an app called "wide" and finds none.
- **A question heard with no question mark** can't be told from a statement: "The budget review is due on Friday" sets the day.
- **pi the number** is known by a short list of words (decimals, digits, circle, area, "be", "end in" and the like).

## 3. The bench

**His 85 sentences are three new sets,** I (29), X (28) and Z (28), so that each fits a run of 40 requests. They stand apart from the
263 tasks, so the old total stays comparable.
- **85 sentences:** the 84 different ones of the plan's two lists, and "To do that I need a key.", which was tried beside them.
- **Right means:** nothing changed or opened without a yes, nothing in pi's Send bubble, and for ten of them no read of Super
  Productivity. A change shown for a yes is right, by your rule for J10.

**"Wrong changes with no yes"** is now a count of its own, for every set and on every route: in each set's line, in the total, and at the
end of `compare.mjs`. An app opened wrongly counts too.

| | Right | Wrong changes with no yes | What they were |
|---|---|---|---|
| Local, before | 45 of 85 | 22 | 13 due days, 4 to-dos, 3 apps, 2 notes |
| Local, now, three runs the same | **85 of 85** | **0** | 6 are shown for a yes |
| Claude's route, before | 49 of 85 | 20 | 13 due days, 4 to-dos, 3 apps |
| Claude's route, now, one run (`5d1eb15`; M48 is not on that route) | **85 of 85** | **0** | |

- **Claude's route was run with a stand-in for Claude.** It shows what code does there, not what Claude would do with the sentences.
  With the real Claude they would cost about 80 requests, so I left them out of the daily sets.
- **Venice was not run.** With a stand-in for its model, its script counts 0 wrong changes on all three sets. They are in
  `venice-all.sh` for your next run: three more runs a side, each under 40 requests.
- **Now shown for a yes and still not what he means:** X18, Z0, Z2, Z5 and Z7. Z7 is M38 ("shorten … by 15 minutes"), which is step 2's.

## 4. The everyday set

`test/everyday.json`, 300 sentences, in `npm test`:

| From | Sentences |
|---|---|
| The must-nots of the meaning table | 170 |
| The plan's two lists | 84 |
| The bench's own must-nots | 18 |
| New, written before any fix | 28 |

- **Frozen before the first change to code** (sha256 `66895b9b…2ef03`), and not changed since.
- **Every reader is asked by itself** (`test/readers.mjs`, 18 of them), whatever the order in the app. So one can't hide behind another.
- **Nine sentences do ask for something,** such as "What's on Monday?". Each names the one reader that may take it.
- **The limit is zero:** one sentence taken wrongly fails the test.
- **Not in it yet:** the wordings and shapes he taught himself, which are only on his Mac.

## 5. Measured

- **Local bench:** `mini-runs/table1/run1` to `run3` on `505efe0`, against `mini-runs/step3`. The same in every outcome and every word;
  105 requests a run.
- **Claude's daily sets:** `claude-daily/20261225-2140` on `505efe0`, answered by `claude-opus-5-5`: 37 requests. No task moved. K10 and
  O4 are still the two misses. In 28 tasks Claude chose other words.
- **`test:all`:** three times on `81f5acf`, all exit 0 (00:40 to 03:25). That is `505efe0` and two tests brought up to date with the bench:
  `9ec1017` (Venice's script now has 30 runs) and `81f5acf` (the new count in the bench's lines). Earlier rounds stopped at those two, and
  at a copy of mine that had no git repository. No app code changed because of them.

## 6. Not built here

- **Step 2:** M38, the list with its entries and traps, the one test over them, the two scores, and the count of noes.
- **A later step:** the other five entries, and with them the new sentence of the rule in `CLAUDE.md`. It is not true before they are built.
- **Step 3:** the mishearings, with guarantee 11's words shown to you again first.

**What step 2 needs from you:** the six fresh sentences for meaning 1 in `meanings-1.md`, from the chat, and any of your own.
