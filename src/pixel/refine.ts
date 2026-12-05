/**
 * Affinage automatique d'un sprite pixel art (×3) pour le rendu HD.
 *
 * 1. Scale3x : les silhouettes et diagonales sont lissées (sans flou, sans nouvelles couleurs).
 * 2. Contours amincis : un contour sombre de 1 pixel d'origine (= 3 pixels HD) est ramené
 *    à 1 pixel HD ; l'intérieur reprend la couleur de la forme.
 * 3. Nettoyage des points sombres isolés laissés par l'étape 2.
 * 4. Modelé : liseré clair en haut de chaque forme, ombre légère en bas.
 * Entrée : lignes de caractères + palette ; sortie : grille de couleurs (null = transparent).
 */
type RGB = [number, number, number];
type Px = RGB | null;

const hex = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const lum = (c: RGB) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map(i => Math.round(a[i] * (1 - t) + b[i] * t)) as RGB;
const same = (a: Px, b: Px) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
const DARK = 70;

function scale3x(g: string[]): string[][] {
  const h = g.length, w = g[0].length, P = (x: number, y: number) => (x >= 0 && x < w && y >= 0 && y < h ? g[y][x] : '.');
  const out = Array.from({ length: h * 3 }, () => Array<string>(w * 3).fill('.'));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const A = P(x - 1, y - 1), B = P(x, y - 1), C = P(x + 1, y - 1), D = P(x - 1, y), E = P(x, y), F = P(x + 1, y), G = P(x - 1, y + 1), H = P(x, y + 1), I = P(x + 1, y + 1);
    let e = [E, E, E, E, E, E, E, E, E];
    if (B !== H && D !== F) e = [
      D === B ? D : E, (D === B && E !== C) || (B === F && E !== A) ? B : E, B === F ? F : E,
      (D === B && E !== G) || (D === H && E !== A) ? D : E, E, (B === F && E !== I) || (H === F && E !== C) ? F : E,
      D === H ? D : E, (D === H && E !== I) || (H === F && E !== G) ? H : E, H === F ? F : E,
    ];
    for (let i = 0; i < 9; i++) out[y * 3 + ((i / 3) | 0)][x * 3 + (i % 3)] = e[i];
  }
  return out;
}

export function refineSprite(rows: string[], pal: Record<string, string>): Px[][] {
  const h = rows.length, w = Math.max(...rows.map(r => r.length)), lo = rows.map(r => r.padEnd(w, '.'));
  const col = (ch: string): Px => (pal[ch] ? hex(pal[ch]) : null);
  const dark = new Set(Object.keys(pal).filter(ch => lum(hex(pal[ch])) < DARK));
  const LP = (x: number, y: number) => (x >= 0 && x < w && y >= 0 && y < h ? lo[y][x] : '.');
  const hi = scale3x(lo), H = hi.length, W = hi[0].length;
  let G: Px[][] = hi.map(r => r.map(col));
  const T = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || !G[y][x];
  const out = G.map(r => r.slice());
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // 2. contours amincis : seulement les pixels sombres de bord dont le côté opposé est coloré
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!dark.has(lo[y][x])) continue;
    let inner: Px = null;
    for (const [dx, dy] of D4) {
      if (LP(x + dx, y + dy) !== '.') continue;
      const o = LP(x - dx, y - dy);
      if (o !== '.' && !dark.has(o)) { inner = col(o); break; }
    }
    if (!inner) continue;
    for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
      const X = x * 3 + sx, Y = y * 3 + sy;
      if (!G[Y][X] || !dark.has(hi[Y][X])) continue;
      if (D4.some(([a, b]) => T(X + a, Y + b))) continue;
      out[Y][X] = inner;
    }
  }
  // 3. points sombres isolés
  G = out.map(r => r.slice());
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const c = G[Y][X]; if (!c || lum(c) >= DARK) continue;
    const n = D4.map(([a, b]) => (X + a >= 0 && X + a < W && Y + b >= 0 && Y + b < H ? G[Y + b][X + a] : null));
    const cs = n.filter(q => q && lum(q) >= DARK) as RGB[];
    if (cs.length >= 3 || (cs.length === 2 && !n.includes(null))) {
      out[Y][X] = cs.reduce((best, q) => (cs.filter(r => same(r, q)).length > cs.filter(r => same(r, best)).length ? q : best), cs[0]);
    }
  }
  // 4. modelé
  G = out.map(r => r.slice());
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const c = G[Y][X]; if (!c || lum(c) < DARK) continue;
    const up = Y > 0 ? G[Y - 1][X] : null, dn = Y < H - 1 ? G[Y + 1][X] : null;
    if (!up || (!same(up, c) && lum(up) < DARK)) out[Y][X] = mix(c, [255, 255, 255], 0.35);
    else if (!dn || (!same(dn, c) && lum(dn) < DARK)) out[Y][X] = mix(c, [0, 0, 0], 0.22);
  }
  return out;
}

/** Couleur CSS d'un pixel affiné. */
export const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
