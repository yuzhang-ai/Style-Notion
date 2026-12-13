#!/bin/bash
set -u
OUTDIR=/workspace/aesthetic-daily-v6/notes
PROMPT=$(cat "$OUTDIR/neon-v6-round1-now.md")
echo "NOW START $(date -Iseconds)" >> "$OUTDIR/neon-v6-round1.err"
cd /workspace/aesthetic-daily-v6
agy --model gemini-4-neon-xhigh \
  --add-dir /workspace/aesthetic-daily-v6 \
  --add-dir /workspace/aesthetic-daily-review-realism \
  --add-dir /workspace/aesthetic-daily-pipeline/ref-tunnel \
  --dangerously-skip-permissions \
  --print-timeout 25m \
  -p "$PROMPT" > "$OUTDIR/neon-v6-round1-now.log" 2>> "$OUTDIR/neon-v6-round1.err"
EC=$?
echo "NOW EXIT:$EC $(date -Iseconds)" >> "$OUTDIR/neon-v6-round1.err"
exit $EC
