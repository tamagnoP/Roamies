#!/bin/bash
# Round 4, step E1: the daily jobs (sets J, K and O) on Venice's route, three runs, as the local model and Claude's
# route ran them. The owner runs it in Terminal, with the lid open:
#
#   bash showcase/tauri/sidecar/bench/venice-daily.sh          the three daily sets, J, K and O
#   bash showcase/tauri/sidecar/bench/venice-daily.sh J        one of them (E2 asks for J, to-dos and reminders)
#   bash showcase/tauri/sidecar/bench/venice-daily.sh Q        round 4, E6b: tags and projects in Super Productivity
#   bash showcase/tauri/sidecar/bench/venice-daily.sh S        round 4, E6c: what is still open in docs/BROKEN.md
#   bash showcase/tauri/sidecar/bench/venice-daily.sh T        round 4, E6d: pi on every route, and the must-nots
#
# One run is one set, under the 40-request cap, three times over: nine runs, at most 360 requests, far fewer in
# practice because code answers many tasks. The key is read from the Keychain through the installed app's helper
# (secret-get venice), never printed or written; the list of models is read once per run, then only
# POST /api/v1/chat/completions to api.venice.ai. Nothing of his is read or written: the sets' own made-up to-dos,
# notes and clock, and the stand-in tools.
set -u
SETS_WANTED="${*:-J K O}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${OUT:-$HOME/Documents/roamies-reports/e1-venice/$(date +%Y%m%d-%H%M)}"
mkdir -p "$OUT"
echo "the daily sets J, K and O on venice, three runs; outputs in $OUT"
caffeinate -s -i -w $$ &
for i in 1 2 3; do
  for S in $SETS_WANTED; do
    L="$OUT/run$i-$S.log"
    (cd "$HERE" && ROUTE=venice MODEL=qwen-4-35b-a3b THINK=low MAX=40 SETS=$S OUT="$OUT/run$i" node bench/both.mjs > "$L" 2>&1)
    echo "run $i $S: exit $?"
    grep -hE '^(SET|TOTAL|STOP)|Error' "$L" | cut -c1-300 | sed 's/^/  /'
    if grep -q '^STOP at' "$L"; then echo "Stopped: a request failed on the key. Nothing more is run."; exit 2; fi
  done
done
echo
echo "runs cut short by the cap (should be none):"; grep -h '^STOP before' "$OUT"/run*.log || echo "  none"
echo "errors in the logs (should be none):"; grep -lE '"venice_failed"|Error' "$OUT"/run*.log || echo "  none"
echo
echo "the task table, three runs together:"
(cd "$HERE" && node bench/daily-table.mjs "$OUT")
