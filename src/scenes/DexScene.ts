import Phaser from 'phaser';
import { W, T, C } from '../config';
import { DEX, BASE, dzName, dzCss, dzDesc, type Dz } from '../data/diseases';
import { responsiveMenu } from '../view';
import { save, persist } from '../save';
import { Painter } from '../pixel/painter';
import { text, panel, button, starfield, fadeIn, keys, SECONDARY } from '../ui';
import { music } from '../music';

/** Maladex : la collection des 6 maladies et de leurs 15 mutations. */
export class DexScene extends Phaser.Scene {
  constructor() { super('Dex'); }

  create() {
    responsiveMenu(this); fadeIn(this); starfield(this); music.play();
    panel(this, 30, 30, W - 60, 900, C.panel);
    const found = DEX.filter(d => save.dex[d.id]).length;
    text(this, W / 2, 74, 'MALADEX', 34, T.green);
    text(this, W / 2, 112, `${found}/${DEX.length} découvertes · pique deux malades différents pour muter`, 14, T.dim);
    const ps = text(this, W / 2, 140, `Pseudo : ${save.pseudo || '—'}  ✎`, 15, T.ice).setInteractive({ useHandCursor: true });
    ps.on('pointerup', () => {
      const p = (window.prompt('Ton pseudo :', save.pseudo) || '').trim().slice(0, 14);
      if (p) { save.pseudo = p; persist(); ps.setText(`Pseudo : ${p}  ✎`); }
    });

    const detail = this.add.container(0, 0);
    const show = (d: Dz | null) => {
      detail.removeAll(true);
      const g = this.add.graphics(); const p = new Painter(g);
      p.rrect(56, 744, W - 112, 100, 12, 0x0e0c20); detail.add(g);
      if (!d) { detail.add(text(this, W / 2, 794, 'Touche une case pour voir la maladie.', 15, T.dim)); return; }
      if (!save.dex[d.id]) { detail.add(text(this, W / 2, 794, d.fx.length > 1 ? 'Mutation inconnue. Croise ' + d.fx.map(f => BASE[f].short.toLowerCase()).join(' et ') + '…' : 'Pas encore attrapée.', 15, T.dim, { wordWrap: { width: W - 150 } })); return; }
      detail.add(text(this, W / 2, 772, dzName(d), 20, dzCss(d)));
      detail.add(text(this, W / 2, 796, dzDesc(d), 14, T.white, { wordWrap: { width: W - 150 }, lineSpacing: 3 }).setOrigin(0.5, 0));
    };

    const cw = 172, ch = 82, x0 = W / 2 - cw, y0 = 196;
    DEX.forEach((d, i) => {
      const cx = x0 + (i % 3) * cw, cy = y0 + Math.floor(i / 3) * ch, got = !!save.dex[d.id];
      const g = this.add.graphics(); const p = new Painter(g);
      p.rrect(cx - 80, cy - 36, 160, 74, 10, got ? 0x1a2a14 : 0x141226);
      if (i === 6) text(this, W / 2, cy - 50, 'MUTATIONS', 12, T.dim);
      if (got) {
        this.add.image(cx - 50, cy - 4, 'germ_w').setScale(0.75).setTint(BASE[d.fx[0]].color);
        if (d.fx[1]) this.add.image(cx - 38, cy + 10, 'germ_w').setScale(0.45).setTint(BASE[d.fx[1]].color);
        text(this, cx + 14, cy, dzName(d), 13, dzCss(d), { wordWrap: { width: 96 }, align: 'center' });
      } else text(this, cx, cy, '?', 26, '#3d3762');
      const z = this.add.zone(cx - 80, cy - 36, 160, 74).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => show(d));
    });
    show(null);

    const back = () => this.scene.start('Menu');
    button(this, W / 2, 890, 'Retour', back, { w: 200, h: 48, size: 18, ...SECONDARY });
    keys(this, back, back);
  }
}
