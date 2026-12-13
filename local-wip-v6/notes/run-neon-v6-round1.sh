#!/bin/bash
set -euo pipefail
cd /workspace/aesthetic-daily-v6
OUTDIR=/workspace/aesthetic-daily-v6/notes
PROMPT=$(cat notes/neon-v6-round1-brief.md)
PROMPT="$PROMPT

请务必打开并阅读这些本地图片后再动手改：
1. /workspace/aesthetic-daily-review-realism/baseline/desktop-start.png
2. /workspace/aesthetic-daily-review-realism/baseline/mobile-start.png
3. /workspace/aesthetic-daily-review-realism/baseline/frag-left-wall.png
4. /workspace/aesthetic-daily-review-realism/baseline/frag-floor.png
5. /workspace/aesthetic-daily-review-realism/baseline/frag-ceiling-light.png
6. /workspace/aesthetic-daily-review-realism/baseline/frag-poster.png
7. /workspace/aesthetic-daily-review-realism/baseline/desktop-before-open.png
8. /workspace/aesthetic-daily-review-realism/baseline/desktop-open-80ms.png
9. /workspace/aesthetic-daily-review-realism/baseline/desktop-open-settled.png
10. /workspace/aesthetic-daily-pipeline/ref-tunnel/big-01.jpg
11. /workspace/aesthetic-daily-v6/notes/codex-realism-review.md
"
echo "START $(date -Iseconds)" > "$OUTDIR/neon-v6-round1.err"
agy --model gemini-4-neon-xhigh \
  --add-dir /workspace/aesthetic-daily-v6 \
  --add-dir /workspace/aesthetic-daily-review-realism \
  --add-dir /workspace/aesthetic-daily-pipeline/ref-tunnel \
  --dangerously-skip-permissions \
  -p "$PROMPT" > "$OUTDIR/neon-v6-round1.log" 2>> "$OUTDIR/neon-v6-round1.err"
EC=$?
echo "EXIT:$EC" >> "$OUTDIR/neon-v6-round1.err"
echo "END $(date -Iseconds)" >> "$OUTDIR/neon-v6-round1.err"
exit $EC
