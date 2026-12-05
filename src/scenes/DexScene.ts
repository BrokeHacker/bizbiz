import Phaser from 'phaser';
import { T } from '../config';
import { DEX, BASE, dzName, dzCss, dzDesc, type Dz } from '../data/diseases';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { text, fadeIn, keys } from '../ui';
import { hd, PAL, backdrop, backBtn3, card3, well, glowAt } from '../ui3';
import { music } from '../music';
import { topRight } from './ShopScene';

/** Repère de la maquette (comme l'écran Champions), mis à l'échelle de l'écran. */
const DW = 844, DH = 390;

/** Maladex : la collection des 6 maladies et de leurs 15 mutations. */
export class DexScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Dex'); }

  create() {
    responsiveMenu(this); fadeIn(this); music.play();
    const v = view(this);
    backdrop(this, v, 0x3f8a4a);
    const k = Math.min(v.VW / DW, v.VH / DH), first = this.children.list.length;
    const back = () => this.scene.start('Menu');

    // Barre du haut : retour, titre, compteur (même place que sur les autres écrans)
    const found = DEX.filter(d => save.dex[d.id]).length;
    const ps = hd(this, 22 + 6 * 80 + 5 * 8, 76, `Pseudo : ${save.pseudo || '—'}  ✎`, 12, '#d9f5ff').setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
    ps.on('pointerup', () => {
      const p = (window.prompt('Ton pseudo :', save.pseudo) || '').trim().slice(0, 14);
      if (p) { save.pseudo = p; persist(); ps.setText(`Pseudo : ${p}  ✎`); }
    });

    // Grille à gauche : maladies, puis mutations
    const X = 22, CW = 80, CH = 52, GAP = 8, COLS = 6, GW = COLS * CW + (COLS - 1) * GAP;
    const cells: { d: Dz; g: Phaser.GameObjects.Graphics; x: number; y: number }[] = [];
    let sel: Dz | null = null;
    const drawCell = (c: typeof cells[0]) => {
      const got = !!save.dex[c.d.id]; c.g.clear();
      card3(c.g, c.x, c.y, CW, CH - 6, got ? PAL.green : PAL.purple, { face: got ? 0x2e6b35 : 0x2a2270, sel: sel === c.d, r: 12 });
    };
    const label = (y: number, s: string) => hd(this, X + 2, y, s, 12, '#d9d3ff').setOrigin(0, 0.5);
    label(76, 'MALADIES · 6');
    label(166, 'MUTATIONS · 15');
    DEX.forEach((d, i) => {
      const j = i < 6 ? i : i - 6, row = i < 6 ? 0 : 1 + Math.floor(j / COLS), col = j % COLS;
      const x = X + col * (CW + GAP), y = row === 0 ? 88 : 178 + (row - 1) * (CH + GAP);
      const c = { d, g: this.add.graphics(), x, y }; cells.push(c); drawCell(c);
      const got = !!save.dex[d.id], cx = x + CW / 2, cy = y + (CH - 6) / 2;
      if (got) {
        this.add.image(cx - 22, cy, 'germ_w').setScale(0.5).setTint(BASE[d.fx[0]].color);
        if (d.fx[1]) this.add.image(cx - 14, cy + 9, 'germ_w').setScale(0.3).setTint(BASE[d.fx[1]].color);
        const t = hd(this, cx + 12, cy, dzName(d), 10, dzCss(d), { wordWrap: { width: 46 }, align: 'center' });
        if (t.height > CH - 14) t.setScale((CH - 14) / t.height);
      } else hd(this, cx, cy, '?', 22, '#8a7fd6');
      this.add.zone(x, y, CW, CH - 6).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => { sel = d; cells.forEach(drawCell); show(d); });
    });

    // Fiche à droite
    const FX = X + GW + 18, FW = DW - 18 - FX, FY = 66, FH = DH - 18 - FY;
    const fg = this.add.graphics(); card3(fg, FX, FY, FW, FH, PAL.green, { face: 0x2a2270, r: 20 });
    well(fg, FX + 16, FY + 16, FW - 32, 104, 16, 0x1a1550);
    const glow = glowAt(this, FX + FW / 2, FY + 68, FW, 130, 0x5fd63b, 0.35);
    const detail = this.add.container(0, 0);
    const show = (d: Dz | null) => {
      detail.removeAll(true);
      const cx = FX + FW / 2, add = <G extends Phaser.GameObjects.GameObject>(o: G) => { detail.add(o); return o; };
      if (!d) {
        add(hd(this, cx, FY + 68, '?', 48, '#8a7fd6'));
        add(text(this, cx, FY + 160, 'Touche une case pour voir la maladie.', 14, '#e4def9', { wordWrap: { width: FW - 40 }, align: 'center' }));
        glow.setTint(0x5fd63b); return;
      }
      const got = !!save.dex[d.id];
      glow.setTint(got ? BASE[d.fx[0]].color : 0x8a7fd6);
      if (got) {
        add(this.add.image(cx - (d.fx[1] ? 14 : 0), FY + 64, 'germ_w').setScale(1.4).setTint(BASE[d.fx[0]].color));
        if (d.fx[1]) add(this.add.image(cx + 22, FY + 84, 'germ_w').setScale(0.8).setTint(BASE[d.fx[1]].color));
        add(hd(this, cx, FY + 146, dzName(d), 20, dzCss(d), { wordWrap: { width: FW - 40 }, align: 'center' }));
        add(text(this, cx, FY + 172, dzDesc(d), 13, '#ffffff', { wordWrap: { width: FW - 40 }, lineSpacing: 3, align: 'center' }).setOrigin(0.5, 0));
      } else {
        add(hd(this, cx, FY + 68, '?', 48, '#8a7fd6'));
        add(hd(this, cx, FY + 146, d.fx.length > 1 ? 'Mutation inconnue' : 'Pas encore attrapée', 18, '#ffe27a'));
        if (d.fx.length > 1) add(text(this, cx, FY + 172, 'Croise ' + d.fx.map(f => BASE[f].short.toLowerCase()).join(' et ') + '…', 13, '#e4def9', { wordWrap: { width: FW - 40 }, align: 'center' }).setOrigin(0.5, 0));
      }
    };
    show(null);

    // Tout dans une racine mise à l'échelle et centrée
    const made = this.children.list.slice(first);
    const root = this.add.container(v.x0 + (v.VW - DW * k) / 2, v.y0 + (v.VH - DH * k) / 2).setScale(k);
    root.add(made as Phaser.GameObjects.GameObject[]);
    backBtn3(this, v.x0 + 49, v.y0 + 34, back);
    text(this, v.x0 + 86, v.y0 + 34, 'MALADEX', 26, T.gold).setOrigin(0, 0.5);
    topRight(this, v, `${found} / ${DEX.length}`);
    keys(this, back, back);
  }
}
