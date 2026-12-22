#!/usr/bin/env bash
# Author: Karl Bien Madrid
# Runs the playtest bot headless (fast, no screen). Options are passed to the
# bot, e.g.:  bash tools/playtest.sh hero=all runs=2 seed=5 mortal
# Fails if the bot reports a problem or Godot reports a script error.
set -uo pipefail
GAME_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GODOT="$("$(dirname "$0")/get_godot.sh")"
LOG="$(mktemp)"
"$GODOT" --headless --path "$GAME_DIR" --import >/dev/null 2>&1
timeout 3000 "$GODOT" --headless --path "$GAME_DIR" --fixed-fps 60 -s res://tools/playtest.gd -- "$@" > "$LOG" 2>&1
STATUS=$?
grep -vE "^\s*$|Godot Engine" "$LOG"
if grep -qE "SCRIPT ERROR|^ERROR:" "$LOG"; then
  echo "Godot reported errors during the playtest (see above)."
  STATUS=1
fi
rm -f "$LOG"
exit "$STATUS"
