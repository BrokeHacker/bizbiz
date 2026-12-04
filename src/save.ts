import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
/** Sauvegarde locale (navigateur du joueur). */
export interface Strain { d: string; g: number; n: string[]; s: number }
export interface SaveData {
  best: number;
  stars: Record<string, number>;
  /** Niveaux terminés au moins une fois (débloque la suite, sans étoile). */
  done: Record<string, boolean>;
  /** Quelles étoiles précises ont été obtenues (bit 0 = 1re étoile…), cumulées sur toutes les parties. */
  sbits: Record<string, number>;
  muted: boolean;
  /** Maladex : maladies découvertes (id → date de découverte). */
  dex: Record<string, number>;
  /** Meilleur résultat à la Souche du jour (numéro du jour). */
  daily: { n: number; best: number; stars: number; inf: number };
  epiBest: number;
  pseudo: string;
  /** Dernière souche reçue par lien. */
  received: Strain | null;
  /** Monnaie premium (Bzz) et stock de bonus. */
  gems: number;
  /** Mode test : tous les niveaux ouverts (5 tapes sur « CAMPAGNE »). */
  all?: boolean;
  inv: Record<string, number>;
  /** Bonus débloqués (et déjà offerts), packs achetés, dernier jour de roue. */
  gift: Record<string, boolean>;
  bought: Record<string, number>;
  wheel: number;
  /** Vies (méta) et instant de référence de la recharge. */
  lives: number;
  livesAt: number;
  /** Cosmétiques : possédés (« kind:id »), équipés, progression du Bzz Pass. */
  owned?: Record<string, boolean>;
  equip?: Partial<Record<'skin' | 'trail' | 'crack' | 'win' | 'chest', string>>;
  stats?: { wins: number; cracks: number; chests?: number };
  /** Coffres déjà récupérés (id du niveau). */
  chests?: Record<string, boolean>;
  pass?: { season: number; xp: number; premium: boolean; got: Record<string, boolean> };
}

const KEY = 'bizzbizz_save_v1';

function load(): SaveData {
  const base: SaveData = { best: 0, stars: {}, done: {}, sbits: {}, muted: false, dex: {}, daily: { n: 0, best: 0, stars: 0, inf: 0 }, epiBest: 0, pseudo: '', received: null, gems: 20, inv: {}, gift: {}, bought: {}, wheel: 0, lives: 5, livesAt: Date.now() };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = { ...base, ...JSON.parse(raw) } as SaveData;
      // Ancienne sauvegarde : la 1re étoile valait « mission réussie ». On la convertit en niveau terminé.
      if (!JSON.parse(raw).done) {
        d.done = {};
        for (const [id, n] of Object.entries(d.stars)) if (n > 0 && id !== 'epi') { d.done[id] = true; d.stars[id] = n - 1; }
        if (d.stars.epi) d.stars.epi = Math.max(0, d.stars.epi - 1);
      }
      return d;
    }
  } catch { /* stockage indisponible : on joue sans sauvegarde */ }
  return base;
}

export const save: SaveData = load();

export function persist() {
  const raw = JSON.stringify(save);
  try { localStorage.setItem(KEY, raw); } catch { /* ignore */ }
  // Dans l'app (iOS/Android), copie aussi dans le stockage natif : le système peut vider celui du navigateur.
  if (Capacitor.isNativePlatform()) Preferences.set({ key: KEY, value: raw }).catch(() => {});
}

/** Au lancement de l'app : récupère la sauvegarde native si elle existe. */
export async function restoreNative() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value) { localStorage.setItem(KEY, value); Object.assign(save, load()); }
    else persist();
  } catch { /* on garde la sauvegarde du navigateur */ }
}

export function discover(id: string) {
  if (save.dex[id]) return false;
  save.dex[id] = Date.now(); persist(); return true;
}
