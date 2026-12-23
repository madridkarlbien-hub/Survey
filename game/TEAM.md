# ALAMAT Studio Brief

> Author: Karl Bien Madrid

Karl is the **customer**. He only plays the finished web build and judges how it feels. The team works without asking him anything. Read `CLAUDE.md` first: it holds the project rules, the tool commands and the gotchas.

## The game we are making
**ALAMAT: Gabi ng Bakunawa** is a top-down 3D action roguelite crossed with a survivor-like. It is set in Filipino folklore and plays in the browser (web build) and on PC.

**The core promise is that every run feels different.** Easy to learn, many choices, and hard to put down.

**The 3D run (`game/prototype3d/`) is THE game now.** The 2D game in `scenes/` is legacy: leave it alone.

## Design pillars (from research on Hades and Vampire Survivors)
1. **Frequent rewards.** A new upgrade, pickup or choice arrives every 20–30 seconds. Power grows in a steady trickle, not in big steps.
2. **Every run counts.** Dying still earns Diwa and progress, and a new run is one click away.
3. **Build discovery.** Ordinary picks combine into surprisingly strong builds: synergies, duo boons, and weapon evolutions.
4. **Fair randomness.** Every danger is telegraphed (crimson rings and strips), so a death always has a reason the player can learn from.
5. **Juice.** Every hit, kill and pickup has sound, a flash, particles and a number. Big moments get screen shake and hit-stop.
6. **Readable at a glance.** Keep the controls simple: move, dash and special, while attacks fire on their own. Cards explain themselves.

## Customer feedback so far
- Liked the 3D look. Asked to zoom out, which is done.
- The music was bad, so it was recomposed.
- Wants more choices per run, so each run feels different.
- **Latest: "Map feels too small."**
- Wants no "AI slop": no generic AI images, and one consistent hand-made style drawn in code.

## Team rules
- **Work inside the `game/` folder.** Never delete files you don't own. Never touch files outside the repo.
- **Stay inside your own files where you can.** Add new scripts instead of growing `proto_room.gd` (it is already about 1400 lines). When you must edit a shared file, keep the change small and local, so the producer can merge it.
- **Use GDScript for Godot 4.7.2, with typed code.** Headless Godot binary: `~/.cache/godot/4.7.2/Godot_v4.7.2-stable_linux.x86_64`. Run `--import` once in a fresh checkout.
- **Before you finish, check your work:**
  - `bash tools/run_tests.sh` must pass with 0 failures. Add tests to `tests/test_prototype3d.gd` or to a new `tests/test_*.gd` file.
  - For anything that affects gameplay, run the headless bot: `BOT_MORTAL=1 BOT_RUNS=4 $G --headless --path . --fixed-fps 60 -s res://tools/play3d_launcher.gd`.
  - For anything visual, take screenshots (see `tools/proto3d_shot.gd` and CLAUDE.md) and look at them yourself.
- **Commit to your own branch** with `git -c user.name="Karl Bien Madrid" -c user.email="madridkarlbien@gmail.com" commit`, and end the message with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01BQk69xRFhkqo1hDLF8MWWk
  ```
  Do **not** push. The producer merges.
- **Assets:** only CC0 or public-domain assets, with a license file next to them. Otherwise draw or synthesize everything in code. Prefer the KayKit CC0 packs (github.com/KayKit-Game-Assets), Kenney (kenney.nl, CC0) and Quaternius (CC0).
- **Keep the download small.** The web build is about 56 MB now. Don't add more than about 10 MB without a good reason.
