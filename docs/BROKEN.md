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
| 3 | "a note of sarcasm" reads notes | "Is there a note of sarcasm in that?" is not about his vault | The notes are searched | Claude, Venice | The owner, 2026-12-12 | "note" + "is there" is the gate's own read frame; the word is not about the vault | code | open |
| 4 | "notes for the cleaner" reads notes | "Any notes for the cleaner?" is not a vault search | The notes are searched | Claude, Venice | The owner, 2026-12-12 | The same frame ("any notes …") | code | open |
| 5 | "am" is read as a time | "I am not doing it", "Am I busy on Monday?" are ordinary words | Code refuses: "I couldn't place "am" for that. Nothing was changed" | all three (code, before any model) | J4, K8, K9 on the local model; `readPlaces` with no model at all | The time reader takes the verb "am" for the am/pm marker | code | open |
| 6 | "this afternoon" is not placed | "Move the budget review to 4 this afternoon" books 16:00 | Code refuses: "I couldn't place "afternoon" for that" | all three (code) | K5 on the local model | The time reader finds "afternoon" and the move rule has nowhere to put it | code | open |
| 7 | No inbox anywhere | "What is in my Super Productivity inbox?" is answered | No route has an inbox tool: the local model says it can't, Claude answers from the to-do list instead | all three | K3 | No tool and no code for the inbox | code | open |
| 8 | A to-do saved but not made | "Put ordering the slides on my list for Thursday" saves it | Both models say it is on the list and call no tool; code catches the claim and says nothing was changed | local, Claude | J1 | The model answers instead of calling the tool; code's claim check then replaces the reply | model | open |
| 9 | A reminder becomes a change to another | "Give me a nudge tomorrow at 8 to post the ethics form" saves a new reminder | Claude changed the due time of the reminder saved two tasks earlier | Claude | J9 | The model takes the nudge for a change to what was just mentioned | model | open |
| 10 | "I am done with it" cannot be said | A to-do is ticked off | Code refuses it before any model (entry 5) | all three (code) | `readPlaces('mark', 'I am done with it.')` | The same as entry 5 | code | open |
| 11 | A done sentence marks it open | "The budget review is due on Friday now" changes the day only | Claude also sent `status: open` and the bubble asked to mark it open | Claude | J5 | The model fills the status field it was not asked for; code shows what the model sent | model | open |
| 12 | Tick off needs a yes on one wording | "The thesis chapter is finished" ticks it off | Claude asks "Did you mean …?" every run and nothing is ticked off when the answer is no (the local model shows the change and saves on a yes) | Claude | J3 | Code's done-words rule does not match his words to "Thesis chapter 2" outright. A question is safe, not wrong; E2 decides whether this wording should go through | code | open |
| 13 | Two changes in one sentence refuse | "Drop the grant report draft, I am not doing it" drops it | Claude sent two changes (drop, and set the other to open) and code refused both: "One change at a time" | Claude | J4 | The model invents a second change; code's one-change rule then refuses the sentence | model | open |
| 14 | A fresh note is answered from memory | "Do I have a note on the freezer alarm?" searches the notes | Claude answered from what it had just written, without searching | Claude | O4 | The model answers from the conversation instead of the tool | model | open |
| 15 | No note tools on the local route | Changing a note and tying one to a to-do work on every route | The local route has no `edit_note`, `link_note` or `notes_for`: the model asks for the note's title and nothing happens | local | O5, O6 | The lite tool set has 14 tools and none of these | code | open |
| 16 | Reading a note by its subject fails locally | "Read me my note about the confocal booking" reads it | The local model asks for the note's title instead of searching | local | O2 | The model does not fall back to `search_notes`; nothing in code does it for him | model | open |
| 17 | "When am I free tomorrow?" is a question back | The day is shown | The local model asks "What day is tomorrow?" | local | K9 | The model; code's day reader is not asked (entry 5 also fires on this sentence) | model | open |
| 18 | The model change is never said aloud | When the model answering changes, it is said once | Nothing says it; only a written line when Roamies falls back to Claude's own plan | all three | The owner's note 12 (D1); `sidekick.mjs` has no spoken line | code | open |
| 19 | The settings line does not point anywhere | A missing or broken settings file gets one short line pointing to Settings in Mission Control | The line names the file and the fault, and says nothing about where to fix it | all three | The owner's note 13 (D1); `settingsproblem.mjs` `problemLine` | code | open |
| 20 | The local model keeps its memory when online | Switching to an online model stops the local model's process | It is stopped only after `local.start.sleepAfterMinutes` of no use | all three | The owner's note 11 (D1); `modelserver.mjs` | code | open |
| 21 | The bar stays on after stand down | Nothing on screen looks like listening | The owner saw the loading bar stay on. The sidecar clears what it owns (`standDownNow`); the page's own bar is not checked by any test | all three | The owner's note 7 (D1) | not known yet (the page or the shell) | open |
| 22 | No briefing on request | "Give me my morning briefing" gives it | The briefings are made at their times only; a sentence asking for one has no tool and no action | all three | `briefing.mjs`, `daily.mjs`; no row in the meaning table | code | open |
| 23 | What carried over is bookkeeping | The important notes captured, and what is still open | It lists what was ticked off and added | all three | The owner's note 10 (D1) | code | open |

Entries 1 to 4 are the owner's: they are logged here by his word of 2026-12-12 and are not fixed in E1.
Entries 5 to 17 come from E1's runs of the daily sets (`docs/DAILY-JOBS.md`); 18 to 23 from reading the code for the
jobs that are not a sentence sent to a route.
