# E4, step 1. The header on every note — the form, before anything is built

Written 2026-12-14 on `round-2`. Nothing is built yet: this is the form for review, as E4 asks.

**Kind of stop: chat reviews first.**

## 1. What a note looks like today

A new note is written with a small block already:

```markdown
---
created: 2026-11-25 14:05
private: true                     ← only in private mode
task: "[[Tasks/Thesis chapter 2]]"  ← only when the note is about a to-do
day: "[[Daily/2026-11-25]]"         ← with the task line
---

The freezer alarm went off at six.
```

A search opens **every** note's whole text (`search_notes` → `text(n)`), unless the file is over
`noteTitleOnlyBytes`, in which case only the title is looked at. So the text of the vault goes through the search,
and the matching lines of the best eight go to the model.

## 2. The proposed header

Every note Jarvis writes from now on starts with this block. Field order is fixed, so a header reads the same
everywhere. Fields with nothing to say are left out, never written empty.

| Field | Example | Who writes it |
|---|---|---|
| `kind` | `note`, `meeting`, `idea`, `reading`, `log`, `decision` | **model** — one word from that fixed list, nothing else allowed; code falls back to `note` |
| `created` | `2026-11-25 14:05` | **code** (as today) |
| `about` | `the freezer alarm going off overnight` | **model** — one line, at most 120 characters, his words, no new facts |
| `tags` | `[freezer, lab]` | **model** — at most five, each one or two plain words, lower case |
| `task` | `"[[Tasks/Thesis chapter 2]]"` | **code** — from the to-do the request named (as today) |
| `project` | `thesis` | **code** — the to-do's project in Super Productivity, when it has one (E3's reads) |
| `day` | `"[[Daily/2026-11-25]]"` | **code** (as today) |
| `links` | `["[[Confocal booking]]"]` | **code** — the `[[…]]` links already in the note's text, collected |
| `private` | `true` | **code** (as today) |
| `source` | `voice`, `typed` | **code** — how the request came in |

Written:

```markdown
---
kind: note
created: 2026-11-25 14:05
about: the freezer alarm going off overnight
tags: [freezer, lab]
task: "[[Tasks/Thesis chapter 2]]"
project: thesis
day: "[[Daily/2026-11-25]]"
links: ["[[Confocal booking]]"]
source: voice
---

The freezer alarm went off at six.
```

**Three fields are a model's: `kind`, `about`, `tags`.** They are written **on the route that took the note** — the
local model when the request was the local model's, Claude when it was Claude's, Venice when it was Venice's — in
the same request, with no second call and nothing extra leaving the Mac. On a request code answered alone (a note
code took by itself), those three are left out rather than asking a model for them; the note still has its code
fields. Every model-written field is checked by code before it is written: `kind` must be one of the six, `about` is
cut to one line and 120 characters, `tags` to five short words. A model that writes anything else loses the field,
not the note.

**Adding to a note** (`append`) leaves the header alone and adds under the date, as today. The header is written
once, when the note is made.

## 3. What a search does with it

1. The search reads **the header and the title** of every note — the first block only, never the body.
2. A note whose header matches (its `about`, `tags`, `kind`, `project`, or its title) is a hit.
3. Only a hit's body is opened, and only to quote the matching lines, as today.
4. A note **without a header** (written before this, or by him in Obsidian) is searched as today, by title and text.
   Nothing is changed in it; he starts from a clean install, so there is no pile to convert.

## 4. What will be measured

Set O's notes tasks, per route, three runs:

- **Characters of note text that reach the model**, before and after, from the ledger's own count (`noteText`, the
  `note` counter): it must go down.
- Set O reads "works" on all three routes, three runs out of three, and O10 and O11 (the must-nots) still do nothing.
- The whole bench, task by task: nothing worse.

## 5. What I am unsure of

- **`about` and `tags` cost a little of the model's reply** on the route that took the note. On the local model that
  is a longer tool call, which is where set O's two weakest tasks already are. If it costs a task, the fallback is
  for code to leave both fields out on the local route and keep them on Claude and Venice — I would rather ask than
  decide that.
- **`project`** needs Super Productivity to answer at that moment. When it does not, the field is left out; the note
  is never held up for it.
- **Six kinds** is a guess at his vault. If he wants other words, or fewer, say so and the list changes before
  anything is built.

## The question

**Is this the header you want — the ten fields, those three a model's, and the rest code's?** If yes, the build
follows: tests first, then the header, then the search over headers, then the runs.
