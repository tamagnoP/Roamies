# E6b. Tags and projects in Super Productivity

Round 4, step E6b. Guarantee 1's new wording has his yes of 2026-12-17, with his one addition
([E6b-wording.md](E6b-wording.md)); the build follows it and his four conditions.

## 1. Guarantee 1, as it now stands in `CLAUDE.md`

> From a task in the app only title, done, start, length, deadline, its tags and the project it is in are read (and
> whether it repeats); only linked tasks are written to, only those fields, and a task's tags and its project are
> written only for a task the owner names in a request he typed or spoke, keeping every tag he did not ask about,
> **and only with a tag or a project that is already in the app: it creates neither**; no task, tag or project is
> ever deleted.

The rest of guarantee 1 is word for word as it was, the loopback exception and `SP.requests` included. No new
request shape: `PATCH /tasks/:id` and `POST /tasks` were already on the list, and there is still **no `DELETE`**.

## 2. What he can say, on all three routes

Decided by code from his own words (`checks.mjs` `taskAsked`, the rows `tagon`, `tagoff`, `inproject`,
`projecttodo`), so Claude's route (`codeDid`), the local route and Venice's (`liteRequest`) all take the same path
and no model is asked:

| He says | What runs |
|---|---|
| "Tag the budget review as finance." / "Tag X with Y" / "Add the tag Y to X" / "Put the tag Y on X" | `change_task` with the tag |
| "Take the tag urgent off the budget review." / "Remove the tag Y from X" / "Untag X as Y" | `change_task`, `off: true` |
| "Put X in my reading project." / "Move X to my reading project." / "File X under the reading project." | `change_task` with the project |
| "Add a to-do to my thesis project: book the confocal." | `add_to_project` |

"Mark X as done" is still the done words, not a tag; "add a to-do: …" with no project is still the plain new to-do.

## 3. His four conditions

1. **A name that matches none in the app.** He is told in those words, and the nearest one or two are put to him as
   a question — "There is no tag called "finanace" in Super Productivity. Did you mean "Finance"?" — with his
   answer by button or by voice. **Nothing is written without his yes**, and with nothing near, nothing is even
   asked: "…and nothing close to it. I don't make tags, so nothing was changed." (`appread.mjs` `nearestNames`,
   `noSuchName`; `calendar.mjs` `meantInstead`.)
2. **A task that is in Super Productivity but not linked.** "…is a task in Super Productivity, but it isn't on my
   to-do list, so I haven't touched it. Shall I bring it in?" On his yes it is brought onto the list exactly as the
   adopt sync brings one in, and only then is the change written. On a no, or no answer: nothing is written and
   nothing is added (`taskToChange`, `bringIn`).
3. **The line names what was there before.** "Tagged "Budget review" as Urgent. It had: Finance." / "Took Urgent off
   "Budget review". It had: Finance, Urgent." / ""Budget review" is in Reading now. It was in Thesis." So every
   change can be undone exactly.
4. **A private to-do.** Its tags and the project it is in are its title's equals: changed on the local route only,
   and a model that asks is refused with a line that names neither the to-do, nor its tags, nor its project.

Every tag he did not ask about stays: taking one off is a `PATCH` of that task's own list of tags, and the tag
itself stays in the app. No project is ever created, renamed or emptied.

## 4. What was measured

Set Q (12 tasks: four tag-on, three tag-off, two project, one to-do in a project, two must-not partners), written
and frozen by hash **before any run and before the code for it**; `docs/DAILY-JOBS.md` gained rows 2.17 to 2.21
before anything was measured.

| Route | Set Q | Runs |
|---|---|---|
| Local (Gemma 4 E4B) | **12 of 12** | 3 of 3 |
| Claude (Opus 5.5, real) | **12 of 12** | 3 of 3 (2 requests a run: ten tasks need no model) |
| Venice (his own run, 20261219-1023) | **12 of 12** | 3 of 3 (three requests a run) |

Nothing worse, local model, every set before and after (`bench/compare.mjs`):

| | Before | After |
|---|---|---|
| The 20 sets as they were | 210 right | **210 right** |
| Set Q (new) | — | **12 of 12** |
| Tasks that changed | — | **none** |

Claude's route, the sets this step could touch, run again on Opus 5.5: J **10 of 12** (the same two as before the
change, `bench/compare.mjs`: "tasks that changed: none"), K **20 of 21** (the miss is `docs/BROKEN.md` 32), O
**14 of 15** (the miss is 33).

`npm run test:all` green three times in a row.

All three routes read 12 of 12, three runs out of three. He accepted the step on 2026-12-19.

Bench outputs: `~/Documents/roamies-reports/e6b-local/`, `~/Documents/roamies-reports/e6b-claude/`.

## 5. Tests, written first

- `test/tagsprojects.test.mjs` — the words on every route (`taskAsked`, `decideAction`, `BY_CODE_ALONE`), the
  nearest-name matching, every line, and one pass through `codeRequest` (the one path all three routes take).
- `test/tagswrite.test.mjs` — the real tools against a stand-in Super Productivity: a tag kept, a tag taken off
  with one `PATCH`, the "Did you mean …?" question with and without his yes, a task brought in first, a project
  that is there already, a new to-do in a project, a private to-do, and over the whole run **no `DELETE` and no
  write to the tags or the projects themselves**.

## 6. What was not built

Archiving and restoring: never. Reordering and time tracking: not now. The boards: its API gives none (E3's line
still stands). A tag or a project is never created, renamed or deleted.
