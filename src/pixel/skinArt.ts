/**
 * Skins du moustique en HD (grille 45 × 33, 1 caractère = 1 unité de jeu).
 *
 * Chaque skin = une palette (lettres du moustique de base) + un dessin d'accessoires
 * posé par-dessus le moustique de base. Repères du corps (vue de dessus, tête à droite) :
 *   abdomen  : ellipse centre (10, 16), x 0–20, y 13–19 (le sang « R » au centre, y 15–17)
 *   thorax   : ellipse centre (24, 16), x 19–29, y 12–20
 *   tête     : ellipse centre (31, 16), x 29–33 ; yeux en (31–33, 13–14) et (31–33, 18–19)
 *   trompe   : y 16, x 34–44
 * Lettres de base : w W v (ailes) · b s (abdomen) · B S (thorax / rayures) · h (tête)
 *                   E e (yeux / reflet) · p (trompe) · l (pattes, antennes) · R (sang)
 */
import type { Pal } from './sprites';
import { CHAMP_ART } from './champArt';

export type Grid = string[][];
type Draw = (g: Grid, up: boolean) => void;
export interface SkinArt { pal: Pal; draw?: Draw }

const BODY = 'bsBS';
const P = (g: Grid, x: number, y: number, c: string) => {
  x = Math.round(x); y = Math.round(y);
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = c;
};
const at = (g: Grid, x: number, y: number) => g[y]?.[x] ?? '.';
/** Ne peint que par-dessus certaines lettres. */
const Pon = (g: Grid, x: number, y: number, c: string, on: string) => { if (on.includes(at(g, x, y))) P(g, x, y, c); };
const M = (y: number) => 32 - y; // miroir haut ↔ bas
const inAbd = (x: number, y: number) => ((x - 10) / 10.5) ** 2 + ((y - 16) / 3.8) ** 2 <= 1;
const inTh = (x: number, y: number) => ((x - 24) / 5.2) ** 2 + ((y - 16) / 4.6) ** 2 <= 1;
const inHead = (x: number, y: number) => ((x - 31) / 2.8) ** 2 + ((y - 16) / 2.6) ** 2 <= 1;
const line = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string | ((i: number) => string)) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
  for (let i = 0; i <= n; i++) P(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, typeof c === 'string' ? c : c(i));
};
const disc = (g: Grid, cx: number, cy: number, r: number, c: string, on?: string) => {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++)
    if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) on ? Pon(g, x, y, c, on) : P(g, x, y, c);
};
/** Triangle plein ; `c` peut dépendre de la position (rayures). */
const tri = (g: Grid, a: number[], b: number[], d: number[], c: string | ((x: number, y: number) => string)) => {
  const s = (p: number[], q: number[], r: number[]) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  for (let y = Math.floor(Math.min(a[1], b[1], d[1])); y <= Math.max(a[1], b[1], d[1]); y++)
    for (let x = Math.floor(Math.min(a[0], b[0], d[0])); x <= Math.max(a[0], b[0], d[0]); x++) {
      const p = [x, y], d1 = s(p, a, b), d2 = s(p, b, d), d3 = s(p, d, a);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) P(g, x, y, typeof c === 'string' ? c : c(x, y));
    }
};
/** Petite étincelle en croix. */
const spark = (g: Grid, x: number, y: number, c: string, big = false) => {
  P(g, x, y, c); P(g, x - 1, y, c); P(g, x + 1, y, c); P(g, x, y - 1, c); P(g, x, y + 1, c);
  if (big) { P(g, x - 2, y, c); P(g, x + 2, y, c); P(g, x, y - 2, c); P(g, x, y + 2, c); }
};
const eachBody = (g: Grid, f: (x: number, y: number) => void) => {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) f(x, y);
};
/** Bonnet en pointe posé sur la tête, rayé c/o, pompon blanc. */
const hat = (g: Grid, main: string, stripe: string | null, brim: string) => {
  const col = (x: number, y: number) => stripe && Math.floor((x - y) / 2) % 2 ? stripe : main;
  eachBody(g, (x, y) => { if (inHead(x, y) && y <= 16) P(g, x, y, main); });
  tri(g, [27, 11], [34, 16], [40, 5], col); tri(g, [27, 11], [31, 9], [40, 5], col);
  line(g, 27, 11, 34, 17, brim); line(g, 28, 11, 35, 17, brim); line(g, 27, 12, 33, 17, brim);
  disc(g, 40.5, 4.5, 1.8, 'o');
};

export const SKIN_ART: Record<string, SkinArt> = {
  /* Moustique tigre : abdomen blanc rayé noir, points blancs sur le thorax, pattes baguées. */
  tigre: {
    pal: { b: '#f2f2f2', s: '#ffffff', B: '#1b1b1b', S: '#3a3a3a', h: '#1b1b1b', l: '#1b1b1b', k: '#1b1b1b', o: '#f2f2f2' },
    draw: g => {
      eachBody(g, (x, y) => {
        if (inAbd(x, y) && x % 3 === 2) Pon(g, x, y, 'k', 'bs');
        if (at(g, x, y) === 'l' && (x + y) % 4 === 0) P(g, x, y, 'o');
      });
      for (const [x, y] of [[21, 14], [25, 13], [22, 16], [26, 16]]) { P(g, x, y, 'o'); P(g, x, M(y), 'o'); }
    },
  },
  /* Fluo : vert acide, ailes roses, reflet néon sur le dos. */
  fluo: {
    pal: { b: '#39ff6a', s: '#b6ffc8', B: '#16a83a', S: '#4fe07a', h: '#0e7a2a', w: '#ffd1f2', W: '#ff7ad9', v: '#ffa3e6', l: '#0e7a2a', y: '#f4ff6a' },
    draw: g => { for (let x = 3; x <= 17; x += 2) Pon(g, x, 14, 'y', 'bs'); for (let x = 21; x <= 27; x += 2) Pon(g, x, 13, 'y', 'BS'); },
  },
  /* Pirate : bandana rouge à pois, nœud qui flotte, cache-œil, boucle d'oreille. */
  pirate: {
    pal: { r: '#d63031', q: '#ffffff', k: '#111111', y: '#ffd166' },
    draw: g => {
      eachBody(g, (x, y) => { if (inHead(x, y) && y <= 16) P(g, x, y, (x + y) % 3 ? 'r' : 'q'); });
      line(g, 29, 13, 26, 10, 'r'); line(g, 29, 14, 25, 12, 'r'); P(g, 25, 9, 'r'); P(g, 24, 12, 'r');
      for (const [x, y] of [[31, 18], [32, 18], [31, 19], [32, 19], [33, 18]]) P(g, x, y, 'k');
      line(g, 30, 17, 33, 20, 'k');
      P(g, 29, 20, 'y'); P(g, 29, 21, 'y');
    },
  },
  /* Pyjama : rayures bleu clair / bleu nuit, bonnet de nuit à pompon. */
  pyjama: {
    pal: { b: '#9fd3ff', s: '#d2ebff', B: '#3d6ea8', S: '#5a8cc8', c: '#3d6ea8', d: '#9fd3ff', o: '#ffffff' },
    draw: g => {
      eachBody(g, (x, y) => { if (inTh(x, y) && x % 3 === 0) Pon(g, x, y, 'd', 'BS'); });
      hat(g, 'c', 'd', 'o');
    },
  },
  /* Robo-moustique : carlingue rivetée, œil laser, antennes à ampoules. */
  robot: {
    pal: { b: '#9aa3b0', s: '#c3cad4', B: '#5d6573', S: '#7d8796', h: '#c8d0dc', E: '#4fc3f7', e: '#e6f8ff', w: '#bfe7ff', W: '#4fa8e0', v: '#86c8f0', l: '#5d6573', p: '#c8d0dc', y: '#ffd166', k: '#3a404a' },
    draw: g => {
      for (const [x, y] of [[21, 13], [27, 13], [24, 13]]) { P(g, x, y, 'y'); P(g, x, M(y), 'y'); }
      for (let x = 3; x <= 17; x += 4) { P(g, x, 14, 'h'); P(g, x, 18, 'h'); }
      line(g, 24, 14, 24, 18, 'k');
      P(g, 38, 9, 'y'); P(g, 39, 8, 'y'); P(g, 38, M(9), 'y'); P(g, 39, M(8), 'y');
    },
  },
  /* Vampire : cape rouge (les ailes), col haut, teint blafard, crocs. */
  vampire: {
    pal: { b: '#2a1a2e', s: '#4a3150', B: '#140b17', S: '#2a1a2e', h: '#e8e0f0', E: '#ff1744', w: '#b3202e', W: '#3a0a14', v: '#7a1420', l: '#140b17', c: '#7a0f1c', o: '#ffffff' },
    draw: g => {
      for (let y = 11; y <= 21; y++) { P(g, 28, y, 'c'); if (y < 13 || y > 19) P(g, 29, y, 'c'); }
      P(g, 34, 15, 'o'); P(g, 34, 17, 'o'); P(g, 35, 15, 'o'); P(g, 35, 17, 'o');
    },
  },
  /* Moustique d'or : tout en or, reflets et étincelles. */
  dore: {
    pal: { b: '#ffd166', s: '#fff1b8', B: '#c9a227', S: '#e6c04a', h: '#ffe9a8', w: '#fff6c8', W: '#ffd166', v: '#ffe48a', l: '#c9a227', p: '#c9a227', E: '#ff5d73', o: '#ffffff' },
    draw: (g, up) => { spark(g, 7, 14, 'o'); spark(g, 24, 13, 'o'); spark(g, up ? 13 : 9, up ? 5 : 10, 'o', true); },
  },
  /* Dragon : écailles vertes, crête de piques, cornes, queue en pointe, ailes de feu. */
  dragon: {
    pal: { b: '#4caf50', s: '#81d07f', B: '#2e7d32', S: '#43a047', h: '#66bb6a', E: '#ffeb3b', w: '#ff8a50', W: '#d84315', v: '#ffb27a', l: '#2e7d32', p: '#ff7043', z: '#d84315' },
    draw: g => {
      for (const x of [4, 8, 12, 16, 22, 26]) { P(g, x, 16, 'z'); P(g, x + 1, 15, 'z'); P(g, x + 1, 17, 'z'); }
      for (let i = 0; i < 3; i++) for (let y = 13 + i; y <= 19 - i; y++) P(g, i, y, 'z');
      for (const m of [(y: number) => y, M]) { line(g, 30, m(14), 28, m(10), 'z'); line(g, 31, m(14), 29, m(10), 'z'); P(g, 28, m(9), 'z'); }
    },
  },
  /* Abeille : larges bandes noires, thorax duveteux, aiguillon. */
  abeille: {
    pal: { b: '#ffd23f', s: '#ffe98a', B: '#1b1b1b', S: '#3a3220', h: '#1b1b1b', l: '#1b1b1b', w: '#f4fbff', W: '#c9e3f5', v: '#dcebf7', y: '#ffd23f' },
    draw: g => {
      eachBody(g, (x, y) => {
        if (inAbd(x, y) && [3, 4, 9, 10, 15, 16].includes(x)) Pon(g, x, y, 'B', 'bs');
        if (inTh(x, y) && !inTh(x + 1, y + 1) && (x + y) % 2) P(g, x, y, 'y');
        if (inTh(x, y) && !inTh(x - 1, y - 1) && (x + y) % 2) P(g, x, y, 'y');
      });
      P(g, 0, 16, 'B');
    },
  },
  /* Coccinelle : rouge à pois noirs, tête noire à taches blanches. */
  coccinelle: {
    pal: { b: '#e53935', s: '#ff7a6e', B: '#b71c1c', S: '#d43c3c', h: '#1b1b1b', l: '#1b1b1b', k: '#1b1b1b', o: '#ffffff' },
    draw: g => {
      for (const [x, y] of [[4, 14], [11, 14], [17, 15]]) { disc(g, x, y, 1.3, 'k', 'bs'); disc(g, x, M(y), 1.3, 'k', 'bs'); }
      eachBody(g, (x, y) => { if (inTh(x, y) && x >= 26) P(g, x, y, 'k'); });
      P(g, 27, 13, 'o'); P(g, 27, M(13), 'o');
    },
  },
  /* Zombie : vert, recousu, côtes à vif, aile déchirée, yeux dépareillés. */
  zombie: {
    pal: { b: '#7cb342', s: '#a5d46a', B: '#4e7a2a', S: '#6a9a3c', h: '#9ccc65', E: '#ffeb3b', w: '#c5d6b0', W: '#8a9a76', v: '#a8b894', l: '#4e7a2a', o: '#e8e2d6', k: '#2a3a18', x: '#8a1c2c' },
    draw: g => {
      line(g, 6, 14, 15, 14, 'k'); for (let x = 7; x <= 15; x += 2) { P(g, x, 13, 'k'); P(g, x, 15, 'k'); }
      for (const x of [22, 24, 26]) { P(g, x, 14, 'o'); P(g, x, 15, 'o'); P(g, x, M(14), 'o'); }
      P(g, 23, 14, 'x'); P(g, 25, 14, 'x');
      for (const [x, y] of [[2, 1], [3, 1], [3, 2], [4, 2], [2, 2]]) { if (at(g, x, y) !== '.') P(g, x, y, '.'); }
      for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) if ('wWv'.includes(at(g, x, y)) && (x * 7 + y * 3) % 5 === 0) P(g, x, y, '.');
      P(g, 31, M(13), 'E'); P(g, 32, M(13), 'E'); P(g, 31, M(14), 'k'); P(g, 32, M(14), 'k'); P(g, 33, M(14), 'k');
    },
  },
  /* Ninja : tout en noir, bandeau rouge noué dont les pans flottent derrière. */
  ninja: {
    pal: { b: '#262636', s: '#3a3a52', B: '#0d0d16', S: '#1c1c2a', h: '#262636', E: '#ffffff', e: '#ffffff', l: '#0d0d16', r: '#e53935', d: '#a01f1f', w: '#b9c2d6', W: '#5d6b85', v: '#8a95ad' },
    draw: g => {
      eachBody(g, (x, y) => { if (inHead(x, y) && (x === 30 || x === 31)) P(g, x, y, 'r'); });
      line(g, 29, 14, 25, 10, 'r'); line(g, 25, 10, 20, 9, 'd'); line(g, 29, 15, 24, 12, 'r'); line(g, 24, 12, 19, 12, 'd');
    },
  },
  /* Squelette : corps noir, côtes et colonne en os, crâne blanc aux orbites noires. */
  squelette: {
    pal: { b: '#2a2a2a', s: '#3a3a3a', B: '#141414', S: '#222222', h: '#ecebe4', E: '#141414', e: '#141414', l: '#ecebe4', o: '#ecebe4', w: '#ffffff', W: '#bdbdbd', v: '#dcdcdc', p: '#ecebe4' },
    draw: g => {
      eachBody(g, (x, y) => {
        if (inTh(x, y) && [21, 23, 25, 27].includes(x) && y !== 16) P(g, x, y, 'o');
        if (inAbd(x, y) && y === 16) P(g, x, y, 'o');
        if (inAbd(x, y) && x % 3 === 0 && (y === 15 || y === 17)) P(g, x, y, 'o');
      });
      line(g, 20, 16, 28, 16, 'o');
    },
  },
  /* Glace : cristallin, reflets givrés et paillettes de neige. */
  glace: {
    pal: { b: '#b3e5fc', s: '#e1f5fe', B: '#4fc3f7', S: '#81d4fa', h: '#e1f5fe', E: '#0277bd', w: '#ffffff', W: '#81d4fa', v: '#c4ecfd', l: '#4fc3f7', p: '#81d4fa', o: '#ffffff' },
    draw: (g, up) => {
      line(g, 4, 18, 8, 14, 'o'); line(g, 11, 18, 14, 15, 'o'); line(g, 21, 18, 24, 14, 'o');
      spark(g, up ? 11 : 8, up ? 6 : 11, 'B'); spark(g, 17, 14, 'o');
    },
  },
  /* Cosmique : un bout de galaxie, étoiles et nébuleuse rose. */
  cosmos: {
    pal: { b: '#2a1650', s: '#4a2a80', B: '#120a2e', S: '#2a1650', h: '#3d2470', E: '#ff9ad5', w: '#e9d5ff', W: '#7c4dff', v: '#b38cff', l: '#120a2e', o: '#ffffff', y: '#ffe066', n: '#c04ab0' },
    draw: (g, up) => {
      for (const [x, y] of [[5, 15], [6, 16], [8, 17], [9, 15], [13, 16], [14, 17]]) Pon(g, x, y, 'n', 'bsR');
      for (const [x, y, c] of [[3, 14, 'o'], [11, 18, 'y'], [16, 14, 'o'], [22, 13, 'o'], [26, 18, 'y'], [8, 13, 'y']] as const) P(g, x, y, c);
      spark(g, up ? 12 : 10, up ? 6 : 12, 'o'); spark(g, up ? 12 : 10, up ? M(6) : M(12), 'y');
    },
  },
  /* Licorne : corne dorée torsadée, crinière arc-en-ciel, rayures pastel. */
  licorne: {
    pal: { b: '#ffffff', s: '#ffffff', B: '#f3d1ff', S: '#fbe8ff', h: '#ffffff', E: '#7c4dff', w: '#ffd1f2', W: '#9be7ff', v: '#ffe3f6', l: '#d0a6ff', p: '#ffd166', m: '#ff5d73', n: '#ffe066', o: '#4fc3f7', t: '#7dffa8', u: '#b36bff', y: '#c9a227' },
    draw: g => {
      const rb = ['m', 'n', 't', 'o', 'u'];
      eachBody(g, (x, y) => { if (inAbd(x, y) && x % 4 === 1) Pon(g, x, y, rb[(x >> 2) % 5], 'bs'); });
      for (let i = 0; i < 9; i++) { P(g, 20 + i, 12 + (i % 2), rb[i % 5]); P(g, 20 + i, 11 + (i % 2), rb[(i + 1) % 5]); }
      line(g, 31, 14, 37, 7, i => (i % 2 ? 'n' : 'y')); line(g, 32, 14, 37, 8, i => (i % 2 ? 'y' : 'n'));
    },
  },
  /* Père Moustique : rouge, bonnet à pompon, barbe blanche, ceinture dorée. */
  noel: {
    pal: { b: '#d63031', s: '#ff6b6b', B: '#8a1c2c', S: '#b02a3a', c: '#d63031', o: '#ffffff', k: '#1b1b1b', y: '#ffd166' },
    draw: g => {
      eachBody(g, (x, y) => { if (inTh(x, y) && (x === 20 || x === 21)) P(g, x, y, 'o'); if (inTh(x, y) && x === 24) P(g, x, y, 'k'); });
      P(g, 24, 15, 'y'); P(g, 24, 16, 'y'); P(g, 24, 17, 'y');
      for (const [x, y] of [[34, 14], [34, 15], [35, 15], [34, 17], [35, 17], [34, 18], [35, 16], [36, 15], [36, 17]]) P(g, x, y, 'o');
      hat(g, 'c', null, 'o');
    },
  },
  /* Moustique-Renne : bois ramifiés, nez rouge lumineux. */
  renne: {
    pal: { b: '#8a5a2b', s: '#b07a44', B: '#5b3a29', S: '#7a5038', h: '#a0703a', E: '#1a0f08', e: '#ffffff', a: '#d9b26a', n: '#ff1744', o: '#ffd0d8' },
    draw: g => {
      for (const m of [(y: number) => y, M]) {
        line(g, 30, m(14), 27, m(8), 'a'); line(g, 28, m(10), 25, m(9), 'a'); line(g, 27, m(8), 25, m(5), 'a');
        line(g, 27, m(8), 29, m(5), 'a'); line(g, 29, m(12), 32, m(10), 'a');
      }
      disc(g, 35, 16, 1.6, 'n'); P(g, 34, 15, 'o');
    },
  },
};

/** Teinte intermédiaire (mélange de deux couleurs #rrggbb). */
const mix = (a: string, b: string, t: number) => {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map(i => Math.round(p(a, i) * (1 - t) + p(b, i) * t).toString(16).padStart(2, '0')).join('');
};

/** Construit la grille d'un skin à partir des lignes du moustique de base. */
export function skinRows(id: string, base: string[], up: boolean): string[] {
  const art = SKIN_ART[id]; const g: Grid = base.map(r => r.split(''));
  art?.draw?.(g, up);
  return g.map(r => r.join(''));
}
/** Palette complète d'un skin (les nuances manquantes sont déduites). */
export function skinPal(id: string, base: Pal): Pal {
  if (CHAMP_ART[id]) return { ...base, ...CHAMP_ART[id].pal, R: base.R };
  const p = SKIN_ART[id]?.pal || {}, out: Pal = { ...base, ...p };
  if (p.b && !p.s) out.s = mix(p.b, '#ffffff', 0.3);
  if (p.B && !p.S) out.S = mix(p.B, '#ffffff', 0.25);
  if ((p.w || p.W) && !p.v) out.v = mix(out.w, out.W, 0.5);
  return out;
}
