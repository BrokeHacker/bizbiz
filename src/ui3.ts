import Phaser from 'phaser';
import { NUM } from './config';
import { sfx } from './audio';
import { text } from './ui';

/* Kit « jeu mobile » : volumes biseautés, contours épais, textes à gros contour (façon Clash / Candy). */

export const OUT = 0x14112a;
export type Pal = readonly [number, number, number]; // face, tranche, reflet
export const PAL = {
  green: [0x5fd63b, 0x2e9120, 0xa6f582],
  yellow: [0xffcc33, 0xcf8710, 0xffeb9a],
  blue: [0x3ea2ff, 0x1c5fc7, 0x9bd5ff],
  red: [0xff5166, 0xae2138, 0xff9fab],
  purple: [0x8c60ff, 0x5231c2, 0xc6adff],
  grey: [0x6d6896, 0x433e6b, 0xa9a4cf],
} as const satisfies Record<string, Pal>;

/** Titre de jeu : police ronde épaisse, gros contour et ombre portée. */
export function hd(s: Phaser.Scene, x: number, y: number, str: string, size: number, color = '#ffffff', o: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  const k = Math.max(3, Math.round(size / 4.2));
  return text(s, x, y, str, size, color, {
    fontFamily: NUM, fontStyle: 'normal', stroke: '#14112a', strokeThickness: k,
    shadow: { offsetX: 0, offsetY: Math.max(2, Math.round(size / 9)), color: '#14112a', blur: 0, stroke: true, fill: true }, ...o,
  });
}

/** Volume biseauté : contour sombre, tranche en bas, face, reflet en haut. */
export function bevel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, p: Pal, lip = 6, out = 3) {
  g.fillStyle(OUT).fillRoundedRect(x - out, y - out, w + out * 2, h + lip + out * 2, r + out);
  g.fillStyle(p[1]).fillRoundedRect(x, y, w, h + lip, r);
  g.fillStyle(p[0]).fillRoundedRect(x, y, w, h, r);
  const hr = Math.min(r - 2, h * 0.18);
  g.fillStyle(p[2], 0.7).fillRoundedRect(x + 5, y + 4, w - 10, h * 0.36, Math.max(2, hr));
  g.fillStyle(p[0]).fillRoundedRect(x + 5, y + 4 + h * 0.2, w - 10, h * 0.16, Math.max(1, hr * 0.5));
  return g;
}

/** Grand panneau de fenêtre (bleu-violet, liseré clair). */
export function board(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) {
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x - 4, y + 6, w + 8, h + 10, 30);
  g.fillStyle(OUT).fillRoundedRect(x - 4, y - 4, w + 8, h + 14, 30);
  g.fillStyle(0x2a2270).fillRoundedRect(x, y, w, h + 6, 26);
  g.fillStyle(0x7d70ee).fillRoundedRect(x, y, w, h, 26);
  g.fillStyle(0x3d3399).fillRoundedRect(x + 5, y + 5, w - 10, h - 10, 22);
  g.fillStyle(0x4a3fb0).fillRoundedRect(x + 5, y + 5, w - 10, 46, { tl: 22, tr: 22, bl: 0, br: 0 });
  return g;
}

/** Creux (zone de contenu enfoncée dans un panneau). */
export function well(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 16, c = 0x241d66) {
  g.fillStyle(c).fillRoundedRect(x, y, w, h, r);
  g.fillStyle(0x000000, 0.28).fillRoundedRect(x, y, w, 6, { tl: r, tr: r, bl: 0, br: 0 });
  g.lineStyle(2, 0xffffff, 0.08).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, r);
  return g;
}

/** Bouton de jeu biseauté qui s'enfonce au toucher. */
export function gbtn(s: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, p: Pal, onTap: () => void, size = Math.round(h * 0.44)) {
  const c = s.add.container(x, y), g = s.add.graphics(), t = hd(s, 0, -3, label, size);
  c.add([g, t]);
  const draw = (down: boolean) => { g.clear(); const lip = down ? 2 : 7, dy = down ? 5 : 0; bevel(g, -w / 2, -h / 2 + dy - 3, w, h, Math.min(18, h / 2.6), p, lip); t.y = -3 + dy; };
  draw(false);
  c.setSize(w, h + 8).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => draw(true));
  c.on('pointerout', () => draw(false));
  c.on('pointerup', () => { draw(false); sfx.unlock(); sfx.play('click'); onTap(); });
  return { c, t, g };
}

/** Bouton « suivant » : libellé + trois chevrons pixel qui glissent (même contour que le texte). */
export function gbtnNext(s: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, p: Pal, onTap: () => void, size = Math.round(h * 0.44)) {
  const b = gbtn(s, x, y, w, h, label, p, onTap, size);
  const cw = 40, gap = 12, k = Math.max(0.8, h / 50) * 1.3, total = b.t.width + gap + cw * k;
  b.t.x = -total / 2 + b.t.width / 2;
  const ch: Phaser.GameObjects.Graphics[] = [], x0 = -total / 2 + b.t.width + gap;
  for (let i = 0; i < 3; i++) {
    const g = s.add.graphics(), cx = x0 + i * 10 * k + 4 * k, a = 7 * k, hh = 9 * k;
    const pts = [{ x: cx - a / 2, y: -hh }, { x: cx + a / 2, y: 0 }, { x: cx - a / 2, y: hh }];
    g.lineStyle(7 * k, OUT, 1).strokePoints(pts, false); g.lineStyle(3.4 * k, 0xffffff, 1).strokePoints(pts, false);
    g.y = -3; g.alpha = 0.3; b.c.add(g); ch.push(g);
    s.tweens.add({ targets: g, alpha: 1, x: 4 * k, duration: 520, yoyo: true, repeat: -1, delay: i * 150, ease: 'Sine.inOut' });
  }
  const dy = (v: number) => ch.forEach(g => (g.y = -3 + v));
  b.c.on('pointerdown', () => dy(5)); b.c.on('pointerup', () => dy(0)); b.c.on('pointerout', () => dy(0));
  return b;
}

/** Bandeau-ruban avec pointes repliées. */
export function ribbon(s: Phaser.Scene, cx: number, cy: number, w: number, h: number, p: Pal, label: string, size = Math.round(h * 0.5)) {
  const g = s.add.graphics(), x = cx - w / 2, y = cy - h / 2, tl = 30;
  const tail = (sx: number) => {
    const ax = sx < 0 ? x + 14 : x + w - 14, bx = ax + sx * tl, ty = y + 12, by = y + h + 12;
    g.fillStyle(OUT).fillPoints([{ x: ax, y: ty - 3 }, { x: bx - sx * 4, y: ty - 3 }, { x: bx + sx * -14, y: (ty + by) / 2 }, { x: bx - sx * 4, y: by + 3 }, { x: ax, y: by + 3 }], true);
    g.fillStyle(p[1]).fillPoints([{ x: ax, y: ty }, { x: bx, y: ty }, { x: bx - sx * 14 - sx * -4, y: (ty + by) / 2 }, { x: bx, y: by }, { x: ax, y: by }], true);
  };
  tail(-1); tail(1);
  bevel(g, x, y, w, h, 10, p, 5);
  const t = hd(s, cx, cy - 2, label, size);
  if (t.width > w - 30) t.setScale((w - 30) / t.width);
  return { g, t };
}

/** Bouton carré bleu avec chevron (retour). */
export function backBtn3(s: Phaser.Scene, x: number, y: number, go: () => void) {
  const b = gbtn(s, x, y, 50, 44, '', PAL.blue, go);
  const ic = s.add.graphics(); ic.lineStyle(6, OUT).beginPath().moveTo(5, -12).lineTo(-6, -2).lineTo(5, 8).strokePath();
  ic.lineStyle(4, 0xffffff).beginPath().moveTo(5, -12).lineTo(-6, -2).lineTo(5, 8).strokePath();
  b.c.add(ic);
  b.c.on('pointerdown', () => (ic.y = 5)); b.c.on('pointerup', () => (ic.y = 0)); b.c.on('pointerout', () => (ic.y = 0));
  return b;
}

/** Pastille ronde avec un nombre (compteur). */
export function badge(s: Phaser.Scene, x: number, y: number, str: string, c = 0xff3b55, r = 13) {
  const g = s.add.graphics(); g.fillStyle(OUT).fillCircle(x, y, r + 2.5); g.fillStyle(c).fillCircle(x, y, r); g.fillStyle(0xffffff, 0.35).fillEllipse(x, y - r * 0.45, r * 1.1, r * 0.5);
  const t = hd(s, x, y - 1, str, Math.round(r * 1.15));
  return { g, t };
}

/** Image ajustée à une taille max. */
export function fit(img: Phaser.GameObjects.Image, px: number) { img.setScale(px / Math.max(img.width, img.height)); return img; }

/** Compteur d'étoiles « jeu » : pilule sombre, grosse étoile qui déborde à gauche. */
export function starCounter(s: Phaser.Scene, rx: number, cy: number, label: string) {
  const t = hd(s, 0, cy - 1, label, 20, '#ffe27a').setOrigin(1, 0.5);
  const w = t.width + 50, x = rx - w, g = s.add.graphics();
  g.fillStyle(OUT).fillRoundedRect(x - 3, cy - 19, w + 6, 40, 20);
  g.fillStyle(0x2a2270).fillRoundedRect(x, cy - 16, w, 34, 17);
  g.fillStyle(0x3d3399).fillRoundedRect(x, cy - 16, w, 30, 15);
  t.setX(rx - 14); s.children.bringToTop(t);
  fit(s.add.image(x + 6, cy, 'star'), 38);
  return w;
}

/** Fond animé : dégradé de couleur, bandes diagonales qui défilent, halos. */
export function backdrop(s: Phaser.Scene, v: { x0: number; y0: number; VW: number; VH: number }, c = 0x5b3fd1) {
  const g = s.add.graphics();
  const dk = Phaser.Display.Color.IntegerToColor(c).darken(38).color, dd = Phaser.Display.Color.IntegerToColor(c).darken(52).color;
  g.fillGradientStyle(c, c, dd, dd, 1).fillRect(v.x0 - 40, v.y0 - 40, v.VW + 80, v.VH + 80);
  g.fillStyle(0xffffff, 0.06).fillCircle(v.x0 + v.VW * 0.15, v.y0 + v.VH * 0.1, v.VH * 0.5);
  g.fillStyle(dk, 0.5).fillCircle(v.x0 + v.VW * 0.9, v.y0 + v.VH * 1.05, v.VH * 0.6);
  const st = s.add.graphics(), step = 90, H = v.VH + 160;
  for (let x = -H; x < v.VW + H + step * 2; x += step) st.fillStyle(0xffffff, 0.035).fillPoints([{ x, y: 0 }, { x: x + 40, y: 0 }, { x: x + 40 - H, y: H }, { x: x - H, y: H }], true);
  st.setPosition(v.x0 - step, v.y0 - 80);
  s.tweens.add({ targets: st, x: v.x0, duration: 6000, repeat: -1 });
  // vignette
  const vg = s.add.graphics();
  vg.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.45, 0.45).fillRect(v.x0 - 40, v.y0 + v.VH * 0.55, v.VW + 80, v.VH * 0.45 + 40);
  return g;
}

/** Reflet brillant qui balaie une zone (masquée) de temps en temps. */
export function shine(s: Phaser.Scene, mask: Phaser.Display.Masks.GeometryMask, x: number, y: number, w: number, h: number, every = 2600) {
  const g = s.add.graphics().setMask(mask);
  g.fillStyle(0xffffff, 0.22).fillPoints([{ x: 0, y: 0 }, { x: 34, y: 0 }, { x: 34 - h * 0.4, y: h }, { x: -h * 0.4, y: h }], true);
  g.fillStyle(0xffffff, 0.12).fillPoints([{ x: 44, y: 0 }, { x: 56, y: 0 }, { x: 56 - h * 0.4, y: h }, { x: 44 - h * 0.4, y: h }], true);
  g.setPosition(x - 80, y);
  const tw = s.tweens.add({ targets: g, x: x + w + h * 0.4 + 20, duration: 900, ease: 'Sine.inOut', repeat: -1, repeatDelay: every, onRepeat: () => g.setX(x - 80) });
  return { g, tw };
}

/** Barre de progression en relief. */
export function gbar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, f: number, c = 0xffcc33) {
  g.fillStyle(OUT).fillRoundedRect(x - 2.5, y - 2.5, w + 5, h + 5, (h + 5) / 2);
  g.fillStyle(0x1a1550).fillRoundedRect(x, y, w, h, h / 2);
  if (f > 0) {
    const fw = Math.max(h, w * Math.min(1, f));
    g.fillStyle(c).fillRoundedRect(x, y, fw, h, h / 2);
    g.fillStyle(0xffffff, 0.4).fillRoundedRect(x + 3, y + 2, fw - 6, h * 0.3, h * 0.15);
  }
}

/* ---------- Ajouts « vitrine » : couleurs de rareté, lueurs douces, cartes, bouton avec icône ---------- */

/** Couleurs vives de rareté (face, tranche sombre, reflet). */
export const RARP: Record<'base' | 'commun' | 'rare' | 'epique' | 'legendaire' | 'pass', Pal> = {
  base: [0x9a94c8, 0x6b6596, 0xc9c3ee],
  commun: [0x4fb3f0, 0x2a73b0, 0x9fdcff],
  rare: [0xff9a3c, 0xc8621c, 0xffc98a],
  epique: [0xa66bff, 0x6a33c9, 0xd2b5ff],
  legendaire: [0x3fd67a, 0x1f8f4c, 0x9dffbf],
  pass: [0xff5d73, 0xae2138, 0xff9fab],
};

/** Textures douces générées une fois (lueur ronde, rayons, faisceau), à teinter. */
export function softTex(scene: Phaser.Scene) {
  const T = scene.textures;
  if (!T.exists('ch_glow')) {
    const c = T.createCanvas('ch_glow', 256, 256)!, x = c.getContext();
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); c.refresh();
  }
  if (!T.exists('ch_rays')) {
    const c = T.createCanvas('ch_rays', 512, 512)!, x = c.getContext();
    const g = x.createRadialGradient(256, 256, 20, 256, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, w = Math.PI / 22;
      x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 256, a - w, a + w); x.closePath(); x.fill();
    }
    c.refresh();
  }
  if (!T.exists('ch_beam')) {
    const c = T.createCanvas('ch_beam', 128, 256)!, x = c.getContext();
    const g = x.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(8, 256); x.lineTo(120, 256); x.lineTo(100, 0); x.lineTo(28, 0); x.closePath(); x.fill();
    const h = x.createLinearGradient(0, 0, 128, 0);
    h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 128, 256); c.refresh();
  }
}

/** Lueur douce teintée (mode additif). */
export function glowAt(s: Phaser.Scene, x: number, y: number, w: number, h: number, c: number, a = 0.5) {
  softTex(s);
  return s.add.image(x, y, 'ch_glow').setTint(c).setDisplaySize(w, h).setAlpha(a).setBlendMode(Phaser.BlendModes.ADD);
}

/** Carte de jeu : contour épais, tranche, liseré couleur, face violette, reflet en haut. */
export function card3(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, p: Pal, o: { face?: number; sel?: boolean; r?: number } = {}) {
  const r = o.r ?? 16;
  if (o.sel) g.fillStyle(0xffe27a).fillRoundedRect(x - 7, y - 7, w + 14, h + 20, r + 6);
  g.fillStyle(OUT).fillRoundedRect(x - 3, y - 3, w + 6, h + 12, r + 3);
  g.fillStyle(p[1]).fillRoundedRect(x, y, w, h + 6, r);
  g.fillStyle(p[0]).fillRoundedRect(x, y, w, h, r);
  g.fillStyle(o.face ?? 0x4a3fb0).fillRoundedRect(x + 5, y + 5, w - 10, h - 10, r - 4);
  g.fillStyle(0xffffff, 0.08).fillRoundedRect(x + 5, y + 5, w - 10, Math.min(34, h * 0.22), { tl: r - 4, tr: r - 4, bl: 0, br: 0 });
  g.fillStyle(p[2], 0.55).fillRoundedRect(x + 10, y + 2, w - 20, 3, 1.5);
  return g;
}

/** Bouton biseauté avec une icône (Bzz par défaut) à gauche du libellé. */
export function gbtnIco(s: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, p: Pal, onTap: () => void, size = Math.round(h * 0.42), icon = 'globule') {
  const b = gbtn(s, x, y, w, h, label, p, onTap, size);
  const ic = fit(s.add.image(0, -3, icon), Math.round(h * 0.5));
  b.c.add(ic);
  b.t.x = ic.displayWidth / 2 + 2; ic.x = b.t.x - b.t.width / 2 - ic.displayWidth / 2 - 4;
  b.c.on('pointerdown', () => (ic.y = 2)); b.c.on('pointerup', () => (ic.y = -3)); b.c.on('pointerout', () => (ic.y = -3));
  return b;
}

/** Pastille (puce) biseautée avec texte. */
export function chip(s: Phaser.Scene, cx: number, cy: number, label: string, p: Pal, size = 13, minW = 0) {
  const g = s.add.graphics(), t = hd(s, cx, cy - 1, label, size), w = Math.max(minW, t.width + 18), h = size + 12;
  bevel(g, cx - w / 2, cy - h / 2, w, h, Math.min(10, h / 2.4), p, 3);
  s.children.bringToTop(t);
  return { g, t, w };
}

/** Marge entre le bord d'une fenêtre et sa croix (identique partout). */
export const CLOSE_PAD = 14;
/** Croix d'une fenêtre : toujours DANS le cadre, au coin haut-droit, à CLOSE_PAD du bord. */
export function closeIn(s: Phaser.Scene, x0: number, y0: number, w: number, go: () => void) {
  return closeBtn3(s, x0 + w - CLOSE_PAD - 23, y0 + CLOSE_PAD + 24, go);
}
/** Bouton « fermer » rouge avec une croix dessinée. */
export function closeBtn3(s: Phaser.Scene, x: number, y: number, go: () => void) {
  const b = gbtn(s, x, y, 46, 42, '', PAL.red, go);
  const ic = s.add.graphics();
  for (const [w, c] of [[7, OUT], [4, 0xffffff]] as const) ic.lineStyle(w, c).beginPath().moveTo(-7, -10).lineTo(7, 4).moveTo(7, -10).lineTo(-7, 4).strokePath();
  b.c.add(ic);
  b.c.on('pointerdown', () => (ic.y = 5)); b.c.on('pointerup', () => (ic.y = 0)); b.c.on('pointerout', () => (ic.y = 0));
  return b;
}
