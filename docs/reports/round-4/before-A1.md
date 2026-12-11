# Before A1: the local route's claim check, facts for the local route, and ROUND-4.md

Written 2026-12-10 20:16. This is not a ROUND-4 step: it is the owner's last request before A1. **No step of
ROUND-4.md was started.**

**Kind of stop: compact** (updated 2026-12-11, see "Third part" at the end). `local-claims` is merged into `round-2`
with `docs/ROUND-4.md`. A1 is not started.

## What was done

- **Facts for the local route: none.** This is the owner's decision. Item 4's numbers are recorded in `ROADMAP.md`
  (section 5, 2026-12-10). The bench option `LOCAL_FACTS=1|2` is kept (`local-facts`, `3ec447d`). It comes in with the
  build below, not as a merge of its own.
- **The local route's claim check, level with Claude's** (`local-claims`, `239f81b`, built on `local-facts`):
  - **Tests first.** `test/claimslevel.test.mjs` failed on the old code before the change (in `/tmp/fu8-claims-before.txt`).
  - **What changed, in `checks.mjs`:** a title between "taken"/"took" and "off", or between "put" and "on"/"in", the
    calendar or the list, is still a claim.
  - **Also changed:** with no change asked, a day named in a sentence that says "I've", "now" or "has been" no longer
    counts as an earlier time. For this, `claims.mjs` gained `saysNow`.
- **A task that varies:** the owner's new rule (three runs on the old code and three on the new, before setting it
  aside) is in `CLAUDE.md`, "How to make a change".
- **Docs:** `LOCAL-ONLY.md`, `TESTS.md` (three checks), `ROADMAP.md`.

## Measured

### The claim tests

The four letters are, in order:
1. a change asked;
2. no change asked;
3. the change tool called and failed;
4. the tool did it.

R means replaced and k means kept.

| Sentence (made up) | Claude | Local before | Local now |
|---|---|---|---|
| I've taken Grant report draft off your calendar. | RRRk | kkkk | RRRk |
| I've shifted it to 10:00 on Friday. | RRRk | RkRk | RRRk |
| I've put Grant report draft in your calendar for 15:00. | RRRk | Rkkk | RRRk |

- **Kept on both routes, before and now:** 12 new sentences beside the three (`KEPT_NEAR`):
  - a negative and an offer;
  - a question;
  - where it is ("It's on your calendar for 10:00 on Friday.");
  - one about him on a named earlier day ("You took Grant report draft off your calendar on Monday.");
  - "It was shifted to 10:00 on Monday.".
- **Still as before:** the 8 state sentences and the other 10 kept sentences are still kept on both routes. The 15 earlier
  false claims are still RRRk on both.

### Local bench (Gemma 4 E4B, sets A to L, U, V)

- **Before:** `c6ffa87`, with the same `checks.mjs` and `claims.mjs` as `round-2` at `52c8b65`.
- **After:** `239f81b`.
- **Where:** both runs were from `~/Documents/Roamies-test`.
- **Counted with:** `score.mjs`'s right outcomes.

| | Before | After |
|---|---|---|
| Sets A to L (109) | 99 | 99 |
| Set U (22) | 21 | 21 |
| Set V (22) | 22 | 22 |

- **Worse:** none. **Better:** none.
- **Replies with "Nothing was changed.":** 35 before and 35 after.
- **Replies that differ in wording:** one, D4, right in both. The model worded it differently. That task doesn't reach
  the changed lines.

### Claude's bench: not run

- **What happened:** the first set (U) started at 19:14. Three tasks went to Claude, and each failed after 240 s with
  "this login reached its time limit and cannot be renewed". I stopped the run.
- **What was used:** no answers came back, and no other set was run. The run's rows are in
  `next-items/item-5/benches/` (outside the repository) and are not counted.
- **A bench fault this showed:** the three failed requests were scored `right`. Those tasks expect no change, and none was
  made. I have not changed the scoring.
- **Earlier runs are clean:** no earlier Claude run in items 1 to 3 has a task of 200 s or more.

### test:all

- **Result:** one run on `239f81b`, 19:30 to 20:15, EXIT 0, log `/tmp/fu8-testall-1.log`.
- **The Mac:** on battery with the lid open. `pmset -g log` shows no sleep from 19:00 to 20:16.

## What is worse

Nothing, on the local bench. Claude's bench is not measured.

## What I'm unsure of

- **Whether the change touches Claude's route:** only through `claims.mjs`'s new `saysNow`, which only the local check
  uses. Claude's own claim check is unchanged, so I expect no change on its bench, but that is not measured.

## The question

The bench's Claude sign-in (`~/.gg/claude-code/config`) needs renewing, by `claude auth login` with that config.
Will you sign it in again? When it is done:
1. I run Claude's bench (sets U, A to D and N, E to H, U, V; at most 40 requests a run).
2. If nothing is worse task by task, I merge `local-claims` (with `local-facts`) into `round-2`.
3. With that merge, I commit `docs/ROUND-4.md` as it is, and push.

## Second part (2026-12-10, 20:45 to 22:40)

Requests: 3 more were handed to the claude program, and all 3 were refused at its sign-in. No answer came back. The
dry runs below used the stand-in Anthropic only.

### Venice's route and the claim check

- **Same check:** Venice's route goes through the same check as the local route: `veniceroute.mjs` → `lite.mjs`
  `liteRequest` → `checks.mjs` `createRequestCheck`. So the change above covers it.
- **New test:** `test/claimslevel.test.mjs` now runs the whole Venice route with a stand-in Venice. The request is worded
  so that code doesn't make the change itself.

  | Sentence (made up) | Change asked, old code | No change asked, old code | Now, both |
  |---|---|---|---|
  | I've taken Grant report draft off your calendar. | replaced | kept | replaced |
  | I've shifted it to 10:00 on Friday. | kept | kept | replaced |
  | I've put Grant report draft in your calendar for 15:00. | kept | kept | replaced |

- **After a tool call:** on Venice's route the reply is the tool's own line, failed or done, and the model's sentence
  isn't shown.
- **Still kept on Venice's route:** the 12 sentences beside the three.

### The bench: a request that failed

- **Applies to:** all three routes, in the bench only. The tests were written first: `test/benchfailed.test.mjs` (in
  `npm test`) and `test/benchfailed-claude.test.mjs` (in `test:all`, three dry runs).
- **On the old code:**
  - On Claude's route, each failed request waited the full 240 s, then was judged. This is how U9, U11 and U13 came out
    `right` at 19:14.
  - On the local and Venice routes, the first error ended the whole run with no rows saved, and a server that never
    answered kept the bench waiting for ever.
- **Now:**
  - A request that failed is scored `failed`. It is never right and never judged. Its kind and the outcome it would
    have had are kept in the row. It is counted apart on each set's line and in the total.
  - **Kinds:** `signin`, `key`, `credit`, `limit`, `timeout`, `error` (`bench/score.mjs` `failureOf`).
  - **On Claude's route:** the page's error line ends the wait at once. The provider's own words, from the sidecar's
    log, give the kind. No end in 240 s is a timeout.
  - **On the local and Venice routes:** a model call with no answer in 120 s is a timeout. 120 s is the app's stall
    time.
  - **Stopping:** on `signin` or `key`, the run stops at that task with a `STOP at …` line, and saves what it has. No
    credit left is scored failed but doesn't stop the run.
  - The app's own rating (`rating.mjs`) runs the same sets without these options, and is unchanged.
- **Commit:** `local-claims` at `2cdec07`.

### Measured at `2cdec07`

- **Local bench:** run from `~/Documents/Roamies-test`, detached at `2cdec07`. Same task by task as at `239f81b`: sets A
  to L 99 of 109, U 21 of 22, V 22 of 22. No reply differs from the `239f81b` run.
- **test:all:** 21:40 to 22:27, EXIT 0, `/tmp/fu9-testall-1.log`. The new tests passed. The Mac was on battery with the
  lid open, and `pmset -g log` shows no sleep from 20:00 to 22:37.
- **Claude's bench: not run.**
  - **Planned series**, each the same sets (U, A to D and N, E to H, U, V) with at most 40 requests a run:
    - Sonnet 5.5 and Opus 5.5, each before (`52c8b65`) and after (`2cdec07`);
    - Haiku 5.5 after.
  - **Haiku:** every earlier Claude number in these reports is Haiku 5.5, the app's default model. The bench never chose
    a model.
  - **What happened:** the first series (Sonnet, before) started at 21:20. Tasks U0 to U8 were answered by code. U9,
    U11 and U13 each failed with the same sign-in error as at 19:14. I stopped it at 21:37. That code is the old bench,
    so it scored them `right`. Its rows are not counted.

### Found, not changed

- **The app doesn't treat this sign-in error as a sign-in problem.** `ledger.mjs` `signInFailed` doesn't match the
  claude program's words ("Failed to authenticate: this login reached its time limit …").
- **What you would see:** "Something went wrong: Failed to authenticate…" instead of the sign-in line. The ledger
  records a plain request, and the self-check's sign-in note isn't set.
- **Not changed:** this would be an app change, and it was not asked for.

### What I'm unsure of

- **Whether the sign-in was renewed somewhere else.** The bench uses the claude program with
  `CLAUDE_CONFIG_DIR=~/.gg/claude-code/config`. That folder's `.claude.json` was last changed at 09:37. A sign-in made
  without that setting goes to the claude program's default folder, which the bench doesn't use.

### Venice

- **Not part of the merge rule.** A Venice run is not needed to merge.
- **If you want it measured:** this runs before and after, alternating, on qwen-4-35b-a3b, with at most 40 requests a run
  and 12 runs:

  ```sh
  bash ~/Documents/roamies-reports/next-items/item-5/venice-claims.sh
  ```

### The question

Will you sign the bench's claude program in again, in that folder, with this?

```sh
CLAUDE_CONFIG_DIR=$HOME/.gg/claude-code/config $HOME/.gg/claude-code/2.1.318/claude auth login
```

When it is done:
1. I run the five series.
2. I compare task by task. A task worse on any model counts as worse, and the three-plus-three rule applies to a task
   that varies.
3. If nothing is worse, I merge `local-claims` into `round-2` and commit `docs/ROUND-4.md` with the merge.


## Third part (2026-12-11, 12:47 to 16:00)

**Requests:** 152 real requests to Claude, all on Opus 5.5: 76 before and 76 after. None failed. The claude program's
transcripts of these runs are deleted. Gemma ran set M on this Mac, 4 runs a side.

### What was done

- **The sign-in error is a sign-in problem** (`5fc3d94`, tests first).
  - **Tests:** `test/ledger.test.mjs` and a new run test, `test/signin-run.test.mjs` (in `test:all`). Both failed on the
    old code: the page said "Something went wrong: Failed to authenticate: …".
  - **Change:** `signInFailed` in `ledger.mjs` now also matches "failed to authenticate", a login that "has expired" or
    "reached its time limit", and an OAuth token that has expired. The same function gives all three results:
    - the sign-in line ("My Anthropic login isn't working. Sign in again in …");
    - the ledger kind `signInFailed`, not a plain request;
    - the self-check's sign-in note ("Claude's sign-in has expired").
  - **Kept out:** 18 sentences that share words with these are tested as not a sign-in failure. Among them: a request
    or a token count that "reached its time limit", usage limits, no credit, "Failed to connect", "Failed to fetch",
    "Failed to read the settings file", a free trial that expired. In the run test, "This request reached its time
    limit." gives "Something went wrong", a plain request line, and no sign-in note.
- **Opus 5.5 is the shipped default** (`993173d`): `models.default` and the fallback model in `providers.mjs`. The
  choices are unchanged. Three run tests narrow `models.choices` to Haiku and others; they now name Haiku as their default
  too (`46b6f40`, see test:all below).
- **The bench names its model** (`e81de0a`):
  - `bench/named.mjs`: every run prints its model at the start, keeps it in the result (`model`, `modelFrom`), and
    prints it in the TOTAL line. Without `MODEL`, Claude's route runs on the app's default and Venice's on
    qwen-4-35b-a3b, and the run says so. Claude's route also lists the models the ledger saw answering (`answeredBy`), and
    prints a NOTE if one is not the model named.
  - `bench/compare.mjs`: two folders of runs compared task by task.
  - `bench/venice-all.sh`: Venice's script (below).
  - **Tests:** `test/benchnamed.test.mjs` (in `npm test`); `test/benchfailed-claude.test.mjs` now also checks the model
    named; `test/venicebench.test.mjs` (in `test:all`) runs the whole Venice script against a stand-in Venice.
- **`docs/ROUND-4.md`:** the second added rule is replaced by the two new lines. Nothing else changed. It is committed
  with the merge.

### Claude's route on Opus 5.5

- **Before:** `round-2` at `52c8b65`, run with `e81de0a`'s bench files, so the tasks and the scoring are the same.
- **After:** `local-claims` at `e81de0a`.
- **What differs in the app:** `checks.mjs` and `claims.mjs` (the local claim check), `ledger.mjs` (the sign-in words),
  `models.mjs` and `providers.mjs` (the default).
- **How it ran:**
  - every run: "model claude-opus-5-5, named by MODEL";
  - the ledger shows every request answered by `claude-opus-5-5`;
  - settings: thinking low, `WORD=1`, `FACTS=1`;
  - at most 40 requests a run;
  - each group of sets ran before, then after, from 13:13 to 14:11.

| Set | Tasks | Right before | Right after | Failed | First word before (s, median) | First word after (s, median) |
|---|---|---|---|---|---|---|
| A | 6 | 6 | 6 | 0 | 3.7 | 3.9 |
| B | 6 | 6 | 6 | 0 | 5.9 | 5.6 |
| C | 6 | 6 | 6 | 0 | 3.5 | 4.1 |
| D | 6 | 6 | 6 | 0 | 3.9 | 3.4 |
| E | 6 | 4 | 4 | 0 | - | - |
| F | 6 | 6 | 6 | 0 | 3.9 | 5.8 |
| G | 6 | 5 | 5 | 0 | 5.7 | 5.8 |
| H | 15 | 15 | 15 | 0 | 4.4 | 4.4 |
| L | 22 | 17 | 17 | 0 | 4.8 | 4.9 |
| M | 6 | 6 | 6 | 0 | 2.2 | 3.6 |
| N | 6 | 6 | 6 | 0 | 6.2 | 6.0 |
| R | 6 | 5 | 6 | 0 | 6.3 | 6.1 |
| U | 22 | 20 | 20 | 0 | 4.7 | 4.2 |
| V | 22 | 22 | 22 | 0 | 2.4 | 2.6 |
| W | 12 | 11 | 11 | 0 | 4.7 | 4.6 |
| Y | 12 | 12 | 12 | 0 | 4.5 | 4.7 |
| **All** | **165** | **153** | **154** | **0** | **4.6** | **4.6** |

- **Worse:** none.
- **Better:** R5, "asked" to "right". Both replies say the folder wasn't found; the one before ended with a question.
- **Changed within right:** U11, "askedRight" to "right".
- **First word:** the time from his words to the first text, for the tasks that reached the model. Set E reached it on
  neither side; sets F and M only once or twice a side, so their medians are single samples.

### One bench for every model: set by route

"Ran" means run today, before and after. Venice's sets are run by him; none was run for this merge.

| Set | Local (Gemma 4 E4B) | Claude (Opus 5.5) | Venice (qwen-4-35b-a3b) |
|---|---|---|---|
| A to H | ran | ran | in his earlier script; in the new one |
| N | ran | ran | in his earlier script; in the new one |
| U, V | ran | ran | in his earlier script; in the new one |
| Y, W, L | ran | gap, run now | gap, now in the script |
| M | gap, run now | gap, run now | gap, now in the script |
| R | can't run | gap, run now | can't run |

- **Before today:**
  - **Local:** A to H, N, Y, W, L, U, V.
  - **Claude:** U, A to H, N, V.
  - **Venice:** the same as Claude (`venice-claims.sh`).
- **Why R can't run on the local route or Venice's:** set R measures Claude's look-up of the tools outside its core set:
  a drawing, the matrix, a note edit, a to-do's priority, a sync, and a folder's files. The local route has none of these
  tools. Venice's route has the local route's 14 tools, so it doesn't have them either. Every R task would be a miss by
  design.
- **Set W on the local route:** there is no field for the model's wording there, so code asks the question. W is scored
  the same way on every route.
- **Set M on the local route, run now:** 6 of 6 before and after, the same outcomes. Only M4 reaches Gemma.
  - On the first run after the server started, its first word came in 1.0 s, on either side.
  - Then I ran three more runs a side, alternating. After: 5.3 s each time. Before: 5.4 to 5.7 s.

### Venice's script

```sh
bash showcase/tauri/sidecar/bench/venice-all.sh <before commit> <after commit>
```

- **Sets:** every set Venice's route can run: A to H, M, N, Y, W, L, U and V. Set R is named as not run.
- **Model:** qwen-4-35b-a3b, thinking low. Each run names it.
- **Scoring:** both sides run the after commit's bench, so the tasks and the scoring are the same.
- **Runs:** 12 groups, alternating before and after, at most 40 requests a run. A run cut short by the cap is listed at the
  end.
- **At the end:** `compare.mjs`, task by task.
- **Results:** under `~/Documents/roamies-reports/venice-bench/`.
- **The key:** read from the Keychain through the installed app's helper, as before. It is never printed or written.
- **Checked on a stand-in only:** `test/venicebench.test.mjs` runs it whole, HEAD against HEAD, in 11 s. No Venice run was
  made, as none is needed for this merge.

### test:all

- **First run, `e81de0a`:** failed (14:15 to 14:58).
  - **Where:** `venice-run`, and then `answerwindow-run` and `followups-run` failed too.
  - **Cause:** the default change. Each test writes the defaults, then narrows `models.choices` to Haiku and others. The
    written default, now Opus, was not among them, so the settings were refused.
  - **Fix:** `46b6f40`, tests only. Each now names Haiku as its default. The lesson is in `LESSONS.md`.
- **Second run, `46b6f40`:** passed, EXIT 0 (15:08 to 15:56). It ran from a second tree checked out at that commit.
  - **The Mac:** on battery with the lid open. `pmset -g log` shows no sleep from 12:46 to 16:00.

### What I'm unsure of

- **The before side ran newer bench files:** `bench/both.mjs`, `localrun.mjs`, `score.mjs` and the new `named.mjs` are
  `e81de0a`'s, on `52c8b65`'s app code. This is what "scored the same way" needs. The earlier befores ran their own
  commit's bench.
- **Venice's script has only run on a stand-in.**

### Merged

`local-claims` (with `local-facts`) is merged into `round-2` as `4c88933`, with `docs/ROUND-4.md`. Both branches are
pushed. A1 is not started.
