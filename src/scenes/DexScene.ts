import Phaser from 'phaser';
import { W, T, C } from '../config';
import { DEX, BASE, dzName, dzCss, dzDesc, type Dz } from '../data/diseases';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { Painter } from '../pixel/painter';
import { text, panel, button, starfield, fadeIn, keys, SECONDARY } from '../ui';
import { music } from '../music';

/** Maladex : la collection des 6 maladies et de leurs 15 mutations. */
export class DexScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Dex'); }

  create() {
    responsiveMenu(this); fadeIn(this); starfield(this); music.play();
    const v = view(this), Y0 = v.y0, pw = Math.min(v.VW - 36, 900);
    panel(this, W / 2 - pw / 2, Y0 + 14, pw, v.VH - 28, C.panel);
    const found = DEX.filter(d => save.dex[d.id]).length;
    text(this, W / 2, Y0 + 46, 'MALADEX', 30, T.green);
    text(this, W / 2, Y0 + 78, `${found}/${DEX.length} découvertes · pique deux malades différents pour muter`, 14, T.dim);
    const ps = text(this, W / 2, Y0 + 102, `Pseudo : ${save.pseudo || '—'}  ✎`, 15, T.ice).setInteractive({ useHandCursor: true });
    ps.on('pointerup', () => {
      const p = (window.prompt('Ton pseudo :', save.pseudo) || '').trim().slice(0, 14);
      if (p) { save.pseudo = p; persist(); ps.setText(`Pseudo : ${p}  ✎`); }
    });

    const detail = this.add.container(0, 0);
    const show = (d: Dz | null) => {
      detail.removeAll(true);
      const g = this.add.graphics(); const p = new Painter(g);
      p.g.fillStyle(0x241d66).fillRoundedRect(W / 2 - pw / 2 + 26, Y0 + 452, pw - 52, 108, 14).fillStyle(0x000000, 0.25).fillRoundedRect(W / 2 - pw / 2 + 26, Y0 + 452, pw - 52, 6, { tl: 14, tr: 14, bl: 0, br: 0 }); detail.add(g);
      if (!d) { detail.add(text(this, W / 2, Y0 + 506, 'Touche une case pour voir la maladie.', 15, T.dim)); return; }
      if (!save.dex[d.id]) { detail.add(text(this, W / 2, Y0 + 506, d.fx.length > 1 ? 'Mutation inconnue. Croise ' + d.fx.map(f => BASE[f].short.toLowerCase()).join(' et ') + '…' : 'Pas encore attrapée.', 15, T.dim, { wordWrap: { width: pw - 90 } })); return; }
      detail.add(text(this, W / 2, Y0 + 476, dzName(d), 20, dzCss(d)));
      detail.add(text(this, W / 2, Y0 + 496, dzDesc(d), 14, T.white, { wordWrap: { width: pw - 90 }, lineSpacing: 3 }).setOrigin(0.5, 0));
    };

    const cols = 6, cw = 136, ch = 72, x0 = W / 2 - (cols - 1) * cw / 2, y0 = Y0 + 160;
    DEX.forEach((d, i) => {
      const cx = x0 + (i % cols) * cw, cy = y0 + Math.floor(i / cols) * ch + (i >= 6 ? 22 : 0), got = !!save.dex[d.id];
      const g = this.add.graphics(); const p = new Painter(g);
      p.g.fillStyle(0x14112a).fillRoundedRect(cx - 67, cy - 35, 134, 74, 13).fillStyle(got ? 0x2e9120 : 0x2a2270).fillRoundedRect(cx - 64, cy - 32, 128, 68, 10).fillStyle(got ? 0x5fd63b : 0x4a3fb0).fillRoundedRect(cx - 64, cy - 32, 128, 62, 10);
      if (i === 6) text(this, W / 2, cy - 44, 'MUTATIONS', 12, T.dim);
      if (got) {
        this.add.image(cx - 42, cy - 4, 'germ_w').setScale(0.65).setTint(BASE[d.fx[0]].color);
        if (d.fx[1]) this.add.image(cx - 32, cy + 10, 'germ_w').setScale(0.4).setTint(BASE[d.fx[1]].color);
        text(this, cx + 12, cy, dzName(d), 12, dzCss(d), { wordWrap: { width: 80 }, align: 'center' });
      } else text(this, cx, cy, '?', 26, '#3d3762');
      const z = this.add.zone(cx - 64, cy - 32, 128, 64).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => show(d));
    });
    show(null);

    const back = () => this.scene.start('Menu');
    button(this, W / 2 - pw / 2 + 74, Y0 + 46, '‹ Retour', back, { w: 112, h: 42, size: 17, ...SECONDARY });
    keys(this, back, back);
  }
}
