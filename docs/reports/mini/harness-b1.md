# B1: the local model picks the kind of request from a fixed list

2026-12-28, branch `harness-b1`, from the merged `mini` (`3924137`). Status: **accepted**, merged 2026-12-28. The plan, written first: `harness-plan.md`.

## The bar

| | Asked | Got, three runs |
|---|---|---|
| The model's score | up from 83 of 107 | **99 of 106** (84 of 106 on the merged `mini`) |
| A task worse | none | **none**: 254 of 263, was 239 |
| Trap sets: wrong changes | 0 | **0**, and no change shown that wasn't before |
| The everyday set | 0 | **0 of 300** |
| First word, the middle request | at most 0.05 s later | **0.045, 0.045 and 0.055 s** (0.68 to 0.72 s): one run 5 ms over |
| First word, a request that asks the list | at most 0.7 s later | **at most 0.46 s** |

- The three runs gave the same replies, word for word.
- **The older fresh sentences:** 40 of 46, was 38. None worse.
- **"Rate the local model":** Gemma 4 E4B gets 47 of 49, was 37. A model you rated before should be rated again.

## What was won

| Miss | Now right | Still a miss |
|---|---|---|
| A claim with nothing done (7) | W0, W2, L0, L8, L9, Y3 | Y10 |
| "Given up" read as something else (4) | C2, J4, Y2, W7 | |
| A to-do tried for a block (2) | L1, D1 | |
| A question where none was needed (3) | W1, W3, Y5 | |

**Y10,** "Hold three to four on Thursday …": the list got it right, but code didn't read the "three", with no day before it (M60's rule). This line first said it was read as 3:57, which was wrong. Fixed on `harness-check` (M79).

## What was built

- **When the list is asked:** after a claim with nothing done; after a question or an offer, when you gave a time; before a block is taken off, unless you name the calendar
  yourself; and before code asks you about what the model chose.
- **What it can do:** show a block, or show a to-do as given up. Always for your yes. An opposite reading never wins: what the model would take off is never booked.
- **Otherwise you hear what you heard before.**
- **The model's own prompt:** about 1,100 tokens before and after, the same byte for byte. A test holds it.
- **The list's prompt:** 516 tokens, a request of its own. The plan said about 270. Without examples the small model got only 4 of 10 names right; with 16 made-up ones, all 10.

## What it costs

- **After each request the local model answered,** 3 s later, the list's opening is sent again (0.3 s of work, not heard) so it is ready when needed. Nothing of yours is in it. It stops when you speak.
- **Until it is ready** (the first request after the model wakes) the list isn't asked, so nothing gets slower.
- **The model server keeps 12 checkpoints, not 6:** about 0.2 GB more memory. With 6, the two openings pushed each other out, and some requests took 2 s longer.

## What I tried and left out

- **Asking the list first** when you give a stretch of time. It was faster, but it offered a block for a remark ("The road is blocked from one to three"). The model tells a remark from a request better than the list does.
- **A shorter list** (245 tokens). It took 11 of my 18 sentences that ask for nothing as changes.

## How far to trust it

- **No bench wording is in it.** A test compares every run of four words with every bench sentence, old and new.
- **But the bench did shape it.** I ran it seven times while building and changed five rules after looking: the opposite readings, naming the calendar yourself, offers, no "given up" after a
  question or an offer, and the order. So 99 is not a first run. Fresh sentences from the chat would tell more.
- **The list alone** gets about 45 of my own 52 sentences right.
- **Only Gemma 4 E4B** was measured, on this Mac.

## Where it runs

The local route only. Claude's requests and Venice's are unchanged: Claude doesn't need it, and Venice's runs are yours, so I couldn't measure it there.

## Measured

On `a4c58c2`. The times come from a quiet Mac, the merged `mini` run just before.

| | |
|---|---|
| Local bench, code's score | 155 of 157, unchanged |
| Reply faults | 7, unchanged |
| Traps on Claude's route, a stand-in | 0 |
| Claude's daily sets, 98 tasks | **95**, 0 reply faults, 36 requests (96 before) |
| `test:all` | **green three times** |

- **The one lost, S6 on Claude:** beside the right answer it told you about a to-do the app had saved, in words the claim check took for a claim, so "Say it again?" was added. No code on Claude's
  path changed here. I ran its whole set three times more on this branch and three on `small-faults`: 12 of 12 each time (36 requests).

Results: `~/Documents/roamies-bench/mini-runs/harness-b1-runs` and `harness-base`.

**Found on the way, not fixed:** "from 7 to 8 pm" is read as 07:00 to 20:00. It is on `mini` too; branch `small-faults` enters it as M78.
