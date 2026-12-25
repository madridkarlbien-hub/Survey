# Games progress

Author: Karl Bien Madrid. Built in order. Check a step off only when it is pushed.

## 1. Aswang sa Baryo (folder: aswang/)
- [x] logic.js: case generator and solver
- [x] art.js, game.js, style.css, index.html
- [x] Browser test (desktop and phone), full case played
- [x] Private artifact created https://claude.ai/artifact/W2mdwDtraP2HmzKEqvj4CL

## 2. Bayanihan o Kanya-kanya, the couch game for two (folder: couch/)
Quick rounds of co-op and betrayal for two people on one keyboard or phone.
- [x] Design and build
- [x] Browser test
- [x] Private artifact created https://claude.ai/artifact/GwoofHYXDYDxA3ZqyEdzoL

## 3. Tournament Arc, the anime draft battle (folder: draft/)
Draft original anime-style fighters on a budget, watch them fight. Synergy beats luck. About 10 minutes a run.
Design: 8 fights, 3 lives, shop of 5, two copies merge into a stronger form. Every fighter has an element and a trope
(Bida, Karibal, Sensei, Kalasag, Pilyo) that give team bonuses. Fights are automatic and have no dice. Look: black and white
manga page, one colour per element, cut-in panels for special moves.
- [x] logic.js with bots that prove synergy beats random picks
- [x] Art and page
- [x] Browser test
- [x] Private artifact created https://claude.ai/artifact/1GMzCqECWSQNrVCBA9icUs

## Redesign after feedback (English only, less generic look, stronger gameplay)
- [x] All three games in English. Renamed: The Monster Next Door (aswang/), Share or Steal (couch/)
- [x] The Monster Next Door rebuilt: hand-held lamp, live-lit 3D faces, seven nights, gifts
- [x] Share or Steal: new look and deeper play (two-ink print look with real hands, 12 rounds, secret goals, twists)
- [x] Tournament Arc rebuilt: sculpted manga fighters, captain creator, 36 fighters, 28 pieces of gear, 7 arenas, hand-fired special chains, ranks
- [x] The Monster Next Door: more variety (new signs, special visitors, events, gifts, endless mode)

## Seven Moons (`moons/`), started Dec 23
You are the sea serpent Bakunawa. Circle spirits with your own body to swallow them. Every band of your body has a power, and only the bands inside the loop go off, so their order is the build. The whole screen is woven cloth.
- [x] Rules: coil, bands, spirits, seven moons, market; bots check balance
- [x] Woven look (ikat threads in a shader, stepped textile figures)
- [x] Page, controls for mouse, keys and touch, sound made of gongs
- [x] Played at laptop and phone size, artifact created
Private artifact: https://claude.ai/artifact/6RdLJN3mwUauKaQpERxxQ9
Ideas for later runs (not promised): harder tides after a win, a daily sea, a few more spirits. Bots with random bands win about 17%.
### Seven Moons, second pass (Dec 23)
- [x] Moonstones: a rule-changing reward after each moon
- [x] Four serpents to start with, six harder tides after a win, a daily sea
- [x] Two more creatures: Sirena (her song turns you) and the Sarimanok (a rare bird worth chasing)
- [x] Bots, browser test at both sizes, artifact updated
Bot results: Bakunawa wins about 30% at tide 0 and 4% at tide 6. The Storm Serpent is the strongest start (50%).

### Tournament Arc, second pass (Dec 23)
- [x] 15 element combos: two chained specials of different elements set off a named team attack, with a collection to fill
- [x] 12 captain techniques, one learned after rounds 2, 4 and 6
- [x] Hard matches: a tougher opponent for a known reward
- [x] Bots, browser test at both sizes, artifact updated
Bot results: aiming for combos wins the title 73% of the time at rank 0 and 25% at rank 5; random buying 5%; always taking hard matches 55%.

## Closing Night (`fair/`), asked for by the user on Dec 23
Four animal performers fight through 15 tents of a carnival that will not close. Its systems follow Dota 2's Midway of Madness (star-rated rooms, a hunter when time runs out, souvenirs that change skills, backstage deals, sideshows, wheel and spotlight boss, encore). Names, characters, story and art are original. Look: jointed plywood puppets under one swinging lamp, so every shadow moves.
- [x] Rules: heroes, skills, souvenirs, rooms, bosses, shop, deals, sideshows, workshop; bots check balance
- [x] Puppet art, swinging lamp and shadows
- [x] Page, mouse, keys, touch, second player, organ music
- [x] Played at laptop and phone size, artifact created
Link: https://claude.ai/artifact/28bMawssjrtYUKfyx1CEX6 (slug 0928845b-7a17-4dda-af50-230ca5c177bd).
Results: a clumsy simulated player finishes 13 of 14 tours on the first night and 6 of 14 on the second; four bots finish 14% on the fourth. Doing nothing never wins. No person has played it yet.
Ideas for later: more bosses and sideshows, a second souvenir set per performer.

## Closing Night 2 (`fair/`), asked for by the user on Dec 23: polished studio look, more bosses, variety, depth, Dota-style mouse controls
The live artifact runs version 2 as of commit 547d977 (Dec 24, Manila). Contract for the team of agents: `fair/TEAM.md`. The user explicitly asked for a swarm of agents, one per studio role, and to keep improving until usage runs out, then resume after the reset.
- [x] Rules: 10 bosses, 8 goals, 5 sideshows, doors, showstoppers, perfect dodge, headline acts, charm suits
- [x] 3D cast in models.js, first pass
- [x] Dota-style orders in logic.js, balance again
- [x] stage.js, fx.js, audio.js, ui.js, icons.js, style.css, input.js, game.js
- [x] Integrate, test at laptop and phone size, two QA agents
- [x] Fix the phone QA list
- [x] Fix the laptop QA list: rolled skill keys, orders while stunned, act 1 plays itself, stops too short, readable timetable numbers, friendly fire colour, twins framing, act dressing in menus, first-fight teaching, map travel; then update the artifact again
- [x] Update the artifact (slug 0928845b-7a17-4dda-af50-230ca5c177bd), delete puppets.js
- [ ] Ideas for later: teach-by-play for each performer, idle player still wins some Carousel and Twins fights on the first night, Bruno slightly behind, real laptop frame rate unknown (ask the user)
- [ ] After that: use what was learned to raise the other games (Tournament Arc done; left: Seven Moons, Monster Next Door, Share or Steal)

## Tournament Arc 2 (`arc/`), started Dec 24: the same studio treatment as Closing Night
Contract for the team of agents: `arc/TEAM.md`. Version 1 stays in `draft/` and stays live until this one is tested. Cel-shaded 3D fighters, commanded with the mouse, formation, counters, 48 fighters with two paths each, camp events, rival leaders, a much deeper captain creator.
- [x] logic.js: rules, 48 fighters, balance by bots
- [x] cast.js: 3D cast
- [x] stage.js, fx.js: arenas, camera, effects
- [x] ui.js, icons.js, style.css, index.html
- [x] audio.js
- [x] game.js, input.js
- [x] Integrate, QA at laptop and phone size, fix
- [x] Update the artifact at the same link, done Dec 25 (slug 022516fd-4273-4da5-8568-63bb1e77f1c4)
Results: careless bot wins the title 19%, decent 62%, sharp 89% at rank 0. No person has played it yet; real frame rate and sound unknown.
Ideas for later: fighters are small on landscape phones, the "Hold anything" hint covers part of the first phone draft, a new lost-ending scene, gamepad.

## The Monster Next Door 2 (`barrio/`), started Dec 25: studio treatment
Contract: `barrio/TEAM.md`. Version 1 stays in `aswang/` and stays live until this one is tested. A stormy Philippine town: study visitors by lamp, choose who stays, place guests in rooms, read the evidence in the morning, accuse at dusk. Look: a living engraving in black, bone and red.
- [x] logic.js: 24 people, 8 creatures, solvable cases, balance by bots
- [x] people.js: 3D townsfolk and creatures
- [x] stage.js: engraving shader, door, house, weather
- [x] ui.js, icons.js, style.css, index.html
- [x] audio.js
- [x] game.js, input.js
- [ ] Integrate, QA at laptop and phone size, fix
- [ ] Update the artifact at the same link (slug eb1845f8-4d71-403a-9697-d4c7f5fdfe1d)
