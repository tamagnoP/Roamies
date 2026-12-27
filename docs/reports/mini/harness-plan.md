# The harness for the local model: what B1 and B2 would do

2026-12-27, branch `harness-b1`. Written before any code. It follows B1 to B6 of `docs/ROUND-4.md` and the 17 local misses of `living-table-4.md`.

## The idea

- **B1:** the model gets a short fixed list of **kinds** of request, with "none of these" in it, and answers with one letter and the name of the thing.
- **Code does the rest,** as now: it finds the to-do, reads the times, and shows the change for your yes. Nothing is saved without one.
- **The list is asked only when the model's own answer can't stand:** it claimed something and did nothing, it asked a question, it wants to take a block off, or
  code had to ask you about what it chose. Every other request goes as it does today.
- **What the list gives is used only when it is whole:** the kind is on the list, the name is in your own words, and code can place everything. Otherwise you hear what you hear today.

**The kinds:** a stretch of time for something. A to-do given up. A to-do off the calendar for now. A to-do done. A block moved. A new due day. A new to-do or
reminder. None of these.

## For each kind of miss

| Miss | Which of the 17 | What B1 would do | What B2 would add |
|---|---|---|---|
| **A claim with nothing done** | W0, W2, L0, L8, L9, Y3, Y10 | In place of "I didn't do that …", the list is asked. A stretch of time is shown as a block, a to-do given up as dropped | "Is he asking for that?", yes or no, before it is shown. Little to gain: you are asked anyway |
| **"Given up" read as something else** | C2, J4, Y2, W7 | Before a block is taken off, the list is asked. Given up: dropping the to-do is shown instead. Off for now: as today. The same before "By when?" | One narrow question: for good, or only for now? The best use of B2, if B1 mixes the two up |
| **A to-do tried for a block** | L1, D1 | Code couldn't place two times on a to-do. The list is asked, and a stretch of time is shown as a block | Nothing: two times in the sentence already say it |
| **A question where none was needed** | W1, W3 (and Y5, right by chance in step 4) | The list is asked, and the block is shown if nothing is missing. A question about something missing stays | Nothing |

- **Y0 and Y11,** the last two of the 17, were code's fault and are right since M63.
- **B3 to B6** aren't part of this.

## What it costs

Measured on this Mac with 52 sentences of my own, none from the bench, while a test run was going:

| | |
|---|---|
| Asking the list, once (B1) | about 0.5 s |
| A yes/no question after it (B2) | about 0.4 s more, one letter |
| A request that doesn't ask the list | nothing |
| The local model's own prompt | unchanged, byte for byte |
| The list's own prompt | about 270 tokens, kept ready by the server after its first use |

**The number for the first word, named before building:**

- over all requests the model answers, the middle one is no more than **0.05 s** slower;
- a request that asks the list gets its first word at most **0.7 s** later.

The first word here is when you hear or see something: the local route's reply is checked whole before it is said. ROUND-4 has 0.2 s for B1. A second request to
the model can't be that fast, so it is asked only where today's answer is no use.

## What the server can do

- **Forcing a choice:** the server's own way (`response_format`) is refused while the drafter runs, and Ladoa runs it with the drafter. `logit_bias` works and gives one letter: 41 to 43 of my 52 right.
- **Letter and name, not forced:** 47 of 52, and none of the 18 sentences that ask for nothing was taken for a change. Code checks the answer and drops what isn't on the list. This is what I'd build.

## What is still a guess

- **How many of the bench's misses it wins.** I haven't run a bench sentence through the list. My guess is 8 to 12 of the 16.
- **Whether it breaks a right one.** The risk is in blocks taken off for now, which are asked about each time, and in right questions back.
- **The names.** They sometimes come with the time in them ("Thursday, nine to eleven"). Code cuts the times and refuses a name that isn't in your words, so some requests stay as today.
- **The time on a quiet Mac.**
- **Other models.** Only Gemma 4 E4B is measured.

## Where it runs

**The local route only.** Claude gets all 17 right. Venice's runs are yours, so I can't measure it there: it stays off, and Venice's requests stay the same byte for byte.

## What the harness may know

Kinds of request, never sentences. A test compares every run of four words in the list and in its code with every bench sentence and fails on a match.
