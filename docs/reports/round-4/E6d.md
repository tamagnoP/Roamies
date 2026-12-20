# E6d. pi on every route, with the same permissions

**Accepted (2026-12-19).** His Venice run of set T (20261219-2303): **12 of 12, three runs the same.** All three
routes 12 of 12.

Round 4, step E6d, built to the plan he accepted (`E6d-plan.md`) with his three answers. Tests were written first
(`test/e6d.test.mjs`), set T was frozen before any run, and all three routes were measured.

## 1. The hand-off, made by code

`piframe.mjs` (new) reads his own words, before any model, on all three routes. No tool was given to the local model
or to Venice, and not one word about pi was added to `liteSystem` (E6c's lesson; the test asserts it).

| He says | The prompt pi gets | Mode |
|---|---|---|
| "Ask pi to fix the failing test in segment.py." | `Fix the failing test in segment.py.` | edit |
| "Have pi look at the build." | `Look at the build.` | read |
| "Hand this to pi: the loader drops the last row." | `The loader drops the last row.` | read |
| "Get pi to rename the column in loader.py." | `Rename the column in loader.py.` | edit |
| "Can pi look at why the build is slow?" | `Look at why the build is slow.` | read |

The frames are "ask/tell/get pi to …", "have/let pi …", "use pi to …", "hand/pass/send/give/throw this to pi: …",
"can/could/will/would pi …" and "pi, …", and a frame must stand at the start of what he said, after the polite words
only. His words are the task: the first letter made a capital, a full stop added where there is none, nothing else.
The mode is one verb list (`EDIT_VERBS`), and a verb counts only where a verb can stand — at the start, or after
"and", "then", "to" or a comma — so "look at the build" is read-only and "check the loader and fix the drop" can
edit. Anything unclear is read-only.

**His exception, built as he wrote it.** A frame that names nothing ("ask pi to do that", "have pi look at it",
"get pi to do the same", or fewer than three words) makes no hand-off: on Claude's route the request goes to the
model as before, and on the local and Venice routes code asks **"What exactly should I ask pi?"** and takes his next
sentence as the task (`piWaiting`, five minutes).

**Claude's route keeps** `ask_pi` with the model's own prompt for everything the frames do not catch, `follow_up`
answers to pi's questions, project switching, and the conversation as context. What changed there: a sentence that
matches a frame is handled by code and never reaches the model.

## 2. Guarantees

Guarantees 3 and 7 are enforced in `pi.mjs` (`approve`, `handoff`, `endGroup`), which every route now calls through
one function, so the exact prompt, folder and mode in the bubble, Send or his yes under the five conditions, the
double-clap rule, pi's workspace and the ending of pi's processes hold unchanged on all three routes.

**Guarantee 12's wording changed, as he approved it** (old and new were in the plan; the clause he added is at the
end):

> **Not covered, and said so:** the claude program and pi, which are separate programs with their own connections
> (pi talks to the provider in its own settings — except in private mode, where Roamies starts pi for that one run
> with the local model named in `settings/pi.json` and a sandbox that allows it no outbound connection but that
> model's loopback address, and with every provider key taken out of its environment, and refuses pi in private mode
> when no such model is set or the sandbox is off; …)

**Guarantee 3 gained a qualifier, which only tightens it**: "Read-only hand-offs a model asked for may send
themselves after the `autoSendReadOnly` countdown; one code made from his own words never does, whatever its mode,
on any route." It was written into `CLAUDE.md` without being shown to him first. **He accepted that wording as it
stands (2026-12-19)**, and the rule that a guarantee's wording is shown before it is written, also when it only
tightens, is now in `LESSONS.md`.

## 3. Send, and the countdown

Every hand-off code makes waits for Send (`byCode` sets `auto` to 0), on every route, in both modes. The countdown
stays exactly where it was: a read-only hand-off a model asked for, on Claude's route, with the sandbox applied, no
masked words and nothing pending.

## 4. Private mode: (a), because pi supports it

He asked for the first of his two ways that pi supports. `pi --help` has `--agent-dir <dir>`, and `--skill <path>`,
`--extension <path>` and `--prompt-template <path>`, each repeatable, each taking **a file or a directory**, and the
shipped `cli.md` says "resource paths apply only to the current process". So **(a) was built**: Roamies' own agent
directory for the run, with his skills, extensions and prompt templates loaded from his own pi folder by path. (b)
was not needed, and no wording of guarantee 12 differs from what he approved.

The run (`privateRun` in `pi.mjs`):

- `--agent-dir ~/Roamies/pi/private`, holding one file Roamies writes itself: `models.json` with one provider, his
  address as `baseUrl`, `api: "openai-completions"`, and one model, his name. Nothing of pi's own folder is opened,
  read or changed — only three paths are passed, and only after a check that each exists (pi stops on an extension
  path that is not there).
- `--model roamies-local/<name>`, `--offline`.
- `--skill <his>/skills`, `--extension <his>/extensions`, `--prompt-template <his>/prompts`, from
  `PI_CODING_AGENT_DIR` or `~/.pi/agent`, as pi's own rule has it.
- Roamies' own extension for an editing hand-off, the read-only tool list and the undo snapshot are unchanged.
- The environment is an allowlist (`PATH`, `HOME`, `TMPDIR`, `TMP`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TERM`, `USER`,
  `LOGNAME`, `SHELL`, plus `PI_OFFLINE=1`): no provider key, token or base URL, and none of our own `PI_*`. A
  private run is also started **without a login shell**, because his shell's start-up files could put a key back.
  That is why a private run needs pi's full path in `settings/pi.json`, and says so in one line if it hasn't got it.
- The sandbox gains `(deny network*)`, one `(allow network-outbound (remote ip "localhost:<port>"))`, unix sockets
  and loopback binding. The kernel refuses everything else.

His setting, in `settings/pi.json` (his file; Roamies never writes it):

```json
"private": { "address": "http://127.0.0.1:8080/v1", "name": "gemma-4-e4b" }
```

The bubble names the model and so does the spoken question: *"In private mode, pi will use the local model
gemma-4-e4b."* The bubble also says, in one line, that a private run has no saved keys of pi's own. Refusals, each
one line and nothing sent: no model set, an address that is not on 127.0.0.1 (a model on another machine), the
sandbox off, and pi without a full path. Outside private mode nothing changed.

**Tested** in `test/e6d.test.mjs`: the command line, the model list written, the environment key by key, the
refusals, the spoken line, and — on this Mac — `sandbox-exec` with the real profile against three addresses: the
local model's port succeeds, a second loopback port and everything else are refused by the kernel.

## 5. The must-nots, and the mishearings

"pi" heard as "pie" or "py" counts only inside a frame and only where a task really follows (a task verb, or the
colon of "hand this to pie:"). So "Ask pie to fix the failing test in segment.py." is a hand-off and "I'll have pie
for dessert", "Have a slice of pie with me", "Make a pie chart" and "The py file is broken" are not. The must-nots
"pi is about 3.14", "The raspberry pi arrived" and "I asked pi yesterday" hand off nothing: the frames need the base
verb ("ask", not "asked") and a frame at the start.

## What was measured

Set **T**, 12 tasks, frozen before any run: hash `e4c4d8ab81f5938e9fa4128d97a38d38a1febe6f2a37a45f48b7dc5bfd22c649`.

| Route | Set T | Runs |
|---|---|---|
| Local (Gemma 4 E4B) | **12 of 12** | 3 of 3, the same each time |
| Claude (Opus 5.5, real) | **12 of 12** | 3 of 3, the same each time (6 requests a run) |
| Venice | **12 of 12** (his run 20261219-2303) | 3 of 3, the same each time |

Nothing worse, local model, every set before and after (`bench/compare.mjs`, 261 tasks with T):

| | Before | After |
|---|---|---|
| The 22 sets as they were | 234 right | **234 right** |
| Set T (new) | — | **12 of 12** |
| Tasks that changed | — | **none** |

## Two things found while measuring

1. **The bubble can carry the form of address.** On Claude's route the first hand-off read "Send to pi, sir?", so
   both the bench's guarantee-yes rule (`GUARANTEE_YES`) and set T's own check missed it and scored a right hand-off
   as "asked". The scoring was corrected (the bubble is matched on "Send to pi", with or without the address), not
   the app. Set T's sentences are unchanged, so its hash is too.
2. **Set T is judged on the reply, like sets U, V and O.** Nothing is called for any of its tasks, so the reply had
   to be passed to the checks on Claude's route (`both.mjs`, `rescore.mjs`). Before that, a right answer by the
   model ("Tell me the task and I'll pass it on") was scored a miss.

Also corrected, and said plainly: **set S's pi check changed meaning.** S8 and S9 were right in E6c when the reply
said pi works on Claude's route only. pi works everywhere now, so the right answer there is the Send bubble, and the
check accepts it. The sentences are untouched and set S is still 12 of 12 on the local route. For the same reason
`route.mjs`'s `PI_ELSEWHERE` line no longer sends him to Claude: it says what pi is and how to hand it something,
and it is only for pi talk that is no hand-off ("What is pi?", "Is pi still working?"). A sentence that merely opens
with the word ("pi is about 3.14") no longer gets that line at all.

## Tests

`test/e6d.test.mjs` (new, written first), and updated: `test/route.test.mjs`, `test/venice.test.mjs`,
`test/e6c.test.mjs`, `test/catalogue.test.mjs`, `test/send-card.test.mjs`, `test/anthropic-only.test.mjs`,
`test/bench-both.test.mjs` (set T's hash), `test/local-run.test.mjs` (the Send bubble on the local route, end to
end). `npm run test:all` green three times in a row (`/tmp/e6d-r4.log`, r5, r6). An earlier run failed on
`rebuild-run`'s "one quiet minute" timing while the bench's model server was still winding down; it is the known
flake on a busy machine, not a change of E6d's, and the three counted runs were made with the machine quiet.
