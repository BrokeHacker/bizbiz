/**
 * Échelle de difficulté par chapitre (index = chapitre - 1).
 * Modes hors campagne (quotidien, infini, en ligne) : 1 partout, donc pleine difficulté.
 */
/** Vitesse des objets lancés, en % de la vitesse « pleine » du chapitre 5. */
export const THROW_SPEED_BY_CH = [0.55, 0.68, 0.8, 0.9, 1];
/** Facilité à réveiller un dormeur (bruit, piqûres) : plus c'est bas, plus ils dorment dur. */
export const WAKE_BY_CH = [0.5, 0.7, 0.85, 1, 1];
const at = (a: number[], ch?: number) => (ch ? a[Math.min(a.length, ch) - 1] : 1);
export const throwSpeedMul = (ch?: number) => at(THROW_SPEED_BY_CH, ch);
export const wakeMul = (ch?: number) => at(WAKE_BY_CH, ch);
