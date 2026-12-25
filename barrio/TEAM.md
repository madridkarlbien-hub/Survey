# The Monster Next Door, version 2: team contract
A horror game of looking closely and reasoning, for one player, mouse first. Version 1 is in `../aswang/` (read it, never edit it): neighbors knock at night, you study each one by lamp and decide who comes in. The player liked its concept and its style (black, bone and red; a face lit live by your lamp) and wants more variety, depth and a polished studio feel. They grew up with Philippine folklore and asked first for a detective game about finding the aswang among neighbors. Version 2 joins both.

## The game in one paragraph
A small Philippine town in the 1950s, seven nights of a storm. The bridge is down and yours is the last house with a lit lamp: an old wood-and-stone house with capiz windows. Each night people knock. By lamp and with a few folk tools you study who is at the door and let them in or turn them away. Those you let in **stay**: you choose which room they sleep in, they help the house, they talk, and if one is not a person, someone will be hurt before morning. Each morning the house holds real evidence. You reason out who did it, and at dusk you may accuse one guest. Survive to the seventh dawn with as many true neighbors as you can.

## Pillars
1. **Looking is the game.** The lamp in your hand is the cursor. Signs are physical and visible, never a text line that says "suspicious".
2. **Fair horror.** Every case can be solved from evidence; never a coin toss. When you lose you learn which sign you missed and see it again.
3. **Short and tight.** A night takes 3 to 5 minutes, a run 25 to 35. No busywork: reviewers of similar games disliked repeated radio chatter and nightly room searches. Skip nothing scary, repeat nothing dull.
4. **Dread, not noise.** Slow build, silence, one or two earned shocks per run. Violence happens off screen. No gore, nothing sexual, no harm shown to children.
5. **People matter.** 24 townsfolk with names, faces, jobs, habits, ties and secrets. You remember them.

## Creatures (names are proper nouns; all other text is English)
Eight, each with 4 or more signs at the door, its own way of hurting the house, its own evidence, one weakness, and a page in the notebook: Aswang (takes a neighbor's shape; the reflection in its eyes is upside down), Manananggal (leaves its lower half behind at night), Tiyanak (a crying bundle someone carries in), Tikbalang (leads people astray; wrong knees, wrong shadow), Kapre (smoke, size, ember), White Lady (cold, wet, no footprints, seen in the mirror), Nuno (small, offended, curses), Mangkukulam (a living person who uses dolls; the hardest, all signs are human). Use real folk remedies where they exist: salt, garlic, vinegar, ash, holy water, a reversed ladder, clothes worn inside out. Early nights use two or three creatures; each run hides a different set. Treat folklore with respect and curiosity, no jokes at its expense.

## Rules for everyone
- Edit ONLY your own files. Needs elsewhere go in your final report. Plain scripts, no build step, no new libraries (`three.js` is a bundled subset of three r188 as global THREE: check its exports). Must run from file:// and in a sandboxed page.
- Simple English, few words. American spelling. No emoji. No text under 14px. No generic AI look: no gradients for decoration, glass cards, pill badges, letterspaced caps. No names or likenesses from existing games.
- Palette: near-black, bone, one red. Red means blood, danger or the wax seal: use it rarely. **The look is a living engraving**: 3D scenes shaded with fine ink lines, cross-hatching and stipple that follow the form and thicken into darkness, lamp light carving shapes out of black. Not pixel dithering any more; high resolution, crisp, rich. Think old etchings and woodcuts, brought to life.
- Works at 1366x768 and 360x740 (touch). prefers-reduced-motion respected; a setting for softer shocks. 60 fps on an ordinary laptop, 30 on a mid phone.
- No git, no publishing, no global installs, no deleting files you did not create. Tests and stills go in your own scratchpad folder under `/tmp/claude-0/s/561240651630/scratchpad/team/`.
- 4 cores shared: one browser at a time, runs under 60 seconds, close it after. Playwright with `NODE_PATH=$(npm root -g)`, args `--use-gl=swiftshader --enable-unsafe-swiftshader`. LOOK at your stills, be a harsh critic, fix, repeat at least four rounds.
- First line of each file: what it is, then "Author: Karl Bien Madrid". Our last two games, `../fair/` and `../arc/`, hold working patterns (shaders, saves, touch, audio engine).
- Usage limits can cut you off at any time: keep your file loading and saved at every step.

## Files, globals, owners
| file | global | owner |
|---|---|---|
| logic.js, logic.test.js | Town | game designer and writer |
| people.js | People | character artist |
| stage.js | Stage | environment artist (house, door, weather, light, effects) |
| ui.js, icons.js, style.css, index.html | UI, Icons | interface designer |
| audio.js | Sound | audio designer |
| game.js, input.js | Game, Input | gameplay programmer |
Load order: three, logic, people, icons, stage, audio, ui, input, game.

## Flow of a night
Dusk (house view: guests in rooms, one chance to accuse, pick 1 of 3 preparations) -> Door (4 to 6 visitors; for each: look with the lamp, use tools, ask up to 2 questions, let in or turn away) -> Rooms (place new guests; who sleeps beside whom matters) -> Night (short, almost no control: sounds, light under doors, one choice such as "go and look" or "stay") -> Morning (evidence in rooms, who is hurt, gone or grateful; you mark the notebook) -> next Dusk. Night 7 is different: they all come at once.

## Logic API (logic.js, no page code, deterministic per seed)
Header FIRST, within minutes, because everyone reads it: all functions, data tables and event names. Expected shape: `Town.newRun({seed, level, daily})`; `run.phase` 'dusk'|'door'|'rooms'|'night'|'morning'|'end'; `Town.view(run)` gives exactly what the player may know; `Town.act(run, name, data)` -> events `[name, ...args]`; `Town.visitor(run)` -> `{person, signs:[ids to show], face, prop, ask:[question ids], twin}`; tools `{id, uses}`: lamp oil, hand mirror, salt, bell, garlic, vinegar, holy water and others, each with a visible reaction to show (`react: 'flinch'|'burn'|'none'|...`); rooms with neighbors list; evidence items `{room, kind, text, points to}`; accusations and what follows; notebook with a logic grid of suspects against signs and evidence; `Town.solve(run)` proves that each case is solvable from the view alone and returns the reasoning. PEOPLE (24), CREATURES (8), SIGNS (25+), TOOLS, ROOMS, PREPS, EVENTS, ENDINGS, difficulty levels, a daily town, unlocks between runs.
People: `{id, name, age, job, look, voice, ties, secret, lines}`. `look` keys and allowed values are listed in `Town.LOOKS`; the character artist implements exactly those ids. SIGNS entries say what must be visible or audible: `{id, creature, name, how, where:'eyes'|'mouth'|'neck'|'hands'|'feet'|'shadow'|'mirror'|'breath'|'sound'|'smoke'|..., needs: tool or null}`.

## People (people.js)
`People.make(person, {signs, creature})` -> THREE.Group, a life-size figure seen from the head to the knees at the door and whole in rooms (feet at y 0, 1.5 to 1.8 tall, facing +Z), userData.bones; `People.pose(group, state, dt)` with state `{t, act:'stand'|'talk'|'plead'|'cold'|'flinch'|'burn'|'reveal'|'sit'|'sleep'|'leave'|'hurt', k, look:[x,y] where they look, blink, mood}`; `People.sign(group, id, amount)`; `People.reveal(group, creature, k)` transformation; `People.portrait(person, size, mood)` -> canvas. Faces are the heart of the game: 24 Filipino townsfolk of all ages, individual, believable, dignified, sculpted rather than cartoonish, still beautiful at full-screen size.
## Stage (stage.js)
`Stage.init(canvas, overlay2d)`, `size()`, `quality(0|1|2|'auto')`, `Stage.show(kind, data)` kinds 'title', 'dusk' (dollhouse cut view of the house with guests in rooms), 'door', 'rooms', 'night', 'morning' (one room at a time with evidence to find), 'reveal', 'end'; `Stage.lamp(px,py)` moves the lamp light to a screen point; `Stage.draw(dt)`; `Stage.pick(px,py)` -> what is under the pointer (part of the visitor, room, evidence, tool); `Stage.tool(id, px, py, state)` shows the tool in hand (the mirror really reflects); `Stage.event(e, run)`; `Stage.busy()`; `Stage.shock(k)`; `Stage.weather({rain, wind, fog, flash})`. It exposes the engraving material and light uniforms as `Stage.ink(material options)` so people.js and stage.js share one look: the environment artist writes that shader FIRST and tells nobody else to wait: people.js may start with its own copy and switch.
## UI (ui.js)
DOM only, over the scene. `UI.init(root, act)`, `UI.screen(name, data)`, `UI.hud(view, dt)`, `UI.event(e, view)`, `UI.say(who, text, opts)` for speech, `UI.teach(text|null)`. Notebook with creature pages, people and a deduction grid that is a pleasure to use. Header lists every screen and act name FIRST.
## Sound (audio.js)
`Sound.init()`, `volume(kind, v)`, `scene(name, data)`, `event(e, view)`, `ui(name)`, `voice(person, text)` (wordless murmured speech per person), `near(kind, distance, pan)` for things moving around the house. All synthesized: rain on a tin roof, gecko, dogs, old wood, wind, breath, a radio before it dies, a guitar and strings theme with a kundiman soul, silence used on purpose. The tiktik gets quieter the closer it is.
## Game (game.js, input.js)
Flow, saves under `barrio:` that survive reload anywhere, settings, mouse (move lamp, click to act, wheel or right-click to hold a tool), touch (drag the lamp, thumb-safe buttons), keyboard shortcuts, first-night teaching by doing. `window.__town` hooks: `start({seed, night, phase})`, `goto(phase)`, `act(name, data)`, `auto(on)`, `run`, `view`, `errors`, `log`.
