import Phaser from 'phaser';
import { ALL_LEVELS, LEVELS } from '../data/levels';
import { World } from '../game/world';
import { Renderer, BTN, HOME, MUTE } from '../game/render';
import { sfx } from '../audio';
import { music } from '../music';
import { save, persist } from '../save';
import { dist } from '../util';
import { onResize } from '../view';

export class GameScene extends Phaser.Scene {
  private world!: World;
  private rend!: Renderer;
  private steer: number | null = null;
  private ended = false;

  constructor() { super('Game'); }

  create(data: { id: string }) {
    const L = ALL_LEVELS.find(l => l.id === data.id) || LEVELS[0];
    this.world = new World(L);
    this.world.onSfx = n => sfx.play(n);
    this.rend = new Renderer(this, this.world);
    this.steer = null; this.ended = false;
    sfx.unlock(); music.stop();
    this.cameras.main.fadeIn(180, 11, 13, 26);

    // Le doigt cache le moustique : sur tactile, on vise un peu au-dessus du doigt.
    const aim = (p: Phaser.Input.Pointer) => { const c = this.cameras.main; this.world.setTarget(p.x + c.scrollX, p.y + c.scrollY - (p.wasTouch ? 56 : 0)); };
    const hit = (p: Phaser.Input.Pointer, b: { x: number; y: number; r: number }, pad = 10) => dist(p.x, p.y, b.x, b.y) < b.r + pad;

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      sfx.unlock();
      if (hit(p, BTN)) { this.world.tryBite(); return; }
      if (hit(p, HOME, 6)) { sfx.play('click'); this.quit(); return; }
      if (hit(p, MUTE, 6)) { sfx.toggleMute(); return; }
      if (p.rightButtonDown()) { this.world.tryBite(); return; }
      this.steer = p.id; aim(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.steer === p.id || (!p.wasTouch && this.steer === null)) aim(p);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => { if (this.steer === p.id) this.steer = null; });
    this.input.mouse?.disableContextMenu();
    this.input.keyboard?.on('keydown-SPACE', () => this.world.tryBite());
    this.input.keyboard?.on('keydown-ESC', () => this.quit());

    onResize(this, () => this.rend.layout());
    this.events.once('shutdown', () => { sfx.buzz(0); this.rend.destroy(); });
  }

  private quit() { sfx.buzz(0); this.scene.start('Menu'); }

  update(_t: number, dms: number) {
    const w = this.world;
    if (!w.over) {
      w.update(Math.min(0.033, dms / 1000));
      sfx.buzz(w.buzzVol, w.buzzFreq);
    }
    this.rend.draw();
    if (w.over && !this.ended) {
      this.ended = true; sfx.buzz(0);
      const L = w.L, score = Math.floor(w.score);
      let stars: boolean[] = [], record = false;
      if (L.infinite) { if (score > save.best) { save.best = score; record = true; persist(); } }
      else {
        stars = w.starConds();
        const n = stars.filter(Boolean).length;
        if (n > (save.stars[L.id] || 0)) { save.stars[L.id] = n; persist(); }
      }
      this.time.delayedCall(450, () => this.scene.start('End', {
        id: L.id, result: w.result, score, record, stars, t: w.t,
        cracks: w.cracks, bites: w.bites, livesLost: w.livesLost,
      }));
    }
  }
}
