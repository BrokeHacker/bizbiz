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
  /** Prologue (l'évasion de Patrick) déjà vu. */
  prologue?: boolean;
  /** Réglages (son séparé, joystick) : voir settings.ts. */
  opt?: Partial<import('./settings').Opt>;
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
  /** Version de l'économie : 3 = échelle ×100 par rapport à l'origine (déc. 2026). */
  eco?: number;
  /** Bzzrawl! : victoires récompensées aujourd'hui (plafond quotidien). */
  brawlDay?: { d: number; n: number };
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
  stats?: { wins: number; cracks: number; chests?: number; brawlWins?: number };
  /** Coffres déjà récupérés (id du niveau). */
  chests?: Record<string, boolean>;
  /** Rang tiré pour le coffre de chaque niveau (gardé jusqu'à sa récupération). */
  chestTier?: Record<string, string>;
  pass?: { season: number; xp: number; premium: boolean; got: Record<string, boolean> };
  /** Compte : avatar choisi (id de skin), choix fait à l'écran de connexion, date de dernière modification. */
  avatar?: string;
  /** Champions : niveau (1-9) et fragments d'ADN par moustique. */
  clvl?: Record<string, number>;
  frags?: Record<string, number>;
  /** Réserve commune de Bzzlood (coffres, Pass) : à dépenser sur n'importe quel champion. */
  pool?: number;
  auth?: 'guest' | 'account';
  at?: number;
}

const KEY = 'bizzbizz_save_v1';

function base(): SaveData {
  return { best: 0, stars: {}, done: {}, sbits: {}, muted: false, dex: {}, daily: { n: 0, best: 0, stars: 0, inf: 0 }, epiBest: 0, pseudo: '', received: null, gems: 2000, eco: 3, inv: {}, gift: {}, bought: {}, wheel: 0, lives: 5, livesAt: Date.now() };
}

/** Changement d'échelle de l'économie : on multiplie l'ancien solde une seule fois (×100 depuis v1, ×10 depuis v2). */
function migrate(d: SaveData): SaveData {
  const e = d.eco || 1;
  if (e < 3) { d.gems = Math.round((d.gems || 0) * (e < 2 ? 100 : 10)); d.eco = 3; }
  return d;
}

function load(): SaveData {
  const b = base();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = { ...b, ...JSON.parse(raw), eco: JSON.parse(raw).eco } as SaveData;
      // Ancienne sauvegarde : la 1re étoile valait « mission réussie ». On la convertit en niveau terminé.
      if (!JSON.parse(raw).done) {
        d.done = {};
        for (const [id, n] of Object.entries(d.stars)) if (n > 0 && id !== 'epi') { d.done[id] = true; d.stars[id] = n - 1; }
        if (d.stars.epi) d.stars.epi = Math.max(0, d.stars.epi - 1);
      }
      return migrate(d);
    }
  } catch { /* stockage indisponible : on joue sans sauvegarde */ }
  return b;
}

export const save: SaveData = load();

/** Appelé après chaque sauvegarde (synchro cloud). */
const listeners: (() => void)[] = [];
export const onPersist = (f: () => void) => { listeners.push(f); };

export function persist(quiet = false) {
  if (!quiet) save.at = Date.now();
  const raw = JSON.stringify(save);
  try { localStorage.setItem(KEY, raw); } catch { /* ignore */ }
  // Dans l'app (iOS/Android), copie aussi dans le stockage natif : le système peut vider celui du navigateur.
  if (Capacitor.isNativePlatform()) Preferences.set({ key: KEY, value: raw }).catch(() => {});
  if (!quiet) listeners.forEach(f => f());
}

/** Remplace toute la sauvegarde (ex. : on récupère celle du cloud). Garde les réglages de l'appareil. */
export function replaceSave(raw: string, keep: Partial<SaveData> = {}) {
  const d = migrate({ ...base(), ...JSON.parse(raw), eco: JSON.parse(raw).eco, ...keep } as SaveData);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, d);
  persist(true);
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
