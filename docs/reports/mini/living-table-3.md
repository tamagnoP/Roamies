# The living table, step 3: M57, three wordings, the flaky test, offers, and the plan's five entries

2026-12-26, branch `mini`. Status: **accepted** (2026-12-27): yes to all three questions in section 8; what came
of them is in `living-table-4.md`. Before it: `living-table-2.md` (accepted). The plan and his
answers: `living-table.md`.

| | Before (`4b91455`) | After (`143b4ef`) |
|---|---|---|
| Local bench, 263 tasks, three runs | 254, 8 reply faults | **254, 8 reply faults**; no task changed |
| · code's score | 156 of 158 | **185 of 187** |
| · the model's score | 98 of 105 | **69 of 76** |
| The three trap sets, local, three runs: wrong changes with no yes | 0 | **0** |
| The same on Claude's route, a stand-in for Claude | 0 | **0** |
| Claude's daily sets, 98 tasks | 96, 37 requests | **96, 0 reply faults, 35 requests** (section 6) |
| **The fresh sentences, first run** | | **21 of 36** local, **36 of 36** Claude |
| The everyday set | 0 of 300 | **0 of 300** |
| `test:all` | green three times | **green three times** |

Nothing was added to any model's prompt; the test compares them byte for byte.

## 1. What was built

| | Commit | |
|---|---|---|
| Rule and table of files | `3089c29` | as you said yes to; the table names the living table's three files. 54 older files have no row either, which I left |
| Fresh sentences | `fdb7341` | committed before b and d, sha256 `7fd4a2cc…dd7d7f`, with a note of what the chat had seen |
| a. M57 | `8ce1d95` | section 2 |
| b. Three wordings | `b42b458` | "take … off", "cut … short by", "knock … off", 4 traps each. The chat's three sentences are their examples |
| c. The flaky test | `67666c4`, `634ae23` | section 3 |
| c. Offers | `8c06652`, `74bd889`, `143b4ef` | section 4 |
| d. The five entries | `145424f` | section 5, with the changed rule in `CLAUDE.md` |

**8 new entries, under the limit of ten.** The list now has 143 entries, 223 examples and 444 traps. You are asked first at 150.

## 2. M57

- **For a block that is there,** the length Claude worked out is what you are shown. Code still sets the day and the start you said.
- **On every route,** a length said with "off", "shorter", "longer", "later", "by" or "back" is never taken for the new length. For its own four
  wordings code works out what is left. For any other the local model's answer is now "I couldn't place …", where it offered a wrong length.
- **For a new block, the length you say is still code's:** "an hour" stays an hour, whatever Claude writes. There is nothing to work out there,
  and it is how you had it (question 1).

## 3. The flaky test

- **Why it failed:** a line is on the page at once, but is said only when the one before has ended. The test looked before the line had begun,
  went on, and its next request cut the line off.
- **Now** it waits until a line has been played out. With the Mac kept busy, the old test failed 1 time in 8. The new one passed 20 of 20, and 10
  of 10 with the Mac at rest.
- **Waiting longer, it found a fault in the app (M58, fixed):** with a settings file that can't be used for a minute or more, one timer sent an error
  to the app's last net. Nothing was heard, and the app went on.

## 4. Offers

- **An offer is no claim,** in the app's check on every route, in the bench and in the corpus: "Tell me what it said and I'll save it as a note.",
  "I can save it as a to-do or set a reminder.", "Pick a day and I'll …", "I'll … once you tell me".
- **What stands beside an offer is still checked:** "I've booked it, tell me if the time is wrong and I'll move it." is a claim. So is "Give me a
  moment and I'll book it."
- **Read again with the new check,** 17,755 saved replies differ in five: J10, S10, T7, one fresh sentence and one older reply. All five are offers.

## 5. The five entries

- **A new block and "drop …, <why>" are always shown for a yes,** also with the whole title. The rule in `CLAUDE.md` now has all four exceptions.
- **When in doubt it is the model's:** a title near one on your list, a missing hour, "drop" with no reason, or a reason that says when, or that
  it is done.
- **29 tasks moved, not 30.** L18 ("the garden party", which is on no list) stays the model's: Claude may know which to-do is meant by another name,
  and code would only say that none is called so.
- **L10 and L11** are now done at once, as without "for now". The bench had expected a question there, so I changed what it expects of these two.
- **Found on the way (M59, fixed):** on Claude's route, code's line after a new block ended in "… and on the to-do list as c2ba17f."
- **"Rate the local model" now counts 27 tasks,** as code answers the other 60. Gemma 4 E4B gets **26 of 27**. That is few, until the replacements are
  there. A score kept earlier stays as it was until you rate that model again.

## 6. The fresh sentences, first run

On `145424f`, once on each route.

| Meaning | Local: meant it | Local: close, not it | Claude |
|---|---|---|---|
| 1. Time off a block | 0 of 3 | 2 of 3 | 6 of 6 |
| 2. New, from one time to another | 1 of 3 | 3 of 3 | 6 of 6 |
| 3. New, for a length | **3 of 3** | 3 of 3 | 6 of 6 |
| 4. A stretch kept free | 1 of 3 | 2 of 3 | 6 of 6 |
| 5. Given up, and why | 0 of 3 | 3 of 3 | 6 of 6 |
| 6. Off for the moment | 1 of 3 | 2 of 3 | 6 of 6 |
| **All** | **6 of 18** | **15 of 18** | **36 of 36** |

- **Nothing was saved wrongly.** Two wrong changes were shown for a yes, both local: a block called "Clear" (M62), and "Reference check" as done
  instead of dropped.
- **Code took two of the 36,** both by entries that were there before ("on my list", "push … to"), and both rightly. **The new entries took none:** they
  know the plan's wordings, and the chat used others. So these numbers show what the model does without them.
- **Code stood in the way of four, on the local route:** "two till half past three" and "eleven to twelve" (M60), "Monday **morning** from nine" and "out
  of **tomorrow**" (M61). On Claude's route Claude's own times stood.
- **The local model said two things it hadn't done:** "I have forgotten the travel claim." and "I will mark the freezer inventory as scrapped." The
  check misses both (M32).
- **I changed nothing because of how these sentences are read,** so all 36 are unspent. The one change after their first run is about Claude's reply to
  one of them (section 4).
- "Travel claim" is also in Y11, in a world of its own. I kept your sentences as they are.

**Measured:** in `~/Documents/roamies-bench`, `mini-runs/table3` (`fresh1`, `run1` to `run3`, `mustnot1` to `mustnot3`) and
`claude-daily/20261226-2002-fresh3` and `20261226-2041`.

- **Claude, real requests: 69,** in runs under 40: the fresh sentences 34, the daily sets 35.
- **The daily sets ran on `74bd889`,** one commit before the last. T7 showed an offer the check still counted, and `143b4ef` fixes that. I didn't send
  the 35 requests again: 906 saved replies of Claude's, those among them, give the same through the last two versions of the check.
- **`test:all`:** three rounds in a row green on `143b4ef` (21:32 to 22:25, to 23:18, to 00:11), `settings-broken-run` among them. An earlier
  start on `74bd889` was stopped by me for the last fix, before a result.
- **Venice:** not run.

## 7. What must replace the 29 tasks

In `meanings-2.md`, one line a task, with no wording. The five in set L teach a wording and need a partner each, so it is **29 sentences and 5
partners**.

## 8. Questions

1. **A new block's length:** may your words stay above Claude's there, as they are now (section 2)? I recommend yes.
2. **M60 and M61:** shall I fix them? They stop the local model on good sentences, and would for you too. It spends four fresh sentences (c0, c1,
   e1, g1). I recommend yes.
3. **M32:** you said no more claim work. Does that hold for "I have forgotten the travel claim.", with nothing done? I would fix the two wordings
   and nothing more.
