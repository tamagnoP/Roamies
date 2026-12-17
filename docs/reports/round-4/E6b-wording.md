# Guarantee 1: the old wording and the new one, for the owner's yes (E6b)

E6b adds tags and projects in Super Productivity: "tag X as Y", "take the tag Y off X", "put X in my thesis
project", "add a to-do to my thesis project: …". Today guarantee 1 names the fields Roamies may read from a task
and the fields it may write, and tags other than the two matrix ones, and a task's project, are not among them.

**Nothing is changed and no code is written until he says yes.** Only the sentence below changes; the rest of
guarantee 1 stays word for word, including the loopback exception, the list in `SP.requests` and "never `DELETE`".

## Side by side

| | |
|---|---|
| **Old (in `CLAUDE.md` now)** | From a task in the app only title, done, start, length, deadline and the two matrix tags are read (and whether it repeats); only linked tasks are written to, only those fields; none is ever deleted. |
| **New (proposed)** | From a task in the app only title, done, start, length, deadline, its tags and the project it is in are read (and whether it repeats); only linked tasks are written to, only those fields, and a task's tags and its project are written only for a task the owner names in a request he typed or spoke, keeping every tag he did not ask about; no task, tag or project is ever deleted. |

## What the new wording says more, and nothing else

1. **Read**: a task's tags (not the two matrix ones alone) and **the project it is in**.
2. **Written**: a task's **tags** and its **project**, and only for a task he names in his own request.
3. **Every tag he did not ask about is kept** — adding one tag never drops another.
4. **Nothing is deleted**: not a task, not a tag, not a project. (The old sentence said this of tasks only.)

Everything else is word for word the old sentence.

## What this does and does not allow in code

- Still **no `DELETE`** anywhere: taking a tag off a task is a `PATCH` of that task's own list of tags, and the tag
  itself stays in the app. A project is never removed, emptied or renamed.
- **No new request shapes**: `PATCH /tasks/:id` and `POST /tasks` are already on `SP.requests` (`pi.mjs`), which is
  frozen by test. Tags and projects are read with `GET /tags` and `GET /projects`, both added in E3.
- **A project is never created** by Roamies: "put X in my thesis project" works only with a project that is
  already there; if there is none by that name, he is told, and nothing is written.
- **Every change keeps what was there before it**, so it can be undone exactly: the tags a task had, and the
  project it was in, are read first and reported in the line he hears.
- Guarantee 1's rule on what reaches a model is untouched: tag and project names travel with a task only where a
  title already may (`SP.titlesShown`, a request of his that names it).

## If he says no

E6b is dropped and the step is closed with the reason; nothing in the code changes.
