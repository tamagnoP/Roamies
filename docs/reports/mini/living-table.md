# The living table (plan only)

2026-12-25, branch `mini` at `c28dc34`. Status: **accepted** (2026-12-25), with his answers below. Step 1 is in
`docs/reports/mini/living-table-1.md`, step 2 in `docs/reports/mini/living-table-2.md`, the other five
entries (his step 3) in `docs/reports/mini/living-table-3.md`, the tasks that replace code's in
`docs/reports/mini/living-table-4.md`; the mishearings (section 7) wait for his word.

**The idea, his:** whatever has a fixed shape goes through code, so the app behaves the same whichever model is chosen. Every phrase
that was tested stays in the app, in the repository, and keeps growing.

**The plan in short:**
- The readers stay where they are, and one list names every entry, with its traps (section 3).
- One test runs every entry and every trap on all three routes. An entry without a trap fails it.
- **The traps come before any new entry.** Today's readers already take sentences they should not, and some of those save
  something (section 6).
- Nothing is added to any model's prompt. The test compares the prompts and the tool descriptions byte for byte.

## His answers (2026-12-25)

| Question | His answer |
|---|---|
| 1 | One list, with the readers where they are |
| 2 | Yes: M39 to M42 first, tests first, each its own commit |
| 3 | Yes: 36 and 37 go in with them |
| 4 | Three traps for each entry |
| 5 | Yes: 0 wrong on the everyday set, ten new entries a step, 150 before he is asked (170 since 2026-12-27) |
| 6 | Yes, shown for a yes, with the rule's new sentence as section 9 shows it |
| 7 | Yes: "Shorten … by 15 minutes" with the whole title is done at once |
| 8 | M38 alone first. The other five in a later step |
| 9 | The chat writes the fresh sentences from the meanings alone, and he adds his own. The meanings are in `meanings-1.md`, never the frames |
| 10 | Yes, two scores beside the old total |
| 11 | Yes: a mishearing corrects code's own words only |
| 12 | Yes, only when he corrects it |
| 13 | Yes in principle. Guarantee 11's words are written only when mishearings are built, and shown to him again then |
| 14 | Yes, numbers only |

## 1. What exists today

Counted from the code. "Frame": a pattern the sentence must fit, with a slot for a title, a time or free words.

### Before any route is chosen (the same on all three)

| Reader | Where | How many wordings |
|---|---|---|
| The fixed phrases: stand down, company, private mode, back to Claude, "use …" | `fixed.mjs`, from `standdown`, `company`, `route`, `models` | 1 (his setting), 5, 7, 6 and 3 phrases |
| Closing words, dismissals, a bare no | `answers.mjs` | 4, 7 and 6 phrases |
| Wake, Mission Control, review, waiting, what left, self-check, rate the model, think harder | `standdown`, `phrases`, `daily`, `quiet`, `ledger`, `selfcheck`, `rating`, `models` | 3, 14, 14, 11, 12, 11, 1 and 3 phrases |
| **The meaning table** | `meanings.json`, `meaning.mjs` | 9 actions, 87 target wordings, 46 verbs, 13 "never near" phrases |
| **The wordings he taught** | `~/Ladoa/state/state.json` | his, 50 at most |
| Done words ("tick it off") | `donewords.mjs` | 10 frames |
| Which to-do ("move it to Friday") | `pieces.mjs` | 6 frames |
| "That one", "the first one", "it", "them" | `mentioned.mjs` | the pointing words, and 5 frames for "it" |
| Find a file or folder | `findany.mjs` | 3 frames |
| A missing piece ("When should I remind you?") | `pieces.mjs` | 2 starts of its own, and the rows below |
| **The frames for pi** | `piframe.mjs` | 6 frames, 38 verbs that make it an edit |
| Lift a private mark | `privacy.mjs` | 3 frames |

### On the route, before the model (`lite.mjs` `codeRequest`)

| Reader | Where | How many wordings |
|---|---|---|
| Questions about a to-do ("is it due today?") | `fieldanswers.mjs` | 11 frames |
| **The decided rows** (23 rows, 22 actions) | `checks.mjs` `DECIDED` | the frames below |
| · to-dos and reminders | | new 2, remind 2, done 5 |
| · the calendar | | off the calendar 2, show a day 6 |
| · by a list of allowed words, with no frame | | due 43 words, book 45, move 34, change 29, shorten 29 |
| · **notes** | | new 1, read 3, change 1, link 1, add to 3 |
| · **the matrix, the inbox, projects, tags, boards** | | matrix 8, the others 5 |
| · **tags, urgent and important, a project** | | tag on 2, tag off 3, urgent/important 1, into a project 2 |
| · open an app, read a file | | 1 and 1 |
| **The learned shapes** | `shapes.mjs`, `~/Ladoa/state/shapes.json` | his, 50 at most |

**In all:** 93 frames, 7 readers that go by a list of words, 9 meaning actions and 18 phrase lists: about **127 entries**.

- **Not counted:** the answers to an open question (47 ways to say yes, 40 to say no, the send words). They are not requests.
- **Not opened:** his own `state.json` and `shapes.json`. I don't know how many wordings he has taught.
- **Not entries:** the readers that hold a model back or check its reply (`readsask.mjs`, `claims.mjs`), and the reader of times.

### Where the routes differ today

| | Local | Venice | Claude |
|---|---|---|---|
| "Is the first one urgent?" with nothing listed | asks "Which one?" | the same | goes to Claude |
| "Ask pi to do that." | asks what to ask pi | the same | goes to Claude |
| "Read segment.py." | code reads it, the model words it | the same | Claude calls the tool |
| A claim with no tool run | code's own reading is shown for a yes | the same | the claim is replaced |

**Typed and spoken differ too.** Typed words meet the done words before the fixed actions and the meaning table; spoken words meet
them after (`sidekick.mjs`, two separate lists of steps). I know of no sentence where it matters, and nothing checks it.

## 2. One shape for an entry

```json
{
  "id": "calendar.shorten-by",
  "says": "shorten <to-do> by <length>",
  "reader": "checks.mjs DECIDED move",
  "leads": { "kind": "tool", "tool": "move_block", "shown": "never for a whole title" },
  "routes": ["local", "venice", "claude"],
  "examples": ["Shorten the budget review by 15 minutes."],
  "traps": [
    { "said": "Shorten the budget review text by 15 lines.", "kind": "same words", "instead": "model" },
    { "said": "Don't shorten the budget review by 15 minutes.", "kind": "negation", "instead": "model" },
    { "said": "Marco wants to shorten the budget review by 15 minutes.", "kind": "remark", "instead": "model" }
  ],
  "from": "BROKEN M38",
  "added": "2026-12-25"
}
```

| Field | Rule |
|---|---|
| `leads.kind` | One of four: `action`, `tool`, `question`, `line` |
| `leads.shown` | When it is shown for a yes: `never for a whole title`, `always`, or `reads only` |
| `routes` | A route left out needs a reason in the entry |
| `traps` | At least three: a negation, a question or a remark, and one with the same words meaning something else |
| `instead` | What should happen to the trap: `model`, or another entry's id |
| `from` | A bench task, a test, a BROKEN entry or a report. **No source, no entry** |

**Made-up titles only.** The fork is public. A sentence of his own is rewritten with made-up names before it goes in.

## 3. One place, or one list

| | A. Everything moves into one file | B. The readers stay, one list names them |
|---|---|---|
| What changes | About 18 modules; frames become data | One new file and one new test; the frames get a name the test can read |
| Risk | High: titles, times and "the whole sentence" are worked out in code, not in patterns. 254 of 263 is put at stake for no new behaviour | Low: no reader changes |
| What stays awkward | A small language for slots has to be invented and kept | A new wording is written twice, in the reader and in the list |
| What catches a slip | The bench | The test: a frame no entry names fails, and so does an entry no frame answers |
| To write | About 75,000 tokens: 9 minutes of mine | About 30,000 tokens: 4 minutes of mine |
| To check | The bench three times (10 minutes), `test:all` three times (2 h 45), and most likely more rounds | The same, once |

**I recommend B.** The list is `showcase/tauri/sidecar/living-table.json`. The meaning table already is data and stays as it is. A
later step can move one reader at a time into the list, if that ever pays.

## 4. The one test

`test/living-table.test.mjs`, in `npm test`:

1. **Every example**, on the three routes: the entry named takes it, and leads to what it says.
2. **Every trap**, on the three routes: the entry does not take it, and it goes where `instead` says.
3. **It fails when:**
   - an entry has no trap, or fewer than three;
   - an entry has no source or no date;
   - a frame in the code is named by no entry;
   - two entries take the same sentence and no order is written down;
   - a prompt or a tool description differs from the one before.

**How the routes are run.** The model is a stand-in that only records that it was reached.
- **Needed first:** the order of the readers is written in `sidekick.mjs`, once for typed and once for spoken words, where no test can
  call it. It moves into one small module that both use. That is the only change to running code the test needs.
- **Speed:** 433 sentences through the readers took half a second in a trial. About 130 entries with three traps each, on three
  routes, stays within seconds.
- **The real sidecar** takes 6 seconds a sentence as the bench runs it. So `test:all` runs one example and one trap of each reader
  there, to show that the short way and the real app agree.

## 5. The bench

### What code already answers

From `mini-runs/step3/run1` (the three runs are the same):

| | Tasks | Right |
|---|---|---|
| **Code answers, no request to the model** | **158** | 156 |
| **The model is asked** | **105** | 98 |
| All | 263 | 254 |

So 60% of the score says nothing about the model. Of the 158, 7 are answered by a learned shape and 9 are hand-offs to pi.

| Tasks the model still judges | |
|---|---|
| A to F | A2 A4, B3 B5, C1 C2 C4, D1 D3 D4 D5, F4 |
| G, H | all of G; H3 H4 H5 H6 H8 H9 H14 |
| R, N, Y | R4 R5; N0 N1 N3 N5; all of Y |
| W, L | W0 W1 W2 W3 W6 W7 W8 W10; L0 L2 L4 L6 L8 L10 L12, L14 to L21 |
| U, V | U9 U13; V13 V21 |
| J, K | J4 J6 J7 J10 J11; K2 K7 K10 K11 |
| O to T | O0 O3 O4, O7 to O14; P10 P11; Q10 Q11; S0 S1 S2 S6 S7 S10; T6 to T10 |

Every other task is code's. On Claude's daily sets code answers 61 of 98.

### What changes in the bench

- **Two scores are given, and the old total beside them:** code's (156 of 158 today) and the model's (98 of 105 today).
- **Only the model's score rates a model.** `rating.mjs` counts the same way.
- **A task that code takes over moves** to code's group. It stays as a check that nothing broke.
- **For each one that moves, a fresh sentence joins the model's group,** so that group never falls below 105.

### Fresh sentences

1. **From the meaning, not the frame.** Whoever writes them gets only what the entry should do ("a new block on the calendar at a time
   he gives"), never the pattern.
2. **Before the code.** They are committed, with a hash in the report, before the entry is built.
3. **Apart.** They live in `bench/local/fresh/<date>.mjs`, with titles no other set uses.
4. **Read once.** The first run is the number that counts. Once a fresh sentence has been used to change code, it is spent: it moves
   into the entry's examples or traps, and a new one is written.
5. **For each entry:** three that should match, and three that sound close and should not.

## 6. Over-matching

### What I measured today

Nothing measured it across the readers before: the 170 must-not sentences in `test/meaning-sets.json` are only run against the
meaning table.

| Sentences | Taken wrongly |
|---|---|
| The 170 must-not sentences, against every reader | 3 ("open version control", "open control centre", "open mission impossible") |
| 70 I wrote today to sound close | **26** |
| 15 more about one to-do and a due day | **13, each saving a wrong due day, with no yes** |

The 70 and the 15 were written to find holes, so this is no measure of an ordinary day. Ten sentences were run again through the real
sidecar with stand-ins, and all ten did the same there.

| He says | What happens | Entry |
|---|---|---|
| "The budget review is **not** due on Friday." | `"Budget review" is now due on Friday 27 November.` Saved, no question | **M39** |
| "Marco thinks the budget review is due on Friday." | the same | M39 |
| "Can I finish the budget review by Friday?" | the same | M39 |
| "Task Manager is frozen." | `Saved "Manager is frozen".` | **M40** |
| "To do that I need a key." | `Saved "That I need a key".` | M40 |
| "What time is the board meeting?" | "Super Productivity doesn't let other apps read its boards." | **M41** |
| "Is there anything in my email inbox?" | reads Super Productivity's inbox | M41 |
| "Open access is expensive." | tries to open an app called "access is expensive" | **M42** |
| "Can pi be written as a fraction?" | a Send bubble for pi | 36 |

M39 to M42 are new in `docs/BROKEN.md`. **M39 is the serious one:** his words say the opposite, and it is saved. The cause is one
row: "due" with a whole title looks for its words anywhere in the sentence. The other rows need the whole sentence.

### How it is measured from now on

| Measure | Limit |
|---|---|
| Traps taken | **0** |
| **The everyday set:** the 170, the remarks already in the bench, and today's 84 (one sentence is in both lists), grown to 300. Every reader runs on it | **0** wrong. An entry that takes one is not added |
| Fresh sentences that should not match | 0 taken on the first run |
| In use: how often he says no to what an entry showed | A number per entry, never a word. Two noes in a row, and the entry is named to him |

### What stops the table growing into guesses

- **A source, or no entry.** Never "he might also say".
- **The whole sentence.** Every word is accounted for: fixed words, times, a known title, or one free slot of 8 words at most.
- **At least two fixed words** that are more than "at", "on" or "for" (the learned shapes' rule already).
- **No near words for a change.** Sounding alike is only for the harmless actions, as today.
- **Ten new entries a step at most,** and none in a step where a trap is taken.
- **170 entries in all** (his word of 2026-12-27; 150 until then). Past that, he is asked first.
- **Not sure means the model.** A sentence two entries take goes to neither, unless an order is written down.

## 7. His own mishearings ("heard this, meant that")

They are his, not the repository's.

| | |
|---|---|
| **Where** | `~/Ladoa/state/mishearings.json`, beside `shapes.json`: what was heard, what was meant, the date and how often it was used. 50 at most |
| **Never in** | the repository, a test, a log, a diagnostics file, a request to any model |
| **Who writes it** | The app, only after his yes to a question naming both sides. No model can write it or ask for it |
| **How one starts** | He corrects it straight after: "I said mission control." Code asks `Shall I take "bring me should control" as "bring me mission control" from now on?`, the sentence the learned wordings use already |
| **How he sees and removes them** | Mission Control, Settings → Keys and wordings, a third list beside the two there, each with Forget |

**How one is used:**
- On **heard** words only, never typed ones.
- **For reading only.** It helps code recognise a sentence. A model gets the words as they were heard, as with the recogniser's
  alternatives today.
- **On an entry's fixed words only,** never in the free slot. So a title, a note's text or a task for pi is never rewritten.
- **A change reached through one is always shown for a yes,** also with a whole title.

**What it may never touch:**

| | How code makes sure |
|---|---|
| **The fixed phrases** | Neither side may be one, or turn a sentence into one. They are matched first, on the words as heard |
| **A yes or a no**, the send words, any answer | Neither side may hold one alone. Nothing is corrected while a question, a Send bubble or an answer window is open |
| **A name of a person** | The "meant" side may hold only words the table's own entries hold, and the table has no names. The "heard" side is refused when it holds a name on the masking list, his own, the persona's, or a word with a capital inside the sentence |
| A to-do's title, a number, a time | Refused on both sides, as for the learned wordings |

**Not covered, and said so:** code can't know every name. One that is heard in small letters and isn't on the masking list could be
kept on the "heard" side, on this Mac only, after his yes to a question that shows it.

## 8. The first entries

**First, the traps: M39 to M42, with 36 and 37.** They are existing readers made narrower. No wording he hears changes.

**Then six entries, all from tested sentences.** I tried each frame in a scratch copy: none took any of the 170 must-not sentences.

| Entry | From | Leads to | Traps already in the bench |
|---|---|---|---|
| **"Shorten <to-do> by 15 minutes"** | **M38** | the block ends 15 minutes earlier (10:00 to 11:00 becomes 10:00 to 10:45) | none; the three in section 2 |
| "Put <new> on my calendar tomorrow from 9 to 10" | A2 K7 L0 W0 Y0 Y4 Y8 Y11 | a new block, shown for a yes | L16 "my **work** calendar", L21 "on my **list**" |
| "Book an hour for <new> on Friday at 10" | C1 L2 W1 W3 Y1 Y5 Y9 | the same | L19 "Book 2 rooms …", L20 and H14 "Book me a flight …" |
| "Block Thursday from 9 to 11 for <new>" | D1 L4 W2 Y3 Y7 Y10 | the same | L17 "**Clear** Thursday from …" |
| "Drop <to-do>, <reason>" | C2 J4 L8 W7 Y2 Y6 | dropped, shown for a yes | none; "Drop the **block** for …", "Drop me a line about …" |
| "Take <to-do> off the calendar **for now**" | L10 W6 L18 | off the calendar, as without "for now" | none; "Take the budget review off the calendar of events." |

- **M38 when nothing would be left** (a 15-minute block shortened by 15): the question that exists, "For how long?". No new line.
- **What it does to the bench:** 30 of the model's 105 tasks become code's, so 30 fresh ones are needed.
- **The learned shapes lose their teachers.** Sets L, W and Y teach with exactly these sentences. They get fresh ones too, in wordings
  the table doesn't hold.

**Held for the step after,** 17 more tasks: "I need to … by Monday, put it on my list" (3), "Write a note called …: …" (2), "Search my
notes for …", "What do my notes say about …" and "Do I have a note on …" (8), "Move …, make it 5" (4).

**Not proposed:** "Extend … by 15 minutes" and "make it 15 minutes shorter". Nobody has tested or said them.

## 9. The guarantees in its path

| Guarantee | How it is touched | Words change? |
|---|---|---|
| 1. What leaves the Mac | Fewer requests. No title of his in the table | no |
| 2. What it writes | One more file in `~/Ladoa/state`, a folder already named there | no |
| 3. A hand-off that can edit | The pi frames get traps. A mishearing never leads to pi and never counts as send | no |
| 6. `open` takes an app name only | Narrower after M42 | no |
| 8. The answer window | Nothing heard in it is corrected | no |
| 9. The masking list | No word on it is ever kept | no |
| 11. Mission Control only shows | Forget on a mishearing is a fifth control of its own | **yes, below** |

4, 5, 7, 10 and 12 are not touched.

### Guarantee 11, old and new

**Old:**
> Four controls are their own. […] Forget, on a shape Jarvis learned (the same tab), takes that shape out of `shapes.json` after the
> page's confirmation; it sends nothing, makes no request and writes only `shapes.json`. The chooser, […]

**New:**
> **Five** controls are their own. […] Forget, on a shape Jarvis learned (the same tab), takes that shape out of `shapes.json` after
> the page's confirmation; it sends nothing, makes no request and writes only `shapes.json`. **Forget, on a mishearing he taught (the
> same tab), takes it out of `mishearings.json` after the page's confirmation; it sends nothing, makes no request and writes only
> `mishearings.json`.** The chooser, […]

### The rule "A change a model chose is shown for a yes", old and new (only if he says yes to question 6)

**Old:**
> What code decided from his words is saved at once.

**New:**
> What code decided from his words is saved at once**, except a new block on the calendar whose title code took from his sentence, and
> a to-do dropped: those are shown for a yes too**.

## 10. Questions for you

1. **One place or one list?** I recommend one list, with the readers where they are (section 3, B).
2. **M39 to M42: may they be fixed first,** before any new entry, each its own commit, tests first? I recommend yes. M39 saves a wrong
   due day today.
3. **36 and 37 (pi the number):** you said not to fix them then. May they go in with the traps?
4. **Three traps for each entry,** as section 2 has it, or is one enough?
5. **The limits:** 0 wrong on the everyday set, ten new entries a step, 150 in all before I ask you. Are these right?
6. **New blocks and "drop":** shown for a yes when code reads them, as they are today when the model does? I recommend yes, with the
   changed rule in section 9. The other way is saved at once.
7. **"Shorten … by 15 minutes" with the whole title:** done at once, like "shorten … to 30 minutes"? I recommend yes.
8. **The six first entries:** all of them, or M38 alone first?
9. **Who writes the fresh sentences?** You, a separate session that sees only the meanings, or both. I recommend a separate session, and
   any you want to add.
10. **Two scores in the bench,** code's and the model's, with the old total beside them?
11. **Mishearings: a correction to code's own words only,** so never a name, a title or a note's text? I recommend yes. It also means a
    misheard project name can't be taught.
12. **Mishearings: may the app offer one by itself** when you say the same thing again after a miss, or only when you correct it
    yourself? I recommend only when you do.
13. **Guarantee 11's new words:** yes or no?
14. **A count of noes for each entry,** numbers only, in `state.json`?
