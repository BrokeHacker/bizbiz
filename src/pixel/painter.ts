import Phaser from 'phaser';
import { FINE as PX, LINE } from '../config';
import { segDist } from '../util';

/**
 * Dessin "pixel art" procédural : toutes les formes sont rasterisées sur une grille fine (FINE unité).
 * On teste le centre de chaque cellule et on fusionne les cellules voisines d'une ligne en un seul rectangle.
 */
/** Menus : les anciens fonds sombres passent dans la palette violette « jeu mobile ». */
const MENU_REMAP: Record<number, number> = { 0x17152b: 0x3d3399, 0x221d40: 0x4a3fb0, 0x3a3466: 0x7d70ee, 0x26214a: 0x2a2270 };

export class Painter {
  constructor(public g: Phaser.GameObjects.Graphics) {}

  private snap(v: number) { return Math.floor(v / PX) * PX; }

  clear() { this.g.clear(); }

  rect(x: number, y: number, w: number, h: number, c: number, a = 1) {
    const x0 = this.snap(x), y0 = this.snap(y), x1 = this.snap(x + w), y1 = this.snap(y + h);
    if (x1 <= x0 || y1 <= y0) return;
    this.g.fillStyle(c, a); this.g.fillRect(x0, y0, x1 - x0, y1 - y0);
  }

  /** Remplit toutes les cellules de la boîte dont le centre vérifie `test`. */
  shape(minx: number, miny: number, maxx: number, maxy: number, test: (x: number, y: number) => boolean, c: number, a = 1) {
    this.g.fillStyle(c, a);
    const x0 = this.snap(minx), y0 = this.snap(miny), h = PX / 2;
    for (let y = y0; y < maxy; y += PX) {
      let run = NaN;
      for (let x = x0; ; x += PX) {
        const inside = x < maxx && test(x + h, y + h);
        if (inside && run !== run) run = x;
        else if (!inside && run === run) { this.g.fillRect(run, y, x - run, PX); run = NaN; }
        if (x >= maxx) break;
      }
    }
  }

  circle(cx: number, cy: number, r: number, c: number, a = 1) {
    const r2 = r * r;
    this.shape(cx - r, cy - r, cx + r, cy + r, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r2, c, a);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: number, a = 1, rot = 0) {
    const R = Math.max(rx, ry), co = Math.cos(rot), si = Math.sin(rot);
    this.shape(cx - R, cy - R, cx + R, cy + R, (x, y) => {
      const dx = x - cx, dy = y - cy, u = dx * co + dy * si, v = -dx * si + dy * co;
      return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1;
    }, c, a);
  }

  rrect(x: number, y: number, w: number, h: number, r: number, c: number, a = 1) {
    if (w <= 0 || h <= 0) return;
    if (MENU_REMAP[c] !== undefined && this.g.scene?.sys.settings.key !== 'Game') c = MENU_REMAP[c];
    r = Math.min(r, w / 2, h / 2);
    this.shape(x, y, x + w, y + h, (px, py) => {
      const cx = Math.max(x + r, Math.min(px, x + w - r)), cy = Math.max(y + r, Math.min(py, y + h - r));
      return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
    }, c, a);
  }

  /** Rectangle arrondi avec contour sombre d'un pixel (style pixel art). */
  /** Mode « profondeur » (vue 3/4) : ombre portée décalée + face avant visible sous chaque volume. */
  static depth = false;
  box(x: number, y: number, w: number, h: number, r: number, fill: number, outline = 0x1a1530, a = 1) {
    if (Painter.depth && a === 1 && w >= 20 && h >= 20) {
      const lip = Math.min(26, Math.max(8, Math.round(h * 0.3)));
      for (let k = 3; k >= 1; k--) this.rrect(x + 10 * k, y + lip + 12 * k, w + 2 * k, h + 2 * k, r + 2 * k, 0x000000, 0.2);   // ombre portée longue et douce
      this.rrect(x - LINE, y + lip - LINE, w + LINE * 2, h + LINE * 2, r + LINE, outline);
      this.rrect(x, y + lip, w, h, r, shade(fill, 0.5));                                                                       // face avant
      this.rrect(x, y + lip + h * 0.55, w, h * 0.45, r, 0x000000, 0.25);                                                       // bas de la face dans l'ombre
    }
    this.rrect(x - LINE, y - LINE, w + LINE * 2, h + LINE * 2, r + LINE, outline, a);
    this.rrect(x, y, w, h, r, fill, a);
    if (Painter.depth && a === 1 && w >= 20 && h >= 20) this.rrect(x + 3, y + 2, w - 6, 5, 2.5, shade(fill, 1.5), 0.85);  // arête éclairée
  }

  line(x1: number, y1: number, x2: number, y2: number, w: number, c: number, a = 1) {
    const r = w / 2;
    this.shape(Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r,
      (x, y) => segDist(x, y, x1, y1, x2, y2) <= r, c, a);
  }

  ring(cx: number, cy: number, r: number, th: number, c: number, a = 1, dash = 0, phase = 0, arc = Math.PI * 2) {
    const R = r + th;
    this.shape(cx - R, cy - R, cx + R, cy + R, (x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r + th / 2 || d < r - th / 2) return false;
      let ang = Math.atan2(y - cy, x - cx) + Math.PI / 2; if (ang < 0) ang += Math.PI * 2;
      if (ang > arc) return false;
      return dash ? Math.floor((ang * r + phase) / dash) % 2 === 0 : true;
    }, c, a);
  }

  wedge(cx: number, cy: number, R: number, ang: number, half: number, c: number, a = 1) {
    this.shape(cx - R, cy - R, cx + R, cy + R, (x, y) => {
      const d = Math.hypot(x - cx, y - cy); if (d > R) return false;
      let da = Math.atan2(y - cy, x - cx) - ang;
      while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      return Math.abs(da) <= half;
    }, c, a);
  }

  /** Ligne pointillée (visée). */
  dashed(x1: number, y1: number, x2: number, y2: number, w: number, c: number, a: number, dash = 12, phase = 0) {
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    for (let s = -((phase % (dash * 2)) + dash * 2) % (dash * 2); s < L; s += dash * 2) {
      const a0 = Math.max(0, s), a1 = Math.min(L, s + dash); if (a1 <= a0) continue;
      this.line(x1 + ux * a0, y1 + uy * a0, x1 + ux * a1, y1 + uy * a1, w, c, a);
    }
  }
}

/** Éclaircit (> 1) ou assombrit (< 1) une couleur 0xRRGGBB. */
export function shade(c: number, k: number) {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}
