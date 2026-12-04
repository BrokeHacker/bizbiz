import { Painter } from '../pixel/painter';
import { PLACES } from '../data/places';

/**
 * Habillage des décors : tout ce qui rend un lieu vivant (objets, textures, lumières, désordre).
 * Purement visuel, peint une fois sous les meubles des dormeurs. Les objets restent dans les marges,
 * sur les murs et dans les allées pour ne pas gêner la lecture du jeu.
 */
type Box = { x0: number; y0: number; x1: number; y1: number };
let B: Box = { x0: 0, y0: 0, x1: 600, y1: 960 };
const K = 0x1a1530;
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pick = <T>(a: T[], i: number) => a[Math.floor(rnd(i) * a.length) % a.length];

/* ------------------------------------------------------------------ */
/* Petits objets réutilisables                                         */
/* ------------------------------------------------------------------ */
const glow = (p: Painter, x: number, y: number, r: number, c: number, a = 0.07) => { for (let k = 4; k >= 1; k--) p.circle(x, y, r * k / 4, c, a); };
const frame = (p: Painter, x: number, y: number, w: number, h: number, art: number[], fr = 0xc9a227) => {
  p.box(x, y, w, h, 2, fr); p.rect(x + 4, y + 4, w - 8, h - 8, art[0]);
  p.rect(x + 4, y + h * 0.55, w - 8, h * 0.45 - 4, art[1]); p.circle(x + w * 0.68, y + h * 0.35, Math.min(w, h) * 0.13, art[2] ?? 0xffe08a);
};
const poster = (p: Painter, x: number, y: number, w: number, h: number, bg: number, a: number, b: number, i = 0) => {
  p.box(x, y, w, h, 2, bg); p.rect(x + 5, y + 5, w - 10, h * 0.5, a);
  p.rect(x + 6, y + h * 0.62, w - 12, 4, b); p.rect(x + 6, y + h * 0.75, (w - 12) * 0.6, 4, b);
  if (i % 2) p.circle(x + w / 2, y + h * 0.3, w * 0.18, b); else p.shape(x + 6, y + 6, x + w - 6, y + h * 0.55, (xx, yy) => yy > y + h * 0.55 - (xx - x) * 0.5, b);
  p.rect(x + w / 2 - 2, y - 2, 4, 4, 0xd14b3a);
};
const plant = (p: Painter, x: number, y: number, s = 1, pot = 0xb5653a) => {
  p.ellipse(x + 4, y + 26 * s, 26 * s, 9 * s, 0, 0.25);
  p.box(x - 16 * s, y + 4 * s, 32 * s, 22 * s, 4, pot); p.rect(x - 16 * s, y + 4 * s, 32 * s, 5 * s, 0x000000, 0.18);
  for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.42; p.ellipse(x + Math.cos(a) * 22 * s, y - 4 * s + Math.sin(a) * 20 * s, 13 * s, 6 * s, k % 2 ? 0x3f8a46 : 0x5fae55, 1, a); }
  p.circle(x, y, 7 * s, 0x2f6b3a);
};
const tallPlant = (p: Painter, x: number, y: number) => {
  p.ellipse(x + 6, y + 30, 30, 10, 0, 0.25); p.box(x - 20, y, 40, 30, 6, 0xe8e2d6);
  for (let k = 0; k < 9; k++) { const a = rnd(k + x) * Math.PI * 2; p.ellipse(x + Math.cos(a) * 26, y - 14 + Math.sin(a) * 26, 18, 8, k % 2 ? 0x2f7a3a : 0x4e9a45, 1, a); }
};
const shirt = (p: Painter, x: number, y: number, c: number, r = 0) => {
  p.ellipse(x, y, 22, 15, c, 1, r); p.ellipse(x - 18 * Math.cos(r), y - 18 * Math.sin(r) + 4, 9, 6, c, 1, r + 0.6);
  p.ellipse(x + 3, y + 2, 14, 7, 0x000000, 0.18, r);
};
const sock = (p: Painter, x: number, y: number, c: number, r = 0) => { p.ellipse(x, y, 12, 5, c, 1, r); p.circle(x + Math.cos(r) * 10, y + Math.sin(r) * 10 + 3, 5, c); p.rect(x - 4, y - 2, 4, 4, 0xffffff, 0.5); };
const shoes = (p: Painter, x: number, y: number, c: number) => { for (const dx of [0, 18]) { p.box(x + dx, y + (dx ? 4 : 0), 13, 28, 6, c); p.rect(x + dx + 3, y + (dx ? 8 : 4), 7, 7, 0xffffff, 0.7); } };
const book = (p: Painter, x: number, y: number, c: number, open = false) => {
  if (open) { p.box(x, y, 40, 26, 2, 0xfdf6e3); p.rect(x + 19, y, 2, 26, 0x9a8a70); for (let k = 0; k < 4; k++) { p.rect(x + 4, y + 5 + k * 5, 12, 2, 0x9a8a70); p.rect(x + 24, y + 5 + k * 5, 12, 2, 0x9a8a70); } }
  else { p.box(x, y, 26, 34, 2, c); p.rect(x + 3, y, 3, 34, 0x000000, 0.25); p.rect(x + 10, y + 8, 12, 3, 0xffffff, 0.5); }
};
const stackBooks = (p: Painter, x: number, y: number, i: number) => { const cs = [0x8a1c2c, 0x3d6ea8, 0x2f8a4a, 0xc9a227, 0x5b4bb7]; for (let k = 0; k < 3; k++) p.box(x - k * 2, y - k * 9, 38 - k * 4, 9, 1, cs[(i + k) % 5]); };
const mug = (p: Painter, x: number, y: number, c: number, steam = false) => { p.circle(x, y, 9, c); p.circle(x, y, 6, 0x5a3a26); p.rect(x + 8, y - 3, 6, 6, c); if (steam) for (let k = 0; k < 3; k++) p.rect(x - 4 + k * 4, y - 18 - (k % 2) * 4, 2, 6, 0xffffff, 0.35); };
const can = (p: Painter, x: number, y: number, c: number) => { p.circle(x, y, 8, c); p.circle(x, y, 5, 0xbfc5cf); p.circle(x + 2, y - 1, 2, 0x5d6573); };
const paperBall = (p: Painter, x: number, y: number) => { p.circle(x, y, 7, 0xf4f1e8); p.rect(x - 3, y - 2, 6, 2, 0xcfc6b2); p.rect(x, y + 2, 4, 2, 0xcfc6b2); };
const bin = (p: Painter, x: number, y: number, c = 0x5d6573) => { p.circle(x, y, 18, K); p.circle(x, y, 15, c); p.circle(x, y, 11, 0x2a2638); paperBall(p, x - 3, y - 2); };
const outlet = (p: Painter, x: number, y: number) => { p.box(x, y, 14, 18, 2, 0xf0ece0); p.rect(x + 4, y + 5, 2, 4, K); p.rect(x + 9, y + 5, 2, 4, K); };
const radiator = (p: Painter, x: number, y: number, w: number) => { p.box(x, y, w, 30, 3, 0xe8e2d6); for (let xx = x + 6; xx < x + w - 4; xx += 10) p.rect(xx, y + 3, 4, 24, 0x000000, 0.12); };
const curtains = (p: Painter, x: number, y: number, w: number, h: number, c: number) => {
  for (const side of [x - 22, x + w + 4]) { p.rect(side, y - 8, 18, h + 30, c); for (let k = 0; k < 3; k++) p.rect(side + 3 + k * 5, y - 8, 2, h + 30, 0x000000, 0.18); }
  p.rect(x - 30, y - 12, w + 60, 6, 0x5b3a29);
};
const rug = (p: Painter, x: number, y: number, w: number, h: number, a: number, b: number) => {
  p.rect(x + 6, y + 6, w, h, 0x000000, 0.18); p.rect(x, y, w, h, a); p.rect(x + 10, y + 10, w - 20, h - 20, b);
  p.rect(x + 18, y + 18, w - 36, h - 36, a); for (let k = 0; k < 4; k++) p.rect(x + w / 2 - 30 + k * 18, y + h / 2 - 6, 10, 12, b);
  for (let xx = x + 4; xx < x + w; xx += 9) { p.rect(xx, y - 6, 3, 6, a); p.rect(xx, y + h, 3, 6, a); }
};
const dust = (p: Painter, y0: number, n: number, c = 0xffffff, a = 0.05) => {
  const w = B.x1 - B.x0, h = B.y1 - y0;
  for (let i = 0; i < n; i++) p.rect(B.x0 + rnd(i * 3.1) * w, y0 + rnd(i * 7.7) * h, 3, 3, c, a);
};
const cable = (p: Painter, pts: [number, number][], c = 0x222034) => { for (let i = 1; i < pts.length; i++) p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 3, c); };
const lightBeam = (p: Painter, x0: number, x1: number, y: number, len: number, slope: number, c = 0x9fc3ff, a = 0.06) =>
  p.shape(x0 - len, y, x1 + len, y + len, (xx, yy) => xx >= x0 + (yy - y) * slope && xx <= x1 + (yy - y) * slope, c, a);
const vignette = (p: Painter, a = 0.18) => { for (let k = 0; k < 5; k++) { const d = k * 14; p.rect(B.x0, B.y0, d + 14, B.y1 - B.y0, 0x000000, a / 5); p.rect(B.x1 - d - 14, B.y0, d + 14, B.y1 - B.y0, 0x000000, a / 5); } };
const clock = (p: Painter, x: number, y: number, r = 14) => { p.circle(x, y, r + 3, K); p.circle(x, y, r, 0xfdf6e3); p.line(x, y, x, y - r * 0.7, 3, K); p.line(x, y, x + r * 0.5, y + 2, 3, K); };
const lampPost = (p: Painter, x: number, y: number, c = 0xffd166) => { glow(p, x, y, 70, c, 0.05); p.circle(x, y, 13, K); p.circle(x, y, 10, c); p.circle(x - 3, y - 3, 4, 0xffffff, 0.7); };
const nightstand = (p: Painter, x: number, y: number, lamp: boolean, i: number) => {
  p.box(x, y, 52, 46, 4, 0x6b4423); p.rect(x + 4, y + 26, 44, 3, 0x000000, 0.25); p.rect(x + 22, y + 34, 8, 3, 0xc9a227);
  if (lamp) { glow(p, x + 26, y + 14, 54, 0xffd166, 0.05); p.circle(x + 26, y + 14, 12, K); p.circle(x + 26, y + 14, 10, 0xf3d27a); }
  else { p.box(x + 8, y + 8, 20, 14, 2, 0x222034); p.rect(x + 11, y + 11, 14, 8, 0xff5d73, 0.8); mug(p, x + 38, y + 16, pick([0xd14b3a, 0x3d6ea8, 0xfdf6e3], i)); }
};
const wardrobe = (p: Painter, x: number, y: number, w: number, h: number, c = 0x5b3a29) => {
  p.box(x, y, w, h, 3, c); p.rect(x + w / 2 - 1, y + 4, 3, h - 8, 0x000000, 0.35);
  p.rect(x + w / 2 - 10, y + h / 2 - 8, 4, 16, 0xc9a227); p.rect(x + w / 2 + 7, y + h / 2 - 8, 4, 16, 0xc9a227); p.rect(x, y, w, 6, 0xffffff, 0.08);
};
const string = (p: Painter, x0: number, x1: number, y: number, sag: number, cols: number[]) => {
  for (let x = x0; x < x1; x += 4) { const t = (x - x0) / (x1 - x0); p.rect(x, y + Math.sin(t * Math.PI) * sag, 4, 2, 0x222034); }
  let i = 0; for (let x = x0 + 16; x < x1; x += 30, i++) { const t = (x - x0) / (x1 - x0), yy = y + Math.sin(t * Math.PI) * sag + 4; glow(p, x, yy, 16, cols[i % cols.length], 0.08); p.circle(x, yy, 4, cols[i % cols.length]); }
};

/* ------------------------------------------------------------------ */
/* Décors                                                              */
/* ------------------------------------------------------------------ */
const D: Record<string, (p: Painter) => void> = {
  room(p) {
    curtains(p, 240, 96, 130, 48, 0x7a4a6c);
    lightBeam(p, 250, 360, 150, 360, 0.45, 0x9fc3ff, 0.05);
    frame(p, 60, 94, 56, 44, [0x3d6ea8, 0x2f8a4a, 0xffe08a]); frame(p, 130, 100, 40, 32, [0xd46a2f, 0x8a1c2c, 0xffd166]);
    frame(p, 400, 94, 60, 44, [0x1d3a5c, 0x3a5a3c, 0xfff6c8], 0xe8e2d6);
    outlet(p, 520, 124); radiator(p, 400, 118, 0);
    wardrobe(p, 506, 110, 84, 130);
    nightstand(p, 52, 210, false, 1); nightstand(p, 470, 470, true, 2);
    radiator(p, 18, 380, 70);
    shirt(p, 520, 640, 0x3d6ea8, 0.4); sock(p, 470, 700, 0xffffff, 1.2); sock(p, 92, 560, 0xff5d73, -0.4);
    shoes(p, 60, 900, 0x8a1c2c); stackBooks(p, 80, 470, 1); mug(p, 120, 476, 0xd14b3a);
    book(p, 390, 860, 0x3d6ea8, true); bin(p, 548, 880); paperBall(p, 520, 840);
    plant(p, 560, 300, 0.8); dust(p, 150, 60);
    cable(p, [[527, 142], [527, 160], [500, 190], [496, 214]]);
  },
  teen(p) {
    poster(p, 370, 92, 40, 54, 0xffd166, 0x5b4bb7, 0x1a1530, 2);
    poster(p, 186, 92, 40, 54, 0x7dffa8, 0x1a1530, 0xff5d73, 3);
    string(p, B.x0 + 10, B.x1 - 10, 54, 18, [0xff5d73, 0xffd166, 0x9be7ff, 0x7dffa8, 0xb39ddb]);
    p.rect(430, 186, 150, 4, 0xb39ddb, 0.9); glow(p, 505, 188, 60, 0xb39ddb, 0.04);
    p.circle(505, 300, 26, 0x222034); p.circle(505, 300, 20, 0xff5d73); p.rect(490, 276, 30, 10, 0x222034);
    cable(p, [[505, 250], [520, 270], [560, 300], [580, 340]]);
    // désordre
    p.box(40, 380, 70, 70, 2, 0xe0b071); p.rect(44, 384, 62, 62, 0xd49a54); p.circle(75, 415, 22, 0xe8a33d); for (let k = 0; k < 5; k++) p.circle(62 + (k * 11) % 30, 404 + (k * 7) % 24, 4, 0xc0392b);
    can(p, 130, 470, 0x2e7d32); can(p, 150, 482, 0xd14b3a); can(p, 520, 420, 0x3d6ea8);
    shirt(p, 520, 560, 0x222034, -0.3); shirt(p, 70, 900, 0xff5d73, 0.6); sock(p, 160, 880, 0xffffff, 0.3); sock(p, 560, 900, 0x222034, 1.5);
    shoes(p, 380, 880, 0xffffff);
    p.box(530, 640, 18, 90, 6, 0x8a5a2b); p.ellipse(539, 750, 26, 34, 0xd46a2f); p.circle(539, 750, 9, K); for (let k = 0; k < 4; k++) p.rect(533 + k * 3, 640, 1, 120, 0xfdf6e3, 0.6);
    p.box(20, 560, 32, 120, 10, 0x2f8a4a); p.circle(36, 575, 6, 0xbdbdbd); p.circle(36, 665, 6, 0xbdbdbd);
    p.box(250, 900, 90, 40, 6, 0x222034); p.rect(256, 906, 30, 28, 0x4fc3f7, 0.6); p.circle(318, 920, 8, 0xff5d73);
    dust(p, 150, 50, 0xb39ddb, 0.08);
  },
  tent(p) {
    // dehors : herbes, feu de camp, rochers
    glow(p, B.x0 + 20, 980, 160, 0xff8a3a, 0.06);
    for (const [x, y] of [[20, 300], [580, 600], [10, 760], [590, 200]]) { p.ellipse(x, y, 22, 14, 0x5d6573); p.ellipse(x - 4, y - 4, 14, 7, 0x8a96a8); }
    for (let i = 0; i < 20; i++) { const x = 60 + rnd(i) * 480, y = 140 + rnd(i + 9) * 760; p.rect(x, y, 3, 3, 0x3c1e0a, 0.18); }
    // intérieur : poches, lanterne, sac, gourde, carte, chaussures
    p.rrect(80, 150, 70, 40, 8, 0x8a4a20); p.rrect(450, 150, 70, 40, 8, 0x8a4a20); p.rect(80, 150, 70, 6, 0x000000, 0.2); p.rect(450, 150, 70, 6, 0x000000, 0.2);
    p.line(300, 140, 300, 230, 3, 0x3c1e0a, 0.6); glow(p, 300, 235, 100, 0xffd166, 0.06); p.box(288, 228, 24, 30, 6, 0x5d6573); p.rect(292, 236, 16, 14, 0xffd166);
    p.box(470, 470, 60, 80, 12, 0x2f6b3a); p.rrect(478, 478, 44, 22, 6, 0x23552d); p.rect(486, 520, 28, 4, 0xc9a227);
    p.box(90, 520, 18, 46, 8, 0x3d6ea8); p.rect(92, 514, 14, 8, 0x222034);
    p.box(330, 730, 80, 56, 2, 0xe8dcb5); p.line(340, 740, 370, 770, 3, 0x3d6ea8); p.line(370, 770, 400, 750, 3, 0x3d6ea8); p.circle(395, 748, 5, 0xd14b3a);
    shoes(p, 420, 860, 0x5b3a29); shoes(p, 160, 870, 0x3b5d3a); sock(p, 200, 830, 0xffffff, 0.8);
    p.box(150, 440, 46, 18, 6, 0x222034); p.circle(196, 449, 9, 0xfff1c1); glow(p, 210, 449, 30, 0xfff1c1, 0.08);
    for (let i = 0; i < 6; i++) p.ellipse(120 + rnd(i * 4) * 360, 300 + rnd(i * 5) * 400, 6, 3, 0x2f6b3a, 0.6, rnd(i) * 3);
  },
  parents(p) {
    curtains(p, 400, 96, 120, 48, 0x6b4f8a); lightBeam(p, 410, 520, 150, 300, -0.3);
    frame(p, 120, 92, 80, 50, [0xf3d2c1, 0x9ccc65, 0xffd166], 0xe8e2d6); frame(p, 226, 96, 40, 40, [0xbfe7ff, 0x9be7ff, 0xfff6c8], 0xe8e2d6);
    p.box(40, 110, 60, 34, 3, 0xfdf6e3); for (let k = 0; k < 5; k++) p.rect(46 + k * 10, 96 - (k % 2) * 6, 6, 14, pick([0xff8a9a, 0x9be7ff, 0xffd166], k));
    wardrobe(p, 500, 110, 90, 150, 0xe8e2d6);
    // table à langer, couches, jouets, veilleuse
    p.box(470, 360, 110, 70, 4, 0xfdf6e3); p.rrect(480, 368, 90, 52, 10, 0x9be7ff); for (let k = 0; k < 3; k++) p.box(482 + k * 30, 440, 24, 18, 3, 0xffffff);
    glow(p, 70, 700, 70, 0xffb3c7, 0.06); p.circle(70, 700, 12, K); p.circle(70, 700, 9, 0xffb3c7);
    p.circle(180, 860, 14, 0xff8a5c); p.circle(176, 856, 5, 0xffffff, 0.5); p.box(520, 820, 26, 26, 4, 0x7dd3fc); p.rect(528, 826, 10, 10, 0xffffff, 0.7);
    p.box(420, 880, 60, 40, 6, 0xfdf6e3); p.rect(426, 886, 48, 8, 0xff8a9a); for (let k = 0; k < 4; k++) p.circle(434 + k * 12, 904, 4, pick([0xffd166, 0x7dffa8, 0x9be7ff, 0xff8a9a], k));
    shirt(p, 560, 560, 0xb39ddb, 0.8); sock(p, 70, 560, 0xff8a9a, 0.2); p.box(36, 300, 40, 56, 6, 0xd9d4c7); p.rect(40, 296, 32, 8, 0xbfb9a8);
    mug(p, 410, 256, 0xfdf6e3, true); stackBooks(p, 120, 520, 3);
  },
  building(p) {
    for (let f = 0; f < 4; f++) {
      const top = 172 + f * 190;
      for (let k = 0; k < 2; k++) {
        const x = k ? 303 : 26, i = f * 2 + k;
        // rideaux, cadres, lampe, plante, tapis
        const wx = k ? x + 200 : x + 18;
        p.rect(wx - 6, top + 10, 6, 38, pick([0x8a1c2c, 0x3d6ea8, 0x7a4a6c, 0x2f8a4a], i)); p.rect(wx + 52, top + 10, 6, 38, pick([0x8a1c2c, 0x3d6ea8, 0x7a4a6c, 0x2f8a4a], i));
        frame(p, k ? x + 20 : x + 200, top + 14, 40, 30, [pick([0x3d6ea8, 0xd46a2f, 0x5b4bb7], i), pick([0x2f8a4a, 0x8a1c2c, 0xc9a227], i + 1)], 0xe8e2d6);
        p.rect(x + 100, top + 6, 3, 20, 0x222034); glow(p, x + 101, top + 30, 44, 0xffd166, 0.05); p.ellipse(x + 101, top + 28, 14, 7, 0xffd166);
        if (i % 3 === 0) plant(p, k ? x + 250 : x + 14, top + 140, 0.55);
        if (i % 3 === 1) { stackBooks(p, k ? x + 236 : x + 6, top + 160, i); }
        if (i % 3 === 2) { sock(p, k ? x + 246 : x + 22, top + 150, 0xffffff, 0.4); shirt(p, k ? x + 236 : x + 30, top + 120, pick([0xff5d73, 0x4fc3f7], i), 0.3); }
      }
      // escalier / palier
      for (let s = 0; s < 4; s++) p.rect(297, top + 30 + s * 30, 6, 3, 0x000000, 0.2);
    }
    // antenne, gouttière, chat sur le toit
    p.line(170, 150, 170, 96, 3, 0x9aa3b0); p.line(150, 104, 190, 104, 3, 0x9aa3b0); p.line(156, 114, 184, 114, 3, 0x9aa3b0);
    p.ellipse(360, 136, 14, 9, 0x222034); p.circle(372, 128, 7, 0x222034); p.rect(368, 120, 3, 5, 0x222034); p.rect(375, 120, 3, 5, 0x222034); p.rect(370, 127, 2, 2, 0xffd166); p.rect(375, 127, 2, 2, 0xffd166);
  },

  bus(p) {
    // éclairage de rue qui défile + pubs + barres de maintien + boutons stop
    for (let y = 230; y < B.y1; y += 256) { p.rect(B.x0, y, 56 - B.x0, 40, 0xffd166, 0.06); p.rect(544, y + 120, B.x1 - 544, 40, 0xffd166, 0.06); }
    for (let x = 96; x < 520; x += 104) { const c = pick([0xff5d73, 0x4fc3f7, 0x7dffa8, 0xffd166], x); p.box(x, 132, 84, 16, 2, 0xfdf6e3); p.rect(x + 4, 136, 30, 8, c); p.rect(x + 40, 138, 36, 3, K); }
    for (let y = 300; y < B.y1; y += 128) { p.circle(300, y, 7, K); p.circle(300, y, 5, 0xbfc5cf); p.circle(298, y - 2, 2, 0xffffff); }
    for (let y = 290; y < B.y1; y += 128) { p.box(88, y, 10, 10, 2, 0xd14b3a); p.box(502, y + 40, 10, 10, 2, 0xd14b3a); }
    p.box(500, 220, 26, 34, 3, 0xffc94a); p.rect(504, 224, 18, 12, 0x222034); p.rect(507, 240, 12, 3, K);
    p.box(250, 140, 100, 18, 2, 0x111111); for (let k = 0; k < 9; k++) p.rect(256 + k * 10, 145, 6, 8, 0xff8a3a);
    // sol : taches, tickets, canette
    for (let i = 0; i < 14; i++) p.circle(100 + rnd(i) * 400, 300 + rnd(i + 3) * 640, 3, 0x2a2f3a);
    p.box(286, 540, 14, 8, 1, 0xfdf6e3); p.box(310, 780, 14, 8, 1, 0xfdf6e3); can(p, 290, 650, 0xd14b3a);
    p.box(100, 166, 6, 30, 1, 0xd14b3a); p.rect(98, 168, 10, 10, 0xd14b3a); // marteau de secours
    vignette(p, 0.22);
  },
  classroom(p) {
    // murs : alphabet, carte du monde, affiches, porte-manteaux
    for (let k = 0; k < 10; k++) { p.box(B.x0 + 4 < 20 ? 20 + k * 11 : 20 + k * 11, 56, 9, 12, 1, pick([0xff5d73, 0xffd166, 0x4fc3f7, 0x7dffa8], k)); }
    p.box(480, 50, 100, 40, 2, 0x9fd3ff); p.ellipse(505, 68, 14, 10, 0x7dbf6a); p.ellipse(540, 64, 18, 12, 0x7dbf6a); p.ellipse(562, 76, 8, 6, 0x7dbf6a);
    p.rect(470, 96, 4, 40, 0x5b3a29); for (let k = 0; k < 3; k++) { p.circle(480 + k * 20, 140 - 4, 4, 0x5b3a29); }
    p.rect(B.x0, 147, B.x1 - B.x0, 3, 0xffffff, 0.15);
    // bureau du prof : pommes, livres, globe, stylo
    p.circle(220, 220, 0, 0); stackBooks(p, 330, 216, 2); p.circle(206, 266, 9, 0xd14b3a); p.rect(205, 254, 3, 5, 0x5b3a29);
    p.circle(420, 230, 16, 0x3d6ea8); p.ellipse(415, 226, 7, 5, 0x7dbf6a); p.rect(418, 246, 4, 10, 0x5b3a29); p.rect(410, 254, 20, 4, 0x5b3a29);
    // fenêtres : rebord + plantes
    for (let y = 190; y < B.y1; y += 150) { p.rect(B.x0, y + 90, 40 - B.x0 + 4, 6, 0xfdf6e3); plant(p, 22, y + 72, 0.45); }
    // pupitres : trousses, cahiers, crayons, sacs suspendus
    PLACES.classroom.spots.forEach((s, i) => {
      p.rect(s.x - 34, s.y - 50, 26, 3, pick([0xd14b3a, 0x3d6ea8, 0x2f8a4a, 0xc9a227], i)); p.rect(s.x + 14, s.y - 44, 3, 14, 0xffd166);
      p.box(s.x + 36, s.y + 14, 22, 30, 6, pick([0xff5d73, 0x4fc3f7, 0x7dffa8, 0xffd166, 0xb39ddb], i)); p.rect(s.x + 40, s.y + 20, 14, 6, 0x000000, 0.2);
      if (i % 3 === 0) paperBall(p, s.x - 44, s.y + 56);
    });
    bin(p, 560, 900, 0x3d6ea8); paperBall(p, 530, 880); paperBall(p, 515, 905);
    p.box(520, 300, 60, 120, 3, 0x8a5a2b); for (let y = 310; y < 410; y += 26) p.rect(526, y, 48, 3, 0x5b3a29); for (let k = 0; k < 8; k++) p.rect(528 + (k % 4) * 11, 314 + Math.floor(k / 4) * 26, 8, 18, pick([0x8a1c2c, 0x3d6ea8, 0x2f8a4a, 0xc9a227], k));
    dust(p, 150, 40, 0xffffff, 0.12);
  },
  restaurant(p) {
    // lustres et lumière chaude, tableaux, ardoise du menu, comptoir
    for (const [x, y] of [[170, 440], [430, 440], [170, 680], [430, 680]]) glow(p, x, y, 90, 0xffb34a, 0.035);
    frame(p, 380, 94, 52, 44, [0x5a2a1a, 0x8a5a2b, 0xffd166]);
    p.box(B.x0 + 8 < 0 ? 4 : 4, 180, 30, 520, 2, 0x4a2a1a); p.rect(10, 190, 18, 500, 0x2a1a12);
    for (let y = 200; y < 680; y += 26) p.circle(19, y, 6, pick([0x5a0d16, 0x2f5a3c, 0x8a1c2c], y));
    p.box(548, 200, 44, 70, 2, 0x222a22); p.rect(554, 210, 30, 3, 0xffffff, 0.6); p.rect(554, 222, 22, 3, 0xffffff, 0.6); p.rect(554, 234, 26, 3, 0xffffff, 0.6); p.rect(554, 246, 18, 3, 0xffd166, 0.7);
    // nappes : carreaux rouges sur le bord, bouteilles, pain, sel/poivre
    for (const [x, y] of [[170, 320], [430, 320], [170, 560], [430, 560], [170, 800], [430, 800]]) {
      p.ring(x, y, 57, 3, 0xd14b3a, 0.7, 8);
      p.box(x - 6, y + 2, 10, 24, 3, 0x2f5a3c); p.rect(x - 4, y - 4, 6, 6, 0x2f5a3c); p.rect(x - 4, y + 10, 6, 8, 0xfdf6e3);
      p.ellipse(x + 14, y + 16, 9, 6, 0xd9a35a); p.circle(x - 16, y + 16, 3, 0xffffff); p.circle(x - 10, y + 18, 3, 0x222034);
    }
    // passe-plat / porte cuisine avec hublot, chariot, porte-manteau
    p.box(250, B.y1 - 30, 100, 30, 2, 0x5b3a29); p.circle(300, B.y1 - 16, 8, 0x9fd3ff, 0.7);
    p.box(530, 860, 50, 30, 4, 0xbfc5cf); p.rect(534, 866, 42, 3, 0x8a96a8); p.circle(540, 896, 5, K); p.circle(570, 896, 5, K);
    p.circle(50, 760, 14, 0x5b3a29); p.line(50, 760, 50, 720, 4, 0x5b3a29); p.ellipse(58, 730, 12, 18, 0x8a1c2c); p.ellipse(40, 736, 10, 16, 0x3d6ea8);
    for (let i = 0; i < 6; i++) p.circle(120 + rnd(i) * 380, 420 + rnd(i * 2) * 500, 3, 0xd9a35a, 0.8);
    vignette(p, 0.2);
  },
  cinema(p) {
    // rideaux de scène, faisceau du projecteur, appliques, panneaux sortie, marches lumineuses
    for (const side of [0, 1]) { const x = side ? 562 : B.x0; p.rect(x, 120, side ? B.x1 - 562 : 38 - B.x0, 110, 0x7a0f1c); for (let k = 0; k < 4; k++) p.rect((side ? 566 : 10) + k * 8, 120, 3, 110, 0x000000, 0.25); }
    lightBeam(p, 280, 320, 200, 760, 0, 0xdfe8ff, 0.02); p.shape(140, 180, 460, 960, (x, y) => Math.abs(x - 300) < (960 - y) * 0.2, 0xdfe8ff, 0.025);
    for (let y = 320; y < B.y1; y += 160) { p.ellipse(B.x0 + 14, y, 8, 18, 0xffb34a, 0.6); glow(p, B.x0 + 14, y, 40, 0xffb34a, 0.05); }
    p.box(560, 300, 36, 16, 2, 0x2e7d32); glow(p, 578, 308, 30, 0x7dffa8, 0.06);
    for (let y = 370; y < B.y1; y += 128) for (let x = 20; x < 580; x += 86) p.rect(x, y + 58, 10, 3, 0xffe08a, 0.4);
    // gobelets et pop-corn renversé
    PLACES.cinema.spots.forEach((s, i) => { if (i % 2 === 0) { p.circle(s.x + 38, s.y - 30, 6, 0xd14b3a); p.rect(s.x + 34, s.y - 34, 8, 2, 0xffffff); } });
    for (let i = 0; i < 26; i++) p.circle(40 + rnd(i) * 520, 380 + rnd(i + 11) * 560, 3, i % 4 ? 0xfff1c1 : 0xffd166, 0.9);
    p.box(300, 900, 22, 28, 2, 0xd14b3a); for (let k = 0; k < 4; k++) p.rect(302 + k * 5, 900, 2, 28, 0xffffff); for (let k = 0; k < 4; k++) p.circle(304 + k * 5, 896, 4, 0xfff1c1);
    vignette(p, 0.3);
  },
  library(p) {
    // échelle, chariot de livres, globe, panneau SILENCE, piles, tapis
    p.line(60, 200, 80, 560, 4, 0x8a5a2b); p.line(84, 200, 104, 560, 4, 0x8a5a2b); for (let y = 220; y < 560; y += 30) p.line(60 + (y - 200) / 18, y, 84 + (y - 200) / 18, y, 3, 0x8a5a2b);
    p.box(470, 840, 70, 46, 3, 0x6b4423); for (let k = 0; k < 6; k++) p.rect(474 + k * 11, 828, 8, 18, pick([0x8a1c2c, 0x3d6ea8, 0x2f8a4a, 0xc9a227], k)); p.circle(478, 892, 6, K); p.circle(532, 892, 6, K);
    p.circle(110, 880, 22, 0x3d6ea8); p.ellipse(104, 874, 9, 7, 0x7dbf6a); p.ellipse(118, 888, 6, 4, 0x7dbf6a); p.ring(110, 880, 25, 3, 0xc9a227, 1, 0, 0, Math.PI); p.rect(106, 904, 8, 16, 0x5b3a29);
    p.box(400, 186, 120, 34, 2, 0xfdf6e3); p.rect(410, 196, 100, 4, 0x8a1c2c); p.rect(410, 206, 70, 4, 0x8a1c2c);
    for (const [x, y] of [[165, 360], [435, 360], [165, 640], [435, 640]]) { stackBooks(p, x - 100, y - 30, x + y); book(p, x + 60, y - 36, pick([0x8a1c2c, 0x3d6ea8], x), false); paperBall(p, x - 20, y + 30); }
    rug(p, 180, 760, 240, 90, 0x6b2a2a, 0x8a4a2a);
    for (let i = 0; i < 8; i++) book(p, 130 + rnd(i) * 340, 230 + rnd(i * 3) * 30 + (i % 2) * 520, pick([0x8a1c2c, 0x3d6ea8, 0x2f8a4a, 0xc9a227, 0x5b4bb7], i), i % 3 === 0);
    dust(p, 150, 70, 0xffe08a, 0.08); vignette(p, 0.25);
  },
  office(p) {
    // néons, tableau blanc avec post-its, imprimante, machine à café, câbles, plantes
    for (const x of [150, 400]) for (const y of [380, 620, 860]) { p.rect(x - 60, y, 120, 6, 0xfdf6e3, 0.25); glow(p, x, y, 80, 0xdfe8ff, 0.025); }
    p.box(100, 40, 120, 50, 2, 0xffffff); p.rect(110, 50, 60, 3, 0x3d6ea8); p.rect(110, 60, 80, 3, 0x3d6ea8); p.line(176, 74, 210, 54, 3, 0xd14b3a);
    for (let k = 0; k < 4; k++) p.rect(230 + k * 16, 50 + (k % 2) * 14, 12, 12, pick([0xffd166, 0xff8a9a, 0x7dffa8, 0x9be7ff], k));
    p.box(B.x0 + 10 < 0 ? 12 : 12, 640, 52, 40, 3, 0xbfc5cf); p.rect(18, 636, 40, 6, 0xffffff); p.rect(22, 650, 30, 8, 0x222034);
    p.box(540, 400, 44, 56, 3, 0x222034); p.rect(546, 408, 32, 14, 0x4fa8e0, 0.6); mug(p, 562, 440, 0xfdf6e3, true);
    tallPlant(p, 560, 880); tallPlant(p, 40, 380);
    for (const [x, y] of [[150, 470], [400, 470], [150, 760], [400, 760]]) {
      p.rect(x - 30, y - 20, 8, 8, 0xffd166); p.rect(x + 20, y + 14, 8, 8, 0xff8a9a); mug(p, x - 60, y - 22, pick([0xd14b3a, 0x3d6ea8, 0xfdf6e3], x), x % 3 === 0);
      p.rect(x + 54, y - 30, 22, 14, 0xffffff); p.rect(x + 50, y + 18, 26, 16, 0xfdf6e3); plant(p, x + 70, y - 4, 0.35);
      cable(p, [[x, y + 40], [x + 10, y + 46], [x - 20, y + 50], [x - 60, y + 46]]);
    }
    p.box(360, 860, 120, 70, 4, 0x8a96a8); p.rect(366, 866, 108, 6, 0x000000, 0.2); p.rect(366, 880, 108, 6, 0x000000, 0.2); p.rect(366, 894, 108, 6, 0x000000, 0.2);
    bin(p, 240, 900); dust(p, 150, 30);
  },
  plane(p) {
    // moquette de l'allée, lumières de sol, rideau de galley, hublots avec volets, tablettes, couvertures
    for (let y = 300; y < B.y1; y += 18) for (let x = 266; x < 334; x += 18) p.rect(x + ((y / 18) % 2) * 9, y, 4, 4, 0x3d4a80, 0.6);
    for (let y = 300; y < B.y1; y += 40) { p.rect(264, y, 4, 8, 0xffd166, 0.7); p.rect(332, y, 4, 8, 0xffd166, 0.7); }
    p.rect(110, 250, 380, 14, 0x8a96a8); for (let x = 114; x < 490; x += 14) p.rect(x, 252, 6, 10, 0x6b7a96);
    for (let y = 300; y < B.y1; y += 120) { p.ellipse(62, y, 6, 14, 0x9fd3ff, 0.25); p.ellipse(538, y, 6, 14, 0x9fd3ff, 0.25); p.rect(56, y - 14, 12, 8, 0xbfc5cf); p.rect(532, y - 14, 12, 8, 0xbfc5cf); }
    PLACES.plane.spots.forEach((s, i) => {
      p.rect(s.x - 14, s.y + 30, 28, 8, 0x222034); p.rect(s.x - 10, s.y + 32, 20, 4, 0x4fc3f7, 0.6);
      if (i % 3 === 0) { p.box(s.x - 26, s.y + 44, 22, 8, 1, 0x8a1c2c); }
      if (i % 4 === 1) mug(p, s.x + 22, s.y + 48, 0xfdf6e3);
    });
    p.box(270, 970, 60, 30, 2, 0xbfc5cf); p.box(84, 206, 16, 20, 2, 0x7dffa8);
    p.box(500, 206, 30, 14, 2, 0x2e7d32); glow(p, 515, 213, 28, 0x7dffa8, 0.06);
  },
  train(p) {
    // rideaux, porte-bagages, échelles, tablette avec bouteille, valises, lampe de lecture
    for (const [y0, y1] of [[160, 560], [584, 960]]) {
      const m = (y0 + y1) / 2;
      p.rect(38, m - 48, 8, 96, 0x8a1c2c); for (let k = 0; k < 3; k++) p.rect(38, m - 48 + k * 32, 8, 3, 0x000000, 0.3);
      p.box(60, y0 + 12, 220, 16, 2, 0x8a96a8); p.box(320, y0 + 12, 220, 16, 2, 0x8a96a8);
      p.box(70, y0 + 4, 60, 22, 4, pick([0x3d6ea8, 0xd46a2f, 0x2f8a4a], y0)); p.box(360, y0 + 2, 50, 26, 4, pick([0x8a1c2c, 0x5b4bb7], y0));
      p.box(270, m - 22, 60, 34, 3, 0x8a5a2b); p.box(282, m - 40, 10, 28, 4, 0x9fd3ff, K, 0.8); p.rect(284, m - 46, 6, 8, 0x2f5a3c); mug(p, 314, m - 18, 0xfdf6e3);
      p.box(290, y1 - 70, 20, 60, 2, 0x8a96a8); for (let y = y1 - 64; y < y1 - 14; y += 12) p.rect(292, y, 16, 3, 0x5d6573);
      for (const x of [70, 510]) { glow(p, x, m + 70, 40, 0xffd166, 0.05); p.circle(x, m + 70, 6, 0xffd166); }
      shoes(p, 250, y1 - 46, 0x5b3a29); shoes(p, 330, y0 + 60, 0x222034);
    }
    for (let y = B.y0; y < B.y1; y += 70) p.rect(B.x0, y, 40 - B.x0 - 4, 3, 0xffffff, 0.08);
    vignette(p, 0.25);
  },
  colo(p) {
    // casiers, banderole, valises, lampes de poche, BD, chaussettes, corde à linge, peluches
    for (let k = 0; k < 4; k++) { p.box(490 + (k % 2) * 46, 96 - 8 + Math.floor(k / 2) * 0, 42, 50, 2, pick([0x3d6ea8, 0x2f8a4a, 0xd14b3a, 0xc9a227], k)); p.rect(494 + (k % 2) * 46, 100, 34, 3, 0x000000, 0.3); p.circle(520 + (k % 2) * 46, 124, 3, 0xffffff); }
    p.box(60, 130, 170, 18, 2, 0xfdf6e3); p.rect(70, 134, 150, 10, 0xff5d73, 0.5);
    p.line(B.x0, 196, B.x1, 186, 2, 0xe8e2d6); for (let k = 0; k < 6; k++) { const x = 40 + k * 90; p.rect(x, 188, 22, 18, pick([0xff5d73, 0x4fc3f7, 0xffd166, 0x7dffa8], k)); p.rect(x + 4, 186, 3, 4, 0x8a5a2b); }
    PLACES.colo.spots.forEach((s, i) => {
      const x = s.x + 100 * s.dir!;
      if (i % 2 === 0) sock(p, s.x - 40, s.y + 66, pick([0xffffff, 0xff5d73, 0x4fc3f7], i), rnd(i) * 3);
      if (i % 3 === 0) { p.box(x - 14, s.y + 60, 28, 10, 3, 0x222034); p.circle(x + 16, s.y + 65, 5, 0xfff1c1); }
      if (i % 3 === 1) book(p, s.x + 20, s.y + 60, pick([0xffd166, 0xff5d73], i));
      if (i % 4 === 2) { p.circle(s.x - 70 * s.dir!, s.y + 70, 10, 0xc9a26b); p.circle(s.x - 76 * s.dir!, s.y + 62, 4, 0xc9a26b); p.circle(s.x - 64 * s.dir!, s.y + 62, 4, 0xc9a26b); }
    });
    for (let k = 0; k < 3; k++) p.box(260 + k * 30, 900 - k * 4, 26, 40, 4, pick([0xd46a2f, 0x3d6ea8, 0x8a1c2c], k));
    for (let i = 0; i < 10; i++) { const x = 230 + rnd(i) * 140, y = 220 + rnd(i * 2) * 640; p.rect(x, y, 8, 5, pick([0xff5d73, 0xffd166, 0x7dffa8, 0x4fc3f7], i)); }
    dust(p, 150, 40);
  },
  beach(p) {
    // bateaux, mouettes, rochers, coquillages, traces de pas, seaux, glacière, palmier, planche de surf
    p.shape(90, 80, 170, 120, (x, y) => y > 100 && Math.abs(x - 130) < 40 - (y - 100), 0xfdf6e3); p.rect(128, 52, 3, 48, 0x5b3a29); p.shape(131, 54, 166, 96, (x, y) => x - 131 < (y - 54) * 0.8, 0xffffff);
    p.ellipse(440, 150, 26, 8, 0xd14b3a); p.rect(436, 126, 3, 22, 0x5b3a29); p.shape(439, 126, 464, 146, (x, y) => x - 439 < (y - 126) * 1.1, 0xffd166);
    for (const [x, y] of [[300, 60], [330, 74], [210, 120]]) { p.line(x - 8, y, x, y + 4, 3, 0xffffff); p.line(x, y + 4, x + 8, y, 3, 0xffffff); }
    for (const [x, y] of [[B.x0 + 20, 262], [B.x1 - 20, 300]]) { p.ellipse(x, y, 40, 22, 0x6b7a8a); p.ellipse(x - 6, y - 6, 24, 10, 0x8a96a8); }
    for (let i = 0; i < 18; i++) { const x = 60 + rnd(i) * 480, y = 300 + rnd(i + 5) * 640; if (i % 3) p.circle(x, y, 4, 0xfdf6e3); else p.shape(x - 6, y - 6, x + 6, y + 6, (xx, yy) => Math.hypot(xx - x, yy - y) < 6 && yy < y + 2, 0xff8a9a); }
    for (let k = 0; k < 9; k++) { const x = 280 + Math.sin(k * 0.9) * 26, y = 300 + k * 64; p.ellipse(x - 8, y, 5, 8, 0xc9a86a, 0.8); p.ellipse(x + 8, y + 28, 5, 8, 0xc9a86a, 0.8); }
    p.box(40, 830, 30, 26, 4, 0xff5d73); p.rect(36, 826, 38, 6, 0xd14b3a); p.line(44, 826, 56, 812, 2, 0x222034); p.line(56, 812, 68, 826, 2, 0x222034);
    p.box(540, 560, 54, 40, 4, 0x4fc3f7); p.rect(540, 560, 54, 10, 0xffffff); p.rect(560, 576, 14, 4, 0x222034);
    p.ellipse(56, 420, 18, 70, 0xffd166, 1, 0.2); p.ellipse(56, 420, 6, 60, 0xd14b3a, 1, 0.2);
    p.box(470, 900, 50, 40, 8, 0x3d6ea8); p.rect(476, 906, 38, 8, 0xffffff, 0.5);
    p.line(B.x1 - 30, 960, B.x1 - 50, 760, 8, 0x8a5a2b); for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.6; p.ellipse(B.x1 - 50 + Math.cos(a) * 40, 760 + Math.sin(a) * 26, 44, 9, 0x2f8a4a, 1, a); }
    p.ellipse(240, 940, 30, 10, 0xc9a86a); p.box(226, 914, 28, 26, 2, 0xd9b878); p.rect(226, 908, 4, 6, 0xd9b878); p.rect(238, 908, 4, 6, 0xd9b878); p.rect(250, 908, 4, 6, 0xd9b878); p.rect(239, 900, 2, 10, 0x222034); p.rect(241, 900, 8, 5, 0xd14b3a);
  },
  living(p) {
    frame(p, 440, 94, 44, 50, [0x8a5a2b, 0xc9a227, 0xfff6c8]);
    clock(p, 160, 112, 14);
    glow(p, 300, 150, 120, 0x9fd3ff, 0.03);
    p.line(560, 580, 560, 470, 4, 0x222034); p.ellipse(560, 466, 22, 12, 0xf3d27a); glow(p, 560, 480, 80, 0xffd166, 0.05); p.circle(560, 584, 14, 0x222034);
    tallPlant(p, 40, 880); plant(p, 400, 180, 0.6);
    p.box(130, 440, 50, 50, 4, 0x5b3a29); mug(p, 150, 460, 0xfdf6e3, true); p.rect(160, 470, 14, 6, 0x222034);
    p.box(470, 640, 50, 40, 4, 0x5b3a29); stackBooks(p, 478, 660, 4);
    p.box(250, 712, 60, 8, 1, 0xff5d73); p.box(320, 708, 30, 20, 1, 0x3d6ea8);
    // chat qui dort
    p.ellipse(110, 900, 26, 16, 0xe08a3a); p.circle(132, 892, 10, 0xe08a3a); p.rect(126, 882, 4, 6, 0xe08a3a); p.rect(136, 882, 4, 6, 0xe08a3a); p.rect(84, 904, 16, 5, 0xe08a3a); for (let k = 0; k < 3; k++) p.rect(96 + k * 10, 894, 4, 10, 0xb5652a);
    p.box(460, 900, 60, 30, 3, 0x8a96a8); p.rect(466, 906, 14, 18, 0x222034); p.rect(484, 906, 30, 4, 0x222034);
    dust(p, 150, 40, 0xffe08a, 0.06);
  },
};

export function decorate(p: Painter, scene: string, b: Box) {
  B = b;
  D[scene]?.(p);
}

/* ------------------------------------------------------------------ */
/* Clins d'œil : tableaux du domaine public, titres parodiques, gags    */
/* ------------------------------------------------------------------ */
export interface Label { x: number; y: number; s: string; size: number; color: string; angle?: number; bold?: boolean }
export interface Stamp { key: string; x: number; y: number; scale: number; angle?: number; alpha?: number }
let LBL: Label[] = [], STP: Stamp[] = [];
const say = (x: number, y: number, s: string, size = 10, color = '#1a1530', angle = 0, bold = true) => LBL.push({ x, y, s, size: Math.max(12, Math.round(size * 2.1)), color, angle, bold });
const stamp = (key: string, x: number, y: number, scale = 1, angle = 0, alpha = 1) => STP.push({ key, x, y, scale, angle, alpha });

/** La Joconde (Léonard de Vinci, domaine public). */
const monaLisa = (p: Painter, x: number, y: number) => {
  p.box(x, y, 44, 60, 2, 0xc9a227); p.rect(x + 4, y + 4, 36, 52, 0x6b7a4a); p.rect(x + 4, y + 4, 36, 18, 0x8a9a6a);
  p.ellipse(x + 22, y + 34, 13, 18, 0x2a1a12); p.ellipse(x + 22, y + 24, 7, 9, 0xd9a86a); p.ellipse(x + 22, y + 48, 12, 9, 0x3a2a1a);
  p.rect(x + 16, y + 48, 12, 4, 0xd9a86a); p.rect(x + 19, y + 28, 6, 1, 0x8a4a2a);
};
/** La Nuit étoilée (Van Gogh, domaine public). */
const starryNight = (p: Painter, x: number, y: number, w = 70, h = 48) => {
  p.box(x, y, w, h, 2, 0xc9a227); p.rect(x + 4, y + 4, w - 8, h - 8, 0x1d3a7a);
  for (let k = 0; k < 3; k++) p.ring(x + 18 + k * 18, y + 16 + (k % 2) * 4, 6, 2, 0x6fa8dc);
  p.circle(x + w - 14, y + 12, 6, 0xffd166); p.circle(x + 14, y + 10, 3, 0xffd166); p.circle(x + 36, y + 9, 2, 0xffe08a);
  p.rect(x + 4, y + h - 14, w - 8, 10, 0x1a2a4a); p.ellipse(x + 14, y + h - 18, 5, 16, 0x1a2a1a);
};
/** La Grande Vague de Kanagawa (Hokusai, domaine public). */
const greatWave = (p: Painter, x: number, y: number, w = 70, h = 48) => {
  p.box(x, y, w, h, 2, 0x5b3a29); p.rect(x + 4, y + 4, w - 8, h - 8, 0xf1e4c3);
  p.ellipse(x + 26, y + 30, 22, 14, 0x1d4a7a); p.ring(x + 30, y + 24, 9, 3, 0xffffff, 1, 0, 0, Math.PI * 1.3);
  for (let k = 0; k < 4; k++) p.rect(x + 18 + k * 8, y + 14 - (k % 2) * 2, 3, 3, 0xffffff);
  p.shape(x + 44, y + 26, x + 62, y + 40, (xx, yy) => yy > y + 40 - (xx - x - 44) * 0.6 && yy > y + 40 - (x + 62 - xx) * 0.8, 0xfdf6e3);
  p.rect(x + 4, y + h - 10, w - 8, 6, 0x1d4a7a);
};
/** Le Cri (Munch, domaine public). */
const scream = (p: Painter, x: number, y: number) => {
  p.box(x, y, 46, 60, 2, 0x5b3a29);
  for (let k = 0; k < 6; k++) p.rect(x + 4, y + 4 + k * 4, 38, 4, [0xd46a2f, 0xe8a33d, 0xd14b3a][k % 3]);
  p.rect(x + 4, y + 28, 38, 28, 0x2f4a6a); p.line(x + 4, y + 52, x + 42, y + 34, 4, 0x8a5a2b);
  p.ellipse(x + 20, y + 40, 6, 9, 0xe8dcb5); p.circle(x + 18, y + 38, 1.5, K); p.circle(x + 22, y + 38, 1.5, K); p.ellipse(x + 20, y + 44, 1.5, 3, K);
  p.rect(x + 13, y + 36, 3, 10, 0xe8dcb5); p.rect(x + 24, y + 36, 3, 10, 0xe8dcb5); p.rect(x + 16, y + 49, 8, 7, 0x222034);
};
/** Avis de recherche… du joueur. */
const wanted = (p: Painter, x: number, y: number, reward = '1 TAPETTE') => {
  p.box(x, y, 56, 72, 1, 0xe8dcb5); p.rect(x + 6, y + 18, 44, 30, 0xd9c79a);
  say(x + 28, y + 9, 'RECHERCHÉ', 8, '#5a1a10'); say(x + 28, y + 60, reward, 6, '#5a1a10');
  stamp('mosq_a2', x + 28, y + 33, 1.2);
};


/* Gros accessoires de sol supplémentaires (zones libres repérées sur les captures) */
const desk = (p: Painter, x: number, y: number, w: number, top = 0x8a5a2b) => { p.ellipse(x + w / 2 + 6, y + 50, w / 2 + 6, 10, 0, 0.25); p.box(x, y, w, 44, 4, top); p.rect(x, y + 34, w, 10, 0x000000, 0.2); };
const laptop = (p: Painter, x: number, y: number, c = 0x4fa8e0) => { glow(p, x + 20, y + 10, 46, c, 0.05); p.box(x, y, 40, 26, 2, 0x8a96a8); p.rect(x + 3, y + 3, 34, 18, c, 0.9); p.box(x - 4, y + 26, 48, 8, 2, 0xbfc5cf); };
const shelfV = (p: Painter, x: number, y: number, w: number, h: number, i: number) => {
  p.box(x, y, w, h, 3, 0x5b3a29);
  for (let yy = y + 6; yy < y + h - 10; yy += 34) { p.rect(x + 4, yy + 26, w - 8, 4, 0x3b2a1c); for (let xx = x + 6; xx < x + w - 10; xx += 9) if (rnd(xx + yy + i) > 0.2) p.rect(xx, yy + 4 + rnd(xx * yy) * 6, 7, 22 - rnd(xx * yy) * 6, pick([0x8a1c2c, 0x3d6ea8, 0x2f8a4a, 0xc9a227, 0x5b4bb7, 0xd46a2f, 0xe7e2f5], xx + yy)); }
};
const basket = (p: Painter, x: number, y: number) => { p.circle(x, y, 26, K); p.circle(x, y, 23, 0xd9b878); for (let k = 0; k < 6; k++) p.ring(x, y, 8 + k * 2.5, 1, 0xb59658, 0.6); shirt(p, x - 4, y - 4, 0xff5d73, 0.3); sock(p, x + 10, y + 8, 0xffffff, 1); };
const dartboard = (p: Painter, x: number, y: number) => { p.circle(x, y, 20, K); p.circle(x, y, 18, 0x222034); p.circle(x, y, 13, 0xfdf6e3); p.circle(x, y, 8, 0xd14b3a); p.circle(x, y, 3, 0x2f8a4a); p.line(x + 4, y - 2, x + 16, y - 12, 2, 0xffd166); };
const pizzaBox = (p: Painter, x: number, y: number) => { p.box(x, y, 64, 64, 2, 0xe0b071); p.rect(x + 4, y + 4, 56, 56, 0xd49a54); p.circle(x + 32, y + 32, 24, 0xe8a33d); p.shape(x + 32, y + 8, x + 58, y + 34, (xx, yy) => yy < y + 32 && xx > x + 32, 0xd49a54); for (let k = 0; k < 5; k++) p.circle(x + 18 + (k * 9) % 26, y + 30 + (k * 7) % 18, 4, 0xc0392b); };

const GAGS: Record<string, (p: Painter) => void> = {
  room(p) {
    monaLisa(p, 196, 92);
    wanted(p, 512, 150);
    desk(p, 436, 640, 150); laptop(p, 470, 628); mug(p, 540, 646, 0xd14b3a, true); p.circle(420, 700, 18, 0x222034); p.circle(420, 700, 13, 0x3b4150);
    say(511, 690, 'NETFLOU', 6, '#fdf6e3');
    shelfV(p, B.x0 > -10 ? 0 : -10, 400, 56, 230, 1);
    basket(p, 520, 900); dartboard(p, 470, 116);
    p.box(400, 360, 60, 40, 2, 0xffd166); say(430, 372, 'PENSE-BÊTE :', 5); say(430, 386, 'tuer le moustique', 5, '#d14b3a');
    // tapette à mouches accrochée
    p.line(562, 330, 562, 400, 3, 0x8a5a2b); p.box(548, 306, 28, 26, 2, 0x4fc3f7); for (let k = 0; k < 3; k++) p.rect(552, 310 + k * 7, 20, 2, 0x1a1530, 0.4);
    shoes(p, 380, 900, 0x3d6ea8); sock(p, 330, 920, 0xffd166, 0.5);
  },
  teen(p) {
    // énorme poster parodique sur le placard + console + pizza
    p.box(20, 150, 90, 120, 2, 0x111111); p.rect(26, 156, 78, 60, 0x1a2a4a); glow(p, 65, 186, 30, 0xff5d73, 0.1); stamp('mosq_a2', 65, 186, 1.6);
    say(65, 228, 'MOUSTIQUAIRE', 7, '#ff5d73'); say(65, 244, 'IMPOSSIBLE 8', 7, '#ffd166'); say(65, 260, 'cette fois c\'est perso', 4, '#9be7ff');
    pizzaBox(p, 40, 400);
    for (let k = 0; k < 9; k++) p.rect(150 + (k % 3) * 9, 860 + Math.floor(k / 3) * 9, 8, 8, [0xd14b3a, 0x2f8a4a, 0xffd166, 0x3d6ea8, 0xffffff, 0xd46a2f][(k * 5) % 6]);
    p.box(440, 160, 18, 28, 6, 0xb39ddb); p.circle(449, 168, 4, 0xff5d73); p.circle(447, 178, 3, 0xff5d73); glow(p, 449, 174, 26, 0xff5d73, 0.1);
    say(505, 242, 'GAME OVER ?', 6, '#ffffff');
    p.box(250, 900, 100, 40, 6, 0x222034); p.rect(256, 906, 30, 28, 0x4fc3f7, 0.6); say(316, 920, 'PAUSE', 6, '#ff5d73');
    p.box(400, 600, 70, 50, 2, 0x8a1c2c); say(435, 616, 'ENTRÉE', 6, '#ffffff'); say(435, 632, 'INTERDITE', 6, '#ffd166');
    rug(p, 140, 560, 120, 80, 0x3b2f5c, 0xff5d73);
  },
  tent(p) {
    p.line(110, 770, 110, 800, 4, 0x8a5a2b); p.box(60, 726, 104, 48, 2, 0xe8dcb5); say(112, 740, 'ATTENTION', 6, '#d14b3a'); say(112, 760, 'moustiques', 6);
    for (let k = 0; k < 3; k++) { p.line(380 + k * 16, 600, 392 + k * 16, 650, 2, 0x8a5a2b); p.box(374 + k * 16, 588, 14, 14, 5, 0xfdf6e3); }
    p.box(130, 640, 60, 60, 4, 0xc0392b); p.rect(130, 640, 60, 10, 0xffffff, 0.4); say(160, 676, 'CHIPS', 6, '#ffd166');
    p.box(400, 410, 80, 40, 2, 0xfdf6e3); say(440, 424, 'Guide de survie', 5); say(440, 438, 'tome 1 : le bzz', 5, '#d14b3a');
    p.box(240, 880, 30, 34, 8, 0x9fd3ff); p.rect(244, 874, 22, 8, 0x3d6ea8);
  },
  parents(p) {
    p.box(470, 180, 90, 46, 2, 0xfdf6e3); say(515, 194, 'Nuit n°412', 7); say(515, 212, 'sans dormir', 7, '#d14b3a');
    shelfV(p, B.x0 > -10 ? 0 : -10, 380, 56, 160, 3);
    p.box(80, 860, 80, 60, 4, 0xfdf6e3); p.rect(86, 866, 68, 10, 0x9be7ff); say(120, 896, 'Le bébé', 6); say(120, 910, 'pour les nuls', 5, '#d14b3a');
    basket(p, 520, 640); tallPlant(p, 560, 900);
  },
  building(p) {
    say(300, 132, 'RÉSIDENCE LES MOUSTIQUAIRES', 7, '#fdf6e3');
  },
  bus(p) {
    p.box(100, 166, 80, 26, 2, 0xfdf6e3); say(140, 174, 'ANTI-MOUSTIQUE', 5, '#d14b3a'); say(140, 186, '99 %*  *sauf un', 5);
    say(170, 600, 'K + S', 9, '#ff5d73', -0.2); say(450, 860, 'BZZ ÉTAIT LÀ', 7, '#ffd166', 0.15);
    say(300, 172, 'LIGNE 42 · TERMINUS', 6, '#ff8a3a');
    p.box(390, 166, 110, 26, 2, 0x222034); say(445, 179, 'Prochain arrêt : ton bras', 5, '#ffd166');
    for (let i = 0; i < 4; i++) { p.circle(120 + i * 120, 960 - 30 * (i % 2), 6, 0xfdf6e3); }
  },
  classroom(p) {
    say(252, 112, 'Le cycle du moustique :', 7, '#ffffff', 0, false); say(240, 132, 'œuf → larve → TOI', 7, '#ffffff', 0, false);
    p.shape(340, 600, 372, 618, (x, y) => y > 600 + Math.abs(x - 356) * 0.5, 0xfdf6e3); p.line(340, 618, 372, 618, 2, 0xcfc6b2);
    p.shape(60, 900, 96, 940, (x, y) => Math.abs(x - 78) <= (y - 900) * 0.45, 0xfdf6e3); say(78, 930, 'Â', 9, '#1a1530');
    p.box(530, 460, 60, 120, 2, 0xfdf6e3); say(560, 480, 'RÈGLES', 6, '#d14b3a'); for (let k = 0; k < 5; k++) p.rect(538, 496 + k * 14, 44 - (k % 2) * 12, 4, 0x3d6ea8);
    p.box(200, 280, 30, 20, 2, 0xd14b3a); say(215, 290, 'F', 8, '#ffffff');
  },
  restaurant(p) {
    greatWave(p, 200, 94, 60, 44);
    p.box(540, 190, 56, 96, 2, 0x222a22); say(568, 202, 'MENU', 7, '#ffffff'); say(568, 222, 'Bloody', 5, '#ff8a9a'); say(568, 234, 'Mary', 5, '#ff8a9a'); say(568, 252, 'Boudin', 5, '#ffffff'); say(568, 270, 'O négatif', 5, '#ffd166');
    p.box(250, 900, 100, 22, 2, 0xfdf6e3); say(300, 911, 'CUISINE', 6, '#8a1c2c');
  },
  cinema(p) {
    p.shape(320, 146, 352, 172, (x, y) => y > 146 + Math.abs(x - 338) * 1.3 && x > 322, 0x3a4a5a);
    say(200, 157, 'LES DENTS DE LA NUIT', 8, '#1a1530'); say(456, 160, 'BZZ ! BZZ !', 6, '#d14b3a');
    say(578, 308, 'SORTIE', 5, '#c8f7c5');
    p.box(20, 900, 80, 40, 2, 0xd14b3a); say(60, 913, 'Éteignez vos', 5, '#ffffff'); say(60, 927, 'téléphones', 5, '#ffffff');
  },
  library(p) {
    scream(p, 136, 94);
    say(460, 196, 'SILENCE', 8, '#8a1c2c'); say(460, 212, '(oui, toi le bzz)', 5, '#1a1530');
    say(505, 862, 'RETOURS', 6, '#fdf6e3');
    p.box(420, 900, 40, 50, 2, 0x8a1c2c); say(440, 914, 'Bzz', 6, '#ffd166'); say(440, 932, 'pour les nuls', 4, '#fdf6e3');
  },
  office(p) {
    say(160, 104, 'KPI piqûres +300 %', 6, '#d14b3a');
    p.box(476, 380, 60, 70, 2, 0xffd166); say(506, 394, 'Cette réunion', 4); say(506, 408, 'aurait pu', 4); say(506, 422, 'être un mail', 4);
    p.box(100, 820, 64, 84, 2, 0x3d6ea8); p.rect(106, 826, 52, 44, 0x9fd3ff); p.line(132, 828, 132, 846, 2, 0x5b3a29); p.circle(132, 852, 6, 0x8a5a2b); say(132, 886, 'TIENS BON', 6, '#ffffff');
    p.box(260, 920, 70, 26, 2, 0xfdf6e3); say(295, 933, 'Lundi.', 7, '#1a1530');
  },
  plane(p) {
    p.box(110, 190, 140, 50, 6, 0xbfc5cf); say(180, 206, 'DES MOUSTIQUES', 6, '#d14b3a'); say(180, 224, 'DANS L\'AVION', 6, '#d14b3a');
    say(420, 206, 'Vol BZ 404', 7, '#1a1530'); say(420, 224, 'destination introuvable', 5, '#1a1530');
  },
  train(p) {
    p.box(276, 330, 48, 22, 2, 0xd46a2f); say(300, 336, 'Le Crime de', 4, '#fdf6e3'); say(300, 346, "l'Orient-Bzz", 4, '#fdf6e3');
    p.box(276, 742, 48, 22, 2, 0x3d6ea8); say(300, 753, 'Sudoku', 5, '#fdf6e3');
  },
  colo(p) {
    say(145, 139, 'COLO DES PIQUÉS · ÉTÉ 26', 5, '#1a1530');
    for (let k = 0; k < 4; k++) say(511 + (k % 2) * 46, 112, ['LÉO', 'INÈS', 'NOAH', 'JADE'][k], 5, '#fdf6e3');
    p.box(250, 860, 100, 30, 2, 0xfdf6e3); say(300, 875, 'EXTINCTION DES FEUX', 5, '#d14b3a');
  },
  beach(p) {
    p.shape(380, 190, 412, 222, (x, y) => y > 222 - (x - 380) * 1.2 && y > 222 - (412 - x) * 3, 0x4a5a6a); p.rect(370, 220, 50, 3, 0xffffff, 0.7);
    p.box(150, 268, 90, 34, 2, 0xfdf6e3); p.line(195, 302, 195, 330, 4, 0x8a5a2b); say(195, 278, 'BAIGNADE', 6, '#d14b3a'); say(195, 292, 'DÉCONSEILLÉE', 5, '#d14b3a');
    p.box(120, 620, 10, 22, 4, 0x9fd3ff, K, 0.8); p.rect(122, 612, 6, 8, 0x8a5a2b); p.rect(122, 626, 6, 10, 0xfdf6e3);
  },
  living(p) {
    starryNight(p, 60, 92, 66, 48);
    say(300, 140, 'QUESTIONS POUR UN MOUSTIQUE', 5, '#ffffff');
    p.box(500, 176, 80, 34, 2, 0xd14b3a); say(540, 186, 'KEEP CALM', 6, '#ffffff'); say(540, 200, 'AND BZZ', 6, '#ffffff');
    shelfV(p, 520, 260, 60, 160, 5);
    // piano, tapis à motifs, panier du chien, puzzle commencé, plateau de mamie
    p.box(30, 420, 150, 60, 4, 0x222034); p.rect(36, 470, 138, 14, 0xfdf6e3); for (let k = 0; k < 13; k++) p.rect(40 + k * 10, 470, 2, 14, K); for (let k = 0; k < 9; k++) if (k % 7 !== 2) p.rect(44 + k * 14, 470, 6, 8, K);
    stackBooks(p, 120, 440, 6); p.box(60, 404, 30, 14, 2, 0xfdf6e3); say(75, 398, '♪', 8, '#ffd166');
    p.ellipse(200, 900, 50, 30, 0x8a5a2b); p.ellipse(200, 900, 40, 22, 0xd9b878); p.circle(240, 880, 8, 0xd14b3a); p.rect(180, 896, 24, 6, 0xfdf6e3);
    p.box(330, 380, 90, 60, 2, 0x8a5a2b); for (let k = 0; k < 18; k++) if (k !== 7 && k !== 12) p.rect(336 + (k % 6) * 14, 386 + Math.floor(k / 6) * 16, 12, 14, pick([0x3d6ea8, 0x2f8a4a, 0xffd166, 0x9fd3ff], k));
    say(375, 452, '1 000 pièces', 6, '#fdf6e3');
    mug(p, 290, 730, 0xfdf6e3, true); p.circle(320, 740, 10, 0xd9a35a); p.circle(320, 740, 6, 0x8a5a2b);
  },
};

export function decorate2(p: Painter, scene: string, b: Box): { labels: Label[]; stamps: Stamp[] } {
  B = b; LBL = []; STP = [];
  D[scene]?.(p); GAGS[scene]?.(p);
  return { labels: LBL, stamps: STP };
}
