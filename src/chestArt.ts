import Phaser from 'phaser';

/* ======================================================================
 * Coffres : un dessin par skin, et une couleur d'accent par rang.
 * Rangs, du plus courant au plus rare, avec les couleurs habituelles des jeux :
 * bois = Commun (gris), argent = Rare (bleu), magique = Épique (violet), or = Légendaire (orange doré).
 * `acc` : couleur des ferrures ; `glow` / `css` : couleur de rareté (étoiles, lueur, textes).
 * ==================================================================== */
export type Tier = 'bois' | 'argent' | 'magique' | 'or';
export const TIER_ORDER: Tier[] = ['bois', 'argent', 'magique', 'or'];
export const TIERS_INFO: Record<Tier, { name: string; rar: string; acc: number; glow: number; css: string }> = {
  bois: { name: 'Coffre en bois', rar: 'Commun', acc: 0x8a8f9a, glow: 0xd8d4cc, css: '#d8d4cc' },
  argent: { name: 'Coffre d’argent', rar: 'Rare', acc: 0xdfe6ee, glow: 0x5ab4ff, css: '#7cc4ff' },
  magique: { name: 'Coffre magique', rar: 'Épique', acc: 0xb36bff, glow: 0xb36bff, css: '#d0a6ff' },
  or: { name: 'Coffre d’or', rar: 'Légendaire', acc: 0xffd166, glow: 0xffa630, css: '#ffb347' },
};
const INK = 0x1a1530;

/**
 * Dessine un coffre centré sur (x, y). `open` : 0 fermé → 1 ouvert. `t` : temps (animations).
 * Taille de base ~48×40 à s = 1.
 */
export function drawChest(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, skin: string, tier: Tier, open = 0, t = 0, alpha = 1) {
  const acc = TIERS_INFO[tier].acc;
  const R = (dx: number, dy: number, w: number, h: number, c: number, a = 1) => g.fillStyle(c, a * alpha).fillRect(Math.round(x + dx * s), Math.round(y + dy * s), Math.ceil(w * s), Math.ceil(h * s));
  const E = (dx: number, dy: number, rx: number, ry: number, c: number, a = 1) => g.fillStyle(c, a * alpha).fillEllipse(x + dx * s, y + dy * s, rx * 2 * s, ry * 2 * s);
  // ombre au sol
  E(0, 15, 26, 6, 0x000000, 0.35);
  // lueur de rareté : nulle pour le commun, douce pour le rare, pulsée pour l'épique, forte pour le légendaire
  const rc = TIERS_INFO[tier].glow;
  if (tier === 'or') { const pu = 0.5 + 0.5 * Math.sin(t * 4); E(0, 0, 36 + pu * 5, 31 + pu * 5, rc, 0.22); E(0, 0, 28, 24, 0xfff6c8, 0.08 + 0.06 * pu); }
  else if (tier === 'magique') { const pu = 0.5 + 0.5 * Math.sin(t * 3); E(0, 0, 33 + pu * 3, 28 + pu * 3, rc, 0.16); }
  else if (tier === 'argent') E(0, 0, 30, 25, rc, 0.08 + 0.04 * Math.sin(t * 2));
  // lueur intérieure quand c'est ouvert
  // lueur qui sort du coffre ouvert : faisceaux en éventail + rebord lumineux
  const glow = () => {
    if (open <= 0) return;
    for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.32, L = (26 + (i % 2 ? 6 : 12)) * open; g.lineStyle(5 * s, 0xfff6c8, 0.22 * open * alpha).lineBetween(x, y - 6 * s, x + Math.cos(a) * L * s, y - 6 * s + Math.sin(a) * L * s); }
    R(-19, -6, 38, 3, 0xfff6c8, 0.9 * open);
  };
  switch (skin) {
    case 'tirelire': {
      E(0, 2, 24, 16, INK); E(0, 2, 22, 14, 0xff9ad5); E(-4, -2, 14, 7, 0xffc2e6, 0.8);
      R(-16, 12, 6, 6, INK); R(10, 12, 6, 6, INK); R(-15, 12, 4, 5, 0xd86aa8); R(11, 12, 4, 5, 0xd86aa8);
      E(22, 3, 6, 6, INK); E(22, 3, 5, 5, 0xffb3dc); R(20, 1, 2, 3, INK); R(23, 1, 2, 3, INK);
      R(12, -12, 6, 6, INK); R(13, -11, 4, 4, 0xd86aa8); R(14, -2, 3, 3, INK);
      R(-21, 4, 42, 3, acc); // collier = rang
      R(-6, -12, 12, 3, INK); if (open > 0) { R(-5, -12, 10, 2, 0xfff6c8, open); for (let i = 0; i < 3; i++) E(-6 + i * 6, -16 - open * (8 + i * 5), 3, 3, 0xffd166, open); }
      break;
    }
    case 'pizza': {
      R(-25, -4, 50, 20, INK); R(-23, -2, 46, 16, 0xc99a55); R(-23, 6, 46, 2, 0xa77b3e);
      if (open > 0) { R(-25, -4 - 22 * open, 50, 6 + 2 * open, INK); R(-23, -2 - 22 * open, 46, 4 + 2 * open, 0xe8c98a); E(0, -1, 19, 6, 0xffc04d); E(0, -1, 16, 5, 0xe0532f); for (const [a, b] of [[-8, -2], [5, 0], [0, -4], [10, -3], [-4, 2]]) E(a, b, 2.5, 1.5, 0x8a1c2c); }
      else { R(-25, -10, 50, 8, INK); R(-23, -8, 46, 6, 0xe8c98a); E(0, 4, 7, 5, acc); R(-3, 2, 6, 2, INK); }
      break;
    }
    case 'pirate': {
      R(-23, -6, 46, 22, INK); R(-21, -4, 42, 18, 0x5b3a29); R(-21, 4, 42, 1, 0x3e2619);
      R(-17, -4, 4, 18, acc); R(13, -4, 4, 18, acc);
      E(0, 5, 6, 5, 0xf2f2f2); R(-3, 4, 2, 2, INK); R(1, 4, 2, 2, INK); R(-3, 9, 6, 2, 0xf2f2f2);
      if (open > 0) { glow(); E(0, -6 - 14 * open, 23, 5 + 3 * (1 - open), INK); E(0, -6 - 14 * open, 21, 3 + 3 * (1 - open), 0x3e2619); }
      else { E(0, -6, 23, 10, INK); E(0, -6, 21, 8, 0x6e4632); R(-21, -6, 42, 2, INK); R(-17, -15, 4, 10, acc); R(13, -15, 4, 10, acc); }
      break;
    }
    case 'cristal': {
      R(-23, -6, 46, 22, INK); R(-21, -4, 42, 18, 0x7fe6ff, 0.85); R(-21, -4, 10, 18, 0xbff4ff, 0.8); R(5, -4, 6, 18, 0x4fc3f7, 0.7);
      R(-21, 12, 42, 2, acc);
      const tw = (k: number) => 0.5 + 0.5 * Math.sin(t * 5 + k);
      R(-14, 0, 2, 2, 0xffffff, tw(0)); R(8, 6, 2, 2, 0xffffff, tw(2)); R(15, -2, 2, 2, 0xffffff, tw(4));
      if (open > 0) { glow(); R(-23, -10 - 20 * open, 46, 6, INK); R(-21, -9 - 20 * open, 42, 4, 0xbff4ff, 0.9); }
      else { R(-23, -14, 46, 9, INK); R(-21, -12, 42, 6, 0xbff4ff, 0.9); R(-21, -7, 42, 1, acc); }
      break;
    }
    case 'cadeau': {
      R(-21, -4, 42, 20, INK); R(-19, -2, 38, 16, 0xd63031); R(-3, -2, 6, 16, 0xffe066); R(-19, 4, 38, 3, acc, 0.6);
      const ly = -4 - 26 * open;
      R(-23, ly - 8, 46, 9, INK); R(-21, ly - 6, 42, 6, 0xe84a4b); R(-3, ly - 6, 6, 6, 0xffe066);
      E(-7, ly - 11, 6, 4, 0xffe066); E(7, ly - 11, 6, 4, 0xffe066); E(0, ly - 10, 3, 3, 0xd9a400);
      if (open > 0) glow();
      break;
    }
    case 'frigo': {
      R(-19, -16, 38, 32, INK); R(-17, -14, 34, 28, 0xe8f1f8); R(-17, -4, 34, 2, 0xb9c6d2); R(-17, 12, 34, 2, acc);
      R(10, -11, 3, 5, 0x8a96a3); R(10, 0, 3, 8, 0x8a96a3);
      R(-14, -12, 6, 4, 0xff5d73); R(-6, -11, 5, 4, 0x7dffa8); // magnets
      if (open > 0) { glow(); R(-19 - 18 * open, -16, 6 + 12 * open, 32, INK); R(-17 - 18 * open, -14, 4 + 12 * open, 28, 0xd5e1ec); R(-15, -2, 30, 12, 0xbff4ff, 0.6 * open); }
      break;
    }
    case 'ruche': {
      E(0, 2, 22, 16, INK); E(0, 2, 20, 14, 0xf2b134);
      for (const yy of [-6, 1, 8]) R(-18 + Math.abs(yy) * 0.3, yy, 36 - Math.abs(yy) * 0.6, 2, 0xc98516);
      E(0, -12, 12, 6, INK); E(0, -12, 10, 4, 0xf8c75a); R(-22, 13, 44, 3, acc);
      E(0, 8, 5, 4, INK);
      const bee = (k: number) => { const bx = Math.cos(t * 3 + k) * 26, by = -8 + Math.sin(t * 5 + k) * 10; R(bx - 2, by - 2, 5, 4, 0x1b1b1b); R(bx - 1, by - 2, 2, 4, 0xffd23f); R(bx - 1, by - 4, 3, 2, 0xffffff, 0.8); };
      bee(0); bee(2.5);
      if (open > 0) { glow(); E(0, -12 - 16 * open, 12, 6, INK); E(0, -12 - 16 * open, 10, 4, 0xf8c75a); for (let i = 0; i < 3; i++) E(-8 + i * 8, -4 - open * (6 + i * 4), 3, 4, 0xffb300, open); }
      break;
    }
    case 'ecrin': {
      R(-20, -2, 40, 16, INK); R(-18, 0, 36, 12, 0x8a1c3c); R(-18, 0, 36, 2, 0xb02a50); R(-20, 12, 40, 3, acc);
      if (open > 0) {
        R(-20, -2 - 18 * open, 40, 6, INK); R(-18, -1 - 18 * open, 36, 4, 0x8a1c3c); glow();
        E(0, -2, 15, 4, 0x5a0a20); E(0, -5, 7, 5, 0xfff6c8, open); E(0, -5, 4, 3, 0x9be7ff, open);
      } else {
        E(0, -4, 21, 10, INK); E(0, -4, 19, 8, 0xa82450); E(-6, -7, 8, 3, 0xd04a78, 0.7); R(-3, -4, 6, 6, INK); R(-2, -3, 4, 4, 0xffd166);
      }
      break;
    }
    case 'coffrefort': {
      R(-21, -16, 42, 34, INK); R(-19, -14, 38, 30, 0x5d6573); R(-19, -14, 38, 3, 0x7d8696); R(-19, 13, 38, 3, acc);
      R(-16, 18, 6, 3, INK); R(10, 18, 6, 3, INK);
      if (open > 0) { R(-17, -11, 34, 24, 0x1a1530); glow(); const dw = 34 * (1 - open * 0.8); R(-17, -11, dw, 24, 0x7d8696); R(-17 + dw - 2, -11, 2, 24, INK); }
      else {
        R(-17, -11, 34, 24, 0x6b7484); E(2, 1, 9, 9, INK); E(2, 1, 7, 7, 0xc8d0dc);
        for (let i = 0; i < 4; i++) { const an = t * 0.8 + i * Math.PI / 2; R(2 + Math.cos(an) * 5 - 1, 1 + Math.sin(an) * 5 - 1, 2, 2, INK); }
        R(-14, -2, 3, 8, 0xc8d0dc);
      }
      break;
    }
    case 'oeuf': {
      const wob = open > 0 ? 0 : Math.sin(t * 6) * (Math.sin(t * 1.3) > 0.6 ? 1.5 : 0);
      const ex = wob;
      if (open > 0) {
        glow();
        E(0, 6, 17, 12, INK); E(0, 6, 15, 10, 0x2e7d32); for (let i = -3; i <= 3; i++) R(i * 5 - 2, -3, 4, 4 + (i % 2 ? 2 : 0), INK);
        E(0, -6 - 10 * open, 10, 8, 0x66bb6a, open); R(-6, -10 - 10 * open, 3, 3, 0xffeb3b, open); R(3, -10 - 10 * open, 3, 3, 0xffeb3b, open);
        R(-24 - 6 * open, -10 - 14 * open, 12, 8, 0x2e7d32, open); R(14 + 6 * open, -12 - 14 * open, 12, 8, 0x2e7d32, open);
      } else {
        E(ex, 0, 18, 22, INK); E(ex, 0, 16, 20, 0x2e7d32); E(ex - 5, -8, 6, 8, 0x66bb6a, 0.8);
        for (const [dx, dy] of [[6, -10], [-6, 6], [8, 8], [0, -2]]) E(ex + dx, dy, 3, 2.5, 0xd84315);
        R(ex - 10, 2, 8, 2, INK); R(ex - 4, 2, 2, 5, INK); R(ex - 4, 6, 6, 2, INK);
        R(-20, 18, 40, 3, acc);
      }
      break;
    }
    default: { // coffre classique en bois — contour fin et détails (veinage, rivets) visibles en gros plan
      const o = Math.max(0.7, Math.min(2, 2.2 / s));       // épaisseur du contour ≈ 2 pixels quelle que soit l'échelle
      const hl = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).lighten(k).color;
      const wood = 0x8a5a2b, woodD = 0x6b4220, woodL = 0xa06a35;
      const grain = (y0: number, h: number, seed: number) => { // veinage du bois, lignes fines décalées
        for (let i = 0; i < 4; i++) { const yy = y0 + 1.5 + i * (h - 3) / 3, xs = -20 + ((i * 13 + seed) % 9); R(xs, yy, 8 + (i * 7) % 6, 0.5, woodD, 0.55); R(xs + 16, yy + 0.8, 6 + (i * 5) % 7, 0.5, woodD, 0.45); }
      };
      const band = (bx: number, y0: number, h: number) => { // ferrure avec liseré clair et rivets
        R(bx, y0, 4, h, acc); R(bx, y0, 1, h, hl(acc, 25)); R(bx + 3, y0, 1, h, 0x000000, 0.25);
        for (let yy = y0 + 2; yy < y0 + h - 1; yy += 5) { R(bx + 1.3, yy, 1.4, 1.4, INK, 0.7); R(bx + 1.3, yy, 0.7, 0.7, 0xffffff, 0.6); }
      };
      if (open > 0) { const hh = 16 * open; R(-21 - o, -4 - hh - o, 42 + 2 * o, hh + 2, INK); R(-21, -4 - hh, 42, hh - 1, 0x5a3a1c); band(-17, -4 - hh, hh - 1); band(13, -4 - hh, hh - 1); }
      R(-21 - o, -4 - o, 42 + 2 * o, 18 + 2 * o, INK); R(-21, -4, 42, 18, wood); grain(-4, 18, 3);
      R(-21, 3, 42, 0.8, woodD); R(-21, 9, 42, 0.8, woodD); R(-21, -4, 42, 0.8, hl(wood, 12)); R(-21, 13, 42, 1, 0x000000, 0.25);
      band(-17, -4, 18); band(13, -4, 18);
      if (open > 0) glow();
      else {
        R(-21 - o, -14 - o, 42 + 2 * o, 8 + 2 * o + 0.5, INK); R(-21, -14, 42, 8, woodL); grain(-14, 7, 7);
        R(-21, -14, 42, 1, hl(woodL, 18)); R(-21, -7, 42, 1, woodD); band(-17, -14, 8); band(13, -14, 8);
        R(-4 - o * 0.5, -8 - o * 0.5, 8 + o, 9 + o, INK); R(-3, -7, 6, 7, 0xffd166); R(-3, -7, 6, 1, 0xfff1b8); R(-3, -1, 6, 1, 0xc9a227);
        E(0, -4.6, 1.2, 1.2, INK); R(-0.5, -4.2, 1, 2.4, INK);
      }
    }
  }
  if (tier === 'magique' || tier === 'or') for (let i = 0; i < 3; i++) {
    const k = (t * 0.7 + i / 3) % 1, a = Math.sin(k * Math.PI);
    const sx = (-18 + i * 18) + Math.sin(t + i) * 4, sy = -14 - k * 22;
    R(sx - 1, sy - 3, 2, 6, tier === 'or' ? 0xffd9a0 : 0xe9d5ff, a); R(sx - 3, sy - 1, 6, 2, tier === 'or' ? 0xffd9a0 : 0xe9d5ff, a);
  }
}
