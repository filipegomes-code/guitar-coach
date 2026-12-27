#!/bin/bash
cd "$(dirname "$0")/app" || exit 1
( sleep 1; open "http://localhost:8765/" ) &
echo "Guitar Coach em http://localhost:8765 . Deixa esta janela aberta enquanto treinas."
exec python3 -m http.server 8765 --bind 127.0.0.1
