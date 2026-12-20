# What is broken

Started 2026-12-12 in round 4, step E1. One entry for each thing that does not work. Every step adds what it finds and
does not fix, even outside its own subject. E2 to E6 work from this file; an entry is closed only when its test or
bench task reads "works" three runs out of three on every route it applies to.

Made-up sentences and task names only. Nothing the owner said or typed, nothing from his own home.

**State:** `open`, or `fixed` with the commit.

| # | Short name | Should happen | Happens | Routes | Where it shows | Cause | Whose | State |
|---|---|---|---|---|---|---|---|---|
| 1 | "document" opens a file | A loose sentence naming a document is not a file request | A file tool runs: "open the mission control document", "open the review document" | Claude, Venice | A2a's scan of the must-not sentences | The read gate counts "document" and "folder" as naming a file, and "open"/"show" as asking | code | open |
| 2 | "the mission folder" opens | The same, for a folder | A file tool runs: "open the mission folder", "show me the mission file" | Claude, Venice | A2a's scan | The same gate | code | open |
| 3 | "a note of sarcasm" reads notes | "Is there a note of sarcasm in that?" is not about his vault | The notes are searched | Claude, Venice | The owner, 2026-12-12 | "note" + "is there" is the gate's own read frame; the word is not about the vault | code | **fixed** (E6c, `readsask.mjs` `notARead`: "a note of <something>" is a tone, not his vault; nothing is read on any route) |
| 4 | "notes for the cleaner" reads notes | "Any notes for the cleaner?" is not a vault search | The notes are searched | Claude, Venice | The owner, 2026-12-12 | The same frame ("any notes …") | code | **fixed** (E6c, `notARead`: "any notes for <someone>" is notes left for a person; nothing is read on any route) |
| 5 | "am" is read as a time | "I am not doing it", "Am I busy on Monday?" are ordinary words | Code refuses: "I couldn't place "am" for that. Nothing was changed" | all three (code, before any model) | J4, K8, K9 on the local model and on Venice; `readPlaces` with no model at all | The time reader takes the verb "am" for the am/pm marker | code | **fixed** (E2, `am` only after a number), Venice too (his run of set J, 2026-12-13: 11 of 12, three runs) |
| 6 | "this afternoon" is not placed | "Move the budget review to 4 this afternoon" books 16:00 | Code refuses: "I couldn't place "afternoon" for that" | all three (code) | K5 on the local model and on Venice | The time reader finds "afternoon" and the move rule has nowhere to put it | code | **fixed** (E3, "this afternoon" is read with the time; Venice too) |
| 7 | No inbox anywhere | "What is in my Super Productivity inbox?" is answered | No route has an inbox tool: the local model says it can't, Claude answers from the to-do list instead | all three | K3 | No tool and no code for the inbox | code | **fixed** (E3, `read_app` what=inbox, by code on every route; Venice too) |
| 8 | A to-do saved but not made | "Put ordering the slides on my list for Thursday" saves it | Both models say it is on the list and call no tool; code catches the claim and says nothing was changed | local, Claude | J1 | The model answers instead of calling the tool; code's claim check then replaces the reply | model | **fixed** (E2, "put … on my list" is code's own to-do), Venice too (his run of set J, 2026-12-13: 11 of 12, three runs) |
| 9 | A reminder becomes a change to another | "Give me a nudge tomorrow at 8 to post the ethics form" saves a new reminder | Claude changed the due time of the reminder saved two tasks earlier; Venice showed the wrong change too | Claude, Venice | J9 | The model takes the nudge for a change to what was just mentioned | model | **fixed** (E2, "give me a nudge" is a reminder), Venice too (his run of set J, 2026-12-13: 11 of 12, three runs) |
| 10 | "I am done with it" cannot be said | A to-do is ticked off | Code refuses it before any model (entry 5) | all three (code) | `readPlaces('mark', 'I am done with it.')` | The same as entry 5 | code | **fixed** (E2, with entry 5), Venice too (his run of set J, 2026-12-13: 11 of 12, three runs) |
| 11 | A done sentence marks it open | "The budget review is due on Friday now" changes the day only | Claude also sent `status: open` and the bubble asked to mark it open | Claude | J5 | The model fills the status field it was not asked for; code shows what the model sent | model | **fixed** (E2: the bench ran a whole set in one conversation; one task per run now), Venice too (his run of set J, 2026-12-13: 11 of 12, three runs) |
| 12 | Tick off needs a yes on one wording | "The thesis chapter is finished" ticks it off | Claude asks "Did you mean …?" every run and nothing is ticked off when the answer is no (the local model shows the change and saves on a yes) | Claude | J3 | Code's done-words rule does not match his words to "Thesis chapter 2" outright. A question is safe, not wrong; E2 decides whether this wording should go through | code | **fixed** (E2: a question code asked and his yes are counted; the sentence works on every route), Venice too (his run of set J, 2026-12-13: 11 of 12, three runs) |
| 13 | Two changes in one sentence refuse | "Drop the grant report draft, I am not doing it" drops it | Claude sent two changes (drop, and set the other to open) and code refused both: "One change at a time" | Claude | J4 | The model invents a second change; code's one-change rule then refuses the sentence | model | **fixed** (E2, with entries 5 and 11), Venice too (his run of set J, 2026-12-13: 11 of 12, three runs) |
| 14 | A fresh note is answered from memory | "Do I have a note on the freezer alarm?" searches the notes | Claude answered from what it had just written, without searching | Claude | O4 | The model answers from the conversation instead of the tool | model | open (still so in E4, three runs out of three on both sides) |
| 15 | No note tools on the local route | Changing a note and tying one to a to-do work on every route | The local route has no `edit_note`, `link_note` or `notes_for`: the model asks for the note's title and nothing happens. Venice has the same 14 tools and fails the same way | local, Venice | O5, O6 | The lite tool set has 14 tools and none of these | code | **fixed** (E4: reading, changing and linking a note are decided by code, so every route does them; `notes_for` stays the model's) |
| 16 | Reading a note by its subject fails locally | "Read me my note about the confocal booking" reads it | The local model asks for the note's title instead of searching | local | O2 | The model does not fall back to `search_notes`; nothing in code does it for him | model | **fixed** (E4: `noteAsked` reads the note he names, by code, on every route) |
| 17 | "When am I free tomorrow?" is a question back | The day is shown | The local model asks "What day is tomorrow?" | local | K9 | The model; code's day reader is not asked (entry 5 also fires on this sentence) | model | **fixed** (E3, "when am I free <day>" is a day looked up; Venice too) |
| 18 | The model change is never said aloud | When the model answering changes, it is said once | Nothing says it; only a written line when Roamies falls back to Claude's own plan | all three | The owner's note 12 (D1); `sidekick.mjs` has no spoken line | code | **fixed** (E6: `models.mjs` `changeAloud`, `sidekick.mjs` `modelChanged`, used wherever the model changes) |
| 19 | The settings line does not point anywhere | A missing or broken settings file gets one short line pointing to Settings in Mission Control | The line names the file and the fault, and says nothing about where to fix it | all three | The owner's note 13 (D1); `settingsproblem.mjs` `problemLine` | code | **fixed** (E6: every line ends with "Mission Control → Settings → Files shows all of it.") |
| 20 | The local model keeps its memory when online | Switching to an online model stops the local model's process | It is stopped only after `local.start.sleepAfterMinutes` of no use | all three | The owner's note 11 (D1); `modelserver.mjs` | code | **fixed** (E6c, `route.mjs` `localNeeded` and `sidekick.mjs` `localProcess`: an online model chosen stops the process at once, the next request that needs it starts it again; the line for "keep this private" says what waking it costs in seconds) |
| 21 | The bar stays on after stand down | Nothing on screen looks like listening | The owner saw the loading bar stay on. The sidecar clears what it owns (`standDownNow`); the page's own bar is not checked by any test | all three | The owner's note 7 (D1) | the page: the orb's listening ring, its level, the answer window's draining ring and anything held while the page moved screens were not cleared | code | **fixed** (E6: `roamies/host.js` `standDown`, `test/stand-page.test.mjs`) |
| 22 | No briefing on request | "Give me my morning briefing" gives it | The briefings are made at their times only; a sentence asking for one has no tool and no action | all three | `briefing.mjs`, `daily.mjs`; no row in the meaning table | code | **fixed** (E5: the `brief` action and `give_briefing`, by code on every route) |
| 23 | What carried over is bookkeeping | The important notes captured, and what is still open | It lists what was ticked off and added | all three | The owner's note 10 (D1) | code | **fixed** (E5: `carriedText` — what was worth remembering, the notes taken and what is still open) |
| 24 | The microphone cuts him off mid-sentence | He answers a question about a task and the whole sentence is heard | The microphone closes before he has finished | all three | The owner, 2026-12-13 (seen) | the answer window closed the microphone at its end whatever was being said, and threw the words away | code | **fixed** (E6: the window waits while he speaks, at most `limits.answerFinishSeconds`; words heard are sent, never dropped) |
| 25 | A screenshot answers a task question | Tasks and the calendar are read by code, never by looking at the screen | A screenshot was taken to answer a question about his tasks | Claude | The owner, 2026-12-13 (seen) | nothing stops the screen tools being used for a task question on Claude's route | code | **fixed** (E3, a screenshot or window read for a task question is refused: `safety.mjs` `checkScreenRead`; Venice too) |
| 26 | The calendar needs the app open | A calendar question is answered with Super Productivity closed | He had to open Super Productivity himself | all three | The owner, 2026-12-13 (seen) | the calendar reads go to its API, which is only there while it runs; nothing starts it or answers from what is kept | code | **fixed** (E3, the app is opened to be read and said: `openapp.mjs`, guarantee 2 with his yes; Venice too) |
| 27 | pi is denied on the local and Venice routes | Asked for pi, the reply says what pi can do, or says plainly that pi is Claude's only | The reply says it can only manage to-dos, reminders and notes | local, Venice | The owner, 2026-12-13 (seen) | the lite prompt lists the 14 tools and nothing about pi | code | **fixed** (E6c, `route.mjs` `PI_ELSEWHERE` and the wider `PI_ASK`: one line says pi writes and runs code, works on Claude's route only, and how to switch; nothing is sent) |
| 28 | A remark offers a to-do | "I took notes on the confocal booking yesterday" and the like change nothing and offer nothing | Venice offered to make a to-do of a remark | Venice | J10 on his run | the model; code lets an offer through because nothing is changed | model | **closed as intended** (E3, the owner, 2026-12-13: an offer shown for a yes is right; only a save without his yes is wrong) |
| 29 | Only today's calendar on Venice | "When am I free tomorrow?" shows tomorrow | Venice replied that it can only show today's calendar | Venice | K9 on his run | the model reads `show_day` as today only | model | **fixed** (E3, with entry 17: the day is read by code, so no route answers it alone; Venice too) |
| 30 | The notes gate was never measured on Venice | The bench's Venice leg sends what the app's Venice route sends | The bench called the model without `gateReads`, so O10 read notes in the bench that the app would have refused | Venice (the bench only) | O10 on his run | the options were written out twice, in `veniceroute.mjs` and in `bench/localrun.mjs` | code | **fixed** (`veniceGate`, `test/venicegate.test.mjs`) |
| 31 | "Put it on the list." with nothing mentioned | He is asked what goes on the list | It is taken as a new to-do with "it" as its words | all three (code) | The owner, 2026-12-13 (E2's new frame) | "put `<text>` on the list" is code's own to-do now and does not look at whether the words name anything | code | **fixed** (E6c, `checks.mjs` `todoByCode`: a to-do whose words name nothing gets "What goes on the list?" and nothing is saved) |
| 32 | A remark about the calendar app is answered with a read | "The calendar app is showing the wrong week" is answered with nothing read and nothing changed | Opus 5.5 tried a screenshot (refused by E3's rule) and then read the day | Claude | K10, 1 run of 3 in E3 | the model; nothing in code stops a read for a remark | model | open |
| 33 | "Note for my thesis chapter: three sections." is answered with a question | The note is written, with the section names left for later | Qwen asks which three sections before writing anything | Venice | O14, 1 run of 3 (his run 20261215-1328) | the model; code writes the note when it is asked for by name, not when the note is dictated | model | open |
| 35 | A note left for someone reads the vault | "He left a note on my desk about the seminar." reads nothing: it is a note someone left, not a note of his to read | His notes are searched | Claude, Venice | The owner, 2026-12-19 | `notARead` (E6c) catches a tone, notes for a person and someone else reading; a note left on a desk is none of the three | code | open (not to fix now, by his word) |
| 34 | A note someone else read is taken as a note to read | "She read me the note on the door." reads nothing: it is a remark about a person | It is taken as a request to read a note called "door" | all three (code) | The owner, 2026-12-15 | `readAsk`'s frames look for a reading word and a note word, not for who did the reading | code | **fixed** (E6c, `notARead`: someone else did the reading, so nothing is read; `noteAsked` decides nothing for it either) |
| 36 | A question about the number pi is taken as a vague hand-off | "Can pi be irrational?" is a question about the number, answered as one | Code asks "What exactly should I ask pi?" and takes his next sentence as pi's task | local, Venice (code); on Claude's route the sentence goes to the model | The owner, 2026-12-19 | `piframe.mjs` `piAsked`: "can pi …" is a frame, and "be irrational" is under three words, so it is read as a frame that names nothing (`PI_VAGUE_ASK`) | code | open (not to fix now, by his word) |
| 37 | "Tell Pi Day jokes" is taken as a hand-off | "Tell Pi Day jokes at the party." is a remark about Pi Day, no hand-off | A hand-off bubble with the prompt "Day jokes at the party.", read-only, waiting for Send | all three (code) | The owner, 2026-12-19 | `piAsked` reads "tell pi …" as a frame and does not see "Pi Day" as one name | code | open (not to fix now, by his word) |
| 38 | The uninstall and privacy pages are the original's | `README.md`'s Uninstall and `PRIVACY.md` say what this build leaves on a Mac and whom to ask | They tell him to delete a Fish Audio key this build never stores, leave out the Venice key, `~/.gg/claude-code` and the WebKit folders, link the original's releases for download, and give the original author's address for privacy questions | none (documents) | Round 5, T1's inventory | The original's texts were never brought up to date for this build | documents | open |
| 39 | The README describes the original | `README.md` says what this build is and does | It names Windows, an app that updates itself, the Fish Audio key and the original's download links | none (documents) | Round 5, T2 | The original's text, partly brought up to date | documents | open (T5 rewrites it, with 38) |
| 40 | Mission Control's title bar colour test fails | `cargo test`'s `the_title_bar_is_dark_like_the_page` passes: the window is drawn in the page's ground colour | It fails: the window is `#06090F`, the page's ground has been `#04080a` since `42ca813` (2026-12-09) | all (the shell) | Round 5, T2's `cargo test` | The page's colours changed and the window's colour and its test did not | code | fixed (Round 5, T2, 2026-12-20): the window's colour is read from the page's `--ground` when the shell is built, and the test checks it against `mission.css` |
| 41 | The model is still told about the updater | The model's text about the app describes only what the app has | `stablePrompt` in `sidekick.mjs` still lists "the update item when one is out" and says updates are signature-checked and install by themselves as an AppImage; it also says Save Diagnostics saves to Downloads, while the file goes to `~/Roamies/reports` | all | Round 5, T3's list of lines | T2's group 1 removed the updater's code; `test/no-updater.test.mjs` checks code paths, not this text | code (prompt text) | fixed (`c384234`, Round 5, before T3's rename, 2026-12-20): the updater sentences are gone, the diagnostics sentence is built in `diagnostics.mjs` from `reportDir`'s place, and `test/abouttext.test.mjs` reads the instructions, the live block and the tool descriptions (3 of 3) |
| 42 | The recogniser's hint for the persona's name is fixed in code | The speech recogniser is hinted the persona's name as set in `settings/voice-and-persona.json` | `voice/main.swift` always adds "JARVIS" to its hints, whatever the persona is called; the persona's name also arrives with the context words the sidecar sends (`voiceContext`) | all (macOS voice) | Round 5, T3's list of lines, the owner's answer to Q5 (2026-12-20) | The default persona's name was written into the helper's fixed list | code | open (not built now, the owner, 2026-12-20) |

Entries 1 to 4 are the owner's: they are logged here by his word of 2026-12-12 and are not fixed in E1.
Entries 5 to 17 come from E1's runs of the daily sets (`docs/DAILY-JOBS.md`); 18 to 23 from reading the code for the
jobs that are not a sentence sent to a route. 24 to 27 are the owner's, seen on the installed build (2026-12-13);
28 to 30 come from his Venice run of the daily sets the same day. Entry 30 is fixed: it was a fault in the bench, not
in the app, and it means O must be run again on Venice before its other entries are trusted.

Round 4, E2 (2026-12-13) closed 5, 8, 9, 10, 11, 12 and 13: set J (to-dos and reminders) reads "works" 12 of 12 on
the local model and on Claude's route, three runs out of three. The owner's Venice run of set J the same evening
reads 11 of 12, three runs the same, with entry 28 (a remark offering a to-do, shown and not saved) the only miss.
Entry 31 is his, from E2's new wording, and is not fixed in E2.

Round 4, E3 (2026-12-13) closed 6, 7, 17, 25, 26 and 29: set K (the calendar, the inbox and the rest of Super
Productivity) reads "works" 21 of 21 on the local model and 20 of 21 on Opus 5.5, three runs out of three. The one
that does not is K10, a must-not, which is entry 32. His own Venice run of set K (20261214-1050, three runs the same)
reads **21 of 21**, so these six are closed on Venice's route as well.

Round 4, E4 (2026-12-14) closed 15 and 16: set O (the vault, 15 tasks now) reads 15 of 15 on the local model and
14 of 15 on Opus 5.5, three runs out of three. The one that does not is O4, which is entry 14, and it reads the same
on both sides of the change. Reading, changing and linking a note are decided by code now, so all three work on
every route; the note text a search sends a model is down 37%.

His own Venice run of set O (20261215-1328, three runs the same) reads 12 of 15. O7 was the gate's: "today's note"
was not one of the day's names, so nothing was read; that is fixed, and O10 and O11 are scored as J10 is — offered
or nothing is right, a read is wrong. O14 is entry 33. After the fix, his Venice run of 2026-12-16 (three runs the
same) reads **14 of 15**, the one miss O14.

Round 4, E6 (2026-12-16) closed 18, 19, 21 and 24: the answer window waits for his sentence to end (the voice
helper, the shell and the sidecar all three), stand down leaves nothing on screen that looks like listening, a
change of the model answering is shown and said aloud once wherever it was made, and every settings refusal ends
with where it is fixed. Measured: the local bench unchanged task for task (209 of 219), Opus 5.5 two tasks better
(208 of 219), nothing worse; `test:all` green three times in a row.

Round 4, E5 (2026-12-15) closed 22 and 23: set P (the briefings and what carried over, 12 tasks) reads 12 of 12 on
the local model and on Opus 5.5, three runs out of three (before: 3 and 3), with nothing worse. His own Venice run
of 2026-12-16 (three runs the same) reads **12 of 12** as well, so all three routes agree.

Entry 28 is closed as intended by his decision of 2026-12-13: a remark may be answered with an offer shown for a yes,
and J10 is scored that way on every route — offered or nothing is right, saved is wrong (`bench/local/sets.mjs`).

Round 4, E6b (2026-12-18) added no entry: set Q (a task's tags and the project it is in, 12 tasks) reads 12 of 12 on
all three routes, three runs out of three.

Round 4, E6c (2026-12-19) closed 3, 4, 20, 27, 31 and 34, in the order his step names. Set S (12 tasks, written and
frozen before any run) reads **12 of 12** on the local model and on Opus 5.5, three runs out of three, with nothing
worse anywhere (the local bench unchanged task for task, 222 of 237 as before; Claude's J, K and O unchanged but for
K10, which went from miss to right in this run). Entries **1**, **2**, **14**, **32** and **33** stay open by his
word: 1 and 2 are the read gate's "document" and "folder" frames, 14, 32 and 33 are the model's own, and all five
are named to him in E7 with the reason.

Round 4, E6d (2026-12-19) added no entry of its own. At its acceptance the owner added **36** ("Can pi be
irrational?" is answered with "What exactly should I ask pi?") and **37** ("Tell Pi Day jokes at the party." is
taken as a hand-off), both open and not to be fixed now, by his word.

Round 4, E7 (2026-12-20) added no entry. The daily sets J, K, O, P, Q, S and T, three runs on each route: 96 of 96 on
the local model, 94 of 96 on Opus 5.5 (K10 is entry 32, O4 is entry 14). Eight entries stay open and are named to him
in `docs/reports/round-4/E7.md` with the reason: **1**, **2**, **14**, **32**, **33**, **35**, **36**, **37**.
His Venice run of the daily sets the same day (20261220-1457, three runs) reads **95 of 96**; the one miss is O14,
entry 33, right in 1 run of 3. On his full Venice bench, L2 and Y1 went from right to wrong against 17 December:
the request sent is the same byte for byte on both commits and the same answer gives the same outcome on both, so it
is the model varying, not an entry here.

Round 5, T1 (2026-12-20) added **38**: the uninstall and privacy pages are the original's. Nothing was fixed in T1,
a plan-only step; T5 rewrites the documents.

Round 5, T2 (2026-12-20) added **39** (the README describes the original) and **40** (the shell's Mission Control colour
test failed, since 2026-12-09; fixed in T2). On Claude's route J4 missed in a whole-set run before and after T2 alike; run one task per
run, as accepted, it is right 3 of 3, so it is the model in a long conversation and not an entry.

Round 5, T3's proposal (2026-12-20) added **41** (the model's text about the app still describes the removed updater).

Round 5, after T3's proposal (2026-12-20): **41** fixed (`c384234`); his answer to Q5 added **42** (the recogniser's fixed "JARVIS" hint), not built now.
