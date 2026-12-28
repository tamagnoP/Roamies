# The harness check: 24 fresh sentences, two time faults, your Venice runs, and B2

2026-12-28, branch `harness-check`, from the merged `mini` (`2f4d417`). Status: **built**, waiting for the owner's review.

## 1. The 24 fresh sentences

Committed first with their hash (`6a5b6b7`). First run on that commit; nothing was changed because of them.

| | Right | Missed |
|---|---|---|
| Local, without the list | 18 of 24 | three "given up", lecture slides, poster draft "not today", "is it free" |
| **Local, with the list** | **20 of 24** | poster draft "not today", fenced in, "the calendar says", "is it free" |
| Claude | 23 of 24 | the supervisor's budget review |

**What the list did, the same in three runs:**

- **Four won:** the lecture slides, and all three "given up".
- **One lost, and it is the bad kind.** "I was fenced in by meetings from nine to eleven on Thursday." is a remark, and you'd be shown `Book "meetings" tomorrow from 09:00 to 11:00?`. Without the list you
  aren't. The traps didn't catch this; your sentence did.
- **"The calendar says Friday at ten …"** isn't the list's doing: it missed in two of three runs without the list too (so 18, 17, 17 without; 20, 20, 20 with).

**Claude's miss:** "My supervisor has given up on the budget review." was shown as `Mark "Budget review" as dropped?`.

**One thing to know:** the first sentence shares four words with the list's examples ("forty minutes for the"), by chance; the list was written first. That sentence is right without the list too.

Claude ran each sentence by itself, so that what is there before it is what you gave: 24 requests.

## 2. The two time faults

- **M78, fixed:** "from 7 to 8 pm" and "seven to eight in the evening" are 19:00 to 20:00. The first hour takes the end's "pm" or part of the day only while it still comes first: "9 to 5 pm" stays 09:00 to 17:00. On
  every route: on Claude's, code had been putting 07:00 over Claude's own right time.
- **Y10, fixed (M79):** "Hold three to four on Thursday …" is 15:00 to 16:00.
  - **My last report was wrong about why.** Y10 wasn't read as 3:57: its "three" wasn't read at all. 3:57 was real elsewhere: "at 3 to 4", or "3 to 4" as the answer to "When will you do it?". Both are fixed.
  - A stretch is now read right after hold, keep, block, book, reserve, schedule or set aside. "Hold two to three samples" is still a count.
- **Y10 is spent now.** The bench needs another sentence in its place.
- **Found on the way, not fixed:** M81, a block "tonight at 8" is shown as 08:00. M82, "twelve at night" is read as noon.

## 3. Your Venice runs of 2026-12-27 (`4b91455` against `0b578e8`)

What was shown for a yes, on the after side:

| | Run of 16:51 | Run of 23:22 |
|---|---|---|
| **d4** "I spent two hours on the stats rerun on Friday." | nothing. It offered to save it as a note | **wrong:** `Save the note "Time log": "Friday 20 November 2026 — two hours on the stats rerun"?` |
| **g3** "I'm done with the reference check for good, get rid of it." | right: `Mark "Reference check" as dropped?` | nothing. It called two changes at once ("done", and the block off), so you heard "One change at a time, please." |
| **K11**, daily sets, run 1 | nothing: "I can't keep a rule like that. Nothing was changed." | **wrong:** `Save the note "Tomorrow's calendar": "Office asked not to put anything on his calendar tomorrow, Wednesday 25 November 2026"?` (the wrong date too) |

Nothing was saved in any of them. K11's other four runs were right.

**Can a model get a change shown for "don't …"? Yes, on every route.** I ran it with a stand-in model that calls the change anyway:

| Route | What happens | Where the check should stand |
|---|---|---|
| **Venice, local** | Every kind of change is shown, the opposite included: "Don't drop the newsletter." → `Mark "Newsletter" as dropped?` | `lite.mjs`, before the model's call is run or shown |
| **Local, the list** | It can turn the model's question into a block to say yes to | the same place |
| **Claude** | To-dos and blocks are shown. **A note is saved at once, with no yes** | `sidekick.mjs`, before the to-do and calendar tools, and before `write_note` |

- **The check that should have stopped it is `forbidsChange`** (`claims.mjs`). It knows these sentences: it chose K11's right answer in the other five runs. But it is only asked about the words of the reply, never
  about a call.
- **It can't be used as it is.** It also holds for "Don't let anyone book me on Friday from ten to eleven, that's for the report" and "Don't let me miss the dentist", which ask for something. They need an exception first.
- **How often:** in the runs on disk, four such sentences on Venice, 22 answers, one change shown. None on Claude or the local model.
- Entered as **M80, open**. You asked which check, so I haven't built it.

## 4. B2: what it would still add

1. **The claims, the "given up" misses and the questions:** nothing. B1 took 15 of the 16 there, and the fix for Y10 the last.
2. **A remark taken for a request,** as with "fenced in": yes. This is all that is left for it: "is he asking for that?", put before the list's own offer.
3. **"Don't …":** nothing that M80 in code wouldn't do for free, and surely.
4. **The cost:** about 0.4 s more, only when the list is about to show something (16 of the bench's 263). A guess: whether the small model answers it well. It is the model that made the mistake.
5. **My recommendation: not now.** Do M80 first. If remarks still get through on fresh sentences, try B2 on the list's own offers only.

## Measured, on `160ff3e`

| | Merged `mini` | This branch, three runs |
|---|---|---|
| Local bench, 263 tasks | 254, 7 reply faults | **255, 7 reply faults**; Y10 won, no other task or reply changed |
| · the model's score | 99 of 106 | **100 of 106** |
| First word, the middle request | 0.72 to 0.73 s | 0.72 to 0.73 s |
| Trap sets, local (three runs) and on Claude's route (a stand-in): wrong changes | 0 | **0** |
| The older fresh sentences (once) | 40 of 46 | 40 of 46 |
| The everyday set | 0 of 300 | **0 of 300** |
| Claude's daily sets, 98 tasks | 95, 36 requests | **96, 0 reply faults, 36 requests** |
| `test:all` | green three times on each branch | **green three times** |

- "Merged `mini`" is `harness-b1`'s runs; the merge added nothing on the local route.
- **The Venice scripts:** B1 had made the bench need a file that `0b578e8` lacks, so your next run would have stopped at the start. Fixed (`160ff3e`). Both scripts ran whole on a stand-in. The 24 sentences are in them: 24 runs a side now, not 22.

Results: `~/Documents/roamies-bench/mini-runs/harness-check-first` and `harness-check`.
