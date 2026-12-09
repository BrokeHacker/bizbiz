import { addPool } from './champions';
import Phaser from 'phaser';
import { bz } from './ui';
import { PX } from './config';
import { save, persist } from './save';
import { CHAMP_ART } from './pixel/champArt';
import { mosqBase, mosqHD, MOSQ_UP_HD, MOSQ_DOWN_HD, BLOOD, paintRows, stripAntennae, type Pal } from './pixel/sprites';
import { skinRows, skinPal } from './pixel/skinArt';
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
  it('skin', 'classique', 'Patrick', 'base', 0, 'Évadé du labo. Il ne transmet que des maladies drôles.'),
  it('skin', 'tigre', 'Aedes', 'commun', 120, 'Rayé noir et blanc, comme les vrais.'),
  it('skin', 'fluo', 'Lumen', 'commun', 120, 'Visible même dans le noir. Enfin presque.'),
  it('skin', 'pirate', 'Morgan', 'rare', 320, 'Bandana et cache-œil. À l’abordage !'),
  it('skin', 'pyjama', 'Nox', 'rare', 320, 'Bonnet de nuit et rayures : prêt à dormir… pas.'),
  it('skin', 'robot', 'Volt', 'epique', 800, 'Carlingue en métal, œil laser, bourdonnement électronique.'),
  it('skin', 'vampire', 'Vlad', 'epique', 800, 'Cape rouge et teint blafard. Il a soif.'),
  it('skin', 'dore', 'Midas', 'legendaire', 2000, 'Il scintille et sème des pièces à chaque piqûre.'),
  it('skin', 'dragon', 'Draco', 'legendaire', 0, 'Crache des étincelles à chaque piqûre. Bourdonnement grave.'),
  it('skin', 'abeille', 'Apis', 'commun', 120, 'Rayée jaune et noir. Bzz, mais en plus sympa.'),
  it('skin', 'coccinelle', 'Ruby', 'commun', 120, 'Rouge à pois noirs. Personne ne s’en méfie.'),
  it('skin', 'zombie', 'Mortis', 'rare', 320, 'Vert, rafistolé, toujours affamé.'),
  it('skin', 'ninja', 'Kage', 'rare', 320, 'Tout en noir, bandeau rouge. On ne l’entend pas venir.'),
  it('skin', 'squelette', 'Calavera', 'rare', 320, 'Il ne lui reste que les os. Et la soif.'),
  it('skin', 'glace', 'Blizzard', 'epique', 800, 'Cristallin et glacé. Laisse une brume froide.'),
  it('skin', 'cosmos', 'Orion', 'epique', 800, 'Un bout de galaxie avec des ailes.'),
  it('skin', 'licorne', 'Iris', 'legendaire', 2000, 'Trompe dorée, crinière arc-en-ciel. Paillettes à chaque piqûre.'),
  it('skin', 'noel', 'Klaus', 'pass', 0, 'Bonnet rouge, barbe blanche. Bzz Pass saison 1.'),
  it('skin', 'renne', 'Blitz', 'pass', 0, 'Bois de renne et nez rouge lumineux. Dernier palier du Bzz Pass.'),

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
/** Champions redessinés en HD (Pixel Lab) : texture + largeur à l'écran (unités du monde). */
export const HD_CHAMPS: Record<string, { tex: string; w: number; top?: string; topW?: number; topN?: number }> = { classique: { tex: 'patrick', w: 54 }, ninja: { tex: 'hd_ninja', w: 62, top: 'hd_ninja_top', topW: 58, topN: 9 } };
/** Évolutions d'apparence : à partir du niveau `lvl` du champion, ses sprites HD changent (ex. Kage niveau 4). */
const EVO: Record<string, { lvl: number; name: string; grade: number; hd: { tex: string; w: number; top?: string; topW?: number; topN?: number } }[]> = {
  ninja: [{ lvl: 4, name: 'Kage Aguerri', grade: 1, hd: { tex: 'hd_ninja4', w: 62, top: 'hd_ninja4_top', topW: 62, topN: 1 } },
         { lvl: 7, name: 'Kage Légendaire', grade: 2, hd: { tex: 'hd_ninja7', w: 66, top: 'hd_ninja7_top', topW: 64, topN: 1 } }],
};
/** Palier d'évolution franchi en passant de `from` à `to` (ou null) : déclenche l'animation d'évolution. */
export const evoCrossed = (skin: string, from: number, to: number) => (EVO[skin] || []).find(e => from < e.lvl && to >= e.lvl) || null;
/** Sprites HD d'un champion selon son niveau (par défaut : son niveau actuel). */
export const hdOf = (skin: string, lvl: number = save.clvl?.[skin] || 1) => {
  let h = HD_CHAMPS[skin]; for (const e of EVO[skin] || []) if (lvl >= e.lvl) h = e.hd; return h;
};
/** Texture d'un moustique pour les écrans (menus, profil…) : version HD si le champion en a une, sinon le sprite classique. */
export const mosTex = (scene: Phaser.Scene, up: 'a' | 'b', bl: number, skin = equipped('skin')) => { const h = hdOf(skin); return h && scene.textures.exists(h.tex) ? h.tex : mosKey(up, bl, skin); };
export const equipped = (kind: Kind) => (save.equip?.[kind]) || (kind === 'trail' ? 'aucune' : 'classique');
export function equip(i: Item) { if (!owned(i)) return false; save.equip = { ...(save.equip || {}), [i.kind]: i.id }; persist(); return true; }
export function grant(i: Item) { save.owned = { ...(save.owned || {}), [key(i)]: true }; persist(); }
export function buy(i: Item, price = i.price) {
  if (owned(i) || i.rarity === 'pass' || locked(i) || save.gems < price) return false;
  save.gems -= price; grant(i); equip(i); return true;
}

/* ---------- Skins : dessins HD dans pixel/skinArt.ts ; ici le bourdonnement ---------- */
interface Skin { buzz?: number }
const SKINS: Record<string, Skin> = {
  classique: {}, tigre: {}, fluo: {}, pirate: {}, pyjama: {}, robot: { buzz: 1.3 }, vampire: {}, dore: { buzz: 1.12 },
  dragon: { buzz: 0.78 }, abeille: {}, coccinelle: {}, zombie: { buzz: 0.9 }, ninja: {}, squelette: {}, glace: { buzz: 1.15 },
  cosmos: { buzz: 0.92 }, licorne: { buzz: 1.2 }, noel: {}, renne: { buzz: 1.05 },
};
export const buzzMul = () => SKINS[equipped('skin')]?.buzz ?? 1;
/** Clé de texture du moustique : battement d'ailes (a/b), sang (0-2), skin. */
export const mosKey = (up: 'a' | 'b', bl: number, skin = equipped('skin'), bare = false) => (skin === 'classique' || !SKINS[skin] ? `mosq_${up}${bl}` : `mosq_${skin}_${up}${bl}`) + (bare ? '_x' : '');

export function makeSkinTextures(scene: Phaser.Scene) {
  for (const [id, sk] of Object.entries(SKINS)) {
    if (id === 'classique') continue;
    const ca = CHAMP_ART[id];
    for (const [up, rows0] of [['a', MOSQ_UP_HD], ['b', MOSQ_DOWN_HD]] as const) {
      const rows = ca ? ca[up] : skinRows(id, rows0, up === 'a'), bare = stripAntennae(rows);
      BLOOD.forEach((r, bl) => {
        // Silhouette propre : à jeun, l'abdomen garde la couleur du champion (pas le brun du moustique de base).
        const k = `mosq_${id}_${up}${bl}`, pal: Pal = skinPal(id, { ...mosqBase, ...mosqHD, R: ca && bl === 0 ? (ca.pal.b ?? r) : r });
        paintRows(scene, k, rows, pal); paintRows(scene, k + '_x', bare, pal);
      });
    }
  }
}

/** Couleurs des antennes dessinées en jeu (tige, et bout lumineux pour le robot). */
const antCache: Record<string, { c: number; tip?: number }> = {};
export function antennaColors(skin: string) {
  if (antCache[skin]) return antCache[skin];
  const pal = skinPal(skin === 'classique' ? '' : skin, { ...mosqBase, ...mosqHD });
  const n = (h: string) => parseInt(h.slice(1), 16);
  return (antCache[skin] = { c: n(pal.l), tip: skin === 'robot' ? n(pal.y) : undefined });
}

/* ======================================================================
 * Bzz Pass · saison 1 (Noël) : 30 paliers, piste gratuite + piste premium.
 * ==================================================================== */
export const SEASON = { id: 1, name: 'Saison 1 · Noël', ends: new Date(2027, 0, 5).getTime(), price: '4,99 €' };
export const XP_PER_TIER = 100;
/** frags : fragments d'ADN pour le champion équipé au moment de la récupération. */
export type Reward = { gems: number } | { boost: BId; n: number } | { item: string; kind: Kind } | { frags: number };
const g = (gems: number): Reward => ({ gems }), b = (boost: BId, n = 1): Reward => ({ boost, n }), c = (kind: Kind, item: string): Reward => ({ kind, item }), f = (frags: number): Reward => ({ frags });
/** [gratuit, premium] pour chaque palier (1 → 30). */
export const TIERS: [Reward | null, Reward][] = [
  [g(150), g(300)], [g(200), b('trompe', 2)], [b('berceuse'), f(15)], [f(5), b('panne', 2)], [g(250), c('trail', 'flocons')],
  [b('berceuse'), f(25)], [b('vie'), b('turbo', 2)], [f(10), g(500)], [g(250), f(35)], [b('trompe'), c('crack', 'cadeaux')],
  [f(10), g(600)], [g(250), f(45)], [g(350), b('berceuse', 2)], [b('panne'), b('vie', 2)], [g(400), c('skin', 'noel')],
  [b('panne'), f(60)], [b('turbo'), g(800)], [f(15), f(70)], [g(400), b('panne', 3)], [b('berceuse'), c('win', 'boule')],
  [f(15), f(90)], [g(500), b('vie', 3)], [f(20), g(1000)], [b('panse'), f(110)], [g(500), c('chest', 'cadeau')],
  [g(600), f(130)], [b('vie'), g(1500)], [f(25), b('panse', 3)], [g(750), f(160)], [g(1000), c('skin', 'renne')],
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
export const rewardLabel = (r: Reward) => 'gems' in r ? `${bz(r.gems)} Bzz` : 'boost' in r ? `${r.n}×` : 'frags' in r ? `${r.frags} Bzzlood` : item(r.item, r.kind).name;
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
  else if ('frags' in r) addPool(r.frags);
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
