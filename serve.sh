#!/bin/bash
cd "$(dirname "$0")"

# find a free port starting at 8000
PORT=8000
while lsof -i:$PORT &>/dev/null; do
  PORT=$((PORT + 1))
done

URL="http://localhost:$PORT/study.html"
echo "Starting prep dashboard → $URL"
echo "Progress saved to: $(pwd)/progress.json"
echo "Ctrl+C to stop"
(sleep 0.8 && open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null &) &
python3 server.py $PORT
