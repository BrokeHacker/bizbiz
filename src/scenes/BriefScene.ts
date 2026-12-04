import Phaser from 'phaser';
import { W, T, C } from '../config';
import { ALL_LEVELS, LEVELS, THROW } from '../data/levels';
import { World } from '../game/world';
import { responsiveMenu } from '../view';
import { save } from '../save';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, panel, button, starfield, fadeIn, keys, SECONDARY } from '../ui';

/**
 * Briefing d'une nuit : de haut en bas, ce qu'il faut savoir dans l'ordre où on en a besoin.
 * Titre → règle → objectif (encadré) → objets lancés → étoiles. Boutons ancrés en bas.
 */
export class BriefScene extends Phaser.Scene {
  constructor() { super('Brief'); }

  create(data: { id: string }) {
    const L = ALL_LEVELS.find(l => l.id === data.id) || LEVELS[0];
    const idx = LEVELS.indexOf(L);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play();
    panel(this, 40, 50, W - 80, 850, C.panel);

    this.add.image(W / 2, 112, L.icon).setScale(2.2);
    text(this, W / 2, 168, idx >= 0 ? `NUIT ${idx + 1}` : 'MODE INFINI', 15, T.dim);
    text(this, W / 2, 202, L.name, 34, T.gold);
    let y = 240;
    const rule = text(this, W / 2, y, L.rule, 17, T.white, { wordWrap: { width: W - 150 }, lineSpacing: 5 }).setOrigin(0.5, 0);
    y += rule.height + 22;

    // Objectif mis en avant dans un encadré
    const box = this.add.graphics(); const p = new Painter(box);
    const obj = text(this, W / 2, y + 16, L.objText(new World(L)), 18, T.gold, { wordWrap: { width: W - 180 } }).setOrigin(0.5, 0);
    const bh = obj.height + 32;
    p.rrect(70, y - 3, W - 140, bh + 6, 12, C.gold); p.rrect(73, y, W - 146, bh, 10, 0x2a2412);
    y += bh + 26;

    if (L.throws.length) {
      text(this, W / 2, y, `Ils peuvent te lancer (${L.ammo} chacun) :`, 15, T.dim); y += 40;
      const n = L.throws.length, step = Math.min(110, (W - 160) / n), x0 = W / 2 - (n - 1) * step / 2;
      L.throws.forEach((t, i) => {
        const tex = this.textures.get(t).getSourceImage() as HTMLCanvasElement;
        this.add.image(x0 + i * step, y, t).setScale(40 / Math.max(tex.width, tex.height));
        text(this, x0 + i * step, y + 34, THROW[t].name, 13, T.ice);
      });
      y += 72;
    }

    if (L.stars) {
      L.stars.forEach((s, i) => {
        const got = (save.stars[L.id] || 0) > i;
        this.add.image(150, y + i * 34, got ? 'star' : 'star_off').setScale(0.6);
        text(this, 178, y + i * 34, s, 17, got ? T.white : T.dim).setOrigin(0, 0.5);
      });
    } else if (save.best) {
      text(this, W / 2, y, 'Record : ' + save.best.toLocaleString('fr-FR'), 18, T.gold);
    }

    const go = () => this.scene.start('Game', { id: L.id });
    const back = () => this.scene.start('Menu');
    button(this, W / 2, 776, 'JOUER', go, { w: 400, h: 64, size: 26 });
    button(this, W / 2, 856, 'Retour', back, { w: 192, h: 48, size: 18, ...SECONDARY });
    keys(this, go, back);
  }
}
