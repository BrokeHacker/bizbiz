/** Sauvegarde locale (navigateur du joueur). */
export interface SaveData {
  best: number;
  stars: Record<string, number>;
  muted: boolean;
}

const KEY = 'bizzbizz_save_v1';

function load(): SaveData {
  const base: SaveData = { best: 0, stars: {}, muted: false };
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
