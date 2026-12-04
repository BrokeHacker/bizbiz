import Phaser from 'phaser';
import { W, T, C } from '../config';
import { ALL_LEVELS, LEVELS, rankOf } from '../data/levels';
import { responsiveMenu } from '../view';
import { save } from '../save';
import { music } from '../music';
import { text, panel, button, starfield, fadeIn, keys, divider, SECONDARY } from '../ui';

interface EndData { id: string; result: string; score: number; record: boolean; stars: boolean[]; t: number; cracks: number; bites: number; livesLost: number }

const TITLE: Record<string, [string, string]> = {
  win: ['NUIT RÉUSSIE !', T.green],
  splat: ['SPLAT !', T.pink],
  baby: ['OUINNNN !', T.sky],
  timeout: ['6 h 00… raté', T.gold],
};
const SUB: Record<string, string> = {
  splat: "Une claque bien placée. C'était beau pourtant.",
  baby: 'Le bébé est réveillé. Toute la maison est debout.',
  timeout: "Le réveil sonne, l'objectif n'est pas atteint.",
};

/**
 * Écran de fin. Mise en page en trois blocs fixes, sans chevauchement possible :
 *   1. verdict (icône, titre, phrase)   y 140 → 300
 *   2. résultat (étoiles ou rang)       y 330 → 560
 *   3. score                            y 580 → 660
 *   + boutons ancrés en bas             y 740 / 822
 */
export class EndScene extends Phaser.Scene {
  constructor() { super('End'); }

  create(d: EndData) {
    const L = ALL_LEVELS.find(l => l.id === d.id)!, idx = LEVELS.indexOf(L);
    const won = d.result === 'win', hasNext = won && idx >= 0 && idx < LEVELS.length - 1;
    responsiveMenu(this, d); fadeIn(this); starfield(this);
    this.time.delayedCall(won ? 700 : 300, () => music.play());
    panel(this, 40, 70, W - 80, 820, C.panel);

    /* 1. Verdict */
    const icon = won ? L.icon : d.result === 'baby' ? 'baby' : 'splat';
    const ic = this.add.image(W / 2, 150, icon).setScale(0.5);
    this.tweens.add({ targets: ic, scale: 2.2, duration: 320, ease: 'Back.out' });
    const [title, col] = L.infinite ? ['SPLAT !', T.pink] : TITLE[d.result] || ['Fin', T.white];
    text(this, W / 2, 222, title, 40, col);
    const s = Math.floor(d.t);
    const sub = L.infinite ? `Tu as tenu ${Math.floor(s / 60)} min ${s % 60} s.` : won ? L.win || '' : SUB[d.result] || '';
    text(this, W / 2, 268, sub, 17, T.dim, { wordWrap: { width: W - 180 }, lineSpacing: 4 }).setOrigin(0.5, 0);

    /* 2. Résultat */
    if (L.infinite) {
      text(this, W / 2, 390, rankOf(d.score), 26, T.rose);
      if (d.record) {
        const r = text(this, W / 2, 440, 'NOUVEAU RECORD !', 20, T.green);
        this.tweens.add({ targets: r, scale: 1.12, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else text(this, W / 2, 440, `Record : ${save.best.toLocaleString('fr-FR')}`, 18, T.dim);
      text(this, W / 2, 500, `${d.cracks} craquage${d.cracks > 1 ? 's' : ''} · ${d.bites} piqûre${d.bites > 1 ? 's' : ''}`, 16, T.dim);
    } else {
      d.stars.forEach((on, i) => {
        const st = this.add.image(W / 2 - 84 + i * 84, 360, on ? 'star' : 'star_off').setScale(0);
        this.tweens.add({ targets: st, scale: 1.7, duration: 280, delay: 250 + i * 200, ease: 'Back.out' });
      });
      L.stars!.forEach((label, i) => {
        const y = 436 + i * 38, on = d.stars[i];
        this.add.image(150, y, on ? 'star' : 'star_off').setScale(0.6);
        text(this, 178, y, label, 18, on ? T.white : '#6b6596').setOrigin(0, 0.5);
      });
    }
    divider(this, 572);

    /* 3. Score (compte à rebours animé) */
    text(this, W / 2, 604, 'SCORE', 15, T.dim);
    const sc = text(this, W / 2, 646, '0', 46, T.gold);
    const counter = { v: 0 };
    this.tweens.add({ targets: counter, v: d.score, duration: 700, delay: 200, ease: 'Cubic.out', onUpdate: () => sc.setText(Math.round(counter.v).toLocaleString('fr-FR')) });
    if (!L.infinite) text(this, W / 2, 688, `${d.cracks} craquage${d.cracks > 1 ? 's' : ''} · ${d.bites} piqûre${d.bites > 1 ? 's' : ''} · ${d.livesLost} vie${d.livesLost > 1 ? 's' : ''} perdue${d.livesLost > 1 ? 's' : ''}`, 15, T.dim);

    /* Boutons */
    const replay = () => this.scene.start('Game', { id: L.id });
    const menu = () => this.scene.start('Menu');
    if (hasNext) {
      const next = () => this.scene.start('Brief', { id: LEVELS[idx + 1].id });
      button(this, W / 2, 752, 'NUIT SUIVANTE', next, { w: 400, h: 62, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a });
      button(this, W / 2 - 104, 834, 'Rejouer', replay, { w: 192, h: 48, size: 18, ...SECONDARY });
      button(this, W / 2 + 104, 834, 'Menu', menu, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, next, menu);
    } else {
      button(this, W / 2, 752, 'REJOUER', replay, { w: 400, h: 62, size: 24 });
      button(this, W / 2, 834, 'Menu', menu, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, replay, menu);
    }
  }
}
