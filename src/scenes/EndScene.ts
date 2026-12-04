import Phaser from 'phaser';
import { W, T, C } from '../config';
import { ALL_LEVELS, LEVELS, rankOf } from '../data/levels';
import { save } from '../save';
import { text, panel, button, starfield } from '../ui';

interface EndData { id: string; result: string; score: number; record: boolean; stars: boolean[]; t: number; cracks: number; bites: number; livesLost: number }

const TITLES: Record<string, [string, string]> = {
  win: ['NUIT RÉUSSIE !', T.green],
  splat: ['SPLAT', T.pink],
  baby: ['OUINNNN', T.sky],
  timeout: ['6h00… raté', T.gold],
};

export class EndScene extends Phaser.Scene {
  constructor() { super('End'); }

  create(d: EndData) {
    const L = ALL_LEVELS.find(l => l.id === d.id)!, idx = LEVELS.indexOf(L);
    starfield(this);
    panel(this, 50, 120, W - 100, 720, C.panel);
    const icon = d.result === 'win' ? L.icon : d.result === 'baby' ? 'baby' : 'splat';
    this.add.image(W / 2, 200, icon).setScale(2.4);

    let y = 280;
    if (L.infinite) {
      text(this, W / 2, y, 'SPLAT', 46, T.pink); y += 56;
      const s = Math.floor(d.t);
      text(this, W / 2, y, `Tu as tenu ${Math.floor(s / 60)} min ${s % 60} s.`, 19, T.white); y += 70;
      text(this, W / 2, y, d.score.toLocaleString('fr-FR'), 56, T.gold); y += 52;
      if (d.record) { text(this, W / 2, y, 'NOUVEAU RECORD !', 20, T.green); y += 36; }
      text(this, W / 2, y, rankOf(d.score), 22, T.rose); y += 54;
      text(this, W / 2, y, `Craquages : ${d.cracks} · Piqûres : ${d.bites}`, 17, T.dim); y += 30;
      text(this, W / 2, y, `Record : ${save.best.toLocaleString('fr-FR')}`, 17, T.dim);
    } else {
      const [title, col] = TITLES[d.result] || ['Fin', T.white];
      text(this, W / 2, y, title, 42, col); y += 50;
      const subs: Record<string, string> = {
        win: L.win || '', splat: "Une claque bien placée. C'était beau pourtant.",
        baby: 'Le bébé est réveillé. Toute la maison est debout.', timeout: "Le réveil sonne et l'objectif n'est pas atteint.",
      };
      const sub = text(this, W / 2, y, subs[d.result] || '', 18, T.white, { wordWrap: { width: W - 160 } }).setOrigin(0.5, 0);
      y += sub.height + 46;
      d.stars.forEach((on, i) => {
        const st = this.add.image(W / 2 - 70 + i * 70, y, on ? 'star' : 'star_off').setScale(0.1);
        this.tweens.add({ targets: st, scale: 1.6, duration: 260, delay: 200 + i * 220, ease: 'Back.out' });
      });
      y += 60;
      L.stars!.forEach((s, i) => {
        text(this, 100, y + i * 32, d.stars[i] ? 'OK' : '—', 16, d.stars[i] ? T.green : T.pink).setOrigin(0, 0.5);
        text(this, 140, y + i * 32, s, 17, d.stars[i] ? T.white : T.dim).setOrigin(0, 0.5);
      });
      y += 3 * 32 + 26;
      text(this, W / 2, y, d.score.toLocaleString('fr-FR'), 40, T.gold); y += 40;
      text(this, W / 2, y, `Craquages : ${d.cracks} · Piqûres : ${d.bites} · Vies perdues : ${d.livesLost}`, 15, T.dim);
    }

    let by = 700;
    if (d.result === 'win' && idx >= 0 && idx < LEVELS.length - 1) {
      button(this, W / 2, 640, 'Nuit suivante', () => this.scene.start('Brief', { id: LEVELS[idx + 1].id }), { w: 320, h: 58, size: 22, fill: 0x7dffa8, shadow: 0x3fae6a });
      by = 718;
    }
    button(this, W / 2, by, 'Rejouer', () => this.scene.start('Game', { id: L.id }), { w: 320, h: 58, size: 22 });
    button(this, W / 2, by + 80, 'Menu', () => this.scene.start('Menu'), { w: 200, h: 46, size: 18, fill: C.border, shadow: 0x26214a, color: T.white });
  }
}
