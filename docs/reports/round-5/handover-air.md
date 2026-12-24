# Round 5: handover from the Air to the mini's session

Written 2026-12-24 on the Air (the owner's MacBook Air), at `72354a1` on `round-2`. Documents only.

From 2026-12-24 everything is built on the mini, and the Air only installs. `origin/mini` (`ece3db8`) holds all of
`round-2`: `72354a1` is an ancestor of it, merged in `84865d2`, and the mini has 35 commits of its own on top.

This file says what the Air leaves behind. It holds no address and nothing read from `~/Roamies`.

---

## 1. Committed but not pushed

**Nothing.**

- `git log --branches --not --remotes` is empty: every commit of every local branch is on `origin`.
- `round-2` and `origin/round-2` are both `72354a1`, with no changed or untracked files.
- 34 local branches have no upstream set. Their commits are all on `origin`, under other branch names.
- No local tag is missing from `origin`.

**The commit address (fixed today):**

- The 34 commits made on the Air from 2026-12-20 (`ff9d03e`) to 2026-12-22 (`72354a1`) carry the no-reply address
  with a wrong number in it.
- The global `user.email` now has the right number. No local, worktree, include or environment setting overrides
  it, and `git var` gives it for both author and committer.
- Count of authors on `origin/mini`, by name and kind of address:

  | Name | Address | Commits |
  |---|---|---|
  | tamagnoP | a real address (before the switch to the no-reply address) | 631 |
  | tamagnoP | no-reply, wrong number (the Air, 2026-12-20 to 2026-12-22) | 34 |
  | Tamagno P | no-reply, right number (the mini) | 41 |
  | Tamagno P | a real address (the mini) | 10 |
  | kenkaiii, Ken Kai, AutomationGod | the original's authors | 113 |
  | Willem4130 | a no-reply address (the original's contributor) | 1 |

- T5's address mapping (filter-repo, Q2) needs to cover both wrong-number and real-address commits.
- GitHub accepted the wrong-number pushes: its email-privacy setting only blocks his private address.

## 2. The stash of 2026-12-03 and the second worktree

### The stash

- **What it is:** `stash@{0}` (`f94bced`), "WIP on catalogue: 1d7b989", made 2026-12-03 19:25. It is the only
  stash.
- **What it holds:** changes to 12 tracked files, and no untracked part.
- **Where its content went:** it is a draft of `c5d845f` ("The tool catalogue (round 2, item 2 …)"), committed
  8 minutes later and contained in `round-2`.
  - 10 of its 12 files are byte for byte the same as in `c5d845f`.
  - The other 2 differ from it: `sidekick.mjs` and `test/meaning.test.mjs`.
    - The stash counts a code-answered action with a `codeAnswered(...)` call at each place that answers.
    - The commit does it instead from the log lines (`catalogueSaw`, `ACTION_LINES`), and the test matches the
      commit.
- **Not in the repository:** only that earlier approach, which the commit replaced. Nothing else.
- It was applied once by mistake on 2026-12-22 and taken out again (T4.md §6.2). It is still listed and unchanged.
- Whether to drop it is the owner's call (T5's sequence asks him).

### The second worktree

- **Where:** `~/Documents/Roamies-test`, detached at `160d2af` (2026-12-20, "Round 4, E7: the daily jobs end to end
  on every route, and the live checks …"). That commit is in `round-2` and `origin/mini`.
- **What it was:** a second checkout at E7's commit, kept for measuring against a fixed commit while `round-2`
  moved on.
- **What is in it beyond the commit:** no changed or untracked files. The only ignored files are build output:
  - `src-tauri/target` (3.8 GB), holding a release `Roamies.app` of `160d2af`;
  - `sidecar/node_modules` (888 MB);
  - `dist/`, `sidecar/dist/`, `src-tauri/binaries/` and `src-tauri/gen/`.
  - It is 4.8 GB in all.
- **Not in the repository:** nothing but that build output.
- Whether to remove it is the owner's call (T5's sequence asks him).

## 3. TODO.md, the exclude list, and the local experiments

**`TODO.md`** (779 lines, gitignored through `.git/info/exclude`):

- It is the Air session's task list, rounds 1 to 5, with each step's commits and its done or open state.
- The last open item is the install on the Air (T4-his-mac.md).
- It holds the owner's answers in short form, so it is never committed.
- The mini keeps its own.

**`.git/info/exclude`**, unchanged since 2026-11-21. It names two entries:

- `TODO.md`;
- `measure/`, a folder that no longer exists anywhere in the checkout.

**Other ignored files in the checkout** (through `.gitignore`, not the exclude list):

- `showcase/tauri/sidecar/bench/host` and `bench/fp`: the bench's Swift helpers, built 2026-11-24 by
  `bench/build.sh` from `host.swift` and `fp.swift`, which are in the repository.
- `showcase/tauri/src-tauri/binaries/` (118 MB): the build's copies of node and of the voice and hands helpers.
- `.DS_Store` files.

**Local experiments:** none in the checkout. Outside it, on the Air only:

- `~/Documents/roamies-reports`, section 6;
- the scratch scripts in `/tmp`, section 7.

## 4. How far T4-his-mac.md got on the Air

**None of it.** Checked today:

| Step | State on the Air |
|---|---|
| 1, the certificate | Not made. `security find-identity -v -p codesigning` finds 0 valid identities, and there is no certificate named `Ladoa Local`. |
| 2, the setting | `showcase/tauri/signing-identity` does not exist. |
| 3 and 5, the build and the install | `/Applications/Ladoa.app` does not exist. The app's preferences domain (`io.github.tamagnop.ladoa`) and its WebKit and Caches folders do not exist. |
| 6 and 7, the move | Not run. `~/Roamies` is there, and `~/Ladoa` is not. |
| 8 to 16 | Not started. |

**The old app:**

- `/Applications/Roamies.app` is version 0.1.34, `com.kenkai.roamies`, built 2026-12-09 15:15. It is not running
  today.
- Its WebKit and Caches folders (`com.kenkai.roamies`) are there.
- Whether it is an Open at Login item is not known: the check through System Events timed out.

**A backup archive:** `~/Roamies-backup-2026-12-09-113659.tar` (5.1 MB) is in the home folder. It is round 3's
backup of `~/Roamies` from 2026-12-09. Not opened.

## 5. The Python the settings name, and the model files

**Which Python the settings name: not known.** `~/Roamies/settings` was not read. What is known from outside it:

- When `kokoro.python` names none, the installed old app uses `/opt/homebrew/anaconda3/envs/localai/bin/python`.
  Its bundled `sidekick.mjs` has that default.
- Ladoa's default is `""` (Q13): the natural voice is off until a Python is named. Step 10 of T4-his-mac.md checks
  for this, and gives the value to type in by hand.
- The old app's default for `local.start.python` was `""` too.

**Pythons on the Air:**

| Python | Version | Tested packages (from its `dist-info` folder names) |
|---|---|---|
| `/opt/homebrew/anaconda3/envs/localai/bin/python` | 3.10.22 | `mlx_audio` 0.6.5, `mlx` 0.32.4, `mlx_vlm` 0.8.0 (the versions tested) |
| `/opt/homebrew/anaconda3/bin/python3.12` | 3.12.7 | (the one the setup's lock was made and tested with) |
| `/usr/bin/python3` | 3.9.6 | |

There is no Homebrew `python@3.12`, and `~/Ladoa/python` does not exist.

**The model files** are in `~/.cache/huggingface/hub` (the move doesn't touch them). All three are there:

| Model | Snapshot | Largest file |
|---|---|---|
| `mlx-community/gemma-4-e4b-it-4bit` | `475b9088d29754a3379866cf5aeb6b41acd313c2` (the pinned one) | `model.safetensors`, 5.1 GB |
| `mlx-community/gemma-4-E4B-it-assistant-bf16` | `844e008e06ef5562bdb89428d851d0634d119dcd` (the pinned one) | `model.safetensors`, 159 MB |
| `mlx-community/Kokoro-82M-bf16` | `a71e4d38b236d968966a2002c4c895dbd12b1c3c` | `kokoro-v1_0.safetensors`, 327 MB, plus `voices/` |

## 6. Reports that exist only in ~/Documents/roamies-reports on the Air

68 MB in all: 270 entries at the top level, 200 files and 70 folders.

- None is in the repository, except that `e7-local`'s result files were also committed.
- Many hold the owner's words (for example the `owner-*` files and the answers), so they stay out of the
  repository.
- As far as the Air knows, the mini has no copy.
- The sizes are from `du -sk`.

**Folders, archives and undated files**

| Name | Size | Files |
|---|---|---|
| `Archive 2.zip` | 44 K | 1 |
| `Archive 3.zip` | 28 K | 1 |
| `Archive 4.zip` | 56 K | 1 |
| `Archive 5.zip` | 24 K | 1 |
| `Archive 6.zip` | 24 K | 1 |
| `Archive 7.zip` | 32 K | 1 |
| `Archive 8.zip` | 32 K | 1 |
| `Archive 9.zip` | 332 K | 1 |
| `Archive.zip` | 20 K | 1 |
| `QUEUE-2.md` | 12 K | 1 |
| `QUEUE-ADDITIONS.md` | 8 K | 1 |
| `QUEUE.md` | 16 K | 1 |
| `a2a-claude`/ | 780 K | 71 |
| `a2a-local`/ | 8 K | 2 |
| `decision-model`/ | 180 K | 11 |
| `e1-claude`/ | 200 K | 21 |
| `e1-local`/ | 164 K | 9 |
| `e1-venice`/ | 2.0 M | 186 |
| `e2-claude`/ | 1.1 M | 165 |
| `e2-local`/ | 1.0 M | 16 |
| `e3-claude`/ | 1.4 M | 241 |
| `e3-local`/ | 652 K | 13 |
| `e3-matrix`/ | 336 K | 12 |
| `e4-claude`/ | 1.3 M | 105 |
| `e4-local`/ | 2.3 M | 42 |
| `e5-claude`/ | 728 K | 44 |
| `e5-local`/ | 628 K | 11 |
| `e6-claude`/ | 324 K | 17 |
| `e6-local`/ | 592 K | 5 |
| `e6b-claude`/ | 156 K | 11 |
| `e6b-local`/ | 616 K | 5 |
| `e6c-claude`/ | 188 K | 15 |
| `e6c-local`/ | 972 K | 7 |
| `e6d-claude`/ | 56 K | 7 |
| `e6d-local`/ | 632 K | 4 |
| `e7-claude`/ | 1.4 M | 250 |
| `e7-local`/ (its result files were also committed, to `docs/reports/round-4/e7-local/`) | 1004 K | 7 |
| `follow-ups`/ | 1.7 M | 74 |
| `jarvis-plan`/ | 336 K | 14 |
| `mini-merge`/ | 764 K | 84 |
| `new-look`/ | 40 K | 5 |
| `next-items`/ | 4.4 M | 164 |
| `offline-plan-and-answers.md` | 12 K | 1 |
| `roamies-design`/ | 18.8 M | 105 |
| `t2-claude`/ | 496 K | 36 |
| `t2-icon`/ | 452 K | 11 |
| `t2-local`/ | 1.0 M | 8 |
| `t3`/ | 1.1 M | 87 |
| `t4`/ | 784 K | 85 |
| `t4p3`/ | 1.2 M | 93 |
| `venice-bench`/ | 2.7 M | 240 |
| `venice-bench.zip` | 112 K | 1 |

**Dated reports, 2026-11-22 to 2026-12-10** (from the queue rounds and rounds 1 to 3, before the reports moved into the repository)

| Name | Size |
|---|---|
| `2026-11-22_0030_feature-24-fix-2.md` | 8 K |
| `2026-11-22_0951_feature-24-live-run-fix-2.md` | 8 K |
| `2026-11-22_1028_feature-24-kokoro-helper.md` | 8 K |
| `2026-11-22_1145_feature-24-kokoro-built-and-hour-run.md` | 8 K |
| `2026-11-22_1227_feature-24-folding-and-live-state.md` | 8 K |
| `2026-11-22_1232_feature-24-kokoro-loudness.md` | 4 K |
| `2026-11-22_1312_feature-24-fix-5.md` | 12 K |
| `2026-11-22_1528_feature-24-page-leftovers-rebuild-fix-3.md` | 12 K |
| `2026-11-22_kokoro-after.wav` | 408 K |
| `2026-11-22_kokoro-before.wav` | 408 K |
| `2026-11-24_1500_feature-24-fix-6-real-pi-fix-4-sleep.md` | 8 K |
| `2026-11-24_1532_feature-24-live-run-daf228f.md` | 4 K |
| `2026-11-24_1620_feature-24-kept-question-ps-finding.md` | 4 K |
| `2026-11-24_2049_feature-24-pi-leftovers-extension.md` | 12 K |
| `2026-11-26_1049_feature-23-bench-sets-A-to-D.mjs` | 8 K |
| `2026-11-26_1049_feature-23-plan-completeness-check.md` | 8 K |
| `2026-11-26_1101_feature-23-bench-sets-A-to-E.mjs` | 8 K |
| `2026-11-26_1107_feature-23-completeness-check-set-E-stopped.md` | 4 K |
| `2026-11-26_1120_feature-23-checks-module-plan.md` | 4 K |
| `2026-11-26_1134_feature-23-times-taken-from-the-model-plan.md` | 8 K |
| `2026-11-26_1149_feature-23-bench-sets-A-to-F.mjs` | 8 K |
| `2026-11-26_1151_feature-23-times-taken-away-set-F-stopped.md` | 4 K |
| `2026-11-26_1206_feature-23-confirm-before-saving-plan.md` | 8 K |
| `2026-11-26_1218_feature-23-bench-ask-before-saving-set-A.jsonl` | 4 K |
| `2026-11-26_1218_feature-23-bench-ask-before-saving-set-B.jsonl` | 4 K |
| `2026-11-26_1218_feature-23-bench-ask-before-saving-set-C.jsonl` | 4 K |
| `2026-11-26_1218_feature-23-bench-ask-before-saving-set-D.jsonl` | 4 K |
| `2026-11-26_1218_feature-23-bench-ask-before-saving-set-E.jsonl` | 4 K |
| `2026-11-26_1218_feature-23-bench-ask-before-saving-set-F.jsonl` | 4 K |
| `2026-11-26_1537_feature-23-ask-before-saving-and-stages-1-to-6.md` | 8 K |
| `2026-11-26_1747_TESTS-RUN.md` | 16 K |
| `2026-11-26_1948_feature-14-plan.md` | 16 K |
| `2026-11-26_2119_owner-answers-small-fixes-and-feature-14.md` | 8 K |
| `2026-11-27_0950_feature-14-build-notes.md` | 4 K |
| `2026-11-27_1024_feature-14-bench-set-A.jsonl` | 8 K |
| `2026-11-27_1024_feature-14-bench-set-B.jsonl` | 8 K |
| `2026-11-27_1024_feature-14-bench-set-C.jsonl` | 8 K |
| `2026-11-27_1024_feature-14-bench-set-D.jsonl` | 8 K |
| `2026-11-27_1024_feature-14-bench-set-E.jsonl` | 8 K |
| `2026-11-27_1024_feature-14-bench-set-F.jsonl` | 8 K |
| `2026-11-27_1024_feature-14-bench-set-G.jsonl` | 8 K |
| `2026-11-27_1036_feature-14-report.md` | 8 K |
| `2026-11-27_1057_owner-review-feature-14-and-features-40-34.md` | 4 K |
| `2026-11-27_1105_feature-14-review-bench-set-C.jsonl` | 4 K |
| `2026-11-27_1105_feature-14-review-bench-set-D.jsonl` | 4 K |
| `2026-11-27_1105_feature-14-review-bench-set-E.jsonl` | 4 K |
| `2026-11-27_1105_feature-14-review-bench-set-F.jsonl` | 4 K |
| `2026-11-27_1105_feature-14-review-bench-set-G.jsonl` | 4 K |
| `2026-11-27_1106_feature-40-plan.md` | 16 K |
| `2026-11-27_1119_feature-14-review-and-feature-40-plan.md` | 8 K |
| `2026-11-27_1125_owner-answers-feature-40.md` | 4 K |
| `2026-11-27_1210_feature-40-report.md` | 12 K |
| `2026-11-27_1228_owner-accepts-feature-40-and-plan-34.md` | 4 K |
| `2026-11-27_1239_feature-34-plan.md` | 20 K |
| `2026-11-27_1615_owner-answers-feature-34.md` | 4 K |
| `2026-11-27_1724_feature-34-report.md` | 16 K |
| `2026-11-27_1815_owner-accepts-feature-34-env-rule-and-plan-41.md` | 4 K |
| `2026-11-27_1831_environment-variables.md` | 12 K |
| `2026-11-27_1838_feature-41-plan.md` | 24 K |
| `2026-11-27_1901_owner-answers-feature-41-and-env.md` | 4 K |
| `2026-11-27_1952_feature-41-report.md` | 16 K |
| `2026-11-27_2016_owner-accepts-feature-41-and-settings-fault.md` | 4 K |
| `2026-11-27_2034_settings-fault-proposal.md` | 8 K |
| `2026-11-28_1022_owner-answers-settings-fault-and-plan-21.md` | 4 K |
| `2026-11-28_1147_settings-fault-report.md` | 8 K |
| `2026-11-28_1152_feature-21-plan.md` | 24 K |
| `2026-11-28_1206_owner-accepts-settings-fault-kokoro-start-and-feature-21-go.md` | 8 K |
| `2026-11-28_1353_settings-followups-kokoro-start-feature-21a-report.md` | 16 K |
| `2026-11-28_1409_owner-accepts-followups-and-kokoro-wait-feature-21a-changes.md` | 4 K |
| `2026-11-28_1454_feature-21a-changes-report.md` | 12 K |
| `2026-11-28_1533_owner-accepts-21a-changes-anthropic-and-local-only.md` | 4 K |
| `2026-11-28_1538_anthropic-and-local-only-plan.md` | 4 K |
| `2026-11-28_1555_anthropic-and-local-only-report.md` | 16 K |
| `2026-11-28_1615_owner-three-providers-venice-later.md` | 4 K |
| `2026-11-28_1625_providers-fixed-list-report.md` | 12 K |
| `2026-11-28_1638_owner-accepts-anthropic-only-guarantee-12-network-guard-plan.md` | 4 K |
| `2026-11-28_1643_network-guard-plan-and-two-answers.md` | 12 K |
| `2026-11-28_1707_guarantee-12-merged-and-mission-control-first-build.md` | 12 K |
| `2026-11-28_1748_owner-accepts-fixed-list-guarantee-12-feature-46.md` | 4 K |
| `2026-11-28_1753_owner-accepts-mission-control-first-pass-network-guard-go.md` | 4 K |
| `2026-11-28_1847_network-guard-panel-deleted-send-bubble-report.md` | 12 K |
| `2026-11-28_1924_owner-accepts-guard-panel-send-npm-yes-switches-table-plan-42-45.md` | 4 K |
| `2026-11-28_1941_npm-download-switches-table-and-plan-42-to-45.md` | 28 K |
| `2026-11-28_2017_owner-faults-after-installing-next.md` | 4 K |
| `2026-11-28_2039_fixes-after-install-report-and-plans-1-and-6.md` | 24 K |
| `2026-11-28_2126_owner-answers-items-1-6-r1-r6-tools-and-order.md` | 4 K |
| `2026-11-28_2205_items-1-6-small-words-tools-and-kokoro-trim-report.md` | 16 K |
| `2026-11-29_1150_queue-item-1-answers-merge-and-check-a.md` | 8 K |
| `2026-11-29_1214_queue-item-2-npm-download-merged.md` | 4 K |
| `2026-11-29_1247_queue-item-3-mission-control-screenshots.md` | 8 K |
| `2026-11-29_1320_queue-item-4-voice-blend.md` | 8 K |
| `2026-11-29_1400_queue-item-5-tray-switches.md` | 8 K |
| `2026-11-29_1408_queue-item-6-memory-plan.md` | 16 K |
| `2026-11-29_1432_queue-item-7-tokens-report.md` | 12 K |
| `2026-11-29_1524_queue-item-8a-company.md` | 12 K |
| `2026-11-29_1754_queue-item-8b-self-check.md` | 12 K |
| `2026-11-29_2003_queue-item-8c-laying-out.md` | 8 K |
| `2026-11-29_2058_queue-item-8d-welcome-back.md` | 8 K |
| `2026-11-29_2124_open-questions.md` | 8 K |
| `2026-11-30_0116_queue-item-9-tests-run.md` | 40 K |
| `2026-11-30_0835_queue-item-10-understanding-plan.md` | 20 K |
| `2026-11-30_1021_queue-summary.md` | 8 K |
| `2026-11-30_1541_queue2-item-1-small-things.md` | 8 K |
| `2026-11-30_1633_queue2-item-2-features-42-to-45-merged.md` | 8 K |
| `2026-11-30_1748_queue2-item-3-memory.md` | 12 K |
| `2026-11-30_1932_queue2-item-4-tokens.md` | 12 K |
| `2026-11-30_2159_queue2-item-5-recogniser-bench-tr.swift` | 4 K |
| `2026-11-30_2159_queue2-item-5-recogniser-bench.mjs` | 4 K |
| `2026-11-30_2218_queue2-item-5-understanding.md` | 20 K |
| `2026-11-30_2258_queue2-item-6-catalogue-plan.md` | 28 K |
| `2026-12-01_1247_queue2-item-7-claude-checks.md` | 12 K |
| `2026-12-01_1336_queue2-summary.md` | 12 K |
| `2026-12-01_1559_merge-1-memory.md` | 4 K |
| `2026-12-01_1700_merge-2-tokens.md` | 8 K |
| `2026-12-01_1755_merge-3-understanding.md` | 8 K |
| `2026-12-01_1846_typed-24-hour-time.md` | 4 K |
| `2026-12-01_1918_step-a-bench.md` | 12 K |
| `2026-12-01_1918_step-a-local-before.json` | 28 K |
| `2026-12-01_2332_step-b-hearing.md` | 12 K |
| `2026-12-02_1010_merge-hearing-orb-flake-memory-line.md` | 4 K |
| `2026-12-02_1022_meaning-model-bench-plan.md` | 16 K |
| `2026-12-02_1135_meaning-model-bench.md` | 20 K |
| `2026-12-02_1953_end-to-end-pass-on-next.md` | 32 K |
| `2026-12-02_2013_fixes-after-pass-plan.md` | 12 K |
| `2026-12-02_2146_fixes-after-pass.md` | 16 K |
| `2026-12-02_2210_watchdog-plan.md` | 8 K |
| `2026-12-02_2253_jarvis-plan-differences.md` | 8 K |
| `2026-12-02_2254_answers-and-bundled-port.md` | 4 K |
| `2026-12-02_2255_local-route-report.md` | 8 K |
| `2026-12-02_fixes-after-pass`/ | 24 K |
| `2026-12-02_local-route`/ | 100 K |
| `2026-12-02_meaning-bench`/ | 432 K |
| `2026-12-03_0751_turn-1-merge-and-plan-answers.md` | 8 K |
| `2026-12-03_0913_turn-2-watchdog.md` | 8 K |
| `2026-12-03_1117_watchdog-merged-line-follows-setting.md` | 4 K |
| `2026-12-03_1135_recordings-helper-plan.md` | 4 K |
| `2026-12-03_1222_recordings-helper.md` | 8 K |
| `2026-12-03_1241_turn-3-local-route-plan.md` | 8 K |
| `2026-12-03_1409_turn-3-local-route.md` | 12 K |
| `2026-12-03_1612_turn-3-merged-round-1-closed.md` | 4 K |
| `2026-12-03_1635_round-2-item-1-claude-before.md` | 8 K |
| `2026-12-03_1931_round-2-item-1-fixes.md` | 12 K |
| `2026-12-03_2000_round-2-item-2-catalogue.md` | 8 K |
| `2026-12-03_2309_round-2-item-3-core-set.md` | 12 K |
| `2026-12-03_round-2-item-1`/ | 156 K |
| `2026-12-03_round-2-item-2`/ | 56 K |
| `2026-12-03_round-2-item-3`/ | 460 K |
| `2026-12-03_turn-3`/ | 516 K |
| `2026-12-04_1054_round-2-item-3-answers.md` | 16 K |
| `2026-12-04_1122_round-2-item-3-answers-2.md` | 8 K |
| `2026-12-04_1217_round-2-item-3-h9.md` | 8 K |
| `2026-12-04_1245_round-2-item-4-memory.md` | 8 K |
| `2026-12-04_1517_round-2-item-4-merge-and-h9.md` | 12 K |
| `2026-12-04_1555_round-2-item-5-missing-piece.md` | 12 K |
| `2026-12-04_2014_round-2-item-6-no-model.md` | 12 K |
| `2026-12-04_2244_round-2-item-7-feature-39.md` | 12 K |
| `2026-12-04_round-2-item-3-answers-2`/ | 124 K |
| `2026-12-04_round-2-item-3-h9`/ | 648 K |
| `2026-12-04_round-2-item-4`/ | 596 K |
| `2026-12-04_round-2-item-4-merge-and-h9`/ | 900 K |
| `2026-12-04_round-2-item-5`/ | 436 K |
| `2026-12-04_round-2-item-6`/ | 200 K |
| `2026-12-04_round-2-item-7`/ | 216 K |
| `2026-12-04_round-2-item-8`/ | 292 K |
| `2026-12-05_0941_round-2-item-8-local-groups.md` | 12 K |
| `2026-12-05_1100_round-2-item-8-measured-again.md` | 8 K |
| `2026-12-05_1453_round-2-item-9-end-to-end-pass.md` | 24 K |
| `2026-12-05_1735_round-2-fixes-after-pass-2.md` | 12 K |
| `2026-12-05_2028_round-2-summary.md` | 20 K |
| `2026-12-05_round-2-fixes-after-pass-2`/ | 248 K |
| `2026-12-05_round-2-item-8b`/ | 1.9 M |
| `2026-12-05_round-2-item-9`/ | 712 K |
| `2026-12-05_round-2-schema-and-limits`/ | 204 K |
| `2026-12-05_round-2-schema-and-limits.zip` | 40 K |
| `2026-12-06_1440_round-3-item-1-natural-answers.md` | 12 K |
| `2026-12-06_1545_round-3-item-2-plan-voice-yes-for-pi-and-worded-questions.md` | 20 K |
| `2026-12-06_1936_round-3-item-2-voice-yes-built.md` | 16 K |
| `2026-12-06_2046_round-3-item-2-answers.md` | 16 K |
| `2026-12-06_2047_round-3-item-3-plan-venice-and-choosing-models.md` | 20 K |
| `2026-12-06_2351_round-3-item-3-step-1-models-chosen.md` | 16 K |
| `2026-12-06_round-3-item-1`/ | 292 K |
| `2026-12-06_round-3-item-2`/ | 548 K |
| `2026-12-06_round-3-item-3-step-1`/ | 412 K |
| `2026-12-07_1027_round-3-item-3-step-1-answers.md` | 8 K |
| `2026-12-07_1029_round-3-item-4-plan-settings-files-and-one-root.md` | 20 K |
| `2026-12-07_1206_round-3-item-5-plan-mission-control-tidier.md` | 16 K |
| `2026-12-07_1225_round-3-item-6-plan-the-table-that-learns.md` | 16 K |
| `2026-12-07_1408_round-3-item-5-mission-control-built.md` | 12 K |
| `2026-12-07_1734_round-3-item-6-shapes-built-stopped-before-merge.md` | 12 K |
| `2026-12-07_1922_round-3-item-6-merged.md` | 4 K |
| `2026-12-07_2026_round-3-item-3-step-2-local-models-and-rating.md` | 8 K |
| `2026-12-07_2142_round-3-item-3-step-3-keychain.md` | 4 K |
| `2026-12-07_round-3-item-3-answers`/ | 276 K |
| `2026-12-07_round-3-item-3-step-2-benches`/ | 164 K |
| `2026-12-07_round-3-item-3-step-3-benches`/ | 160 K |
| `2026-12-07_round-3-item-5-benches`/ | 132 K |
| `2026-12-07_round-3-item-6-benches`/ | 352 K |
| `2026-12-07_round-3-item-6-measurement`/ | 60 K |
| `2026-12-08_0229_round-3-run-tests-robust-and-venice-step-4-commands.md` | 12 K |
| `2026-12-08_1515_round-3-item-3-step-4-venice.md` | 16 K |
| `2026-12-08_2219_round-3-item-4-one-root.md` | 16 K |
| `2026-12-08_robust-run-tests-benches`/ | 168 K |
| `2026-12-08_round-3-item-3-step-4-venice`/ | 348 K |
| `2026-12-08_round-3-item-3-step-4-venice.zip` | 56 K |
| `2026-12-08_round-3-item-4-answers`/ | 984 K |
| `2026-12-08_round-3-item-4-answers.zip` | 160 K |
| `2026-12-08_round-3-item-4-one-root`/ | 180 K |
| `2026-12-09_0515_round-3-item-4-answers-and-round-3-summary.md` | 20 K |
| `2026-12-09_1030_mission-new-look-plan.md` | 20 K |
| `2026-12-09_1245_mission-new-look-build.md` | 8 K |
| `2026-12-09_1435_new-look-corrections-and-merge.md` | 4 K |
| `2026-12-09_1935_follow-ups.md` | 12 K |
| `2026-12-10_0050_follow-ups-review.md` | 16 K |
| `2026-12-10_1234_follow-ups-second-review-and-merge.md` | 12 K |
| `2026-12-10_1524_item-1-claims-level.md` | 8 K |
| `2026-12-10_1651_item-2-field-answers.md` | 8 K |
| `2026-12-10_1833_item-3-answers-and-meaning-table.md` | 12 K |
| `2026-12-10_1856_item-4-facts-for-the-local-model.md` | 8 K |

## 7. What is open in round 5, and what no report says

### Open

**Steps:**

- **T4:** done 2026-12-22, and part 3 is accepted.
  - The steps for the Air were revised in `72354a1`. They wait for the owner's yes, and then his install.
  - T4 is not yet marked accepted in `docs/ROUND-5.md`.
- **T5:** plan accepted 2026-12-20, not built. The mini has written what changes in it now that the mini builds
  (`ece3db8`, on `origin/mini` only).
- **T6:** open, needs T5 merged.
- **T7:** open, needs T6 accepted.
- **After T6:** the setup guide's restyle.

**BROKEN, in `round-2`'s `docs/BROKEN.md`:**

- Open: 1, 2, 14, 32, 33, 35, 45 and 46.
- Open, not to fix now: 36, 37 and 42.
- Fixed in the T5 build: 38 and 39.
- The mini's file also has M1 to M37 (M3 goes with Windows, M4 and M5 wait for the rename, M37 is for T5).

**On the owner's side:**

- the two Venice runs: `venice-all.sh 7d56fd2 f17a426` and `venice-all.sh 3b9c328 99459b9`;
- the spoken checks of E7-live.md, now also at the end of T4-his-mac.md.

### What no report says

**The Air:**

- **Bench leftovers:** 9 folders `/tmp/both-*`, from the bench runs of 2026-12-22 15:10 to 16:00, were not
  deleted. Claude's transcripts for them in `~/.gg/claude-code/config/projects/` are gone (0 left).
- **Scratch scripts in `/tmp`,** lost at the next restart, none needed by the repository:
  - the measuring scripts of T3 and T4 (`t3-testall.sh`, `t4-testall.sh`, `t4p3-testall.sh`, `t3-claude.sh`,
    `t4-claude-daily.sh`, `t4p3-claude-daily.sh`, `e7-claude.sh`, `m-claude.sh`, `m-testall.sh`, `b43-200.sh`);
  - `dcmp.mjs`, which compares Claude's daily runs against several bases;
  - report drafts (`/tmp/t4/report-part2.md`, `report-part3.md`, `/tmp/T4-his-mac.backup.md`).
- **The measuring logs** of T3, T4 and T4 part 3 are in `~/Documents/roamies-reports/{t3,t4,t4p3}` (section 6).
  The baselines they give:
  - local 247/263 (O15 is BROKEN 45);
  - Claude daily 96/98 (K10, O4);
  - Claude full 208/219.
- **Slips in tool output:** twice an address appeared in the Air session's own tool output, once on 2026-12-22 and
  once on 2026-12-24 while counting the authors for section 1. Neither is in any file or commit, and the reports'
  email check gives 0.

**The code:**

- **Small things found and not fixed:**
  - the comment at `bench/both.mjs:168`;
  - `~/.gg` and old names hardcoded in `bench/run.mjs`, `relay.mjs`, `pitest.mjs`, `realrun.sh` and `tokens.mjs`;
  - the anaconda path at `bench/local/server.sh:8`;
  - `cargo xwin check` not run for `voice-win` since the rename.
- **The first build signed with a real certificate** has not been made anywhere. `signing-identity.sh` is tested
  only with stand-ins: no certificate or keychain was made on the Air.
  - The mini makes its own `Ladoa Local` certificate at T6. Its private key is never exported.
- **Two load flakes:** under load (`test:all` while the old app ran), `answerwindow-run.test.mjs:157` and
  `owneronly.test.mjs:83` failed once. Each passed 3 of 3 alone (T4.md §6.1).
