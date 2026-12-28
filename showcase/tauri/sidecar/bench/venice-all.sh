#!/bin/bash
# The owner, 2026-12-11: one bench for every model. Every set Venice's route can run, on qwen-4-35b-a3b, thinking low,
# before and after, at most 40 requests a run. He runs it at the end of each part of docs/ROUND-4.md and when a step
# touches Venice's route, in Terminal, with the lid open:
#
#   bash showcase/tauri/sidecar/bench/venice-all.sh <before commit> <after commit>
#
# The sets: A to H, M, N, Y, W, L, U and V, and I, X and Z (the living table's must-not tasks, 2026-12-25), and a to m (the fresh sentences, 2026-12-26 to 2026-12-28), the same tasks as the local route and Claude's, scored the same way: both
# sides run the AFTER commit's bench (bench/ and its sets) on their own app code. Set R can't run on Venice's route:
# its tasks need the drawing, matrix, note-edit, priority, sync and folder tools, which Venice is not given (the
# owner's decision of 2026-12-10, ROADMAP.md). Each run is one group of sets and stops itself before 40 requests (a
# "STOP before" line names the first task not run); before and after alternate group by group, so both see the same
# hour. 24 runs a side, so at most 1,920 requests in all; far fewer in practice, as code answers many tasks.
# The owner, 2026-12-27: sets I, X and Z take about 1.7 requests a task, so each runs in two halves; whole, they were cut at the cap
# on 2026-12-26, and 20 tasks ran on one side only.
# The key is read from the Keychain through the installed app's helper (secret-get venice), never printed or written;
# the list of models is read once per run, then only POST /api/v1/chat/completions to api.venice.ai. Each commit is
# taken into a temporary folder, removed at the end. At the end: bench/compare.mjs, task by task. A before commit
# that lacks a file, or a name in a file, that the after commit's bench imports is said, with the oldest commit that can be
# the before, and nothing is run (bench/needs.mjs).
set -u
# Read whole before it runs (main, called on the last line), so an edit to this file during a run changes nothing in it.
main() {
# The owner, 2026-12-20: Venice runs are his, and his key is used only when he starts a run. Without his Terminal (standard
# input and output both a terminal) this stops before anything is read; a stand-in address on loopback (VENICE_BASE) is
# the only way around it, for tests (bench/owneronly.mjs, test/owneronly.test.mjs).
if ! [[ "${VENICE_BASE:-}" =~ ^http://127\.0\.0\.1:[0-9]{2,5}$ ]] && ! { [ -t 0 ] && [ -t 1 ]; }; then
  echo "Venice runs are the owner's: only he starts them, from his own Terminal. Nothing was read from the Keychain or sent." >&2
  exit 2
fi
. "$(cd "$(dirname "$0")" && pwd)/log-errors.sh" || { echo "bench/log-errors.sh is not beside this script. Nothing was run."; exit 2; }
REPO="$(cd "$(dirname "$0")/../../../.." && pwd)"
BEFORE=${1:-}; AFTER=${2:-}
if [ -z "$BEFORE" ] || [ -z "$AFTER" ]; then echo "usage: bash $0 <before commit> <after commit>"; exit 2; fi
B=$(git -C "$REPO" rev-parse --short "$BEFORE^{commit}") || exit 2
A=$(git -C "$REPO" rev-parse --short "$AFTER^{commit}") || exit 2
OUT="${OUT:-$HOME/Documents/roamies-reports/venice-bench/$(date +%Y%m%d-%H%M)-$B-$A}"
GROUPS_=(U V A,B C,D E,F G H M N Y W L I0-14 I15-28 X0-13 X14-27 Z0-13 Z14-27 a,h b,c d,e f,g i,j,k l,m)
TB=$(mktemp -d); TA=$(mktemp -d)
trap 'rm -rf "$TB" "$TA"' EXIT
for pair in "$TB:$B" "$TA:$A"; do
  git -C "$REPO" archive "${pair#*:}" showcase/tauri/sidecar | tar -x -C "${pair%%:*}" || exit 1
  ln -s "$REPO/showcase/tauri/sidecar/node_modules" "${pair%%:*}/showcase/tauri/sidecar/node_modules"
done
rm -rf "$TB/showcase/tauri/sidecar/bench" && cp -R "$TA/showcase/tauri/sidecar/bench" "$TB/showcase/tauri/sidecar/bench" || exit 1
# The owner, 2026-12-20: the after commit's bench is the one both sides run; one older than the owner's guard
# (bench/owneronly.mjs) can't keep each run's log while its standard output stays his Terminal.
if ! grep -qF "from './owneronly.mjs'" "$TA/showcase/tauri/sidecar/bench/both.mjs"; then
  echo "after: $A's bench is older than the owner's guard (bench/owneronly.mjs), so its runs can't be logged. Give an after commit from the guard on. Nothing was run."
  exit 2
fi
# The owner, 2026-12-20: a before commit older than a file the after commit's bench imports would fail every run on
# its side. Say which files and stop before anything is run. The before commit is the one of the last Venice run on
# these sets. The check is this script's own (needs.mjs beside it), so it doesn't depend on the after commit having
# it; and a check that could not run stops the script too, never taken as "nothing missing".
LACK=$(node "$(cd "$(dirname "$0")" && pwd)/needs.mjs" "$TB/showcase/tauri/sidecar" 2>/dev/null); NEEDS=$?
if [ $NEEDS -ne 0 ] && { [ $NEEDS -ne 3 ] || [ -z "$LACK" ]; }; then
  echo "The check of the before commit's files could not run (bench/needs.mjs, exit $NEEDS). Nothing was run."
  exit 2
fi
if [ $NEEDS -eq 3 ]; then
  echo "before: $B has no $(echo "$LACK" | awk 'NR > 1 { printf ", " } { printf "%s", $0 }'), which $A's bench imports, so every run on that side would fail."
  CAN=$(node "$(cd "$(dirname "$0")" && pwd)/needs.mjs" --oldest "$REPO" "$B" "$A" 2>/dev/null)
  if [ -n "$CAN" ]; then echo "The oldest commit that can be the before: $(git -C "$REPO" log -1 --format='%h (%ad, %s)' --date=short "$CAN" | cut -c1-160)"; fi
  echo "Give as the before commit the one of the last Venice run on these sets, or a later one. Nothing was run."
  exit 2
fi
mkdir -p "$OUT/before" "$OUT/after"
echo "before: $B, after: $A (both with $A's bench); model qwen-4-35b-a3b, named by MODEL; outputs in $OUT"
echo "set R: not run (Venice is not given its tools)"
caffeinate -s -i -w $$ &
for S in "${GROUPS_[@]}"; do
  for side in before after; do
    T=$TB; [ $side = after ] && T=$TA
    L="$OUT/$side/run-${S//,/}.log"
    : > "$L"
    WHAT=SETS; [[ "$S" =~ [0-9] ]] && WHAT=TASKS # part of a set ("I0-14")
    (cd "$T/showcase/tauri/sidecar" && ROUTE=venice MODEL=qwen-4-35b-a3b THINK=low MAX=40 OUT="$OUT/$side" LOG="$L" env "$WHAT=$S" node bench/both.mjs 2>>"$L")
    echo "$side $S: exit $?"
    grep -hE '^(SET|TOTAL|STOP)|Error' "$L" | cut -c1-300 | sed 's/^/  /'
    if grep -q '^STOP at' "$L"; then echo "Stopped: a request failed on the key. Nothing more is run."; exit 2; fi
  done
done
echo
(cd "$TA/showcase/tauri/sidecar" && node bench/compare.mjs "$OUT/before" "$OUT/after") > "$OUT/compare.md"; MADE=$? # 3: a side is empty, so the comparison was not made
cat "$OUT/compare.md"
echo
echo "runs cut short by the cap (should be none):"; grep -h '^STOP before' "$OUT"/*/run-*.log || echo "  none"
echo "errors in the logs (should be none):"; log_errors "$OUT"/*/run-*.log
return $MADE
}
main "$@"; exit $?
