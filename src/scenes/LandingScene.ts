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

    // Le héros : Patrick, perché sur le toit du labo (toit ~ y=155 dans l'image, entre x=40 et 70).
    const roofX = v.x0 + 52 * sc, roofY = bg.y + 156 * sc;
    const hs0 = 50 * sc;
    const shadow = this.add.ellipse(roofX, roofY - 1, hs0 * 0.45, 8, 0x000000, 0.3).setDepth(1);
    const hero = this.add.image(roofX, roofY, 'patrick').setOrigin(0.5, 0.97).setDepth(2);
    const hs = hs0 / hero.height; hero.setScale(hs);
    const HY = roofY, LXr = roofX;
    let f = 0;
    this.time.addEvent({ delay: 60, loop: true, callback: () => {
      f++;
      hero.x = LXr; hero.y = HY - Math.max(0, Math.sin(f * 0.13)) * 5 * sc * 0.5;
      hero.angle = Math.sin(f * 0.07) * 2; shadow.scaleX = 1 - Math.max(0, Math.sin(f * 0.13)) * 0.1;
      if (sfx.ctx && !this.leaving) sfx.buzz(0.045 + 0.025 * Math.sin(f * 0.13), 520 + Math.sin(f * 0.07) * 70);
    } });

    // Titre et bouton
    logo(this, RX, Y0 + 196, 4.5, true);
    text(this, RX, Y0 + 250, 'Patrick s\'est évadé. L\'aventure commence !', 19, T.dim, { wordWrap: { width: v.VW * 0.4 } });
    // Son : actif dès le premier contact n'importe où sur l'écran
    const hint = text(this, RX, Y0 + 420, 'Touche l\'écran pour lancer la musique', 17, T.gold);
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    const mute = this.add.image(v.x1 - 36, v.y0 + 36, sfx.muted ? 'speaker_off' : 'speaker').setScale(1.4).setDepth(5).setInteractive({ useHandCursor: true });
    const sound = () => { sfx.unlock(); music.play('landing'); if (sfx.ctx?.state === 'running' && hint.active) hint.destroy(); };
    // Démarrage automatique dès l'affichage : on tente tout de suite, puis on réessaie toutes les 300 ms jusqu'à ce que le navigateur l'autorise.
    sound();
    const retry = this.time.addEvent({ delay: 300, loop: true, callback: () => { if (sfx.ctx?.state === 'running') { retry.remove(); if (hint.active) hint.destroy(); } else sound(); } });
    let first = false;
    this.input.on('pointerdown', () => { if (hint.active) { first = true; sound(); } });
    // iPhone : le son ne se débloque qu'au relâchement du doigt (pas au toucher). On réessaie tant que le contexte ne tourne pas.
    this.input.on('pointerup', () => { if (sfx.ctx?.state !== 'running') sound(); });
    // Filet de sécurité : écouteurs natifs (iPhone / iframe) tant que le son n'est pas réellement lancé.
    const kick = () => { if (sfx.ctx?.state === 'running') off(); else sound(); };
    const evs = ['touchend', 'pointerup', 'click', 'keydown'];
    const off = () => evs.forEach(e => document.removeEventListener(e, kick, true));
    evs.forEach(e => document.addEventListener(e, kick, true));
    this.events.once('shutdown', off);
    mute.on('pointerup', () => { if (first) { first = false; if (!sfx.muted) return; } sfx.unlock(); sfx.toggleMute(); mute.setTexture(sfx.muted ? 'speaker_off' : 'speaker'); });
    this.events.once('shutdown', () => sfx.buzz(0));

    let tries = 0;
    const go = () => {
      // Premier toucher : il lance la musique (règle d'iPhone). Il faut un deuxième toucher pour entrer.
      if (sfx.ctx?.state !== 'running' && tries++ < 1) { sound(); return; }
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
