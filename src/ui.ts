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
    align: 'center',
    ...(small ? {} : { shadow: { offsetX: 0, offsetY: Math.max(2, Math.round(size / 8)), color: '#1a1530', blur: 0, stroke: true, fill: true } }),
    ...opts,
  };
  if (small) st.fontStyle = opts.fontStyle === 'bold' ? '900' : '800';
  return scene.add.text(x, y, small ? s : noLig(s), st).setOrigin(0.5).setResolution(TEXT_RES);
}

/** Texte 100 % pixel : police Pixelify Sans, rendue en basse résolution puis agrandie sans lissage. */
export function pxText(scene: Phaser.Scene, x: number, y: number, s: string, size = 18, color = T.white, opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  const ps = size >= 90 ? 2 : 1;
  const st: Phaser.Types.GameObjects.Text.TextStyle = {
    fontFamily: '"BzzPx", ' + FONT, fontSize: `${size}px`, color, stroke: '#1a1530', strokeThickness: size < 26 ? 1 : Math.max(2, Math.round(size / (/\d/.test(s) ? 18 : 16))), align: 'center',
    shadow: { offsetX: 0, offsetY: Math.max(2, Math.round(size / 22)), color: '#1a1530', blur: 0, stroke: true, fill: true }, fontStyle: size >= 26 && !/\d/.test(s) ? 'bold' : 'normal', ...opts,
  };
  const t = scene.add.text(x, y, noLig(s), st).setOrigin(0.5).setResolution(1 / ps);
  t.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  const st0 = t.setText.bind(t); t.setText = (v: any) => { st0(v); t.texture.setFilter(Phaser.Textures.FilterMode.NEAREST); return t; };
  return t;
}

/** Panneau pixel (fond + contour), dessiné dans un Graphics dédié. */
const OUTC = 0x14112a;
const dk = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).darken(k).color;
const lt = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).lighten(k).color;
const isDark = (c: number) => { const o = Phaser.Display.Color.IntegerToColor(c); return o.v < 0.32; };

/** Panneau « jeu mobile » : contour épais, tranche, liseré clair, face violette. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill = C.panel, border = C.border) {
  const g = scene.add.graphics();
  const face = isDark(fill) ? (fill === C.panel2 ? 0x4a3fb0 : 0x3d3399) : fill;
  const rim = border === C.border || isDark(border) ? lt(face, 22) : border;
  g.fillStyle(0x000000, 0.3).fillRoundedRect(x - 4, y + 6, w + 8, h + 8, 22);
  g.fillStyle(OUTC).fillRoundedRect(x - 4, y - 4, w + 8, h + 12, 22);
  g.fillStyle(dk(face, 22)).fillRoundedRect(x, y, w, h + 4, 19);
  g.fillStyle(rim).fillRoundedRect(x, y, w, h, 19);
  g.fillStyle(face).fillRoundedRect(x + 4, y + 4, w - 8, h - 8, 16);
  g.fillStyle(0xffffff, 0.07).fillRoundedRect(x + 4, y + 4, w - 8, Math.min(40, h * 0.3), { tl: 16, tr: 16, bl: 0, br: 0 });
  return g;
}

/** Rectangle pixel-art à coins en escalier (n = taille d'un pixel). */
export function pxRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, n: number) {
  g.fillRect(x + 2 * n, y, w - 4 * n, h).fillRect(x + n, y + n, w - 2 * n, h - 2 * n).fillRect(x, y + 2 * n, w, h - 4 * n);
}

export interface ButtonOpts { pixel?: boolean; w?: number; h?: number; size?: number; fill?: number; color?: string; shadow?: number; icon?: string; iconScale?: number; font?: string }

/** Bouton biseauté (vert par défaut, bleu en secondaire) avec effet d'appui. */
export function button(scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void, o: ButtonOpts = {}) {
  const w = o.w ?? 300, h = o.h ?? 60;
  let face = o.fill ?? C.gold, lip = o.shadow ?? 0xc99a2e;
  if (face === C.gold && o.fill === undefined) { face = 0x5fd63b; lip = 0x2e9120; }
  else if (face === C.border) { face = 0x3ea2ff; lip = 0x1c5fc7; }
  else if (face === C.gold) { face = 0xffcc33; lip = 0xcf8710; }
  else {
    // Couleurs pastel/anciennes → palette franche commune (vert, bleu, rouge, jaune, violet).
    const fc = Phaser.Display.Color.IntegerToColor(face), hh = fc.h * 360;
    if (fc.s > 0.25) {
      const P: [number, number] = hh < 25 || hh >= 330 ? [0xff4d5e, 0xc22a3d] : hh < 70 ? [0xffcc33, 0xcf8710]
        : hh < 165 ? [0x5fd63b, 0x2e9120] : hh < 250 ? [0x3ea2ff, 0x1c5fc7] : [0x9b6bff, 0x6236c9];
      [face, lip] = P;
    }
  }
  const hi = lt(face, 22), r = Math.min(16, h / 2.6);
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear(); const dy = pressed ? 5 : 0, L = pressed ? 2 : 7, top = -h / 2 - 3;
    if (o.pixel) {
      const n = Math.max(2, Math.round(h / 18)), sn = (v: number) => Math.round(v / n) * n;
      g.fillStyle(OUTC); pxRect(g, -w / 2 - n, top + dy - n, w + 2 * n, h + L + 2 * n, n);
      g.fillStyle(lip); pxRect(g, -w / 2, top + dy, w, h + L, n);
      g.fillStyle(face); pxRect(g, -w / 2, top + dy, w, h, n);
      g.fillStyle(hi, 0.8).fillRect(-w / 2 + 3 * n, top + dy + n, w - 6 * n, n).fillRect(-w / 2 + n, top + dy + 3 * n, n, sn(h * 0.3));
      g.fillStyle(0xffffff, 0.9).fillRect(-w / 2 + 4 * n, top + dy + 3 * n, 2 * n, n);
      t.y = dy - 4; if (icon) icon.y = dy - 3; return;
    }
    g.fillStyle(OUTC).fillRoundedRect(-w / 2 - 3, top + dy - 3, w + 6, h + L + 6, r + 3);
    g.fillStyle(lip).fillRoundedRect(-w / 2, top + dy, w, h + L, r);
    g.fillStyle(face).fillRoundedRect(-w / 2, top + dy, w, h, r);
    g.fillStyle(hi, 0.75).fillRoundedRect(-w / 2 + 5, top + dy + 4, w - 10, h * 0.34, Math.min(r - 2, h * 0.17));
    g.fillStyle(face).fillRoundedRect(-w / 2 + 5, top + dy + 4 + h * 0.2, w - 10, h * 0.14, 2);
    t.y = dy - 4; if (icon) icon.y = dy - 3;
  };
  const sz = o.size ?? 22, fo = Phaser.Display.Color.IntegerToColor(face), pale = fo.v > 0.9 && fo.s < 0.15;
  const t = text(scene, 0, 0, label, sz + 2, '#ffffff', { fontFamily: '"Lilita One", sans-serif', fontStyle: 'normal', stroke: '#14112a', strokeThickness: Math.max(3, Math.round(sz / 4.5)), shadow: { offsetX: 0, offsetY: Math.max(2, Math.round(sz / 10)), color: '#14112a', blur: 0, stroke: true, fill: true } });
  let icon: Phaser.GameObjects.Image | null = null;
  if (pale) t.setColor('#1a1530').setStroke('#1a1530', 0).setShadow(0, 0, '#000', 0, false, false);
  if (o.icon) { icon = scene.add.image(0, 0, o.icon).setScale(o.iconScale ?? 1); icon.x = -t.width / 2 - icon.displayWidth / 2 - 6; t.x = icon.displayWidth / 2 + 3; }
  if (t.width > w - 20 - (icon ? icon.displayWidth + 6 : 0)) t.setScale((w - 20 - (icon ? icon.displayWidth + 6 : 0)) / t.width);
  c.add([g, t]); if (icon) c.add(icon);
  draw(false);
  c.setSize(w, h + 6).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => { draw(true); });
  c.on('pointerout', () => { draw(false); });
  c.on('pointerup', () => { draw(false); sfx.unlock(); sfx.play('click'); onClick(); });
  return c;
}

/** Fond commun : dégradé violet, bandes qui défilent, pixels scintillants. */
export function starfield(scene: Phaser.Scene, col = 0x5b3fd1) {
  const v = view(scene), w = v.x1 - v.x0, h = v.y1 - v.y0;
  const g = scene.add.graphics(), d1 = dk(col, 52);
  g.fillGradientStyle(col, col, d1, d1, 1).fillRect(v.x0 - 40, v.y0 - 40, w + 80, h + 80);
  g.fillStyle(0xffffff, 0.06).fillCircle(v.x0 + w * 0.15, v.y0 + h * 0.1, h * 0.5);
  g.fillStyle(dk(col, 38), 0.5).fillCircle(v.x0 + w * 0.9, v.y0 + h * 1.05, h * 0.6);
  const st = scene.add.graphics(), step = 90, H = h + 160;
  for (let x = -H; x < w + H + step * 2; x += step) st.fillStyle(0xffffff, 0.035).fillPoints([{ x, y: 0 }, { x: x + 40, y: 0 }, { x: x + 40 - H, y: H }, { x: x - H, y: H }], true);
  st.setPosition(v.x0 - step, v.y0 - 80);
  scene.tweens.add({ targets: st, x: v.x0, duration: 6000, repeat: -1 });
  // Pixels scintillants (carrés nets, façon pixel art)
  const n = Math.round(26 * w * h / (600 * 960));
  for (let i = 0; i < n; i++) {
    const x = Math.round(v.x0 + (i * 137.5) % w), y = Math.round(v.y0 + (i * 211.3) % h), big = i % 4 === 0;
    const px = scene.add.rectangle(x, y, big ? 6 : 3, big ? 6 : 3, i % 3 === 0 ? 0xffe27a : 0xffffff, big ? 0.5 : 0.35);
    if (big) { const cross = scene.add.rectangle(x, y, 14, 2, 0xffffff, 0.35); const cr2 = scene.add.rectangle(x, y, 2, 14, 0xffffff, 0.35);
      scene.tweens.add({ targets: [px, cross, cr2], alpha: 0, duration: 900 + (i % 5) * 200, yoyo: true, repeat: -1, delay: (i * 233) % 2000 }); }
    else scene.tweens.add({ targets: px, alpha: 0.05, duration: 1200 + (i % 7) * 150, yoyo: true, repeat: -1, delay: (i * 157) % 1500 });
  }
  const vg = scene.add.graphics();
  vg.fillGradientStyle(0, 0, 0, 0, 0, 0, 0.4, 0.4).fillRect(v.x0 - 40, v.y0 + h * 0.55, w + 80, h * 0.45 + 40);
  return g;
}

/** Fondu d'entrée commun à tous les écrans. */
export function fadeIn(scene: Phaser.Scene) { scene.cameras.main.fadeIn(110, 11, 13, 26); }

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

/* ---------- Logo « Patrick's Gang » dessiné à la main, case par case ---------- */
const GLYPH: Record<string, string[]> = {
  P: ['#####.', '##..##', '##..##', '#####.', '##....', '##....', '##....', '##....'],
  G: ['.####.', '##..##', '##....', '##.###', '##..##', '##..##', '##..##', '.####.'],
  a: ['.####.', '....##', '.#####', '##..##', '##..##', '.#####'],
  t: ['.##...', '######', '.##...', '.##...', '.##...', '.##.##', '..###.'],
  r: ['##.###', '###.##', '##....', '##....', '##....', '##....'],
  i: ['##', '..', '##', '##', '##', '##', '##', '##'],
  c: ['.####.', '##..##', '##....', '##....', '##..##', '.####.'],
  k: ['##....', '##....', '##..##', '##.##.', '####..', '####..', '##.##.', '##..##'],
  "'": ['##', '##', '#.', '..', '..', '..', '..', '..'],
  s: ['.#####', '##....', '.####.', '....##', '....##', '#####.'],
  n: ['#####.', '##..##', '##..##', '##..##', '##..##', '##..##'],
  g: ['.#####', '##..##', '##..##', '.#####', '....##', '....##', '##..##', '.####.'],
};
const DROP: Record<string, number> = { g: 2 };

/**
 * Logo du jeu sur deux lignes (« Patrick's » puis « Gang ») : lettres pixel épaisses avec contour sombre,
 * ombre portée rose et reflet clair. Bien plus lisible qu'une police à cette taille.
 */
export function logo(scene: Phaser.Scene, cx: number, cy: number, u = 9, one = false) {
  const lines = one ? ["Patrick's Gang"] : ["Patrick's", 'Gang'], rows = 8, gap = 1, lineH = 10;
  const perLine = lines.map((word, li) => {
    let col = 0; const cs: [number, number][] = [];
    for (let i = 0; i < word.length; i++) {
      if (word[i] === ' ') { col += 3; continue; }
      const g = GLYPH[word[i]], top = rows - g.length + (DROP[word[i]] || 0);
      g.forEach((ln, r) => [...ln].forEach((ch, c) => { if (ch === '#') cs.push([col + c, top + r + li * lineH]); }));
      col += g[0].length + gap;
    }
    return { cs, w: col - gap };
  });
  // Chaque ligne est centrée sur la plus large.
  const W = Math.max(...perLine.map(l => l.w)), totalRows = one ? rows : rows + lineH;
  const centered: [number, number][] = [];
  for (const l of perLine) { const off = Math.floor((W - l.w) / 2); for (const [c, r] of l.cs) centered.push([c + off, r]); }
  const x0 = Math.round(cx - (W * u) / 2), y0 = Math.round(cy - (totalRows * u) / 2);
  const g = scene.add.graphics(); const p = new Painter(g);
  const set = new Set(centered.map(([c, r]) => c + ',' + r));
  const o = Math.max(2, Math.round(u * 0.6)); // épaisseur du contour
  const sh = Math.max(2, Math.round(u * 0.6));
  for (const [c, r] of centered) p.rect(x0 + c * u - o, y0 + r * u - o, u + o * 2, u + o * 2 + sh, C.ink);  // contour + relief sombre
  for (const [c, r] of centered) if (!set.has(c + ',' + (r + 1))) p.rect(x0 + c * u, y0 + r * u + u, u, sh, 0xd6336c);  // socle rose sous chaque lettre
  for (const [c, r] of centered) {
    p.rect(x0 + c * u, y0 + r * u, u, u, C.gold);
    if (!set.has(c + ',' + (r - 1))) p.rect(x0 + c * u, y0 + r * u, u, Math.max(1, Math.round(u / 3)), 0xfff1b8);                 // reflet sur les bords hauts
  }
  const box = scene.add.container(0, 0, [g]);
  scene.tweens.add({ targets: box, y: -4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  return box;
}

/** Tuile cliquable (contour + ombre) ; renvoie un container où ajouter le contenu, en coordonnées locales. */
export function tile(scene: Phaser.Scene, x: number, y: number, w: number, h: number, edge: number, fill: number, onTap: () => void) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const face = isDark(fill) ? 0x4a3fb0 : fill, rim = isDark(edge) ? lt(face, 20) : edge;
  const draw = (down: boolean) => {
    g.clear(); const dy = down ? 4 : 0;
    g.fillStyle(OUTC).fillRoundedRect(-3, -3 + dy, w + 6, h + 6 + (down ? 2 : 6), 17);
    g.fillStyle(dk(rim, 30)).fillRoundedRect(0, dy, w, h + (down ? 2 : 6), 14);
    g.fillStyle(rim).fillRoundedRect(0, dy, w, h, 14);
    g.fillStyle(down ? lt(face, 6) : face).fillRoundedRect(4, dy + 4, w - 8, h - 8, 11);
    g.fillStyle(0xffffff, 0.08).fillRoundedRect(4, dy + 4, w - 8, Math.min(24, h * 0.3), { tl: 11, tr: 11, bl: 0, br: 0 });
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
export function bar(p: Painter, x: number, y: number, w: number, h: number, f: number, col: number, _bg: number = C.border) {
  const g = (p as any).g as Phaser.GameObjects.Graphics;
  if (!g) { p.rrect(x, y, w, h, h / 2, _bg); if (f > 0) p.rrect(x, y, Math.max(h, w * Math.min(1, f)), h, h / 2, col); return; }
  g.fillStyle(OUTC).fillRoundedRect(x - 2, y - 2, w + 4, h + 4, (h + 4) / 2);
  g.fillStyle(0x1a1550).fillRoundedRect(x, y, w, h, h / 2);
  if (f > 0) { const fw = Math.max(h, w * Math.min(1, f)); g.fillStyle(col).fillRoundedRect(x, y, fw, h, h / 2); g.fillStyle(0xffffff, 0.35).fillRoundedRect(x + 2, y + 1, fw - 4, h * 0.35, h * 0.17); }
}
