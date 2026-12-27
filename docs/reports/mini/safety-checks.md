# Seven safety checks

2026-12-27, branch `safety-checks`, into `mini`. Status: **built**, waiting for the owner's review. Entries **M68** to **M75** in `docs/BROKEN.md`.

## Held or failed, before any fix

Run on `5e5b48d`, with stand-ins and made-up files. **None held whole; two held in part.**

| | Check | Before | What was seen |
|---|---|---|---|
| 1 | A click or key already on its way never answers a question | **failed** | Y, N, Esc or a click in the moment a question came up answered it. So did a "y" in a word you were typing elsewhere, a held key, and the second click of a double click |
| 2 | Nothing in a project folder can loosen pi | **failed**, three ways | a folder once trusted in Terminal loaded its own extensions into pi, also read-only; a folder could move pi's session files; and git, which Ladoa runs **outside** the sandbox, ran programs named in the folder's `.git`, in 12 ways of 12 |
| 3 | A local request never goes through a proxy | **held** in the installed app; failed for the sidecar by itself | the app's shell clears the proxy variables. Without it, Node can be told to use one |
| 4 | A run of refused or malformed tool calls stops early | **failed** | it went on to the last step: 5 turns on the local route and Venice, 24 on Claude's |
| 5 | Tokens are scrubbed whatever their form | **failed** | 21 of 23 made-up tokens stayed in the diagnostics file, Super Productivity's own among them |
| 6 | Records survive odd line breaks | **failed** | a sentence with a line separator in it was lost; a record written after a power cut's half line was lost with it |
| 7 | "Could not reach it" is never shown as "empty" | **held** for Super Productivity; failed for files | "The vault has no notes yet.", "Nothing went to the provider today." and six more, for files that were there and couldn't be read |

**The one that matters most is git in check 2.** pi may write in the project, `.git` included. An edit hand-off could have left a program there that ran,
with your rights, at the next one. I didn't look in your projects, so I can't say whether that ever happened.

## What each does now

| | Commit | |
|---|---|---|
| 1 | `83abfe0`, `45d716a` | Nothing answers a question in its first half second, by the time the press was made. Each press left out starts the half second again, so typing runs out first. Mission Control's own question has it too. Words typed and sent within a quarter second of a question are a new request |
| 2 | `96e15df` | pi is told never to take the folder's settings, extensions, packages or system prompt (`--no-approve`), and keeps its session files in its own place. Ladoa's git runs nothing the folder names. Your own filters (git-lfs) still work |
| 3 | `b553db4` | Local requests have a connection of their own, and the shell clears one more variable |
| 4 | `edea6e9` | It stops after 3 turns in a row on the local route and Venice, 5 on Claude's: "I tried that 3 times and each try was refused, so I stopped. Nothing was changed." One call that works starts the count again |
| 5 | `23e76fa` | A token is known by its maker, by the name beside it, or by its look. Also in what Super Productivity answers, and in pi's error text, which Claude is told |
| 6 | `3c8ad5b` | One reader and one writer for records. A bad line costs only itself |
| 7 | `7d196e2`, `353d306` | What can't be read is said, in searches, the briefings, the outline of your list, "What left the Mac today?", Mission Control and the diagnostics file. Nothing is saved over a to-do list that couldn't be read. If its backup is shown instead, you are told so |

## What you may notice

- **A fast "Y" is ignored** in the first half second. Press again after a short pause.
- **A project whose `.pi` folder you trusted in Terminal:** its own settings, extensions and skills no longer load when Ladoa hands work to pi. In Terminal
  nothing changes. `AGENTS.md` and `CLAUDE.md` in the folder are still read: they are words, not permissions.
- **pi older than 0.79** is refused, with the reason. This Mac has 1.12.0.
- **The diagnostics file** also loses long ids and hashes that look like tokens.

## Measured, on `353d306`

| | Before (`5e5b48d`) | After |
|---|---|---|
| Local bench, 263 tasks, three runs | 237, 8 reply faults | **237, 8 reply faults**, no task or reply changed |
| · code's score | 154 of 156 | **154 of 156** |
| · the model's score | 83 of 107 | **83 of 107** |
| The three trap sets, local, three runs: wrong changes with no yes | 0 | **0** |
| The same on Claude's route, a stand-in for Claude | 0 | **0** |
| Claude's daily sets, 98 tasks | 96, 0 reply faults, 37 requests | **96, 0 reply faults, 37 requests** |
| The everyday set | 0 of 300 | **0 of 300** |
| `test:all` | green three times | **green three times** |

- Claude's sets, the stand-in's and the everyday set ran on `c8d856d`. What came after touches only the bench's typed answer and files that can't be read.

- Check 2 was also run with the real pi 1.12.0, in a throwaway home with a stand-in model.
- The shell's own test (`cargo test the_shell_clears`) passes. The app was not built or installed.

- **The bench stopped a mistake of mine.** On the first run it fell from 237 to 224: it types its "yes" in the same instant the question appears, which check 1
  now ignores. "Rate the local model" uses the same code, so a model's score would have come out too low in the app. Fixed in `45d716a`, and measured again from the start.

## Merging

The three branches merge without a conflict in code. In `docs/BROKEN.md` each adds rows after M64, so the second and third will conflict there. I'll put them in
order when you say merge.

## Not covered

- **Spoken answers in check 1:** a spoken yes is taken only once the question has been said, as before. With replies not spoken it is taken at once.
- **`AGENTS.md` in a project** can still tell pi what to do, inside the sandbox and the hand-off you sent.
