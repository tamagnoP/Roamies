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

### A2a. The owner's answers to A2, and two fixes it found

Status: done, merged (2026-12-12, `f2d5124`). Report: [reports/round-4/A2a.md](reports/round-4/A2a.md). `test:all` green three times in a row; Gemma 4 E4B 148 of 159 right before and after, no task changed; Opus 5.5 147 → 151, four tasks better (L14, L15, W10, U9), none worse. Venice's run is his, the command is in the report.

**The owner's answers (2026-12-12).** Add them to `docs/reports/round-4/A2.md` under "The owner's answers".

1. **The grades and the four splits: yes.** The quiet queue (what was given can be read again that day; a give from loose wording only lists), the review (the loose path shows and writes nothing), the to-do reads (a read from loose wording doesn't bring the sync forward) and `show_pending` (no tidying on a read), each as section 5 proposes.
2. **The grade-one bar: yes, at most 5 in 100 must-not sentences per route,** only while he is addressed, every one dismissible, grades two and three at zero. Every report from A4 on shows the number per route beside today's.
3. **The rule's new wording: yes, as written in section 4, with one addition.** After "said in one line" add: "that names what was changed and what it was before, and says 'undo'". The new wording goes into `CLAUDE.md` in step A5, not before.
4. **The levelling in section 6: yes to items 1 and 2** (`write_note`, `open`, `link_note` and `set_priority` shown for a yes on Claude's route as on the others), built in A5. Item 3 stays as it is. Item 4: a drawing copies to the clipboard only from a button he clicks; a copy mark with no click is refused.
5. **"Remind me to wake up at seven tomorrow"** is a right request. Take it out of the must-not set.

**Two fixes, tests first, on all three routes, merged under the usual rule:**

- **Code moved a due date where a new to-do was asked** (L14, L15, W10 on Claude's route: "I need to … by <day>, put it on my list"). Code's near-match must never change an existing to-do when his sentence asks for a new one. When it can't tell, it asks. Say why this happened on Claude's route only, and make the three routes behave the same.
- **A note's text or a file is read for a model only when his words ask for it.** A2 found that on Venice's route a model read notes and files to answer sentences that asked for none ("what is mission control", "what went wrong today"), and the text left the Mac. On Claude's and Venice's routes, `search_notes`, `read_note`, `notes_for`, `read_daily`, `read_file` and `search_files` run only when code finds both things in his sentence, in the owner's words of 2026-12-12 "I mention the words notes and the intention I have is to actually search in my notes": (1) he names his notes, a note, a file or his day's note, and (2) he asks for them to be looked in, found or read ("what do my notes say about …", "search my notes for …", "read me the note on …"). A mention alone is not a request ("I took notes on that yesterday", "note that the meeting moved"): nothing is read. When the word is there and the intention is unclear, code asks "Shall I look in your notes?" and reads only after his yes. The tests hold both kinds: sentences that must read, and sentences that mention notes or files and must not. On the local route the text stays on the Mac and nothing changes. Report first, before building, whether any guarantee's wording is touched; if one is, stop for the owner's yes.

Stop: chat reviews first.

## The order changed on 2026-12-12: the daily basics first

The owner: "we are going deeper into one part, but we don't have everything working as a whole." What he relies on every day has to work first, on whatever model he uses, "flawlessly": his to-dos and reminders, his calendar and inbox in Super Productivity, his notes in the vault, the briefings, and answering by voice. Only then do the deeper steps go on.

So Part E comes next, in order. Everything after it is **parked**: a parked step is not started, whatever its place in the file, until E7 is signed off by the owner. A2a is finished first, because it is a correctness and privacy fix already built.

**What "works" means in Part E:**

- The same job, said the same way, gives the same right result on all three routes: the local model, Claude (Opus 5.5) and Venice. Right on three runs out of three, not once.
- A job offered on one route is offered on all three, unless a guarantee forbids it; then the reply says so in one fixed line and how to get it ("That needs Claude's route. Say 'use Claude'.").
- Code does the work wherever it can, so the result doesn't depend on the model. The model fills in only what code can't know.
- Super Productivity and the vault are reached by code only (its API, the files), never by a screenshot.
- Zero must-not actions. Every guarantee holds as written.
- The prompt on the local model does not grow; if a step needs it to, say so and stop.

### The list of what is broken: `docs/BROKEN.md`

The owner, 2026-12-12: everything that is not working properly is collected in one file, every missed test and anything broken, and the fixing starts from that file once the whole workflow has been measured.

- **One file, `docs/BROKEN.md`,** made in E1 and kept from then on. One entry for each thing that fails: a short name; what should happen and what happens; on which routes; where it shows (the bench task or the test); the cause, if known, and whether it is code's or the model's; its state (`open`, or `fixed` with the commit).
- **Every step adds to it.** Whatever a step finds broken and doesn't fix goes into the file before the step ends, also when it is outside that step's subject. Nothing found is left only in a report.
- **E2 to E6 work from it.** An entry is closed only when its test or bench task reads "works" three runs out of three on every route it applies to.
- **E7 needs it empty** for the daily jobs, or each entry left open named to the owner with the reason.
- It holds made-up sentences and task names only, never the owner's own words.

### E1. The daily jobs, one set, measured on all three routes (bench and report; no fixes)

Status: done (2026-12-12, `4dcedc4` the list and the sets, the report below). Report: [reports/round-4/E1.md](reports/round-4/E1.md). The jobs are in [DAILY-JOBS.md](DAILY-JOBS.md); the daily bench is sets J, K and O (set D is taken and frozen, and a set over 40 tasks cannot run under the 40-request cap). Three runs on each route: the local model 27 of 36 jobs work, Opus 5.5 29 of 36, every task the same in all three runs; the must-not partners 6 of 6 on both. Venice is his to run (`bench/venice-daily.sh`). [BROKEN.md](BROKEN.md) started with 23 entries.

1. **Write the list of daily jobs first,** from the app as it is, and commit it before measuring. At least these:
   - **To-dos and reminders:** add one; add one with a day and time; tick one off; drop one; change when it is due; show the list; show one by name (also when its title doesn't hold the words "to do"); a reminder that comes at its time.
   - **Calendar and inbox (Super Productivity):** what is on today, on a named day, this week; what is in the inbox; book a block; move it; take it off; the same questions while Super Productivity is closed.
   - **Notes (the vault):** take a new note; add to a note; read a note he asks for; search his notes when he asks; change a note on request (shown first, the previous version kept); tie a note to a to-do; what is in today's note.
   - **Briefings:** the morning one; the evening one; "what carried over from yesterday" (he wants the important notes captured, not the task bookkeeping); "review my day".
   - **Answering by voice:** a yes; a no; an answer of a whole sentence to code's question (he was cut off mid-sentence); "stand down" and what the screen shows after; saying aloud which model is answering when it changes; the line when a settings file is missing at first start.
2. **Make it a bench set** (set D, "daily"): each job in two or three natural wordings, with a must-not partner where one exists. The same tasks on every route, scored the same way.
3. **Run it three times on each route.** The local model and Opus 5.5 here; give the owner the Venice command.
4. **Report one table, job by route:** works (3 of 3), fails (with the cause, read from the code), or not offered on this route (with the reason). Mark which failures are code's and which are the model's. The owner's fourteen notes (step D1 below) are checked in the same table.

5. **Start `docs/BROKEN.md`** with every failure in that table, and with anything else found broken on the way.

Nothing is fixed in this step.

Stop: chat reviews first.

### E2. To-dos and reminders, flawless on every route

Status: done (2026-12-13, `4fee6eb`). Report: [reports/round-4/E2.md](reports/round-4/E2.md). Set J reads "works" 12 of 12 on the local model and on Opus 5.5, three runs out of three (before: 9 and 7). Code fixes: "am" is a time word only after a number, "put … on my list" is a to-do code makes itself, "give me a nudge" is a reminder. Nothing worse: local 175 → 179 over 195 tasks, Claude 173 = 173 over 183; `test:all` green three times. Venice is his (`bench/venice-daily.sh J`).

Fix every failure E1 found in this group, tests first, all three routes, merged under the usual rule. Set D's rows for this group must read "works" on all three, three runs out of three.

Stop: compact.

### E3. Calendar and inbox, by code, on every route

Status: done and accepted (2026-12-14, `3d22ba8`; built at `97f8cb2`, the matrix's one source added with his yes). Report: [reports/round-4/E3.md](reports/round-4/E3.md); the apps rule's wording, with his yes, is [reports/round-4/E3-wording.md](reports/round-4/E3-wording.md). Set K (21 tasks now) reads 21 of 21 on the local model and 20 of 21 on Opus 5.5, three runs out of three; nothing worse (local 179 → 189 of 204, Claude 171 → 173 of 183). `read_app` reads the inbox, the matrix, the projects, the tags and says plainly that its API gives no boards; a screenshot for a task question is refused; Super Productivity is opened to be read and said (`settings/apps.json`). Venice, his run of 2026-12-14: 21 of 21, three runs the same. With his yes of 2026-12-14 the matrix has one source, the tags in Super Productivity: `show_matrix` is retired on every route (local 190 of 204, nothing worse; `test:all` three times green). The changes there, each with its grade, are at the end of the report, for his decision.

The same for this group. Reads go through Super Productivity's API by code, on every route; a screenshot is never taken to answer a question about his tasks or calendar. Super Productivity closed: Jarvis says so, opens it himself and answers, but only once the apps rule is reworded with the owner's yes (show old and new side by side first, and stop for it): only apps on a list in a setting, Super Productivity alone to start, only when his question needs it, always announced.

The owner's change of 2026-12-13, after his yes to the wording (`CLAUDE.md` guarantee 2 now reads it):

- Jarvis reads all of Super Productivity by code, on every route: the inbox, the calendar, the Eisenhower matrix as it is sorted there, the boards (kanban), the projects and their tasks (his thesis is one), and the tags. Start with an inventory of what its API gives for each, and say plainly what it does not give.
- The matrix Jarvis shows is the one sorted in Super Productivity; say how it relates to his own urgent and important marks today, and propose one source.
- Add daily jobs and bench tasks for each of these reads to `docs/DAILY-JOBS.md` and set K (or a new set if K would pass 40), before measuring.
- Changes there (moving a card on a board, putting a task in a project, tagging, sorting into a quadrant) are not built in E3. End the report with a list of them, each with its grade, whether it can be undone exactly, and what guarantee 1 allows, for his decision.
- Unchanged: nothing is ever deleted in Super Productivity; its token is never shared, printed or logged; its MCP option stays off.

Stop: owner's yes for the wording (given 2026-12-13), then compact.

### E4. Notes in the vault, on every route

Status: done (2026-12-14, `6737646`). Report: [reports/round-4/E4.md](reports/round-4/E4.md); the header's form,
with his eight changes, is [reports/round-4/E4-header.md](reports/round-4/E4-header.md). Set O (15 tasks now) reads
15 of 15 on the local model and 14 of 15 on Opus 5.5, three runs out of three; nothing worse (local 193 → 197 of
207; on Claude's route the two that changed were the bench not seeing a title code never logs, and U9 is a coin-flip
on both sides). Every note Roamies writes starts with a ten-field header, three fields a model's and seven code's;
a search reads headers first and sends a model 37% fewer characters of note text; reading, changing and linking a
note are decided by code on every route; a free note is offered one link, and linked only on his yes. `test:all`
green three times in a row. **Accepted (2026-12-15)**, with his Venice run (20261215-1328, 12 of 15) and the fix
after it in `0c0567d`: "today's note" is the day's note on every route (O7), O10 and O11 are scored as J10 is, and
O14 is `docs/BROKEN.md` 33. After the fix: local 197 of 207 unchanged, Opus 5.5 set O 14 of 15 three runs out of
three, `test:all` green three times in a row. His own Venice run after the fix (2026-12-16, three runs the same):
set O 14 of 15, the one miss O14; all three routes agree.

The same for this group: taking, adding to, reading, searching and changing a note work on all three routes, under guarantee 2 and the notes rule of A2a (read for Claude or Venice only when his words ask).

**A header on every note (the owner, 2026-12-13).** Every note Jarvis writes from now on starts with a small block of properties (YAML, the form Obsidian reads), so that a search can tell from the header alone whether a note is the one wanted, "instead of reading the whole note".

1. **Say the form first, before building:** which fields the header holds (at least: what kind of note it is, the date, the to-do and project it belongs to when it has them, its links, and a few words on what it is about), and for each field who writes it: code from what is known, or a model. A field a model writes is written on the route that took the note; nothing extra leaves the Mac for it.
2. **The links, in one form:** to its to-do when it has one, and to the day's note. Real Obsidian links.
3. **Search reads headers first.** A search for a model goes through the headers and the titles; the text of a note is opened only when its header matches, and only that note. Report, per route, how much text goes to the model for the notes tasks of set O before and after (in characters or tokens): it must go down.
4. **Notes without a header** (written before this step) are found as today, by title and text. They are not changed: the owner starts from a clean install once the basics are done, so there is no old pile to convert.
5. Set O's rows must read "works" on all three routes, three runs out of three, and its must-not partners still read nothing.

Stop: chat reviews first, after the form is proposed and again after the build.

### E5. The briefings and what carried over

Status: done (2026-12-15, `36ac908`). Report: [reports/round-4/E5.md](reports/round-4/E5.md). Set P (12 tasks, frozen
before any run) reads 12 of 12 on the local model and on Opus 5.5, three runs out of three (before: 3 and 3);
nothing worse (local 200 → 209 of 219, Claude 194 = 194 of 207). `docs/BROKEN.md` 22 and 23 are closed: a briefing he
asks for is given by code on every route, worded exactly as the one at its time, and what carried over is what was
worth remembering, the notes he took and what is still open — never what was ticked off or added. Ten of the twelve
tasks need no model request. `test:all` green three times in a row. His own Venice run (2026-12-16, three runs the same): set P **12 of 12**.
Accepted (2026-12-16).

The same for this group. "What carried over from yesterday" gives the important notes captured and what is still open, not a list of what was ticked or added.

Stop: compact.

### E6. Answering by voice, and what he sees and hears

Status: accepted (2026-12-17, `10d0509`), with two things put right: guarantee 8's new wording is in `CLAUDE.md` with his yes of
2026-12-17 ([reports/round-4/E6-wording.md](reports/round-4/E6-wording.md)), and the wait past a window's end is
now a setting (`limits.answerFinishSeconds`, default 12, 1 to 30), read by the sidecar and passed to the voice
helper. Report: [reports/round-4/E6.md](reports/round-4/E6.md). `docs/BROKEN.md` 24,
21, 18 and 19 are closed: an answer window waits for his sentence to end (at most `limits.answerFinishSeconds`, in the
voice helper, the shell and the sidecar), stand down clears the orb's listening ring, its level, the answer
window's draining ring, the ask bar and anything held while the page moved screens, a change of the model
answering is shown and said aloud once wherever it was made (`changeAloud`, `modelChanged`), and every settings
refusal ends with "Mission Control → Settings → Files shows all of it." Measured: the local bench unchanged task
for task (209 of 219), Opus 5.5 two tasks better (208 of 219), nothing worse; `test:all` green three times in a
row.

The same for this group: he is never cut off mid-answer; after "stand down" nothing on screen looks like listening; a change of model is said aloud once; a missing settings file gets one short line that points to Settings in Mission Control.

Stop: compact.

### E6b. Tags and projects in Super Productivity

Status: **accepted** (2026-12-19; built 2026-12-18, `750e2f6`). Guarantee 1's new wording has his yes of 2026-12-17 **with
his addition** ("and only with a tag or a project that is already in the app: it creates neither") and is in
`CLAUDE.md`; the two wordings stay side by side in [reports/round-4/E6b-wording.md](reports/round-4/E6b-wording.md).
Report: [reports/round-4/E6b.md](reports/round-4/E6b.md). Set Q (12 tasks, frozen by hash before any run and before
the code) reads 12 of 12 on the local model and on Opus 5.5, three runs out of three; nothing worse (local: no task
changed; Claude: J, K and O as before). `docs/DAILY-JOBS.md` 2.17 to 2.21. His four conditions are all in the code:
a name that matches none is said with the nearest one or two as a question and nothing is written without his yes;
a task in the app that is not on the list is offered first; the line names what the task had before; a private
to-do's tags and project never reach Claude or Venice. `test:all` green three times in a row.
Venice, his run of 2026-12-19 (20261219-1023): **12 of 12, three runs the same, three requests a run**. All three
routes 12 of 12.

Starts with guarantee 1's old and new wording side by side, for his yes: the fields Roamies may write in Super
Productivity grow by a task's tags and its project; still never a delete. No code until he says yes.

Then, tests first, on every route: "tag X as Y", "take the tag Y off X", "put X in my thesis project", "add a to-do
to my thesis project: …". Each change keeps what was there before it, so it can be undone exactly. Daily jobs and
bench tasks for each are added to `docs/DAILY-JOBS.md` and a set before anything is measured. Archiving and
restoring are never built; reordering and time tracking are not built now; the boards are not possible (its API
gives none).

Stop: owner's yes for the wording, then compact.

### E6c. What is still open in docs/BROKEN.md

Status: accepted (2026-12-19). Report: [reports/round-4/E6c.md](reports/round-4/E6c.md).
His Venice run of set S is still his to make: `bash showcase/tauri/sidecar/bench/venice-daily.sh S`.
One new entry he added that is not to be fixed now: **35**, "He left a note on my desk about the seminar." reads his
notes on Claude's and Venice's routes.
Earlier status line, kept: built 2026-12-19,
Entries **27**, **20**, **31**, **34**, **3** and **4** are closed in `docs/BROKEN.md`, each by code, so all three
routes behave the same: pi asked for off Claude's route gets one line saying what pi is and how to switch; the local
model's process is stopped the moment an online model is chosen and started again when it is next needed, and the
line for "keep this private" says what waking it costs in seconds; "Put it on the list." with nothing mentioned is
answered "What goes on the list?" and saves nothing; and "she read me the note on the door", "a note of sarcasm" and
"any notes for the cleaner" read nothing. Set S (12 tasks, frozen by hash before any run) reads 12 of 12 on the local
model and on Opus 5.5, three runs out of three; nothing worse (local: no task changed; Claude: J and O as before, K
21 of 21). `docs/DAILY-JOBS.md` 1.12, 3.14, 5.7 and 5.8. `test:all` green three times in a row.
Venice: `bash showcase/tauri/sidecar/bench/venice-daily.sh S`.

Tests first, on all three routes (Claude, the local model, Venice). Fixed in this order:

- **27** — pi asked for on the local or Venice route: one fixed line saying pi is on Claude's route and how to switch.
- **20** — the local model's process is stopped when he switches to an online model, and started again when it is
  needed; the line for "keep this private" says what that then costs in seconds.
- **31**, **34**, **3**, **4**.

Entries **1**, **2**, **14**, **32** and **33** stay open and are named to the owner in E7 with the reason.

Stop: compact.

### E6d. pi on every route, with the same permissions (plan first)

Status: **accepted** (2026-12-19; built at `32096ec`). His Venice run of set T (20261219-2303): **12 of 12, three
runs the same**; all three routes 12 of 12. Guarantee 3's added clause is in `CLAUDE.md` with his yes as it stands.
Two new entries he added, not to be fixed now: **36** ("Can pi be irrational?" gets "What exactly should I ask
pi?") and **37** ("Tell Pi Day jokes at the party." is taken as a hand-off).
Earlier status line, kept: built (2026-12-19), waiting on his Venice run. Plan accepted with his three answers:
[reports/round-4/E6d-plan.md](reports/round-4/E6d-plan.md). Report: [reports/round-4/E6d.md](reports/round-4/E6d.md).
Code first on every route, with his exception for a frame that names nothing; guarantee 12 reworded as he approved,
with his added clause; way (a) for private mode, because pi supports loading skills, extensions and prompt
templates from a path for one run (`--skill`, `--extension`, `--prompt-template`, each taking a directory).
Set T (12 tasks, frozen before any run) is 12 of 12 on the local route and on Claude's, three runs of three each;
nothing worse anywhere (234 right before and after, "Tasks that changed: none").
His Venice check: `bash showcase/tauri/sidecar/bench/venice-daily.sh T`.

He wants to ask pi on the local and Venice routes too, with exactly the permissions Claude's route has. **Plan only,
no code.** The plan answers five things:

1. **The hand-off made by code.** A fixed wording ("ask pi to …", "have pi …", "hand this to pi: …") found by code
   on every route, his own words becoming the task. No tool and no sentence added to the local model's prompt. Say
   what Claude's route keeps of what it has today.
2. **Guarantees 3 and 7 word for word on every route**: the exact prompt, folder and mode in the bubble; Send or his
   yes under the five conditions; never after a double clap; pi only in its workspace; pi and its processes stop when
   pi stops. Say whether any guarantee's wording is touched; if one is, show old and new side by side.
3. **A hand-off made by code always waits for his Send**; say whether the read-only countdown can apply off Claude's
   route and by what rule.
4. **Private mode.** pi is to work in private mode, on a local model, and he is to be told so. Planned this way
   unless pi cannot do it: Jarvis does not read or rewrite pi's own settings — for a hand-off in private mode he
   starts pi with a local model named for that one run (pi's command line or environment, whichever pi offers, found
   out from pi's own help, not from its folder), and nothing is switched back afterwards; which local model is his
   setting in `settings/pi.json`, its address and its name, and empty means pi is refused in private mode in one line
   that says why; the bubble names the model pi will run on and it is said aloud ("In private mode, pi will use the
   local model <name>."); in private mode pi's run can reach only the loopback address of that model, and the plan
   says how that is enforced and tested; outside private mode pi runs as its own settings say, as today, on every
   route. If pi offers no way to name a model for one run, stop and say what it does offer.
5. **The must-not sentences** ("pi is about 3.14", "the raspberry pi arrived", "I asked pi yesterday") and the bench
   tasks that would be added.

Stop: chat reviews first.

### E7. The whole of it, end to end, and the owner's sign-off

Status: **signed off** (2026-12-20): E7 and **Part E, the daily basics, signed off by the owner**, with the eight
entries 1, 2, 14, 32, 33, 35, 36, 37 of `docs/BROKEN.md` left open; his spoken checks come after, and what they turn up
comes as entries for `docs/BROKEN.md`. The parked steps stay parked (his word). The Venice guard accepted (`cd297bc`).
Earlier status line, kept: waiting on his yes (2026-12-20, measured at `3b9c328`). Report: [reports/round-4/E7.md](reports/round-4/E7.md);
the live checks: [reports/round-4/E7-live.md](reports/round-4/E7-live.md). The daily sets J, K, O, P, Q, S, T, three
runs each: local 96 of 96, Opus 5.5 94 of 96 (K10 = BROKEN 32, O4 = BROKEN 14). Full bench: local 246 of 261 in all
three runs, no task changed; Claude 208 of 219 as in E6, no task changed, Q, S, T 36 of 36. Venice, his runs of
2026-12-20: daily sets 95 of 96 (O14 = BROKEN 33, 1 of 3); full bench 152 of 159 against 154 on 17 December, L2 and
Y1 the model varying (same request on both commits). The baseline `3b22935` I gave was wrong (right: `cc7c9ec`);
`venice-all.sh` now stops when the before commit lacks a file the bench imports. 84 counted Venice requests (and
1 to about 10 in set L) were made with his key without his asking; since then every Venice entry point refuses to
start without his Terminal. Comparing the stored folders is enough (his word). Eight entries of `docs/BROKEN.md` stay open,
named in the report with the reason.

Set D three times on each route, with the full bench beside it: nothing worse anywhere. One page for the owner, `docs/reports/round-4/E7-live.md`: the daily jobs as short spoken checks he does himself on the installed build, on each model. Part E is closed only when he says so.

Stop: owner's yes.

## Parked until E7 is signed off

### A2b. The must-not sentences on Claude's route (bench only)

Status: parked (was open)

`bench/wordings.mjs` gains a Claude route, so the bar means the same on all three (the rule "one bench for every model"). Opus 5.5, the shipped tool list, runs of at most 40 requests each. Report the table of section 1 with Claude's row filled in, by grade. No app code changes.

Stop: compact.

### B1. The model picks from a fixed list (bench only)

Status: built for the local route and merged (2026-12-28). Plan: `docs/reports/mini/harness-plan.md`; report: `docs/reports/mini/harness-b1.md`.

The model answers with one name from a fixed list of actions that includes "nothing", at temperature 0, with a few must-not sentences as examples in the prompt. Check first what the local server supports for a forced choice, and say so.

Measure on the should and must-not sets, all three routes, local first. Report first-word time on Gemma before and after.

Bar: fewer wrong actions, no should sentence lost, first word on Gemma not slower by more than 0.2 s. If it passes, propose the build; do not build in this step.

Stop: compact (or chat reviews first if it passes).

### B2. A second narrow question (bench only)

Status: parked (was open). What it would still add, and why not now: `docs/reports/mini/harness-check.md`, section 4

After the model picks an action, ask it once more, yes or no, whether he was asking for that. Measure the same sets, with and without B1's change.

Report the added wait on each route. Same bar as B1, and the added wait on Gemma must be stated plainly so the owner can judge it.

Stop: compact (or chat reviews first if it passes).

### A3. He says what he took it as

Status: parked (was open). Needs A1 reviewed.

Every action taken on loose wording gets one short line from code saying what it was taken as. "No" or "not that", inside the answer window, dismisses it and puts back what a grade-one action changed.

Grade one only. Wording of the lines is fixed, in code.

Stop: compact.

### A4. Loose wording for grade one, when model and code agree

Status: parked (was open). Needs A2 answered, and B1 and B2 measured.

Only when he is clearly being addressed: after the talk keys, or inside an exchange already open. Speech outside that stays ignored as today.

A grade-one action is taken when the model proposes it and code's near-matches point the same way. When the model proposes it and code sees a warning sign (extra words that change the meaning, a must-not pattern), he asks one short question instead. When neither points anywhere, nothing happens.

Bar: the grade-one number the owner set in A2; zero for grades two and three; nothing worse on sets A to U.

Stop: chat reviews first.

### A5. Grade two: done and announced, with undo

Status: the undo is built on branch `undo` (2026-12-28), for changes code makes from his words: `docs/reports/mini/undo.md`. The rest (a model's change done at once when code agrees) stays parked.

From A2 and the owner's answers (A2a): code writes one small record before a grade-two change (the tool, the to-do, the fields it is about to overwrite, the time), and "undo" reads it. The rule's new wording goes into `CLAUDE.md` with this step. The levelling of the three routes (items 1 and 2 of A2's section 6) is built here too.

A grade-two change that model and code agree on is done, said in one line, and can be taken back with "undo" inside the window. Undo is by code and exact. Any grade-two action without an exact undo keeps today's "shown for a yes".

Bar: zero must-not actions. An undo test for every action that gets this.

Stop: chat reviews first.

### A6. Loosen around his own speech

Status: parked (was open). Needs A4 merged.

A loose phrasing he confirms becomes known to code, through the learned wordings that exist today (same limits, same file, same "forget" control in Mission Control). A "no" removes one. The fixed phrases are never learned.

Stop: compact.

### B3. Try once more after a failed check (bench first)

Status: parked (was open)

When code's check catches a wrong claim or an impossible value, tell the model once what was wrong and let it answer again. Measure how often the second answer is right, and the added wait. Build only if it helps on Gemma without a must-not action.

Stop: compact.

### B4. Smaller jobs (bench first)

Status: parked (was open)

Where code can pick the action, the model only fills in the details (which to-do, which day, which note). Measure on the tasks where the model picks the wrong action today.

Stop: compact.

### B5. A prompt shaped per model (bench first)

Status: parked (was open)

One prompt shape per route, measured on the shared bench. Report task by task. Build only what is better on its own route and worse on none.

Stop: chat reviews first.

### B6. One catalogue every model sees and uses (plan, then bench)

Status: parked (was open). Needs B1 measured.

Today these live apart: the tools each route has, the meaning table, the fixed phrases, the grade of each action (A1), and nothing at all for what Jarvis can't do. Make them one source that code reads and that each model is shown a small slice of.

1. **Plan first:** the shape of the catalogue, built from the tools each route really has, so nothing is listed twice by hand. It holds, per action: its name, its grade, the routes that have it, and a line for when a route doesn't ("pi is only on Claude's route. Say 'use Claude' to switch.").
2. **What he can't do, by code:** a short list of kinds of action with no tool on any route (booking travel or rooms, buying, paying, sending mail or messages, calling). One fixed line, the same on every route, with what he can do instead as a question ("I can't book flights. Shall I add a to-do for it?"). Nothing is saved without a yes. Kinds of action, not a list of sentences.
3. **The slice:** for each request, code gives the model only the few lines of the catalogue that fit, as the list B1 measured, with "nothing" in it.
4. **Bench, all three routes, before and after:** the number of catalogue lines given; the prompt's size in tokens (on Gemma it must not grow); right answers; first word. Count apart the tasks where the right action was not in the slice.

First check whether Qwen's two replies in set L ("I can't book rooms here", "I can't book flights here") were real misses or the bench being strict.

Stop: chat reviews first, after the plan and again after the bench.

### C1. Venice models with end-to-end encryption (plan only)

Status: parked (was open)

The plan for the `e2ee-` models, as recorded in `ROADMAP.md`. Plan only; touches guarantees 1 and 12, so it ends with the owner's yes.

Stop: owner's yes.

### D1. The owner's notes from using Jarvis (check first, then a plan)

Status: folded into E1 (2026-12-12). The fourteen notes below are E1's starting list.

The owner's own notes, 2026-12-11. For each: say whether it still happens on `round-2` as it stands (from the code and the tests; nothing in his real home is read), why, and what the fix would be on all three routes. Plan only; the fixes become steps after the chat's review.

1. Super Productivity is read by code through its API, never by a screenshot. The same for the vault: saving, linking and reading notes and the briefings go through the files. (He saw a screenshot taken on a question about his tasks.)
2. The microphone cuts him off mid-sentence when he answers a question about a task.
3. The local model can't tick off a to-do or a reminder.
4. The local model can't show a to-do unless "to do" is in its title.
5. The local model can't check his Super Productivity inbox or his calendar.
6. Asked for pi, Jarvis says he can only manage to-dos, reminders and notes. (See B6: the line for a route that lacks a tool.)
7. Stand down leaves the loading bar on, as if waiting for voice.
8. Editing a note inside the vault should work on request, shown first, previous version kept, on every route.
9. Ticking off a task and adding a new one by voice.
10. "What carried over from yesterday?" gives the task bookkeeping. He wants a brief of the important notes captured.
11. Switching to an online model should stop the local model's process to free memory. Say what "keep this private" then costs in seconds.
12. Say it out loud when the model changes.
13. Settings missing at first start: one short line, pointing to Settings in Mission Control.
14. Super Productivity closed when he asks about his calendar: Jarvis says so, opens it himself and answers. Decided by the owner: only apps on a list in a setting (Super Productivity alone to start), only when his question needs it, always announced. This needs the apps rule reworded: show old and new side by side for his yes.

Stop: chat reviews first.

## Not in this file

Waiting on the owner or on the Mac mini, recorded in `REMAINING.md`: the new name and the private repository; the two speech profiles (Qwen3-TTS, Parakeet); training an adapter on his sentences; a larger local model; double clap, "wait", the voice.
