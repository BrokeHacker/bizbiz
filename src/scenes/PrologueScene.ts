import Phaser from 'phaser';
import { T } from '../config';
import { view, responsiveMenu } from '../view';
import { sfx } from '../audio';
import { text, fadeIn, button } from '../ui';
import { authChosen } from '../net/account';
import { save, persist } from '../save';

/** Vrai si le prologue vient d'être vu dans cette session : on évite alors d'enchaîner avec la roue du jour. */
export const prologueState = { now: false };

const LINES = [
  'Laboratoire n°7.\nOn y étudie les moustiques.\nTrès, très sérieusement.',
  'Patrick, lui, a une idée.\nUne idée géniale.\nUn peu idiote aussi.',
  'BZZZ ! Patrick s\'évade !\nLes chercheurs, eux,\nregardent leur café.',
  'Sa mission : ne transmettre\nque des maladies drôles.\nFou rire, hoquet, bâillements…',
];

/** Prologue : l'évasion de Patrick en 4 images. Vu une seule fois ; toucher pour avancer, « Passer » pour sauter. */
export class PrologueScene extends Phaser.Scene {
  landscapeReady = true;
  private i = 0;
  private leaving = false;
  private busy = false;
  constructor() { super('Prologue'); }

  create() {
    this.i = 0; this.leaving = false; this.busy = false;
    responsiveMenu(this); fadeIn(this);
    const v = view(this), W = v.VW, H = v.y1 - v.y0;
    this.add.rectangle(v.x0 + W / 2, v.y0 + H / 2, W + 8, H + 8, 0x0b0d1a).setDepth(-3);
    // Paysage : l'image nette à gauche (pleine hauteur, jamais coupée), le texte et les boutons à droite.
    const pad = 12, S = Math.min(H - pad * 2, W * 0.56), pcx = v.x0 + pad + S / 2, pcy = v.y0 + H / 2;
    const px0 = v.x0 + pad * 2 + S, px1 = v.x1 - pad, tcx = (px0 + px1) / 2, tw = px1 - px0 - 8;
    this.add.rectangle(pcx, pcy, S + 4, S + 4, 0x0b0d1a).setStrokeStyle(4, 0xffd23f).setDepth(-2);
    const pic = this.add.image(pcx, pcy, 'pro1').setDepth(-1);
    const fit = () => pic.setScale(S / pic.width);
    fit();
    const cap = text(this, tcx, pcy - H * 0.08, LINES[0], 26, T.white, { wordWrap: { width: tw } }).setDepth(4);
    const dots = this.add.graphics().setDepth(4);
    const drawDots = () => { dots.clear(); for (let k = 0; k < 4; k++) { dots.fillStyle(k === this.i ? 0xffd23f : 0x6b6596, 1); dots.fillCircle(tcx - 36 + k * 24, pcy + H * 0.12, 6); } };
    drawDots();
    const nextBtn = button(this, tcx, v.y1 - 54, 'Suivant', () => next(), { w: Math.min(260, tw), h: 56, size: 26 }).setDepth(5);
    const lbl = nextBtn.list?.find?.((o: any) => o.type === 'Text') as Phaser.GameObjects.Text | undefined;
    const skip = text(this, v.x1 - 56, v.y0 + 28, 'Passer ›', 20, T.dim).setDepth(5).setInteractive({ useHandCursor: true });
    skip.on('pointerup', () => this.finish());

    const show = (n: number) => {
      pic.setTexture('pro' + (n + 1)); fit();
      cap.setText(LINES[n]); drawDots();
      lbl?.setText(n === LINES.length - 1 ? 'C\'est parti !' : 'Suivant');
      pic.setAlpha(0); this.tweens.add({ targets: pic, alpha: 1, duration: 350 });
      cap.setAlpha(0); this.tweens.add({ targets: cap, alpha: 1, duration: 350, delay: 120 });
    };
    const next = () => {
      if (this.leaving || this.busy) return;
      sfx.play('click');
      if (this.i >= LINES.length - 1) { this.finish(); return; }
      this.busy = true; this.i++; show(this.i);
      this.time.delayedCall(450, () => { this.busy = false; });
    };
    this.input.on('pointerup', (_p: Phaser.Input.Pointer, over: unknown[]) => { if (!over.length) next(); });
    this.input.keyboard?.on('keydown-ENTER', next);
    this.input.keyboard?.on('keydown-SPACE', next);
  }

  private finish() {
    if (this.leaving) return; this.leaving = true;
    save.prologue = true; prologueState.now = true; persist();
    this.cameras.main.fadeOut(260, 11, 13, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(authChosen() ? 'Menu' : 'Auth'));
  }
}
