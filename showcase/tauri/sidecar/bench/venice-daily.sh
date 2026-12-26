#!/bin/bash
# Round 4, step E1: the daily jobs (sets J, K and O) on Venice's route, three runs, as the local model and Claude's
# route ran them. The owner runs it in Terminal, with the lid open:
#
#   bash showcase/tauri/sidecar/bench/venice-daily.sh <commit>           the three daily sets, J, K and O
#   bash showcase/tauri/sidecar/bench/venice-daily.sh <commit> J         one of them (E2 asks for J, to-dos and reminders)
#   bash showcase/tauri/sidecar/bench/venice-daily.sh <commit> Q         round 4, E6b: tags and projects in Super Productivity
#   bash showcase/tauri/sidecar/bench/venice-daily.sh <commit> S         round 4, E6c: what is still open in docs/BROKEN.md
#   bash showcase/tauri/sidecar/bench/venice-daily.sh <commit> T         round 4, E6d: pi on every route, and the must-nots
#
# The owner, 2026-12-25: his run read the working folder while it was being edited, and 57 tasks failed with "apps is not
# defined". It runs the commit named, app and bench, from a temporary checkout of its own, removed at the end.
#
# One run is one set, under the 40-request cap, three times over: nine runs, at most 360 requests, far fewer in
# practice because code answers many tasks. The key is read from the Keychain through the installed app's helper
# (secret-get venice), never printed or written; the list of models is read once per run, then only
# POST /api/v1/chat/completions to api.venice.ai. Nothing of his is read or written: the sets' own made-up to-dos,
# notes and clock, and the stand-in tools.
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
COMMIT=""; [ $# -gt 0 ] && ! [[ "$1" =~ ^[A-Z]$ ]] && COMMIT=$(git -C "$REPO" rev-parse --short --verify -q "$1^{commit}")
if [ -z "$COMMIT" ]; then echo "usage: bash $0 <commit> [sets]   (a commit, then sets such as J K O). Nothing was run."; exit 2; fi
shift
SETS_WANTED="${*:-J K O}"
TOP=$(mktemp -d); trap 'rm -rf "$TOP"' EXIT
git -C "$REPO" archive "$COMMIT" showcase/tauri/sidecar | tar -x -C "$TOP" || exit 1
HERE="$TOP/showcase/tauri/sidecar"; ln -s "$REPO/showcase/tauri/sidecar/node_modules" "$HERE/node_modules"
if ! grep -qF "from './owneronly.mjs'" "$HERE/bench/both.mjs"; then echo "$COMMIT's bench is older than the owner's guard (bench/owneronly.mjs), so its runs can't be logged. Nothing was run."; exit 2; fi
OUT="${OUT:-$HOME/Documents/roamies-reports/e1-venice/$(date +%Y%m%d-%H%M)}"
mkdir -p "$OUT"
echo "the sets $SETS_WANTED on venice, three runs; commit $COMMIT, in its own checkout; outputs in $OUT"
caffeinate -s -i -w $$ &
for i in 1 2 3; do
  for S in $SETS_WANTED; do
    L="$OUT/run$i-$S.log"
    : > "$L"
    (cd "$HERE" && ROUTE=venice MODEL=qwen-4-35b-a3b THINK=low MAX=40 SETS=$S OUT="$OUT/run$i" LOG="$L" node bench/both.mjs 2>>"$L")
    echo "run $i $S: exit $?"
    grep -hE '^(SET|TOTAL|STOP)|Error' "$L" | cut -c1-300 | sed 's/^/  /'
    if grep -q '^STOP at' "$L"; then echo "Stopped: a request failed on the key. Nothing more is run."; exit 2; fi
  done
done
echo
echo "runs cut short by the cap (should be none):"; grep -h '^STOP before' "$OUT"/run*.log || echo "  none"
echo "errors in the logs (should be none):"; log_errors "$OUT"/run*.log
echo
echo "the task table, three runs together:"
(cd "$HERE" && node bench/daily-table.mjs "$OUT")
}
main "$@"; exit $?
