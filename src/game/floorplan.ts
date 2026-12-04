import { W } from '../config';
import { Painter } from '../pixel/painter';
import type { Label } from './decor';

/* ======================================================================
 * Grand écran : vue du dessus du lieu entier.
 * La pièce jouée est au centre ; à gauche et à droite, on voit le reste
 * du bâtiment (autres pièces, couloirs, cuisine…) puis l'extérieur.
 * Les pièces sont décrites en coordonnées « u » : distance au mur de la
 * pièce centrale (0 = contre le mur, croissant vers le bord de l'écran).
 * ==================================================================== */

type Box = { x0: number; y0: number; x1: number; y1: number };
export interface R { x: number; y: number; w: number; h: number; s: -1 | 1 }
type Furn = (p: Painter, r: R, L?: Label[]) => void;
type Door = ['near' | 'far', number] | ['n' | 's', number];
interface Room { u: [number, number]; y: [number, number]; floor: Furn; f?: Furn; doors?: Door[]; open?: boolean; dark?: number }
interface Side { door: number; rooms: Room[]; outside: Furn }
interface Plan { wall: number; L: Side; R: Side }

export const T = 30;            // épaisseur du mur de la pièce centrale
const WT = 12;                  // épaisseur des cloisons
const O = 0x1a1530;
let LBL: Label[] = [];

/** x (monde) à la fraction f de la largeur : 0 = côté pièce centrale, 1 = côté extérieur. */
const X = (r: R, f: number) => (r.s < 0 ? r.x + r.w * (1 - f) : r.x + r.w * f);
/** Petit rectangle centré à la fraction (f, g) de la pièce. */
const at = (r: R, f: number, g: number) => [X(r, f), r.y + r.h * g] as const;
const say = (x: number, y: number, s: string, size = 7, color = '#fdf6e3', bold = true) => LBL.push({ x, y, s, size: Math.max(12, Math.round(size * 2.1)), color, bold });

/* ---------- sols ---------- */
const wood = (c: number, line = 0x000000): Furn => (p, r) => {
  p.rect(r.x, r.y, r.w, r.h, c);
  for (let y = Math.floor(r.y / 24) * 24; y < r.y + r.h; y += 24) {
    p.rect(r.x, y, r.w, 3, line, 0.2);
    for (let x = r.x + ((y / 24) % 2 ? 40 : 100); x < r.x + r.w; x += 140) p.rect(x, y, 3, 24, line, 0.18);
  }
};
const tile = (a: number, b: number, sz = 30): Furn => (p, r) => {
  p.rect(r.x, r.y, r.w, r.h, a);
  for (let y = Math.floor(r.y / sz) * sz; y < r.y + r.h; y += sz)
    for (let x = Math.floor(r.x / sz) * sz; x < r.x + r.w; x += sz) if (((x + y) / sz) % 2 === 0) {
      const x0 = Math.max(x, r.x), y0 = Math.max(y, r.y); p.rect(x0, y0, Math.min(x + sz, r.x + r.w) - x0, Math.min(y + sz, r.y + r.h) - y0, b, 0.55);
    }
};
const carpet = (c: number, d: number): Furn => (p, r) => {
  p.rect(r.x, r.y, r.w, r.h, c);
  for (let i = 0; i < (r.w * r.h) / 900; i++) p.rect(r.x + ((i * 53) % r.w), r.y + ((i * 97) % r.h), 3, 3, d, 0.6);
};
const lino = (c: number): Furn => (p, r) => {
  p.rect(r.x, r.y, r.w, r.h, c);
  for (let y = Math.floor(r.y / 60) * 60; y < r.y + r.h; y += 60) p.rect(r.x, y, r.w, 2, 0x000000, 0.12);
  for (let x = Math.floor(r.x / 60) * 60; x < r.x + r.w; x += 60) p.rect(x, r.y, 2, r.h, 0x000000, 0.12);
};
const grass = (c = 0x1f3a24): Furn => (p, r) => {
  p.rect(r.x, r.y, r.w, r.h, c);
  for (let i = 0; i < (r.w * r.h) / 700; i++) { const x = r.x + ((i * 97) % r.w), y = r.y + ((i * 61) % r.h); p.line(x, y, x + 3, y - 9, 3, 0x78aa6e, 0.2); }
};
const asphalt: Furn = (p, r) => { p.rect(r.x, r.y, r.w, r.h, 0x1b1d24); for (let i = 0; i < (r.w * r.h) / 1200; i++) p.rect(r.x + ((i * 71) % r.w), r.y + ((i * 43) % r.h), 3, 3, 0x2a2d36); };

/* ---------- mobilier vu du dessus ---------- */
const glow = (p: Painter, x: number, y: number, r: number, c: number, a = 0.04) => { for (let k = 4; k >= 1; k--) p.circle(x, y, r * k / 4 + 6, c, a); };
function bed(p: Painter, x: number, y: number, w: number, h: number, blanket: number, head: -1 | 1, hair?: number | number[]) {
  p.box(x - w / 2, y - h / 2, w, h, 8, 0x5b3a29);
  p.rrect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 6, 0xe8e2d6);
  const n = h > 110 ? 2 : 1, ph = (h - 14 - (n - 1) * 6) / n, px = head < 0 ? x - w / 2 + 8 : x + w / 2 - 42;
  const bx = head < 0 ? x - w / 2 + 48 : x - w / 2 + 6;
  p.rrect(bx, y - h / 2 + 6, w - 54, h - 12, 6, blanket); p.rect(head < 0 ? bx : bx + w - 66, y - h / 2 + 6, 12, h - 12, 0xffffff, 0.25);
  const hs = hair === undefined ? [] : Array.isArray(hair) ? hair : [hair];
  for (let i = 0; i < n; i++) {
    const py = y - h / 2 + 7 + i * (ph + 6);
    p.box(px, py, 34, ph, 8, 0xfbf7ef);
    if (hs[i] !== undefined) { p.circle(px + 17, py + ph / 2, 13, 0xf1c27d); p.circle(px + 17 + head * 3, py + ph / 2, 12, hs[i]); p.ellipse(bx + (w - 54) / 2, py + ph / 2, 40, 16, 0x000000, 0.12); }
  }
}
const nightstand = (p: Painter, x: number, y: number) => { p.box(x - 16, y - 16, 32, 32, 4, 0x5b3a29); p.circle(x, y, 8, 0xf3d27a); };
function wardrobe(p: Painter, x: number, y: number, w: number, h: number, c = 0x6b4423) { p.box(x - w / 2, y - h / 2, w, h, 3, c); if (w > h) p.rect(x - 1, y - h / 2, 3, h, 0x000000, 0.4); else p.rect(x - w / 2, y - 1, w, 3, 0x000000, 0.4); }
function table(p: Painter, x: number, y: number, w: number, h: number, c: number, chairs: number, cc = 0x5b3a29) {
  const n = Math.max(1, chairs / 2 | 0);
  for (let i = 0; i < n; i++) { const cx = x - w / 2 + (w * (i + 0.5)) / n; p.box(cx - 13, y - h / 2 - 26, 26, 22, 5, cc); p.box(cx - 13, y + h / 2 + 4, 26, 22, 5, cc); }
  if (chairs % 2) { p.box(x - w / 2 - 26, y - 13, 22, 26, 5, cc); }
  p.box(x - w / 2, y - h / 2, w, h, 6, c);
}
function sofa(p: Painter, x: number, y: number, w: number, h: number, back: 'n' | 's' | 'e' | 'w', c = 0x6b4f8a) {
  p.box(x - w / 2, y - h / 2, w, h, 10, c);
  const d = 16, l = 0x000000;
  if (back === 'n') p.rect(x - w / 2, y - h / 2, w, d, l, 0.25); if (back === 's') p.rect(x - w / 2, y + h / 2 - d, w, d, l, 0.25);
  if (back === 'w') p.rect(x - w / 2, y - h / 2, d, h, l, 0.25); if (back === 'e') p.rect(x + w / 2 - d, y - h / 2, d, h, l, 0.25);
}
function tv(p: Painter, x: number, y: number, w: number, vert: boolean, on = true) {
  if (vert) { p.box(x - 6, y - w / 2, 12, w, 2, 0x111111); if (on) glow(p, x, y, w * 0.7, 0x7fb8ff, 0.035); }
  else { p.box(x - w / 2, y - 6, w, 12, 2, 0x111111); if (on) glow(p, x, y, w * 0.7, 0x7fb8ff, 0.035); }
}
const rug = (p: Painter, x: number, y: number, w: number, h: number, c: number, d: number) => { p.rrect(x - w / 2, y - h / 2, w, h, 8, c); p.rrect(x - w / 2 + 8, y - h / 2 + 8, w - 16, h - 16, 6, d); p.rrect(x - w / 2 + 14, y - h / 2 + 14, w - 28, h - 28, 4, c); };
const plant = (p: Painter, x: number, y: number, r = 22) => { p.box(x - r * 0.55, y - r * 0.55, r * 1.1, r * 1.1, 4, 0xb5653a); p.circle(x, y, r, 0x2f6b3a); p.circle(x - r * 0.4, y - r * 0.35, r * 0.55, 0x4e8a45); p.circle(x + r * 0.35, y - r * 0.1, r * 0.45, 0x4e8a45); };
function bathtub(p: Painter, x: number, y: number, w: number, h: number) { p.box(x - w / 2, y - h / 2, w, h, 16, 0xf4f4f6); p.rrect(x - w / 2 + 8, y - h / 2 + 8, w - 16, h - 16, 12, 0x9fd3ff); p.rrect(x - w / 2 + 12, y - h / 2 + 12, w - 24, h - 24, 10, 0xbfe7ff); }
function toilet(p: Painter, x: number, y: number, dir: 'n' | 's' | 'e' | 'w') {
  const v = dir === 'n' || dir === 's', sg = dir === 's' || dir === 'e' ? 1 : -1;
  if (v) { p.box(x - 16, y - sg * 22 - 8, 32, 16, 3, 0xf4f4f6); p.ellipse(x, y + sg * 4, 14, 20, 0xf4f4f6); p.ellipse(x, y + sg * 6, 8, 12, 0xbfe7ff); }
  else { p.box(x - sg * 22 - 8, y - 16, 16, 32, 3, 0xf4f4f6); p.ellipse(x + sg * 4, y, 20, 14, 0xf4f4f6); p.ellipse(x + sg * 6, y, 12, 8, 0xbfe7ff); }
}
const sink = (p: Painter, x: number, y: number, w = 44, h = 34) => { p.box(x - w / 2, y - h / 2, w, h, 6, 0xf4f4f6); p.ellipse(x, y, w / 2 - 8, h / 2 - 7, 0xbfe7ff); p.circle(x, y - h / 2 + 5, 3, 0x9aa3b0); };
function shower(p: Painter, x: number, y: number, s: number) { p.box(x - s / 2, y - s / 2, s, s, 4, 0xdfe8ff); for (let k = 0; k < s - 10; k += 12) p.rect(x - s / 2 + 5 + k, y - s / 2 + 5, 6, s - 10, 0xbfe7ff); p.circle(x, y, 5, 0x9aa3b0); p.rect(x - s / 2, y - s / 2, s, s, 0x9fd3ff, 0.12); }
function counter(p: Painter, x: number, y: number, w: number, h: number, c = 0xd9d4c7) { p.box(x - w / 2, y - h / 2, w, h, 2, c); p.rect(x - w / 2, y - h / 2, w, 4, 0xffffff, 0.25); }
function stove(p: Painter, x: number, y: number, s = 44) { p.box(x - s / 2, y - s / 2, s, s, 3, 0x2a2a30); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.ring(x + (a * s) / 4, y + (b * s) / 4, s / 7, 3, 0x6a6a76); }
function fridge(p: Painter, x: number, y: number, w = 50, h = 50) { p.box(x - w / 2, y - h / 2, w, h, 4, 0xeef0f4); p.rect(x - w / 2 + 4, y - 3, w - 8, 3, 0xb0b6c0); glow(p, x, y, 26, 0xdff4ff, 0.02); }
function stairs(p: Painter, x: number, y: number, w: number, h: number) { p.box(x - w / 2, y - h / 2, w, h, 2, 0x4a3426); for (let k = 0; k < h; k += 18) { p.rect(x - w / 2, y - h / 2 + k, w, 14, 0x6b4a36); p.rect(x - w / 2, y - h / 2 + k + 14, w, 4, 0x000000, 0.35 + (k / h) * 0.4); } p.rect(x - w / 2 - 6, y - h / 2, 6, h, 0x3b2a1c); p.rect(x + w / 2, y - h / 2, 6, h, 0x3b2a1c); }
const BOOKS = [0x8a1c2c, 0x3d6ea8, 0x2f8a4a, 0xc9a227, 0x5b4bb7, 0xd46a2f, 0xe7e2f5];
function shelf(p: Painter, x: number, y: number, w: number, h: number) {
  p.box(x - w / 2, y - h / 2, w, h, 2, 0x4a2a1a);
  if (h > w) for (let yy = y - h / 2 + 5; yy < y + h / 2 - 8; yy += 10) p.rect(x - w / 2 + 4, yy, w - 8, 8, BOOKS[(((yy * 7) / 10) | 0) % 7]);
  else for (let xx = x - w / 2 + 5; xx < x + w / 2 - 8; xx += 10) p.rect(xx, y - h / 2 + 4, 8, h - 8, BOOKS[(((xx * 7) / 10) | 0) % 7]);
}
function desk(p: Painter, x: number, y: number, w: number, h: number, screenSide: 'n' | 's', on = false) {
  p.box(x - w / 2, y - h / 2, w, h, 3, 0x8a6a4a);
  const sy = screenSide === 'n' ? y - h / 2 + 6 : y + h / 2 - 14;
  p.rect(x - 24, sy, 48, 8, 0x222034); if (on) { p.rect(x - 20, sy + 2, 40, 4, 0x7fb8ff); glow(p, x, sy, 40, 0x7fb8ff, 0.03); }
  p.rect(x - 18, y - 4, 36, 10, 0x5d6573, 0.8);
  const cy = screenSide === 'n' ? y + h / 2 + 18 : y - h / 2 - 18; p.circle(x, cy, 15, 0x222034); p.circle(x, cy, 11, 0x3b4150);
}
function person(p: Painter, x: number, y: number, body: number, hair: number) { p.ellipse(x, y + 2, 22, 13, 0x000000, 0.2); p.ellipse(x, y, 20, 12, body); p.circle(x, y, 9, 0xf1c27d); p.circle(x, y - 1, 8, hair); }
function car(p: Painter, x: number, y: number, c: number, up: boolean, lights = false) {
  const f = up ? -1 : 1;
  if (lights) { p.shape(x - 60, y + f * 50, x + 60, y + f * 240, () => true, 0, 0); for (let k = 0; k < 4; k++) p.shape(x - 70, Math.min(y + f * 52, y + f * (90 + k * 40)), x + 70, Math.max(y + f * 52, y + f * (90 + k * 40)), (xx, yy) => Math.abs(xx - x) < 16 + Math.abs(yy - y) * 0.25, 0xfff2b0, 0.035); }
  p.rrect(x - 28 + 6, y - 56 + 6, 56, 112, 14, 0x000000, 0.25);
  p.box(x - 28, y - 56, 56, 112, 14, c);
  p.rrect(x - 22, y + f * 22 - 12, 44, 22, 6, 0x22283a); p.rrect(x - 20, y - f * 34 - 8, 40, 16, 5, 0x22283a);
  p.rrect(x - 20, y - f * 8 - 16, 40, 32, 6, c); p.rect(x - 20, y - f * 8 - 16, 40, 32, 0xffffff, 0.12);
  p.rect(x - 22, y + f * 52 - 2, 10, 4, lights ? 0xfff2b0 : 0xd8d0b0); p.rect(x + 12, y + f * 52 - 2, 10, 4, lights ? 0xfff2b0 : 0xd8d0b0);
  p.rect(x - 22, y - f * 54 - 2, 10, 4, 0xd14b3a); p.rect(x + 12, y - f * 54 - 2, 10, 4, 0xd14b3a);
}
function tree(p: Painter, x: number, y: number, r = 40, c = 0x2a5232) { p.ellipse(x + 10, y + 12, r, r * 0.8, 0x000000, 0.25); p.circle(x, y, r, c); p.circle(x - r * 0.3, y - r * 0.3, r * 0.55, 0x3a6a3e); p.circle(x + r * 0.35, y - r * 0.1, r * 0.4, 0x3a6a3e); }
const lamp = (p: Painter, x: number, y: number, c = 0xffd98a) => { glow(p, x, y, 90, c, 0.035); p.circle(x, y, 8, 0x2a2a30); p.circle(x, y, 5, c); };
function lockers(p: Painter, x: number, y: number, h: number, colors: number[]) { for (let k = 0; k * 34 < h; k++) { p.box(x - 18, y + k * 34, 36, 30, 2, colors[k % colors.length]); p.rect(x - 14, y + k * 34 + 12, 6, 3, 0x000000, 0.4); } }
function cinemaRows(p: Painter, x0: number, x1: number, y0: number, y1: number, heads: number) {
  let i = 0;
  for (let y = y0; y < y1; y += 64) {
    p.rect(x0, y - 8, x1 - x0, 6, 0x000000, 0.35);
    for (let x = x0 + 10; x < x1 - 30; x += 40) { p.box(x, y, 32, 30, 6, 0x8a1c2c); p.rect(x, y + 22, 32, 8, 0x5a0f1c); if ((i++ * 37) % 100 < heads) { p.circle(x + 16, y + 12, 10, [0x2b1d14, 0x8a5a2b, 0xd9b26a, 0x1a1a1a][i % 4]); } }
  }
}

/* ---------- tracé d'une aile du bâtiment ---------- */
function drawSide(p: Painter, plan: Plan, side: Side, s: -1 | 1, b: Box) {
  const span = s < 0 ? -T - b.x0 : b.x1 - W - T;
  if (span <= 4) return;
  const toR = (u0: number, u1: number, y0: number, y1: number): R => {
    const x = s < 0 ? -T - u1 : W + T + u0; return { x, y: y0, w: u1 - u0, h: y1 - y0, s };
  };
  const end = Math.max(...side.rooms.map(r => r.u[1]));
  // extérieur derrière le bâtiment
  if (end < span + 40) {
    const r = toR(end, Math.max(end + 40, span + 60), b.y0 - 20, b.y1 + 20);
    side.outside(p, r, LBL);
  }
  for (const rm of side.rooms) { const r = toR(rm.u[0], rm.u[1], Math.max(rm.y[0], b.y0 - 20), Math.min(rm.y[1], b.y1 + 20)); rm.floor(p, r, LBL); }
  for (const rm of side.rooms) {
    if (!rm.f) continue;
    const vy0 = Math.max(rm.y[0], 100), vy1 = Math.min(rm.y[1], 960);
    rm.f(p, toR(rm.u[0], rm.u[1], vy0, vy1), LBL);
  }
  // cloisons (avec ouvertures de portes)
  for (const rm of side.rooms) {
    if (rm.open) continue;
    const [u0, u1] = rm.u, [y0, y1] = rm.y;
    const doors = rm.doors ?? (u0 > 0 ? [['near', Math.max(Math.min((Math.max(y0, 150) + Math.min(y1, 960)) / 2, 900), 200)] as Door] : []);
    const vwall = (u: number, thick: number) => {
      const segs: [number, number][] = [[y0, y1]];
      for (const [e, at] of doors) if ((e === 'near' && u === u0) || (e === 'far' && u === u1)) {
        const k = segs.findIndex(([a, c]) => at > a && at < c); if (k < 0) continue; const [a, c] = segs[k]; segs.splice(k, 1, [a, at - 36], [at + 36, c]);
        // battant de porte entrouverte
        const x = s < 0 ? -T - u : W + T + u, inward = e === 'near' ? -s : s;
        p.line(x, at - 36, x + inward * -28 * 0 + (e === 'near' ? s : -s) * 30, at - 10, 5, 0x8a5a2b);
      }
      const x = s < 0 ? -T - u : W + T + u;
      for (const [a, c] of segs) if (c > a) { p.rect(x - thick / 2, a, thick, c - a, plan.wall); p.rect(x - thick / 2, a, thick, c - a, 0x000000, 0.3); p.rect(x - thick / 2, a, thick, 3, 0xffffff, 0.1); }
    };
    const hwall = (y: number) => {
      let segs: [number, number][] = [[u0, u1]];
      for (const [e, at] of doors) if ((e === 'n' && y === y0) || (e === 's' && y === y1)) { const k = segs.findIndex(([a, c]) => at > a && at < c); if (k >= 0) { const [a, c] = segs[k]; segs.splice(k, 1, [a, at - 34], [at + 34, c]); } }
      segs = segs.filter(([a, c]) => c > a);
      for (const [a, c] of segs) { const r = toR(a, c, y - WT / 2, y + WT / 2); p.rect(r.x - WT / 2, r.y, r.w + WT, WT, plan.wall); p.rect(r.x - WT / 2, r.y, r.w + WT, WT, 0x000000, 0.3); p.rect(r.x - WT / 2, r.y, r.w + WT, 3, 0xffffff, 0.12); }
    };
    if (u0 > 0) vwall(u0, WT);
    vwall(u1, u1 === end ? 20 : WT);
    if (y0 > b.y0 - 20) hwall(y0);
    if (y1 < b.y1 + 20) hwall(y1);
  }
  // pénombre : les autres pièces dorment, l'œil reste sur la pièce centrale
  const x0 = s < 0 ? b.x0 : W + T, x1 = s < 0 ? -T : b.x1;
  p.rect(x0, b.y0, x1 - x0, b.y1 - b.y0, 0x05040c, 0.26);
  for (let k = 0; k < 6; k++) { const d = 260 + k * 70; if (d > span) break; p.rect(s < 0 ? b.x0 : W + T + d, b.y0, s < 0 ? -T - d - b.x0 : b.x1 - W - T - d, b.y1 - b.y0, 0x05040c, 0.06); }
}

/* ======================================================================
 * Les plans, lieu par lieu.
 * ==================================================================== */
const Y0 = -900, Y1 = 1900;
const HAIR = [0x2b1d14, 0x8a5a2b, 0xd9b26a, 0x1a1a1a, 0xb5562a];

const bathroom = (tub = true): Furn => (p, r) => {
  const [tx, ty] = at(r, 0.5, 0.22); if (tub) bathtub(p, tx, ty, Math.min(r.w - 60, 190), 80); else shower(p, X(r, 0.8), r.y + 70, 80);
  toilet(p, X(r, 0.86), r.y + r.h * 0.62, r.s < 0 ? 'e' : 'w');
  sink(p, X(r, 0.3), r.y + r.h - 40); p.rrect(X(r, 0.5) - 30, r.y + r.h * 0.5, 60, 36, 8, 0x7dd3fc, 0.7);
  p.ellipse(tx + 40, ty - 4, 9, 7, 0xffd166); p.circle(tx + 46, ty - 9, 5, 0xffd166); p.rect(tx + 50, ty - 9, 5, 3, 0xff8a3a); // canard
};
const kitchen: Furn = (p, r) => {
  const fx = X(r, 0.9);
  counter(p, fx, r.y + r.h / 2, 50, r.h - 40);
  stove(p, fx, r.y + r.h * 0.3); sink(p, fx, r.y + r.h * 0.55, 36, 40); fridge(p, fx, r.y + r.h - 50);
  table(p, X(r, 0.42), r.y + r.h * 0.5, 120, 70, 0x8a6a4a, 4);
  p.circle(X(r, 0.15), r.y + r.h - 40, 9, 0xd14b3a); p.circle(X(r, 0.15) + 22, r.y + r.h - 40, 9, 0x3d6ea8); // gamelles
};
const living: Furn = (p, r) => {
  rug(p, X(r, 0.5), r.y + r.h * 0.5, 200, 140, 0x7d4a4a, 0x9a5a5a);
  sofa(p, X(r, 0.5), r.y + r.h * 0.5 + 100, 190, 60, 's');
  p.box(X(r, 0.5) - 40, r.y + r.h * 0.5 - 20, 80, 44, 6, 0x5b3a29);
  tv(p, X(r, 0.5), r.y + r.h * 0.5 - 120, 110, false, false);
  plant(p, X(r, 0.9), r.y + 50); plant(p, X(r, 0.1), r.y + r.h - 40, 18);
  // le chien dort dans son panier
  const [dx, dy] = at(r, 0.85, 0.85); p.ellipse(dx, dy, 40, 28, 0xb5653a); p.ellipse(dx, dy, 30, 20, 0xe8cf9a); p.ellipse(dx, dy, 22, 14, 0x8a5a2b); p.circle(dx + 14, dy - 4, 9, 0x8a5a2b); p.ellipse(dx + 18, dy - 12, 5, 8, 0x5b3a29);
};
const parentsRoom = (hair: number[]): Furn => (p, r) => {
  const [bx, by] = at(r, 0.62, 0.45); bed(p, bx, by, 200, 150, 0x5d4a6e, r.s < 0 ? -1 : 1, hair);
  const hx = r.s < 0 ? bx - 120 : bx + 120; nightstand(p, hx, by - 60); nightstand(p, hx, by + 60);
  wardrobe(p, X(r, 0.15), r.y + r.h * 0.5, 44, 160);
  rug(p, bx, by + 120, 160, 50, 0x6b5a7e, 0x8a7a9e);
};
const kidRoom = (blanket: number, hair: number): Furn => (p, r) => {
  const [bx, by] = at(r, 0.6, 0.35); bed(p, bx, by, 170, 86, blanket, r.s < 0 ? -1 : 1, hair);
  p.circle(X(r, 0.4), r.y + r.h * 0.72, 46, 0xff8a9a, 0.7); p.circle(X(r, 0.4), r.y + r.h * 0.72, 34, 0xffb3c1, 0.7);
  p.box(X(r, 0.85) - 30, r.y + r.h - 60, 60, 40, 4, 0xd46a2f); for (let k = 0; k < 4; k++) p.box(X(r, 0.3) + k * 14 * r.s, r.y + r.h - 40 - (k % 2) * 16, 12, 12, 2, [0xff5d73, 0x4fc3f7, 0xffd166, 0x7dffa8][k]);
  glow(p, X(r, 0.9), r.y + 30, 40, 0xb39ddb, 0.04); p.circle(X(r, 0.9), r.y + 30, 6, 0xd6c8ff); // veilleuse
};
const wc: Furn = (p, r) => { toilet(p, X(r, 0.7), r.y + r.h / 2, r.s < 0 ? 'e' : 'w'); sink(p, X(r, 0.25), r.y + 30, 34, 28); p.box(X(r, 0.9) - 8, r.y + r.h / 2 - 50, 16, 24, 3, 0xffffff); };
const stairsRoom: Furn = (p, r) => { const [x, y] = at(r, 0.55, 0.5); stairs(p, x, y, Math.min(r.w - 80, 150), Math.min(r.h - 40, 200)); };
const office: Furn = (p, r) => { desk(p, X(r, 0.6), r.y + 60, 140, 60, 'n', true); shelf(p, X(r, 0.92), r.y + r.h * 0.6, 30, Math.min(220, r.h - 80)); plant(p, X(r, 0.2), r.y + r.h - 40); };
const laundry: Furn = (p, r) => {
  for (let k = 0; k < 2; k++) { const x = X(r, 0.9), y = r.y + 50 + k * 64; p.box(x - 28, y - 28, 56, 56, 4, 0xeef0f4); p.circle(x, y, 18, 0x3b4150); p.circle(x, y, 13, 0x7fb8ff, 0.6); }
  p.rrect(X(r, 0.45) - 80, r.y + r.h * 0.6, 160, 26, 12, 0xbfc5cf); for (let k = 0; k < 5; k++) p.box(X(r, 0.2) + (k % 3) * 30 * r.s - 12, r.y + r.h - 60 - (k / 3 | 0) * 30, 26, 26, 2, 0xc9a26b);
};
const corridor = (c: number, runner?: number): Furn => (p, r) => {
  wood(c)(p, r);
  if (runner !== undefined) { p.rect(X(r, 0.5) - 26, r.y, 52, r.h, runner, 0.6); for (let y = Math.floor(r.y / 24) * 24; y < r.y + r.h; y += 24) p.rect(X(r, 0.5) - 20, y, 40, 3, 0xc9a227, 0.12); }
};
const corridorLights = (c: number): Furn => (p, r) => { for (let y = 200; y < 960; y += 260) lamp(p, X(r, 0.5), y, c); };
const garden: Furn = (p, r) => {
  grass()(p, r);
  p.rect(X(r, 0.04) - 9, r.y, 18, r.h, 0x6b5a44, 0.7); // allée
  for (let k = 0; k < 5; k++) tree(p, X(r, 0.35 + (k % 2) * 0.35), 160 + k * 190, 44 + (k % 3) * 8);
  p.box(X(r, 0.25) - 8, 520, 16, 120, 2, 0x8a5a2b); // balançoire
  p.rect(X(r, 0.25) - 3, 560, 30 * r.s, 3, 0x8a8a8a);
};
const street: Furn = (p, r) => {
  p.rect(r.x, r.y, r.w, r.h, 0x4a4d57); // trottoir
  for (let y = Math.floor(r.y / 40) * 40; y < r.y + r.h; y += 40) p.rect(r.x, y, r.w, 2, 0x000000, 0.15);
  const rd = toRoad(r, 90);
  asphalt(p, rd, LBL); for (let y = Math.floor(rd.y / 120) * 120; y < rd.y + rd.h; y += 120) p.rect(X(r, 0) + r.s * 230 - 3, y, 6, 60, 0xe9e2c8, 0.4);
  car(p, X(r, 0) + r.s * 150, 300, 0x3d6ea8, false); car(p, X(r, 0) + r.s * 150, 640, 0xd14b3a, false);
  for (let y = 180; y < 960; y += 300) lamp(p, X(r, 0) + r.s * 60, y);
  for (let y = 330; y < 960; y += 300) tree(p, X(r, 0) + r.s * 40, y, 26);
};
const toRoad = (r: R, u: number): R => (r.s < 0 ? { ...r, w: r.w - u } : { ...r, x: r.x + u, w: r.w - u });

const PLANS: Record<string, Plan> = {
  room: {
    wall: 0x4a3f63,
    L: { door: 760, outside: garden, rooms: [
      { u: [0, 110], y: [Y0, Y1], floor: corridor(0x2a2030, 0x5a2e3a), f: corridorLights(0xffd166), open: true },
      { u: [110, 470], y: [Y0, 340], floor: tile(0xcfe3ef, 0xb5cfe0, 30), f: bathroom() },
      { u: [110, 470], y: [340, 560], floor: wood(0x4a3426), f: stairsRoom },
      { u: [110, 470], y: [560, Y1], floor: carpet(0x6a5a7a, 0x7d6c8e), f: parentsRoom([0x2b1d14, 0xd9b26a]) },
    ] },
    R: { door: 470, outside: street, rooms: [
      { u: [0, 440], y: [Y0, 420], floor: tile(0xe8e2d6, 0xb0a898, 40), f: kitchen, doors: [['s', 300]] },
      { u: [0, 440], y: [420, Y1], floor: wood(0x6b4f3a), f: living },
    ] },
  },
  teen: {
    wall: 0x4a3f6e,
    L: { door: 760, outside: garden, rooms: [
      { u: [0, 110], y: [Y0, Y1], floor: corridor(0x241e30, 0x3d4a7a), f: corridorLights(0xb39ddb), open: true },
      { u: [110, 470], y: [Y0, 420], floor: carpet(0x8a6a8a, 0x9a7a9a), f: kidRoom(0xff8ab8, 0x8a5a2b) },
      { u: [110, 470], y: [420, 580], floor: tile(0xe0e6ea, 0xc9d1d8, 24), f: wc },
      { u: [110, 470], y: [580, Y1], floor: tile(0xcfe3ef, 0xb5cfe0, 30), f: bathroom(false) },
    ] },
    R: { door: 470, outside: street, rooms: [
      { u: [0, 110], y: [Y0, Y1], floor: corridor(0x241e30, 0x3d4a7a), f: corridorLights(0xb39ddb), open: true },
      { u: [110, 470], y: [Y0, 300], floor: wood(0x4a3426), f: stairsRoom },
      { u: [110, 470], y: [300, 640], floor: wood(0x5a4436), f: office },
      { u: [110, 470], y: [640, Y1], floor: tile(0xd9d4c7, 0xc9c4b7, 30), f: laundry },
    ] },
  },
  parents: {
    wall: 0x5a4a43,
    L: { door: 760, outside: garden, rooms: [
      { u: [0, 110], y: [Y0, Y1], floor: corridor(0x2a201a, 0x5a2e3a), f: corridorLights(0xffd166), open: true },
      { u: [110, 470], y: [Y0, 480], floor: carpet(0x4a6a8a, 0x5a7a9a), f: kidRoom(0x4fc3f7, 0xd9b26a) },
      { u: [110, 470], y: [480, Y1], floor: tile(0xcfe3ef, 0xb5cfe0, 30), f: bathroom() },
    ] },
    R: { door: 470, outside: garden, rooms: [
      { u: [0, 420], y: [Y0, 400], floor: wood(0x5a4436), f: (p, r) => { wardrobe(p, X(r, 0.9), r.y + r.h / 2, 46, r.h - 60); wardrobe(p, X(r, 0.4), r.y + 40, 200, 40); p.rrect(X(r, 0.5) - 40, r.y + r.h - 70, 80, 50, 20, 0xe8e2d6, 0.5); }, doors: [['s', 220]] },
      { u: [0, 420], y: [400, Y1], floor: tile(0xe8e2d6, 0xd6cfc0, 36), f: (p, r) => { bathtub(p, X(r, 0.65), r.y + r.h - 90, 200, 84); sink(p, X(r, 0.8), r.y + 120); sink(p, X(r, 0.5), r.y + 120); toilet(p, X(r, 0.9), r.y + r.h * 0.45, r.s < 0 ? 'e' : 'w'); shower(p, X(r, 0.25), r.y + r.h * 0.45, 90); } },
    ] },
  },
  living: {
    wall: 0x9a7a6a,
    L: { door: 760, outside: garden, rooms: [
      { u: [0, 440], y: [Y0, 520], floor: tile(0xe8e2d6, 0xb0a898, 40), f: kitchen, doors: [['s', 220]] },
      { u: [0, 440], y: [520, Y1], floor: wood(0x6b4f3a), f: (p, r) => { table(p, X(r, 0.5), r.y + r.h * 0.45, 220, 90, 0x8a6a4a, 6); p.circle(X(r, 0.5), r.y + r.h * 0.45, 16, 0xffd166); wardrobe(p, X(r, 0.93), r.y + r.h * 0.45, 40, 200, 0x5b3a29); plant(p, X(r, 0.12), r.y + 60); } },
    ] },
    R: { door: 470, outside: street, rooms: [
      { u: [0, 130], y: [Y0, Y1], floor: tile(0x8a7a6a, 0x7a6a5a, 40), f: (p, r) => { for (let k = 0; k < 4; k++) p.circle(X(r, 0.7), 200 + k * 40, 12, [0x3d6ea8, 0x8a1c2c, 0x2f8a4a, 0xc9a227][k]); for (let k = 0; k < 3; k++) p.box(X(r, 0.4) + k * 20 * r.s - 8, 820, 16, 30, 4, 0x3b2a1c); lamp(p, X(r, 0.5), 520); }, open: true },
      { u: [130, 470], y: [Y0, 300], floor: tile(0xe0e6ea, 0xc9d1d8, 24), f: wc },
      { u: [130, 470], y: [300, 620], floor: wood(0x4a3426), f: stairsRoom },
      { u: [130, 470], y: [620, Y1], floor: wood(0x5a4436), f: office },
    ] },
  },
  colo: {
    wall: 0x5a7b9a,
    L: { door: 760, outside: (p, r) => { grass(0x1a3322)(p, r); for (let k = 0; k < 12; k++) tree(p, X(r, 0.15 + (k % 3) * 0.3), 120 + k * 80 + (k % 2) * 30, 36, 0x1f4428); }, rooms: [
      { u: [0, 120], y: [Y0, Y1], floor: lino(0x4a5a5a), f: corridorLights(0xffd166), open: true },
      ...[[Y0, 470], [470, Y1]].map(([a, c]) => ({ u: [120, 480], y: [a, c], floor: wood(0x7a5a3a), f: ((p, r) => { for (let k = 0; k < 2; k++) bed(p, X(r, 0.55), r.y + 70 + k * 130, 210, 90, [0x9ccc65, 0x4fc3f7][k], r.s < 0 ? 1 : -1, HAIR[(k + a) & 3]); p.box(X(r, 0.12) - 20, r.y + 80, 40, 120, 3, 0x6b4423); }) as Furn } as Room)),
    ] },
    R: { door: 470, outside: (p, r) => { grass(0x1a3322)(p, r); for (let k = 0; k < 12; k++) tree(p, X(r, 0.2 + (k % 3) * 0.3), 100 + k * 80 + (k % 2) * 40, 36, 0x1f4428); }, rooms: [
      { u: [0, 120], y: [Y0, Y1], floor: lino(0x4a5a5a), f: corridorLights(0xffd166), open: true },
      { u: [120, 480], y: [Y0, 430], floor: tile(0xdfe8ef, 0xc9d6df, 24), f: (p, r) => { for (let k = 0; k < 3; k++) shower(p, X(r, 0.86), r.y + 50 + k * 92, 80); for (let k = 0; k < 3; k++) sink(p, X(r, 0.3), r.y + 60 + k * 70); } },
      { u: [120, 480], y: [430, Y1], floor: wood(0x6a4a2a), f: (p, r) => { bed(p, X(r, 0.6), r.y + 80, 200, 90, 0xd46a2f, r.s < 0 ? -1 : 1, 0x1a1a1a); table(p, X(r, 0.5), r.y + 260, 150, 70, 0x8a6a4a, 4); p.rect(X(r, 0.5) - 30, r.y + 245, 60, 40, 0xfdf6e3); p.circle(X(r, 0.5) - 10, r.y + 262, 6, 0xd14b3a); p.ellipse(X(r, 0.15), r.y + 120, 18, 44, 0xc9853a); p.circle(X(r, 0.15), r.y + 130, 9, 0x3b2a1c); p.rect(X(r, 0.15) - 3, r.y + 60, 6, 40, 0x5b3a29); } },
    ] },
  },
  classroom: {
    wall: 0x5f8a6a,
    L: { door: 760, outside: (p, r) => { asphalt(p, r, LBL); const cx = X(r, 0.45); for (let k = 0; k < 8; k++) p.rect(cx - 20, 300 + k * 44, 40, 40, 0xe9e2c8, 0); for (let k = 0; k < 7; k++) { p.rect(cx - 22 + ((k % 2) * 24) * (k > 0 && k < 6 ? 1 : 0), 300 + k * 44, 40, 4, 0xfdf6e3, 0.7); p.rect(cx - 22, 300 + k * 44, 4, 44, 0xfdf6e3, 0.7); p.rect(cx + 18, 300 + k * 44, 4, 44, 0xfdf6e3, 0.7); } say(cx, 290, '1 2 3 CIEL', 5); tree(p, X(r, 0.8), 760, 50); p.circle(X(r, 0.75), 200, 30, 0x000000, 0); p.ring(X(r, 0.75), 200, 20, 4, 0xd46a2f); }, rooms: [
      { u: [0, 160], y: [Y0, Y1], floor: lino(0x8a8478), f: (p, r) => { lockers(p, X(r, 0.85), 160, 520, [0x3d6ea8, 0x2f8a4a, 0xd14b3a, 0xc9a227]); for (let y = 200; y < 960; y += 200) p.box(X(r, 0.3) - 6, y, 12, 50, 2, 0x5b3a29); }, open: true },
      ...[[Y0, 560], [560, Y1]].map(([a, c], i) => ({ u: [160, 560], y: [a, c], floor: tile(0xc9b48a, 0xbfa87c, 60), f: ((p, r) => { p.box(X(r, 0.95) - 8, r.y + 30, 16, Math.min(260, r.h - 60), 2, 0x2f5a3c); for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) { const x = X(r, 0.25 + col * 0.25), y = r.y + 70 + row * 120; if (y > r.y + r.h - 40) continue; p.box(x - 40, y - 22, 80, 36, 4, 0xc9a26b); p.rrect(x - 22, y + 20, 44, 28, 6, 0x4f6fa8); } say(X(r, 0.5), r.y + 20, ['CM1', 'CM2'][i], 5, '#1a1530'); }) as Furn } as Room)),
    ] },
    R: { door: 470, outside: (p, r) => { grass(0x2f5a32)(p, r); for (let k = 0; k < 5; k++) tree(p, X(r, 0.5), 180 + k * 180, 46, 0x2f6b3a); }, rooms: [
      { u: [0, 140], y: [Y0, Y1], floor: lino(0x8a8478), f: (p, r) => { for (let y = 160; y < 960; y += 40) { p.rect(X(r, 0.85) - 2, y, 6, 6, 0x5d6573); p.ellipse(X(r, 0.8), y + 14, 10, 14, [0xff5d73, 0x4fc3f7, 0xffd166, 0x7dffa8][(y / 40) & 3]); } }, open: true },
      { u: [140, 500], y: [Y0, 380], floor: tile(0xdfe8ef, 0xc9d6df, 24), f: (p, r) => { for (let k = 0; k < 3; k++) { const y = r.y + 40 + k * 80; p.rect(X(r, 0.7), y - 34, 4 * r.s, 70, 0x7a8a9a); toilet(p, X(r, 0.88), y, r.s < 0 ? 'e' : 'w'); } for (let k = 0; k < 2; k++) sink(p, X(r, 0.25), r.y + 70 + k * 60); say(X(r, 0.5), r.y + 14, 'WC', 6, '#1a1530'); } },
      { u: [140, 500], y: [380, 760], floor: carpet(0x5a6a7a, 0x6a7a8a), f: (p, r) => { table(p, X(r, 0.5), r.y + r.h / 2, 160, 80, 0x8a6a4a, 6); counter(p, X(r, 0.9), r.y + r.h / 2, 46, r.h - 60); p.box(X(r, 0.9) - 14, r.y + 60, 28, 36, 4, 0x222034); p.circle(X(r, 0.5) - 40, r.y + r.h / 2, 8, 0xfdf6e3); p.circle(X(r, 0.5) + 30, r.y + r.h / 2 - 10, 8, 0xfdf6e3); say(X(r, 0.5), r.y + 16, 'SALLE DES PROFS', 5, '#fdf6e3'); } },
      { u: [140, 500], y: [760, Y1], floor: lino(0x8a8478), f: stairsRoom },
    ] },
  },
  restaurant: {
    wall: 0x8a3e3e,
    L: { door: 760, outside: (p, r) => {
      p.rect(r.x, r.y, r.w, r.h, 0x5a5048); for (let y = Math.floor(r.y / 36) * 36; y < r.y + r.h; y += 36) p.rect(r.x, y, r.w, 2, 0x000000, 0.2);
      for (let k = 0; k < 4; k++) { const x = X(r, 0.2), y = 200 + k * 200; p.circle(x, y, 30, 0x3b3b3b); p.circle(x, y, 26, 0xd9d4c7); p.box(x - 12, y - 52, 24, 18, 4, 0x2a2a2a); p.box(x - 12, y + 34, 24, 18, 4, 0x2a2a2a); }
      for (let k = 0; k < 2; k++) { const x = X(r, 0.2), y = 300 + k * 400; p.circle(x, y, 70, 0xd14b3a, 0.85); p.circle(x, y, 70, 0xffffff, 0); for (let a = 0; a < 8; a += 2) p.line(x, y, x + Math.cos(a * 0.785) * 70, y + Math.sin(a * 0.785) * 70, 4, 0xffffff, 0.6); }
      const rd = toRoad(r, 200); asphalt(p, rd, LBL); car(p, X(r, 0) + r.s * 280, 520, 0xc9a227, true, true);
      lamp(p, X(r, 0) + r.s * 120, 180); lamp(p, X(r, 0) + r.s * 120, 820);
    }, rooms: [
      { u: [0, 420], y: [Y0, 560], floor: tile(0xb8b0a0, 0x4a4a50, 26), f: (p, r) => { for (let k = 0; k < 2; k++) { const y = r.y + 80 + k * 130; p.rect(X(r, 0.68), y - 50, 4 * r.s, 100, 0x5a4a43); toilet(p, X(r, 0.86), y, r.s < 0 ? 'e' : 'w'); } sink(p, X(r, 0.3), r.y + 80); sink(p, X(r, 0.3), r.y + 150); say(X(r, 0.5), r.y + 14, 'TOILETTES', 5); }, doors: [['s', 120]] },
      { u: [0, 420], y: [560, Y1], floor: wood(0x6b3f2a), f: (p, r) => { const bx = X(r, 0.85); counter(p, bx, r.y + r.h / 2, 60, r.h - 50, 0x4a2a1a); for (let y = r.y + 40; y < r.y + r.h - 30; y += 24) p.rect(bx + r.s * 18 - 4, y, 8, 14, BOOKS[(y / 24) % 7 | 0]); for (let k = 0; k < 5; k++) { const y = r.y + 50 + k * 60; p.circle(X(r, 0.66), y, 14, 0x2a1a12); p.circle(X(r, 0.66), y, 10, 0x8a1c2c); } person(p, X(r, 0.93), r.y + 110, 0x222034, 0x1a1a1a); say(X(r, 0.4), r.y + 30, 'BAR', 6, '#ffb34a'); plant(p, X(r, 0.15), r.y + r.h - 40, 26); } },
    ] },
    R: { door: 470, outside: (p, r) => { asphalt(p, r, LBL); for (let k = 0; k < 3; k++) { const y = 260 + k * 120; p.box(X(r, 0.2) - 30, y - 40, 60, 80, 4, [0x2f8a4a, 0x3d6ea8, 0x5d6573][k]); p.rect(X(r, 0.2) - 30, y - 40, 60, 10, 0x000000, 0.3); } const cx = X(r, 0.45), cy = 700; p.ellipse(cx, cy, 30, 18, 0x222034); p.circle(cx + 26 * r.s, cy - 8, 11, 0x222034); p.shape(cx - 50, cy - 20, cx + 50, cy + 20, (x, y) => Math.abs(y - cy + 2) < 3 && Math.abs(x - cx) < 4, 0xffd166); lamp(p, X(r, 0.1), 560, 0xffb34a); }, rooms: [
      { u: [0, 460], y: [Y0, 760], floor: tile(0xb8bec8, 0xa8aeb8, 30), f: (p, r) => {
        counter(p, X(r, 0.2), r.y + r.h / 2, 50, r.h - 60, 0xcfd5de); for (let y = r.y + 60; y < r.y + r.h - 40; y += 56) { p.circle(X(r, 0.2), y, 14, 0xffffff); p.circle(X(r, 0.2), y, 8, [0xd46a2f, 0x2f8a4a, 0xc9a227][(y / 56 | 0) % 3]); }
        counter(p, X(r, 0.88), r.y + r.h / 2, 64, r.h - 60, 0xcfd5de);
        for (let y = r.y + 70; y < r.y + r.h - 60; y += 110) { stove(p, X(r, 0.88), y, 54); p.circle(X(r, 0.88) - 12, y - 12, 16, 0x9aa3b0); p.circle(X(r, 0.88) - 12, y - 12, 12, 0xc94a2a); glow(p, X(r, 0.88), y, 40, 0xff8a3a, 0.03); }
        counter(p, X(r, 0.55), r.y + r.h * 0.5, 120, 90, 0xcfd5de); p.rect(X(r, 0.55) - 30, r.y + r.h * 0.5 - 20, 60, 30, 0x8a5a2b);
        fridge(p, X(r, 0.55), r.y + r.h - 50, 100, 60);
        person(p, X(r, 0.72), r.y + r.h * 0.3, 0xfdf6e3, 0xfdf6e3); person(p, X(r, 0.38), r.y + r.h * 0.6, 0xfdf6e3, 0x2b1d14);
        say(X(r, 0.55), r.y + 20, 'CUISINE', 6, '#1a1530');
      }, doors: [['s', 200]] },
      { u: [0, 460], y: [760, Y1], floor: tile(0x9aa0aa, 0x8a909a, 30), f: (p, r) => { counter(p, X(r, 0.85), r.y + r.h / 2, 60, r.h - 40, 0xcfd5de); sink(p, X(r, 0.85), r.y + 50, 46, 50); sink(p, X(r, 0.85), r.y + 110, 46, 50); for (let k = 0; k < 4; k++) { p.circle(X(r, 0.45), r.y + 60 + k * 6, 22, 0xffffff); p.ring(X(r, 0.45), r.y + 60 + k * 6, 22, 2, 0xcfc6b2); } for (let k = 0; k < 2; k++) p.box(X(r, 0.2) - 22, r.y + 40 + k * 60, 44, 44, 6, 0x2f5a3c); } },
    ] },
  },
  cinema: {
    wall: 0x3a2a3a,
    L: { door: 760, outside: (p, r) => { asphalt(p, r, LBL); for (let y = 100; y < 960; y += 130) { p.rect(X(r, 0.5) - 50, y, 4, 110, 0xe9e2c8, 0.5); p.rect(X(r, 0.5) + 50, y, 4, 110, 0xe9e2c8, 0.5); } car(p, X(r, 0.5), 280, 0x5b4bb7, true); car(p, X(r, 0.5), 690, 0x2f8a4a, false); lamp(p, X(r, 0.1), 520); say(X(r, 0.5), 160, 'P', 9, '#7fb8ff'); }, rooms: [
      { u: [0, 520], y: [Y0, Y1], floor: carpet(0x1d1424, 0x2a1c30), f: (p, r) => {
        const sx0 = Math.min(X(r, 0.05), X(r, 0.95)), sx1 = Math.max(X(r, 0.05), X(r, 0.95));
        p.rect(sx0, 140, sx1 - sx0, 30, 0xdfe8ff); p.rect(sx0, 140, sx1 - sx0, 30, 0xffb3c1, 0.35); for (let i = 0; i < 5; i++) p.rect(sx0, 170 + i * 9, sx1 - sx0, 9, 0xffb3c1, 0.08 - i * 0.014);
        say((sx0 + sx1) / 2, 155, 'BZZ 3 : LE RETOUR', 6, '#1a1530');
        cinemaRows(p, sx0 + 10, sx1 - 30, 300, 940, 22);
        for (let y = 300; y < 960; y += 64) p.rect(r.s < 0 ? sx0 + 2 : sx1 - 8, y, 6, 6, 0xffe08a, 0.6);
        say((sx0 + sx1) / 2, 118, 'SALLE 2', 6, '#ffb34a');
      } },
    ] },
    R: { door: 470, outside: (p, r) => { asphalt(p, r, LBL); lamp(p, X(r, 0.2), 300); lamp(p, X(r, 0.2), 760); car(p, X(r, 0.6), 520, 0xfdf6e3, false, true); }, rooms: [
      { u: [0, 120], y: [Y0, Y1], floor: carpet(0x3a1a2a, 0x5a2a3a), f: (p, r) => { for (let y = 200; y < 960; y += 180) { p.box(X(r, 0.85) - 18, y, 36, 70, 2, [0xd14b3a, 0x3d6ea8, 0xc9a227, 0x2f8a4a][(y / 180) & 3]); } corridorLights(0xffb34a)(p, r, LBL); }, open: true },
      { u: [120, 520], y: [Y0, 680], floor: (p, r) => { carpet(0x4a1a2a, 0x6a2a3a)(p, r); for (let y = Math.floor(r.y / 60) * 60; y < r.y + r.h; y += 60) for (let x = Math.floor(r.x / 60) * 60; x < r.x + r.w; x += 60) p.circle(x + 30, y + 30, 6, 0xffb34a, 0.25); }, f: (p, r) => {
        const cx = X(r, 0.75); counter(p, cx, r.y + r.h * 0.45, 60, 300, 0x8a1c2c); p.rect(cx - 30, r.y + r.h * 0.45 - 150, 60, 4, 0xffd166);
        p.box(cx + r.s * 50 - 24, r.y + r.h * 0.45 - 120, 48, 60, 4, 0xdfe8ff); for (let k = 0; k < 10; k++) p.circle(cx + r.s * 50 - 14 + (k % 4) * 8, r.y + r.h * 0.45 - 110 + (k / 4 | 0) * 10, 4, 0xfff6c8);
        glow(p, cx, r.y + r.h * 0.45, 120, 0xffb34a, 0.03);
        person(p, cx + r.s * 50, r.y + r.h * 0.45 + 40, 0x8a1c2c, 0x2b1d14);
        say(cx, r.y + r.h * 0.45 - 170, 'POP-CORN', 6, '#ffd166');
        for (let k = 0; k < 3; k++) { p.rrect(X(r, 0.3) - 40, r.y + 60 + k * 90, 80, 36, 14, 0x5a2a3a); }
        p.rect(X(r, 0.15) - 4, r.y + r.h * 0.6, 8, 120, 0xc9a227); p.rect(X(r, 0.15) - 2, r.y + r.h * 0.6 + 4, 4 * r.s + 60 * r.s, 4, 0x8a1c2c);
      }, doors: [['near', 400]] },
      { u: [120, 520], y: [680, Y1], floor: tile(0x2a2a30, 0x3a3a40, 24), f: (p, r) => { for (let k = 0; k < 3; k++) { const y = r.y + 40 + k * 70; if (y > 940) break; p.rect(X(r, 0.7), y - 30, 4 * r.s, 60, 0x5a4a5a); toilet(p, X(r, 0.86), y, r.s < 0 ? 'e' : 'w'); } sink(p, X(r, 0.3), r.y + 60); say(X(r, 0.45), r.y + 14, 'WC', 6, '#fdf6e3'); } },
    ] },
  },
  library: {
    wall: 0x4d3b32,
    L: { door: 760, outside: (p, r) => { grass(0x1f3a24)(p, r); p.rect(X(r, 0.35) - 30, r.y, 60, r.h, 0x6b5a44, 0.6); for (let k = 0; k < 6; k++) tree(p, X(r, k % 2 ? 0.75 : 0.1), 140 + k * 150, 40); p.box(X(r, 0.55) - 40, 480, 80, 22, 4, 0x5b3a29); lamp(p, X(r, 0.35), 300); lamp(p, X(r, 0.35), 700); }, rooms: [
      { u: [0, 500], y: [Y0, Y1], floor: wood(0x4a3220), f: (p, r) => { for (let k = 0; k < 4; k++) { const x = X(r, 0.22 + k * 0.2); for (let y = 200; y < 930; y += 260) shelf(p, x, y + 100, 36, 200); } say(X(r, 0.5), 160, 'ROMANS · A → Z', 5, '#c9a227'); } },
    ] },
    R: { door: 470, outside: (p, r) => { p.rect(r.x, r.y, r.w, r.h, 0x4a4d57); for (let y = Math.floor(r.y / 40) * 40; y < r.y + r.h; y += 40) p.rect(r.x, y, r.w, 2, 0x000000, 0.15); asphalt(p, toRoad(r, 120), LBL); for (let k = 0; k < 4; k++) { p.line(X(r, 0.1), 300 + k * 30, X(r, 0.1) + r.s * 50, 300 + k * 30, 4, 0x9aa3b0); } lamp(p, X(r, 0.05), 640); car(p, X(r, 0) + r.s * 200, 760, 0x3d6ea8, true); }, rooms: [
      { u: [0, 460], y: [Y0, 560], floor: tile(0x6b5a4a, 0x5b4a3a, 40), f: (p, r) => { const cx = X(r, 0.5); p.box(cx - 100, r.y + r.h * 0.4, 200, 50, 20, 0x6b4423); desk(p, cx, r.y + r.h * 0.4 + 25, 0, 0, 's'); p.box(X(r, 0.88) - 30, r.y + 60, 60, 44, 4, 0xcfd5de); p.rect(X(r, 0.88) - 22, r.y + 66, 44, 10, 0x222034); say(cx, r.y + r.h * 0.4 - 16, 'ACCUEIL', 5, '#c9a227'); plant(p, X(r, 0.12), r.y + 60, 26); }, doors: [['s', 260]] },
      { u: [0, 460], y: [560, Y1], floor: carpet(0x3d6e5a, 0x4d7e6a), f: (p, r) => { rug(p, X(r, 0.5), r.y + 150, 220, 160, 0xffd166, 0xff8a5c); for (let k = 0; k < 4; k++) p.circle(X(r, 0.3 + (k % 2) * 0.4), r.y + 100 + (k / 2 | 0) * 100, 22, [0xff5d73, 0x4fc3f7, 0x7dffa8, 0xb39ddb][k]); shelf(p, X(r, 0.92), r.y + 160, 30, 180); const dx = X(r, 0.5), dy = r.y + 150; p.ellipse(dx, dy, 30, 16, 0x4e8a45); p.circle(dx + r.s * 28, dy - 8, 12, 0x4e8a45); p.rect(dx - r.s * 40, dy, r.s * 14, 6, 0x4e8a45); say(X(r, 0.5), r.y + 20, 'COIN DES PETITS', 5, '#ffd166'); } },
    ] },
  },
  office: {
    wall: 0xbfc5cf,
    L: { door: 760, outside: (p, r) => { p.rect(r.x, r.y, r.w, r.h, 0x0f1630); for (let i = 0; i < 60; i++) { const x = r.x + ((i * 97) % r.w), y = r.y + ((i * 53) % r.h); p.rect(x, y, 30, 40, 0x1a2244); p.rect(x + 6, y + 6, 6, 6, i % 3 ? 0x2a3256 : 0xffd98a, 0.8); } }, rooms: [
      { u: [0, 540], y: [Y0, Y1], floor: tile(0x4a5568, 0x435064, 60), f: (p, r) => { for (let k = 0; k < 2; k++) for (let y = 200; y < 930; y += 240) { const x = X(r, 0.3 + k * 0.42); p.box(x - 84, y - 40, 168, 80, 4, 0xe8e8e8); p.rect(x - 84, y - 2, 168, 4, 0xa0a8b4); for (const d of [-1, 1]) { p.rect(x - 40, y + d * 12 - 8, 30, 16, 0x222034); p.rect(x + 10, y + d * 12 - 8, 30, 16, 0x222034); p.circle(x - 25, y + d * 64, 15, 0x222034); p.circle(x + 25, y + d * 64, 15, 0x222034); } } plant(p, X(r, 0.95), 160); plant(p, X(r, 0.95), 900, 26); say(X(r, 0.5), 150, 'OPEN SPACE', 5, '#1a1530'); } },
    ] },
    R: { door: 470, outside: (p, r) => { p.rect(r.x, r.y, r.w, r.h, 0x0f1630); for (let i = 0; i < 60; i++) { const x = r.x + ((i * 89) % r.w), y = r.y + ((i * 61) % r.h); p.rect(x, y, 30, 40, 0x1a2244); p.rect(x + 6, y + 6, 6, 6, i % 4 ? 0x2a3256 : 0xffd98a, 0.8); } }, rooms: [
      { u: [0, 110], y: [Y0, Y1], floor: tile(0x5a6578, 0x55607a, 40), f: corridorLights(0xdfe8ff), open: true },
      { u: [110, 500], y: [Y0, 430], floor: carpet(0x3b4a5c, 0x4b5a6c), f: (p, r) => { table(p, X(r, 0.5), r.y + r.h * 0.55, 220, 80, 0x6b4423, 8, 0x222034); p.box(X(r, 0.93) - 6, r.y + r.h * 0.55 - 70, 12, 140, 2, 0x111111); for (let k = 0; k < 3; k++) p.rect(X(r, 0.5) - 80 + k * 70, r.y + r.h * 0.55 - 10, 24, 16, 0xfdf6e3); say(X(r, 0.5), r.y + 20, 'RÉUNION', 5, '#fdf6e3'); } },
      { u: [110, 500], y: [430, 760], floor: tile(0xd9d4c7, 0xc9c4b7, 30), f: (p, r) => { counter(p, X(r, 0.9), r.y + r.h / 2, 50, r.h - 50); p.box(X(r, 0.9) - 16, r.y + 50, 32, 40, 4, 0x222034); p.circle(X(r, 0.9), r.y + 74, 6, 0xd14b3a); fridge(p, X(r, 0.9), r.y + r.h - 60); table(p, X(r, 0.45), r.y + r.h / 2, 100, 70, 0xfdf6e3, 4); p.circle(X(r, 0.45), r.y + r.h / 2, 8, 0x8a5a2b); say(X(r, 0.5), r.y + 20, 'CAFÉ', 5, '#1a1530'); } },
      { u: [110, 500], y: [760, Y1], floor: tile(0xdfe8ef, 0xc9d6df, 24), f: wc },
    ] },
  },
};

/** Les lieux d'extérieur ou les véhicules prolongent leur environnement. */
function outdoor(p: Painter, key: string, b: Box) {
  const sides: [-1 | 1, number, number][] = [[-1, b.x0, 0], [1, W, b.x1]];
  for (const [s, a, c] of sides) {
    if (c - a < 4) continue;
    const r: R = { x: a, y: b.y0, w: c - a, h: b.y1 - b.y0, s };
    const u = (d: number) => (s < 0 ? -d : W + d); // x monde à une distance d du bord de la zone de jeu
    if (key === 'bus') {
      for (let y = Math.floor(b.y0 / 120) * 120; y < b.y1; y += 120) p.rect(u(150) - 3, y + (s > 0 ? 60 : 0), 6, 60, 0xe9e2c8, 0.35);
      car(p, u(75), s < 0 ? 330 : 720, s < 0 ? 0xc9a227 : 0x8a96a8, s > 0, true);
      car(p, u(205), s < 0 ? 760 : 260, 0x5b4bb7, s > 0); car(p, u(205), s < 0 ? 520 : 470, 0xd14b3a, s > 0);
      p.rect(u(s < 0 ? 380 : 250), b.y0, 130, b.y1 - b.y0, 0x4a4d57); for (let y = Math.floor(b.y0 / 40) * 40; y < b.y1; y += 40) p.rect(u(s < 0 ? 380 : 250), y, 130, 2, 0x000000, 0.15);
      p.rect(u(s < 0 ? 254 : 250), b.y0, 4, b.y1 - b.y0, 0x9aa0aa);
      for (let y = 170; y < 960; y += 280) lamp(p, u(270), y); for (let y = 310; y < 960; y += 280) tree(p, u(340), y, 26);
      if (s > 0) { p.box(u(290) - 4, 560, 30, 120, 3, 0x9fd3ff); p.rect(u(290), 566, 22, 108, 0xdfe8ff, 0.4); say(u(330), 620, 'ARRÊT', 5, '#ffd166'); }
      // toits des immeubles
      for (let k = 0; k < 6; k++) {
        const y0 = -200 + k * 260, x = u(380), w = 400;
        const rx = s < 0 ? x - w : x; const c = [0x3a3242, 0x2f3a46, 0x403a34][k % 3];
        p.box(rx + 6, y0 + 6, w - 12, 240, 2, c); p.rect(rx + 6, y0 + 6, w - 12, 240, 0x000000, 0.1);
        p.box(rx + 60, y0 + 50, 50, 40, 2, 0x5d6573); p.circle(rx + 85, y0 + 70, 14, 0x3b4150);
        p.box(rx + 200, y0 + 120, 30, 30, 2, 0x8a4b3b); p.box(rx + 260, y0 + 40, 80, 60, 2, 0x9fd3ff); p.rect(rx + 264, y0 + 44, 72, 52, 0x31447a);
      }
    } else if (key === 'plane') {
      // aile en flèche, réacteurs, feux de navigation (rouge à gauche, vert à droite)
      for (let i = 0; i < 14; i++) p.ellipse(u(80 + (i * 137) % 520), 60 + (i * 211) % 900, 90, 26, 0xffffff, 0.05);
      for (let i = 0; i < 40; i++) p.rect(u(40 + (i * 89) % 560), 40 + (i * 157) % 920, 3, 3, 0xffb34a, 0.5);
      const wing = (d: number, y: number) => y > 380 + d * 0.55 && y < 560 + d * 0.35 - (d > 460 ? (d - 460) * 1.5 : 0);
      p.shape(Math.min(u(-56), u(560)), 300, Math.max(u(-56), u(560)), 900, (x, y) => { const d = s < 0 ? -x : x - W; return d > -56 && d < 560 && wing(d, y); }, 0xc9ced8);
      p.shape(Math.min(u(-56), u(560)), 300, Math.max(u(-56), u(560)), 900, (x, y) => { const d = s < 0 ? -x : x - W; return d > -56 && d < 560 && wing(d, y) && !wing(d, y + 30); }, 0x8a96a8);
      for (let d = 40; d < 520; d += 90) p.line(u(d), 380 + d * 0.55 + 6, u(d + 60), 380 + (d + 60) * 0.55 + 6, 3, 0xffffff, 0.25);
      for (const d of [150, 320]) { const y = 380 + d * 0.55; p.rrect(u(d) - 26, y - 70, 52, 150, 22, 0x3b4150); p.ellipse(u(d), y - 64, 22, 10, 0x8a96a8); p.ellipse(u(d), y - 64, 16, 6, 0x1a1a22); }
      const ty = 380 + 520 * 0.55 + 20, col = s < 0 ? 0xff3b3b : 0x4bff7a; glow(p, u(530), ty, 70, col, 0.08); p.circle(u(530), ty, 6, col);
      say(u(250), 500 + 250 * 0.45, 'BZ', 9, '#3d6ea8');
    } else if (key === 'train') {
      p.rect(u(20), b.y0, 0, 0, 0);
      const ballast = (d0: number, d1: number) => { const x0 = Math.min(u(d0), u(d1)); p.rect(x0, b.y0, Math.abs(d1 - d0), b.y1 - b.y0, 0x4a4440); for (let i = 0; i < 400; i++) p.rect(x0 + (i * 37) % Math.abs(d1 - d0), b.y0 + (i * 71) % (b.y1 - b.y0), 3, 3, 0x6a645c); };
      ballast(0, 300);
      for (let y = Math.floor(b.y0 / 36) * 36; y < b.y1; y += 36) p.rect(Math.min(u(110), u(250)), y, 140, 10, 0x5b3a29);
      for (const d of [130, 230]) p.rect(u(d) - 3, b.y0, 6, b.y1 - b.y0, 0xaab0ba);
      p.rect(Math.min(u(300), u(900)), b.y0, 600, b.y1 - b.y0, 0x1a2a1c);
      for (let y = Math.floor(b.y0 / 30) * 30; y < b.y1; y += 30) p.rect(Math.min(u(340), u(560)), y, 220, 4, 0x2a3a22, 0.9);
      for (let y = 140; y < 960; y += 210) { p.rect(u(310) - 3, y, 6, 6, 0x5b3a29); p.line(u(310), y, u(310), y + 210, 2, 0x222034, 0.6); }
      for (let k = 0; k < 3; k++) tree(p, u(600 + (k % 2) * 60), 180 + k * 300, 46, 0x1f4428);
      p.box(u(480) - 50, 720, 100, 80, 3, 0x6b2a2a); p.line(u(430), 760, u(530), 760, 4, 0x4a1a1a); p.rect(u(480) - 10, 690, 20, 26, 0xffd98a); glow(p, u(480), 700, 60, 0xffd98a, 0.04);
      for (let i = 0; i < 30; i++) p.rect(u(20 + (i * 47) % 260), (i * 113) % 960, 2, 70, 0xffffff, 0.05); // vitesse
    } else if (key === 'tent') {
      // cordes du tendeur jusqu'aux sardines
      for (const y of [200, 520, 840]) { p.line(s < 0 ? 46 : 554, y, u(60), y + 30, 2, 0xd9c08a, 0.7); p.rect(u(60) - 3, y + 27, 6, 6, 0x9aa3b0); }
      if (s < 0) {
        const fx = u(220), fy = 520; glow(p, fx, fy, 200, 0xff8a3a, 0.06); for (let a = 0; a < 6; a++) p.circle(fx + Math.cos(a) * 34, fy + Math.sin(a) * 34, 10, 0x5a5a5a);
        p.line(fx - 20, fy - 14, fx + 20, fy + 14, 9, 0x5b3a29); p.line(fx + 20, fy - 14, fx - 20, fy + 14, 9, 0x5b3a29); p.circle(fx, fy, 14, 0xff8a3a); p.circle(fx, fy, 8, 0xffd166);
        for (const [dx, dy] of [[-70, -40], [70, -30], [0, 80]]) { p.box(fx + dx - 16, fy + dy - 16, 32, 32, 8, 0x2f6b8a); }
        p.box(u(120) - 24, 640, 48, 32, 4, 0x3d6ea8); p.rect(u(120) - 24, 640, 48, 8, 0xffffff);
        car(p, u(380), 300, 0x8a96a8, false);
        p.shape(u(470), 600, u(330), 800, (x, y) => (x - u(400)) ** 2 / 4900 + (y - 700) ** 2 / 8100 <= 1, 0x2f8a4a); p.line(u(400), 610, u(400), 790, 3, 0x1f5a32);
        for (let k = 0; k < 4; k++) tree(p, u(520 + (k % 2) * 60), 140 + k * 240, 44, 0x1f4428);
      } else {
        table(p, u(200), 330, 120, 60, 0x8a6a4a, 0);
        p.box(u(200) - 60, 280, 120, 16, 3, 0x6b4a36); p.box(u(200) - 60, 364, 120, 16, 3, 0x6b4a36);
        p.box(u(420) - 70, 520, 140, 240, 30, 0xe8e2d6); p.rect(u(420) - 60, 560, 120, 4, 0x5d6573); p.box(u(420) - 30, 600, 60, 44, 4, 0x9fd3ff); glow(p, u(420), 620, 80, 0xffd98a, 0.05);
        p.rect(u(420) - 4, 760, 8, 50, 0x5d6573);
        p.box(u(150) - 60, 760, 140, 90, 3, 0x5d6573); p.rect(u(150) - 60, 760, 140, 12, 0x3b4150); say(u(160), 820, 'SANITAIRES', 5);
        for (let k = 0; k < 4; k++) tree(p, u(560 + (k % 2) * 50), 220 + k * 230, 44, 0x1f4428);
        for (let i = 0; i < 18; i++) { const x = u(60 + (i * 83) % 480), y = 120 + (i * 149) % 820; glow(p, x, y, 14, 0xd4ff6a, 0.12); p.rect(x - 1, y - 1, 3, 3, 0xeaff9a); } // lucioles
      }
    } else if (key === 'building') {
      // immeubles voisins en façade
      const top = s < 0 ? 330 : 120, x0 = s < 0 ? b.x0 : W + 20, x1 = s < 0 ? -20 : b.x1;
      p.rect(x0, top, x1 - x0, b.y1 - top, s < 0 ? 0x4a3a4a : 0x3a4a5a); p.rect(x0, top, x1 - x0, 10, 0x2a2030);
      for (let y = top + 40; y < b.y1 - 120; y += 110) for (let x = (s < 0 ? -80 : W + 60); s < 0 ? x > b.x0 + 10 : x < b.x1 - 50; x += s * 110) {
        const k = ((x * 7 + y * 3) / 10 | 0) % 9; const c = k === 0 ? 0xffd98a : k === 1 ? 0x7fb8ff : 0x23305c;
        p.box(x, y, 50, 60, 3, c); if (k < 2) glow(p, x + 25, y + 30, 50, c, 0.04); p.rect(x + 24, y, 3, 60, 0x2a2030);
      }
      p.rect(x0, b.y1 - 110, x1 - x0, 110, 0x2a2030);
      const sx = s < 0 ? -260 : W + 80; p.box(sx, b.y1 - 100, 180, 80, 3, s < 0 ? 0x2f8a4a : 0x8a5a2b); say(sx + 90, b.y1 - 120, s < 0 ? 'PHARMACIE' : 'BOULANGERIE', 6, s < 0 ? '#7dffa8' : '#ffd166');
      if (s < 0) { p.rect(sx + 80, b.y1 - 160, 20, 20, 0x4bff7a); glow(p, sx + 90, b.y1 - 150, 60, 0x4bff7a, 0.06); }
      for (let i = 0; i < 30; i++) p.rect(x0 + (i * 131) % (x1 - x0), b.y0 + (i * 53) % 100 + 10, 3, 3, 0xfff6c8, 0.6);
    }
  }
}

export function floorPlan(p: Painter, key: string, b: Box): Label[] {
  LBL = [];
  const plan = PLANS[key];
  if (!plan) { outdoor(p, key, b); return LBL; }
  drawSide(p, plan, plan.L, -1, b);
  drawSide(p, plan, plan.R, 1, b);
  return LBL;
}
export const doorY = (key: string, s: -1 | 1) => (PLANS[key] ? (s < 0 ? PLANS[key].L.door : PLANS[key].R.door) : 0);
