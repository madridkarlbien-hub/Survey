// The Monster Next Door 2, the people: 24 townsfolk and what some of them really are, sculpted, dressed, shaded and animated in code.
// Author: Karl Bien Madrid
(function () {
'use strict';
const T = window.THREE, PI = Math.PI, TAU = PI * 2, { sin, cos, abs, sign, min, max, hypot, exp, sqrt, atan2, floor, round } = Math;
const lerp = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const seedOf = s => { let a = 7; for (const c of String(s)) a = (a * 31 + c.charCodeAt(0)) | 0; return a; };
const rnd = s => { let a = seedOf(s); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const bell = (v, c, w) => exp(-(((v - c) / w) ** 2));

/* ================= 1. clay: a small distance-field sculpting kit (millimetres, y up, z toward the viewer, 0 at eye level) ================= */
// a mass is an ellipsoid or a capsule melted into (or carved out of) what is there; a stroke raises or cuts the skin along a line drawn on the face
function Clay() {
  const M = [], S = [];
  const both = (o, f) => { f(1); if (o.m) f(-1); };
  const c = {
    M, S,
    ball(p, r, o = {}) { both(o, s => { const q = o.rot || [0, 0, 0], e = new T.Euler(q[0], q[1] * s, q[2] * s), m = new T.Matrix4().makeRotationFromEuler(e).elements; M.push({ t: q[0] || q[1] || q[2] ? 1 : 0, s: o.cut ? -1 : 1, k: o.k || 6, x: p[0] * s, y: p[1], z: p[2], a: r[0], b: r[1], c: r[2], br: max(...r), R: m }); }); return c; },
    bar(p, q, r0, r1, o = {}) { both(o, s => { const dx = (q[0] - p[0]) * s, dy = q[1] - p[1], dz = q[2] - p[2]; M.push({ t: 2, s: o.cut ? -1 : 1, k: o.k || 6, x: p[0] * s, y: p[1], z: p[2], dx, dy, dz, L: 1 / (dx * dx + dy * dy + dz * dz), r0, r1, br: 0, cx: (p[0] + q[0]) / 2 * s, cy: (p[1] + q[1]) / 2, cz: (p[2] + q[2]) / 2, B: hypot(dx, dy, dz) / 2 + max(r0, r1) }); }); return c; },
    line(pts, amp, w, o = {}) { if (abs(amp) < .02) return c; both(o, s => { const P = pts.map(p => [p[0] * s, p[1], p[2] ?? 1]), xs = P.map(p => p[0]), ys = P.map(p => p[1]), e = w * 2.4; S.push({ P, amp, w, x0: min(...xs) - e, x1: max(...xs) + e, y0: min(...ys) - e, y1: max(...ys) + e, back: o.back }); }); return c; },
    d(x, y, z) {
      let d = 1e3;
      for (let i = 0; i < M.length; i++) {
        const m = M[i]; let e, X, Y, Z;
        if (m.t === 2) {
          X = x - m.cx; Y = y - m.cy; Z = z - m.cz; const R = d + m.k + m.B; if (m.s > 0 ? (R > 0 && X * X + Y * Y + Z * Z > R * R) : 0) continue;
          X = x - m.x; Y = y - m.y; Z = z - m.z; let h = (X * m.dx + Y * m.dy + Z * m.dz) * m.L; h = h < 0 ? 0 : h > 1 ? 1 : h; X -= m.dx * h; Y -= m.dy * h; Z -= m.dz * h; e = sqrt(X * X + Y * Y + Z * Z) - m.r0 - (m.r1 - m.r0) * h;
        } else {
          X = x - m.x; Y = y - m.y; Z = z - m.z; const q = X * X + Y * Y + Z * Z, R = m.s > 0 ? d + m.k + m.br : m.br + m.k - min(d, 0); if (R > 0 && q > R * R) continue;
          if (m.t === 1) { const r = m.R, a = X * r[0] + Y * r[1] + Z * r[2], b = X * r[4] + Y * r[5] + Z * r[6]; Z = X * r[8] + Y * r[9] + Z * r[10]; X = a; Y = b; }
          const a = X / m.a, b = Y / m.b, g = Z / m.c, k0 = sqrt(a * a + b * b + g * g), a1 = a / m.a, b1 = b / m.b, g1 = g / m.c, k1 = sqrt(a1 * a1 + b1 * b1 + g1 * g1); e = k1 < 1e-6 ? -m.br : k0 * (k0 - 1) / k1;
        }
        const k = m.k; if (m.s > 0) { const h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * .25; } else { e = -e; const h = max(k - abs(d - e), 0) / k; d = max(d, e) + h * h * k * .25; }
      }
      if (d < 14 && z > 6) { const f = z < 26 ? (z - 6) / 20 : 1; for (let i = 0; i < S.length; i++) { const s = S[i]; if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue; const h = near(s.P, x, y); d -= s.amp * near.w * exp(-h / (s.w * s.w)) * f; } }
      return d;
    },
    // walk a ray in from outside until it meets the skin
    hit(ox, oy, oz, dx, dy, dz, far) { let t = far; for (let i = 0; i < 26; i++) { const d = c.d(ox + dx * t, oy + dy * t, oz + dz * t); t -= d * .82; if (d < .03 && d > -.03) break; if (t < 1) { t = 1; break; } } return t; },
    n(x, y, z, e = .55) { const a = c.d(x + e, y - e, z - e), b = c.d(x - e, y - e, z + e), g = c.d(x - e, y + e, z - e), h = c.d(x + e, y + e, z + e), X = a - b - g + h, Y = -a - b + g + h, Z = -a + b - g + h, l = hypot(X, Y, Z) || 1; return [X / l, Y / l, Z / l]; }
  }; return c;
}
// squared distance to a drawn line, near.w = its pressure there
function near(P, x, y) { let b = 1e9; if (P.length === 1) { near.w = P[0][2]; return (x - P[0][0]) ** 2 + (y - P[0][1]) ** 2; } for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], dx = q[0] - p[0], dy = q[1] - p[1]; let h = ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy); h = h < 0 ? 0 : h > 1 ? 1 : h; const X = x - p[0] - dx * h, Y = y - p[1] - dy * h, d = X * X + Y * Y; if (d < b) { b = d; near.w = p[2] + (q[2] - p[2]) * h; } } return b; }

/* ================= 2. the head ================= */
// every number a face is made of; a person only lists what differs
const FACE = { age: 35, male: 1, child: 0, w: 1, len: 1, fat: 0, jaw: 0, chin: 0, cheek: 0, brow: 0, eye: 1, hood: 0, tilt: 0, bag: 0, nose: 0, bridge: 0, tip: 0, lip: 0, mouth: 0, ear: 0, neck: 0, skew: 0, teeth: 0 };
const EYE_R = 16, EYE_Z = 68.5;
function measures(f) {
  const ch = f.child, L = f.len * (1 - .17 * ch), old = sm(45, 82, f.age);
  return { old, ex: 31.5 - 2 * ch + (f.gap || 0), L, ny: -47 * L * (1 - .06 * ch) + (f.nl || 0) + (f.male ? 0 : 1.5), my: -68 * L, cy: -106 * L, hw: 13.6 * f.eye * (1 + .02 * ch), hu: 4.6 * f.eye * (1 + .16 * ch) * (1 - .26 * f.hood - .2 * old), hl: 5 * f.eye * (1 + .1 * ch) * (1 - .12 * old), mw: (25 + 2.4 * f.mouth) * (1 - .14 * ch) };
}
function sculpt(f) {
  const c = Clay(), q = measures(f), { old, ex, L, ny, my, cy, mw } = q, ch = f.child, ma = f.male * (1 - ch), W = f.w * (1 - .035 * ch), fat = f.fat + .55 * ch, thin = max(0, -f.fat), y = v => v * L;
  const hol = max(0, thin * .8 + old * .75 - max(0, f.fat) * .8), nb = f.bridge, nw = 1 + .16 * f.nose, ns = 1 - .2 * ch, lp = 1 + .32 * f.lip - .34 * old;
  // skull
  c.ball([0, 36 + 4 * ch, -14], [73 * W + 2 * ch, 79 + 2 * ch, 91 + ch], { k: 1 });
  c.ball([0, 42, 28], [62 * W, 50, 57 + 2 * ch - ma * 1.5], { k: 22 });
  c.ball([25, 47 , 45], [24, 22, 37], { k: 20, m: 1 });
  c.ball([0, 17, 58], [50 * W, 14, 27.5 + 2.2 * ma + 1.6 * f.brow - 1.5 * ch], { k: 13 });
  if (ma > 0 || f.brow > 0) c.bar([9, 15, 78], [43, 21, 66], 7, 6.5 + ma + f.brow, { k: 9, m: 1 });
  // face block, upper jaw, cheekbones, jaw
  c.ball([0, y(-34), 36], [55 * W, 58 * L, 45], { k: 16 });
  c.ball([0, y(-58), 57], [32 * W, 27 * L, 32.5], { k: 16 });
  c.ball([42 * W, y(-23), 48.5], [21 + 1.6 * f.cheek, 15 + 2 * fat, 25 + 2 * f.cheek], { k: 20, m: 1, rot: [0, .55, -.25] });
  c.ball([33 * W, y(-47), 40], [(25 + 3 * (1 - f.male)) * W, 29 * L, 31 - 6 * hol], { k: 22, m: 1 });
  c.bar([51 * W, y(-20), 41], [64 * W, -9, -6], 9 + f.cheek * .7, 7.5, { k: 22, m: 1 });
  c.ball([0, y(-46), 24], [(57 + 3 * f.jaw - 5 * hol) * W, 47 * L, 47], { k: 22 });
  c.bar([60 * W, -8, -4], [(48 + 4 * f.jaw + 3 * fat) * W, y(-71), 6], 11, 11 + 1.5 * ma + 2 * max(0, fat), { k: 22, m: 1 });
  c.bar([(48 + 4 * f.jaw + 3 * fat) * W, y(-71), 6], [15 * W, y(-94), 63], 11 + 1.5 * ma, 13, { k: 20, m: 1 });
  c.ball([0, cy + 9, 67 + 3 * f.chin], [18 + 3 * f.jaw + 2 * ma, 12 + 2 * max(0, f.chin), 16.5 + 1.5 * f.chin], { k: 15 });
  c.ball([0, y(-84), 30], [38 * W, 18 + 7 * max(0, fat), 40], { k: 20 });
  if (fat > 0) { c.ball([39 * W, y(-46), 46], [21 + 4 * fat, 25 * L, 22 + 5 * fat], { k: 18, m: 1 }); if (f.fat > .3) c.ball([0, y(-104), 34], [34, 13 + 6 * f.fat, 30], { k: 16 }); }
  // eye sockets, then lids as skin over the ball of the eye
  c.ball([ex + 2, 3 - 1.5 * old, 97], [19.5, 11.5 + 1.5 * hol, 15.5 + 2.6 * hol], { k: 11, cut: 1, m: 1 });
  c.ball([ex, 0, EYE_Z], [EYE_R + 1.5, EYE_R + 1.5, EYE_R + 1.5], { k: 5.5, m: 1 });
  const tl = u => f.tilt * u * 1.6 - old * .9 * max(0, u);
  const lid = (h, v, z) => [ex + h * q.hw, v + tl(h), z || 1];
  const tired = .35 + .65 * sm(20, 46, f.age), crease = 7.6 - 1.4 * f.hood;
  c.line([lid(-.95, 3.2, .3), lid(-.5, crease - .3), lid(.1, crease + .8), lid(.75, crease - 1.2), lid(1.25, .8, .4)], -(1.15 - .55 * f.hood), 1.25, { m: 1 });
  c.line([lid(-.8, 7.5, .5), lid(-.2, crease + 5), lid(.5, crease + 4.6 - 1.5 * f.hood), lid(1.15, 4.6 - 3 * f.hood, 1.1), lid(1.5, -.5, .4)], 1.2 + 1.5 * f.hood + .9 * old, 3.4, { m: 1 });
  c.line([lid(-1, -4, .4), lid(-.5, -8.6), lid(.2, -10.8), lid(.9, -8.6, .6)], -(.45 * tired + .9 * f.bag + .8 * old), 1.7, { m: 1 });
  c.line([lid(-.6, -5.6, .6), lid(.1, -7), lid(.8, -5.6, .6)], .6 + 1.2 * f.bag + .5 * old, 2.4, { m: 1 });
  c.line([[ex - 15, -7, .6], [ex - 9, -15], [ex + 4, -22, .5]], -(.5 * tired + 1.5 * old + .5 * f.bag), 3.4, { m: 1 });
  // nose
  const nz = 81.5 + 3.2 * nb - 2 * ch, tz = 99 + 1.8 * nb + 2.4 * f.tip - 6 * ch;
  c.bar([0, 9, nz - 5], [0, ny + 14, tz - 8], 6.6, 7.4 * ns, { k: 10 });
  c.bar([0, ny + 26, tz - 15], [0, ny + 13, tz - 9.2], 7, 7.6 * ns, { k: 7 });
  if (f.hook) c.ball([0, ny + 27, tz - 9.6], [6, 9, 6], { k: 7 });
  c.ball([0, ny + 8.5 - 1.2 * f.tip - 1.5 * (f.hook || 0), tz - 8.4], [10 * nw * ns, 8.6 * ns, 10 * ns], { k: 6 });
  c.ball([12.6 * nw * ns, ny + 5.6, 85 - 3 * ch + nb], [7.6 * nw * ns, 6.8 * ns, 9.6 * ns], { k: 5.5, m: 1, rot: [0, .35, .1] });
  c.bar([0, ny + 3, tz - 7], [0, ny - 1.5, 87 - 4 * ch], 3.6 * ns, 4.2, { k: 4 });
  c.ball([6.8 * nw * ns, ny + .4, tz - 11.4], [3.9 * nw * ns, 3.6 * ns, 6.6 * ns], { k: 2.4, cut: 1, m: 1, rot: [.35, .45, 0] });
  c.line([[17.6 * nw * ns, ny + 13, .4], [20.4 * nw * ns, ny + 7], [19.4 * nw * ns, ny + .8], [15 * nw * ns, ny - 2, .4]], -1.7, 1.7, { m: 1 });
  c.line([[13.5 * nw * ns, ny + 13.6, .5], [9.6 * nw * ns, ny + 9, .8], [8.6 * nw * ns, ny + 4, .5]], -.8, 2, { m: 1 });
  // lips: the bow, two pillows below, the seam, the groove above
  const lz = 90 - 3.5 * ch - 2 * old + .4 * (f.mz || 0);
  c.bar([4.6, my + 4.4 * lp, lz + .6], [mw * .84, my + 1, lz - 9.5], 4.7 * lp, 2.3, { k: 5, m: 1 });
  c.ball([0, my + 3.2 * lp, lz + 1.6], [5, 3.8 * lp, 4.2], { k: 4 });
  c.bar([6, my - 5.2 * lp, lz - .6], [mw * .78, my - 2.6, lz - 9.6], 5.3 * lp, 2.6, { k: 5, m: 1 });
  c.ball([0, my - 5 * lp, lz - 1], [9, 4.6 * lp, 5.4], { k: 5 });
  const seam = x => { const u = abs(x) / mw; return -.9 * bell(u, 0, .2) + .7 * bell(u, .42, .3) - 1.1 * sm(.7, 1, u) + (.9 * f.smile || 0) * u * u; };
  c.seam = seam; const sl = []; for (let i = -8; i <= 8; i++) sl.push([i / 8 * mw, my + seam(i / 8 * mw), 1 - .35 * abs(i / 8)]);
  c.line(sl, -2.7, 1.35);
  c.line([[2, my + 8.4 * lp, .8], [6, my + 9.4 * lp], [mw * .6, my + 5.4 * lp, .7], [mw * .96, my + .6, .3]], .75, 1.15, { m: 1 });
  c.line([[0, ny - 4], [0, my + 11 * lp]], -1.35, 2.3); c.line([[4.2, ny - 3, .6], [5.4, my + 10.4 * lp]], .75, 1.6, { m: 1 });
  c.line([[-13, my - 13.5, .5], [0, my - 14.6], [13, my - 13.5, .5]], -2.1 - .5 * old, 4.2);
  c.line([[mw + 1.4, my + .4], [mw + 2.6, my - 3.4, .7]], -1.5 - old, 2.6, { m: 1 });
  c.line([[0, cy + 14], [0, cy + 4, .6]], -.5 * ma, 2.6);
  // folds that come with the years
  const nl = .15 + .75 * sm(26, 50, f.age) + 1.75 * old + .4 * max(0, f.fat);
  c.line([[20 * nw, ny + 7, .8], [25, ny - 5], [30, my + 6], [32.5, my - 6, .5]], -nl, 2.5, { m: 1 });
  c.line([[25, ny + 5, .7], [31, ny - 6], [36.5, my + 4, .8]], nl * .85, 5, { m: 1 });
  c.line([[mw + 4, my - 5, .6], [mw + 5, my - 14], [mw + 2, my - 22, .4]], -(1.6 * old), 2.4, { m: 1 });
  c.line([[mw + 12, my - 10, .6], [mw + 13, my - 20]], 2.2 * old * (1 - thin * .5), 6, { m: 1 });
  c.ball([47 * W, y(-52), 84], [17, 24, 14 + 7 * hol], { k: 26, cut: hol > .12 ? 1 : 0, m: 1 }); if (hol <= .12) c.M.length -= 2;
  if (hol > .1) c.ball([82 * W, 24, 46], [14 + 5 * hol, 24, 25], { k: 20, cut: 1, m: 1 });
  const fw = old * 1.5 + .4 * sm(30, 50, f.age); // forehead
  for (let i = 0; i < 4; i++) { const yy = 33 + i * 8.2; c.line([[-37 + i * 3, yy - 3, .2], [-22, yy + 1.4], [-7, yy - 1.6 + i % 2, .8], [9, yy - .8, .9], [24, yy + 1.7 - i % 2], [38 - i * 3, yy - 2.4, .2]], -fw * (1 - i * .12), 1.35); }
  c.line([[4.6, 12, .5], [5.8, 19], [5, 26, .3]], -(.5 * sm(30, 60, f.age) + .8 * old + .4 * max(0, f.brow)), 1.5, { m: 1 });
  for (let i = -1; i < 2; i++) c.line([[ex + 17.5, 1 + i * 2.2, .5], [ex + 23, 1.4 + i * 5.4], [ex + 28, 1.5 + i * 9.5, .2]], -(1.35 * old + .3 * sm(30, 48, f.age)), 1.15, { m: 1 });
  if (old > .4) for (let i = 0; i < 5; i++) c.line([[(i - 2) * 6, my + 9 - abs(i - 2), .7], [(i - 2) * 6.6, my + 15, .3]], -.75 * (old - .2), .8);
  // neck: column, the two cords, windpipe, the slope to the shoulders
  const nr = 45 + 7 * ma + 3 * f.neck + 4 * max(0, f.fat) - 13 * ch - 4 * thin - 3 * old * (1 - max(0, f.fat));
  c.bar([0, -60, -20], [0, -190, -30], nr, nr + 2, { k: 12 });
  const cord = .55 + .5 * thin + .55 * old + .3 * ma - .5 * ch;
  if (cord > .2) { c.bar([54, -58, -12], [11, -178, 24], 6.5 + 2.2 * cord, 4 + 2 * cord, { k: 11 - 2.5 * cord, m: 1 }); c.ball([0, -178, 34], [8, 8, 9], { k: 8, cut: 1 }); }
  if (ma) c.ball([0, -133, 28], [8.5, 10, 9.5 + 2 * thin + 1.5 * old], { k: 10 });
  if (old > .3 && f.fat < .5) c.bar([7, y(-100), 40], [6, -160, 22], 3, 2, { k: 9, m: 1 });
  c.bar([20, -118, -42], [60, -186, -44], 22, 18, { k: 22, m: 1 });
  Object.assign(c, { q, tl, nw, ns, lz, lp, tz, nr }); return c;
}

/* ================= 3. meshes: everything is collected here, in millimetres from the floor, then cut into one skinned mesh per kind of surface ================= */
function Bag() { return { p: [], n: [], uv: [], hat: [], ink: [], si: [], sw: [], h0: [], h1: [], i: [] }; }
// w = [[bone, weight], ...] at most four
function put(g, p, n, o) {
  g.p.push(p[0], p[1], p[2]); g.n.push(n[0], n[1], n[2]); const uv = o.uv || [.002, .002]; g.uv.push(uv[0], uv[1]); const h = o.hat || [0, 0, 0]; g.hat.push(h[0], h[1], h[2]); const k = o.ink || [1, 0, 0, 0]; g.ink.push(k[0], k[1], k[2], k[3]);
  let w = o.w; if (w.length > 4) { w = w.slice().sort((a, b) => b[1] - a[1]).slice(0, 4); } let s = 0; for (const e of w) s += e[1]; s = s || 1; for (let i = 0; i < 4; i++) { g.si.push(w[i] ? w[i][0] : 0); g.sw.push(w[i] ? w[i][1] / s : 0); }
  const a = o.h; for (let i = 0; i < 4; i++) { g.h0.push(a ? a[i] : 0); g.h1.push(a ? a[i + 4] : 0); } return g.p.length / 3 - 1;
}
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// the engraver's guide lines: slices leaning back through the form, so that they bend over nose, cheek and brow
const guide = p => { const u = p[1] + p[2] * .62 + p[0] * .16, w = atan2(p[0], p[2] + 22) * 82 + p[1] * .3; return [u * .001, (w - u * .55) * .001]; };

// the grid of the face. Rows follow the lids and the lips; the eye and mouth rows are doubled so that both can open
function headRows(f, q, lite) {
  const R = [], S = lite ? 1.7 : 1, up = [], D = PI / 180, k = q.L;
  const run = (a, b, step) => { const n = max(1, round(abs(b - a) / (step * S))), r = []; for (let i = 0; i < n; i++) r.push(lerp(a, b, i / n)); return r; };
  for (const e of [89, 72, 56, 43]) up.push({ y: 26, e: e * D, z: 0 }); // crown, under the hair
  for (const e of run(33, 3, 3.6)) up.push({ y: 26, e: e * D, z: lerp(10, 2, e / 33) });
  for (const y of run(26, 9, 2.1)) up.push({ y, e: 0, z: 10 });
  for (const y of [9, 7.4, 6, 4.7, 3.5, 2.4, 1.4, .6].filter((_, i) => !lite || i % 2 === 0)) up.push({ y, e: 0, z: 10 });
  up.push({ y: 0, e: 0, z: 10, eye: 1 }); R.push(...up); R.push({ y: 0, e: 0, z: 10, eye: 2, cut: 'eye' });
  for (const y of [-.9, -2, -3.4, -5, -6.8, -8.8, -11, -13.4].filter((_, i) => !lite || i % 2)) R.push({ y, e: 0, z: 10 });
  const nb = q.ny; for (const y of run(-15.6, nb + 9, 2.2)) R.push({ y, e: 0, z: 10 });
  // the ray tips down to look at the underside of the nose
  for (const y of run(nb + 9, nb - 4, 1.35)) { const t = sm(nb + 9, nb + 1, y) * .78 * (1 - sm(nb, nb - 6, y) * .55); R.push({ y, e: -t, z: 10, tilt: 1 }); }
  for (const y of run(nb - 4, q.my + 5, 1.7)) R.push({ y, e: -.35 * sm(q.my + 5, nb - 4, y), z: 10, tilt: 1 });
  for (const y of [5, 3.4, 2, .9]) R.push({ y: q.my + y, e: 0, z: 10 });
  R.push({ y: q.my, e: 0, z: 10, lip: 1 }); R.push({ y: q.my, e: 0, z: 10, lip: 2, cut: 'lip' });
  for (const y of [-.9, -2, -3.4, -5, -6.8, -8.8]) R.push({ y: q.my + y, e: 0, z: 10 });
  for (const y of run(q.my - 11, q.cy + 14, 2.4)) R.push({ y, e: 0, z: 10 });
  const base = q.cy + 14; for (const e of run(0, 50, 5)) R.push({ y: base, e: -e * D, z: 10 });
  const a = { y: base, e: -50 * D, z: 10 }; for (let i = 0; i <= 4; i++) { const t = i / 4; R.push({ y: lerp(a.y, -122, t), e: a.e * (1 - t), z: lerp(10, -16, t) }); }
  for (const y of run(-128, -188, 6.5)) R.push({ y, e: 0, z: -18 }); R.push({ y: -188, e: 0, z: -18 });
  return R;
}
function headCols(lite) { // azimuths, dense in front
  const a = [], S = lite ? 1.75 : 1; let v = 0; while (v < 180) { a.push(v); v += (v < 14 ? 1.7 : v < 46 ? 2.15 : v < 66 ? 3.5 : v < 90 ? 7 : 12) * S; } const r = a.slice(1).filter(v => v < 174).reverse().map(v => -v); return [...r, ...a.filter(v => v < 174), 180].map(v => v * PI / 180);
}

function buildHead(B, f, lite) {
  const c = sculpt(f), q = c.q, rows = headRows(f, q, lite), cols = headCols(lite), nc = cols.length, g = B.skin, W = B.id, sk = f.skew;
  const o = B.at.head; // where the head's own zero is, on the standing figure
  const gap = (x, up) => { const u = (abs(x) - q.ex) / q.hw, a = abs(u); if (a >= 1) return { g: 0, t: c.tl(cl(u, -1, 1)) }; return { g: up ? q.hu * pow1(1 - a ** 2.3, .8) * (1 - .1 * u) : q.hl * pow1(1 - a ** 2.2, .95) * (1 + .22 * u), t: c.tl(u) }; };
  function pow1(a, b) { return Math.pow(max(a, 0), b); }
  const HIT = rows.map(() => []);
  const cast = (r, a, y) => { const ca = cos(r.e), dx = sin(a) * ca, dy = sin(r.e), dz = cos(a) * ca, oy = r.tilt ? y + 95 * Math.tan(-r.e) : y; const t = c.hit(0, oy, r.z, dx, dy, dz, 150); return [dx * t, oy + dy * t, r.z + dz * t]; };
  for (let j = 0; j < rows.length; j++) { const r = rows[j]; for (let i = 0; i < nc; i++) {
    const a = cols[i]; let p = cast(r, a, r.y);
    if (abs(a) < 1.2 && r.e === 0 && (r.y < 24 && r.y > -26 || abs(r.y - q.my) < 13)) {
      const eye = r.y > -26, near0 = eye ? r.y : r.y - q.my; let y = r.y;
      for (let it = 0; it < 2; it++) { let x = p[0];
        if (eye) { const upper = r.eye === 1 || (r.eye !== 2 && r.y > 0), G = gap(x, upper), k = 1 - sm(0, upper ? 20 : 21, abs(r.y)); y = r.y + (upper ? G.g : -G.g) * k + G.t * k; }
        else { const u = abs(x) / q.mw; y = r.y + c.seam(cl(x, -q.mw, q.mw)) * (1 - sm(4, 13, abs(near0))); }
        p = cast(r, a, y); }
    }
    HIT[j].push(p);
  } }
  // how far the skin stands from the axis, as a chart, so that each point can learn from which directions the light is blocked
  const GW = 128, GH = 128, chart = new Float32Array(GW * GH).fill(-1), Y0 = -190, Y1 = 118, cx = a => (a / PI * .5 + .5) * (GW - 1), cyy = y => (y - Y0) / (Y1 - Y0) * (GH - 1);
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < nc; i++) { const A = HIT[j][i], C = HIT[j + 1][i + 1], x0 = cx(cols[i]), x1 = cx(cols[i + 1]), y0 = cyy(C[1]), y1 = cyy(A[1]), D = HIT[j][i + 1], E2 = HIT[j + 1][i]; const rr = p => hypot(p[0], p[2] - 10);
    for (let yy = Math.ceil(min(y0, y1)); yy <= max(y0, y1); yy++) for (let xx = Math.ceil(x0); xx <= x1; xx++) { if (yy < 0 || yy >= GH) continue; const s = (xx - x0) / (x1 - x0 || 1), t = cl((yy - y1) / (y0 - y1 || 1)); const v = lerp(lerp(rr(A), rr(D), s), lerp(rr(E2), rr(C), s), t), k = yy * GW + xx; if (v > chart[k]) chart[k] = v; } }
  const look = (a, y) => { const X = cl(cx(a), 0, GW - 1.01), Y = cl(cyy(y), 0, GH - 1.01), i = X | 0, j = Y | 0, s = X - i, t = Y - j, k = j * GW + i, m = (u, v) => u < 0 ? v : v < 0 ? u : 0; const A = chart[k], b = chart[k + 1], C = chart[k + GW], D = chart[k + GW + 1]; return A < 0 || b < 0 || C < 0 || D < 0 ? max(A, b, C, D) : lerp(lerp(A, b, s), lerp(C, D, s), t); };
  const horizon = (p, n) => { const T1 = nrm(cross3([0, 1, 0], n)), T2 = cross3(n, T1), h = []; if (abs(n[1]) > .97) return null; for (let k = 0; k < 8; k++) { const a = k * PI / 4, d = [T1[0] * cos(a) + T2[0] * sin(a), T1[1] * cos(a) + T2[1] * sin(a), T1[2] * cos(a) + T2[2] * sin(a)]; let m = 0; for (const t of [3.5, 6, 9, 13, 18, 25, 34, 46]) { const x = p[0] + d[0] * t, y = p[1] + d[1] * t, z = p[2] + d[2] * t, az = atan2(x, z - 10), s = look(az, y); if (s < 0) continue; const e = [sin(az) * s - p[0], y - p[1], 10 + cos(az) * s - p[2]], v = dot3(e, n) / (hypot(e[0], e[1], e[2]) + 1.2); if (v > m) m = v; } h.push(m); } return h; };
  const ao = (p, n) => { let a = 0; for (const [t, w] of [[2.5, .3], [6, .3], [13, .25], [24, .15]]) a += w * cl(1 - c.d(p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t) / t); return 1 - .82 * a; };
  // which bone moves what
  const weigh = (p, r) => {
    const x = abs(p[0]), y = p[1], z = p[2], s = p[0] >= 0 ? 'L' : 'R', w = [];
    let ne = y < -86 ? sm(-96, -150, y + max(0, z - 25) * .85 - max(0, -z - 10) * .5) : 0, ch = sm(-150, -186, y);
    if (ne > 0) { w.push([W.neck, ne * (1 - ch)]); if (ch > 0) w.push([W.chest, ne * ch]); }
    let rest = 1 - ne; const front = sm(-5, 45, z);
    if (rest > .001) {
      let jaw = 0; if (front > 0) { const lo = r.lip === 2 || (!r.lip && y < q.my - .01), at = 1 - sm(38, 66, x), cn = .5 * at * sm(.72, 1, x / q.mw); jaw = front * (lo ? (r.lip ? 1 - (1 - .5 * at) * sm(.72, 1, x / q.mw) : lerp(x > q.mw ? .5 * at : 1 - (1 - .5 * at) * sm(.72, 1, x / q.mw), at, sm(0, 20, q.my - y))) : cn * (1 - sm(0, 20, y - q.my))); }
      let lu = 0, ll = 0, br = 0, sn = 0, bi = 0; const u = (x - q.ex) / q.hw;
      if (z > 30 && y < 30 && y > -26 && abs(u) < 1.6) { const G = gap(p[0], true), H = gap(p[0], false), full = (G.g + H.g) / (q.hu + q.hl), yl = y - G.t; if ((r.eye === 1 || (!r.eye && r.y > 0))) lu = full * (1 - sm(0, 6.5, yl - G.g)); else ll = full * (1 - sm(0, 9, -yl - H.g)); }
      if (z > 20) { br = bell(y, 21, 13) * sm(8, 26, x) * (1 - sm(45, 62, x)); bi = bell(y, 19, 13) * (1 - sm(9, 28, x)); sn = bell(x, q.mw + 4, 14) * bell(y, q.my + 4, 15) * front * .8; }
      const tot = lu + ll + br + bi + sn + jaw, k = tot > 1 ? 1 / tot : 1; if (lu > .01) w.push([W['lidU' + s], lu * k * rest]); if (ll > .01) w.push([W['lidD' + s], ll * k * rest]); if (br > .02) w.push([W['brow' + s], br * k * rest]); if (bi > .02) w.push([W.browM, bi * k * rest]); if (sn > .02) w.push([W['lip' + s], sn * k * rest]); if (jaw > .01) w.push([W.jaw, jaw * k * rest]); w.push([W.head, max(0, 1 - tot * k) * rest + 1e-4]);
    } return w;
  };
  // no two halves of a face are the same
  const bend = p => [p[0] + sk * (1.1 * sin(p[1] * .021 + 1) + .5 * sin(p[1] * .06)) * sm(0, 50, p[2]), p[1] + sk * .03 * p[0] * sm(10, 50, p[2]) * bell(p[1], -30, 60), p[2]];
  const ID = [], skinTone = f.tone || .8;
  for (let j = 0; j < rows.length; j++) { ID.push([]); for (let i = 0; i < nc; i++) { let p = HIT[j][i]; const r = rows[j]; let n = c.n(p[0], p[1], p[2], r.eye || abs(r.y - q.my) < 6 ? .4 : .6);
    const G = guide(p), A = ao(p, n), z = p[2] > 0 ? 1 : 0, back = p[2] < 25 && abs(p[0]) < 90;
    const uv = p[2] > 14 && p[1] > -125 && p[1] < 92 ? [.5 + p[0] / 164, (p[1] + 125) / 217] : [.004, .004];
    const b = bend(p); ID[j].push(put(g, add3(b.map(v => v * B.hs), o), n, { uv, hat: [G[0], G[1], 0], ink: [skinTone * A, 0, 0, 0], w: weigh(p, r), h: p[1] > -108 && r.y > -115 ? horizon(p, n) : null }));
    if (!z && 0) back;
  } }
  for (let pass = 0; pass < 3; pass++) for (const H of [g.h0, g.h1]) { const O = H.slice(); for (let j = 1; j + 1 < rows.length; j++) for (let i = 0; i < nc; i++) { const a = ID[j][i] * 4, b = ID[j - 1][i] * 4, e = ID[j + 1][i] * 4, l = ID[j][(i + nc - 1) % nc] * 4, m = ID[j][(i + 1) % nc] * 4; for (let k = 0; k < 4; k++) H[a + k] = O[a + k] * .4 + (O[b + k] + O[e + k] + O[l + k] + O[m + k]) * .15; } }
  // skin between the points; the sides and back use every other row
  const tri = (a, b, d) => g.i.push(a, b, d);
  const wide = i => abs(cols[i]) > 1.18, pairs = []; for (let j = 0; j + 1 < rows.length; j++) if (!rows[j + 1].cut) pairs.push(j);
  const big = []; for (let k = 0; k < pairs.length; k++) { const j = pairs[k]; if (pairs[k + 1] === j + 1 && !rows[j + 1].eye && !rows[j + 1].lip) { big.push([j, j + 2, j + 1]); k++; } else big.push([j, j + 1]); }
  for (let i = 0; i < nc; i++) { const i2 = (i + 1) % nc, A = wide(i), E2 = wide(i2);
    if (A && E2) for (const [j, e] of big) { tri(ID[j][i], ID[e][i], ID[e][i2]); tri(ID[j][i], ID[e][i2], ID[j][i2]); }
    else if (A || E2) for (const [j, e, m] of big) { if (m === undefined) { tri(ID[j][i], ID[e][i], ID[e][i2]); tri(ID[j][i], ID[e][i2], ID[j][i2]); } else if (A) { tri(ID[j][i], ID[m][i2], ID[j][i2]); tri(ID[j][i], ID[e][i], ID[m][i2]); tri(ID[e][i], ID[e][i2], ID[m][i2]); } else { tri(ID[j][i], ID[m][i], ID[j][i2]); tri(ID[m][i], ID[e][i2], ID[j][i2]); tri(ID[m][i], ID[e][i], ID[e][i2]); } }
    else for (const j of pairs) { tri(ID[j][i], ID[j + 1][i], ID[j + 1][i2]); tri(ID[j][i], ID[j + 1][i2], ID[j][i2]); } }
  B.head = { c, q, f, HIT, ID, rows, cols, bend, o, horizon, ao, gap, tri };
  rims(B, lite); return B.head;
}
// lids have an edge, lashes and a wet rim; lips have an inside; behind them a dark mouth with teeth
function rims(B, lite) {
  const { c, q, f, HIT, ID, rows, cols, bend, o } = B.head, g = B.skin, W = B.id, hs = B.hs, at = p => add3(bend(p).map(v => v * hs), o), wOf = id => { const r = []; for (let k = 0; k < 4; k++) if (g.sw[id * 4 + k] > 0) r.push([g.si[id * 4 + k], g.sw[id * 4 + k]]); return r; };
  const jU = rows.findIndex(r => r.eye === 1), jL = jU + 1, mU = rows.findIndex(r => r.lip === 1), mL = mU + 1;
  for (const s of [1, -1]) {
    const E = [s * q.ex, 0, EYE_Z], S = s > 0 ? 'L' : 'R', id = cols.map((a, i) => i).filter(i => HIT[jU][i][2] > 40 && abs(abs(HIT[jU][i][0]) - q.ex) < q.hw + 2.5 && HIT[jU][i][0] * s > 0);
    for (const up of [1, 0]) { const row = up ? jU : jL, A = [], C = []; for (const i of id) { const p = HIT[row][i], d = nrm(sub3(p, E)), inn = add3(E, d, EYE_R - .6), n = nrm([d[0] * .3, up ? -1 : 1, .55]), w = wOf(ID[row][i]); A.push(put(g, at(p), n, { w, ink: [up ? .28 : 1.05, 0, 0, 0], hat: [0, p[0] * .001, 0], uv: [.004, .004] })); C.push(put(g, at(inn), n, { w, ink: [up ? .1 : .55, 0, 0, .12], hat: [.002, p[0] * .001, 0], uv: [.004, .004] })); }
      for (let i = 0; i + 1 < id.length; i++) { const a = A[i], b = A[i + 1], e = C[i], h = C[i + 1]; up ? g.i.push(a, e, h, a, h, b) : g.i.push(a, h, e, a, b, h); } }
    // lashes: straight, dark, a little longer on women and children
    const len = (f.male && !f.child ? 4.2 : 6) * (1 - .35 * q.old), nl = lite ? 9 : 19;
    for (const up of [1, 0]) for (let k = 0; k < (up ? nl : nl * .6 | 0); k++) { const u = (k + .7) / (up ? nl + .4 : nl * .6), t = u * (id.length - 1), i = min(t | 0, id.length - 2), v = t - i, row = up ? jU : jL, p = mix3(HIT[row][id[i]], HIT[row][id[i + 1]], v), uu = (p[0] * s - q.ex) / q.hw; if (abs(uu) > .97) continue; const w = wOf(ID[row][id[v > .5 ? i + 1 : i]]), L = len * (up ? .75 + .35 * uu : .42) * (1 - .4 * abs(uu)), d = nrm([s * uu * .75, up ? -.25 : -.55, 1]), tip = add3(add3(p, d, L), [0, up ? L * .42 : 0, 0]), mid = add3(p, d, L * .55), h = B.hair, n = [0, up ? -.4 : .4, .9], th = up ? .42 : .25, wd = { w, ink: [.05, 0, 0, 0] };
      const a = put(h, at(add3(p, [-th, 0, 0])), n, wd), b = put(h, at(add3(p, [th, 0, 0])), n, wd), e = put(h, at(mid), n, wd), t2 = put(h, at(tip), n, wd); h.i.push(a, b, e, e, b, a, a, e, t2, t2, e, a); }
    // the ball itself, its drawing is made in the shader
    const e = B.eyes, N = lite ? 10 : 16, w = [[W['eye' + S], 1]], base = e.p.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const a = (i / N * 2 - 1) * 1.15, b = (j / N * 2 - 1) * .8, d = [sin(a) * cos(b), sin(b), cos(a) * cos(b)]; const bulge = .9 * (1 - sm(.3, .46, hypot(d[0], d[1]))); put(e, at(add3(E, d, EYE_R + bulge)), d, { w, uv: [d[0], d[1]], hat: [s, 0, 0], ink: [1, 0, 0, 0] }); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = base + j * (N + 1) + i; e.i.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
    // the small fold at the inner corner
    { const p = [s * (q.ex - q.hw * .93), c.tl(-1) - .1, EYE_Z + 9.6], id0 = g.p.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU, b = j / 4 * 1.5, d = [sin(b) * cos(a), sin(b) * sin(a), cos(b)]; put(g, at([p[0] + d[0] * 2.3, p[1] + d[1] * 1.7, p[2] + d[2] * 2.6]), d, { w: [[W.head, 1]], ink: [.5, 0, 0, .1], hat: [d[0] * .003, 0, 0], uv: [.004, .004] }); } for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const a = id0 + j * 7 + i; g.i.push(a, a + 8, a + 1, a, a + 7, a + 8); } }
  }
  // inside of the lips, the dark, the teeth
  const id = cols.map((a, i) => i).filter(i => abs(HIT[mU][i][0]) < q.mw * 1.02 && HIT[mU][i][2] > 30);
  for (const up of [1, 0]) { const row = up ? mU : mL, R = [[], [], []]; for (const i of id) { const p = HIT[row][i], w = wOf(ID[row][i]), u = p[0] / q.mw, t = up ? -1 : 1; R[0].push(put(g, at(p), [0, t * .8, .6], { w, ink: [.5, 0, 0, 0], hat: [p[1] * .001, p[0] * .001, 0] })); R[1].push(put(g, at([p[0] * .97, p[1] - t * .4, p[2] - 4]), [0, t * .9, .3], { w, ink: [.3, 0, 0, 0], hat: [p[1] * .001 + .004, p[0] * .001, 0] })); R[2].push(put(g, at([p[0] * .92, p[1] - t * 9, p[2] - 9 - 4 * abs(u)]), [0, t * .9, .3], { w: [[up ? W.head : W.jaw, 1]], ink: [.04, 0, 0, 0], hat: [0, 0, 0] })); }
    for (let r = 0; r < 2; r++) for (let i = 0; i + 1 < id.length; i++) { const a = R[r][i], b = R[r][i + 1], e = R[r + 1][i], h = R[r + 1][i + 1]; up ? g.i.push(a, e, h, a, h, b) : g.i.push(a, h, e, a, b, h); } }
  const zc = c.lz - 34; for (const up of [1, 0]) { const n = lite ? 8 : 14, R = 25, base = B.teeth.p.length / 3; for (let i = 0; i <= n * 3; i++) { const a = (i / (n * 3) * 2 - 1) * 1.05, e = i % 3, gapp = abs(a) < .001 && f.teeth ? 1 : 0; const cx = sin(a) * R * .84, cz = zc + 1 + cos(a) * R - (e === 0 ? .9 : 0); const w = [[up ? W.head : W.jaw, 1]], ht = up ? 8.2 - 1.6 * abs(a) : 6.6, y0 = q.my + (up ? .7 : -2.6), bite = (up ? -1 : 1) * (e === 0 ? .7 : 0); const n1 = nrm([sin(a) + (e === 1 ? -.3 : e === 2 ? .3 : 0), 0, cos(a)]); for (let j = 0; j < 2; j++) put(B.teeth, at([cx, j ? y0 + (up ? ht : -ht) : y0 - bite * 1.2, cz - (j ? 1.5 : 0)]), n1, { w, ink: [e === 0 ? .25 : gapp ? 0 : j ? .55 : .8, 0, 0, 0], hat: [i * .001, j * .008, 0] }); }
    for (let i = 0; i < n * 3; i++) { const a = base + i * 2; up ? B.teeth.i.push(a, a + 2, a + 3, a, a + 3, a + 1) : B.teeth.i.push(a, a + 3, a + 2, a, a + 1, a + 3); } }
  { const w = [[W.head, 1]], y = q.my, z = zc + 8, k = { w, ink: [0, 0, 0, 0] }, a = put(B.teeth, at([-26, y - 26, z]), [0, 0, 1], k), b = put(B.teeth, at([26, y - 26, z]), [0, 0, 1], k), d = put(B.teeth, at([26, y + 16, z]), [0, 0, 1], k), e = put(B.teeth, at([-26, y + 16, z]), [0, 0, 1], k); B.teeth.i.push(a, b, d, a, d, e); }
}
// an ear: a shell with a rolled rim, an inner fold, a bowl, the little flap in front and a lobe
function ears(B, lite) {
  const { f, q, c } = B.head, g = B.skin, k = .87 + .06 * f.ear + .13 * q.old - .1 * f.child, na = lite ? 14 : 26, nr = lite ? 5 : 9, w = [[B.id.head, 1]];
  const out = a => { const s = sin(a), co = cos(a); return [co * (16.5 + 3.5 * max(0, s)) + (s < 0 ? s * 3.5 : 0), s > 0 ? s * 30 : s * 32]; };
  const rim = [[-13, -4, .3], [-7, -1, .9], [-12.5, 6, .7], [-13.5, 16], [-8, 25], [2, 28.4], [12, 23.5], [17.2, 12], [16.6, 0], [12.5, -11], [7, -18, .4]], anti = [[-5, 18, .6], [3, 14], [8.6, 5], [8, -6], [2, -13.5], [-5, -14.5, .8]], anti2 = [[3, 21, .5], [6.5, 14], [8.6, 5]];
  for (const P of [rim, anti, anti2]) for (const q2 of P) q2[2] = q2[2] ?? 1;
  const hgt = (x, y) => { const G = (P, w2) => { const d = near(P, x, y); return near.w * exp(-d / (w2 * w2)); }; const o = 3 * G(rim, 2.9) + 2.7 * G(anti, 3.1) + 1.6 * G(anti2, 2.8) - 6.4 * exp(-(((x + 1) / 8.2) ** 2) - ((y + 4) / 9.5) ** 2) + 5.2 * exp(-(((x + 12.5) / 4) ** 2) - ((y + 6) / 5) ** 2) + 2.8 * exp(-(((x + 1) / 9) ** 2) - ((y + 23) / 7) ** 2) - 1.4 * exp(-(((x - 11) / 3) ** 2) - ((y - 12) / 9) ** 2); return o; };
  for (const s of [1, -1]) {
    const ax = c.hit(0, -10, -6, s, 0, 0, 150), cen = [s * (ax + 3.2), -11 * lerp(1, q.L, .5), -9], fl = .27 + .08 * f.ear, zx = [s * sin(fl), 0, -cos(fl)], zy = [s * .04, 1, -.12], zn = nrm([s * cos(fl), 0, sin(fl)]), rows = [], P = (x, y, h) => add3(add3(add3(cen, zx, x * k), zy, y * k), zn, h * k);
    for (let j = 0; j <= nr; j++) { const row = []; for (let i = 0; i < na; i++) { const a = i / na * TAU, O = out(a), r = Math.pow(j / nr, .8), x = O[0] * r, y = O[1] * r, h = hgt(x, y) - 5 * sm(.94, 1, r); const e = .5, nx = (hgt(x + e, y) - hgt(x - e, y)) / (2 * e), ny = (hgt(x, y + e) - hgt(x, y - e)) / (2 * e); let n = nrm(add3(add3(zn, zx, -nx - (j === nr ? -cos(a) * 3 : 0)), zy, -ny + (j === nr ? sin(a) * 3 : 0))); const p = P(x, y, h), dk = cl(.62 + h * .085, .16, 1.05); row.push(put(g, add3(p.map(v => v * B.hs), B.at.head), n, { w, uv: [.004, .004], hat: [(y + h * 1.2 + x * .5) * .001, x * .001, 0], ink: [(f.tone || .8) * dk, 0, 0, 0] })); } rows.push(row); }
    (B.lobe = B.lobe || []).push(add3(P(-3, -30, 2).map(v => v * B.hs), B.at.head));
    { const row = []; for (let i = 0; i < na; i++) { const a = i / na * TAU, O = out(a), p = P(O[0] * .62 - 3, O[1] * .72, -11); row.push(put(g, add3(p.map(v => v * B.hs), B.at.head), nrm(add3(zx.map(v => v * cos(a)), zy, sin(a))), { w, uv: [.004, .004], hat: [O[1] * .001, 0, 0], ink: [(f.tone || .8) * .45, 0, 0, 0] })); } rows.push(row); }
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < na; i++) { const a = rows[j][i], b = rows[j][(i + 1) % na], e = rows[j + 1][i], h = rows[j + 1][(i + 1) % na]; s > 0 ? g.i.push(a, e, h, a, h, b) : g.i.push(a, h, e, a, b, h); }
  }
}

/* ================= 4. ink: the engraving itself is Stage.ink; here is what faces, eyes and cloth add to it ================= */
const mats = {};
const HZ_V = 'attribute vec4 h0, h1; varying vec4 vH0, vH1; varying vec3 vUpv;\n', HZ_F = `varying vec4 vH0, vH1; varying vec3 vUpv;
  float hAt(float i) { i = mod(i, 8.); vec4 h = i < 4. ? vH0 : vH1; i = mod(i, 4.); return i < .5 ? h.x : i < 1.5 ? h.y : i < 2.5 ? h.z : h.w; }
  float selfShade(vec3 n, vec3 w) { vec3 l = normalize(uLamp - w), t1 = normalize(cross(vUpv, n)), t2 = cross(n, t1); float a = atan(dot(l, t2), dot(l, t1)) / 6.2831853 * 8. + 8., i = floor(a), h = mix(hAt(i), hAt(i + 1.), a - i), s = dot(n, l); return h < .02 ? 1. : smoothstep(h - .09, h + .13, s); }`;
const fine = k => ({ get value() { return window.Stage.ink.U.uFine.value * k; } });
function patch(m, after = '') { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('if (b > .01) { float w = v + u * .55,', 'float gw = max(gr2(v + u * .55), 1e-7); if (b > .01) { float w = v + u * .55,').replace('gv + gu * .55, p *', 'gw, p *'); if (after) s.fragmentShader = s.fragmentShader.replace('max(gr2(v), 1e-7), stip);', 'max(gr2(v), 1e-7), stip);' + after); s.vertexShader = HZ_V + s.vertexShader.replace('void main() {', 'void main() { vH0 = h0; vH1 = h1; vUpv = vec3(0., 1., 0.);').replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n#ifdef USE_SKINNING\n vUpv = normalize(mat3(modelMatrix) * (skinMatrix * vec4(0., 1., 0., 0.)).xyz);\n#endif\n'); }; m.customProgramCacheKey = () => 'people' + after; return m; }
const Ink = o => window.Stage.ink({ kit: true, ...o });
const SKIN = { pars: HZ_F + `
  uniform float uWet; uniform vec4 uBurn; uniform sampler2D uFace; float pen = 1.;`, main: `
    vec4 mp = texture2D(uFace, vU); tn *= mp.r; gloss *= mp.b; pen = 1. - mp.g; float sv = selfShade(n, vW); e2 = mix(.1, 1., sv);
    float fold = clamp(1. - tn, 0., 1.);
    if (uWet > 0.) { float r = vn3(vP * vec3(170., 46., 170.) + 3.), q = vn3(vP * 420.); gloss += uWet * (.12 + .5 * smoothstep(.62, .7, r)); float dr = smoothstep(.76, .8, q); gloss += dr * uWet * .8; n = normalize(n + (vec3(q, r, .5) - .5) * uWet * .22); }
    if (uBurn.w > 0.) { float b = vn3(vP * 95.) * .6 + vn3(vP * 260.) * .4, d = distance(vP, uBurn.xyz); float k = smoothstep(.0, .25, uBurn.w * 1.15 - d * 5. - b * .55); tn *= 1. - .8 * k; glow += .5 * smoothstep(.0, .06, k) * smoothstep(.3, .06, k); red = max(red, smoothstep(.0, .05, k) * smoothstep(.45, .1, k)); }` };
// the eye: iris spokes, dark ring, a wet curved front in which the lamp and the bright doorway are seen, right way up, or not
const EYE = { pars: `uniform float uFlip, uIris, uSlit, uBlank, uShine, uMilk;
  float box2(vec2 p, vec2 c, vec2 h, float s) { vec2 d = abs(p - c) - h; return smoothstep(s, -s, max(d.x, d.y)); }`, main: `
    vec2 q = vU; float r = length(q), an = atan(q.y, q.x), ir = uIris, px = max(fwidth(r), 1e-4);
    vec3 up2 = normalize(vec3(0., 1., 0.) - eye * eye.y), rt = normalize(cross(up2, eye));
    vec3 bn = normalize(n + (n - normalize(eye * .55 + n)) * 1.6 * smoothstep(ir * 1.25, ir * .6, r)), rf = reflect(-eye, bn), l = normalize(uLamp - vW);
    float inI = smoothstep(ir + px, ir - px, r), sp = vn(vec2(an * 13., r * 7.)), sp2 = vn(vec2(an * 31., 2.));
    float pu = ir * (.4 - .06 * uShine), pup = uSlit > 0. ? length(q * vec2(mix(1., 4.6, uSlit), mix(1., .55, uSlit))) : r;
    float iris = mix(.16, .5, smoothstep(pu, ir * .8, r) * (.35 + .65 * sp) * (.6 + .5 * sp2)) * (1. - .85 * smoothstep(ir * .8, ir, r)); iris *= .75 + .6 * smoothstep(.3, -.4, dot(q / ir, vec2(dot(l, rt), dot(l, up2)))); iris *= smoothstep(pu - px, pu + px, pup);
    iris = mix(iris, .55 + .12 * sp, uMilk * .8);
    float scl = .88 - .5 * smoothstep(.45, .95, abs(q.x) / .84) - .16 * smoothstep(.0, .3, q.y); float vein = smoothstep(.05, .0, abs(vn(vec2(an * 5., r * 14.)) - .5)) * smoothstep(.45, .8, r); scl -= vein * .16;
    tn = mix(scl, iris * (1. - uBlank) + scl * uBlank, inI); gloss = 0.; stip = 0.;
    u = mix(u + q.y * .016 + q.x * .003, an * .0032, inI * (1. - uBlank)); v = mix(q.x * .016, r * .02, inI);
    // what the eye sees: the flame, and behind it a lit doorway with a figure in it
    vec2 L2 = vec2(dot(rf - l, rt), dot(rf - l, up2)), D2 = vec2(dot(rf, rt), dot(rf, up2)); float fl = uFlip; vec2 lp = vec2(dot(l, rt), dot(l, up2));
    vec2 F = mix(L2, vec2(D2.x - lp.x, -D2.y - lp.y), fl); float fr = step(0., dot(rf, eye)), lit = uLampK * smoothstep(4., .4, distance(uLamp, vW));
    float fy = F.y + .1, flame = smoothstep(.12, -.12, length(vec2(F.x / (.27 * (1. - .85 * clamp((fy - .05) / .62, 0., 1.))), (fy - .16) / .5)) - .7), halo = exp(-dot(F, F) * 5.);
    glow += (flame * 1.7 + halo * .12) * fr * lit * mix(inI, .8, .4) * (1. - .5 * uMilk); glow += uShine * inI * (.7 + .5 * smoothstep(ir, 0., r)) * uLampK;
    tn *= vInk.x; e2 = .92;` };
const CLOTH = { pars: `uniform float uWet; uniform vec4 uPat;`, main: `
    float th = vn(vec2(u, v) * 900.), dmp = uWet * smoothstep(.35, .7, vn3(vP * 4.) * .7 + .3 * vn3(vP * 17.)); tn *= 1. - .45 * dmp; gloss += dmp * .35; tn *= .92 + .16 * th;
    vec2 pc = vU; if (uPat.x > .5) { float k = 0.; vec2 s = pc * uPat.y; vec2 fw = fwidth(s) + 1e-4;
      if (uPat.x < 1.5) k = smoothstep(.5 + fw.x, .5 - fw.x, abs(fract(s.x) - .5) * 2.);            // stripes
      else if (uPat.x < 2.5) k = .5 * (step(.5, fract(s.x)) + step(.5, fract(s.y)));                 // checks
      else if (uPat.x < 3.5) { vec2 c = fract(s + vec2(floor(s.y) * .5, 0.)) - .5; k = smoothstep(.2 + fw.x, .2 - fw.x, length(c)); } // dots
      else if (uPat.x < 4.5) { vec2 id = floor(s + vec2(floor(s.y) * .5, 0.)), c = fract(s + vec2(floor(s.y) * .5, 0.)) - .5; float a = atan(c.y, c.x) + h12(id) * 6.; k = smoothstep(.02, -.02, length(c) - .3 * (.55 + .45 * abs(cos(a * 2.5)))) * step(.25, h12(id + 3.)); k *= 1. - .8 * smoothstep(.1, .07, length(c)); } // flowers
      else k = smoothstep(.12, .05, abs(fract(s.x + s.y) - .5)) + smoothstep(.12, .05, abs(fract(s.x - s.y) - .5)); // woven
      tn *= mix(1., uPat.z, clamp(k, 0., 1.) * uPat.w); }` };
const HAIR = { pars: `uniform float uWet;`, main: `
    float st = vn(vec2(u * 900., v * 14.)), s3 = vn(vec2(u * 2600., v * 9.)); vec3 lt = normalize(uLamp - vW), hv = normalize(lt + eye); 
    n = normalize(n + (st - .5) * .9 * normalize(cross(n, vec3(0., 1., 0.)) + 1e-4)); tn *= .45 + .9 * s3; gloss = (.25 + .5 * uWet) * (.35 + st) * smoothstep(.1, .5, tn * 3. + uWet); stip = 0.;` };
const V4 = () => { const v = new T.WebGLRenderTarget(1, 1).viewport.constructor; return new v(0, 0, 0, 0); };
const val = v => ({ value: v });
function materials(f, map) {
  const wet = val(f.wet ?? .5), burn = val(V4());
  const E = { uFlip: val(0), uIris: val(.405), uSlit: val(0), uBlank: val(0), uShine: val(0), uMilk: val(0) };
  return { wet, burn, E,
    skin: patch(Ink({ gloss: .34, wrap: .16, stip: .0, extra: SKIN, uniforms: { uWet: wet, uBurn: burn, uFace: val(map), uFine: fine(.6) } }), ' a *= pen;'),
    eyes: patch(Ink({ extra: EYE, wrap: .5, uniforms: E }), ' a = smoothstep(0., 1., mix(a, t, .85));'), teeth: patch(Ink({ gloss: .5 })),
    hair: patch(Ink({ gloss: .3, two: true, wrap: .1, extra: HAIR, uniforms: { uWet: wet, uFine: fine(.6) } })),
    cloth: (o = {}) => { const p = V4(); p.set(...(o.pat || [0, 0, 0, 0])); return patch(Ink({ two: true, gloss: o.gloss || 0, wrap: .2, extra: CLOTH, uniforms: { uWet: o.dry ? val(0) : wet, uPat: val(p) } })); } };
}

/* ---- what is drawn on the skin with a pen: brows, lids, lips, lines of age, marks ---- */
const FW = 1024, FH = 1355;
function drawFace(H, look, size = 1) {
  const cv = document.createElement('canvas'); cv.width = FW * size; cv.height = FH * size; const g = cv.getContext('2d'); g.scale(size, size); const f = H.f, { c, q } = H, R = rnd('face' + (f.id || '')), K = FW / 164, X = x => (x / 164 + .5) * FW, Y = y => (1 - (y + 125) / 217) * FH;
  const pen = 1, inkc = t => `rgb(${round(cl(base * .9) * 255)},${round(cl(1 - t) * 255)},40)`, rgb = (t, gl = .3) => `rgb(${round(cl(t) * 255)},0,${round(cl(gl) * 255)})`, base = .9;
  g.fillStyle = rgb(base, .55); g.fillRect(0, 0, FW, FH); g.lineCap = 'round'; g.lineJoin = 'round';
  const shade = (x, y, rx, ry, t, a, gl = .4) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * K, ry * K); const G = g.createRadialGradient(0, 0, 0, 0, 0, 1); const s = round(cl(t) * 255), b = round(gl * 255); G.addColorStop(0, `rgba(${s},0,${b},${a})`); G.addColorStop(.5, `rgba(${s},0,${b},${a * .55})`); G.addColorStop(1, `rgba(${s},0,${b},0)`); g.fillStyle = G; g.fillRect(-1, -1, 2, 2); g.restore(); };
  const both = fn => { fn(1); fn(-1); };
  const stroke = (pts, w, t, a = 1, taper = 1) => { const n = pts.length; for (let i = 0; i + 1 < n; i++) { const k = (i + .5) / (n - 1), ww = w * (taper ? .25 + .75 * sin(k * PI) : 1); g.globalAlpha = a; g.strokeStyle = inkc(t); g.lineWidth = max(.7, ww * K); g.beginPath(); g.moveTo(X(pts[i][0]), Y(pts[i][1])); g.lineTo(X(pts[i + 1][0]), Y(pts[i + 1][1])); g.stroke(); } g.globalAlpha = 1; };
  const fine = (P, n = 14) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[max(0, i - 1)], b = P[i], e = P[i + 1], d = P[min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(j => .5 * (2 * b[j] + (e[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * e[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * e[j] + d[j]) * t3))); } } o.push(P[P.length - 1]); return o; };
  H.X = X; H.Y = Y;
  // large quiet tones: oily light on brow and nose, dusk around the eyes, a beard's shadow
  shade(0, 45, 40, 28, 1, .35, .8); shade(0, q.ny + 12, 9, 16, 1, .4, .95); both(s => shade(s * 38, q.ny + 16, 17, 13, 1, .3, .7)); both(s => shade(s * q.ex, 4, 24, 14, .62, .38 + .25 * q.old + .3 * f.bag, .3));
  if (f.male && !f.child) { const b = f.beard || .2; shade(0, q.my - 22, 42, 30, .55, .5 * b, .2); shade(0, q.my + 12, 26, 9, .55, .6 * b, .2); }
  const dots = (n, fn, r0, r1, t, a) => { for (let i = 0; i < n; i++) { const p = fn(); if (!p) continue; g.globalAlpha = a * (.5 + R() * .5); g.fillStyle = inkc(t); g.beginPath(); g.arc(X(p[0]), Y(p[1]), lerp(r0, r1, R()) * K, 0, TAU); g.fill(); } g.globalAlpha = 1; };
  if (f.male && !f.child && (f.beard || .2) > .1) dots(900 * (f.beard || .25) + 200, () => { const x = (R() * 2 - 1) * 56, y = q.my + 13 - R() * 52; if (y < q.my + 9 && y > q.my - 9 && abs(x) < q.mw * .95) return null; if (y > q.my + 2 && abs(x) > 30 && R() > .25) return null; return [x, y]; }, .14, .3, .22, .75);
  // lips
  { const lp = c.lp, m = q.mw, up = fine([[-m, q.my + c.seam(m)], [-m * .55, q.my + 4.7 * lp], [-5.5, q.my + 8.8 * lp], [0, q.my + 7.2 * lp], [5.5, q.my + 8.8 * lp], [m * .55, q.my + 4.7 * lp], [m, q.my + c.seam(m)]]), dn = fine([[m, q.my + c.seam(m)], [m * .6, q.my - 7 * lp], [0, q.my - 10.2 * lp], [-m * .6, q.my - 7 * lp], [-m, q.my + c.seam(m)]]);
    const mid = fine([[-m, q.my + c.seam(m)], [-m * .4, q.my + c.seam(m * .4)], [0, q.my + c.seam(0)], [m * .4, q.my + c.seam(m * .4)], [m, q.my + c.seam(m)]]); const fill = (P, t, gl) => { g.fillStyle = rgb(t, gl); g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.fill(); };
    const lt = f.lipT ?? (f.male ? .66 : .54); g.filter = `blur(${2.4 * size}px)`; fill([...up, ...mid.slice().reverse()], lt * .86, .5); fill([...dn, ...mid], lt, 1); g.filter = 'none';
    for (let i = 0; i < 46; i++) { const x = (R() * 2 - 1) * m * .86, u = 1 - (x / m) ** 2, y0 = q.my + c.seam(x), k = R(); k > .45 ? stroke([[x, y0 - .6], [x * 1.03, y0 - 8.4 * lp * u * (.4 + .5 * R())]], .22, .2, .5) : stroke([[x, y0 + .6], [x * .98, y0 + 6.4 * lp * u * (.4 + .5 * R())]], .22, .2, .5); }
    stroke(mid, .95 + .2 * lp, .02, .95); both(s => shade(s * (m + .6), q.my + c.seam(m), 3, 2.4, .05, .8)); }
  // nostrils and the wings of the nose
  both(s => shade(s * 6.8 * c.nw * c.ns, q.ny + .2, 4.6 * c.nw, 3, 0, .95));
  // the pen follows every groove the sculptor cut
  for (const s of c.S) if (s.amp < -.25 && s.w < 3.6 && s.P[0][1] > -125) { const seam = abs(s.amp + 2.7) < .01; if (seam) continue; const P = fine(s.P, 8), a = cl(-s.amp * .42 + (s.w < 1.5 ? .22 : 0), 0, .85); stroke(P, .2 + .3 * min(1.6, -s.amp), .12, a); if (-s.amp > 1.1) for (let i = 0; i < 2; i++) stroke(P.map(p => [p[0] + (i ? .9 : -.8) * sign(p[0] || 1), p[1] + (i ? -.7 : .8)]), .2, .2, a * .5); }
  // scattered short lines where old skin is thin
  if (q.old > .05) for (let i = 0; i < 190 * q.old; i++) { const s = R() < .5 ? -1 : 1, z = R(), x = z < .5 ? s * lerp(18, 58, R()) : s * lerp(30, 60, R()), y = z < .5 ? lerp(-14, -26, R()) : lerp(-30, -88, R()), a = z < .5 ? -.35 * s : (1.1 + R() * .5) * s, L = 2 + R() * 5; stroke(fine([[x, y], [x + cos(a) * L * .5, y + sin(a) * L * .5 + .3], [x + cos(a) * L, y + sin(a) * L]], 4), .16, .15, .4 * q.old); }
  // lids: the line of the lashes
  both(s => { const E = (u, up) => { const a = abs(u); return [s * (q.ex + u * q.hw), c.tl(u) + (up ? q.hu * Math.pow(max(0, 1 - a ** 2.3), .8) * (1 - .1 * u) : -q.hl * Math.pow(max(0, 1 - a ** 2.2), .95) * (1 + .22 * u))]; }, U = [], D = []; for (let i = 0; i <= 24; i++) { const u = i / 12 - 1; U.push(E(u, 1)); D.push(E(u, 0)); }
    stroke(U.map(p => [p[0], p[1] + .7]), f.male ? 1.5 : 2.1, .03, .95, 0); stroke(U.slice(12).concat([[s * (q.ex + q.hw * 1.12), c.tl(1) - .6]]), 1.5, .04, .9); stroke(D.map(p => [p[0], p[1] - .5]), .55, .15, .6); });
  // brows, hair by hair
  if (f.browT !== 0) both(s => { const th = (f.browW ?? (f.male ? 1.15 : .72)) * (1 - .3 * q.old), arch = f.arch ?? (f.male ? .4 : .8), by = 17.5 + (f.browY || 0), n = 250 * min(1.4, th + .3), t = .05 + .55 * sm(60, 80, f.age), by2 = u => by + arch * 5.2 * sin(cl(u, 0, 1) * 2.1) - 3.4 * u * u * (1.1 - .3 * arch);
    for (let i = 0; i < 9; i++) { const u = i / 8, x = lerp(12, 48, u); shade(s * x, by2(u), 6.5, th * 5 * (1 - .55 * u), lerp(.3, .75, q.old), .5 * min(1, th + .25), .2); }
    for (let i = 0; i < n; i++) { const u = Math.pow(R(), .85), x = lerp(10 - 2 * (f.brow > .4 ? 1 : 0), 52, u), hh = th * 3.6 * (sm(-.08, .16, u)) * (1 - .8 * sm(.45, 1.02, u)), y = by2(u) + (R() - .5) * 2 * hh, a = lerp(1.25, -.28, sm(0, .42, u + (R() - .5) * .16)) - (y - by2(u)) * .06, L = lerp(4.2, 6, R()) * (.6 + .4 * th); stroke([[s * x, y], [s * (x + cos(a) * L * .5), y + sin(a) * L * .55], [s * (x + cos(a) * L), y + sin(a) * L * .9]], .46, t, .95); } });
  // marks: a mole, freckles, a scar
  for (const m of f.marks || []) { const [k, x, y, r = 1.4] = m; if (k === 'mole') { shade(x, y, r * 1.7, r * 1.7, .1, .7); g.fillStyle = rgb(.06, .9); g.beginPath(); g.arc(X(x), Y(y), r * K, 0, TAU); g.fill(); g.fillStyle = rgb(.5, .9); g.beginPath(); g.arc(X(x - r * .3), Y(y + r * .3), r * .25 * K, 0, TAU); g.fill(); } if (k === 'scar') { const P = fine([[x, y], [x + r * .4, y - r * .5], [x + r * .5, y - r]]); stroke(P, 1.4, 1, .9); stroke(P.map(p => [p[0] + .9, p[1]]), .35, .1, .8); for (let i = 1; i < 5; i++) { const p = P[P.length * i / 5 | 0]; stroke([[p[0] - 1.8, p[1] + .4], [p[0] + 1.8, p[1] - .4]], .25, .15, .7); } } if (k === 'freckles') dots(70, () => [(R() * 2 - 1) * 40, -14 - R() * 22], .3, .7, .35, .5); if (k === 'pox') dots(60, () => [(R() < .5 ? -1 : 1) * lerp(22, 56, R()), lerp(-20, -80, R())], .7, 1.5, .55, .45); if (k === 'spots') dots(26, () => [(R() < .5 ? -1 : 1) * lerp(26, 60, R()), lerp(10, -50, R())], .8, 2.2, .5, .4); }
  if (H.scalp) H.scalp(g);
  // pores and small accidents of the plate
  dots(2600, () => [(R() * 2 - 1) * 70, 80 - R() * 190], .1, .24, .5, .28);
  return cv;
}

/* ================= who has which face: Town.LOOKS words into numbers ================= */
const FACES = {
  // a few people get one more touch of their own, beyond the words in the table
};
function faceOf(person) {
  const k = person.look || {}, f = {}, R = rnd('f' + person.id), j = (a = .35) => (R() * 2 - 1) * a, add = o => { for (const q in o) f[q] = (f[q] ?? FACE[q] ?? 0) + o[q]; };
  f.male = k.sex === 'woman' ? 0 : 1; f.age = lerp(person.age || 35, [21, 37, 54, 78][k.lines || 0], .55); f.child = (person.age || 35) < 13 ? 1 : 0;
  f.tone = { light: .94, tan: .85, brown: .76, deep: .66 }[k.skin] ?? .8;
  if (!f.male) add({ w: -.05, len: -.045, jaw: -1, brow: -.5, neck: -2.2, chin: -.7, lip: .32, eye: .075, nose: -.3, tip: -.15 });
  add({ thin: { fat: -.38 }, lean: { fat: -.1 }, sturdy: { fat: .12, neck: .8, jaw: .15 }, heavy: { fat: .7, neck: 1 } }[k.build] || {});
  add({ round: { w: .05, len: -.05, fat: .28, chin: -.3 }, oval: { fat: .05 }, long: { len: .07, w: -.035, chin: .3 }, square: { jaw: 1, w: .02, chin: .5, len: -.01 }, heart: { jaw: -.7, cheek: .6, chin: -.1, w: .01 }, hollow: { fat: -.55, cheek: .9, len: .02 } }[k.face] || {});
  add({ soft: { browW: 0 }, straight: { brow: .15 }, heavy: { brow: .8 }, arched: {}, thin: {} }[k.brow] || {}); f.browW = (f.male ? 1.05 : .72) * ({ heavy: 1.5, thin: .5, soft: .85 }[k.brow] || 1); f.arch = { soft: .7, straight: .1, heavy: .35, arched: 1.5, thin: 1 }[k.brow] ?? .5; if (k.brow === 'heavy') f.browY = -1.6;
  add({ wide: { eye: .1, tilt: .2 }, narrow: { eye: -.05, hood: .5, tilt: .9 }, hooded: { hood: .85, tilt: .1 }, deep: { brow: .45, bag: .45, hood: .2 }, soft: { tilt: -.7, bag: .15, eye: .03 }, blind: { hood: .3 } }[k.eyes] || {}); f.milk = k.eyes === 'blind' ? 1 : 0;
  add({ small: { nose: -.75, bridge: -.3, tip: -.2 }, broad: { nose: 1, bridge: .15, tip: .4 }, flat: { nose: .85, bridge: -1.1, tip: -.5 }, straight: { bridge: .8, nose: -.35, tip: .1 }, hooked: { bridge: 1.6, nose: -.1, tip: .7, hook: 1 } }[k.nose] || {});
  add({ full: { lip: .75 }, thin: { lip: -.65 }, wide: { mouth: 1.5 }, small: { mouth: -1.7, lip: .1 } }[k.mouth] || {});
  add({ skew: .8 + j(.8), len: j(.03), w: j(.025), cheek: j(.6), jaw: j(.4), chin: j(.7), bridge: j(.5), tip: j(.7), eye: j(.045), tilt: j(.5), mouth: j(.7), ear: j(.8), lip: j(.2), bag: abs(j(.35)), gap: j(1.6), mz: j(2.2), nl: j(2.6) });
  f.beard = f.male ? { none: .16, stubble: 1, mustache: .35, goatee: .4, full: .8 }[k.beard] ?? .2 : 0; f.wet = .55;
  const m = f.marks = []; if (k.extra === 'mole') m.push(['mole', (R() < .5 ? -1 : 1) * 21, -57, 1.7]); if (k.extra === 'scar') m.push(['scar', 45, -8, 34]); if (f.age > 62) m.push(['spots']); if (!f.male && f.age < 30 && R() < .5 || k.skin === 'light' && f.age < 40 && R() < .4) m.push(['freckles']); if (k.skin === 'deep' && f.male && R() < .6) m.push(['pox']);
  if (R() < .5 && k.extra !== 'mole') m.push(['mole', j(46), -14 - R() * 66, .5 + R() * .35]);
  Object.assign(f, FACES[person.id] || {}); return f;
}

/* ================= hair ================= */
const crossN = (a, b) => nrm(cross3(a, b));
const spline = (P, t) => { const n = P.length - 1, x = cl(t) * n, i = min(floor(x), n - 1), k = x - i, a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(n, i + 2)], k2 = k * k, k3 = k2 * k; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k3)); };
// a tapering strand through points (figure space). o: r(t) radius, flat (0..1), out: which way its broad side looks, w: weights or f(p,t), tone, seg, m sides
function strand(g, P, o) {
  const N = o.seg || 10, M = o.m || 5, base = g.p.length / 3, rf = typeof o.r === 'function' ? o.r : t => o.r * (1 - t ** 3), L = P.length * 40; let q = null; const uo = o.u ?? 0;
  for (let i = 0; i <= N; i++) { const t = i / N, p = spline(P, t), d = nrm(sub3(spline(P, min(1, t + .02)), spline(P, max(0, t - .02)))), out = o.out ? (typeof o.out === 'function' ? o.out(p) : o.out) : [0, 0, 1], sd = crossN(d, out), up = crossN(sd, d), r = max(.04, rf(t)), fl = o.flat ?? .5; q = p;
    for (let k = 0; k <= M; k++) { const a = k / M * TAU, ca = cos(a), sa = sin(a), n = nrm(add3(sd.map(v => v * ca * fl), up, sa)); put(g, add3(add3(p, sd, ca * r), up, sa * r * fl), n, { w: typeof o.w === 'function' ? o.w(p, t) : o.w, hat: [(uo + ca * r) * .001, t * L * .001, 0], ink: [typeof o.tone === 'function' ? o.tone(t) : o.tone ?? .3, 0, o.glow || 0, o.red || 0] }); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = base + i * (M + 1) + k, b = a + 1, c = a + M + 1, d = c + 1; g.i.push(a, b, d, a, d, c); }
  return q;
}
// one short hair: a flat blade of two triangles
function blade(g, p, d, side, L, w, o) { const m = add3(p, d, L * .5), t = add3(add3(p, d, L), [0, o.drop || 0, 0]), n = o.n || [0, .3, .95], k = { w: o.w, ink: [o.tone ?? .3, 0, 0, 0], hat: [p[0] * .001, p[1] * .001, 0] }; const a = put(g, add3(p, side, -w), n, k), b = put(g, add3(p, side, w), n, k), c = put(g, add3(m, side, w * .8), n, k), e = put(g, add3(m, side, -w * .8), n, k), f = put(g, t, n, k); g.i.push(a, b, c, a, c, e, e, c, f); }

function hair(B, lite) {
  const { f, look: k, hs } = B, { c, q } = B.head, g = B.hair, R = rnd('h' + f.id), w = [[B.id.head, 1]], o = B.at.head, fig = p => add3([p[0] * hs, p[1] * hs, p[2] * hs], o), style = k.style || 'cropped', gray = { black: 0, graying: .5, white: 1 }[k.tone] || 0, fem = !f.male, S = lite ? .5 : 1;
  const tone = (r = R()) => lerp(.27, gray > .8 ? .95 : .8, gray > .8 ? .75 + .25 * r : gray * (r < .55 ? .1 : 1) * 1.15) * (.8 + .4 * R());
  const hatOn = k.hat && k.hat !== 'none', bald = k.hair === 'bald' || style === 'none', recede = f.male ? 7 * sm(40, 70, f.age) : 2 * q.old;
  // the hairline: height of its edge for every direction
  const bob = fem && style === 'combed', long = style === 'loose';
  const line = a => { const d = abs(a) * 180 / PI, pts = f.male ? [[0, 63 + recede], [20, 65 + recede * 1.5], [38, 57 + recede * 1.6], [52, 38], [64, 19], [74, 9], [84, -4], [91, 6], [104, 12], [122, -14], [150, -50], [180, -56]] : [[0, 58 + recede], [9, 62 + recede], [24, 58], [40, 47], [55, 27], [66, 10], [75, -2], [84, -14], [92, 4], [106, 8], [124, -20], [150, -58], [180, -64]]; let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < d) i++; if (bob && d > 62) return lerp(16, -60, sm(62, 84, d)) * q.L; let y = lerp(pts[i][1], pts[i + 1][1], sm(0, 1, (d - pts[i][0]) / (pts[i + 1][0] - pts[i][0]))); if (bald) y = d < 78 ? 200 : lerp(200, y - (d > 95 ? 0 : 0), 1); return y * (y < 0 ? q.L : 1); };
  const part = R() < .5 ? -1 : 1, curl = style === 'curly', cr = style === 'cropped';
  const vol = (x, y, z, a) => { let v = cr ? 5 : curl ? 17 : style === 'combed' ? 9 : style === 'loose' ? 11 : 7; if (long) v += 6 * sm(30, -30, y); if (style === 'combed') v += fem ? 5 + 13 * bell(y, -26, 26) + 3.5 * sin(y * .17 + 1) * sm(50, 10, y) : 13 * sm(20, 75, z) * sm(50, 95, y) * (1 - .8 * bell(x, part * 34, 8)); if (!cr && !curl) v -= 6 * bell(x, part * (style === 'combed' ? 30 : 0), 4) * sm(40, 70, y) * sm(-30, 10, z); if (curl) v += 7 * sin(x * .13 + 2 * sin(y * .11)) * sin(y * .15 + z * .1) * sin(z * .12 + 1) + 3 * sin(x * .4 + y * .3) * sin(z * .37 - y * .21); if (hatOn && y > 28) v = lerp(v, 3, sm(28, 46, y)); return v * (1 + .25 * f.child); };
  const flow = p => { const [x, y, z] = p; if (cr) return [atan2(x, z + 20) * 74, y]; if (curl) return [x + 9 * sin(y * .16 + z * .1) + z * .4, y * .6 + z + 8 * sin(x * .2)]; if (style === 'combed' && !fem) return y > 40 ? [z + .35 * x * part, x] : [z * .3 + y, z]; if (style === 'loose' || style === 'combed' || style === 'braid') return [atan2(abs(x) + 2, z + 20 + y * .1) * sign(x) * 80 + (bob ? 4 * sin(y * .14) : 0), y]; return [atan2(x, y - 2 + z * .25) * 82, z]; };
  const NA = lite ? 26 : 44, NT = lite ? 8 : 13, ids = [], bumps = R() * 9;
  if (!(bald && f.id === 'none')) for (let i = 0; i <= NT; i++) { ids.push([]); for (let j = 0; j <= NA; j++) {
    const a = (j / NA * 2 - 1) * PI, yl = line(a), aa = atan2(yl - 26, 82), t = i / NT, top = bald ? (abs(a) < 1.36 ? aa : lerp(.42, .28, 1)) : PI / 2 * .995, e = lerp(top, max(-1.15, min(aa, top)), Math.pow(t, .82)), dx = sin(a) * cos(e), dy = sin(e), dz = cos(a) * cos(e), oz = lerp(-6, 4, t), r0 = c.hit(0, 26, oz, dx, dy, dz, 170), r = bob || long ? max(r0, dy < 0 ? min(84, 74 / max(.3, cos(e))) : 0) : r0, p = [dx * r, 26 + dy * r, oz + dz * r], n = nrm([p[0] / 74, (p[1] - 30) / 80, (p[2] + 12) / 92]), edge = sm(1.0, .8, t), jag = i === NT ? 2.2 * sin(j * 2.4 + bumps) + 5 * (R() - .5) : 0; let v = (vol(p[0], p[1], p[2], a) * edge + .5) * (bald ? .55 * sm(0, .3, t) : 1); const P = add3(add3(p, n, v), [0, jag, 0]), F = flow(P);
    ids[i].push(put(g, fig(P), nrm(add3(n, [0, -1, .1], .5 * (1 - edge))), { w, hat: [F[0] * .001, F[1] * .001, 0], ink: [lerp(.27, .88, gray > .8 ? 1 : gray * (.35 + .5 * bell(abs(a), 1.3, .5))) * lerp(.7, 1, edge), 0, 0, 0] })); } }
  for (let i = 0; i + 1 < ids.length; i++) for (let j = 0; j < NA; j++) { const a = ids[i][j], b = ids[i][j + 1], d = ids[i + 1][j], e = ids[i + 1][j + 1]; if (bald && min(abs(j / NA * 2 - 1), abs((j + 1) / NA * 2 - 1)) * PI < 1.3) continue; g.i.push(a, d, e, a, e, b); }
  // skin points under the hair, for strands to lie on
  const on = (a, y, up = 1.2) => { const O = [0, y, y > 40 ? 0 : 6], r = c.hit(...O, sin(a), 0, cos(a), 170); return [sin(a) * (r + up), y, O[2] + cos(a) * (r + up)]; };
  const outw = p => nrm([p[0] - o[0], (p[1] - o[1]) * .3, p[2] - o[2] + 20]);
  if (!bald && !cr) { // wet strands that have come loose over the brow and temples
    const n = (curl ? 5 : fem ? 15 : 10) * S + 1; for (let i = 0; i < n; i++) { const a0 = (R() * 2 - 1) * .95, a1 = a0 + (R() - .3) * .4 * sign(a0 || 1), y0 = line(a0) + 5, len = (abs(a0) > .5 ? lerp(35, 95, R()) : lerp(10, 40, R() * R())) * (fem ? 1 : .8), P = []; for (let s = 0; s <= 5; s++) { const t = s / 5, y = y0 - len * t + (s === 0 ? 4 : 0); P.push(fig(on(lerp(a0, a1, t * t) + .035 * sin(t * 5 + i), max(y, -60), s === 0 ? 5 : 1.1))); } strand(g, P, { r: t => (1.05 - .85 * t) * (.45 + .5 * (i % 2)), flat: .5, w, tone: tone() * .8, seg: 9, m: 4, out: outw, u: i * 31 }); } }
  if (!bald) { const n = (cr ? 170 : 230) * S; for (let i = 0; i < n; i++) { const a = (R() * 2 - 1) * 1.35, y = line(a) + 2.5 - R() * 5, p = on(a, y, .4), back = nrm([p[0] * .02 + (R() - .5) * .7, cr ? .5 : 1, -.35]); blade(g, fig(p), cr ? nrm([p[0] * .012 + (R() - .5) * .6, -.2 + R() * .7, .4]) : back, [1, 0, 0], cr ? 4 + R() * 4 : 8 + R() * 12, .3, { w, tone: tone() * .7, n: outw(fig(p)) }); } }
  if (curl) { const n = 90 * S; for (let i = 0; i < n; i++) { const a = (R() * 2 - 1) * PI * .98, t = R(), yl = line(a), y = lerp(yl + 4, 92, t * t * .9), p = on(a, min(y, 95), vol(0, y, 0, a) * .85), ax = crossN(outw(fig(p)), [0, 1, 0]), rr = 5 + R() * 5, P = []; const n1 = nrm([p[0], (p[1] - 26) * .9, p[2]]), b = crossN(n1, ax); for (let s = 0; s <= 6; s++) { const u = s / 6 * TAU * .95 + R() * .2; P.push(fig(add3(add3(add3(p, n1, rr * .5 * (1 - cos(u))), b, -rr * sin(u)), ax, s * .9 - 3))); } strand(g, P, { r: 1.9, flat: .6, w, tone: tone(), seg: 9, m: 4, out: outw, u: i * 17 }); } }
  const chestW = p => { const t = sm(o[1] - 70 * hs, o[1] - 190 * hs, p[1]); return t <= 0 ? w : t >= 1 ? [[B.id.chest, 1]] : [[B.id.head, 1 - t], [B.id.chest, t]]; };
  B.chestW = chestW;
  if (style === 'bun') { const C = [0, 22, -112], n = 13 * S | 0; for (let i = 0; i < n; i++) { const P = [], a0 = i / n * TAU, tilt = R() * .7; for (let s = 0; s <= 8; s++) { const u = s / 8 * TAU * .8 + a0, rr = 21 + 5 * sin(s * 1.1 + i); P.push(fig([C[0] + cos(u) * rr, C[1] + sin(u) * rr * .95, C[2] - 9 + 12 * sin(u * 2 + tilt * 4) + 4 * (i % 3)])); } strand(g, P, { r: 8.5, flat: .75, w, tone: tone(), seg: 10, m: 6, out: [0, 0, -1], u: i * 23 }); } }
  if (style === 'tied') { const n = 9 * S | 0; for (let i = 0; i < n; i++) { const x = (R() - .5) * 26, P = [fig([x * .3, -2, -104]), fig([x * .5, -20, -122]), fig([x + 6 * R(), -70, -118 - 14 * R()]), fig([x * 1.3, -140, -104]), fig([x * 1.1, -190 - 40 * R(), -98])]; strand(g, P, { r: t => (8 - 6.5 * t * t) * (t < .1 ? .6 : 1), flat: .6, w: chestW, tone: tone(), seg: 11, m: 5, out: [0, 0, -1], u: i * 19 }); } }
  if (style === 'braid') { const s = part, sh = (B.d.shX || 150), Q = t => spline([[s * 30, -24, -86], [s * 66, -86, -52], [s * 80, -150, 24], [s * 74, -230, 74], [s * 68, -330, 92], [s * 66, -400, 96]], t); for (let b = 0; b < 3; b++) { const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26, u = t * TAU * 4.6 + b * TAU / 3; P.push(fig(add3(Q(t), [cos(u) * 9 * (1 - .35 * t), 0, sin(u * 2) * 4.5]))); } strand(g, P, { r: t => 8.6 * (1 - .4 * t) * (t > .94 ? (1 - t) * 10 + .3 : 1), flat: .7, w: chestW, tone: tone(.8), seg: lite ? 26 : 40, m: 5, out: p => nrm([s * .3, .1, 1]), u: b * 29 }); } void sh; }
  if (style === 'loose') { const n = 30 * S | 0; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, t0 = i / n, a = s * lerp(.95, 3.0, Math.pow(t0, .8)) + (R() - .5) * .1, front = abs(a) < 1.7, y0 = 40 + 18 * R(), p0 = on(a * .86, y0, 5), p1 = on(a, 2, 12), len = (fem ? lerp(210, 330, R()) : lerp(120, 170, R())) * (front ? .9 : 1), x2 = sin(a) * (front ? 84 : 78) + s * 4 * R(), z2 = cos(a) * 82 - (front ? 14 : 18); strand(g, [fig(p0), fig(p1), fig([x2, -64, z2 + (front ? 6 : 0)]), fig([x2 * 1.02 + 5 * R(), -130, z2 + (front ? 24 : -4)]), fig([x2 * (front ? .92 : 1), -80 - len, (front ? 72 : -98) + 10 * R()])], { r: t => (9.5 - 7.6 * t * t) * (.75 + .4 * R()), flat: .42, w: chestW, tone: tone(), seg: 13, m: 5, out: outw, u: i * 27 }); } }
  if (style === 'combed' && fem) { const n = 24 * S | 0; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, a = s * lerp(1.2, 3.05, i / n), r1 = 90, p0 = [sin(a) * r1, -14, cos(a) * r1 - 4], p1 = [sin(a) * (r1 + 5), -34, cos(a) * (r1 + 5) - 4], y2 = -60 - 12 * R(), r2 = 88; strand(g, [fig(p0), fig(p1), fig([sin(a) * r2, y2 + 10, cos(a) * r2 - 6]), fig([sin(a) * (r2 - 9), y2 - 4, cos(a) * (r2 - 9) - 6]), fig([sin(a) * (r2 - 19), y2 + 5, cos(a) * (r2 - 17) - 4])], { r: t => 5 + 4 * sin(t * 3) - 2 * t, flat: .55, w, tone: tone(), seg: 11, m: 5, out: outw, u: i * 27 }); } }
  // beards: hair by hair on lip, chin and cheeks
  const bd = k.beard; if (f.male && bd && bd !== 'none' && bd !== 'stubble') {
    const face = (x, y) => { const a = atan2(x, 74), r = c.hit(0, y, 10, sin(a), 0, cos(a), 150); return [sin(a) * r, y, 10 + cos(a) * r]; }, jawW = p => p[1] > q.my ? w : [[B.id.jaw, .9], [B.id.head, .1]], dens = lite ? .45 : 1;
    const patchy = (n, fn) => { for (let i = 0; i < n * dens; i++) { const r = fn(); if (!r) continue; const [x, y, d, L, wd] = r, p = face(x, y), nn = c.n(...p), dir = nrm(add3(d, nn, .25)); blade(g, fig(add3(p, nn, .2)), dir, crossN(dir, nn), L, wd || .5, { w: jawW(p), tone: tone() * 1.05, n: nn, drop: -L * .12 }); } };
    if (bd !== 'goatee' || 1) patchy(bd === 'full' ? 260 : bd === 'goatee' ? 130 : 250, () => { const x = (R() * 2 - 1) * (q.mw * .98), u = abs(x) / q.mw, y = q.my + 10.5 * c.lp - 3.5 * u * u * 2 + R() * 5 - 2; return [x, y, [sign(x) * (.55 + .6 * u), -1, 0], 7 + 5 * R() + 5 * u]; });
    if (bd !== 'mustache') patchy(bd === 'full' ? 900 : 240, () => { const full = bd === 'full', x = (R() * 2 - 1) * (full ? 58 : 17), y = full ? lerp(q.my - 9 + sm(q.mw, 50, abs(x)) * 42, q.cy - 4 + abs(x) * .22, R()) : lerp(q.my - 13, q.cy - 3, R()); if (abs(x) < q.mw + 1 && y > q.my - 11) return null; return [x, y, [x * .008, -1, .12], full ? 10 + 12 * R() * (1 - abs(x) / 70) : 9 + 10 * R(), .6]; });
  }
  if (q.old > .75 && f.male) for (const s of [1, -1]) for (let i = 0; i < 26 * S; i++) { const x = s * lerp(14, 50, R()), p = on(atan2(x, 80), 19 + R() * 4, .3); blade(g, fig(p), nrm([s * (.4 + R()), .35 - R() * .8, .7]), [0, 1, 0], 5 + R() * 5, .22, { w: [[B.id['brow' + (s > 0 ? 'L' : 'R')], 1]], tone: .8, n: [0, .2, 1] }); }
  // the scalp under the hair is dark, with a soft edge
  B.scalp = (g2) => { const { X, Y } = B.head; if (bald) return; g2.save(); g2.filter = 'blur(9px)'; g2.fillStyle = gray > .8 ? 'rgba(150,60,30,.8)' : `rgba(${60 + 60 * gray},${90 - 50 * gray},30,.92)`; g2.beginPath(); g2.moveTo(X(-90), Y(100)); for (let i = -30; i <= 30; i++) { const a = i / 30 * 1.5, p = on(a, min(line(a), 90), 0); g2.lineTo(X(p[0]), Y(line(a) + 1)); } g2.lineTo(X(90), Y(100)); g2.fill(); g2.restore(); };
}

/* ================= the body and its clothes ================= */
function bodyOf(person, f) {
  const k = person.look || {}, fem = !f.male, ti = { small: 0, middle: 1, tall: 2 }[k.tall] ?? 1, H = (fem ? [1470, 1555, 1650] : [1565, 1665, 1775])[ti], bd = { thin: -1, lean: -.35, sturdy: .55, heavy: 1.5 }[k.build] ?? 0, old = sm(45, 82, f.age), R = rnd('b' + person.id), stoop = .1 * old + .02 + .04 * R();
  const hs = (fem ? .955 : 1) * (1 + (ti - 1) * .012), ey = H - 116 * hs, sh = (fem ? 152 : 178) + ti * 5 + bd * 7, L = {};
  L.H = H; L.eye = ey; L.shY = ey - 196 * hs; L.arm = L.shY - 22; L.shX = sh - 12; L.chest = H * .7; L.spine = H * .605; L.hips = H * .535; L.knee = H * .285; L.ankle = H * .045; L.elbow = L.arm - H * .178; L.wrist = L.elbow - H * .148; L.hipX = 78 + bd * 5;
  const at = { root: [0, 0, 0], hips: [0, L.hips, 0], spine: [0, L.spine, -8], chest: [0, L.chest, -14], neck: [0, ey - 172 * hs, -34], head: [0, ey, 16], prop: [0, L.chest - 60, 190], hem: [0, L.knee, 0] };
  for (const [n, x] of [['L', 1], ['R', -1]]) Object.assign(at, { ['clav' + n]: [x * 40, L.shY, -14], ['arm' + n]: [x * L.shX, L.arm, -16], ['fore' + n]: [x * (L.shX + 4), L.elbow, -20], ['hand' + n]: [x * (L.shX + 5), L.wrist, -14], ['fing' + n]: [x * (L.shX + 3), L.wrist - 88, -10], ['thigh' + n]: [x * L.hipX, L.hips - 20, 0], ['shin' + n]: [x * L.hipX, L.knee, 4], ['foot' + n]: [x * L.hipX, L.ankle, -4] });
  return { hs, at, L, bd, fem, old, stoop, H, shX: L.shX };
}
// a sheet over a grid. fn(u, v) -> point; o: w(p,u,v), tone, hat, uv, wrap (closed round u), flip
function surf(g, nu, nv, fn, o) {
  const P = [], base = g.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv)); const at = (i, j) => P[cl(j, 0, nv) * (nu + 1) + (o.wrap ? (i + nu) % nu : cl(i, 0, nu))]; let arc = 0;
  for (let j = 0; j <= nv; j++) { arc = 0; for (let i = 0; i <= nu; i++) { const p = P[j * (nu + 1) + i], a = sub3(at(i + 1, j), at(i - 1, j)), b = sub3(at(i, j + 1), at(i, j - 1)); let n = cross3(a, b); if (hypot(...n) < 1e-6) n = o.pole || [0, 1, 0]; n = nrm(n); if (o.flip) n = n.map(v => -v); if (i) arc += hypot(...sub3(p, P[j * (nu + 1) + i - 1])); const u = i / nu, v = j / nv, t = typeof o.tone === 'function' ? o.tone(p, u, v) : o.tone ?? .6;
    const q = o.ang ?? 0, m = p[1] + p[2] * .55 + p[0] * .14, hh = o.hat ? o.hat(p, u, v) : [(m * cos(q) + arc * sin(q)) * .001, (arc * cos(q) - m * sin(q)) * .001, 0];
    put(g, p, n, { w: typeof o.w === 'function' ? o.w(p, u, v) : o.w, hat: hh, ink: [t, o.grain || 0, o.glow || 0, o.red || 0], uv: o.uv ? o.uv(p, u, v) : [arc * .001, p[1] * .001] }); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; o.flip ? g.i.push(a, c, b, a, d, c) : g.i.push(a, b, c, a, c, d); } return P;
}
const tube = (g, P, r, o = {}) => { const n = o.seg || max(2, P.length * 3), m = o.m || 8, rf = typeof r === 'function' ? r : () => r; let last = null; return surf(g, m, n, (u, v) => { const c = P.length === 2 ? mix3(P[0], P[1], v) : spline(P, v), d = nrm(P.length === 2 ? sub3(P[1], P[0]) : sub3(spline(P, min(1, v + .02)), spline(P, max(0, v - .02)))); const ref = o.ref || (abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0]), sd = crossN(d, ref), up = crossN(sd, d), a = u * TAU, R = rf(v, a); return add3(add3(c, sd, cos(a) * R * (o.flat || 1)), up, sin(a) * R); }, { wrap: 1, ...o, flip: !o.flip }); };
const cap = (g, c, r, n, o) => surf(g, o.m || 10, 1, (u, v) => { const a = u * TAU, sd = crossN(n, abs(n[1]) > .9 ? [0, 0, 1] : [0, 1, 0]), up = crossN(sd, n); return add3(add3(c, sd, cos(a) * r * (1 - v)), up, sin(a) * r * (1 - v) * (o.sq || 1)); }, { wrap: 1, pole: n, ...o });
const box = (g, c, s, o) => { const [x, y, z] = s.map(v => v / 2), rot = o.rot ? (e => { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...e)).elements; return p => [p[0] * m[0] + p[1] * m[4] + p[2] * m[8], p[0] * m[1] + p[1] * m[5] + p[2] * m[9], p[0] * m[2] + p[1] * m[6] + p[2] * m[10]]; })(o.rot) : p => p; for (const [n, a, b] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) surf(g, 1, 1, (u, v) => { const i = u * 2 - 1, j = v * 2 - 1; return add3(rot([(n[0] + a[0] * i + b[0] * j) * x, (n[1] + a[1] * i + b[1] * j) * y, (n[2] + a[2] * i + b[2] * j) * z]), c); }, { ...o, hat: o.along ? (p => { const q = sub3(p, c); return [(q[1] + q[2]) * .001, q[0] * .001, 0]; }) : (p => { const q = sub3(p, c); return [(q[0] + q[2]) * .001, q[1] * .001, 0]; }) }); };

function figure(B) {
  const { d, f, look: k, id: I } = B, { L, fem, bd } = d, R = rnd('c' + B.person.id), lite = B.lite, tone = f.tone, hold = B.hold;
  const Y = [L.hips - 60, L.hips, L.spine + 12, lerp(L.spine, L.chest, .6), L.chest + 45, L.arm - 40, L.arm + 8], fatW = max(0, bd);
  const wx = (fem ? [168, 170, 124, 134, 146, 148, 138] : [158, 160, 142, 156, 170, 176, 170]).map((v, i) => v + bd * [9, 11, i === 2 ? 17 : 10, 10, 9, 6, 5][i] + (i > 3 ? (L.shX - (fem ? 145 : 171)) * .8 : 0)), zf = (fem ? [92, 88, 78, 92, 118, 92, 62] : [92, 90, 86, 98, 104, 88, 58]).map((v, i) => v + [4, 14, 28, 22, 8, 3, 0][i] * bd * (bd > 0 ? 1 : .5)), zb = (fem ? [118, 112, 80, 88, 94, 98, 80] : [104, 100, 82, 92, 100, 104, 82]).map((v, i) => v + 5 * bd), cz = [0, -2, -6, -10, -14, -20, -24];
  const at = (A, y) => { let i = 0; while (i < Y.length - 2 && Y[i + 1] < y) i++; const t = cl((y - Y[i]) / (Y[i + 1] - Y[i])), a = A[max(0, i - 1)], b = A[i], c = A[i + 1], e = A[min(A.length - 1, i + 2)], t2 = t * t, t3 = t2 * t; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (3 * b - a - 3 * c + e) * t3); };
  const pw = (v, e) => sign(v) * Math.pow(abs(v), e), top = Y[6], hs = d.hs;
  // the trunk: s 0..1 from the lap to the shoulder, 1..2 over the shoulder to the neck
  const trunk = (a, s, pad = 0) => { const sa = sin(a), ca = cos(a); if (s <= 1) { const y = lerp(Y[0], top, s), bust = fem ? 12 * bell(y, L.chest + 28, 52) * bell(abs(a), .52, .36) : 0; return [pw(sa, .86) * (at(wx, y) + pad), y, at(cz, y) + pw(ca, .9) * ((ca > 0 ? at(zf, y) + bust : at(zb, y)) + pad)]; }
    const t = s - 1, y1 = L.eye - (ca > 0 ? 188 : 188 - 38 * -ca) * hs + 14 * abs(sa), p0 = [pw(sa, .86) * (at(wx, top) + pad), top, at(cz, top) + pw(ca, .9) * ((ca > 0 ? at(zf, top) : at(zb, top)) + pad)], p1 = [sa * (56 + pad * .6), y1, -32 + ca * (54 + pad * .6)], q = Math.pow(t, .82); return [lerp(p0[0], p1[0], q), lerp(top, y1, pow2(t)) + pad * .7 * sin(min(1, t * 1.3) * PI / 2) + (abs(sa) * 20) * sin(t * PI) ** 1 * .8, lerp(p0[2], p1[2], t)]; }; function pow2(t) { return Math.pow(t, .62); }
  const wT = p => { const [x, y] = p, X = abs(x), S = x > 0 ? 'L' : 'R', r = sm(L.shX - 62, L.shX + 6, X) * sm(L.arm - 110, L.arm - 10, y) * .62, w = []; const c = sm(L.spine + 10, L.chest + 40, y), h = 1 - sm(L.hips - 5, L.spine + 20, y); w.push([I.hips, h], [I.chest, c * (1 - h) * (1 - r)], [I.spine, (1 - c) * (1 - h)], [I['arm' + S], r * c]); return w.filter(e => e[1] > .004); };
  const wL = p => { const [x, y] = p, X = abs(x), m = cl(.5 + x / 70), h = sm(L.hips - 130, L.hips - 10, y), kn = sm(L.knee + 60, L.knee - 60, y), w = [[I.hips, h]]; for (const [S, q] of [['L', m], ['R', 1 - m]]) if (q > .01) { w.push([I['thigh' + S], (1 - h) * (1 - kn) * q]); if (kn > .01) w.push([I['shin' + S], (1 - h) * kn * q]); } void X; return w; };
  const armAt = { L: 1, R: -1 }, rA = (fem ? .86 : 1) * (1 + .1 * bd) * (1 - .1 * d.old), armR = t => rA * (t < .5 ? lerp(47, 37, sm(.05, .5, t)) + 4 * bell(t, .27, .12) : lerp(38, 25.5, sm(.55, 1, t)) + 5 * bell(t, .62, .1));
  const armC = (S, t) => { const x = armAt[S], a = d.at['arm' + S], e = d.at['fore' + S], h = d.at['hand' + S]; return t < .55 ? mix3(add3(a, [0, 14, 0]), e, t / .55) : mix3(e, h, (t - .55) / .45); };
  const wA = S => p => { const y = p[1], e = sm(L.elbow + 40, L.elbow - 40, y), h = sm(L.wrist + 22, L.wrist - 12, y), sh = sm(L.arm - 60, L.arm + 25, y) * .55; return [[I.chest, sh], [I['arm' + S], (1 - e) * (1 - sh)], [I['fore' + S], e * (1 - h)], [I['hand' + S], h]].filter(e => e[1] > .004); };
  const nx = lite ? .55 : 1, N = v => max(3, round(v * nx));
  // skin of the breastbone and shoulders, and the arms
  const sk = B.skin, dark = p => 1; void dark;
  const top0 = k.top, low = { undershirt: 1, kimona: 1, dress: .6, blouse: .5, camisa: .3, 'work shirt': .45, vest: .3 }[top0] || 0;
  surf(sk, N(30), N(7), (u, v) => { const a = (u * 2 - 1) * PI, p = trunk(a, lerp(.72, 1.98, v), -2); if (f.age > 50 || bd < -.5) { const x = p[0], c = bell(abs(x), 60, 40) * bell(p[1], top + 8, 10) * (cos(a) > 0 ? 1 : 0); p[2] += 5 * c; p[1] += 0; } return p; }, { w: wT, tone: (p, u, v) => tone * (.9 - .16 * bell(p[0], 0, 9) * (p[2] > 0 ? 1 : 0)) * lerp(1, .8, sm(.8, 1, v)), hat: p => guide(p).concat(0), uv: () => [.004, .004] });
  const sleeve = SLEEVE[top0] || SLEEVE.camisa;
  for (const S of ['L', 'R']) { const x = armAt[S], lo = B.over2 ? .8 : max(0, sleeve.len - .06);
    surf(sk, N(11), N(16), (u, v) => { const t = lerp(lo, 1.0, v), c = armC(S, t), a = u * TAU, r = armR(t), fl = lerp(1, .78, sm(.75, 1, t)); return [c[0] + sin(a) * r * fl * x, c[1], c[2] + cos(a) * r * (1 + .1 * bell(t, .5, .06) * (cos(a) < 0 ? 1.6 : 0))]; }, { wrap: 1, w: wA(S), tone: (p, u, v) => tone * .95, hat: p => [(p[1] + p[2] * .5 + p[0] * .3) * .001, atan2(p[0] - x * L.shX, p[2]) * .04, 0], uv: () => [.004, .004], flip: x > 0 });
    hand(B, S, x, hold ? hold[S] : null); }
  dress(B, { trunk, wT, wL, wA, armC, armR, N, R, at, wx, zf, zb, cz, Y, top });
}
// a hand with bones in it: palm down the arm, thumb forward, fingers bent as asked
function hand(B, S, x, h) {
  const { d, f, id: I } = B, g = B.skin, k = (d.fem ? .9 : 1) * (1 + .035 * d.bd) * (B.look.tall === 'tall' ? 1.05 : 1), W = d.at['hand' + S], tone = f.tone * (B.pale ? 1.25 : .95), curl = h?.curl ?? .32, sp = h?.spread ?? 1, lite = B.lite, wH = [[I['hand' + S], 1]], wF = [[I['fing' + S], 1]], old = d.old;
  // hand space: a = across (thumb side +), y down, c = out of the palm (toward the leg)
  const at = (a, y, c) => [W[0] - x * c * k, W[1] - y * k, W[2] + a * k], hat = p => [(p[1] + p[0] * .5 * x + p[2] * .3) * .001, p[2] * .001, 0], O = { hat, uv: () => [.004, .004] };
  surf(g, lite ? 8 : 12, lite ? 4 : 7, (u, v) => { const a = u * TAU, y = lerp(-8, 92, v), w = lerp(26, 41, sm(.1, .55, v)) * (1 - .1 * sm(.8, 1, v)), t = lerp(20, 12.5, v), ca = cos(a), sa = sin(a), arch = 2.5 * (1 - ca * ca) * (sa < 0 ? 1 : -.8) * sm(.5, 1, v), kn = sa < 0 ? 2.4 * sm(.7, .95, v) * (.5 + .5 * cos((ca * w / 9.8) * PI)) * (1 + old) : 0, ten = sa < 0 ? 1.5 * (.4 + old) * bell(v, .55, .3) * cos(ca * w / 9.8 * PI) : 0, th = sa > 0 ? 7 * bell(ca, .55, .35) * bell(v, .4, .3) + 5 * bell(ca, -.7, .3) * bell(v, .45, .35) : 0; return at(pow3(ca, .8) * w, y, sa * (t * .85 + th) - arch * 0 - kn - ten); }, { ...O, wrap: 1, w: p => { const e = sm(W[1] + 12, W[1] - 10, p[1]); return e > .99 ? wH : [[I['hand' + S], e], [I['fore' + S], 1 - e]]; }, tone: (p, u, v) => tone * (sin(u * TAU) > 0 ? 1.02 : .92 + .08 * cos(cos(u * TAU) * 12)), flip: x < 0 });
  function pow3(v, e) { return sign(v) * Math.pow(abs(v), e); }
  const nails = (P, up, sd, dn, r) => { if (lite) return; const c = [.62, .92].map(t => t); void c; surf(B.nail, 3, 3, (u, v) => { const a = (u - .5) * 1.9, p = add3(add3(P, dn, (v - .62) * r * 2.1), up, r * (.95 * cos(a) + .06 - .12 * v * 0)); return add3(p, sd, sin(a) * r * .92); }, { w: [[P.w, 1]], tone: B.nailT ?? .95, uv: () => [.004, .004], flip: x < 0 }); };
  const finger = (b, L3, r, cu, fan, w, ws, th) => { // joints bend toward the palm
    const J = [b]; let dn = th || nrm([0, -1, fan * .11 * sp]), pl = [-x, 0, 0], a = 0; const seg = [], bend = [cu * .95, cu * 1.25, cu * .85]; for (let j = 0; j < 3; j++) { a = bend[j]; const ca = cos(a), sa = sin(a), D = add3(dn.map(v => v * ca), pl, sa), Q = add3(pl.map(v => v * ca), dn, -sa); dn = nrm(D); pl = nrm(Q); seg.push([dn, pl]); J.push(add3(J[j], dn, L3[j] * k)); }
    const sd = crossN(seg[0][0], seg[0][1]), n = lite ? 7 : 12, M = lite ? 5 : 8, tot = L3[0] + L3[1] + L3[2], c1 = L3[0] / tot, c2 = (L3[0] + L3[1]) / tot, pos = t => { const q = t * tot; let j = 0, s = q; if (q > L3[0]) { j = 1; s = q - L3[0]; } if (q > L3[0] + L3[1]) { j = 2; s = q - L3[0] - L3[1]; } return [add3(J[j], seg[j][0], s * k), j]; };
    surf(g, M, n, (u, v) => { const e = Math.pow(v, .92), tt = min(e, .9999), [p, j] = pos(tt), nj = min(2, j + 1), pj = max(0, j - 1), near2 = j < 2 ? sm(.08, 0, (j ? c2 : c1) - tt) * .5 : 0, near1 = j ? sm(.08, 0, tt - (j === 1 ? c1 : c2)) * .5 : 0; let P2 = mix3(mix3(seg[j][1], seg[nj][1], near2), seg[pj][1], near1); P2 = nrm(P2); const kn = 1 + .13 * (1 + old * 1.1) * (bell(tt, c1, .055) + .8 * bell(tt, c2, .05)) - .05 * (bell(tt, c1 * .5, .12)), end = tt > .9 ? sqrt(max(.0, 1 - ((tt - .9) / .1) ** 2)) : 1, rr = r * k * lerp(1.06, .84, tt) * kn * max(.02, end), q = u * TAU; return add3(add3(p, sd, cos(q) * rr), P2, sin(q) * rr * .92 * (sin(q) > 0 ? 1.04 : .92)); }, { ...O, wrap: 1, w: v => w, tone: (p, u, v) => { const e = Math.pow(v, .92), cr = bell(e, c1, .02) + bell(e, c2, .018); return tone * (1 - .3 * cr) * (e > .85 && B.dirt ? .55 : 1); }, flip: x < 0 ? !ws : !!ws }); const [np] = pos(.86); np.w = w[0][0]; nails(np, seg[2][1].map(v => -v), sd, seg[2][0], r * k * .84); return { J, seg, sd };
  };
  const base = [[29, 86, 1.6, [42, 25, 21], 8.6], [9.5, 91, .5, [46, 29, 22], 8.9], [-10, 88, -.6, [43, 27, 22], 8.5], [-28, 80, -1.9, [34, 21, 19], 7.4]], F = []; for (let i = 0; i < 4; i++) { const [a, y, fan, l3, r] = base[i]; F.push(finger(at(a, y, 1), l3, r, curl * (1 + .1 * i) + (h?.point && !i ? -.9 * curl : 0) + (h ? 0 : .06 * sin(i * 2.1 + x)), fan, wF)); }
  const th = h?.thumb ?? .35, tb = at(27, 26, 4); F.push(finger(tb, [38, 31, 25], 10.2, th * .55, 0, wH, 0, nrm([-x * (.25 + th * .75), -1 + th * .25, .85 - th * .35])));
  B.hands[S] = { F, at, k, W };
}

/* ================= clothes of 1953, hats, things worn and carried ================= */
const SLEEVE = { camisa: { len: .5, ease: 13, flare: 10 }, barong: { len: .97, ease: 10, cuff: 1 }, kimona: { len: .4, ease: 16, flare: 46 }, blouse: { len: .3, ease: 14, puff: 14 }, dress: { len: .27, ease: 13, puff: 8 }, cassock: { len: .98, ease: 13, flare: 4 }, uniform: { len: .96, ease: 9, cuff: 1 }, undershirt: { len: 0 }, 'work shirt': { len: .52, ease: 12, roll: 1 }, vest: { len: .97, ease: 11, cuff: 1 } };
const vn2 = (() => { const h = (i, j) => { const t = sin(i * 127.1 + j * 311.7) * 43758.5453; return t - floor(t); }; return (x, y) => { const i = floor(x), j = floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return lerp(lerp(h(i, j), h(i + 1, j), s), lerp(h(i, j + 1), h(i + 1, j + 1), s), t); }; })();
function dress(B, K) {
  const { d, f, look: k, id: I } = B, { L, fem, bd } = d, { trunk, wT, wL, wA, armC, armR, N, R } = K, hs = d.hs, C = B.cloth, O = B.over, PI2 = PI * 2, sd = R() * 50, lite = B.lite;
  const light = { kimona: .86, barong: .92, undershirt: .9, camisa: .72, blouse: .82, dress: .66, cassock: k.look ? .3 : .24, uniform: fem ? .95 : .5, 'work shirt': .5, vest: .8 }[k.top] ?? .7, bot = { saya: .34, skirt: .36, trousers: .3, 'rolled trousers': .42, cassock: .24 }[k.bottom] ?? .35;
  const crease = (a, y, am) => { const n = vn2(a * 2.6 + y * .011 + sd, y * .012 - a * .8), m = vn2(a * 5.2 - y * .013 + sd * 2, y * .021), r = 1 - abs(n * 2 - 1), r2 = 1 - abs(m * 2 - 1); return am * (r * r * 1.5 + r2 * r2 * .7 - .8); };
  const trunkTop = (g, o) => { const e0 = o.s0 ?? -.25, nu = N(o.nu || 44), nv = N(o.nv || 24), op = o.open || 0; return surf(g, nu, nv, (u, v) => { const a = op ? (u < .0001 ? op : u > .9999 ? PI2 - op : op + u * (PI2 - 2 * op)) : (u * 2 - 1) * PI, a2 = op ? a - (a > PI ? PI2 : 0) : a, e1 = typeof o.edge === 'function' ? o.edge(a2) : o.edge ?? 1.94, s = lerp(e0, e1, v), y = s <= 1 ? s * 400 : 400 + s * 60, hem = sm(.6, -.3, s); const pd = (o.pad ?? 7) + crease(a2, y, (o.fold ?? 5) * (s > 1.2 ? .35 : 1)) + hem * ((o.flare || 0) + (o.flare ? .3 * o.flare * sin(a2 * 9 + sd) : 0)) - (o.belt ? (o.belt * bell(s, o.beltS ?? .37, .05)) : 0); const p = trunk(a2, s, pd); if (v > .999 && o.lip !== 0) return add3(p, [0, 0, 0]); return p; }, { wrap: !op, w: o.w || wT, tone: o.tone, ang: o.ang ?? .25, uv: (p, u) => [(u * PI2) * .16, p[1] * .001], ...o.o }); };
  const sleeve = (g, q, tone, extra = 0) => { if (!q.len) return; for (const S of ['L', 'R']) { const x = S === 'L' ? 1 : -1; surf(g, N(16), N(20), (u, v) => { const t = lerp(-.05, q.len, v), c = armC(S, t), a = u * PI2, y = t * 420; let r = armR(max(.03, t)) + (q.ease + extra) * lerp(.55, 1, sm(0, .2, t)) + (q.flare || 0) * v * v + (q.puff || 0) * sin(v * PI) * (.8 + .25 * sin(a * 6)) + crease(a * x, y * 1.6 + 90, 5.5) * lerp(.5, 1, v); r += 5 * bell(t, .55, .1) * sin(t * 90) * (cos(a) > 0 ? 1 : .3); if (q.cuff && v > .9) r = lerp(r, armR(1) + 5 + extra, .8); if (q.roll && v > .86) r += 6; if (v < .02) r *= .8; return [c[0] + sin(a) * r * x - (v < .12 ? x * 6 * (1 - v / .12) : 0), c[1] + (q.flare > 20 ? -x * 0 + 12 * sin(a) * 0 : 0), c[2] + cos(a) * r]; }, { wrap: 1, w: wA(S), tone: (p, u, v) => tone * (q.cuff && v > .89 && v < .92 ? .4 : q.roll && v > .84 && v < .88 ? .45 : 1), ang: .5, uv: (p, u) => [u * .36, p[1] * .001], flip: x > 0 });
    if (q.len > .2) surf(g, N(14), 1, (u, v) => { const c = armC(S, q.len - .001 - v * .05), a = u * PI2, r = armR(q.len) + (q.cuff ? 5 : q.ease + (q.flare || 0)) + extra - 1 - v * 3; return [c[0] + sin(a) * r * x, c[1], c[2] + cos(a) * r]; }, { wrap: 1, w: wA(S), tone: tone * .22, uv: () => [0, 0], flip: x < 0 }); } };
  const front = (g, s0, s1, w, tone, z = 2, w0) => surf(g, 2, N(24), (u, v) => { const s = lerp(s0, s1, v), y = s <= 1 ? s * 400 : 400 + s * 60; return add3(trunk((u - .5) * w / 100, s, 7 + crease(0, y, 4)), [0, 0, z]); }, { w: wT, tone: (p, u) => tone * (u < .01 || u > .99 ? .45 : 1), uv: (p, u) => [u * .02, p[1] * .001] });
  const buttons = (g, s0, s1, n, tone, z = 5, r = 4.2) => { for (let i = 0; i < n; i++) { const p = add3(trunk(0, lerp(s0, s1, i / (n - 1)), 7), [0, 0, z + 1]); cap(g, p, r, [0, 0, 1], { m: 8, w: wT(p), tone: (q, u, v) => v > .5 ? .15 : tone, uv: () => [0, 0] }); } };
  // a folded collar with two points
  const collar = (g, tone, o = {}) => { const hh = o.h ?? 34, open = o.open ?? .5, ax = d.at.neck, y0 = L.eye - 183 * hs; surf(g, N(26), 5, (u, v) => { const a = lerp(open * .55, PI2 - open * .55, u), ca = cos(a), back = max(0, -ca), t = v; const rise = (22 + 34 * back) * hs, r0 = (f.male ? 60 : 54) * hs + 1.5 * bd, fr = sm(.9, .15, min(a, PI2 - a)); const up = t < .4 ? t / .4 : 1 - (t - .4) / .6 * (1.05 + (o.point ?? .9) * fr), out = t < .4 ? 0 : (t - .4) / .6; return [sin(a) * (r0 + 5 * (1 - (t < .4 ? t / .4 : 1)) + 17 * out + 10 * fr * out), y0 + back * 24 * hs + up * rise - 6 * fr, -30 + ca * (r0 - 1 + 19 * out) + fr * 4]; }, { w: p => { const h = sm(y0 - 10, y0 + 60, p[1]) * .5; return [[I.neck, h], [I.chest, 1 - h]]; }, tone: (p, u, v) => tone * (v > .95 ? .7 : v > .38 && v < .42 ? 1.2 : 1), ang: .1, uv: (p, u, v) => [u * .3, v * .06], flip: 0 }); void ax; void hh; };
  const band = (g, tone, h0 = 0, h1 = 34, pad = 0) => { const y0 = L.eye - 186 * hs; surf(g, N(24), 2, (u, v) => { const a = u * PI2, ca = cos(a), r0 = (f.male ? 60 : 53) * hs + 1.5 * bd + pad + (v > .9 ? -1 : 0); return [sin(a) * r0, y0 + max(0, -ca) * 26 * hs + lerp(h0, h1, v) * hs, -30 + ca * r0]; }, { wrap: 1, w: p => { const h = sm(y0 - 10, y0 + 70, p[1]) * .5; return [[I.neck, h], [I.chest, 1 - h]]; }, tone: (p, u, v) => tone * (v > .9 ? 1.15 : 1), ang: 0, uv: (p, u) => [u * .3, p[1] * .001] }); };
  const belt = (g, s, h, pad, tone) => { surf(g, N(36), 2, (u, v) => { const a = (u * 2 - 1) * PI, p = trunk(a, s, pad); return [p[0], p[1] + (v - .5) * h, p[2]]; }, { wrap: 1, w: wT, tone: (p, u, v) => tone, ang: 0, uv: () => [0, 0] }); };
  const pocket = (g, x, s, w, h, tone) => { const n = 4; surf(g, n, n, (u, v) => { const a = x / 118 + (u - .5) * w / 118, y = (v - .5) * h; const p = trunk(a, s + y / (K.top - K.Y[0]), 10); return p; }, { w: wT, tone: (p, u, v) => tone * (u < .1 || u > .9 || v < .1 ? .45 : v > .7 && v < .8 ? .4 : 1), ang: .3, uv: () => [0, 0] }); };
  const top = k.top, q = SLEEVE[top], tone = light, out = !!(k.over === 'raincoat' || k.over === 'jacket');
  const vneck = (dep, w = .55, base = 1.94) => a => base - dep * bell(a, 0, w);
  const long = k.bottom === 'saya' || k.bottom === 'skirt';
  if (top === 'undershirt') trunkTop(C, { s0: -.1, tone, pad: 3, fold: 4, edge: a => { const b = abs(a), fr = b < PI / 2 ? b : PI - b; return b < PI / 2 ? lerp(1.12, 1.86, sm(.18, .62, fr)) - 1.02 * sm(.8, 1.25, fr) : lerp(1.42, 1.86, sm(.15, .6, fr)) - 1.02 * sm(.8, 1.25, fr); }, nv: 22, o: { ang: 1.5 } });
  if (top === 'camisa') { trunkTop(C, { s0: long ? .22 : -.22, tone, pad: 9, fold: 6, flare: long ? 0 : 12, edge: fem ? vneck(.55, .7, 1.8) : vneck(.5, .22) }); sleeve(C, q, tone); if (!fem) { band(C, tone * 1.1, -2, 14, 2); front(C, .35, 1.5, 26, tone * 1.15); buttons(C, .45, 1.2, 4, .9); } }
  if (top === 'kimona') { trunkTop(C, { s0: .2, tone, pad: 9, fold: 4, edge: vneck(.62, .8, 1.72) }); sleeve(C, q, tone); surf(C, N(30), 1, (u, v) => { const a = (u * 2 - 1) * PI, e = vneck(.62, .8, 1.72)(a), p = trunk(a, e - .16 + .18 * v, 11); return p; }, { w: wT, tone: tone * .55, uv: (p, u, v) => [u, v * .02] }); }
  if (top === 'barong') { trunkTop(C, { s0: -.3, tone, pad: 10, fold: 6, flare: 10, edge: 1.93 }); sleeve(C, q, tone); collar(C, tone * 1.05, { open: .35, point: .7 }); front(C, .15, 1.8, 58, tone * .9, 1.5); front(C, .1, 1.86, 14, tone, 4); buttons(C, .3, 1.75, 6, .95, 7, 3.4); for (const x of [-1, 1]) for (let i = 0; i < 9; i++) { const s = lerp(.3, 1.2, i / 8), a = x * .19, p = add3(trunk(a, s, 11), [0, 0, 3]); surf(C, 4, 4, (u, v) => { const b = (u - .5) * 2, e = (v - .5) * 2; return add3(p, [b * 7 * (1 - abs(e) * .6), e * 11, 1.5 * (1 - b * b) * (1 - e * e)]); }, { w: wT(p), tone: (z, u, v) => (abs(u - .5) + abs(v - .5) > .52 ? .3 : abs(u - .5) < .1 ? .35 : 1), uv: () => [0, 0] }); } }
  if (top === 'blouse') { trunkTop(C, { s0: .24, tone, pad: 7, fold: 5, edge: vneck(.35, .35) }); sleeve(C, q, tone); collar(C, tone * 1.08, { open: .7, point: 1.1 }); front(C, .3, 1.5, 16, tone * 1.05); buttons(C, .42, 1.4, 5, .9, 5, 3.6); }
  if (top === 'dress') { trunkTop(C, { s0: .2, tone, pad: 6, fold: 4.5, belt: 3, edge: vneck(.4, .5, 1.88) }); sleeve(C, q, tone); collar(C, k.cloth === 'lace' ? .92 : .85, { open: .9, point: .5 }); buttons(C, .5, 1.3, 4, .92, 4, 3.8); }
  if (top === 'cassock') { trunkTop(C, { s0: -.1, tone, pad: 10, fold: 5, edge: 1.93 }); sleeve(C, q, tone); band(C, tone * 1.2, -6, 24, 3); { const y0 = L.eye - 172 * hs; surf(C, 4, 2, (u, v) => { const a = (u - .5) * .52, r = 64 * hs; return [sin(a) * r, y0 + (v - .5) * 17, -29 + cos(a) * r]; }, { w: [[I.neck, .4], [I.chest, .6]], tone: 1.1, uv: () => [0, 0] }); } front(C, -.1, 1.88, 16, tone * 1.1); buttons(C, 0, 1.75, 13, .8, 5, 3.8); belt(O, .4, 74, 13, .32); }
  if (top === 'uniform' && !fem) { trunkTop(C, { s0: .18, tone, pad: 7, fold: 5, edge: vneck(.2, .25) }); sleeve(C, q, tone); collar(C, tone * 1.12, { open: .45, point: 1 }); front(C, .3, 1.7, 26, tone * 1.1); buttons(C, .4, 1.55, 5, .95, 6, 4.6); for (const x of [-1, 1]) { pocket(C, x * 62, 1.0 - .13, 76, 84, tone * 1.1); const p = add3(trunk(x * .5, .97, 12), [0, -14, 4]); cap(C, p, 4, [0, 0, 1], { m: 8, w: wT(p), tone: 1 }); } belt(O, .3, 40, 11, .2); { const p = trunk(0, .3, 16); box(O, p, [44, 34, 5], { w: wT(p), tone: .95 }); } { const p = add3(trunk(.5, 1.0, 14), [6, 22, 6]); surf(O, 10, 1, (u, v) => { const a = u * PI2, r = (u * 10 % 2 < 1 ? 15 : 10) * (1 - v); return add3(p, [sin(a) * r, cos(a) * r, v * 4]); }, { wrap: 1, w: wT(p), tone: 1.1 }); } }
  if (top === 'uniform' && fem) { trunkTop(C, { s0: .2, tone, pad: 6, fold: 3.5, belt: 3, edge: vneck(.25, .3) }); sleeve(C, { len: .3, ease: 13, puff: 5, cuff: 0 }, tone); collar(C, 1.0, { open: .6, point: .8 }); front(C, .25, 1.55, 24, tone); buttons(C, .4, 1.4, 5, .6, 6, 3.8); belt(C, .37, 34, 8, 1); }
  if (top === 'work shirt') { trunkTop(C, { s0: -.12, tone, pad: 9, fold: 6.5, flare: 8, edge: vneck(.45, .28) }); sleeve(C, q, tone); collar(C, tone * 1.15, { open: .95, point: 1 }); front(C, .1, 1.42, 26, tone * 1.15); buttons(C, .25, 1.25, 5, .95); pocket(C, 62, .86, 74, 80, tone * 1.15); }
  if (top === 'vest') { trunkTop(O, { s0: .2, tone, pad: 6, fold: 4, edge: vneck(.15, .2) }); sleeve(O, q, tone); collar(O, tone * 1.1, { open: .3, point: .9 }); buttons(O, 1.2, 1.7, 3, .4, 5, 3.4); trunkTop(C, { s0: .08, tone: .42, pad: 13, fold: 3, open: .02, edge: a => { const b = abs(a), fr = b < PI / 2 ? b : PI - b; return b < PI / 2 ? lerp(.98, 1.86, sm(.02, .55, fr)) - 1.0 * sm(.8, 1.2, fr) : 1.86 - 1.0 * sm(.8, 1.2, fr); } }); buttons(C, .22, .86, 5, .95, 13, 4); }
  if (k.extra === 'pencil') { const p = add3(trunk(.55, 1.02, 16), [0, 10, 6]); tube(O, [add3(p, [0, -50, -2]), add3(p, [3, 26, 0])], 3.2, { w: wT(p), tone: .9, seg: 1, m: 6 }); }
  // below the waist
  const legs = (y0, y1, ease, tone, g, o = {}) => { for (const S of ['L', 'R']) { const x = S === 'L' ? 1 : -1, hx = L.hipX; surf(g, N(18), N(22), (u, v) => { const y = lerp(L.hips + 6, y1, v), t = cl((L.hips - y) / (L.hips - L.ankle)), a = u * PI2, sa = sin(a), ca = cos(a), r = lerp(lerp(86, 58, sm(0, .5, t)), lerp(56, 36, sm(.55, 1, t)), sm(.4, .6, t)) * (1 + .08 * bd) * (fem ? 1.02 : 1) + 4 * bell(t, .68, .1) * (ca < 0 ? 1.8 : 0) + ease * (.5 + .5 * v) + (ease ? crease(a, y, 5) + 4 * bell(t, .5, .08) * sin(y * .12) : 0), ix = sa * x < 0 ? lerp(.86, 1, v) : 1; return [x * (hx + lerp(4, 0, v)) + sa * r * ix * lerp(1, .94, v), y, ca * r * 1.02 - 6 * bell(t, .7, .3) - (ca < 0 ? 12 * (1 - sm(0, .3, t)) : 0)]; }, { wrap: 1, w: p => { const y = p[1], h = sm(L.hips - 110, L.hips, y), kn = sm(L.knee + 55, L.knee - 55, y), an = sm(L.ankle + 40, L.ankle - 5, y) * (ease ? 0 : 1); return [[I.hips, h], [I['thigh' + S], (1 - h) * (1 - kn)], [I['shin' + S], (1 - h) * kn * (1 - an)], [I['foot' + S], (1 - h) * an]]; }, tone: (p, u, v) => (typeof tone === 'function' ? tone(p, u, v) : tone) * (o.roll && v > .88 ? (v < .93 ? .5 : 1.2) : 1), ang: 1.35, uv: g === B.skin ? () => [.004, .004] : (p, u) => [u * .4, p[1] * .001] }); } void y0; };
  const skirt = (g, y1, fl, tone, fo, o = {}) => surf(g, N(56), N(24), (u, v) => { const a = (u * 2 - 1) * PI, s0 = .4, p0 = trunk(a, s0, 9), y = lerp(p0[1], y1, v), p = y > K.Y[0] ? trunk(a, (y - K.Y[0]) / (K.top - K.Y[0]), 9) : trunk(a, 0, 9), t = cl((K.Y[0] - y) / 700), n = o.n || 13, w = sin(a * n + 2.2 * sin(a * 2 + sd) + y * .002), amp = fo * sm(0, .55, v), sc = 1 + fl * t; return [p[0] * sc + sin(a) * w * amp, y + (v > .97 ? 5 * w : 0), p[2] * lerp(1, 1 + fl * 1.15, t) + cos(a) * w * amp + 6 * t]; }, { wrap: 1, w: wL, tone: (p, u, v) => tone * (o.band && v > o.band && v < o.band + .05 ? 1.9 : v > .965 ? .6 : 1), ang: 1.35, uv: (p, u) => [u * 1.1, p[1] * .001] });
  const bt = k.bottom, sameCloth = top === 'dress' || (top === 'uniform' && fem) || top === 'cassock', bg = sameCloth ? C : O, bc = sameCloth ? tone : bot;
  if (bt === 'saya' || bt === 'cassock') skirt(bg, 58, bt === 'saya' ? .5 : .3, bt === 'cassock' ? .24 : bc, bt === 'saya' ? 17 : 11, { band: bt === 'saya' && !sameCloth ? .86 : 0 });
  if (bt === 'skirt') { skirt(bg, L.knee - 130, .42, bc, 13); }
  if (bt === 'trousers') legs(0, 34, 15, bot, O); if (bt === 'rolled trousers') legs(0, L.knee - 110, 17, bot, O, { roll: 1 });
  if (bt !== 'cassock') belt(bg, bt.includes('trousers') ? .22 : .4, bt.includes('trousers') ? 34 : 30, bt.includes('trousers') ? 5 : 8, bt.includes('trousers') ? .22 : bc * .6);
  if (bt !== 'trousers') legs(0, 38, 0, (p) => f.tone * .9 * (p[1] > L.knee + 120 && bt !== 'rolled trousers' ? .2 : 1), B.skin);
  feet(B);
  // what goes over it
  const ov = k.over;
  if (ov === 'jacket') { const t = .34; trunkTop(O, { s0: -.12, tone: t, pad: 19, fold: 6, open: .3, edge: a => 1.88 - .1 * bell(a, 0, .6) }); sleeve(O, { len: .95, ease: 17 }, t); lapels(O, t * 1.25); }
  if (ov === 'raincoat') { const t = .5, y0 = L.knee - 20; surf(O, N(50), N(30), (u, v) => { const a = (u * 2 - 1) * PI, s = lerp((y0 - K.Y[0]) / (K.top - K.Y[0]), 1.9, v), y = s * 400; let p = trunk(a, max(0, s), 22 + crease(a, y, 7)); if (s < 0) { const t2 = -s; p = [p[0] * (1 + t2 * .25), lerp(K.Y[0], K.top, s), p[2] * (1 + t2 * .32) + 9 * t2 * sin(a * 8)]; } if (abs(a) < .12) p[2] += 5; return p; }, { wrap: 1, w: p => p[1] < K.Y[0] ? wL(p) : wT(p), tone: (p, u) => t * (abs(u - .5) < .012 ? .4 : 1), ang: 1.2, uv: () => [0, 0] }); sleeve(O, { len: .93, ease: 22 }, t); collar(O, t * 1.2, { open: .5, point: 1.2 }); for (let i = 0; i < 5; i++) { const p = add3(trunk(.07, lerp(.05, 1.35, i / 4), 27), [0, 0, 3]); cap(O, p, 7, [0, 0, 1], { m: 9, w: p[1] < K.Y[0] ? wL(p) : wT(p), tone: (z, u, v) => v > .5 ? .2 : .95 }); }
    surf(O, N(40), 7, (u, v) => { const a = (u * 2 - 1) * PI, p = trunk(a, lerp(.72, 1.86, v), 31 - 5 * v + 3 * sin(a * 7) * (1 - v)); return p; }, { wrap: 1, w: wT, tone: (p, u, v) => t * (v < .06 ? 1.5 : 1.05), ang: .3, uv: () => [0, 0] }); }
  if (ov === 'cape') { const t = fem ? .32 : .22; surf(O, N(46), N(18), (u, v) => { const op = .22 + .2 * (1 - v), a = lerp(op, PI2 - op, u), a2 = a > PI ? a - PI2 : a, s = lerp(-.05, 1.9, v), low = sm(1, 0, s), p = trunk(a2, max(s, 0), 20 + 5 * sin(a * 11) * low); const side = abs(sin(a)); return [p[0] * (1 + low * .42 * side), p[1], p[2] * (1 + low * .14) + 6]; }, { w: p => { const w = wT(p), X = abs(p[0]); return X > L.shX - 10 && p[1] < L.arm ? [[I.chest, .75], [I['arm' + (p[0] > 0 ? 'L' : 'R')], .25]] : w; }, tone: (p, u, v) => t * (u < .015 || u > .985 ? 2 : 1), ang: 1.3, uv: () => [0, 0] }); band(O, t * 1.4, -6, 16, 8); const p = trunk(0, 1.75, 16); tube(O, [add3(p, [-34, 8, -6]), add3(p, [0, -2, 6]), add3(p, [34, 8, -6])], 2.6, { w: wT(p), tone: .9 }); }
  if (ov === 'shawl') { const t = { rosa: .62 }[B.person.id] || lerp(.4, .7, R()); surf(O, N(50), N(12), (u, v) => { const a = lerp(.1, PI2 - .1, u), a2 = a > PI ? a - PI2 : a, fr = bell(a2, 0, .8), s = lerp(.55 - .35 * bell(abs(a2), PI, .9), 1.84 - .42 * fr, v), p = trunk(a2, s, 17 + 4 * sin(a * 13 + v * 5) * (1 - v) + crease(a2, s * 300, 7)), sde = abs(sin(a)) * sm(1.1, .5, s); return [p[0] * (1 + .16 * sde), p[1], p[2]]; }, { w: p => wT(p), tone: (p, u, v) => t * (v < .07 ? .45 : v < .14 ? 1.35 : 1), ang: .5, uv: () => [0, 0] });
    for (const x of [1, -1]) for (let i = 0; i < 26 * (lite ? .4 : 1); i++) { const a = x * (.12 + .8 * i / 26), s = .55 - .35 * bell(abs(a), PI, .9), p = trunk(a, s, 18); blade(O, p, nrm([(R() - .5) * .3, -1, .05]), [1, 0, 0], 26 + 9 * R(), .9, { w: wT(p), tone: t * 1.2, n: [0, 0, 1] }); }
    // the knot, and two hanging ends
    const kn = add3(trunk(0, 1.12, 26), [0, 0, 0]); for (const x of [1, -1]) surf(O, 5, 10, (u, v) => { const a = x * (.1 + .16 * v), p = trunk(a, lerp(1.12, .42, v), 24 + 3 * sin(u * 9)); return add3(p, [(u - .5) * lerp(20, 52, v), 0, 5 * sin(u * 8 + v * 3)]); }, { w: wT, tone: (p, u, v) => t * (v > .92 ? .5 : 1.08), ang: 1.4, uv: () => [0, 0] }); surf(O, 8, 6, (u, v) => { const a = u * PI2, b = (v - .5) * PI; return add3(kn, [cos(b) * sin(a) * 21, sin(b) * 15, cos(b) * cos(a) * 13]); }, { wrap: 1, w: wT(kn), tone: t * 1.1, uv: () => [0, 0] }); }
  if (ov === 'apron') { const t = fem ? .82 : .9; surf(O, N(14), N(20), (u, v) => { const wd = v < .42 ? lerp(.95, .8, v / .42) : lerp(.66, .5, (v - .42) / .58), a = (u - .5) * 2 * wd, s = lerp((L.knee - 30 - K.Y[0]) / (K.top - K.Y[0]), .98, v), y = lerp(K.Y[0], K.top, s); if (s < 0) { const p = trunk(a, 0, 24 + 6 * sin(a * 9)); return [p[0] * (1 - s * (long ? .3 : 0)), y, p[2] * (1 - s * (long ? .34 : .02)) + (long ? 14 * -s : 2)]; } return trunk(a, s, (long && s < .4 ? 17 : 14) + 3 * sin(a * 8)); }, { w: p => p[1] < K.Y[0] ? wL(p) : wT(p), tone: (p, u, v) => t * (u < .03 || u > .97 || v > .97 || v < .03 ? .55 : 1) * (1 - .25 * vn2(p[0] * .03 + 5, p[1] * .02)), ang: 1.2, uv: () => [0, 0] }); belt(O, .4, 22, long ? 19 : 16, t * .9); for (const x of [1, -1]) surf(O, 1, 8, (u, v) => add3(trunk(x * lerp(.5, .95, v), lerp(.96, 1.9, v), 14), [(u - .5) * 15, 0, 0]), { w: wT, tone: t * .85, uv: () => [0, 0] }); }
  function lapels(g, t) { for (const x of [1, -1]) surf(g, 3, 9, (u, v) => { const a = x * lerp(.3, .42 + .3 * sin(v * 2.6), u), p = trunk(a, lerp(.55, 1.86, v), 23 + 3 * u); return p; }, { w: wT, tone: (p, u) => t * (u > .9 ? .6 : 1), ang: 1, uv: () => [0, 0], flip: x < 0 }); }
  extras(B, K, { belt, wT, trunk, sleeve });
}
function feet(B) {
  const { d, f, look: k, id: I } = B, { L, fem } = d, lite = B.lite, sc = (fem ? .92 : 1) * d.H / 1650, kind = k.feet, N = v => max(3, round(v * (lite ? .55 : 1)));
  for (const S of ['L', 'R']) { const x = S === 'L' ? 1 : -1, w = [[I['foot' + S], 1]], X = d.at['foot' + S][0], lift = kind === 'clogs' ? 32 : kind === 'bare' ? 0 : 9, sk = kind !== 'shoes', g = sk ? B.skin : B.over, pt = (a, y, z) => [X + x * (a + z * .1) * sc, y * sc + lift, z * sc - 8];
    surf(g, N(12), N(14), (u, v) => { const z = lerp(-52, sk ? 128 : 176, v), t = v, wd = (sk ? lerp(30, 46, sm(.1, .85, t)) : lerp(34, 49, sm(.1, .7, t)) * (t > .85 ? sqrt(max(0, 1 - ((t - .85) / .15) ** 2 * .8)) : 1)) * (t < .08 ? .75 : 1), h = lerp(82, sk ? 26 : 36, sm(.12, .85, t)) * (t < .06 ? .8 : 1), a = u * TAU, ca = cos(a), sa = sin(a); return pt(ca * wd, max(1, h * .5 + sa * h * .5), z); }, { wrap: 1, w, tone: (p, u, v) => sk ? f.tone * .9 : .3 * (v > .3 && v < .33 ? .4 : 1), ang: .7, uv: () => [.004, .004] }); cap(g, pt(0, sk ? 13 : 16, sk ? 128 : 176), 30, [0, 0, 1], { sq: .4, w, tone: .3, uv: () => [.004, .004] });
    if (sk) for (let i = 0; i < 5; i++) { const r = i ? 9.5 - i * .7 : 14, a = [-30, -9, 9, 24, 37][i], z0 = [118, 124, 121, 114, 104][i], l = i ? 34 - i * 2 : 44; tube(B.skin, [pt(a, r, z0), pt(a, r + 2, z0 + l * .5), pt(a, r * .8, z0 + l)], v => r * sc * (v > .8 ? sqrt(max(0, 1 - ((v - .8) / .2) ** 2)) + .02 : 1), { w, m: lite ? 5 : 7, seg: 5, tone: (p, u, v) => f.tone * .95 * (v > .7 && sin(u * TAU) > .5 ? 1.15 : 1), uv: () => [.004, .004] }); }
    if (kind === 'slippers' || kind === 'clogs') { const h = kind === 'clogs' ? 32 : 9; surf(B.over, N(18), 2, (u, v) => { const a = u * TAU, z = sin(a) > 0 ? 62 + sin(a) * 108 : 40 + sin(a) * 100; return [X + x * (cos(a) * 45 + z * .1) * sc, v < .4 ? 1 : v * h - (kind === 'clogs' && v < .9 && abs(z - 40) < 34 ? 0 : 0), z * sc - 8]; }, { wrap: 1, w, tone: .5, grain: kind === 'clogs' ? .8 : 0, uv: () => [0, 0], flip: 1 }); surf(B.over, 10, 2, (u, v) => { const a = (u - .5) * PI * 1.05; return pt(sin(a) * 51, cos(a) * 44 + 4, 74 + v * 40); }, { w, tone: kind === 'clogs' ? .3 : .55, uv: () => [0, 0], flip: 1 }); }
  }
}

/* ---- how things are held. Wrist places are measured from the prop bone (in front of the chest); fd = where fingers point, pd = where the palm looks ---- */
const both = (x, y, z, o = {}) => ({ L: { p: [x, y, z], fd: o.fd || [-.62, .05, .78], pd: o.pd || [-.35, .93, .1], curl: o.curl ?? .45, thumb: o.thumb ?? .1 }, R: { p: [-x, y, z], fd: mir(o.fd || [-.62, .05, .78]), pd: mir(o.pd || [-.35, .93, .1]), curl: o.curl ?? .45, thumb: o.thumb ?? .1 } }), mir = v => [-v[0], v[1], v[2]];
const HOLD = {
  none: null, clasp: { L: { p: [62, -70, -20], fd: [-.88, -.32, .35], pd: [-.1, -.3, -.95], curl: .4, thumb: .2 }, R: { p: [-58, -84, 4], fd: [.9, -.28, .3], pd: [.1, -.35, -.93], curl: .35, thumb: .2 } },
  'sewing basket': both(118, -86, -22), 'fish basket': both(140, -120, -14), bread: both(136, -98, -22), 'bundle of cloth': both(110, -112, -10), radio: both(140, -70, -28, { fd: [-.35, .1, .93], pd: [-.93, .2, -.2], curl: .5 }), 'razor case': both(74, -52, -20, { curl: .7 }), 'prayer book': both(62, -20, -26, { curl: .8, fd: [-.6, .45, .66] }), hen: both(108, -60, -30, { curl: .5 }), doll: both(70, -44, -26, { curl: .7 }), candles: both(44, -26, -40, { curl: 1.2, thumb: .8, fd: [-.75, .3, .6], pd: [-.5, .2, -.85] }), garlands: both(96, -30, -30, { curl: .5 }),
  books: { arm: 'other', p: [10, -40, -62], fd: [-.85, .42, .3], pd: [-.3, .1, -.95], curl: .3 }, ledger: { arm: 'other', p: [6, -36, -62], fd: [-.85, .42, .3], pd: [-.3, .1, -.95], curl: .3 }, whistle: { arm: 'main', p: [40, 6, -30], fd: [-.6, .74, .3], pd: [-.5, -.1, -.86], curl: 1.15, thumb: .9 },
  oar: { staff: 1 }, shovel: { staff: 1 }, 'lamp pole': { staff: 1 }, umbrella: { staff: 1, short: 1 }, guitar: { staff: 1, guitar: 1 },
  toolbox: { bag: 1 }, 'nurse bag': { bag: 1 }, 'herb bag': { sling: 1 }, 'fishing net': { sling: 1 }, sack: { back: 1 },
  bundle: { L: { p: [122, -66, -40], fd: [-.9, .1, .42], pd: [-.2, .5, -.84], curl: .5, thumb: .3 }, R: { p: [-108, -104, 14], fd: [.86, .2, .1], pd: [.3, .93, -.2], curl: .4, thumb: .2 } }
};
function holdOf(look, bundle) {
  const h = HOLD[bundle ? 'bundle' : look.prop] || HOLD.clasp, M = look.hand === 'left' ? 'L' : 'R', Q = M === 'L' ? 'R' : 'L', x = M === 'L' ? 1 : -1, flip = (e, S) => S === 'L' ? { ...e } : { ...e, p: mir(e.p), fd: mir(e.fd), pd: mir(e.pd) };
  if (h.L) return { ...h, M, Q }; const o = { M, Q, L: null, R: null };
  if (h.staff) { const q = h.short ? [176, -76, 6] : h.guitar ? [120, 20, 30] : [214, 10, -10]; o[M] = flip({ p: q, fd: [-.12, .06, .99], pd: [-.99, 0, -.1], curl: 1.25, thumb: 1.1 }, M); if (h.guitar) o[Q] = flip({ p: [96, -150, 10], fd: [-.9, -.2, .3], pd: [-.2, -.1, -.95], curl: .5 }, Q); o.staff = 1; }
  if (h.arm) { const S = h.arm === 'main' ? M : Q; o[S] = flip(h, S); }
  if (h.bag) o[M + 'hang'] = 1, o.bag = 1; if (h.sling) o[Q] = flip({ p: [104, 34, -70], fd: [-.5, .8, .1], pd: [-.5, -.3, -.8], curl: 1.1, thumb: .9 }, Q); if (h.back) o[M] = flip({ p: [116, 120, -60], fd: [-.2, .75, -.6], pd: [-.5, -.5, -.7], curl: 1.3, thumb: 1 }, M);
  void x; return o;
}
function extras(B, K, U) {
  const { d, f, look: k, id: I } = B, { L, fem } = d, { c, q } = B.head, hs = d.hs, h0 = B.at.head, fig = p => add3([p[0] * hs, p[1] * hs, p[2] * hs], h0), wH = [[I.head, 1]], P = B.prop, O = B.over, R = rnd('x' + f.id), lite = B.lite, N = v => max(3, round(v * (lite ? .55 : 1))), { trunk, wT } = K, pl = { uv: () => [0, 0] };
  const bob = fem && k.style === 'combed', vol = k.hair === 'bald' ? 2 : k.style === 'curly' ? 9 : bob || k.style === 'loose' ? 9 : 5, skull = (a, e, pad) => { const r = c.hit(0, 26, -6, sin(a) * cos(e), sin(e), cos(a) * cos(e), 170) + pad; return [sin(a) * cos(e) * r, 26 + sin(e) * r, -6 + cos(a) * cos(e) * r]; };
  const hat = k.hat, tilt = .1 + .08 * R();
  const turn = (prof, o) => surf(O, N(36), (prof.length - 1) * (lite ? 1 : 2), (u, v) => { const a = u * TAU, [r, y] = spline(prof.map(p => [p[0], p[1], 0]), v), z = cos(a) * r * (o.lz || 1.12), x = sin(a) * r, dz = o.dent ? o.dent(a, v) : 0; return fig([x, o.y + y * cos(tilt) + z * sin(tilt) * -(-1) + dz, z * cos(tilt) - y * sin(tilt) - 10]); }, { wrap: 1, w: wH, ...pl, ...o });
  if (hat === 'straw') { const wv = { tone: (p, u, v) => .74 * (.72 + .5 * ((floor(u * 72) + floor(v * 26)) % 2)), ang: 0 }; turn([[2, 66], [40, 62], [66, 44], [79, 12], [84, 0], [120, -6], [160, -13], [186, -22]], { y: 62, ...wv }); turn([[186, -23], [150, -14], [110, -9], [80, -4]], { y: 62, tone: .3 }); turn([[82, 0], [81, 13]], { y: 63, tone: .14 }); for (let i = 0; i < 34 * (lite ? .4 : 1); i++) { const a = R() * TAU, p = [sin(a) * 184, 62 - 21 + cos(a) * 184 * 1.1 * sin(tilt), cos(a) * 184 * 1.12 - 9]; blade(O, fig(p), nrm([sin(a) + R() - .5, R() * .5 - .3, cos(a)]), [0, 1, 0], 12 + R() * 14, .7, { w: wH, tone: .8, n: [0, .3, 1] }); } for (const x of [1, -1]) { const y1 = q.cy - 10; tube(O, [fig([x * 80, 52, 6]), fig([x * 77, 0, 14]), fig([x * 60, -70, 26]), fig([x * 16, y1 - 6, 58]), fig([0, y1 - 12, 60])], 1.8, { w: p => p[1] < h0[1] - 50 * hs ? [[I.jaw, 1]] : wH, tone: .35, m: 5, ...pl }); } }
  if (hat === 'felt') { const t = fem ? .5 : .36, w = fem ? 118 : 134; turn([[2, 72], [44, 74], [64, 66], [76, 30], [82, 0], [94, -5], [w - 14, -7], [w, -2]], { y: 56, tone: t, lz: 1.16, dent: (a, v) => v < .4 ? -15 * bell(sin(a) * v * 2.4, 0, .25) * (1 - v) : v > .8 ? 9 * sin(a) ** 2 * (v - .8) * 4 : 0 }); turn([[w, -3], [w - 20, -9], [80, -8]], { y: 56, tone: .2, lz: 1.16, dent: (a, v) => 9 * sin(a) ** 2 * .8 * (1 - v) }); turn([[84, 0], [81, 18]], { y: 55, tone: .13, lz: 1.16 }); }
  if (hat === 'cap') { if (fem) { surf(O, N(20), 4, (u, v) => { const a = (u - .5) * 2.1, p = skull(a, .92 + v * .1, vol + 4); return fig([p[0], p[1] + v * 46 - 10 * abs(u - .5), p[2] - v * 20]); }, { w: wH, tone: (p, u, v) => 1.05 * (v < .1 ? .7 : 1), ang: .2, ...pl }); surf(O, N(20), 1, (u, v) => { const a = (u - .5) * 2.1, p = skull(a, .92, vol + 6); return fig([p[0], p[1] + 5 + v * 7, p[2] - 1]); }, { w: wH, tone: .2, ...pl }); }
    else { const pol = k.top === 'uniform', t = pol ? .5 : .4; turn(pol ? [[2, 66], [70, 68], [101, 58], [100, 48], [80, 26], [79, 0]] : [[2, 58], [50, 57], [86, 42], [92, 26], [80, 6], [79, 0]], { y: 54, tone: t, lz: 1.14 }); if (pol) { turn([[80.5, 0], [80.5, 22]], { y: 54, tone: .16, lz: 1.14 }); const p = fig([0, 84, 92]); surf(O, 8, 1, (u, v) => { const a = u * TAU, r = (u * 8 % 2 < 1 ? 13 : 9) * (1 - v); return add3(p, [sin(a) * r, cos(a) * r * 1.25, v * 5]); }, { wrap: 1, w: wH, tone: 1.15, ...pl }); } surf(O, N(18), 5, (u, v) => { const a = (u - .5) * 2.3, r = lerp(80, pol ? 124 : 118, v * sqrt(max(0, cos(a * .68)))); return fig([sin(a) * r * .98, 56 - 13 * v - 9 * (1 - cos(a)) + 5 * cos(a) * v * 0, cos(a) * r * 1.13 - 6]); }, { w: wH, tone: (p, u, v) => (pol ? .2 : .36) * (v > .85 ? 1.6 : 1), ang: 1.2, ...pl, flip: 1 }); } }
  if (hat === 'scarf' || k.over === 'veil') { const veil = k.over === 'veil', t = veil ? .5 : fem ? { nena: .72, doring: .42 }[f.id] ?? .8 : .5, B2 = veil ? B.over : O, chin = f.id === 'doring';
    const edge = a => { const x = abs(a); return chin || veil ? lerp(veil ? .74 : .56, veil ? -.9 : -1.02, sm(.5, chin ? 1.5 : 1.35, x)) : lerp(.5, -.62, sm(.5, 2.3, x)); };
    surf(B2, N(44), N(15), (u, v) => { const a = (u * 2 - 1) * PI, e = lerp(PI / 2 * .99, edge(a), v), p = skull(a, max(e, -.25), vol + 4 + (veil ? 5 : 2) + crease(a, e, .1)); if (e < -.25) { p[1] -= (-.25 - e) * 88; } const side = veil ? sm(.2, -.8, e) * 14 : 0; return fig([p[0] + sin(a) * side, p[1], p[2] + 1.5 * sin(a * 17) * sm(.3, 1, v)]); }, { wrap: 1, w: p => { const y = sm(h0[1] - 70, h0[1] - 130, p[1]) * .5; return [[I.head, 1 - y], [I.chest, y]]; }, tone: (p, u, v) => t * (v > .95 ? 1.5 : v > .9 ? .5 : 1) * (veil || f.id === 'doring' ? 1 : (floor(u * 26) + floor(v * 12)) % 2 ? 1.1 : .8), ang: .9, uv: (p, u, v) => [u * .6, v * .3], pole: [0, 1, 0] });
    function crease(a, e, m) { return 18 * m * sin(a * 11 + e * 4); }
    if (veil) surf(B2, N(46), N(10), (u, v) => { const a = lerp(1.0, TAU - 1.0, u), y = lerp(-56, -330, v), r = lerp(86, 176, sm(0, .5, v)); return [sin(a) * (r + 5 * sin(a * 12) * v) * hs, h0[1] + y * hs, (cos(a) * lerp(84, 128, sm(0, .6, v)) - lerp(0, 30, v) + (abs(a - PI) > 1.6 ? 14 * v : 0)) * hs + h0[2] - 16]; }, { w: p => { const y = sm(h0[1] - 40, h0[1] - 190, p[1]); return [[I.head, 1 - y], [I.chest, y]]; }, tone: (p, u, v) => t * (v > .93 || u < .02 || u > .98 ? 1.6 : 1), ang: 1.4, uv: (p, u) => [u * .9, p[1] * .001] });
    else { const kn = chin ? fig([0, q.cy - 14, 66]) : fig([0, -34, -104]), s = chin ? 1 : -1, w = chin ? [[I.jaw, .6], [I.head, .4]] : wH; surf(O, 8, 5, (u, v) => { const a = u * TAU, b = (v - .5) * PI; return add3(kn, [cos(b) * sin(a) * 13, sin(b) * 9, cos(b) * cos(a) * 9]); }, { wrap: 1, w, tone: t, ...pl }); for (const x of [1, -1]) { surf(O, 3, 6, (u, v) => add3(kn, [x * (4 + 30 * v) + (u - .5) * 26 * v, -8 - 62 * v, s * (4 + 5 * sin(v * 5 + x) + 6 * sin(u * 5))]), { w, tone: t * .95, ...pl, flip: s < 0 }); if (chin) surf(O, 2, 8, (u, v) => { const a = x * lerp(1.45, .2, v), y = lerp(-52, q.cy - 12, sm(0, 1, v)), r = 82 - 4 * v; return fig([sin(a) * r * lerp(1, .8, v), y + (u - .5) * 26, cos(a) * r * lerp(.9, .82, v) + 4]); }, { w: [[I.jaw, .5], [I.head, .5]], tone: t * 1.05, ...pl, flip: x > 0 }); } } }
  if (k.extra === 'glasses') { const w = wH, z = EYE_Z + 27; for (const x of [1, -1]) { const C = [x * (q.ex + 1), -3, z], rr = 20.5; tube(O, Array.from({ length: 19 }, (_, i) => { const a = i / 18 * TAU; return fig([C[0] + cos(a) * rr, C[1] + sin(a) * rr * .92, C[2] - 3.5 * (cos(a) * x > 0 ? cos(a) * x : 0)]); }), 1.05 * hs, { w, tone: .16, m: 5, seg: lite ? 14 : 24, ...pl }); tube(O, [fig([x * (q.ex + 21), 0, z - 4]), fig([x * 71 * f.w, 1, 40]), fig([x * 74 * f.w, -1, -6])], .95, { w, tone: .16, m: 4, seg: 5, ...pl }); surf(O, 5, 1, (u, v) => fig([C[0] - 9 + u * 7, C[1] + 4 + v * 5 + u * 6, z + 1.2]), { w, tone: .5, glow: .35, uv: () => [0, 0] }); B.over.i.length -= 30; B.glass = 1; } tube(O, [fig([-12, 0, z + .5]), fig([0, 4, z + 3]), fig([12, 0, z + .5])], 1.05, { w, tone: .16, m: 4, seg: 5, ...pl }); }
  if (k.extra === 'earrings') for (const x of k.sex === 'man' ? [k.hand === 'left' ? 1 : -1] : [1, -1]) { const e = B.lobe[x > 0 ? 0 : 1]; tube(P, Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TAU; return add3(e, [x * 1.5, -7 + cos(a) * 7.5, sin(a) * 7.5]); }), 1.25, { w: wH, tone: 1.2, m: 4, seg: 12, glow: .02, ...pl }); }
  if (k.extra === 'eyepatch') { surf(O, 9, 5, (u, v) => { const a = u * TAU; return fig([q.ex + cos(a) * 21 * (1 - v), sin(a) * 18 * (1 - v), EYE_Z + 21 + 5 * v - 3 * abs(cos(a))]); }, { wrap: 1, w: wH, tone: .12, ...pl }); tube(O, [fig([q.ex - 16, 12, EYE_Z + 24]), fig([-20, 38, 88]), fig([-66, 46, 30])], 1.6, { w: wH, tone: .12, m: 4, ...pl }); }
  if (k.extra === 'rosary') { const loop = v => { const a = (v * 2 - 1) * 2.6, low = 1 - abs(v * 2 - 1); return trunk(a * (1 - .82 * sm(.35, 1, low)), lerp(1.92, .78, sm(.12, 1, low)), 14); }, n = lite ? 22 : 46; for (let i = 0; i <= n; i++) { const p = loop(i / n); ball(P, p, i % 6 ? 3.6 : 5, { w: wT(p), tone: .85 }); } const e = add3(trunk(0, .78, 16), [0, -4, 3]); for (let i = 0; i < 3; i++) ball(P, add3(e, [0, -9 * i, 0]), 3.6, { w: wT(e), tone: .85 }); box(P, add3(e, [0, -48, 0]), [6, 42, 4], { w: wT(e), tone: 1.05 }); box(P, add3(e, [0, -41, 0]), [27, 6, 4], { w: wT(e), tone: 1.05 }); }
  if (k.extra === 'tattoo') for (const S of ['R']) for (const t of [.17, .19, .215]) surf(B.skin, N(18), 1, (u, v) => { const cc = K.armC(S, t + v * (t === .19 ? .012 : .004) + .004 * sin(u * TAU * 7)), a = u * TAU, r = K.armR(t) + .9; return [cc[0] - sin(a) * r, cc[1], cc[2] + cos(a) * r]; }, { wrap: 1, w: K.wA(S), tone: .1, uv: () => [.004, .004] });
  if (!B.nude) carried(B, K, U);
}
const ball = (g, p, r, o) => surf(g, 6, 4, (u, v) => { const a = u * TAU, b = (v - .5) * PI, q = Array.isArray(r) ? r : [r, r, r]; return add3(p, [cos(b) * sin(a) * q[0], sin(b) * q[1], cos(b) * cos(a) * q[2]]); }, { wrap: 1, uv: () => [0, 0], ...o });
const egg = (g, p, r, o) => surf(g, o.nu || 14, o.nv || 9, (u, v) => { const a = u * TAU, b = (v - .5) * PI, s = o.f ? o.f(a, b) : 1; return add3(p, [cos(b) * sin(a) * r[0] * s, sin(b) * r[1] * s, cos(b) * cos(a) * r[2] * s]); }, { wrap: 1, uv: () => [0, 0], ...o });

/* ---- the things in their hands ---- */
function carried(B, K) {
  const { d, look: k, id: I, hold: H } = B, { L } = d, { trunk, wT } = K, A = B.at.prop, g = B.prop, R = rnd('p' + B.person.id), W = [[I.prop, 1]], o = { w: W, uv: () => [0, 0] }, at = (x, y, z) => [A[0] + x, A[1] + y, A[2] + z], M = H.M === 'L' ? 1 : -1, q = B.bundle ? 'bundle' : k.prop, lite = B.lite;
  const weave = (t, nu, nv) => (p, u, v) => t * ((floor(u * nu) + floor(v * nv)) % 2 ? 1.15 : .55), lathe = (c, pr, e) => surf(g, lite ? 14 : 26, (pr.length - 1) * 2, (u, v) => { const a = u * TAU, [r, y] = spline(pr.map(p => [p[0], p[1], 0]), v), sq = e.sq || 1; return add3(c, [sin(a) * r, y, cos(a) * r * sq]); }, { ...o, wrap: 1, ...e }), rod = (a, b, r, t, e = {}) => tube(g, [a, b], r, { ...o, tone: t, seg: 1, m: 7, ...e });
  const leafy = (n, fn, len, wd, t) => { for (let i = 0; i < n; i++) { const p = fn(i); blade(g, p, nrm([(R() - .5) * 2, R() * 1.4 - .3, R()]), nrm([R() - .5, R() - .5, .3]), len * (.6 + .6 * R()), wd, { w: W, tone: t * (.7 + .5 * R()), n: nrm([R() - .5, .5, .8]) }); } };
  const basket = (w, h, dz, rim = 1) => { const c = at(0, -74, 34); lathe(c, [[w * .1, 0], [w * .72, 1], [w * .9, h * .4], [w, h]], { sq: dz, tone: weave(.72, 40, 9), ang: 0 }); lathe(c, [[w * .97, h], [w * .84, h * .45], [w * .6, 14]], { sq: dz, tone: .22, flip: 1 }); if (rim) tube(g, Array.from({ length: 21 }, (_, i) => add3(c, [sin(i / 20 * TAU) * w, h, cos(i / 20 * TAU) * w * dz])), 5, { ...o, tone: .8, m: 5, seg: 24 }); return c; };
  if (q === 'sewing basket') { const c = basket(104, 78, .78); for (let i = 0; i < 6; i++) { const p = add3(c, [-62 + i * 25, 72 + 6 * (i % 2), 14 * sin(i * 2)]); lathe(p, [[2, 14], [13, 13], [9, 8], [9, -8], [13, -13]], { tone: [.9, .35, .7, .2, .8, .5][i], ang: 0 }); } egg(g, add3(c, [30, 78, -24]), [44, 20, 30], { ...o, tone: .6 }); }
  if (q === 'fish basket') { const c = basket(138, 96, .74); for (let i = 0; i < 7; i++) { const x = -84 + i * 28, z = 18 * sin(i * 2.4), t = i * .7; surf(g, 7, 9, (u, v) => { const a = u * TAU, r = 19 * sin(Math.pow(v, .7) * PI * .93 + .08) * (v > .88 ? 1.4 : 1); return add3(c, [x + cos(a) * r * .55 + (v - .5) * 34 * sin(t), 62 + 58 * v + 10 * sin(i), z + sin(a) * r * (v > .88 ? .2 : 1)]); }, { ...o, wrap: 1, tone: (p, u, v) => (v < .16 ? .55 : (floor(u * 12) + floor(v * 16)) % 2 ? 1.1 : .7) }); } }
  if (q === 'bread') { const c = basket(116, 60, .8); for (let i = 0; i < 9; i++) egg(g, add3(c, [-70 + (i % 5) * 35, 58 + (i > 4 ? 22 : 0), (i % 2 ? 26 : -22)]), [23, 16, 21], { ...o, nu: 9, nv: 6, tone: (p, u, v) => .95 - .3 * bell(v, .95, .2) }); surf(g, 12, 4, (u, v) => add3(c, [(u - .5) * 236, 56 + 26 * sin(u * PI) - v * 40, 70 + 24 * sin(u * PI) + 4 * sin(u * 30) * v]), { ...o, tone: .92, flip: 1 }); }
  if (q === 'bundle of cloth') { for (let i = 0; i < 4; i++) surf(g, 24, 4, (u, v) => { const a = u * TAU, w = 122 - i * 7, e = .35; return at(sign(sin(a)) * Math.pow(abs(sin(a)), e) * w + 3 * sin(a * 9), -92 + i * 30 + 28 * sin(v * PI / 2) - (v < .1 ? 0 : 0) + 3 * sin(a * 5 + i), 40 + sign(cos(a)) * Math.pow(abs(cos(a)), e) * 76 * (v > .9 ? .2 : 1)); }, { ...o, wrap: 1, tone: [.8, .45, .95, .62][i], ang: 0 }); rod(at(-118, 26, 116), at(118, 26, 116), 0.1, .1); tube(g, [at(0, -96, 118), at(0, 0, 124), at(0, 30, 90)], 3, { ...o, tone: .9, m: 5 }); }
  if (q === 'radio') { box(g, at(0, -22, 50), [226, 146, 96], { ...o, tone: .42, grain: .7, along: 1 }); surf(g, 18, 1, (u, v) => { const a = u * TAU; return at(-46 + sin(a) * 46 * (1 - v), -14 + cos(a) * 46 * (1 - v), 99.5); }, { ...o, wrap: 1, tone: .2 }); for (let i = 0; i < 7; i++) rod(at(-88 + i * 14, -50, 101), at(-88 + i * 14, 22, 101), 1.8, .75, { m: 4 }); surf(g, 14, 1, (u, v) => { const a = u * TAU; return at(58 + sin(a) * 30 * (1 - v), 12 + cos(a) * 30 * (1 - v), 100); }, { ...o, wrap: 1, tone: .95 }); rod(at(58, 12, 101), at(74, 30, 102), 1.4, .1); for (const x of [36, 80]) cap(g, at(x, -58, 106), 11, [0, 0, 1], { ...o, tone: .85 }); }
  if (q === 'razor case') { box(g, at(0, -34, 26), [150, 30, 62], { ...o, tone: .3, along: 1 }); box(g, at(0, -34, 58), [150, 4, 3], { ...o, tone: .8 }); box(g, at(0, -34, 60), [16, 14, 5], { ...o, tone: 1.1 }); }
  if (q === 'prayer book') { box(g, at(0, 26, 20), [96, 128, 28], { ...o, tone: .22, rot: [-.35, 0, 0] }); box(g, at(0, 26, 20), [91, 123, 31], { ...o, tone: .95, rot: [-.35, 0, 0] }); g.i.length -= 0; box(g, at(0, 30, 37), [6, 50, 3], { ...o, tone: 1.1, rot: [-.35, 0, 0] }); box(g, at(0, 38, 34), [28, 6, 3], { ...o, tone: 1.1, rot: [-.35, 0, 0] }); }
  if (q === 'books' || q === 'ledger') { const n = q === 'books' ? 3 : 1, S = H.Q === 'L' ? 1 : -1; for (let i = 0; i < n; i++) { const z = -34 - i * 27, y = 24 - i * 6; box(g, at(S * 8, y, z), n > 1 ? [150, 205 - i * 10, 24] : [178, 250, 26], { ...o, tone: [.34, .6, .26][i], rot: [-.06, 0, S * .1] }); box(g, at(S * 8 + 5, y, z), n > 1 ? [146, 197 - i * 10, 18] : [174, 242, 20], { ...o, tone: .95, rot: [-.06, 0, S * .1] }); } if (n === 1) box(g, at(S * 8, 60, -20), [90, 40, 2], { ...o, tone: .9, rot: [-.06, 0, S * .1] }); }
  if (q === 'candles') { for (let i = 0; i < 7; i++) { const x = (i - 3) * 10, z = 12 * sin(i * 2.1), t = (i - 3) * .05; tube(g, [at(x * .4, -74, 26 + z * .5), at(x + t * 30, 112 + 12 * sin(i * 3), 34 + z)], 6.4, { ...o, tone: 1, seg: 2, m: 7 }); tube(g, [at(x + t * 30, 112 + 12 * sin(i * 3), 34 + z), at(x + t * 30 + 2, 122 + 12 * sin(i * 3), 35 + z)], .9, { ...o, tone: .1, seg: 1, m: 4 }); } surf(g, 14, 2, (u, v) => { const a = u * TAU; return at(sin(a) * 25, -12 + v * 16, 30 + cos(a) * 19); }, { ...o, wrap: 1, tone: .3 }); }
  if (q === 'garlands') for (let j = 0; j < 4; j++) { const n = lite ? 12 : 26; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = (t * 2 - 1) * 1.25, x = sin(a) * (92 + j * 10), y = -30 - (150 + j * 34) * cos(a) ** 2 + 24, z = 34 + j * 9 + 14 * cos(a); for (let m = 0; m < 5; m++) { const b = m / 5 * TAU + i; blade(g, at(x, y, z), nrm([cos(b), sin(b), .8]), nrm([-sin(b), cos(b), 0]), 12, 3.4, { w: W, tone: 1.1, n: [0, 0, 1] }); } } }
  if (q === 'whistle') { const p = trunk(0, 1.1, 18), t = H[H.M].p, e = at(t[0] * .42, t[1] + 82, t[2] + 20); tube(g, [trunk(.9, 1.86, 10), trunk(.3, 1.4, 14), e], 1.6, { ...o, tone: .7, w: z => wT(z), m: 4 }); tube(g, [trunk(-.9, 1.86, 10), trunk(-.3, 1.4, 14), e], 1.6, { ...o, tone: .7, w: z => wT(z), m: 4 }); egg(g, e, [12, 11, 14], { ...o, tone: 1.15, nu: 10, nv: 6 }); box(g, add3(e, [0, 7, 17]), [12, 8, 26], { ...o, tone: 1.15 }); void p; }
  if (H.staff && q !== 'guitar') { const h = H[H.M], u0 = add3(add3(add3(A, h.p), h.fd, 72), h.pd, 26), x = u0[0], y = u0[1], z = u0[2], fl = 14;
    if (q === 'oar') { rod([x, fl + 40, z], [x, y + 560, z], 15, .72, { grain: .6 }); surf(g, 10, 12, (u, v) => { const a = u * TAU, w = lerp(17, 62, sm(0, .45, v)) * (v > .92 ? .75 : 1); return [x + sin(a) * w, y + 540 + v * 420, z + cos(a) * lerp(15, 7, v)]; }, { ...o, wrap: 1, tone: .66, grain: .8 }); }
    if (q === 'shovel') { rod([x, fl + 260, z], [x, y + 330, z], 14, .66, { grain: .7 }); rod([x - 56, y + 336, z], [x + 56, y + 336, z], 13, .66, { grain: .7, ref: [0, 1, 0] }); surf(g, 10, 8, (u, v) => { const b = (u - .5) * 2; return [x + b * 98 * (v > .75 ? sqrt(max(0, 1 - ((v - .75) / .25) ** 2)) : 1), fl + 280 - v * 270, z + 24 * (1 - b * b) * sin(v * 2.4)]; }, { ...o, tone: (p, u, v) => v > .55 ? .32 : .75 }); }
    if (q === 'lamp pole') { rod([x, fl, z], [x, y + 640, z], 10, .55, { grain: .5 }); const c = [x + M * -36, y + 610, z + 10]; tube(g, [[x, y + 640, z], [x - M * 22, y + 668, z + 5], [c[0], y + 640, c[2]]], 3.4, { ...o, tone: .7, m: 5 }); lathe([c[0], c[1] - 92, c[2]], [[34, 0], [36, 8], [30, 14]], { tone: .5 }); lathe([c[0], c[1] - 92, c[2]], [[29, 14], [33, 42], [24, 78]], { tone: .18 }); lathe([c[0], c[1] - 92, c[2]], [[38, 78], [28, 96], [6, 112]], { tone: .5 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; rod([c[0] + sin(a) * 34, c[1] - 80, c[2] + cos(a) * 34], [c[0] + sin(a) * 30, c[1] - 14, c[2] + cos(a) * 30], 2, .8, { m: 4 }); } }
    if (q === 'umbrella') { rod([x, y - 560, z], [x, y - 20, z], 8, .3); surf(g, 24, 10, (u, v) => { const a = u * TAU, r = lerp(9, 40, sm(0, .85, v)) * (1 + .26 * sin(a * 8 + v * 2)); return [x + sin(a) * r, y - 520 + v * 400, z + cos(a) * r]; }, { ...o, wrap: 1, tone: .26, ang: 1.4 }); tube(g, [[x, y - 40, z], [x, y + 60, z], [x, y + 84, z + 14], [x, y + 74, z + 34], [x, y + 52, z + 36]], 10, { ...o, tone: .7, grain: .8, m: 7 }); B.umb = 1; } }
  if (q === 'guitar') { const h = H[H.M], u0 = add3(add3(add3(A, h.p), h.fd, 72), h.pd, 26), e = at(-M * 96, -190, 26), dr = nrm(sub3(u0, e)), up = [0, 0, 1], sd = crossN(dr, up), X2 = (a, b, c) => add3(add3(add3(e, dr, a), sd, b), up, c); const w = t => 96 * (1 + .34 * bell(t, .16, .2) - .26 * bell(t, .56, .16) + .02) * sqrt(max(0, 1 - Math.pow(abs(t * 2 - 1), 5))) * lerp(1.12, .86, t); for (const z of [30, -40]) surf(g, 10, 18, (u, v) => X2(-190 + v * 370, (u * 2 - 1) * w(v), z), { ...o, tone: z > 0 ? .74 : .4, grain: .4, flip: z > 0 }); for (const s of [1, -1]) surf(g, 2, 18, (u, v) => X2(-190 + v * 370, s * w(v), lerp(-40, 30, u)), { ...o, tone: .3, flip: s > 0 }); surf(g, 16, 1, (u, v) => X2(36 + cos(u * TAU) * 36 * (1 - v), sin(u * TAU) * 36 * (1 - v), 31.5), { ...o, wrap: 1, tone: .03 }); tube(g, [X2(100, 0, 36), X2(560, 0, 36)], 17, { ...o, tone: .24, m: 6, seg: 2 }); const q1 = X2(610, 0, 30); tube(g, [X2(555, 0, 34), q1], 24, { ...o, tone: .3, m: 5, seg: 1 }); for (let i = 0; i < 6; i++) rod(X2(-110, -14 + i * 5.6, 40), X2(590, -10 + i * 4, 54), .6, 1.1, { m: 3 }); rod(X2(-112, -34, 36), X2(-112, 34, 36), 5, .2); }
  if (H.bag) { const S = H.M, c = add3(d.at['hand' + S], [-M * 2, -112, 6]), w = [[I['hand' + S], 1]], e = { ...o, w }; if (q === 'toolbox') { box(g, add3(c, [0, -106, 0]), [118, 96, 300], { ...e, tone: .55, grain: .8, along: 1 }); rod(add3(c, [0, 0, -140]), add3(c, [0, 0, 140]), 12, .6, { w, grain: .5, ref: [0, 1, 0] }); for (const z of [-140, 140]) box(g, add3(c, [0, -34, z]), [92, 92, 12], { ...e, tone: .55, grain: .6 }); for (let i = 0; i < 3; i++) rod(add3(c, [-20 + i * 20, -60, -80 + i * 40]), add3(c, [-30 + i * 30, 6, -110 + i * 70]), 7, [.9, .7, 1][i], { w }); } else { surf(g, 26, 7, (u, v) => { const a = u * TAU, e2 = .5; return add3(c, [sign(sin(a)) * Math.pow(abs(sin(a)), e2) * lerp(58, 34, v * v), -186 + 150 * v, sign(cos(a)) * Math.pow(abs(cos(a)), e2) * lerp(142, 124, v)]); }, { ...e, wrap: 1, tone: .24, ang: .3 }); tube(g, [add3(c, [0, -40, -50]), add3(c, [0, 0, -30]), add3(c, [0, 2, 30]), add3(c, [0, -40, 50])], 6, { ...e, tone: .3 }); box(g, add3(c, [M * 59, -116, 0]), [4, 52, 16], { ...e, tone: 1.1 }); box(g, add3(c, [M * 59, -116, 0]), [4, 16, 52], { ...e, tone: 1.1 }); } }
  if (q === 'herb bag') { const S = H.Q === 'L' ? 1 : -1, c = trunk(-S * 1.25, .22, 60), w = wT(trunk(0, .3)); tube(g, [trunk(S * .9, 1.8, 16), trunk(S * .2, 1.25, 20), trunk(-S * .6, .7, 20), add3(c, [0, 70, 20])], 7, { ...o, w: p => wT(p), tone: .5, flat: 1, seg: 12 }); egg(g, c, [54, 88, 100], { ...o, w, tone: .42, f: (a, b) => 1 + .05 * sin(a * 7) }); for (let i = 0; i < 50; i++) blade(g, add3(c, [(R() - .5) * 60, 60, (R() - .5) * 120]), nrm([(R() - .5) * 1.4, 1, (R() - .3)]), nrm([R() - .5, 0, R() - .5]), 40 + 60 * R(), 5 + 4 * R(), { w, tone: .4 + .6 * R(), n: [0, .3, 1] }); }
  if (q === 'fishing net') { const S = H.Q === 'L' ? 1 : -1; for (let i = 0; i < 15; i++) { const f1 = (i - 7) * .055; tube(g, [trunk(S * 2.4 + f1, .7, 22), trunk(S * 2.0 + f1, 1.45, 26 + 8 * (i % 2)), trunk(S * .95 + f1, 1.5, 30 + 7 * (i % 3)), trunk(S * .55 + f1, 1.0, 22 + 6 * (i % 2)), trunk(S * .5 + f1 * 1.4, .36, 20), trunk(S * .46 + f1 * 1.7, -.1 - .1 * R(), 22)], 5, { ...o, w: p => wT(p), tone: [.8, .5, .95][i % 3], m: 5, seg: 20 }); } for (let i = 0; i < 6; i++) { const p = trunk(S * (.25 + .09 * i), -.12, 26); egg(g, p, [8, 11, 8], { ...o, w: wT(p), tone: .7, nu: 7, nv: 5 }); } }
  if (q === 'sack') { const c = add3(trunk(M * 2.3, 1.25, 70), [0, 10, -20]), w = [[I.chest, 1]]; egg(g, c, [122, 190, 120], { ...o, w, nu: 22, nv: 14, tone: .62, f: (a, b) => 1 + .05 * sin(a * 5 + b * 4) + .04 * sin(b * 9), ang: .6 }); const n = add3(A, add3(H[H.M].p, [-M * 10, 60, -10])); tube(g, [add3(c, [-M * 20, 150, 60]), n, add3(n, [0, -40, 34])], v => lerp(56, 22, v), { ...o, w, tone: .6, m: 9 }); }
  if (q === 'doll') { const t = .9, y = 24; egg(g, at(0, y + 74, 30), [27, 30, 24], { ...o, tone: 1 }); for (const x of [1, -1]) { cap(g, at(x * 9, y + 76, 54), 3.4, [0, 0, 1], { ...o, tone: .05 }); tube(g, [at(x * 20, y + 34, 32), at(x * 44, y + 14, 42)], 8, { ...o, tone: t, seg: 2 }); tube(g, [at(x * 14, y - 40, 34), at(x * 17, y - 92, 44)], 9, { ...o, tone: t, seg: 2 }); } surf(g, 16, 6, (u, v) => { const a = u * TAU, r = lerp(46, 14, v) * (1 + .1 * sin(a * 8) * (1 - v)); return at(sin(a) * r, y - 46 + 94 * v, 32 + cos(a) * r * .7); }, { ...o, wrap: 1, tone: .5 }); for (let i = 0; i < 40; i++) { const a = R() * TAU; blade(g, at(sin(a) * 22, y + 94, 28 + cos(a) * 18), nrm([sin(a), -.6, cos(a) - .4]), [1, 0, 0], 42, 1.8, { w: W, tone: .2 }); } }
  if (q === 'hen') hen(B, at(0, -8, 30), 1, W);
  if (q === 'bundle') bundle(B, at, W);
}
function hen(B, c, S, W) { const g = B.prop, R = rnd('hen'), o = { w: W, uv: () => [0, 0] }; egg(g, c, [112, 72, 80], { ...o, nu: 18, nv: 10, tone: .55 }); const hd = add3(c, [-112, 98, 32]); tube(g, [add3(c, [-62, 24, 20]), add3(c, [-98, 60, 32]), hd], v => lerp(50, 23, v), { ...o, tone: .7 }); egg(g, hd, [27, 25, 21], { ...o, tone: .8 }); surf(g, 5, 3, (u, v) => { const a = u * TAU; return add3(hd, [-24 - 24 * v, -2 - 5 * v + sin(a) * 7 * (1 - v), 4 + cos(a) * 6 * (1 - v)]); }, { ...o, wrap: 1, tone: 1 }); for (let i = 0; i < 4; i++) egg(g, add3(hd, [-14 + i * 10, 27 + 5 * sin(i), 0]), [7, 10, 4], { ...o, tone: .6, red: .5, nu: 6, nv: 5 }); cap(g, add3(hd, [-10, 4, 21]), 5.5, [0, 0, 1], { ...o, tone: 1.2 }); cap(g, add3(hd, [-10, 4, 21.6]), 3, [0, 0, 1], { ...o, tone: 0 }); const n = B.lite ? 160 : 420; for (let i = 0; i < n; i++) { const a = R() * TAU, b = (R() - .5) * 2.6, p = add3(c, [cos(b) * sin(a) * 114, sin(b) * 73, cos(b) * cos(a) * 82]); if (p[2] < c[2] - 30) continue; blade(g, p, nrm([1, -.35 + R() * .5, .25]), [0, 1, 0], 22 + 12 * R(), 6, { w: W, tone: .35 + .75 * R(), n: nrm([cos(b) * sin(a), sin(b), cos(b) * cos(a)]) }); } for (let i = 0; i < 9; i++) blade(g, add3(c, [96, 26, 0]), nrm([.9, .35 + i * .1, .1 * (i - 4)]), [0, .6, .6], 90, 9, { w: W, tone: .3 + .08 * i, n: [0, .3, 1] }); }
// something wrapped in a blanket, in the crook of an arm
function bundle(B, at, W) {
  const g = B.prop, R = rnd('bn' + B.bundle), o = { w: W, uv: () => [0, 0] }, kind = B.bundle, ax = nrm([-.86, .42, .28]), up = nrm(cross3(cross3(ax, [0, .3, 1]), ax)), sd = cross3(ax, up), c = at(8, -26, 34), pt = (l, a, r, w = 1) => add3(add3(add3(c, ax, l), up, cos(a) * r), sd, sin(a) * r * w); B.bun = { c, ax, up, sd, pt };
  const rad = l => 88 * sqrt(max(0, 1 - Math.pow(abs((l + 10) / 212), 2.6))) + 4;
  // the blanket with folds wound round it, open near the head
  surf(g, B.lite ? 20 : 40, B.lite ? 14 : 28, (u, v) => { const a = u * TAU, l = lerp(-212, 178, v), op = bell(l, 104, 58) * bell(min(a, TAU - a), 0, .72), wind = sin(l * .045 + a * 1.05) , r = rad(l) + 5 * wind + 3 * sin(l * .11 - a * 2) - 58 * op; return pt(l, a, max(5, r)); }, { ...o, wrap: 1, tone: (p, u, v) => { const l = lerp(-212, 178, v), a = u * TAU, op = bell(l, 104, 50) * bell(min(a, TAU - a), 0, .6); return .72 * (1 - .93 * sm(.18, .75, op)) * (.8 + .3 * sin(l * .045 + a * 1.05)); }, ang: 1.1 });
  // rolled edge of the opening, and a strip that ties it
  tube(g, Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return pt(104 + cos(a) * 62, sin(a) * .74, rad(104) + 3 + 5 * sin(a * 3)); }), 8.5, { ...o, tone: .85, m: 6, seg: 28 });
  tube(g, Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU; return pt(-34 + 12 * sin(a), a, rad(-34) + 5); }), 5, { ...o, tone: .5, m: 5, seg: 22 });
  if (kind === 'hen') { hen(B, c, 1, W); }
  if (kind === 'piglet') { const h = pt(112, 0, 52); egg(g, h, [40, 36, 38], { ...o, tone: .85 }); const n = add3(h, nrm([-.35, .1, .9]), 34), dr = nrm([-.35, .1, .9]); tube(g, [add3(h, dr, 16), add3(h, dr, 50)], v => 19 - 2 * v, { ...o, tone: .9, m: 10 }); cap(g, add3(h, dr, 51), 17, dr, { ...o, tone: .8 }); for (const x of [6, -6]) cap(g, add3(add3(h, dr, 52.5), [x, 1, 0]), 3.6, dr, { ...o, tone: 0 }); for (const x of [1, -1]) { surf(g, 4, 4, (u, v) => add3(h, [x * (24 + 16 * v) + (u - .5) * 26 * (1 - v), 26 + 22 * v, 6 + 10 * v]), { ...o, tone: .7 }); cap(g, add3(h, [x * 17 - 8, 12, 33]), 3.4, [0, 0, 1], { ...o, tone: .02 }); } void n; }
  if (kind === 'foundling') { const h = pt(106, 0, 40); B.bun.h = h; // a face kept in the dark: only its marks are drawn by People.sign
    egg(g, h, [34, 30, 26], { ...o, tone: .1 }); }
  void R;
}

/* ================= 5. bones and assembly ================= */
const BONES = [['root'], ['hips', 'root'], ['spine', 'hips'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck'], ['jaw', 'head'], ['browM', 'head']];
for (const s of ['L', 'R']) BONES.push(['eye' + s, 'head'], ['lidU' + s, 'head'], ['lidD' + s, 'head'], ['brow' + s, 'head'], ['lip' + s, 'head'], ['clav' + s, 'chest'], ['arm' + s, 'clav' + s], ['fore' + s, 'arm' + s], ['hand' + s, 'fore' + s], ['fing' + s, 'hand' + s], ['thigh' + s, 'hips'], ['shin' + s, 'thigh' + s], ['foot' + s, 'shin' + s]);
BONES.push(['prop', 'chest'], ['hem', 'hips'], ['extra', 'head']);
const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

function build(person, o = {}) {
  const look = { ...(person.look || {}), ...(o.look || {}) }; if (o.prop !== undefined && o.prop !== null) look.prop = o.prop; const pp = { ...person, look };
  const f = { ...FACE, ...faceOf(pp), ...(o.face || {}), id: person.id }, d = bodyOf(pp, f), sg = new Set(o.signs || []);
  const B = { id: BI, hs: d.hs, d, f, at: d.at, hair: Bag(), eyes: Bag(), teeth: Bag(), skin: Bag(), cloth: Bag(), over: Bag(), prop: Bag(), look, person: pp, lite: !!o.lite, bundle: o.bundle || null, hands: {} };
  B.nail = B.skin; B.hold = holdOf(look, B.bundle); B.over2 = look.over === 'raincoat' || look.over === 'jacket';
  if (sg.has('lip')) f.smooth = 1; if (sg.has('ears')) B.longEar = 1; if (sg.has('pale')) { B.pale = 1; B.nailT = .4; } if (sg.has('earth')) { B.dirt = 1; B.nailT = .12; }
  buildHead(B, f, B.lite); ears(B, B.lite); hair(B, B.lite); figure(B); return B;
}
const bagGeo = g => { const G = new T.BufferGeometry(), F = (a, n) => new T.Float32BufferAttribute(a, n); G.setAttribute('position', F(g.p.map(v => v * .001), 3)); G.setAttribute('normal', F(g.n, 3)); G.setAttribute('uv', F(g.uv, 2)); G.setAttribute('hat', F(g.hat, 3)); G.setAttribute('ink', F(g.ink, 4)); G.setAttribute('sway', F(new Float32Array(g.p.length / 3), 1)); G.setAttribute('h0', F(g.h0, 4)); G.setAttribute('h1', F(g.h1, 4)); G.setAttribute('skinIndex', new T.Uint16BufferAttribute(g.si, 4)); G.setAttribute('skinWeight', F(g.sw, 4)); G.setIndex(g.p.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(g.i), 1) : new T.Uint16BufferAttribute(g.i, 1)); return G; };

const _v = new T.Vector3(), _w = new T.Vector3(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3(), _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Quaternion(), _r = new T.Quaternion();
const PARTS = ['skin', 'eyes', 'hair', 'cloth', 'over', 'prop'];
const EYE_AT = s => [s * 31.5, 0, EYE_Z];
function make(person, o = {}) {
  person = typeof person === 'string' ? window.Town.PEOPLE.find(p => p.id === person) : person;
  const B = build(person, o), G = new T.Group(), bones = {}, list = [], h = B.at.head, hs = B.hs, q = B.head.q, hp = p => add3(h, p.map(v => v * hs)), at = { ...B.at, root: [0, 0, 0], jaw: hp([0, -16, 2]), browM: hp([0, 18, 82]), extra: h };
  for (const [n, x] of [['L', 1], ['R', -1]]) Object.assign(at, { ['eye' + n]: hp([x * q.ex, 0, EYE_Z]), ['lidU' + n]: hp([x * q.ex, 0, EYE_Z]), ['lidD' + n]: hp([x * q.ex, 0, EYE_Z]), ['brow' + n]: hp([x * 32, 20, 78]), ['lip' + n]: hp([x * q.mw, q.my, 78]) }); at.head = add3(h, [0, -78 * hs, -20]); at.neck = B.at.neck;
  for (const [n, p] of BONES) { const b = new T.Bone(); b.name = n; const a = at[n], z = p ? at[p] : [0, 0, 0]; b.position.set(...sub3(a, z).map(v => v * .001)); b.userData.p0 = b.position.clone(); (p ? bones[p] : G).add(b); bones[n] = b; list.push(b); }
  G.updateMatrixWorld(true); const sk = new T.Skeleton(list), f = B.f;
  const add = (to, g) => { const n = to.p.length / 3; for (const k of ['p', 'n', 'uv', 'hat', 'ink', 'si', 'sw', 'h0', 'h1']) { const a = to[k], b = g[k]; for (let i = 0; i < b.length; i++) a.push(b[i]); } for (let i = 0; i < g.i.length; i++) to.i.push(g.i[i] + n); }; add(B.over, B.teeth);
  B.head.scalp = B.scalp; const cv = drawFace(B.head, B.look, o.lite ? .5 : 1), tex = new T.CanvasTexture(cv); tex.anisotropy = 8; const M = materials(f, tex); M.E.uMilk.value = f.milk || 0;
  const pat = { checked: [2, 26, .5, 1], striped: [1, 34, .45, 1], flowered: [4, 15, .34, 1], lace: [5, 46, .5, .8] }[B.look.cloth] || [0, 0, 0, 0]; M.cloth0 = M.cloth({ pat }); M.over = M.cloth({}); M.prop = M.cloth({ gloss: .12 });
  const mats = { skin: M.skin, eyes: M.eyes, hair: M.hair, cloth: M.cloth0, over: M.over, prop: M.prop }, meshes = {}; let tris = 0;
  for (const k of PARTS) { const g = B[k]; if (!g.i.length) continue; const m = new T.SkinnedMesh(bagGeo(g), mats[k]); m.name = k; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.bind(sk, new T.Matrix4()); G.add(m); meshes[k] = m; tris += g.i.length / 3; }
  const D = G.userData = { person, bones, bind: at, skeleton: sk, meshes, mats: M, B: null, hold: B.hold, look: B.look, f, L: B.d.L, H: B.d.H * .001, hs, stoop: B.d.stoop, old: B.d.old, tris, face: cv, tex, lite: !!o.lite, bundle: B.bundle, signs: {}, opts: o, kit: B, R: rnd('m' + person.id), S: null };
  pose(G, { t: 0, act: 'stand' }, 0); if (o.signs) for (const s of o.signs) mark(G, s, o.strength?.[s] ?? 1); return G;
}

/* ================= 6. acting ================= */
// two bones reach for a place; everything in the space of the chest, metres
function reach(D, S, tgt, fd, pd, out) {
  const b = D.bones, x = S === 'L' ? 1 : -1, A = _v.copy(b['clav' + S].position).add(b['arm' + S].position), l1 = b['fore' + S].position.length(), l2 = b['hand' + S].position.length(), d = _w.copy(tgt).sub(A); let n = d.length(); const mx = (l1 + l2) * .995; if (n > mx) { d.multiplyScalar(mx / n); n = mx; } n = max(n, abs(l1 - l2) + .01);
  const u = d.clone().normalize(), pole = new T.Vector3(x * (out ?? .55), -1, -.55), side = pole.sub(u.clone().multiplyScalar(pole.dot(u))).normalize(), ca = cl((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), -1, 1), sa = sqrt(1 - ca * ca), d1 = u.clone().multiplyScalar(ca).addScaledVector(side, sa), el = d1.clone().multiplyScalar(l1), d2 = d.clone().sub(el).normalize();
  _x.crossVectors(d1, d2).negate(); if (_x.lengthSq() < 1e-5) _x.set(1, 0, 0); _x.normalize(); _y.copy(d1).negate(); _z.crossVectors(_x, _y); const q1 = new T.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); _y.copy(d2).negate(); _z.crossVectors(_x, _y); const q2 = new T.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  _y.copy(fd).normalize().negate(); _x.copy(pd).multiplyScalar(-x); _x.addScaledVector(_y, -_x.dot(_y)).normalize(); _z.crossVectors(_x, _y); const qh = new T.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  _r.copy(q2).invert().multiply(qh); let tw = 2 * atan2(_r.y, _r.w); if (tw > PI) tw -= TAU; if (tw < -PI) tw += TAU; q2.multiply(_p.setFromAxisAngle(_y.set(0, 1, 0), tw * .55));
  b['arm' + S].quaternion.copy(q1); b['fore' + S].quaternion.copy(q1).invert().multiply(q2); b['hand' + S].quaternion.copy(q2).invert().multiply(qh);
}
const MOOD = { // browIn, browOut (mm up), knit, lid open, lower lid, corners up, jaw, head pitch, stare
  calm: [0, 0, 0, 1, 0, 0, 0, 0], afraid: [5, 2.2, 2, 1.3, .1, -1.6, .03, -.02], sad: [4.6, -1.5, 1.4, .78, .1, -2.4, 0, .07], angry: [-4.2, -.6, 3.4, .82, .32, -1.4, 0, .05], sick: [2.4, -1.6, 1, .6, .3, -1.6, .03, .1], proud: [.6, 1.6, 0, .74, .05, .4, 0, -.09], smile: [.6, .8, 0, .84, .3, 3.2, 0, 0], pain: [3, -3, 4, .3, .7, -1, .1, .05], shock: [6, 5.5, 0, 1.5, 0, -.6, .12, -.05], blank: [0, 0, 0, 1.08, 0, 0, 0, 0]
};
const damp = (a, b, r, dt) => dt ? a + (b - a) * (1 - exp(-r * dt)) : b;
function pose(G, s = {}, dt = .016) {
  const D = G.userData, b = D.bones, act = s.act || 'stand', t = s.t || 0, k = cl(s.k ?? 1), R = D.R; let S = D.S; if (!S) S = D.S = { ph: R() * 9, blinkAt: 1 + R() * 3, blink: 0, sac: [0, 0], sacAt: 1, m: MOOD.calm.slice(), talk: 0, jaw: 0, yaw: 0, pit: 0, roll: 0, lean: 0, turn: 0, twist: 0, shr: 0, sit: 0, hand: {}, t: 0 };
  const first = !dt; S.t += dt; const T0 = t || S.t, ph = S.ph, old = D.old, talk = act === 'talk' || act === 'plead' || s.talk ? 1 : 0;
  for (const n in b) { b[n].quaternion.set(0, 0, 0, 1); b[n].position.copy(b[n].userData.p0); b[n].scale.set(1, 1, 1); }
  const rot = (n, x, y, z) => b[n].rotation.set(x, y, z), mv = (n, x, y, z) => { const p = b[n].position; p.x += x * .001; p.y += y * .001; p.z += z * .001; };
  const mood = { flinch: 'shock', burn: 'pain', hurt: 'pain', plead: s.mood && s.mood !== 'calm' ? s.mood : 'sad', cold: s.mood || 'sick', cover: 'pain', freeze: 'shock', hiss: 'angry' }[act] || s.mood || 'calm', MT = MOOD[mood] || MOOD.calm, fast = act === 'flinch' || act === 'burn' || act === 'freeze' ? 18 : 5;
  for (let i = 0; i < 8; i++) S.m[i] = damp(S.m[i], lerp(MOOD.calm[i], MT[i], act === 'flinch' || act === 'burn' ? min(1, k * 1.5) : 1), fast, dt);
  // where they look, small jumps of the eyes, blinking
  if (S.t > S.sacAt) { S.sacAt = S.t + .5 + R() * 2.6; S.sac = [(R() - .5) * .16, (R() - .5) * .08]; if (mood === 'afraid' && R() < .5) S.sac[0] = (R() - .5) * .9; }
  let [lx, ly] = s.look || [0, 0]; const sleep = act === 'sleep'; if (act === 'freeze' || s.stare) S.sac = [0, 0];
  const hold = act === 'flinch' || act === 'burn' ? sin(min(1, k) * PI) ** .6 : 0, sw = sin(T0 * .55 + ph), sw2 = sin(T0 * .83 + ph * 2), br = sin(T0 * (1.45 + .25 * sin(ph)) + ph), breathe = act === 'freeze' || s.still ? 0 : 1;
  S.breath = br; S.yaw = damp(S.yaw, cl(lx, -1.4, 1.4) * .5 + (act === 'flinch' ? .55 * hold * (ph % 2 > 1 ? 1 : -1) : 0), 4, dt); S.pit = damp(S.pit, -cl(ly, -1, 1) * .32 + S.m[7] + (act === 'flinch' ? .16 * hold : 0) + (act === 'cold' ? .14 : 0) + (act === 'hurt' ? .22 : 0) + (act === 'leave' ? .2 : 0), 5, dt);
  if (s.blink !== undefined && s.blink !== null && s.blink !== true && s.blink !== false) S.blink = +s.blink; else { if (s.blink === true) S.blinkAt = 0; if (S.t > S.blinkAt && s.blink !== false && act !== 'freeze' && !s.still) { S.bl = 0; S.blinkAt = S.t + (R() < .16 ? .28 : 1.8 + R() * 4.2); } if (S.bl !== undefined) { S.bl += dt / .19; S.blink = S.bl < 1 ? sin(S.bl * PI) ** .7 : 0; if (S.bl >= 1) S.bl = undefined; } }
  const shut = sleep ? 1 : max(S.blink, act === 'burn' ? hold * .9 : 0, act === 'flinch' ? hold * .55 : 0);
  // talking: jaw and lips follow a murmur made of syllables, with rests
  let voice = s.mouth ?? null; if (voice === null && talk && window.Sound && window.Sound.mouth) { const v = window.Sound.mouth(); if (v > .001) S.heard = S.t; if (S.heard !== undefined && S.t - S.heard < 1.2) voice = v; } // the real voice moves the lips when it can be heard
  const syl = abs(sin(T0 * 8.7 + ph)) * .6 + abs(sin(T0 * 13.1 + ph * 3)) * .4, rest = sm(-.35, .1, sin(T0 * 1.9 + ph) + .55 * sin(T0 * 3.7)); S.talk = damp(S.talk, talk && s.k !== 0 ? voice ?? syl * rest * (s.loud ?? 1) : 0, voice === null ? 22 : 40, dt);
  const jaw = S.m[6] + S.talk * .13 + (act === 'burn' ? .2 * hold : 0) + (act === 'hiss' ? .1 * k : 0) + (sleep ? .05 : 0) + (s.jaw || 0); rot('jaw', jaw, 0, 0); mv('jaw', 0, 0, -jaw * 14);
  const wide = sin(T0 * 5.3 + ph) * S.talk, hiss = act === 'hiss' ? k : 0; for (const [n, x] of [['L', 1], ['R', -1]]) { mv('lip' + n, x * (wide * 2.4 - S.talk * 1.2 + max(0, S.m[5]) * .7 + hiss * 4), S.m[5] * (1 + .25 * x * sin(ph)) + hiss * 3.5 + jaw * 6, -max(0, S.m[5]) * .8); mv('brow' + n, 0, lerp(S.m[0], S.m[1], .72) + .7 * S.talk * sin(T0 * 1.3 + ph), 0); rot('brow' + n, 0, 0, x * (S.m[1] - S.m[0]) * .028); const op = S.m[3], gx = (lx * .28 + S.sac[0]) , gy = (-ly * .22 + S.sac[1] + S.pit * -.35), U = lerp((1 - op) * .2 + max(-.1, gy * .55), .5, shut), Lw = lerp(-S.m[4] * .16 + gy * .2, -.05, shut); rot('lidU' + n, U, 0, 0); rot('lidD' + n, Lw, 0, 0); rot('eye' + n, sleep ? .3 : gy, sleep ? 0 : gx - x * .025, 0); } mv('browM', 0, S.m[0], -S.m[2] * .3); b.browM.scale.x = 1 - S.m[2] * .03;
  // trunk
  const sit = act === 'sit' || s.sit ? 1 : 0; S.sit = damp(S.sit, sit, 4, dt); S.lean = damp(S.lean, { plead: .1, flinch: -.17 * hold, burn: -.14 * hold, hurt: .26, cold: .12, leave: .1, cover: .2, freeze: -.05, hiss: .06 }[act] || 0, act === 'flinch' || act === 'burn' ? 24 : 4, dt); S.shr = damp(S.shr, { cold: 1, plead: .35, flinch: hold, burn: hold, hurt: .5, cover: 1, freeze: .4 }[act] || (mood === 'afraid' ? .45 : 0), 7, dt);
  const shiver = act === 'cold' ? .006 * sin(T0 * 47) * (.6 + .4 * sin(T0 * 2.3)) : mood === 'afraid' ? .0016 * sin(T0 * 41) : act === 'burn' ? .008 * hold * sin(T0 * 60) : 0, st = D.stoop, sit2 = S.sit;
  mv('hips', sw * 9 * (1 - sit2) , -sit2 * (D.L.hips - 470) - 2 * abs(sw), 0); rot('hips', 0, sw * .02, sw * .012); rot('spine', S.lean * .45 + st * .5 + .008 * br * breathe, S.twist * .3, -sw * .014 + shiver); rot('chest', S.lean * .4 + st * .55 - .01 * br * breathe, S.twist * .4 + sw2 * .012, -sw * .008 + shiver); const bs = 1 + .006 * br * breathe; b.chest.scale.set(1, 1, 1); mv('chest', 0, br * 1.2 * breathe, 0); void bs;
  rot('neck', S.lean * -.3 - st * .35 + S.pit * .35, S.yaw * .4, -S.yaw * .05 + shiver * 1.4); rot('head', -S.lean * .35 - st * .6 + S.pit * .65 + S.talk * .02 * sin(T0 * 2.1) + .006 * br * breathe, S.yaw * .6 + sw2 * .014, S.roll + .03 * sin(ph * 3) + .012 * sw + S.talk * .02 * sin(T0 * 1.7) - shiver);
  for (const [n, x] of [['L', 1], ['R', -1]]) mv('clav' + n, -x * 4 * S.shr, 22 * S.shr + 2.5 * br * breathe, 6 * S.shr);
  // legs
  for (const [n, x] of [['L', 1], ['R', -1]]) { const w = (1 - sit2); rot('thigh' + n, -sit2 * 1.5, x * (.05 + sit2 * .05), x * .03 * w - sw * .014 * w); rot('shin' + n, sit2 * 1.5, 0, sw * .003); rot('foot' + n, 0, x * .06, 0); }
  // arms: hands go to the thing they hold, or to what the moment asks
  const P0 = b.prop.position, HO = D.hold; if (HO.staff || HO.bag) mv('prop', 0, 0, 0); else mv('prop', sw2 * 2, br * 2 * breathe + S.talk * 3 + (act === 'plead' ? 22 : 0), -14 * S.shr);
  for (const n of ['L', 'R']) {
    const x = n === 'L' ? 1 : -1, h = HO[n]; let e = h ? { p: h.p, fd: h.fd, pd: h.pd } : null, free = !h; let hang = !h;
    const say = (p, fd, pd) => { e = { p, fd, pd }; hang = false; }, M = n === HO.M, open = free || (!D.bundle && ['clasp', 'none', undefined].includes(D.look.prop === 'none' ? 'none' : undefined));
    const can = free || D.look.prop === 'none' && !D.bundle; void open;
    if (act === 'plead' && can) say([x * 26, 40 + 5 * sin(T0 * 2.2), 20], [-x * .1, .93, .3], [-x * .98, .1, -.1]);
    if (act === 'talk' && can && !M) say([x * (150 + 20 * sin(T0 * 1.7 + ph)), -70 + 42 * S.talk + 20 * sin(T0 * 1.1), 40], [-x * .3, .35, .85], [-x * .6, .7, -.1]);
    if ((act === 'cold') && can) say([-x * 105, -30 + 20 * (x > 0 ? 1 : 0), -90 + 20 * (x > 0 ? 1 : 0)], [-x * .9, .1, -.4], [-x * .3, 0, -.95]);
    if ((act === 'flinch' || act === 'burn') && (free || (n === HO.Q && !D.bundle && !HO.staff))) { const u = hold; e = e || { p: [x * 200, -380, -120], fd: [0, -1, .1], pd: [-x, 0, 0] }; e = { p: mix3(e.p, act === 'burn' ? [x * 30, 175, 10] : [x * 120, 205, 90], u), fd: mix3(e.fd, act === 'burn' ? [-x * .55, .8, -.2] : [-x * .35, .93, .05], u), pd: mix3(e.pd, act === 'burn' ? [-x * .2, -.1, -.95] : [-x * .15, .05, .98], u) }; hang = false; }
    if (act === 'cover' && !D.bundle) say([x * 128, 268, -140], [-x * .2, .72, -.6], [-x * .98, .05, -.1]);
    if (act === 'hurt' && (free || n === HO.Q)) say([x * 74, -190, -60], [-x * .85, -.3, .35], [-x * .2, .1, -.97]);
    if (sleep) say([x * 40, -90 + 10 * x, -66], [-x * .95, -.1, .1], [0, -.1, -1]); if (act === 'sit' && can) { say([x * 96, -330, 130], [-x * .2, -.25, .95], [0, -.97, -.2]); }
    if (hang) { const sl = HO.bag && M ? 1 : 0; e = { p: null }; const tg = S.hand[n]; const tx = [x * (sl ? 248 : 232) , -470 + 8 * sw * x, sl ? -170 : -140], fdH = [-x * .06, -1, sl ? .04 : .22], pdH = [-x * .92, 0, -.35]; e = { p: tx, fd: fdH, pd: pdH }; void tg; }
    // eased targets, so that nothing snaps
    const c = S.hand[n] || (S.hand[n] = { p: e.p.slice(), fd: e.fd.slice(), pd: e.pd.slice() }), r = act === 'flinch' || act === 'burn' ? 30 : 7; for (const q of ['p', 'fd', 'pd']) for (let i = 0; i < 3; i++) c[q][i] = first ? e[q][i] : damp(c[q][i], e[q][i], r, dt);
    const hy = hang ? 0 : 1; reach(D, n, new T.Vector3(P0.x + c.p[0] * .001, P0.y + c.p[1] * .001 + (hy && HO.staff ? 0 : 0), P0.z + c.p[2] * .001), new T.Vector3(...c.fd), new T.Vector3(...c.pd), hang ? .25 : .7); void hy;
    const cu = (act === 'burn' || act === 'cold') ? .5 : 0, idle = .05 * sin(T0 * .9 + x * 2 + ph); b['fing' + n].rotation.set(0, 0, -x * ((h && !can ? 0 : cu + idle)));
  }
  // whole figure
  const root = b.root; if (act === 'leave') { root.rotation.y = PI * sm(0, .35, k) * (ph % 2 > 1 ? 1 : -1); root.position.z = -1.6 * sm(.3, 1, k); root.position.y = .012 * abs(sin(k * 22)); for (const [n, x] of [['L', 1], ['R', -1]]) { const a = sin(k * 22 + (x > 0 ? 0 : PI)) * .28 * sm(.25, .4, k); b['thigh' + n].rotation.x += -a; b['shin' + n].rotation.x += max(0, a) * .9; } }
  if (sleep) { root.rotation.x = -PI / 2; root.position.set(0, .1, D.H * .5); b.hips.rotation.set(0, 0, 0); }
  if (act === 'flinch') root.position.z = -.09 * hold; if (act === 'burn') root.position.z = -.06 * hold;
  const M = D.mats; if (act === 'burn') { const h2 = D.burnAt || [0, D.bind.eyeL[1] * .001 - .05, .09]; M.burn.value.set(h2[0], h2[1], h2[2], max(M.burn.value.w, k * .75)); }
  if (act === 'reveal') reveal(G, s.creature || D.opts.creature, k, { t: T0, dt });
  for (const id in D.signs) { const g = D.signs[id]; if (g.tick) g.tick(T0, dt, S, act); } return G;
}
function mark(G, id, amount = 1) { G.userData.signs[id] = G.userData.signs[id] || { amount }; }
function reveal() {}
window.People = { make, pose, sign: mark, reveal, build };
})();
