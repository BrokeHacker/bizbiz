import Phaser from 'phaser';
import { FONT, C, T } from './config';
import { Painter } from './pixel/painter';
import { sfx } from './audio';
import { noLig } from './util';
import { view } from './view';

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size = 18, color = T.white, opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  return scene.add.text(x, y, noLig(s), {
    fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#1a1530', strokeThickness: Math.max(3, Math.round(size / 5)),
    align: 'center', ...opts,
  }).setOrigin(0.5);
}

/** Panneau pixel (fond + contour), dessiné dans un Graphics dédié. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill = C.panel, border = C.border) {
  const g = scene.add.graphics(); const p = new Painter(g);
  p.rrect(x - 6, y - 6, w + 12, h + 12, 21, C.ink);
  p.rrect(x - 3, y - 3, w + 6, h + 6, 18, border);
  p.rrect(x, y, w, h, 15, fill);
  return g;
}

export interface ButtonOpts { w?: number; h?: number; size?: number; fill?: number; color?: string; shadow?: number; icon?: string; iconScale?: number }

/** Bouton pixel avec effet d'appui. */
export function button(scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void, o: ButtonOpts = {}) {
  const w = o.w ?? 300, h = o.h ?? 60, fill = o.fill ?? C.gold, shadow = o.shadow ?? 0xc99a2e;
  const c = scene.add.container(x, y);
  const g = scene.add.graphics(); const p = new Painter(g);
  const draw = (pressed: boolean) => {
    g.clear(); const dy = pressed ? 6 : 0;
    p.rrect(-w / 2 - 3, -h / 2 - 3 + dy, w + 6, h + 6 + (pressed ? 0 : 6), 15, C.ink);
    if (!pressed) p.rrect(-w / 2, -h / 2 + 6, w, h, 12, shadow);
    p.rrect(-w / 2, -h / 2 + dy, w, h, 12, fill);
    t.y = dy; if (icon) icon.y = dy;
  };
  const t = text(scene, 0, 0, label, o.size ?? 22, o.color ?? '#1a1530', { stroke: undefined, strokeThickness: 0, fontStyle: 'bold' });
  let icon: Phaser.GameObjects.Image | null = null;
  if (o.icon) { icon = scene.add.image(0, 0, o.icon).setScale(o.iconScale ?? 1); icon.x = -t.width / 2 - icon.displayWidth / 2 - 6; t.x = icon.displayWidth / 2 + 3; }
  c.add([g, t]); if (icon) c.add(icon);
  draw(false);
  c.setSize(w, h + 6).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => { draw(true); });
  c.on('pointerover', () => scene.tweens.add({ targets: c, scale: 1.04, duration: 90 }));
  c.on('pointerout', () => { draw(false); scene.tweens.add({ targets: c, scale: 1, duration: 90 }); });
  c.on('pointerup', () => { draw(false); sfx.unlock(); sfx.play('click'); onClick(); });
  return c;
}

/** Fond étoilé commun aux écrans de menu. */
export function starfield(scene: Phaser.Scene) {
  const g = scene.add.graphics(); const p = new Painter(g);
  const v = view(scene), w = v.x1 - v.x0, h = v.y1 - v.y0;
  p.rect(v.x0, v.y0, w, h, 0x0b0d1a);
  const n = Math.round(70 * w * h / (600 * 960));
  for (let i = 0; i < n; i++) {
    const x = v.x0 + (i * 137) % w, y = v.y0 + (i * 211) % h, c = i % 5 === 0 ? 0xffd166 : 0x3a3466;
    p.rect(x, y, 3, 3, c);
  }
  return g;
}

/** Fondu d'entrée commun à tous les écrans. */
export function fadeIn(scene: Phaser.Scene) { scene.cameras.main.fadeIn(180, 11, 13, 26); }

/** Raccourcis clavier : Entrée = action principale, Échap = retour. */
export function keys(scene: Phaser.Scene, enter?: () => void, esc?: () => void) {
  const k = scene.input.keyboard; if (!k) return;
  if (enter) k.once('keydown-ENTER', () => { sfx.play('click'); enter(); });
  if (esc) k.once('keydown-ESC', () => { sfx.play('click'); esc(); });
}

/** Trait de séparation discret. */
export function divider(scene: Phaser.Scene, y: number, w = 360) {
  const g = scene.add.graphics(); new Painter(g).rect(300 - w / 2, y, w, 3, C.border); return g;
}

/** Bouton secondaire (discret, violet). */
export const SECONDARY: ButtonOpts = { fill: C.border, shadow: 0x26214a, color: '#f4f1ff' };
