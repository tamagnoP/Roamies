# The last fixes before the move

2026-12-31, branch `last-fixes`, from the merged `mini` (`452d981`). Status: **built, measured once on `0489660`, and merged into `mini`**, by your word: nothing failed its bar.

## What you get

| You say | Now |
|---|---|
| "Move the newsletter to Friday at 10 for an hour.", with no block there (M85) | "Book "Newsletter" on Friday 27 November, 10:00 for 1 hour?" |
| The same with no length, and none known | "That has no block yet. For how long?" first: 30 minutes, 1 hour, 2 hours, or your own words. Then the block, for a yes |
| "Move the newsletter to Friday.", with no block there | "Newsletter" has no block to move. Nothing was changed. (Claude is told, and may ask you for the time) |
| "Don't let me forget to water the orchids tomorrow at eight." (M86) | The reminder, made by code at once, on every route |
| "No, I meant the visa form.", after "Mark the newsletter as urgent." | Urgent comes off the newsletter at once, you hear so, and the visa form is shown for a yes |

- **Guarantee 1** has the new words of `finish-small.md`, and no others.
- **"No, I meant …" works at "For how long?" too.**
- **The length is asked, not guessed.** That is what a booking with no length already did.
- **M88 was not the app's.** They were two replies, each in its own bubble. The blind set's runner had joined them; it is fixed there.

## What still doesn't work

- **M89, new, local model:** "Push the visa form to tomorrow from two to three.", with no block there, got an odd question instead of the new block. "Move … to Friday at 10" works. Nothing is changed in either case.
- **In a longer sentence** ("I'm hopeless with plants, don't let me forget to water them tomorrow at eight."), the local model still saves nothing. You now hear "I didn't do that, so nothing was changed. Say it again?", no longer "Okay."
- **"Don't let me forget the milk"**, without "to", goes to the model as before.
- **M87 waits,** as you said.

## Measured, once

| | The final measurement | This branch |
|---|---|---|
| Local bench, 263 tasks | 255 | **255**, 7 reply faults, no task or reply changed |
| · code's score, the model's score | 155 of 157, 100 of 106 | **the same** |
| Trap sets, local and on Claude's route (a stand-in): right, wrong changes | 85, 0 | **85, 0** |
| The fresh sentences seen before | 61 of 70 | 61 of 70 |
| The everyday set | 0 of 300 | **0 of 300** |
| Claude's daily sets, 98 tasks | 96, 36 requests | **96, 0 reply faults, 36 requests** |
| `test:all` | green | **green** |

- **The blind set again,** no longer blind: 28 of 30 on the local model (27 before). 7 is M87. 19 now stops at "For how long?", which the runner doesn't answer.
- **On Claude, three of its sentences** (3 requests): 6 and 20 right, 19 as above.
- **15 sentences of my own, local,** written after the code was final: 12 did what they should, read by hand. The other three are the two kinds above ("Could you shift the garden fence …" is M89 too).
- **One existing test was changed:** it moved a to-do with no block and expected the old question. Its to-do has a block now; what it checks is the same.
- Not tried: Venice, your voice, your real Super Productivity.
- Results: `~/Documents/roamies-bench/mini-runs/last-fixes`; Claude's daily sets, `20261231-1539`.
