import Phaser from 'phaser';
import { T, C } from '../config';
import { CHAPTERS, chapterLevels, chapterOpen, levelOpen, starsTotal, CAMPAIGN, partStars, partOpen, partLevels, prevPart, PART_NEED, PART_SIZE } from '../data/campaign';
import { THROW, type Level } from '../data/levels';
import { dzFromId, dzName } from '../data/diseases';
import { World } from '../game/world';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { music } from '../music';
import { starfield, fadeIn } from '../ui';
import { drawChest, TIERS_INFO } from '../chestArt';
import { chestTier } from '../loot';
import { equipped } from '../cosmetics';
import { tx, cap, glass, backBtn, starChip, pill, thumb, loadThumbs, cover, vgrad, hgrad, tag, checkBadge, clockIcon, INK } from '../ui2';
import { hd, bevel, board, well, gbtn, ribbon, backBtn3, badge, fit, PAL, OUT, starCounter, backdrop, shine, gbar, type Pal } from '../ui3';

const MAX = CAMPAIGN.length * 3;
const clean = (n: string) => n.replace(/^BOSS( FINAL)? · /, '');
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const isBoss = (L: Level) => /^BOSS/.test(L.name);

/* ---------- Campagne : les chapitres en affiches ---------- */

export class ChaptersScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Chapters'); }

  preload() { loadThumbs(this, CHAPTERS.map(ch => chapterLevels(ch.id)[0].id)); }

  create() {
    responsiveMenu(this); fadeIn(this); music.play('campagne');
    const v = view(this), L = v.x0 + 24, R = v.x1 - 24, Y0 = v.y0, B = v.y1;
    backdrop(this, v, 0x5b3fd1);
    const back = () => this.scene.start('Menu');
    backBtn3(this, L + 25, Y0 + 34, back);
    const ttl = hd(this, L + 62, Y0 + 32, 'Campagne', 30).setOrigin(0, 0.5).setInteractive();
    let taps = 0, last = 0;  // mode test caché : 5 tapes rapides sur le titre
    ttl.on('pointerdown', () => {
      const now = Date.now(); taps = now - last < 600 ? taps + 1 : 1; last = now;
      if (taps >= 5) { save.all = !save.all; persist(); this.scene.restart(); }
    });
    starCounter(this, R, Y0 + 34, `${starsTotal(save.stars)} / ${MAX}`);

    const info = CHAPTERS.map(ch => {
      const lv = chapterLevels(ch.id);
      const open = chapterOpen(ch.id, save.stars), done = lv.filter(l => save.done[l.id]).length;
      return { ch, lv, open, done, got: lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0), next: open ? lv.find(l => levelOpen(l, save.stars) && !save.done[l.id]) : undefined };
    });
    let sel = info.findIndex(s => s.open && s.done < 10);
    const curI = sel;
    if (sel < 0) sel = Math.max(0, info.map(s => s.open).lastIndexOf(true));

    const top = Y0 + 72, H = B - 22 - top, gap = 14, n = CHAPTERS.length;
    const EW = Math.round(Math.min(400, (R - L) * 0.4)), CW = (R - L - EW - gap * (n - 1)) / (n - 1);
    const ex: number[] = info.map((_, i) => (i === sel ? 1 : 0));
    const dark = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).darken(k).color;
    const light = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).lighten(k).color;

    const cards = info.map((s, i) => {
      const { ch, open } = s, col = open ? ch.color : 0x5a5680;
      const fr = this.add.graphics();
      const mg = this.make.graphics({}, false), mask = mg.createGeometryMask();
      const img = this.add.image(0, top + H / 2, thumb(s.lv[0].id)); cover(img, EW, H);
      img.setTint(open ? 0xffffff : 0x3a3756).setMask(mask);
      const ov = this.add.graphics().setMask(mask);
      const nb = this.add.graphics(), num = hd(this, 0, 0, String(ch.id), 22);
      const icon = this.add.image(0, 0, ch.icon); fit(icon, 26).setVisible(open);
      const nameT = hd(this, 0, 0, ch.name, 22, open ? '#ffffff' : '#c9c5e6', { wordWrap: { width: EW - 40 }, align: 'left' }).setOrigin(0, 1);
      const subT = hd(this, 0, 0, ch.sub, 14, '#e8e4ff', { wordWrap: { width: EW - 40 }, align: 'left' }).setOrigin(0, 1);
      const bar = this.add.graphics();
      const starI = fit(this.add.image(0, 0, 'star'), 26).setVisible(open);
      const gotT = hd(this, 0, 0, open ? `${s.got}/30` : '', 16, '#ffe27a').setOrigin(0, 0.5);
      const misT = hd(this, 0, 0, open ? `${s.done}/10` : '', 14, '#ffffff').setOrigin(1, 0.5);
      const need = open ? 0 : partStars(ch.id - 1, 2);
      const lockI = open ? null : fit(this.add.image(0, 0, 'lock'), 54);
      const lockT = open ? null : hd(this, 0, 0, `${need} / ${PART_NEED}`, 22, '#ffe27a');
      const lockS = open ? null : hd(this, 0, 0, `★ en partie 2 du chap. ${ch.id - 1}`, 13, '#ffffff');
      if (lockI) this.tweens.add({ targets: lockI, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const tg = this.add.graphics(), tgT = i === curI ? hd(this, 0, 0, 'EN COURS', 13) : null;
      const chk = s.done >= 10 ? this.add.graphics() : null;
      const go = () => this.scene.start('Map', { ch: ch.id });
      const cta = gbtn(this, 0, 0, EW - 44, 56, s.next ? (s.done ? 'CONTINUER' : 'JOUER') : 'NIVEAUX', PAL.green, () => s.next ? this.scene.start('Brief', { id: s.next.id }) : go(), 26);
      const nextT = hd(this, 0, 0, s.next ? `Niveau ${s.next.num} · ${clean(s.next.name)}` : '', 14, '#ffffff').setOrigin(0, 1);
      const zone = this.add.zone(0, top, 10, H).setOrigin(0).setInteractive({ useHandCursor: true });
      this.children.bringToTop(cta.c);
      zone.on('pointerup', () => {
        sfx.unlock(); sfx.play('click');
        if (ex[i] > 0.5) { if (open) go(); } else expand(i);
      });
      return { s, col, fr, mg, mask, img, ov, nb, num, icon, nameT, subT, bar, starI, gotT, misT, lockI, lockT, lockS, tg, tgT, chk, cta, nextT, zone };
    });

    const place = (i: number, x: number, w: number) => {
      const c = cards[i], f = ex[i], { s, col } = c, dk = dark(col, 22), dd = dark(col, 40);
      // Cadre biseauté couleur chapitre
      c.fr.clear();
      c.fr.fillStyle(0x000000, 0.35).fillRoundedRect(x - 2, top + 10, w + 4, H + 4, 24);
      c.fr.fillStyle(OUT).fillRoundedRect(x - 4, top - 4, w + 8, H + 8 + 4, 24);
      if (f > 0.01) c.fr.lineStyle(5, 0xffe27a, f).strokeRoundedRect(x - 6, top - 6, w + 12, H + 16, 26);
      c.fr.fillStyle(dd).fillRoundedRect(x, top, w, H + 4, 20);
      c.fr.fillStyle(col).fillRoundedRect(x, top, w, H - 2, 20);
      c.fr.fillStyle(light(col, 18)).fillRoundedRect(x + 6, top + 3, w - 12, 5, 2.5);
      const ix = x + 7, iy = top + 10, iw = w - 14, ih = H - 20;
      c.mg.clear().fillStyle(0xffffff).fillRoundedRect(ix, iy, iw, ih, 14);
      c.img.x = ix + iw / 2;
      // Plaque basse
      const plH = s.open ? 96 + f * 92 : 110;
      c.ov.clear();
      c.ov.fillGradientStyle(dd, dd, dd, dd, 0.55, 0.55, 0, 0).fillRect(ix, iy, iw, 60);
      c.ov.fillGradientStyle(dk, dk, dk, dk, 0, 0, 0.95, 0.95).fillRect(ix, iy + ih - plH - 50, iw, 50);
      c.ov.fillStyle(dk, 0.95).fillRect(ix, iy + ih - plH, iw, plH);
      c.ov.lineStyle(2, 0xffffff, 0.12).lineBetween(ix, iy + ih - plH, ix + iw, iy + ih - plH);
      // Pastille numéro
      c.nb.clear(); bevel(c.nb, ix + 8, iy + 8, 44, 40, 14, s.open ? PAL.yellow : PAL.grey, 4);
      c.num.setPosition(ix + 30, iy + 27).setVisible(!s.open || f < 0.5);
      c.icon.setPosition(ix + 30, iy + 28).setVisible(s.open && f >= 0.5);
      c.chk?.clear(); if (c.chk) { c.chk.fillStyle(OUT).fillCircle(ix + iw - 22, iy + 26, 17).fillStyle(0x5fd63b).fillCircle(ix + iw - 22, iy + 26, 14); c.chk.lineStyle(4, 0xffffff).beginPath().moveTo(ix + iw - 29, iy + 26).lineTo(ix + iw - 24, iy + 31).lineTo(ix + iw - 15, iy + 20).strokePath(); }
      c.tg.clear(); if (c.tgT) { const tw = c.tgT.width + 22; c.tg.setAlpha(f); c.tgT.setAlpha(f); bevel(c.tg, ix + iw - tw - 8, iy + 10, tw, 24, 10, PAL.green, 3, 2.5); c.tgT.setPosition(ix + iw - tw / 2 - 8, iy + 21); }
      const pad = 14, bot = iy + ih - pad, tw2 = iw - pad * 2;
      if (s.open) {
        c.cta.c.setVisible(f > 0.6).setAlpha((f - 0.6) / 0.4).setPosition(ix + iw / 2, bot - 34);
        c.nextT.setVisible(f > 0.6).setAlpha((f - 0.6) / 0.4).setPosition(ix + pad, bot - 72);
        const by = bot - f * 96 - 12;
        c.bar.clear(); gbar(c.bar, ix + pad, by, tw2, 12, s.done / 10, s.done >= 10 ? 0x5fd63b : 0xffcc33);
        c.starI.setPosition(ix + pad + 10, by - 16);
        c.gotT.setPosition(ix + pad + 26, by - 16);
        c.misT.setPosition(ix + iw - pad, by - 18).setText(w > 230 ? `${s.done}/10 niveaux` : `${s.done}/10`);
        let y = by - 32;
        c.subT.setVisible(f > 0.05).setAlpha(f).setWordWrapWidth(tw2).setPosition(ix + pad, y);
        y -= f * (c.subT.height + 4);
        c.nameT.setFontSize(Math.round(20 + f * 14)).setWordWrapWidth(tw2).setPosition(ix + pad, y);
      } else {
        c.cta.c.setVisible(false); c.nextT.setVisible(false); c.subT.setVisible(false); c.bar.clear();
        c.lockI!.setPosition(ix + iw / 2, iy + ih * 0.36);
        c.lockT!.setPosition(ix + iw / 2, bot - 46); c.lockS!.setPosition(ix + iw / 2, bot - 20).setWordWrapWidth(tw2).setAlign('center');
        c.nameT.setFontSize(20).setWordWrapWidth(tw2).setPosition(ix + pad, bot - 66).setVisible(false);
      }
      c.zone.setPosition(x, top).setSize(w, H);
      if (c.zone.input) c.zone.input.hitArea.setSize(w, H);
    };
    let sh: ReturnType<typeof shine> | null = null;
    const layout = () => {
      let x = L;
      for (let i = 0; i < n; i++) { const w = CW + ex[i] * (EW - CW); place(i, x, w); x += w + gap; }
    };
    const glint = () => {
      sh?.tw.remove(); sh?.g.destroy();
      let x = L; for (let i = 0; i < sel; i++) x += CW + gap;
      sh = shine(this, cards[sel].mask, x, top, EW, H);
    };
    const prox = { t: 1 };
    const expand = (i: number) => {
      const from = sel; if (i === from) return; sel = i;
      this.tweens.killTweensOf(prox); prox.t = 0;
      this.tweens.add({ targets: prox, t: 1, duration: 340, ease: 'Back.out', onUpdate: () => { ex.fill(0); ex[from] = Math.max(0, 1 - prox.t); ex[i] = Math.min(1, prox.t); layout(); }, onComplete: glint });
    };
    layout(); glint();
    cards.forEach((c, i) => {
      const objs = [c.fr, c.img, c.ov, c.nb, c.num, c.icon, c.nameT, c.subT, c.bar, c.starI, c.gotT, c.misT, c.cta.c, c.nextT, c.tg, ...(c.tgT ? [c.tgT] : []), ...(c.chk ? [c.chk] : []), ...(c.lockI ? [c.lockI, c.lockT!, c.lockS!] : [])];
      objs.forEach(o => { const a = (o as any).alpha, y = (o as any).y; (o as any).setAlpha(0); (o as any).y = y + 40; this.tweens.add({ targets: o, alpha: a, y, duration: 420, delay: 60 + i * 70, ease: 'Back.out' }); });
    });
    this.tweens.add({ targets: cards.map(c => c.cta.c), scale: 1.05, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    const k = this.input.keyboard;
    k?.on('keydown-LEFT', () => sel > 0 && expand(sel - 1));
    k?.on('keydown-RIGHT', () => sel < n - 1 && expand(sel + 1));
    k?.once('keydown-ENTER', () => info[sel].open && this.scene.start('Map', { ch: info[sel].ch.id }));
    k?.once('keydown-ESC', back);
  }
}

/* ---------- Chapitre : grande fiche du niveau + liste ---------- */

export class MapScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Map'); }

  preload() { const d = this.scene.settings.data as { ch?: number } | undefined; loadThumbs(this, chapterLevels(d?.ch || 1).map(l => l.id)); }

  create(data: { ch: number }) {
    const ch = CHAPTERS[(data.ch || 1) - 1], lv = chapterLevels(ch.id);
    responsiveMenu(this, data); fadeIn(this); music.play('campagne');
    const v = view(this), L = v.x0 + 24, R = v.x1 - 24, Y0 = v.y0, B = v.y1;
    backdrop(this, v, ch.color);
    const back = () => this.scene.start('Chapters');
    backBtn3(this, L + 25, Y0 + 34, back);
    hd(this, L + 62, Y0 + 20, `CHAPITRE ${ch.id}`, 14, '#ffe27a').setOrigin(0, 0.5);
    hd(this, L + 62, Y0 + 43, ch.name, 26).setOrigin(0, 0.5);
    starCounter(this, R, Y0 + 34, `${lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0)} / ${lv.length * 3}`);

    const top = Y0 + 72, H = B - 14 - top, HW = Math.round((R - L) * 0.57), lx = L + HW + 20, LW = R - lx;
    const ROW: Record<string, Pal> = {
      norm: [0x5a4fc4, 0x2f2783, 0x8075e6], sel: PAL.yellow, boss: [0xd8384f, 0x86172a, 0xff8696], lock: [0x3a3566, 0x221e45, 0x4f4a85],
    };

    // ---- Fiche (gauche) : panneau + contenu reconstruit à chaque sélection
    const by0 = top + 16;
    board(this.add.graphics(), L, by0, HW, H - 22);
    let hero: Phaser.GameObjects.Container | null = null, heroMasks: Phaser.GameObjects.Graphics[] = [];
    let sel: Level = lv[0];

    // ---- Liste (droite)
    const headH = 34, gapR = 6, rh = Math.max(30, Math.floor((H - 2 * headH - 10 - 10 * (gapR + 4)) / 10)), tw = Math.round((rh - 10) * 1.5);
    let y = top;
    const rows: { L: Level; g: Phaser.GameObjects.Graphics; kind: string }[] = [];
    let current: Level | null = null, ri = 0;
    const slide = (objs: Phaser.GameObjects.GameObject[], d: number) => objs.forEach(o => { const x = (o as any).x; (o as any).x = x + 80; (o as any).alpha = 0; this.tweens.add({ targets: o, x, alpha: 1, duration: 380, delay: d, ease: 'Back.out' }); });
    [1, 2].forEach(part => {
      const open = partOpen(ch.id, part), got = partStars(ch.id, part), hy = y + headH / 2 - 2;
      const hg = this.add.graphics(); bevel(hg, lx, hy - 13, 118, 24, 10, PAL.purple, 4, 2.5);
      const ht = hd(this, lx + 59, hy - 2, `PARTIE ${part}`, 15);
      const objs: Phaser.GameObjects.GameObject[] = [hg, ht];
      if (open) {
        const t = hd(this, R - 4, hy, `${got} / ${PART_SIZE * 3}`, 17, '#ffe27a').setOrigin(1, 0.5);
        const si = fit(this.add.image(t.x - t.width - 14, hy, 'star'), 24);
        const g = this.add.graphics(); gbar(g, lx + 134, hy - 4, Math.max(20, si.x - 16 - (lx + 134)), 9, got / 15, got >= PART_NEED ? 0x5fd63b : 0xffcc33);
        objs.push(t, si, g);
      } else {
        const pp = prevPart(ch.id, part)!, need = partStars(pp[0], pp[1]);
        const t = hd(this, R - 4, hy, `${need}/${PART_NEED} ★ en partie ${pp[1]}`, 15, '#ffe27a').setOrigin(1, 0.5);
        objs.push(t, fit(this.add.image(t.x - t.width - 14, hy, 'lock'), 22));
      }
      slide(objs, 40 + ri * 30);
      y += headH;
      partLevels(ch.id, part).forEach(Lv => {
        const lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], boss = isBoss(Lv);
        const isCur = lo && !dn && !current; if (isCur) current = Lv;
        const kind = !lo ? 'lock' : boss ? 'boss' : 'norm';
        const c = this.add.container(lx, y), g = this.add.graphics(); c.add(g);
        const cy = rh / 2 - 1, a = lo ? 1 : 0.6;
        const nb = this.add.graphics(); nb.fillStyle(OUT).fillCircle(26, cy, 15).fillStyle(boss ? 0x86172a : 0x231c6e).fillCircle(26, cy, 12.5); c.add(nb);
        if (boss) c.add(fit(this.add.image(26, cy, 'crown'), 18)); else c.add(hd(this, 26, cy - 1, String(Lv.num), 15));
        const th = this.add.image(50 + tw / 2, cy, thumb(Lv.id)); th.setScale(tw / th.width); if (!lo) th.setTint(0x3a3756);
        const tf = this.add.graphics(); tf.fillStyle(OUT).fillRoundedRect(48, cy - th.displayHeight / 2 - 2, tw + 4, th.displayHeight + 4, 6);
        c.add([tf, th]);
        const nm = hd(this, 62 + tw, cy - 1, clean(Lv.name), 17, '#ffffff').setOrigin(0, 0.5).setAlpha(a); c.add(nm);
        const st = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0;
        let rw = 0;
        if (lo && (dn || st)) { rw = 74; [0, 1, 2].forEach(j => { const on = bits ? !!(bits & (1 << j)) : j < st; const im = fit(this.add.image(LW - 20 - (2 - j) * 24, cy - (j === 1 ? 3 : 0), 'star'), 24); if (!on) im.setTint(0x2a2466); c.add(im); }); }
        else if (isCur) { const t = hd(this, 0, cy - 1, 'EN COURS', 13); rw = t.width + 24; const tg = this.add.graphics(); bevel(tg, LW - 10 - rw, cy - 12, rw, 21, 9, PAL.green, 3, 2.5); t.setX(LW - 10 - rw / 2); c.add([tg, t]); this.tweens.add({ targets: [tg, t], alpha: 0.65, duration: 700, yoyo: true, repeat: -1 }); }
        else if (!lo) { rw = 28; c.add(fit(this.add.image(LW - 24, cy, 'lock'), 22)); }
        const maxW = LW - rw - 18 - (62 + tw); if (nm.width > maxW) nm.setScale(maxW / nm.width);
        const z = this.add.zone(lx, y, LW, rh + 4).setOrigin(0).setInteractive({ useHandCursor: true });
        z.on('pointerdown', () => { c.y += 2; }); z.on('pointerout', () => { c.y = ry; });
        const ry = y;
        z.on('pointerup', () => { c.y = ry; sfx.unlock(); sfx.play('click'); if (sel === Lv && lo) this.scene.start('Brief', { id: Lv.id }); else select(Lv); });
        rows.push({ L: Lv, g, kind });
        slide([c], 60 + ri * 30); ri++;
        y += rh + 4 + gapR;
      });
      y += 4;
    });
    const paint = () => rows.forEach(r => { r.g.clear(); const p = r.L === sel ? ROW.sel : ROW[r.kind]; bevel(r.g, 0, 0, LW, rh, 12, p, 4, r.L === sel ? 3.5 : 2.5); });

    const select = (Lv: Level) => {
      sel = Lv; paint();
      if (hero) { this.tweens.killTweensOf(hero.list); hero.destroy(); } heroMasks.forEach(m => m.destroy()); heroMasks = [];
      const hc = this.add.container(0, 0); hero = hc;
      const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { hc.add(o); return o; };
      const lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], boss = isBoss(Lv), part = Lv.num! <= PART_SIZE ? 1 : 2;
      const rb = ribbon(this, L + HW / 2, by0, Math.min(440, HW - 130), 52, boss ? PAL.red : PAL.yellow, clean(Lv.name), 28); add(rb.g); add(rb.t);
      this.tweens.add({ targets: rb.t, scale: { from: rb.t.scale * 1.25, to: rb.t.scale }, duration: 300, ease: 'Back.out' });
      const ix = L + 20, iw = HW - 40, yA = by0 + 40, bot = by0 + H - 22 - 18;
      const cH = 74, oH = 66, aH = bot - cH - 12 - oH - 12 - yA;
      // Vignette encadrée
      const tW = Math.round(iw * 0.6), fg = add(this.add.graphics());
      bevel(fg, ix, yA, tW, aH, 16, ROW.norm, 5);
      const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(ix + 6, yA + 6, tW - 12, aH - 12, 11); heroMasks.push(mk);
      const im = add(cover(this.add.image(ix + tW / 2, yA + aH / 2, thumb(Lv.id)), tW - 12, aH - 12)); im.setMask(mk.createGeometryMask());
      if (!lo) im.setTint(0x46426a);
      const sh = shine(this, mk.createGeometryMask(), ix, yA, tW, aH, 3200); add(sh.g);
      const tg = add(this.add.graphics()), tl = `NIVEAU ${Lv.num}`, tt = hd(this, 0, 0, tl, 14);
      bevel(tg, ix + 12, yA + 12, tt.width + 22, 24, 10, boss ? PAL.red : PAL.blue, 3, 2.5); tt.setPosition(ix + 23 + tt.width / 2, yA + 23); add(tt);
      const ptt = hd(this, ix + tW - 14, yA + 24, `Partie ${part}`, 13, '#ffffff').setOrigin(1, 0.5); add(ptt);
      if (!lo) { const li = add(fit(this.add.image(ix + tW / 2, yA + aH / 2, 'lock'), 60)); this.tweens.add({ targets: li, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
      // Coffre + infos
      const cx0 = ix + tW + 12, cw = iw - tW - 12, cg = add(this.add.graphics());
      well(cg, cx0, yA, cw, aH, 16);
      const got = !!save.chests?.[Lv.id], tier = chestTier(Lv), info = TIERS_INFO[tier], chx = cx0 + cw / 2, chy = yA + Math.min(64, aH * 0.36);
      const rays = add(this.add.graphics()); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; rays.fillStyle(info.glow, got ? 0.05 : 0.16).slice(0, 0, 56, a, a + Math.PI / 10).fillPath(); }
      rays.setPosition(chx, chy); this.tweens.add({ targets: rays, rotation: Math.PI * 2, duration: 12000, repeat: -1 });
      const cc = add(this.add.graphics()); drawChest(cc, chx, chy - 2, 1.15, equipped('chest'), tier, got ? 1 : 0, 0, got ? 0.5 : 1);
      if (!got) this.tweens.add({ targets: cc, y: -4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const cn = add(hd(this, chx, chy + 44, got ? 'Récupéré' : info.name, 17, got ? '#b9b2e0' : info.css)); if (cn.width > cw - 16) cn.setScale((cw - 16) / cn.width);
      // Puces : durée + objets lancés
      let py = chy + 72;
      if (py + 30 < yA + aH) {
        const t = hd(this, 0, 0, mmss(Lv.dur), 15), w = t.width + 40, g = add(this.add.graphics());
        bevel(g, chx - w / 2, py, w, 26, 11, PAL.grey, 3, 2.5); clockIcon(g, chx - w / 2 + 15, py + 13, 7, 0xffffff); t.setPosition(chx + 9, py + 12); add(t);
        py += 36;
      }
      const thr = Lv.throws.filter(t => THROW[t]).slice(0, 4), ts = 36;
      if (thr.length && py + ts < yA + aH - 4) {
        const x0 = chx - (thr.length * (ts + 6) - 6) / 2;
        thr.forEach((t, j) => { const g = add(this.add.graphics()); bevel(g, x0 + j * (ts + 6), py, ts, ts - 3, 10, PAL.grey, 3, 2.5); const tex = this.textures.get(t).getSourceImage() as HTMLCanvasElement; add(this.add.image(x0 + j * (ts + 6) + ts / 2, py + ts / 2 - 2, t).setScale(22 / Math.max(tex.width, tex.height))); });
      }
      // Objectif
      const yB = yA + aH + 12, og = add(this.add.graphics()); well(og, ix, yB, iw, oH, 16);
      bevel(og, ix + 10, yB + 9, 48, 44, 13, boss ? PAL.red : PAL.purple, 4, 2.5);
      add(fit(this.add.image(ix + 34, yB + 31, Lv.icon), 30));
      add(hd(this, ix + 72, yB + 18, 'OBJECTIF', 13, '#ffd166').setOrigin(0, 0.5));
      let obj = ''; try { obj = Lv.objText(new World(Lv)).replace(/\s*\(\d+\/\d+\)\s*$/, ''); } catch { obj = Lv.pitch || ''; }
      const ot = add(hd(this, ix + 72, yB + 42, obj, 21, '#ffffff').setOrigin(0, 0.5)); if (ot.width > iw - 86) ot.setScale((iw - 86) / ot.width);
      // Étoiles + JOUER
      const yC = bot - cH, bw = Math.min(230, iw * 0.42), sw = iw - bw - 14, sg = add(this.add.graphics()); well(sg, ix, yC, sw, cH, 16);
      const stv = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0, lines = Lv.stars || [];
      lines.slice(0, 3).forEach((ln, j) => {
        const on = bits ? !!(bits & (1 << j)) : j < stv, ly = yC + 14 + j * 23;
        const si = add(fit(this.add.image(ix + 20, ly, 'star'), 20)); if (!on) si.setTint(0x4b4390);
        const t = add(tx(this, ix + 36, ly, ln, 14, on ? '#ffe27a' : '#ffffff', { fontStyle: '900' }).setOrigin(0, 0.5)); if (t.width > sw - 46) t.setScale((sw - 46) / t.width, 1);
      });
      const bx = ix + sw + 14 + bw / 2;
      if (lo) {
        const pb = gbtn(this, bx, yC + cH / 2 - 2, bw, 64, dn ? 'REJOUER' : 'JOUER', dn ? PAL.blue : PAL.green, () => this.scene.start('Brief', { id: sel.id }), 30); add(pb.c);
        this.tweens.add({ targets: pb.c, scale: 1.05, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else {
        const pp = prevPart(ch.id, part), lg = add(this.add.graphics()); well(lg, ix + sw + 14, yC, bw, cH, 16, 0x1a1550);
        add(fit(this.add.image(ix + sw + 36, yC + cH / 2, 'lock'), 28));
        add(hd(this, ix + sw + 56, yC + cH / 2, !partOpen(ch.id, part) && pp ? `${PART_NEED} ★ en partie ${pp[1]}${pp[0] !== ch.id ? `\ndu chapitre ${pp[0]}` : ''}` : 'Termine le\nniveau précédent', 14, '#ffffff', { align: 'left' }).setOrigin(0, 0.5));
      }
      hc.setAlpha(0); this.tweens.add({ targets: hc, alpha: 1, duration: 160 });
    };
    select(current ?? lv[0]);

    const k = this.input.keyboard;
    const step = (d: number) => { const i = lv.indexOf(sel) + d; if (i >= 0 && i < lv.length) select(lv[i]); };
    k?.on('keydown-UP', () => step(-1)); k?.on('keydown-DOWN', () => step(1));
    k?.on('keydown-ENTER', () => levelOpen(sel, save.stars) && this.scene.start('Brief', { id: sel.id }));
    k?.once('keydown-ESC', back);
  }
}
