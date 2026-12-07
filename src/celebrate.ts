import Phaser from 'phaser';
import { FONT } from './config';
import { mosKey, equipped, HD_CHAMPS } from './cosmetics';
import { liveAntennae } from './antenna';

/**
 * Le moustique (skin équipé) joue sa célébration de victoire autour de (x, y).
 * Sert à l'écran de fin et à l'aperçu dans la boutique.
 */
export function celebrate(scene: Phaser.Scene, x: number, y: number, scale = 4, kind = equipped('win'), skin = equipped('skin')) {
  const hd = HD_CHAMPS[skin], useHd = !!hd && scene.textures.exists(hd.tex);
  if (useHd) scale *= 42 / scene.textures.get(hd.tex).getSourceImage().width;
  const im = scene.add.image(x, y, useHd ? hd.tex : mosKey('a', 2, skin)).setScale(0);
  scene.tweens.add({ targets: im, scale, duration: 320, ease: 'Back.out' });
  if (!useHd) liveAntennae(scene, im);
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
      if (!useHd) im.setTexture(mosKey(f % 4 < 2 ? 'a' : 'b', 2, skin));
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
        case 'dab': {
          const pose = ph > 0.9 && ph < 2.4;
          im.setPosition(x + (pose ? -10 : Math.sin(t * 3) * 10), y + (pose ? 4 : Math.sin(t * 6) * 6)).setRotation(pose ? -0.55 : 0).setFlipX(false);
          if (pose) { fx.lineStyle(6, 0xbee6ff, 0.95).lineBetween(x - 20, y - 10, x + 40, y - 52).lineBetween(x - 20, y + 6, x - 64, y - 14); fx.lineStyle(3, 0xffe066, 0.9).lineBetween(x + 42, y - 54, x + 54, y - 64).lineBetween(x + 46, y - 46, x + 60, y - 50); }
          if (Math.abs(ph - 0.92) < 0.017) say('DAB !', '#9be7ff', 34);
          break;
        }
        case 'toupie': {
          const sp = ph < 2.6 ? Math.min(1, ph) * 22 : Math.max(0, 22 - (ph - 2.6) * 18);
          im.setPosition(x + (ph > 2.6 ? Math.sin(t * 5) * 6 * (4 - ph) : 0), y).setRotation(t * sp).setFlipX(false);
          if (sp > 10) for (let i = 0; i < 3; i++) { const an = t * sp * 0.5 + i * 2.1; fx.fillStyle(0xbee6ff, 0.6).fillRect(x + Math.cos(an) * 56 - 3, y + Math.sin(an) * 18 + 30 - 3, 6, 6); }
          if (Math.abs(ph - 2.9) < 0.017) say('Tournis…', '#b6f36a', 24);
          break;
        }
        case 'moonwalk': {
          const k = ph < 3 ? ph / 3 : 1 - (ph - 3);
          im.setPosition(x + 70 - k * 140, y + Math.abs(Math.sin(t * 9)) * -4).setRotation(0).setFlipX(true);
          for (let i = 1; i < 6; i++) fx.fillStyle(0xffffff, 0.12 - i * 0.02).fillRect(x + 70 - k * 140 + i * 14, y + 24, 10, 3);
          if (Math.abs(ph - 1.5) < 0.017) say('Hee-hee !', '#ffffff', 26);
          break;
        }
        case 'feux': {
          im.setPosition(x, y + Math.sin(t * 2.5) * 6).setRotation(Math.sin(t * 2.5) * 0.1).setFlipX(false);
          const C3 = [0xff5d73, 0xffe066, 0x4fc3f7];
          for (let r = 0; r < 3; r++) {
            const st = r * 0.7, k = ph - st; if (k < 0 || k > 2) continue;
            const bx = x + (r - 1) * 110, by = y - 150 + (r % 2) * 30;
            if (k < 0.6) { const q = k / 0.6; fx.fillStyle(0xfff6c8, 1).fillRect(bx - 2, y + 20 - (y + 20 - by) * q, 4, 10); }
            else { const q = (k - 0.6) / 1.4; for (let i = 0; i < 14; i++) { const an = i / 14 * Math.PI * 2; fx.fillStyle(C3[r], 1 - q).fillCircle(bx + Math.cos(an) * 60 * q, by + Math.sin(an) * 60 * q + q * q * 30, 4); } }
          }
          break;
        }
        case 'couronne': {
          im.setPosition(x, y + Math.sin(t * 2) * 4).setRotation(0).setFlipX(false);
          const k = Math.min(1, ph / 1.1), cy = y - 220 + k * k * 180, bounce = ph > 1.1 && ph < 1.4 ? Math.sin((ph - 1.1) / 0.3 * Math.PI) * 10 : 0, cxx = x + 26;
          const yy = cy - bounce;
          fx.fillStyle(0x1a1530, 1).fillRect(cxx - 22, yy - 16, 44, 22);
          fx.fillStyle(0xffd166, 1).fillRect(cxx - 19, yy - 4, 38, 8).fillTriangle(cxx - 19, yy - 4, cxx - 19, yy - 18, cxx - 8, yy - 4).fillTriangle(cxx - 8, yy - 4, cxx, yy - 20, cxx + 8, yy - 4).fillTriangle(cxx + 8, yy - 4, cxx + 19, yy - 18, cxx + 19, yy - 4);
          fx.fillStyle(0xff5d73, 1).fillRect(cxx - 2, yy - 2, 4, 4); fx.fillStyle(0x4fc3f7, 1).fillRect(cxx - 13, yy - 2, 4, 4).fillRect(cxx + 9, yy - 2, 4, 4);
          if (ph > 1.1) for (let i = 0; i < 4; i++) { const an = t * 2 + i * 1.57; fx.fillStyle(0xfff6c8, 0.8).fillRect(cxx + Math.cos(an) * 34 - 2, yy - 6 + Math.sin(an) * 10 - 2, 4, 4); }
          if (Math.abs(ph - 1.15) < 0.017) say('LE ROI !', '#ffd166', 30);
          break;
        }
        case 'trophee': {
          const up = Math.min(1, Math.max(0, (ph - 0.3) / 0.5));
          im.setPosition(x - 10, y + 10).setRotation(-0.2 * up).setFlipX(false);
          const tx2 = x + 34, ty = y - 10 - up * 50;
          fx.fillStyle(0x1a1530, 1).fillRect(tx2 - 18, ty - 24, 36, 30).fillRect(tx2 - 6, ty + 4, 12, 12).fillRect(tx2 - 14, ty + 14, 28, 8);
          fx.fillStyle(0xffd166, 1).fillRect(tx2 - 15, ty - 21, 30, 22).fillRect(tx2 - 3, ty + 1, 6, 13).fillRect(tx2 - 11, ty + 15, 22, 5);
          fx.lineStyle(4, 0xffd166, 1).strokeCircle(tx2 - 18, ty - 12, 7).strokeCircle(tx2 + 18, ty - 12, 7);
          fx.fillStyle(0xfff6c8, 0.8).fillRect(tx2 - 10, ty - 18, 4, 14);
          if (up >= 1) for (let i = 0; i < 18; i++) { const q = ((t * 0.5 + i / 18) % 1), cx2 = x - 120 + (i * 53) % 240; fx.fillStyle([0xff5d73, 0xffe066, 0x7dffa8, 0x4fc3f7][i % 4], 1 - q).fillRect(cx2 + Math.sin(t * 3 + i) * 8, y - 160 + q * 220, 6, 6 * Math.abs(Math.cos(t * 5 + i))); }
          if (Math.abs(ph - 0.85) < 0.017) say('CHAMPION !', '#ffd166', 28);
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
