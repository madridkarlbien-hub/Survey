// Share or Steal: the rules of every round. No drawing here, so bots can test the balance.
// Each round: make(r) -> state; press/release(s, p); tick(s, dt); it is over when s.over is set to
// { pot, pts:[a,b], say, traitor }. Points in the pot are shared at the end. Author: Karl Bien Madrid
(function (root) {
'use strict';
const other = p => 1 - p;
const end = (s, pot, a, b, say, traitor = null) => { if (!s.over) s.over = { pot, pts: [a, b], say, traitor }; };
const give = (p, n, m = 0) => p ? [m, n] : [n, m];

const ROUNDS = {
  lumpia: {
    name: 'Last Spring Roll', len: 20,
    how: 'Tap to grab the plate. The longer you wait, the fuller it gets. If Grandma is looking, you are caught.',
    kind: 'Nobody grabs: 8 to the pot', mean: 'Grab first: up to 6 for you',
    make: r => ({ r, t: 0, n: 1, lola: 'asleep', next: 2 + r() * 2.5, grab: null }),
    press(s, p) {
      if (s.over || s.t < .6) return;
      s.grab = p;
      if (s.lola === 'awake') { const [a, b] = give(other(p), Math.ceil(s.n / 2)); return end(s, 0, a, b, ['{x} got caught. Grandma gives the plate to {y}.', p], p); }
      const [a, b] = give(p, Math.ceil(s.n * .6)); end(s, 0, a, b, ['{x} took the whole plate.', p], p);
    },
    release() {},
    tick(s, dt) {
      s.t += dt; s.n = Math.min(10, 1 + Math.floor(s.t / 1.8)); s.next -= dt;
      if (s.next <= 0) { if (s.lola === 'asleep') { s.lola = 'stirring'; s.next = .55; } else if (s.lola === 'stirring') { s.lola = 'awake'; s.next = 1.1 + s.r() * 1.1; } else { s.lola = 'asleep'; s.next = 1.6 + s.r() * 2.6; } }
      if (s.t >= 20) end(s, 8, 0, 0, ['You both waited. Grandma fries a second plate.']);
    },
    bot: (s, p, b) => { if (b.at === undefined) b.at = s.r() < b.greed ? 7 + s.r() * 11 : 99; return s.t > b.at && s.lola === 'asleep' && s.next > .3; },
  },

  bahay: {
    name: 'Move the House', len: 20,
    how: 'Tap to step. Keep both ends of the house level or it falls. Hold your button to let go.',
    kind: 'Cross together: 8 to the pot', mean: 'Let go after halfway: 5 for you',
    make: r => ({ r, t: 0, x: [0, 0], held: [0, 0], down: [false, false], step: [0, 0], gust: 3 + r() * 2, blown: 0, who: 0 }),
    press(s, p) { if (s.over) return; s.down[p] = true; s.held[p] = 0; s.x[p] = Math.min(100, s.x[p] + 3); s.step[p]++; },
    release(s, p) { s.down[p] = false; s.held[p] = 0; },
    tick(s, dt) {
      s.t += dt; s.gust -= dt; s.blown = Math.max(0, s.blown - dt);
      if (s.gust <= 0) { s.gust = 2.6 + s.r() * 2.4; s.blown = .7; s.who = s.r() < .5 ? 0 : 1; s.x[s.who] = Math.max(0, s.x[s.who] - 6); }
      const mid = (s.x[0] + s.x[1]) / 2;
      for (const p of [0, 1]) if (s.down[p]) { s.held[p] += dt; if (s.held[p] > .6 && mid > 50 && !s.over) { const [a, b] = give(p, 5); s.drop = p; end(s, 0, a, b, ['{x} let go. {y} went into the river with the house.', p], p); } }
      if (Math.abs(s.x[0] - s.x[1]) > 16) { s.drop = s.x[0] < s.x[1] ? 0 : 1; end(s, 0, 0, 0, ['The house tipped over. Nobody has a house now.']); }
      if (s.x[0] >= 100 && s.x[1] >= 100) end(s, 8, 0, 0, ['The house made it across. That is teamwork.']);
      if (s.t >= 20) end(s, 0, 0, 0, ['Too slow. The river rose.']);
    },
    bot: (s, p, b) => {
      if (b.at === undefined) { b.at = s.r() < b.greed ? 55 + s.r() * 40 : 999; b.wait = 0; }
      const mid = (s.x[0] + s.x[1]) / 2; if (mid > b.at) return true;
      if (s.t < b.wait) return false;
      if (s.x[p] <= s.x[other(p)] + 3 && s.x[p] < 100) { b.wait = s.t + .22 + s.r() * .12; return true; } return false;
    },
  },

  pabitin: {
    name: 'Prize Rack', len: 22,
    how: 'Tap to jump when the frame swings low. Jump alone to take one prize. Jump together to shake down three.',
    kind: 'Jump together: 2 to the pot each time', mean: 'Jump alone: 1 for you, and the star is worth 4',
    make: r => ({ r, t: 0, left: 9, y: 0, ph: r() * 6, jump: [null, null], rest: [0, 0], pot: 0, pts: [0, 0], pend: null, fx: [] }),
    low: s => s.y > .62,
    press(s, p) { if (s.over || s.jump[p] !== null || s.rest[p] > 0) return; s.jump[p] = 0; },
    release() {},
    tick(s, dt) {
      s.t += dt; s.ph += dt * (1.9 + .7 * Math.sin(s.t * .8)); s.y = .5 + .5 * Math.sin(s.ph); s.fx = s.fx.filter(f => (f.t -= dt) > 0);
      const take = (p, both) => {
        const star = s.left <= 0; let n;
        if (both) { n = star ? 3 : 2; s.pot += n; s.left -= 3; } else { n = star ? 4 : 1; s.pts[p] += n; s.left--; }
        s.fx.push({ t: .9, p: both ? 2 : p, n }); if (star) s.star = both ? 2 : p;
      };
      for (const p of [0, 1]) {
        s.rest[p] = Math.max(0, s.rest[p] - dt);
        if (s.jump[p] === null) continue;
        const was = s.jump[p]; s.jump[p] += dt;
        if (was < .28 && s.jump[p] >= .28 && ROUNDS.pabitin.low(s) && s.star === undefined) { if (s.pend && s.pend.p !== p) { s.pend = null; take(p, true); } else s.pend = { p, t: .2 }; }
        if (s.jump[p] >= .56) { s.jump[p] = null; s.rest[p] = .3; }
      }
      if (s.pend && (s.pend.t -= dt) <= 0) { const p = s.pend.p; s.pend = null; take(p, false); }
      if (s.star !== undefined || s.t >= 22) {
        const [a, b] = s.pts, tr = s.star === 0 || s.star === 1 ? s.star : null;
        end(s, s.pot, a, b, tr !== null ? ['{x} jumped for the star alone.', tr] : s.star === 2 ? ['You brought the star down together.'] : ['Time. The frame goes back up.'], tr);
      }
    },
    bot: (s, p, b) => {
      if (b.mean === undefined) b.mean = s.r() < b.greed;
      if (s.jump[p] !== null || s.rest[p] > 0) return false;
      const o = s.jump[other(p)];
      if (!b.mean) { if (o !== null) return o > .05 && o < .17 && s.r() < .2; if (s.y > .55 && Math.cos(s.ph) > 0) { b.w = (b.w || 0) + 1; if (b.w > 22) { b.w = 0; return true; } } else b.w = 0; return false; }
      return s.y > .55 && Math.cos(s.ph) > 0 && s.r() < .09;
    },
  },

  videoke: {
    name: 'Karaoke', len: 24,
    how: 'Hold your button while your color passes the line. Two-color notes are duets. You can also sing over the other person\'s part.',
    kind: 'Sing your own parts and the duets: up to 8 to the pot', mean: 'Start before they do and sing longer: steal it for 2',
    make(r) {
      const notes = []; let t = 2, last = -1; const tune = [0, 2, 4, 2, 5, 4, 2, 0, 4, 7, 5, 4];
      for (let i = 0; i < 12; i++) { const who = i % 4 === 3 ? 2 : last === 0 ? (r() < .7 ? 1 : 0) : last === 1 ? (r() < .7 ? 0 : 1) : r() < .5 ? 0 : 1; if (who < 2) last = who; const d = who === 2 ? 1.5 : .9 + r() * .4; notes.push({ who, a: t, b: t + d, pitch: tune[i], in: [0, 0], res: null }); t += d + .45; }
      return { r, t: 0, notes, down: [false, false], at: [-9, -9], pot: 0, pts: [0, 0], stop: t + .4 };
    },
    press(s, p) { s.down[p] = true; s.at[p] = s.t; }, release(s, p) { s.down[p] = false; },
    tick(s, dt) {
      s.t += dt;
      // A press only counts for a note if it began close to that note, so nobody can lean on the button.
      for (const n of s.notes) {
        if (s.t > n.a && s.t <= n.b) for (const p of [0, 1]) if (s.down[p] && s.at[p] > n.a - .35) n.in[p] += dt;
        if (s.t > n.b && !n.res) {
          const f = n.in.map(x => x / (n.b - n.a) > .6);
          if (n.who === 2) { n.res = f[0] && f[1] ? 'duet' : 'miss'; if (n.res === 'duet') s.pot += 1; }
          else { const o = other(n.who); if (f[o] && n.in[o] > n.in[n.who] + .02) { n.res = 'steal'; n.by = o; s.pts[o] += 2; } else if (f[n.who]) { n.res = 'good'; s.pot += .5; } else n.res = 'miss'; }
        }
      }
      if (s.t >= s.stop) { const st = s.notes.filter(n => n.res === 'steal'), a = st.filter(n => n.by === 0).length, b = st.length - a, tr = a > b ? 0 : b > a ? 1 : null; end(s, Math.ceil(s.pot), ...s.pts, tr === null ? [s.pot > 6.5 ? 'The machine says 100. The neighbors say stop.' : 'The machine gives you a polite score.'] : ['{x} kept taking {y}\'s part.', tr], tr); }
    },
    bot: (s, p, b) => {
      const n = s.notes.find(n => s.t > n.a - .02 && s.t < n.b); if (!n) return false;
      if (b.n !== n) { b.n = n; b.steal = s.r() < b.greed * .7; b.late = n.a + s.r() * .2 - (b.steal ? .02 : 0); b.skip = s.r() < .08; }
      return s.t > b.late && !b.skip && (n.who === p || n.who === 2 || b.steal);
    },
  },

  paputok: {
    name: 'Hot Fuse', len: 18,
    how: 'Whoever holds the firecracker earns points. Tap to throw it over. Both hold your buttons to drown it in the bucket.',
    kind: 'Put it out together: 6 to the pot', mean: 'Keep it: 1 a second for you. If it blows, you lose 5',
    make: r => ({ r, t: 0, who: r() < .5 ? 0 : 1, fly: 0, fuse: 7 + r() * 8, earn: [0, 0], down: [false, false], held: [0, 0], both: 0 }),
    press(s, p) { if (s.over) return; s.down[p] = true; s.held[p] = 0; },
    release(s, p) { if (s.over) return; if (s.down[p] && s.held[p] < .28 && s.who === p && s.fly <= 0) { s.who = other(p); s.fly = .32; } s.down[p] = false; s.held[p] = 0; },
    tick(s, dt) {
      s.t += dt; s.fly = Math.max(0, s.fly - dt);
      for (const p of [0, 1]) if (s.down[p]) s.held[p] += dt;
      s.both = s.down[0] && s.down[1] ? s.both + dt : 0;
      if (s.fly <= 0 && !s.down[s.who]) s.earn[s.who] += dt;
      const e = s.earn.map(Math.floor);
      if (s.both > 1) return end(s, 6, ...e, ['Into the bucket. Nobody lost a finger.']);
      if (s.t >= s.fuse) { const w = s.who; e[w] -= 5; s.boom = w; end(s, 0, ...e, ['It blew up on {x}.', w]); }
    },
    bot: (s, p, b) => {
      if (b.mean === undefined) { b.mean = s.r() < b.greed; b.keep = .8 + s.r() * 2; b.since = 0; b.go = 3 + s.r() * 4; }
      if (!b.mean && (s.t > b.go || s.held[other(p)] > .35)) return true;
      if (s.who !== p || s.fly > 0) { b.since = s.t; b.keep = .6 + s.r() * 1.8; return false; }
      return s.t - b.since > b.keep && s.t - b.since < b.keep + .1;
    },
  },

  cake: {
    name: 'Cut the Cake', len: 22,
    how: 'The knife slides over three cakes. Either of you can tap to cut. Each of you keeps the side nearest to you.',
    kind: 'Cut near the middle: 3 to the pot each', mean: 'Cut on their side: the bigger piece is yours, up to 4. Too greedy and it falls',
    make: r => ({ r, t: 0, k: 0, x: 0, ph: r() * 6, wait: .8, cut: null, pot: 0, pts: [0, 0], bad: [0, 0] }),
    press(s, p) {
      if (s.over || s.wait > 0) return; const x = p ? -s.x : s.x, a = Math.abs(s.x); s.wait = 1.5; s.k++;
      if (a < .2) { s.pot += 3; s.cut = { x: s.x, p, r: 'fair' }; } else if (x > .82) { s.pts[other(p)] += 2; s.cut = { x: s.x, p, r: 'fell' }; }
      else { const w = s.x > 0 ? 0 : 1, n = 1 + Math.round(a * 3.6); s.pts[w] += n; if (w === p) s.bad[p]++; s.cut = { x: s.x, p, r: 'big', w, n }; }
    },
    release() {},
    tick(s, dt) {
      s.t += dt; if (s.wait > 0) { s.wait -= dt; if (s.wait <= 0) { s.cut = null; if (s.k >= 3) fin(s); } } else { s.ph += dt * (1.9 + s.k * .8); s.x = Math.sin(s.ph) * .98; } if (s.t >= 22) fin(s);
      function fin(s) { const [a, b] = s.bad, tr = a > b ? 0 : b > a ? 1 : null; end(s, s.pot, ...s.pts, tr === null ? [s.pot > 5 ? 'Fair slices. Somebody raised you right.' : 'That is a lot of crumbs.'] : ['{x} cut the cake like a thief.', tr], tr); }
    },
    bot: (s, p, b) => { if (s.wait > 0) { b.k = -1; return false; } if (b.k !== s.k) { b.k = s.k; b.mean = s.r() < b.greed; b.d = s.t + .5 + s.r() * 1.4; } const x = p ? -s.x : s.x; return s.t > b.d && (b.mean ? x > .5 && x < .76 : Math.abs(x) < .1); },
  },

  tower: {
    name: 'Brick by Brick', len: 26,
    how: 'Take turns. Tap to drop your brick on the tower. When it is not your turn, hold your button to pull one out.',
    kind: 'Stack ten bricks: 9 to the pot', mean: 'Pull a brick out: 3 for you, and the tower gets shaky',
    make: r => ({ r, t: 0, who: r() < .5 ? 0 : 1, st: [], ph: r() * 6, x: 0, lean: 0, shake: 0, down: [false, false], held: [0, 0], pts: [0, 0], took: [0, 0], wait: .5 }),
    press(s, p) { if (s.over) return; s.down[p] = true; s.held[p] = 0; if (s.who === p && s.wait <= 0) { s.st.push({ x: s.x, p }); s.lean += s.x * .5; s.who = other(p); s.wait = .35; s.held[p] = -9; } },
    release(s, p) { s.down[p] = false; s.held[p] = 0; },
    tick(s, dt) {
      s.t += dt; s.wait = Math.max(0, s.wait - dt); s.ph += dt * (2.1 + s.st.length * .16); s.x = Math.sin(s.ph); s.shake = Math.max(0, s.shake - dt * .06);
      for (const p of [0, 1]) if (s.down[p] && s.who !== p && s.st.length > 1) { s.held[p] += dt; if (s.held[p] > .4) { s.held[p] = -.5; s.st.splice(Math.floor(s.r() * (s.st.length - 1)), 1); s.pts[p] += 3; s.took[p]++; s.shake += .34; s.last = p; } }
      const w = Math.abs(s.lean) + s.shake; if (w > 1.15) { s.fell = Math.sign(s.lean) || 1; const tr = s.took[0] > s.took[1] ? 0 : s.took[1] > s.took[0] ? 1 : null; return end(s, 0, ...s.pts, tr === null ? ['Down it goes. Nobody is blaming anybody. Yet.'] : ['It fell. {x} had a pocket full of bricks.', tr], tr); }
      if (s.st.length >= 10) { const tr = s.took[0] > s.took[1] ? 0 : s.took[1] > s.took[0] ? 1 : null; return end(s, 9, ...s.pts, tr === null ? ['Ten bricks and it still stands.'] : ['It stands, even with {x} stealing from it.', tr], tr); } if (s.t >= 26) end(s, Math.floor(s.st.length / 2), ...s.pts, ['Time. Half a tower is still a tower.']);
    },
    bot: (s, p, b) => { if (b.mean === undefined) { b.mean = s.r() < b.greed; b.err = .16; b.take = 0; b.go = 0; } if (s.who === p) { b.hold = 0; if (b.turn !== s.st.length) { b.turn = s.st.length; b.go = s.t + .3 + s.r() * .6; } return s.t > b.go && s.wait <= 0 && Math.abs(s.x + Math.sign(s.lean) * Math.min(.5, Math.abs(s.lean))) < b.err && s.r() < .5; } if (b.mean && s.st.length > 3 && s.took[p] < 3 && s.t > (b.take || 3)) { b.hold = (b.hold || 0) + 1; if (b.hold < 3) return false; if (b.hold > 34) { b.take = s.t + 2.5; b.hold = 0; return false; } return true; } return false; },
  },

  candle: {
    name: 'Keep It Lit', len: 16,
    how: 'Wind comes from both sides. Hold your button to shield the candle. Let go and your hand collects coins instead.',
    kind: 'Still burning at the end: 9 to the pot', mean: 'Let the other person hold it: 1 coin every 2 seconds',
    make: r => ({ r, t: 0, fl: 1, wind: [0, 0], nx: [1 + r() * 2, 2 + r() * 2], down: [false, false], coin: [0, 0], free: [0, 0] }),
    press(s, p) { s.down[p] = true; }, release(s, p) { s.down[p] = false; },
    tick(s, dt) {
      s.t += dt; let hurt = .035; for (const p of [0, 1]) { s.nx[p] -= dt; if (s.nx[p] <= 0) { s.wind[p] = s.wind[p] ? 0 : 1; s.nx[p] = s.wind[p] ? 1 + s.r() * 1.1 : .9 + s.r() * 1.5; } if (s.wind[p] && !s.down[p]) hurt += .62; if (!s.down[p]) { s.coin[p] += dt / 2; s.free[p] += dt; } }
      const calm = hurt < .1; s.fl = Math.min(1, s.fl + (calm ? (s.down[0] && s.down[1] ? .22 : .1) : -hurt) * dt); const c = s.coin.map(Math.floor), g = s.free[0] - s.free[1], tr = Math.abs(g) > 4 ? (g > 0 ? 0 : 1) : null;
      if (s.fl <= 0) return end(s, 0, ...c, tr === null ? ['Out it goes. Now nobody can find the matches.'] : ['Dark. {x} was busy counting coins.', tr], tr); if (s.t >= 16) end(s, 9, ...c, tr === null ? ['Still burning. Look at you two.'] : ['It is still lit, no thanks to {x}.', tr], tr);
    },
    bot: (s, p, b) => { if (b.mean === undefined) { b.mean = s.r() < b.greed; b.d = 0; } if (s.wind[p] !== b.w) { b.w = s.wind[p]; b.d = s.t + .12 + s.r() * .2; } if (s.t < b.d) return !b.w; return b.mean ? !!b.w && s.fl < .24 : !!b.w || s.fl < .5; },
  },

  bell: {
    name: 'Dinner Bell', len: 24,
    how: 'Tap when the bell rings, not when something else shows up. Land together and you both eat.',
    kind: 'Hit it at nearly the same time: 2 to the pot', mean: 'Be clearly faster: 2 for you. Tap at the wrong thing: lose 1',
    make: r => ({ r, t: 0, k: 0, gap: 1.4 + r(), show: null, age: 0, hit: [null, null], pot: 0, pts: [0, 0], msg: null, won: [0, 0], lock: [0, 0] }),
    press(s, p) { if (s.over || s.lock[p] > 0 || !s.show && s.msg) return; if (!s.show || s.show !== 'bell') { s.pts[p]--; s.lock[p] = .7; s.msg = { p, k: 'wrong', t: .7 }; return; } if (s.hit[p] === null) s.hit[p] = s.age; },
    release() {},
    tick(s, dt) {
      s.t += dt; for (const p of [0, 1]) s.lock[p] = Math.max(0, s.lock[p] - dt); if (s.msg && (s.msg.t -= dt) <= 0) s.msg = null;
      if (!s.show) { s.gap -= dt; if (s.gap <= 0) { s.show = s.r() < .56 ? 'bell' : ['bucket', 'mic', 'star'][Math.floor(s.r() * 3)]; s.age = 0; s.hit = [null, null]; } }
      else { s.age += dt; const [a, b] = s.hit, both = a !== null && b !== null, first = Math.min(a ?? 9, b ?? 9);
        if (s.show !== 'bell') { if (s.age > .75) s.show = null, s.gap = .5 + s.r() * 1.1; }
        else if (both && Math.abs(a - b) <= .13) done('both'); else if (first < 9 && s.age - first > .13) done(a !== null && (b === null || a < b) ? 0 : 1); else if (s.age > 1.2) done(null); }
      if (s.k >= 6 && !s.msg || s.t >= 24) { const [a, b] = s.won, tr = a - b > 2 ? 0 : b - a > 2 ? 1 : null; end(s, s.pot, ...s.pts, tr === null ? [s.pot > 7 ? 'Dinner for two, right on time.' : 'Dinner is served. Mostly.'] : ['{x} ate before {y} sat down.', tr], tr); }
      function done(w) { s.k++; s.show = null; s.gap = .7 + s.r() * 1.3; if (w === 'both') s.pot += 2; else if (w !== null) { s.pts[w] += 2; s.won[w]++; } s.msg = { p: w, k: w === 'both' ? 'both' : w === null ? 'late' : 'won', t: .7 }; }
    },
    bot: (s, p, b) => { if (!s.show) { b.d = null; return false; } if (b.d === null || b.d === undefined) b.d = s.show === 'bell' ? .27 + s.r() * .16 - (s.r() < b.greed ? .06 : 0) : s.r() < .1 ? .4 : 99; return s.age > b.d && s.age < b.d + .1; },
  },

  gift: {
    name: 'Do Not Touch', len: 16,
    how: 'The present fills up while nobody touches it. It opens by itself, but you do not know when.',
    kind: 'Nobody touches it: 10 to the pot', mean: 'Snatch it: whatever is inside is yours, up to 7',
    make: r => ({ r, t: 0, open: 9 + r() * 6, n: 0, fake: 4 + r() * 4 }),
    press(s, p) { if (s.over || s.t < 1) return; s.by = p; end(s, 0, ...give(p, Math.min(7, s.n)), ['{x} could not leave it alone.', p], p); }, release() {},
    tick(s, dt) { s.t += dt; s.n = 1 + Math.floor(s.t / 1.8); s.shake = Math.abs(s.t - s.fake) < .4 || s.open - s.t < .5; if (s.t >= s.open) end(s, 10, 0, 0, ['Patience. It was worth it.']); },
    bot: (s, p, b) => { if (b.at === undefined) b.at = s.r() < b.greed ? 4 + s.r() * 9 : 99; return s.t > b.at; },
  },

  pour: {
    name: 'Say When', len: 14,
    how: 'Hold to pour. The bucket fills faster when you both pour. Let go when you want to stop. You cannot start again.',
    kind: 'Stop on the line: 8 to the pot', mean: 'Whoever stops last, on the line, gets 3 extra',
    make: r => ({ r, t: 0, y: 0, line: .66 + r() * .16, down: [false, false], st: [0, 0], off: [null, null] }),
    press(s, p) { if (!s.over && s.st[p] === 0) { s.st[p] = 1; s.down[p] = true; } }, release(s, p) { if (s.st[p] === 1) { s.st[p] = 2; s.down[p] = false; s.off[p] = s.t; } },
    tick(s, dt) {
      s.t += dt; for (const p of [0, 1]) { if (s.st[p] === 1) s.y += dt * (.075 + .03 * Math.sin(s.t * 1.7 + p)); if (s.st[p] === 0 && s.t > 4) { s.st[p] = 2; s.off[p] = 0; } }
      if (s.y > s.line + .1) { const l = s.st[0] === 1 ? s.st[1] === 1 ? null : 0 : 1; return end(s, 0, 0, 0, l === null ? ['All over the floor. You both kept pouring.'] : ['All over the floor. {x} would not stop.', l], l); }
      if (s.st[0] === 2 && s.st[1] === 2) { if (s.y < s.line - .05) return end(s, 2, 0, 0, ['Not quite full. You both got nervous.']); const d = s.off[0] - s.off[1], l = Math.abs(d) < .25 ? null : d > 0 ? 0 : 1; end(s, 8, ...(l === null ? [0, 0] : give(l, 3)), l === null ? ['Right on the line, together.'] : ['On the line. {x} held on longest.', l]); } if (s.t >= 14) end(s, 0, 0, 0, ['Too slow. It evaporated.']);
    },
    bot: (s, p, b) => { if (b.at === undefined) b.at = s.r() < b.greed ? .035 + s.r() * .06 : -.03 + s.r() * .05; return s.st[p] < 2 && s.t > .3 && s.y < s.line + b.at; },
  },

  clap: {
    name: 'High Five', len: 20,
    how: 'Tap when the rings meet to clap hands. Every clap is faster. Or leave them hanging.',
    kind: 'You both clap: 1 to the pot each time', mean: 'Keep your hand back when they clap: 1 for you',
    make(r) { const beats = []; let t = 2, g = 1.75; for (let i = 0; i < 12; i++) { beats.push({ t, hit: [false, false], res: null }); t += g; g = Math.max(.72, g * .9); } return { r, t: 0, beats, pot: 0, pts: [0, 0], cold: [0, 0], stop: t }; },
    press(s, p) { if (s.over) return; const b = s.beats.find(b => !b.res && Math.abs(b.t - s.t) < .2); if (b) b.hit[p] = true; else s.air = { p, t: s.t }; }, release() {},
    tick(s, dt) {
      s.t += dt; for (const b of s.beats) if (!b.res && s.t > b.t + .2) { const [x, y] = b.hit; if (x && y) { b.res = 'clap'; s.pot++; } else if (x || y) { const w = x ? 1 : 0; b.res = 'cold'; b.by = w; s.pts[w]++; s.cold[w]++; } else b.res = 'none'; s.last = { b, t: s.t }; }
      if (s.t >= s.stop) { const [a, b] = s.cold, tr = a - b > 1 ? 0 : b - a > 1 ? 1 : null; end(s, s.pot, ...s.pts, tr === null ? [s.pot > 8 ? 'Twelve claps, sore hands, good friends.' : 'Some of those were waves, honestly.'] : ['{x} left {y} hanging.', tr], tr); }
    },
    bot: (s, p, b) => { const n = s.beats.find(b => !b.res); if (!n) return false; if (b.n !== n) { b.n = n; b.o = (s.r() - .5) * .2; b.skip = s.r() < b.greed * .7 || s.r() < .04; } return !b.skip && s.t > n.t + b.o && s.t < n.t + b.o + .1; },
  },
};

// Hidden wishes. Each player gets one at the start; it pays out only at the very end.
const WISHES = {
  clean: ['Never betray them once', 6, (m, p) => m.bad[p] === 0], thief: ['Betray them at least twice', 5, (m, p) => m.bad[p] >= 2], rich: ['Have 30 or more in the pot before the last choice', 5, m => m.potEnd >= 30], poor: ['Have 14 or less in the pot before the last choice', 6, m => m.potEnd <= 14],
  loser: ['Be behind before the last choice', 5, (m, p) => m.before[p] < m.before[other(p)]], close: ['Finish within 4 points of each other', 6, m => Math.abs(m.raw[0] - m.raw[1]) <= 4], robbed: ['Share the pot while they steal it', 9, (m, p) => m.pick && !m.pick[p] && m.pick[other(p)]], bothbad: ['Both of you steal the pot', 9, m => m.pick && m.pick[0] && m.pick[1]], heart: ['Both of you share the pot', 5, m => m.pick && !m.pick[0] && !m.pick[1]],
};
// One of these may change a round.
const TWISTS = {
  fast: ['Double time', 'Everything runs faster.'], pot: ['Generous', 'The pot counts double.'], crime: ['Crime pays', 'Points you take for yourself count double.'], dark: ['Power cut', 'The lights keep going out.'], flip: ['Upside down', 'The whole table is turned over.'], tax: ['Conscience', 'Anyone who betrays loses 3.'],
};
const twist = (o, k) => { const r = { pot: o.pot, pts: [...o.pts], say: o.say, traitor: o.traitor }; if (k === 'pot') r.pot *= 2; if (k === 'crime') r.pts = r.pts.map(x => x > 0 ? x * 2 : x); if (k === 'tax' && r.traitor !== null) r.pts[r.traitor] -= 3; return r; };
// The people you can play against. greed(m) is how likely they are to turn on you this round.
const FAMILY = {
  bee: ['Auntie Bee', 'Kind. Never forgets a betrayal.', m => Math.min(.9, .06 + .32 * m.bad[0])], max: ['Cousin Max', 'Does whatever you did last.', m => m.hist.length && m.hist[m.hist.length - 1] === 0 ? .95 : .08],
  ray: ['Uncle Ray', 'A cheat, but a predictable one.', m => .6], dot: ['Grandma Dot', 'Nobody knows what she is thinking.', (m, r) => r() < .5 ? .02 : .95],
};

// The last decision: what happens to the pot.
function split(pot, a, b) { // true = keep it all
  if (a && b) return [0, 0];
  if (a) return [pot, 0]; if (b) return [0, pot];
  return [Math.ceil(pot / 2), Math.ceil(pot / 2)];
}
function rng(n) { let a = n >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const api = { ROUNDS, WISHES, TWISTS, FAMILY, twist, split, rng, other };
if (typeof module !== 'undefined') module.exports = api; else root.Kanya = api;
})(typeof window !== 'undefined' ? window : globalThis);
