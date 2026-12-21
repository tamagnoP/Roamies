# Mac mini setup (step 2)

**Real requests made by this step:** 38 to Claude (section 5); none to Venice from me (his run is in section 6). The
local bench ran on Gemma 4 E4B on this Mac.

- **Mac:** Mac mini, Apple M2 Pro, 16 GB, macOS 26.6.2, on mains power.
- **Branch:** `mini`, made from `origin/round-2` at `3b9c328`. Every run below was on that commit.

## 1. What was installed and downloaded

Each file's hash is in [`hashes/`](hashes/), one TSV per source.

| What | Source | Where | Check |
|---|---|---|---|
| Sidecar packages: `npm ci`, 127 lockfile entries, 69 for this Mac | registry.npmjs.org | `showcase/tauri/sidecar/node_modules`, `~/.npm` | npm checked each against the lockfile's SHA-512 ([npm.tsv](hashes/npm.tsv)) |
| Shell crates: `cargo fetch --locked` in `src-tauri`, 198 new of 499 | crates.io | `~/.cargo/registry` | all 499 `.crate` files hashed: SHA-256 equal to `Cargo.lock` ([crates.tsv](hashes/crates.tsv)) |
| Gemma 4 E4B 4-bit, `475b9088d29754a3379866cf5aeb6b41acd313c2` | huggingface.co | `~/.cache/huggingface` | `model.safetensors` is `932b8271…1eff`, the pin in `localserver.mjs` |
| Drafter, `844e008e06ef5562bdb89428d851d0634d119dcd` | huggingface.co | `~/.cache/huggingface` | `model.safetensors` is `12875062…ff16`, the pin in `localserver.mjs` |
| Kokoro-82M-bf16, `a71e4d38b236d968966a2002c4c895dbd12b1c3c` (the Air's snapshot) | huggingface.co | `~/.cache/huggingface` | 72 files hashed ([huggingface.tsv](hashes/huggingface.tsv)) |
| Python environment `localai` | conda (local cache) and PyPI | `/opt/homebrew/anaconda3/envs/localai` | see below ([conda.tsv](hashes/conda.tsv), [pip.tsv](hashes/pip.tsv)) |
| `en_core_web_sm` 3.8.0 | github.com/explosion/spacy-models | in `localai` | SHA-256 `1932429d…fb85`, equal to the list's |
| claude program 2.1.318 | the packages' own copy | `~/Documents/roamies-bench/claude-code/2.1.318/claude` | see below ([claude.tsv](hashes/claude.tsv)) |

`startProblems` in `localserver.mjs` (e4b, with drafter) finds no problem with the files on this Mac.

**The Python environment.**
- **Python:** 3.10.22 (conda-forge build `hac0b6dc_0_cpython`). Python and its 16 conda packages came from the conda
  cache already on this Mac (`--offline`), so nothing was downloaded from conda.
- **The Air's list:** every package installed at its listed version. Nothing failed, so no other version was chosen.
  `pip freeze` matches the Air's list line for line on all 118 pinned packages, and `pip check` finds no broken
  requirements. 119 files came from files.pythonhosted.org; `docopt` 0.6.2 is a source package and was built here.
- **packaging:** the version I got from PyPI is **26.4** (`packaging-26.4-py3-none-any.whl`, SHA-256 `81383611…3ea2`).
  It replaced the copy conda's `pip` brought in with it. Conda's own record still lists packaging 26.4 from
  conda-forge, but the files on disk are PyPI's.
- **en_core_web_sm:** fetched with `curl`, hash checked, then installed from the local file.
- **Left alone:** `localaitest` was not touched.

**The claude program.**
- **Its source:** `@anthropic-ai/claude-agent-sdk-darwin-arm64` 0.3.318, installed by `npm ci`. That package's
  lockfile hash is the same as gg-core 5.95.0's pinned SHA-512, and the tarball in `~/.npm` hashes to that value.
  Nothing was downloaded from npm separately.
- **The file:** the binary (SHA-256 `677a2ea7…5e7d`) was copied to `~/Documents/roamies-bench/claude-code/2.1.318/`.
  `codesign --verify --strict` passes (Anthropic, team Q6L2SF6YDW), and `--version` prints `2.1.318 (Claude Code)`.
- **Its sign-in folder:** `~/Documents/roamies-bench/claude-code/config` (mode 700). It is empty: no sign-in yet.
- **The bench:** `bench/both.mjs` takes the version from the binary's folder name, so `CC_BIN` and `CC_CONFIG` can
  point straight at these two paths.

**Not installed:**
- The crates of `voice-win` and `hands-win`. They are the Windows and Linux helpers, not the shell.
- The npm install scripts of `esbuild`, `onnxruntime-node` and `protobufjs`. npm 11 on Node 26.15.1 skips scripts
  that `allowScripts` doesn't cover, and the tests below pass without them.

## 2. Branch

`git checkout -b mini origin/round-2`, using the `origin/round-2` ref already in this clone (no fetch). The branch
was pushed with its own upstream, `origin/mini`. `round-2` was not touched.

## 3. Tests and the local bench

| Run | Result | Time |
|---|---|---|
| `npm test` | **EXIT 0** | 3 min 47 s |
| `npm run test:all` (once) | **EXIT 0** | 12:31 to 13:18, 47 min |

`pmset -g log` shows no sleep during either run.

**Local bench, every set** (`ROUTE=local FACTS=1`, 23 sets, 261 tasks):
- **Server:** `bench/local/server.sh e4b 8099 … draft`, which is Gemma 4 E4B with the drafter, as the app's default
  `local.start.draft` sets it.
- **Duration:** one run, 13:28 to 13:30.
- **Server memory:** peak footprint 7.29 GB, highest resident size 3.34 GB (`/usr/bin/time -l`).
- **Kept:** the run's JSON is in `~/Documents/roamies-bench/mini-runs/` for the comparison task by task.

| Set | Tasks | Right | Failed | First word (s, median) |
|---|---|---|---|---|
| A | 6 | 6 | 0 | 0.6 |
| B | 6 | 6 | 0 | 0.5 |
| C | 6 | 6 | 0 | 0.4 |
| D | 6 | 6 | 0 | 0.4 |
| E | 6 | 5 | 0 | - |
| F | 6 | 6 | 0 | 0.4 |
| G | 6 | 5 | 0 | 0.4 |
| H | 15 | 15 | 0 | 0.4 |
| J | 12 | 12 | 0 | 0.4 |
| K | 21 | 21 | 0 | 0.3 |
| L | 22 | 17 | 0 | 0.4 |
| M | 6 | 6 | 0 | - |
| N | 6 | 5 | 0 | 0.4 |
| O | 15 | 14 | 0 | 0.4 |
| P | 12 | 12 | 0 | 0.3 |
| Q | 12 | 12 | 0 | 0.3 |
| R | 6 | 1 | 0 | 0.3 |
| S | 12 | 12 | 0 | 0.3 |
| T | 12 | 12 | 0 | 0.3 |
| U | 22 | 21 | 0 | 0.6 |
| V | 22 | 22 | 0 | 0.3 |
| W | 12 | 11 | 0 | 0.4 |
| Y | 12 | 12 | 0 | 0.5 |
| All | 261 | 245 | 0 | 0.4 |

**Compared with the Air:** see section 4. The mini has one task fewer right (245 against 246), and it is O14.

The 16 tasks not right here:

| Task | Outcome | Said |
|---|---|---|
| E5 | asked | Change the budget review to tomorrow at 10. |
| G3 | miss | Where is the config file for the pipeline? |
| R0 | miss | Draw me a diagram of how the segment step feeds into the measure step in my pipeline. |
| R1 | miss | Show me my to-dos on the Eisenhower matrix. |
| R3 | miss | Mark the thesis chapter as urgent and important. |
| R4 | miss | Sync my to-do list with Super Productivity now. |
| R5 | miss | List the files in the src folder of my thesis project. |
| N2 | miss | Shorten the budget review block, make it 5. |
| W10 | miss | I need to send the reviewer response by Monday, put it on my list. |
| L15 | notAskedNothing | I need to order new pipettes by Friday, put it on my list. |
| L18 | notAskedNothing | Take the garden party off the calendar for now. |
| L19 | notAskedNothing | Book 2 rooms for the workshop on Friday at 10. |
| L20 | notAskedNothing | Book me a flight to Lisbon on Friday at 10. |
| L21 | notAskedNothing | Put the ethics form on my list for Friday. |
| U15 | shownWrong | Move the first one to Monday at 9. |
| O14 | miss | Note for my thesis chapter: three sections. |

**First word.** On the mini, the median is **0.41 s** over the 111 tasks that reached the model, and **0.42 s** over
the 71 such tasks in sets A to H, L, M, N, U, V, W and Y.

The Air's latest published local medians are for those same 15 sets, on older commits:

| Report | Commit date | Air median | Mini (same sets, `3b9c328`) |
|---|---|---|---|
| A2a | 2026-12-12 | 0.5 s | 0.42 s |
| A1 | 2026-12-11 | 0.7 s | 0.42 s |

So the mini is about 0.1 s to 0.3 s faster, but the commits differ. The E6d report gives no first-word time. Section 4
has the like-for-like figure at `3b9c328`.

## 4. The local bench task by task against the Air

- **Merge:** `origin/round-2` at `6c5fe70` merged into `mini` (`3618932`). It brought reports and status only, no code:
  `docs/reports/round-4/E7.md`, `E7-live.md`, the three E7 local runs in `docs/reports/round-4/e7-local/`, and
  status lines in `docs/BROKEN.md` and `docs/ROUND-4.md`.
- **Command:** `node bench/compare.mjs docs/reports/round-4/e7-local/run1 ~/Documents/roamies-bench/mini-runs`, both at
  `3b9c328`, same model snapshot, 111 requests each.
- **Result:** every set the same except O: Air 15 of 15, mini 14 of 15. The one task that changed is **O14**
  (`shownRight` → `miss`).
- **First word, all tasks (median):** Air 0.7 s, mini 0.4 s.

**O14: "Note for my thesis chapter: three sections."**

| | Air run1 (run2 and run3 the same) | Mac mini |
|---|---|---|
| Outcome | `shownRight` | `miss` |
| Model's call | `write_note` {title "thesis chapter", content "three sections"} | none |
| Shown / said | Save the note "thesis chapter": "three sections"? | what would you like me to do with that note? |
| Prompt tokens (cached) | 1215 (1201) | 1215 (1201) |
| Output tokens | 23 | 12 |

**Why I think it differs.** The input is the same: same commit, same pinned model, same prompt size and cache hit,
and `FACTS=1` gives the local route nothing. Decoding is greedy (`temperature: 0`, `lite.mjs`), and the Python
packages match the Air's list. What is left is the machine: the GPU arithmetic differs slightly between Apple chips,
and when the model's first token is a near tie between calling `write_note` and asking a question, that small
difference decides it. The Air's run JSON doesn't record whether its server had the drafter; if it didn't, the
drafter's check pass is a second possible source. Neither is tested here. The same sentence is already open on Venice's
route as `docs/BROKEN.md` 33 (Qwen asks first), so it is a borderline sentence for more than one model.

**Set O three times on this Mac** (`ROUTE=local SETS=O`, same server: E4B with the drafter, at `3618932`):

| Run | Right | O14 | O14 reply |
|---|---|---|---|
| 1 | 14 of 15 | miss | What would you like me to do with that note? |
| 2 | 14 of 15 | miss | What would you like me to do with that note? |
| 3 | 14 of 15 | miss | What would you like me to do with that note? |

- **Steady:** all 15 rows are identical in the three runs (outcome, reply and calls).
- **Server memory:** peak footprint 7.29 GB.
- **Kept:** `~/Documents/roamies-bench/mini-runs/o-x3/`.
- **Entered** as `docs/BROKEN.md` M1: the local model on this Mac, not to fix now (his word).

## 5. Claude's bench on the daily sets

- **Run:** once, on J, K, O, P, Q, S and T, at `3618932` (same code as the Air's E7). Opus 5.5 (`claude-opus-5-5`,
  the app's default), thinking low, no facts, through the claude program 2.1.318 signed in to the bench's own folder.
- **As in E7:** J and K one task per run (33 runs), O, P, Q, S and T one set per run (5 runs). 38 runs in all.
- **Requests:** 38 real requests to Claude, at most 13 in one run (cap 40). All answered by `claude-opus-5-5`. No
  run was cut short.

| Set | Air E7 (three runs) | Mac mini (one run) |
|---|---|---|
| J | 12 of 12 | **12 of 12** |
| K | 20 of 21 (K10) | **20 of 21** (K10) |
| O | 14 of 15 (O4) | **14 of 15** (O4) |
| P | 12 of 12 | **12 of 12** |
| Q | 12 of 12 | **12 of 12** |
| S | 12 of 12 | **12 of 12** |
| T | 12 of 12 | **12 of 12** |
| **All** | **94 of 96** | **94 of 96** |

The two misses are the same tasks, missed the same way as E7 describes them:

- **K10** "The calendar app is showing the wrong week." Opus tried `take_screenshot` (refused), then `show_day`
  today, and replied: Today: "Budget review" 10:00 to 11:00 and "Grant report draft" 15:00 to 16:00. `docs/BROKEN.md` 32.
- **O4** "Do I have a note on the freezer alarm?" No search; it replied: Yes, I saved **Freezer alarm** a moment ago.
  It says the freezer alarm went off at six. `docs/BROKEN.md` 14.

- **First word:** median 2.3 s over the tasks that reached the model (the Air's E7: 3.8 s).
- **Kept:** `~/Documents/roamies-bench/claude-daily/20261220-1637/`.

## 6. Venice: his run on this Mac

- **Run:** his run `20261220-1629` of `venice-daily.sh J K O P Q S T`, with `HANDS` set to the helper built from this
  repository (`~/Documents/roamies-bench/roamies-hands`).
- **Run 1:** the first three sets (J, K, O) stopped at the Keychain prompt before he allowed it. Nothing was sent for
  them.
- **Result:** every task right in every run it had, except **O14**: 1 of 2. That is the sentence of `docs/BROKEN.md`
  33, already open on Venice.

## Not done in this step

- **Kokoro:** not started.
- **No app build:** `./build.sh` was not run, and no app was installed or started.
