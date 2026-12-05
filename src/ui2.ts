import Phaser from 'phaser';
import { T, C, BODY } from './config';
import { Painter } from './pixel/painter';
import { sfx } from './audio';
import { text } from './ui';

/* Kit d'interface « moderne » : texte rond sans contour, verre, pilules, icônes dessinées. */

export const GOLD_DARK = 0xc99a2e;
export const INK = 0x0b0d1a;

/** Texte moderne : police ronde, sans contour. */
export function tx(s: Phaser.Scene, x: number, y: number, str: string, size: number, color: string, o: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  return text(s, x, y, str, size, color, { fontFamily: BODY, fontStyle: '900', stroke: undefined, strokeThickness: 0, align: 'left', ...o });
}
/** Étiquette en capitales espacées. */
export function cap(s: Phaser.Scene, x: number, y: number, str: string, color = '#9d95cf', size = 11) {
  return tx(s, x, y, str.toUpperCase(), size, color).setLetterSpacing(2);
}

/** Carte « verre » : ombre portée, fond, reflet en haut, liseré clair. */
export function glass(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 18, fill = 0x17152b, a = 0.92, edge = 0xffffff, ea = 0.09) {
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x, y + 6, w, h, r);
  g.fillStyle(fill, a).fillRoundedRect(x, y, w, h, r);
  g.fillStyle(0xffffff, 0.04).fillRoundedRect(x, y, w, Math.min(h, r * 2.2), { tl: r, tr: r, bl: 0, br: 0 });
  g.lineStyle(1.5, edge, ea).strokeRoundedRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5, r);
  return g;
}

/** Triangle « lecture » dessiné (pas de glyphe : ▶ s'affiche en emoji sur iOS). */
export function playIcon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number, c = 0x1a1530) {
  g.fillStyle(c).fillTriangle(cx - s * 0.45, cy - s * 0.55, cx - s * 0.45, cy + s * 0.55, cx + s * 0.6, cy);
}
/** Coche dessinée. */
export function checkIcon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number, c = 0xffffff) {
  g.lineStyle(Math.max(2, s * 0.22), c).beginPath();
  g.moveTo(cx - s * 0.45, cy); g.lineTo(cx - s * 0.12, cy + s * 0.35); g.lineTo(cx + s * 0.5, cy - s * 0.38); g.strokePath();
}
/** Pastille ronde verte avec coche. */
export function checkBadge(s: Phaser.Scene, x: number, y: number, r = 12) {
  const g = s.add.graphics();
  g.fillStyle(0x0b0d1a, 0.6).fillCircle(x, y + 2, r + 1); g.fillStyle(0x3fcf74).fillCircle(x, y, r);
  checkIcon(g, x, y, r * 0.9); return g;
}
/** Horloge dessinée. */
export function clockIcon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, c = 0xffffff) {
  g.lineStyle(2, c).strokeCircle(cx, cy, r);
  g.beginPath(); g.moveTo(cx, cy - r * 0.6); g.lineTo(cx, cy); g.lineTo(cx + r * 0.45, cy + r * 0.2); g.strokePath();
}

/** Bouton retour rond. */
export function backBtn(s: Phaser.Scene, x: number, y: number, go: () => void) {
  const c = s.add.container(x, y).setDepth(20), g = s.add.graphics();
  g.fillStyle(0xffffff, 0.08).fillCircle(0, 0, 21); g.lineStyle(1.5, 0xffffff, 0.1).strokeCircle(0, 0, 21);
  g.lineStyle(3, 0xf4f1ff).beginPath(); g.moveTo(4, -8); g.lineTo(-4, 0); g.lineTo(4, 8); g.strokePath();
  c.add(g);
  c.setSize(48, 48).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.92));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => { c.setScale(1); sfx.unlock(); sfx.play('click'); go(); });
  return c;
}
/** Bouton fermer rond (croix). */
export function closeBtn(s: Phaser.Scene, x: number, y: number, go: () => void) {
  const c = s.add.container(x, y).setDepth(30), g = s.add.graphics();
  g.fillStyle(0xffffff, 0.1).fillCircle(0, 0, 20); g.lineStyle(1.5, 0xffffff, 0.14).strokeCircle(0, 0, 20);
  g.lineStyle(3, 0xf4f1ff).beginPath(); g.moveTo(-6, -6); g.lineTo(6, 6); g.moveTo(6, -6); g.lineTo(-6, 6); g.strokePath();
  c.add(g).setSize(46, 46).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.9)); c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => { c.setScale(1); sfx.unlock(); sfx.play('click'); go(); });
  return c;
}

/** Pastille « ★ x / y ». */
export function starChip(s: Phaser.Scene, rx: number, cy: number, label: string) {
  const t = tx(s, rx - 14, cy, label, 15, T.gold).setOrigin(1, 0.5).setDepth(21);
  const w = t.width + 50, g = s.add.graphics().setDepth(20);
  g.fillStyle(0xffffff, 0.07).fillRoundedRect(rx - w, cy - 17, w, 34, 17); g.lineStyle(1.5, 0xffffff, 0.08).strokeRoundedRect(rx - w, cy - 17, w, 34, 17);
  s.add.image(rx - w + 20, cy, 'star').setScale(0.44).setDepth(21);
  return w;
}

/** Bouton pilule (doré par défaut), avec icône « lecture » dessinée optionnelle. Largeur modifiable. */
export function pill(s: Phaser.Scene, h: number, size: number, onTap: () => void, o: { fill?: number; shade?: number; color?: string; glow?: boolean } = {}) {
  const fill = o.fill ?? C.gold, shade = o.shade ?? GOLD_DARK, col = o.color ?? '#1a1530';
  const c = s.add.container(0, 0), halo = s.add.graphics(), g = s.add.graphics(), t = tx(s, 0, 0, '', size, col, { align: 'center' }), ic = s.add.graphics();
  c.add([halo, g, t, ic]);
  let w = 100, on = true, play = false;
  const draw = () => {
    g.clear(); halo.clear(); ic.clear();
    if (on) {
      if (o.glow) { halo.fillStyle(fill, 0.18).fillRoundedRect(-w / 2 - 8, -h / 2 - 6, w + 16, h + 16, (h + 16) / 2); }
      g.fillStyle(shade).fillRoundedRect(-w / 2, -h / 2 + 4, w, h, h / 2);
      g.fillStyle(fill).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      g.fillStyle(0xffffff, 0.28).fillRoundedRect(-w / 2 + h * 0.3, -h / 2 + 3, w - h * 0.6, h * 0.22, h * 0.11);
    } else { g.fillStyle(0xffffff, 0.08).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2); g.lineStyle(1.5, 0xffffff, 0.1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2); }
    const iw = play ? size * 0.9 + 10 : 0, tw = t.width + iw;
    t.x = -tw / 2 + t.width / 2; t.y = 1;
    if (play) playIcon(ic, tw / 2 - size * 0.45, 1, size * 0.85, on ? 0x1a1530 : 0xb9b2e0);
    c.setSize(w, h);
  };
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  if (o.glow) s.tweens.add({ targets: halo, alpha: 0.2, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  c.on('pointerdown', () => on && s.tweens.add({ targets: c, scale: 0.95, duration: 60 }));
  c.on('pointerout', () => s.tweens.add({ targets: c, scale: 1, duration: 90 }));
  c.on('pointerup', () => { s.tweens.add({ targets: c, scale: 1, duration: 90 }); if (on) { sfx.unlock(); sfx.play('click'); onTap(); } });
  return {
    c, t,
    set(label: string, width: number, active = true, withPlay = true) { w = width; on = active; play = withPlay; t.setText(label).setColor(active ? col : '#b9b2e0'); draw(); return this; },
  };
}

/** Vignette d'un niveau (capture du jeu), chargée à la demande. */
export const thumb = (id: string) => 'th_' + id;
export function loadThumbs(s: Phaser.Scene, ids: string[]) {
  ids.forEach(id => { if (!s.textures.exists(thumb(id))) s.load.image(thumb(id), `thumbs/${id}.jpg`); });
  s.load.on('filecomplete', (key: string) => { if (key.startsWith('th_')) s.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR); });
}
/** Image qui couvre une zone (comme background-size: cover). */
export function cover(img: Phaser.GameObjects.Image, w: number, h: number) {
  img.setScale(Math.max(w / img.width, h / img.height)); return img;
}
/** Dégradé vertical (haut → bas) sur un rectangle. */
export function vgrad(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, c: number, a0: number, a1: number) {
  g.fillGradientStyle(c, c, c, c, a0, a0, a1, a1); g.fillRect(x, y, w, h);
}
/** Dégradé horizontal (gauche → droite). */
export function hgrad(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, c: number, a0: number, a1: number) {
  g.fillGradientStyle(c, c, c, c, a0, a1, a0, a1); g.fillRect(x, y, w, h);
}
/** Petite puce arrondie (texte + icône optionnelle) ; renvoie sa largeur. */
export function tag(s: Phaser.Scene, parent: Phaser.GameObjects.Container, x: number, y: number, label: string, o: { bg?: number; ba?: number; color?: string; icon?: string; draw?: (g: Phaser.GameObjects.Graphics, cx: number, cy: number) => void; h?: number; size?: number } = {}) {
  const h = o.h ?? 26, size = o.size ?? 12;
  const t = tx(s, 0, 0, label, size, o.color ?? T.white).setOrigin(0, 0.5);
  const lead = o.icon || o.draw ? h - 4 : 0, w = t.width + 22 + lead;
  const g = s.add.graphics();
  g.fillStyle(o.bg ?? 0xffffff, o.ba ?? 0.1).fillRoundedRect(x, y, w, h, h / 2);
  t.setPosition(x + 11 + lead, y + h / 2 + 0.5);
  parent.add([g, t]);
  if (o.icon) { const im = s.add.image(x + 11 + (h - 8) / 2, y + h / 2, o.icon); im.setScale((h - 10) / Math.max(im.width, im.height)); parent.add(im); }
  if (o.draw) o.draw(g, x + 11 + (h - 8) / 2, y + h / 2);
  return w;
}
export { Painter };
