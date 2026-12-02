#!/bin/bash
# Double-click to start the Move Mentor. Close this window to stop it.
cd "$(dirname "$0")"
PORT=8765
# Stop an older copy of the server if one is still running on this port.
lsof -ti tcp:$PORT -sTCP:LISTEN | xargs kill 2>/dev/null
(sleep 1; open "http://localhost:$PORT") &
python3 serve.py $PORT
