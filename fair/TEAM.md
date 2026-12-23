# Closing Night, version 2: team contract
Goal: this must look, sound and play like a polished studio game, not a small indie one. The player is a Dota 2 player. Reference: Midway of Madness, Hades, Dota 2. The player liked the first design (a haunted carnival, animal performers) and rejected its flat paper look.
Rules for everyone
- Edit ONLY the files you own. Need something elsewhere? Say so in your final report. Plain scripts, no build step, no new libraries (three.js r188 subset is bundled in `three.js` as global THREE; see its exports before assuming a class exists). Everything must run from file:// and inside a sandboxed page.
- English only, simple words, few words. No emoji. No generic AI look: no purple gradients, no neon cyber, no glass cards, no all-caps letterspaced labels, no text under 13px. No names of Valve or other companies' characters.
- Works at 1200x800 and 360x740 (touch). prefers-reduced-motion respected. 60 fps target on an ordinary laptop, 30+ on a mid phone.
- Do not run git commit or push, do not publish artifacts, do not install global packages, do not delete files you did not create. Put tests and screenshots in your own scratchpad folder.
- The machine has 4 cores shared by the whole team: one browser at a time, runs under 60 seconds, close it after. Chromium: `require('playwright')`, launch args `--use-gl=swiftshader --enable-unsafe-swiftshader`. Software rendering is slow (a few fps), so test at low quality or small sizes for behaviour and take single stills for looks. LOOK at your screenshots and fix what is weak at least twice.
- First comment line of each file: what it is. "Author: Karl Bien Madrid".

## Coordinates
Logic space is 1200 x 800 (x right, y toward the camera). 3D: X = (x-600)/50, Z = (y-430)/50, Y up. A performer is about 2 units tall. Models face +Z. Yaw for a logic angle a (atan2(dy,dx)) is `PI/2 - a`.

## Files and owners
| file | global | owner |
|---|---|---|
| logic.js, logic.test.js | Fair | combat designer |
| models.js | Models | character artist |
| stage.js | Stage | environment and technical artist |
| fx.js | FX | effects artist |
| ui.js, icons.js, style.css, index.html | UI, Icons | interface designer |
| audio.js | Sound | audio designer |
| game.js, input.js | Game, Input | gameplay programmer |
Load order: three, logic, models, icons, fx, stage, audio, ui, input, game.

## Fair (logic.js)
`new Fair.Room(run)`, `g.tick(1/60, inputs)`. No page code inside. inputs[i], for each human:
`{ order, mx, my, ax, ay, pick, cast:[a,b,c], at:[[x,y]|null x3], ult, dash, dashAt:[x,y]|null }`
- `order`: null or a NEW order this frame: `{k:'move',x,y}`, `{k:'attack',id}`, `{k:'amove',x,y}`, `{k:'stop'}`, `{k:'hold'}`. The hero keeps following it (`h.order`) until done. Mouse play uses orders only. While following 'move' the hero does not attack; idle heroes attack enemies in range on their own; 'amove' attacks what it meets; 'attack' chases one target. mx,my (touch stick, gamepad) override orders and keep automatic attacks while moving.
- `ax,ay` cursor in logic space; `at[i]` overrides the aim of one skill; `cast[i]` stays true until used (`I.used` bit i is set when it fired). `dashAt` = dash toward a point.
- State to draw: g.heroes (x,y,a,md,go,hp,max,sh,show 0-100,dc dash charges,cd[],giant,swing,cast flags,dead,out,boxed,spin,rage,stun,order), g.foes (k or prop or boss, x,y,r,hp,max,cu curse,elite,stun,born,s,swing,fuse,mateOf), g.shots, g.zones (see existing kinds), g.pets, g.picks, g.float, g.bells, g.ring, g.gates, g.crates, g.marks, g.holes, g.hunter, g.spot, g.dark, g.flip, g.fake, g.enc, g.exit, g.open, g.S (route entry with act 0-2, kind, obj, boss, rule, hard, prize, bonus).
- `g.ev`: array of `[name,...args]` pushed by `say()`; read logic.js for the arguments. The page empties it every frame after giving it to FX, Sound and UI.

## Models (models.js), exists now
`Models.make(kind)` -> Group (userData.bones, mesh, u uniforms: uFlash, uTint, uRim, uRimK, uGone 0..1 dissolve); `Models.still(kind)` -> Mesh; `Models.animate(root, {t,go,walk,atk 0..1,fall,stun,ride,cheer,cast,dash,fly,mad,air,up,ring}, dt)`; kinds in `Models.names`. Boss kinds match boss ids except wax -> 'wax_boss'.

## Stage (stage.js)
`Stage.init(canvas, overlay2d)`, `Stage.size()`, `Stage.quality(0|1|2|'auto')`, `Stage.enter(room)` (build actors, dress the set for the act), `Stage.draw(room, dt, {aim:[x,y]})` (moves actors, camera, lights, calls FX.update, renders, then overlay: health bars, names), `Stage.show(kind, data, dt)` for menu scenes: 'title', 'pick' {ids, i} (chosen performer under a spotlight, big, to the right on wide screens, top on phones), 'market', 'end' {won}; `Stage.world(px,py)` -> [x,y] logic point under a screen point; `Stage.project(x,y,h)` -> [px,py,visible]; `Stage.foeAt(px,py)` -> foe under the cursor or null (forgiving radius); `Stage.hover(foe|null)` outline or tint; `Stage.intro(on)` boss entrance camera; `Stage.shake(n)`; `Stage.portrait(kind, size)` -> data URL of a rendered bust, cached; `Stage.scene`, `Stage.camera`.
## FX (fx.js)
`FX.init(scene, {level})`, `FX.level(n)`, `FX.events(list, room)`, `FX.update(room, dt, camera)` (draws g.zones telegraphs, g.shots, spins, auras, particles from room state), `FX.draw2d(ctx, project, dt)` damage numbers, `FX.preview(null | {h, skill, ax, ay})` range and area guide while aiming, `FX.marker(x,y,'move'|'attack')` order click marker, `FX.clear()`.
## Sound (audio.js)
`Sound.wake()` on first gesture, `Sound.events(list, room)`, `Sound.music(mode, act)` mode: title, menu, tent, boss, hunter, encore, win, lose, off; `Sound.ui(kind)` hover, click, buy, deny, prize, open; `Sound.volume({music:0..1, sfx:0..1})`, `Sound.pause(on)`. All synthesized.
## UI (ui.js)
All DOM. `UI.init({canvas ids})`, `UI.on = (action, value) => {}` set by game.js. `UI.screen(name, data)`: names and actions:
- title {hasRun, stop, tokens, best, wins} : resume, party, workshop, how, settings
- party {ids, own, tokens, diff, top, humans} : hero(id), unlock(id), swap, diff(+1|-1), two, begin, back
- pick {run, i, offers, grand, first} : take(n)
- deal {run, i, deal} : yes, no
- doors {run, doors} : door(n)   (show goal, twist rule, hard, prize for both)
- market {run, who} : buy(n), for(i), reroll, life, next
- poster {run} : enter
- result {room, run} : next
- end {won, why, run, tokens, opened} : workshop, party, title
- workshop {me} : upgrade(key), back;  how {} : back;  settings {opts, binds} : set([key,value]), bind(slot), back;  pause {} : resumeRoom, how, settings, title;  play {} : no card, HUD only
`UI.hudBuild(room, run, opts, binds)`, `UI.hud(room, run, dt)` every frame, `UI.events(list, room)`, `UI.shout(big, small, seconds)`, `UI.bossCard(name, line)` / `UI.bossCard(null)`. Touch buttons in the HUD: elements `[data-skill="0|1|2|ult|dash"]` and `#stick`; input.js listens to them. UI only shows state; it never changes it.
## Input (input.js)
`Input.init(canvas)`, `Input.read(room)` -> array for tick, `Input.mode` 'mouse'|'touch'|'pad', `Input.binds`, `Input.capture(slot, cb)`, `Input.reset()`.
Mouse play is like Dota 2: right click ground = move (hold to keep steering), right click enemy = attack, A + left click = attack move, S = stop, H = hold, Q W E = skills, R = showstopper, Space or F = dash toward the cursor, left click confirms an aimed skill, right click cancels it; quick cast on or off in settings (quick cast is the default: hold shows the guide, release fires). WASD is NOT used for movement. Touch: left stick moves, drag a skill button to aim it, tap to fire at the nearest. Gamepad: sticks, triggers, menu focus.
