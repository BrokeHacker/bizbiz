import { save, persist } from './save';
import { bz } from './ui';
import { give, isUnlocked, BOOSTERS, type BId } from './boosters';
import { addLife } from './lives';
import { ITEMS, owned, grant, passState, passTier, NEED, starsHave, type Item, type Rarity } from './cosmetics';
import type { Tier } from './chestArt';
import type { Level } from './data/levels';

/* ======================================================================
 * Coffres cachés dans les niveaux de campagne (un par niveau, une seule fois).
 * Le contenu n'est gagné que si la mission est réussie.
 * ==================================================================== */
export type Loot =
  | { k: 'gems'; n: number }
  | { k: 'boost'; id: BId; n: number }
  | { k: 'xp'; n: number }
  | { k: 'life'; n: number }
  | { k: 'item'; item: Item };

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

/** Rang du coffre d'un niveau : fin de partie = or, milieu = argent, sinon bois ; parfois magique. */
export function chestTier(L: Level): Tier {
  const seed = [...L.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  if (seed % 13 === 0) return 'magique';
  return L.num === 10 ? 'or' : L.num === 5 ? 'argent' : 'bois';
}
export const hasChest = (L: Level) => !!L.ch && !save.chests?.[L.id];

/** Tirage du contenu. */
export function rollLoot(t: Tier): Loot[] {
  const out: Loot[] = [];
  const G: Record<Tier, [number, number]> = { bois: [200, 400], argent: [600, 1000], or: [1500, 2500], magique: [4000, 6000] };
  out.push({ k: 'gems', n: ri(...G[t]) });
  const boosts = BOOSTERS.filter(b => isUnlocked(b.id));
  const nb = { bois: Math.random() < 0.5 ? 1 : 0, argent: ri(1, 2), or: 2, magique: 3 }[t];
  for (let i = 0; i < nb; i++) {
    if (!boosts.length) { (out[0] as { n: number }).n += 200; continue; }
    const b = boosts[ri(0, boosts.length - 1)], prev = out.find(o => o.k === 'boost' && o.id === b.id) as { n: number } | undefined;
    if (prev) prev.n++; else out.push({ k: 'boost', id: b.id, n: 1 });
  }
  const xp = { bois: Math.random() < 0.4 ? 20 : 0, argent: 30, or: 50, magique: 80 }[t];
  if (xp) out.push({ k: 'xp', n: xp });
  if (t === 'magique' || (t === 'argent' && Math.random() < 0.2) || (t === 'or' && Math.random() < 0.35)) out.push({ k: 'life', n: 1 });
  // Cosmétique : rare, jamais un objet de défi ou du pass, jamais une rareté pas encore débloquée.
  const pc = { bois: 0.01, argent: 0.04, or: 0.15, magique: 0.4 }[t];
  const maxR: Rarity[] = t === 'magique' ? ['commun', 'rare', 'epique'] : ['commun', 'rare'];
  const pool = ITEMS.filter(i => !owned(i) && !i.quest && maxR.includes(i.rarity) && NEED[i.rarity] <= starsHave());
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
    else grant(l.item);
  }
  save.chests = { ...(save.chests || {}), [levelId]: true };
  save.stats = { wins: 0, cracks: 0, ...(save.stats || {}), chests: (save.stats?.chests || 0) + 1 };
  persist();
  return passTier() > before;
}

export const lootLabel = (l: Loot) => l.k === 'gems' ? `+${bz(l.n)} Bzz` : l.k === 'boost' ? `+${l.n} ${BOOSTERS.find(b => b.id === l.id)!.name}` : l.k === 'xp' ? `+${l.n} XP Pass` : l.k === 'life' ? `+${l.n} vie (cœur)` : l.item.name;
