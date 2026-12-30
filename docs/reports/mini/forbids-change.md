# "Don't", remarks, and two hours of the night

2026-12-28, branch `forbids-change`, from the merged `mini` (`c26d9f1`). Status: **built**, waiting for the owner's review.

## 1. A sentence that forbids a change gets none (M80)

"Don't drop the newsletter." and "Do not put anything on my calendar tomorrow." show nothing and save nothing, on every route, whatever tool the model calls, a note included. You hear that nothing was changed. Code asks
before anything is shown or written (`forbids.mjs`).

**The exception, built first:**

| You say | What may still be shown |
|---|---|
| "Don't let me miss the dentist." "Don't forget the milk." | a to-do, a reminder, a block or a note. Never a drop, a move or a "done" |
| "Don't let anyone book me on Friday from two to four." | the same |
| "Don't let anyone **move** the dentist." "Don't let **me** book anything." | nothing |
| "Don't do the newsletter, drop it." | the drop. What you ask for beside it is shown, what you forbid isn't |

**In doubt nothing is shown.** So these get nothing, and you have to say it another way:

- "Don't book anything on Friday from two to four, that's for the report."
- "Don't let anyone book me on Friday", with no hours.
- "I never book meetings on Mondays."

Tested with a model that calls the change anyway: every kind of change on the local route and Venice's, every "Don't …" trap of the living table, and on Claude's route in the real sidecar (a note, a drop and a block).

## 2. The list and your remarks

**The list takes 0 of my 82 remark sentences now. Before, it took 18.** No win was lost.

- **How they were run:** the hard way, with the model claiming a change each time so that the list is always asked. With the model answering for itself, it was 1 of 82 before and 0 after.
- **What stops them:** the list may offer a block or a drop only when your own words ask for it, give the time, or give the to-do up. The past, and what somebody else does, does neither.
- **28 requests of my own:** 26 before, 26 after. The 22 bench and fresh sentences the list had won are all still won.
- They are my sentences, and I wrote the check with them in view. Sentences I haven't seen would tell more.

## 3. The hours of the night (M81, M82)

- "Tonight at 8" is 20:00 for a block too, and "tonight from 8 to 9" is 20:00 to 21:00.
- "Twelve at night" is midnight, at the end of the day you name: "Friday at twelve at night" is Saturday 00:00.
- "Tonight from 11 to 1" is asked again. It was read as 11:00 to 13:00.
- **Found, not fixed (M83):** "two at night" is still read as 14:00. "Friday at two at night" could be either night, so I didn't guess. **I recommend 02:00 after the day you name.** You'd see it before your yes for a block, but a reminder is saved at once.

## 4. "My supervisor has given up on the budget review."

- **Which check can tell:** who gives it up. "My supervisor has …" is somebody else, and no word of yours asks for anything. It is the check of section 2, turned round: stop when somebody else does it and you ask for nothing.
- **Can code hold it on every route? Yes,** at the same place as M80, before anything is shown.
- **I tried it outside the app:** it stops your sentence and 18 of my 20 like it. It stops none of the 16 different drops shown in the stored runs, and none of my 14 requests. The two it misses are your own past: "I scrapped a newsletter like that years ago."
- **Not built,** since you asked which check. **I recommend it,** as a small addition here.

## Measured, on `a91a0e8`

One run each, as you now want it.

| | `mini` before | This branch |
|---|---|---|
| Local bench, 263 tasks | 255 | **255**, 7 reply faults, no task or reply changed |
| · code's score, the model's score | 155 of 157, 100 of 106 | **155 of 157, 100 of 106** |
| The new Y10, first run | | **right**, local route |
| Trap sets, local and on Claude's route (a stand-in): wrong changes | 0 | **0** |
| The 24 fresh sentences, **a second run** | 20 | **21**: "fenced in" is right now |
| The older fresh sentences | 40 of 46 | 40 of 46 |
| The everyday set | 0 of 300 | **0 of 300** |
| Claude's daily sets, 98 tasks | 96, 36 requests | **96, 0 reply faults, 36 requests**, no task changed |
| `test:all` | green | **green, once** |

- **The 24 are a second run:** "fenced in" was named in your request, so it counts for nothing as a fresh sentence any more. The other three misses are as they were.
- Results: `~/Documents/roamies-bench/mini-runs/forbids-change`. The remarks: `~/Documents/roamies-bench/harness-b1/remarks`.
