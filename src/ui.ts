import Phaser from 'phaser';
import { FONT, BODY, C, T, TEXT_RES } from './config';
import { Painter } from './pixel/painter';
import { sfx } from './audio';
import { noLig } from './util';
import { view } from './view';

/** Montant lisible : 12500 → « 12 500 ». */
export const bz = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size = 18, color = T.white, opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  // Grands titres en police pixel ; petits textes dans une police ronde lisible.
  const small = size <= 22 && !opts.fontFamily;
  const st: Phaser.Types.GameObjects.Text.TextStyle = {
    fontFamily: small ? BODY : FONT, fontSize: `${size}px`, color, stroke: '#1a1530',
    strokeThickness: small ? Math.max(2, Math.round(size / 6)) : Math.max(3, Math.round(size / 5)),
    align: 'center', ...opts,
  };
  if (small) st.fontStyle = opts.fontStyle === 'bold' ? '900' : '800';
  return scene.add.text(x, y, small ? s : noLig(s), st).setOrigin(0.5).setResolution(TEXT_RES);
}

/** Panneau pixel (fond + contour), dessiné dans un Graphics dédié. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill = C.panel, border = C.border) {
  const g = scene.add.graphics(); const p = new Painter(g);
  p.rrect(x - 6, y - 6, w + 12, h + 12, 21, C.ink);
  p.rrect(x - 3, y - 3, w + 6, h + 6, 18, border);
  p.rrect(x, y, w, h, 15, fill);
  return g;
}

export interface ButtonOpts { w?: number; h?: number; size?: number; fill?: number; color?: string; shadow?: number; icon?: string; iconScale?: number; font?: string }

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
  const t = text(scene, 0, 0, label, o.size ?? 22, o.color ?? '#1a1530', { stroke: undefined, strokeThickness: 0, fontStyle: o.font ? 'normal' : 'bold', ...(o.font ? { fontFamily: o.font } : {}) });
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

/* ---------- Logo « BzzBzz » dessiné à la main, case par case ---------- */
const GLYPH: Record<string, string[]> = {
  B: ['#####.', '##..##', '##..##', '#####.', '##..##', '##..##', '##..##', '#####.'],
  z: ['######', '....##', '...##.', '..##..', '.##...', '######'],
};

/**
 * Logo du jeu : lettres pixel épaisses (B majuscule, z minuscule) avec contour sombre,
 * ombre portée rose et reflet clair. Bien plus lisible qu'une police à cette taille.
 */
export function logo(scene: Phaser.Scene, cx: number, cy: number, u = 9) {
  const word = 'BzzBzz', rows = 8, gap = 1;
  const cells: [number, number][] = [];
  let col = 0;
  for (let i = 0; i < word.length; i++) {
    const g = GLYPH[word[i]], top = rows - g.length;
    g.forEach((line, r) => [...line].forEach((ch, c) => { if (ch === '#') cells.push([col + c, top + r]); }));
    col += g[0].length + gap + (i === 2 ? 1 : 0);
  }
  const wCells = col - gap, x0 = Math.round(cx - (wCells * u) / 2), y0 = Math.round(cy - (rows * u) / 2);
  const g = scene.add.graphics(); const p = new Painter(g);
  const set = new Set(cells.map(([c, r]) => c + ',' + r));
  const o = 6; // épaisseur du contour (deux cases de la grille pixel)
  for (const [c, r] of cells) p.rect(x0 + c * u - o, y0 + r * u - o, u + o * 2, u + o * 2 + 6, C.ink);  // contour + relief sombre
  for (const [c, r] of cells) if (r === rows - 1) p.rect(x0 + c * u, y0 + r * u + u, u, 6, 0xd6336c);  // socle rose sous chaque lettre
  for (const [c, r] of cells) {
    p.rect(x0 + c * u, y0 + r * u, u, u, C.gold);
    if (!set.has(c + ',' + (r - 1))) p.rect(x0 + c * u, y0 + r * u, u, 3, 0xfff1b8);                 // reflet sur les bords hauts
  }
  const box = scene.add.container(0, 0, [g]);
  scene.tweens.add({ targets: box, y: -4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  return box;
}

/** Tuile cliquable (contour + ombre) ; renvoie un container où ajouter le contenu, en coordonnées locales. */
export function tile(scene: Phaser.Scene, x: number, y: number, w: number, h: number, edge: number, fill: number, onTap: () => void) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics(), p = new Painter(g);
  const draw = (down: boolean) => {
    g.clear();
    p.rrect(-3, -3, w + 6, h + 12, 18, C.ink);
    p.rrect(0, 6, w, h, 15, edge, 0.55);
    p.rrect(0, down ? 4 : 0, w, h, 15, edge);
    p.rrect(3, (down ? 4 : 0) + 3, w - 6, h - 6, 13, down ? Phaser.Display.Color.IntegerToColor(fill).lighten(6).color : fill);
  };
  draw(false);
  c.add(g);
  const z = scene.add.zone(0, 0, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
  c.add(z);
  z.on('pointerdown', () => draw(true));
  z.on('pointerout', () => draw(false));
  z.on('pointerup', () => { draw(false); sfx.unlock(); sfx.play('click'); onTap(); });
  return c;
}

/** Barre de progression arrondie. */
export function bar(p: Painter, x: number, y: number, w: number, h: number, f: number, col: number, bg: number = C.border) {
  p.rrect(x, y, w, h, h / 2, bg);
  if (f > 0) p.rrect(x, y, Math.max(h, w * Math.min(1, f)), h, h / 2, col);
}
