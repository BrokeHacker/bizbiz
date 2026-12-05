import Phaser from 'phaser';
import { FONT } from './config';
import { mosKey, equipped, type Item } from './cosmetics';
import { drawChest } from './chestArt';

const RB = [0xff5d73, 0xffa94d, 0xffe066, 0x7dffa8, 0x4fc3f7, 0xb36bff];

/** Petite vignette d'un cosmétique, centrée en (x, y), taille ~80 px. Renvoie les objets créés. */
export function preview(scene: Phaser.Scene, i: Item, x: number, y: number, s = 1): Phaser.GameObjects.GameObject[] {
  const out: Phaser.GameObjects.GameObject[] = [];
  if (i.kind === 'chest') { const g = scene.add.graphics(); drawChest(g, x, y + 4 * s, 1.5 * s, i.id, 'or', 0, 0.6); return [g]; }
  if (i.kind === 'skin') { out.push(scene.add.image(x, y, mosKey('a', 2, i.id)).setScale(2.6 * s)); return out; }
  const g = scene.add.graphics(); out.push(g);
  const note = (nx: number, ny: number, c: number) => g.fillStyle(c, 1).fillCircle(nx, ny, 5 * s).fillRect(nx + 3 * s, ny - 16 * s, 3 * s, 16 * s).fillRect(nx + 3 * s, ny - 16 * s, 8 * s, 3 * s);
  const flake = (fx: number, fy: number, r: number) => { g.fillStyle(0xffffff, 1).fillRect(fx - r, fy - 1.5, r * 2, 3).fillRect(fx - 1.5, fy - r, 3, r * 2); };
  const gift = (gx: number, gy: number, c: number) => g.fillStyle(0x1a1530, 1).fillRect(gx - 13, gy - 13, 26, 26).fillStyle(c, 1).fillRect(gx - 11, gy - 11, 22, 22).fillStyle(0xffe066, 1).fillRect(gx - 2, gy - 11, 4, 22).fillRect(gx - 11, gy - 2, 22, 4);
  const mini = (dx = 0, dy = 0, sc = 1.6) => out.push(scene.add.image(x + dx * s, y + dy * s, mosKey('a', 1, equipped('skin'))).setScale(sc * s));
  const label = (t: string, c: string, size = 22) => out.push(scene.add.text(x, y, t, { fontFamily: FONT, fontSize: Math.round(size * s) + 'px', color: c, stroke: '#1a1530', strokeThickness: 5 }).setOrigin(0.5));
  const k = `${i.kind}:${i.id}`;
  switch (k) {
    case 'trail:aucune': mini(); break;
    case 'trail:paillettes': [[-30, -6], [-22, 10], [-40, 4], [-14, -14], [-48, -10]].forEach(([dx, dy], n) => g.fillStyle([0xffe066, 0xffffff, 0xff9ad5, 0x9be7ff][n % 4], 1).fillRect(x + dx * s, y + dy * s, 5 * s, 5 * s)); mini(14, 0); break;
    case 'trail:notes': note(x - 34 * s, y + 2 * s, 0xffe066); note(x - 16 * s, y - 14 * s, 0x9be7ff); mini(16, 4); break;
    case 'trail:flammes': [[-40, 4, 7, 0xff5d3a], [-28, -2, 9, 0xffa94d], [-14, 2, 10, 0xffe066]].forEach(([dx, dy, r, c]) => g.fillStyle(c, 1).fillCircle(x + dx * s, y + dy * s, r * s)); mini(14, 0); break;
    case 'trail:arcenciel': RB.forEach((c, n) => g.lineStyle(3 * s, c, 1).beginPath().arc(x + 6 * s, y + 30 * s, (40 - n * 4) * s, Math.PI * 1.05, Math.PI * 1.6).strokePath()); mini(16, -8); break;
    case 'trail:flocons': flake(x - 36 * s, y - 8 * s, 7 * s); flake(x - 20 * s, y + 10 * s, 6 * s); flake(x - 44 * s, y + 12 * s, 5 * s); mini(14, 0); break;
    case 'trail:bulles': [[-40, 6, 9, 0xbfe9ff], [-24, -10, 7, 0xffd1f2], [-48, -12, 5, 0xd6ffe4]].forEach(([dx, dy, r, c]) => g.lineStyle(2 * s, c, 1).strokeCircle(x + dx * s, y + dy * s, r * s)); mini(14, 0); break;
    case 'trail:fumee': [[-46, 2, 11], [-32, -2, 9], [-20, 2, 7]].forEach(([dx, dy, r]) => g.fillStyle(0x9a9aa8, 0.6).fillCircle(x + dx * s, y + dy * s, r * s)); mini(14, 0); break;
    case 'trail:coeurs': [[-38, 4, 0xff5d73], [-20, -12, 0xff9ad5]].forEach(([dx, dy, c]) => { const hx = x + dx * s, hy = y + dy * s; g.fillStyle(c, 1).fillCircle(hx - 4 * s, hy, 5 * s).fillCircle(hx + 4 * s, hy, 5 * s).fillTriangle(hx - 9 * s, hy + 1 * s, hx + 9 * s, hy + 1 * s, hx, hy + 11 * s); }); mini(16, 4); break;
    case 'trail:etoiles': [[-40, 8, 7], [-24, -10, 6], [-50, -8, 4]].forEach(([dx, dy, r]) => g.fillStyle(0xffe066, 1).fillRect(x + (dx - r) * s, y + dy * s - 1.5, r * 2 * s, 3).fillRect(x + dx * s - 1.5, y + (dy - r) * s, 3, r * 2 * s)); mini(14, 0); break;
    case 'trail:eclairs': g.lineStyle(3 * s, 0x9be7ff, 1).beginPath().moveTo(x - 50 * s, y - 6 * s).lineTo(x - 38 * s, y + 6 * s).lineTo(x - 28 * s, y - 8 * s).lineTo(x - 16 * s, y + 4 * s).strokePath(); mini(14, 0); break;
    case 'trail:galaxie': [[-46, 2, 10, 0x3d2470], [-32, -2, 9, 0x5b2a9a], [-18, 2, 8, 0x1e3a8a]].forEach(([dx, dy, r, c]) => g.fillStyle(c, 0.9).fillCircle(x + dx * s, y + dy * s, r * s)); [[-40, -6], [-26, 4], [-48, 6]].forEach(([dx, dy]) => g.fillStyle(0xffffff, 1).fillRect(x + dx * s, y + dy * s, 3 * s, 3 * s)); mini(14, 0); break;
    case 'win:dab': mini(-8, 4, 1.7); label('DAB !', '#9be7ff', 16); (out[out.length - 1] as Phaser.GameObjects.Text).setPosition(x + 24 * s, y - 22 * s); break;
    case 'win:toupie': g.lineStyle(3 * s, 0xbee6ff, 0.8).strokeEllipse(x, y + 18 * s, 70 * s, 18 * s); mini(0, -4, 1.7); (out[out.length - 1] as Phaser.GameObjects.Image).setRotation(0.8); break;
    case 'win:moonwalk': mini(4, 2, 1.7); (out[out.length - 1] as Phaser.GameObjects.Image).setFlipX(true); for (let n = 1; n < 4; n++) g.fillStyle(0xffffff, 0.4 - n * 0.1).fillRect(x + (20 + n * 12) * s, y + 20 * s, 9 * s, 3 * s); break;
    case 'win:feux': [[-22, -14, 0xff5d73], [22, -4, 0x4fc3f7]].forEach(([dx, dy, c]) => { for (let n = 0; n < 10; n++) { const a = n / 10 * Math.PI * 2; g.fillStyle(c, 1).fillCircle(x + (dx + Math.cos(a) * 14) * s, y + (dy + Math.sin(a) * 14) * s, 2.5 * s); } }); mini(0, 22, 1.2); break;
    case 'win:couronne': mini(0, 8, 1.7); { const cx = x + 8 * s, cy = y - 18 * s; g.fillStyle(0xffd166, 1).fillRect(cx - 14 * s, cy, 28 * s, 6 * s).fillTriangle(cx - 14 * s, cy, cx - 14 * s, cy - 10 * s, cx - 6 * s, cy).fillTriangle(cx - 6 * s, cy, cx, cy - 12 * s, cx + 6 * s, cy).fillTriangle(cx + 6 * s, cy, cx + 14 * s, cy - 10 * s, cx + 14 * s, cy); } break;
    case 'win:trophee': mini(-18, 8, 1.5); { const tx = x + 20 * s, ty = y - 6 * s; g.fillStyle(0xffd166, 1).fillRect(tx - 11 * s, ty - 14 * s, 22 * s, 16 * s).fillRect(tx - 2 * s, ty + 2 * s, 4 * s, 9 * s).fillRect(tx - 8 * s, ty + 10 * s, 16 * s, 4 * s); } break;
    case 'crack:classique': label('CRAC !', '#ff5d73', 24); break;
    case 'crack:confettis': for (let n = 0; n < 14; n++) { const a = n * 0.9, r = 14 + (n % 3) * 10; g.fillStyle(RB[n % 6], 1).fillRect(x + Math.cos(a) * r * s - 3, y + Math.sin(a) * r * s - 3, 6 * s, 6 * s); } break;
    case 'crack:eclair': g.lineStyle(10 * s, 0xffffff, 0.35).beginPath().moveTo(x + 6 * s, y - 34 * s).lineTo(x - 8 * s, y - 4 * s).lineTo(x + 8 * s, y).lineTo(x - 6 * s, y + 32 * s).strokePath();
      g.lineStyle(5 * s, 0xfff39a, 1).beginPath().moveTo(x + 6 * s, y - 34 * s).lineTo(x - 8 * s, y - 4 * s).lineTo(x + 8 * s, y).lineTo(x - 6 * s, y + 32 * s).strokePath(); break;
    case 'crack:ko': label('K.O. !', '#ff5d73', 28); break;
    case 'crack:artifice': [[-16, -8, 0xffe066], [18, 6, 0x4fc3f7]].forEach(([dx, dy, c]) => { for (let n = 0; n < 10; n++) { const a = n / 10 * Math.PI * 2; g.fillStyle(c, 1).fillCircle(x + (dx + Math.cos(a) * 16) * s, y + (dy + Math.sin(a) * 16) * s, 3 * s); } }); break;
    case 'crack:cadeaux': gift(x - 18 * s, y + 6 * s, 0xff5d73); gift(x + 16 * s, y - 10 * s, 0x7dffa8); break;
    case 'win:classique': mini(0, 0, 2); break;
    case 'win:danse': mini(-6, 2, 1.8); note(x + 26 * s, y - 6 * s, 0xffe066); break;
    case 'win:rot': mini(-14, 4, 1.8); label('BURP', '#b6f36a', 16); (out[out.length - 1] as Phaser.GameObjects.Text).setPosition(x + 22 * s, y - 20 * s); break;
    case 'win:ventre': out.push(scene.add.image(x, y, mosKey('a', 2, equipped('skin'))).setScale(2.1 * s, 1.9 * s)); g.fillStyle(0xff5d73, 1).fillCircle(x + 22 * s, y - 24 * s, 5 * s).fillCircle(x + 30 * s, y - 24 * s, 5 * s).fillTriangle(x + 17 * s, y - 23 * s, x + 35 * s, y - 23 * s, x + 26 * s, y - 13 * s); break;
    case 'win:looping': g.lineStyle(3 * s, 0xbee6ff, 0.8).strokeCircle(x, y - 4 * s, 26 * s); mini(0, 22, 1.4); break;
    case 'win:boule': mini(-18, 4, 1.6); g.fillStyle(0xffffff, 1).fillCircle(x + 24 * s, y - 10 * s, 10 * s); break;
  }
  return out;
}
