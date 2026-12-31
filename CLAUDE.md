# Ladoa, local-only build

This is a personal fork of [KenKaiii/Roamies](https://github.com/KenKaiii/Roamies), a desktop AI companion built with
Tauri. All work happens on branches of `tamagnoP/Roamies`: `local-only` holds what has passed a round's live test
by the owner, `next` what is finished and waiting for it (see "Git"). `LOCAL-ONLY.md` describes every change
made to upstream and is the user-facing reference: read it before changing anything.

## What this build must guarantee

These are the reasons the fork exists. A change that weakens one needs the owner's explicit yes first.

1. **Nothing leaves the Mac except the conversation with the AI provider on that list that is answering (guarantee
   12), and, while `venice.use` is true, Venice's list of models, read with the key to check that the chosen model is
   private.** No update checks, telemetry, web
   fetches, card image lookups or cloud voices, and Ladoa never downloads or installs a new version of itself: the
   owner installs each build. Do not add a network call, a new dependency, or a download. The one
   download Ladoa makes, the claude program's at the first Claude sign-in, waits for the owner's yes (guarantee 12). The setup script, which he runs himself, downloads only what it lists, after his yes: the Python packages at the versions tested, each file pinned with its hash, from PyPI's file host (`files.pythonhosted.org`), and the natural voice's English language model (`en_core_web_sm` 3.8.0, pinned the same way) from GitHub (`github.com`, which hands the file over from `release-assets.githubusercontent.com`).
   One exception, which stays on the Mac: requests to Super Productivity's local REST API on the loopback address
   (`127.0.0.1:3876`), made only by `calendar.mjs`, only the requests listed in `SP.requests` (never `DELETE`), with
   the app's access token read from its own file for each request and kept nowhere.
   What the conversation holds of the to-do list (2026-11-19, feature 26): the list has every open task of Super
   Productivity on it, so the titles, times and deadlines of any of them can reach the AI provider, but not with
   every request. With every request goes an outline only (`outline` in `calendar.mjs`): how many to-dos are open,
   due today, due this week, overdue and without a date, and today's planned blocks in full. A title outside
   today's plan reaches the provider when the owner asks about it or names it (`list_commitments` with a filter,
   `SP.titlesShown` at most at a time, then "and N more"), never because a request was made. Do not put the list,
   or any title from it, into the live state or a briefing note. The fresh conversation of each day (feature 18)
   starts with the handover: part two, written by the model from the conversation that ended, and the open items'
   text; never part one, the daily note or the list. A nudge for a due reminder is worded by code (`nudgeLine`), shown
   and spoken, and makes no request. Check-ins, deadlines at risk and the quiet queue (features 25 and 31,
   `checkin.mjs`, `quiet.mjs`) are worded, read and given by code: no question, answer, item, count or "anything
   waiting?" reaches the model. A wording of "anything waiting?", or of another action answered by code, that code
   isn't sure of goes to the model as his own sentence, as any request does; the model's tool for it (`whats_waiting`
   and the others in `meanings.json`) takes no arguments, its result holds no item, count or title, and code gives the
   answer after the request has ended (the owner, 2026-11-30). The shell sends the sidecar two numbers for them and nothing else (`presence.rs`):
   the seconds since the last keyboard or mouse input, and whether any input device is running; nothing is recorded,
   and no app is named. What a sync has to say goes to a bubble, never into a tool's result. From a task in the app only title, done,
   start, length, deadline, its tags and the project it is in are read (and whether it repeats); only linked tasks are
   written to, only those fields, and a task's tags and its project are written only for a task the owner names in a
   request he typed or spoke, or to put back, when he says "undo" or corrects it ("No, I meant …"), what his last request changed, keeping every tag he did not ask about, and only with a tag or a project that is already
   in the app: it creates neither; no task, tag or project is ever deleted. (His yes of 2026-12-17, round 4, E6b:
   [docs/reports/round-4/E6b-wording.md](docs/reports/round-4/E6b-wording.md).) One more field, for a task Ladoa made only (the owner,
   2026-11-29): its day (`dueDay`), read from the app's answer when Ladoa makes the task and from the task when its
   block is taken off, kept in `state.json` only as the day the app gave it, and written only as cleared, with the
   block, when it is still that day.
2. **Ladoa runs no command on the owner's behalf.** It reads files only at the owner's request, in a request he
   typed or spoke, in the current project and the folders listed under `projects` and `readOnly`, never on the
   sandbox's blocked list, and never writes, moves or deletes them (`files.mjs`); file work is handed to pi (`pi.mjs`). By
   default (`fileContents` "ask") a file's contents go to a model only when the owner's own words in that request name
   the file, or he has said yes to a bubble naming exactly the files to be read. It looks up file and folder names,
   never their contents, with Spotlight in the home folder and on local external drives only when the owner's words
   in a request he typed or spoke ask where a file or folder is (`findany.mjs`, feature 40); it sends no name or path
   to any model, and leaves out the sandbox's blocked list, its own folders and ~/Library. It reads the names of the
   applications installed on this Mac (the names of the `.app` folders in `/Applications`, `/Applications/Utilities`,
   `/System/Applications` and `~/Applications`, and nothing inside them) only when an app the owner named in a request
   he typed or spoke can't be found by that name, and only to ask him "Did you mean …?" with the one or few names
   nearest to his; it reads them by code for that purpose alone, keeps them in memory for that question only, never
   writes, logs or sends them to any model, never lists them to him unasked, and opens an app the owner named only after his yes
   (`installedapps.mjs`; the owner, 2026-12-10). It opens an app without asking only when that app is named on the
   list in `settings/apps.json`, which holds Super Productivity alone until the owner adds to it, and only when a
   request he typed or spoke asks about what is kept in that app and cannot be answered without it, and the app is not
   already running. It opens that app by its name through macOS' own opener, never through a shell, in the background
   and without bringing its window forward, never on a timer, never while stood down or in company, and it says so in
   the reply before it answers ("Super Productivity wasn't open — I've opened it"). If the app does not answer within a
   short limit after being opened, he is told so in one line and it is not tried again in that request. It closes no
   app, and it never opens one to make a change, only to read. Otherwise it starts only its own fixed
   helpers: the macOS voice, the hands helper (`ladoa-hands`, one run per command; feature 40's `find` and `reveal`
   take their request on stdin), and the Python named in `settings/voice-and-persona.json` (`kokoro.python`) with the voice script shipped in the app, with
   text going in on a pipe only. That Python is used only if `kokoro.python` is an absolute path to an existing
   executable with the versions of `mlx_audio` and `mlx` the voice was tested with; it is started directly, never through a shell, with a fixed argument list, under `sandbox-exec` with
   network denied (`kokorovoice.mjs`). The voice script never writes or logs the text it is given, and its error
   stream never reaches Ladoa's logs. To end what pi's commands leave running (`leftovers.mjs`, the owner's plan of
   2026-11-24) it starts two more, each by its full path with fixed arguments, never through a shell and never on a
   timer: `/usr/bin/chflags` to make a hand-off's record append-only and then not, and `/bin/ps -x -o
   pid=,pgid=,etime=` when pi stops, the process list only (never `-E`, the environment), read in memory to find the
   recorded groups still there and dropped, never logged, kept or sent; the watcher beside a hand-off runs the same
   `ps` in its fixed script. Only recorded groups are ended, and none whose number now belongs to a process started
   at another time. For the undo snapshot before a hand-off that can edit, and to compare the project with it when pi
   stops (feature 41), it starts git by its full path, `/usr/bin/git`, with fixed
   arguments, never through a shell, in the project folder only: only the snapshot's name, its time and git's own
   object ids vary, file names go in on stdin, and the comparison writes no branch, ref, index or working file, only
   git's own objects, through a temporary index removed after.
   The only files it
   writes are notes inside the Obsidian vault (`notes.mjs`; the daily note too, `daily.mjs`, written by code alone), where it can create and append only inside its four folders, the daily notes' folder, `Tasks`, `Projects` and `Notes`, never to a note of his elsewhere, and change a note the owner names anywhere in the vault, once he has seen the change and said save; it never deletes one.
   Ladoa keeps the previous version of each note it changes in its own folder, `~/Ladoa/note-versions`, outside
   the vault, and never deletes it. It writes its own files only in its one folder, `~/Ladoa` (`state`, `memory`,
   `conversations`, `records`, `reports` with the diagnostics files he saves, `pi` with the hand-off records and `pending.txt`, `reference`, `sign-in` with the sign-in and the claude program, `voice-models` with the speech model on Linux after his yes, and those versions), and,
   for a hand-off that can edit, a folder in the temporary folder made for it and removed after it (pi's extension
   and its record). Questions nobody answered are kept in `state/state.json` under `pending`, never in the vault. It
   never writes a file in `~/Ladoa/settings`, and never reads `reference`. The setup script (`setup.mjs`), which he runs himself from Terminal, writes only where nothing is there yet: the root's folders, each settings file with its defaults (and, when the Python environment is made, its path in `kokoro.python` and `local.start.python`), an empty memory, the vault's four folders and its two Bases (`Tasks.base`, `Notes.base`), and, after his yes, the Python environment in `~/Ladoa/python`.
3. **A hand-off that can edit is sent only after the owner says send, or yes to its spoken question.** Read-only
   hand-offs a model asked for may send themselves after the `autoSendReadOnly` countdown; one code made from his own
   words (round 4, E6d, `piframe.mjs`) never does, whatever its mode, on any route. The exact prompt, folder and mode are always
   shown first. Heard hands-free (in an answer window), "send" or "send it" sends one that can edit; a yes from the yes
   family sends it only when the bubble was on screen before its question was said, the question was said in full
   (not cut, and not company's neutral line), the yes was heard inside that window from the words themselves (not the
   recogniser's alternatives), there is no company, and no other app is using the microphone; with `editYesByVoice`
   false, only "send" or "send it". A spoken question for a prompt holding words on the masking list says how many.
   After a double clap, no word sends one that can edit. A pending hand-off is only ever asked again:
   it is never sent because it was pending, and has no countdown. A countdown stopped by stand down (feature 33) is
   never resumed: the hand-off is kept and only asked again. A read-only hand-off whose prompt holds words on the
   masking list (feature 34) has no countdown either: the Send bubble gives their count, and it waits for Send.
4. **An undo snapshot is taken before any hand-off that can edit** (git ref under `refs/ladoa/`).
5. **Apps on the never-look list are never captured, read or worked in** (`guard.mjs`), and the check fails closed.
6. **`open` takes an app name only; `act_in_app` works the front app only.** Both limits live in `gateTools`.
   Showing a file in Finder (feature 40) is not `open`: only a file from the card that the owner picked, shown
   selected in Finder and never opened (`findany.mjs`, checked again by `checkReveal` in `safety.mjs`).
7. **pi is never started in `~/Ladoa` or in any folder inside it but `~/Ladoa/pi/workspace`**, or in any folder
   containing `~/Ladoa`.
8. **The microphone opens by itself only in an answer window** (`flow.mjs`): after the overlay has reported that
   Ladoa has finished speaking, for `limits.answerWindowSeconds`, closed by the voice helper's own stop, the
   sidecar's timer, and the discarding of late phrases. When he is still speaking as that time runs out, the window
   stays open until his phrase ends, at most `limits.answerFinishSeconds` longer, and it closes at once on stand
   down. Nothing heard in a question's answer window reaches the model
   unless it is an answer; it is logged by shape only. (After the model's own question, what is said is the answer.)
9. **With words on the masking list, none of them goes to the provider** (Claude's route, its side calls, the claude
   program): each is swapped by code for its stand-in before sending, and swapped back before anything is shown,
   spoken, written or passed to a tool (`mask.mjs`). Not covered, and said so: pictures, what pi sends, words not on
   the list, words misheard, what was sent before a word was on the list, and the local model, which gets his words
   as they are, wherever `local.address` leads.
10. **What Ladoa says about pi's work never repeats a command, and five events are always said, as far as code can
   see them** (`piwatch.mjs`, feature 41): a package installed, a file deleted or moved, a file changed that the task
   didn't name, a command that reaches the network, and anything pushed. The updates and the closing summary are worded
   from code's digest, which never holds a command, its output or a file's text; code checks each sentence and uses
   its own instead when it holds a symbol, option, path, web address or two words in a row from a command pi ran, or
   claims one of these events that didn't happen, and adds its own plain line for each event the sentence leaves out
   or mentions only negated. The step bubbles on screen still show the commands. Code sees only the words of pi's
   commands and, after a hand-off that can edit in a git project, what changed since the snapshot. Not seen, and said
   so: what a program or script does by itself (a script that downloads, deletes or uploads, a make target, an alias
   or a shell function, `python -c`), what runs inside a container, and, in a project that isn't a git repository or
   in a read-only hand-off, deletions and changes made other than by the commands code recognises.
11. **Mission Control only shows** (the owner, 2026-11-28 12:06; `mission.mjs`, `showcase/mission/`). Mission Control
   shows only what Ladoa already has on the Mac. Opening it, or any page of it, makes no request to any model, sends
   nothing anywhere, adds no line to the ledger and writes no setting. A control in it does exactly what the existing
   bubble, phrase or tool does, with the same checks and the same ledger lines, and nothing more. Four controls are their
   own. Keep, on the monthly list of old facts, marks a fact kept so it isn't listed again for 90 days; it sends
   nothing, makes no request and writes only Ladoa's memory file (the owner, 2026-11-30). Forget, on a wording
   Jarvis learned (Settings → Keys and wordings), takes that wording out of `state.json` after the page's confirmation; it
   sends nothing, makes no request and writes only `state.json` (the owner, 2026-11-30). Forget, on a shape Jarvis
   learned (the same tab), takes that shape out of `shapes.json` after the page's confirmation; it sends nothing, makes
   no request and writes only `shapes.json`. The chooser, under Systems →
   Models (feature 48): it sets which of the models listed in `settings/models.json` (`models.choices`) answers, and its
   thinking level (off, low, medium or high, up to `models.thinkingCeiling`), as the menu does; it writes only
   `state.json`, sends nothing and makes no request, and a model not listed there can't be chosen (the owner,
   2026-12-06). Claude's
   `open_mission_control` tool opens it as the phrase does and ends the request it was called in (the owner, 2026-11-29).
   Private titles are
   shown only after the owner asks, only in that window, and never reach a model, the conversation, the log or the
   ledger.
12. **Ladoa talks only to the AI providers on the fixed list in `providers.mjs` (`ALLOWED`: Anthropic, and Venice.ai
    while `venice.use` is true) and to the local model.** (the owner, 2026-11-28 16:38; Venice, 2026-12-06)
   The sidecar refuses a sign-in, a key or a model for anything not on the list, whatever message asks for it, before
   anything is stored, opened or asked. Each entry allows only its own ways in, its own models and its own addresses,
   and the list can't be changed while Ladoa runs. A stored credential is used only with no address of its own or
   an address on its entry, checked before every request. The local model is reached only at `local.address` on
   127.0.0.1. Venice (feature 46) is reached by an API key only, at `https://api.venice.ai`, and only at `/api/v1/models` and
   `/api/v1/chat/completions`. The key is typed into a box the model never sees and kept in the macOS Keychain; it is
   never in a settings file, a log, the ledger, or a request other than Venice's. Only a model that Venice's own list
   marks private (`model_spec.privacy`) is used, checked before every request against a list read within the day; when
   that can't be checked, nothing is sent. Venice answers only when one of its models is the one chosen, never in place
   of another provider that failed, and never a request marked private, which goes to the local model alone. Adding an entry changes this guarantee and needs the owner's yes. Below the gate, a network guard in the
   sidecar process (`netguard.mjs`) checks every connection the sidecar opens, whichever library opens it, against a
   fixed list: Anthropic's API address, Venice's API address only while `venice.use` is true, and 127.0.0.1. Anything else is refused before its name is looked up, logged
   with its route and said once. One exception (the owner, 2026-11-28 19:24): the claude program's one-time download
   from `registry.npmjs.org` at a Claude sign-in, when it isn't in `~/Ladoa/sign-in` yet, allowed only while that download
   runs, after the owner's yes to a bubble naming the host (`netguard.allowDownload`); it is checked against gg-core's
   pinned SHA-512 and gets a ledger line. **Not covered, and said so:** the claude program and pi, which are separate programs
   with their own connections (pi talks to the provider in its own settings — except in private mode, where Ladoa
   starts pi for that one run with the local model named in `settings/pi.json` and a sandbox that allows it no
   outbound connection but that model's loopback address, and with every provider key taken out of its environment,
   and refuses pi in private mode when no such model is set or the sandbox is off; for the claude program, its machine-wide
   policy file, `/Library/Application Support/ClaudeCode/managed-settings.json`, from which Ladoa reads only four
   values, `env.ANTHROPIC_BASE_URL` and the switches `env.CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX` and
   `CLAUDE_CODE_USE_FOUNDRY`, only at the self-check, to warn if one is set, and keeps and logs nothing else of that
   file (the owner, 2026-11-29, feature 42); its other settings aren't loaded); the other programs Ladoa starts (the
   browser for links, the Kokoro helper, the local model's server); and the app's shell and its pages; and what Venice does with a request on its own servers: "private" is Venice's
   statement, which Ladoa reads but can't check. The other
   providers' code is still inside gg-core and gg-ai in the bundle, and the guard stops it (the owner, 2026-11-28
   17:53).

Limits enforced in code stay in code. Do not replace one with an instruction in the model's prompt.

## Layout

| Path | What it is |
| --- | --- |
| `showcase/tauri/sidecar/` | The Node.js sidecar: the agent, its tools and prompts. Most work happens here. |
| `showcase/tauri/sidecar/sidekick.mjs` | Main sidecar file: prompts, turn handling, menu, voice wiring. Upstream's, with marked edits. |
| `showcase/tauri/sidecar/pi.mjs` | Ours. Hand-off to pi, Send approval, background job, records, settings loader, `gateTools`. Round 4, E6d: `privateRun`, the private-mode run (Ladoa's own agent directory, the local model for that one run, his resources by path, the allowlisted environment) and the sandbox's `privatePort`. |
| `showcase/tauri/sidecar/piframe.mjs` | Ours (round 4, E6d). The ask for pi, found by code in his own words, on every route: the frames, the task word for word, the mode's verb list, and the question when the frame names nothing. No tool, and no line in the local model's prompt. |
| `showcase/tauri/sidecar/leftovers.mjs` | Ours. The extension pi is given for a hand-off that can edit, its record, and ending the process groups it records when pi stops. |
| `showcase/tauri/sidecar/notes.mjs` | Ours. The Obsidian vault tools, the vault's one writer (`createVault`), the task pages (`createTaskPages`), and feature 14's note edits (`edit_note`, `undo_note_edit`, the previous versions). |
| `showcase/tauri/sidecar/files.mjs` | Ours. Feature 14: Ladoa's own file reading (`read_file`, `list_files`, `find_files`, `search_files`): where, when, the contents rule, all in code; nothing written, no program started. |
| `showcase/tauri/sidecar/daily.mjs` | Ours. Feature 18: the daily note (Plan, Log, Review, the handover's two parts), built by code; nothing of it goes to the model. |
| `showcase/tauri/sidecar/handover.mjs` | Ours. Feature 18: the handover's part two (one model request), the open items, the fresh conversation each day. |
| `showcase/tauri/sidecar/guard.mjs` | Ours. The never-look list. |
| `showcase/tauri/sidecar/netguard.mjs` | Ours. The network guard: the first module loaded; every connection and name lookup checked against Anthropic's API and 127.0.0.1, locked. Guarantee 12. |
| `showcase/tauri/sidecar/mission.mjs` | Ours (feature 21, part b). Mission Control's pages, built by code from what the sidecar already has; imports nothing. Guarantee 11. Round 3, item 5: five entries (Now, Day, Systems, Privacy, Settings) with tabs, Now's focus order, Last heard, Footprint (`footprint`, from the shell's memory reading). The new look (2026-12-09): Now side by side (his half, the ring, Jarvis's half in the focus order, two tracks, three tiles). |
| `showcase/tauri/sidecar/track.mjs` | Ours (Mission Control's new look, 2026-12-09). Jarvis's track: done marks as kinds, times and counts from the activity log (read once at start, then fed by `logLine`; never a text), coming marks from the settings and today's plan only; imports nothing. |
| `showcase/mission/` | Ours (feature 21, part b). Mission Control's window page: shows what the sidecar sends, sends back the page and tab wanted and the controls pressed; ⌘1 to ⌘5, the arrows for tabs, fold-outs as `<details>`. The new look: a top bar, the tabs under it, Space Grotesk and IBM Plex Mono bundled in `fonts/` with their licences (`font-src 'self'`); each mark on Jarvis's track says what it is on hover and keyboard focus. |
| `showcase/tauri/src-tauri/src/mission.rs` | Ours (feature 21, part b). Mission Control's window: made when asked for, destroyed when closed. |
| `showcase/tauri/sidecar/providers.mjs` | Ours (rewritten 2026-11-28). `ALLOWED`, the fixed list of providers (Anthropic today), and its gate: each entry's ways in, models and addresses; the guide's cards. |
| `showcase/tauri/sidecar/mask.mjs` | Ours. Feature 34: masking: the list's checks, the stand-ins and their numbers, the matching, words out and back (whole texts, messages, a reply as it streams). |
| `showcase/tauri/sidecar/calendar.mjs` | Ours. The to-do list and Super Productivity's open tasks kept as one: the requests, the sync, adoption, its tools, and the outline the model is given. |
| `showcase/tauri/sidecar/answers.mjs` | Ours. Yes/no bubbles that take a spoken answer, and the words that count. |
| `showcase/tauri/sidecar/flow.mjs` | Ours. Conversation flow: the exchange, the answer window, pending questions. |
| `showcase/tauri/sidecar/standdown.mjs` | Ours. Feature 33: stand down: the phrase said alone, the state kept in `state.json`, the line said when it ends. The shell's half is `src-tauri/src/stand.rs` (the phrase) and `voice.rs` (the shortcut). |
| `showcase/tauri/sidecar/quiet.mjs` | Ours. Feature 31: the speaking budget and the quiet queue: one gate for everything said unasked, the reasons, what goes out of date, "anything waiting?". Stand down holds through it. The shell's half is `src-tauri/src/presence.rs` (idle seconds, microphone in use). |
| `showcase/tauri/sidecar/briefing.mjs` | Ours. The owner's second queue, item 4: the morning and evening briefings worded by code, with no request (`briefingWords` "worded" goes back to the model). |
| `showcase/tauri/sidecar/onecall.mjs` | Ours. The owner's second queue, item 4: a request ends after a tool, with a line worded by code, when the model's call has that one tool and its result has a fixed shape. |
| `showcase/tauri/sidecar/facts.mjs` | Ours. Memory (the owner's second queue, item 3): "the owner" on disk, a fact's ties to a date or a to-do, corrections, the testing filter, forget_fact narrowed, the old facts' list; decided by code. |
| `showcase/tauri/sidecar/meaning.mjs`, `meanings.json` | Ours. The owner's second queue, item 5 (39a): the harmless actions answered by code matched by meaning (slots, near words, the recogniser's alternatives) and the wordings he taught; the five action tools are in `sidekick.mjs`. |
| `showcase/tauri/sidecar/welcome.mjs` | Ours. Feature 43: welcome back: one line on his return after an absence, with what pi finished, the reminders that came due and what waits; worded by code, never queued. |
| `showcase/tauri/sidecar/layingout.mjs` | Ours. Feature 45: laying things out: one line before each of today's blocks, the linked notes' count, their titles on the card when he says show; worded by code. |
| `showcase/tauri/sidecar/selfcheck.mjs` | Ours. Feature 42: the self-check: what is already known about Ladoa's own parts in one list, the line said unasked, "is everything all right?", the claude program's policy file (four values only). |
| `showcase/tauri/sidecar/watchdog.mjs` | Ours (the owner, 2026-12-03). The watchdog's sidecar half: the heartbeat to the shell (kinds, ids and times, never words), the hold before git, the lines. The shell's half is `src-tauri/src/watchdog.rs`. |
| `showcase/tauri/sidecar/mentioned.mjs` | Ours (follow-ups, 2026-12-09). What was just mentioned: the to-dos Jarvis named, by id in memory only, for "that one", "the first one", "both", "it" and "them" in his next request (`limits.mentionedMinutes`); resolved by code before any model, on all three routes. |
| `showcase/tauri/sidecar/catalogue.mjs`, `catalogue.json` | Ours (round 2, item 2). The tool catalogue: a row per tool and per action answered by code; the use counts (`state.json` → `toolUse`), each tool's size as sent; Mission Control's Tools page. Changes nothing that is sent. |
| `showcase/tauri/sidecar/describe.mjs` | Ours (round 2, item 3). Every tool's description, from the catalogue's full and short forms: Claude's route through `leanTools`, the local route's `LITE_TOOLS`. |
| `showcase/tauri/sidecar/lookup.mjs` | Ours (round 2, item 3). Claude's core set (`tools.core`) and the look-up (`more_tools`, `use_tool`): the rare tools run through the same tool objects and checks; the list is fixed per conversation. |
| `showcase/tauri/sidecar/living-table.json`, `livingtable.mjs`, `order.mjs` | Ours (the living table, step 2, 2026-12-26). The list of every wording code reads by itself, each with its examples and at least three traps; the readers stay in their own modules. `order.mjs`: the order they are asked in, typed and spoken, used by `sidekick.mjs`. `livingtable.mjs`: which entry a change shown for a yes came from, and his noes to it, counted in `state.json` (`noes`: the entry's id and two numbers, never a word of his). A frame added to a reader fails `test/living-table.test.mjs` until the list names it. |
| `showcase/tauri/sidecar/vaultmap.mjs` | Ours (the memory plan, steps 1.2 to 1.4). The map of the vault: folders, whose, counts, kinds, days; never a title; in memory only. "What is in my vault?" by code, a search in the folder or kind he names, one line for the local model after an empty search. Claude and Venice get nothing of it. |
| `showcase/tauri/sidecar/corrections.mjs` | Ours (step 2.1). The one reader of corrections: "No, I meant <to-do>" and "No, I meant the other task", right after a change, or while its question is on screen: shown again for a yes with that to-do, the first change put back where "undo" can. Nothing kept. |
| `showcase/tauri/sidecar/routines.mjs` | Ours (step 3.2). What he asks for in the same order, counted by a one-way key only (`state/routines.json`); nothing offered. |
| `showcase/tauri/sidecar/undo.mjs` | Ours (2026-12-28; round 4, A5). "Undo", said alone: the last change code made from his words goes back as it was, by code; never one he said yes to, nor anything sent to pi. Urgent, important, a tag and a project too (2026-12-30). In memory only. |
| `showcase/tauri/sidecar/forbids.mjs` | Ours (2026-12-28, BROKEN M80). A sentence that forbids a change ("don't …") gets none, on every route, whatever tool a model calls; what he asks for by forbidding ("Don't let me miss …") may still be shown. Asked before anything is shown or written. |
| `showcase/tauri/sidecar/remarks.mjs` | Ours (2026-12-30). Two more kinds of sentence that ask for nothing, held at the same place as "don't": somebody else's giving up is never his, and a remark gets no note, shown or saved. |
| `showcase/tauri/sidecar/pieces.mjs` | Ours (round 2, item 5). Code asks for a missing piece (a reminder's time, a block's day, time or length, a due day) with buttons, before any model, on both routes; the answer completes his sentence. Item 6: which to-do, for a move, a block taken off and a due day; the block or the deadline, for "change <title> to <time>" (the owner, 2026-12-04). |
| `showcase/tauri/sidecar/modelchanges.mjs` | Ours (round 2, item 7). The rest of feature 39 on Claude's route: a change Claude chose to a to-do or the calendar gets the times his sentence holds (checks.mjs), a reminder its kind; two changes in one turn run neither; the wrapper and the request's end are in `sidekick.mjs`. |
| `showcase/tauri/sidecar/checkin.mjs` | Ours. Feature 25: check-ins ("Is it done?") and deadlines at risk: when, the answers, what each does. |
| `showcase/tauri/sidecar/store.mjs` | Upstream's storage (sessions, to-dos, memory). Marked edits of ours: `renameCommitment`, `makeCommitment`, `reminded` in `addCommitment`, and `doneAt` and `createdAt` in `listItems`. |
| `showcase/tauri/sidecar/reference.mjs` | Ours. Writes `~/Ladoa/reference` (the defaults, one file per settings file); the start-up bubble for missing or unusable settings. |
| `showcase/tauri/sidecar/paths.mjs` | Ours (round 3, item 4). Every place Ladoa reads or writes of its own, under the one root `~/Ladoa`; the 8 settings files and the settings each holds; the places from before the move and the lines naming them. |
| `showcase/tauri/sidecar/move-to-root.mjs` | Ours (round 3, item 4). The move to `~/Ladoa`, a script the owner runs with Ladoa quit: `--dry-run`, the archive, the move, `--restore`. Never loaded by the sidecar. |
| `showcase/tauri/sidecar/move-to-ladoa.mjs` | Ours (round 5, T3). The move from `~/Roamies` to `~/Ladoa`, a script the owner runs with both apps quit: `--dry-run`, the archive, one rename, Venice's key copied in the Keychain; his settings and the old app are only listed. Never loaded by the sidecar. |
| `showcase/tauri/sidecar/setup.mjs` | Ours (round 5, T4). The compact install's setup, a script the owner runs from Terminal with the app's node, once per Mac: `--dry-run`, then after his yes only what is missing (the root's folders, the settings files with their defaults, an empty memory, the vault's four folders and two Bases); the Python environment from `python-lock.json` after a second yes. Never loaded by the sidecar. |
| `showcase/tauri/sidecar/python-lock.json` | Ours (round 5, T4, B1). Every package of `~/Ladoa/python`, each file pinned with its hash, at the versions tested, for the Pythons it covers. |
| `showcase/tauri/sidecar/uninstall.mjs` | Ours (round 5, T4). Taking Ladoa off a Mac, a script the owner runs with Ladoa quit: `--dry-run`, then after he types remove; never the vault, the memory, his settings, the note versions or pi's workspace. Never loaded by the sidecar. |
| `showcase/tauri/sidecar/pyversion.mjs` | Ours (round 5, T4). A Python package's installed version, read from its files: the local model's server and the natural voice check theirs before starting. |
| `showcase/tauri/sidecar/localvoice.mjs` | Ours. Spoken replies through `/usr/bin/say`. |
| `showcase/tauri/sidecar/kokorovoice.mjs` | Ours. The natural voice: the Kokoro helper, its sandbox profile, the fallback to `say`. |
| `showcase/tauri/sidecar/kokoro_server.py` | Ours. The helper's script, run with the Python named in `settings/voice-and-persona.json` (`kokoro.python`). |
| `showcase/tauri/sidecar/persona.mjs` | Ours. The personality: a manner only, built by code from the `persona` setting. |
| `showcase/tauri/sidecar/test/` | One test file per module, plain `node:assert`, no framework. |
| `showcase/ladoa/` | The overlay (character, bubbles), browser JavaScript drawn on a canvas. |
| `showcase/onboarding/` | Setup guide (permissions, sign-in). The old settings panel is deleted (feature 21, part b): switches are in the tray menu. |
| `showcase/tauri/src-tauri/` | Rust shell and the Swift helpers (voice, screen, app control). |

Settings the owner edits live outside the repo, in 8 files in `~/Ladoa/settings` (round 3, item 4: `paths.mjs`
`SETTINGS_FILES` says which setting is in which file), read by `loadSettings` in `pi.mjs`. Ladoa never writes one.
Add a new setting to `DEFAULTS` and to one file in `SETTINGS_FILES`, with a default that keeps existing files working,
and document it in `LOCAL-ONLY.md`. A line that names a setting's file goes through `settingFile` (`paths.mjs`);
`test/paths.test.mjs` fails on a path to Ladoa's own files written anywhere but `paths.mjs`.

**No setting has a value that lives only in code.** Every new setting goes into the reference files in the same
commit: its default in `DEFAULTS` (or `LIMITS`, for a size, time or count) and its check in `CLEAN`, both in
`pi.mjs`, which is all `loadSettings` and the reference file are built from. A guard or fixed fact that stays in
code is shown under `reference` (`codeReference` in `pi.mjs`), generated from the constant itself. The sandbox's
blocked list stays in code and no setting reaches it. `test/reference.test.mjs` fails if `loadSettings` reads a
setting the reference files lack, or if anything reads `~/Ladoa/reference`.

**A setting that protects something** (what leaves the Mac, what pi or Ladoa may read or look at, the microphone,
how long things are kept) goes on `PROTECTING` in `pi.mjs`, with its words in `SHOULD`: a wrong value in it refuses
requests until it is fixed, like a file that can't be read (the owner, 2026-11-28). Never give such a setting a
fallback that runs on. Anything that reads the settings from a timer or an event handler goes through `whenReadable`
(or checks `trouble()`) in `sidekick.mjs`, so a broken file never throws out of it; `test/settingsproblem.test.mjs`
and `test/settings-broken-run.test.mjs` check both.

## Commands

Run from `showcase/tauri`.

```bash
(cd sidecar && npm ci)          # only after a lockfile change
(cd sidecar && npm test)        # the sidecar suite less the slow tests (a few minutes); must pass before any commit
(cd sidecar && npm run test:all) # all of it, the slow drawing tests too; must pass before any merge
(cd sidecar && ./bundle.sh)     # bundles the sidecar; build.sh does this too
./build.sh                      # full app build, output in src-tauri/target/release/bundle/macos
```

`build.sh` signs the app and its two helpers with the local identity named in `signing-identity` (one line, the
certificate's name; never committed) when there is one, and as before when there isn't: the first Developer ID
certificate in the keychain, else ad hoc (`signing-identity.sh`). A certificate named there but missing stops the build.

To install a build (ask before reinstalling):

1. Quit Ladoa and replace `/Applications/Ladoa.app` with the built one.
2. Reset its two screen permissions:

   ```bash
   tccutil reset ScreenCapture io.github.tamagnop.ladoa
   tccutil reset Accessibility io.github.tamagnop.ladoa
   ```

3. Tell the owner to grant both again (System Settings > Privacy & Security > Screen & System Audio Recording, and
   Accessibility) and to reopen Ladoa.

Steps 2 and 3 are for an ad-hoc signed build: a rebuilt one keeps a stale grant (macOS shows the switch as on but
does not apply it), and the reset is what makes macOS ask again. A build signed with the local identity keeps its
grants across rebuilds, so it needs neither.

## How to make a change

- **Read first.** Read the code you are changing and the tests that cover it.
- **Anything with a fixed shape lives in code, not in the model.** Dates and times, matching, counting, fixed
  sentences, layouts and yes/no answers are worked out and worded by code. The model is used for judgment:
  understanding a request, deciding, summarising, conversation. When a feature could do a step either way, choose
  code, and say so in the plan.
- **A change a model chose is shown for a yes.** On both routes, a change to a to-do or the calendar that a model
  chose, not code, is first shown as code's question (the to-do's title, the action and the times as code placed
  them) and saved only after his yes; a no, or no answer, saves nothing. What code decided from his words is saved
  at once, except four things that are shown for a yes too: a due day he only states ("… is due on Friday", with no
  "now", "instead" or "from now on"), a to-do he names by part of its title, a new block on the calendar whose title
  code took from his sentence, and a to-do dropped.
- **The local model first** (the owner, 2026-12-02). Every change to how requests are understood, routed or
  answered is designed and measured on the local route first, then on Claude's, on the one bench
  (`bench/both.mjs`). The aim is to bring the local model as close to Claude as it can get, since the owner may be
  offline for long stretches. Claude keeps the same code layer, which also cuts its tokens, and may have extras on
  top, never a different layer. Variants are compared on the local route in independent rounds, each running every
  variant once, in a shuffled order, with no warm-up (`bench/rounds.mjs`; the owner, 2026-12-04).
  Every item is measured with the bench's made-up facts in memory (`FACTS=1`); the comparison without them is made on
  the local route only (the owner, 2026-12-04). On Claude's route, one "after" run per item, sets A to H and any new
  set, with `FACTS=1`; its "before" is the previous item's "after" when the code between them is unchanged. A single
  run there moves by one or two tasks with unchanged code, so "no worse" is judged on the tasks that go through the
  code the item changed; the rest is reported as noise unless a rerun of those tasks confirms it. Each report says at
  the top how many real requests the item made (the owner, 2026-12-04).
  The cap of 40 requests a run (`docs/ROUND-4.md`, "Benches") counts real requests that leave the Mac, to Claude or
  Venice; runs on the local model are not capped (the owner, 2026-12-11).
  When a task that varies from run to run is the only thing worse, it is run three times on the old code and three
  times on the new, and all six outcomes are reported, before it is set aside (the owner, 2026-12-10).
- **Mark edits to upstream files** with a comment starting `Local-only build:` saying what and why. Keep those diffs
  small; put new logic in our own modules.
- **Leave `tools.mjs` as upstream wrote it**, apart from the removed `fetch_url`. Upstream's Mac-only tests
  (`hands.test.mjs`) exercise `open` and `act_in_app` directly. Narrow tools in `gateTools` instead.
- **Every change gets a test** in `sidecar/test/`, added to the `test` script in `sidecar/package.json`, or to
  `test:all` if it takes minutes. Stand in for pi, `say` and the window helper with fakes, as the existing tests
  do. Never call a real model from a test.
- **No test-only switch may be reachable in the installed app** (the owner's rule, 2026-11-27). A switch that
  exists for tests (an environment variable, a file, an argument) is either taken out by the shell before it
  starts the sidecar or a helper (`TEST_ONLY_ENV` in `src-tauri/src/sidecar.rs`, with its test there), read by the
  shell in debug builds only (`#[cfg(debug_assertions)]`), or overwritten by the shell (`LADOA_HANDS`). A new one
  goes on that list, with the test updated, in the same commit. The shell also takes out, for the sidecar and every
  helper, the variables that load code into Node, redirect or intercept traffic, or change what the Anthropic and
  OpenAI libraries send or log (`CLEARED_ENV`, `CLEARED_PREFIXES`; the owner, 2026-11-27 19:01).
- **Update `LOCAL-ONLY.md`** in the same commit as the behaviour it describes.
- **If a test fails, find the cause.** Do not weaken or delete a test to get a pass; say what failed.
- **Update `ROADMAP.md`** in the same commit as any change of status: when a feature is started, finished, merged,
  or its plan changes, move its entry, fill in the branch and commit, and add a dated line to the decisions log for
  anything decided or reversed. `ROADMAP.md` is a record, not an instruction: only build a feature when the owner
  gives you its prompt.

## Git

The way of working from 2026-12-03 (the owner's decision; rounds replace the test groups of 2026-11-25):

- **Branches.** `local-only` holds what has passed a round's live test. `next` holds the finished features waiting for
  one. Each new feature branches off `next`, named for the feature. (Feature 18's `daily-note` was made off
  `local-only` before `next` existed.) Do not commit to `main`, and do not force-push.
- **Lessons first, for every feature** (feature 37). Read `LESSONS.md` in the repo root before planning. After each
  mistake found in review or testing, add three lines to it (what went wrong, why, what to do differently) and
  commit them with the fix.
- **Plan first, for every feature.** The owner answers the plan. Then build it. Each item of his queue gets one
  report, in `~/Documents/roamies-reports`, with the real clock time in its name. Stop and ask earlier only when
  something in the plan doesn't hold, or a guarantee would change.
- **One commit per coherent change**, with a plain message saying what changed. Push the feature's branch.
- **Every step ends pushed** (the owner, 2026-12-19). A step is not finished until its branch is on GitHub: push it,
  then say "pushed" with the commit `origin/<branch>` points to as the last line of the reply.
- **Into `next`:** when the feature is finished, `test:all` has passed, and the owner has said its review is
  accepted, merge its branch into `next` (a fast-forward when it can be) and push `next`.
- **Into `local-only`:** nothing, until the owner says a round's live test has passed. Then `next` is
  fast-forwarded into `local-only` and pushed.
- **Rounds.** Work is done in rounds (`ROADMAP.md`, "The owner's plan of 2026-12-02: rounds"). Inside a round each
  feature is planned first and reviewed before it merges into `next`. At a round's end Claude Code runs its own
  end-to-end pass on `next`; the owner installs the build once and runs one spoken test script; what he finds is
  fixed before the next round starts. A feature's checks are written into `TESTS.md` on its branch, in the same
  commits as the feature, so they reach `next` with it. At a round's end Claude Code gives the owner the list of
  checks left for him, the spoken ones first, and he writes the round's spoken test script from it, as a file of his
  own in `~/Documents/roamies-reports/jarvis-plan/` (the owner, 2026-12-03).
- Never push to, or open a pull request against, `KenKaiii/Roamies`.

## Do not

- Read, change or delete anything in `~/Ladoa` or `~/Roamies` (or, before his move, `~/Documents/roamies-pi` and
  `~/.gg/sidekick`), the notes vault, `~/.pi` or `~/.gg`, except when a test needs a throwaway copy in a temp folder.
- Start pi with a real task, or sign in to anything, without asking.
- Change the model's prompt rules in `sidekick.mjs` beyond what the task needs.
- Refactor, rename or reformat code the task does not require.

## Working with the owner

- Do exactly what was asked. No unsolicited recommendations, refactors or extra features.
- If a request is ambiguous or has more than one reasonable design, ask one clarifying question and stop.
- Before a change that touches a guarantee above, or that cannot be tested on this Mac, say so and wait.
- Reports are short and factual: what changed, what was tested and how, what was not tested. One report per
  item (see "Git").
