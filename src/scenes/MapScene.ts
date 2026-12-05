import Phaser from 'phaser';
import { W, T, C, NUM } from '../config';
import { CHAPTERS, chapterLevels, chapterOpen, levelOpen, starsTotal, CAMPAIGN, partStars, partOpen, partLevels, prevPart, PART_NEED, PART_SIZE } from '../data/campaign';
import type { Level } from '../data/levels';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, button, starfield, fadeIn, keys, SECONDARY } from '../ui';

const MAX = CAMPAIGN.length * 3;
const lift = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).lighten(k).color;
const shade = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).darken(k).color;

/** Pastille « ★ x / y » (compteur d'étoiles). */
function starChip(scene: Phaser.Scene, rx: number, cy: number, label: string, dim = false) {
  const t = text(scene, rx - 16, cy, label, 17, dim ? '#6b6596' : T.gold, { fontFamily: NUM, stroke: undefined, strokeThickness: 0 }).setOrigin(1, 0.5);
  const w = t.width + 58, p = new Painter(scene.add.graphics());
  p.rrect(rx - w - 2, cy - 18, w + 4, 36, 18, C.ink);
  p.rrect(rx - w, cy - 16, w, 32, 16, dim ? 0x1a1733 : 0x2a2350);
  scene.add.image(rx - w + 22, cy, dim ? 'star_off' : 'star').setScale(0.5);
  t.setDepth(1);
  return w;
}

/** Container qui s'enfonce légèrement au toucher et réagit au survol. */
function pressable(scene: Phaser.Scene, c: Phaser.GameObjects.Container, w: number, h: number, onHover: (on: boolean) => void, onTap: () => void) {
  const z = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  c.add(z);
  z.on('pointerover', () => onHover(true));
  z.on('pointerout', () => { onHover(false); scene.tweens.add({ targets: c, scale: 1, duration: 90 }); });
  z.on('pointerdown', () => scene.tweens.add({ targets: c, scale: 0.97, duration: 70 }));
  z.on('pointerup', () => { scene.tweens.add({ targets: c, scale: 1, duration: 90 }); sfx.unlock(); sfx.play('click'); onTap(); });
}

/** Liste des 5 chapitres. */
export class ChaptersScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Chapters'); }

  create() {
    responsiveMenu(this); fadeIn(this); starfield(this); music.play('campagne');
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, B = v.y1;
    const total = starsTotal(save.stars);
    const back = () => this.scene.start('Menu');
    button(this, L + 56, Y0 + 34, '‹ Menu', back, { w: 112, h: 42, size: 17, ...SECONDARY });
    // Mode test caché : 5 tapes rapides sur le titre ouvrent (ou referment) tous les niveaux.
    const ttl = text(this, W / 2, Y0 + 34, 'CAMPAGNE', 32, T.gold).setInteractive();
    let taps = 0, last = 0;
    ttl.on('pointerdown', () => {
      const now = Date.now(); taps = now - last < 600 ? taps + 1 : 1; last = now;
      if (taps >= 5) { save.all = !save.all; persist(); this.scene.restart(); }
    });
    starChip(this, R, Y0 + 34, `${total} / ${MAX}`);

    // Chapitre « en cours » : le premier ouvert qui n'est pas terminé
    const stats = CHAPTERS.map(ch => {
      const lv = chapterLevels(ch.id);
      return { open: chapterOpen(ch.id, save.stars), got: lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0), done: lv.filter(l => save.done[l.id]).length };
    });
    let curI = stats.findIndex(s => s.open && s.done < 10);
    if (curI < 0) curI = stats.map(s => s.open).lastIndexOf(true);

    const n = CHAPTERS.length, gap = 14, w = (R - L - gap * (n - 1)) / n, y = Y0 + 72, h = B - 14 - y;
    const hh = Math.round(h * 0.5);  // hauteur du bandeau coloré
    CHAPTERS.forEach((ch, i) => {
      const { open, got, done } = stats[i], cur = i === curI, full = done >= 10;
      const c = this.add.container(L + i * (w + gap) + w / 2, y + h / 2);
      const ox = -w / 2, oy = -h / 2;
      const g = this.add.graphics(), p = new Painter(g);
      const col = open ? ch.color : 0x2a2648;
      const draw = (hover: boolean) => {
        g.clear();
        p.rrect(ox - 3, oy - 3, w + 6, h + 6, 18, cur ? C.gold : C.ink);
        p.rrect(ox, oy, w, h, 16, !open ? 0x131126 : hover ? 0x262052 : 0x1c1838);
        // Bandeau coloré en dégradé pixel (3 paliers)
        p.rrect(ox, oy, w, hh, 16, hover ? lift(col, 6) : col);
        p.rect(ox, oy + hh - 16, w, 16, hover ? lift(col, 6) : col);
        p.rect(ox, oy + hh * 0.55, w, hh * 0.45, 0x000000, 0.12);
        p.rect(ox, oy + hh * 0.8, w, hh * 0.2, 0x000000, 0.12);
        p.rect(ox, oy + hh, w, 3, 0x000000, 0.35);
        p.rect(ox + 14, oy + 6, w - 28, 3, 0xffffff, open ? 0.18 : 0.06);
      };
      draw(false);
      c.add(g);
      // Pastille « CH. N » + coche si terminé
      const tag = text(this, ox + 14, oy + 22, `CH. ${ch.id}`, 12, open ? T.white : '#6b6596', { fontStyle: 'bold' }).setOrigin(0, 0.5);
      const tg = new Painter(this.add.graphics());
      tg.rrect(ox + 8, oy + 12, tag.width + 12, 20, 10, 0x000000, 0.3);
      c.add([tg.g, tag]);
      if (full) {
        const ck = new Painter(this.add.graphics());
        ck.circle(-ox - 20, oy + 22, 12, 0x1a1530); ck.circle(-ox - 20, oy + 22, 10, 0x3fcf74);
        c.add([ck.g, text(this, -ox - 20, oy + 22, '✓', 14, T.white, { stroke: undefined, strokeThickness: 0 })]);
      }
      // Icône du chapitre
      const key = open ? ch.icon : 'lock';
      const tex = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
      const ic = this.add.image(0, oy + hh * 0.56, key).setScale(Math.min(3.2, Math.min(w * 0.5, hh * 0.58) / Math.max(tex.width, tex.height))).setAlpha(open ? 1 : 0.5);
      c.add(ic);
      if (open) this.tweens.add({ targets: ic, y: ic.y - 5, duration: 1000 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      // Titre + sous-titre
      const ty = oy + hh + 16;
      c.add(text(this, ox + 14, ty, ch.name, 19, open ? T.white : '#6b6596', { fontStyle: 'bold', align: 'left', wordWrap: { width: w - 24 } }).setOrigin(0, 0));
      // Pied de carte : progression + action
      const fy = -oy;
      if (open) {
        c.add(text(this, ox + 14, ty + 30, ch.sub, 12, T.dim, { align: 'left', wordWrap: { width: w - 24 }, stroke: undefined, strokeThickness: 0 }).setOrigin(0, 0));
        const sy = fy - 86;
        c.add(this.add.image(ox + 22, sy, 'star').setScale(0.45));
        c.add(text(this, ox + 36, sy, `${got}/30`, 15, T.gold, { fontFamily: NUM, stroke: undefined, strokeThickness: 0 }).setOrigin(0, 0.5));
        c.add(text(this, -ox - 14, sy, `${done}/10`, 13, T.dim, { stroke: undefined, strokeThickness: 0 }).setOrigin(1, 0.5));
        const bp = new Painter(this.add.graphics());
        bp.rrect(ox + 14, sy + 16, w - 28, 8, 4, 0x0e0c20);
        if (done) bp.rrect(ox + 14, sy + 16, Math.max(8, (w - 28) * done / 10), 8, 4, full ? 0x3fcf74 : lift(ch.color, 12));
        c.add(bp.g);
        // Bouton d'action
        const by = fy - 30, bw = w - 28;
        const ap = new Painter(this.add.graphics());
        ap.rrect(ox + 14, by - 18, bw, 36, 12, cur ? 0xc99a2e : 0x16132c);
        ap.rrect(ox + 14, by - 20, bw, 36, 12, cur ? C.gold : 0x2f2860);
        c.add([ap.g, text(this, 0, by - 2, cur ? (done ? 'CONTINUER ▶' : 'JOUER ▶') : full ? 'REJOUER' : 'OUVRIR', 15, cur ? '#1a1530' : T.white, { fontStyle: 'bold', stroke: undefined, strokeThickness: 0 })]);
        pressable(this, c, w, h, draw, () => this.scene.start('Map', { ch: ch.id }));
      } else {
        const need = partStars(ch.id - 1, 2);
        c.add(text(this, ox + 14, ty + 30, `Gagne ${PART_NEED} ★ en partie 2 du chapitre ${ch.id - 1}`, 12, '#8a84b8', { align: 'left', wordWrap: { width: w - 24 }, stroke: undefined, strokeThickness: 0 }).setOrigin(0, 0));
        const sy = fy - 40;
        const bp = new Painter(this.add.graphics());
        bp.rrect(ox + 14, sy, w - 28, 8, 4, 0x0e0c20);
        if (need) bp.rrect(ox + 14, sy, Math.max(8, (w - 28) * Math.min(1, need / PART_NEED)), 8, 4, 0x6b5fb0);
        c.add(bp.g);
        c.add(text(this, 0, sy + 24, `${need} / ${PART_NEED} ★`, 13, '#8a84b8', { stroke: undefined, strokeThickness: 0 }));
      }
      // Entrée en cascade
      c.setAlpha(0); c.y += 18;
      this.tweens.add({ targets: c, alpha: 1, y: c.y - 18, duration: 260, delay: 40 + i * 55, ease: 'Cubic.out' });
    });

    const go = curI >= 0 ? () => this.scene.start('Map', { ch: CHAPTERS[curI].id }) : undefined;
    keys(this, go, back);
  }
}

/** Carte d'un chapitre : 2 parties de 5 niveaux, chacune dans sa colonne. */
export class MapScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Map'); }

  create(data: { ch: number }) {
    const ch = CHAPTERS[(data.ch || 1) - 1], lv = chapterLevels(ch.id);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play('campagne');
    const v = view(this), VL = v.x0 + 18, VR = v.x1 - 18, Y0 = v.y0, VB = v.y1;
    text(this, W / 2, Y0 + 18, `CHAPITRE ${ch.id}`, 12, T.dim, { fontStyle: 'bold' });
    text(this, W / 2, Y0 + 44, ch.name, 26, T.gold);
    const chGot = lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0);
    starChip(this, VR, Y0 + 34, `${chGot} / ${lv.length * 3}`);

    let current: Level | null = null;
    let row = 0;
    for (const part of [1, 2]) {
      const levels = partLevels(ch.id, part), open = partOpen(ch.id, part), got = partStars(ch.id, part);
      const gap = 16, w = (VR - VL - gap) / 2, x = VL + (part - 1) * (w + gap), y = Y0 + 72, h = VB - 12 - y;
      const p = new Painter(this.add.graphics());
      p.rrect(x - 3, y - 3, w + 6, h + 6, 18, C.ink);
      p.rrect(x, y, w, h, 16, open ? 0x1c1838 : 0x131126);
      p.rrect(x, y, w, 5, 3, open ? ch.color : 0x2a2648);
      // En-tête : titre, compteur, jauge et objectif en clair
      text(this, x + 20, y + 30, `PARTIE ${part}`, 18, open ? T.white : '#6b6596', { fontStyle: 'bold' }).setOrigin(0, 0.5);
      const gt = text(this, x + w - 18, y + 30, `${got} / ${PART_SIZE * 3}`, 16, open ? T.gold : '#6b6596', { fontFamily: NUM, stroke: undefined, strokeThickness: 0 }).setOrigin(1, 0.5);
      this.add.image(x + w - 18 - gt.width - 16, y + 30, open ? 'star' : 'star_off').setScale(0.45);
      const bx = x + 20, bw = w - 40, by = y + 52, ok = got >= PART_NEED;
      p.rrect(bx, by, bw, 6, 3, 0x0e0c20);
      if (got) p.rrect(bx, by, Math.max(6, bw * got / 15), 6, 3, ok ? 0x3fcf74 : C.gold);
      p.rect(bx + bw * PART_NEED / 15 - 1, by - 3, 2, 12, 0xffffff, 0.35);
      const nextName = part === 1 ? 'la partie 2' : ch.id < CHAPTERS.length ? `le chapitre ${ch.id + 1}` : '';
      const goal = !nextName ? `Termine le grand voyage !` : ok ? `✓ ${nextName[0].toUpperCase() + nextName.slice(1)} débloqué${part === 1 ? 'e' : ''}` : `Encore ${PART_NEED - got} ★ pour débloquer ${nextName}`;
      text(this, bx, by + 20, goal, 12, ok ? T.green : T.dim, { stroke: undefined, strokeThickness: 0 }).setOrigin(0, 0.5);

      // Niveaux : une pilule tappable chacun
      const top = y + 88, avail = h - 88 - 12, ph = Math.min(60, (avail - 4 * 8) / 5), rg = (avail - 5 * ph) / 4;
      levels.forEach((L, k) => {
        const lo = levelOpen(L, save.stars), dn = !!save.done[L.id], boss = L.num === 10;
        const st = save.stars[L.id] || 0, bits = save.sbits[L.id] || 0;
        const isCur = lo && !dn && !current;
        if (isCur) current = L;
        const pw = w - 28, c = this.add.container(x + w / 2, top + k * (ph + rg) + ph / 2);
        const ox = -pw / 2, g = this.add.graphics(), q = new Painter(g);
        const base = isCur ? 0x3b3216 : !lo ? 0x16132c : boss ? 0x2e1530 : 0x262050;
        const draw = (hover: boolean) => {
          g.clear();
          q.rrect(ox - 2, -ph / 2 - 2, pw + 4, ph + 4, 14, isCur ? C.gold : boss && lo ? 0x8a2340 : C.ink);
          q.rrect(ox, -ph / 2, pw, ph, 12, hover && lo ? lift(base, 5) : base);
          q.rect(ox + 10, -ph / 2 + 3, pw - 20, 2, 0xffffff, lo ? 0.07 : 0.03);
        };
        draw(false);
        c.add(g);
        // Pastille numéro
        const bxl = ox + 10 + ph * 0.36, r = Math.min(19, ph * 0.34), bp = new Painter(this.add.graphics());
        bp.circle(bxl, 0, r + 2, C.ink);
        bp.circle(bxl, 0, r, !lo ? 0x2a2648 : isCur ? C.gold : boss ? 0xd0142f : dn ? ch.color : 0x3a3466);
        c.add(bp.g);
        if (lo) c.add(text(this, bxl, 1, boss ? '★' : String(L.num), 17, isCur ? '#1a1530' : T.white, { fontFamily: NUM, stroke: undefined, strokeThickness: 0 }));
        else c.add(this.add.image(bxl, 0, 'lock').setScale(0.6).setAlpha(0.6));
        if (boss && lo) c.add(this.add.image(bxl, -r - 4, 'crown').setScale(0.8));
        // Nom (+ étiquette BOSS)
        const nx = bxl + r + 14, nm = L.name.replace(/^BOSS( FINAL)? · /, '');
        if (boss) {
          c.add(text(this, nx, -9, nm, 16, lo ? T.white : '#55507a', { fontStyle: 'bold' }).setOrigin(0, 0.5));
          c.add(text(this, nx, 11, /FINAL/.test(L.name) ? 'BOSS FINAL' : 'BOSS', 11, lo ? T.rose : '#55507a', { fontStyle: 'bold', stroke: undefined, strokeThickness: 0 }).setOrigin(0, 0.5));
        } else c.add(text(this, nx, 0, nm, 16, lo ? T.white : '#55507a', { fontStyle: 'bold' }).setOrigin(0, 0.5));
        // Côté droit : JOUER pour le niveau en cours, sinon les étoiles
        const rx = -ox - 12;
        if (isCur) {
          const pp = new Painter(this.add.graphics());
          pp.rrect(rx - 92, -15, 92, 30, 15, C.gold);
          const b = this.add.container(0, 0, [pp.g, text(this, rx - 46, 0, 'JOUER ▶', 14, '#1a1530', { fontStyle: 'bold', stroke: undefined, strokeThickness: 0 })]);
          c.add(b);
          this.tweens.add({ targets: b, alpha: 0.75, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        } else if (lo) {
          [0, 1, 2].forEach(j => {
            const on = bits ? !!(bits & (1 << j)) : j < st;
            c.add(this.add.image(rx - 12 - (2 - j) * 26, 0, on ? 'star' : 'star_off').setScale(0.48).setAlpha(on ? 1 : 0.5));
          });
        }
        if (lo) pressable(this, c, pw, ph, draw, () => this.scene.start('Brief', { id: L.id }));
        c.setAlpha(0); c.x += 14;
        this.tweens.add({ targets: c, alpha: 1, x: c.x - 14, duration: 220, delay: 40 + row++ * 35, ease: 'Cubic.out' });
      });
      // Partie fermée : voile + explication
      if (!open) {
        const pp = prevPart(ch.id, part)!, need = partStars(pp[0], pp[1]);
        const vy = top + avail / 2, q = new Painter(this.add.graphics().setDepth(5));
        q.rect(x, top - 6, w, h - (top - 6 - y) - 6, 0x0b0d1a, 0.55);
        const cw = Math.min(w - 40, 340);
        q.rrect(x + w / 2 - cw / 2 - 3, vy - 53, cw + 6, 106, 16, C.ink);
        q.rrect(x + w / 2 - cw / 2, vy - 50, cw, 100, 14, 0x2a2350);
        this.add.image(x + w / 2, vy - 22, 'lock').setScale(1.2).setDepth(6);
        text(this, x + w / 2, vy + 8, `${PART_NEED} ★ en partie ${pp[1]} pour ouvrir`, 15, T.white, { fontStyle: 'bold' }).setDepth(6);
        text(this, x + w / 2, vy + 30, `${need} / ${PART_NEED} · encore ${PART_NEED - need} ★`, 14, T.gold, { stroke: undefined, strokeThickness: 0 }).setDepth(6);
      }
    }

    const back = () => this.scene.start('Chapters');
    button(this, VL + 70, Y0 + 34, '‹ Chapitres', back, { w: 140, h: 42, size: 16, ...SECONDARY });
    const cur = current as Level | null;
    keys(this, cur ? () => this.scene.start('Brief', { id: cur.id }) : undefined, back);
  }
}
