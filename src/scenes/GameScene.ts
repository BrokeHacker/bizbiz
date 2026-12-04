import Phaser from 'phaser';
import { resolveLevel, mulberry, type LvData } from '../data/levels';
import { World } from '../game/world';
import { Renderer, BTN, HOME, MUTE } from '../game/render';
import { sfx } from '../audio';
import { music } from '../music';
import { save, persist, discover } from '../save';
import { dist } from '../util';
import { onResize } from '../view';

export class GameScene extends Phaser.Scene {
  private world!: World;
  private rend!: Renderer;
  private steer: number | null = null;
  private ended = false;

  constructor() { super('Game'); }

  private lv!: LvData;

  create(data: LvData) {
    this.lv = data;
    const L = resolveLevel(data);
    // Souche du jour : tout le hasard de la partie suit la graine commune.
    const rnd = Math.random;
    if (L.daily) Math.random = mulberry(L.seed! ^ 0x5eed);
    this.events.once('shutdown', () => { Math.random = rnd; });
    this.world = new World(L);
    this.world.onDiscover = id => discover(id);
    this.world.onSfx = n => sfx.play(n);
    this.rend = new Renderer(this, this.world);
    this.steer = null; this.ended = false;
    sfx.unlock(); music.stop();
    this.cameras.main.fadeIn(180, 11, 13, 26);

    // Le doigt cache le moustique : sur tactile, on vise un peu au-dessus du doigt.
    const aim = (p: Phaser.Input.Pointer) => { const c = this.cameras.main; this.world.setTarget(p.x + c.scrollX, p.y + c.scrollY - (p.wasTouch ? 56 : 0)); };
    const hit = (p: Phaser.Input.Pointer, b: { x: number; y: number; r: number }, pad = 10) => dist(p.x, p.y, b.x, b.y) < b.r + pad;

    // Sur téléphone, le navigateur rejoue chaque toucher en faux événement souris
    // (à l'endroit tapé). Sans filtre, toucher PIQUER envoyait le moustique en bas à droite.
    // Dès qu'un vrai toucher a eu lieu, on ignore donc la souris.
    let touchSeen = false;
    const isMouse = (p: Phaser.Input.Pointer) => !p.wasTouch && !(p.event as PointerEvent | undefined)?.pointerType?.match(/touch|pen/);
    const overHud = (p: Phaser.Input.Pointer) => hit(p, BTN, 24) || hit(p, HOME, 10) || hit(p, MUTE, 10);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!isMouse(p)) touchSeen = true; else if (touchSeen) return;
      sfx.unlock();
      if (!isMouse(p) && hit(p, BTN)) { this.world.tryBite(); return; }
      if (hit(p, HOME, 6)) { sfx.play('click'); this.quit(); return; }
      if (hit(p, MUTE, 6)) { sfx.toggleMute(); return; }
      // Souris : le moustique suit déjà le curseur, donc n'importe quel clic pique.
      if (isMouse(p)) { if (!overHud(p)) aim(p); this.world.tryBite(); return; }
      this.steer = p.id; aim(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.steer === p.id) { if (!isMouse(p) || !touchSeen) aim(p); return; }
      // Souris sans clic : le moustique suit le curseur, sauf au-dessus des boutons du HUD.
      if (isMouse(p) && !touchSeen && this.steer === null && !overHud(p)) aim(p);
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
      const infected = w.people.filter(p => p.dz).length;
      if (L.infinite) { if (score > save.best) { save.best = score; record = true; persist(); } }
      else if (L.epidemic) {
        stars = w.starConds(); const n = stars.filter(Boolean).length;
        if (L.daily) {
          const dd = save.daily;
          if (dd.n !== L.daily) { save.daily = { n: L.daily, best: 0, stars: 0, inf: 0 }; }
          if (score > save.daily.best) { save.daily.best = score; record = true; }
          save.daily.stars = Math.max(save.daily.stars, n); save.daily.inf = Math.max(save.daily.inf, infected);
        } else {
          if (score > save.epiBest) { save.epiBest = score; record = true; }
          save.stars.epi = Math.max(save.stars.epi || 0, n);
        }
        persist();
      }
      else {
        stars = w.starConds();
        if (w.result === 'win') save.done[L.id] = true;
        // Les étoiles se cumulent d'une partie à l'autre : chaque défi n'a besoin d'être réussi qu'une fois.
        const bits = stars.reduce((b, on, i) => b | (on ? 1 << i : 0), save.sbits[L.id] || 0);
        save.sbits[L.id] = bits;
        save.stars[L.id] = Math.max(save.stars[L.id] || 0, [0, 1, 2].filter(i => bits & (1 << i)).length);
        persist();
      }
      this.time.delayedCall(450, () => this.scene.start('End', {
        ...this.lv, result: w.result, score, record, stars, t: w.t,
        cracks: w.cracks, bites: w.bites, livesLost: w.livesLost,
        infected, mutations: w.mutations, strain: (w.m.germ || { id: L.germ || '' }).id,
      }));
    }
  }
}
