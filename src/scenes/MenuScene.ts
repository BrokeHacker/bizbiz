import Phaser from 'phaser';
import { W, C, T } from '../config';
import { LEVELS, INFINITE, unlocked, type Level } from '../data/levels';
import { responsiveMenu, view } from '../view';
import { save } from '../save';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { text, starfield, fadeIn } from '../ui';
import { music } from '../music';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    sfx.buzz(0);
    responsiveMenu(this); fadeIn(this); starfield(this); music.play();

    const mos = this.add.image(W / 2, 120, 'mosq_a2').setScale(4);
    this.tweens.add({ targets: mos, y: 104, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0;
    this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; mos.setTexture(f % 2 ? 'mosq_b2' : 'mosq_a2'); mos.x = W / 2 + Math.sin(f * 0.3) * 18; } });

    text(this, W / 2, 210, 'BIZZBIZZ', 72, T.gold, { fontStyle: 'bold' });
    text(this, W / 2, 266, 'Tu es un moustique. Ils veulent dormir.', 19, T.dim);

    LEVELS.forEach((L, i) => {
      const ok = unlocked(i, save.stars);
      this.card(330 + i * 122, L, `Nuit ${i + 1} · ${L.name}`, ok ? L.pitch : 'Réussis la nuit précédente', ok, ok ? save.stars[L.id] || 0 : -1);
    });
    this.card(330 + 3 * 122 + 14, INFINITE, INFINITE.name, INFINITE.pitch, true, -1, true);

    text(this, W / 2, 870, 'Glisse pour voler · PIQUER (ou Espace) pour piquer', 15, T.dim);
    text(this, W / 2, 896, 'Fais craquer les dormeurs, évite les claques.', 15, T.dim);

    if (!sfx.ctx) this.startVeil();

    const mv = view(this);
    const mute = this.add.image(mv.x1 - 36, mv.y0 + 36, sfx.muted ? 'speaker_off' : 'speaker').setScale(1.2).setInteractive({ useHandCursor: true });
    mute.on('pointerup', () => { sfx.unlock(); sfx.toggleMute(); mute.setTexture(sfx.muted ? 'speaker_off' : 'speaker'); });
  }

  /**
   * Les navigateurs bloquent le son tant que le joueur n'a pas touché la page.
   * Au tout premier écran, un voile « Touche pour commencer » obtient ce contact
   * et lance la musique tout de suite.
   */
  private startVeil() {
    const veil = this.add.container(0, 0).setDepth(50);
    const g = this.add.graphics(); const p = new Painter(g);
    const v = view(this);
    p.rect(v.x0, 300, v.x1 - v.x0, v.y1 - 300, 0x0b0d1a, 0.92);
    const t = text(this, W / 2, 560, 'TOUCHE POUR COMMENCER', 26, T.gold);
    const hint = text(this, W / 2, 606, 'son conseillé', 15, T.dim);
    veil.add([g, t, hint]);
    this.tweens.add({ targets: t, alpha: 0.25, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const zone = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive().setDepth(51);
    const go = () => {
      zone.destroy(); this.input.keyboard?.off('keydown', go);
      sfx.unlock(); music.play(); sfx.play('click');
      this.tweens.add({ targets: veil, alpha: 0, duration: 260, onComplete: () => veil.destroy() });
    };
    zone.once('pointerdown', go);
    this.input.keyboard?.once('keydown', go);
  }

  private card(y: number, L: Level, title: string, sub: string, ok: boolean, stars: number, inf = false) {
    const x = 40, w = W - 80, h = 104;
    const g = this.add.graphics(); const p = new Painter(g);
    const draw = (hover: boolean) => {
      g.clear();
      p.rrect(x - 3, y - 3, w + 6, h + 12, 15, C.ink);
      p.rrect(x, y, w, h + 6, 12, inf ? 0x5a4a1a : 0x0e0c20);
      p.rrect(x, y, w, h, 12, !ok ? 0x141226 : hover ? (inf ? 0x3b3216 : C.panel2) : (inf ? 0x2a2412 : C.panel));
      p.rrect(x + 3, y + 3, w - 6, 3, 2, 0xffffff, ok ? 0.08 : 0.03);
    };
    draw(false);
    this.add.image(x + 52, y + h / 2, ok ? L.icon : 'lock').setScale(ok ? 1.6 : 1.4).setAlpha(ok ? 1 : 0.7);
    text(this, x + 100, y + 34, title, 22, ok ? T.white : '#6b6596', { align: 'left' }).setOrigin(0, 0.5);
    text(this, x + 100, y + 68, sub, 15, ok ? T.dim : '#55507a', { align: 'left', wordWrap: { width: w - 220 } }).setOrigin(0, 0.5);
    if (stars >= 0) for (let i = 0; i < 3; i++) this.add.image(x + w - 92 + i * 32, y + h / 2, i < stars ? 'star' : 'star_off').setScale(0.9);
    if (inf && save.best) {
      text(this, x + w - 20, y + 34, 'Record', 14, T.dim).setOrigin(1, 0.5);
      text(this, x + w - 20, y + 62, save.best.toLocaleString('fr-FR'), 22, T.gold).setOrigin(1, 0.5);
    }
    if (!ok) return;
    const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true)); zone.on('pointerout', () => draw(false));
    zone.on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.start('Brief', { id: L.id }); });
  }
}
