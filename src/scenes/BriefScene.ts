import Phaser from 'phaser';
import { W, T, C } from '../config';
import { ALL_LEVELS, LEVELS, THROW } from '../data/levels';
import { World } from '../game/world';
import { save } from '../save';
import { text, panel, button, starfield } from '../ui';

export class BriefScene extends Phaser.Scene {
  constructor() { super('Brief'); }

  create(data: { id: string }) {
    const L = ALL_LEVELS.find(l => l.id === data.id) || LEVELS[0];
    const idx = LEVELS.indexOf(L);
    starfield(this);
    panel(this, 40, 60, W - 80, 820, C.panel);

    this.add.image(W / 2, 130, L.icon).setScale(2.4);
    text(this, W / 2, 196, idx >= 0 ? `NUIT ${idx + 1}` : 'MODE INFINI', 16, T.dim);
    text(this, W / 2, 230, L.name, 34, T.gold);
    let y = 270;
    const rule = text(this, W / 2, y, L.rule, 18, T.white, { wordWrap: { width: W - 140 }, lineSpacing: 6 }).setOrigin(0.5, 0);
    y += rule.height + 26;

    const obj = L.objText(new World(L));
    text(this, W / 2, y, 'Objectif : ' + obj, 18, T.gold, { wordWrap: { width: W - 140 } }).setOrigin(0.5, 0);
    y += 52;

    if (L.throws.length) {
      text(this, W / 2, y, 'Ils peuvent te lancer :', 16, T.dim); y += 40;
      const n = L.throws.length, step = 110, x0 = W / 2 - (n - 1) * step / 2;
      L.throws.forEach((t, i) => {
        const tex = this.textures.get(t).getSourceImage() as HTMLCanvasElement;
        this.add.image(x0 + i * step, y, t).setScale(44 / Math.max(tex.width, tex.height));
        text(this, x0 + i * step, y + 38, THROW[t].name, 14, T.ice);
      });
      y += 66;
      text(this, W / 2, y, `${L.ammo} objets chacun · suis la ligne rouge !`, 15, T.rose); y += 40;
    }

    if (L.stars) {
      L.stars.forEach((s, i) => {
        this.add.image(110, y + i * 36, (save.stars[L.id] || 0) > i ? 'star' : 'star_off').setScale(0.75);
        text(this, 136, y + i * 36, s, 17, T.white).setOrigin(0, 0.5);
      });
    } else {
      text(this, W / 2, y, 'Record actuel : ' + save.best.toLocaleString('fr-FR'), 18, T.gold);
    }

    button(this, W / 2, 770, "C'EST PARTI !", () => this.scene.start('Game', { id: L.id }), { w: 340, h: 64, size: 26 });
    button(this, W / 2, 848, 'Retour', () => this.scene.start('Menu'), { w: 200, h: 46, size: 18, fill: C.border, shadow: 0x26214a, color: T.white });
  }
}
