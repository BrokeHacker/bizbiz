/**
 * TABLEAU D'ÉQUILIBRAGE : un palier par « sous-chapitre » (5 niveaux) → 10 paliers pour la campagne.
 * Palier 0 = chapitre 1 niveaux 1-5, palier 1 = chapitre 1 niveaux 6-10, palier 2 = chapitre 2 niveaux 1-5, etc.
 * Modes hors campagne (quotidien, infini, en ligne) : dernier palier, donc pleine difficulté.
 *
 * Claques : le nombre est tiré au hasard dans [min, max] au moment où le dormeur se réveille (ou se fait repiquer).
 *   - cause « bruit » (le moustique bourdonne trop près) ou « piqûre »
 *   - jauge de craquage < 75 % (bas) ou ≥ 75 % (haut) : plus l'énervement est haut, plus il cogne.
 */
export type Range = [number, number];
export interface Tier {
  /** Claques au réveil / à la repiqûre, selon la cause et la jauge de craquage (bas < 75 %, haut ≥ 75 %). */
  noise: Range; bite: Range; noiseHi: Range; biteHi: Range;
  /** Pause (s) entre deux claques d'un même dormeur : [min, max]. Plus c'est court, plus ça claque souvent. */
  gap: Range;
  /** Multiplicateur du temps d'armement de la claque / du lancer (> 1 = plus lisible, on a le temps de fuir). */
  windMul: number;
  /** Lancers : part des attaques qui sont des lancers, projectiles par dormeur, vitesse (1 = pleine vitesse). */
  throwShare: number; ammo: number; throwSpeed: number;
  /** Facilité à réveiller un dormeur (bruit, piqûres) : plus c'est bas, plus ils dorment dur. */
  wake: number;
  /** Pause (s) imposée entre deux attaques de dormeurs différents : une seule action à la fois. */
  atkGap: number;
}
const T = (noise: Range, bite: Range, noiseHi: Range, biteHi: Range, gap: Range, windMul: number, throwShare: number, ammo: number, throwSpeed: number, wake: number, atkGap: number): Tier =>
  ({ noise, bite, noiseHi, biteHi, gap, windMul, throwShare, ammo, throwSpeed, wake, atkGap });

export const TIERS: Tier[] = [
  //   bruit    piqûre   bruit≥75  piqûre≥75   pause entre claques  arm.   lancers: part, munitions, vitesse   réveil  écart
  T([1, 1], [1, 2], [1, 2], [2, 3], [0.9, 1.8], 1.30, 0.00, 0, 0.55, 0.50, 1.40), // 1-1…1-5   : apprentissage, aucun lancer
  T([1, 1], [1, 2], [1, 2], [2, 3], [0.8, 1.6], 1.25, 0.15, 2, 0.55, 0.60, 1.25), // 1-6…1-10  : premiers lancers, rares
  T([1, 2], [1, 2], [1, 2], [2, 3], [0.7, 1.5], 1.15, 0.20, 2, 0.62, 0.70, 1.10), // 2-1…2-5
  T([1, 2], [1, 3], [1, 3], [2, 3], [0.6, 1.4], 1.10, 0.25, 3, 0.68, 0.80, 1.00), // 2-6…2-10
  T([1, 2], [1, 3], [2, 3], [2, 4], [0.5, 1.3], 1.05, 0.30, 3, 0.75, 0.85, 0.90), // 3-1…3-5
  T([1, 3], [1, 3], [2, 3], [2, 4], [0.4, 1.2], 1.00, 0.30, 3, 0.80, 0.90, 0.80), // 3-6…3-10
  T([1, 3], [2, 3], [2, 4], [3, 4], [0.35, 1.1], 1.00, 0.35, 3, 0.85, 0.95, 0.70), // 4-1…4-5
  T([2, 3], [2, 3], [2, 4], [3, 5], [0.3, 1.0], 0.95, 0.35, 4, 0.90, 1.00, 0.60), // 4-6…4-10
  T([2, 3], [2, 4], [3, 4], [3, 5], [0.2, 0.95], 0.90, 0.40, 4, 0.95, 1.00, 0.55), // 5-1…5-5
  T([2, 4], [2, 4], [3, 5], [4, 6], [0.15, 0.9], 0.85, 0.40, 4, 1.00, 1.00, 0.50), // 5-6…5-10 (= pleine difficulté)
];
/** Palier d'un niveau (campagne : par sous-chapitre de 5 niveaux ; sinon pleine difficulté). */
export const tierOf = (L: { ch?: number; num?: number }): Tier =>
  L.ch ? TIERS[Math.min(TIERS.length - 1, (L.ch - 1) * 2 + ((L.num || 1) > 5 ? 1 : 0))] : TIERS[TIERS.length - 1];
export type SlapCause = 'noise' | 'bite';
/** Nombre de claques tiré au hasard : cause + jauge de craquage (annoy, 0-100). */
export function slapRange(t: Tier, cause: SlapCause, annoy: number): Range {
  const hi = annoy >= 75;
  return cause === 'bite' ? (hi ? t.biteHi : t.bite) : (hi ? t.noiseHi : t.noise);
}
