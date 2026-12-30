# "Undo"

2026-12-28, branch `undo`, from `forbids-change`. Status: **built**, waiting for the owner's review. **Merge pull request 7 first.**

## The plan, as built

1. "Undo" or "undo that", said or typed alone, puts back the last change code made from your words. By code, on every route, with no request.
2. Before each change to a to-do or a block, code notes what was there: open or done, the due time, the block. In memory only.
3. Only the last change is kept, for `limits.mentionedMinutes` (5 minutes). A second "undo" finds nothing.
4. You hear what it is again: `The block for "Budget review" is back: Thursday 26 November, 10:00 to 11:00.`
5. Never a change you said yes to. You hear that, and an older change is not put back in its place.
6. Never anything sent to pi.
7. A to-do you just made goes off the list, as when you drop it. Its task in Super Productivity is never deleted: you are asked once whether to close it there.
8. A to-do that has changed since is left as it is.
9. A note's edit keeps the way back it has today. Any other change to a note can't be undone.
10. Tests first: one for every kind of change, then the real sidecar on all three routes.

| What code did from your words | Goes back |
|---|---|
| Done, also several at once | open again, with a block that was still to come |
| A due time | the one before, or none |
| A block booked, moved, shortened or taken off | the day, the start and the length before |
| A reminder or a to-do made | off the list |
| **Urgent or important, a tag, a project** | **not built, see below** |

## One part needs your yes

Putting back "urgent", a tag or a project writes a task's tags or its project. Guarantee 1 allows that only for a task you name in the request, and "undo that" names none. So I stopped there. You hear "I can't undo that one myself. Say what it should be. Nothing was changed."

| Old | New |
|---|---|
| … a task's tags and its project are written only for a task the owner names in a request he typed or spoke, keeping every tag he did not ask about … | … a task's tags and its project are written only for a task the owner names in a request he typed or spoke, **or to put back, when he says "undo", what his last request changed**, keeping every tag he did not ask about … |

**I recommend yes.**

## Smaller questions, with what I did

- **The lines don't say "undo".** They are the ones you know (`"Budget review" is done.`). I left them: said after every change, it would tire you. Say so if you want it.
- **The rest of A5 is not built:** a change a model chose, done at once when code agrees. You didn't ask for it.

## Measured, on `0865d92`

One run each.

| | `forbids-change` | This branch |
|---|---|---|
| Local bench, 263 tasks | 255 | **255**, 7 reply faults, no task changed |
| · code's score, the model's score | 155 of 157, 100 of 106 | **155 of 157, 100 of 106** |
| Trap sets, local and on Claude's route (a stand-in): wrong changes | 0 | **0** |
| The fresh sentences seen before | 61 of 70 | 61 of 70 |
| The everyday set | 0 of 300 | **0 of 300** |
| Claude's daily sets, 98 tasks | 96, 36 requests | **96, 0 reply faults, 36 requests**, no task changed |
| `test:all` | green | **green, once** |

- The living table holds 145 entries.
- Not tried by voice, and not with your real Super Productivity.
