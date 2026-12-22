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
    how: 'Hold your button while your color passes the line. Gold notes are duets. You can also sing over the other person\'s part.',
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
};

// The last decision: what happens to the pot.
function split(pot, a, b) { // true = keep it all
  if (a && b) return [0, 0];
  if (a) return [pot, 0]; if (b) return [0, pot];
  return [Math.ceil(pot / 2), Math.ceil(pot / 2)];
}
function rng(n) { let a = n >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const api = { ROUNDS, split, rng, other };
if (typeof module !== 'undefined') module.exports = api; else root.Kanya = api;
})(typeof window !== 'undefined' ? window : globalThis);
