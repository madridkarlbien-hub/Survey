# Tournament Arc, version 2: team contract
An anime team battler for one player: build a captain, draft a team, fight through a tournament. The player loves Dota 2, anime and builds. They liked the concept and asked for: better graphics, more characters, much more customizing, more variety and depth, a polished studio feel. Version 1 lives in `../draft/` (read it for rules and ideas, never edit it).
Direction: **cel-shaded 3D that reads as a drawn anime**, in the spirit of what Arc System Works explained about its fighting games: hard two-tone shading with hand-tinted shadow colours, clean smooth normals (no blotches), ink outlines that vary in width, light set per character so faces stay clear, poses held on few keyframes with no floaty in-betweens, big smears and impact frames. Matches are staged like a TV broadcast of a tournament: real arenas with crowds, late sun, rain, lanterns. Rich painted colour, warm light, deep shadow. Not a white manga page any more; print dots and ink only as accents in impacts and cut-ins.

## Rules for everyone
- Edit ONLY your own files. Need something elsewhere? Put it in your final report. Plain scripts, no build step, no new libraries (`three.js` is a bundled subset of three r188 as global THREE: check what it exports before using a class). Must run from file:// and in a sandboxed page.
- English only, simple words, few words. No emoji. No generic AI look: no purple gradients, neon cyber, glass cards, letterspaced all-caps labels, pill badges everywhere, text under 13px. No names or likenesses from existing anime or games.
- Works at 1366x768 and 360x740 (touch). Respect prefers-reduced-motion. Target 60 fps on an ordinary laptop, 30 on a mid phone.
- No git commits or pushes, no publishing, no global installs, no deleting files you did not create. Tests and stills go in your own scratchpad folder.
- 4 cores shared by the team: one browser at a time, runs under 60 seconds, close it after. Chromium: `require('playwright')` with `NODE_PATH=$(npm root -g)`, args `--use-gl=swiftshader --enable-unsafe-swiftshader`. Software rendering is slow; judge behaviour at small sizes and looks from single stills. LOOK at your stills and fix what is weak at least three times. Be hard on yourself: would this pass in a trailer?
- First line of each file: what it is, then "Author: Karl Bien Madrid".
- Useful reference code from our last game: `../fair/` (models.js, stage.js, fx.js, ui.js, audio.js, input.js).

## Files, globals, owners
| file | global | owner |
|---|---|---|
| logic.js, logic.test.js | Arc | game designer |
| cast.js | Cast | character artist |
| stage.js | Stage | arena artist |
| fx.js | FX | effects artist |
| ui.js, icons.js, style.css, index.html | UI, Icons | interface designer |
| audio.js | Sound | audio designer |
| game.js, input.js | Game, Input | gameplay programmer |
Load order: three, logic, cast, icons, fx, stage, audio, ui, input, game. The programmer works from this contract with stubs until the others land.

## The game
Best of eight matches, three lives. Between matches: draft, gear, and one camp event. Keep v1's good parts (elements, roles, forms by merging, gear, arenas, captain techniques, 15 combos, hard matches, ranks). New in v2:
1. **Formation**: a 2 x 3 grid per side, front row and back row, up to 5 fighters. `slot` 0-2 front (left, middle, right as seen from behind your team), 3-5 back. Where you stand matters: melee hit the front row first, some moves hit a column, a row, or neighbours; guards protect the fighter behind them.
2. **You command the fight** (mouse, Dota habits): Q W E R T (and 1-5) fire the special of your five fighters toward what is under the cursor; right-click an enemy to make the whole team focus it. Left-click a portrait then a target also works. Touch: tap portrait, or drag it to a target.
3. **Wind-up and counter**: every enemy special has a visible wind-up (0.9 to 1.6 s). Hitting that enemy with a stun or a special marked `breaks` during it cancels it: a Counter, which gives energy and a big moment. Guards can also `brace` in time to halve it.
4. **48 fighters** (36 old, 12 new). At form 2 the player picks one of two **paths** for that fighter, which changes their special or adds a passive. Final form keeps it.
5. **Eight rival teams with a named leader**, each with one rule of its own, met in a varied order; the last is always your dark mirror. One recurring rival shows up twice and remembers the first result.
6. **Camp events** between matches: three cards, take one (train, scout, spar, festival, repair, risky bet...), at least 16 events.
7. **Captain**: looks (hair 16+, hair colour and outfit colour from 12 swatches each, eyes, brows, outfit 12+, weapon 14+, head, back, build, skin 8, aura, victory pose), element, role, style (6), special move with one modifier, and a second special learned after round 4. Three save slots for captains.

## Logic API (logic.js, no page code, deterministic per seed)
Keep v1 names where they still fit. `Arc.Fight(mine, theirs, power, arena, opts)`; unit in a team = `{id, form, gear, slot, path}`. Fight has `units` [{n, side, slot, f (fighter), id, form, hp, max, sh, en, stun, wind (0 none, else seconds left), windMax, dodge, burn, pow, haste, target, hit}], `cast(n, targetN|null)`, `focus(n|null)`, `ready(n)`, `next(n)` (combo key it would make), `chain(side)`, `step()` advancing 0.05 s and returning events, `over()`, `win()`, `time`.
Events `[t, name, ...]`: swing a b · hit a b amount kind(hit big burn thorn combo) · move n name chain power target · wind n seconds · counter a b · brace n · combo a b name key · stun n sec · buff n word · dodge n · rise n · fall n · focus n · bond [ns] · link. Designer may add events; list them all in a comment block at the top of logic.js, with every other public function. Write that header FIRST, within your first few minutes, because everyone reads it.
Fighter data: `{id,name,el,tr,cost,hp,atk,spd,reach:'melee'|'far',aim,move,paths:[a,b],say,look}`. `look` is an object: `{hair,hairCol,eyes,brow,skin,outfit,col,col2,weapon,head,back,build,aura,face}`; the list of allowed values per key is `Arc.LOOKS = {hair:[[id,label],...],...}` and swatches `Arc.SWATCH`. The character artist implements exactly these ids. The six elements keep their ids: fire bolt tide wind dark iron.

## Cast (cast.js)
`Cast.make(look, {el, id})` -> THREE.Group about 1.9 units tall for an average build, feet at y 0, facing +Z, `userData.bones`, `userData.tip` (weapon tip bone), `Cast.pose(group, state, dt)` with state `{t, act:'idle'|'ready'|'dash'|'hit'|'swing'|'wind'|'special'|'stun'|'guard'|'fall'|'win'|'lose', k 0..1 progress, kind, form, flash 0..1, gone 0..1}`. Forms change the body visibly (form 2: aura and torn or upgraded clothes; final: hair and eyes change). `Cast.portrait(look, el, size, mood)` -> canvas (bust, cached; moods calm, fierce, hurt, smile). `Cast.warm(list)` prebuild in small steps. One draw call plus outline per fighter if you can; under 9k triangles. Ten on screen at once.

## Stage (stage.js)
World: your side at z>0 facing -Z, enemies at z<0. Slot position: `Arc.spot(side, slot)` -> [x, z] (columns x -2.4, 0, 2.4; front row z 1.7, back row z 3.9; mirrored for enemies).
`Stage.init(canvas, overlay2d)`, `size()`, `quality(0|1|2|'auto')`, `Stage.enter(fight, arenaId)`, `Stage.play(events)` (choreographs: melee dash to target and back, wind-ups, specials with camera cuts, slow motion), `Stage.busy()` true while a cinematic blocks time, `Stage.draw(dt)`, `Stage.unitAt(px,py)`, `Stage.hover(n|null)`, `Stage.aim(n|null, target)`, `Stage.project(x,y,z)`, `Stage.shake(k)`, `Stage.show(kind, data, dt)` menu scenes: 'title', 'captain' {look, el, turn, form}, 'draft' {team, slot} (your team standing in formation in the training yard, draggable: `Stage.slotAt(px,py)`), 'versus' {mine, theirs, leader}, 'camp', 'end' {won, team}. Seven arenas from v1 plus three new ones. Stage calls `FX.update(dt)` and exposes `Stage.scene`, `Stage.camera`, `Stage.actor(n)`.
## FX (fx.js)
`FX.init(THREE, scene, camera)`, `FX.event(e, fight, stageApi)` for every event, `FX.update(dt)`, `FX.clear()`, `FX.level(0|1|2)`, `FX.cutin(ctx2d, w, h, k, {canvas portrait, colour, name})` for a special move cut-in and combos (two portraits). Six element styles, 15 combos each with their own picture, impact frames, damage numbers drawn on the overlay, wind-up warnings that are readable at a glance.
## UI (ui.js)
DOM only. `UI.init(root, act)` where `act(name, data)` is the one way UI talks to Game; `UI.screen(name, data)` for title, captain, draft, path, camp, versus, fight, result, end, book (fighters, combos, rivals), settings, how; `UI.hud(fight, dt)`; `UI.event(e, fight)`; `UI.teach(text|null)`. Interface designer: list every act name in the header of ui.js FIRST. `Icons.get(id)` -> svg string for elements, roles, gear, techniques, events, moves.
## Sound (audio.js)
`Sound.init()` on first gesture, `Sound.volume(kind,v)`, `Sound.scene(name, data)` (title, camp, draft, versus, fight {arena, danger 0..1}, boss, win, lose), `Sound.event(e, fight)`, `Sound.ui(name)`. All synthesized. Tournament anime energy: guitars, taiko, brass, strings, crowd that reacts.
## Game (game.js, input.js)
State, saves in localStorage under `arc3:` (import v1's `arc2:cap` captain if there), screen flow, fight clock (speed 1x and 2x, slower while aiming if the option is on), settings, keyboard, mouse, touch, gamepad optional. `window.__arc` hooks for testers: `start({seed,round,team,arena})`, `goto(screen)`, `auto(on)`, `speed(n)`, `win()`, `lose()`, `fight`, `run`, `log`.
