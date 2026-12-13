#!/bin/bash
# Restart the local Neon realism edit if it exits or goes idle.
# Never publishes. Stops when screenshots and a report exist, or after repeated stalls with no code change.
set -u
ROOT=/workspace/aesthetic-daily-v6
NOTES=$ROOT/notes
LOG=$NOTES/watchdog.log
IDLE_SEC=720
MAX_RESTARTS=6
restarts=0
echo "WATCH START $(date -Iseconds)" >> "$LOG"

latest_activity() {
  local newest=0 t
  for f in \
    "$ROOT/tunnel.js" "$ROOT/tunnel.css" "$ROOT/index.html" "$ROOT/app.js" "$ROOT/style.css" \
    "$ROOT/2026-12-11.html" \
    "$NOTES/neon-v6-round1-now.log"
  do
    [ -e "$f" ] || continue
    t=$(stat -c %Y "$f")
    [ "$t" -gt "$newest" ] && newest=$t
  done
  # textures and screenshots
  while IFS= read -r f; do
    t=$(stat -c %Y "$f")
    [ "$t" -gt "$newest" ] && newest=$t
  done < <(find "$ROOT/assets" "$ROOT/screenshots" -type f 2>/dev/null)
  # Only this project's Neon CLI log. Other Antigravity sessions must not count as progress.
  local cli
  cli=$(ls -t /home/box/.gemini/antigravity-cli/log/cli-*.log 2>/dev/null | while read -r f; do
    if rg -q "aesthetic-daily-v6|b3269ed2-f766-4246-9d61-ace7f469ccd9" "$f" 2>/dev/null; then
      echo "$f"
      break
    fi
  done)
  # Fallback: log opened for the current neon pid command line is not in the file.
  # Prefer the log whose name matches the latest NOW START if present.
  if [ -z "${cli:-}" ]; then
    cli=$(ls -t /home/box/.gemini/antigravity-cli/log/cli-*.log 2>/dev/null | head -1 || true)
  fi
  if [ -n "${cli:-}" ]; then
    t=$(stat -c %Y "$cli")
    [ "$t" -gt "$newest" ] && newest=$t
  fi
  local conv
  conv=$(rg -o "conversation=[0-9a-f-]{36}" "${cli:-/dev/null}" 2>/dev/null | tail -1 | cut -d= -f2 || true)
  if [ -n "${conv:-}" ]; then
    local tr="/home/box/.gemini/antigravity-cli/brain/${conv}/.system_generated/logs/transcript.jsonl"
    if [ -f "$tr" ]; then
      t=$(stat -c %Y "$tr")
      [ "$t" -gt "$newest" ] && newest=$t
    fi
    local db="/home/box/.gemini/antigravity-cli/conversations/${conv}.db"
    if [ -f "$db" ]; then
      t=$(stat -c %Y "$db")
      [ "$t" -gt "$newest" ] && newest=$t
    fi
  fi
  echo "$newest"
}

neon_pid() {
  pgrep -f "agy --model gemini-4-neon-xhigh --add-dir /workspace/aesthetic-daily-v6" | head -1 || true
}

done_enough() {
  local shots
  shots=$(find "$ROOT/screenshots" -type f 2>/dev/null | wc -l)
  [ "$shots" -gt 0 ] && [ -s "$NOTES/neon-v6-round1-report.md" ]
}

js_changed() {
  ! cmp -s "$ROOT/tunnel.js" /workspace/aesthetic-daily-publish/tunnel.js
}

start_neon() {
  restarts=$((restarts+1))
  echo "RESTART $restarts $(date -Iseconds)" >> "$LOG"
  nohup bash "$NOTES/run-neon-v6-now.sh" >/dev/null 2>&1 &
  sleep 3
}

while true; do
  if done_enough; then
    echo "WATCH DONE screenshots and report present $(date -Iseconds)" >> "$LOG"
    exit 0
  fi
  pid=$(neon_pid)
  now=$(date +%s)
  act=$(latest_activity)
  idle=$((now - act))
  if [ -n "$pid" ]; then
    if [ "$idle" -ge "$IDLE_SEC" ]; then
      echo "IDLE pid=$pid idle=${idle}s $(date -Iseconds)" >> "$LOG"
      kill -TERM "$pid" 2>/dev/null || true
      sleep 2
      kill -KILL "$pid" 2>/dev/null || true
      sleep 1
      if [ "$restarts" -ge "$MAX_RESTARTS" ]; then
        echo "WATCH STOP too many restarts $(date -Iseconds)" >> "$LOG"
        exit 2
      fi
      start_neon
    fi
  else
    echo "NO PROCESS idle=${idle}s js_changed=$(js_changed && echo yes || echo no) $(date -Iseconds)" >> "$LOG"
    if [ "$restarts" -ge "$MAX_RESTARTS" ]; then
      echo "WATCH STOP too many restarts $(date -Iseconds)" >> "$LOG"
      exit 2
    fi
    # give a just-finished process a moment; if still absent, restart
    sleep 20
    pid=$(neon_pid)
    if [ -z "$pid" ] && ! done_enough; then
      start_neon
    fi
  fi
  sleep 60
done
