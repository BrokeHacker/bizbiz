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

/** Pouvoirs prévus (pas encore actifs en jeu) : affichés « bientôt » sur les fiches. */
const soon = (name: string, icon: string, fam: Family, col: number, css: string, desc: string): PerkDef => ({ name, icon, fam, col, css, desc, tiers: ['Bientôt', 'Bientôt', 'Bientôt', 'Bientôt'], val: [0, 0, 0, 0] });
export const PLANNED: Record<string, PerkDef> = {
  classique: soon('Second souffle', '»', 'Rapide', 0x9be7ff, '#9be7ff', 'Chaque craquage = pointe de vitesse'),
  vampire: soon('Festin', '♥', 'Piqueur', 0xff4d6a, '#ff6b81', 'Piquer en sommeil profond rend une vie'),
  dragon: soon('Étincelle', '✦', 'Piqueur', 0xff8a3d, '#ffa060', 'La piqûre éclabousse un voisin'),
  zombie: soon('Increvable', '✚', 'Costaud', 0x8bd65a, '#9be27a', 'Revient une fois après un coup fatal'),
  pyjama: soon('Chut', '☾', 'Costaud', 0x9ab3ff, '#aec2ff', 'Après un coup, plus silencieux 3 s'),
  licorne: soon('Arc-en-ciel', '✧', 'Rapide', 0xff9ff3, '#ffb3f5', 'Sa traînée distrait les dormeurs'),
  abeille: soon('Venin', '✚', 'Piqueur', 0xffcc33, '#ffd65c', 'La démangeaison continue après la piqûre'),
  dore: soon('Midas', '◆', 'Costaud', 0xffd54f, '#ffe27a', '+50 % de Bzz gagnés en mission'),
  fluo: soon('Phosphore', '✺', 'Rapide', 0xb6ff3b, '#c8ff6b', 'Voit venir les lancers'),
  pirate: soon('Butin', '✪', 'Piqueur', 0xffb347, '#ffc370', 'Un bonus à chaque craquage'),
  glace: soon('Givre', '❄', 'Costaud', 0x8fe3ff, '#a8eaff', 'Un coup encaissé ralentit les tapes 3 s'),
  cosmos: soon('Leurre stellaire', '★', 'Costaud', 0xb69cff, '#c3adff', 'Une étoile-leurre toutes les 15 s'),
  squelette: soon('Os à moelle', '✕', 'Piqueur', 0xe8e4d8, '#f0ece0', '3 piqûres sans être vu = craquage direct'),
  tigre: soon('Bond', '»', 'Rapide', 0xff9a3d, '#ffad5c', 'Bondit d\'un coup vers sa cible'),
  noel: soon('Cadeau', '■', 'Costaud', 0xe8283c, '#ff6b78', 'Un paquet-leurre prend la première tape'),
  renne: soon('Galop', '»', 'Rapide', 0xc88a4a, '#dba46e', 'Fonce en ligne droite, plus vite'),
};
/** Pour l'affichage : pouvoir actif, ou prévu (soon = true). */
export const perkInfo = (skin: string): { d: PerkDef; soon: boolean } | null =>
  PERKS[skin] ? { d: PERKS[skin], soon: false } : PLANNED[skin] ? { d: PLANNED[skin], soon: true } : null;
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
