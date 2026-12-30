# Mini 1: the work file for the Mac mini

Written 2026-12-20. This file is the queue for the Mac mini. It lives in the repository at `docs/MINI-1.md` on the branch `mini`.

The owner sends one line each time: **"Read docs/MINI-1.md and do the next open step."**

## Two Macs, one repository

The MacBook Air and the Mac mini build at the same time. The Air works on `round-2` and finishes the daily basics (round 4, step E7). The mini works here, on improvements taken from the original project (KenKaiii/Roamies) since the fork left it on 2026-11-11.

- **The mini works on the branch `mini`, or on branches made from it.** It never merges into `round-2` and never pushes to it. That happens later, when the owner says so, one merge at a time.
- **Nothing is merged from the original project.** Its changes are read as ideas and built our way, one at a time. Nothing is ever pushed to KenKaiii/Roamies.
- **To read the original's changes,** fetch it read-only into this clone (`git fetch https://github.com/KenKaiii/Roamies main`); do not add it as a remote that can be pushed to.
- **When `round-2` moves,** the owner will say when to bring it into `mini`. Do not do it unasked.
- **Guarantees.** Only one Mac at a time proposes a change to a guarantee's wording. If a step here seems to need one, stop and say so; never write it first, also when it only tightens.

## How to work from this file

1. Take the first step below whose status is `open`. Do that step and nothing else.
2. At the end of the step: set its status here (`done`, `failed the bar`, or `waiting`) with the date and the commit; write the report to `docs/reports/mini/<step>.md`; add what you found broken and did not fix to `docs/BROKEN.md` (entries from this Mac are numbered M1, M2, …, so the two Macs never clash); push; stop, and say which kind of stop it is.
3. Never start the next step in the same conversation. The owner compacts first.
4. Only the status lines and report links in this file are yours to change.
5. Every step ends pushed, with the commit `origin/mini` (or the step's branch) points to as the last line of the reply.

### The three kinds of stop

- **Compact.** The step is finished.
- **Owner's yes.** A decision only he can give. Say exactly what the question is.
- **Chat reviews first.** The report is read in the design chat before the next step.

### Rules that hold for every step

All rules in `CLAUDE.md` and `LESSONS.md` hold. The ones most often at stake here:

- Nothing of the owner's is touched: his home, his apps, his tokens. The app is not installed or started on this Mac. Never port 3876. No download without asking first.
- Tests first. A build is finished only when `npm run test:all` passes three times in a row and no bench task is worse, task by task, on the local model and on Claude's route (Opus 5.5, at most 40 requests a run). Venice is the owner's to run: give him the command.
- **From 2026-12-28 (the owner), per branch:** the bench once with both scores, the three trap sets, the everyday set, `test:all` once, Claude's daily sets once under 40 requests. Zero wrong changes on the trap sets stays the bar. If one run looks odd, that part is run again, and it is said. Three full rounds run only once, on the final merged `mini` before the install; no fresh sentences from the chat until then.
- **Checkouts (the owner, 2026-12-28):** none in his home folder. Any further one goes under `~/Documents`, and he is asked first.
- Every fix applies to all three routes. A step that can't be done on one says so, with the reason.
- The prompt of the local model is not changed in this file's steps, unless a step says so. (One sentence added to it cost two tasks in round 4.)
- Settings live in the settings files, never in code. Roamies never writes a settings file.
- Reports go to a public repository: numbers, file names, task names and your own sentences only.

## The steps

### M1. What the original changed, read against our code (plan only)

Status: done 2026-12-20 (`e490528`), report `docs/reports/mini/M1.md`. Accepted by the owner, 2026-12-20.

Read the original's commits since 2026-11-11 (183 of them at 2026-12-13, version 0.1.63). For each of the six groups below, say: what the original changed and why; whether our code still has the same fault or lacks the same thing (name the file and lines); what the fix would be here, on all three routes; which of our files it would touch; and whether a guarantee is in its path.

1. **Its safety fixes:** the CodeQL alerts it fixed in late November, "bound shell-name analysis and block incomplete checks", "make shell replacement patterns unambiguous" (2026-12-13), and any other change to what a command, a path or a tool call is allowed to do.
2. **The voice never reads out a model's thinking** when it leaks into a reply.
3. **The microphone:** the picked microphone and its buffer checks kept across restarts; the fixes to listening that starts by itself.
4. **Leaner prompts and tool descriptions, and lower use at rest.** Report sizes: ours and theirs, in tokens and in megabytes.
5. **Tool calls that arrive malformed:** near-JSON steps, repeated bad calls named and stopped.
6. **Good and Wrong ratings for replies,** and what is learned from them.

End with an order to build them in, the safety fixes first, and for each: small, medium or large; and which files the Air is likely to be working in at the same time (the core of `sidekick.mjs`, `checks.mjs`, the local prompt), so the two Macs stay apart.

Nothing is built in this step.

Stop: chat reviews first.

### M2. The safety fixes

Status: built 2026-12-21 (`8abbf14`, `4296d74`), waiting for the chat's review before the merge into `round-2`; report `docs/reports/mini/M2.md`. A name ending in a runnable extension is never an app name, on every platform (the original's longer list). Two questions at once: first come, first served, by his choice of 2026-12-20 (BROKEN M8 fixed). `test:all` three times in a row, local bench 245 of 261 and Claude's daily sets 94 of 96, nothing worse.

Build what M1 found for group 1, each fix with a test that fails on our code as it is and passes after. Where the original closed a hole we do not have, say so and build nothing. No guarantee is loosened; if one has to be reworded to stay true, stop first.

Stop: chat reviews first.

### M3. Thinking is never read aloud

Status: done 2026-12-20 (`76c12ee`): one filter (`think.mjs`) for Gemma's channel form, `<think>`, `<thinking>` and `<thought>`, split tags included, where a model's text enters the app: Claude's route (`agentstream.mjs`, the reply and the side calls), the local and Venice routes (`lite.mjs` `liteRequest`) and the local side calls (`localroute.mjs` `oneShot`). Thinking is dropped, not shown. Tested in `test/think.test.mjs`. Review fixes 2026-12-20: of Gemma's channels only `thought` (the one name in the pinned template) is thinking, an answer in any other channel is kept without its markers; nested blocks drop whole. Local bench 245 of 261, task for task and reply for reply as before. BROKEN M6 and M7 recorded.

On every route, and for every voice. Tests with replies that carry thinking in the forms the three routes can produce.

Stop: compact.

### M4. The microphone across restarts, and listening that starts by itself

Status: first part done 2026-12-20 (`bfcc7e7`): a take that ends before its tail closes the mic (BROKEN M2). The rest waits until the Air has renamed the app (his word, 2026-12-20): the Windows click check (BROKEN M4) and the built-in mic fallback (BROKEN M5).

The voice helper and the shell. The Air changed both in round 4 (step E6: the answer window waits for his phrase to end); bring `round-2` in first if the owner says so, and keep guarantee 8 word for word. What can only be confirmed by ear goes on a short list for the owner.

Stop: chat reviews first.

### M5. Tool calls that arrive malformed

Status: waits until the Air has renamed the app (his word, 2026-12-20).

Caught, named in one line, and stopped after a set number of tries (a limit in a settings file). Nothing is done on a guess at what the call meant.

Stop: compact.

### M6. Leaner prompts and lower use at rest (measure, then propose)

Status: waits until the Air has renamed the app (his word, 2026-12-20). The original's sizes stay unmeasured (no download of its package); use at rest is measured on the Air later, since the app is not started on this Mac.

Measure first: the prompt of each route in tokens, and the app at rest in megabytes, as M1 reported. Propose what to cut and what each cut would save. **Build nothing that changes a prompt in this step:** the Air's parked steps change the prompts too, and the owner decides which Mac does it.

Stop: owner's yes.

### M7. Good and Wrong ratings for replies (plan only)

Status: waits until the Air has renamed the app (his word, 2026-12-20).

A plan: how he rates a reply (a phrase, a click), what is kept, where, and what Jarvis does with it, next to what exists already (learned wordings, sentence shapes). Nothing is learned from a rating without his yes; the fixed phrases are never changed by one.

Stop: chat reviews first.

## Not in this file

Next for this Mac, recorded in the owner's notes and added here when their turn comes: "Claude Code needs you" told by Jarvis; notices about the Mac itself (battery, sleep); a presence in the notch; what an answer costs, in the bench; the inventory for the strip-down.
