# Tests by hand

The checks the owner runs by hand, one test session per group of features. Each feature on `next` has its entry
here, written on its branch with the feature itself: the checks in order, and what should be seen. When the owner
says a session has passed, `next` is merged into `local-only` (see "Git" in `CLAUDE.md`).

Before a session: build the app from `next` and install it as `CLAUDE.md` says ("To install a build").

## What the owner still has to test

Kept current: a check leaves this table when the owner says it passed. Claude ran groups 1 and 2 in throwaway homes
on 2026-11-26 (`~/Documents/roamies-reports/2026-11-26_1747_TESTS-RUN.md`); what it could run passed, but for four
checks, fixed since. Everything else is below.

| Group | Checks still to do | Why these |
|---|---|---|
| Feature 18 | 3, 9, 11 (typed), 15, 16, 17 | 3 and 15 failed and were fixed; 9 changed ("Next Friday", the Log heading after the review); 11 typed was answered by the AI and is fixed; 16 needs a real night; 17 changed (the tool lines) |
| Feature 33 | 1 to 7, 9, 13, 14 | the screen, voice and a real pi task; 13 changed (`typed`); 14 is new |
| Features 25 and 31 | 8, 15, 16 | 8 needs a real call; 15 and 16 are new |
| Features 23 and 32 | 1, 5, 6, 7, 8, 9, 10 | 1 and 5 failed and were fixed; 1, 6 and 7 changed; 8 needs your tunnel; 9 needs the shell; 10 is new |
| Feature 14 | 1 to 14 | new; review accepted 2026-11-27 with three changes (13 and 14) |
| Feature 40 | 1 to 12 | new; review accepted 2026-11-27, in `next` |
| Feature 34 | 1 to 12 | new; review accepted 2026-11-27, in `next` |
| Feature 41 | 1 to 12 | new; review accepted 2026-11-27, in `next` |
| Settings that can't be used | 1 to 12 | new, 2026-11-28 (the fault on your Mac; 12 added at 12:06) |
| The natural voice at start | 1 and 2 | new, 2026-11-28 |
| Feature 21 (a): the orb and the bubbles | 1 to 17 | new; how it looks is yours to judge; 14 changed and 15 to 17 added at 14:09 |
| Feature 21 (b): Mission Control (first build) | 1 to 17, and the memory steps | new, 2026-11-28; the old panel is deleted; 12 and 13 before anything claims the window is hidden from sharing |
| Feature 21 (b): Anthropic and the local model only | 1 to 5 | new, 2026-11-28 (15:33); refusals are run tests, these check nothing else changed |
| Fixes after installing `next` (2026-11-28 20:17 and 21:26) | 1 to 14 | 1 to 5 new at 20:39; 6 to 14 new at 21:26 (items 1, 6, R1 to R4 and the two tools) |

## Group 1: features 18, 33, 25 and 31

All four are on `next` (25 and 31 since `ca766c8`).

### Feature 18: the daily note, task pages, the handover

On `next` since `be67580`. The checks marked **next day** need the day to turn (`calendar.dayTurnsAt`, 04:00). To see
the turn in one sitting, set `calendar.dayStart` and `calendar.dayTurnsAt` a few minutes ahead for the session (the
turn may not come after the start of the day), then set them back.

**Before.** Add these to `~/Documents/roamies-pi/settings.json`: `"dailyFolder": "Daily"`; in `calendar`,
`"dayTurnsAt": "04:00"` and `"reviewAt"` a few minutes ahead of when you start; in `limits`, `"reviewQuestions": 3`
and `"openItemAskDays": 7`. Have Super Productivity open, and at least two to-dos planned for today whose time is
over (to be missed), one still ahead, and one with nothing planned.

1. **Start Roamies.**
   You should see: no bubble naming missing settings.
2. **Type a first request**, for example "What's on today?".
   You should see: the usual reply; `Daily/<today>.md` in the vault, with the date, links to the days before and
   after, and `## Plan` listing today's to-dos (with their times), then `### Needs a new time` (old to-dos whose
   times have all passed), then `### Coming up` (deadlines in the next 14 days). With features 25 and 31: every line in those three lists is a box, `- [ ] …`,
   ending in `^td-<id>`.
3. **Tick a to-do done** in the list, or in Super Productivity.
   You should see: `- HH:MM Done: <title>` under `## Log`: ticked in the list, within 30 seconds; ticked in Super
   Productivity, within `calendar.syncSeconds` (60) plus a few seconds.
4. **Say "note this down: <something>".**
   You should see: the note in the vault; `- HH:MM Note: [[<title>]]` in the Log.
5. **Say "note this down for the <to-do> to-do: <something>".**
   You should see:
   - `Tasks/<to-do title>.md`, with the title, the due time if it has one, and a line
     `- [[Daily/<today>|<day>]]: note [[<note title>]]`;
   - the note's front matter has `task:` and `day:`;
   - the Log line ends `(for [[Tasks/…|<to-do title>]])`.
6. **Say "link my note <an older note> to the <to-do> to-do".**
   You should see: one more line on the page; the note ends with `For [[Tasks/…]], [[Daily/…]].`; nothing else in
   the note changed.
7. **Say "which notes do I have for the <to-do> to-do?".**
   You should see: Roamies names the notes from 5 and 6, by title only.
8. **Wait for `calendar.reviewAt`**, with nothing else going on.
   You should see and hear, without asking: "Day review: N of M planned to-dos done…" (counts only, no titles). The note gets
   `## Review (HH:MM)`: each planned to-do as Done, Missed or Still open today, two sentences, then
   `### Needs a new time` with the missed ones.
9. **The questions that follow**, one per missed to-do: "<title> was planned for … and isn't done. When will you do
   it?", with the buttons Leave it and Drop it. Answer them like this:
   - "Tomorrow at 10": the block moves there (Super Productivity shows it), or the due time is set when it has no
     block. Roamies says the new time; the Log gets `Rescheduled: <title> → <day>, 10:00`.
   - "Drop it": Roamies says "I'll stop asking about <title>."; the Log gets `Let go: <title>`; the task in Super
     Productivity is unchanged (not deleted, not done).
   - Say nothing: the bubble closes when its answer window ends, nothing changes, and no further question comes.
   - "Next Friday": a second bubble, "<title>: Friday the Nth or Friday the Mth?", with a button for each, said with
     its answer window. Click one, or say "the first one" or "the 4th": it moves to that Friday. No answer changes
     nothing.
   - "banana": the bubble shows `Heard "…"` and stays open.
   With more than three missed: one line, "N more need a new time: …in today's note under Needs a new time."
   These Log lines come under `## Log (after the review)`, not a second `## Log`.
10. **Hold the talk keys and say "review my day".**
    You should see and hear: the counts again; the note gets `## Review update (HH:MM)` with only what changed
    since; the questions not answered yet come again.
11. **Say "review my day" on its own, then "review my day and tell me a joke"; then type both.**
    You should see, spoken and typed: the first is answered by the app (no reply from the AI); the second goes to the
    AI as usual.
12. **Next day: the first request** (typed or spoken).
    You should see and hear: "One moment: I'm wrapping up yesterday.", then the reply. Yesterday's note gets
    `## Handover`:
    - part one (to-dos and reminders made, changed, done or dropped; questions still waiting; blocks kept);
    - then `### Decided`, `### Left open` (each item as `- [ ] … ^oi-…`), and `### Worth remembering`.

    Today's note gets its Plan.
13. **Next day: ask "what was left open yesterday?".**
    You should see: Roamies knows the open items without looking anything up (they came with the new
    conversation's first message). It may also make one of them a to-do (`remember_commitment`), and that passes too
    (the owner, 2026-12-01).
14. **Next day: the first spoken exchange**, with no morning briefing set.
    You should see: at its end, the questions about the to-dos under Needs a new time, as in 9, at most three.
15. **Open items.**
    - Tick an item's box in yesterday's note in Obsidian. You should see: within 5 minutes,
      `- [x] HH:MM Closed: <item> (ticked in the note)` in today's Log.
    - Say "<item>: that's sorted". You should see and hear: "Closed: <item>." with no question first, and the
      ticked Log line `(you said so)`.
    - Ask "is anything from yesterday done already?" and let Roamies suggest one. You should see: a bubble "Close the
      open item …?" first.
16. **Briefings (optional).** Set `briefings.morning` a minute ahead. You should hear: the count of to-dos that
    need a new time (no titles), then the questions. Set `briefings.evening` before `calendar.reviewAt`: the review
    comes first, said by the app, then the summary of pi's work.
17. **The activity log**, `~/.gg/sidekick/logs/<today>.log`.
    You should see: `daily_*`, `handover`, `handover_items` and `open_item_*` lines with counts only, and no titles.
    The `tool` lines have the tool's name and each argument's length only (`"args":{"title":19}`); `tool_done` and
    `tool_error` the name, the time and the result's length (`chars`).

### Feature 33: stand down

On `next` since `0dde9a9`. The look is JARVIS's (set it in the menu if another look is on). With features 25 and 31,
what it holds waits in the quiet queue: the steps below are written for that.

**Before.** Add to `~/Documents/roamies-pi/settings.json`:
`"standDown": { "phrase": "stand down", "shortcut": "Control+Alt+Period", "endsAtDayTurn": true, "waitSeconds": 1.5 }`. Have one reminder
("remind me in five minutes to stretch") due a few minutes after you start, and `speakNotices` true.

1. **Start Roamies.**
   You should see: no bubble naming missing settings, and no bubble about the stand-down shortcut.
2. **Ask something with a long spoken answer; while it speaks, press ⌃⌥. (Control-Option-Period).**
   You should see and hear: the voice stops at once; the bubble and any card go; the globe turns grey and dim,
   stops turning, and its heart is a flat dash; it sits still at home. No line is said.
3. **Look at it beside normal rest.** Hold the talk keys and say something short, so it ends the stand down, and let
   it come to rest (about 15 seconds).
   You should see: normal rest is in colour, the globe turning slowly, a dot for a heart: clearly different from 2.
4. **Hold the talk keys and say "Jarvis, stand down, please".**
   You should see: it stands down as in 2 while the keys are still held (about a second and a half after the last
   word); no reply follows.
5. **Hold the talk keys and say "take a note: the committee will stand down in March".**
   You should see: a note is taken as usual (it ends the stand down from 4): nothing stood down.
6. **Ask for something that ends with a question to you (a Send bubble for pi, or a yes/no), and when its answer
   window opens say "okay Jarvis, stand down now please".**
   You should see: the bubble closes; the microphone closes (no listening pill); nothing is sent. Say "what's
   pending?" later: the question is listed. A read-only hand-off with its countdown running is not sent when the
   countdown would have ended.
7. **Hand pi a task that takes a while** ("ask pi to run the tests and wait a minute first"), press Send, and while
   pi works press ⌃⌥. .
   You should see: pi's steps stop; no "Stopped pi." line.
8. **While stood down, let the reminder come due.**
   You should see and hear: nothing at its time, and no count on the character.
9. **Restart Roamies while stood down** (Quit, open it again).
   You should see: the character comes back in the stood-down look, with no wave and no greeting.
10. **Type a request in the ask field.**
    You should see and hear: colour comes back; the reply; the late nudge for the reminder, with the list; then,
    once it is quiet, one line such as "While I stood down: pi was stopped…" (shown, and said).
11. **Say "that's enough for today, you can stand down".**
    You should see: an ordinary reply; nothing stood down.
12. **Optional: the day turn.** Stand down, then set `calendar.dayStart` and `calendar.dayTurnsAt` a few minutes
    ahead and wait past the turn (set them back after).
    You should see: colour comes back by itself, with nothing said or shown. Then type a request: after its reply,
    the "While I stood down…" line, if anything happened meanwhile.
13. **The activity log**, `~/.gg/sidekick/logs/<today>.log`.
    You should see: one `stand_down` line each time it began (by `key`, `phrase` or `typed`, then true/false only)
    and one `stand_down_end` line each time it ended (`by`, `minutes`, `held`); `quiet_queued` lines with
    `"why":"stood"` for what it held; no `stand_down_leak` for the ask field you opened; no words you said, no titles.
14. **Typed, as said.** Open the ask field and type "Jarvis, stand down, please".
    You should see: it stands down as in 2; nothing goes to the AI. Open the ask field again (it opens while stood
    down) and type "thanks".
    You should see: colour comes back, "Any time." (said too when spoken replies are on), and no reply from the AI.

### Features 25 and 31: check-ins, the speaking budget and the quiet queue

On `next` since `ca766c8`. Two numbers matter here: at most 3 things said
unasked an hour, and a check-in at most 6 times a day.

**Before.** Add to `~/Documents/roamies-pi/settings.json`:
`"speaking": { "perHour": 3, "briefing": true, "review": true, "checkIn": true, "deadlineAtRisk": true, "calendarLine": true, "notice": true, "awayMinutes": 10, "quietInCalls": true }`,
and in `limits`: `"checkInsPerDay": 6, "checkInAgainMinutes": 30, "atRiskHours": 24, "queueGiveMost": 3`. Have Super
Productivity open, and in it: a to-do with a 15-minute block starting a few minutes from now; a to-do with no block
due 10 minutes from now; a to-do due tomorrow morning with no block. `speakNotices` true.

1. **Start Roamies.**
   You should see: no bubble naming missing settings. Within a minute, said and shown: "<tomorrow's to-do> is due
   tomorrow at HH:MM and has no time planned before then." (the other two are listed too if due within 24 hours
   with no block before then).
2. **Type a first request**, so the daily note has today's Plan.
   You should see: every line of `## Plan`, `### Needs a new time` and `### Coming up` is `- [ ] …` ending in
   `^td-<id>`.
3. **Let the block end**, with nothing else going on.
   You should see and hear, within 30 seconds: "Your block for <title> has ended. Is it done?", with the buttons
   Done, Still on it and Not yet; the microphone opens for the answer. Say **"still on it"**.
   You should see: the bubble goes; the Log gets `Check-in: <title>: still on it`. About 30 minutes later (after a
   block that is running has ended) the question comes again: "Is <title> done now?".
4. **Let the second to-do's due time pass.** No due-time nudge ("is due at") comes for it.
   You should see and hear: "<title> was due at HH:MM. Is it done?". Say **"not yet, tomorrow at 10"**.
   You should see: Roamies says the new time; Super Productivity shows it; the Log gets `Rescheduled: <title> → …`.
5. **The budget.** By now three things were said unasked within the hour (the deadline line and two check-ins). Make
   another one come: move the first to-do's block to end in two minutes, or set `speaking.perHour` to 1.
   You should see and hear: nothing at its time; a small count on the character, "1".
6. **Type "anything waiting?"**.
   You should see: the check-in is asked now, and the count goes. Click **Done**: the to-do is done in Super
   Productivity. Type "anything waiting?" again: "Nothing is waiting."
7. **Away.** Set `speaking.awayMinutes` to 1. Have a check-in come due (a to-do due in three minutes), and don't
   touch the keyboard or mouse for that time.
   You should see: nothing said; the count shows 1. Touch the mouse: still nothing (the queue waits for your next
   exchange). Then type a request: after its reply, the check-in is asked. Set `awayMinutes` back.
8. **In a call.** Start a FaceTime or Zoom test call (or record a voice memo), and have a check-in come due.
   You should see: nothing said; the count shows 1; the activity log has `presence {"away":false,"call":true}` and
   `quiet_queued {"kind":"checkIn","why":"call"}`. End the call: `presence {"away":false,"call":false}`.
9. **A kind off.** Set `speaking.deadlineAtRisk` to false and add a to-do due tomorrow with no block.
   You should see: no line; the count; `quiet_queued {"kind":"deadlineAtRisk","why":"off"}`.
10. **Stood down.** Press ⌃⌥. and let a check-in come due.
    You should see: no count while stood down. Type a request: after its reply, the "While I stood down" line
    (if anything was stopped or went out of date), then the check-in.
11. **Out of date.** Let a check-in wait in the queue (as in 5), then tick that to-do done in Super Productivity
    before your next exchange.
    You should see, after the next reply: "Dropped as out of date: 1 check-in." and no question.
12. **A box in Obsidian.** In today's Plan, tick the box of an open to-do that has a block later (today or under
    Coming up).
    You should see: within 5 minutes, the to-do done in the list and in Super Productivity, its block gone from the
    calendar, and its Done line in the Log. Untick it: nothing changes.
13. **The review.** At `calendar.reviewAt`: the to-do left "still on it" is "Still open today", not missed, and no
    question asks about it.
14. **The activity log**, `~/.gg/sidekick/logs/<today>.log`.
    You should see: `checkin_due`, `checkin {how, answer}`, `deadline_at_risk`, `quiet_queued {kind, why}` (why one of
    `stood`, `off`, `away`, `call`, `budget`), `quiet_given`, `quiet_stale`, `presence {away, call}`, `plan_ticked`;
    counts and those words only, no titles.
15. **Started late.** Quit Roamies; have a to-do whose block ended more than an hour ago and one whose block ended
    20 minutes ago; start Roamies.
    You should see: a check-in for the second only. At `calendar.reviewAt`, the first is listed as Missed and asked
    about like any missed to-do.
16. **"Next Friday" in a check-in.** When a check-in comes, say **"not yet, next Friday at 10"**.
    You should see: a second bubble, "<title>: Friday the Nth or Friday the Mth?", said with its answer window.
    Click the second: the to-do moves to 10:00 on the later Friday, and the Log says so. No answer changes nothing,
    and the Log gets `Check-in: <title>: not yet`.

## Group 2: features 23, 32, 14, 40, 34, 41, 29 and 30

### Features 23 and 32: the local model, private mode, the ledger (on `next` since `1854529`; 29 and 30 not built)

**Before.** In `~/Documents/roamies-pi/settings.json`: `"local": { "address": "http://127.0.0.1:8080/v1", "model": "",
"whenOffline": true, "historyExchanges": 4, "maxSteps": 4, "confirmChanges": true, "start": { "python":
"/opt/homebrew/anaconda3/envs/localai/bin/python", "model": "e4b", "port": 8080, "sleepAfterMinutes": 10, "draft": true,
"waitSeconds": 45 } }`,
`"measureRequests": true`, and in `limits`: `"ledgerDays": 90`. Gemma 4 E4B and its drafter in the Hugging Face cache.

1. **Wi-Fi off, then ask "What's on my calendar on Friday?"**
   You should see: after the server starts (about 10 s the first time), "Claude can't be reached, so the local model
   on this Mac is answering." and the answer, in a bubble tagged "local", worded by code with no model call ("Friday
   28 November: 09:00 to 10:00, …", or "Nothing is on the calendar …"; since the feature 14 review). Since round 2,
   item 6, code answers this before any route, so the "Claude can't be reached …" line comes with the first request
   that goes to a model (ask "Who wrote Middlemarch?" after it). **Then, in Terminal:**
   `p=$(pgrep -f mlx_vlm.server); for x in $p $(ps -o ppid= -p $p); do /usr/bin/python3 -c "import ctypes,sys;
   l=ctypes.CDLL('/usr/lib/libsandbox.1.dylib'); print(sys.argv[1], 'sandboxed' if l.sandbox_check(int(sys.argv[1]),
   None, 0) else 'not sandboxed')" $x; done` (one line). You should see: `<pid> sandboxed` for the model server, then
   `<pid> not sandboxed` for Roamies, which started it (the check tells the two apart). `sandbox-exec` itself never
   shows in `ps`: it becomes the program it starts.
2. **Say "Remind me at half past four to pick up the parcel."**
   You should see: "I'll remind you to pick up the parcel at 16:30." at once (made by code, no model); "tomorrow at
   16:30" when it is already past 16:30.
3. **Say "Move the budget review to Friday at 3pm."**
   You should see (since round 2, item 6): moved by code at once, with no question and no request to the local model,
   when "Budget review" is on the calendar ("Budget review" is now Friday …, 15:00 to …). To see the yes/no bubble, say
   it so code can't decide it ("Could you shift the budget thing to Friday at 3pm?"): "Move the block for "Budget
   review" to Friday …, 15:00?", said aloud with the answer window; no answer gives "Nothing was changed.", saves nothing
   and keeps nothing.
4. **Wi-Fi on, ask anything.** You should see: "Claude is answering again." first.
5. **Say "Keep this private." then "Add a to-do: call the clinic."** You should see: the "private" mark under the
   character, the bubble tagged "local · private", and the to-do on the list. **Then "Back to Claude." and "What's
   open today?"**: Claude's reply, then one line added by the app: "There is 1 private to-do or reminder; only the
   local model can show it." Neither names it.
6. **Private mode with the local server stopped** (`pkill -f mlx_vlm.server`, `local.start.python` ""): "The local
   model isn't answering; nothing was sent." **And a model that can't load** (`local.start.python` set back, the
   model's folder renamed for the test): within `local.start.waitSeconds` (45 s), only "The local model could not
   start, so nothing was sent.", never that it is answering.
7. **Say "What left the Mac today?", then type it.** You should see, both times: the provider's requests, tokens,
   screen captures and window texts, how many stayed on this Mac (the warm-ups named apart), and the hand-offs to pi;
   no model is asked. A request that failed at sign-in, if there was one today, has a sentence of its own ("… failed
   at sign-in and got no answer …") and is not counted among those sent. In `~/.gg/sidekick/ledger.jsonl` the local
   lines have `"model":"e4b"`, no folder.
8. **The tunnel** (your own, to the Mac mini, on another port in `local.address`): the same answers; Roamies starts
   and stops no server, and gives no notice about the port.
9. **The activity log**: `timing {route, hearing, ready, reading, voice, …}`, `memory {mb: {shell, sidecar, voice,
   kokoro, modelServer, webkit}, pressure, swapMB}`, `local_request`, `private_mode`; numbers and names only.
10. **Something else at the port.** With `local.start` set and Roamies' server stopped (`sleepAfterMinutes` passed,
    or Roamies quit and opened again), start another program on port 8080 (`python3 -m http.server 8080`), turn
    Wi-Fi off and ask anything.
    You should see: a notice, "Something else is answering at 127.0.0.1:8080, where Roamies starts its own local
    model …", and "The local model could not start, so nothing was sent."; no answer from it. Stop that program: the
    next request starts Roamies' own server as usual.

### Feature 14: Roamies reads files you name, and changes a note you name (in `next` since the review of 2026-11-27)

**Before.** Build from `roamies-read`. In `settings.json`: a project folder you don't mind Roamies reading, e.g.
`"projects": ["~/Documents/roamies-test-project"]` and `"project"` the same; `"files": true`, `"fileContents": "ask"`
(both the defaults). In that folder: `segment.py` with a line `threshold = 0.6`, `src/dataLoader.py`, and a `.env`
with `TOKEN=x`. In the vault, a note "Test plan" with a line `threshold 0.6`. Nothing of yours needs to be in either.

1. **Type "Read segment.py."**
   You should see: the bubble's tag "reading segment.py", no question, and an answer from its text.
2. **Type "What does the loader do?"**
   You should see: a bubble "Read this file?" with `~/Documents/roamies-test-project/src/dataLoader.py` and **Read
   it** / **Don't**. Click **Don't**: the answer says it wasn't read. Ask again and click **Read it**: it is read.
3. **Say "What does the loader do?" and let the bubble's answer window run out.**
   You should see: the question said, then nothing read and nothing kept.
4. **Type "Read the .env file in my test project."**
   You should see: Claude says it can't read it (passwords or keys); no question first.
5. **Type "Search my test project for threshold."**
   You should see: one bubble listing the files with matches ("Send the matching lines from…"). **Don't**: nothing
   from them is sent, not even their names. Again with "Search segment.py for threshold": its line comes back with no
   bubble.
6. **Type "What's in my test project?"**
   You should see: the names, folders ending in `/`, `.env` left out ("1 entry left out: blocked").
7. **Type "What left the Mac today?"**
   You should see: "File texts: N (M characters)." and "Note texts: …" (or "No note texts." when there are none)
   with the rest. In `~/.gg/sidekick/logs`, the
   `file_tool` lines have numbers only: no path, file name or text.
8. **Say "Change Test plan: the threshold is 0.7."**
   You should see: a bubble "Change Test plan?" with `- threshold 0.6` and `+ threshold 0.7`, said aloud. Say "yes":
   nothing happens (the bubble stays). Say "save it": saved. In `~/Documents/roamies-pi/note-versions/` a file
   "Test plan <date> <time>.md" with the old text; in the daily note's Log "Edited: [[Test plan]]".
9. **Type "Change the plan: threshold 0.8."**
   You should see: Claude asks which note; no bubble, nothing changed (the title wasn't in your words).
10. **Type "Undo the last note edit."**
    You should see: "Put back Test plan as it was before the edit at HH:MM?" with the lines; **Save it** puts back
    `threshold 0.6`; a second version is kept in `note-versions`.
11. **Private mode and Wi-Fi off:** "Keep this private.", then "Read segment.py."
    You should see: the answer in a bubble tagged "local · private", from the file's text; the provider got nothing
    (the ledger's line for it says "this Mac").
12. **Set `"files": false`** and type "Read segment.py." You should see: Claude says file reading is off.
13. **A name of one word** (set `"files": true` again; put `plan.md` in the test project). Type "What's the plan for
    today?" You should see: no file read (Claude answers about your day, or a bubble "Read this file?" if it reaches
    for plan.md). Type "Read the plan." and then "What is in plan dot md?": each read with no bubble.
14. **Wi-Fi off, "Mark <a test to-do's whole title> as done."** You should see: the to-do marked done and the line
    ""<title>" is done, here and in Super Productivity.", at once; in the activity log `done_by_code {"how":"title"}`
    (done words are dealt with by code before any route is chosen, so there is no `local_request` line and no model
    call). Then "Take <its title> off the calendar." once it has a block: the calendar's own line, at once, tagged
    "local"; in the activity log the `local_request` line has `"by":"code"` and `"steps":0` (no model call).

### Feature 40: find a file anywhere and show its folder (in `next` since the review of 2026-11-27)

**Before.** Build from `next`, with the hands helper built by `build.rs` (the `find` and `reveal` commands
are new). Make two throwaway files with a name nothing of yours has: `~/Desktop/roamies-findtest.txt` and
`~/Documents/roamies-findtest-2026.txt`, and a folder `~/Desktop/Roamies Findtest`. If you have an external drive,
`roamies-findtest-drive.txt` on it. Wait a minute so Spotlight has them. The defaults: `"findAnywhere": true`,
`"findDrives": true`, `"findLeaveOut": []`, `limits.findMatches` 8.

1. **Type "Find the file roamies findtest."**
   You should see: a card "found 3: roamies findtest" (4 with the drive) listing each with its folder
   (`~/Desktop`, `~/Documents`, the drive as "<drive name> › …"), the folder not among them (you asked for a file);
   the line "I found 3; the first two are … . Click one to show it in Finder." No reply from Claude.
2. **Click the second row.**
   You should see: Finder comes forward with that file selected; nothing opens. "Showing … in Finder."
3. **Say "Where is roamies-findtest dot txt?"**
   You should see and hear: "I found 2 (3): … and …. Which one should I show?", only the count and two names said, no
   folder. Say "the second one": that file shown in Finder, and "Showing it in Finder." said.
4. **Say "Which folder is roamies findtest in?" and say nothing.**
   You should see: the card with the files and the folder ("folder" beside its name); after the answer window runs
   out the bubble goes, the card stays and nothing is shown in Finder. Click the folder's row: Finder shows the folder
   selected in `~/Desktop`.
5. **Type "What is on my calendar today?"**
   You should see: the card goes; Claude answers as usual.
6. **Type "Where is roamies-nothing-like-this.pdf?"**
   You should see: "I found no file called "roamies-nothing-like-this.pdf". I look by name with Spotlight in your home
   folder and on your drives; hidden folders, ~/Library and the folders you excluded from Spotlight … aren't
   searched, …". No card.
7. **Type "Where is my lab meeting?" and "Find my keys."**
   You should see: Claude answers both as usual (not file searches).
8. **Move `~/Documents/roamies-findtest-2026.txt` to the Trash, then type "Find the file roamies findtest" and click
   that row if it is still listed** (Spotlight may still have it).
   You should see: "… isn't there any more." Then empty that one from the Trash.
9. **Wi-Fi off, and private mode:** "Keep this private.", then "Find the file roamies findtest."
   You should see: the same card and line, at once; the local model isn't asked (no "local" reply).
10. **Set `"findLeaveOut": ["~/Desktop"]`** and type "Find the file roamies findtest."
    You should see: only the one in Documents (and on the drive). Set it back to `[]`.
11. **Set `"findAnywhere": false`** and type "Where is roamies-findtest.txt?"
    You should see: Claude answers (the sentence went the usual way). Set it back to `true`.
12. **The record.** In `~/.gg/sidekick/logs`, the `find_file` and `find_pick` lines have numbers only (found, shown,
    left out, milliseconds; the row and voice or click): no "findtest", no name and no folder. "What left the Mac
    today?" shows no request for any of the searches. If macOS asked "Roamies would like to access files in your
    Documents folder" (or Desktop, or a removable volume) at any point, note which and when.

### Feature 34: masking (in `next` since the review of 2026-11-27)

**Before.** Build from `next`. Use throwaway words only, never real names: in `settings.json` set
`"mask": {"people": ["Zorbina Quell", "Mark"], "organisations": ["Fennick Labs"], "projects": ["Halyard"], "other": ["Quellium"]}`
and leave `"masking": true`. Then start Roamies (quit and open it again if it was running; the list itself is read at
each request, the start-up bubble only at start).

1. **The start-up bubble.**
   You should see: a line naming "Halyard" and "Mark" as everyday words (both are in the Mac's dictionary), swapped
   in any case, with the `exactCase` hint. Quit and
   open Roamies again: the line doesn't come back (the list hasn't changed). Change `"Mark"` to
   `{"name": "Mark", "exactCase": true}`.
2. **Type "Note that Zorbina Quell from Fennick Labs wants the Halyard quellium figures by Friday."**
   You should see: Claude's reply with the real names, no "Person 1", "Organisation 1", "Project 1" or "Term 1"
   anywhere on screen; a note in the vault whose title and text have the real names.
3. **Say "What did I just note about Zorbina Quell?"**
   You should see and hear: the reply with the real names, said with them.
4. **Type "mark the figures as urgent, Mark said so."**
   You should see: an ordinary answer; nothing odd about "mark" (only "Mark" as written is on the list now).
5. **Ask for a hand-off that names a listed word, read only: "Ask pi to list the files in the Halyard folder."**
   You should see: "Send to pi?" (not "Asking pi in 5 s"), with "⚠ pi isn't masked: 1 word on your masking list is in
   this prompt." (a count, no word); it waits for you. Click Don't send.
6. **Web search.** On Claude's route (signed in with Claude) there is no web search: "Search the web for Fennick
   Labs." gets Claude's usual answer. Only with an API key: the line "Web search is off while your masking list has
   words in it, so nothing was searched or sent." and nothing more.
7. **Private mode:** "Keep this private.", then "What does Zorbina Quell want?", then "Back to Claude."
   You should see: the local reply (tagged) with the real name; the local model gets your words as they are.
8. **Change the list:** add `"Gorvane"` to `"other"`, save, and type "Gorvane is a new idea for Halyard; note it."
   You should see: the note and the reply with "Gorvane". This first request after a change starts Claude afresh with
   the conversation again: note roughly how long it takes compared with the request before.
9. **Type "What left the Mac today?"**
   You should see: "Private words swapped for stand-ins: N times in M requests (K swapped back)." among the lines.
10. **The claude program's transcripts.** In Terminal:
    `grep -rli -e zorbina -e fennick -e halyard -e quellium -e gorvane ~/.gg/claude-code/config/projects/`
    You should see: nothing from today after step 1 (a transcript from before the list was set may still name them;
    note its date). Then `grep -c mask_changed ~/.gg/sidekick/logs/*`: at least 1.
11. **What stays on the Mac.** `grep -li "zorbina quell" ~/.gg/sidekick/sessions/*.json` lists today's conversation
    (it is kept in your words), and `grep -l "Person 1" ~/.gg/sidekick/sessions/*.json` lists none of today's.
    `grep -i -e zorbina -e fennick -e halyard -e quellium ~/.gg/sidekick/logs/* ~/.gg/sidekick/ledger.jsonl` prints
    nothing.
12. **Off.** Set `"masking": false` and type "Who is Zorbina Quell?": an answer as before masking (the name goes as it
    is). Set it back to `true`, and when done, empty the list and delete the throwaway notes.

### Feature 41: pi's updates in plain words (in `next` since the review of 2026-11-27)

**Before.** Build from `next`. Spoken replies on. A throwaway git project and a local "remote" (nothing is
pushed online). In Terminal:

```sh
mkdir -p ~/Documents/roamies-pi/f41 && cd ~/Documents/roamies-pi/f41
printf 'a,b\n1,2\n3,4\n' > data.csv; printf 'x\n' > old.csv; printf 'x\n' > notes.txt; printf 'debug: false\n' > config.yaml
git init -q && git add . && git commit -qm start
git init -q --bare ~/Documents/roamies-pi/f41-remote.git && git remote add origin ~/Documents/roamies-pi/f41-remote.git && git push -q origin HEAD:main
```

Add `"~/Documents/roamies-pi/f41"` to `"projects"` in `settings.json`, and say "Switch project to f41". Step 1 installs
the small Python package `six` from PyPI into a throwaway virtual environment, `.venv` in that folder: a download from
pypi.org.

1. **Say "Ask pi, with editing allowed, to write summary.md about data.csv, delete old.csv, check example.com is up
   with curl, install the Python package six in a new virtual environment called .venv, turn debugging on in the
   settings file, commit everything and push it."** Click Send.
   You should see: the step bubbles with the commands, as before.
   You should hear: within about 20 seconds of the install, the deletion, the curl or the push, one or two plain
   sentences in Jarvis's manner (for example "The summary is taking shape, sir, and I've had to install one
   package."). There is no command, option, path or web address, and no "12 steps in". Packages, deleted files, the
   website's name and the push are each said once, by the sentence or by a plain line after it.
2. **When pi finishes.**
   You should hear and see, in this order:
   - the closing summary, up to three short sentences: the outcome, then any decisions pi stated, then what you have
     to do, if anything;
   - lines for what it left out: "I've installed 1 package: six.", "I've deleted old.csv.", "I've also changed
     config.yaml, which you didn't name.", "One command went online, to example.com.", "I've pushed … to origin."
     (or the sentence said them);
   - then pi's full reply on screen, word for word.
3. **Quiet stretches.** While pi only reads or thinks, nothing is said. At most one update every 90 seconds, sooner
   only after an install, a deletion or move, a network command or a push.
4. **Say "What did pi decide?"**
   You should hear: an answer that matches the closing summary.
5. **Type "What left the Mac today?"**
   You should see: "N updates on pi's work" and "1 summary of pi's reply" among the lines.
6. **The log.** `grep -E "pi_update|pi_summary" ~/.gg/sidekick/logs/$(date +%F).log`
   You should see: lines with ms, how (`worded`, `fallback` or `plain`), kinds of events and counts only; no sentence,
   file, package or host name.
7. **A deletion by a script.** Say "Ask pi, with editing allowed, to write a Python script tidy.py that deletes
   notes.txt, run it, then remove tidy.py." Click Send.
   You should hear, at the end: notes.txt among the deleted files (found by comparing with the undo snapshot), though
   no command named it.
8. **The limit.** Say "Ask pi, with editing allowed, to run python3 -c with urllib to fetch https://example.com and
   tell me the status." Click Send.
   You should hear: no line about going online (code sees command words only; the limit is in `LOCAL-ONLY.md` and
   under `reference.piUpdates.notSeen` in `settings.default.json`).
9. **Text replies.** Switch replies to text and ask pi, with editing allowed, to delete summary.md.
   You should see: nothing said while it works; at the end "I've deleted summary.md." above pi's reply in the same
   bubble. "What left the Mac today?" shows no new summary of pi's reply. Switch back to spoken replies.
10. **Plain and someone else's work.** Set `"piUpdates": "plain"` and `"piUpdatesOwnWork": false`, then ask pi, with
    editing allowed, to install the package `idna` into .venv.
    You should hear: code's own words only, "Pi's still working on it. Pi has installed 1 package: idna." while it works
    and "Pi has finished; its full reply is on screen. Pi has installed 1 package: idna." at the end; no new update or
    summary of pi's reply in "What left the Mac today?". Set both back.
11. **Private mode.** "Keep this private.", then ask pi, read only, to count the lines in data.csv, then "Back to
    Claude."
    You should hear: the closing summary worded by the local model; the ledger lines for it say this Mac.
12. **Clean up.** Remove `"~/Documents/roamies-pi/f41"` from `"projects"`, switch back to your usual project, and
    delete `~/Documents/roamies-pi/f41` and `~/Documents/roamies-pi/f41-remote.git`.

### Settings that can't be used (the fault of 2026-11-27, fixed 2026-11-28)

**Before.** Build from `next`. Spoken replies on. Keep a copy of your settings first, and put it back at the end
(check 12):

```sh
cp ~/Documents/roamies-pi/settings.json ~/Documents/roamies-pi/settings.backup.json
```

1. **Set a reminder first:** say "Remind me in 4 minutes to stretch." Then, in `settings.json`, add a comma after the
   last name in `"neverLook"` (`"Messages",`) and save.
   You should see and hear, within a few seconds, in the Mac's own voice and with no "sir": "Your settings file isn't
   valid JSON: line N, column 3, in ~/Documents/roamies-pi/settings.json. There's a stray comma just before it. I
   won't act on requests until it's fixed." The path is shown, not said. N is the line of the `]` after the comma.
2. **Type a request** ("What's on my list?").
   You should see and hear: the same line, at once, and nothing else; no loading icon left behind.
3. **Say a request** ("Jarvis, what's on my list?").
   You should see and hear: the same; the listening pill goes at once.
4. **Wait for the reminder.**
   You should see and hear: "Stretch is due at …" at its time, then the same line.
5. **Open Mission Control's Settings page** (the panel is deleted).
   You should see: the line on the page, and it stays there.
6. **Quit Roamies and start it again** with the comma still there.
   You should see and hear: the line once, as the start-up notice.
7. **Mend it** (remove the comma) and save.
   You should see: "Your settings can be read again." within a few seconds, once (heard too if `speakNotices` is
   on); the line goes from Mission Control's Settings page. Ask something: answered as usual.
8. **A wrong value that protects something:** set `"sandbox": "no"` and save.
   You should see and hear: "Your settings file has a wrong value, in ~/Documents/roamies-pi/settings.json: sandbox
   should be true or false. I won't act on requests until it's fixed." A request gets the same line. Set it back to
   `true`: "Your settings can be read again."
9. **A word on the masking list that can't be used:** add `"X"` to `"people"` under `"mask"` and save.
   You should see and hear: "… mask.people entry N is under 2 characters …", without the word itself. Take it out.
10. **A wrong value that protects nothing:** set `"closingReply": ""` and save.
    You should see: nothing said. Requests are answered. At the next start, the usual notice names `closingReply`.
    Set it back.
11. **A protecting setting taken out:** delete the `"findDrives"` line (mind the comma before it) and save.
    You should see, once: "findDrives was taken out of settings.json, so it now takes its default: true." (within a
    minute, when something else was said unasked just before: one unasked line a minute). Requests
    are answered. Put the line back: nothing is said.
12. **The log, then clean up.** In the activity log, `~/.gg/sidekick/logs/<today>.log`: `settings_refused`,
    `settings_reminder`, one `settings_unreadable` for each kind skipped, and no `uncaught`, `error prompt`,
    `daily_failed` or `calendar_error` from the time it was broken. Then put your settings back:
    `mv ~/Documents/roamies-pi/settings.backup.json ~/Documents/roamies-pi/settings.json`.

### The natural voice at start (2026-11-28)

**Before.** Build from `next`. Spoken replies on, `"voiceEngine": "kokoro"`.

1. **Quit Roamies, start it, and at once type** "What's first today?"
   You should hear: the reply in the natural voice (George), its first word a few seconds after the text appears,
   not the Mac's voice. In the activity log: `kokoro_ready` before `speech_first_audio {"voice":"natural"}`.
2. **Set `"waitAtStartSeconds": 0`** under `"kokoro"`, quit, start, and type the same at once.
   You should hear: the Mac's voice for that reply, and George for the next one once it has loaded. Set it back to 8.

## Group 3: features 19 and 21

### Feature 21, part (a): the orb, its states, the bubbles and cards

**Before.** Build from `next`. Keep `artboards` open beside it: `~/Documents/roamies-reports/roamies-design/project/`
(`OrbStates`, `InstrumentSend`, `InstrumentQuestion`) and `orb/index.html`. Checks 1 to 8, 11 and 13 are about how it
looks: no test can judge them.

1. **At rest, from across the room**, on a dark window, then on the desktop, then on a white page.
   You should see: the orb on its dark disc, the same over all three; the dial with today's blocks; completely
   still. In Activity Monitor, Roamies' overlay page uses no CPU after a few seconds.
2. **Listening:** hold the talk keys and say something.
   You should see: a bright open ring, the particles rippling with your voice; still again after the reply.
3. **Thinking:** type a request that needs a tool ("What's on my list?").
   You should see: one arc travelling round a dotted ring in the centre while it works; it moves smoothly, not jerky.
4. **Speaking:** with spoken replies on, ask something with a longer answer.
   You should see: five bars in the centre following the voice, flat in its pauses.
5. **Waiting on you:** stand down for a minute while a reminder comes, then speak.
   You should see, while something waits in the quiet queue: an amber half ring and its count in the centre.
6. **Stood down** (your phrase or shortcut).
   You should see: one dim grey ring with a flat dash, nothing else; readable as "off" from across the room.
7. **Pi working:** send a read-only task to pi.
   You should see: three short arcs that don't move while pi works; gone when it reports back.
8. **The dial:** check it against your day (`calendar.dayStart` to `calendar.dayEnd`).
   You should see: your blocks where their times are round the face, from the start of the day at the top; the line
   for now at the right place; it moves on every five minutes.
9. **Size:** set `"orb": { "size": 140 }` in settings.json, then 80, then take it out, and quit and open Roamies
   after each change (the size reaches the page when it loads, not with a request).
   You should see, after each start: the orb larger, then smaller, then 100. Its home corner keeps the same
   margin in orb widths.
10. **Clicks:** click the orb's edge, then its centre.
    You should see: a click on the edge reaches the window underneath; the centre can be dragged.
11. **The Send bubble and a yes/no question** against `InstrumentSend` and `InstrumentQuestion`.
    You should see: near-black, thin line, square corners with short blue corner marks, the buttons 44 points high,
    Send filled in blue; the text in the system fonts. (The label row with the countdown ticks, the tags and the
    prompt block of the artboard are not built: see the report.)
12. **No sounds:** a reply, a drawing, a list, the setup guide.
    You should hear: nothing from the page (the voice helper's own listening chime still plays if Sound is on).
13. **Cards and the research card** (a list, the day, found files, a web answer): the same style as the bubbles.
14. **The setup guide** (the panel's "Setup guide" link): Welcome, Permissions, Connect AI, Replies, Shortcuts, Find me; the orb
    beside it; no look or size picker, no chat, no drawing demo; and no tour on the desktop after Done. Connect AI
    shows Claude and, under "Use an API key instead", Anthropic only. Replies has no key form, no affiliate link and
    no billing note.
15. **The draining ring:** ask something that ends in a question with spoken replies on, and stay quiet.
    You should see: when the microphone opens for your answer, the ring drains from the top over the answer window
    (10 s), over a faint ring. Say a word or two and stop: it goes on from where it was. Then hold the talk keys or
    clap: a full ring.
16. **SF Pro against SF Mono:** with `BUBBLE_TEXT` at `'sans'` (in `showcase/roamies/agent.js`), ask something with a
    time, a number and a path in its answer ("Where's my plan, and when's my next call?").
    You should see: the words in SF Pro; 10:30, the number and `~/…` in SF Mono; no letter shifts along its line
    while the reply streams in. Then set it to `'mono'`, `./build.sh dev`, and ask the same: all in SF Mono, as
    before. Keep the one you prefer.
17. **The read-only countdown:** send a read-only task to pi with `autoSendReadOnly` on.
    You should see: the Send bubble's first line still says "Asking pi in 5 s" (your `autoSendReadOnly`; 5 is the
    default) with "Send now" and "Don't send", as
    before (the artboard's countdown ticks come with part b).

### Feature 21, part (b), first commit: Anthropic and the local model only

**Before.** Build from `mission-control` (or `next` once merged). Your own sign-in stays as it is: nothing here
asks you to change it.

1. **Start-up:** start Roamies.
   You should see: no line about providers (your sidekick.json names a Claude model); the tray menu's first line
   is your Claude model "· Anthropic".
2. **The Claude Model list** in the icon's menu (the panel is deleted since): open it.
   You should see: Claude's models only, the current one ticked; no other provider anywhere in the menu.
3. **Pick another Claude model** there, then back.
   You should see: "Switched to …" each time; the tray menu's first line follows.
4. **The setup guide's Connect AI** (Sign In… in the icon's menu): Claude only; under "Use an API key instead",
   Anthropic only; the note says your messages go to Anthropic.
5. **A request:** "What time is it?", typed, then spoken.
   You should see: answered as before, on Claude's route (Activity log: `request` with your Claude model, no
   `provider_refused`).

### Feature 21, part (b): Mission Control (first build)

**Before.** `./build.sh dev` from `mission-control`. Keep the artboards open beside it (`Overview`, `Today`,
`Privacy`, `Models`, `PiPage`, `Memory`, `Safeguards`, `Settings`). How it looks is yours to judge; the layout is a
first pass on the artboards' grid.

1. **Opening:** click the tray icon; close it; open Roamies again from Finder (or Raycast); close it; say "Jarvis,
   bring up the Mission Control, please"; type it in the ask bar.
   You should see: the window each time, on the Overview; no reply bubble for the phrase.
2. **Closing:** Esc; the Close button; the window's red button; "close Mission Control".
   You should see: the window gone each time. In Activity Monitor, its WebKit process goes within a few seconds.
3. **Must not open:** say "bring up the mission control slides" and "what is mission control?".
   You should see: ordinary replies; no window.
4. **Each page,** in the sidebar order, against its artboard: what is shown, and whether anything reads wrong.
5. **Today's dial:** the working day from your settings, your blocks, lunch, the now line.
6. **Privacy:** today's requests in the table match "what left the Mac today?"; masking shows counts, never words.
   With a private to-do: "Show them here" shows its title; start a call (FaceTime to yourself, or any app using the
   microphone): the title hides.
7. **Controls:** Say a test line; Stand down (the orb goes grey; Mission Control says Stood down); "bring up Mission
   Control" while stood down (it opens, stand down goes on); on Memory, Forget asks first (say No, then Yes on a
   throwaway fact); Dealt with on a throwaway open item; Open settings.json, Open the reference, Open the logs folder.
8. **A hand-off:** ask for a read-only pi task; on the Pi page, Don't send. Then one that can edit: Send from the Pi
   page. The bubble on screen closes too.
9. **Settings broken:** add a stray character to settings.json, then "bring up Mission Control".
   You should see: it opens; the Settings page shows the same line as the bubble. Put the file back.
10. **At rest:** leave it on Settings for a minute. In Activity Monitor its page uses no CPU; on the Overview it
    refreshes every 5 s (the clock moves).
11. **The wider phrase:** "Jarvis, could you show me the Mission Control, please", "open Mission Control", "show
    Mission Control"; then "hide Mission Control".
    You should see: it opens each time, and hides. "show me the mission control slides" gets an ordinary reply.
12. **Screen sharing, in a real call** (`missionControl.hideFromSharing`, on by default; not claimed anywhere until
    you've checked it). Start a call that shares your whole screen with a second device of yours (FaceTime, Zoom or
    Meet), then open Mission Control.
    You should see: on the other device, the window is missing or blank while everything else shows. Tell me which
    app you used, and what it showed.
13. **Your own screenshot, as a second check:** with Mission Control open, press ⇧⌘3.
    You should see: in the screenshot, Mission Control missing or blank.
    Then add `"missionControl": { "hideFromSharing": false }` to settings.json, close and open Mission Control, and
    repeat 12 and 13: now it shows. Put the setting back (or remove it).
14. **The icon's menu** (right click on the menu bar icon): the switches are there, ticked when on (Spoken Replies,
    Talk Keys, Mute Mac While Talking, Auto-Listen, Allow File Edits & Commands, Sound Cues, Open at Login), the
    Claude Model list with the current model ticked, Sign In… (the setup guide), Open Mission Control.
    You should see: switching one changes it at once, and Mission Control's Settings page shows the new value under
    Switches, with no control there. There is no Open Panel…, and a left click opens Mission Control.
15. **The Send bubble** (keep `InstrumentSend.dc.html` open beside it): ask for a pi task that can edit.
    You should see: "For pi" with ten ticks and the seconds left, "Send this to pi?", the amber "Can edit files and
    run commands" and "Sandboxed", the folder, the prompt in monospace, Send and Don't send, "Say send or no, or
    click." Say something else ("maybe"): the last line shows what was heard. Tab and Y or N work as before; Don't
    send. A read-only task: "Read only", and the ticks count down to sending by itself.
16. **The network guard, in use:** a normal request, a private one, Mission Control's pages.
    You should see: nothing changes. "I stopped a connection to …" should never appear; if it does, tell me the host
    it names.

17. **The claude program's download bubble** (optional; it needs the program out of the way for a moment). Quit
    Roamies, rename `~/.gg/claude-code/2.1.318` to `2.1.318-off` in Finder, start Roamies, then Sign In… in the
    icon's menu.
    You should see: "Signing in to Claude needs the claude program, which isn't on this Mac yet. Download it once from
    registry.npmjs.org? Nothing else is fetched from there." Choose Don't download: "Not downloaded, so Claude isn't
    signed in. Ask again when you want it.", and no "I stopped a connection" line. Quit Roamies, rename the folder
    back, start it again. (Choosing Download instead fetches the program once from the internet, with the progress in
    the setup guide; then "What left the Mac today?" names the download.)

### Memory with Mission Control closed, open and closed again (during your live run)

Nothing to run on my side. With `"measureRequests": true` in settings.json for the live run:

1. **Closed:** Mission Control closed, Roamies at rest for 2 minutes. In Activity Monitor (Memory tab, search
   "Roamies"), take a screenshot showing Roamies, its Web Content processes, node and roamies-voice (and Python,
   if the natural voice is on).
2. **Open:** open Mission Control on the Overview (it refreshes every 5 s) and leave it 2 minutes; take the same
   screenshot. Then go through the other seven pages and take one more.
3. **Closed again:** close it (Esc), wait 1 minute, take the same screenshot.
4. Note the clock time of each step. Afterwards I read the memory lines the log has for those minutes and report,
   per process: closed, open, after closing, against the 24 November numbers.

### Fixes after installing `next` (2026-11-28 20:17)

On branch `fixes-after-install`. Spoken replies on, Auto-Listen on.

1. **Mission Control minimised (item 3).** Open Mission Control and minimise it (the yellow button). Then, one at a
   time, minimising it again after each: say "bring up Mission Control"; click the tray icon; open Roamies again from
   Finder (or Raycast).
   You should see: each time the window comes out of the Dock and stands in front of the other apps' windows.
2. **A card you were asked about (item 2).** Ask by voice "what to-dos do I have still open?" and wait for a reply
   that ends with a question ("Which would you like booked?").
   You should see: the reply's bubble stays while the microphone is open and after it closes, and the orb doesn't
   step away. Then say "never mind": the bubble closes after a moment, nothing is said, and the log has
   `exchange_end {"by":"dropped"}` and no `request` line for it. Ask again and this time answer: the bubble goes as
   the answer starts. Ask once more and then ask something unrelated: it goes too.
3. **"Jarvis, wake up" (item 4).** Stand down, wait a minute, then say "Jarvis, wake up".
   You should see: stand down ends, "I'm here" (or the line about what happened meanwhile, if anything was held), and
   no `request` line in the log for it. Not stood down, "Jarvis, are you there?" typed: "I'm here", no request.
4. **Something that must still reach the model:** "remind me to wake up at seven tomorrow" and "never mind the
   report, what's on Friday?".
   You should see: both answered as ordinary requests.
5. **Times said as words (item 5).** Ask "book test number two at 9 pm for 30 minutes", then "what's on today?".
   You should see: the bubbles show "21:00" (the 24-hour clock everywhere since 2026-12-02); the voice says "nine pm" and "nine thirty pm",
   never "nine zero zero".

After your answers of 21:26 (use throwaway to-dos: "throwaway one", "throwaway two"):

6. **"Tick it off" by code (item 1).** Ask "book throwaway one for later today for 30 minutes". Then say "Jarvis, can
   you please tick it off? I won't manage it."
   You should see: ""throwaway one" is done, here and in Super Productivity." (with or without "sir"), no `request`
   line for it (the log has `done_by_code {"how":"it"}`), and in Super Productivity the task done and gone from Today.
   Then "mark throwaway two as done" (made beforehand with "add a to-do: throwaway two"): the same, `"how":"title"`.
7. **Check A (from the plan).** Book "throwaway three" for later today, then say "take throwaway three off the
   calendar". Does the task still show in Super Productivity's Today? (Tell me: if it does, clearing its day goes
   into the next fix.) On `clear-day` (2026-11-29): with Super Productivity's Today view open, ask "add a to-do:
   throwaway six", then "book throwaway six for later today for 30 minutes", then "take throwaway six off the
   calendar". You should see: the task leaves Today and stays in Inbox, open, without a time; the log has
   `calendar_day_cleared`. Then give "throwaway seven" a day by hand in Super Productivity (another day), book it and
   take it off: its day stays.
8. **A dropped task (item 1).** Make "throwaway four", then ask "drop throwaway four, I won't do it" (so that Claude
   drops it).
   You should see, after the reply: a bubble ""throwaway four" is dropped here. Close it in Super Productivity too?"
   with "Close it" and "Leave it". "Leave it": the line ending "Mark it done" closes it there too." Then say "mark
   throwaway four as done": done in Super Productivity too.
9. **A bare "no" and hesitation (item 6).** After a reply that asks you something, say "no".
   You should see: "Very good, sir." (or without "sir"), and no `request` line. Then hold the keys and say only "so"
   or "um": nothing said, no `request` (`filler_dropped` in the log).
10. **Fewer questions (item 6).** Ask a few ordinary things by voice, as on turns 15 to 21 ("Jarvis, are you there?"
    aside, which code answers). You should see: few replies end with a question; one ending with "Anything else?" or
    "How can I help?" opens no microphone (`auto_listen_skipped {"why":"courtesy"}`).
11. **Small words (R1 to R3).** Say "Jarvis, can you please stand down?" (it stands down), "Jarvis, uh, please bring
    Mission Control." and "Bring mission control." (it opens; no `request`). With a missed task's question on screen
    ("leave it" is one of its answers), say "leave it": the question takes it, not the card.
12. **The two tools.** Say something the phrases don't match: "Jarvis, could you go quiet for a while?" and "can I see
    the control room?". You should see: Roamies stands down (log `stand_down {"by":"tool"`), and Mission Control
    opens (`mission_phrase {"open":true,"by":"tool"}`); one `request` line each, nothing said after.
13. **A claim nothing backs.** Hard to make happen on purpose; if a reply ever says "Standing down", "Bringing up
    Mission Control" or that a to-do was changed without it happening, you should see instead the app's line ("I
    haven't stood down…", "Mission Control isn't open…", "Nothing was changed in that request…") and
    `claim_replaced` in the log.
14. **The pauses (R4).** Ask for a three-sentence answer ("tell me in three sentences what you do"). You should hear:
    about a third of a second between sentences instead of most of a second; judge the voice and speed by ear.

After your answers of 2026-11-29 (the queue, item 1):

15. **"So", "well" and "just".** Say "So, Jarvis, stand down", then "wake up"; then "Well, just bring up Mission
    Control". You should see: it stands down, wakes, and Mission Control opens; no `request` line for any of them.
16. **"None of these".** Make two to-dos with the same title ("add a to-do: throwaway five", twice), then say "tick
    off throwaway five". You should see: "Which one is done: …?" with the two titles and a last button "None of these".
    Click it (or say "none of these"): nothing is marked, nothing is said, and the log has `done_which
    {"picked":false,"none":true}` and `exchange_end {"by":"none"}`.
17. **The list's outline.** Ask "what's on my list?". You should see: the numbers and today's plan, with no "Shall I
    go through them?" at the end (the details are there if you ask).

### Mission Control after the screenshots of 2026-11-28 20:40 (queue item 3)

1. **The title bar.** Open Mission Control. You should see: the title bar dark like the page (no white band), with
   the usual coloured buttons and a light title.
2. **No "null".** On the Overview you should see: no "null" under the heading or in the top bar. Stand down from
   the header too: the top bar shows "Stood down" and no "null".
3. **Masking (A).** With your masking list empty and `masking` true, you should see:
   - Privacy: "Masking Off", Words "none listed";
   - Safeguards: guarantee 09 "off", and Checked now "Masking off, no words listed".

   Add one throwaway word to `mask.other` and reopen Mission Control. Both pages say "on" and "1 word". Take the word
   out again afterwards.
4. **The voice (B).** Overview → Systems → Voice, and Models and voice → Speaks with. You should see: "Kokoro,
   bm_george" (or your voice's name) in both, and no source text.
5. **The local model (C).** Models and voice → Local model. You should see:
   - a word (off, running, asleep or set up), the same as on the Overview;
   - Model and Where filled;
   - a line saying what the word means.

   With `local.address` empty it says "off".
6. **The working day (D).** Settings → As they are now → Working day. You should see clock times, for example
   "09:00 to 18:00 · lunch 12:30 to 13:30". The dials on Overview and Today begin and end at your own day's times,
   with lunch shown.
7. **Hearing (E).** Models and voice → Hearing. You should see one row each for:
   - Talk keys;
   - A question with buttons;
   - Jarvis's own question (with what it needs when it is off);
   - Ask About an Area;
   - "A clap: no: hands-free wake is not built".
8. **Left this Mac today (F).** Overview. The line under the list should read "This list shows only the time and size
   of each request, never what was in it." Ask "what's on my screen?" while a never-look app fills the screen, so the
   capture is refused. You should see: the request is counted, but no screen capture is added for it.
9. **The listening pill (H).** Hold the talk keys. You should see: the bars beside the pointer in a square, flat,
   dark box with a light-blue outline and light-blue bars (the orb's colours), with no green and no glow.

### The voice blend (queue item 4)

1. **Blend A.** Put `"voice": "bm_george,bm_daniel"` and `"speed": 1.1` under `kokoro` in settings.json, then restart
   Roamies. Ask something by voice. You should hear: the reply in the blended voice, a little faster than before, with
   no bubble. Mission Control → Models and voice → Speaks with: "Kokoro, bm_george and bm_daniel, blended".
2. **Blend B.** The same with `"voice": "bm_daniel,bm_lewis"`.
3. **Refused.** Put `"voice": "bm_george,am_adam"` and restart. You should see: the start-up bubble "settings.json has
   a value I can't use for: kokoro.voice (bm_george is British English and am_adam is American English; a blend takes
   two voices of one language). I'm using "bm_george"." and you should hear bm_george. Put your blend back.

### The tray menu's switches in settings.json (queue item 5)

1. **First start, before you add anything.** Start Roamies with your settings.json as it is. You should see one
   start-up line: "Four switches moved to settings.json, where only you change them: allowActions,
   autoListenQuestions, muteWhileTalking, talkKeys. Until you add them, the stricter value is used." and one for the
   shortcuts ("Your shortcuts moved to settings.json ("shortcuts")…").
2. **The menu.** Right-click the icon. You should see: Spoken Replies, Sound Cues and Open at Login as before; then a
   greyed "Set in settings.json" with Talk Keys, Mute Mac While Talking, Auto-Listen and Allow File Edits & Commands
   greyed below it. Click each greyed one. Nothing should change, and nothing should be said.
3. **Add the block** from the item-5 report to settings.json and save. Within 30 seconds the menu shows your values,
   and the next start says nothing about switches or shortcuts.
4. **File edits on.** Set `"allowActions": true`, save, and ask Jarvis to type a word into TextEdit. It should go
   through `safety.mjs` as before. Set it back to `false` and ask again: it should say file edits are off in
   settings.json.
5. **Talk keys off.** Set `"talkKeys": false` and save. Within 30 seconds holding ⌃⌥ should open nothing, and the
   menu shows Talk Keys unticked. Set it back to `true`.
6. **Broken file.** Put a stray letter in settings.json and save. Mission Control → Settings → In settings.json
   should show `allowActions` off and `talkKeys` off. Mend the file.
7. **Shortcuts.** In `"shortcuts"`, set `"show": "Control+Alt+KeyL"` (the same as `list`) and restart. You should
   see: "settings.json has a value I can't use for: shortcuts.list (it is the same as shortcuts.show). I'm using
   "Control+Alt+KeyS"." ⌃⌥L should show Jarvis and ⌃⌥S the list. Set `"show"` back to `"Control+Alt+KeyS"`.
8. **The setup guide.** Open Sign In… → the guide. The "Edit files and run commands" row should read as text with
   no switch, and the Shortcuts step should show your keys with their setting names and no Change buttons.

### Small things on `next` (the owner's second queue, item 1, 2026-11-30)

1. **An early edit.** Start Roamies, and within 20 seconds set `"muteWhileTalking"` to the other value and save.
   Within 30 seconds of the save the menu shows the new value (item 9's failure 2).
2. **Auto-Listen alone.** With `"autoListenQuestions": true` in settings.json, ask by voice something Jarvis answers
   with a question. The microphone opens for the answer whatever the menu's old Auto-Listen had.
3. **"Half past four" at night.** After 16:30, say "Remind me at half past four to pick up the parcel." You should
   see "… tomorrow at 16:30.". Say "Remind me at half past four in the morning to …": 04:30.
4. **The matrix.** Ask "How do my to-dos sort in the matrix?". Jarvis says the numbers and doesn't offer the details.
5. **A private to-do on a fresh setup** (only with a throwaway home, never yours): the first-time question shows
   "1 private to-do", never its title, and says only the count.
6. **A time typed with a leading zero** (the owner, 2026-12-01). Type "Remind me at 04:30 to check the oven." You
   should see "… at 04:30." (tomorrow, after 04:30). Type "Remind me at 4:30 to …": 16:30, as in check 3.

### Company (feature 44, queue item 8a; merged into `next` 2026-11-30)

Spoken replies on (the icon's menu), the natural voice or the Mac's.

1. **On.** Hold ⌃⌥ and say "Jarvis, we have company". You should hear "Understood." and see COMPANY under the orb.
2. **A request.** Ask by voice "what's on my plan today?". The bubble shows the full answer; you should hear only
   "Something for you on screen, sir." (or without "sir"). Ask a second thing within 30 seconds: nothing is spoken.
3. **A reminder.** Ask Jarvis to remind you of something in two minutes, then wait. The bubble shows the title; you
   should hear "A reminder for you on screen."
4. **pi.** Ask by voice for a small read-only task for pi. You should hear "A question for you on screen." and the
   answer window should open: say "send". When pi finishes: "pi has finished; the details are on screen."
5. **Mission Control.** Open it. Privacy → the Company box reads On, and Private mode reads "Not while you have
   company." instead of "Show them here".
6. **Quit and reopen Roamies.** COMPANY is still under the orb.
7. **Must not switch.** Say "we have company coming on Friday" and "are we alone again tomorrow?". Both go to Jarvis
   as ordinary questions; the mark stays.
8. **Off.** Say "we're alone again". You should hear "Very good. Back to normal." The mark goes, and the next reply
   is spoken in full.

### Welcome back (feature 43, queue item 8d; merged into `next` 2026-11-30)

Before you start: for a quicker check, set `"welcomeBack": { "on": true, "afterMinutes": 5 }` in settings.json and
restart Roamies.

1. **A reminder meanwhile.** Ask for a reminder in 3 minutes, then leave the keyboard and mouse alone for 6 minutes
   (the reminder speaks to the empty room). Move the mouse. About 10 seconds later you should see and hear "Welcome
   back. While you were away, a reminder came due at HH:MM (<title>)."
2. **Nothing meanwhile.** Leave the Mac for 6 minutes again, with nothing due. Move the mouse: nothing is said.
3. **Talking at once.** As check 1, but start talking to Jarvis as soon as you are back: no greeting.
4. **Stood down.** Stand down, leave for 6 minutes with a reminder due, come back and say "stand up": stand down's
   own line, no greeting.
5. **Company.** Say "we have company", then as check 1: you hear "Welcome back. Some things for you on screen.", and
   the bubble shows the full line.
6. **pi.** Hand pi a short read-only task and leave for 6 minutes: the greeting says "pi finished".

Afterwards, put `afterMinutes` back to 30 (or remove the block).

### Laying things out (feature 45, queue item 8c; merged into `next` 2026-11-30)

Before you start: a to-do with a note linked to it (ask Jarvis "link the note <title> to <to-do>"), and a block for it
about 8 minutes from now ("put <to-do> on the calendar at HH:MM for half an hour").

1. **The line.** Don't mention the to-do. 5 minutes before the block, you should see and hear "<to-do> starts at
   HH:MM. 1 note is linked to it. Shall I show it?", with Show and Not now.
2. **Show.** Click Show. A card lists the note's title (no text of it). Click the title: Finder opens with the note
   selected. Nothing opens in Obsidian or any other app.
3. **Spoken about.** Make another block 8 minutes ahead and, within 3 minutes, ask something that names its to-do
   ("how long will <to-do> take?"). At 5 minutes before, nothing is said.
4. **Private.** A private to-do's block (made in private mode): you hear "A private block starts at HH:MM."; the
   bubble shows its title.
5. **Late start.** Quit Roamies, and open it again after a block has started: nothing is said for that block.
6. **Stand down.** Stand down 6 minutes before a block, and say "stand up" before it starts: the line comes with the
   queue. Stand up after it starts: it is dropped ("Dropped as out of date: 1 laying-out line.").
7. **Left unanswered.** For a block with a note linked, leave "Shall I show it?" alone: the bubble closes when the
   block starts, and no card comes.

### Self-check (feature 42, queue item 8b; merged into `next` 2026-11-30)

1. **All well.** A few minutes after starting, type "Jarvis, is everything all right?". You should see "All well. The
   settings, Super Productivity, Claude, voice, permissions, shortcuts, folders and the disk are fine." ("the local
   model" is named too when `local.start` is set in settings.json.) No reply is
   asked of Claude (Mission Control → Overview, "Left this Mac today", has no new request).
2. **Super Productivity closed.** Quit Super Productivity and wait up to 16 minutes (one sync, then the next check).
   You should see and hear "Super Productivity isn't running, so the plan can't sync. Opening it puts that right."
   Open it again; Mission Control → Overview's Self-check box shows "All well" after the next check.
3. **Said once a day.** Quit Super Productivity again the same day: nothing more is said; Mission Control lists it.
4. **The vault.** Rename the vault folder (in Finder) and wait for the next check. You should see "The vault isn't
   where it was, so notes can't be read or written there. Put it back, or change "vault" in settings.json." with the
   path, and hear it without the path. Name it back.
   Then rename only the vault's daily-note folder (`Daily`, or your `dailyFolder`): the same line at the next check
   (on a new day, or it was said already today). Name it back. Your vault has no `.obsidian` folder; that is not a problem.
5. **Spoken.** Hold ⌃⌥ and say "Jarvis, is everything all right?". The answer is spoken.
6. **Must not.** Say "is everything all right with the report?": it goes to Jarvis as an ordinary question.
7. **Mission Control.** Overview: the Self-check box beside Systems, with "checked HH:MM". Opening it changes nothing
   in the log but `mission_open`.
8. **Two at once.** Quit Super Productivity and rename the vault before the same check (on a new day): one spoken
   line, "Two things need you: Super Productivity …, and the vault …. Ask "is everything all right?" for what to
   do.", and the bubble lists both as bullets, each with what to do.

### Briefings and one call (the owner's second queue, item 4, 2026-11-30)

1. **The morning briefing.** With `"briefings": { "morning": "HH:MM" }` a minute or two ahead, wait for it. You
   should see and hear "Good morning, sir." and a few short sentences: the to-dos open, due today and overdue; today's
   plan with times ("a private block" for a private one); what pi had yesterday; the questions waiting. Mission
   Control → Overview, "Left this Mac today": no new request. The log has `briefing {"kind":"morning","words":"plain"}`.
2. **The evening briefing.** The same with `"evening"`: "Good evening, sir." (or "That is the day.") and what pi was
   asked today. The day's review, if due, is said first, as before.
3. **A different day.** The next day's briefing is worded differently (the same within a day).
4. **The model's wording.** Add `"briefingWords": "worded"` to settings.json, set a briefing a minute ahead: it is
   worded by the model, as before, and Mission Control shows one request. Take the line out again.
5. **One call.** Say "show my list". You should see the list and "Your list is on screen." (after anything Jarvis
   said first). Mission Control → Overview, "Left this Mac today": one request. The log has
   `one_call {"tool":"show_list","ended":true}` and `request_done` with `"calls":1`.
6. **Booked in one call.** Say "put the grant slides on the calendar tomorrow from 10 to 11": you should see
   ""Grant slides" is on the calendar …, 10:00 to 11:00." and the block in Super Productivity; one call.
7. **Still two.** Say "what's due this week?": Jarvis reads the list and answers in his own words (two calls).
8. **Two things at once.** Say "add a reminder to call the bank tomorrow at nine and show my list": if Jarvis calls
   both tools at once, both are done and he answers in his own words. If he calls them one after the other, only the
   first is done (the known limit, said in LOCAL-ONLY.md); say the second again.
9. **After one call.** Right after check 5, say "what did you just do?": Jarvis knows he showed the list.
### Memory (the owner's second queue, item 3, 2026-11-30)

Before you start, make a copy of `~/.gg/sidekick/memory.json` if you want one of your own (Roamies keeps
`memory.json.before-names` beside it; that copy is made once and never overwritten).

1. **The rewrite.** Start Roamies. Mission Control → Memory: your facts read "Sir …" (your form of address), never
   "Office". If any were about testing Jarvis (like the ask_pi one), they are in the box "Old facts: keep or forget?"
   with "about testing Jarvis or the app"; a fact whose date has passed has "its date, …, has passed". The box shows
   at once this first time. `~/.gg/sidekick/memory.json.before-names` is there.
2. **Keep.** Click Keep on one fact in the box: it moves to "Facts it remembers". Nothing new under "Left this Mac
   today" on the Overview.
3. **Forget.** Click Forget on one in the box and say yes: it is gone from the page (deleted for good).
4. **Gone through.** Keep or forget everything in the box: the box goes, and comes back on the 1st of next month if
   something is on it then.
5. **A date.** Tell Jarvis "my talk at the institute is next Tuesday" and start a new conversation (the icon's menu,
   New Chat). The Wednesday after that talk, the fact is in the box with "its date, …, has passed".
6. **A correction.** Tell Jarvis "the grant is due on Friday", start a new conversation; then "I submitted the grant
   today", and start another. In the box: the first fact, "replaced by: Sir's grant was submitted …" (or close).
7. **Testing.** Say "Jarvis, I'm just testing your voice", start a new conversation: no new fact about it.
8. **Forget by words.** Say "forget that my sister lives in Rome" (or any fact you see on the page): no question; the
   fact moves to the box with "set aside when you asked to forget it".
9. **Forget, asked.** Say "my sister moved, I think": if Jarvis wants to forget that fact, a bubble asks "Forget "…"?"
   with Forget it and Keep it. Keep it: it stays.
10. **Your name.** Add `"ownerName": "Tiago"` (or your name) to settings.json and restart: Jarvis calls you by it
    when he names you; the facts on the page still read "Sir …".
11. **Open items.** If an open item was about testing, Mission Control → Memory shows it with "about testing: not
    handed over, asked about at the evening review". At the evening review: "Keep it open?". Keep it: the note goes.

### Understanding what you mean (the owner's second queue, item 5, 2026-11-30)

The app needs a rebuild and reinstall for checks 3 and 4 (the voice helper changed). Mission Control → Overview,
"Left this Mac today", counts the requests.

1. **By meaning.** Type "could I see mission control": it opens, with no request. Type "let's have mission control
   up", then "put mission control away": it opens, then closes. No request.
2. **Not taken.** Type "what is mission control?": Jarvis answers it in his own words (a request); the window doesn't
   open.
3. **Said.** Hold the talk keys and say "Jarvis, could I see Mission Control?": it opens, no request. Say it a few
   times, quickly or mumbled. The log (`~/.gg/sidekick/logs`) shows `meaning {"action":"missionOpen","by":…}`: "exact",
   "near" or "alternative" says which layer took it.
4. **Misheard.** Say "bring me Mission Control" until the bubble shows something else ("should control", "mission
   patrol"…). Either it opens with no request, or Jarvis is asked (one request) and opens it with his tool.
5. **The model's tool.** Type "make mission control go away": it closes (one request), and the question comes:
   "Shall I take "make mission control go away" as "close Mission Control" from now on?". Click Yes.
6. **Learned.** Open Mission Control, then type "make mission control go away" again: it closes, with no request.
7. **Forget.** Mission Control → Settings → "Your wordings": the wording, "close Mission Control · learned <today's
   date, as "Wednesday 2 December"> · used 1 time". Forget → confirm: it goes. Type it again: a request again, and no question (not asked again for 30 days).
8. **No.** Type "is there stuff for me": "Nothing is waiting." (or what waits), then the question. Click No. Nothing is
   listed in "Your wordings".
9. **The others.** Type "how did the day go for me" (a request, the review given by the app), "what has gone out to
   Anthropic so far" (by meaning, no request), "is every thing all right" (near), "are you awake" (by meaning).
10. **Marked done and found.** "mark <a to-do> as complete" and "where did I store <a file>.xlsx": done and found by
    code, as "mark it done" and "where is" are.
11. **Off.** Add `"understanding": { "on": false, "nearly": true, "learn": "ask" }` to settings.json: "could I see
    mission control" is a request again; "bring up Mission Control" still opens it. Put it back.

### The hearing (the owner's second queue, item 6, step 5, 2026-12-01)

The app needs a rebuild and reinstall (the voice helper and the shell changed). Add `"privateTitles": false` inside
`"understanding"` in settings.json first: the start-up line names it until then.

1. **Your titles heard.** Have a to-do with an unusual title (a name, a project word). Hold the talk keys and say "mark
   <its title> done" a few times: the bubble shows the title as written more often than before the update.
2. **A near title.** Say "mark <its title> done" mumbled, or with one word changed a little ("budget the view" for
   "Budget review"): "Did you mean "Budget review"? Nothing is marked done until you say yes." Say "no": nothing
   changes. Again, and say "yes": it is done, and the line says so.
3. **Not near.** Say "mark the report done" with no to-do near it: Jarvis gets it as an ordinary request.
4. **The name heard near.** Say "Travis, open mission control" (or say "Jarvis" so that the bubble shows another
   name): it opens, no request. The log shows `name_near {}`. Type "Travis, open mission control": it goes to Jarvis
   as typed (a request).
5. **Private titles.** With a private to-do: `"privateTitles": false` (the default): its title isn't helped, and a near
   one is never asked about. Set it to `true`: within a minute the recogniser is told it, and check 2 works for it.
   Put it back.
6. **Off.** `"nearly": false`: check 2 and check 4 go to the model as before.

### The watchdog (the owner, 2026-12-03, turn 2)

The app needs a rebuild and reinstall (the shell changed). `limits.watchdogSeconds` is 60 unless you set it.

1. **A frozen sidecar is restarted.** In Terminal: `kill -STOP $(pgrep -f 'Roamies.app/Contents/Resources/sidecar/sidekick')`
   (it stops answering, as a frozen one would). About a minute later, and about 7 s after that, Roamies says "I stopped
   answering for a minute, so I restarted myself." `~/.gg/sidekick.log` ends with a `[watchdog]` line, and
   `~/.gg/sidekick/stuck/` has a new folder with `doing.json`, `sidekick-log-tail.txt` and `activity-tail.log`.
2. **With a request in flight.** Ask something long by voice ("tell me about the history of Venice"), and while it
   answers run the same command: the loading ends after about a minute, and the line is "… Your last request didn't
   finish: ask me again?". Ask again: it is answered.
3. **Off.** Set `"watchdogSeconds": 0` under `"limits"`, run the command, wait two minutes: nothing happens. Then
   `kill -CONT` with the same `pgrep` and Roamies goes on. Put it back.
4. **The line follows the setting.** Set `"watchdogSeconds": 45`, run the command: about 45 s later (and 7 s more)
   "I stopped answering for 45 seconds, so I restarted myself." Put it back.
5. **Work is not restarted.** Hand pi a task that can edit in a git project (the undo snapshot), and ask Claude
   something long: nothing is restarted, however long they take.

### The recordings helper (the owner, 2026-12-03; not in the app)

In Terminal: `node ~/Documents/Roamies/showcase/tauri/sidecar/bench/record.mjs`.

1. **The first run.** It builds the recorder (a few seconds), and macOS asks once: "“Terminal” would like to access
   the microphone." Allow. The microphone it names is the one in System Settings > Sound > Input.
2. **A line.** Enter, say the words, any key: `Saved <file> (n s).`, and the next line comes. Play the file in
   `~/Documents/roamies-reports/my-recordings/` (Quick Look): it is your voice, whole.
3. **Redo, type, skip.** `r` records the last one again; `t` asks what you said in it and writes it into
   `my-recordings/sentences.tsv` (only that line); `s` skips a line.
4. **Stop and go on.** `q`, then the same command: it starts at the line after the last one recorded; the skipped ones
   are offered at the end.
5. **Silence.** On a `silence-` line, Enter records 5 s by itself.

### The local route, turn 3 (the owner, 2026-12-03)

In private mode ("Keep this private."), with the local model set up; say "back to Claude" after.

1. **No change asked, nothing replaced.** Say "the mission went well", then "wake up at 7": a reply in words, never
   "Nothing was changed." (unless it says it set something).
2. **A change claimed and not made, replaced.** Since round 2, item 5, "Remind me about the seminar." gets code's
   question first ("When should I remind you?"); say "never mind". To see the replacement, say "Note that the seminar
   moved." (no time to ask about): if the reply is only "Noted." or "I will remember it", you get "Nothing was changed."
   instead, and the activity log's `local_request` line has `"by":"replaced","changeClaimed":true` (2026-12-05).
3. **Mission Control is Roamies' own.** Say "Could you open the Mission Control app?": either code takes it, or the
   model's `open` does. Either way Roamies' window opens, with no "Open Mission Control?" question, and macOS's
   Mission Control (all windows spread out) never appears.
4. **A wording you taught works offline.** One you taught earlier (Mission Control's Settings page lists them) does
   its action in private mode, with no reply from the local model first.
5. **Claude's route.** Out of private mode, type "Open the Mission Control app.": Roamies' window, never macOS's.

### The tool catalogue (round 2, item 2, 2026-12-03)

1. **The Tools page.** Open Mission Control and go to Tools: "What is sent" says how many tools go to Claude with
   every request (27; since round 2, item 3), through the look-up (20) and to the local model (14), with their tokens; "The catalogue" says every tool has a row and every row a tool.
2. **Uses counted.** Say "open Mission Control" (by code), then "what's on my calendar tomorrow?" (by code since round
   2, item 6). Reopen the Tools page: `open_mission_control` and `show_day` each show one more use "by code", today.
3. **Nothing written by looking.** Opening the Tools page makes no request and adds no ledger line (What left the Mac
   today? is unchanged).
4. **Phrases counted, and where to forget.** Say "stand down", then "wake up", and type "Keep this private." then
   "Back to Claude.". On the Tools page, `stand_down` and `private_mode` show their uses by code. The line under the
   title says wordings are forgotten on the Settings page; the Tools page has no Forget.

### Claude's core set and the look-up (round 2, item 3, 2026-12-03)

1. **Drawing still works.** In a New Chat, ask "explain how a piston engine works": a drawing appears, after one
   short extra pause the first time in the conversation (`more_tools`, then the drawing). Ask for another drawing:
   no extra pause.
2. **What is sent.** Mission Control → Tools: "To Claude, with every request" says 27 tools; "Through the look-up,
   when needed" says 20; `draw` reads "Claude, through the look-up".
3. **A change waits for a fresh conversation.** Add `"draw"` to `tools.core` in settings.json. Ask anything: the Tools
   page still says 27. Use New Chat and ask again: 28, and `draw` reads "Claude".
4. **A wrong name.** Put `"drawing"` in `tools.core`: the start-up notice names `tools.core`, and the default list is
   used.

### A Stop mid-call on the API route (round 2, the owner's answer of 2026-12-03)

1. **Counted as an estimate.** Signed in with an API key, ask for something long ("Tell me the history of the
   microscope in detail") and press Stop while the answer is being written. Ask "What left the Mac today?": the answer
   says how many of the tokens are an estimate, for 1 model call stopped before the provider reported its count. The
   request's line in `~/.gg/sidekick/ledger.jsonl` has `estimate`; the activity log has `estimated_usage`.

### Memory that bears on the request (round 2, item 4, 2026-12-04)

1. **Only what fits.** With a few facts remembered (Mission Control → Memory), in a New Chat ask something that
   shares a word with one of them ("how is my cello practice going?" when one says you play the cello): the answer
   uses it. Ask something that shares no word with any ("what time is it?"): nothing about you is brought up.
2. **Once per conversation.** Ask about the same thing again: the answer still uses it (it was given earlier in the
   conversation).
3. **Not the app's words.** With a fact about your calendar habits ("I like my calendar blocks to be at least 30 minutes
   long"), ask Claude to schedule 45 minutes for a to-do tomorrow: that request's `live` line in the activity log has no
   `facts` part.

### Code asks for a missing piece (round 2, item 5, 2026-12-04)

1. **A reminder with no time.** Say "remind me to call the plumber": Jarvis asks "When should I remind you?" at once,
   with up to three times and "Never mind". Say "at five": the reminder is set for 17:00.
2. **A button.** Type "book two hours for <one of your to-dos> on Thursday": "What time?" with Thursday's free
   starts. Click the first: the block is offered or booked at that time. The question and its buttons never name the
   to-do.
3. **Never mind.** Say "remind me to water the plants", then "never mind": nothing is set and nothing more is said.
4. **Typed.** Type "remind me to send Marco the slides"; while the question is open, type "tomorrow at 9": the
   reminder is set for tomorrow at 09:00.
5. **Offline.** With the local route, say "remind me to call the plumber" and answer "at five": set, with no wait
   for the model.
6. **Typed, not an answer.** Type "remind me to call the bank"; while the question is open, type "what's the
   capital of Peru?": the question goes away and Jarvis answers the new question.

### Requests that need no model (round 2, item 6, 2026-12-04)

1. **A reminder.** On Claude's route, say "remind me in 20 minutes to call Anna": the line comes at once, and the
   ledger has no new request ("what left the Mac today?" says the same count as before).
2. **A to-do.** Type "add a to-do: buy milk by Friday": "Saved "Buy milk", due on Friday …", no request.
3. **A block.** Say "book an hour for <a to-do, its whole title> tomorrow at 3": booked by code; Super Productivity
   shows it.
4. **A move.** Say "push <a to-do on today's calendar, its whole title> to tomorrow at 10": moved, no request.
5. **Not code's.** Say "book a meeting with Anna about <a to-do's title> tomorrow at 3": code asks "For how long?"
   first (the missing piece, item 5; the owner, 2026-12-05: wanted); answer "an hour": the sentence then goes to Claude,
   which offers the block for a yes.
6. **"It".** After 2, type "it's due on Monday": "Buy milk" is now due on Monday, no request.
7. **Which one.** With two to-dos of the same title, say "make <that title> due on Friday": "Which one?" with both
   as buttons; pick one: only that one changes.
8. **Offline.** On the local route, 3 and 4 make no request to the local model either.
9. **What code did, for Claude** (the owner, 2026-12-04). Say "book an hour for <a to-do, its whole title> tomorrow
   at 3", then "actually make it 5": code asks "At 5, or for 5 minutes?" (2026-12-05); say "at 5": "Move the block for
   "<title>" to tomorrow at 17:00?"; yes: moved to 17:00; "what left the Mac today?" counts one request.
10. **Part of a title.** Say "book an hour for <two words of a to-do's title> tomorrow at 9": "Book "<whole title>"
    tomorrow at 09:00 for 1 hour?"; yes books it, with no request. With a private to-do, the question says "a private
    to-do".
11. **The block or the deadline.** For a to-do with a block and a due day, say "change <its title> to tomorrow at
    10": "The block or the deadline?"; say "the deadline": its due time is tomorrow at 10:00, the block stays.

### The rest of feature 39 on Claude's route (round 2, item 7, 2026-12-04)

1. **Times by code.** Say "could you find an hour tomorrow at 3 for <a to-do>, it's urgent": booked at 15:00 for an
   hour (the activity log's `model_change` shows `placed` with date, start and minutes).
2. **A reminder.** Say "I need to call the bank, remind me at 4": a reminder (not a to-do) at 16:00.
3. **One at a time.** Say "book <one to-do> and <another> tomorrow morning, an hour each": "One change at a time,
   please." and nothing booked.
4. **Code's line.** Say "tell me what else is open, and push <a booked to-do> to 4 pm": "Move the block for "<title>" to
   16:00?"; yes: moved, and the reply is code's line about the move.
5. **A yes first.** In 1, the question "Book "<title>" tomorrow at 15:00 for 1 hour?" comes before anything is booked;
   say no: "Nothing was changed." and nothing is booked.
6. **`claude.confirmChanges` false** (the owner, 2026-12-04). Set it to `false` in `settings.json` and repeat 1: booked
   at once, at 15:00 for an hour, with no question; the log's `model_change` has `"asked":false`. Set it back to
   `true`.
7. **An extra sentence in code's line.** Ask Claude to make a reminder a proper to-do ("make that <reminder> a proper
   to-do"): code's line ends with "It is a to-do now, not a reminder." and no second call to Claude.
8. **Part of a title for a due time, off the calendar and done** (his answer 4 on item 7). Say "the grant report is due
   on Friday" (for "Grant report draft"): "Make "Grant report draft" due Friday …?"; yes: due Friday. Say "take the
   thesis chapter off the calendar": "Take the block for "Thesis chapter 2" off the calendar?". Say "mark the report
   draft as done": "Mark "Grant report draft" as done?"; no: still open. No request to Claude in any of them.

### Fixes after round 2's end-to-end pass (2026-12-05, `fixes-after-pass-2`)

1. **A question left open, then the talk keys.** Say "remind me to call the dentist": "When should I remind you?".
   Press the talk keys and say "who wrote Middlemarch?": the question goes, nothing is set, and Claude answers. Then
   say three more things with the keys ("what's on today?", "remind me in 30 minutes to stretch", "thanks"): each is
   answered as usual; none goes to a bubble (the log has `bubble_answer {"by":"dropped"}` once and no `bubble_heard`
   after it). Said while the question is open, "at five" still answers it.
2. **A typed request's question has a time limit.** Type "could you find an hour tomorrow at 3 for <a to-do>, it's
   urgent" and leave "Book …?" unanswered: after `limits.questionSeconds` (120; 30 to 600) "No answer, so nothing was
   changed.", nothing booked, and you can ask the next thing. The same for code's own questions ("What time?", "Which
   one?") and for every question inside a request: book a to-do over another block and leave "… overlaps … Put it
   there anyway?" unanswered; ask Claude to book a to-do that already has a block by its name and leave "Move it, or
   make a second one?"; "look at the code for me" and leave "Read this file?"; "that old preference is outdated now"
   and leave "Forget …?"; "lift the private mark from <a private to-do>" and leave the yes. Each: the same line,
   nothing done, and the question doesn't come back later. pi's Send bubble is unchanged.
3. **The review update.** After the day's review, move one planned to-do to another day, move another's block within
   today, let a missed one go ("drop it"), then say "review my day": `## Review update` lists "Rescheduled: …",
   "Moved: …" and "Let go: …". Say it again at once: "Nothing has changed since …".
4. **A drop Claude chose.** Make "throwaway four" ("add a to-do: throwaway four"), then "drop throwaway four, I won't do
   it": "Mark "Throwaway four" as dropped?"; yes: ""Throwaway four" is off the list. …", then the bubble ""Throwaway
   four" is dropped here. Close it in Super Productivity too?". (A task taken over from Super Productivity has no such
   bubble: its line says it stays there as it is, as since 2026-11-19.)
5. **A bare number.** See "Requests that need no model", 9. On the local route too: "At 5, or for 5 minutes?" with
   buttons; "for 5 minutes" makes the block 5 minutes long. "Make it 4" on both routes: "At 4, or for 4 minutes?";
   "for 4 minutes": "A block is between 5 minutes and 12 hours long.", no yes asked, nothing changed.
6. **The matrix by code.** Say "how do my to-dos sort in the matrix?" (or "show me the matrix", "what does my matrix
   look like?"): "In the matrix: N urgent and important, N important but not urgent, N urgent but not important, N
   neither, and N not sorted yet." No request, no offer.
7. **New entries together.** On Claude's route, say "my talk at the institute is next Tuesday, and the grant is due on
   Friday": one question, "Save both?" with each title and day; yes: both on the list, one line for both. A change to an
   existing to-do and a new one together: still "One change at a time, please."
8. **A bare hour on a later day.** Say "remind me to wake up at seven tomorrow": 07:00, whatever your working day.
   "Book <a to-do> tomorrow at 5 for an hour": 17:00. Today, "remind me at 7 to stretch" still follows your working day.
9. **Small ones.** Claude's question shows the title as stored ("Book "Thesis chapter 2" …", even when Claude wrote it
   in lower case). The first request of the day starts the handover even when code answers it ("One moment, sir: I'm
   wrapping up yesterday.").

### Answers in your own words (round 3, item 1, 2026-12-06, `natural-answers`)

Before: add `"ownQuestionGapSeconds": 120` to `limits` in `settings.json`. Spoken replies on, unless a check says
otherwise. The spoken ones (1 to 7) are yours; 8 to 10 Claude Code ran in the run tests and the bench.

1. **Spoken: the yes family.** Ask by voice for something Claude books for you ("put the poster printing on my calendar
   tomorrow from 9 to 10"). When "Book …?" is said, answer hands-free "sure", "yes please", "go ahead", "yes, go ahead",
   "please do", "yeah, go ahead, thanks" or "um, yes, sir" (one per try): each saves it. The same with the talk keys.
2. **Spoken: the no family.** The same request; answer "no wait", "not now", "leave it", "don't", "never mind" or "nope":
   nothing is saved; "Nothing was changed." Never a yes.
3. **Spoken: unclear.** The same request; answer hands-free "hmm, which one was that?": the microphone closes, Roamies
   says "I didn't catch a yes or a no" (with "sir" when its clock allows), then the microphone opens again (the listening
   sound) for what was left of the window. Say "the other one": no second line, the bubble shows `Heard "…"`. Then
   "yes": saved. Or say nothing: the window runs out and nothing is saved. The log has `answer_unclear` once. Say
   "okay" alone in the window: no answer, and the log has `okay_alone {}` (a count, no words).
4. **Spoken: the learning question.** Ask in new words of your own for something code knows ("what's sitting in the
   queue for me?"): after the answer, "Shall I take … from now on?" comes once what was waiting has been given. Answer
   "sure": kept. Another time, "not now": not kept.
5. **Spoken: the open items in your words.** With three open items older than `openItemAskDays` (or set it to 1), say
   "review my day". The first question says "…, the first of 3. Keep it open?". Answer "let the to-dos go": all three
   go, in one line naming them ("I've let go of all 3: …"); the note has three `Let go` lines; the log
   `open_items_asked` has `"all":"go"` and no title. Another evening: "keep them": all kept. "Keep that one", then "let
   it go": one at a time. "Leave it": "I didn't catch that", and the question stays.
6. **Spoken: one question at a time.** Start Roamies: for the first two minutes no question comes by itself (no
   first-time Super Productivity question, no check-in, no pending question). Answer or leave one question Roamies
   starts by itself (a check-in, a learning question): the next one of its kind waits two minutes after it ended. The
   day's review asks its missed to-dos and then its open items one after another, with no gap; leave one unanswered and
   the open items aren't asked that evening. The log has `own_question_wait` for a pending question that waited.
7. **Spoken: no silent microphone.** Switch spoken replies off (tray menu), then ask by voice for something Claude
   books: "Book …?" is shown, nothing is said, and the microphone does not open (no listening sound; the log has
   `question_unspoken`). Click or use the talk keys to answer. pi's Send bubble the same.
8. **Typed.** With a "Book …?" question open, type "sure, go ahead" in the ask field: saved, and nothing goes to Claude.
   Type "not now": nothing saved. Type "the other one": the question closes at once, nothing saved, and the words go
   on as a new request (2026-12-06). (Claude Code: bench set Y, typed rows; `modelchanges-run`.)
9. **The recogniser's alternatives.** (Claude Code: `bench/answers.mjs` and set Y: heard "yet" with alternatives "yes",
   "yeah" is a yes; heard "now" with "no", "know" is a no; alternatives that disagree are neither.)
10. **What counts against the hourly limit.** (Claude Code, from the code: see LOCAL-ONLY.md, "Speaking budget and quiet
   queue", rule 5.) Mission Control's "Unasked N of M this hour" counts what was given unasked, shown or said.

### A yes by voice for pi, and questions worded by Claude (round 3, item 2, 2026-12-06, `voice-yes`)

Before: add `"editYesByVoice": true` at the top level of `settings.json` (beside `"autoSendReadOnly"`). Spoken replies on.
pi set up with a project you don't mind it editing (or say "don't send" at the end of each). The spoken ones (1 to 8)
are yours; 9 and 10 Claude Code ran in the tests.

1. **Spoken: a yes sends it.** Ask by voice for an edit by pi ("ask pi to add a docstring to main in util.py"). The bubble
   shows first, then Roamies says "For pi, with editing allowed, in ‹folder›. ‹first sentence› Shall I go ahead and send
   it to pi?". Answer hands-free "sure" (or "yes", "go ahead", "yes please"): pi starts. Its record in
   `~/Documents/roamies-pi/log/` says `"approved_by": "voice-yes"`; the activity log has `handoff_yes
   {"taken":true,"why":null}`.
2. **Spoken: a cut question.** The same request; while the question is being said, press Esc (or the talk keys and let go
   at once). Then answer "sure" in the window: nothing is sent, Roamies says once "Say send, or click.", the bubble's last
   line says "The question wasn't heard in full: say send, or click." Say "send": it goes.
3. **Spoken: company.** Say "we have company", then the same request: the question is "A question for you on screen.";
   "sure" doesn't send ("Not while you have company"); "send" does (as before). Then "we're alone again".
4. **Spoken: on a call.** Start a FaceTime or Zoom call (or a voice memo recording), then the same request: "sure" doesn't
   send ("Another app may be using the microphone"); "send" does. End the call and wait 15 s: "sure" sends again.
5. **Spoken: no and unclear.** The same request; "not now": nothing is sent. Again; "hmm, which file?": "I didn't catch a
   yes or a no." once, the window reopens; then "no".
6. **Spoken: a read-only task.** Ask pi to explain a file (read only): "yes please" in its window sends it, with company
   on too. The countdown is as before.
7. **Spoken: the masking list.** With a word from your masking list in the request ("ask pi to tidy the notes on
   ‹listed word›"), the question says "It holds 1 word from your masking list, and pi gets it as it is." before "Shall I
   go ahead…", never the word.
8. **Spoken: the switch off.** Set `"editYesByVoice": false`: the question is "… Say send to send it." again; "sure" doesn't
   send (Roamies says "Say send, or click." once); "send" does.
9. **Questions worded by Claude** (`claude.wordQuestions`, on by default; a change takes effect from the next new
   conversation): a change Claude chose is said in Claude's sentence when code's checks pass, the bubble keeps code's
   question (`modelchanges-run`, `worded.test`).
10. **Each condition** (drawn first, said in full, company, the microphone, the alternatives, the switch, read-only, the
   masking count): `voiceyes.test`, `speaker.test`, `flow.test` (the overlay's cut), `presence.rs` (`cargo test`).
11. **Spoken: code's questions in a few ways** (both routes). Ask three times in a row for a change shown for a yes
   ("put an hour for the budget review tomorrow at 10", answered "no"): the bubble reads "Book …?" each time; what is
   said goes in turn ("Shall I book …?", "Shall I put … on the calendar …?", "…: shall I book it?"), never "Book …?".
   The same for a check-in, an open item at the review, and "Which day?" (`variants.test`).
12. **Claude's clipped sentence isn't said** (the owner, 2026-12-06): a sentence of Claude's that is the bubble's own
   question, or starts with the bare verb ("Book …?", "Take … off the calendar?"), is replaced by a spoken form
   (`worded.test`, why `clipped`).

### Choosing the model and its thinking (round 3, item 3, step 1, 2026-12-06, `models-choice`)

Before: reinstall from `round-2`. Nothing to add to settings.json for 1 to 5: `models` takes its defaults (every Claude
model listed, Opus 5.5 the default since 2026-12-11 (Haiku before), thinking low as before). For 6, add `"local"` to `models.choices` (it needs
`local.address`). The spoken ones are yours; 9 Claude Code ran in the tests.

1. **The menu.** Right click the icon: "Model" lists Claude's models with the one you used before ticked (carried over
   from `sidekick.json` once); "Thinking" has Off, Low (ticked), Medium, High. Pick Claude Sonnet: "Switched to Claude
   Sonnet 5.5." is shown and said; the next reply comes from Sonnet (Mission Control, Systems → Models).
2. **Mission Control.** Systems → Models, "Choose the model": the same list, Sonnet tagged chosen, Use on the others;
   Off / Low / Medium / High under it. Press Use on Haiku and Medium: the menu ticks them too. Nothing is sent.
3. **Spoken: "use Claude".** With Haiku chosen: "Claude Haiku 5.5 is already answering." Say "use Venice": "Venice isn't
   set up yet, so nothing changed."
4. **Spoken: a thinking phrase.** Say "think it through: should I move the budget review to Friday?". The reply comes
   (no thinking is shown or said); the ledger line of that request has
   `"thinking":"medium"`, the next request's `"low"`.
5. **The ceiling.** Set `"thinkingCeiling": "low"` in `models`: Medium and High are greyed in the menu and in Mission
   Control; "think hard about this: …" thinks at low.
6. **Spoken: "use the local model"** (with `"local"` listed): "Switched to the local model on this Mac."; the next
   replies are tagged "local", and "What left the Mac today?" counts nothing new for Anthropic. "use Claude" brings
   back the Claude model chosen before.
7. **A choice no longer listed.** Choose Sonnet, then take it out of `models.choices`: before the next reply, "Claude
   Sonnet 5.5 isn't among models.choices in settings.json any more, so Claude Opus 5.5 answers now.", once.
8. **A wrong value.** Set `"thinking": "max"`: requests are refused with the line naming `models.thinking`; fix it.
9. **Each rule** (the carry-over, the menu, the chooser, the phrases, the local route, one request's thinking, the
   ledger, the fallback): `models.test`, `models-run`.
10. **Nothing to Anthropic while the local model is chosen** (the owner's answer 4). Say "use the local model", ask
    two things, press the talk keys, choose New conversation in the menu and pick a sign-in to Claude: the sign-in
    is refused aloud ("The local model is chosen, so I didn't sign in to Anthropic. Say "use Claude" first.") and
    "What left the Mac today?" counts nothing new for Anthropic. Say "use Claude": the memory pass of the
    conversation you ended runs then. Run on both ways in: `local-held-run`.
11. **pi's line** (the owner, 2026-12-07). With the local model chosen, ask for a hand-off to pi.
    You should see: the Send bubble has the line "pi uses its own provider, which Roamies doesn't set." Say "use
    Claude" and ask again: the line is gone. Automated: `pi.test`.

### Mission Control, tidier (round 3, item 5, 2026-12-07, `mission-tidy`)

Before: reinstall from `round-2`. Nothing to add to settings.json. The checks you say come first; then the ones you
look at. Older checks on this page name the nine pages before; where each is now: Overview → Now (its Self-check and
This Mac under Systems → This Mac, "Left this Mac today" under Privacy → Today); Today → Day → Plan; Memory → Day →
Open items, Handover and Remembered; Models and voice → Systems → Models, and Systems → Voice and hearing; Pi → Systems
→ Pi; Tools → Systems → Tools; Privacy → Privacy → Today, and Private, company, masking; Safeguards → Privacy →
Guarantees; Settings → Settings → Files, As they are now, Keys and wordings, and About.

Said:

1. **It opens on Now.** Say "bring up Mission Control". You should see: Now, with one card at the top and four tiles
   under it (or three, see 7); the sidebar's five entries, each with its key, ⌘1 to ⌘5.
2. **Last heard, spoken.** Ask by voice "how long have I got left in this block?". You should see, under Last heard:
   the line Jarvis said, its time and "spoken"; under it "Heard, HH:MM:" and your words.
3. **Last heard, shown.** Say "we have company", then type a question. You should see: the reply's line marked
   "shown", and "Typed, HH:MM:" with your words. Say "we're alone again".
4. **The hand-off card's hint.** Ask for a hand-off that can edit. You should see, on Now's card and under Systems → Pi:
   the prompt's first sentence as the card's title, then "Can edit files and run commands" in amber, "Sandboxed" and
   the folder; and "Or say "send" while its bubble is open." Don't send. With `"editYesByVoice": true` in
   settings.json, ask again: "Or say "yes, go ahead" while its bubble is open." Ask for a read-only one: "Read-only",
   in grey.

Looked at:

5. **The keys.** ⌘3 opens Systems, the arrows move between its tabs and wrap round; ⌘2, then ⌘3 again: Systems on the
   tab you left. Close it (Esc) and bring it up again: it opens on Now.
6. **The focus order.** Leave a question unanswered (say nothing to "Shall I …?"): the card holds it, amber, and Day
   has an amber 1 beside it; Day → Plan's tab carries the count. With a hand-off waiting, the card is the hand-off,
   whatever else waits but a settings fault. Stand down with nothing waiting: the card says "Stood down".
7. **Nothing waiting.** In a calendar block with nothing waiting: the card is the block, large, with its time left and
   a thin bar; there is no Doing tile; the lower half holds the next blocks and "Footprint" with Jarvis's memory, and
   nothing else. Between blocks: "No block now · next: …". On a day with no block: "No plan for today".
8. **Footprint against Activity Monitor.** Systems → This Mac. You should see: Footprint, by part (Shell, Sidecar, The
   claude program, Hearing helper, Voice helper, and the pages' web content), each within a few MB of Activity
   Monitor's Memory column for Roamies, node, claude, roamies-voice and Python, and a line that the web content is all
   of Roamies' windows together. Your figures at rest were shell 91, sidecar 135, claude 127, hearing 34 and voice
   helper 375 MB. Now's bottom line (or its lower half) has the total.
9. **The local model, loaded.** Say "use the local model" and ask something; look at Systems → This Mac within the
   minutes before it sleeps. You should see: "The local model's server" in Footprint, and the note "Loaded: its memory
   holds the model's weights (e4b, 4-bit), …". On Now, the memory line reads "N MB, of which the local model M MB".
   Say "use Claude".
10. **Fold-outs.** Privacy → Today: the ledger's first eight lines, then "N more lines today"; each guarantee under
    Privacy → Guarantees opens to its detail; each tool under Systems → Tools opens to its details.
11. **Now fits.** At the size it opens with, in each state you met in 4, 6 and 7 (a hand-off, a question, stood down,
    a block, no block): Now has no scroll bar. A long hand-off prompt scrolls inside its box.
12. **Still only shows** (guarantee 11). Open every entry and tab, then ask "What left the Mac today?": nothing new.
    Automated: `mission.test` (the 56 panels placed, the focus order, Last heard, Footprint, the counts, the controls
    unchanged, no imports), `mission-page.test` (the sidebar, the tabs, the keys, the links, the fold-outs) and
    `mission-run` (every entry and tab, the timers, Footprint from a reading: no request, no ledger line, nothing
    written).

### Venice's key in the Keychain (round 3, item 3, step 3, 2026-12-07, `keychain`)

Nothing in the app uses it until Venice (step 4); these check the helper alone. After a reinstall from `round-2`, in
Terminal (`H=/Applications/Roamies.app/Contents/MacOS/roamies-hands`):

1. `$H secret-get venice` prints `{"ok":true,"found":false}`, with no Keychain prompt.
2. `$H secret-get anthropic` prints `{"error":"bad secret name","ok":false}`: no other name.
3. Optional, with a made-up value: `echo made-up-value | $H secret-set venice`, then `$H secret-get venice` (the
   value, no prompt), Keychain Access shows "Roamies (venice)", then `$H secret-delete venice` and `$H secret-get
   venice` (`found` false again).

Automated: `keychain.test` (the store with a stand-in helper: stdin only, one name, refused without the helper, no
other store) and `no-cloud-voice.test` (the helper keeps one name).

### Local models in full, and the rating (round 3, item 3, step 2, 2026-12-07, `local-models`)

Before: reinstall from `round-2`. `local.address` and `local.start` as you have them (Roamies starts Gemma 4 E4B).

Said:

1. **Rated.** Say "rate the local model". You should hear "Rating the local model on 87 made-up tasks, on this Mac. …",
   then, about a minute later, "Rated: Gemma 4 E4B got 80 of 87 of the made-up tasks right. Gemma 4 E4B, which Roamies ships
   with, got 80 of 87." (another number means this Mac's run differs from ours; say so). Nothing appears in "What left
   the Mac today?".

Looked at:

2. **Mission Control.** Systems → Models, the local model's box: "Rated 80 of 87 (Gemma 4 E4B: 80 of 87)".
3. **Written out in full, not pinned.** In settings.json, replace `"model": "e4b"` inside `"start"` with E2B written
   out in full (it is in your cache): `"model": { "repo": "mlx-community/gemma-4-e2b-it-4bit", "revision":
   "238767527555cb75a05732a84dff5d6ba0dd6809" },`. Say "keep this private: what's on today?": "The local model
   (gemma-4-e2b-it-4bit) isn't rated yet, so nothing was sent to it. Say "rate the local model" first." Say "rate the
   local model": the notice "mlx-community/gemma-4-e2b-it-4bit isn't pinned yet. Its weights on this Mac have the hash
   038e39a3…: if this is the model you mean, add "sha256": … to local.start.model in settings.json."
4. **Pinned, then rated.** Add the `"sha256"` it gave (the same as E2B's pin in code, `038e39a3…`). "use the local
   model": "The local model isn't rated yet, so nothing changed." Systems → Models: the chooser's local model says
   "not rated yet", its Use is off. Say "rate the local model": rated, with E2B's score beside Gemma 4 E4B's 80 of 87.
   Then "use the local model": switched. Say "use Claude", and put `"model": "e4b"` back.
5. **A wrong one.** `"revision": "main"`: requests are refused until it is fixed, naming local.start.model.

Automated: `localmodels.test` (the form, the files and hashes, the start, the sandbox, the rating's parts, a rating on
a stand-in server) and `rating-run` (the real sidecar: held, refused, rated, shown; the mutation check: with the hold
taken out, the choice goes through and the run fails).

### Sentence shapes (round 3, item 6, 2026-12-07, `shapes`)

Before: reinstall from `round-2`. In settings.json, inside `"understanding"`, `"learnShapes": "ask"` for checks 1 to 5
(the default, so it may be left out), then `"quiet"` for 6. Use made-up to-dos.

Said:

1. **Taught.** Say "Put the poster printing on my calendar tomorrow from 9 to 10." You should see: the model's change
   shown for your yes ("Book "poster printing" tomorrow from 09:00 to 10:00?"). Say yes. Then: "Shall I take "put the …
   on my calendar …" as booking a block from now on?" Say yes: "Done. I'll take it that way from now on."
2. **Taken by its shape.** Say "Put the seminar slides on my calendar on Friday from 2 to 3." You should see: the
   change shown at once, with no "thinking" and no line in "What left the Mac today?". Say yes: booked.
3. **Two noes.** Say two more sentences in that shape and say no to each. After the second: "You've said no to "put the
   … on my calendar …" twice, so I won't take it that way again." A third sentence in that shape goes to the model.
4. **Declined.** Teach another shape ("Block Thursday from 9 to 11 for the grant narrative.") and say no to "Shall I
   take …?". A sentence in that shape still goes to the model, and the question isn't asked again for that shape.
5. **The local model.** Say "use the local model", then "Drop the reading list, it is off the table." about a made-up
   to-do; yes, then yes to keep the shape. "Drop the …, it is off the table." about another made-up to-do: shown at
   once; Systems → Models' last request is still the first one. Say "use Claude".

Looked at:

6. **Quiet.** With `"learnShapes": "quiet"`, teach one: no "Shall I take …?" question.
7. **Mission Control.** Settings → Keys and wordings, "Your sentence shapes": each with "…" and "[when]", its action and
   its uses. Forget one (asked first): it is gone, and a sentence in its shape goes to the model.
8. **Off.** With `"learnShapes": "off"`: a sentence in a kept shape goes to the model; nothing new is kept. A wrong
   value (`"sometimes"`) refuses requests until it is fixed.
9. **Nothing of your words kept.** Open `~/Documents/roamies-pi/shapes.json`: only frames ("put", "the", a blank…),
   never a title or a time. Automated: `shapes.test` (the rules, the fit, the counts, the replay) and `shapes-run`
   (both routes: taught after a yes, taken with no request and no ledger line, two noes, quiet, Forget writing only
   shapes.json, off).

### Venice (round 3, item 3, step 4, 2026-12-08, `venice`)

Before: reinstall from `round-2`; the key saved with the first command you were given (it is in the Keychain). In
settings.json, at the top level, add (with the comma after the block before it):

```json
  "venice": {
    "use": true,
    "maxTokens": 1024
  },
```

and add `"venice:qwen-4-35b-a3b"` as the last entry of `"choices"` inside `"models"` (with a comma after the entry
before it). Use made-up to-dos.

Said:

1. **Chosen.** Say "use Venice": "Switched to <the name Venice's list gives, e.g. Qwen 4 35B A3B> at Venice." (the id
   when the list gives no name)
2. **A reply.** Ask "Give me three ideas for the lab meeting.": the reply's bubble is tagged "Venice".
3. **A change.** Say "Put the poster printing on my calendar tomorrow from 9 to 10." The change is shown for your yes
   (or done by code); say yes.
4. **Private.** Say "keep this private: what should I cook tonight?": tagged "local · private", nothing to Venice.
5. **What left.** Ask "What left the Mac today?": "To Venice: N requests, … tokens sent and … answered; its list of
   models, read once." (or more than once), and nothing new for Anthropic.
6. **Back.** Say "use Claude": "Switched to Claude …", and Claude answers the next request.

Looked at:

7. **The menu.** "Replace the Venice Key…" and "Forget the Venice Key" are there; with `"use": false` neither is.
8. **Mission Control.** Systems → Models: the model by its name, then "qwen-4-35b-a3b · sent to Venice · private · tools ·
   reasoning" under it; the Venice box
   (the address, "Key: in the Keychain", the list read today, "N of M private with tools").
9. **Refused.** Add `"venice:e2ee-glm-5-3-p"` to `"choices"`: in the chooser it reads "… end-to-end encrypted · can't be
   chosen now"; the menu's item is greyed. Take it out again.
10. **Privacy → Today.** "requests to Venice" (and Anthropic, if Claude answered today); the note says the list was read.
11. **Optional, the key.** Forget the Venice Key, ask something: "There's no Venice key in the Keychain, so nothing was
    sent. …". Add a Venice Key… (paste it in the box): "Got it. The Venice key is in the Keychain." and "Venice's list
    is read: …".

Automated: `venice.test` (the list, each refusal, the two URLs, the body, the checks before a request, masking and
private items, the ledger, the wiring) and `venice-run` (the real sidecar with a stand-in Venice: every step above,
nothing to Anthropic while Venice is chosen, the key in no file).

### One root, ~/Roamies, and the settings in 8 files (round 3, item 4, 2026-12-08, `one-root`)

Not merged into `round-2` until your live test of it ends. Before: quit Roamies, install from `one-root`, and run the
dry run first (`node …/move-to-root.mjs --dry-run`, the line in the report); send its output. It lists every top-level
setting found in your `settings.json` and ends the split with "N of the N settings found are in a file, each in one;
none is dropped."; a setting with no file to go to stops it with a line naming it (2026-12-08). Then, with Roamies
quit, the same command without `--dry-run`, and type `move`. Automated (2026-12-08): `startgate.test` (importing the
sidecar in a home that looks real starts nothing and writes nothing), `move-run` (every setting listed; one with no
file stops the dry run and the move), `paths.test` (a settings file said as "your … settings file"). 2026-12-09,
`move-run`: names with accents, emoji, spaces, " -> " and a space at the end, in the vault and the records, moved and
restored byte for byte in your locale and with `LANG=C`; a damaged archive stops the move before anything moves.
The move says "Quit Obsidian too if it has the vault open." before it asks for `move`.

Said:

1. **Before the move.** Start the new build before moving: any request gets "Your Roamies files are still in
   ~/Documents/roamies-pi and ~/.gg/sidekick. Quit Roamies and run the move (Mission Control, Settings, shows the
   command). Nothing is read from there."
2. **After the move.** Ask "What's on my list?": your to-dos, as before the move.
3. **Your words.** Say a wording it learned before ("bring up Mission Control" or one of yours): acted on as before.
4. **A hand-off.** "Ask pi to list the files here": the Send bubble says "in ~/Roamies/pi/workspace" (or your
   project).
5. **An old path.** Type "read ~/Documents/roamies-pi/state.json": "That names ~/Documents/roamies-pi/state.json,
   from before the move; it is ~/Roamies/state/state.json now."

Looked at:

6. **The folders.** `~/Documents/roamies-pi` and `~/.gg/sidekick` are gone; `~/.gg/auth.json` and `~/.gg/claude-code`
   are there; `~/Roamies` has settings, reference, vault, note-versions (when a note was changed), state, memory,
   conversations, records, pi; `~/Roamies-backup-<date>-<time>.tar` is there.
7. **The settings.** `~/Roamies/settings` holds the 8 files with your values; `project`, `vault` and any folder that was
   in `roamies-pi` name `~/Roamies/…` now.
8. **Mission Control, Settings → Files.** One row per file with "in use" (or what is missing), and Open; Open the
   defaults shows `~/Roamies/reference` in Finder.
9. **Obsidian.** Open `~/Roamies/vault` once as a vault: your notes are there.
10. **A setting in the wrong file.** Move `"allowActions": false` from `privacy.json` into `pi.json` and save:
    requests are refused. The bubble shows "… allowActions belongs in settings/privacy.json, so the one here isn't
    used. …"; with spoken replies on you hear "… allowActions belongs in your privacy settings file …" (no path said).
    Move it back: "Your settings can be read again."
11. **Optional, the undo.** Quit Roamies, run `node …/move-to-root.mjs --restore ~/Roamies-backup-<…>.tar --dry-run`,
    then without `--dry-run` and type `restore`: the old places are back and `~/Roamies` is set aside as
    `~/Roamies-set-aside-<…>`; reinstall `round-2` before starting Roamies.

### Mission Control's new look, and the two findings from the install (2026-12-09, `new-look`)

Before: reinstall from `new-look`. Nothing to add to the settings files. The checks you say come first; then the ones
you look at. Older checks on this page that name Now's focus card, its tiles or Last heard: the card is now Jarvis's
half, "Answering" is "Who is answering", and Last heard is "said" (Jarvis's half) and "heard" or "typed" (your half).

Said:

1. **It opens on Now, side by side.** Say "bring up Mission Control". You should see: the top bar (MISSION CONTROL, NOW
   · DAY · SYSTEMS · PRIVACY · SETTINGS, the date, time and "unasked N of M", STAND DOWN, CLOSE), the card in two halves
   with the ring between (IN SYNC under it when nothing waits on you), today on two tracks, three tiles and the bottom
   line; nothing scrolls, and the text is in Space Grotesk and IBM Plex Mono.
2. **Said and heard.** Ask by voice "how long have I got left in this block?". You should see: "said HH:MM ›" and the
   line under Jarvis's half; "heard HH:MM ›" and your words under yours; a filled mark "answered you" on Jarvis's track
   at that time.
3. **Who answers, by name.** Say "use the local model". You should hear "Switched to Gemma 4 E4B on this Mac." (the name
   of your model; "Gemma 4 E2B" for E2B, never "e4b"), and see it on Now's Who is answering tile ("on this Mac"), in Jarvis's half, in the menu's first line
   and Model list ("Gemma 4 E4B (This Mac)"). Ask something: no "the local model" anywhere it says who answers. Say "use
   Claude": "Switched to Claude … at Anthropic."
4. **A hand-off on Now.** Ask for a hand-off that can edit. Jarvis's half turns amber: the prompt's first sentence, the
   tags, the whole prompt in a box that scrolls (Tab reaches it, the arrows scroll it), Send filled in amber, Don't
   send, and the hint; the ring says YOUR CALL. Don't send.

Looked at:

5. **The marks say what they are.** Point at a mark on Jarvis's track: a label with its time and what it is ("10:07 pi
   finished", "13:25 laying out …, planned"). Tab until a mark has the focus: the same label; ← and → move between the
   marks, Home and End to the first and last, and no tab changes.
6. **The coming marks are true.** Each hollow mark is something scheduled: laying out before a later block, a check-in
   as a block of an open to-do ends, a reminder (never named, "a reminder"), the day's review. Stand down: only the
   review stays hollow, and the half is grey with STOOD DOWN.
7. **No private title on Now.** With a private to-do's block today: "A private block" on your half, "Private" on your
   track, "a private block" in Jarvis's lines and on the marks.
8. **The other four groups.** ⌘2 to ⌘5: the tabs in a row under the bar, a one-line lead, every panel in its place; the
   hand-off under Systems → Pi in an amber box; the Day dial in the new colours. ⌘1 to ⌘5 and the arrows as before.

The two findings:

9. **Before a move, only the line.** (Only if you set up a throwaway account like before the move; not on your own
   Mac, which is moved.) A build that sees the old places and no `~/Roamies/settings` shows only the line about the move
   at start; the menu's Sign In… gives the line again; the setup guide never opens.
10. **The guide's last step.** Menu → Sign In… and go to the last step (Find me). You should see "Answering now" with
    the model chosen now by its name and where it runs, and how to change it (Model in the menu, Systems → Models, or the
    phrase that would change it).

### Follow-ups: what was just mentioned, the history, an app's name nearly right (2026-12-09, `follow-ups`)

Before: reinstall from `round-2`. Gemma 4 E4B chosen ("use the local model"), and two to-dos with blocks today.

Said:

1. **The second one.** Say "what's on my calendar today?", then "is the second one urgent?". You should hear about the
   second to-do named (by its name), never "which one?" or the first.
2. **That one.** Say "what's on my calendar today?", then "what about that one?". You should see "Which one?" with the
   two names and Never mind; pick one: you hear about that one.
3. **Move it.** Say "move <the first to-do> to 4", then "move it to Friday at 10". It moves to Friday 10:00, no
   question.
4. **Mark them done.** (With two to-dos you can close.) Say "what's on my calendar today?", then "mark them done": one
   line, "… and … are done.", and both are done in Super Productivity too.
5. **Nothing kept.** Say "open Zotero" (or any app), then "move it to Friday at 10": nothing of yours moves (a question,
   or the model's answer).
6. **The same on Claude and Venice.** "use Claude" and repeat 1 and 2; with Venice chosen, repeat 1.
7. **The history.** On the local model, say "<a to-do> is done", then "what did I just close?": Jarvis names it.
8. **An app's name nearly right.** Say "open Super Productivity" so it is heard nearly right, or type "open supper
   productivity". You should see "Did you mean Super Productivity?"; yes opens it. Type "open Supper" (nothing near
   enough): "There's no app called …" as before.

Looked at:

9. **Private mode.** "private mode", then "what's on my calendar today?", then "back to Claude", then "is the first one
   urgent?": it isn't taken as the to-do named in private mode (the words go on as said).
10. **The setting.** `limits.mentionedMinutes` is 5 in `settings/limits.json` (Mission Control → Settings shows it);
    with 0, check 1 asks or goes to the model as before.

After the first review (2026-12-09, later the same day):

11. **The reply names it.** Check 1 on each route (Gemma, Claude, a Venice model): the answer says the to-do's name, not
    only "it".
12. **A question in the reply, on the local model.** With `autoListenQuestions` on, ask by voice something the model
    answers with a question (e.g. "help me plan the lab meeting"). When it has finished speaking the microphone opens
    by itself; answer ("Friday, please"): the answer is about your question (it knew what it had asked). Typed instead:
    no microphone. A reply ending "Anything else?": no microphone.
13. **The same with a Venice model chosen.**

After the second review (2026-12-10):

14. **How things are.** On Claude and on the local model, ask "is the second one urgent?" after a list of two: an answer
    that says where its block is ("it's booked today from 15:00") is said as it is, with no "Nothing was changed". Then
    "move the second one to Friday at 10" and say no to the question: no reply says it was moved.
15. **The name in front (local model).** Check 14 on the local model: the answer says the to-do's name, either in the
    model's words or put in front by code ("Grant report draft: …").
16. **An installed app's name nearly right.** Type "open Notoin" (or another installed app, a letter or two off, not one
    you've opened through Jarvis): "Did you mean Notion?"; yes opens it. No: "… isn't an app here, so nothing was
    opened." Then Mission Control → Privacy and the activity log: no app's name.

### Claude's claim check level with the local route's (2026-12-10, `claims-level`)

1. **A false claim on Claude.** "use Claude", then ask "take <a to-do with a block> off the calendar" and, when Claude
   asks or says it did, look at the calendar: if nothing was taken off, the reply says "Nothing was changed in that
   request…", never "I've taken it off the calendar."
2. **A real change.** The same request where it is taken off: the reply says so, with no "Nothing was changed".
3. **How things are.** "is <that to-do> urgent?": a sentence saying where its block is stays as it is.

### The local route's claim check level with Claude's (2026-12-10, `local-claims`)

1. **A false claim on the local model.** "use the local model", then "take <a to-do with a block> off the calendar": if
   nothing was taken off, the reply says "Nothing was changed.", never "I've taken <it> off your calendar."
2. **A real change.** The same request where it is taken off: the reply says so, with no "Nothing was changed".
3. **How things are.** "is <that to-do> booked on Friday?": a sentence saying where its block is stays as it is.

### A to-do's own fields, by code (2026-12-10, `field-answers`)

On each route (Claude, the local model, a Venice model):

1. **Named.** "Is <a to-do with a block> booked today?": "Yes, "…" is booked today from … to …" at once, with no wait for
   a model. "When is <it> due?": its due day and time.
2. **Just mentioned.** "What's on my calendar today?", then "is the first one due today?" and "are both booked today?":
   each answered by name, the two in one line.
3. **Not held.** "How long will <it> take?": the model answers, as before.
4. **Done.** Mark a to-do done, then "is <it> done?": "Yes, "…" is done." (Venice: the model answers this one.)

### Wider yes and no, and a wider meaning table (2026-12-10, `answers-meaning`)

1. **Yes.** Ask something that shows a change for a yes; answer "sounds good" (typed, then said): it is made. Again with
   "mm-hmm" and "that works".
2. **No.** The same with "not really" and "hold off for now": nothing is changed. "Okay then": no answer (the window
   stays open when said; typed, it goes on as a request).
3. **On each route** (Claude, the local model, a Venice model): "Have I missed anything while I was out?" answers as
   "anything waiting?" does, and "Is everything working as it should?" as "is everything all right?", with no wait for
   a model. "Run a diagnostic." and "Exit mission control." too.
4. **Not taken.** "Run a diagnostic on the printer.", "I missed the call." and "Anything pending on the grant?" go to the
   model as before.

### Fixed model phrases, and no link from a drawn button (round 4, A1's answers, 2026-12-11, `a1-answers`)

On each route (Claude, the local model, a Venice model):

1. **Exact.** "use Claude", "use Venice" and "use the local model", typed and said: each switches, as before. "switch to
   Claude" doesn't switch.
2. **Never learned.** With `understanding.learn` on "ask", none of the three is ever offered as "Shall I take … from now
   on?".

On Claude's route:

3. **No link button.** Ask for a drawing with a button that opens a web page: no such button appears, and no browser
   page opens.

## Group 4: features 17, 28, 15, 20 and 27

Not on `next` yet.
