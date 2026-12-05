/* ======================================================================
 * Pouvoirs signature : chaque champion a UN passif qui change sa façon de jouer.
 * Grammaire : déclencheur × effet. Paliers aux niveaux 3 / 6 / 9.
 * Prototype : Volt (robot), Coccinelle, Ninja.
 * ==================================================================== */

export type Family = 'Rapide' | 'Piqueur' | 'Costaud';
export interface PerkDef {
  /** Nom du pouvoir, icône courte, famille. */
  name: string; icon: string; fam: Family; col: number; css: string;
  /** Description courte (une ligne) et détail par palier. */
  desc: string; tiers: string[];
  /** Valeur clé par palier 0..3 (recharge, délai…). */
  val: number[];
}

export const PERKS: Record<string, PerkDef> = {
  robot: {
    name: 'Survolteur', icon: '⚡', fam: 'Rapide', col: 0x5fe3ff, css: '#5fe3ff',
    desc: 'Virage serré = décharge de vitesse',
    tiers: ['Recharge 1,2 s', 'Recharge 0,9 s', 'Recharge 0,7 s', 'Recharge 0,5 s'],
    val: [1.2, 0.9, 0.7, 0.5],
  },
  coccinelle: {
    name: 'Carapace', icon: '◉', fam: 'Costaud', col: 0xff4d5e, css: '#ff6b78',
    desc: 'Bloque une tape, puis se recharge',
    tiers: ['Recharge 20 s', 'Recharge 16 s', 'Recharge 13 s', 'Recharge 10 s'],
    val: [20, 16, 13, 10],
  },
  ninja: {
    name: 'Ombre', icon: '◐', fam: 'Rapide', col: 0xb69cff, css: '#c3adff',
    desc: 'Immobile = invisible',
    tiers: ['Après 1 s', 'Après 0,8 s', 'Après 0,6 s', 'Après 0,4 s'],
    val: [1.0, 0.8, 0.6, 0.4],
  },
};

export const perkOf = (skin: string): PerkDef | null => PERKS[skin] || null;
/** Palier 0..3 selon le niveau du champion (3 / 6 / 9). */
export const tierOf = (lvl: number) => (lvl >= 9 ? 3 : lvl >= 6 ? 2 : lvl >= 3 ? 1 : 0);
/** Prochain niveau qui améliore le pouvoir (ou null). */
export const nextTierLvl = (lvl: number) => (lvl < 3 ? 3 : lvl < 6 ? 6 : lvl < 9 ? 9 : null);

/** État en partie, par moustique. */
export interface PerkState {
  id: string; tier: number;
  /** Recharge restante (s). */
  cd: number;
  /** Volt : durée de décharge restante. */
  on: number;
  /** Ninja : temps immobile, caché ou non. */
  still: number; hid: boolean;
}
export const mkPerk = (id: string, lvl: number): PerkState => ({ id, tier: tierOf(lvl), cd: 0, on: 0, still: 0, hid: false });
