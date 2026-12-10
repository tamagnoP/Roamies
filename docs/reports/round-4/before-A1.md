# Before A1: the local route's claim check, facts for the local route, and ROUND-4.md

Written 2026-12-10 20:16. This is not a ROUND-4 step: it is the owner's last request before A1. **No step of
ROUND-4.md was started.**

**Kind of stop: owner's yes** (updated 22:40, see "Second part" at the end). Claude's bench still can't run: the bench's
sign-in fails as before. So nothing is merged yet, and `docs/ROUND-4.md` is not committed yet. It now has the two new
rules and goes in with that merge.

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

