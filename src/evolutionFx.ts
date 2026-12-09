import Phaser from 'phaser';
import { view } from './view';
import { sfx } from './audio';
import { hd as txt, glowAt, fit } from './ui3';
import { hdOf, evoCrossed } from './cosmetics';

/**
 * Animation d'évolution plein écran : l'ancien champion se charge d'énergie, passe en silhouette blanche qui tourne,
 * flash, puis le nouveau apparaît. Ne joue rien (et appelle `done`) si le niveau n'a pas franchi de palier d'évolution.
 */
export function playEvolution(scene: Phaser.Scene, skin: string, from: number, to: number, done: () => void) {
  const evo = evoCrossed(skin, from, to), a = hdOf(skin, from), b = hdOf(skin, to);
  if (!evo || !scene.textures.exists(a.tex) || !scene.textures.exists(b.tex)) { done(); return; }
  const v = view(scene), cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2 - 6, W = v.x1 - v.x0, H = v.y1 - v.y0;
  const size = Math.min(H * 0.5, 210), RED = 0xff3b4e;
  const root = scene.add.container(0, 0).setDepth(300);
  const veil = scene.add.rectangle(cx, cy, W + 60, H + 60, 0x0a0620, 0.94).setAlpha(0).setInteractive(); root.add(veil);
  scene.tweens.add({ targets: veil, alpha: 1, duration: 350 });
  const rays = scene.add.graphics().setPosition(cx, cy).setAlpha(0);
  for (let j = 0; j < 12; j++) { const an = (j / 12) * Math.PI * 2; rays.fillStyle(j % 2 ? RED : 0xffffff, 0.16).fillTriangle(0, 0, Math.cos(an) * 520, Math.sin(an) * 520, Math.cos(an + 0.2) * 520, Math.sin(an + 0.2) * 520); }
  const halo = glowAt(scene, cx, cy, size * 1.2, size * 1.2, RED, 0).setBlendMode(Phaser.BlendModes.ADD);
  root.add([rays, halo]);
  const hero = fit(scene.add.image(cx, cy, a.tex), size); root.add(hero);
  const k0 = hero.scaleX; let shake = 0;
  const title = txt(scene, cx, v.y0 + 38, 'ÉVOLUTION !', 40, '#ffe27a').setAlpha(0).setScale(0.6); root.add(title);
  const sub = txt(scene, cx, v.y1 - 70, evo.name, 28, '#ffffff').setAlpha(0); root.add(sub);
  const hint = txt(scene, cx, v.y1 - 24, 'Touche pour continuer', 16, '#c9c3ee').setAlpha(0); root.add(hint);
  let ready = false;
  sfx.play('coin');
  // 1) charge : tremblement croissant, halo qui gonfle, étincelles aspirées vers le champion
  const ch = { t: 0 };
  scene.tweens.add({ targets: ch, t: 1, duration: 1300, ease: 'Quad.in', onUpdate: () => {
    shake = ch.t * 7; hero.setPosition(cx + (Math.random() - 0.5) * shake, cy + (Math.random() - 0.5) * shake);
    halo.setAlpha(0.15 + ch.t * 0.6).setDisplaySize(size * (1.2 + ch.t * 0.8), size * (1.2 + ch.t * 0.8)); rays.setAlpha(ch.t * 0.8);
  } });
  scene.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
  scene.time.addEvent({ delay: 55, repeat: 22, callback: () => {
    const an = Math.random() * Math.PI * 2, r = Math.max(W, H) * 0.45, st = scene.add.star(cx + Math.cos(an) * r, cy + Math.sin(an) * r, 4, 2, 7, Math.random() > 0.5 ? RED : 0xffffff);
    root.add(st); scene.tweens.add({ targets: st, x: cx, y: cy, alpha: 0, angle: 200, duration: 700, ease: 'Cubic.in', onComplete: () => st.destroy() });
  } });
  // 2) silhouette blanche qui tourne de plus en plus vite
  scene.time.delayedCall(1300, () => {
    sfx.play('power'); hero.setTintFill(0xffffff);
    const o = { t: 0 };
    scene.tweens.add({ targets: o, t: 1, duration: 650, ease: 'Cubic.in', onUpdate: () => { hero.scaleX = Math.cos(o.t * Math.PI * 7) * k0 * (1 + o.t * 0.25); hero.scaleY = k0 * (1 + o.t * 0.25); }, onComplete: reveal });
  });
  // 3) flash + onde de choc : le nouveau prend la place de l'ancien
  function reveal() {
    hero.destroy(); sfx.play('fanfare'); scene.cameras.main.shake(260, 0.012);
    const nh = fit(scene.add.image(cx, cy, b.tex), size).setTintFill(0xffffff); root.add(nh); const k1 = nh.scaleX;
    root.bringToTop(title); root.bringToTop(sub); root.bringToTop(hint);
    const fl = scene.add.rectangle(cx, cy, W + 60, H + 60, 0xffffff, 0.9); root.add(fl); scene.tweens.add({ targets: fl, alpha: 0, duration: 450, onComplete: () => fl.destroy() });
    for (let w = 0; w < 3; w++) {
      const rg = scene.add.graphics().setPosition(cx, cy); root.add(rg); const o = { t: 0 };
      scene.tweens.add({ targets: o, t: 1, duration: 700, delay: w * 130, ease: 'Cubic.out', onUpdate: () => { rg.clear().lineStyle(8 * (1 - o.t) + 1, w % 2 ? 0xffffff : RED, 1 - o.t).strokeCircle(0, 0, 30 + o.t * Math.max(W, H) * 0.55); }, onComplete: () => rg.destroy() });
    }
    for (let j = 0; j < 26; j++) {
      const an = (j / 26) * Math.PI * 2, d = 120 + (j % 4) * 55, st = scene.add.star(cx, cy, 5, 4, 9, [RED, 0xffffff, 0xffd166][j % 3]); root.add(st);
      scene.tweens.add({ targets: st, x: cx + Math.cos(an) * d * 1.5, y: cy + Math.sin(an) * d, alpha: 0, angle: 240, duration: 800, ease: 'Quad.out', onComplete: () => st.destroy() });
    }
    // la silhouette blanche se « remplit » de couleurs, avec un petit rebond
    scene.tweens.add({ targets: nh, scaleX: { from: k1 * 1.5, to: k1 }, scaleY: { from: k1 * 0.7, to: k1 }, duration: 520, ease: 'Elastic.out', easeParams: [1.1, 0.5] });
    scene.time.delayedCall(260, () => nh.clearTint());
    scene.tweens.add({ targets: nh, y: cy - 8, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 600 });
    halo.setAlpha(0.7).setDisplaySize(size * 1.8, size * 1.8); scene.tweens.add({ targets: halo, alpha: 0.3, duration: 800, yoyo: true, repeat: -1 });
    scene.tweens.add({ targets: title, alpha: 1, scale: 1, duration: 420, ease: 'Back.out', delay: 150 });
    scene.tweens.add({ targets: sub, alpha: 1, duration: 400, delay: 500 });
    scene.tweens.add({ targets: hint, alpha: { from: 0.2, to: 1 }, duration: 650, yoyo: true, repeat: -1, delay: 1100, onStart: () => { ready = true; } });
  }
  veil.on('pointerup', () => {
    if (!ready) return; ready = false; sfx.play('click');
    scene.tweens.add({ targets: root, alpha: 0, duration: 250, onComplete: () => { root.destroy(); done(); } });
  });
}
