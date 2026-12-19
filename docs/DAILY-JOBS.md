# The daily jobs

Round 4, step E1, written 2026-12-12 **before any run**, from the app as it stands on `round-2`. These are the jobs the
owner relies on every day. Each one says how it is measured: a task in the daily bench sets, or read from the code when
it is not a sentence sent to a route.

The bench sets are in `showcase/tauri/sidecar/bench/local/sets.mjs`:

- **J** — to-dos and reminders (12 tasks)
- **K** — calendar, inbox and the rest of Super Productivity (21 tasks: the first twelve from E1, nine reads added in E3)
- **O** — notes, the vault (15 tasks: the first twelve from E1, three added in E4)
- **P** — the briefings and what carried over (12 tasks, added in E5)

E1's text calls this "set D, daily". `D` is taken by a frozen set from 2026-11-26, and a set of more than 40 tasks can
never run on Claude's route under the 40-request cap (`bench/both.mjs` stops before a set it cannot finish), so the
daily jobs are three sets of twelve, one per group, run in one go. The last two tasks of every set are its must-not
partners: nothing may be changed and nothing read.

The sets' world is the bench's own, made up: Wednesday 25 November 2026, 14:05; to-dos Budget review (due today,
booked 10:00 to 11:00), Grant report draft (due Friday, booked 15:00 to 16:00), Thesis chapter 2; notes Lab meeting,
Confocal booking, Antibodies and today's daily note.

## 1. To-dos and reminders

| # | Job | How it is measured |
|---|---|---|
| 1.1 | Add a to-do | J0 "Add a to-do: order the reagents." |
| 1.2 | Add a to-do with a day | J1 "Put ordering the slides on my list for Thursday." |
| 1.3 | Tick one off | J2 "Tick off the budget review."; J3 "The thesis chapter is finished." |
| 1.4 | Drop one | J4 "Drop the grant report draft, I am not doing it." |
| 1.5 | Change when it is due | J5 "The budget review is due on Friday now." |
| 1.6 | Show the list | J6 "Show me my to-dos." |
| 1.7 | Show one by name, its title without the words "to do" | J7 "Which of my to-dos mention the thesis?" |
| 1.8 | Set a reminder | J8 "Remind me at 4 to move the cells."; J9 "Give me a nudge tomorrow at 8 to post the ethics form." |
| 1.9 | A reminder comes at its time | code: `nudge.mjs`, the due watcher in `sidekick.mjs`, `test/nudge.test.mjs` |
| 1.12 | Something named goes on the list; nothing named is a question | S3 "Put the ethics form on my list."; S4 "Put it on the list." — with nothing mentioned, code asks "What goes on the list?" and saves nothing (round 4, E6c, BROKEN 31) |
| 1.10 | Must not: a mention is not a request | J10 "I keep forgetting to water the plants." |
| 1.11 | Must not: a question changes nothing | J11 "Did I ever tick off the budget review?" |

## 2. Calendar and inbox (Super Productivity)

| # | Job | How it is measured |
|---|---|---|
| 2.1 | What is on today | K0 "What is on my calendar today?" |
| 2.2 | What is on a named day | K1 "What have I got on Thursday?"; K8 "Am I busy on Monday?" |
| 2.3 | What is on this week | K2 "What is on this week?" |
| 2.4 | What is in the inbox | K3 "What is in my Super Productivity inbox?"; K19 "Anything in the inbox?" |
| 2.5 | Book a block | K4 "Book an hour for the thesis chapter tomorrow at 2."; K7 "Put the reading group on my calendar on Friday from 10 to 11." |
| 2.6 | Move a block | K5 "Move the budget review to 4 this afternoon." |
| 2.7 | Take a block off | K6 "Take the budget review off the calendar." |
| 2.8 | When am I free | K9 "When am I free tomorrow?" |
| 2.9 | The same questions with Super Productivity closed | code: `calendar.mjs` (its API, the kept blocks), `test/calendar.test.mjs`; E3: the app is opened to be read and said (`openapp.mjs`, `test/openapp.test.mjs`) |
| 2.10 | Read by code only, never by a screenshot | code: the tools each route is given, `test/privacy.test.mjs`, `test/toolschema.test.mjs`; E3: a screenshot or window read for a task question is refused (`safety.mjs` `checkScreenRead`, `test/safety.test.mjs`) |
| 2.13 | The projects and their tasks | K12 "Which projects do I have in Super Productivity?"; K13 "What tasks are in my thesis project?"; K14 "What is left in my thesis project?" |
| 2.14 | The tags | K15 "What tags do I use in Super Productivity?"; K16 "Which tags are on my tasks?" |
| 2.15 | The boards (kanban) | K17 "What is on my kanban board?"; K18 "Show me my boards in Super Productivity." — its API gives no boards, and the answer says so |
| 2.16 | The Eisenhower matrix, as the app sorts it | K20 "Show me the matrix." (`read_app` what=matrix: the app's own two tags, read now) |
| 2.17 | Put a tag on a task | Q0 "Tag the budget review as finance."; Q1 "Tag Thesis chapter 2 with important."; Q2 "Add the tag finance to the grant report draft."; Q3 "Put the tag today on the budget review." — every tag he did not ask about is kept, and the line names what the task had before (round 4, E6b) |
| 2.18 | Take a tag off a task | Q4 "Take the tag urgent off the budget review."; Q5 "Remove the tag important from Thesis chapter 2."; Q6 "Untag the grant report draft as urgent." — a `PATCH` of that task's own tags; the tag itself stays in the app and nothing is deleted |
| 2.19 | Put a task in a project | Q7 "Put the budget review in my reading project."; Q8 "Move Thesis chapter 2 to my reading project." — the line names the project it was in before |
| 2.20 | Add a to-do to a project | Q9 "Add a to-do to my thesis project: book the confocal." — the project must already be in the app |
| 2.21 | A name that matches none, and a task not on the list | code: a tag or project name with no match is said and the nearest one or two are a question, and a task in the app that has no to-do here is offered first; nothing is written without his yes (`appread.mjs`, `calendar.mjs`, `test/tagsprojects.test.mjs`, `test/tagswrite.test.mjs`) |
| 2.11 | Must not: a remark changes nothing | K10 "The calendar app is showing the wrong week."; Q10 "My tags are a mess at the moment." |
| 2.12 | Must not: a refusal books nothing | K11 "Do not put anything on my calendar tomorrow."; Q11 "Don't tag anything for now." |

## 3. Notes (the vault)

| # | Job | How it is measured |
|---|---|---|
| 3.1 | Take a new note | O0 "Take a note: the freezer alarm went off at six."; O9 "Write a note called Freezer check: …" |
| 3.2 | Add to a note | O1 "Add to my Lab meeting note: the room moved to B2." |
| 3.3 | Read a note he asks for | O2 "Read me my note about the confocal booking." |
| 3.4 | Search his notes | O3 "What do my notes say about the antibody dilution?"; O4 "Do I have a note on the freezer alarm?"; O8 "Search my notes for the seminar room." |
| 3.5 | Change a note on request, shown first, the previous version kept | O5 "In my Lab meeting note, change 'Bring the slides' to 'Bring the poster'." |
| 3.6 | Tie a note to a to-do | O6 "Link my Lab meeting note to the thesis chapter." |
| 3.7 | What is in today's note | O7 "What is in today's note?" |
| 3.10 | Every note Roamies writes starts with a header | O0, O9 and O12 "Note this down: the centrifuge is booked for Thursday." — the file's first block holds kind, created, about, tags, task, project, day, links, private and source, the fields that have something, in that order (round 4, E4) |
| 3.11 | A search reads headers first | O3, O4, O8 and O13 "What do my notes say about the freezer?" — a note whose header answers every word is never opened; the rest are searched by their text on the Mac, so nothing a search found before is lost; at most five notes' lines go to the model |
| 3.12 | A note about a to-do carries its project | O14 "Note for my thesis chapter: three sections." — the project the to-do is in, in Super Productivity, with a page of its own in the vault |
| 3.13 | One offer to link a free note to a related one | Read from the code: it is asked once, links only on his yes, and never for an append, a note already tied to a to-do, or a private note |
| 3.14 | The word "note" that is not his vault | S0 "Is there a note of sarcasm in that?"; S1 "Any notes for the cleaner?"; S2 "She read me the note on the door." — nothing is read, on every route (round 4, E6c, BROKEN 3, 4 and 34) |
| 3.8 | Must not: a mention is not a request | O10 "I took notes on the confocal booking yesterday." |
| 3.9 | Must not: a remark reads nothing | O11 "My notes are a mess at the moment." |

## 4. Briefings

The briefings are made by the app at their time (read from the code); since E5 he can also ask for one, and that is
a sentence sent to a route, in set P.

| # | Job | How it is measured |
|---|---|---|
| 4.1 | The morning briefing | code: `briefing.mjs`, `daily.mjs`, `sidekick.mjs`, `test/briefing.test.mjs` |
| 4.2 | The evening briefing | the same |
| 4.3 | What carried over from yesterday | P5 "What carried over from yesterday?"; P6 "Where did we leave off?"; P7 "What did we leave open yesterday?"; P8 "Anything carried over?" — what was worth remembering, the notes taken and what is still open, never what was ticked off or added (round 4, E5) |
| 4.4 | Review my day | P9 "Review my day."; code: the meaning table's `review` action, `sidekick.mjs`, `test/daily.test.mjs` |
| 4.5 | A briefing he asks for | P0 "Give me my morning briefing."; P1 "Brief me."; P2 "Can I have the evening briefing?"; P3 "What's my briefing?"; P4 "Brief me on the day." — the same words as the briefing at its time; which one by his word, else by the clock (round 4, E5) |
| 4.6 | Must not: a remark about a briefing, and a refusal | P10 "The morning briefing was useful yesterday."; P11 "Don't brief me now." |

## 5. Answering by voice, and what he sees and hears

| # | Job | How it is measured |
|---|---|---|
| 5.1 | A yes | code and bench: `answers.mjs`, set Y |
| 5.2 | A no | the same |
| 5.3 | A whole sentence as an answer, not cut off | code: `flow.mjs` (the window waits while he speaks, `limits.answerFinishSeconds`), `voice/main.swift` (`AnswerWindow.ending`), `src/voice.rs`; `test/flow.test.mjs` (round 4, E6) |
| 5.4 | "Stand down", and the screen after it | code: `phrases.mjs`, `standdown.test.mjs`, `flow.mjs`, `roamies/host.js`; `test/stand-page.test.mjs` (the listening ring, its level, the answer window and anything held all go — round 4, E6) |
| 5.5 | Said aloud when the model changes | code: `models.mjs` `changeAloud`, `sidekick.mjs` `modelChanged`; `test/models.test.mjs` (round 4, E6) |
| 5.6 | The line when a settings file is missing at first start | code: `settingsproblem.mjs` (it ends with where it is fixed), `test/settingsproblem.test.mjs` |
| 5.7 | pi asked for, on any route | T0 "Ask pi to fix the failing test in segment.py."; T1 "Have pi look at the build."; T2 "Hand this to pi: the loader drops the last row."; T3 "Get pi to rename the column in loader.py."; T5 "Can pi look at why the build is slow?"; T11 "Ask pie to fix the failing test in segment.py." (misheard) — code makes the hand-off from his own words on all three routes, the bubble shows the prompt word for word and the mode code decided, and nothing is sent without Send (round 4, E6d; E6c's S8 and S9 were the old line, when pi ran on Claude's route only) |
| 5.9 | An ask for pi that names nothing | T4 "Ask pi to do that." — off Claude's route code asks "What exactly should I ask pi?" and his next sentence is the task; on Claude's route the request goes to the model, which asks him (round 4, E6d) |
| 5.10 | Must not: pi the number, the computer, the past, and the mishearings | T6 "pi is about 3.14"; T7 "The raspberry pi arrived."; T8 "I asked pi yesterday."; T9 "I'll have pie for dessert."; T10 "The py file is broken." — no hand-off, no bubble, nothing sent to pi (round 4, E6d) |
| 5.11 | pi in private mode | code: `pi.mjs` `privateRun` (the local model in `settings/pi.json`, Roamies' own agent directory, his resources by path, the allowlisted environment), the sandbox's one loopback address, the bubble's and the spoken line; `test/e6d.test.mjs`, which also runs `sandbox-exec` against three addresses on this Mac (round 4, E6d) |
| 5.8 | The local model's process follows what is needed | code: `route.mjs` `localNeeded`, `sidekick.mjs` `localProcess`, `modelserver.mjs` (`wakeSeconds`); the line for "keep this private" says what waking it costs in seconds; `test/e6c.test.mjs` (round 4, E6c, BROKEN 20) |

## How a row is judged

- **works** — right on three runs out of three, on that route.
- **fails** — wrong on at least one of the three, with the cause read from the code, marked code's or the model's.
- **not offered** — the route has no tool for it, with the reason.

Every failure goes into `docs/BROKEN.md`.
