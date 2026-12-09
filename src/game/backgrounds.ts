import { topBed } from '../data/variant';
import Phaser from 'phaser';
import { W, H, TEXT_RES } from '../config';
import { Painter } from '../pixel/painter';
import type { World } from './world';
import type { View } from '../view';
import { PLACES } from '../data/places';
import { decorate2 } from './decor';
import { floorPlan, doorY } from './floorplan';
import { GAP, type Plan } from './rooms';

/** Zone visible en coordonnées du monde (le décor déborde de la zone de jeu 600 × 960). */
let B = { x0: 0, y0: 0, x1: W, y1: H };
const al = (v: number, o: number, step: number) => o + Math.floor((v - o) / step) * step;

/** Décors fixes, peints une seule fois puis figés dans une RenderTexture. */

function planks(p: Painter, base: number, line = 0x000000, a = 0.22) {
  const w = B.x1 - B.x0;
  p.rect(B.x0, B.y0, w, B.y1 - B.y0, base);
  for (let y = 150; y < B.y1; y += 48) {
    p.rect(B.x0, y, w, 3, line, a);
    const o = (y / 48) % 2 ? 0 : 90;
    for (let x = al(B.x0, o, 180); x < B.x1; x += 180) p.rect(x, y, 3, 48, line, a);
    // petites veines du bois
    for (let x = al(B.x0, (y * 7) % 60, 75); x < B.x1; x += 75) p.rect(x, y + 18, 24, 3, line, a * 0.4);
  }
}

/** Mur du fond, du haut de l'écran jusqu'au plancher, avec plinthe. */
function wall(p: Painter, c: number) {
  p.rect(B.x0, B.y0, B.x1 - B.x0, 150 - B.y0, c);
  p.rect(B.x0, 147, B.x1 - B.x0, 3, 0x000000, 0.3);
  if (!Painter.depth) return;
  // Vue 3/4 : on voit la face du mur (plus claire en haut, plinthe en bas) et l'ombre qu'il jette sur le plancher.
  const w = B.x1 - B.x0;
  for (let i = 0; i < 6; i++) p.rect(B.x0, B.y0 + 8 + i * 22, w, 22, 0xffffff, 0.015 * (6 - i));
  p.rect(B.x0, 128, w, 19, 0x000000, 0.28); p.rect(B.x0, 128, w, 2, 0xffffff, 0.12);   // plinthe
  for (let i = 0; i < 9; i++) p.rect(B.x0, 150 + i * 6, w, 6, 0x000000, 0.2 - i * 0.02);  // ombre du mur sur le sol
}

function windowPane(p: Painter, x: number, y: number, w: number, h: number, wall: number, moon = true) {
  p.box(x, y, w, h, 6, 0x23305c);
  p.rect(x + 6, y + 6, w - 12, h - 12, 0x31447a);
  for (let i = 0; i < 6; i++) p.rect(x + 12 + ((i * 37) % (w - 24)), y + 9 + ((i * 13) % (h - 21)), 3, 3, 0xfff6c8);
  if (moon) { p.circle(x + w - 28, y + 18, 9, 0xfffbe0); p.circle(x + w - 24, y + 15, 7, 0x31447a); }
  p.rect(x + w / 2 - 3, y, 6, h, wall);
}

function sceneRoom(p: Painter) {
  planks(p, 0x3a2c3f);
  wall(p, 0x2b2540);
  windowPane(p, 240, 96, 130, 48, 0x2b2540);
  if (Painter.depth) {  // faisceau de lune qui tombe de la fenêtre sur le plancher
    p.shape(150, 144, 520, 470, (x, y) => { const t = (y - 144) / 326, l = 240 + t * 40 - t * 20, r = 370 + t * 130; return x > l && x < r; }, 0xbfd0ff, 0.14);
    p.shape(150, 144, 520, 470, (x, y) => { const t = (y - 144) / 326, l = 258 + t * 50, r = 352 + t * 100; return x > l && x < r && t < 0.7; }, 0xdfe8ff, 0.1);
  }
  p.ellipse(300, 660, 170, 90, 0x5a3550);
  p.ellipse(300, 660, 140, 68, 0x7d4a6c); p.ellipse(300, 660, 134, 62, 0x5a3550);
  p.box(352, 215, 52, 52, 8, 0x5b3a29); p.circle(378, 241, 15, 0xf3d27a);
  p.circle(560, 720, 26, 0x3f6b3a); p.circle(548, 700, 18, 0x4e8a45); p.circle(574, 705, 16, 0x4e8a45);
  p.box(470, 380, 110, 40, 6, 0x5b3a29);
}

function sceneTeen(p: Painter) {
  planks(p, 0x2f2a44, 0x000000, 0.25);
  wall(p, 0x3b2f5c);
  p.box(40, 98, 62, 46, 4, 0xff5d73); p.rect(52, 108, 38, 6, 0xffffff);
  p.box(118, 100, 48, 42, 4, 0x4fc3f7);
  windowPane(p, 250, 96, 110, 48, 0x3b2f5c);
  for (const [r, a] of [[120, 0.05], [90, 0.06], [62, 0.07], [40, 0.08]] as const) p.circle(503, 227, r, 0x9be7ff, a);
  p.box(430, 190, 150, 90, 6, 0x5b3a29);
  p.box(468, 204, 70, 46, 4, 0x9be7ff); p.rect(474, 210, 58, 34, 0x4fa8e0);
  p.ellipse(300, 790, 190, 80, 0x4a3a7a);
  p.circle(120, 700, 22, 0xc0392b); p.rect(102, 697, 36, 3, 0xffffff, 0.5);
  p.box(440, 700, 70, 34, 10, 0x2d6a8a);
  p.box(90, 250, 60, 40, 8, 0xe0e0e0);
  p.circle(470, 820, 14, 0xf3d27a);
}

function sceneTent(p: Painter) {
  p.rect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, 0x14261b);
  const bw = B.x1 - B.x0, bh = B.y1 - B.y0, n = Math.round(70 * bw * bh / (W * H));
  for (let i = 0; i < n; i++) { const x = B.x0 + (i * 97) % bw, y = B.y0 + 30 + (i * 61) % (bh - 30); p.line(x, y, x + 3, y - 9, 3, 0x78aa6e, 0.25); }
  p.box(40, 112, 520, 820, 34, 0x7a4520);
  p.rrect(58, 130, 484, 784, 26, 0xa35d28);
  const seam = (x1: number, y1: number, x2: number, y2: number) => p.line(x1, y1, x2, y2, 3, 0x3c1e0a, 0.35);
  seam(58, 130, 300, 520); seam(300, 520, 542, 130); seam(58, 914, 300, 520); seam(300, 520, 542, 914);
  p.shape(240, 830, 360, 914, (x, y) => Math.abs(x - 300) <= (y - 830) * (60 / 84), 0x6e3d19);
  p.rect(299, 836, 3, 76, 0xd9c08a);
  p.box(462, 800, 64, 84, 14, 0x3b5d3a); p.rrect(470, 808, 48, 20, 6, 0x2d4a2c);
  p.circle(110, 840, 16, 0xe0b84a); p.rect(102, 820, 16, 8, 0x555555);
}

function sceneParents(p: Painter) {
  planks(p, 0x3d2f2a);
  wall(p, 0x4a3a33);
  windowPane(p, 400, 96, 120, 48, 0x4a3a33);
  p.box(95, 236, 272, 268, 14, 0x5b3a29); p.rrect(103, 244, 256, 252, 10, 0xe8e2d6);
  p.box(385, 232, 60, 60, 8, 0x5b3a29); p.rrect(398, 244, 34, 20, 4, 0xcfd8dc);
  p.ellipse(300, 610, 170, 60, 0x5d4a6e);
  p.circle(320, 800, 10, 0xff8a5c); p.circle(345, 815, 8, 0x7dd3fc); p.box(300, 830, 22, 22, 4, 0xfde047);
}

/** Immeuble en coupe : 4 étages, 2 appartements par étage. */
function sceneBuilding(p: Painter) {
  p.rect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, 0x161a33);
  const bw = B.x1 - B.x0;
  for (let i = 0; i < 40; i++) p.rect(B.x0 + (i * 131) % bw, B.y0 + (i * 53) % 140, 3, 3, 0xfff6c8, 0.6);
  // toit
  p.shape(14, 96, 586, 170, (x, y) => y >= 170 - (Math.min(x - 14, 586 - x)) * 0.35, 0x5a2e2e);
  p.rect(440, 100, 36, 50, 0x6d3b3b); p.rect(436, 96, 44, 8, 0x3b1f1f);
  p.rect(20, 166, 560, B.y1 - 166, 0x6b4a3a);
  const walls = [0x3b3256, 0x2f4458, 0x46364a, 0x34483c, 0x4a3f30, 0x2f3a5c, 0x523447, 0x3a4a4a];
  for (let f = 0; f < 4; f++) {
    const top = 172 + f * 190;
    for (let k = 0; k < 2; k++) {
      const x = k ? 303 : 26, w = 271, c = walls[f * 2 + k];
      p.rect(x, top, w, 180, c);
      p.rect(x, top, w, 3, 0x000000, 0.3);
      for (let yy = top + 24; yy < top + 170; yy += 30) p.rect(x, yy, w, 3, 0xffffff, 0.03);
      p.rect(x, top + 170, w, 10, 0x2a1d17);
      const wx = k ? x + 200 : x + 18;
      p.box(wx, top + 14, 52, 30, 4, 0x23305c); p.rect(wx + 4, top + 18, 44, 22, 0x31447a);
    }
    p.rect(20, top + 180, 560, 10, 0x8a6a55); p.rect(20, top + 186, 560, 4, 0x000000, 0.3);
    p.rect(297, top, 6, 180, 0x8a6a55);
  }
  for (let y = 172; y < B.y1; y += 18) { p.rect(14, y, 6, 9, 0x8a4b3b); p.rect(580, y + 9, 6, 9, 0x8a4b3b); }
}


/* ======================================================================
 * Lieux de la campagne. Chaque décor dessine toutes ses places (vides ou non).
 * ==================================================================== */
const spots = (k: string) => PLACES[k].spots;
const fill = (p: Painter, c: number) => p.rect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, c);
function tiles(p: Painter, x0: number, y0: number, x1: number, y1: number, a: number, b: number, sz: number) {
  for (let y = y0; y < y1; y += sz) for (let x = x0; x < x1; x += sz) p.rect(x, y, Math.min(sz, x1 - x), Math.min(sz, y1 - y), ((Math.floor((x - x0) / sz) + Math.floor((y - y0) / sz)) % 2) ? a : b);
}
/** Siège vu de dessus, la personne regarde vers `ang` : dossier derrière elle. */
function seatTop(p: Painter, x: number, y: number, ang: number, c: number, dark: number, w = 70) {
  const bx = -Math.cos(ang), by = -Math.sin(ang);
  p.rrect(x - w / 2, y - w / 2 + 2, w, w - 4, 12, c);
  p.rrect(x - w / 2 + 6, y - w / 2 + 8, w - 12, w - 16, 9, dark, 0.35);
  const cx = x + bx * (w / 2 + 2), cy = y + by * (w / 2 + 2);
  if (Math.abs(by) > 0.5) p.rrect(x - w / 2 - 4, cy - 9, w + 8, 18, 8, dark); else p.rrect(cx - 9, y - w / 2 - 4, 18, w + 8, 8, dark);
}

function sceneBus(p: Painter) {
  fill(p, 0x1b1d24);
  for (let y = al(B.y0, 0, 120); y < B.y1; y += 120) { p.rect(30, y, 6, 60, 0xe9e2c8, 0.35); p.rect(564, y + 60, 6, 60, 0xe9e2c8, 0.35); }
  p.rrect(54, 120, 492, B.y1 - 100, 26, 0x1a1530);
  p.rrect(60, 126, 480, B.y1 - 112, 22, 0xd9dde3);
  p.rect(84, 150, 432, B.y1 - 150, 0x3b4150);
  for (let y = 160; y < B.y1; y += 18) p.rect(270, y, 60, 6, 0x2e333f);
  p.rect(60, 126, 480, 30, 0x5a6b80); p.rect(90, 130, 420, 18, 0x9fd3ff, 0.55);
  p.rrect(96, 160, 180, 40, 8, 0x22262f); p.ring(170, 196, 26, 6, 0x1a1530); p.circle(170, 196, 6, 0x1a1530);
  for (let y = 250; y < B.y1; y += 128) { p.rect(60, y, 24, 96, 0x2b3c5c); p.rect(64, y + 6, 16, 84, 0x4a6a96, 0.8); p.rect(516, y, 24, 96, 0x2b3c5c); p.rect(520, y + 6, 16, 84, 0x4a6a96, 0.8); }
  p.rect(516, 262, 24, 84, 0xffc94a); for (let i = 0; i < 3; i++) p.rect(486 - i * 10, 270 + i * 24, 30, 6, 0xc9a227);
  for (const s of spots('bus')) seatTop(p, s.x, s.y, s.seat!, 0x7a2f3a, 0x4a1a24, 66);
  for (let y = 330; y < B.y1; y += 128) { p.circle(272, y, 6, 0xffc94a); p.circle(328, y + 64, 6, 0xffc94a); }
  p.rect(462, 158, 40, 20, 0x111111); p.rect(466, 162, 32, 12, 0xff8a3a, 0.9);
}

function sceneClassroom(p: Painter) {
  fill(p, 0xc9b48a);
  tiles(p, B.x0, 150, B.x1, B.y1, 0xc9b48a, 0xbfa87c, 60);
  p.rect(B.x0, B.y0, B.x1 - B.x0, 150 - B.y0, 0x6f9a7a); p.rect(B.x0, 147, B.x1 - B.x0, 3, 0x000000, 0.3);
  p.box(130, 96, 340, 54, 4, 0x2f5a3c); p.rect(150, 108, 120, 3, 0xffffff, 0.6); p.rect(150, 120, 170, 3, 0xffffff, 0.6); p.rect(150, 132, 90, 3, 0xffffff, 0.6); p.rect(360, 110, 60, 30, 0xffffff, 0.15);
  p.circle(520, 118, 18, 0xffffff); p.ring(520, 118, 18, 3, 0x1a1530); p.line(520, 118, 520, 106, 3, 0x1a1530); p.line(520, 118, 530, 118, 3, 0x1a1530);
  p.box(40, 104, 60, 40, 4, 0xffd166); p.rect(50, 114, 40, 6, 0xd14b3a);
  p.box(190, 205, 220, 70, 8, 0x8a5a2b); p.rect(210, 218, 60, 40, 0xfdf6e3); p.circle(370, 236, 10, 0xd14b3a); p.rect(300, 226, 40, 26, 0x3d6ea8);
  for (let y = 190; y < B.y1; y += 150) { p.rect(B.x0, y, 18 - B.x0 + B.x0, 1, 0); p.rect(Math.max(B.x0, -40), y, 18 + Math.min(0, 40 + B.x0) + 40, 90, 0x9fd3ff, 0.4); }
  for (const s of spots('classroom')) {
    p.box(s.x - 58, s.y - 78, 116, 50, 4, 0xc9a26b); p.rect(s.x - 40, s.y - 70, 44, 32, 0xfdf6e3); p.rect(s.x + 14, s.y - 66, 30, 6, 0x5b4bb7);
    p.rrect(s.x - 30, s.y + 10, 60, 40, 8, 0x4f6fa8); p.rect(s.x - 26, s.y + 40, 52, 10, 0x2f4a7a);
  }
  p.box(28, 880, 40, 60, 6, 0x5b4bb7); p.box(530, 640, 40, 50, 6, 0xd46a2f);
}

function sceneRestaurant(p: Painter) {
  planks(p, 0x6b3f2a, 0x000000, 0.2);
  wall(p, 0x7a2e2e);
  p.box(40, 92, 330, 56, 6, 0x4a2a1a); for (let i = 0; i < 9; i++) p.rect(56 + i * 34, 70 + (i % 3) * 6, 12, 26, [0x3f7f3a, 0x8a1c2c, 0xc9a227][i % 3]);
  p.box(450, 70, 90, 80, 6, 0x5b3a29); p.circle(495, 104, 18, 0xffe08a, 0.8); p.ring(495, 104, 18, 4, 0x1a1530);
  for (const [x, y] of [[170, 320], [430, 320], [170, 560], [430, 560], [170, 800], [430, 800]]) {
    for (const dy of [-64, 64]) { p.rrect(x - 30, y + dy - 22 + Math.sign(dy) * 18, 60, 44, 10, 0x5b3a29); }
    p.circle(x, y, 62, 0x1a1530); p.circle(x, y, 58, 0xf4efe6); p.ring(x, y, 50, 2, 0xd8cdb8);
    for (const dy of [-34, 34]) { p.circle(x, y + dy, 16, 0xffffff); p.ring(x, y + dy, 16, 3, 0xcfc6b2); p.rect(x + 22, y + dy - 10, 3, 20, 0x9a9fb5); p.rect(x - 25, y + dy - 10, 3, 20, 0x9a9fb5); }
    p.circle(x - 30, y, 7, 0xbfe7ff, 0.8); p.circle(x + 30, y, 7, 0x8a1c2c, 0.8);
    p.rect(x - 3, y - 8, 6, 14, 0xfffbe0); p.circle(x, y - 10, 4, 0xffb34a);
  }
  for (const [x, y] of [[40, 940], [560, 940], [560, 180]]) { p.circle(x, y, 26, 0x3f6b3a); p.circle(x - 10, y - 12, 14, 0x4e8a45); }
  p.rect(250, B.y1 - 24, 100, 24, 0x2a1a12);
}

function sceneCinema(p: Painter) {
  fill(p, 0x1d1424);
  p.rect(B.x0, B.y0, B.x1 - B.x0, 180 - B.y0, 0x0d0a14);
  p.rect(40, 140, 520, 34, 0xdfe8ff); p.rect(40, 140, 520, 34, 0x9fc3ff, 0.4); p.rect(36, 136, 528, 4, 0x1a1530);
  for (let i = 0; i < 5; i++) p.rect(40, 174 + i * 9, 520, 9, 0x9fc3ff, 0.09 - i * 0.015);
  for (const y of [400, 528, 656, 784, 912]) {
    p.rect(B.x0, y - 56, B.x1 - B.x0, 6, 0x000000, 0.35);
    p.rect(B.x0, y - 50, B.x1 - B.x0, 112, 0x24182c, 0.6);
  }
  for (const s of spots('cinema')) { seatTop(p, s.x, s.y, UPA, 0x8a1c2c, 0x5a0f1c, 64); p.rect(s.x + 34, s.y - 26, 8, 52, 0x2a1a20); }
  for (let y = 360; y < B.y1; y += 64) { p.rect(B.x0 + 8, y, 6, 6, 0xffe08a, 0.6); }
  p.box(548, 290, 50, 22, 4, 0x2e7d32); p.rect(556, 297, 34, 8, 0xc8f7c5);
}
const UPA = -Math.PI / 2, DOWNA = Math.PI / 2;

function sceneLibrary(p: Painter) {
  planks(p, 0x5a3e2b, 0x000000, 0.18);
  wall(p, 0x3d2b22);
  const books = [0x8a1c2c, 0x3d6ea8, 0x2f8a4a, 0xc9a227, 0x5b4bb7, 0xd46a2f, 0xe7e2f5];
  const shelf = (x: number, y: number, w: number, h: number, vert: boolean) => {
    p.box(x, y, w, h, 3, 0x4a2a1a);
    if (vert) for (let yy = y + 6; yy < y + h - 6; yy += 12) p.rect(x + 6, yy, w - 12, 9, books[(yy / 12 | 0) % books.length]);
    else for (let xx = x + 6; xx < x + w - 6; xx += 12) p.rect(xx, y + 6, 9, h - 12, books[(xx / 12 | 0) % books.length]);
  };
  shelf(30, 80, 540, 60, false);
  shelf(B.x0 + 4 < 0 ? -30 : 6, 180, 40, 760, true); shelf(554, 180, 40, 760, true);
  p.box(220, 180, 160, 60, 6, 0x6b4423); p.rect(236, 192, 40, 30, 0xfdf6e3); p.circle(350, 206, 10, 0xc9a227);
  p.ellipse(300, 500, 150, 60, 0x6b2a2a, 0.5);
  for (const [x, y] of [[165, 360], [435, 360], [165, 640], [435, 640]]) {
    p.box(x - 112, y - 44, 224, 92, 8, 0x6b4423);
    p.rect(x - 70, y + 8, 40, 28, 0xfdf6e3); p.rect(x - 51, y + 8, 2, 28, 0x9a8a70); p.rect(x + 32, y + 8, 40, 28, 0xfdf6e3); p.rect(x + 51, y + 8, 2, 28, 0x9a8a70);
    p.rect(x - 4, y - 30, 8, 26, 0xc9a227); p.ellipse(x, y - 30, 30, 12, 0x2f8a4a); p.ellipse(x, y - 32, 24, 7, 0x5fbf6a);
    for (const dx of [-52, 52]) p.rrect(x + dx - 28, y + 84 - 4, 56, 44, 8, 0x5b3a29);
  }
}

function sceneOffice(p: Painter) {
  fill(p, 0x4a5568);
  tiles(p, B.x0, 150, B.x1, B.y1, 0x4a5568, 0x435064, 60);
  wall(p, 0xd9dde3);
  for (let x = 120; x < 340; x += 70) { p.rect(x, 96, 50, 50, 0x9fd3ff, 0.7); p.rect(x, 96, 50, 4, 0x8a96a8); }
  p.box(16, 150, 84, 92, 4, 0x9aa3b0); p.rect(56, 154, 3, 84, 0x5d6573); p.rect(36, 248, 44, 4, 0xffc94a);
  p.rect(340, 150, 6, 190, 0x9fd3ff, 0.9); p.rect(340, 334, 260, 6, 0x9fd3ff, 0.9); p.rect(346, 156, 254, 178, 0x9fd3ff, 0.08);
  p.box(400, 190, 140, 50, 6, 0x6b4423); p.rect(440, 196, 60, 30, 0x222034); p.rect(444, 200, 52, 22, 0x4fa8e0, 0.6);
  p.circle(570, 300, 20, 0x3f6b3a); p.circle(562, 290, 12, 0x4e8a45);
  p.box(500, 182, 30, 12, 2, 0xc9a227);
  for (const [x, y] of [[150, 470], [400, 470], [150, 760], [400, 760]]) {
    p.box(x - 84, y - 40, 168, 80, 4, 0xe8e8e8); p.rect(x - 84, y - 2, 168, 4, 0xa0a8b4);
    for (const dy of [-1, 1]) {
      p.rect(x - 26, y + dy * 12 - 8, 52, 16, 0x222034); p.rect(x - 22, y + dy * 12 - 5, 44, 10, 0x4fa8e0, 0.7);
      p.rect(x - 20, y + dy * 30 - 4, 40, 8, 0x5d6573); p.rect(x + 34, y + dy * 26 - 8, 14, 16, 0xffffff);
      p.circle(x, y + dy * 72, 26, 0x222034); p.circle(x, y + dy * 72, 20, 0x3b4150);
    }
  }
  p.box(24, 520, 50, 70, 6, 0x5d6573); p.rect(32, 530, 34, 20, 0x222034); p.circle(49, 572, 6, 0xd14b3a);
  p.box(24, 860, 40, 70, 6, 0x9fd3ff); p.rect(30, 840, 28, 24, 0x4fa8e0, 0.7);
}

function scenePlane(p: Painter) {
  fill(p, 0x0f1630);
  for (let i = 0; i < 12; i++) { const x = B.x0 + (i * 151) % (B.x1 - B.x0), y = B.y0 + (i * 89) % (B.y1 - B.y0); p.ellipse(x, y, 60, 18, 0xffffff, 0.05); }
  p.shape(56, 40, 544, B.y1, (x, y) => y > 200 || ((x - 300) / 244) ** 2 + ((y - 200) / 160) ** 2 <= 1, 0xd9dde3);
  p.shape(66, 50, 534, B.y1, (x, y) => y > 210 || ((x - 300) / 234) ** 2 + ((y - 210) / 150) ** 2 <= 1, 0x34406b);
  p.rect(262, 160, 76, B.y1 - 160, 0x2a3356); for (let y = 170; y < B.y1; y += 30) p.rect(296, y, 8, 12, 0xffe08a, 0.25);
  p.box(110, 190, 140, 50, 6, 0xbfc5cf); p.box(350, 190, 140, 50, 6, 0xbfc5cf); p.rect(130, 200, 40, 30, 0x8a96a8); p.rect(370, 200, 30, 30, 0xd14b3a, 0.7);
  for (let y = 300; y < B.y1; y += 120) { p.ellipse(62, y, 6, 14, 0x0f1630); p.ellipse(538, y, 6, 14, 0x0f1630); }
  for (const s of spots('plane')) { seatTop(p, s.x, s.y, UPA, 0x5d6d9a, 0x3a4670, 64); p.rect(s.x - 20, s.y + 30, 40, 10, 0xffffff, 0.8); }
}

/** Couchette ou lit superposé : cadre, matelas, oreiller (côté tête). */
function berth(p: Painter, x: number, y: number, dir: number, frame: number, sheet: number) {
  p.box(x - 120, y - 52, 240, 104, 6, frame); p.rrect(x - 112, y - 44, 224, 88, 6, sheet);
  p.box(x - 88 * dir - 26, y - 34, 52, 68, 12, 0xfbf7ef);
}

function sceneTrain(p: Painter) {
  fill(p, 0x241a14);
  for (const [y0, y1] of [[160, 560], [584, 960]]) {
    p.rect(40, y0, 520, y1 - y0, 0x5a3e2b); p.rect(40, y0, 520, 6, 0x2a1a10);
    for (let x = 52; x < 548; x += 40) p.rect(x, y0 + 8, 3, y1 - y0 - 10, 0x000000, 0.12);
    p.rect(286, y0 + 10, 28, y1 - y0 - 20, 0x3b2a1c);
    p.rect(0, (y0 + y1) / 2 - 40, 40, 80, 0x1a2440); p.rect(4, (y0 + y1) / 2 - 34, 32, 68, 0x31447a);
    p.rect(560, y0, 40, y1 - y0, 0x3b2a1c);
  }
  p.rect(40, 560, 520, 24, 0x1a120c);
  for (const s of spots('train')) berth(p, s.x, s.y, s.dir!, 0x3b2a1c, 0x2f6fa8);
  for (const y of [362, 774]) { p.rect(296, y - 20, 8, 40, 0xc9a227); p.box(270, y - 12, 60, 24, 4, 0x8a5a2b); }
}

function sceneColo(p: Painter) {
  planks(p, 0x7a5a3a, 0x000000, 0.2);
  wall(p, 0x4a6b8a);
  windowPane(p, 250, 96, 110, 48, 0x4a6b8a);
  for (let i = 0; i < 7; i++) p.shape(60 + i * 26, 96, 80 + i * 26, 124, (x, y) => Math.abs(x - (70 + i * 26)) <= (124 - y) * 0.36, [0xff5d73, 0xffd166, 0x4fc3f7, 0x7dffa8][i % 4]);
  p.box(420, 98, 50, 46, 4, 0xfdf6e3); p.rect(428, 106, 34, 4, 0x3d6ea8); p.rect(428, 116, 26, 4, 0x3d6ea8);
  for (const s of spots('colo')) { berth(p, s.x, s.y, s.dir!, 0x2f5a3c, 0x9ccc65); p.box(s.x + 100 * s.dir! - 20, s.y + 56, 40, 28, 4, 0x8a5a2b); }
  p.rect(260, B.y1 - 20, 80, 20, 0x3b2a1c);
  p.circle(300, 960, 0, 0);
}

function sceneBeach(p: Painter) {
  fill(p, 0xe8cf8f);
  for (let i = 0; i < 240; i++) { const x = B.x0 + (i * 53) % (B.x1 - B.x0), y = 260 + (i * 37) % Math.max(10, B.y1 - 260); p.rect(x, y, 3, 3, i % 3 ? 0xd4b878 : 0xf5e2b0); }
  p.rect(B.x0, B.y0, B.x1 - B.x0, 250 - B.y0, 0x3fa7d6);
  for (let y = B.y0 + 20; y < 240; y += 28) for (let x = al(B.x0, (y * 3) % 60, 60); x < B.x1; x += 60) p.rect(x, y, 30, 3, 0x9fdcf5, 0.6);
  p.shape(B.x0, 236, B.x1, 262, (x, y) => y < 248 + Math.sin(x / 26) * 8, 0xffffff, 0.8);
  p.box(520, 270, 50, 70, 4, 0xf2f2f2); p.rect(524, 274, 42, 18, 0xd14b3a); p.line(528, 340, 516, 380, 4, 0xbdbdbd); p.line(562, 340, 574, 380, 4, 0xbdbdbd);
  const towels = [[0xff5d73, 0xffffff], [0x4fc3f7, 0xffd166], [0x7dffa8, 0x2f8a4a], [0xffd166, 0xd46a2f], [0xb39ddb, 0xffffff], [0xff8a5c, 0x3d6ea8]];
  spots('beach').forEach((s, i) => {
    const [a, b] = towels[i % towels.length];
    p.rect(s.x - 124, s.y - 50, 248, 100, 0x000000, 0.15); p.rect(s.x - 120, s.y - 46, 240, 92, a);
    for (let x = s.x - 120; x < s.x + 120; x += 36) p.rect(x, s.y - 46, 14, 92, b, 0.8);
  });
  for (const [x, y] of [[480, 470], [90, 680], [520, 720]]) {
    p.ellipse(x + 14, y + 14, 66, 50, 0x000000, 0.12);
    p.shape(x - 60, y - 60, x + 60, y + 60, (xx, yy) => (xx - x) ** 2 + (yy - y) ** 2 <= 3600 && Math.floor((Math.atan2(yy - y, xx - x) + 3.2) / 0.785) % 2 === 0, 0xd14b3a);
    p.shape(x - 60, y - 60, x + 60, y + 60, (xx, yy) => (xx - x) ** 2 + (yy - y) ** 2 <= 3600 && Math.floor((Math.atan2(yy - y, xx - x) + 3.2) / 0.785) % 2 === 1, 0xffffff);
    p.circle(x, y, 6, 0x5b3a29);
  }
  p.rrect(300, 690, 46, 34, 6, 0xc9a26b); p.rect(306, 676, 8, 14, 0xc9a26b); p.rect(332, 676, 8, 14, 0xc9a26b);
  p.box(80, 470, 26, 24, 4, 0x4fc3f7); p.circle(400, 960, 16, 0xffd166);
}

function sceneLiving(p: Painter) {
  planks(p, 0x6b4f3a, 0x000000, 0.2);
  wall(p, 0x8a6a5a);
  p.box(200, 150, 200, 34, 6, 0x3b2a1c);
  p.box(220, 112, 160, 70, 4, 0x1a1a22); p.rect(228, 118, 144, 56, 0x4f6fa8, 0.8);
  p.ellipse(300, 600, 210, 140, 0x7d4a4a, 0.6); p.ellipse(300, 600, 190, 120, 0x9a5a5a, 0.4);
  p.box(230, 700, 140, 70, 10, 0x5b3a29); p.rect(250, 714, 30, 24, 0xfdf6e3); p.circle(330, 730, 10, 0xd14b3a); p.rect(300, 740, 40, 10, 0x222034);
  for (const s of spots('living')) if (s.seat !== undefined) { p.box(s.x - 56, s.y - 56, 112, 112, 22, 0x6b4f8a); p.rrect(s.x - 38, s.y - 38, 76, 76, 14, 0x8565a8); }
  p.box(40, 180, 70, 160, 4, 0x5b3a29); for (let y = 190; y < 330; y += 30) p.rect(48, y, 54, 20, [0x8a1c2c, 0x3d6ea8, 0xc9a227][(y / 30 | 0) % 3]);
  p.circle(540, 220, 26, 0x3f6b3a); p.circle(530, 205, 16, 0x4e8a45);
  p.ellipse(520, 960 - 70, 40, 26, 0xd46a2f); p.ellipse(520, 960 - 70, 30, 18, 0xffb36e);
}

const SCENES = { room: sceneRoom, teen: sceneTeen, tent: sceneTent, parents: sceneParents, building: sceneBuilding,
  bus: sceneBus, classroom: sceneClassroom, restaurant: sceneRestaurant, cinema: sceneCinema, library: sceneLibrary,
  office: sceneOffice, plane: scenePlane, train: sceneTrain, colo: sceneColo, beach: sceneBeach, living: sceneLiving } as Record<string, (p: Painter) => void>;

/** Meubles des dormeurs (fixes) : lit, canapé, duvet, oreiller. */
function furniture(p: Painter, w: World) {
  for (const q of w.people) {
    const d = q.dir, hx = q.x - 88 * d;
    if (q.seat !== undefined || q.furn === 'towel' || q.furn === 'bunk') continue;
    if (w.L.scene === 'building') {
      if (q.furn === 'couch') { p.box(q.x - 120, q.y - 54, 240, 108, 20, 0x6b4f8a); p.rrect(q.x - 104, q.y - 38, 208, 76, 12, 0x8565a8); p.box(hx - 26, q.y - 30, 52, 60, 12, 0xe9c46a); }
      else { p.box(q.x - 118, q.y - 56, 236, 112, 10, 0x5b3a29); p.rrect(q.x - 110, q.y - 48, 220, 96, 8, 0xe8e2d6); p.box(hx - 28, q.y - 38, 56, 76, 12, 0xfbf7ef); }
      continue;
    }
    if (topBed(q, w.L.scene)) continue; // lit dessiné par le sprite de Gérard
    if (q.furn === 'bed') {
      p.box(q.x - 128, q.y - 64, 256, 128, 12, 0x5b3a29); p.rrect(q.x - 120, q.y - 56, 240, 112, 10, 0xe8e2d6);
      p.box(hx - 32, q.y - 44, 62, 88, 14, 0xfbf7ef);
    } else if (q.furn === 'couch') {
      p.box(q.x - 132, q.y - 60, 264, 120, 22, 0x6b4f8a); p.rrect(q.x - 114, q.y - 42, 228, 84, 14, 0x8565a8);
      p.box(hx - 26, q.y - 34, 52, 68, 14, 0xe9c46a);
    } else if (q.furn === 'bag') {
      p.rrect(q.x - 134, q.y - 54, 268, 108, 50, 0x000000, 0.25);
      p.box(hx - 40, q.y - 48, 90, 96, 40, q.blanket); p.rrect(hx - 30, q.y - 38, 60, 76, 14, 0xd9d4c7);
    } else p.box(hx - 32, q.y - 44, 62, 88, 14, 0xfbf7ef);
  }
}


/* ======================================================================
 * Grand écran : les pièces fermées ont de vrais murs latéraux, une porte
 * entrouverte qui laisse passer la lumière, et un couloir sombre derrière.
 * Les lieux en extérieur prolongent simplement leur décor.
 * ==================================================================== */
/** Lieux déjà passés en vue 3/4 (profondeur) : prototype sur la chambre. */
export const DEPTH = new Set(['room']);
/** Lieux joués en vue rapprochée (caméra qui suit, zoom) : prototype sur la chambre. */
export const ZOOM_SCENES = new Set(['room']);
export const INDOOR = new Set(['room', 'teen', 'parents', 'living', 'classroom', 'restaurant', 'cinema', 'library', 'office', 'colo']);
const HALL: Record<string, { floor: number; wall: number; light: number; kind: 'home' | 'school' | 'public' }> = {
  room: { floor: 0x1c1726, wall: 0x2b2540, light: 0xffd166, kind: 'home' },
  teen: { floor: 0x1a1726, wall: 0x3b2f5c, light: 0xb39ddb, kind: 'home' },
  parents: { floor: 0x1f1916, wall: 0x4a3a33, light: 0xffd166, kind: 'home' },
  living: { floor: 0x2a2018, wall: 0x8a6a5a, light: 0xffd166, kind: 'home' },
  classroom: { floor: 0x2a2a2a, wall: 0x6f9a7a, light: 0xdfe8ff, kind: 'school' },
  colo: { floor: 0x2a2016, wall: 0x4a6b8a, light: 0xffd166, kind: 'school' },
  library: { floor: 0x22180f, wall: 0x3d2b22, light: 0xffd166, kind: 'public' },
  office: { floor: 0x262b36, wall: 0xd9dde3, light: 0xdfe8ff, kind: 'public' },
  restaurant: { floor: 0x241410, wall: 0x7a2e2e, light: 0xffb34a, kind: 'public' },
  cinema: { floor: 0x120c16, wall: 0x2a1a2a, light: 0xffb34a, kind: 'public' },
};
function frameRoom(p: Painter, key: string) {
  if (B.x0 > -6 && B.x1 < W + 6) return;
  const h = HALL[key], T = 30, y0 = B.y0, y1 = B.y1;
  for (const side of [-1, 1] as const) {
    const wx0 = side < 0 ? -T : W, wx1 = wx0 + T;            // épaisseur du mur
    const ox0 = side < 0 ? B.x0 : W + T, ox1 = side < 0 ? -T : B.x1; // couloir
    if (ox1 <= ox0) continue;
    // mur latéral (vu du dessus) : arête claire côté pièce, ombre côté couloir
    p.rect(wx0, y0, T, y1 - y0, h.wall); p.rect(wx0, y0, T, y1 - y0, 0x000000, 0.35);
    p.rect(side < 0 ? wx1 - 4 : wx0, y0, 4, y1 - y0, 0xffffff, 0.12);
    p.rect(side < 0 ? wx0 : wx1 - 4, y0, 4, y1 - y0, 0x000000, 0.4);
    // ombre portée du mur dans la pièce
    for (let k = 0; k < 4; k++) p.rect(side < 0 ? 0 : W - (k + 1) * 8, 150, 8, y1 - 150, 0x000000, 0.06);
    // porte entrouverte et lumière du couloir qui entre dans la pièce
    const dy = doorY(key, side), dh = 90;
    p.rect(wx0, dy, T, dh, h.floor);
    p.shape(side < 0 ? 0 : W - 150, dy - 20, side < 0 ? 150 : W, dy + dh + 20, (x, y) => {
      const d = side < 0 ? x : W - x; return y > dy - d * 0.15 && y < dy + dh + d * 0.15;
    }, h.light, 0.06);
    const hx = side < 0 ? wx1 : wx0; p.line(hx, dy, hx + side * -1 * 0 + (side < 0 ? 34 : -34), dy + 26, 6, 0x8a5a2b);
    p.circle(hx + (side < 0 ? 30 : -30), dy + 24, 3, 0xc9a227);
  }
}
/** Plage et camping sur grand écran : on prolonge sable, serviettes, parasols. */
function extendOutdoor(p: Painter, key: string) {
  if (key !== 'beach' || (B.x0 > -6 && B.x1 < W + 6)) return;
  const cols = [[0xff5d73, 0xffffff], [0x4fc3f7, 0xffd166], [0x7dffa8, 0x2f8a4a], [0xb39ddb, 0xffffff]];
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = side < 0 ? -120 - (i % 2) * 220 : W + 120 + (i % 2) * 220, y = 330 + i * 110 + (i % 2) * 30;
    if (x < B.x0 - 80 || x > B.x1 + 80) continue;
    if (i % 3 === 2) {
      p.ellipse(x + 14, y + 14, 60, 44, 0x000000, 0.12);
      p.shape(x - 54, y - 54, x + 54, y + 54, (xx, yy) => (xx - x) ** 2 + (yy - y) ** 2 <= 2916 && Math.floor((Math.atan2(yy - y, xx - x) + 3.2) / 0.785) % 2 === 0, [0x3d6ea8, 0xffd166, 0x7dffa8][i % 3]);
      p.shape(x - 54, y - 54, x + 54, y + 54, (xx, yy) => (xx - x) ** 2 + (yy - y) ** 2 <= 2916 && Math.floor((Math.atan2(yy - y, xx - x) + 3.2) / 0.785) % 2 === 1, 0xffffff);
    } else {
      const [a, b] = cols[(i + (side > 0 ? 1 : 0)) % 4];
      p.rect(x - 100, y - 36, 200, 72, 0x000000, 0.12); p.rect(x - 96, y - 40, 192, 72, a); for (let xx = x - 96; xx < x + 96; xx += 32) p.rect(xx, y - 40, 12, 72, b, 0.8);
      p.circle(x + 60, y + 50, 6, 0xffd166); p.box(x - 80, y + 44, 16, 20, 4, 0xff5d73);
    }
  }
}

export function bakeBackground(scene: Phaser.Scene, w: World, v: View) {
  B = { x0: v.x0, y0: v.y0, x1: v.x1, y1: v.y1 };
  const g = scene.make.graphics({}, false); const p = new Painter(g);
  const key = SCENES[w.L.scene] ? w.L.scene : 'room';
  Painter.depth = DEPTH.has(key);
  if (key === 'classroom' && scene.textures.exists('bg_class')) {
    // Décor illustré (test) : l'image remplace le décor dessiné par code ; les élèves et la prof restent par-dessus.
    p.rect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, 0x13131b);
    const rt0 = scene.add.renderTexture(v.x0, v.y0, v.VW, v.VH).setOrigin(0, 0);
    rt0.draw(g, v.OX, v.OY); g.destroy();
    const im = scene.make.image({ key: 'bg_class', add: false }).setOrigin(0, 0); rt0.draw(im, v.OX, v.OY + 40); im.destroy();
    const g2 = scene.make.graphics({}, false), p2 = new Painter(g2); furniture(p2, w); rt0.draw(g2, v.OX, v.OY); g2.destroy();
    return rt0;
  }
  SCENES[key](p);
  const deco = decorate2(p, key, B);
  deco.labels.push(...floorPlan(p, key, B));
  if (INDOOR.has(key)) frameRoom(p, key); else extendOutdoor(p, key);
  furniture(p, w);
  Painter.depth = false;
  const rt = scene.add.renderTexture(v.x0, v.y0, v.VW, v.VH).setOrigin(0, 0);
  rt.draw(g, v.OX, v.OY); g.destroy();
  // Petits textes et tampons d'images du décor (affiches, panneaux, gags)
  for (const s of deco.stamps) { const im = scene.make.image({ key: s.key, add: false }).setScale(s.scale).setAngle(s.angle || 0).setAlpha(s.alpha ?? 1); rt.draw(im, s.x + v.OX, s.y + v.OY); im.destroy(); }
  for (const l of deco.labels) {
    const t = scene.make.text({ add: false, text: l.s, style: { fontFamily: '"Pixelify Sans", monospace', fontSize: `${l.size}px`, color: l.color, fontStyle: l.bold ? 'bold' : 'normal', stroke: parseInt(l.color.slice(1), 16) > 0x999999 || /#ff|#ffd|#9b|#c8|#7d/.test(l.color) ? '#1a1530' : '#fdf6e3', strokeThickness: 3 } }).setOrigin(0.5).setRotation(l.angle || 0).setResolution(TEXT_RES);
    rt.draw(t, l.x + v.OX, l.y + v.OY); t.destroy();
  }
  return rt;
}

/* ======================================================================
 * Niveaux à plusieurs pièces : chaque pièce a son décor complet,
 * les murs épais les séparent, les portes sont percées dedans.
 * Les battants (ouverts / fermés) sont dessinés en direct par le Renderer.
 * ==================================================================== */
export const MAP_PAD = 160;
export function bakeMap(scene: Phaser.Scene, w: World, plan: Plan) {
  const P = MAP_PAD, RW = plan.MW + 2 * P, RH = plan.MH + 2 * P;
  const rt = scene.add.renderTexture(-P, -P, RW, RH).setOrigin(0, 0);
  const stampAll = (deco: { labels: { x: number; y: number; s: string; size: number; color: string; angle?: number; bold?: boolean }[]; stamps: { key: string; x: number; y: number; scale: number; angle?: number; alpha?: number }[] }, ox: number, oy: number) => {
    for (const s of deco.stamps) { const im = scene.make.image({ key: s.key, add: false }).setScale(s.scale).setAngle(s.angle || 0).setAlpha(s.alpha ?? 1); rt.draw(im, s.x + ox, s.y + oy); im.destroy(); }
    for (const l of deco.labels) {
      const t = scene.make.text({ add: false, text: l.s, style: { fontFamily: '"Pixelify Sans", monospace', fontSize: `${l.size}px`, color: l.color, fontStyle: l.bold ? 'bold' : 'normal', stroke: parseInt(l.color.slice(1), 16) > 0x999999 || /#ff|#ffd|#9b|#c8|#7d/.test(l.color) ? '#1a1530' : '#fdf6e3', strokeThickness: 3 } }).setOrigin(0.5).setRotation(l.angle || 0).setResolution(TEXT_RES);
      rt.draw(t, l.x + ox, l.y + oy); t.destroy();
    }
  };
  // Fond : la nuit dehors, puis la masse des murs autour des pièces
  { const g = scene.make.graphics({}, false), p = new Painter(g);
    p.rect(0, 0, RW, RH, 0x0b0d1a);
    for (let i = 0; i < 90; i++) p.rect((i * 211) % RW, (i * 137) % RH, 3, 3, 0xfff6c8, 0.25);
    for (const r of plan.rooms) {
      const wc = HALL[plan.def.rooms[plan.rooms.indexOf(r)].scene]?.wall ?? 0x2b2540;
      p.rect(r.x0 + P - GAP / 2, r.y0 + P - GAP / 2, 600 + GAP, 960 + GAP, wc); p.rect(r.x0 + P - GAP / 2, r.y0 + P - GAP / 2, 600 + GAP, 960 + GAP, 0x000000, 0.45);
    }
    rt.draw(g); g.destroy(); }
  // Chaque pièce : son décor complet, dessiné dans ses coordonnées locales
  plan.def.rooms.forEach((rd, i) => {
    const r = plan.rooms[i], key = SCENES[rd.scene] ? rd.scene : 'room';
    B = { x0: 0, y0: 0, x1: W, y1: H };
    if (key === 'classroom' && scene.textures.exists('bg_class')) {
      // Décor illustré (test) : l'image remplace le décor dessiné par code.
      const g0 = scene.make.graphics({}, false), p0 = new Painter(g0); p0.rect(0, 0, W, H, 0x13131b); rt.draw(g0, r.x0 + P, r.y0 + P); g0.destroy();
      const im = scene.make.image({ key: 'bg_class', add: false }).setOrigin(0, 0); rt.draw(im, r.x0 + P, r.y0 + P + 40); im.destroy();
      stampAll({ labels: [{ x: 300, y: 28, s: rd.name.toUpperCase(), size: 22, color: '#fdf6e3', bold: true }], stamps: [] }, r.x0 + P, r.y0 + P);
      return;
    }
    const g = scene.make.graphics({}, false), p = new Painter(g);
    SCENES[key](p);
    const deco = decorate2(p, key, B);
    // ombre des murs sur les bords
    for (let k = 0; k < 4; k++) { p.rect(k * 6, 150, 6, H - 150, 0x000000, 0.08); p.rect(W - (k + 1) * 6, 150, 6, H - 150, 0x000000, 0.08); p.rect(0, H - (k + 1) * 6, W, 6, 0x000000, 0.08); }
    rt.draw(g, r.x0 + P, r.y0 + P); g.destroy();
    deco.labels.push({ x: 300, y: 28, s: rd.name.toUpperCase(), size: 22, color: '#fdf6e3', bold: true });
    stampAll(deco, r.x0 + P, r.y0 + P);
  });
  // Encadrements de portes (le passage, vu du dessus)
  { const g = scene.make.graphics({}, false), p = new Painter(g);
    for (const d of plan.doors) {
      const a = d.leaf, fl = HALL[plan.def.rooms[d.d.a].scene]?.floor ?? 0x1c1726;
      if (d.vert) {
        p.rect(a.x0 + P - 6, a.y0 + P, a.x1 - a.x0 + 12, a.y1 - a.y0, fl);
        p.rect(a.x0 + P - 6, a.y0 + P - 6, a.x1 - a.x0 + 12, 6, 0x8a5a2b); p.rect(a.x0 + P - 6, a.y1 + P, a.x1 - a.x0 + 12, 6, 0x8a5a2b);
      } else {
        // la porte traverse aussi le mur du fond de la pièce du dessous
        const yb = a.y1 + 150;
        p.rect(a.x0 + P, a.y0 + P - 6, a.x1 - a.x0, yb - a.y0 + 6, fl);
        p.rect(a.x0 + P - 6, a.y0 + P - 6, 6, yb - a.y0 + 6, 0x8a5a2b); p.rect(a.x1 + P, a.y0 + P - 6, 6, yb - a.y0 + 6, 0x8a5a2b);
        p.rect(a.x0 + P, yb + P - 3, a.x1 - a.x0, 3, 0x000000, 0.4);
      }
    }
    rt.draw(g); g.destroy(); }
  // Meubles des dormeurs (coordonnées du plan)
  { const g = scene.make.graphics({}, false), p = new Painter(g); furniture(p, w); rt.draw(g, P, P); g.destroy(); }
  // Meubles qui bloquent (recoins) et cachettes (Bzzrawl!)
  if (plan.def.blocks || plan.def.hides) { const g = scene.make.graphics({}, false), p = new Painter(g); blocksAndHides(p, plan); rt.draw(g, P, P); g.destroy(); }
  return rt;
}

/** Meubles infranchissables et cachettes, vus du dessus. */
function blocksAndHides(p: Painter, plan: Plan) {
  for (const b of plan.def.blocks || []) {
    const { x, y, w, h } = b;
    p.rrect(x + 6, y + 8, w, h, 6, 0x000000, 0.35); // ombre portée
    if (b.kind === 'shelf') {
      p.box(x, y, w, h, 4, 0x6b4423);
      for (let i = 0, bx = x + 6; bx < x + w - 10; i++) { const bw = 8 + (i * 7) % 9; p.rect(bx, y + 5, bw, h - 10, [0xd0142f, 0x3d6ea8, 0xe9c46a, 0x2f8a4a, 0x8565a8][i % 5]); bx += bw + 3; }
    } else if (b.kind === 'wardrobe') {
      p.box(x, y, w, h, 4, 0x6b4423); p.rect(x + 3, y + 3, w - 6, 4, 0xffffff, 0.15);
      if (w > h) p.rect(x + w / 2 - 1, y, 3, h, 0x000000, 0.4); else p.rect(x, y + h / 2 - 1, w, 3, 0x000000, 0.4);
      p.rect(x + w / 2 - 8, y + h / 2 - 12, 4, 8, 0xe9c46a); p.rect(x + w / 2 + 4, y + h / 2 + 4, 4, 8, 0xe9c46a);
    } else if (b.kind === 'column') {
      p.box(x, y, w, h, 6, 0x6a6380); p.rect(x + 5, y + 4, 6, h - 8, 0xffffff, 0.18); p.rect(x + w - 10, y + 4, 5, h - 8, 0x000000, 0.25);
      p.box(x - 6, y - 6, w + 12, 12, 3, 0x857da0); p.box(x - 6, y + h - 6, w + 12, 12, 3, 0x857da0);
    } else {
      p.box(x, y, w, h, 6, 0x3d6ea8); p.rect(x, y + h * 0.35, w, 4, 0x1a1530, 0.6); p.rect(x + w / 2 - 6, y + h * 0.35 - 4, 12, 12, 0xe9c46a);
    }
  }
  for (const c of plan.def.hides || []) {
    const { x, y, w, h } = c;
    if (c.kind === 'curtain') {
      p.rect(x, y, w, 8, 0x8a5a2b);
      for (let i = 0; i * 14 < w; i++) p.rect(x + i * 14, y + 8, Math.min(14, w - i * 14), h - 8 - (i % 2) * 6, i % 2 ? 0x5e2440 : 0x7a2f4f);
      p.rect(x, y + h - 10, w, 4, 0x000000, 0.2);
    } else if (c.kind === 'plant') {
      const cx = x + w / 2, cy = y + h / 2;
      p.circle(cx, cy + 6, 22, 0x8a4a2b); p.circle(cx, cy + 6, 16, 0x3b2418);
      const R = Math.min(w, h) / 2;
      for (let i = 0; i < 9; i++) { const a = i * 0.7, r = R * (0.35 + (i % 3) * 0.22); p.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, R * 0.42, R * 0.22, i % 2 ? 0x2f8a4a : 0x3fa85a, 1, a); }
    } else {
      const C = [0xe9c46a, 0x3d6ea8, 0xd06a8a, 0xe8e2d6, 0x8565a8];
      for (let i = 0; i < 7; i++) p.ellipse(x + w * (0.2 + ((i * 37) % 60) / 100), y + h * (0.25 + ((i * 53) % 55) / 100), w * 0.26, h * 0.16, C[i % C.length], 1, i * 0.5);
    }
    // Contour pointillé discret : on apprend vite que c'est une cachette.
    for (let k = 0; k < w; k += 18) { p.rect(x + k, y, 9, 3, 0xffffff, 0.25); p.rect(x + k, y + h - 3, 9, 3, 0xffffff, 0.25); }
    for (let k = 0; k < h; k += 18) { p.rect(x, y + k, 3, 9, 0xffffff, 0.25); p.rect(x + w - 3, y + k, 3, 9, 0xffffff, 0.25); }
  }
}
