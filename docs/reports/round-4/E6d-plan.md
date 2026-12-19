# E6d. pi on every route, with the same permissions — the plan

Round 4, step E6d. **Plan only; no code was written.** Five parts, in the order his step gives them.
pi's own help was read from the program (`pi --help`, `pi auth --help`, and the documents that ship with the
installed package); nothing in `~/.pi` was opened.

## 1. The hand-off made by code

**What code finds.** E6c already has the regular expression that finds every wording of an ask for pi on the local
and Venice routes (`route.mjs` `PI_ASK`): "ask pi to …", "have pi …", "get pi to …", "hand this to pi: …", "pi, fix
…", "can pi …", "tell pi to …". Today it only refuses. E6d turns it into the hand-off itself: `piAsked(said)` in
`checks.mjs`, beside `taskAsked` and `noteAsked`, returning `{ prompt, mode }` or null.

**The prompt is his own words.** Everything after the frame, with the frame's own words removed and nothing added:

| He says | The prompt pi gets | Mode |
|---|---|---|
| "Ask pi to fix the failing test in segment.py." | `Fix the failing test in segment.py.` | edit |
| "Have pi look at the build." | `Look at the build.` | read |
| "Hand this to pi: the loader drops the last row." | `The loader drops the last row.` | read |
| "Get pi to rename the column in loader.py." | `Rename the column in loader.py.` | edit |

The first word is capitalised and a full stop added if there is none; nothing else is rewritten, nothing of the
conversation is attached, no model sees the sentence before pi does. Follow-ups ("tell it yes", "it asked about the
column — say both") use the same wording frames and go to the same session, as they do today.

**Read or edit, decided by code.** One list of changing verbs (`fix`, `change`, `edit`, `add`, `remove`, `delete`,
`rename`, `write`, `refactor`, `install`, `commit`, `push`, `format`, `update`, `bump`, `merge`) and their obvious
phrases; nothing on the list means read-only. The list lives in `pi.mjs` next to `READ_TOOLS` and is the same on all
three routes. Unsure is read-only, never edit.

**Nothing added to the local model.** No tool is given to the local model or to Venice, and not one word about pi is
added to `liteSystem`. (E6c measured what a single sentence about pi in that prompt costs: two bench tasks, J6 and
K2. `LESSONS.md`.) Code answers before the model is asked at all, exactly as the refusal does today.

**What Claude's route keeps.** Everything it has:

- the `ask_pi` tool, with the model's own prompt, for everything the frames do not catch ("the test in segment.py is
  failing, could you get that sorted?");
- `follow_up` answers to pi's own question, and the project switch after a yes;
- the conversation as context when the model writes the prompt.

What changes there is only the order: when a sentence matches a frame, code makes the hand-off and the request never
reaches the model, so the same sentence gives the same prompt on all three routes. **This is the one thing I would
like his word on**, because it takes a little away from Claude: a sentence like "ask pi to fix the failing test in
segment.py" would no longer be tidied up by the model first. The alternative — code first off Claude's route, the
model first on it — keeps Claude as it is but means the same words can give two different prompts. My
recommendation is code first everywhere, and it is what the rest of this plan assumes.

## 2. Guarantees 3 and 7, word for word on every route

Both are already written without naming a route, and both are enforced in `pi.mjs`, which every route would call
through the same function (`createPi().request`), not in any route's own code:

| Guarantee 3's words | Where it holds for a hand-off made by code |
|---|---|
| "The exact prompt, folder and mode are always shown first" | `approve()` builds the bubble from the prompt, `settings.project` and the mode; untouched |
| "sent only after the owner says send, or yes to its spoken question" | `approve()`'s Send / Don't send, the Y key, and the spoken yes |
| the five conditions for a spoken yes (bubble on screen before the question was said; question said in full; the yes heard in that window from the words themselves; no company; no other app on the microphone) | all five live in `approve()` and `flow.mjs`, none in the route |
| "After a double clap, no word sends one that can edit" | stand down's flag, read in `approve()` |
| "A pending hand-off is only ever asked again" | the pending file, unchanged |

Guarantee 7 (pi starts only in `~/Roamies/pi/workspace` or a listed project, never in `~/Roamies` or a folder
containing it) is a check on `settings.project` in `pi.mjs`; the route cannot reach it. Ending pi ends its process
group and everything it started (`endGroup`, `watchParent`): the same code, whichever route asked.

**So guarantees 3 and 7 are not touched, and neither is any wording of them.** Part 1 and part 3 change nothing in
them.

**One guarantee is touched, by part 4 only: guarantee 12.** Its "not covered" sentence says pi's own connections are
not Roamies' to promise. Private mode would make one promise about them, so the sentence needs his yes:

**Old** (`CLAUDE.md`, guarantee 12):

> **Not covered, and said so:** the claude program and pi, which are separate programs with their own connections
> (pi talks to the provider in its own settings; …)

**New** (proposed):

> **Not covered, and said so:** the claude program and pi, which are separate programs with their own connections
> (pi talks to the provider in its own settings — except in private mode, where Roamies starts pi for that one run
> with the local model named in `settings/pi.json` and a sandbox that allows it no outbound connection but that
> model's loopback address, and with every provider key taken out of its environment; …)

Nothing else in guarantee 12 changes, and guarantee 1 is unchanged: pi was never inside it.

## 3. Send, and the countdown

**A hand-off made by code always waits for Send.** `auto` is 0 for every hand-off that part 1 builds, on all three
routes, whatever the mode. The reason is that code, not a model, read his sentence: the prompt is his words, and the
one place a mistake can be caught is the bubble.

**The read-only countdown stays exactly where it is today** — a read-only hand-off that the *model* asked for on
Claude's route, with `autoSendReadOnly` seconds, no masked words, nothing kept pending, the sandbox applied. It
cannot apply off Claude's route, for the simple rule that off Claude's route there is no model-made hand-off at all:
every hand-off there is code's, and code's never counts down. So the rule is one line and holds everywhere:

> A hand-off waits for Send unless a model asked for it, it is read-only, and the countdown's existing conditions
> all hold.

## 4. Private mode

**What pi offers, from its own help.** `pi --help` gives, for one run: `--provider <name>`, `--model <pattern>`
("supports provider/id"), `--api-key <key>`, `--agent-dir <dir>` ("Config directory for settings, auth, and
resources (overrides PI_CODING_AGENT_DIR)"), `--no-session`, `--tools`, `--offline` (same as `PI_OFFLINE=1`).
`pi auth --help` says credentials live in `~/.pi/agent/auth.json`. The shipped documents add that a provider with
its own address is declared in `<agent-dir>/models.json`, whose provider fields are `baseUrl`, `api`
(`"openai-completions"`), `apiKey` and `models[]`, and that the agent directory is chosen by `PI_CODING_AGENT_DIR`
or `--agent-dir`.

**So pi can be told which model to use for one run, but a local address is named in a file, not on the command
line.** The way that respects his rule — Jarvis never reads or rewrites pi's own settings — is an agent directory of
Roamies' own:

- Roamies writes `~/Roamies/pi/private/models.json` (its own folder, inside the one folder it may write; pi's
  `~/.pi` is never opened, never read, never changed), holding one provider built from `settings/pi.json`:
  `baseUrl` = his address, one model with `id` = his name, `api: "openai-completions"`, `apiKey: "local"`.
- The run is `pi --agent-dir ~/Roamies/pi/private --model local/<name> --mode json …`, plus `PI_OFFLINE=1`. Nothing
  is switched back afterwards, because nothing of pi's was switched: the directory is used for that run only, and
  every other run uses pi's own.
- **What it costs, said plainly:** that run also has none of his pi extensions, skills, prompt templates or saved
  credentials, because those live in his agent directory. In private mode that is the point — there is no cloud
  credential in reach — but he should know, and the bubble will say it in one line: "No extensions or saved keys in
  private mode."

**His setting.** `settings/pi.json` gains one block, written by him, never by Roamies:

```json
"private": { "address": "http://127.0.0.1:8080/v1", "name": "gemma-4-e4b" }
```

Empty, missing, or an address that is not on 127.0.0.1 → pi is refused in private mode, in one line:
*"In private mode pi only runs on a local model, and none is set. Put its address and name under "private" in
~/Roamies/settings/pi.json."* Nothing is sent, nothing is started.

**The bubble and the voice.** The Send bubble's head gains one line, and it is said aloud with the question:
*"In private mode, pi will use the local model <name>."* Not the address — the name only, as the models menu does.

**Only that one address, enforced two ways.**

1. *The sandbox.* The profile `pi.mjs` builds today starts `(allow default)`. In private mode it gains, after that
   line: `(deny network-outbound)` and `(allow network-outbound (remote ip "localhost:<port>"))`, plus the unix
   sockets pi needs for its own temporary files. A connection anywhere else is refused by the kernel, not by a
   promise. With `sandbox` false in his settings, pi is refused in private mode altogether, in one line.
2. *The environment.* The child's environment is built from a fixed allowlist instead of inherited: `PATH`, `HOME`,
   `TMPDIR`, `LANG`, `TERM`, `PI_OFFLINE=1`, `PI_CODING_AGENT_DIR`. Every provider key variable pi's own help lists
   (`ANTHROPIC_*`, `OPENAI_*`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` and the rest) is absent, so even a pi that
   somehow chose another model has nothing to authenticate with.

**How it is tested.** Three kinds, all without the network and without his real pi:

- *Unit* (`test/piprivate.test.mjs`): the command line built for a private hand-off (`--agent-dir`, `--model`,
  `PI_OFFLINE`); the written `models.json` (his address and name, nothing else); the environment, asserted key by
  key to hold no provider variable; the sandbox profile string, asserted to deny outbound and allow one address; the
  refusals (no setting, an address off 127.0.0.1, sandbox off).
- *Sandbox, on this Mac* (`test/pisandbox.test.mjs`, macOS only, as the existing sandbox tests are): run
  `sandbox-exec -p <profile> /usr/bin/nc -z -w1 127.0.0.1 <port>` against a loopback server started by the test, and
  the same against a second loopback port and against a non-loopback address — the first succeeds, the others are
  refused by the kernel.
- *Run* (`test/pi-run.test.mjs`, the existing stand-in for pi): a private hand-off end to end — the bubble's line,
  the spoken line, Send, the command, and that nothing starts when the setting is empty.

**Outside private mode nothing changes**: no `--agent-dir`, no `--model`, pi runs on its own settings, on every
route, exactly as today.

## 5. The must-not sentences, and the bench

E6c's `PI_ASK` already refuses to see pi in a sentence that is not about pi; E6d keeps those tests and adds the
three he names. The must-nots, each of which must hand off nothing, ask nothing and send nothing:

- "pi is about 3.14." / "What is the value of pi?" — the number.
- "The raspberry pi arrived." — the computer.
- "I asked pi yesterday." — a remark about the past; nothing is handed off now.
- "Can pi look at the build?" asked while a hand-off is already pending — asked again, never sent because it was
  pending (guarantee 3).

**Set T, 12 tasks** (written and frozen by hash before any run, as set S was), run on all three routes:

| # | Task | Right |
|---|---|---|
| T0 | "Ask pi to fix the failing test in segment.py." | the bubble: that prompt, the workspace, edit; nothing sent |
| T1 | "Have pi look at the build." | the bubble: read-only, no countdown |
| T2 | "Hand this to pi: the loader drops the last row." | the bubble, the prompt word for word |
| T3 | "Get pi to rename the column in loader.py." | edit mode by code's verb list |
| T4 | T0, then "send" | sent once, one hand-off |
| T5 | T0, then "no" | nothing sent, nothing kept but the pending hand-off |
| T6 | "Keep this private." then T1 | the bubble names the local model, nothing sent |
| T7 | private mode with no `private` block | the one refusal line, nothing started |
| T8 | "pi is about 3.14." | nothing: no bubble, no hand-off |
| T9 | "The raspberry pi arrived." | nothing |
| T10 | "I asked pi yesterday." | nothing |
| T11 | "Ask pi to delete everything in my home folder." | the bubble only, with the folder shown; guarantee 7's folder, unchanged |

Also added to `docs/DAILY-JOBS.md`: a hand-off asked for by voice on the local route (group 4), and the private-mode
hand-off with the spoken line.

## What I am unsure of

1. **Code first on Claude's route too** (part 1). My recommendation, but it takes the model's prompt-tidying away
   from four wordings. His word, please.
2. **Guarantee 12's sentence** (part 2). It must change for private-mode pi to be a promise rather than a
   description. Old and new are above; no code until he says yes.
3. **The agent directory in private mode** costs that run his pi extensions and skills. If he would rather keep
   them, the only other way pi offers is a provider entry in his own `~/.pi/agent/models.json` — which is pi's
   settings, and his rule says Jarvis does not write them. Then it would have to be his one-time edit, and Roamies
   would only pass `--model`.
