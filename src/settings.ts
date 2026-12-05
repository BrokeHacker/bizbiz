import { save, persist } from './save';

/**
 * Réglages du joueur : son (musique / effets séparés) et joystick (sensibilité, flottant ou fixe).
 * Accessibles depuis le bouton pause en jeu et la roue crantée de l'accueil.
 */
/** pilot : « joy » = joystick (par défaut), « finger » = le moustique suit le doigt. */
export interface Opt { music: boolean; fx: boolean; sens: number; joy: 'float' | 'fixed'; pilot: 'finger' | 'joy' }
const DEF: Opt = { music: true, fx: true, sens: 2, joy: 'float', pilot: 'joy' };

export const opt = (): Opt => ({ ...DEF, ...(save.opt || {}) });
export function setOpt(p: Partial<Opt>) {
  // Réactiver musique ou effets lève aussi la coupure générale (bouton haut-parleur).
  if (p.music || p.fx) save.muted = false;
  save.opt = { ...opt(), ...p }; persist();
}

export const musicOn = () => !save.muted && opt().music;
export const fxOn = () => !save.muted && opt().fx;

/** Sensibilité du joystick : 5 crans. L'ancien réglage (trop nerveux) correspondait à ~1,0 sans courbe. */
export const SENS_LABEL = ['Très douce', 'Douce', 'Normale', 'Vive', 'Très vive'];
const SENS_MUL = [0.5, 0.65, 0.8, 0.95, 1.1];

/**
 * Décalage de la cible du moustique selon la position du pouce (dx, dy ≤ R).
 * Zone morte au centre (le pouce qui tremble ne bouge rien), puis courbe progressive :
 * petits gestes = déplacements fins, joystick au bord = pleine vitesse.
 */
/**
 * Joystick → vitesse voulue (vecteur de longueur 0..~1) : petite zone morte, puis une vitesse de départ
 * déjà franche (le moustique répond dès qu'on pousse) et une courbe douce jusqu'au bord.
 */
const SENS_VEL = [0.7, 0.82, 0.92, 1.0, 1.1];
export function joyVel(dx: number, dy: number, R: number): [number, number] {
  const d = Math.hypot(dx, dy), r = Math.min(1, d / R), DEAD = 0.08;
  if (r <= DEAD) return [0, 0];
  const k = (r - DEAD) / (1 - DEAD), f = (0.22 + 0.78 * Math.pow(k, 1.35)) * SENS_VEL[Math.max(0, Math.min(4, opt().sens))];
  return [dx / d * f, dy / d * f];
}
export function joyOffset(dx: number, dy: number, R: number): [number, number] {
  const d = Math.hypot(dx, dy), r = d / R, DEAD = 0.14;
  if (r <= DEAD) return [0, 0];
  const f = Math.pow((Math.min(1, r) - DEAD) / (1 - DEAD), 1.6) * 170 * SENS_MUL[Math.max(0, Math.min(4, opt().sens))];
  return [dx / d * f, dy / d * f];
}
