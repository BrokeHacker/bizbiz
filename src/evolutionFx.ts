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
  const v = view(scene), cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2 - 6, W = v.x1 - v.x0, H = v.y1 - v.y0, BIG = Math.max(W, H);
  const size = Math.min(H * 0.5, 210), RED = 0xff3b4e, GOLD = 0xffd166;
  const G = evo.grade, EPIC = G > 1;                 // palier 2 (niveau 7) : plus long, plus intense, éclairs, bandes de cinéma, double flash
  const BUILD = EPIC ? 4400 : 3000, TSIL = 1600 + BUILD;
  const T = (ms: number, fn: () => void) => scene.time.delayedCall(ms, fn);
  const root = scene.add.container(0, 0).setDepth(300);
  const veil = scene.add.rectangle(cx, cy, W + 60, H + 60, 0x07031a, 0.95).setAlpha(0).setInteractive(); root.add(veil);
  scene.tweens.add({ targets: veil, alpha: 1, duration: 700 });
  // décor : rayons (apparaissent à la montée), halo, pilier de lumière
  const rays = scene.add.graphics().setPosition(cx, cy).setAlpha(0);
  for (let j = 0; j < 14; j++) { const an = (j / 14) * Math.PI * 2; rays.fillStyle(j % 2 ? RED : 0xffffff, 0.15).fillTriangle(0, 0, Math.cos(an) * 560, Math.sin(an) * 560, Math.cos(an + 0.17) * 560, Math.sin(an + 0.17) * 560); }
  const halo = glowAt(scene, cx, cy, size, size, RED, 0);
  const pillar = scene.add.rectangle(cx, cy, size * (EPIC ? 0.8 : 0.5), H * 1.3, 0xffffff, 0.9).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
  root.add([rays, halo, pillar]);
  const hero = fit(scene.add.image(cx, cy + 10, a.tex), size).setAlpha(0); root.add(hero);
  const k0 = hero.scaleX;
  const white = fit(scene.add.image(cx, cy + 10, a.tex), size).setTintFill(0xffffff).setAlpha(0); root.add(white);  // calque blanc : « remplit » le héros
  const title = txt(scene, cx, v.y0 + 40, 'ÉVOLUTION !', 44, '#ffe27a').setAlpha(0); root.add(title);
  const intro = txt(scene, cx, v.y0 + 40, EPIC ? 'Une puissance ancienne s’éveille…' : 'Quelque chose s’éveille…', 20, '#c9c3ee').setAlpha(0); root.add(intro);
  const bars: Phaser.GameObjects.Rectangle[] = [];
  if (EPIC) for (const sgn of [-1, 1]) { const bh = H * 0.12, br = scene.add.rectangle(cx, cy + sgn * (H / 2 + bh), W + 60, bh * 2, 0x000000, 1); root.add(br); bars.push(br); scene.tweens.add({ targets: br, y: cy + sgn * (H / 2 - bh * 0.6 + 4), duration: 900, delay: 200, ease: 'Cubic.out' }); }
  const bolt = () => {                               // éclair dentelé du bord vers le héros
    const g = scene.add.graphics(), an = Math.random() * Math.PI * 2, r0 = BIG * 0.55; root.add(g);
    let x = cx + Math.cos(an) * r0, y = cy + Math.sin(an) * r0; const N = 9; g.lineStyle(3, 0xffffff, 1).beginPath().moveTo(x, y);
    for (let j = 1; j <= N; j++) { const f = j / N; x = cx + Math.cos(an) * r0 * (1 - f) + (Math.random() - 0.5) * 46 * (1 - f); y = cy + Math.sin(an) * r0 * (1 - f) + (Math.random() - 0.5) * 46 * (1 - f); g.lineTo(x, y); }
    g.strokePath(); g.setBlendMode(Phaser.BlendModes.ADD); scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  };
  const sub = txt(scene, cx, v.y1 - 62, evo.name, 32, '#ffffff').setAlpha(0); root.add(sub);
  const hint = txt(scene, cx, v.y1 - 22, 'Touche pour continuer', 16, '#c9c3ee').setAlpha(0); root.add(hint);
  let ready = false, alive = true, t0 = 0;
  const ring = (inward: boolean, col: number, dur: number) => {
    const rg = scene.add.graphics().setPosition(cx, cy); root.add(rg); const o = { t: 0 }, R = BIG * 0.5;
    scene.tweens.add({ targets: o, t: 1, duration: dur, ease: inward ? 'Cubic.in' : 'Cubic.out', onUpdate: () => {
      const r = inward ? R * (1 - o.t) + 20 : 24 + o.t * R, al = inward ? o.t : 1 - o.t;
      rg.clear().lineStyle(6 * (inward ? 1 - o.t * 0.5 : 1 - o.t) + 1, col, al).strokeCircle(0, 0, r);
    }, onComplete: () => rg.destroy() });
  };
  const spark = (inward: boolean, n: number) => {
    for (let j = 0; j < n; j++) {
      const an = Math.random() * Math.PI * 2, r = BIG * (0.35 + Math.random() * 0.2), c = [RED, 0xffffff, GOLD][j % 3];
      const st = scene.add.star(cx + (inward ? Math.cos(an) * r : 0), cy + (inward ? Math.sin(an) * r : 0), 4, 2, 5 + Math.random() * 6, c); root.add(st);
      scene.tweens.add({ targets: st, x: inward ? cx : cx + Math.cos(an) * r * 1.2, y: inward ? cy : cy + Math.sin(an) * r * 0.9, alpha: 0, angle: 220, duration: inward ? 800 : 900, ease: inward ? 'Cubic.in' : 'Quad.out', onComplete: () => st.destroy() });
    }
  };

  // ── ACTE 1 · Éveil (0 → 1,8 s) : le héros se dévoile, calme, un souffle rouge commence
  sfx.play('coin');
  scene.tweens.add({ targets: hero, alpha: 1, y: cy, duration: 900, delay: 300, ease: 'Sine.out' });
  scene.tweens.add({ targets: intro, alpha: 1, duration: 700, delay: 500 });
  scene.tweens.add({ targets: halo, alpha: 0.25, displayWidth: size * 1.3, displayHeight: size * 1.3, duration: 1500, delay: 400, ease: 'Sine.out' });

  // ── ACTE 2 · Montée (1,6 → 4,6 s) : battements de plus en plus rapides, tremblement, anneaux et étincelles aspirés, le héros blanchit
  T(1600, () => {
    if (!alive) return; t0 = scene.time.now;
    scene.tweens.add({ targets: intro, alpha: 0, duration: 400 });
    scene.tweens.add({ targets: rays, alpha: 0.9, duration: BUILD - 400, ease: 'Quad.in' });
    scene.tweens.add({ targets: rays, angle: 360, duration: 6000, repeat: -1 });
    const ch = { t: 0 };
    scene.tweens.add({ targets: ch, t: 1, duration: BUILD, ease: 'Quad.in', onUpdate: () => {
      const sh = ch.t * ch.t * (EPIC ? 15 : 9), beat = 1 + Math.sin(ch.t * ch.t * 70) * 0.04 * (0.4 + ch.t);   // battement qui s'accélère
      hero.setPosition(cx + (Math.random() - 0.5) * sh, cy + (Math.random() - 0.5) * sh).setScale(k0 * beat);
      white.setPosition(hero.x, hero.y).setScale(hero.scaleX).setAlpha(Math.max(0, ch.t - 0.35) * 1.3);
      const g = size * (1.3 + ch.t * 1.1); halo.setAlpha(0.25 + ch.t * 0.65).setDisplaySize(g, g);
    } });
    // pulsations sonores + anneaux/étincelles de plus en plus serrés
    let gap = 520, at = 0;
    const tick = () => {
      if (!alive) return; sfx.play('click'); ring(true, at % 2 ? 0xffffff : RED, 620); spark(true, 3 + Math.floor(at * 1.2));
      at++; gap = Math.max(110, gap * 0.8); if (at < (EPIC ? 24 : 14)) T(gap, tick); if (EPIC && at > 6) { bolt(); if (at > 14) bolt(); }
    };
    tick();
  });

  // ── ACTE 3 · Silhouette (4,6 → 5,5 s) : blanc pur, rotation folle, pilier de lumière
  T(TSIL, () => {
    if (!alive) return; sfx.play('power'); hero.setAlpha(0); white.setAlpha(1);
    scene.tweens.add({ targets: pillar, alpha: 0.7, scaleX: { from: 0.2, to: 1.4 }, duration: 800, ease: 'Cubic.in' });
    const o = { t: 0 };
    scene.tweens.add({ targets: o, t: 1, duration: 900, ease: 'Cubic.in', onUpdate: () => {
      white.scaleX = Math.cos(o.t * o.t * Math.PI * 12) * k0 * (1 + o.t * 0.45); white.scaleY = k0 * (1 + o.t * 0.45);
      white.angle = Math.sin(o.t * 30) * 3 * o.t;
    }, onComplete: boom });
  });

  // ── ACTE 4 · Explosion : un temps suspendu, puis flash, chocs et révélation
  function boom() {
    if (!alive) return;
    white.setScale(k0 * 1.5); scene.tweens.killTweensOf(halo); scene.tweens.killTweensOf(rays);
    T(EPIC ? 340 : 160, () => {                      // « hit stop » : l'image se fige un instant avant l'explosion
      if (!alive) return; sfx.play('fanfare'); scene.cameras.main.shake(EPIC ? 800 : 420, EPIC ? 0.03 : 0.016); white.destroy();
      bars.forEach((br, i) => scene.tweens.add({ targets: br, y: cy + (i ? 1 : -1) * (H + 40), duration: 700, ease: 'Cubic.in' }));
      const fl = scene.add.rectangle(cx, cy, W + 60, H + 60, 0xffffff, 1); root.add(fl); scene.tweens.add({ targets: fl, alpha: 0, duration: 900, ease: 'Cubic.out', onComplete: () => fl.destroy() });
      for (let w = 0; w < (EPIC ? 7 : 4); w++) T(w * 150, () => ring(false, w % 2 ? 0xffffff : w % 3 === 2 ? GOLD : RED, 850 + (EPIC ? w * 60 : 0)));
      spark(false, EPIC ? 80 : 34);
      if (EPIC) {                                    // double flash doré, puis braises qui montent tant que l'écran reste ouvert
        T(280, () => { if (!alive) return; const f2 = scene.add.rectangle(cx, cy, W + 60, H + 60, GOLD, 0.7); root.add(f2); scene.tweens.add({ targets: f2, alpha: 0, duration: 700, onComplete: () => f2.destroy() }); spark(false, 30); });
        scene.time.addEvent({ delay: 90, loop: true, callback: () => { if (!alive) return; const em = scene.add.star(cx + (Math.random() - 0.5) * W, v.y1 + 10, 4, 1.5, 3 + Math.random() * 4, Math.random() > 0.5 ? RED : GOLD).setAlpha(0.9); root.add(em); scene.tweens.add({ targets: em, y: v.y0 + Math.random() * H * 0.4, x: em.x + (Math.random() - 0.5) * 80, alpha: 0, angle: 180, duration: 1800 + Math.random() * 1200, onComplete: () => em.destroy() }); } });
      } rays.setAlpha(1).setAngle(0); scene.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });
      scene.tweens.add({ targets: pillar, alpha: 0, duration: 900 });
      const nh = fit(scene.add.image(cx, cy, b.tex), size).setTintFill(0xffffff).setAlpha(0); root.add(nh); const k1 = nh.scaleX;
      [title, sub, hint].forEach(x => root.bringToTop(x));
      scene.tweens.add({ targets: nh, alpha: 1, scaleX: { from: k1 * 1.7, to: k1 }, scaleY: { from: k1 * 0.6, to: k1 }, duration: 700, delay: 120, ease: 'Elastic.out', easeParams: [1.1, 0.5] });
      T(420, () => nh.clearTint());                  // la couleur se révèle sous la lumière
      scene.tweens.add({ targets: nh, y: cy - 8, duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 900 });
      halo.setAlpha(0.8).setDisplaySize(size * 2.4, size * 2.4).setTint(GOLD); scene.tweens.add({ targets: halo, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      // ── ACTE 5 · Titre : « ÉVOLUTION ! » claque, puis le nom du palier, puis on invite à continuer
      if (EPIC) title.setText('ÉVOLUTION LÉGENDAIRE !').setFontSize(36).setColor('#ffd166'); title.setScale(EPIC ? 4 : 3).setAlpha(0); scene.tweens.add({ targets: title, alpha: 1, scale: 1, duration: 360, delay: 600, ease: 'Back.out', onStart: () => sfx.play('coin') });
      scene.tweens.add({ targets: sub, alpha: 1, y: { from: v.y1 - 40, to: v.y1 - 62 }, duration: 500, delay: 1300 });
      T(1500, () => spark(false, 14));
      scene.tweens.add({ targets: hint, alpha: { from: 0.2, to: 1 }, duration: 650, yoyo: true, repeat: -1, delay: 2100, onStart: () => { ready = true; } });
    });
  }
  veil.on('pointerup', () => {
    if (!ready) return; ready = false; alive = false; sfx.play('click');
    scene.tweens.add({ targets: root, alpha: 0, duration: 300, onComplete: () => { root.destroy(); done(); } });
  });
}
