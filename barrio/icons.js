// The Monster Next Door 2: engraved icons, ornaments, stamps and the seal, as inline SVG.
// Author: Karl Bien Madrid
/* Icons.get(id, title?)     -> svg text, 64 x 64, drawn in currentColor. Unknown id = a small star. Icons.has(id)
   Icons.big(id)             -> the same subject with finer hatching, for plates of 100 px and more
   Icons.mark(v, seed)       -> a hand-drawn pencil mark: 'maybe' | 'no' | 'yes'. It draws itself (class ink-in)
   Icons.rule(kind)          -> a printed ornament that fills its box: 'line' | 'flower' | 'end' | 'corner'
   Icons.seal(letter)        -> the red wax seal         Icons.moon(night 1-7)   -> the moon of that night
   Icons.stamp(text, sub)    -> a rubber stamp           Icons.paper(seed)       -> css url() with paper grain
   Icons.edge(seed, side)    -> css polygon() with a cut or torn edge */
(function () {
'use strict';
let uid = 0;
const rnd = s => () => (s = Math.imul(s ^ s >>> 15, 2246822507) + 0x6D2B79F5 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296), f1 = n => Math.round(n * 10) / 10;
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, oval = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
/* hatching: lines at an angle, cut by a shape. They swell and thin like the cut of a burin */
function hatch(clip, deg = 45, gap = 4, w = 1.3, k = 1) {
  const id = 'h' + (++uid), g = gap * k, a = deg * Math.PI / 180, cx = 32, cy = 32, dx = Math.cos(a), dy = Math.sin(a); let d = '';
  for (let o = -46; o <= 46; o += g) { const x = cx - dy * o, y = cy + dx * o, t = w * k * (.55 + .45 * Math.abs(Math.sin(o * 1.7))) / 2; d += `M${f1(x - dx * 46)} ${f1(y - dy * 46)}L${f1(x + dy * t)} ${f1(y - dx * t)} ${f1(x + dx * 46)} ${f1(y + dy * 46)} ${f1(x - dy * t)} ${f1(y + dx * t)}z`; }
  return `<clipPath id="${id}"><path d="${clip}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" stroke="none" fill="currentColor"/></g>`;
}
/* o outline, s solid, t thin lines, h hatching [clip, angle, gap, width] */
const I = {
/* tools */
oil: { o: 'M22 24h20l5 26a4 4 0 0 1-4 5H21a4 4 0 0 1-4-5zM27 24v-7h10v7M29 17l-1-8h8l-1 8', s: 'M20 38h24l3 13a3 3 0 0 1-3 3H20a3 3 0 0 1-3-3z' },
lamp: { o: 'M20 50h24l3 7H17zM24 50l2-7h12l2 7M25 43c-9-9-7-20 0-27h14c7 7 9 18 0 27zM27 16v-5h10v5M23 11C23 2 41 2 41 11', s: 'M32 23c5 6 6 9 5 13a5 5 0 0 1-10 0c-1-4 2-6 5-13z' },
mirror: { o: oval(32, 23, 16, 18) + 'M29 41l-2 15a5 5 0 0 0 10 0l-2-15', t: oval(32, 23, 12, 14), h: [['M20 23a12 14 0 0 0 24 0c0-5-2-9-5-11L22 32z', -45, 4, 1.4]] },
salt: { o: 'M13 34h38c0 12-7 21-19 21S13 46 13 34zM22 55l-2 4h24l-2-4', s: 'M15 32c5-2 8-10 13-13 4-3 7 1 10 4 4 4 7 7 11 9z', h: [['M36 34h15c0 12-7 21-19 21 6-5 5-14 4-21z', 60, 3.6, 1.5]] },
bell: { o: 'M32 9v6M14 49h36c-5-5-5-10-6-19-1-10-6-15-12-15s-11 5-12 15c-1 9-1 14-6 19zM27 50a5 5 0 0 0 10 0', s: circle(32, 7, 3.5), h: [['M35 16c6 2 8 6 9 14 1 9 1 14 6 19H36c3-10 2-24-1-33z', 82, 3.6, 1.7]] },
garlic: { o: 'M32 6c0 9-2 12-8 17-9 7-13 13-12 20 1 9 10 13 20 13s19-4 20-13c1-7-3-13-12-20-6-5-6-8-8-17zM32 24c-7 10-8 22-4 32M32 24c7 10 8 22 4 32', t: 'M27 58l-2 3M32 57v4M37 58l2 3M20 34c-3 6-3 12 0 17', h: [['M38 24c9 7 15 12 14 19-1 8-7 12-15 13 4-10 4-21 1-32z', 78, 3.6, 1.5]] },
vinegar: { o: 'M27 8h10v13c0 6 9 8 9 17v15a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V38c0-9 9-11 9-17zM18 41h28', s: 'M27 4h10v6H27z', h: [['M19 42h26v11a3 3 0 0 1-3 3H22a3 3 0 0 1-3-3z', 0, 3.2, 1.8]] },
holy: { o: 'M26 9h12v9l7 9v26a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4V27l7-9z', s: 'M30 28h4v7h7v4h-7v12h-4V39h-7v-4h7zM25 5h14v5H25z' },
ash: { o: 'M12 40h40l-5 15H17z', s: 'M16 38c4-9 10-13 16-13s12 4 16 13z', t: 'M28 20c-5-5 5-8 0-14M37 20c-4-4 4-7 0-12', h: [['M34 41h18l-5 14H32z', 60, 3.6, 1.5]] },
rosary: { o: '', s: [...Array(13)].map((_, i) => circle(32 + 17 * Math.sin((i + .5) / 13 * 6.283), 23 + 17 * -Math.cos((i + .5) / 13 * 6.283), 2.7)).join('') + circle(32, 45, 2.4) + 'M30.500 48h3v4h4v3h-4v7h-3v-7h-4v-3h4z' },
ladder: { o: 'M21 5l-6 54M43 5l6 54', t: '', s: 'M21 14h22v3H21zM20 25h24v3H20zM19 36h26v3H19zM17 47h30v3H17z' },
candle: { o: 'M25 26h14v28H25zM16 55h32M20 55c0 3 2 5 5 5h14c3 0 5-2 5-5', s: 'M32 5c5 6 6 9 5 12a5 5 0 0 1-10 0c-1-3 2-6 5-12z', t: 'M32 22v5M28 27c1 4 0 7 2 9', h: [['M33 27h6v27h-6z', 0, 3, 1.4]] },
shirt: { o: 'M22 10L7 21l7 11 6-4v28h24V28l6 4 7-11-15-11c-3 6-17 6-20 0z', t: 'M32 16v40M26 20v32M38 20v32', h: [['M34 17l8-7 15 11-7 11-6-4v28H34z', 0, 3.6, 1.2]] },
thread: { o: 'M19 10h26v8H19zM19 46h26v8H19z', h: [['M22 18h20v28H22z', 14, 3.2, 2]], t: 'M22 18v28M42 18v28M42 40c8 0 5 10 12 9' },
charm: { o: 'M32 22l15 15-15 20-15-20zM32 22L20 6M32 22L44 6', s: circle(32, 38, 5), h: [['M32 22l15 15-15 20z', 90, 3.4, 1.4]] },
knife: { o: 'M9 41C24 40 41 27 52 9c4 18-8 33-27 39zM20 45l-9 12-5-4 7-11', h: [['M52 9c4 18-8 33-27 39l-4-7C37 36 47 24 52 9z', 40, 3.2, 1.4]] },
whistle: { o: 'M8 24h34a13 13 0 1 1-13 13H8z', s: circle(42, 37, 4) + 'M20 24h7v6h-7z' },
/* rooms */
sala: { o: 'M13 30v-8c0-8 4-11 10-11h18c6 0 10 3 10 11v8M8 30c0-5 9-5 9 0v9h30v-9c0-5 9-5 9 0v19H8zM14 49v7M50 49v7', h: [['M17 39h30v9H17z', 90, 3.6, 1.6]] },
kitchen: { o: 'M12 31h40c0 14-7 22-20 22S12 45 12 31zM8 31h48M20 26c0-6 24-6 24 0', s: circle(32, 18, 3), h: [['M34 32h18c0 14-7 20-18 20z', 60, 3.6, 1.5]] },
bedroom: { o: 'M7 14v41M57 28v27M7 46h50M7 32h50v14', s: 'M11 23h15c4 0 5 3 5 7H11z', h: [['M31 33h26v13H31z', 60, 3.8, 1.4]] },
attic: { o: 'M4 41L32 11l28 30M12 34v21h40V34M25 55V39h14v16', h: [['M32 12l27 29-7-1v-6L32 14z', 45, 3, 1.4]] , t: 'M32 39v16' },
cellar: { o: 'M7 12h50M12 12v12h10v11h10v11h10v11h10V12', h: [['M22 13h30v43H43V45H33V34H22z', 0, 3.8, 1.5]] },
porch: { o: 'M4 22L32 9l28 13zM10 22v34M54 22v34M25 22v34M39 22v34M4 56h56', t: 'M10 42h15M39 42h15M14 42v14M18 42v14M22 42v14M43 42v14M47 42v14M51 42v14' },
altar: { o: 'M12 57V27C12 13 22 6 32 6s20 7 20 21v30zM8 57h48', s: 'M30 18h4v8h8v4h-8v17h-4V30h-8v-4h8z', h: [['M43 14c6 4 9 8 9 14v29h-9z', 0, 3.6, 1.3]] },
study: { o: 'M10 8h44v48H10zM10 24h44M10 40h44', s: 'M15 12h4v12h-4zM21 14h5v10h-5zM39 11h4v13h-4zM45 13h5v11h-5zM15 29h6v11h-6zM23 27h4v13h-4zM31 45h4v11h-4zM37 43h5v13h-5zM44 46h5v10h-5z' },
stairs: { o: 'M6 56h12V45h12V34h12V23h14', t: 'M6 38L46 5', h: [['M18 56V46h12V35h12V24h14v32z', 90, 3.8, 1.4]] },
/* what the night leaves */
print: { s: 'M27 58c-6 0-8-5-7-11 1-5-4-9-3-17 1-7 6-10 12-9 7 1 9 7 8 14s-3 8-3 14c0 6-2 9-7 9z' + oval(20, 15, 4.5, 6) + oval(29, 12, 3, 4) + oval(35.500, 14, 2.6, 3.4) + oval(40.500, 18, 2.4, 3) + oval(44, 23, 2, 2.6) },
hoof: { s: 'M29 12C17 14 12 28 14 40c1 8 6 13 12 12 5-1 4-7 4-14zM35 12c12 2 17 16 15 28-1 8-6 13-12 12-5-1-4-7-4-14z' },
claw: { o: '', s: 'M14 8c7 14 7 31 1 48 1-17 1-33-1-48zM27 5c8 17 8 37 1 55 2-20 2-37-1-55zM40 7c8 16 7 34 0 51 2-18 2-34 0-51zM52 13c6 11 5 25 0 37 1-13 1-25 0-37z' },
smoke: { o: 'M14 56c10-2 4-12 12-15 9-3 4-12-2-9-7 3-6-9 2-12 9-4 4-13 13-14M30 57c12-1 6-12 14-15 9-3 7-13-1-11-6 1-5-8 3-10', t: 'M20 58c6-3 5-9 9-13' },
water: { o: 'M32 6c9 13 17 22 17 33a17 17 0 0 1-34 0C15 28 23 19 32 6z', t: 'M22 40a10 10 0 0 0 8 10', h: [['M34 9c8 12 15 20 15 30a17 17 0 0 1-15 17c6-15 5-30 0-47z', 50, 3.6, 1.5]] },
hair: { o: 'M12 8c22 8-6 25 13 32 15 6 27-6 19-13-7-6-17 5-7 15 6 6 12 9 15 14M20 6c18 9-3 23 12 29M8 14c16 7-3 21 9 31' },
doll: { o: circle(32, 15, 9) + 'M27 23L9 29l2 7 15-3-4 25h8l2-15 2 15h8l-4-25 15 3 2-7-18-6z', t: 'M28 13l3 3M31 13l-3 3M34 13l3 3M37 13l-3 3M29 20h6', s: 'M31 32l16-14 2 2-16 14z' + circle(49, 17, 3) },
soil: { o: 'M6 50c8 0 9-19 26-19s18 19 26 19z', s: circle(18, 27, 2) + circle(41, 24, 2.4) + circle(48, 32, 1.8) + circle(27, 21, 1.6), h: [['M32 31c17 0 18 19 26 19H30c4-6 5-13 2-19z', 60, 3.6, 1.6]] },
blood: { s: 'M27 9c10 4 17-3 21 6 3 8-3 10 3 18 6 9-3 17-12 14-7-2-9 6-16 4-8-3-4-10-10-15-6-6-1-12 4-14 6-3 3-15 10-13z' + circle(52, 53, 3) + circle(12, 55, 2.4) + circle(9, 14, 2) },
feather: { o: 'M10 57C18 37 27 19 53 7c1 21-9 37-34 40', t: 'M20 45l26-29M28 46l-3-7M37 40l-6-9M45 31l-6-8' },
food: { o: 'M8 30h48c0 14-9 24-24 24S8 44 8 30z', s: 'M12 28c3-9 10-13 20-13s17 4 20 13z', h: [['M36 31h20c0 13-7 21-18 23 3-8 1-16-2-23z', 60, 3.6, 1.4]] },
animal: { o: 'M13 27l-4-14 13 7c6-2 14-2 20 0l13-7-4 14c4 13-4 28-19 28S9 40 13 27z', s: circle(24, 32, 3) + circle(40, 32, 3) + 'M28 41h8l-4 5z', t: 'M32 46v4' },
door: { o: 'M16 58V7h32v51M9 58h46', t: 'M21 12h22v18H21zM21 35h22v18H21z', s: circle(40, 33, 2.4), h: [['M21 12h22v18H21zM21 35h22v18H21z', 0, 3.6, 1.4]] },
window: { o: 'M10 8h44v48H10zM32 8v48', t: 'M17 8v48M25 8v48M39 8v48M47 8v48M10 20h44M10 32h44M10 44h44', h: [['M39 20h15v24H39z', 45, 2.6, 1.3]] },
rope: { o: 'M10 14c16 0 16 9 32 9s14 12 0 12-18 10-2 11 14 8 14 8', t: 'M14 11l3 7M22 13l1 7M31 18l1 8M41 20v7M48 26l-6 5M36 32l2 7M29 39l6 5M40 43l-2 7' },
letter: { o: 'M7 15h50v35H7zM7 15l25 21 25-21', s: circle(32, 37, 5) },
coin: { o: circle(32, 32, 22), t: circle(32, 32, 17) + 'M27 43V21h8a6 6 0 0 1 0 12h-8M23 25h20M23 29h20' },
clock: { o: circle(32, 32, 23) + 'M32 17v15l10 7', t: 'M32 11v3M32 50v3M11 32h3M50 32h3' },
cloth: { o: 'M12 12c10 5 30-4 40 2-3 12 3 26 0 38-12-3-28 5-40 0 3-14-3-28 0-40z', h: [['M36 11c6-1 12 0 16 3-3 12 3 26 0 38-6-2-12-1-18 0 4-14 5-28 2-41z', 80, 3.6, 1.4]] },
/* creatures, as printed emblems */
aswang: { o: 'M4 32c10-15 19-20 28-20s18 5 28 20c-10 15-19 20-28 20S14 47 4 32z' + circle(32, 32, 14), s: 'M32 45a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM30 38c-4 0-5-2-5-5l1-7h12l1 7c0 3-1 5-5 5zM27 26l-1-7h4v7zM37 26l1-7h-4v7z', t: 'M8 23L4 18M17 14l-3-6M32 9V3M47 14l3-6M56 23l4-5' },
manananggal: { o: 'M32 25c3-1 5-4 5-8a5 5 0 0 0-10 0c0 4 2 7 5 8zM26 41c-1-6-1-10 0-15h12c1 5 1 9 0 15', s: 'M26 27C19 12 11 9 2 12c5 4 5 8 4 13 4-1 7 0 9 4 4-1 8 0 11 5zM38 27c7-15 15-18 24-15-5 4-5 8-4 13-4-1-7 0-9 4-4-1-8 0-11 5z', t: 'M27 42l-2 6M30 42l1 12M33 42l-1 7M36 42l3 9M24 58h16' },
tiyanak: { o: 'M32 6C18 8 11 22 13 36c2 13 10 22 19 22s17-9 19-22C53 22 46 8 32 6z' + oval(32, 26, 12, 13), s: 'M28 32c3-2 5-2 8 0l-1.500 3-1.300-1.800-1.200 2.300-1.200-2.300-1.300 1.800z', t: 'M23 25c2 3 6 3 8 0M33 25c2 3 6 3 8 0M22 21l6-1M42 21l-6-1M15 42c9 6 22 5 33-3M18 50c8 3 17 2 26-4', h: [['M44 27c0 8-5 12-12 13L14 43c4 10 10 15 18 15 9 0 17-9 19-22 1-10-2-20-9-26 2 5 2 10 2 17z', 30, 3.4, 1.7]] },
tikbalang: { o: 'M41 6c-1 5-1 8 2 13l9 21c2 5-1 9-5 9-5 0-6-4-10-6-3 8 0 11 2 16H15C10 42 12 18 34 14z', s: circle(38, 25, 2.4) + circle(48, 43, 1.7) + 'M34 13C18 13 7 27 9 47c4-8 6-8 7-3 0-9 4-10 6-6 0-8 4-11 7-9 0-7 2-11 5-16z', t: 'M37 43c4 0 8 1 13 1' },
kapre: { o: 'M12 60c-2-17 2-30 9-33-3-5-2-19 11-19s14 14 11 19c7 3 11 16 9 33', s: 'M22 24c-2-8 1-15 10-15s12 7 10 15c-2-4-5-6-10-6s-8 2-10 6zM36 31l15-3v4l-14 3z' + circle(53, 29.500, 3) + circle(28, 24, 1.8) + circle(36, 24, 1.8), t: 'M54 24c-4-4 4-7 0-12 4-3-1-6 1-9M27 31h9', h: [['M13 60c-2-17 2-30 9-32 6 6 14 6 20 0 7 2 11 15 9 32z', 78, 3.4, 2]] },
whitelady: { o: 'M32 6c-8 0-11 7-11 14 0 16-5 28-9 38 6 2 9-2 13 0 5 2 9-2 14 0 4 1 8 2 13 0-4-10-9-22-9-38 0-7-3-14-11-14z', s: 'M32 6c-9 0-12 8-12 16l-3 18c5-3 9-10 9-20 2 3 4 4 6 4s4-1 6-4c0 10 4 17 9 20l-3-18C44 14 41 6 32 6z', t: 'M28 34c-1 8-3 15-6 22M33 36v20M38 38c1 7 3 12 5 18' },
nuno: { o: 'M5 54c5-1 9-20 27-20s22 19 27 20z', s: 'M32 6L20 20h24zM22 22h20c1 5-1 7-4 9 0 7-3 12-6 14-3-2-6-7-6-14-3-2-5-4-4-9z', h: [['M34 45c4-3 6-7 6-10 11 3 14 18 19 19H30z', 60, 3.6, 1.6]], t: 'M12 58h40' },
mangkukulam: { o: 'M32 11c-6 0-8 4-8 8s3 7 8 7 8-3 8-7-2-8-8-8zM27 26l-14 8 3 5 11-4-3 21h7l1-12 1 12h7l-3-21 11 4 3-5-14-8', s: 'M31 32L50 6l2 2-18 26zM33 36L58 25l1 3-25 11zM30 37L6 23l2-3 24 14z' + circle(51, 6, 3) + circle(59, 26, 3) + circle(6, 21, 3), t: 'M28 17l3 3M31 17l-3 3M34 17l3 3M37 17l-3 3' },
person: { o: circle(32, 20, 11) + 'M10 58c1-15 9-23 22-23s21 8 22 23', h: [['M34 36c11 1 19 9 20 22H38c1-8-1-15-4-22z', 60, 3.6, 1.5]] },
leaf: { o: 'M12 54C8 26 26 10 54 9c1 28-14 44-36 40', t: 'M12 56C22 38 32 26 48 15M22 42l-2-12M30 33l-1-13M27 37l13 2M35 28l12 1' },
petal: { o: 'M32 32c-9-6-9-19 0-24 9 5 9 18 0 24zM32 32c3-10 15-15 23-10-1 10-13 16-23 10zM32 32c10-3 20 5 19 15-10 3-20-5-19-15zM32 32c0 11-9 19-19 15-1-10 9-18 19-15zM32 32C22 38 10 32 9 22c8-5 20 0 23 10z', s: circle(32, 32, 4) },
frost: { o: 'M32 6v52M9.500 19l45 26M54.500 19l-45 26', t: 'M26 10l6 6 6-6M26 54l6-6 6 6M10 27l8-2-2-8M54 37l-8 2 2 8M54 27l-8-2 2-8M10 37l8 2-2 8' },
pins: { o: 'M14 54L34 20M28 56l9-37M44 56L42 18', s: circle(35, 16, 4) + circle(38, 14, 0) + circle(42, 14, 4) + circle(24, 0, 0) + circle(36, 15, 1) },
alum: { o: 'M12 36h40c-2 13-9 20-20 20s-18-7-20-20z', s: 'M31 9l9 7-3 11-13 1-3-11z', t: 'M24 17l7 4 9-5M31 21l-2 7M20 43c8 3 16 3 24 0', h: [['M36 37h16c-2 13-8 18-16 19 4-6 4-13 0-19z', 60, 3.6, 1.4]] },
tail: { o: '', s: 'M8 56c-3-5 0-9 5-10C32 42 47 28 57 5c-4 28-18 44-40 50-3 1-6 3-9 1z', t: 'M41 25l7 3M35 32l7 4M28 38l6 5M21 43l5 5M46 18l6 2' },
store: { o: 'M18 20c-8 8-10 20-7 34 8 4 21 4 29 0 3-14 1-26-7-34zM18 20c-2-5-3-7-5-9 7 3 17 3 25 0-2 2-3 4-5 9zM42 34h14v20H42', t: 'M20 30c3 2 8 2 11 0M42 41h14M42 48h14', h: [['M27 22h6c8 8 9 18 7 32l-9 3c3-12 2-24-4-35z', 78, 3.6, 1.5]] },
dining: { o: 'M4 32h56v6H4zM11 38v20M53 38v20', s: 'M20 28h10l-1 4h-8zM38 18h5v14h-5z', t: 'M22 24c0-3 3-3 3-6M40.500 18v-5M18 38v14M46 38v14' },
stub: { o: 'M25 46h14v8H25zM16 55h32M20 55c0 3 2 5 5 5h14c3 0 5-2 5-5', t: 'M32 46v-4M33 38c-4-5 5-7 1-13-3-4 3-6 0-11' },
/* signs by where they show */
eyes: { o: 'M4 32c10-14 19-18 28-18s18 4 28 18c-10 14-19 18-28 18S14 46 4 32z' + circle(32, 32, 11), s: circle(32, 32, 5) },
mouth: { o: 'M6 32c10-11 18-14 22-14 2 0 3 2 4 2s2-2 4-2c4 0 12 3 22 14-8 11-17 15-26 15S14 43 6 32z', s: 'M10 32c9-3 15-3 22-3s13 0 22 3c-9 4-15 5-22 5s-13-1-22-5z' },
neck: { o: 'M22 6v20C22 38 12 40 6 42M42 6v20c0 12 10 14 16 16M6 58h52', t: 'M22 24c6 8 14 8 20 0M28 40l4 6 4-6' },
hands: { o: 'M20 58V44L10 32c-2-4 2-6 5-3l6 6V13c0-4 6-4 6 0v14-18c0-4 6-4 6 0v18-15c0-4 6-4 6 0v16-11c0-4 6-4 6 0v26c0 6-4 9-5 15z' },
feet: { o: 'M22 6v30c0 6-13 8-15 15-1 4 3 6 7 6h22c6 0 6-6 6-10V6M7 53h34', t: 'M12 48l3 4M18 45l3 5' },
shadow: { s: circle(24, 14, 7) + 'M14 38c0-11 4-15 10-15s10 4 10 15v6l24 12-26 2H16z' },
breath: { o: 'M6 24h30c10 0 10-14 1-14M6 34h42c12 0 11 17 0 16M6 44h22c8 0 8 11 1 11' },
sound: { o: 'M10 25h11L34 13v38L21 39H10zM42 24c4 5 4 11 0 16M49 17c8 9 8 21 0 30' },
skin: { o: 'M12 10c12 6 28-5 40 1-4 14 4 27 0 42-13-5-27 4-40 0 4-15-4-28 0-43z', s: circle(24, 24, 2) + circle(36, 20, 1.6) + circle(42, 33, 2) + circle(28, 38, 1.8) + circle(38, 45, 1.5) + circle(20, 46, 1.5) },
/* the interface */
book: { o: 'M32 14C25 9 15 8 6 9v43c9-1 19 0 26 5 7-5 17-6 26-5V9c-9-1-19 0-26 5zM32 14v43', t: 'M12 19c5 0 10 1 14 3M12 28c5 0 10 1 14 3M12 37c5 0 10 1 14 3M38 22c4-2 9-3 14-3M38 31c4-2 9-3 14-3M38 40c4-2 9-3 14-3' },
menu: { o: 'M10 18h44M10 32h44M10 46h44' },
look: { o: circle(26, 26, 18) + 'M39 39l16 16M42 36l-6 6', s: circle(26, 26, 5), h: [['M12 26c4-7 9-9 14-9s10 2 14 9c-4 7-9 9-14 9s-10-2-14-9z', 0, 40, 1.4]] }, back: { o: 'M50 32H12M28 14L10 32l18 18' }, next: { o: 'M14 32h38M36 14l18 18-18 18' },
close: { o: 'M15 15l34 34M49 15L15 49' },
hand: { o: 'M4 25h11v23H4M15 28c7-2 9-9 14-9h28c5 0 5 7 0 7H39h5c5 0 5 7 0 7h-5 3c5 0 4 7 0 7h-4 1c4 0 4 6 0 6H24c-4 0-5-2-9-2' , s: 'M4 24h7v25H4z' },
pen: { o: 'M10 55l5-16L46 8l10 10-31 31zM15 39l10 10', s: 'M10 55l3-9 6 6z' },
lock: { o: 'M14 29h36v27H14zM21 29V19a11 11 0 0 1 22 0v10', s: circle(32, 41, 4) + 'M30.500 42h3v8h-3z' },
undo: { o: 'M22 12L10 24l12 12M10 24h27a15 15 0 0 1 0 30H20' },
star: { s: 'M32 8l5 19 19 5-19 5-5 19-5-19-19-5 19-5z' }
};
const ALIAS = { trail: 'print', word: 'mouth', latch: 'door', roof: 'attic', mouse: 'animal', own: 'coin', bite: 'mouth', wax: 'candle', legs: 'feet', burn: 'lamp', smear: 'hands', crawl: 'claw', cigar: 'smoke', leak: 'water', doors: 'door', spill: 'vinegar', tongue: 'mouth', pot: 'kitchen', knot: 'rope', spit: 'water', swell: 'hands', circle: 'print', mound: 'soil', tawas: 'alum', prayer: 'altar', hall: 'door', east: 'bedroom', west: 'bedroom', inside: 'shirt', offer: 'food', wick: 'lamp', flame: 'lamp', handmirror: 'mirror', hand_mirror: 'mirror', holywater: 'holy', holy_water: 'holy', white: 'whitelady', white_lady: 'whitelady', lady: 'whitelady', eye: 'eyes', manicule: 'hand', foot: 'feet', nose: 'mouth', face: 'person', body: 'person', prints: 'print', footprint: 'print', footprints: 'print', scratch: 'claw', scratches: 'claw', tracks: 'print', hooves: 'hoof', wet: 'water', puddle: 'water', earth: 'soil', dirt: 'soil', bones: 'food', chicken: 'feather', dog: 'animal', note: 'letter', living: 'sala', chapel: 'altar', bed: 'bedroom', loft: 'attic', shed: 'cellar', cigar: 'smoke', ember: 'smoke', smell: 'breath', voice: 'sound', cold: 'breath', legs: 'feet', pin: 'doll', needle: 'doll', dolls: 'doll' };
const find = id => { if (I[id]) return I[id]; const s = String(id || '').toLowerCase(); if (I[s]) return I[s]; if (ALIAS[s]) return I[ALIAS[s]]; const k = Object.keys(I).find(k => k.length > 3 && s.includes(k)) || ALIAS[Object.keys(ALIAS).find(k => k.length > 2 && s.includes(k))]; return I[k]; };
function draw(p, title, k, w) {
  return `<svg class="ico" viewBox="0 0 64 64" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"'} fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${(p.h || []).map(h => hatch(h[0], h[1], h[2], h[3], k)).join('')}${p.o ? `<path d="${p.o}"/>` : ''}${p.t ? `<path d="${p.t}" stroke-width="${w * .55}"/>` : ''}${p.s ? `<path d="${p.s}" fill="currentColor" stroke="none"/>` : ''}</svg>`;
}
const get = (id, title) => draw(find(id) || I.star, title, 1, 2.6), big = (id, title) => draw(find(id) || I.star, title, .52, 1.7);
/* pencil marks: never twice the same, always the same for one cell */
function mark(v, seed = 1) {
  const r = rnd(seed * 7919 + 13), j = a => f1((r() - .5) * a), c = '<svg class="mk mk-' + v + '" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">';
  if (v === 'no') return c + `<path pathLength="1" d="M${9 + j(4)} ${10 + j(4)}Q${20 + j(5)} ${19 + j(5)} ${31 + j(4)} ${31 + j(4)}"/><path pathLength="1" class="b" d="M${31 + j(4)} ${9 + j(4)}Q${21 + j(5)} ${20 + j(5)} ${9 + j(4)} ${31 + j(4)}"/></svg>`;
  if (v === 'maybe') return c + `<path pathLength="1" d="M${13 + j(2)} ${15 + j(2)}c1-8 15-8 14 0-1 5-7 5-7 ${10 + j(1.5)}"/><path class="b" pathLength="1" d="M${20 + j(1)} 31l.3.4"/></svg>`;
  return c + `<path pathLength="1" d="M${28 + j(2)} ${7 + j(2)}C${14 + j(3)} ${2 + j(2)} ${3 + j(2)} ${13 + j(3)} ${6 + j(2)} ${24 + j(3)}S${26 + j(3)} ${38 + j(2)} ${33 + j(2)} ${26 + j(3)}S${31 + j(3)} ${7 + j(2)} ${18 + j(3)} ${6 + j(2)}"/><path class="b" pathLength="1" d="M${13 + j(1)} ${20 + j(1)}l${5 + j(1)} ${6 + j(1)}l${9 + j(2)}-${12 + j(2)}"/></svg>`;
}
const RULE = {
  line: '<svg class="orn" viewBox="0 0 400 8" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1.500h400v2.200H0zM0 6h400v.8H0z" fill="currentColor"/></svg>',
  flower: '<svg class="orn fl" viewBox="0 0 200 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.200" stroke-linecap="round"><path d="M2 10h64M198 10h-64M66 10c8-9 16-7 17-1 1 5-7 6-7 1M134 10c-8 9-16 7-17 1-1-5 7-6 7-1"/><path d="M100 2l4 6 8 2-8 2-4 6-4-6-8-2 8-2z" fill="currentColor" stroke="none"/><path d="M10 7v6M20 8v4M190 7v6M180 8v4"/></svg>',
  end: '<svg class="orn en" viewBox="0 0 120 30" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linecap="round"><path d="M60 28c0-12-12-20-26-18-12 2-14 14-5 15 7 1 7-9 0-8M60 28c0-12 12-20 26-18 12 2 14 14 5 15-7 1-7-9 0-8"/><path d="M60 2c4 5 4 9 0 14-4-5-4-9 0-14z" fill="currentColor"/><path d="M4 14h20M96 14h20"/></svg>',
  corner: '<svg class="orn co" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linecap="round"><path d="M2 46V8c0-4 2-6 6-6h38M7 46V13c0-4 2-6 6-6h33"/><path d="M12 30c0-10 8-18 18-18M12 30c5 1 9-2 9-6M30 12c1 5-2 9-6 9M13 13l9 9"/><path d="M22 22l5 1 1 5-5-1z" fill="currentColor"/></svg>'
};
/* the seal: a poured edge, a pressed ring, a lamp */
function seal(cls = '') {
  const r = rnd(5), n = 22; let pts = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, q = 44 + r() * 5 + (i % 7 === 2 ? 4 : 0); pts.push([50 + q * Math.cos(a), 50 + q * Math.sin(a)]); }
  let d = ''; pts.forEach((p, i) => { const q = pts[(i + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; d += (i ? '' : `M${f1((pts[n - 1][0] + p[0]) / 2)} ${f1((pts[n - 1][1] + p[1]) / 2)}`) + `Q${f1(p[0])} ${f1(p[1])} ${f1(m[0])} ${f1(m[1])}`; });
  let rays = ''; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; rays += `M${f1(50 + 31 * Math.cos(a))} ${f1(50 + 31 * Math.sin(a))}L${f1(50 + 35 * Math.cos(a))} ${f1(50 + 35 * Math.sin(a))}`; }
  return `<svg class="seal ${cls}" viewBox="-4 -4 108 108" aria-hidden="true"><path d="${d}z" fill="#a51d15"/><path d="M14 38C20 18 40 8 58 11M12 46l-1 8" fill="none" stroke="#e0685a" stroke-width="2.200" stroke-linecap="round"/><path d="M86 62C80 82 62 92 44 89M89 50l-1 6" fill="none" stroke="#4d0a07" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="37" fill="none" stroke="#5f0e09" stroke-width="2"/><circle cx="51" cy="51" r="37" fill="none" stroke="#d1493c" stroke-width=".8"/><path d="${rays}" stroke="#5f0e09" stroke-width="1.500"/><g transform="translate(26 24) scale(.75)" fill="none" stroke="#5a0d08" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"><path d="${I.lamp.o}"/><path d="${I.lamp.s}" fill="#5a0d08" stroke="none"/></g></svg>`;
}
function moon(n) { // from the half to the full moon, engraved with rays
  const k = Math.max(0, Math.min(1, (n - 1) / 6)), x = 32 - 34 * k + (k === 1 ? -20 : 0); let ray = ''; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, q = i % 2 ? 30 : 27; ray += `M${f1(32 + 23 * Math.cos(a))} ${f1(32 + 23 * Math.sin(a))}L${f1(32 + q * Math.cos(a))} ${f1(32 + q * Math.sin(a))}`; }
  const id = 'm' + (++uid), dark = k >= 1 ? '' : `M32 12a20 20 0 0 0 0 40a${f1(Math.max(.1, 20 * Math.abs(1 - 2 * k * .5 - .5) * 2))} 20 0 0 ${k < .5 ? 0 : 1} 0-40z`;
  return `<svg class="ico" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"><path d="${ray}" stroke-width="1.100"/><path d="${circle(32, 32, 20)}"/>${dark ? hatch(dark, 30, 2.6, 2) : ''}<path d="M38 24a4 4 0 1 0 .1 0M43 38a2.500 2.500 0 1 0 .1 0M36 42a1.500 1.500 0 1 0 .1 0" stroke-width="1"/></svg>`;
}
function stamp(text, sub = '') {
  const w = Math.max(150, text.length * 25 + 50), id = 'st' + (++uid);
  return `<svg class="stampmark" viewBox="0 0 ${w} 84" role="img" aria-label="${text}"><defs><filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".09 .13" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 6.100"/><feComposite in="SourceGraphic" operator="in"/></filter></defs><path d="M2 2h${w - 4}v80H2z" fill="#0b0a09"/><g filter="url(#${id})" fill="none" stroke="currentColor"><rect x="5" y="5" width="${w - 10}" height="74" stroke-width="5"/><rect x="12" y="12" width="${w - 24}" height="60" stroke-width="1.600"/><text x="${w / 2}" y="${sub ? 46 : 56}" text-anchor="middle" fill="currentColor" stroke="none" font-size="${sub ? 36 : 42}" class="st1">${text}</text>${sub ? `<text x="${w / 2}" y="66" text-anchor="middle" fill="currentColor" stroke="none" font-size="17" class="st2">${sub}</text>` : ''}</g></svg>`;
}
/* paper: short fibres and specks, tiled. No filters, so it costs nothing to scroll */
function paper(seed = 3, dark) {
  const r = rnd(seed), c = dark ? '233,224,203' : '60,44,20', s = 340; let a = '', b = '';
  for (let i = 0; i < 90; i++) { const x = r() * s, y = r() * s, t = r() * 6.28, l = 3 + r() * 9; a += `M${f1(x)} ${f1(y)}q${f1(Math.cos(t) * l)} ${f1(Math.sin(t) * l)} ${f1(Math.cos(t + .8) * l * 1.5)} ${f1(Math.sin(t + .8) * l * 1.5)}`; }
  for (let i = 0; i < 130; i++) b += `M${f1(r() * s)} ${f1(r() * s)}h.1`;
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><g fill="none" stroke-linecap="round"><path d="${a}" stroke="rgba(${c},.13)" stroke-width=".7"/><path d="${b}" stroke="rgba(${c},.3)" stroke-width="1.1"/></g></svg>`)}")`;
}
function edge(seed = 1, side = 'all', depth = 3) { // side: any of t r b l
  const r = rnd(seed), has = s => side === 'all' || side.includes(s), n = 26, p = [], q = s => has(s) ? f1(r() * depth) : 0;
  for (let i = 0; i <= n; i++) p.push(`${f1(i / n * 100)}% ${q('t')}px`); for (let i = 1; i < n; i++) p.push(`calc(100% - ${q('r')}px) ${f1(i / n * 100)}%`);
  for (let i = n; i >= 0; i--) p.push(`${f1(i / n * 100)}% calc(100% - ${q('b')}px)`); for (let i = n - 1; i > 0; i--) p.push(`${q('l')}px ${f1(i / n * 100)}%`); return `polygon(${p.join(',')})`;
}
/* frames for css border-image: printed labels (12 px corners) and cards */
function frames() {
  const u = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`, svg = (n, b) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}">${b}</svg>`;
  const lab = (bg, ln) => u(svg(40, `<path d="M9 1h22a8 8 0 0 0 8 8v22a8 8 0 0 0-8 8H9a8 8 0 0 0-8-8V9a8 8 0 0 0 8-8z" fill="${bg}" stroke="${ln}" stroke-width="1.6"/><path d="M12 4.500h16a11 11 0 0 0 7.500 7.500v16a11 11 0 0 0-7.500 7.500H12a11 11 0 0 0-7.500-7.500V12a11 11 0 0 0 7.500-7.500z" fill="none" stroke="${ln}" stroke-width=".7" opacity=".7"/>`));
  const crd = (bg, ln) => u(svg(56, `<path d="M1 1h54v54H1z" fill="${bg}" stroke="${ln}" stroke-width="2"/><path d="M5 5h46v46H5z" fill="none" stroke="${ln}" stroke-width=".8"/>${[0, 90, 180, 270].map(a => `<g transform="rotate(${a} 28 28)" fill="${ln}"><path d="M5 5h7a7 7 0 0 1-7 7z"/></g>`).join('')}`));
  const big = ln => u(svg(90, `<g fill="none" stroke="${ln}"><path d="M2 2h86v86H2z" stroke-width="2"/><path d="M7 22V7h15M68 7h15v15M83 68v15H68M22 83H7V68M22 7h46M83 22v46M68 83H22M7 68V22" stroke-width=".8"/>${[0, 90, 180, 270].map(a => `<g transform="rotate(${a} 45 45)" stroke-width="1" stroke-linecap="round"><path d="M11 24c0-8 5-13 13-13M11 24c4 0 6-3 5-6M24 11c0 4-3 6-6 5M11 11l8 8"/><path d="M19 19l4 1 1 4-4-1z" fill="${ln}"/></g>`).join('')}</g>`));
  const p = I.hand; return { 'f-dark': lab('#0b0a09', '#e9e0cb'), 'f-off': lab('#0b0a09', '#7d7564'), 'f-bone': lab('#e9e0cb', '#0b0a09'), 'f-white': lab('#fffaf0', '#0b0a09'), 'f-paper': lab('#e8dfc6', '#1b160f'), 'f-ink': lab('#1b160f', '#e8dfc6'), 'c-paper': crd('#ddd2b5', '#1b160f'), 'c-white': crd('#f6eeda', '#1b160f'), 'c-paper2': crd('#e6dcc1', '#1b160f'), 'c-ink': big('#1b160f'),
    manicule: u(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 14 64 46" fill="none" stroke="#000" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"><path d="${p.o}"/><path d="${p.s}" fill="#000" stroke="none"/></svg>`) };
}
window.Icons = { frames, get, big, mark, rule: k => RULE[k] || RULE.line, seal, moon, stamp, paper, edge, has: id => !!find(id), ids: Object.keys(I) };
})();
