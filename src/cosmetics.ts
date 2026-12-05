import Phaser from 'phaser';
import { bz } from './ui';
import { PX } from './config';
import { save, persist } from './save';
import { mosqBase, MOSQ_UP, MOSQ_DOWN, BLOOD, type Pal } from './pixel/sprites';
import { give, type BId, today } from './boosters';
import { starsTotal } from './data/campaign';

/* ======================================================================
 * Cosmétiques : aucun avantage de jeu, uniquement du style.
 *   skin  : modèle de moustique      trail : traînée de vol
 *   crack : effet quand un dormeur craque      win : célébration de victoire
 * Raretés à la Supercell ; les objets « pass » ne s'obtiennent que par le Bzz Pass.
 * ==================================================================== */
export type Kind = 'skin' | 'trail' | 'crack' | 'win' | 'chest';
export type Rarity = 'base' | 'commun' | 'rare' | 'epique' | 'legendaire' | 'pass';
export interface Item { id: string; kind: Kind; name: string; desc: string; rarity: Rarity; price: number; quest?: Quest }
/** Défi : l'objet ne s'achète pas, il se mérite. */
export interface Quest { label: string; max: number; cur: () => number }

export const RARITY: Record<Rarity, { label: string; color: number; css: string }> = {
  base: { label: 'De base', color: 0x6b6596, css: '#9a94c8' },
  commun: { label: 'Commun', color: 0x8fb3c9, css: '#bfe3f9' },
  rare: { label: 'Rare', color: 0xffa94d, css: '#ffc078' },
  epique: { label: 'Épique', color: 0xb36bff, css: '#d0a6ff' },
  legendaire: { label: 'Légendaire', color: 0x7dffa8, css: '#9dffbf' },
  pass: { label: 'Bzz Pass', color: 0xff5d73, css: '#ff8a9a' },
};

const it = (kind: Kind, id: string, name: string, rarity: Rarity, price: number, desc: string): Item => ({ id, kind, name, rarity, price, desc });
export const ITEMS: Item[] = [
  it('skin', 'classique', 'Classique', 'base', 0, 'Le moustique de toujours.'),
  it('skin', 'tigre', 'Moustique tigre', 'commun', 120, 'Rayé noir et blanc, comme les vrais.'),
  it('skin', 'fluo', 'Fluo', 'commun', 120, 'Visible même dans le noir. Enfin presque.'),
  it('skin', 'pirate', 'Pirate', 'rare', 320, 'Bandana et cache-œil. À l’abordage !'),
  it('skin', 'pyjama', 'Pyjama', 'rare', 320, 'Bonnet de nuit et rayures : prêt à dormir… pas.'),
  it('skin', 'robot', 'Robo-moustique', 'epique', 800, 'Carlingue en métal, œil laser, bourdonnement électronique.'),
  it('skin', 'vampire', 'Vampire', 'epique', 800, 'Cape rouge et teint blafard. Il a soif.'),
  it('skin', 'dore', 'Moustique d’or', 'legendaire', 2000, 'Il scintille et sème des pièces à chaque piqûre.'),
  it('skin', 'dragon', 'Moustique-Dragon', 'legendaire', 0, 'Crache des étincelles à chaque piqûre. Bourdonnement grave.'),
  it('skin', 'abeille', 'Abeille', 'commun', 120, 'Rayée jaune et noir. Bzz, mais en plus sympa.'),
  it('skin', 'coccinelle', 'Coccinelle', 'commun', 120, 'Rouge à pois noirs. Personne ne s’en méfie.'),
  it('skin', 'zombie', 'Zombie', 'rare', 320, 'Vert, rafistolé, toujours affamé.'),
  it('skin', 'ninja', 'Ninja', 'rare', 320, 'Tout en noir, bandeau rouge. On ne l’entend pas venir.'),
  it('skin', 'squelette', 'Squelette', 'rare', 320, 'Il ne lui reste que les os. Et la soif.'),
  it('skin', 'glace', 'Moustique de glace', 'epique', 800, 'Cristallin et glacé. Laisse une brume froide.'),
  it('skin', 'cosmos', 'Cosmique', 'epique', 800, 'Un bout de galaxie avec des ailes.'),
  it('skin', 'licorne', 'Licorne', 'legendaire', 2000, 'Trompe dorée, crinière arc-en-ciel. Paillettes à chaque piqûre.'),
  it('skin', 'noel', 'Père Moustique', 'pass', 0, 'Bonnet rouge, barbe blanche. Bzz Pass saison 1.'),
  it('skin', 'renne', 'Moustique-Renne', 'pass', 0, 'Bois de renne et nez rouge lumineux. Dernier palier du Bzz Pass.'),

  it('trail', 'aucune', 'Aucune', 'base', 0, 'Vol discret.'),
  it('trail', 'paillettes', 'Paillettes', 'commun', 150, 'Une pluie de paillettes derrière toi.'),
  it('trail', 'notes', 'Notes de musique', 'rare', 280, 'Ton bourdonnement devient une mélodie.'),
  it('trail', 'flammes', 'Flammes', 'epique', 600, 'Tu voles si vite que l’air prend feu.'),
  it('trail', 'arcenciel', 'Arc-en-ciel', 'legendaire', 0, 'Un ruban arc-en-ciel qui ondule derrière toi.'),
  it('trail', 'bulles', 'Bulles', 'commun', 150, 'Des bulles de savon qui flottent derrière toi.'),
  it('trail', 'fumee', 'Fumée', 'commun', 150, 'Un petit nuage gris, comme une vieille mobylette.'),
  it('trail', 'coeurs', 'Cœurs', 'rare', 280, 'Tu les aimes, tes dormeurs.'),
  it('trail', 'etoiles', 'Étoiles filantes', 'rare', 280, 'Des étoiles jaunes dans ton sillage.'),
  it('trail', 'eclairs', 'Électrique', 'epique', 600, 'Ça grésille et ça crépite à chaque virage.'),
  it('trail', 'galaxie', 'Galaxie', 'legendaire', 2000, 'Un ruban de nuit étoilée derrière toi.'),
  it('trail', 'flocons', 'Flocons', 'pass', 0, 'Il neige dans la chambre. Bzz Pass saison 1.'),

  it('crack', 'classique', 'Classique', 'base', 0, 'Le bon vieux craquage.'),
  it('crack', 'confettis', 'Confettis', 'commun', 180, 'Chaque craquage, c’est la fête.'),
  it('crack', 'eclair', 'Éclair', 'rare', 350, 'Un éclair frappe la victime.'),
  it('crack', 'ko', 'K.O. !', 'epique', 700, 'Comme dans un jeu de combat.'),
  it('crack', 'artifice', 'Feu d’artifice', 'legendaire', 0, 'Le grand final à chaque craquage.'),
  it('crack', 'cadeaux', 'Pluie de cadeaux', 'pass', 0, 'Ho ho ho ! Bzz Pass saison 1.'),

  it('win', 'classique', 'Petit vol', 'base', 0, 'Un tour d’honneur tranquille.'),
  it('win', 'danse', 'Danse', 'commun', 150, 'Il se déhanche sur l’écran de victoire.'),
  it('win', 'rot', 'Le rot', 'commun', 150, 'Repas terminé : BURP !'),
  it('win', 'ventre', 'Ventre plein', 'rare', 300, 'Il se tapote le ventre, gavé de sang.'),
  it('win', 'looping', 'Looping', 'legendaire', 0, 'Triple looping de champion.'),
  it('win', 'dab', 'Dab', 'commun', 150, 'La pose qui tue. DAB !'),
  it('win', 'toupie', 'Toupie', 'commun', 150, 'Il tourne sur lui-même jusqu’au tournis.'),
  it('win', 'moonwalk', 'Moonwalk', 'rare', 300, 'Il recule en glissant. Hee-hee !'),
  it('win', 'feux', 'Feu d’artifice', 'rare', 300, 'Trois fusées pour fêter ça.'),
  it('win', 'couronne', 'Couronnement', 'epique', 700, 'Une couronne lui tombe pile sur la tête.'),
  it('win', 'trophee', 'Trophée', 'epique', 700, 'Il soulève la coupe sous les confettis.'),
  it('win', 'boule', 'Boule de neige', 'pass', 0, 'Il lance une boule de neige. Bzz Pass saison 1.'),

  it('chest', 'classique', 'Coffre en bois', 'base', 0, 'Le coffre au trésor de base.'),
  it('chest', 'tirelire', 'Tirelire', 'commun', 150, 'Un cochon rose qui crache des pièces.'),
  it('chest', 'pizza', 'Boîte à pizza', 'commun', 150, 'Le trésor est encore chaud.'),
  it('chest', 'pirate', 'Coffre pirate', 'rare', 350, 'Tête de mort et bois sombre. Arrr !'),
  it('chest', 'cristal', 'Coffre de cristal', 'epique', 750, 'Transparent et scintillant.'),
  it('chest', 'frigo', 'Mini-frigo', 'commun', 150, 'Le butin est servi bien frais.'),
  it('chest', 'ruche', 'Ruche', 'rare', 350, 'Du miel… et des bonus.'),
  it('chest', 'ecrin', 'Écrin à bijoux', 'rare', 350, 'Velours rouge et fermoir doré.'),
  it('chest', 'coffrefort', 'Coffre-fort', 'epique', 750, 'Blindé, avec sa roue à code.'),
  it('chest', 'oeuf', 'Œuf de dragon', 'legendaire', 2000, 'Il éclot pour révéler ton butin.'),
  it('chest', 'cadeau', 'Paquet cadeau', 'pass', 0, 'Ruban doré et gros nœud. Bzz Pass saison 1.'),
];
/** Grille de prix (Bzz) par rareté : les moustiques coûtent un peu plus cher que le reste. */
const PRICE: Record<Rarity, [number, number]> = { base: [0, 0], commun: [2500, 2000], rare: [5500, 4500], epique: [12000, 10000], legendaire: [30000, 30000], pass: [0, 0] };
for (const i of ITEMS) if (i.price > 0) i.price = PRICE[i.rarity][i.kind === 'skin' ? 0 : 1];
// Défis : un objet légendaire par catégorie ne s'achète pas.
const allStars = () => starsTotal(save.stars);
const perfect = () => Object.entries(save.stars).filter(([id, n]) => id !== 'epi' && n >= 3).length;
const quest = (kind: Kind, id: string, q: Quest) => { ITEMS.find(i => i.kind === kind && i.id === id)!.quest = q; };
quest('skin', 'dragon', { label: '3 étoiles sur 40 missions', max: 40, cur: perfect });
quest('trail', 'arcenciel', { label: 'Gagner 100 parties de Bzzrawl!', max: 100, cur: () => save.stats?.brawlWins || 0 });
quest('crack', 'artifice', { label: 'Faire craquer 500 dormeurs', max: 500, cur: () => save.stats?.cracks || 0 });
quest('win', 'looping', { label: 'Gagner 100 parties', max: 100, cur: () => save.stats?.wins || 0 });
/** Étoiles de campagne requises pour acheter chaque rareté. */
export const NEED: Record<Rarity, number> = { base: 0, commun: 0, rare: 20, epique: 60, legendaire: 100, pass: 0 };
export const starsHave = allStars;
/** Raison pour laquelle on ne peut pas (encore) acheter l'objet, sinon null. */
export function locked(i: Item): string | null {
  if (i.quest) return `Défi : ${i.quest.label}`;
  if (allStars() < NEED[i.rarity]) return `${NEED[i.rarity]} ★ requises (tu en as ${allStars()})`;
  return null;
}
/** Défis réussis depuis la dernière vérification : l'objet est donné et équipé. */
export function checkQuests(): Item[] {
  const got: Item[] = [];
  for (const i of ITEMS) if (i.quest && !owned(i) && i.quest.cur() >= i.quest.max) { grant(i); got.push(i); }
  return got;
}
/** Statistiques cumulées, pour les défis. */
export function addStats(won: boolean, cracks: number, brawl = false) {
  const st = save.stats || { wins: 0, cracks: 0, chests: 0 };
  st.cracks += cracks; if (won) st.wins++; if (won && brawl) st.brawlWins = (st.brawlWins || 0) + 1; save.stats = st; persist();
}
export const item = (id: string, kind?: Kind) => ITEMS.find(i => i.id === id && (!kind || i.kind === kind))!;
export const key = (i: Item) => `${i.kind}:${i.id}`;
export const owned = (i: Item) => i.rarity === 'base' || !!save.owned?.[key(i)];
export const equipped = (kind: Kind) => (save.equip?.[kind]) || (kind === 'trail' ? 'aucune' : 'classique');
export function equip(i: Item) { if (!owned(i)) return false; save.equip = { ...(save.equip || {}), [i.kind]: i.id }; persist(); return true; }
export function grant(i: Item) { save.owned = { ...(save.owned || {}), [key(i)]: true }; persist(); }
export function buy(i: Item, price = i.price) {
  if (owned(i) || i.rarity === 'pass' || locked(i) || save.gems < price) return false;
  save.gems -= price; grant(i); equip(i); return true;
}

/* ---------- Skins : palette + quelques pixels d'accessoires ---------- */
interface Skin { pal: Pal; add?: [number, number, string][]; buzz?: number }
const SKINS: Record<string, Skin> = {
  classique: { pal: {} },
  tigre: { pal: { b: '#f2f2f2', B: '#1b1b1b', h: '#1b1b1b', l: '#1b1b1b', k: '#1b1b1b' }, add: [[3, 4, 'k'], [5, 4, 'k'], [3, 6, 'k'], [5, 6, 'k'], [6, 5, 'k']] },
  fluo: { pal: { b: '#39ff6a', B: '#16a83a', h: '#0e7a2a', w: '#ffd1f2', W: '#ff7ad9', l: '#0e7a2a' } },
  pirate: { pal: { r: '#d63031', k: '#111111' }, add: [[8, 4, 'r'], [9, 4, 'r'], [7, 3, 'r'], [6, 3, 'r'], [9, 5, 'k'], [10, 5, 'k']] },
  pyjama: { pal: { b: '#9fd3ff', B: '#3d6ea8', c: '#3d6ea8', o: '#ffffff' }, add: [[8, 3, 'c'], [9, 3, 'c'], [9, 2, 'c'], [10, 2, 'c'], [11, 1, 'o'], [3, 4, 'B'], [3, 6, 'B']] },
  robot: { pal: { b: '#9aa3b0', B: '#5d6573', h: '#c8d0dc', E: '#4fc3f7', w: '#bfe7ff', W: '#4fa8e0', l: '#5d6573', p: '#c8d0dc', y: '#ffd166' }, add: [[6, 4, 'y'], [6, 6, 'y'], [9, 3, 'h']], buzz: 1.3 },
  vampire: { pal: { b: '#2a1a2e', B: '#140b17', h: '#e8e0f0', E: '#ff1744', w: '#b3202e', W: '#3a0a14', l: '#140b17' } },
  dore: { pal: { b: '#ffd166', B: '#c9a227', h: '#ffe9a8', w: '#fff6c8', W: '#ffd166', l: '#c9a227', p: '#c9a227', E: '#ff5d73' }, buzz: 1.12 },
  dragon: { pal: { b: '#4caf50', B: '#2e7d32', h: '#66bb6a', E: '#ffeb3b', w: '#ff8a50', W: '#d84315', l: '#2e7d32', p: '#ff7043', s: '#d84315' }, add: [[5, 3, 's'], [7, 3, 's'], [0, 5, 's']], buzz: 0.78 },
  abeille: { pal: { b: '#ffd23f', B: '#1b1b1b', h: '#1b1b1b', l: '#1b1b1b', w: '#f4fbff', W: '#c9e3f5' }, add: [[1, 5, 'B'], [3, 4, 'B'], [3, 5, 'B'], [3, 6, 'B']] },
  coccinelle: { pal: { b: '#e53935', B: '#b71c1c', h: '#1b1b1b', l: '#1b1b1b', k: '#1b1b1b' }, add: [[2, 4, 'k'], [4, 6, 'k'], [6, 4, 'k'], [6, 6, 'k'], [1, 5, 'k']] },
  zombie: { pal: { b: '#7cb342', B: '#4e7a2a', h: '#9ccc65', E: '#ffeb3b', w: '#c5d6b0', W: '#8a9a76', l: '#4e7a2a', o: '#e8e2d6' }, add: [[6, 4, 'o'], [6, 6, 'o'], [5, 5, 'o']], buzz: 0.9 },
  ninja: { pal: { b: '#262636', B: '#0d0d16', h: '#262636', E: '#ffffff', l: '#0d0d16', r: '#e53935', w: '#b9c2d6', W: '#5d6b85' }, add: [[8, 4, 'r'], [9, 4, 'r'], [7, 3, 'r'], [6, 2, 'r'], [5, 2, 'r']] },
  squelette: { pal: { b: '#2a2a2a', B: '#141414', h: '#ecebe4', E: '#141414', l: '#ecebe4', o: '#ecebe4', w: '#ffffff', W: '#bdbdbd', p: '#ecebe4' }, add: [[3, 4, 'o'], [5, 4, 'o'], [3, 6, 'o'], [5, 6, 'o'], [7, 5, 'o']] },
  glace: { pal: { b: '#b3e5fc', B: '#4fc3f7', h: '#e1f5fe', E: '#0277bd', w: '#ffffff', W: '#81d4fa', l: '#4fc3f7', p: '#81d4fa' }, add: [[4, 4, 'w'], [6, 6, 'w']], buzz: 1.15 },
  cosmos: { pal: { b: '#2a1650', B: '#120a2e', h: '#3d2470', E: '#ff9ad5', w: '#e9d5ff', W: '#7c4dff', l: '#120a2e', s: '#ffffff', y: '#ffe066' }, add: [[1, 5, 's'], [4, 4, 's'], [6, 6, 'y'], [3, 6, 's']], buzz: 0.92 },
  licorne: { pal: { b: '#ffffff', B: '#f3d1ff', h: '#ffffff', E: '#7c4dff', w: '#ffd1f2', W: '#9be7ff', l: '#d0a6ff', p: '#ffd166', m: '#ff5d73', n: '#ffe066', o: '#4fc3f7' }, add: [[6, 3, 'o'], [7, 3, 'n'], [8, 3, 'm'], [5, 3, 'o']], buzz: 1.2 },
  noel: { pal: { b: '#d63031', B: '#8a1c2c', c: '#d63031', o: '#ffffff' }, add: [[8, 3, 'o'], [9, 3, 'o'], [9, 2, 'c'], [10, 2, 'c'], [10, 1, 'c'], [11, 0, 'o'], [10, 6, 'o'], [11, 6, 'o']] },
  renne: { pal: { b: '#8a5a2b', B: '#5b3a29', h: '#a0703a', E: '#ff1744', a: '#d9b26a' }, add: [[8, 3, 'a'], [8, 2, 'a'], [7, 1, 'a'], [9, 1, 'a'], [9, 3, 'a'], [10, 2, 'a'], [11, 1, 'a']], buzz: 1.05 },
};
export const buzzMul = () => SKINS[equipped('skin')]?.buzz ?? 1;
/** Clé de texture du moustique : battement d'ailes (a/b), sang (0-2), skin. */
export const mosKey = (up: 'a' | 'b', bl: number, skin = equipped('skin')) => skin === 'classique' || !SKINS[skin] ? `mosq_${up}${bl}` : `mosq_${skin}_${up}${bl}`;

export function makeSkinTextures(scene: Phaser.Scene) {
  for (const [id, sk] of Object.entries(SKINS)) {
    if (id === 'classique') continue;
    for (const [up, rows0] of [['a', MOSQ_UP], ['b', MOSQ_DOWN]] as const) BLOOD.forEach((r, bl) => {
      const k = `mosq_${id}_${up}${bl}`; if (scene.textures.exists(k)) return;
      const pal: Pal = { ...mosqBase, R: r, ...sk.pal };
      const rows = rows0.map(s => s.split(''));
      for (const [x, y, c] of sk.add || []) rows[y][x] = c;
      const tex = scene.textures.createCanvas(k, 15 * PX, 11 * PX)!, ctx = tex.getContext();
      rows.forEach((row, y) => row.forEach((ch, x) => { const c = pal[ch]; if (!c) return; ctx.fillStyle = c; ctx.fillRect(x * PX, y * PX, PX, PX); }));
      tex.refresh();
    });
  }
}

/* ======================================================================
 * Bzz Pass · saison 1 (Noël) : 30 paliers, piste gratuite + piste premium.
 * ==================================================================== */
export const SEASON = { id: 1, name: 'Saison 1 · Noël', ends: new Date(2027, 0, 5).getTime(), price: '4,99 €' };
export const XP_PER_TIER = 100;
export type Reward = { gems: number } | { boost: BId; n: number } | { item: string; kind: Kind };
const g = (gems: number): Reward => ({ gems }), b = (boost: BId, n = 1): Reward => ({ boost, n }), c = (kind: Kind, item: string): Reward => ({ kind, item });
/** [gratuit, premium] pour chaque palier (1 → 30). */
export const TIERS: [Reward | null, Reward][] = [
  [g(150), g(300)], [null, b('trompe', 2)], [b('berceuse'), g(300)], [null, b('panne', 2)], [g(250), c('trail', 'flocons')],
  [null, g(500)], [b('vie'), b('turbo', 2)], [null, g(500)], [g(250), b('panse', 2)], [b('trompe'), c('crack', 'cadeaux')],
  [null, g(600)], [g(250), b('berceuse', 2)], [null, g(600)], [b('panne'), b('vie', 2)], [g(400), c('skin', 'noel')],
  [null, g(800)], [b('turbo'), b('trompe', 3)], [null, g(800)], [g(400), b('panne', 3)], [b('berceuse'), c('win', 'boule')],
  [null, g(1000)], [g(500), b('vie', 3)], [null, g(1000)], [b('panse'), b('berceuse', 3)], [g(500), c('chest', 'cadeau')],
  [null, b('turbo', 3)], [b('vie'), g(1500)], [null, b('panse', 3)], [g(750), g(2000)], [g(1000), c('skin', 'renne')],
];
export const passState = () => {
  const p = save.pass && save.pass.season === SEASON.id ? save.pass : { season: SEASON.id, xp: 0, premium: false, got: {} as Record<string, boolean> };
  if (save.pass !== p) { save.pass = p; }
  return p;
};
export const passTier = () => Math.min(TIERS.length, Math.floor(passState().xp / XP_PER_TIER));
/** XP gagnée en fin de partie : victoire + étoiles, un peu même en cas d'échec. */
export function addXP(won: boolean, stars: number, score = 0, freeMode = false) {
  const p = passState(), before = passTier();
  const xp = freeMode ? Math.min(30, 8 + Math.floor(score / 1500)) : won ? 20 + 10 * stars : 6;
  return gain(p, before, xp);
}
/** Bzzrawl! : barème fixe, pour que le mode en ligne fasse avancer le pass autant que la campagne. */
export function addBrawlXP(won: boolean) { const p = passState(); return gain(p, passTier(), won ? 35 : 15); }
function gain(p: ReturnType<typeof passState>, before: number, xp: number) {
  p.xp += xp; persist();
  return { xp, up: passTier() > before };
}
export const rewardLabel = (r: Reward) => 'gems' in r ? `${bz(r.gems)} Bzz` : 'boost' in r ? `${r.n}×` : item(r.item, r.kind).name;
export function claimable(i: number, prem: boolean) {
  const p = passState(), r = TIERS[i][prem ? 1 : 0];
  return !!r && i < passTier() && (!prem || p.premium) && !p.got[`${i}${prem ? 'p' : 'f'}`];
}
export function claim(i: number, prem: boolean) {
  if (!claimable(i, prem)) return null;
  const p = passState(), r = TIERS[i][prem ? 1 : 0]!;
  p.got[`${i}${prem ? 'p' : 'f'}`] = true;
  if ('gems' in r) save.gems += r.gems;
  else if ('boost' in r) give(r.boost, r.n);
  else { const itm = item(r.item, r.kind); grant(itm); equip(itm); }
  persist(); return r;
}
export function buyPremium() { const p = passState(); p.premium = true; persist(); }

/* ======================================================================
 * Boutique tournante : 3 offres par jour, et un lot le week-end.
 * ==================================================================== */
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export interface Offer { items: Item[]; price: number; full: number; tag: string }
export function dailyOffers(): { offers: Offer[]; weekend: Offer | null } {
  const r = rng(today() * 7919 + 13), pool = ITEMS.filter(i => i.price > 0 && i.rarity !== 'pass' && !i.quest && NEED[i.rarity] <= allStars());
  const picks: Item[] = [], wanted: Kind[] = ['skin', 'trail', (['crack', 'win', 'chest'] as Kind[])[Math.floor(r() * 3)]];
  for (const k of wanted) { const c = pool.filter(i => i.kind === k && !picks.includes(i)); if (c.length) picks.push(c[Math.floor(r() * c.length)]); }
  const disc = [0.8, 0.85, 0.85];
  const offers = picks.map((i, n) => ({ items: [i], full: i.price, price: Math.round(i.price * disc[n] / 50) * 50, tag: n === 0 ? '−20 %' : '−15 %' }));
  const dow = new Date().getDay();
  let weekend: Offer | null = null;
  if (dow === 0 || dow === 6) {
    const sk = pool.filter(i => i.kind === 'skin' && i.rarity !== 'commun'), tr = pool.filter(i => i.kind === 'trail');
    if (sk.length && tr.length) {
      const a = sk[Math.floor(r() * sk.length)], bb = tr[Math.floor(r() * tr.length)], full = a.price + bb.price;
      weekend = { items: [a, bb], full, price: Math.round(full * 0.7 / 50) * 50, tag: 'WEEK-END · −30 %' };
    }
  }
  return { offers, weekend };
}
export function buyOffer(o: Offer) {
  const missing = o.items.filter(i => !owned(i));
  if (!missing.length || save.gems < o.price) return false;
  save.gems -= o.price; for (const i of missing) { grant(i); equip(i); } persist(); return true;
}
/** Temps avant le changement d'offres (minuit local). */
export const msToMidnight = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - d.getTime(); };
