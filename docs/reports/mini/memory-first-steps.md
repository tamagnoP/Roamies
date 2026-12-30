# The memory plan: the map, corrections, and routines counted

2026-12-28, branch `memory-first-steps`, from `undo`. Status: **built**, waiting for the owner's review. **Merge pull requests 7 and 8 first.** The plan: `memory-plan.md` on `plan-memory`, steps 1.2, 1.3, 1.4, 2.1 and 3.2.

## 1. The map of the vault (1.2, 1.3, 1.4)

- **"What is in my vault?"** is answered by code on every route: `Your vault has 10 notes. Ladoa writes in Daily (1), Notes (3) and Tasks (1). Yours: Papers (1) and Teaching (3). … 2 private notes aren't counted.` With the local model, private notes are counted in.
- **A search in what you name:** "Search my Teaching notes for …" opens only that folder. "What do my meeting notes say about …" looks at notes of that kind first, and everywhere when none of them has it, since most of your own notes have no kind.
- **Mission Control,** Day → Remembered: each folder, whose it is, how many notes, their kinds and the newest day.
- **Claude and Venice get nothing of it,** not in their history either. The number of notes Claude is told no longer counts private ones.
- **The local model** gets the folders' names in one line, only after a search that found nothing.
- It is in memory only, holds no title, and making it writes nothing. On a made-up vault of 5,000 notes it takes 0.2 s the first time, and 0.03 s after.

## 2. A correction put right (2.1)

- **"No, I meant the grant report draft."** right after a change was shown or made: the same change is shown with that to-do, for your yes. On every route, with no request.
- **"No, I meant the other task."** takes the other one it could have been, or asks which.
- **What was already changed stays, and is said:** `"Budget review" is still due Monday 30 November, 10:00.`
- "No, I meant it kindly.", "I meant to call Marco." and "No, I meant Friday." go on as you said them.
- Nothing is kept. The log says how often a correction was read, never the words.

## 3. What you ask for in the same order (3.2)

- Counted only. Nothing is offered, said or run.
- Two to six requests that only show something, each within two minutes of the last, on three days within thirty. The log then has one line, `routine_seen`, with the number of steps.
- `~/Ladoa/state/routines.json` holds a one-way key and the days, never a word. Nothing is counted in private mode.
- Three new limits in the settings: `routineGapMinutes`, `routineDays`, `routineKeepDays`.

## Smaller questions, with what I did

1. **Should "No, I meant …" put the first change back, now that "undo" exists?** Your plan says it is said and not put back, "until the undo record", so I kept to that. **I recommend yes,** for changes "undo" can put back.
2. **While the question is still open.** Ladoa shows "Move Budget review?" and you say "No, I meant the grant report draft." at once. The plan says nothing is read as a correction with a question open, so you have to say no first. **I recommend reading it there too:** it is when you'll say it.
3. **One branch for the five steps.** The plan had one for each; your message said one for the four orders.

## Measured, on `4035703`

One run each.

| | `undo` | This branch |
|---|---|---|
| Local bench, 263 tasks | 255 | **255**, 7 reply faults, no task changed |
| · code's score, the model's score | 155 of 157, 100 of 106 | **155 of 157, 100 of 106** |
| Trap sets, local and on Claude's route (a stand-in): wrong changes | 0 | **0** |
| The fresh sentences seen before | 61 of 70 | 61 of 70 |
| The everyday set | 0 of 300 | **0 of 300** |
| Claude's daily sets, 98 tasks | 96, 36 requests | **96, 0 reply faults, 36 requests**, no task changed |
| `test:all` | green | **green, once** |

- The living table holds 148 entries of 170.
- The bench has no task that names a folder or a kind. The ten sentences the plan asks for are in the tests, not in a run with a model.
- Your own vault was not read.
