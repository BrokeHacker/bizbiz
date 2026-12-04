import Phaser from 'phaser';
import { W, T, C, NUM } from '../config';
import { CHAPTERS, chapterLevels, chapterOpen, levelOpen, starsTotal, CAMPAIGN, partStars, partOpen, partLevels, prevPart, PART_NEED, PART_SIZE } from '../data/campaign';
import type { Level } from '../data/levels';
import { responsiveMenu } from '../view';
import { save, persist } from '../save';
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
    // Mode test caché : 5 tapes rapides sur le titre ouvrent (ou referment) tous les niveaux.
    const ttl = text(this, W / 2, 86, 'CAMPAGNE', 38, T.gold).setInteractive();
    let taps = 0, last = 0;
    ttl.on('pointerdown', () => {
      const now = Date.now(); taps = now - last < 600 ? taps + 1 : 1; last = now;
      if (taps >= 5) { save.all = !save.all; persist(); this.scene.restart(); }
    });
    if (save.all) text(this, W / 2, 52, 'MODE TEST · tout est ouvert', 14, '#7dffa8');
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

/** Carte d'un chapitre : 2 parties de 5 niveaux, chacune dans sa carte. */
export class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }

  create(data: { ch: number }) {
    const ch = CHAPTERS[(data.ch || 1) - 1], lv = chapterLevels(ch.id);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play();
    panel(this, 24, 40, W - 48, 880, C.panel);
    text(this, W / 2, 76, `CHAPITRE ${ch.id}`, 15, T.dim);
    text(this, W / 2, 108, ch.name, 32, T.gold);

    let current: Level | null = null;
    for (const part of [1, 2]) {
      const levels = partLevels(ch.id, part), open = partOpen(ch.id, part), got = partStars(ch.id, part);
      const x = 44, w = W - 88, y = part === 1 ? 142 : 504, h = 348;
      const g = this.add.graphics(); const p = new Painter(g);
      // Carte de la partie
      p.rrect(x - 3, y - 3, w + 6, h + 6, 16, C.ink);
      p.rrect(x, y, w, h, 14, open ? 0x221d44 : 0x16132c);
      p.rrect(x, y, 8, h, 4, open ? ch.color : 0x2a2648);
      // En-tête : nom + étoiles + jauge avec repère à 13
      text(this, x + 26, y + 26, `PARTIE ${part}`, 20, open ? T.white : '#6b6596').setOrigin(0, 0.5);
      this.add.image(x + w - 92, y + 26, open ? 'star' : 'star_off').setScale(0.55);
      text(this, x + w - 18, y + 26, `${got} / ${PART_SIZE * 3}`, 18, open ? T.gold : '#6b6596', { fontFamily: NUM }).setOrigin(1, 0.5);
      const bx = x + 26, bw = w - 52, by = y + 52;
      p.rrect(bx, by, bw, 10, 5, 0x0e0c20);
      if (got) p.rrect(bx, by, Math.max(10, bw * got / 15), 10, 5, got >= PART_NEED ? 0x7dffa8 : C.gold);
      const tx = bx + bw * PART_NEED / 15;
      p.rect(tx - 1, by - 5, 3, 20, 0xffffff, 0.7);
      text(this, tx, by + 22, `${PART_NEED} ★`, 13, T.dim);
      // Niveaux : une ligne chacun
      levels.forEach((L, k) => {
        const ry = y + 104 + k * 50, lo = levelOpen(L, save.stars), dn = !!save.done[L.id], boss = L.num === 10;
        const st = save.stars[L.id] || 0, bits = save.sbits[L.id] || 0;
        const isCur = lo && !dn && !current;
        if (isCur) current = L;
        // Fond de ligne : doré pour le niveau à jouer, léger au survol
        const hg = this.add.graphics(), hp = new Painter(hg);
        const bg = (hover: boolean) => {
          hg.clear();
          if (isCur) { hp.rrect(x + 16, ry - 22, w - 32, 44, 10, C.gold); hp.rrect(x + 19, ry - 19, w - 38, 38, 8, hover ? 0x4a3f1c : 0x3b3216); }
          else if (hover) hp.rrect(x + 16, ry - 22, w - 32, 44, 10, 0x2f2860);
        };
        bg(false);
        const cp = new Painter(this.add.graphics());
        cp.circle(x + 50, ry, 19, C.ink);
        cp.circle(x + 50, ry, 17, !lo ? 0x2a2648 : dn ? ch.color : C.gold);
        if (lo) text(this, x + 50, ry, boss ? '★' : String(L.num), 18, dn ? T.white : '#1a1530', { fontFamily: NUM, stroke: undefined, strokeThickness: 0 });
        else this.add.image(x + 50, ry, 'lock').setScale(0.7).setAlpha(0.7);
        if (boss && lo) this.add.image(x + 50, ry - 22, 'crown');
        text(this, x + 82, ry, L.name.replace(/^BOSS( FINAL)? · /, ''), 17, !lo ? '#55507a' : T.white).setOrigin(0, 0.5);
        if (!lo) return;
        // Étoiles (3 étoiles vides et pâles si jamais joué) ; « JOUER » les remplace au survol
        const stars = [0, 1, 2].map(j => this.add.image(x + w - 86 + j * 26, ry, (bits ? bits & (1 << j) : j < st) ? 'star' : 'star_off').setScale(0.5));
        if (!dn) stars.forEach(i => i.setTintFill(0xd8d2f5).setAlpha(0.3));
        const play = text(this, x + w - 30, ry, 'JOUER ▶', 16, T.gold, { fontStyle: 'bold' }).setOrigin(1, 0.5).setVisible(false);
        const hover = (on: boolean) => { bg(on); stars.forEach(i => i.setVisible(!on)); play.setVisible(on); };
        const z = this.add.zone(x + 16, ry - 22, w - 32, 44).setOrigin(0).setInteractive({ useHandCursor: true });
        z.on('pointerover', () => hover(true)); z.on('pointerout', () => hover(false));
        z.on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.start('Brief', { id: L.id }); });
      });
      // Partie fermée : voile + explication
      if (!open) {
        const pp = prevPart(ch.id, part)!, need = partStars(pp[0], pp[1]);
        const vy = y + 104 + 2 * 50, p = new Painter(this.add.graphics());
        p.rect(x, y + 76, w, h - 80, 0x16132c, 0.55);
        p.rrect(x + 40, vy - 40, w - 80, 80, 14, C.ink);
        p.rrect(x + 43, vy - 37, w - 86, 74, 12, 0x2a2350);
        this.add.image(x + 84, vy, 'lock').setScale(1.3);
        text(this, x + 116, vy - 14, `Il te faut ${PART_NEED} ★ en partie 1`, 18, T.white).setOrigin(0, 0.5);
        text(this, x + 116, vy + 14, `Tu en as ${need} · encore ${PART_NEED - need} !`, 16, T.gold).setOrigin(0, 0.5);
      }
    }

    const back = () => this.scene.start('Chapters');
    button(this, W / 2, 884, 'Chapitres', back, { w: 220, h: 48, size: 18, ...SECONDARY });
    const cur = current as Level | null;
    keys(this, cur ? () => this.scene.start('Brief', { id: cur.id }) : undefined, back);
  }
}
