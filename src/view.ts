import Phaser from 'phaser';
import { W, H, PX } from './config';

/**
 * Mise en page adaptative.
 * Le jeu est conçu sur une zone de 600 × 960 (portrait). Phaser étend la zone visible
 * selon l'écran (mode EXPAND) : plus large sur ordinateur, plus haute sur téléphone allongé.
 * La zone de jeu reste centrée ; le décor et le HUD s'étendent jusqu'aux bords.
 */
export interface View { VW: number; VH: number; OX: number; OY: number; x0: number; y0: number; x1: number; y1: number; wide: boolean; touch: boolean }

/**
 * Écrans pas encore refaits pour le paysage : en paysage, on les réduit pour que leur zone
 * 600 × 960 tienne en hauteur (bandes de décor sur les côtés). Une scène refaite déclare
 * `landscapeReady = true` et reçoit la vraie taille de l'écran.
 */
export function menuZoom(scene: Phaser.Scene) {
  const { width: VW, height: VH } = scene.scale.gameSize;
  if (scene.scene.key === 'Game' || (scene as { landscapeReady?: boolean }).landscapeReady || VW <= VH || VH >= H) return 1;
  return Math.min(1, VH / H, VW / W);
}

export function view(scene: Phaser.Scene): View {
  const z = menuZoom(scene), VW = scene.scale.gameSize.width / z, VH = scene.scale.gameSize.height / z;
  const OX = Math.floor((VW - W) / 2 / PX) * PX, OY = Math.floor((VH - H) / 2 / PX) * PX;
  return { VW, VH, OX, OY, x0: -OX, y0: -OY, x1: VW - OX, y1: VH - OY, wide: scene.scale.gameSize.width > scene.scale.gameSize.height, touch: scene.sys.game.device.input.touch };
}

/** Centre la caméra principale sur la zone de jeu 600 × 960. */
export function centerCam(scene: Phaser.Scene) {
  const v = view(scene), z = menuZoom(scene), { width, height } = scene.scale.gameSize;
  scene.cameras.main.setSize(width, height).setZoom(z);
  if (z === 1) scene.cameras.main.setScroll(-v.OX, -v.OY); else scene.cameras.main.centerOn(v.x0 + v.VW / 2, v.y0 + v.VH / 2);
  return v;
}

/** Appelle cb (avec un léger délai) quand la fenêtre change de taille, tant que la scène vit. */
export function onResize(scene: Phaser.Scene, cb: () => void) {
  let t: number | null = null;
  const h = () => { if (t) clearTimeout(t); t = window.setTimeout(() => { t = null; if (scene.sys.isActive()) cb(); }, 120); };
  scene.scale.on('resize', h);
  scene.events.once('shutdown', () => { scene.scale.off('resize', h); if (t) clearTimeout(t); });
}

/** Pour les écrans de menu : centrer et redémarrer la scène si la fenêtre change. */
export function responsiveMenu(scene: Phaser.Scene, data?: object) {
  centerCam(scene);
  onResize(scene, () => scene.scene.restart(data));
}
