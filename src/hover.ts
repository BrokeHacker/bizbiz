import Phaser from 'phaser';
import { stat, statFrac, isChampion } from './champions';

/**
 * Vol sur place « de moustique » : petites dérives dans toutes les directions,
 * micro-saccades et légère inclinaison. Chaque champion a son propre caractère :
 * les rapides sont nerveux (vite, serré, saccadé), les costauds plus lents et lourds.
 * Ajoute un décalage à la position courante : compatible avec les autres tweens (entrée, gigotement).
 * `amp` = amplitude de base en pixels (à l'échelle de l'objet affiché).
 */
export function mosquitoHover(scene: Phaser.Scene, img: Phaser.GameObjects.Image, id: string, amp = 6) {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = (k: number) => ((Math.sin(h * 0.001 + k * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const spd = isChampion(id) ? statFrac(stat(id, 'spd', 1)) : 0.5, res = isChampion(id) ? statFrac(stat(id, 'res', 1)) : 0.5;
  const fq = 0.7 + spd * 1.1 - res * 0.3;         // vitesse des dérives
  const A = amp * (1.15 - spd * 0.45 + res * 0.2); // amplitude (les rapides restent serrés)
  const jit = 0.15 + spd * 0.55;                   // nervosité (saccades)
  const tilt = 2 + spd * 3;                        // inclinaison max en degrés
  const ph = [0, 1, 2, 3, 4, 5].map(k => rnd(k) * Math.PI * 2);
  let ox = 0, oy = 0, oa = 0, jx = 0, jy = 0, tj = 0, t = rnd(9) * 10;
  const tick = (_: number, dt: number) => {
    if (!img.active) { scene.events.off('update', tick); return; }
    t += dt / 1000;
    // Saccade : de temps en temps une petite cible aléatoire vers laquelle il « file »
    tj -= dt / 1000;
    if (tj <= 0) { tj = 0.25 + Math.random() * (1.4 - spd); jx = (Math.random() * 2 - 1) * A * jit; jy = (Math.random() * 2 - 1) * A * jit * 0.8; }
    const nx = A * (0.62 * Math.sin(t * fq * 1.7 + ph[0]) + 0.38 * Math.sin(t * fq * 3.1 + ph[1])) + jx;
    const ny = A * 0.8 * (0.6 * Math.sin(t * fq * 2.3 + ph[2]) + 0.4 * Math.sin(t * fq * 4.3 + ph[3])) + jy;
    const sx = ox + (nx - ox) * Math.min(1, dt / 90), sy = oy + (ny - oy) * Math.min(1, dt / 90);
    const na = Phaser.Math.Clamp((sx - ox) * 2.2, -tilt, tilt) * (img.flipX ? -1 : 1) + Math.sin(t * fq * 1.3 + ph[4]) * tilt * 0.4;
    const sa = oa + (na - oa) * Math.min(1, dt / 120);
    img.x += sx - ox; img.y += sy - oy; img.angle += sa - oa;
    ox = sx; oy = sy; oa = sa;
  };
  scene.events.on('update', tick);
  scene.events.once('shutdown', () => scene.events.off('update', tick));
}
