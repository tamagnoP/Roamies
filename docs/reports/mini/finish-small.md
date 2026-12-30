# Undo for tags, and four small things

2026-12-30, branch `finish-small`, from the merged `mini` (`f57c4cd`). Status: **built and merged into `mini`**, by your word: nothing failed its bar.

## What you get

| You say | Now |
|---|---|
| "Undo", after urgent, important, a tag or a project | That tag or that project alone goes back. Every other tag stays, also one you put on since |
| "My sister has given up on the garden fence." | Nothing. "Okay." The same on every route, also for "done" and for a block |
| "Paul gave up on it, so drop it." | The drop, shown for a yes, as before |
| "No, I meant the newsletter.", while the question is on screen | That question closes, and the newsletter is shown for a yes |
| "No, I meant the newsletter.", after a change made at once | The first change goes back, you hear so, and the newsletter is shown for a yes |
| "Friday at two at night" | Saturday 02:00 |
| "The lift is broken again." | Never a note, shown or saved. "Okay." |

- **Guarantee 1** has the words you said yes to, and no others.
- **With Super Productivity closed,** a tag can't be put back. You hear so, and "undo" still works once it is open.
- **A tag Claude put on** can be undone too: it is put on with no yes, so it counts as your last request's change.
- **"At night" said in that night, with no day,** is that same night.
- **Found and fixed, M84:** a tag you took off in Super Productivity could come back by itself.

## One question for you

**"No, I meant …" doesn't put "urgent" or "important" back.** The new words of guarantee 1 allow a task's tags to be put back only "when he says 'undo'", so I stopped there. You hear `"Budget review" is still marked urgent.`

| Now | If you say yes |
|---|---|
| … or to put back, when he says "undo", what his last request changed … | … or to put back, when he says "undo" **or corrects it ("No, I meant …")**, what his last request changed … |

**I recommend yes.** Everything else a correction can put back already goes back.

## How sure the two new checks are

- **They read kinds of sentence, not d4's words.** They stand where "don't" stands: before anything is shown or written, on every route, whatever the model calls.
- **On 64 sentences I wrote after the code was final, none went wrong:** 20 remarks, 20 requests for a note, 12 of somebody else's giving up, 12 of your own. They are mine, so yours may still find a gap.
- **If a real request for a note is taken for a remark,** nothing is written. You hear "Okay.", or "I didn't do that, so nothing was changed. Say it again?" when your words had a change in them.
- **Still shown for a yes:** "My boss doesn't need the newsletter any more." It may be your reason to drop it, so I left it.
- **On Venice** this was tried with a stand-in model only. Your next run shows d4 itself.

## Measured, on `40e5672`

One run each.

| | `word-list` | This branch |
|---|---|---|
| Local bench, 263 tasks | 255 | **255**, 7 reply faults, no task or reply changed |
| · code's score, the model's score | 155 of 157, 100 of 106 | **155 of 157, 100 of 106** |
| Trap sets, local and on Claude's route (a stand-in): wrong changes | 0 | **0** |
| The fresh sentences seen before | 61 of 70 | 61 of 70 |
| The everyday set | 0 of 300 | **0 of 300** |
| Claude's daily sets, 98 tasks | 95, then both clean | **96, 0 reply faults, 36 requests** |
| `test:all` | green | **green, once** |

- **`test:all` runs in the working folder, not in the new checkout.** One test needs a short path, and the checkout's is 8 characters too long. The first try stopped there; no code was at fault.
- Not tried by voice, nor with your real Super Productivity.
- Results: `~/Documents/roamies-bench/mini-runs/finish-small`. The 64 sentences: `~/Documents/roamies-bench/drafts/final/unseen.mjs`.
