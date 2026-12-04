import Phaser from 'phaser';
import { W, H } from '../config';
import { Painter } from '../pixel/painter';
import type { World } from './world';
import type { View } from '../view';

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

const SCENES = { room: sceneRoom, teen: sceneTeen, tent: sceneTent, parents: sceneParents, building: sceneBuilding };

/** Meubles des dormeurs (fixes) : lit, canapé, duvet, oreiller. */
function furniture(p: Painter, w: World) {
  for (const q of w.people) {
    const d = q.dir, hx = q.x - 88 * d;
    if (w.L.scene === 'building') {
      if (q.furn === 'couch') { p.box(q.x - 120, q.y - 54, 240, 108, 20, 0x6b4f8a); p.rrect(q.x - 104, q.y - 38, 208, 76, 12, 0x8565a8); p.box(hx - 26, q.y - 30, 52, 60, 12, 0xe9c46a); }
      else { p.box(q.x - 118, q.y - 56, 236, 112, 10, 0x5b3a29); p.rrect(q.x - 110, q.y - 48, 220, 96, 8, 0xe8e2d6); p.box(hx - 28, q.y - 38, 56, 76, 12, 0xfbf7ef); }
      continue;
    }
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

export function bakeBackground(scene: Phaser.Scene, w: World, v: View) {
  B = { x0: v.x0, y0: v.y0, x1: v.x1, y1: v.y1 };
  const g = scene.make.graphics({}, false); const p = new Painter(g);
  (SCENES[w.L.scene] || sceneRoom)(p);
  furniture(p, w);
  const rt = scene.add.renderTexture(v.x0, v.y0, v.VW, v.VH).setOrigin(0, 0);
  rt.draw(g, v.OX, v.OY); g.destroy();
  return rt;
}
