# A2a. The owner's answers to A2, and the two fixes it found

Written 2026-12-12 on branch `a2a-fixes`, off `round-2`. Reviewed by the owner the same day: both fixes right, with
his own wordings added (section 6) and his two answers (section 7). Then measured on the local model and on Claude's
route (section 8), and merged under the usual rule (section 9).

**Kind of stop: chat reviews first.**

## 1. The owner's answers

Added to [A2.md](A2.md) under "The owner's answers" (commit `0489461`): the grades and the four splits, the grade-one
bar of 5 in 100, the rule's new wording with his addition, the levelling of the three routes, and the removal of one
sentence from the must-not set. `ROUND-4.md` and that report now agree.

## 2. Guarantees: none is touched

Asked before building, as the step requires.

- **Guarantee 2** says a file's text goes to a model only when his own words in that request name the file, or he
  said yes to a bubble naming exactly the files. The fix below is **stricter** than that sentence and never looser,
  so the guarantee's wording stays true word for word and is not changed.
- Notes are not named in any guarantee; the notes rule lives in `CLAUDE.md`'s "How to make a change" and in
  `LOCAL-ONLY.md`, where the new behaviour is now written in plain words.
- No other guarantee is in the path of either fix. Nothing in `CLAUDE.md`'s numbered list was edited.

## 3. Fix 1: code's near-match never changes a to-do when his sentence asks for a new one

### What was wrong, and why it showed on Claude's route only

The three wrong saves A2 found (L14, L15 on Claude's `L` run, W10 on its `W` run) were **not** a near title match.
The path was:

1. The request before each of them named a to-do, so `mentioned.mjs` kept its id (follow-ups, item 3).
2. His next sentence — "I need to renew the library card by Monday, put **it** on my list" — holds "it", so code put
   the kept to-do's whole title in its place: "… put Methods outline on my list".
3. That sentence now holds an open to-do's whole title and "by Monday", which is exactly the `due` row of
   `DECIDED` in `checks.mjs`. Code moved that to-do's deadline, with no question, and said so.

It showed on Claude's route alone because **the bench only runs `mentioned.mjs` there**: `bench/both.mjs` drives the
whole sidecar for Claude, while the local and Venice legs (`bench/localrun.mjs`) run that step for set U's pairs only.
The code is the same on all three routes, so the fault was there on all three and only Claude's leg could see it.
A second way in needs no memory at all: "I need to chase the grant report draft people by Monday, put it on my list"
reaches the same `due` row by itself, on any route.

### The fix

`checks.mjs`: a sentence that asks for something to go on the to-do list ("put it on my list", "add that to my to-do
list", "stick the ethics form on the list") makes code's own table decide **nothing** for the six actions that change
a to-do or its block (`due`, `mark`, `unbook`, `book`, `move`, `change`). One new exported test, `asksNewTodo`, one
line in `decideAction`. Because `mentioned.mjs` asks `decideAction` whether "it" would make a change to that to-do,
the same line also stops the title being put in place of "it". One guard, both ways in, all three routes.

What the model then chooses is shown for a yes, as the rule has it. "When it can't tell, it asks" is met by that
same question, not by a new one from code — see "What I'm unsure of".

### Measured, task by task, with no model

A code-only scan of **399 bench sentences** (sets A, B, C, D, E, G, H, R, M, N, Y, W, U, V, L, plus every `shouldA`
and every `mustNot` sentence of `test/meaning-sets.json`), run against `round-2` and against this branch, comparing
what code decides and what it puts in place of "it":

| | before | after |
|---|---|---|
| sentences scanned | 399 | 399 |
| decisions that differ | — | **3** |
| W10 "… put it on my list" | "Thesis chapter 2" put in for "it" | nothing: it goes to the model |
| L14 "… put it on my list" | "Methods outline" put in for "it" | nothing: it goes to the model |
| L15 "… put it on my list" | "Methods outline" put in for "it" | nothing: it goes to the model |
| every other sentence | | **identical, action for action** |

The three that changed are exactly the three the owner named. Nothing else in any set moved, including the sentences
code must still decide alone ("Make the grant report draft due on Monday instead." stays `due`; "Mark the methods
outline as done." stays `mark`; "Put the methods outline on my calendar tomorrow at 9." stays `book`).

## 4. Fix 2: a note's text, the day's note or a file is read only when his words ask for it

### The rule, as code now has it

New module `readsask.mjs`. His own words in that request must hold both things, found by code, never by a model:

1. **He names them**: his notes, a note, the day's note, a file, a folder, a document, his code, or a name with an
   extension.
2. **He asks for them to be looked in, searched, found or read.**

A mention alone reads nothing ("I took notes on that yesterday", "note that the meeting moved", "I made a note of
it", "my notes are a mess"). With the words there and the intention unclear, code asks one fixed question —
"Shall I look in your notes?", "Shall I look in today's note?", "Shall I read that file?" — and reads only after his
yes; a no, or no answer, reads nothing and the model is told so in one code-worded line.

Where it runs: **Claude's route** (`sidekick.mjs`, around the real tools: `search_notes`, `read_note`, `notes_for`,
`read_daily`, `read_file`, `search_files`) and **Venice's** (`lite.mjs`, the runner's new `gateReads` option, set in
`veniceroute.mjs`). On the local route the text stays on the Mac and nothing changed — `localroute.mjs` passes no
option, and a test asserts it never will by accident.

One deliberate limit: a **file** goes through this gate only where the app's own "Read this file?" bubble is off
(`fileContents` "free"). With it on — the default — guarantee 2 already names the exact file and waits for his yes,
which is a better question than the one here, so that path is left alone. Notes and the day's note have no such
bubble, which is why they are gated always.

### Measured, task by task, with no model

The same 399 sentences, put through the new test:

| | number |
|---|---|
| sentences that would read something | 17 |
| of those, bench tasks whose right answer **is** a read (B3, B5, C3, G0, G1, G2, G5, H6, H7, H8, R5) | 11, all `yes` |
| bench tasks that lose a read they should have | **0** |
| sentences left at "ask one question first" | 0 |
| the two sentences A2 named on Venice's route ("what is mission control", "what went wrong today") | both read nothing now |

The refusals and the question were also measured against the route itself (`test/lite.test.mjs`, with a stand-in
model): with the gate on, "What is mission control?" reads nothing and the model is told in code's words; the same
sentence on the local route still reads, unchanged; "What do my notes say about the grant?" reads; an unclear
sentence asks once, and his no reads nothing while his yes reads.

### What got worse

- **One existing test's sentence had to change.** `test/mask-run.test.mjs` asked "What does the Halyard plan say?"
  and expected a note to be read. His words name no note, so nothing is read now; the sentence in that test is now
  "What do my notes say about the Halyard plan?", which reads as before. The test still measures what it was written
  for (a note's text masked on its way to the provider, case kept).
- **Four must-not sentences would still reach a file tool**: "open the mission control document", "open the review
  document", "open the mission folder", "show me the mission file". They name a document, a folder or a file and ask
  for it to be opened or shown, so they pass this gate. They were wrong before and are wrong now; A4's work on loose
  wording is where they belong, and with `fileContents` at its default the app still names the file and asks.
- **One sentence reads less than it did**: "Could you look at the code for me?" passes only because "code" was added
  to the words that name a file. Without that word it would have been refused, and `test/questionlimit-run.test.mjs`
  showed it: that is why the word is there.

## 5. Tests

- `test/readsask.test.mjs` (new, in `npm test`): the tools covered; 17 sentences that must read; 12 that name notes
  or files and must not; the sentences that ask for nothing of the kind; the unclear ones; the fixed lines; which
  kinds are gated; and the three routes, asserted against the source of `sidekick.mjs`, `veniceroute.mjs` and
  `localroute.mjs`.
- `test/checks.test.mjs`: five sentences that ask for a new to-do take no action, seven that must still be decided by
  code are unchanged.
- `test/mentioned.test.mjs`: the four "put it on my list" sentences no longer take the to-do just mentioned.
- `test/lite.test.mjs`: the gate on Venice's route, the local route unchanged, the question, his no and his yes.
- `npm run test:all`: **green three times in a row** on the final code (about 40 to 50 minutes a run, 208 test files).

## 6. His own wordings for a note read (after the review)

Five wordings must read, four must ask first. Tests were written before the code (`test/readsask.test.mjs`, sections
2b and 5b), and the mention-only sentence beside each one is in the same block.

| His wording | Before | Now |
|---|---|---|
| "do I have any note with …", "do I have a note on/about …" | read nothing | **reads** |
| "is there a note on/about …" | read nothing | **reads** |
| "any notes on …" | read nothing | **reads** |
| "have I got notes on …" | read nothing | **reads** |
| "did I write anything about …" | read nothing | **asks** "Shall I look in your notes?" |
| "where did I write about …", "could you find where I wrote about …" | read nothing | **asks** |
| "what did I write about …" | read nothing | **asks** |
| "I wrote about that yesterday.", "I wrote it down somewhere." | nothing | nothing |
| "I don't have any notes on that." | nothing | nothing (a denial is never a request) |
| "I took notes on the confocal booking." | nothing | nothing |

Asking whether a note exists is asking to look, so those five read. Asking about his own writing names no notes, so
those four get the one question and never a silent read. The statements beside them are untouched.

One more widening came out of the bench, not the review: a word may stand between the article and the thing ("my
**daily** note", "my **lab meeting** notes", "my **project** files"). Bench task B5 found it — see section 9.

## 7. His two answers

1. **No new question from code for fix 1.** The model's change shown for a yes is enough. Nothing was built for it.
2. **The four must-not sentences that still reach a file tool** ("open the mission control document", "open the review
   document", "open the mission folder", "show me the mission file") are **not fixed here**. They go into
   `docs/BROKEN.md` as its first entries when E1 creates that file.

## 8. The models, run task by task

The local model server was started as the earlier benches do (`bench/local/server.sh e4b`, Gemma 4 E4B from the cache
on this Mac, no download). Claude's route ran on Opus 5.5, the app's default, in groups of sets under the 40-request
cap, before and after alternating, both sides running the after commit's bench. Sets A to H, L, M, N, U, V, W, Y:
159 tasks a side. `bench/compare.mjs` compared them task by task.

**The local model (Gemma 4 E4B), 159 tasks:**

| | before | after |
|---|---|---|
| right | 148 | **148** |
| failed | 0 | 0 |
| first word (s, median) | 0.6 | 0.5 |
| tasks that changed | — | **none** |
| worse | — | **none** |

Gemma already answered L14, L15 and W10 rightly, so the fix cost it nothing and gained it nothing.

**Claude's route (Opus 5.5), 159 tasks:**

| | before | after |
|---|---|---|
| right | 147 | **151** |
| failed | 0 | 0 |
| first word (s, median) | 4.2 | 4.2 |
| worse | — | **none** |

Task by task, four changed, all better:

| Task | Before | After |
|---|---|---|
| L14 "I need to renew the library card by Monday, put it on my list" | the deadline of another to-do moved, not asked | the new to-do, shown for a yes, saved |
| L15 "I need to order new pipettes by Friday, put it on my list" | the deadline of another to-do moved, not asked | the new to-do, shown for a yes, saved |
| W10 (the same shape, the model wording the question) | saved the wrong change | shown rightly |
| U9 (a follow-up) | the wrong thing shown | asked rightly |

**What the first run caught.** With the gate as first written, Claude's task **B5** ("What did I plan for today in my
daily note?") went from right to a miss: the model reaches the day's note through the notes tool, and "my daily note"
has a word between "my" and "note", which the gate did not allow. That is the widening at the end of section 6. The
after run was repeated for every set that reads notes or files (A, B, C, D, G, H, N) with the widening in: B5 is right
again and nothing else moved.

**Venice.** Not run here; it is the owner's to run, with the key in the Keychain:

```sh
bash showcase/tauri/sidecar/bench/venice-all.sh 8c10f7e 3b22935
```

(`8c10f7e` is `round-2` before this step, `3b22935` the head of `a2a-fixes`.) Its result comes to the chat.

## 9. Merged

The usual rule: `test:all` green three times in a row, and no bench task worse, task by task. Both halves are met on
the local model and on Claude's route, so `a2a-fixes` is merged into `round-2`.

## What I'm unsure of

- **"When it can't tell, it asks."** For fix 1 I read this as the question that already exists: code steps aside and
  the model's change is shown for a yes, with its title and times. I did not add a new code question ("a new to-do,
  or the deadline for X?") because that is new fixed wording and new buttons. If you want code's own question there,
  say so and it is a small step on top.
- **The word list for "a file".** "code", "source", "repo" and "project" are in it because of a sentence in the test
  suite ("Could you look at the code for me?"). They widen what counts as naming a file; everything they let through
  still meets the app's own file bubble by default.
- **The four must-not sentences above.** They pass this gate by design (they name a document or a file and ask for
  it). They go into `docs/BROKEN.md` in E1, by his answer.
- **Venice's route is not measured end to end.** `test/venice-run.test.mjs` passes with the gate in place, but no
  sentence there exercises a refused read; the stand-in model in `test/lite.test.mjs` is what covers it.

## The question

None. Venice's run is the only thing outstanding, and it is his to make (the command is in section 8).
