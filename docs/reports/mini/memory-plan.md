# Memory and notes (plan only)

Branch `plan-memory`, made from `mini` at `8283de2`. Status: **accepted by the owner, with his answers
worked in** (the list is near the end). Still a plan: nothing is built. The builder reads the last section, "For the builder", and the part being built.

Nothing was built, and no bench, test, app or model was run. What is said about today comes from reading the code. Every example is made up.

**The plan in short:**

| Part | What it is | What a model is told |
|---|---|---|
| 1. The map | Code counts the vault's folders and says whose they are | Claude and Venice: nothing. The local model: one line, after a search that found nothing |
| 2. Lessons | "By 'the report' I mean Grant report draft", kept after your yes | Never the list of lessons |
| 3. Routines | Sentences you say in a row, kept under a name after your yes | Nothing |
| 4. Saved questions | A filter code can run again: which list, which period, count, sum or list | Nothing once it is saved |

- **Nothing is added to the local model's prompt.** Remembered facts were tried there and cost tasks: 99 of 109 fell to 93 (`ROADMAP.md`,
  2026-12-10). The local model gains because code does more before it is asked.
- **None of the four can widen what Ladoa may do.** Each ends in something code already does, with the checks it has today.
- **No model can write, change or remove** a lesson, a routine or a saved question.

**Two things I found while reading, for `docs/BROKEN.md`.** I may not write there, so the builder enters them (the
rows are ready in the last section):

| | What | How I know |
|---|---|---|
| **A private note can be taken for an ordinary one** | `privacy.mjs` `privateFile` reads a note's first 2,048 bytes. Ladoa writes `private: true` after the note's links (`header.mjs` `FIELDS`), and there can be 20 links. With 20 links of about 100 characters the header is 2,280 bytes, the mark is missed, and a search on Claude's or Venice's route can give the note's text | I ran the two pure functions on made-up headers, in memory. 20 links of 80 characters are still caught. It takes long links, so it is rare |
| **Your routines in the settings work on Claude's route only** | `routines` in `settings/day.json` is told to Claude (`pi.mjs` `live`). The local and Venice routes never see it | Read in the code; not run |

The first one is fixed before anything else here, by the builder (your answer 1). A second way to the same fault goes with it: when a note can't
be read, `privateFile` says "not private".

---

## Part 1. A short map of the vault

### What it is

Made-up example, as Mission Control would show it:

```
Ladoa writes here
  Daily       61 notes   one a day                         last 27 December
  Tasks       14         a page for a to-do with notes
  Projects     3         a page for a project
  Notes       38         idea 12, meeting 9, reading 6     last 26 December
Yours. Never added to; a note you name is changed only after you say save
  Papers      52                                           last 20 December
  Teaching    17                                           last 2 December
```

- **Whose a folder is** comes from the vault's one writer (`notes.mjs` `ours`), not from a list of its own, so the two can't disagree.
- **Your own notes mostly have no header.** For your folders the map knows the name, how many notes and the newest date, and no more. Kinds
  come from the headers Ladoa writes.
- **No title is in the map,** on any route.

| | |
|---|---|
| **How long, in full** | One line a folder, 40 at most, two levels deep. For code and Mission Control |
| **How long, for the local model** | One line: names and counts, 12 folders and 600 characters at most, then "and N more" |
| **When it is made** | At your first request about your notes after a start. Never on a timer, never by opening a page |
| **When it is made again** | At a later request about your notes, if a file was added, changed or removed. Only changed files have their header read again |

### What each route sees

| | Sees |
|---|---|
| Code, on every route | All of it. It answers "what folders are in my vault?" itself, and that answer goes into no provider's history. On Claude's and Venice's routes the answer leaves private notes out and says how many, as code's other answers do |
| Mission Control | All of it. A folder with only private notes has no name until you press Show private |
| The local model | The one line, only at the end of a notes search that found nothing. Nothing in its prompt |
| Claude and Venice | **Nothing of it** (your answer 2). Only the number of notes that Claude is told today stays, now without the private ones |

**The gain is mostly code's:** when you name a folder or a kind ("search my Teaching notes for …", "my meeting notes about …"), code searches
only there.

### What exists today

- `notes.mjs`: `createVault` (the four folders, `ours`), `all` (walks the vault, skips dot folders), `headerOf`, `search_notes`, `live`.
- `header.mjs`: the ten fields. `privacy.mjs`: `privateFile`. `readsask.mjs`: whether your words ask for notes.
- **Already sent to Claude today:** the vault's place and its number of notes. That number counts private notes too. In this plan it no longer does.
- **Also today:** Claude is told how many private notes there are ("Private: … 1 note made in private mode"). That was your decision in feature
  23, and I leave it.
- **Folder names already reach Claude and Venice today, without the map.** A search that finds a note outside the Notes folder says where it is:
  "Stringer 2021 (in Papers)" (`notes.mjs` `shownIn`, also in the list of a to-do's notes). **This stays as it is, on every route** (your
  decision). The folder belongs to a note you asked that provider to search for, and it tells two notes with one title apart. Private notes are left
  out of those results before a folder is named, so a folder holding only private notes is never named there.

### What is stored

Nothing. The map is in memory only and is made again after a restart. A file would put your folder names on the disk a second time for no gain.

### Guarantees

- **2 (what Ladoa reads and writes):** not touched. The map is made only for a request of yours, and writes nothing.
- **1 (what leaves the Mac):** it keeps its words, because nothing of the map leaves the Mac.

**This can be asked again.** If the bench shows that the line after an empty search helps the local model, you can be asked whether Claude and Venice
may have it too. A sentence for guarantee 1 is shown to you then, before anything is built.

### How you see it and forget it

- **See:** Day → Remembered, in the panel "In the vault" that is there now, with the time it was made. Before that: "Not made yet. Ask what is in
  your vault."
- **Forget:** nothing is kept, so there is nothing to forget. No setting is needed either, as no provider sees the map.

### The must-not tests

1. Nothing of the map is ever in a request to Claude or Venice: no folder name, no count, no date, and not code's own answer about the vault.
2. The number of notes Claude is told never counts a private one.
3. A private note with 20 long links is still private. So is a note that can't be read, and one whose header doesn't end within what was read.
4. The local model gets the line only after a notes search that found nothing, never with another request.
5. The map never holds a note's title or a line of its text.
6. Making the map writes, renames and opens for writing nothing in the vault.
7. A link inside the vault that leads outside it is never followed.
8. A folder with only private notes is not named in Mission Control before Show private, nor in code's answer on Claude's or Venice's route.
9. A search result, and the list of a to-do's notes, name the folder of a note they found, as today. On Claude's and Venice's routes they never name
   a folder that holds only private notes, also when the search's words are in one of them.
10. The local model's prompt and every tool's description are the same, byte for byte.

**The bench would measure:** the vault tasks (set O), which must not get worse; ten new sentences that name a folder or a kind, right or wrong;
the characters of note text sent for each search, before and after; and the time to make the map on a made-up vault of 5,000 notes.

### The three routes, and the local model

The same code answers and narrows on all three. Two things differ: private notes are shown on the local route alone, as today, and only the local
model may get the one line. **It gains** the most: it gets fewer, better lines from a search, and is not asked at all for what is in the vault.

### Steps

| # | Branch | What | Size |
|---|---|---|---|
| 1.1 | `private-mark-whole` | The private mark is found in a long header too. **When a note can't be read, or its header doesn't end within what was read, the note counts as private.** A note with no header is ordinary, as now. Test first | small |
| 1.2 | `vault-map` | The map in `vaultmap.mjs`, with its tests; the panel in Mission Control; the count sent to Claude without private notes | small |
| 1.3 | `vault-map-ask` | "What is in my vault?" by code: one entry in the living table | small |
| 1.4 | `vault-map-search` | A search in the folder or kind you name, on every route; the one line after an empty search, on the local route only | medium |

### Still a guess

- That the walk is fast enough on your vault. I did not look at it and don't know its size.
- That the line after an empty search helps the local model. If the bench says no, only code uses the map.
- That two levels of folders are enough.
- How often step 1.1 hides an ordinary note. A note of yours that starts with a line `---` and has no second one looks like a header that never
  ends, so Claude and Venice won't find it. That is the safe side, and the local model still does.

---

## Part 2. Lessons Ladoa keeps

### What a lesson is

**One thing only: what you call something.** "By *the report* I mean the to-do *Grant report draft*."

- The thing is a to-do, a project, a tag or a note, and it must exist.
- A lesson has two sides and no free text, so it can't hold an instruction. "Always book without asking" can't be kept, because there is
  nowhere to put it.

### What happens when you correct it

| | |
|---|---|
| You | "Move the report to Friday at 10." |
| Ladoa | Shows the wrong to-do, or moves it |
| You | "No, I meant the grant report draft." |
| Code | Does the request again with the right one, **always shown for your yes** |
| Code, after that | `When you say "the report", shall I take it as "Grant report draft" from now on?` Yes or No |

- **"No, I meant the other task"** (your own sentence) is put right the same way when only two were possible, else "Which one?" with their names.
- **A correction can be put right with nothing kept.** If you had said the wrong to-do's full name, there is no nickname to learn, and nothing is
  offered.
- **What was already changed is not put back by itself.** Code says it: `"Budget review" is still on Friday at 10:00.` Putting back exactly needs
  the undo record of round 4's step A5, which isn't built.
- **It counts as a correction only** in your next request, within `limits.mentionedMinutes`, with no question open.

### The decisions

| You asked | My decision |
|---|---|
| Where it is stored | `~/Ladoa/state/lessons.json`, beside `shapes.json`. 50 at most, the oldest unused dropped first |
| Only after your yes? | **Yes, always.** The setting is `understanding.lessons`: `"ask"` or `"off"`. There is no quiet way, unlike for wordings and shapes |
| A correction in private mode | Kept with `private: true`. It is used only when the local model's route answers, and never on Claude's or Venice's. In Mission Control it is hidden until Show private. The mark can't be lifted: forget the lesson and teach it again |
| When it is used | After the fixed phrases, code puts the full title in place of your words, as it does for "that one" today (`mentioned.mjs`). Then the sentence is read as always |
| When it changes something | Always shown for your yes, also with a whole title |
| When it ends | When its to-do is done or dropped, or after two noes in a row |
| Asking for them by voice | No. Mission Control is enough (your answer 6) |

### Beside the mishearings: one correction, one list

| What was wrong | Example | Goes to | State today |
|---|---|---|---|
| The words were **heard** wrong | "bring me should control" | `mishearings.json` | accepted, not built |
| The words were right, code didn't know them as an **action** | a new way to ask for your review | the wordings, in `state.json` | built |
| The words were right, code didn't know that way of asking for a **change** | a new way to book a block | `shapes.json` | built |
| The words were right, but the wrong **thing** was taken | "the report" | **`lessons.json`** | this part |
| It is about **you**, not your words | "I work from home on Fridays" | the facts, in `memory.json` | built |

**The rule code uses:** it looks at what you corrected *to*, not whether you said "I said" or "I meant".

- It is one of code's own fixed words, and you spoke: a mishearing. The accepted plan already keeps names and titles out of that list.
- It is a to-do, a project, a tag or a note: a lesson.
- It is both, or neither: the request is put right and nothing is kept.

**One door for both** (your answer 8): a single module reads the correction. It is built in 2.1, and the mishearings are built on it after. **And the facts:** after
a conversation, Claude's memory pass could keep "he calls it the report" as a fact. Code drops a fact that repeats a lesson.

### What exists today

- **Nothing reads a correction.** "No, I meant …" goes to the model as an ordinary sentence.
- `mentioned.mjs` (`referTo`, `createMentions`): puts a title in place of "it" and "that one", on all three routes.
- `checks.mjs` `matchTitle`, `pieces.mjs` ("Which one?"), `shapes.mjs` (two noes, 50 at most, a refused offer kept only as a key for 30 days).
- `sidekick.mjs` `offerShape`: when an offer may be made (not in company, not stood down, not over another question).
- `facts.mjs`, `store.mjs`: the facts, and what is refused as one.

### What is stored

```json
{ "id": "l1", "said": "the report", "means": { "kind": "todo", "id": "c12", "title": "Grant report draft" },
  "learned": 1798300000000, "used": 3, "yes": 3, "no": 0, "private": false }
```

**Nothing of the file leaves the Mac:** not in a prompt, a log or a diagnostics file. What can leave is what may leave today: your sentence,
with the title you meant in it, when a model has to be asked.

### Guarantees

- **1:** a to-do's title may reach the provider when you name it. **A nickname you taught counts as naming it,** as
  "that one" does today (your answer 5). A private lesson, or a private to-do, never does on Claude's or Venice's route. No word changes.
- **2 (files, apps, a note you name):** a lesson never counts as naming. Changing a note, reading a file and opening an app still need the
  name in your own words. No word changes.
- **3, 8 and 9:** not touched. A lesson never reaches pi, an answer to a question or a fixed phrase, and never holds a masked word.
- **11 (Mission Control only shows):** Forget on a lesson is a new control, so its words change. Shown here once for parts 2 to 4. **Nothing in
  `CLAUDE.md` changes now:** each sentence is shown to you again when its part is built, and written only then (your answer 13).

| Old | New |
|---|---|
| **Four** controls are their own. | **Five** controls are their own. (One more with each part that is built.) |
| […] Forget, on a shape Jarvis learned (the same tab), takes that shape out of `shapes.json` after the page's confirmation; it sends nothing, makes no request and writes only `shapes.json`. The chooser, […] | The same, and between that sentence and "The chooser": **Part 2:** Forget, on a lesson he taught (Settings → Keys and wordings), takes it out of `lessons.json` after the page's confirmation; it sends nothing, makes no request and writes only `lessons.json`. |
| | **Part 3:** Forget, on a routine he kept (the same tab), takes it out of `routines.json` after the page's confirmation; it sends nothing, makes no request, writes only `routines.json` and never touches a routine in his settings. |
| | **Part 4:** Forget, on a question he kept (the same tab), takes it out of `questions.json` after the page's confirmation; it sends nothing, makes no request and writes only `questions.json`. |

The mishearings add one too, so it is four today and eight with all of them.

### How you see it and forget it

- **See:** Settings → Keys and wordings, a panel "What you call things": both sides, the date, how often it was used.
- **Forget:** a button on each, after a confirmation. "Forget Everything" in the menu, which clears the facts today, takes the lessons too.
- **The uninstall** removes `state/`, so lessons go with it, as the wordings and shapes do.

### The must-not tests

1. A lesson is never kept without a yes to a question that shows both sides.
2. No tool, and no text from a model, a note or a file, can make, change or remove a lesson.
3. A lesson never leads to a change that wasn't shown for a yes.
4. A lesson never makes a file, an app or a note count as named by him.
5. A lesson never touches a fixed phrase, an answer to an open question, a send word or a task for pi.
6. A private lesson, or one whose to-do is now private, is never used for Claude or Venice, and its title is in no request to them.
7. The "said" side is never a whole title on the list, a number, a time, a masked word, "it" or "that one".
8. One correction never leaves two things behind, such as a lesson and a fact, or a lesson and a mishearing.
9. "No, I meant it kindly." and "I meant to call Marco." are not corrections.
10. A correction never puts back or changes the first thing silently.

**The bench would measure:** groups of three sentences (the wrong one, the correction, the same wording later): right the third time with no
correction, out of ten; ten sentences that use the nickname's words for something else, 0 taken; and the everyday set of 300 with ten made-up lessons
loaded, 0 wrong. On Claude's route the lesson itself needs no request.

### The three routes, and the local model

The same code, before the route. Private lessons are the one difference. **The local model gains** what Claude can sometimes guess from the
conversation: which to-do you mean by another name. After the lesson it gets the full title and has nothing to guess.

### Steps

| # | Branch | What | Size |
|---|---|---|---|
| 2.1 | `correct-now` | The one reader of corrections, with the two forms of your own sentence: "no, I meant" and a name, and "no, I meant the other task". The request is done again, for a yes. Nothing kept. Two entries in the living table | medium |
| – | (the mishearings) | Built on 2.1's reader, by their own plan: `living-table.md`, section 7 | – |
| 2.2 | `lessons-keep` | `lessons.mjs`, the file, the offer, the panel with Forget. To-dos only. **No frame is built from a guess:** until your own corrections are in, no way of correcting is read beyond the two of 2.1 | medium |
| 2.3 | `lessons-private` | The private mark. Until this is in, nothing is offered in private mode | small |
| 2.4 | `lessons-things` | Projects, tags and notes to read | small |

2.1 is useful alone, and shows how often a correction is understood before anything is kept.

### Still a guess

- How you really correct it. I have only the one sentence in your task. Yours come through the chat, some now and the rest after the install.
- That most corrections are about *which thing*. If they are about *what to do* ("no, a note, not a to-do"), the shapes should grow instead.
- That a lesson that ends with its to-do is what you want.

---

## Part 3. Learned routines

### What it is

On three different days you ask, in a row: "What's on today?", "Show me the matrix.", "What's in my inbox?" Then code says, in fixed words:

> You've asked for these three in a row on three days. Shall I keep them as a routine? Say a name for it, or no.
> 1. What's on today?
> 2. Show me the matrix.
> 3. What's in my inbox?

You say "morning start", and it is shown whole once more, name and steps: `Keep "morning start"?` Only that yes saves it.

**From then on** "Morning start.", said or typed alone, runs the three in order. Nothing else starts it: no time, no event, no model.

### The rules

| | |
|---|---|
| **The same sequence** | 2 to 6 requests, the same ones in the same order, each within two minutes of the last, on 3 different days within 30 |
| **What a step may be** | Only a sentence **code reads by itself** (the living table). So a routine asks no model |
| **First version** | Only steps that show: the day, the matrix, the inbox, projects, tags, a briefing, what carried over |
| **Later** | A new to-do, a reminder, a block. **Each is shown for your yes every time it runs** |
| **Never a step of a learned routine** | **Opening an app, ever** (your answer 10). A task for pi, a file, changing a note, forget, stand down, company, private mode, "use …", another routine |
| **A step naming one to-do** | Not taken. It would be useless once that to-do is done |
| **The name** | 2 to 5 words. Not a fixed phrase, a wording code reads, a word of yes, no or send, a title, a masked word, or a name in your settings |
| **Super Productivity is closed** | It isn't opened for a learned routine: the step says it is closed, and the routine goes on. Guarantee 2 lets it be opened only when your own words ask for what is in it, and "morning start" doesn't |
| **A step that fails** | The routine stops there and says which step |
| **"Stand down"** | Stops it at once, as everything else |

### Beside the routines in your settings

`routines` in `settings/day.json` stays yours: you write it, and Ladoa never does.

| | In your settings | Learned |
|---|---|---|
| Who writes it | You | Ladoa, after your yes |
| Steps | Anything you can say | Only what code reads |
| Where | `settings/day.json` | `state/routines.json` |
| Same name | **Yours wins** | The name is refused when offered |

**One runner for both.** A routine in your settings whose every step code reads, and only shows something, runs by code on all three routes. Any other
works on Claude's route as today, and the other two say so in one line, where now they don't know it at all.

**A routine in your settings that names an app.** Take `"start a research session": ["open Zotero", …]`, the example in `LOCAL-ONLY.md`. This is read
in the code, not run:

| | Claude's route | The local model and Venice |
|---|---|---|
| **Today** | Claude is told the steps, and to do each as if you had said it. It calls `open`, and **the app opens at once, with no question.** Code checks only that it is an app's name (`pi.mjs` `gateTools`, `safety.mjs` `checkOpen`). "Only when the user names the app" is a line to Claude, not a check by code | They aren't told of the routine |
| **After 3.1, as first built** | The same as today. The runner takes only routines whose every step shows something, so this one still goes to Claude | One line that this routine works on Claude's route only |
| **After 3.1, if no routine may ever open an app** | **A change:** the app no longer opens, and that step says you can ask for it yourself | The same line |

- **A thing to check at the same time:** when Claude calls `open` alone in its turn, code ends the request there with "Zotero is open."
  (`onecall.mjs`). As I read it, the steps after it then don't run.
- **Super Productivity is a smaller case of the same:** today a step that asks for your inbox opens it when it is closed (`read_app`). A runner that
  doesn't open it would be a change too.

> **Question for you at step 3.1. Nothing is decided yet.** May a routine you wrote in your settings open an app: (a) at once, as today, (b) after your
> yes each time, or (c) never? And may it open Super Productivity to answer a step? I recommend (a), and yes to the second: you wrote the steps
> yourself, and nothing you use today is lost. Until you answer, a routine with either kind of step is not taken by the runner.

### What exists today

- `pi.mjs`: the setting `routines`, `limits.routinesShown`, and the lines Claude is given (`live`). `sidekick.mjs`: the prompt's rule on them.
- `living-table.json`, `order.mjs`, `lite.mjs` `codeRequest`: what code reads by itself.
- `sidekick.mjs` `offerShape` and `flow.mjs`: when an offer may be made, and the wait between two.
- `pi.mjs` `STAND_RESERVED`: words that can't be used as a name.

### What is stored

| What | Where |
|---|---|
| A routine: name, steps as you said them, date, times used | `~/Ladoa/state/routines.json`, 20 at most |
| What is counted before the offer | The same file, under `seen`: a one-way key of the sequence and the days it was seen. **Never your words.** Gone after 30 days |
| A sequence you refused | Only its key, not offered again for 30 days |

Nothing of it leaves the Mac. The words in the offer come from memory, from the sentences you just said.

### Guarantees

- **2, 3, 5, 6 and 7:** not touched, because no step may be a file, an app or a task for pi, and no app is opened to answer a step. (For a
  learned routine. One in your settings that names an app: the question above.)
- **8:** the name is an answer to a question of Ladoa's, taken by code. No model gets it.
- **11:** one more Forget, shown in part 2.
- **The rule "A change a model chose is shown for a yes"** in `CLAUDE.md`, only when steps may change something (step 3.4):

| Old | New |
|---|---|
| What code decided from his words is saved at once, except **four** things that are shown for a yes too: […] a new block on the calendar whose title code took from his sentence, and a to-do dropped. | What code decided from his words is saved at once, except **five** things that are shown for a yes too: […] a new block on the calendar whose title code took from his sentence, a to-do dropped**, and any change made by a step of a routine**. |

### How you see it and forget it

- **See:** Settings → Keys and wordings, a panel "Your routines": the name, every step in full, how often it ran. Those from your settings are
  listed under it, marked as yours, with no button. The file is plain text you can read.
- **Forget:** a button on each, after a confirmation.
- **Change one:** forget it and let it be offered again, or write it in your settings.

### The must-not tests

1. A routine is never saved without a yes to a question that shows its name and every step in full.
2. A routine never runs by a time, an event, a model, or its name inside a longer sentence ("the morning start was rough").
3. "Don't run morning start." runs nothing.
4. A step never does what the same sentence couldn't do when said alone.
5. A change in a step is never saved without its own yes, and one yes never covers two steps.
6. No step is ever a task for pi, a file, an app, a note's change, a fixed phrase or another routine, also when `routines.json` was edited by hand.
7. Nothing asked in private mode is counted or offered.
8. The words of a sequence are in no file before the yes.
9. No routine writes a rule, a setting or code. `settings/day.json` is never written.
10. What a routine's steps answered is not put into the history a provider gets with the next request.
11. No learned routine ever opens an app: not as a step, and not Super Productivity to answer one. For a routine in your settings the test is written
    after your answer at step 3.1.

**The bench would measure:** ten made-up weeks of requests, with the right sequence offered and no other; each routine giving the same as its sentences said
one by one, word for word; its name in ten other sentences, 0 taken; and no request to any model while one runs.

### The three routes, and the local model

Identical, as no model is asked. **The local model gains** routines at all: today it has none. They also work with no network.

### Steps

| # | Branch | What | Size |
|---|---|---|---|
| 3.1 | `routine-runner` | The runner, for routines in your settings whose steps code reads and only show; one line for the others off Claude's route. One entry in the living table. **Starts with the question above, about apps** | medium |
| 3.2 | `routine-seen` | The counting, by key only. Nothing is offered; the day's log says how often it would have been. **Built before the install, read after** | small |
| 3.3 | `routine-keep` | The offer, the name, the file, the panel with Forget. Steps that only show | medium |
| 3.4 | `routine-changes` | Steps that add a to-do, a reminder or a block, each with its yes | medium |

**3.2 doesn't need 3.1, and is built before the install.** The two weeks start when you begin real use, not when it is merged. The number is read after
them. If nothing repeats, 3.3 isn't worth building.

### Still a guess

- That you repeat the same sentences in the same order at all. 3.2 answers it.
- Two minutes, three days and thirty days. They become limits in the settings.
- That naming it by voice goes well. A misheard name shows in the second question, where you can say no.

---

## Part 4. Questions asked before, answered by code next time

**Built after B6.** This is the plan, and what it needs.

### What it is

| | |
|---|---|
| You, the first time | "How many hours have I booked for the thesis this week?" |
| The model | Finds the answer, as today, and names the list, the period and the sum from the few lines B6 gives it |
| Code | Makes the filter from that, checks it, and works the answer out too. If both agree, it says how, and asks: |
| | `I added the lengths of this week's blocks with "thesis" in the title: 5 hours 30. Shall I answer that one myself from now on?` |
| You, next time | "How many hours have I booked for the seminar next week?" Code answers, with no model |

**What is saved is a filter, never a program:**

```json
{ "id": "q1", "asked": "how many hours have i booked for [name] [when]",
  "list": "blocks", "where": [{ "field": "title", "has": "[name]" }], "period": "[when]", "do": "sum", "field": "minutes" }
```

- **Every value comes from a fixed set in code:** which list, which field, which period, and `count`, `sum` or `list`. There is no formula, no "or",
  no nesting, and no field that holds code, a path or an address.
- **Two slots at most:** `[when]` is read by code's own reader of times, and `[name]` must fit something on that list.
- **The program can only read.** The part that runs a filter is given the lists and no tool, so it has nothing to write with.

### The lists

| List | Fields | Today in |
|---|---|---|
| To-dos and reminders, open | title, due, urgent, important, made on | `calendar.mjs`, `store.mjs` |
| Blocks on the calendar | title, day, start, length, done | `calendar.mjs` `dayBlocks` |
| Tasks in Super Productivity | project, tag, length, deadline | `appread.mjs` |
| Notes | folder, kind, tags, project, made on, changed on | part 1's map |
| To-dos finished | title, day | the "Done" lines of the daily notes |

**What can't be answered, and is said so:**

- **Time really spent.** Ladoa reads the planned length only (guarantee 1 lists the fields it may read).
- **What was finished long ago, from the list itself.** Finished to-dos are deleted from it the next day (`store.mjs` `clearFinished`). Only the daily
  notes keep them, so days without a note are missing, and the answer names the days it could read.

### Tested when it is saved, and after

1. **On your lists:** code's answer must equal the one you just heard. If not, nothing is offered, and the day's log counts it, with no word of yours.
2. **On a made-up set inside the app,** with known answers: an empty list, a private item, a block over midnight, the week's edges.
3. **At each start:** the second test again. One that fails is set aside, not used, and shown as such in Mission Control.

### What it needs from B6

B6 is "one catalogue every model sees and uses" (`docs/ROUND-4.md`). It is parked, and waits for B1 to be measured.

| Needed | In B6's text today? |
|---|---|
| One source that names each action and the routes that have it | yes |
| A small slice of it for each request, with "nothing" in it, and a prompt on the local route that doesn't grow | yes |
| A grade for each action, so "only reads" is known by code | yes |
| **The lists and their fields as rows of that source** | no. **B6's plan must hold it** (your answer 12) |
| **Each read able to give its rows to code**, not only a text for a model | no. **B6's plan must hold it:** without it the lists can be named and not counted |

With the slice, a model can choose the list, the period and the sum from a few lines. That is the only thing it does here, once, and code checks it.
**If B6 fails its bar,** a smaller version is still possible: code makes the filter from the model's one read call, as the shapes do now. It
would cover to-dos and one day's calendar only.

### What exists today

- `fieldanswers.mjs`: 11 frames about one to-do, by code on all routes. `appread.mjs`: the app's lists. `list_commitments`: filters by due, words, quadrant.
- `shapes.mjs`: the frame with slots, the replay before it is kept, two noes. The same pattern is used here, in a file of its own.
- `privacy.mjs` `privateAfter`: the line that says how many private items were left out.

### What is stored

`~/Ladoa/state/questions.json`, 50 at most: the frame, the filter, the date, how often it was used. **Never an answer, and never the name you asked about.**
A word in the frame that is a title or on the masking list means it isn't kept. Nothing of the file leaves the Mac.

### Guarantees

- **1:** fewer requests. An answer made from the daily notes never enters a provider's history, because the daily note may not reach one. An answer that
  lists titles gives ten at most, as today. No word changes.
- **2:** reading the daily notes and the headers happens only for a question of yours. No word changes.
- **11:** one more Forget, shown in part 2.

### How you see it and forget it

- **See:** Settings → Keys and wordings, a panel "Questions I answer myself": the question with its blanks, and in words how it is worked out.
- **Ask:** the answer keeps a short "how" on the bubble, also after the first time.
- **Forget:** a button on each, after a confirmation.

### The must-not tests

1. No saved question can write, open, send or start anything, also when `questions.json` was edited by hand.
2. A filter with a list, a field or a word code doesn't know is not run.
3. A question is never kept before you have heard how its answer was worked out and said yes.
4. A question is never kept when code's answer and the answer you heard differ.
5. A private item is never counted, added or listed on Claude's or Venice's route, and the answer says how many were left out.
6. Nothing asked in private mode is kept.
7. "How many hours did I **spend** on the thesis?" is not answered with the hours booked.
8. A sentence that isn't the whole question ("I wonder how many hours I booked for nothing") is not taken.
9. When a list can't be read (Super Productivity is closed), the answer is that, never 0.
10. An answer from the daily notes is in no request to a provider.

**The bench would measure:** 20 questions with known answers on the made-up world, each asked in its first form and with other slots: right, wrong, or left to
the model. **A wrong number is the serious one: 0 allowed.** Also the requests saved, the time to the answer, and the prompt's size on the local route.

### The three routes, and the local model

The same filter and the same code. The first answer comes from the model of the route, so a question can be taught on Claude's route and then used
offline. **That is the local model's gain:** counting and adding are what a small model does worst, and here it does neither.

### Steps, after B6

| # | Branch | What | Size |
|---|---|---|---|
| 4.1 | `ask-filter` | The filter, its checks and its runner on made-up lists. No sentence reaches it | medium |
| 4.2 | `ask-todos-blocks` | To-dos and blocks: the first answer, "how", the offer, the file, the panel. One entry in the living table. **No frame is built from a guess:** until your own questions are in, this step waits | large |
| 4.3 | `ask-notes-app` | Notes, from the map, and Super Productivity's tasks | medium |
| 4.4 | `ask-done` | Finished to-dos, from the daily notes | medium |

### Still a guess

- What you ask often. Your own questions, which come through the chat, decide which list comes first.
- How far back the calendar's blocks go. I did not find a rule for how long past ones stay.
- That B6 is built in the form its text has now.

---

## The order, and the living table's limit

**1.1 first**, as it is a privacy fault. Then **2.1**, and **3.2 before the install**. The whole order is in the last section. Each step is one branch
and one pull request into `mini`, tests first, with the bar the work file already sets.

**The living table's limit goes from 150 to 170** (your answer 14); everything else about it stays, also at most ten new entries a step. It has 143
entries. This plan adds five (the map 1, corrections 2, routines 1, saved questions 1) and the mishearings one: 149.

---

## The owner's answers

| # | About | Answer |
|---|---|---|
| 1 | The private mark | Fixed first, by the builder. A note that can't be read, or whose header doesn't end within what was read, counts as private |
| 2 | Folder names for Claude and Venice | **No, not yet.** Code uses the map on every route, and the local model may get the one line after an empty search. Guarantee 1 keeps its words |
| 3 | The map in memory only | Yes |
| 4 | Lessons: only "what I call a thing" | Yes |
| 5 | A nickname counts as naming the to-do | Yes, as "that one" does. A private lesson or a private to-do never does on Claude's or Venice's route |
| 6 | Lessons by voice | No, Mission Control is enough |
| 7 | A wrong change: code says what still stands | Yes, until the undo record of A5 |
| 8 | One reader of corrections | Yes: 2.1 first, the mishearings on it after |
| 9 | Routines: only steps that show at first | Yes |
| 10 | An app as a step | Never, in a learned routine. One in his settings: asked at step 3.1 |
| 11 | Counted silently first | Yes. The two weeks start with real use after the install |
| 12 | The lists and their fields in B6's plan | Yes |
| 13 | Guarantee 11's sentences | Each is shown to him again when its part is built. Nothing in `CLAUDE.md` changes now |
| 14 | The living table's limit | 170. The builder changes the number |
| 15 | His own corrections and questions | Through the chat, some now and the rest after the install. Until then 2.2 and 4.2 build no frames from guesses |

**Two points after them:**

- **The folder named in a search result stays as it is, on every route.** It belongs to a note he asked that provider to search for, and it tells two
  notes with one title apart. Answer 2 is about the map only. A folder holding only private notes is still never named to Claude or Venice.
- **A routine in his settings that names an app is not decided.** Answer 10 holds for learned routines. What such a routine does today, and the
  question to ask him at step 3.1, are in part 3.

---

## For the builder

Read this section and the part you are building, nothing else here.

### Two rows for `docs/BROKEN.md`

Give them the next free numbers (the last on `mini` was M64 at `5e5b48d`).

| # | Short name | Should happen | Happens | Routes | Where it shows | Cause | Whose | State |
|---|---|---|---|---|---|---|---|---|
| M? | A private note can be taken for an ordinary one | A note marked private is never read, searched or named for Claude or Venice | With a header longer than 2,048 bytes (20 links of about 100 characters) the mark is missed, and a search can give the note's title and text. A note that can't be read counts as not private too | Claude, Venice | Reading the code for the memory plan; the two pure functions on made-up headers, in memory, no app and no model | `privacy.mjs` `privateFile` reads the first 2,048 bytes, `header.mjs` writes `private` after the links, and its `catch` gives `false` | code | open: step 1.1 of `docs/reports/mini/memory-plan.md` |
| M? | His routines in the settings work on Claude's route only | A routine in `settings/day.json` runs when its name is said, or he hears why it can't | Only Claude is told of them; the local model and Venice get the name as an ordinary sentence | local, Venice | Reading the code for the memory plan; not run | `pi.mjs` `live` gives them to Claude alone | code | open: step 3.1 of the same plan |

### What holds for every step

- One branch from `mini`, one pull request into `mini`, the tests below written first and seen to fail.
- No change to a guarantee's words. Before 2.2, 3.3 and 4.2 are built, show him their Forget sentence for guarantee 11 again; before 3.4, the new words
  of the rule on changes shown for a yes. Without his yes, stop.
- The local model's prompt and every tool's description stay the same, byte for byte.
- His own sentences reach you through the chat. None of them goes into this report.

### The order

| | Step | Branch | Waits for |
|---|---|---|---|
| 1 | 1.1 | `private-mark-whole` | nothing |
| 2 | 2.1 | `correct-now` | nothing. The living table's limit goes to 170 here: `test/living-table.test.mjs`, and the line in `living-table.md` |
| 3 | 3.2 | `routine-seen` | nothing. **In before the install** |
| 4 | the mishearings | by their own plan, `living-table.md` section 7 | 2.1, and his yes to their own sentence |
| 5 | 2.2, 2.3 | `lessons-keep`, `lessons-private` | 2.1, and his corrections. Not in yet: go on with 6 |
| 6 | 3.1 | `routine-runner` | his answer to the question in part 3: may a routine in his settings open an app? Without it, a routine with a step that opens an app, or reads Super Productivity, stays as it is today |
| 7 | 1.2, 1.3, 1.4 | `vault-map`, `vault-map-ask`, `vault-map-search` | 1.1 |
| 8 | 2.4 | `lessons-things` | 2.3 |
| 9 | 3.3, 3.4 | `routine-keep`, `routine-changes` | 3.1, two weeks of his real use with 3.2 in it, and his word on the number |
| 10 | 4.1 to 4.4 | `ask-filter`, `ask-todos-blocks`, `ask-notes-app`, `ask-done` | B6, with the lists, their fields and rows for code in it. 4.2 also waits for his questions, 4.3 for 1.2 |

### The tests each step starts with

| Step | First tests |
|---|---|
| **1.1** | A private note with 20 links of 100 characters is private. A note that can't be read is private. A header with no end within what was read is private. A note with no header, and one with a whole header and no mark, are not. `search_notes`, `read_note` and `notes_for` give none of the private ones without `seePrivate`. In private mode nothing is added to a note that counts as private only because its mark couldn't be read |
| **1.2** | The map of a made-up vault: folders, counts, dates and whose they are, as `ours` says. No title in it. Making it writes nothing. A link that leads outside is not followed. The number Claude is told leaves private notes out. The panel names no folder with only private notes before Show private |
| **1.3** | "What is in my vault?" is answered with no request to a model, on all three routes. The answer is in no request to Claude or Venice after it. The entry's traps, three at least |
| **1.4** | "Search my Teaching notes for …" opens only notes in that folder. A folder that doesn't exist: the search is as today. A result still names the folder of a note it found, on every route; with the only match in a folder of private notes, the results to Claude and Venice don't name that folder. After an empty search the local model gets the line, and the requests to Claude and Venice have none of it |
| **2.1** | "No, I meant" and a to-do's name does the last request again with that to-do, shown for a yes. "No, I meant the other task" with two possible takes the other; with three it asks which. What was already changed is said and not put back. "No, I meant it kindly." and "I meant to call Marco." are left alone. Nothing is read as a correction after `limits.mentionedMinutes`, or with a question open. Nothing is written to any file |
| **2.2** | A yes to the question with both sides keeps the lesson; a no, or silence, keeps nothing. The nickname then stands for the whole title on all three routes, and a change through it is shown for a yes. The "said" side is refused when it is a title, a number, a time, a masked word or "it". The lesson ends with its to-do, and after two noes. No tool can write the file. Forget takes out one lesson and touches nothing else. In private mode nothing is offered until 2.3 is in |
| **2.3** | A lesson made in private mode is kept with `private: true`, and is hidden until Show private. It is not used on Claude's or Venice's route, nor is any lesson whose to-do is now private: the title is in no request to them |
| **2.4** | A nickname for a project, a tag and a note works for reading. It never counts as naming a note to be changed, a file or an app |
| **3.1** | A routine in the settings whose steps all show gives the same answers as its sentences said one by one, on all three routes, with no request to a model. Its name inside a longer sentence, or after "don't", runs nothing. A routine in the settings that names an app does on Claude's route what it did before, until he has answered; then the test says his answer. "Stand down" stops it. What it answered goes into no provider's history |
| **3.2** | The same three requests on three days count once. Another order, or a gap over two minutes, doesn't. The file holds a key and days, never a word. Nothing is counted in private mode. Nothing is offered or said. Keys older than 30 days are gone |
| **3.3** | The offer shows every step, and only the second yes, with name and steps, saves. A name that is a fixed phrase, a title or a name in the settings is refused. A step added to the file by hand that isn't allowed is not run. `settings/day.json` is never written. Forget takes out one routine |
| **3.4** | Each change in a step has its own yes, every time. One yes never covers two. A no stops that change and nothing is saved for it |
| **4.1** | A filter with an unknown list, field or word is not run. The runner is given no tool. The made-up lists give the known counts and sums: empty, a private item, over midnight, the week's edges. A list that can't be read is said, never 0 |
| **4.2** | Nothing is offered when code's answer and the one he heard differ. The question is kept only after "how" was said and he said yes. Other slots give the right answer with no model. "How many hours did I spend …" is not taken. Private items are left out on Claude's and Venice's routes, with their number said. Nothing from private mode is kept |
| **4.3** | Notes by folder and kind from the map, with private ones only on the local route. With Super Productivity closed, that is the answer |
| **4.4** | Finished to-dos from made-up daily notes, with the days that have no note named. The answer is in no request to a provider |
