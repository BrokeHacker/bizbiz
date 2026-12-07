import Phaser from 'phaser';
import { T } from '../config';
import { view, responsiveMenu } from '../view';
import { sfx } from '../audio';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, fadeIn, logo, button } from '../ui';
import { authChosen } from '../net/account';

/**
 * Écran d'accueil : un grand moustique devant la lune, la ville qui dort,
 * et un seul bouton ENTRER qui mène au menu. Le premier contact débloque aussi le son.
 */
export class LandingScene extends Phaser.Scene {
  private leaving = false;
  landscapeReady = true;
  constructor() { super('Landing'); }

  create() {
    this.leaving = false;
    responsiveMenu(this); fadeIn(this);
    // Paysage : Patrick à gauche, titre et bouton à droite, la route de l'aventure derrière.
    const v = view(this), LX = v.x0 + v.VW * 0.3, RX = v.x0 + v.VW * 0.72, Y0 = v.y0;
    const g = this.add.graphics().setDepth(-3); const p = new Painter(g);

    // Ciel de jour (dégradé en bandes) : le décor pixel art a un ciel transparent.
    const top = [0x5fa8ff, 0x8fc2ff], mid = [0xffd0e8, 0xffe3c2];
    const H = v.y1 - v.y0, N = 14;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), lerp = (a: number, b: number) => a + (b - a) * t;
      const c = (sh: number) => Math.round(lerp(((top[0] >> sh) & 255), ((mid[0] >> sh) & 255)));
      p.rect(v.x0, Y0 + (H * i) / N, v.VW, H / N + 2, (c(16) << 16) | (c(8) << 8) | c(0));
    }
    // Soleil doux
    const mx = v.x0 + v.VW * 0.86, my = Y0 + 64;
    p.circle(mx, my, 78, 0xfff0b0, 0.18); p.circle(mx, my, 54, 0xfff0b0, 0.3); p.circle(mx, my, 36, 0xfff7d0);

    // Nuages pixel qui dérivent derrière le décor (le ciel du décor est transparent).
    const cl = this.add.graphics().setDepth(-2.5), cp = new Painter(cl);
    const cloud = (x: number, y: number, k: number) => { cp.rect(x + 6 * k, y, 22 * k, 6 * k, 0xffffff, 0.92); cp.rect(x, y + 6 * k, 40 * k, 6 * k, 0xffffff, 0.92); cp.rect(x + 10 * k, y + 12 * k, 28 * k, 3 * k, 0xffd9ec, 0.9); };
    cloud(0, 0, 3); cloud(-260, 50, 2); cloud(-520, 20, 4);
    cl.setPosition(v.x0 + 40, Y0 + 20);
    this.tweens.add({ targets: cl, x: v.x0 + v.VW + 600, duration: 70000, repeat: -1 });
    this.tweens.add({ targets: [], duration: 1 });

    // Décor pixel art (labo, route, confettis), recadré pour remplir le paysage.
    const sc = v.VW / 256, rowBottom = 222;
    const bg = this.add.image(v.x0, v.y1 - rowBottom * sc, 'bg_landing').setOrigin(0, 0).setScale(sc).setDepth(-2);
    const rowTop = Math.max(0, (v.y0 - bg.y) / sc);
    bg.setCrop(0, rowTop, 256, rowBottom - rowTop + 0.5);

    // Le héros : Patrick, grand, au premier plan, avec halo, rayons et ombre au sol.
    const HY = Y0 + H * 0.5, hs0 = (H * 0.84);
    const halo = this.add.graphics().setDepth(1), hp = new Painter(halo);
    [[150, 0.10], [118, 0.14], [88, 0.2]].forEach(([r, a]) => hp.circle(LX, HY, r * (H / 390) * 1.5, 0xfff3b0, a));
    const rays = this.add.graphics().setDepth(1);
    for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2, R = H * 0.95; rays.fillStyle(0xffffff, 0.12); rays.fillTriangle(0, 0, Math.cos(an - 0.09) * R, Math.sin(an - 0.09) * R, Math.cos(an + 0.09) * R, Math.sin(an + 0.09) * R); }
    this.tweens.add({ targets: rays, angle: 360, duration: 60000, repeat: -1 });
    rays.setPosition(LX, HY);
    const shadow = this.add.ellipse(LX, Y0 + H * 0.95, hs0 * 0.5, 16, 0x000000, 0.28).setDepth(1);
    const hero = this.add.image(LX, HY, 'patrick').setDepth(2);
    const hs = hs0 / hero.height; hero.setScale(hs);
    let f = 0;
    this.time.addEvent({ delay: 60, loop: true, callback: () => {
      f++;
      hero.x = LX + Math.sin(f * 0.07) * 8; hero.y = HY + Math.sin(f * 0.13) * 8;
      hero.angle = Math.sin(f * 0.07) * 3; shadow.scaleX = 1 - Math.sin(f * 0.13) * 0.08;
      if (sfx.ctx && !this.leaving) sfx.buzz(0.045 + 0.025 * Math.sin(f * 0.13), 520 + Math.sin(f * 0.07) * 70);
    } });

    // Titre et bouton
    logo(this, RX, Y0 + 196, 4.5, true);
    text(this, RX, Y0 + 250, 'Patrick s\'est évadé. L\'aventure commence !', 19, T.dim, { wordWrap: { width: v.VW * 0.4 } });
    // Son : actif dès le premier contact n'importe où sur l'écran
    const hint = text(this, RX, Y0 + 420, 'Touche l\'écran pour le son', 17, T.gold);
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    const mute = this.add.image(v.x1 - 36, v.y0 + 36, sfx.muted ? 'speaker_off' : 'speaker').setScale(1.4).setDepth(5).setInteractive({ useHandCursor: true });
    const sound = () => { sfx.unlock(); music.play('landing'); hint.destroy(); };
    if (sfx.ctx) sound();
    let first = false;
    this.input.on('pointerdown', () => { if (hint.active) { first = true; sound(); } });
    mute.on('pointerup', () => { if (first) { first = false; if (!sfx.muted) return; } sfx.unlock(); sfx.toggleMute(); mute.setTexture(sfx.muted ? 'speaker_off' : 'speaker'); });
    this.events.once('shutdown', () => sfx.buzz(0));

    const go = () => {
      this.leaving = true; sfx.buzz(0);
      sfx.unlock(); music.play('main'); sfx.play('click');
      this.cameras.main.fadeOut(220, 11, 13, 26);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(authChosen() ? 'Menu' : 'Auth'));
    };
    const btn = button(this, RX, Y0 + 336, 'ENTRER', go, { w: 280, h: 70, size: 30 });
    this.tweens.add({ targets: btn, scale: 1.06, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.input.keyboard?.once('keydown-ENTER', go);
    this.input.keyboard?.once('keydown-SPACE', go);
  }
}
