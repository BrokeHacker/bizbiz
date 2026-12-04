/** Sauvegarde locale (navigateur du joueur). */
export interface Strain { d: string; g: number; n: string[]; s: number }
export interface SaveData {
  best: number;
  stars: Record<string, number>;
  muted: boolean;
  /** Maladex : maladies découvertes (id → date de découverte). */
  dex: Record<string, number>;
  /** Meilleur résultat à la Souche du jour (numéro du jour). */
  daily: { n: number; best: number; stars: number; inf: number };
  epiBest: number;
  pseudo: string;
  /** Dernière souche reçue par lien. */
  received: Strain | null;
}

const KEY = 'bizzbizz_save_v1';

function load(): SaveData {
  const base: SaveData = { best: 0, stars: {}, muted: false, dex: {}, daily: { n: 0, best: 0, stars: 0, inf: 0 }, epiBest: 0, pseudo: '', received: null };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...base, ...JSON.parse(raw) };
  } catch { /* stockage indisponible : on joue sans sauvegarde */ }
  return base;
}

export const save: SaveData = load();

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

export function discover(id: string) {
  if (save.dex[id]) return false;
  save.dex[id] = Date.now(); persist(); return true;
}
