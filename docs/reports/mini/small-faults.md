# Three small faults

2026-12-28, branch `small-faults`, from the merged `mini` (`3924137`). Status: **built**, waiting for the owner's review.

| | Commit | What you hear or see |
|---|---|---|
| **BROKEN 42**, the listening hint | `46d181f` | The recogniser is hinted the butler's name as your settings have it. No name is written into the voice helper any more |
| **BROKEN 46**, the setup's line about Python | `e2eceac` | With a Python named in your settings: "The local model and the natural voice keep the Python your settings name: …". Off is said only where none is named, or the file isn't there |
| **M76**, the questions the overlay keeps open | `79b92b9` | below |

Each test was written first and failed: `test/meaning.test.mjs`, `test/hearing.test.mjs`, `test/setup.test.mjs`, `test/keptopen.test.mjs`.

## The questions the overlay keeps open

**I found no entry or note by these words, so I looked for questions the overlay leaves open when it shouldn't.** There were two:

- **The hide key (⌃⌥S).** The question went off the screen and stayed open, and the overlay kept the keyboard. **A "y" typed next said yes to it, unseen.** Now the key closes it with a
  no, as Esc does. Pressed in the question's first half second it does nothing, as every key does since M68.
- **A sidecar that has stopped** (a crash, the watchdog, Restart Ladoa). Its question stayed on screen with nobody behind it, and kept the keyboard. Now it goes, with those waiting behind it.

If you meant something else by it, tell me and I'll do that too.

## Entered, not fixed

- **M77:** after the sidecar is started again, check-ins, the quiet queue and notices wait until the page is loaded again. Read in the code, not run.
- **M78:** "from 7 to 8 pm" is read as 07:00 to 20:00, and "seven to eight in the evening" too. You see the times before your yes.

## Measured, on `79b92b9`

| | Merged `mini` | After |
|---|---|---|
| Local bench, 263 tasks, three runs | 239, 7 reply faults | **239, 7 reply faults**, no task or reply changed |
| · the model's score | 84 of 106 | **84 of 106** |
| Trap sets, local (three runs) and on Claude's route (a stand-in): wrong changes | 0 | **0** |
| Claude's daily sets, 98 tasks | 96, 37 requests | **96, 0 reply faults, 36 requests** |
| The everyday set | 0 of 300 | **0 of 300** |
| `test:all` | green once | **green three times** |

Claude's "before" is branch `safety-checks`, the last run before the merge.

- The voice helper and the shell were built, and the shell's 37 tests pass. The app was not built or installed, and the hint was not tried by voice.
- `docs/reports/round-5/T4-his-mac.md`: the setup's new line stands in the steps.
