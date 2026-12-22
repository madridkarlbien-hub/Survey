#!/usr/bin/env bash
# Author: Karl Bien Madrid
# The playtest bot plays one run on a virtual screen and saves PNGs of key
# moments to game/screenshots/. Needs Linux with Xvfb (the Claude cloud has it).
set -uo pipefail
GAME_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GODOT="$("$(dirname "$0")/get_godot.sh")"
LOG="$(mktemp)"
rm -f "$GAME_DIR"/screenshots/*.png
"$GODOT" --headless --path "$GAME_DIR" --import >/dev/null 2>&1
timeout 2400 xvfb-run -a -s "-screen 0 1280x720x24" \
  "$GODOT" --path "$GAME_DIR" --rendering-driver opengl3 --audio-driver Dummy \
  --fixed-fps 60 -s res://tools/playtest.gd -- "shots=$GAME_DIR/screenshots" "$@" > "$LOG" 2>&1
STATUS=$?
grep -vE "ALSA|alsa|audio driver|V-Sync|shader|^\s+at: |^\s*$" "$LOG"
if grep -qE "SCRIPT ERROR|^ERROR:" "$LOG"; then
  echo "Godot reported errors during the bot run (see above)."
  STATUS=1
fi
rm -f "$LOG"
exit "$STATUS"
