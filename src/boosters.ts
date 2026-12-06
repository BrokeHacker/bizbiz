import Phaser from 'phaser';
import { Painter } from './pixel/painter';
import { save, persist } from './save';
import { UNLOCK_ALL } from './data/campaign';

/* ======================================================================
 * Bonus et économie (modèle Candy Crush) :
 *  - bonus de DÉPART choisis au briefing (consommés au lancement) ;
 *  - bonus EN PARTIE déclenchés d'un tap (barre en bas à gauche) ;
 *  - SECONDE CHANCE payante quand la mission échoue (prix croissant) ;
 *  - monnaie premium : les Bzz (packs payants, étoiles, roue du jour).
 * Chaque bonus se débloque au fil de la campagne, avec 3 exemplaires offerts.
 * ==================================================================== */

export type BId = 'berceuse' | 'vie' | 'trompe' | 'panne' | 'turbo' | 'panse';
export interface Booster { id: BId; name: string; short: string; desc: string; kind: 'pre' | 'live'; price: number; need: number; key?: string }

export const BOOSTERS: Booster[] = [
  { id: 'berceuse', name: 'Berceuse', short: 'Tout le monde se rendort', desc: 'Une petite musique douce : tous les dormeurs se rendorment, les réveillés aussi. Les jauges d’alerte retombent à zéro.', kind: 'live', price: 1200, need: 3, key: '1' },
  { id: 'vie', name: 'Vie bonus', short: '4 vies au lieu de 3', desc: 'Tu démarres la mission avec une 4e vie.', kind: 'pre', price: 800, need: 5 },
  { id: 'trompe', name: 'Trompe turbo', short: 'Piqûres éclair, points ×2', desc: 'Pendant 10 s, chaque piqûre est instantanée et rapporte deux fois plus de points.', kind: 'live', price: 1200, need: 8, key: '2' },
  { id: 'panne', name: 'Coupure de courant', short: 'Plus aucune lumière 10 s', desc: 'Pendant 10 s, plus aucune lumière : impossible d’être repéré par une lampe, une torche, un garde ou un flash.', kind: 'live', price: 1200, need: 11, key: '3' },
  { id: 'turbo', name: 'Ailes turbo', short: '+30 % de vitesse', desc: 'Tu voles 30 % plus vite pendant toute la mission. Idéal pour esquiver les claques.', kind: 'pre', price: 800, need: 14 },
  { id: 'panse', name: 'Panse pleine', short: 'Ventre se vide 2× moins vite', desc: 'Tu commences le ventre plein, et il se vide deux fois moins vite.', kind: 'pre', price: 800, need: 18 },
];
export const B = Object.fromEntries(BOOSTERS.map(b => [b.id, b])) as Record<BId, Booster>;
export const LIVE = BOOSTERS.filter(b => b.kind === 'live');
export const PRE = BOOSTERS.filter(b => b.kind === 'pre');

/** Prix de la seconde chance selon le nombre déjà achetées dans la même partie. */
export const CONTINUE_PRICE = [900, 1500, 2500];
/** Bzz gagnés par nouvelle étoile. */
export const GEMS_PER_STAR = 150;
/** Bzzrawl! : Bzz par victoire, dans la limite de BRAWL_CAP victoires récompensées par jour (comme l'or des combats dans Clash Royale). */
export const BRAWL_WIN = 250, BRAWL_CAP = 8;

/** Packs payants. Les prix sont indicatifs : le paiement réel passera par l’App Store / Google Play. */
export interface Pack { id: string; name: string; gems: number; bonus?: number; price: string; tag?: string; items?: Partial<Record<BId, number>>; once?: boolean }
const each = (n: number) => Object.fromEntries(BOOSTERS.map(b => [b.id, n])) as Record<BId, number>;
/**
 * Échelle : ~1 000 Bzz par euro sur le petit pack, jusqu'à ~1 300 sur le gros (écart limité, façon Clash Royale :
 * on récompense le panier, sans rendre les petits packs ridicules). Le pack Débutant est volontairement « trop beau ».
 */
export const PACKS: Pack[] = [
  { id: 'starter', name: 'Pack Débutant', gems: 5000, price: '1,99 €', items: each(2), once: true },
  { id: 'g12', name: 'Une poignée', gems: 1000, price: '0,99 €' },
  { id: 'g70', name: 'Un essaim', gems: 5000, bonus: 500, price: '4,99 €', tag: 'POPULAIRE' },
  { id: 'g160', name: 'Une nuée', gems: 10000, bonus: 2000, price: '9,99 €' },
  { id: 'g500', name: 'Le grand essaim', gems: 20000, bonus: 5000, price: '19,99 €', items: each(3) },
  { id: 'g5000', name: 'La reine des moustiques', gems: 50000, bonus: 15000, price: '49,99 €', items: each(10) },
];

export const doneCount = () => Object.keys(save.done).length;
export const isUnlocked = (id: BId) => !!save.gift[id];
export const count = (id: BId) => save.inv[id] || 0;

/** Débloque les bonus atteints (3 offerts chacun). Renvoie les nouveaux, pour les présenter. */
export function unlockNew(): Booster[] {
  const out: Booster[] = [];
  for (const b of BOOSTERS) if (!save.gift[b.id] && doneCount() >= b.need) { save.gift[b.id] = true; save.inv[b.id] = (save.inv[b.id] || 0) + 3; out.push(b); }
  if (out.length) persist();
  return out;
}

export function spend(gems: number) { if (save.gems < gems) return false; save.gems -= gems; persist(); return true; }
export function use(id: BId) { if (count(id) <= 0) return false; save.inv[id]--; persist(); return true; }
export function give(id: BId, n = 1) { save.inv[id] = count(id) + n; persist(); }
export function buyBooster(id: BId, n: number) { const cost = B[id].price * (n === 3 ? 2.5 : 1); if (!spend(Math.round(cost))) return false; give(id, n); return true; }
export const bundlePrice = (id: BId, n: number) => Math.round(B[id].price * (n === 3 ? 2.5 : 1));

/**
 * Achat d'un pack. Ici, version de démonstration : l’achat est simulé.
 * Dans l’app, cette fonction appellera le module de paiement du store (ex. RevenueCat)
 * et ne créditera qu’après confirmation du reçu.
 */
export async function purchase(pack: Pack): Promise<boolean> {
  if (pack.once && save.bought[pack.id]) return false;
  save.gems += pack.gems + (pack.bonus || 0);
  for (const [id, n] of Object.entries(pack.items || {})) save.inv[id as BId] = (save.inv[id as BId] || 0) + (n as number);
  save.bought[pack.id] = (save.bought[pack.id] || 0) + 1;
  persist();
  return true;
}

/* ---------- Roue du jour ---------- */
/** Roue du jour : 8 cases de même taille, tirées selon leur poids (w, sur 100). Le jackpot (5 000 Bzz) est rare mais spectaculaire. */
export const WHEEL: { label: string; gems?: number; id?: BId; n?: number; c: number; w: number }[] = [
  { label: '300', gems: 300, c: 0xd0142f, w: 22 }, { label: 'Berceuse', id: 'berceuse', n: 1, c: 0x5b4bb7, w: 12 },
  { label: '600', gems: 600, c: 0xff5d73, w: 14 }, { label: 'Trompe', id: 'trompe', n: 1, c: 0xd46a2f, w: 12 },
  { label: '200', gems: 200, c: 0xd0142f, w: 20 }, { label: 'Panne', id: 'panne', n: 1, c: 0x2f5a7a, w: 12 },
  { label: '5000', gems: 5000, c: 0xffd166, w: 2 }, { label: 'Vie', id: 'vie', n: 1, c: 0x2f8a4a, w: 6 },
];
/** Tire une case de la roue selon les poids. */
export function pickWheel() {
  let r = Math.random() * WHEEL.reduce((a, s) => a + s.w, 0);
  for (let i = 0; i < WHEEL.length; i++) { r -= WHEEL[i].w; if (r < 0) return i; }
  return 0;
}
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
/** Tant que UNLOCK_ALL est actif (tests), la roue est tournable à volonté. */
export const wheelReady = () => UNLOCK_ALL || save.wheel !== today();

/* ---------- Icônes ---------- */
export function makeBoosterTextures(scene: Phaser.Scene) {
  const mk = (key: string, s: number, draw: (p: Painter) => void) => {
    const g = scene.make.graphics({}, false); draw(new Painter(g)); g.generateTexture(key, s, s); g.destroy();
  };
  const O = 0x1a1530;
  // Pièce « Bzz » : pièce d'or frappée d'un petit moustique
  mk('globule', 30, p => {
    p.circle(15, 15, 14, O); p.circle(15, 15, 12, 0xc99a2e); p.circle(15, 14, 11, 0xffd166); p.ring(15, 14, 9, 2, 0xe0a93a);
    p.ellipse(15, 15, 4, 3, 0x8a5a1a); p.circle(11, 15, 2, 0x8a5a1a); p.line(9, 15, 5, 17, 2, 0x8a5a1a);
    p.ellipse(16, 10, 4, 2, 0xfff2b0); p.ellipse(18, 11, 3, 2, 0xfff2b0);
    p.rect(9, 7, 3, 3, 0xffffff, 0.8);
  });
  mk('b_berceuse', 48, p => {
    p.circle(22, 26, 17, O); p.circle(22, 26, 15, 0xffd166); p.circle(29, 21, 13, O); p.circle(30, 20, 12, 0x5b4bb7);
    p.rect(33, 6, 12, 3, 0xf4f1ff); p.rect(39, 9, 3, 3, 0xf4f1ff); p.rect(36, 12, 3, 3, 0xf4f1ff); p.rect(33, 15, 12, 3, 0xf4f1ff);
  });
  mk('b_vie', 48, p => {
    const heart = (c: number, k: number) => p.shape(4, 4, 44, 44, (x, y) => { const X = (x - 24) / (k * 18), Y = -(y - 26) / (k * 18); return (X * X + Y * Y - 0.6) ** 3 - X * X * Y ** 3 * 1.2 < 0; }, c);
    heart(O, 1.15); heart(0xff5d73, 1); p.rect(14, 16, 4, 4, 0xffb3c0);
    p.rect(30, 30, 16, 16, O); p.rect(33, 36, 10, 4, 0xffffff); p.rect(36, 33, 4, 10, 0xffffff);
  });
  // Cœur des vies (méta)
  mk('heart', 32, p => {
    const heart = (c: number, k: number) => p.shape(0, 0, 32, 32, (x, y) => { const X = (x - 16) / (k * 13), Y = -(y - 17) / (k * 13); return (X * X + Y * Y - 0.6) ** 3 - X * X * Y ** 3 * 1.2 < 0; }, c);
    heart(O, 1.15); heart(0xff5d73, 1); p.rect(8, 9, 4, 4, 0xffb3c0);
  });
  mk('b_trompe', 48, p => { p.circle(24, 24, 20, O); p.circle(24, 24, 18, 0xd46a2f); p.shape(8, 6, 40, 42, (x, y) => (y < 25 && x > 24 - (25 - y) * 0.1 - 2 && x < 31 - y * 0.25 + 2 && x > 26 - y * 0.25 - 4) || (y >= 22 && y < 26 && x > 16 && x < 33) || (y >= 25 && x > 17 + (y - 25) * 0.25 && x < 24 + (y - 25) * 0.25 - 1 && y < 42), 0xffd166); });
  mk('b_panne', 48, p => {
    p.circle(24, 20, 14, O); p.circle(24, 20, 12, 0xfff2b0); p.rect(18, 32, 12, 10, O); p.rect(20, 32, 8, 8, 0x9aa3b0);
    p.line(8, 8, 40, 40, 7, O); p.line(8, 8, 40, 40, 4, 0xff5d73);
  });
  mk('b_turbo', 48, p => {
    p.ellipse(28, 18, 17, 9, O, 1, -0.5); p.ellipse(28, 18, 15, 7, 0x9be7ff, 1, -0.5); p.ellipse(28, 30, 17, 9, O, 1, 0.5); p.ellipse(28, 30, 15, 7, 0x7fb8ff, 1, 0.5);
    for (const y of [12, 24, 36]) p.rect(2, y, 12, 3, 0xffffff);
  });
  mk('b_panse', 48, p => { p.circle(24, 26, 18, O); p.circle(24, 26, 16, 0xd0142f); p.shape(6, 2, 42, 14, (x, y) => Math.abs(x - 24) < (y - 2) * 0.7, O); p.shape(8, 4, 40, 14, (x, y) => Math.abs(x - 24) < (y - 4) * 0.6, 0xd0142f); p.circle(17, 20, 4, 0xff8a9a); p.rect(28, 30, 8, 3, 0x8a0a1f); });
}

/* ---------- Jetons de bonus : pastilles vives et identifiables (couleur + symbole) ---------- */
export const BCOL: Record<BId, [number, number, number]> = {
  berceuse: [0x7b5cff, 0x4a2fc4, 0xc9b8ff], // indigo : lune + Zzz
  vie: [0xff5fa2, 0xc42d6e, 0xffc2dc],      // rose : cœur +
  trompe: [0xff8a1f, 0xc4520a, 0xffd28f],   // orange : éclair
  panne: [0x2f3f9e, 0x18205e, 0x8f9ff0],    // nuit : ampoule barrée
  turbo: [0x1fc8ff, 0x0b7fc4, 0xaef0ff],    // cyan : ailes + vitesse
  panse: [0xe8283c, 0x93101f, 0xff9fab],    // rouge sang : goutte pleine
};
export function makeBoosterTokens(scene: Phaser.Scene) {
  const OUTC = 0x14112a;
  for (const b of BOOSTERS) for (const [key, S] of [['b_' + b.id, 48], ['bb_' + b.id, 128]] as const) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const g = scene.make.graphics({}, false), k = S / 100, c = BCOL[b.id];
    const C = (x: number, y: number, r: number, col: number, a = 1) => g.fillStyle(col, a).fillCircle(x * k, y * k, r * k);
    // Pastille : contour, tranche, face, reflet
    C(50, 52, 48, OUTC); C(50, 53, 44, c[1]); C(50, 50, 43, c[0]);
    g.fillStyle(0xffffff, 0.28).fillEllipse(42 * k, 26 * k, 56 * k, 26 * k);
    g.fillStyle(0x000000, 0.14).fillEllipse(52 * k, 80 * k, 64 * k, 18 * k);
    const P = (pts: number[], col: number, d: number) => {
      const p = []; for (let i = 0; i < pts.length; i += 2) p.push({ x: pts[i] * k, y: pts[i + 1] * k });
      if (d) g.lineStyle(d * 2 * k, OUTC).strokePoints(p, true, true);
      g.fillStyle(col).fillPoints(p, true);
    };
    if (b.id === 'berceuse') {
      C(42, 56, 29, OUTC); C(42, 56, 25, 0xffd166); C(57, 45, 25, c[0]);
      g.fillStyle(0xfff3b0).fillEllipse(28 * k, 52 * k, 7 * k, 16 * k);
      const Z = (x: number, y: number, s: number) => { P([x, y, x + s, y, x + s, y + s * 0.25, x + s * 0.35, y + s * 0.75, x + s, y + s * 0.75, x + s, y + s, x, y + s, x, y + s * 0.75, x + s * 0.65, y + s * 0.25, x, y + s * 0.25], 0xffffff, 2.5); };
      Z(62, 18, 20); Z(76, 40, 13);
    } else if (b.id === 'vie') {
      const heart = (col: number, d: number) => { C(37, 42, 16 + d, col); C(63, 42, 16 + d, col); P([22 - d, 50, 78 + d, 50, 50, 80 + d * 1.4], col, 0); };
      heart(OUTC, 4); heart(0xffffff, 0); g.fillStyle(0xffd0e4).fillEllipse(34 * k, 38 * k, 10 * k, 7 * k);
      C(72, 70, 15, OUTC); C(72, 70, 12, 0x5fd63b); g.fillStyle(0xffffff).fillRect(65 * k, 67.5 * k, 14 * k, 5 * k).fillRect(69.5 * k, 63 * k, 5 * k, 14 * k);
    } else if (b.id === 'trompe') {
      P([56, 10, 26, 54, 46, 54, 38, 90, 74, 42, 54, 42, 64, 10], 0xffe14d, 3.5);
      g.fillStyle(0xffffff, 0.7).fillPoints([{ x: 55 * k, y: 15 * k }, { x: 34 * k, y: 50 * k }, { x: 40 * k, y: 50 * k }], true);
    } else if (b.id === 'panne') {
      C(50, 42, 23, OUTC); C(50, 42, 19, 0xffe46b); g.fillStyle(0xffffff, 0.6).fillEllipse(43 * k, 35 * k, 9 * k, 12 * k);
      g.fillStyle(OUTC).fillRoundedRect(37 * k, 58 * k, 26 * k, 22 * k, 4 * k).fillStyle(0xb9c2d0).fillRoundedRect(40 * k, 60 * k, 20 * k, 17 * k, 3 * k);
      g.fillStyle(0x7d8799).fillRect(40 * k, 65 * k, 20 * k, 3 * k).fillRect(40 * k, 71 * k, 20 * k, 3 * k);
      g.lineStyle(14 * k, OUTC).lineBetween(20 * k, 20 * k, 80 * k, 80 * k).lineStyle(8 * k, 0xff3b55).lineBetween(20 * k, 20 * k, 80 * k, 80 * k);
    } else if (b.id === 'turbo') {
      for (const [y, w] of [[34, 22], [50, 28], [66, 18]]) g.fillStyle(OUTC).fillRoundedRect((14 - 3) * k, (y - 5) * k, (w + 6) * k, 10 * k, 5 * k).fillStyle(0xffffff).fillRoundedRect(14 * k, (y - 2) * k, w * k, 5 * k, 2.5 * k);
      const wing = (cy: number, rot: number, col: number) => { g.fillStyle(OUTC).fillEllipse(62 * k, cy * k, 44 * k, 26 * k); g.fillStyle(col).fillEllipse(62 * k, cy * k, 37 * k, 19 * k); void rot; };
      wing(38, -0.4, 0xffffff); wing(62, 0.4, 0xdff8ff);
      C(46, 50, 9, OUTC); C(46, 50, 6, 0x3a2a24);
    } else {
      P([50, 12, 74, 52, 26, 52], OUTC, 0); C(50, 60, 27, OUTC); P([50, 18, 70, 52, 30, 52], 0xffffff, 0); C(50, 60, 23, 0xffffff);
      C(50, 64, 17, c[0]); g.fillStyle(c[0]).fillRect(33 * k, 58 * k, 34 * k, 6 * k);
      g.fillStyle(0xffc2c8).fillEllipse(42 * k, 46 * k, 8 * k, 12 * k);
    }
    g.generateTexture(key, S, S); g.destroy();
  }
}
