import Phaser from 'phaser';
import { T } from '../config';
import { view, responsiveMenu } from '../view';
import { sfx } from '../audio';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, starfield, fadeIn, logo, button } from '../ui';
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
    responsiveMenu(this); fadeIn(this); starfield(this);
    // Paysage : héros à gauche, titre et bouton à droite, ville endormie en bas.
    const v = view(this), LX = v.x0 + v.VW * 0.3, RX = v.x0 + v.VW * 0.72, Y0 = v.y0;
    const g = this.add.graphics(); const p = new Painter(g);

    // Lune et halo
    const mx = v.x0 + v.VW * 0.83, my = Y0 + 70;
    p.circle(mx, my, 84, 0xffd166, 0.05); p.circle(mx, my, 66, 0xffd166, 0.08);
    p.circle(mx, my, 48, 0xfff1c1); p.circle(mx - 22, my - 18, 16, 0xf3dc9a); p.circle(mx + 30, my + 24, 11, 0xf3dc9a); p.circle(mx + 12, my - 40, 7, 0xf3dc9a);

    // La ville endormie (silhouettes et quelques fenêtres encore allumées)
    const base = v.y1;
    const blds: [number, number, number][] = [];
    for (let x = v.x0 - 60, i = 0; x < v.x1; i++) { const w = 80 + (i * 37) % 60, h = 110 + (i * 53) % 110; blds.push([x, h, w]); x += w - 4; }
    blds.forEach(([x, h, w], i) => {
      p.rect(x, base - h, w, h + (v.y1 - base) + 4, i % 2 ? 0x161433 : 0x12102a);
      for (let wy = base - h + 24; wy < base - 20; wy += 36) for (let wx = x + 16; wx < x + w - 20; wx += 30) {
        const lit = ((Math.abs(wx) * 7 + wy * 13 + i) % 11) === 0;
        p.rect(wx, wy, 12, 15, lit ? 0xffd166 : 0x221f45);
      }
    });
    p.rect(v.x0, base, v.VW, v.y1 - base + 4, 0x12102a);

    // Zzz qui montent des fenêtres
    for (let i = 0; i < 4; i++) {
      const z = text(this, v.x0 + 80 + i * v.VW / 4.5, v.y1 - 90, 'z', 22 + (i % 2) * 8, T.dim).setAlpha(0);
      this.tweens.add({ targets: z, y: v.y1 - 200, alpha: { from: 0.8, to: 0 }, duration: 2600, delay: i * 650, repeat: -1 });
    }

    // Le héros, avec traînée de vol
    const hero = this.add.image(LX, Y0 + 250, 'hero_a').setScale(1.6);
    const trail = this.add.graphics().setDepth(-0);
    const pts: { x: number; y: number }[] = [];
    let f = 0;
    this.time.addEvent({ delay: 60, loop: true, callback: () => {
      f++; hero.setTexture(f % 2 ? 'hero_b' : 'hero_a');
      hero.x = LX + Math.sin(f * 0.07) * 26; hero.y = Y0 + 250 + Math.sin(f * 0.13) * 14;
      hero.angle = Math.sin(f * 0.07) * 4;
      if (sfx.ctx && !this.leaving) sfx.buzz(0.045 + 0.025 * Math.sin(f * 0.13), 520 + Math.sin(f * 0.07) * 70);
      pts.push({ x: hero.x + 170, y: hero.y + 40 }); if (pts.length > 18) pts.shift();
      trail.clear(); const tp = new Painter(trail);
      pts.forEach((q, i) => { if (i % 2 === 0) tp.rect(q.x + (pts.length - i) * 9, q.y, 6, 6, 0x9be7ff, i / pts.length * 0.5); });
    } });
    hero.setDepth(2);

    // Titre et bouton
    logo(this, RX, Y0 + 196, 9);
    text(this, RX, Y0 + 262, 'Tu es un moustique. Ils veulent dormir.', 19, T.dim, { wordWrap: { width: v.VW * 0.4 } });
    // Son : actif dès le premier contact n'importe où sur l'écran
    const hint = text(this, RX, Y0 + 492, 'Touche l\'écran pour le son', 17, T.gold);
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    const mute = this.add.image(v.x1 - 36, v.y0 + 36, sfx.muted ? 'speaker_off' : 'speaker').setScale(1.4).setDepth(5).setInteractive({ useHandCursor: true });
    const sound = () => { sfx.unlock(); music.play(); hint.destroy(); };
    if (sfx.ctx) sound();
    let first = false;
    this.input.on('pointerdown', () => { if (hint.active) { first = true; sound(); } });
    mute.on('pointerup', () => { if (first) { first = false; if (!sfx.muted) return; } sfx.unlock(); sfx.toggleMute(); mute.setTexture(sfx.muted ? 'speaker_off' : 'speaker'); });
    this.events.once('shutdown', () => sfx.buzz(0));

    const go = () => {
      this.leaving = true; sfx.buzz(0);
      sfx.unlock(); music.play(); sfx.play('click');
      this.cameras.main.fadeOut(220, 11, 13, 26);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(authChosen() ? 'Menu' : 'Auth'));
    };
    const btn = button(this, RX, Y0 + 336, 'ENTRER', go, { w: 280, h: 70, size: 30 });
    this.tweens.add({ targets: btn, scale: 1.06, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    button(this, RX, Y0 + 430, 'TEST MAMIE JO', () => { sfx.unlock(); this.scene.start('SleeperTest'); }, { w: 280, h: 56, size: 22 });
    this.input.keyboard?.once('keydown-ENTER', go);
    this.input.keyboard?.once('keydown-SPACE', go);
  }
}
