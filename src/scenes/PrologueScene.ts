import Phaser from 'phaser';
import { T } from '../config';
import { view, responsiveMenu } from '../view';
import { sfx } from '../audio';
import { text, fadeIn, button } from '../ui';
import { authChosen } from '../net/account';
import { save, persist } from '../save';

const LINES = [
  'Des chercheurs très sérieux étudient les moustiques.',
  'Mais l\'un d\'eux a une idée…',
  'Patrick s\'évade !',
  'Désormais, il ne transmet que des maladies drôles.',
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
    const v = view(this), W = v.VW, H = v.y1 - v.y0, cx = v.x0 + W / 2, cy = v.y0 + H / 2;
    this.add.rectangle(cx, cy, W + 8, H + 8, 0x0b0d1a).setDepth(-3);
    // Image : fond flou/assombri qui remplit l'écran, image nette entière au centre.
    const back = this.add.image(cx, cy, 'pro1').setDepth(-2).setAlpha(0.35);
    const bh = Math.max(64, H * 0.2);
    const pic = this.add.image(cx, v.y0 + (H - bh) / 2, 'pro1').setDepth(-1);
    const fit = (im: Phaser.GameObjects.Image, cover: boolean) => im.setScale(cover ? Math.max(W / im.width, H / im.height) : Math.min(W / im.width, (H - bh) / im.height));
    fit(back, true); fit(pic, false);
    // Bandeau de texte en bas.
    this.add.rectangle(cx, v.y1 - bh / 2, W, bh, 0x0b0d1a, 0.78).setDepth(3);
    const cap = text(this, cx, v.y1 - bh / 2, LINES[0], 26, T.white, { wordWrap: { width: W * 0.86 } }).setDepth(4);
    const dots = this.add.graphics().setDepth(4);
    const drawDots = () => { dots.clear(); for (let k = 0; k < 4; k++) { dots.fillStyle(k === this.i ? 0xffd23f : 0x6b6596, 1); dots.fillCircle(cx - 36 + k * 24, v.y1 - 10, 5); } };
    drawDots();
    const skip = button(this, v.x1 - 78, v.y0 + 34, 'Passer', () => this.finish(), { w: 130, h: 44, size: 20, fill: 0x3ea2ff });
    skip.setDepth(5);

    const show = (n: number) => {
      pic.setTexture('pro' + (n + 1)); back.setTexture('pro' + (n + 1)); fit(pic, false); fit(back, true);
      cap.setText(LINES[n]); drawDots();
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
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: unknown[]) => { if (!over.length) next(); });
    this.input.keyboard?.on('keydown-ENTER', next);
    this.input.keyboard?.on('keydown-SPACE', next);
  }

  private finish() {
    if (this.leaving) return; this.leaving = true;
    save.prologue = true; persist();
    this.cameras.main.fadeOut(260, 11, 13, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(authChosen() ? 'Menu' : 'Auth'));
  }
}
