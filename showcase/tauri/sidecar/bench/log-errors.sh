# Sourced by venice-all.sh and venice-daily.sh. The owner, 2026-12-25: 57 tasks failed with "apps is not defined" and the
# summary said "errors in the logs: none", because a failed task's row holds no "Error". log_errors <logs…> names each log
# with an error: a crash, a request Venice refused, or a task that failed on an error, with how many tasks and what it was.
log_errors() {
  local f n why any=0
  for f in "$@"; do
    [ -f "$f" ] || continue
    n=$(grep -cE '"outcome":"failed","failure":\{"kind":"error"' "$f")
    if [ "$n" -gt 0 ]; then
      why=$(grep -oE '"failure":\{"kind":"error","message":"([^"\\]|\\.)*"' "$f" | sed -E 's/.*"message":"(.*)"$/\1/' | sort | uniq -c | sort -rn | sed -E 's/^ *[0-9]+ //' | cut -c1-120 | awk 'NR > 1 { printf "; " } { printf "%s", $0 }')
      echo "  $f: $n task$([ "$n" = 1 ] || echo s) failed ($why)"; any=1
    elif grep -qE '"venice_failed"|Error' "$f"; then
      echo "  $f: $(grep -m1 -E '"venice_failed"|Error' "$f" | cut -c1-160)"; any=1
    fi
  done
  [ $any = 1 ] || echo "  none"
}
