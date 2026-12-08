import { save, persist } from './save';
import { bz } from './ui';
import { give, isUnlocked, BOOSTERS, type BId } from './boosters';
import { addLife } from './lives';
import { ITEMS, owned, grant, passState, passTier, NEED, starsHave, type Item, type Rarity } from './cosmetics';
import { TIER_ORDER, type Tier } from './chestArt';
import type { Level } from './data/levels';
import { pickFragTargets, addFrags, addPool, champName } from './champions';

/* ======================================================================
 * Coffres cachés dans les niveaux de campagne (un par niveau, une seule fois).
 * Le contenu n'est gagné que si la mission est réussie.
 * ==================================================================== */
export type Loot =
  | { k: 'gems'; n: number }
  | { k: 'boost'; id: BId; n: number }
  | { k: 'xp'; n: number }
  | { k: 'life'; n: number }
  | { k: 'item'; item: Item }
  | { k: 'frags'; id: string; n: number };

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

/** Chances d'apparition (sur 100) : Commun 60, Rare 27, Épique 10, Légendaire 3.
 *  Dernier niveau d'un chapitre : pas de Commun (Rare 65, Épique 27, Légendaire 8). */
export const ODDS: Record<Tier, number> = { bois: 60, argent: 27, magique: 10, or: 3 };
export const ODDS_BOSS: Record<Tier, number> = { bois: 0, argent: 65, magique: 27, or: 8 };
/** Rang du coffre d'un niveau : tiré au sort une fois, puis gardé (même coffre au briefing et en jeu) jusqu'à ce qu'on le récupère. */
export function chestTier(L: Level): Tier {
  const kept = save.chestTier?.[L.id] as Tier | undefined;
  if (kept && TIER_ORDER.includes(kept)) return kept;
  const odds = L.num === 10 ? ODDS_BOSS : ODDS;
  let r = Math.random() * 100, t: Tier = 'bois';
  for (const k of TIER_ORDER) { if ((r -= odds[k]) < 0) { t = k; break; } }
  save.chestTier = { ...(save.chestTier || {}), [L.id]: t }; persist();
  return t;
}
export const hasChest = (L: Level) => !!L.ch && !save.chests?.[L.id];

/** Tirage du contenu. */
export function rollLoot(t: Tier): Loot[] {
  const out: Loot[] = [];
  // Contenu croissant avec la rareté : bois < argent < magique < or.
  const G: Record<Tier, [number, number]> = { bois: [150, 300], argent: [500, 900], magique: [1500, 2500], or: [5000, 8000] };
  out.push({ k: 'gems', n: ri(...G[t]) });
  const boosts = BOOSTERS.filter(b => isUnlocked(b.id));
  const nb = { bois: Math.random() < 0.5 ? 1 : 0, argent: ri(1, 2), magique: ri(2, 3), or: 4 }[t];
  for (let i = 0; i < nb; i++) {
    if (!boosts.length) { (out[0] as { n: number }).n += 200; continue; }
    const b = boosts[ri(0, boosts.length - 1)], prev = out.find(o => o.k === 'boost' && o.id === b.id) as { n: number } | undefined;
    if (prev) prev.n++; else out.push({ k: 'boost', id: b.id, n: 1 });
  }
  const xp = { bois: Math.random() < 0.4 ? 20 : 0, argent: 30, magique: 60, or: 120 }[t];
  if (xp) out.push({ k: 'xp', n: xp });
  if (t === 'or') out.push({ k: 'life', n: 2 });
  else if ((t === 'magique' && Math.random() < 0.5) || (t === 'argent' && Math.random() < 0.15)) out.push({ k: 'life', n: 1 });
  // Fragments d'ADN de champions (le champion équipé en premier) : le cœur de la progression.
  const F: Record<Tier, [number, number, number]> = { bois: [3, 6, 1], argent: [10, 18, 1], magique: [25, 40, 2], or: [60, 100, 3] };
  const [fa, fb, fk] = F[t];
  // Réserve commune : le Bzzlood de coffre se dépense sur n'importe quel champion (id '*').
  void pickFragTargets; out.push({ k: 'frags', id: '*', n: Array.from({ length: fk }, () => ri(fa, fb)).reduce((a, b) => a + b, 0) });
  // Cosmétique : rare, jamais un objet de défi ou du pass, jamais une rareté pas encore débloquée.
  // Un nouveau champion (skin) ne sort jamais d'un coffre en bois : rare au minimum.
  const pc = { bois: 0.01, argent: 0.05, magique: 0.25, or: 0.6 }[t];
  const maxR: Rarity[] = t === 'or' ? ['rare', 'epique', 'legendaire'] : t === 'magique' ? ['commun', 'rare', 'epique'] : ['commun', 'rare'];
  const pool = ITEMS.filter(i => !owned(i) && !i.quest && maxR.includes(i.rarity) && NEED[i.rarity] <= starsHave() && !(i.kind === 'skin' && t === 'bois'));
  if (pool.length && Math.random() < pc) out.push({ k: 'item', item: pool[ri(0, pool.length - 1)] });
  return out;
}

/** Donne le contenu (mission réussie). Renvoie true si le pass a monté d'un palier. */
export function applyLoot(levelId: string, loot: Loot[]) {
  const before = passTier();
  for (const l of loot) {
    if (l.k === 'gems') save.gems += l.n;
    else if (l.k === 'boost') give(l.id, l.n);
    else if (l.k === 'xp') passState().xp += l.n;
    else if (l.k === 'life') addLife(l.n);
    else if (l.k === 'frags') { if (l.id === '*') addPool(l.n); else addFrags(l.id, l.n); }
    else grant(l.item);
  }
  save.chests = { ...(save.chests || {}), [levelId]: true };
  save.stats = { wins: 0, cracks: 0, ...(save.stats || {}), chests: (save.stats?.chests || 0) + 1 };
  persist();
  return passTier() > before;
}

export const lootLabel = (l: Loot) => l.k === 'gems' ? `+${bz(l.n)} Bzz` : l.k === 'boost' ? `+${l.n} ${BOOSTERS.find(b => b.id === l.id)!.name}` : l.k === 'xp' ? `+${l.n} XP Pass` : l.k === 'life' ? `+${l.n} vie (cœur)` : l.k === 'frags' ? l.id === '*' ? `+${l.n} Bzzlood` : `+${l.n} Bzzlood ${champName(l.id)}` : l.item.name;
