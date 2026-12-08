/**
 * Échelle de difficulté par chapitre (index = chapitre - 1).
 * Modes hors campagne (quotidien, infini, en ligne) : 1 partout, donc pleine difficulté.
 */
/** Vitesse des objets lancés, en % de la vitesse « pleine » du chapitre 5. */
export const THROW_SPEED_BY_CH = [0.55, 0.68, 0.8, 0.9, 1];
/** Facilité à réveiller un dormeur (bruit, piqûres) : plus c'est bas, plus ils dorment dur. */
export const WAKE_BY_CH = [0.5, 0.7, 0.85, 1, 1];
/** Pause (s) imposée entre deux attaques de dormeurs (claque, lancer, lever) : une seule action à la fois, bien lisible. */
export const ATK_GAP_BY_CH = [1.4, 1.1, 0.9, 0.7, 0.5];
const at = (a: number[], ch?: number) => (ch ? a[Math.min(a.length, ch) - 1] : 1);
export const throwSpeedMul = (ch?: number) => at(THROW_SPEED_BY_CH, ch);
export const wakeMul = (ch?: number) => at(WAKE_BY_CH, ch);
export const atkGap = (ch?: number) => (ch ? ATK_GAP_BY_CH[Math.min(ATK_GAP_BY_CH.length, ch) - 1] : 0.6);
