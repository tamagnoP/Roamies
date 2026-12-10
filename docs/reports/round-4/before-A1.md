# Before A1: the local route's claim check, facts for the local route, and ROUND-4.md

Written 2026-12-10 20:16. This is not a ROUND-4 step: it is the owner's last request before A1. **No step of
ROUND-4.md was started.**

**Kind of stop: owner's yes.** Claude's bench could not run, because the bench's Claude sign-in has expired. So nothing is
merged yet, and `docs/ROUND-4.md` is not committed yet (it goes in with that merge).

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
