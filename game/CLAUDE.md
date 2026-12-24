# ROUGELIKE GAME — Project Context

> Author: Karl Bien Madrid
> Source: claude.ai Project "ROUGELIKE" memory export (2026-10-18)

## Owner
- **Name:** Karl Bien A. Madrid (Philippines)
- **Coding experience:** None. Explain things in plain language and avoid assuming prior knowledge.
- **Working style:**
  - Ask clarifying questions before major decisions
  - Explain the reasoning before making revisions
  - Use tables and structured formats, with short bullets and detail where needed
  - Keep a warm, conversational tone
  - Include caveats when they matter; flag only real risks and errors
  - Author every generated file under the name **Karl Bien Madrid**
  - **Reply in English** (Karl writes in Taglish or Tagalog, but finds Tagalog replies harder to read)

## Project
| Item | Detail |
|---|---|
| Name | ALAMAT: Gabi ng Bakunawa (working title chosen by Claude) |
| Status | Playable: full 15-room runs, 8 heroes, web build |
| Team | Solo developer |
| Goal | Eventual commercial release |
| Genre | Action roguelite + survivor-like (bullet heaven) hybrid |
| Inspiration | Hades 1 / Hades 2 |
| Structure | Hades structure (hub, rooms, boons, bosses) plus larger survivor-like enemy waves |
| Setting | Filipino mythology and folklore |
| Playable characters | Filipino mythological/folklore creatures (the playable characters, not the enemies) |
| Enemies | Karl's 8 "Evil" designs (corrupted versions of the heroes, red glowing cracks): Tyanak, Tikbalang, Kapre, Manananggal, White Lady, Nuno sa Punso, Diwata, Berberoka. Boss: serpent Bakunawa. ("Evil Bakunawa.png" upload is really Evil Berberoka.) |
| Playable roster (later) | Karl's non-Evil designs: Aswang (Agila / Baboy Ramo / Lobo forms), Bakunawa, Berberoka, Bungisngis, Diwata, Kapre, Manananggal, Nuno sa Punso, Santelmo, Sarimanok, Sigbin, Tikbalang, Tyanak, White Lady |
| Character designs | Initial designs finished |

## Art
- **Tool:** ChatGPT image generation
- **Target style:** Inspired by Hades 1/2
- **Status:** Initial sprites were made in ChatGPT; they will be redone in the Hades-inspired style
- **Uploads:** 25 originals sit in the repo's top folder (to move into `game/art/` during the art pass). Two styles: chibi stickers with transparency (8 heroes + all 8 Evil versions) and painterly concept sheets with backgrounds (Aswang forms, Bakunawa, Bungisngis, Santelmo, Sarimanok, Sigbin) that need redrawing
- **In game now:** the 8 Evil sprites, shrunk to 192 px by `tools/import_art.py` into `art/enemies/`

## Technical
| Item | Decision |
|---|---|
| Engine | **Godot 4.7.2 stable** |
| Language | **GDScript** (Godot 4 syntax only, never Godot 3) |
| Platform | **PC / Steam (Windows) first** |
| Dev machine | Windows company laptop for now; project moves to a personal laptop later (Karl owns the Godot/GitHub accounts) |
| Renderer | Compatibility (light on older laptop GPUs) |
| Camera | 2D game: straight top-down. 3D run: angled top-down, pulled back (fov 40, offset 0/21/14) after Karl asked to zoom out |
| Graphics | **Moving to 3D, top-down, painterly like Hades** (decided 2026-12-22 after Karl played: the 2D single-image sprites looked like "a stickman with a picture"). Step 1: a 3D test room (`prototype3d/`) with CC0 KayKit stand-in characters, for Karl to judge. Karl's own creatures later become rigged 3D models (image-to-3D costs ~47.5 Higgsfield credits each; Karl's account had 10) |
| Constraint | The build approach should not use a lot of tokens |

## Rules for Claude (token-efficient workflow)
- Write Godot 4 / GDScript 2.0 code only (`@export`, `@onready`, `super()`, typed variables, `CharacterBody2D` + `velocity`)
- Content is data-driven: heroes, enemies, rooms, acts, boons, relics, omens and rewards live in small `Resource` (`.tres`) files, so new content needs no new code
- Keep scripts single-purpose; prefer text-editable scenes (`.tscn`) or UI built in code over editor-only steps
- Verify every change yourself (Karl tests the real game through the web build, not the code):
  1. `bash tools/run_tests.sh` - all tests must pass, no errors or leaks (also runs on GitHub on every push)
  2. `bash tools/playtest.sh hero=all runs=1 seed=N mortal` - a bot plays whole runs headless; must report 0 problems. Use it for balance (win rates) and to catch stuck rooms
  3. `bash tools/take_screenshots.sh` - the same bot with a screen; look at `screenshots/*.png`
  4. `python3 -I tools/build_web.py` - web build in `build/web_dist/`; republish the "Alamat game" artifact from it
- Gotchas:
  - `-s` scripts can't compile code that names autoloads (`RunState`, `SaveData`, `Fx`): entry points (`tests/run_tests.gd`, `tools/playtest.gd`) stay tiny and load the real code a frame later
  - Don't `preload()` scenes whose scripts refer to Player/Enemy from Player/Enemy scripts (preload loop -> empty PackedScene). Use `load(path)` when needed
  - A Resource can't have a typed array of its own class (`RelicData.recipe` is `Array[Resource]`) or its script leaks
  - Create helper nodes (menus, touch controls) in `_ready`/`@onready`, not at member init, or they leak when a scene is replaced before it's ready
  - `.tres` colors must be numeric `Color(r, g, b, a)`, not hex strings
  - Audio is muted automatically when headless (no audio device), so sounds can't leak in tests
- Add or update tests in `tests/` with every new feature (tests use `tests/fixtures/test_hero.tres` via `SaveData.hero_override`)
- Claude can check logic and bugs; only Karl can judge fun, feel, and difficulty - flag those as open questions

## How a run works
Title "Play" -> 3D hub Kaluwalhatian (`prototype3d/hub3d.tscn`) -> walk to the Lagusan gate -> 3 acts x (4 rooms + boss) = 15 rooms -> results ("Return to Kaluwalhatian") -> hub. The pause menu's "Return to Kaluwalhatian" abandons the run (no Diwa; "Give up" pays out). The legacy 2D game sits behind the small "Classic 2D" title button.
Doors between rooms offer: combat rewards (upgrade, heal, XP, ginto, deity boon), Elite (golden champions, relic pick), Sari-sari Store (spend ginto), Bukal (spring), Hiwaga (mystery event). The room before each boss door always offers the store.

## Project Layout
| Path | What it holds |
|---|---|
| `project.godot` | Autoloads (RunState, SaveData, Fx, Platform), input map (move, dash, special, interact, pause, aim_*, tab_prev/next, ui_accept/ui_cancel with pad A/B), main scene = title screen |
| `autoload/run_state.gd` | The current run: act/room, pending reward, ginto, relics (+ auto legendary combines), omen, Lagim, curse, carried player stats, door generation, enemy scaling |
| `autoload/save_data.gd` | Saved progress (JSON): Diwa, shrine levels, heroes unlocked/selected, Lagim unlocked, settings, story seen |
| `autoload/fx.gd` | Sounds, music, screen shake, hit-stop, damage numbers, particle bursts, light texture |
| `data/characters/` | 8 heroes (`CharacterData`: stats, attack kind, special kind, unlock cost) |
| `data/enemies/` | 8 Evil creatures + torso, bosses Haring Tikbalang / Reyna ng Gabi (`ChampionBoss` patterns) and Bakunawa |
| `data/rooms/`, `data/acts/`, `data/runs/first_run.tres` | Rooms (waves, clear mode), 3 acts (room pool, boss, biome, enemy scaling), the run (acts, door odds, relic and omen pools) |
| `data/biomes/` | Gubat, Latian, Bundok ng Buwan looks |
| `data/relics/`, `data/omens/`, `data/rewards/`, `data/deities/`, `data/upgrades/`, `data/meta/` | Anting-anting (22, 4 legendary), omens (6), door rewards, deities + boons, level-up upgrades (percentages, per-hero filter), shrine upgrades |
| `scenes/player/` | Player: movement, dash (i-frames), contact knockback, relic and boon effects |
| `scenes/attacks/` | `HeroAttack` (all 8 attack kinds + specials, boon effects via `strike()`), `HeroProjectile`, `HeroTurret`, `FirePatch`, `Hit` |
| `scenes/enemies/` | `Enemy` (behaviors, telegraphs, stun/fear, obstacle steering, champions), `ChampionBoss`, `BakunawaBoss`, `EnemyProjectile`, `WaveSpawner` |
| `scenes/rooms/` | `arena_room` (every room type, rewards, doors, store, spring, events, endings), `RoomDecor` (biome painting + obstacles), `RoomFeature`, `RunEvents`, `Door`, `RoomWalls` |
| `scenes/hub/` | Hub, Altar of Heroes (`HeroMenu`), Bathala's shrine (`ShrineMenu`), gate |
| `scenes/ui/` | HUD, `LevelUpMenu`, `ChoiceMenu` (generic), `TouchControls`, `PauseMenu`, `SettingsMenu`, title screen |
| `tools/` | Test runner, playtest bot, screenshot run, web build, art import, audio synth (`make_audio.py`), hero preview |
| `art/heroes`, `art/enemies` | Sprites shrunk from Karl's uploads (`tools/import_art.py`) |
| `audio/` | Synthesized SFX (`tools/make_audio.py`: layered transient/body/tail, soft top, loudness-normalised per category) and music (`tools/make_music.py`: kulintang, agung, gangsa, kudyapi, kubing, tongatong, flute, choir; `hub`, per-act `battle` / `battle_2` / `battle_3`, epic `boss`, `victory`/`defeat` stings into `sfx/`, `ambience/amb_1..3` loops). `Fx.music("battle_N")` falls back to `battle`; `Fx.ambience(name)` plays a quiet bed that stops when the scene changes; music ducks while the tree is paused (menus) and under stings |
| `fonts/`, `ui/theme.tres` | Alegreya SC / Alegreya Sans / Noto Sans Tagalog (SIL OFL) and the lacquer-and-gold theme (`tools/make_theme.gd`) |
| `scenes/ui/icons.gd` | 42 hand-drawn vector icons (one style); data files name their `icon` |
| `scenes/ui/choice_card.gd`, `icon_row.gd`, `hud_art.gd` | Illustrated cards (boons, upgrades, heroes), icon rows, the drawn in-run HUD |
| `shaders/` | `ground` (painted noise floor), `sprite_fx` (outline, rim, flash, dissolve), `vignette` |
| `prototype3d/` (3D hub + meta) | `hub3d.gd` = Kaluwalhatian: a floating moonlit sky-temple built in code (floor/sky/water/portal shaders `hub_*.gdshader`), the real `Hero3D` walks it (the hub implements the few room methods Hero3D calls). Stations (E or the bottom buttons): Dambana ni Bathala (shrine, `CardMenu3D` pages), Altar ng mga Bayani (hero pick/unlock, hero statues), Tipan ng Pangitain (omen of 9 or none, then Lagim), Talaan (`codex3d.gd`), Lagusan (gate). Four deity statues as ambience. `Meta3D` (`meta3d.gd`) = shrine data/buying, hero costs, Lagim, codex entries + `record_run()`. Saved in `SaveData`: shrine ranks in `levels` (the 4 shared keys with the 2D shrine carry over), `hero3d`, `omen3d`, `lagim3d`, `heroes3d`, `codex`, `best_heat3d` (all default when missing, so old saves load). Shots: `tools/hub3d_shot.gd` (own save file) |
| `prototype3d/` (3D run) | Started from the hub gate (`Run3D.start(hero, omen, lagim)`); loading `proto_room` with no run sends you to the hub. 3 acts x (4 rooms + boss). `Data3D` = all content as dictionaries (heroes, 11 auto weapons each with an evolution (Lv 5 + paired blessing), 12 blessings, card rarities, 4 deities/16 boons incl. duos, 22 relics, 9 omens, 8 room twists, door rewards, acts). `Builds3D` = level-up cards (Common/Rare/Epic rolls, evolution cards, "Evolves with X" hints). `Run3D` = static run state + door generation. `proto_room` = room flow (setup, fight/survive/elite/boss, store, spring, rewards, doors, results) + combat helpers (`damage_enemy` applies all boon effects). `Arena3D` (`arena3d.gd`) builds the act-tinted arena per room seed: combat rooms ~29-34 m radius (boss 24, store/spring 15) with a layout (stone circle, ruins, bamboo stream, balete grove, mangrove bog, moonlit rocks), a dirt trail to the doors, MultiMesh forest/scatter + merged prop meshes (few draw calls), `keep_inside`/`steer` (circles + wall segments), layer-1 blockers, see-through hole shader, camera clamp. `Poi3D` = jars/shrine/chest, `Minimap3D` = HUD map; `tools/arena_shot.gd` shoots every layout. `Hero3D` (6 heroes; Diwata and Aswang kits in `hero_kits3d.gd`: homing petals + rooting/healing grove; lifesteal claws + Lobo wolf form, the meter rests while a form/grove is active; shots `tools/heroes3d_shot.gd`), `Arsenal3D` (auto weapons + evolved forms, poison, Bakas fire trail), `Corrupted3D` (10 foe kinds with roles, champion affixes, 3 bosses with phase changes), `Waves3D` (themed waves), `Hud3D`, `CardMenu3D`. Bot: `tools/play3d.gd` (full runs headless), shots: `tools/proto3d_shot.gd`. Older notes: |
| `prototype3d/` (look) | `toon`/`outline`/`ground`/`ring` shaders, `Look3D` (toon materials, leaf meshes), `Actor3D` (KayKit model + AnimationTree: idle/run blend, upper-body attack layer, full-body action layer), `Hero3D`, `Corrupted3D`, `proto_room` (forest clearing, palms, bananas, stone circle with Baybayin, braziers, cutaway trees, waves, HUD). Models in `prototype3d/models/` are CC0 KayKit (Kay Lousberg). Screenshot bot: `tools/proto3d_shot.gd` (software rendering is ~5 fps, keep runs short) |
| `prototype3d/` (achievements + controller) | `Achievements3D` (`achievements3d.gd`): 33 "Mga Gawa" with stable snake_case ids (= Steam API names upper-cased; `_platform_unlock` is the one GodotSteam hook), saved in `SaveData.gawa3d` ({got, stats}). A `Watcher` node (`Achievements3D.watch(scene)`, in proto_room and hub) sees cleared rooms / boss time and polls run + hub progress; other hooks: `Hero3D.hurt` -> `on_hero_hurt`, store purchase -> `flag("bought")`, results -> `run_ended(won)`. Talaan last tab = Mga Gawa (`achievements_page3d.gd`), toasts = `achievement_toast3d.gd` in the `Platform` autoload (`platform3d.gd`, never named by code). `Gamepad3D` (`gamepad3d.gd`): last device (`using_pad`), held-stick filter, `nav(event)`, right-stick aim (`Hero3D.aim`), glyphs drawn in code; `UI3D.keycap` draws glyphs automatically ("@A" tokens always). Pad: A confirm/interact, B back/dash, Y/LB special, Start/View pause, LB/RB Talaan tabs. `CardMenu3D.cancelled` = B/Esc (hub menus close on it; run menus ignore it). Tests `test_achievements3d.gd`, `test_gamepad3d.gd` (inject joypad events); shots `tools/gawa_shot.gd` |

**Collision layers:** 1 = world/walls/obstacles, 2 = player, 3 = enemies (bit value 4).

## Visual Style Rules (Karl: "ayaw ko maging AI slop")
- No AI-generated images besides Karl's own character art. Everything else (icons, props, rooms, UI) is drawn in code in one consistent style
- Motifs: okir curls, Baybayin script, lacquer black + gold, night palette; corrupted things glow crimson
- Check visuals with `tools/ui_preview.gd`, `tools/combat_preview.gd`, `tools/scene_shot.gd` (xvfb + screenshots), and look at them before shipping

## Milestones
1-7. [x] Movement, waves, attacks, rooms, boons, hub, real enemies
8. [x] Game feel (dash, juice, audio, lighting, biomes), 8 heroes, run variety (acts, bosses, store, relics, omens, Lagim), menus, web build, playtest bot balance pass
9. [x] Boon rarities + duo boons, deity dialogue, first-run tips, low-effects setting, Bakunawa boss art
10. [x] Visual overhaul: fonts/theme, icons, cards, drawn HUD, painted rooms, props, hub, title, sprite shaders, attack VFX, scene fades
11. [x] 3D test room approved by Karl ("I like the pagka 3D"; asked to zoom out, fix the music, add more choices)
12. [~] 3D run (balance + polish pass Dec 23: sound effects, spawn markers, low-HP warning, records): full Hades-like run with heroes, omens, level-up cards, weapons, boons, relics, twists, store, spring, bosses (stand-in KayKit models). Next: Karl's feedback, then hub/meta in 3D, his own creature models
13. [x] 3D hub Kaluwalhatian + meta (shrine, hero unlocks, omen/Lagim, Talaan codex) (Dec 24)
14. [~] Achievements (Mga Gawa, 33) + controller support (Steam Deck) done Dec 24. Next: more events/relics, real sound pass, Steam build (GodotSteam: achievements already call `setAchievement`)

## Diwa Economy (3D meta, Dec 24)
- Earned per run: `5 + kills/12 + 2 x rooms cleared + 12 x bosses + 25 if won`, x (1 + 0.15 x Lagim heat) x (1 + 10% per Pagpapala rank). Bot runs (random picks): death in act 1 ~ 20-60, death in act 3 ~ 80-100, win ~ 160-175; average ~ 100
- Shrine (Meta3D.SHRINE), costs per rank: Tibay +10 HP [6,15,25,40,60]; Lakas +2 main dmg [12,22,35,55,80]; Bilis +4% speed [10,25,45]; Biyaya heal 10 on clear [15,30,55]; Barya +1 reroll [10,25,45]; Pamana +20 starting ginto [10,25,45]; Talino +6% XP [15,35,60]; Pagpapala +10% Diwa [20,45,80]; Pakpak +1 dash [90]; Pangalawang Buhay revive 30% [120]; Mata ni Bathala +1 card [140]. Total 1295
- Heroes: Tikbalang, Sigbin free; Santelmo 60, Diwata 90, Kapre 120, Aswang 150. Everything = 1715 Diwa: ~17 runs for the bot, ~22 for a learning human (target 15-25). A first loss (one room, ~6+ Diwa) buys Tibay rank 1
- Lagim (after the first 3D win): Makapal na Balat (+30% foe HP, heat 1), Matalas na Pangil (+30% foe dmg, 1), Mabilis na Sumpa (+12% foe speed, 1), Galit ng Hari (+40% boss HP, 1), Hukbo ng Gabi (+25% foes, 2), Dukha (no rerolls or starting ginto, 1). Max heat 7 = +105% Diwa
- Mga Gawa rewards: 425 Diwa in all (0-35 each, ~20% of the 2010 Diwa meta), mostly late (heat, full Talaan, all hero wins); a learning player's first ~15 runs earn about 100-150 of it. Shrine-buying deeds pay 0
- Design refs: Hades Mirror of Night (cheap first ranks, rising costs), Pact of Punishment (heat raises rewards, unlocked after the first escape), Vampire Survivors PowerUps (cheap early unlocks)

## Balance Notes (from bot runs, not a human)
- 3D run (Dec 23): careful-player bot (`BOT_MORTAL=1 BOT_RUNS=8`, random card picks) wins about 50-60%; deaths mostly Act 2-3 survive rooms and Act 3. Bosses 1200 / 1900 / 2700 HP; act scaling HP x1.0 / 1.9 / 3.1, damage x1.0 / 1.35 / 1.75; touching foes deals 20/28/36% of their hit; XP needed = 6 + 5L + L^2/4. The old headless "material is null" error is fixed (Dec 24 QA): Godot frees a MeshInstance3D's own override materials before its render instance, so short-lived .gltf props (thrown blades, foe weapons) use `Look3D.apply_shared` (one cached material set)
- Foes pass (Dec 24): 6 new kinds (tiyanak splitter, kabayo charger, liyab bomber, bungisngis shield guard, mambabarang healer, nuno burrower), champion affixes (Hasty/Vampiric/Thorny/Splitting/Fortified), boss phase change at 50% with new patterns (quake/bonerain, curse/spiral, cross/starfall), themed waves (`waves3d.gd`). Bosses 1600 / 3100 / 4600 HP; act scaling HP x1.0 / 2.0 / 3.25, damage x1.0 / 1.4 / 1.8. Bot now dodges every ground warning (`Corrupted3D.live_dangers()`); 16 runs won 9 (56%). Act-1 boss takes about 40-90 s for the bot (melee slower). Foe screenshots: `tools/foes3d_shot.gd`
- Big rooms (Dec 24, level design pass): combat rooms are ~2x radius; spawns stay 6.5-10.5 m from the hero, big rooms get +5 alive cap and 15% faster spawns, and foes lost >16 m away for 4 s rise again near the hero (`Arena3D.regroup`). Jars/shrine/chest add a little XP and ginto
- QA pass (Dec 24): the hero can't be hurt after a room is cleared or its boss falls; foes/bosses wedged against rocks for 4 s rise near the hero (fixed the bot's 100 s boss stalls); no pause while leaving through a door; VFX shader warm-up at room start. The bot now picks random omens, prefers store/spring/chaos doors, walks to jars/shrine/chest, and counts engine errors as problems (`tools/bot_logger.gd`). Edge-case tests: `tests/test_qa3d.gd`
- New heroes (Dec 24): Diwata 100 HP (2 homing petals 7 dmg / 0.65 s; Halamanan grove 5 s: roots on bloom, slows, heals 2 HP/s) won 9/16 bot runs; Aswang 95 HP (claws 8 dmg / 0.36 s, lifesteal 0.2-0.5 HP per swing; Anyong Lobo 5.5 s: x1.4 size/reach, x1.3 dmg, x1.4 attack speed) won 10/16. Before the meter rested during a form/grove, both chained their specials and won ~100%
- Bot win rate at Lagim 0 is about 70% (melee heroes lower). Reyna ng Gabi (room 10) is the mid-run wall. Humans will differ
- XP to next level: 7, 12, 17, 22...; act enemy health x1.0 / x1.7 / x2.6, damage x1.0 / x1.35 / x1.7; Lagim adds +20% health, +10% damage, +5% speed per level
- Balance pass (Dec 24, balance designer; 32-run batches, 4 heroes, random picks, no shrine ranks). The bot now uses a throwaway save (`user://bot_save.json`, reset every run) and prints `STAT room` (fight-state seconds only, HP lost, level, evolutions) and `STAT run` (outcome, time, level-up timestamps) lines to parse. Before -> after: win rate 84% -> 62% (r5-r7: 58/69/62%); fight rooms 23 s -> 38-43 s; elite rooms 27-36 s -> 25-35 s (max 75); bosses 32/40/24 s -> 50/50/45 s (melee 53-60 s); winning run 8.0 -> 10.2 min (max 14-15); level-up every 26.8 s (median 18) -> 30 s (median 21); deaths moved from mixed to act 2-3 only. Numbers now: foes per room `70 + 20 x act + 9 x room` (elite rooms 0.6x); room HP ramp +12% per room; act HP x1.0 / 2.0 / 3.3, damage x1.0 / 1.8 / 2.4; bosses 2200 / 3800 / 11000 HP (x(1 + 0.02 x level)); survive rooms 50 s; XP needed `6 + 7L + L^2/4`; Santelmo 130 HP, Sigbin 115; Mangkukulam keeps 5.5 m away (was 7, melee heroes were slow on her)
- Still open: ~20% of runs have one room past the bot's 100 s limit, mostly a boss on its last 10% HP or the Mangkukulam blinking 20+ m away (the bot does not chase); those rooms are force-cleared, so the win rate is slightly flattering. Act-3 boss time varies a lot with the build (8 s to 100 s); no single evolution stood out (non-evolved builds also hit 8 s). A winning run is still a bit short of the 12-18 min goal: more rooms per act would close that gap better than more HP

## Cultural Accuracy (before release)
- Story layer (Dec 24, narrative pass): all text in `prototype3d/lore3d.gd` (Lore3D: ~22 reactive lines per god + Bathala at the shrine, boss name cards/taunts/phase lines, act legends, one ending per win = one moon returned, Talaan lore + Salita glossary). `dialogue3d.gd` = hub portrait box, "!" markers, ending card; `story_card3d.gd` = in-run cards (never pause; off when `Fx.hitstop_enabled` is false, i.e. bot/tests). Saved in `SaveData.story3d` (seen, beats, last, boss_meets, pending_ending). Sources and care notes: `docs/lore_sources.md`. Shots: `tools/story_shot.gd`. Tests: `tests/test_lore3d.gd`
- Deities are mostly from Tagalog tradition; names, domains and stories vary by source and region. Verify against good sources (or a folklore expert) and depict them respectfully. Bathala (rare boon / hub) and Tala (5th deity) are saved for later.

## Open Decisions
1. [x] Choose the game engine and programming language: Godot 4 + GDScript
2. [ ] Define a token-efficient build workflow with Claude Code (draft rules above)
3. [ ] Finalize the pipeline for redoing sprites in the Hades style
