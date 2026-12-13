# E3, the apps rule: the old wording and the new one, side by side

Written 2026-12-13 on `round-2`, before any code. E3 says Jarvis may open Super Productivity himself when a question
needs it — today guarantee 2 forbids it. **Nothing is built until the owner says yes to the new wording.**

**Kind of stop: owner's yes for the wording.**

## Where it is

`CLAUDE.md`, guarantee 2 ("Roamies runs no command on the owner's behalf"), the sentence about the installed apps and
the one after it. `ROADMAP.md` line 2193 repeats it in short and would follow.

## Old (today, word for word)

> It reads the names of the applications installed on this Mac (the names of the `.app` folders in `/Applications`,
> `/Applications/Utilities`, `/System/Applications` and `~/Applications`, and nothing inside them) only when an app the
> owner named in a request he typed or spoke can't be found by that name, and only to ask him "Did you mean …?" with
> the one or few names nearest to his; it reads them by code for that purpose alone, keeps them in memory for that
> question only, never writes, logs or sends them to any model, never lists them to him unasked, and **opens an app
> only after his yes** (`installedapps.mjs`; the owner, 2026-12-10). **It starts only its own fixed helpers:** the macOS
> voice, the hands helper …

## New (proposed)

> It reads the names of the applications installed on this Mac (… unchanged …) and **opens an app the owner named only
> after his yes** (`installedapps.mjs`; the owner, 2026-12-10). **It opens one app without asking, and only this one:**
> an app named on the list in `settings/apps.json`, which holds Super Productivity alone and nothing else until the
> owner adds to it, and only when a request he typed or spoke asks something that cannot be answered without it (his
> to-dos or his calendar) and the app is not already running. It opens that app by its name through macOS' own opener,
> never through a shell, never on a timer, never while stood down or in company, and it says so in the reply before it
> answers ("Super Productivity wasn't open — I've opened it"). It closes no app, and it never opens one to make a
> change, only to read. **Otherwise it starts only its own fixed helpers:** the macOS voice, the hands helper …

## What changes, in plain words

| | Today | Proposed |
|---|---|---|
| An app he names ("open Safari") | after his yes | unchanged, after his yes |
| Super Productivity, when he asks about his to-dos or calendar and it is closed | he has to open it himself (`BROKEN.md` 26) | Jarvis opens it, says so, then answers |
| Any other app, unasked | never | never (the list has one name; adding to it is his own edit of a settings file) |
| Opening to write or change something | — | never; reads only |
| Stood down, in company, on a timer | — | never |

## Why it is asked for

`docs/BROKEN.md` 26: with Super Productivity closed, every calendar and to-do question fails on all three routes, and
the daily jobs of `docs/DAILY-JOBS.md` cannot read "works". Nothing else in E3 depends on this: the reads by code, the
screenshot rule (`BROKEN.md` 25) and the inbox (7) are built whatever he answers.

## The question

**Does the new wording get his yes, as written?** If a word of it is wrong, the word he wants replaces it and the
guarantee is written his way; nothing is built before that.
