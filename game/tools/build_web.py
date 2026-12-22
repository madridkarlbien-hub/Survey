# Author: Karl Bien Madrid
"""Export the game for the web and package it for hosting.

Files bigger than the host's per-file limit (the engine .wasm, maybe the .pck)
are split into parts that the page puts back together. Output: build/web_dist/.
Run: python3 -I game/tools/build_web.py
"""
import json
import os
import re
import shutil
import subprocess
import sys

PART_SIZE = 13 * 1024 * 1024
GODOT = os.path.expanduser("~/.cache/godot/4.7.2/Godot_v4.7.2-stable_linux.x86_64")


def main() -> int:
    game_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    export_dir = os.path.join(game_dir, "..", "build", "web")
    dist_dir = os.path.join(game_dir, "..", "build", "web_dist")
    shutil.rmtree(export_dir, ignore_errors=True)
    shutil.rmtree(dist_dir, ignore_errors=True)
    os.makedirs(export_dir)
    os.makedirs(dist_dir)
    subprocess.run([GODOT, "--headless", "--path", game_dir, "--import"], capture_output=True)
    result = subprocess.run([GODOT, "--headless", "--path", game_dir, "--export-release", "Web",
                             os.path.join(export_dir, "index.html")], capture_output=True, text=True)
    if not os.path.exists(os.path.join(export_dir, "index.wasm")):
        print(result.stdout[-3000:], result.stderr[-3000:])
        return 1

    exported_html = open(os.path.join(export_dir, "index.html")).read()
    config = json.loads(re.search(r"const GODOT_CONFIG = (\{.*?\});", exported_html).group(1))
    config["serviceWorker"] = ""
    config["ensureCrossOriginIsolationHeaders"] = False

    split_files = {}
    for name in sorted(os.listdir(export_dir)):
        path = os.path.join(export_dir, name)
        if name == "index.html" or name.endswith(".png"):
            continue
        size = os.path.getsize(path)
        # The game data (.pck) is always renamed into ".wasm" parts: some hosts
        # only share standard web file types with other people.
        if size <= PART_SIZE and not name.endswith(".pck"):
            shutil.copy(path, dist_dir)
            continue
        parts = []
        with open(path, "rb") as source:
            index = 0
            while chunk := source.read(PART_SIZE):
                part_name = f"{name}.part{index}.wasm"
                with open(os.path.join(dist_dir, part_name), "wb") as out:
                    out.write(chunk)
                parts.append(part_name)
                index += 1
        split_files[name] = parts

    shell = open(os.path.join(game_dir, "tools", "web_shell.html")).read()
    shell = shell.replace("__SPLIT_FILES__", json.dumps(split_files))
    shell = shell.replace("__GODOT_CONFIG__", json.dumps(config))
    with open(os.path.join(dist_dir, "index.html"), "w") as out:
        out.write(shell)
    for name in sorted(os.listdir(dist_dir)):
        print(f"{name:32s} {os.path.getsize(os.path.join(dist_dir, name)) / 1048576:6.2f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
