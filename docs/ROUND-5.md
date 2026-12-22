# Round 5: tidy the app, give it its name, and a lean, clean install

Written 2026-12-20. This file is the queue for the MacBook Air. It lives in the repository at `docs/ROUND-5.md` on `round-2`.

The owner sends one line each time: **"Read docs/ROUND-5.md and do the next open step."**

## Where this starts

- **Round 4's daily basics (Part E) are signed off by the owner on 2026-12-20,** with eight entries left open in `docs/BROKEN.md` (1, 2, 14, 32, 33, 35, 36, 37). His spoken checks (`docs/reports/round-4/E7-live.md`) come after; what they turn up goes into `docs/BROKEN.md` and is fixed as small steps he adds here.
- **The parked steps of round 4** (A2b, A3 to A6, B1 to B6, C1) stay parked until this round is done.
- **The app's name is Ladoa** (the owner, 2026-12-20; from the Portuguese "lado a lado", side by side). The persona's name is a separate setting of his and is not touched.
- **Kept word for word through every step:** the AGPL-3.0 licence text, the original copyright notices, and the credit "Based on Roamies by Ken Kai, AGPL-3.0". A changed version says that it was changed. Nothing is ever pushed to KenKaiii/Roamies.
- **Linux:** nothing related to Linux is removed. It stays in place, untouched, labelled "not supported yet". macOS is the platform built and tested.

## Two Macs

This round touches nearly every file. While it runs, the Mac mini builds nothing: it does its plan-only steps (`docs/MINI-1.md`) and, in step T6, the clean install. The mini brings `round-2` into its branch only when the owner says so. Only this Mac proposes changes to a guarantee's wording during this round.

## How to work from this file

1. Take the first step below whose status is `open`. Do that step and nothing else.
2. At the end of the step: set its status here with the date and the commit; write the report to `docs/reports/round-5/<step>.md`; add what you found broken and did not fix to `docs/BROKEN.md`; push; stop, and say which kind of stop it is.
3. Never start the next step in the same conversation. The owner compacts first.
4. Only the status lines and report links in this file are yours to change.
5. Every step ends pushed, with the commit `origin/round-2` points to as the last line of the reply.

Stops: **compact**; **owner's yes** (say exactly what the question is); **chat reviews first**.

### Rules that hold for every step

All rules in `CLAUDE.md` and `LESSONS.md` hold. The ones most at stake in this round:

- **Nothing is removed before the owner has seen it on a list and said yes.** A removal is its own commit, so it can be taken back.
- **A guarantee's wording is shown old and new before it is written,** also when only a name in it changes, and also when it only tightens.
- **Every removal and every rename is measured:** `npm run test:all` three times in a row; the local bench and Claude's bench (Opus 5.5, at most 40 requests a run) task by task, nothing worse. Venice is the owner's to run: give him the command, on one line.
- **Nothing of the owner's is touched:** his home, his apps, his tokens, his installed copy, `~/Roamies`. What changes on his own Mac is done by a script he runs himself, with a dry run first and a backup, as the move to one root was.
- No download without asking first. Settings live in the settings files; the app never writes one.
- Reports go to a public repository: numbers, file names and your own sentences only.

## The steps

### T1. The inventory (plan only)

Status: accepted (2026-12-20; done at `2e9e025`, report `8d43e4a`). Report: [reports/round-5/T1.md](reports/round-5/T1.md).

Nothing is changed in this step. Four lists, for the owner's yes:

1. **Every place the app reads or writes on a Mac,** made from the code: the root folder and what is in it, and everything outside it (the app itself, the claude program and its sign-in, the Keychain entries, the models' cache, the Python environment, temporary folders, pi's own folder, logs). For each: what it is for, and whether it could live inside the root.
2. **Every file and folder in the repository, in three columns:** kept (this build uses it); goes (Windows; the original's pictures, characters, sounds and setup pages; providers and sign-ins other than Anthropic, Venice and the local model; the showcase pages not used; code no path reaches); unsure. For each thing that goes: what uses it today, and what replaces it if anything must (an icon and a menu-bar mark of his own, in the "side by side" look).
3. **What the name touches:** every place "Roamies", "roamies" or `com.kenkai.roamies` appears (the app's name and titles, the bundle identifier, the Keychain service, the helpers, the root folder, the settings files' own notes, the documents, the bench, the tests), and for each whether it changes to Ladoa, stays (the credit, the licence, history), or needs his word. Propose the new bundle identifier. Say which guarantees name these things.
4. **The repository:** every branch, with whether it is merged into `round-2`; the size of each long document; the size of the app as built and of the repository.

End with the sizes before, and an estimate of the sizes after.

Stop: owner's yes, after the chat has read it.

### T2. The strip-down

Status: accepted (2026-12-20): groups 1 to 4 accepted (`548dbf6`, `989aba8`, `560f8a9`, `99459b9`); group 5 by his choice (`ff9d03e`); guarantees 1 and 2 as accepted (`09cbb02`); BROKEN 40 fixed (`c7144c1`). Report: [reports/round-5/T2.md](reports/round-5/T2.md).

Remove what T1's "goes" column holds and the owner accepted, in groups, one commit a group: Windows; the original's pictures, characters, sounds and setup pages (with the new icon and mark in place first, shown to the owner before it goes in); the unused providers and sign-ins; the unused showcase pages; code no path reaches. Linux is not touched. Guarantee 12's list of who may be reached only gets shorter; if its sentence must change to stay true, show old and new first.

Report the sizes before and after.

Stop: chat reviews first.

### T3. The name: Ladoa

Status: done (2026-12-21): the rename (`f17a426`) as the accepted proposal and his answers have it, with the move script rehearsed in a made-up home; BROKEN 41 fixed before it (`c384234`), the mini's fixes merged (`8663c00`) and BROKEN 43 fixed (`7d56fd2`). Report: [reports/round-5/T3.md](reports/round-5/T3.md).

1. First, for his yes, one page: every guarantee and rule in `CLAUDE.md` whose wording changes, old and new side by side. Only the name changes; nothing else in any sentence.
2. Then the rename as T1's third list has it: the app's name and titles, the bundle identifier, the helpers, the Keychain service, the root folder's name (`~/Ladoa`), the documents and the bench. The persona's name and his settings' values are not touched.
3. **A move script for a copy already installed,** run by the owner himself: a dry run that prints every change; a backup first; the root folder moved; the Keychain entry carried over without the key ever being printed, or, if that cannot be done safely, a line telling him to enter the key again; the old app taken off only at his word. Rehearsed in a made-up home, as the move to one root was.

Stop: owner's yes for the page, then chat reviews first.

### T4. The compact install

Status: done (2026-12-22), the chat reviews before he installs: guarantee 1's sentence and guarantee 2's list of folders written with the owner's yes (`2d0865f`), and the setup makes the Python environment; O15 and O16 answered on the lite routes (`6a9d809`), BROKEN 45 open; a refused change said on the lite routes (`1142c8e`); the sign-in no longer called GG Coder's (`bd2bea2`); the build's local signing identity (`c5a822d`); the steps for his own Mac in [reports/round-5/T4-his-mac.md](reports/round-5/T4-his-mac.md). Earlier: `df1609b`, `978276b`, `80364ec`, `427165e`, `3022c83`; BROKEN 44 `421f460`. Plan accepted (2026-12-20), his answers Q1 to Q18 in the report. Report: [reports/round-5/T4.md](reports/round-5/T4.md).

1. **One package and one setup step.** The built app plus a setup script. The script makes the root folder from nothing and asks before every download.
2. **What a clean install creates:** the settings files with their defaults; a vault for notes, ready to open in Obsidian; the memory, in its own folder apart from the notes; the conversations, the records and the state; pi's workspace. Propose first, for the chat's review: the vault's layout from the start (the day's notes, projects, task pages, free notes); how the part that is his, and never written to, is kept apart from the part Ladoa writes; and whether one or two ready-made Obsidian views (Bases) are placed in the vault. Every note written from then on has the header of round 4.
3. **It never overwrites.** A root, a vault or a memory that is already there is left as it is, and the script says so.
4. **What is done again by hand on each Mac,** said plainly at the end of the setup: the Claude sign-in, the Venice key, the Super Productivity token, the macOS permissions.
5. **Taking it off:** one command, brought up to date for one root, that lists what it will remove and asks first; his notes and memory are never removed by it.
6. **The list of places from T1, kept true by a test,** and shown in Mission Control.

Stop: chat reviews first, after the proposal in 2 and again after the build.

### T5. The repository

Status: plan accepted (2026-12-20), with his answers Q1 to Q23 and N1 to N4 in the report: a new repository `tamagnoP/Ladoa`, not a fork (`main` and the tag `roamies-original` only); the fork left untouched until T6 is accepted. Not built: T5 comes after T3 and T4. Report: [reports/round-5/T5.md](reports/round-5/T5.md).

1. One main branch that is always the current build. Propose the name and how `round-2`, `next` and `local-only` end (as tags).
2. The merged branches, listed, and removed from the owner's fork only after his yes to the list. Never a branch of the original project.
3. Short current documents: what Ladoa does today; what is decided; how to install; how to work on it. The long history (`LOCAL-ONLY.md`, `ROADMAP.md`, the round reports) moved to an archive folder, nothing deleted.
4. `CLAUDE.md` keeps every guarantee word for word.
5. The one clean main branch is built so that none of the owner's commits carries his real address; the original author's commits keep his. Shown to the owner as a plan first.

Stop: owner's yes for the lists, then chat reviews first.

### T6. A clean install on the Mac mini, as the proof

Status: open. Needs T5 merged.

Written here so the order is clear; the Mac mini's session does it, from the install document alone, on a Mac where no build of ours was ever installed. It writes down every place where the document was not enough. This Mac then fixes the document and the script, and the mini tries again from nothing.

Stop: chat reviews first.

### T7. The private repository (plan only)

Status: open. Needs T6 accepted.

How the repository becomes private while the design chat can still read it, and what goes to a friend who gets a copy (the source and the licence go with it under the AGPL). Plan only.

Stop: owner's yes.

## Not in this file

After this round: the parked steps of round 4, and the Mac mini's building steps (M2 to M5), on the clean, renamed code.

After T6 (the owner, 2026-12-22): the setup guide's restyle, the "side by side" look of his T1 answer. It waits until T6 is done.
