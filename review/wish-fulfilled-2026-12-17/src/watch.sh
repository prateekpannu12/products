#!/bin/bash
# Render-job monitor: prints progress every ~500 frames, any page error, and a final line when the
# render process exits (success or death).  usage: src/watch.sh <piece>
cd "$(dirname "$0")/.." || exit 1
p="$1"; log=".build/$p.render.log"; last=""
while pgrep -f "[n]ode src/render.mjs $p" >/dev/null; do
  l=$(grep -E "frame [0-9]*[05]00/|ERROR" "$log" | tail -1)
  if [ "$l" != "$last" ]; then echo "$l"; last="$l"; fi
  sleep 10
done
echo "$p render process exited; last log lines:"
tail -2 "$log"
