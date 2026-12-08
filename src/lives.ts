/**
 * Vies façon Candy Crush (méta-jeu, à ne pas confondre avec les vies d'une partie) :
 * - 5 vies maximum ; rater une mission de campagne en coûte une ;
 * - une vie revient toutes les 20 minutes, même jeu fermé ;
 * - recharge : 1 vie en regardant une pub, ou le plein en payant en Bzz.
 */
import { save, persist } from './save';
import { UNLOCK_ALL } from './data/campaign';

export const MAX_LIVES = 5;
export const REGEN_MS = 20 * 60 * 1000;
export const REFILL_PRICE = 1200;

/** Applique la recharge du temps écoulé. */
export function tick() {
  const now = Date.now();
  if (save.lives >= MAX_LIVES) { save.livesAt = now; return; }
  const n = Math.floor((now - save.livesAt) / REGEN_MS);
  if (n > 0) {
    save.lives = Math.min(MAX_LIVES, save.lives + n);
    save.livesAt = save.lives >= MAX_LIVES ? now : save.livesAt + n * REGEN_MS;
    persist();
  }
}

/** Version de test (UNLOCK_ALL) : vies illimitées, on ne peut jamais être bloqué. */
export function lives() { if (UNLOCK_ALL) { save.lives = MAX_LIVES; return MAX_LIVES; } tick(); return save.lives; }

/** Millisecondes avant la prochaine vie (0 si plein). */
export function nextIn() { tick(); return save.lives >= MAX_LIVES ? 0 : Math.max(0, save.livesAt + REGEN_MS - Date.now()); }

export function fmt(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function loseLife() {
  if (UNLOCK_ALL) return;
  tick();
  if (save.lives >= MAX_LIVES) save.livesAt = Date.now(); // le compte à rebours démarre à la 1re vie perdue
  save.lives = Math.max(0, save.lives - 1); persist();
}

export function addLife(n = 1) {
  tick(); save.lives = Math.min(MAX_LIVES, save.lives + n);
  if (save.lives >= MAX_LIVES) save.livesAt = Date.now();
  persist();
}

/** Pub récompensée (simulée pour la démo : brancher ici le SDK publicitaire). */
export async function watchAd(): Promise<boolean> { return true; }
