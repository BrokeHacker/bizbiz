import { W, H } from '../config';
import type { MapDef, DoorDef } from '../data/levels';

/**
 * Niveaux à plusieurs pièces.
 * Chaque pièce occupe une case de la grille (600 × 960, même décor qu'un niveau classique),
 * séparée de ses voisines par un mur de GAP pixels. Le moustique ne passe d'une pièce
 * à l'autre que par une porte ouverte.
 */
export const GAP = 40;
/** Le moustique vole sous le mur du fond (comme dans un niveau classique). */
export const TOP = 140;
export const PAD = 22;

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface DoorGeo {
  d: DoorDef;
  /** Mur vertical (pièces côte à côte) ou horizontal (pièces l'une sous l'autre). */
  vert: boolean;
  /** Passage praticable quand la porte est ouverte. */
  pass: Rect;
  /** Battant (partie dans l'épaisseur du mur). */
  leaf: Rect;
  /** Points d'approche de chaque côté (pièce a, pièce b). */
  pa: { x: number; y: number }; pb: { x: number; y: number };
  cx: number; cy: number;
}

export const inRect = (r: Rect, x: number, y: number) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

export class Plan {
  rooms: Rect[]; air: Rect[]; doors: DoorGeo[]; MW: number; MH: number;
  /** Meubles infranchissables, élargis de la taille du moustique ; cachettes. */
  blocks: Rect[]; hides: Rect[];

  constructor(public def: MapDef) {
    this.MW = def.cols * W + (def.cols - 1) * GAP;
    this.MH = def.rows * H + (def.rows - 1) * GAP;
    this.rooms = def.rooms.map(r => { const x0 = r.c * (W + GAP), y0 = r.r * (H + GAP); return { x0, y0, x1: x0 + W, y1: y0 + H }; });
    const M = 14;
    this.blocks = (def.blocks || []).map(b => ({ x0: b.x - M, y0: b.y - M, x1: b.x + b.w + M, y1: b.y + b.h + M }));
    this.hides = (def.hides || []).map(b => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h }));
    this.air = this.rooms.map(r => ({ x0: r.x0 + PAD, y0: r.y0 + TOP, x1: r.x1 - PAD, y1: r.y1 - PAD }));
    this.doors = def.doors.map(d => {
      const A = this.rooms[d.a], B = this.rooms[d.b], ra = def.rooms[d.a], rb = def.rooms[d.b];
      if (ra.r === rb.r) {
        const L = ra.c < rb.c ? A : B, R = ra.c < rb.c ? B : A, y = A.y0 + d.at, aLeft = L === A;
        const pl = { x: L.x1 - 70, y }, pr = { x: R.x0 + 70, y };
        return { d, vert: true, pass: { x0: L.x1 - 30, x1: R.x0 + 30, y0: y - 52, y1: y + 52 }, leaf: { x0: L.x1, x1: R.x0, y0: y - 60, y1: y + 60 },
          pa: aLeft ? pl : pr, pb: aLeft ? pr : pl, cx: (L.x1 + R.x0) / 2, cy: y };
      }
      const T = ra.r < rb.r ? A : B, Bt = ra.r < rb.r ? B : A, x = A.x0 + d.at, aTop = T === A;
      const pt = { x, y: T.y1 - 70 }, pbt = { x, y: Bt.y0 + TOP + 80 };
      return { d, vert: false, pass: { x0: x - 60, x1: x + 60, y0: T.y1 - 30, y1: Bt.y0 + TOP + 40 }, leaf: { x0: x - 70, x1: x + 70, y0: T.y1, y1: Bt.y0 },
        pa: aTop ? pt : pbt, pb: aTop ? pbt : pt, cx: x, cy: (T.y1 + Bt.y0) / 2 };
    });
  }

  /** Indice de la cachette qui contient le point, ou -1. */
  hideAt(x: number, y: number) { return this.hides.findIndex(r => inRect(r, x, y)); }

  roomAt(x: number, y: number) { return this.rooms.findIndex(r => inRect(r, x, y)); }

  /** Le point est-il praticable pour le moustique ? */
  free(x: number, y: number, open: boolean[]) {
    if (this.blocks.some(b => inRect(b, x, y))) return false;
    if (this.air.some(r => inRect(r, x, y))) return true;
    return this.doors.some((g, i) => open[i] && inRect(g.pass, x, y));
  }

  /** Chemin de portes ouvertes entre deux pièces (indices des portes), ou null. */
  path(from: number, to: number, open: boolean[]): number[] | null {
    if (from === to) return [];
    const prev = new Map<number, [number, number]>([[from, [-1, -1]]]), q = [from];
    while (q.length) {
      const r = q.shift()!;
      this.doors.forEach((g, i) => {
        if (!open[i]) return;
        const n = g.d.a === r ? g.d.b : g.d.b === r ? g.d.a : -1;
        if (n < 0 || prev.has(n)) return;
        prev.set(n, [r, i]); q.push(n);
      });
    }
    if (!prev.has(to)) return null;
    const out: number[] = []; let c = to;
    while (c !== from) { const [p, i] = prev.get(c)!; out.unshift(i); c = p; }
    return out;
  }

  /** Ramène un point dans une pièce (porte refermée sur le moustique). */
  snap(x: number, y: number, room: number) {
    // Le point libre le plus proche, dans n'importe quelle pièce (la porte qui se referme ne téléporte plus au loin).
    let best = { x, y, d: Infinity };
    this.air.forEach((r, i) => {
      const px = Math.min(r.x1, Math.max(r.x0, x)), py = Math.min(r.y1, Math.max(r.y0, y)), d = Math.hypot(px - x, py - y) + (i === room ? 0 : 6);
      if (d < best.d) best = { x: px, y: py, d };
    });
    return { x: best.x, y: best.y };
  }
}
