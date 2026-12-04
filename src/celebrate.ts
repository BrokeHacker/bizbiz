import Phaser from 'phaser';
import { FONT } from './config';
import { mosKey, equipped } from './cosmetics';

/**
 * Le moustique (skin équipé) joue sa célébration de victoire autour de (x, y).
 * Sert à l'écran de fin et à l'aperçu dans la boutique.
 */
export function celebrate(scene: Phaser.Scene, x: number, y: number, scale = 4, kind = equipped('win'), skin = equipped('skin')) {
  const im = scene.add.image(x, y, mosKey('a', 2, skin)).setScale(0);
  scene.tweens.add({ targets: im, scale, duration: 320, ease: 'Back.out' });
  const fx = scene.add.graphics();
  let f = 0, t = 0;
  const say = (s: string, c: string, size = 30) => {
    const tx = scene.add.text(x + 60, y - 50, s, { fontFamily: FONT, fontSize: size + 'px', color: c, stroke: '#1a1530', strokeThickness: 6 }).setOrigin(0.5).setScale(0);
    scene.tweens.add({ targets: tx, scale: 1, duration: 220, ease: 'Back.out' });
    scene.tweens.add({ targets: tx, alpha: 0, y: tx.y - 30, delay: 900, duration: 400, onComplete: () => tx.destroy() });
  };
  const ev = scene.time.addEvent({
    delay: 33, loop: true, callback: () => {
      if (!im.active) { ev.remove(); return; }
      f++; t += 0.033;
      im.setTexture(mosKey(f % 4 < 2 ? 'a' : 'b', 2, skin));
      fx.clear();
      const ph = t % 4; // une célébration dure 4 s puis recommence
      switch (kind) {
        case 'danse': {
          im.setPosition(x + Math.sin(t * 6) * 26, y - Math.abs(Math.sin(t * 6)) * 22).setRotation(Math.sin(t * 6) * 0.45).setFlipX(Math.sin(t * 3) > 0);
          for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1, nx = x + Math.cos(a) * 80, ny = y - 20 + Math.sin(a * 1.3) * 30; fx.fillStyle([0xffe066, 0x9be7ff, 0xff9ad5][i], 1).fillCircle(nx, ny, 6).fillRect(nx + 4, ny - 20, 3, 20).fillRect(nx + 4, ny - 20, 10, 3); }
          break;
        }
        case 'rot': {
          const sw = ph < 1.2 ? 1 + ph * 0.15 : ph < 1.4 ? 1.18 - (ph - 1.2) * 0.9 : 1;
          im.setPosition(x, y + Math.sin(t * 2) * 4).setScale(scale * sw).setRotation(0);
          if (Math.abs(ph - 1.2) < 0.017) say('BURP !', '#b6f36a', 34);
          if (ph > 1.2 && ph < 2.4) { const k = (ph - 1.2) / 1.2; fx.fillStyle(0xb6f36a, 0.5 * (1 - k)); for (let i = 0; i < 5; i++) fx.fillCircle(x + 50 + k * 60 + i * 9, y - 10 - i * 7 - k * 30, 10 + k * 14); }
          break;
        }
        case 'ventre': {
          const pat = Math.floor(t * 3) % 2;
          im.setPosition(x, y + Math.sin(t * 1.5) * 6).setScale(scale * (1 + pat * 0.06), scale * (1 - pat * 0.04)).setRotation(-0.1);
          if (Math.abs(ph - 0.8) < 0.017) say('Miam…', '#ff8a9a', 26);
          for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1, hx = x - 40 + i * 40, hy = y - 40 - k * 70; fx.fillStyle(0xff5d73, 1 - k); fx.fillCircle(hx - 4, hy, 5).fillCircle(hx + 4, hy, 5).fillTriangle(hx - 9, hy + 1, hx + 9, hy + 1, hx, hy + 11); }
          break;
        }
        case 'looping': {
          const k = Math.min(1, ph / 2.2), a = k * Math.PI * 6;
          const px = x + Math.sin(a) * 70, py = y - (1 - Math.cos(a)) * 55;
          im.setPosition(px, py).setRotation(k < 1 ? a - Math.PI / 2 + Math.PI / 2 : Math.sin(t * 4) * 0.1).setFlipX(false);
          if (k < 1) for (let i = 1; i < 14; i++) { const b = Math.max(0, a - i * 0.18); fx.fillStyle(0xbee6ff, 0.5 - i * 0.035).fillCircle(x + Math.sin(b) * 70, y - (1 - Math.cos(b)) * 55, 6 - i * 0.3); }
          if (Math.abs(ph - 2.25) < 0.017) say('×3 !', '#ffe066', 30);
          break;
        }
        case 'boule': {
          im.setPosition(x - 20, y + Math.sin(t * 3) * 5).setRotation(ph < 1 ? -ph * 0.6 : 0).setFlipX(false);
          if (ph > 1 && ph < 1.8) { const k = (ph - 1) / 0.8; fx.fillStyle(0xffffff, 1).fillCircle(x + 10 + k * 150, y - 30 - Math.sin(k * Math.PI) * 60, 12 + k * 10); }
          if (ph >= 1.8 && ph < 2.8) { const k = (ph - 1.8); fx.fillStyle(0xffffff, 1 - k); for (let i = 0; i < 8; i++) { const ang = i * 0.8; fx.fillCircle(x + 160 + Math.cos(ang) * (14 + k * 40), y - 30 + Math.sin(ang) * (14 + k * 40), 7 * (1 - k * 0.6)); } }
          if (Math.abs(ph - 1.8) < 0.017) say('PAF !', '#ffffff', 28);
          break;
        }
        default:
          im.setPosition(x + Math.sin(t * 1.6) * 40, y + Math.sin(t * 3.2) * 14).setRotation(Math.cos(t * 1.6) * 0.25).setFlipX(Math.cos(t * 1.6) < 0);
      }
    },
  });
  scene.events.once('shutdown', () => ev.remove());
  return { im, fx, stop: () => { ev.remove(); im.destroy(); fx.destroy(); } };
}
