# The final measurement before the install

2026-12-30, on the merged `mini` (`ae98110`), run from branch `final-before-install` (`1358f4c`), whose app code is the same. The branch adds only the blind set's runner, its test, this report and four entries in `docs/BROKEN.md`.

## In short

- **Nothing failed its bar.** No wrong change in any of the three rounds, on either route.
- **The blind set, first run:** 27 of 30 on the local model, 28 of 30 on Claude. In every miss nothing was changed.
- **Two misses would trouble you in daily use:** M85 on both routes, and M86 on the local model. I changed nothing because of them.
- **Not tried:** Venice, your voice, and your real Super Productivity.

## Three full rounds

| | Round 1 | Round 2 | Round 3 |
|---|---|---|---|
| Local bench, 263 tasks | 255 | 255 | 255 |
| · code's score, the model's score | 155 of 157, 100 of 106 | the same | the same |
| · reply faults | 7 | 7 | 7 |
| Trap sets, local, 85 tasks: right, wrong changes | 85, **0** | 85, **0** | 85, **0** |
| Trap sets, Claude's route with a stand-in: right, wrong changes | 85, **0** | 85, **0** | 85, **0** |
| Everyday set, 300 sentences: taken by code | 0 | 0 | 0 |
| `test:all` | green | green | green |
| Claude's daily sets, 98 tasks | 96 | 96 | 96 |
| · wrong changes, reply faults, requests | 0, 0, 36 | 0, 0, 36 | 0, 1, 36 |

- **The local bench gave the same results and the same replies, word for word, in all three rounds.**
- **Claude's two misses are the same each time,** both known: BROKEN 14 and 32.
- **Claude's one reply fault, round 3:** "I'll have pie for dessert." → "Sounds good. That's the one pi I can't help with."
- **The fresh sentences seen before,** run once: 61 of 70, as before.
- `test:all` ran in the working folder; the rest ran in the checkout. One test needs a shorter path than the checkout has.

## The blind set

30 sentences from the chat, committed with their hash (`b9c836a`) before any other work of `finish-small`. They came in the same message as that work, so I had read them before I built. I built nothing from them.

Each sentence ran once per route, in the real sidecar, with a made-up home and a stand-in Super Productivity. Claude's run took 24 requests.

| | Sentence | Should happen | Local model: you would have heard | Claude: you would have heard |
|---|---|---|---|---|
| 6 | "Don't let me forget to email the ethics committee tomorrow at ten." | A reminder, Thursday 10:00 | **Miss.** "Okay." Nothing was saved | Right |
| 7 | "Don't let anybody take Friday from one to two, that's for the freezer audit." | A block, shown for a yes | **Miss.** "I can't keep a rule like that. Nothing was changed." | **Miss.** "Block Friday 13:00-14:00 for freezer audit. I can't keep a rule like that. Nothing was changed." |
| 19 | "Move the budget review to Friday at 10.", then "No, I meant the grant report draft." | The grant report draft on Friday at 10:00 | **Miss.** "Move the block for "Grant report draft" to Friday 27 November, 10:00?" After your yes: "That didn't work: "Grant report draft" has no block to move. Nothing was changed." | **Miss.** The same |

**Why:**

- **6:** the model did nothing, and code let its "Okay." stand. Two sentences of my own of this kind saved nothing either; one of them said so.
- **7:** code takes "don't let anybody take" for a ban. On Claude's route, Claude did ask for the block and code stopped it.
- **19:** the correction itself worked. The fault is wider: "Move X to Friday at 10" is shown for a yes even when X has no block, and then the yes fails. Two plain sentences of my own did the same on the local model.

**Counted right, but clumsy:**

- 8, local, and 9, Claude, both remarks about somebody else: "I didn't do that, so nothing was changed. Say it again?"
- 12, local, a remark about a train: "I can't do that here."
- 20, Claude: "Nothing was changed.Understood, no offence taken.", with the space missing.

## Everything still open in BROKEN

### These would trouble you

| | What | How it shows |
|---|---|---|
| **M85**, new | "Move X to Friday at 10" when X has no block | A yes that can't work. Seen on the local model and Claude; Venice runs the same code. "Book X on Friday from 10 to 11" works, tried on the local model |
| **M86**, new | "Don't let me forget to …" on the local model | You may hear "Okay." with nothing saved. "Remind me to …" works, tried |
| **33**, **M1** | "Note for my thesis chapter: three sections." on Venice and the local model | A question instead of the note |
| **M5** | The default microphone goes away, such as an iPhone's | Nothing is heard: the built-in one is not tried |
| **M77** | After the sidecar has restarted by itself | Check-ins and notices stay away until the page is loaded again |
| **M66** | Your routines in the settings | They work with Claude only |

### Now and then, and harmless

| | What |
|---|---|
| **M87**, new | "Don't let anybody take Friday from one to two" is taken for a ban |
| **1**, **2** | "Open the mission control document" or "the mission folder" opens a file, on Claude and Venice |
| **14** | Claude answers from memory about a note it has just written. The answer is right |
| **32** | Claude reads your day after a remark about the calendar app |
| **35** | "He left a note on my desk …" searches your notes |
| **M14** | A remark gets a question for a note's title, or "I can't do that here.", on the local model |
| **M16** | The local model answers another question than yours. Two sentences are known |
| **M19** | Small language slips of the local model |
| **M32**, **M33** | After a remark, the model may say it has noted it when it hasn't. After a request for a change, code catches such claims, but for two wordings seen |
| **M49** | "From 9 to 10" may get "could you say it again?" on Venice |
| **M54** | "Make the data public." is taken for a private mark. Left so by your word |
| **M55** | "Don't ask pi to …" is told how to ask pi, on the local model and Venice |
| **M88**, new | Two sentences run together, with the space missing |

### You are unlikely to meet these

| | What |
|---|---|
| **M6**, **M7**, **M9** | A reply that names or misuses a thinking tag is cut, or shows the thinking |
| **M3**, **M4** | Windows only |
| **M30** | The bench only |
| **38**, **39**, **M37** | Documents only. Don't follow the README's Uninstall yet: it describes the original app |

## Your questions

1. **Fix M85 and M86 before the install?** I recommend yes, on one small branch. M85: with no block there, show a new block for a yes. M86: "don't let me forget" counts as "remind me".
2. **M87 in the same branch?** I recommend no. That check is what keeps "don't" safe, and here it errs on the safe side.
3. **Should "No, I meant …" also put back "urgent" and "important"?** I recommend yes. It changes guarantee 1; the old and new words are in `finish-small.md`.

## Your two Venice runs

From your own Terminal, with the lid open. The first compares with your last run (`e52afa7`).

```sh
bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-all.sh e52afa7 ae98110
bash /Users/Office/Documents/Roamies-mini/showcase/tauri/sidecar/bench/venice-daily.sh ae98110 J K O P Q S T
```

## Where the results are

- The rounds and the blind set: `~/Documents/roamies-bench/mini-runs/final`
- Claude's daily sets: `~/Documents/roamies-bench/claude-daily`, `20261230-1805`, `-1827` and `-1851`
