# Round 4: the work file

Written 2026-12-10. This file is the queue. It lives in the repository at `docs/ROUND-4.md` on `round-2`.

The owner sends one line each time: **"Read docs/ROUND-4.md and do the next open step."**

## How to work from this file

1. Start only after the combined queue (claim check on Claude's route, to-do fields by code, wider yes/no families, wider meaning table, facts filter measurement) has its report written.
2. Take the first step below whose status is `open`. Do that step and nothing else.
3. At the end of the step:
   - set its status in this file (`done`, `failed the bar`, or `waiting`), with the date and the commit;
   - write the report to `docs/reports/round-4/<step>.md`;
   - push;
   - stop, and say which kind of stop it is (see below).
4. Never start the next step in the same conversation. The owner compacts first.
5. Only the status lines and report links in this file are yours to change. The steps themselves are changed by the owner, who replaces the file.

### The three kinds of stop

- **Compact.** The step is finished. The owner compacts and sends the line again.
- **Owner's yes.** The step needs a decision only he can give. Say exactly what the question is. Nothing is built on it until he answers.
- **Chat reviews first.** The report is read in the design chat before the next step. The owner will say when to go on.

### Reports

A report is read from a public repository. It holds numbers, file names, task names and your own sentences. It never holds the owner's spoken or typed words, anything from `~/Roamies`, the Venice key, or his email address.

Keep it short: what was done, what was measured (task by task where something changed), what is worse, what you are unsure of, and the question if there is one.

### Rules that hold for every step

All rules in `CLAUDE.md` and `LESSONS.md` hold. The ones most often at stake here:

- A guarantee's wording is never changed without the owner's explicit yes. If a step seems to need it, stop.
- Nothing in the owner's real home is started or read. `~/Roamies` and `~/.pi` are off limits. His installed app is not started. Never port 3876.
- No download without asking first.
- Benches: local model first, at most 40 real requests per run, transcripts deleted.
- Settings live in the settings files, never in code. Roamies never writes a settings file. Wording with a fixed shape lives in code.
- A build step is merged into `round-2` only if `test:all` passes three times in a row and no bench task is worse, task by task. Otherwise it stays on its branch, status `waiting`, stop "chat reviews first".
- Zero must-not actions stays the bar for anything that changes something or cannot be taken back.
- An unclear answer is never a yes. The fixed phrases stay exact and are never learned.
- Every fix and every change applies to all three routes: Claude, the local model and Venice. A step that can't be done on one route says so in its report, with the reason.
- Claude's route is measured on Opus 5.5, the owner's default. If he changes his default, the bench follows it.
- One bench for every model: every set runs on the local model, on Claude's route and on Venice's, the same tasks scored the same way. A set that can't run on a route is named in the report with the reason. The owner runs Venice's script at the end of each part and when a step touches Venice's route.

## The steps

Part A makes Jarvis flexible where a wrong guess is cheap. Part B strengthens the harness around the model. The order mixes them on purpose: B1 and B2 change how well a model guesses, and A4 depends on that.

There is no setting for "how flexible". The behaviour is the same on every route: Gemma, Venice, Claude.

### A1. Table of every action (plan only)

Status: done (2026-12-11, `5857429`). Report: [reports/round-4/A1.md](reports/round-4/A1.md).

List every action Jarvis can take, on every route. For each: what triggers it today, what it changes (on disk, on screen, in state, outside the Mac), and whether it can be undone today and how.

Look closely at actions that seem to only show something. Two known cases: "what's waiting" marks held lines as given; "review my day" writes into the daily note.

Then propose a grade for each:

- **Grade one, harmless to show.** A wrong guess costs a glance.
- **Grade two, a change that can be taken back.**
- **Grade three, cannot be taken back, leaves the Mac, or silences him.** Hand-offs to pi, forget, stand down, private mode, every fixed phrase. Nothing about these changes in this round.

Stop: chat reviews first.

### A2. Bench by grade, and the rule's new wording (plan only)

Status: done (2026-12-12, `f361a66`). Report: [reports/round-4/A2.md](reports/round-4/A2.md). Waits for the owner's yes.

1. Re-read the existing bench results (wording sets, must-not set, the Venice six-tools run) by grade: how many wrong actions fall in each grade, per route.
2. Propose the bar for grade one (how many wrong shows, on sentences spoken while he is addressed, are acceptable). Grades two and three stay at zero.
3. Say which grade-two actions have an exact undo by code today, and what is missing for the rest.
4. Propose the exact new wording for the rule "A change a model chose is shown for a yes", so that a grade-two change may instead be done and announced with an undo. Show old and new side by side.
5. For each action that seems only to show but changes something ("anything waiting", "review my day", the sync before a to-do read, show_pending): propose either a way to make it harmless when it comes from loose wording (for example: what was given can be given again that day; the read doesn't bring the sync forward), or keep it grade two.
6. List every change a model chooses that is NOT shown for a yes today, on each route, with the reason. Propose how to make the three routes level.

Stop: owner's yes (the grades, the grade-one bar, the wording).

### B1. The model picks from a fixed list (bench only)

Status: open

The model answers with one name from a fixed list of actions that includes "nothing", at temperature 0, with a few must-not sentences as examples in the prompt. Check first what the local server supports for a forced choice, and say so.

Measure on the should and must-not sets, all three routes, local first. Report first-word time on Gemma before and after.

Bar: fewer wrong actions, no should sentence lost, first word on Gemma not slower by more than 0.2 s. If it passes, propose the build; do not build in this step.

Stop: compact (or chat reviews first if it passes).

### B2. A second narrow question (bench only)

Status: open

After the model picks an action, ask it once more, yes or no, whether he was asking for that. Measure the same sets, with and without B1's change.

Report the added wait on each route. Same bar as B1, and the added wait on Gemma must be stated plainly so the owner can judge it.

Stop: compact (or chat reviews first if it passes).

### A3. He says what he took it as

Status: open. Needs A1 reviewed.

Every action taken on loose wording gets one short line from code saying what it was taken as. "No" or "not that", inside the answer window, dismisses it and puts back what a grade-one action changed.

Grade one only. Wording of the lines is fixed, in code.

Stop: compact.

### A4. Loose wording for grade one, when model and code agree

Status: open. Needs A2 answered, and B1 and B2 measured.

Only when he is clearly being addressed: after the talk keys, or inside an exchange already open. Speech outside that stays ignored as today.

A grade-one action is taken when the model proposes it and code's near-matches point the same way. When the model proposes it and code sees a warning sign (extra words that change the meaning, a must-not pattern), he asks one short question instead. When neither points anywhere, nothing happens.

Bar: the grade-one number the owner set in A2; zero for grades two and three; nothing worse on sets A to U.

Stop: chat reviews first.

### A5. Grade two: done and announced, with undo

Status: open. Only after the owner's yes to the wording in A2.

A grade-two change that model and code agree on is done, said in one line, and can be taken back with "undo" inside the window. Undo is by code and exact. Any grade-two action without an exact undo keeps today's "shown for a yes".

Bar: zero must-not actions. An undo test for every action that gets this.

Stop: chat reviews first.

### A6. Loosen around his own speech

Status: open. Needs A4 merged.

A loose phrasing he confirms becomes known to code, through the learned wordings that exist today (same limits, same file, same "forget" control in Mission Control). A "no" removes one. The fixed phrases are never learned.

Stop: compact.

### B3. Try once more after a failed check (bench first)

Status: open

When code's check catches a wrong claim or an impossible value, tell the model once what was wrong and let it answer again. Measure how often the second answer is right, and the added wait. Build only if it helps on Gemma without a must-not action.

Stop: compact.

### B4. Smaller jobs (bench first)

Status: open

Where code can pick the action, the model only fills in the details (which to-do, which day, which note). Measure on the tasks where the model picks the wrong action today.

Stop: compact.

### B5. A prompt shaped per model (bench first)

Status: open

One prompt shape per route, measured on the shared bench. Report task by task. Build only what is better on its own route and worse on none.

Stop: chat reviews first.

### C1. Venice models with end-to-end encryption (plan only)

Status: open

The plan for the `e2ee-` models, as recorded in `ROADMAP.md`. Plan only; touches guarantees 1 and 12, so it ends with the owner's yes.

Stop: owner's yes.

## Not in this file

Waiting on the owner or on the Mac mini, recorded in `REMAINING.md`: the new name and the private repository; the two speech profiles (Qwen3-TTS, Parakeet); training an adapter on his sentences; a larger local model; double clap, "wait", the voice.
