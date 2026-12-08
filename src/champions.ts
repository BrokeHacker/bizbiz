import { save, persist } from './save';
import { equipped, owned, item, ITEMS, type Item } from './cosmetics';

/* ======================================================================
 * Champions : chaque moustique (skin) a trois compétences et un niveau 1 → 9.
 * On monte de niveau avec des fragments d'ADN propres à ce champion + des Bzz.
 *   - fragments : coffres (surtout magique / or), Bzz Pass, offre du jour en boutique
 *   - Bzz : partout, et en achat pour les hauts niveaux
 * ==================================================================== */

export type StatId = 'spd' | 'pow' | 'res';
export const STAT_NAME: Record<StatId, string> = { spd: 'Rapidité', pow: 'Piqûre', res: 'Résistance' };
export const STAT_ICON: Record<StatId, string> = { spd: '»', pow: '✚', res: '◆' };
export const STAT_COL: Record<StatId, number> = { spd: 0x4fc3f7, pow: 0xff5d73, res: 0x7dffa8 };

/** Profil de base (aucun champion n'a ses trois jauges égales). */
const BASE: Record<string, [number, number, number]> = {
  classique: [106, 100, 94], tigre: [110, 105, 85], fluo: [115, 90, 95], pirate: [95, 115, 90], pyjama: [90, 90, 120],
  robot: [125, 90, 85], vampire: [95, 125, 80], dore: [112, 108, 104], dragon: [85, 130, 105], abeille: [110, 115, 75],
  coccinelle: [90, 85, 125], zombie: [80, 100, 130], ninja: [125, 105, 70], squelette: [100, 112, 88], glace: [105, 90, 115],
  cosmos: [110, 110, 95], licorne: [120, 100, 95], noel: [96, 104, 112], renne: [105, 95, 110],
};
/** Phrase de rôle (fiche du champion). */
export const ROLE: Record<string, string> = {
  classique: 'Équilibré', robot: 'Le plus rapide', ninja: 'Fonceur fragile', vampire: 'Gros piqueur', dragon: 'Le plus puissant',
  zombie: 'Increvable', coccinelle: 'Carapace', pyjama: 'Endurant', licorne: 'Vif et brillant', abeille: 'Dard puissant',
  dore: 'Tout-terrain', fluo: 'Rapide', pirate: 'Piqueur', glace: 'Robuste', cosmos: 'Polyvalent', squelette: 'Piqueur',
  tigre: 'Agile', noel: 'Solide', renne: 'Solide',
};

export const MAX_LVL = 9;
/** Plafond en ligne (Bzzrawl!) : les niveaux au-delà ne comptent pas, pour garder des parties justes. */
export const ONLINE_CAP = 5;
/** Coût pour passer AU niveau n (index = niveau visé). */
export const COST: { frags: number; bzz: number }[] = [
  { frags: 0, bzz: 0 }, { frags: 0, bzz: 0 },
  { frags: 5, bzz: 100 }, { frags: 10, bzz: 250 }, { frags: 20, bzz: 500 }, { frags: 40, bzz: 1000 },
  { frags: 80, bzz: 2500 }, { frags: 150, bzz: 5000 }, { frags: 300, bzz: 10000 }, { frags: 500, bzz: 20000 },
];
/** Gain par niveau : +5 % sur les trois compétences. */
const PER_LVL = 0.05;

export const isChampion = (id: string) => id in BASE;
export const CHAMPIONS = (): Item[] => ITEMS.filter(i => i.kind === 'skin' && isChampion(i.id));
export const champName = (id: string) => item(id, 'skin')?.name ?? id;
export const hasChamp = (id: string) => id === 'classique' || owned(item(id, 'skin'));

export const level = (id: string) => Math.min(MAX_LVL, Math.max(1, save.clvl?.[id] || 1));
export const frags = (id: string) => save.frags?.[id] || 0;
export const nextCost = (id: string) => level(id) >= MAX_LVL ? null : COST[level(id) + 1];

/** Valeur affichée d'une compétence (100 = moustique classique niveau 1). */
export function stat(id: string, s: StatId, lvl = level(id)) {
  const b = (BASE[id] || BASE.classique)[s === 'spd' ? 0 : s === 'pow' ? 1 : 2];
  return Math.round(b * (1 + PER_LVL * (lvl - 1)));
}

/** Remplissage d'une jauge (0–1) : échelle resserrée pour que les écarts entre champions se voient. */
export const statFrac = (v: number) => Math.max(0.06, Math.min(1, (v - 60) / 130));

/** Effets en jeu (multiplicateurs adoucis pour ne pas casser le gameplay). */
export interface Power { speed: number; bite: number; dodge: number; lvl: number }
export function power(id = equipped('skin'), online = false): Power {
  const lvl = Math.min(level(id), online ? ONLINE_CAP : MAX_LVL);
  const m = (s: StatId) => stat(id, s, lvl) / 100;
  return {
    lvl,
    speed: 1 + (m('spd') - 1) * 0.5,
    bite: 1 + (m('pow') - 1) * 0.6,
    dodge: Math.max(0, Math.min(0.4, (m('res') - 1) * 0.6)),
  };
}

export type UpgradeFail = 'max' | 'frags' | 'bzz' | 'locked';
export function canUpgrade(id: string): UpgradeFail | null {
  if (!hasChamp(id)) return 'locked';
  const c = nextCost(id); if (!c) return 'max';
  if (frags(id) < c.frags) return 'frags';
  if (save.gems < c.bzz) return 'bzz';
  return null;
}
export function upgrade(id: string) {
  if (canUpgrade(id)) return false;
  const c = nextCost(id)!;
  save.frags = { ...(save.frags || {}), [id]: frags(id) - c.frags };
  save.gems -= c.bzz;
  save.clvl = { ...(save.clvl || {}), [id]: level(id) + 1 };
  persist(); return true;
}
/** Réserve commune de Bzzlood : gagnée en coffre / Pass, dépensable pour n'importe quel champion. */
export const pool = () => save.pool || 0;
export function addPool(n: number) { save.pool = pool() + n; persist(); }
/** Combien de Bzzlood de la réserve on peut verser au champion (sans dépasser ce qu'il lui manque pour le niveau suivant). */
export function poolUse(id: string): number {
  const nc = nextCost(id); if (!nc || !hasChamp(id)) return 0;
  return Math.max(0, Math.min(pool(), nc.frags - frags(id)));
}
export function spendPool(id: string): number {
  const n = poolUse(id); if (n <= 0) return 0;
  save.pool = pool() - n; addFrags(id, n); return n;
}
export function addFrags(id: string, n: number) {
  save.frags = { ...(save.frags || {}), [id]: frags(id) + n }; persist();
}

/** Champions possédés, pour distribuer des fragments (le champion équipé est favorisé). */
export function ownedChamps() { return CHAMPIONS().filter(c => hasChamp(c.id)).map(c => c.id); }
export function pickFragTargets(k: number): string[] {
  const pool = ownedChamps(), eq = equipped('skin'), out: string[] = [];
  if (pool.includes(eq)) out.push(eq);
  const rest = pool.filter(i => i !== eq).sort(() => Math.random() - 0.5);
  while (out.length < k && rest.length) out.push(rest.shift()!);
  return out.length ? out : ['classique'];
}

/* ---------- Offre du jour : fragments d'un champion possédé, en Bzz ---------- */
export interface FragOffer { id: string; n: number; price: number; key: string }
const dayNum = () => Math.floor((Date.now() + 3600e3) / 86400e3);
export function fragOffers(): FragOffer[] {
  const pool = ownedChamps(), d = dayNum();
  if (!pool.length) return [];
  // Un champion différent par offre quand c'est possible (le champion équipé d'abord).
  const eq = pool.includes(equipped('skin')) ? equipped('skin') : pool[0];
  const rest = pool.filter(id => id !== eq), r0 = rest.length ? (d * 7) % rest.length : 0;
  const order = [eq, ...rest.slice(r0), ...rest.slice(0, r0)];
  const pick = (k: number) => order[k % order.length];
  return [
    { id: pick(0), n: 10, price: 200, key: `fo${d}a` },
    { id: pick(1), n: 40, price: 700, key: `fo${d}b` },
    { id: pick(2), n: 120, price: 1800, key: `fo${d}c` },
  ];
}
export const offerBought = (o: FragOffer) => !!save.bought?.[o.key];
export function buyFragOffer(o: FragOffer) {
  if (offerBought(o) || save.gems < o.price) return false;
  save.gems -= o.price; save.bought = { ...(save.bought || {}), [o.key]: 1 };
  addFrags(o.id, o.n); return true;
}

/* ---------- Nourrir : une fiole de Bzzlood pour le champion choisi, en Bzz ---------- */
/** Bzz par goutte de Bzzlood. */
const PER_DROP = 16;
export interface Vial { n: number; price: number; deal: boolean; key: string }
/** Fiole proposée : environ un quart de ce qu'il manque pour le prochain niveau ; la première du jour est à −50 %. */
export function vial(id: string): Vial | null {
  const nc = nextCost(id); if (!nc) return null;
  const miss = nc.frags - frags(id); if (miss <= 0) return null;
  const n = Math.min(miss, Math.max(3, Math.ceil(nc.frags / 4))), key = `feed${dayNum()}`, deal = !save.bought?.[key];
  const price = Math.max(10, Math.round(n * PER_DROP * (deal ? 0.5 : 1) / 10) * 10);
  return { n, price, deal, key };
}
export function feed(id: string): number {
  const v = vial(id); if (!v || save.gems < v.price || !hasChamp(id)) return 0;
  save.gems -= v.price; if (v.deal) save.bought = { ...(save.bought || {}), [v.key]: 1 };
  addFrags(id, v.n); return v.n;
}
