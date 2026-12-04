import Phaser from 'phaser';
import { W, T, C } from '../config';
import { CHAPTERS, chapterLevels, chapterOpen, levelOpen, starsTotal, CAMPAIGN, partStars, partOpen, PART_NEED } from '../data/campaign';
import { responsiveMenu } from '../view';
import { save } from '../save';
import { sfx } from '../audio';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, panel, button, starfield, fadeIn, keys, SECONDARY } from '../ui';

const MAX = CAMPAIGN.length * 3;

/** Liste des 5 chapitres. */
export class ChaptersScene extends Phaser.Scene {
  constructor() { super('Chapters'); }

  create() {
    responsiveMenu(this); fadeIn(this); starfield(this); music.play();
    const total = starsTotal(save.stars);
    text(this, W / 2, 86, 'CAMPAGNE', 38, T.gold);
    this.add.image(W / 2 - 46, 132, 'star').setScale(0.8);
    text(this, W / 2 + 10, 132, `${total} / ${MAX}`, 20, T.white);

    CHAPTERS.forEach((ch, i) => {
      const y = 190 + i * 128, x = 40, w = W - 80, h = 110, open = chapterOpen(ch.id, save.stars);
      const lv = chapterLevels(ch.id), got = lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0), done = lv.filter(l => save.done[l.id]).length;
      const g = this.add.graphics(); const p = new Painter(g);
      const draw = (hover: boolean) => {
        g.clear();
        p.rrect(x - 3, y - 3, w + 6, h + 12, 15, C.ink);
        p.rrect(x, y, w, h + 6, 12, open ? ch.color : 0x0e0c20);
        p.rrect(x, y, w, h, 12, !open ? 0x141226 : hover ? C.panel2 : C.panel);
        p.rrect(x + 3, y + 3, w - 6, 3, 2, 0xffffff, open ? 0.08 : 0.03);
        if (open) { p.rect(x + 100, y + 84, 260, 8, 0x0e0c20); p.rect(x + 100, y + 84, 260 * done / 10, 8, ch.color); }
      };
      draw(false);
      const tex = this.textures.get(open ? ch.icon : 'lock').getSourceImage() as HTMLCanvasElement;
      this.add.image(x + 50, y + h / 2, open ? ch.icon : 'lock').setScale(Math.min(1.8, 48 / Math.max(tex.width, tex.height))).setAlpha(open ? 1 : 0.6);
      text(this, x + 100, y + 28, `${ch.id}. ${ch.name}`, 23, open ? T.white : '#6b6596').setOrigin(0, 0.5);
      text(this, x + 100, y + 58, open ? ch.sub : `${PART_NEED} ★ dans la partie 2 du chapitre ${ch.id - 1} (${partStars(ch.id - 1, 2)}/${PART_NEED})`, 15, open ? T.dim : '#55507a').setOrigin(0, 0.5);
      if (open) {
        this.add.image(x + w - 92, y + 40, 'star').setScale(0.7);
        text(this, x + w - 20, y + 40, `${got}/30`, 18, T.gold).setOrigin(1, 0.5);
        text(this, x + w - 20, y + 84, `${done}/10`, 14, T.dim).setOrigin(1, 0.5);
        const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
        z.on('pointerover', () => draw(true)); z.on('pointerout', () => draw(false));
        z.on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.start('Map', { ch: ch.id }); });
      }
    });
    const back = () => this.scene.start('Menu');
    button(this, W / 2, 870, 'Retour', back, { w: 200, h: 48, size: 18, ...SECONDARY });
    keys(this, undefined, back);
  }
}

/** Carte d'un chapitre : 10 étapes sur un chemin sinueux. */
export class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }

  create(data: { ch: number }) {
    const ch = CHAPTERS[(data.ch || 1) - 1], lv = chapterLevels(ch.id);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play();
    panel(this, 24, 40, W - 48, 880, C.panel);
    text(this, W / 2, 80, `CHAPITRE ${ch.id}`, 15, T.dim);
    text(this, W / 2, 112, ch.name, 32, T.gold);

    const pos = lv.map((_, i) => ({ x: Math.round(300 + Math.sin(i * 1.25 + 0.3) * 150), y: 206 + i * 63 + (i >= 5 ? 40 : 0) }));
    const g = this.add.graphics(); const p = new Painter(g);
    for (let i = 0; i < pos.length - 1; i++) p.dashed(pos[i].x, pos[i].y, pos[i + 1].x, pos[i + 1].y, 5, ch.color, 0.8, 12);

    // Séparateur entre les deux parties du chapitre
    {
      const by = (pos[4].y + pos[5].y) / 2, o2 = partOpen(ch.id, 2), got = partStars(ch.id, 1);
      const gb = this.add.graphics(); new Painter(gb).rrect(60, by - 19, W - 120, 38, 12, C.ink);
      new Painter(gb).rrect(63, by - 16, W - 126, 32, 10, o2 ? 0x2b2552 : 0x1a1530);
      if (o2) text(this, W / 2, by, `PARTIE 2 · débloquée avec ${got} ★`, 17, T.green);
      else { const t = text(this, W / 2 + 14, by, `PARTIE 2 : ${PART_NEED} ★ requises · ${got}/${PART_NEED}`, 17, T.gold); this.add.image(t.x - t.width / 2 - 16, by, 'lock').setScale(0.8); }
    }
    let firstOpenUndone = -1;
    lv.forEach((L, i) => {
      const { x, y } = pos[i], open = levelOpen(L, save.stars), st = save.stars[L.id] || 0, dn = !!save.done[L.id], bits = save.sbits[L.id] || 0, boss = i === 9;
      if (open && !dn && firstOpenUndone < 0) firstOpenUndone = i;
      const r = boss ? 32 : 26;
      p.circle(x, y + 4, r + 3, C.ink);
      p.circle(x, y, r + 3, C.ink);
      p.circle(x, y, r, !open ? 0x2a2648 : dn ? ch.color : 0xffd166);
      p.circle(x, y - r * 0.35, r * 0.6, 0xffffff, open ? 0.12 : 0.04);
      if (open) text(this, x, y, boss ? '★' : String(i + 1), boss ? 26 : 22, dn ? T.white : '#1a1530', { stroke: undefined, strokeThickness: dn ? 4 : 0 });
      else this.add.image(x, y, 'lock').setScale(1);
      if (boss && open) this.add.image(x, y - r - 12, 'crown').setScale(1.4);
      const right = x < 300, tx = right ? x + r + 14 : x - r - 14;
      text(this, tx, y - 9, L.name.replace(/^BOSS( FINAL)? · /, ''), 15, open ? T.white : '#55507a', { align: right ? 'left' : 'right' }).setOrigin(right ? 0 : 1, 0.5);
      if (open) for (let k = 0; k < 3; k++) this.add.image(tx + (right ? 1 : -1) * (8 + k * 20), y + 13, (bits ? bits & (1 << k) : k < st) ? 'star' : 'star_off').setScale(0.42);
      if (!open) return;
      const z = this.add.zone(Math.min(x - r, right ? x - r : tx - 190), y - 30, 230, 60).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.start('Brief', { id: L.id }); });
    });
    if (firstOpenUndone >= 0) {
      const { x, y } = pos[firstOpenUndone];
      // Le moustique se pose du côté opposé au nom du niveau
      const mx = x < 300 ? x - 62 : x + 62;
      const m = this.add.image(mx, y - 4, 'mosq_a2').setScale(2).setFlipX(x >= 300);
      this.tweens.add({ targets: m, y: y - 14, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    const back = () => this.scene.start('Chapters');
    button(this, W / 2, 880, 'Chapitres', back, { w: 220, h: 48, size: 18, ...SECONDARY });
    keys(this, firstOpenUndone >= 0 ? () => this.scene.start('Brief', { id: lv[firstOpenUndone].id }) : undefined, back);
  }
}
