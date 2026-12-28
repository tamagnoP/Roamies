# The word list for the recogniser

2026-12-28, branch `word-list`, from `memory-first-steps`. Status: **built**, waiting for the owner's review. **Merge pull requests 7, 8 and 9 first.** Judged by ear later.

## What was there, and what is new

The list was there already: the persona's name and yours, the fixed phrases, your apps and projects, the masking list's names, and your to-dos' titles. New:

- **Your notes' titles,** the last changed first. Not the day's notes nor the to-dos' pages, which only repeat other names.
- **Places for them.** The list holds 100 entries, as Apple advises. Your to-dos could fill it, so 25 are kept for notes when you have that many.
- **A private title is on it only while the local model answers,** in private mode or with the local model chosen, and only with `understanding.privateTitles` on (it is off by default). **Before, with that setting on, private to-dos' titles were on it with Claude and Venice too.**
- **The list changes at once** when you go into private mode, come back, or choose another model. Before, it could take a minute.

## Nothing of it leaves the Mac

- It goes to the voice helper only. It is never logged, written or sent.
- **One gap closed:** before macOS 26 the helper falls back to Apple's older recogniser, which may work on Apple's servers when it can't on the Mac. It got the list then too. Now it gets the list only when it works on the Mac. This Mac doesn't use it.
- **Not touched, and you should know:** in that same case your voice itself would go to Apple. That was so before. **I recommend refusing to listen then,** if you ever install on an older macOS.

## Do the hints reach the recogniser?

| From | To | Shown by |
|---|---|---|
| your data | the list | a test on made-up to-dos and notes |
| the app | the shell | the real sidecar: the list at start, in private mode, and back |
| the shell | the voice helper | read in the code, and a test on that code |
| the helper | the recogniser | the helper built and its own checks run: it keeps the list and hands it over at the next session |

**Not shown:** that the recogniser hears better with it. I tried it with a spoken file, but macOS doesn't give the speech model to my test program, and I didn't work around that. That part is for your ear.

## Measured, on `e52afa7`

One run each.

| | `memory-first-steps` | This branch |
|---|---|---|
| Local bench, 263 tasks | 255 | **255**, 7 reply faults, no task changed |
| · code's score, the model's score | 155 of 157, 100 of 106 | **155 of 157, 100 of 106** |
| Trap sets, local and on Claude's route (a stand-in): wrong changes | 0 | **0** |
| The fresh sentences seen before | 61 of 70 | 61 of 70 |
| The everyday set | 0 of 300 | **0 of 300** |
| Claude's daily sets, 98 tasks | 96, 36 requests | 95 and 1 reply fault, 36 requests; **run again, both clean** |
| `test:all` | green | **green, once** |

- **Two parts of Claude's sets were run again** (7 more requests). S6 was lost to Claude's own wording, as once before, and J10 had a claim fault. Again: set S 12 of 12, and J10 right with no fault.
- The app was not built or installed.
