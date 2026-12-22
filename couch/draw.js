// Bayanihan o Kanya-kanya: drawing. Everything is laid out on a 900 x 520 stage. Author: Karl Bien Madrid
(function () {
'use strict';
const TAU = Math.PI * 2, C = { a: '#1749c9', b: '#e0214a', a2: '#0e2f8a', b2: '#961031', sun: '#ffc61a', ink: '#1b1430', cream: '#fff4d2', skin: '#a9693f', skin2: '#84502e' };
const COL = [C.a, C.b], COL2 = [C.a2, C.b2];
let g;
const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const rect = (c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const circ = (c, x, y, r, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fill(); };
const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const text = (t, x, y, s, c, al = 'center') => { g.font = `${s}px Bungee, "Arial Black", sans-serif`; g.textAlign = al; g.fillStyle = c; g.fillText(t, x, y); };
const at = (x, y, f, s = 1, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, Math.abs(s)); f(); g.restore(); };

// One of the two players. pose: up (arms raised 0..1), step, sad, mouth, reach
function kid(p, x, y, s = 1, o = {}) {
  at(x, y, () => {
    const st = Math.sin(o.step || 0) * 14, up = o.up || 0;
    circ('#0003', 0, 2, 36, 7);
    line(C.skin2, 13, -10, -46, -12 - st, -6); line(C.skin2, 13, 10, -46, 12 + st, -6);
    line(COL2[p], 15, -10, -50, -11 - st * .5, -32); line(COL2[p], 15, 10, -50, 11 + st * .5, -32);
    rect(C.ink, -24 - st, -7, 22, 8, 4); rect(C.ink, 4 + st, -7, 22, 8, 4);
    const ay = -92 + (1 - up) * 40, ax = 34 - up * 8;
    line(C.skin2, 11, -20, -88, -ax, ay - up * 46);
    rect(COL[p], -24, -100, 48, 56, 12); g.save(); g.beginPath(); g.roundRect(-24, -100, 48, 56, 12); g.clip(); rect(COL2[p], 8, -100, 20, 60); rect(C.cream, -24, -76, 48, 9); g.restore();
    line(C.skin, 11, 20, -88, ax, ay - up * 46);
    circ(C.skin, 0, -126, 27, 28); g.save(); g.beginPath(); g.ellipse(0, -126, 27, 28, 0, 0, TAU); g.clip(); rect('#84502e66', 12, -160, 20, 70); g.restore();
    g.fillStyle = C.ink; g.beginPath(); if (p) { g.ellipse(0, -136, 29, 24, 0, Math.PI, TAU); g.quadraticCurveTo(10, -148, -29, -134); g.fill(); circ(C.ink, -30, -138, 11); circ(C.ink, 30, -138, 11); circ(C.sun, -23, -146, 5); circ(C.sun, 23, -146, 5); } else { g.moveTo(-29, -124); g.quadraticCurveTo(-34, -164, 2, -160); g.quadraticCurveTo(34, -162, 29, -124); g.quadraticCurveTo(18, -142, 0, -138); g.quadraticCurveTo(-20, -144, -29, -124); g.fill(); }
    if (o.sad) { line(C.ink, 3, -14, -126, -6, -122); line(C.ink, 3, 14, -126, 6, -122); g.strokeStyle = C.ink; g.beginPath(); g.arc(0, -106, 7, Math.PI, TAU); g.stroke(); }
    else { circ(C.ink, -9, -124, 3.4); circ(C.ink, 9, -124, 3.4); if (o.mouth) circ('#5a1020', 0, -110, 7, 4 + 5 * o.mouth); else { g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(0, -115, 8, .2, Math.PI - .2); g.stroke(); } }
  }, s);
}
function flags(y) { for (let r = 0; r < 2; r++) for (let i = 0; i < 15; i++) { const x = i * 64 - 10 + r * 30, d = Math.sin(i / 14 * Math.PI) * 34; poly([C.a, C.b, C.cream, '#0d9a6c'][(i + r) % 4], x, y + r * 34 + d, x + 38, y + r * 34 + d + 2, x + 19, y + r * 34 + d + 40); } }
function parol(x, y, s, t) { at(x, y, () => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2, q = TAU / 10; poly(i % 2 ? C.b : '#ff6a3d', 0, 0, Math.cos(a - q) * 20, Math.sin(a - q) * 20, Math.cos(a) * 52, Math.sin(a) * 52, Math.cos(a + q) * 20, Math.sin(a + q) * 20); } circ(Math.sin(t * 3) > 0 ? C.sun : C.cream, 0, 0, 13); line(C.cream, 4, -20, 44, -26, 80); line(C.cream, 4, 20, 44, 26, 80); }, s); }
function sun(c1, c2) { rect(c1, 0, 0, 900, 520); for (let i = 0; i < 14; i++) { const a = i * TAU / 14; poly(c2, 450, 300, 450 + Math.cos(a) * 900, 300 + Math.sin(a) * 900, 450 + Math.cos(a + .22) * 900, 300 + Math.sin(a + .22) * 900); } }
function lumpiaRoll(x, y, r) { at(x, y, () => { rect('#b8691c', -34, -9, 68, 20, 10); rect('#e39a35', -34, -11, 68, 17, 9); line('#f6c36b', 3, -24, -6, 12, -6); }, 1, r); }

const fit = v => { const f = Math.min(1, v / 505); g.translate(450 * (1 - f), v - 505 * f); g.scale(f, f); };

const D = {
  title({ t, vis }) {
    sun(C.sun, '#ffb400'); flags(6); fit(vis);
    at(450, 330, () => { circ('#0002', 0, 92, 250, 16); poly('#0d9a6c', -150, -70, 0, -190, 150, -70); poly('#0a7a56', 20, -174, 0, -190, 150, -70, 60, -70); rect('#8a5a2b', -112, -70, 224, 76); rect('#6b431d', 20, -70, 92, 76); rect(C.sun, -84, -52, 54, 38); line('#6b431d', 5, -57, -52, -57, -14); rect('#4a2c12', 42, -54, 40, 60); line('#6b431d', 12, -200, 10, 200, 10); });
    kid(0, 280, 470 + Math.sin(t * 5) * 3, 1.15, { up: 1, step: t * 5 }); kid(1, 620, 470 - Math.sin(t * 5) * 3, 1.15, { up: 1, step: t * 5 + 2 }); parol(80, 240, 1, t); parol(820, 240, 1, t + 1);
  },
  lumpia(s) {
    rect('#0d9a6c', 0, 0, 900, 520); for (let i = 0; i < 9; i++) rect('#0b8a60', i * 100, 0, 50, 520); parol(110, 90, .8, s.t); parol(790, 90, .8, s.t + 1);
    at(450, 330, () => { // Lola
      const up = s.lola === 'awake', q = s.lola === 'stirring'; poly('#f2ead8', -92, 60, -66, -60, 66, -60, 92, 60); poly('#d9cdb4', 20, -60, 66, -60, 92, 60, 40, 60); circ('#dcd8d0', 0, -186, 32, 26); circ('#dcd8d0', 0, -124, 66, 64); circ('#b3774c', 0, -112, 54, 56);
      circ('#dcd8d0', 0, -160, 50, 20); g.lineWidth = 5; g.strokeStyle = C.ink; for (const x of [-24, 24]) { if (up) { circ('#fff', x, -114, 18); circ(C.ink, x, -112, 8); } g.beginPath(); g.arc(x, -114, 18, 0, TAU); g.stroke(); if (!up) line(C.ink, 4, x - 10, -112 + (q ? Math.sin(s.t * 40) * 3 : 0), x + 10, -112); }
      line(C.ink, 5, -6, -114, 6, -114); if (up) { line(C.ink, 7, -44, -146, -12, -134); line(C.ink, 7, 44, -146, 12, -134); line(C.ink, 5, -14, -78, 14, -78); } else circ('#5a1020', 0, -80, 7 + Math.sin(s.t * 3) * 2);
      if (s.lola === 'asleep') for (let i = 0; i < 3; i++) text('Z', 80 + i * 26, -150 - i * 30 - (s.t * 14 % 14), 24 + i * 9, C.cream);
      if (q) text('?', 92, -150, 60, C.sun); if (up) text('!', 92, -150, 78, C.sun);
    });
    kid(0, 140, 500, 1.3, { sad: s.over && s.grab === 1 && s.over.pts[0] === 0, up: s.grab === 0 ? .6 : 0 }); kid(1, 760, 500, 1.3, { sad: s.over && s.grab === 0 && s.over.pts[1] === 0, up: s.grab === 1 ? .6 : 0 });
    rect(C.cream, 0, 400, 900, 120); for (let y = 0; y < 3; y++) for (let x = 0; x < 23; x++) if ((x + y) % 2) rect(C.b, x * 40, 400 + y * 40, 40, 40);
    const px = s.grab === null ? 450 : s.grab ? 640 : 260; circ('#0003', px, 446, 150, 24); circ('#fff', px, 438, 146, 24); circ('#dfe6ee', px, 436, 110, 15);
    let n = 0; for (let row = 0; row < 4; row++) for (let i = 0; i < 4 - row && n < s.n; i++, n++) lumpiaRoll(px - (3 - row) * 30 + i * 60, 428 - row * 19, (i % 2 ? .06 : -.05));
  },
  bahay(s) {
    rect('#8fd8e8', 0, 0, 900, 520); circ(C.sun, 730, 90, 50); poly('#3f9a6a', 0, 250, 200, 120, 420, 240, 620, 140, 900, 260, 900, 340, 0, 340); rect('#2f7f58', 0, 280, 900, 60);
    rect('#1f8ea6', 0, 330, 900, 190); for (let i = 0; i < 16; i++) { const x = (i * 137 + s.t * 60) % 960 - 30, y = 356 + i % 5 * 34; line('#bdf0f2', 4, x, y, x + 40, y); }
    const m = (s.x[0] + s.x[1]) / 2; const off = 120 + m * 5.2; poly('#e8c878', 0, 340, 70, 340, 120, 520, 0, 520); poly('#e8c878', 830, 340, 900, 340, 900, 520, 780, 520); line(C.ink, 5, 850, 340, 850, 250); poly(C.b, 850, 250, 900, 266, 850, 284);
    const d = s.x[0] - s.x[1], tilt = s.over && s.drop !== undefined ? (s.drop ? .42 : -.42) : Math.max(-.4, Math.min(.4, d * .017)), sway = s.blown > 0 ? Math.sin(s.t * 40) * 5 : 0, wet = p => s.over && s.drop !== undefined && (s.over.traitor === null || s.over.traitor !== p) ? 60 : 0;
    kid(0, off - 88, 478 + wet(0), 1.1, { up: s.over?.traitor === 0 ? 0 : 1, step: s.step[0] * 1.6, sad: wet(0) }); kid(1, off + 88, 478 + wet(1), 1.1, { up: s.over?.traitor === 1 ? 0 : 1, step: s.step[1] * 1.6, sad: wet(1) });
    at(off + sway, 306, () => { line('#6b431d', 12, -130, 0, 130, 0); rect('#a06a34', -78, -80, 156, 78); rect('#7c4f24', 14, -80, 64, 78); rect(C.cream, -58, -62, 42, 32); line('#7c4f24', 4, -37, -62, -37, -30); rect('#4a2c12', 30, -56, 30, 54); poly('#d2a24a', -112, -74, -28, -160, 28, -160, 112, -74); poly('#a97c30', 8, -160, 28, -160, 112, -74, 30, -74); }, 1, tilt);
    if (s.blown > 0) for (let i = 0; i < 5; i++) line('#fff', 5, (s.who ? 620 : 160) + i * 14, 130 + i * 34, (s.who ? 740 : 280) + i * 14, 124 + i * 34);
    rect('#ffffffaa', 250, 24, 400, 18, 9); rect('#0d9a6c', 250, 24, 4 * m, 18, 9); line(C.ink, 4, 450, 18, 450, 48);
    for (const p of [0, 1]) if (s.down[p] && s.held[p] > .15 && !s.over) { g.strokeStyle = COL[p]; g.lineWidth = 9; g.beginPath(); g.arc(off + (p ? 88 : -88), 330, 46, -1.57, -1.57 + Math.min(1, s.held[p] / .6) * TAU); g.stroke(); }
    if (Math.abs(d) > 9 && !s.over) text('Level it!', 450, 92, 36, C.b);
  },
  pabitin(s) {
    sun('#ff8a3d', '#ff7a26'); flags(-14); rect('#d8b06a', 0, 440, 900, 80); for (let i = 0; i < 9; i++) circ('#c79c55', i * 110 + 40, 470 + i % 3 * 14, 26, 5);
    const y = 90 + s.y * 120, low = s.y > .62; line(C.ink, 4, 450, 0, 450, y - 60); line(C.ink, 4, 450, y - 60, 230, y); line(C.ink, 4, 450, y - 60, 670, y);
    for (let i = 0; i < 9; i++) line(low ? '#0d9a6c' : '#8a5a2b', 7, 230 + i * 55, y, 260 + i * 47.5, y + 16); line(low ? '#0d9a6c' : '#8a5a2b', 10, 224, y, 676, y);
    for (let i = 0; i < Math.max(0, s.left); i++) { const x = 254 + i * 49, k = i % 3, z = y + 44 + i % 2 * 12; line(C.ink, 2, x, y, x, z); if (k === 0) circ(C.b, x, z + 14, 17); else if (k === 1) { rect(C.a, x - 15, z, 30, 28, 4); line(C.sun, 5, x, z, x, z + 28); } else poly(C.cream, x, z, x + 18, z + 30, x - 18, z + 30); }
    if (s.left <= 0 && s.star === undefined) at(450, y + 62, () => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; poly(C.sun, 0, 0, Math.cos(a - .63) * 17, Math.sin(a - .63) * 17, Math.cos(a) * 44, Math.sin(a) * 44, Math.cos(a + .63) * 17, Math.sin(a + .63) * 17); } }, 1 + Math.sin(s.t * 8) * .08, 0);
    for (const p of [0, 1]) { const j = s.jump[p], h = j === null ? 0 : Math.sin(Math.min(1, j / .56) * Math.PI) * 92; kid(p, p ? 540 : 360, 488 - h, 1.15, { up: j === null ? 0 : 1, sad: s.star !== undefined && s.star === 1 - p }); }
    s.fx.forEach(f => text('+' + f.n, f.p === 2 ? 450 : f.p ? 720 : 180, 330 - (1 - f.t) * 70, 54, f.p === 2 ? '#0a6b4b' : COL[f.p])); if (low && !s.over) text('Low!', 450, 60, 34, C.ink);
  },
  videoke(s) {
    rect('#16205a', 0, 0, 900, 520); for (let i = 0; i < 5; i++) poly(['#ff4f7b22', '#ffc61a22', '#3fd0c922'][i % 3], 100 + i * 175, 0, 20 + i * 175 + Math.sin(s.t + i) * 90, 520, 200 + i * 175 + Math.sin(s.t + i) * 90, 520);
    rect(C.ink, 60, 40, 780, 250, 14); rect('#26348a', 74, 54, 752, 222, 6); line('#fff', 6, 250, 60, 250, 270);
    const yy = [104, 226, 165]; s.notes.forEach(n => { const x = 250 + (n.a - s.t) * 170, w = (n.b - n.a) * 170; if (x > 826 || x + w < 74) return; g.save(); g.beginPath(); g.rect(74, 54, 752, 222); g.clip(); const live = s.t > n.a && s.t < n.b; g.globalAlpha = n.res === 'miss' ? .25 : 1; rect(n.who === 2 ? C.sun : ['#4f83ff', '#ff4a72'][n.who], x, yy[n.who] - 22, w, 44, 22); if (live) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); } if (n.res && n.res !== 'miss') text(n.res === 'steal' ? 'STOLEN' : n.res === 'duet' ? 'DUET' : 'NICE', x + w / 2, yy[n.who] + 10, 24, C.ink); g.restore(); });
    for (const p of [0, 1]) if (s.down[p]) circ(['#4f83ff', '#ff4a72'][p], 250, yy[p], 16);
    rect('#0d1540', 0, 440, 900, 80); for (const p of [0, 1]) { kid(p, p ? 640 : 260, 496, 1.15, { mouth: s.down[p] ? .6 + Math.sin(s.t * 20) * .4 : 0, up: s.down[p] ? .25 : 0 }); const x = p ? 622 : 278; line('#c9cede', 7, x, 398, x + (p ? 14 : -14), 440); circ('#e9ecf5', x, 392, 11); }
  },
  paputok(s) {
    rect('#10153f', 0, 0, 900, 520); for (let i = 0; i < 6; i++) { const q = (s.t * .5 + i * .37) % 1, x = 90 + i * 150, y = 90 + i % 3 * 50; for (let k = 0; k < 12; k++) { const a = k * TAU / 12, r = q * 70; g.globalAlpha = 1 - q; circ([C.sun, '#ff4a72', '#3fd0c9'][i % 3], x + Math.cos(a) * r, y + Math.sin(a) * r, 5); } g.globalAlpha = 1; }
    for (let i = 0; i < 6; i++) { const x = i * 160 - 20, h = 70 + i % 3 * 26; poly('#0a0d2a', x, 420, x, 420 - h, x + 65, 380 - h, x + 130, 420 - h, x + 130, 420); rect(C.sun, x + 50, 430 - h, 28, 24); } rect('#39406f', 0, 420, 900, 100); line('#59619a', 6, 0, 470, 900, 470);
    at(450, 480, () => { poly('#b9c4d6', -52, -74, 52, -74, 38, 0, -38, 0); poly('#8b98b0', 14, -74, 52, -74, 38, 0, 10, 0); circ('#2f9fc4', 0, -74, 52, 13); });
    const f = s.fly > 0 ? 1 - s.fly / .32 : 1, a = 1 - s.who, X = p => p ? 640 : 260, bx = X(a) + (X(s.who) - X(a)) * f, by = 300 - Math.sin(f * Math.PI) * 130;
    for (const p of [0, 1]) kid(p, p ? 690 : 210, 496, 1.25, { up: s.who === p ? .5 : s.down[p] ? .3 : 0, sad: s.boom === p });
    for (const p of [0, 1]) if (s.down[p] && s.held[p] > .28 && !s.over) text('Bucket?', p ? 690 : 210, 268, 30, COL[p] === C.a ? '#8fb0ff' : '#ff9db3');
    if (s.boom === undefined && !(s.over && s.over.pot)) { const heat = Math.min(1, s.t / 14), sh = Math.sin(s.t * 60) * heat * 5; at(bx + sh, by, () => { rect(C.b, -17, -40, 34, 80, 5); rect(C.sun, -17, -12, 34, 20); line('#e6d7b0', 4, 0, -40, 8, -60); for (let i = 0; i < 7; i++) { const q = s.t * 22 + i * 2.4; line(i % 2 ? C.sun : '#fff', 4, 8, -60, 8 + Math.cos(q) * (14 + heat * 26), -60 + Math.sin(q) * (14 + heat * 26)); } }, 1, f < 1 ? f * TAU : 0); }
    if (s.boom !== undefined) { const x = X(s.boom); for (let i = 0; i < 12; i++) { const q = i * TAU / 12; poly(i % 2 ? C.sun : '#ff6a3d', x, 300, x + Math.cos(q - .22) * 70, 300 + Math.sin(q - .22) * 70, x + Math.cos(q) * 170, 300 + Math.sin(q) * 170, x + Math.cos(q + .22) * 70, 300 + Math.sin(q + .22) * 70); } text('BOOM', x, 318, 50, C.ink); }
    if (!s.over) s.earn.forEach((e, p) => text('+' + Math.floor(e), p ? 836 : 64, 330, 46, '#fff'));
  },
  split(o) {
    sun(C.sun, '#ffb400'); flags(-10); fit(o.vis); const t = o.t, sad = p => o.done && o.got[p] < o.got[1 - p] || o.done && !o.got[0] && !o.got[1];
    kid(0, 190, 490, 1.5, { up: o.done && !sad(0) ? 1 : 0, sad: sad(0) }); kid(1, 710, 490, 1.5, { up: o.done && !sad(1) ? 1 : 0, sad: sad(1) });
    at(450, 470, () => { circ('#0002', 0, 4, 130, 16); circ('#5b2f16', 0, -76, 124, 84); g.save(); g.beginPath(); g.ellipse(0, -76, 124, 84, 0, 0, TAU); g.clip(); rect('#40200e', 50, -170, 90, 190); g.restore(); if (!o.done || o.got[0] || o.got[1]) for (let i = 0; i < 9; i++) circ(i % 2 ? '#ffe27a' : '#f2a900', -80 + i * 20, -146 - (i % 3) * 13, 17); circ('#7a4322', 0, -146, 92, 15); rect('#7a4322', -92, -150, 184, 14, 7); text(o.pot, 0, -48, 68, C.cream); }, 1 + Math.sin(t * 4) * .012);
  },
};
window.Draw = (ctx, w, id, s) => { g = ctx; const k = w / 900; g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; D[id](s); };
})();
