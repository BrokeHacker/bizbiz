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
    responsiveMenu(this); fadeIn(this); starfield(this); music.play('campagne');
    const v = view(this), L = v.x0 + 24, R = v.x1 - 24, Y0 = v.y0, B = v.y1;
    const back = () => this.scene.start('Menu');
    backBtn(this, L + 21, Y0 + 32, back);
    const ttl = tx(this, L + 54, Y0 + 32, 'Campagne', 22, T.white).setOrigin(0, 0.5).setInteractive();
    let taps = 0, last = 0;  // mode test caché : 5 tapes rapides sur le titre
    ttl.on('pointerdown', () => {
      const now = Date.now(); taps = now - last < 600 ? taps + 1 : 1; last = now;
      if (taps >= 5) { save.all = !save.all; persist(); this.scene.restart(); }
    });
    starChip(this, R, Y0 + 32, `${starsTotal(save.stars)} / ${MAX}`);

    const info = CHAPTERS.map(ch => {
      const lv = chapterLevels(ch.id);
      const open = chapterOpen(ch.id, save.stars), done = lv.filter(l => save.done[l.id]).length;
      return { ch, lv, open, done, got: lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0), next: open ? lv.find(l => levelOpen(l, save.stars) && !save.done[l.id]) : undefined };
    });
    let sel = info.findIndex(s => s.open && s.done < 10);
    const curI = sel;
    if (sel < 0) sel = Math.max(0, info.map(s => s.open).lastIndexOf(true));

    const top = Y0 + 64, H = B - 16 - top, gap = 12, n = CHAPTERS.length;
    const EW = Math.round(Math.min(390, (R - L) * 0.4)), CW = (R - L - EW - gap * (n - 1)) / (n - 1);
    const ex: number[] = info.map((_, i) => (i === sel ? 1 : 0));

    const cards = info.map((s, i) => {
      const { ch, open } = s;
      const shadow = this.add.graphics();
      const mg = this.make.graphics({}, false);
      const img = this.add.image(0, top + H / 2, thumb(s.lv[0].id));
      cover(img, EW, H);
      img.setTint(open ? 0xd8d4e8 : 0x4a465e);
      const ov = this.add.graphics();
      img.setMask(mg.createGeometryMask()); ov.setMask(mg.createGeometryMask());
      const frame = this.add.graphics();
      const ib = this.add.graphics();
      const icon = this.add.image(0, 0, open ? ch.icon : 'lock');
      icon.setScale(24 / Math.max(icon.width, icon.height));
      const check = s.done >= 10 ? checkBadge(this, 0, 0, 12) : null;
      const curTag = this.add.container(0, 0);
      let tagW = 0;
      if (i === curI) tagW = tag(this, curTag, 0, 0, 'EN COURS', { bg: C.gold, ba: 1, color: '#1a1530', size: 10, h: 22 });
      const capT = cap(this, 0, 0, `Chapitre ${ch.id}`, '#e4def9').setOrigin(0, 1);
      const nameT = tx(this, 0, 0, ch.name, 17, open ? T.white : '#b9b2e0', { lineSpacing: -2 }).setOrigin(0, 1);
      const subT = tx(this, 0, 0, ch.sub, 13, '#d4cdf5', { fontStyle: '800' }).setOrigin(0, 1);
      const bar = this.add.graphics();
      const starI = this.add.image(0, 0, 'star').setScale(0.36).setVisible(open);
      const gotT = tx(this, 0, 0, open ? `${s.got}/30` : '', 13, T.gold).setOrigin(0, 0.5);
      const misT = tx(this, 0, 0, open ? `${s.done}/10 niveaux` : '', 12, '#d4cdf5').setOrigin(1, 0.5);
      const need = open ? 0 : partStars(ch.id - 1, 2);
      const lockT = open ? null : tx(this, 0, 0, `${PART_NEED} ★ en partie 2\ndu chapitre ${ch.id - 1} · ${need}/${PART_NEED}`, 12, '#d4cdf5', { fontStyle: '800' }).setOrigin(0, 1);
      const go = () => this.scene.start('Map', { ch: ch.id });
      const cta = pill(this, 46, 15, () => s.next ? this.scene.start('Brief', { id: s.next.id }) : go(), { glow: true });
      const zone = this.add.zone(0, top, 10, H).setOrigin(0).setInteractive({ useHandCursor: true });
      this.children.bringToTop(cta.c);
      zone.on('pointerup', () => {
        sfx.unlock(); sfx.play('click');
        if (ex[i] > 0.5) { if (open) go(); } else expand(i);
      });
      return { tagW, s, shadow, mg, img, ov, frame, ib, icon, check, curTag, capT, nameT, subT, bar, starI, gotT, misT, lockT, cta, zone };
    });

    const place = (i: number, x: number, w: number) => {
      const c = cards[i], f = ex[i], { s } = c, col = s.open ? s.ch.color : 0x2a2648;
      c.shadow.clear().fillStyle(0x000000, 0.4).fillRoundedRect(x + 2, top + 8, w - 4, H, 20);
      c.mg.clear().fillStyle(0xffffff).fillRoundedRect(x, top, w, H, 20);
      c.img.x = x + w / 2;
      c.ov.clear();
      vgrad(c.ov, x, top, w, H * 0.4, col, 0.9, 0.15);
      vgrad(c.ov, x, top + H * 0.4, w, H * 0.25, INK, 0.15, 0.85);
      c.ov.fillStyle(INK, 0.9).fillRect(x, top + H * 0.65, w, H * 0.35 + 1);
      c.frame.clear();
      c.frame.lineStyle(1.5, 0xffffff, 0.12).strokeRoundedRect(x + 0.75, top + 0.75, w - 1.5, H - 1.5, 20);
      if (f > 0.01) { c.frame.lineStyle(3, C.gold, f).strokeRoundedRect(x - 1.5, top - 1.5, w + 3, H + 3, 21); }
      c.ib.clear().fillStyle(0x000000, 0.3).fillRoundedRect(x + 12, top + 14, 42, 42, 13).fillStyle(col).fillRoundedRect(x + 12, top + 12, 42, 42, 13);
      c.ib.lineStyle(1.5, 0xffffff, 0.3).strokeRoundedRect(x + 12.75, top + 12.75, 40.5, 40.5, 12);
      c.icon.setPosition(x + 33, top + 33);
      c.check?.setPosition(x + w - 26, top + 34);
      c.curTag.setPosition(x + w - 14 - c.tagW, top + 22).setAlpha(f);
      const pad = 16, iw = w - pad * 2, bot = top + H - pad;
      c.cta.c.setVisible(f > 0.05 && s.open).setAlpha(f * f).setPosition(x + w / 2, bot - 22);
      if (s.open && f > 0.05) c.cta.set(s.next ? `${s.done ? 'CONTINUER' : 'JOUER'} · ${clean(s.next.name)}` : 'VOIR LES NIVEAUX', iw, true, !!s.next);
      const sy = bot - f * 62 - 4;
      c.bar.clear();
      if (s.open) {
        c.bar.fillStyle(0xffffff, 0.14).fillRoundedRect(x + pad, sy, iw, 5, 2.5);
        if (s.done) c.bar.fillStyle(s.done >= 10 ? 0x3fcf74 : C.gold).fillRoundedRect(x + pad, sy, Math.max(5, iw * s.done / 10), 5, 2.5);
      }
      c.starI.setPosition(x + pad + 6, sy - 15); c.gotT.setPosition(x + pad + 17, sy - 15);
      c.misT.setPosition(x + w - pad, sy - 15).setVisible(w > 150);
      let y = s.open ? sy - 30 : bot;
      if (c.lockT) { c.lockT.setPosition(x + pad, y).setWordWrapWidth(iw); y -= c.lockT.height + 6; }
      c.subT.setPosition(x + pad, y).setAlpha(f).setVisible(s.open && f > 0.05).setWordWrapWidth(iw);
      if (s.open) y -= f * (c.subT.height + 6);
      c.nameT.setFontSize(Math.round(18 + f * 12)).setWordWrapWidth(iw).setPosition(x + pad, y);
      y -= c.nameT.height + 4;
      c.capT.setPosition(x + pad, y);
      c.zone.setPosition(x, top).setSize(w, H);
      if (c.zone.input) c.zone.input.hitArea.setSize(w, H);
    };
    const layout = () => {
      let x = L;
      for (let i = 0; i < n; i++) { const w = CW + ex[i] * (EW - CW); place(i, x, w); x += w + gap; }
    };
    const prox = { t: 1 };
    const expand = (i: number) => {
      const from = sel; if (i === from) return; sel = i;
      this.tweens.killTweensOf(prox); prox.t = 0;
      this.tweens.add({ targets: prox, t: 1, duration: 320, ease: 'Cubic.out', onUpdate: () => { ex.fill(0); ex[from] = 1 - prox.t; ex[i] = prox.t; layout(); } });
    };
    layout();
    cards.forEach((c, i) => {
      const objs = [c.shadow, c.img, c.ov, c.frame, c.ib, c.icon, c.capT, c.nameT, c.subT, c.bar, c.starI, c.gotT, c.misT, c.cta.c, ...(c.check ? [c.check] : []), ...(c.lockT ? [c.lockT] : [])];
      objs.forEach(o => { const a = (o as any).alpha; (o as any).setAlpha(0); this.tweens.add({ targets: o, alpha: a, duration: 280, delay: 40 + i * 55 }); });
    });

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
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play('campagne');
    const v = view(this), L = v.x0 + 24, R = v.x1 - 24, Y0 = v.y0, B = v.y1;
    const back = () => this.scene.start('Chapters');
    backBtn(this, L + 21, Y0 + 32, back);
    cap(this, L + 54, Y0 + 21, `Chapitre ${ch.id}`).setOrigin(0, 0.5);
    tx(this, L + 54, Y0 + 42, ch.name, 20, T.white).setOrigin(0, 0.5);
    starChip(this, R, Y0 + 32, `${lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0)} / ${lv.length * 3}`);

    const top = Y0 + 64, H = B - 16 - top, HW = Math.round((R - L) * 0.58), lx = L + HW + 16, LW = R - lx;

    // ---- Fiche (gauche)
    glass(this.add.graphics(), L, top, HW, H, 22, INK, 1);
    const mg = this.make.graphics({}, false); mg.fillStyle(0xffffff).fillRoundedRect(L, top, HW, H, 22);
    const img = this.add.image(L + HW * 0.66, top + H / 2, thumb(lv[0].id)); img.setMask(mg.createGeometryMask());
    const ov = this.add.graphics(); ov.setMask(mg.createGeometryMask());
    hgrad(ov, L, top, HW * 0.5, H, INK, 0.97, 0.86);
    hgrad(ov, L + HW * 0.5, top, HW * 0.5 + 1, H, INK, 0.86, 0.12);
    vgrad(ov, L, top + H * 0.62, HW, H * 0.38, INK, 0, 0.7);
    vgrad(ov, L, top, HW, 70, ch.color, 0.35, 0);
    const fr = this.add.graphics(); fr.lineStyle(1.5, 0xffffff, 0.1).strokeRoundedRect(L + 0.75, top + 0.75, HW - 1.5, H - 1.5, 22);
    const fx = L + 26, fw = Math.min(360, HW * 0.62);
    const hCap = cap(this, fx, top + 30, '', T.gold).setOrigin(0, 0.5);
    const hName = tx(this, fx, top + 44, '', 32, T.white, { wordWrap: { width: fw }, lineSpacing: -4 }).setOrigin(0, 0);
    const hPitch = tx(this, fx, 0, '', 15, '#e4def9', { fontStyle: '800', wordWrap: { width: fw } }).setOrigin(0, 0);
    const objBox = this.add.graphics();
    const objCap = cap(this, fx + 14, 0, 'Objectif', '#ffd166', 10).setOrigin(0, 0);
    const hObj = tx(this, fx + 14, 0, '', 15, T.white, { wordWrap: { width: fw - 28 } }).setOrigin(0, 0);
    const chips = this.add.container(0, 0);
    const chest = this.add.graphics(), chestT = tx(this, 0, 0, '', 11, T.white, { align: 'center' }).setOrigin(0.5);
    // Objectifs étoiles : carte en bas à gauche
    const sw = Math.min(fw, HW - 52 - 200), sh = 96, sx = fx - 8, sy = top + H - 18 - sh;
    glass(this.add.graphics(), sx, sy, sw, sh, 14, 0x0b0d1a, 0.7);
    const starRows = [0, 1, 2].map(j => ({ i: this.add.image(sx + 22, sy + 20 + j * 28, 'star_off').setScale(0.42), t: tx(this, sx + 40, sy + 20 + j * 28, '', 13, '#d4cdf5', { fontStyle: '800' }).setOrigin(0, 0.5) }));
    let sel: Level = lv[0];
    const play = pill(this, 54, 19, () => this.scene.start('Brief', { id: sel.id }), { glow: true });
    play.c.setPosition(L + HW - 26 - 105, top + H - 18 - 27 - 2);
    const lockMsg = tx(this, 0, 0, '', 13, '#d4cdf5', { fontStyle: '800', wordWrap: { width: 190 }, align: 'center' }).setOrigin(0.5);
    const lockIc = this.add.image(0, 0, 'lock').setScale(0.8);

    // ---- Liste (droite)
    const headH = 30, gapR = 5, rh = Math.min(48, (H - 2 * headH - 8 - 10 * gapR) / 10), tw = Math.round((rh - 10) * 1.6);
    let y = top;
    const rows: { L: Level; hl: Phaser.GameObjects.Graphics; y: number; boss: boolean }[] = [];
    let current: Level | null = null;
    [1, 2].forEach(part => {
      const open = partOpen(ch.id, part), got = partStars(ch.id, part);
      const hy = y + headH / 2;
      cap(this, lx + 4, hy, `Partie ${part}`, '#e4def9').setOrigin(0, 0.5);
      if (open) {
        const t = tx(this, R - 4, hy, `${got} / ${PART_SIZE * 3}`, 13, T.gold).setOrigin(1, 0.5);
        this.add.image(t.x - t.width - 10, hy, 'star').setScale(0.36);
        const bw = 70, bx = t.x - t.width - 26 - bw, g = this.add.graphics();
        g.fillStyle(0xffffff, 0.12).fillRoundedRect(bx, hy - 2.5, bw, 5, 2.5);
        if (got) g.fillStyle(got >= PART_NEED ? 0x3fcf74 : C.gold).fillRoundedRect(bx, hy - 2.5, Math.max(5, bw * got / 15), 5, 2.5);
      } else {
        const pp = prevPart(ch.id, part)!, need = partStars(pp[0], pp[1]);
        const c = this.add.container(0, 0), w = tag(this, c, 0, 0, `${need} / ${PART_NEED} ★ en partie ${pp[1]}`, { icon: 'lock', bg: C.gold, ba: 0.16, color: T.gold, h: 24, size: 11 });
        c.setPosition(R - 4 - w, hy - 12);
      }
      y += headH;
      partLevels(ch.id, part).forEach(Lv => {
        const lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], boss = isBoss(Lv);
        const isCur = lo && !dn && !current; if (isCur) current = Lv;
        const cy = y + rh / 2, hl = this.add.graphics();
        const tg = this.add.graphics();
        const th = this.add.image(lx + 8 + tw / 2, cy, thumb(Lv.id)); th.setScale(tw / th.width);
        if (!lo) th.setTint(0x44405a);
        tg.lineStyle(2, boss ? 0xd0142f : 0xffffff, boss ? 0.8 : 0.18).strokeRoundedRect(lx + 7, cy - th.displayHeight / 2 - 1, tw + 2, th.displayHeight + 2, 5);
        const a = lo ? 1 : 0.45, nx = lx + 20 + tw;
        const nb = this.add.graphics(); nb.fillStyle(0xffffff, 0.08).fillCircle(nx + 11, cy, 11);
        if (boss) this.add.image(nx + 11, cy, 'crown').setScale(0.7).setAlpha(a);
        else tx(this, nx + 11, cy, String(Lv.num), 12, '#d4cdf5', { align: 'center' }).setOrigin(0.5).setAlpha(a);
        const nm = tx(this, nx + 30, cy, clean(Lv.name), 14, boss ? '#ff8a9a' : T.white).setOrigin(0, 0.5).setAlpha(a);
        const rx = R - 12, st = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0;
        let rw = 0;
        if (lo && (dn || st)) { rw = 52; [0, 1, 2].forEach(j => { const on = bits ? !!(bits & (1 << j)) : j < st; this.add.image(rx - 8 - (2 - j) * 17, cy, on ? 'star' : 'star_off').setScale(0.32).setAlpha(on ? 1 : 0.35); }); }
        else if (isCur) { const c = this.add.container(0, 0); rw = tag(this, c, 0, 0, 'EN COURS', { bg: C.gold, ba: 1, color: '#1a1530', size: 10, h: 22 }); c.setPosition(rx - rw, cy - 11); }
        else if (!lo) { rw = 18; this.add.image(rx - 8, cy, 'lock').setScale(0.45).setAlpha(0.5); }
        const maxW = rx - rw - 10 - (nx + 30); if (nm.width > maxW) nm.setScale(maxW / nm.width, 1);
        const z = this.add.zone(lx, y, LW, rh).setOrigin(0).setInteractive({ useHandCursor: true });
        const ry = y;
        z.on('pointerover', () => sel !== Lv && paint(hl, ry, boss, 'hover'));
        z.on('pointerout', () => sel !== Lv && paint(hl, ry, boss, 'idle'));
        z.on('pointerup', () => { sfx.unlock(); sfx.play('click'); if (sel === Lv && lo) this.scene.start('Brief', { id: Lv.id }); else select(Lv); });
        rows.push({ L: Lv, hl, y, boss });
        y += rh + gapR;
      });
      y += 8;
    });
    const paint = (g: Phaser.GameObjects.Graphics, ry: number, boss: boolean, st: 'idle' | 'hover' | 'sel') => {
      g.clear();
      if (st === 'sel') {
        g.fillStyle(C.gold, 0.14).fillRoundedRect(lx, ry, LW, rh, 12);
        g.lineStyle(2, C.gold).strokeRoundedRect(lx + 1, ry + 1, LW - 2, rh - 2, 12);
      } else g.fillStyle(boss ? 0xd0142f : 0xffffff, boss ? (st === 'hover' ? 0.16 : 0.1) : (st === 'hover' ? 0.08 : 0.04)).fillRoundedRect(lx, ry, LW, rh, 12);
    };
    rows.forEach(r => paint(r.hl, r.y, r.boss, 'idle'));

    const select = (Lv: Level) => {
      sel = Lv;
      rows.forEach(r => paint(r.hl, r.y, r.boss, r.L === Lv ? 'sel' : 'idle'));
      const lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], boss = isBoss(Lv), part = Lv.num! <= PART_SIZE ? 1 : 2;
      img.setTexture(thumb(Lv.id)); cover(img, HW * 0.85, H); img.setTint(lo ? 0xffffff : 0x55516e);
      img.setAlpha(0.2); this.tweens.add({ targets: img, alpha: 1, duration: 240 });
      hCap.setText(`NIVEAU ${Lv.num}  ·  PARTIE ${part}${boss ? '  ·  BOSS' : ''}`).setColor(boss ? '#ff8a9a' : T.gold);
      hName.setText(clean(Lv.name));
      let yy = hName.y + hName.height + 4;
      hPitch.setText(Lv.pitch || '').setY(yy); yy += hPitch.height + 12;
      let obj = ''; try { obj = Lv.objText(new World(Lv)).replace(/\s*\(\d+\/\d+\)\s*$/, ''); } catch { obj = ''; }
      objBox.clear(); objCap.setVisible(!!obj); hObj.setVisible(!!obj);
      if (obj) {
        hObj.setText(obj); objCap.setY(yy + 10); hObj.setY(yy + 24);
        const bh = hObj.height + 34;
        objBox.fillStyle(C.gold, 0.12).fillRoundedRect(fx - 8, yy, fw + 8, bh, 12);
        objBox.fillStyle(C.gold).fillRoundedRect(fx - 8, yy, 4, bh, { tl: 12, bl: 12, tr: 0, br: 0 });
        yy += bh + 12;
      }
      // Puces : durée, objets lancés, germe
      chips.removeAll(true);
      let cx = fx - 8;
      const add = (fn: (x: number) => number) => { const w = fn(cx); cx += w + 6; };
      add(x => tag(this, chips, x, yy, mmss(Lv.dur), { draw: (g, ix, iy) => clockIcon(g, ix, iy, 6) }));
      Lv.throws.slice(0, 2).forEach(t => THROW[t] && cx < fx + fw - 60 && add(x => tag(this, chips, x, yy, THROW[t].name, { icon: t })));
      if (Lv.germ && cx < fx + fw - 60) { const g = dzFromId(Lv.germ); if (g) add(x => tag(this, chips, x, yy, dzName(g), { icon: 'germ', bg: 0xd0142f, ba: 0.3, color: '#ff8a9a' })); }
      // Coffre du niveau
      chest.clear();
      const got = !!save.chests?.[Lv.id], tier = chestTier(Lv), chx = L + HW - 54, chy = top + 44;
      chest.fillStyle(INK, 0.6).fillRoundedRect(chx - 38, chy - 32, 76, 84, 14).lineStyle(1.5, TIERS_INFO[tier].glow, got ? 0.15 : 0.5).strokeRoundedRect(chx - 38, chy - 32, 76, 84, 14);
      drawChest(chest, chx, chy, 0.7, equipped('chest'), tier, got ? 1 : 0, 0, got ? 0.5 : 1);
      chestT.setPosition(chx, chy + 38).setText(got ? 'Récupéré' : TIERS_INFO[tier].rar).setColor(got ? '#9d95cf' : TIERS_INFO[tier].css);
      // Étoiles
      const stv = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0, lines = Lv.stars || [];
      starRows.forEach((r, j) => {
        const has = j < lines.length, on = bits ? !!(bits & (1 << j)) : j < stv;
        r.i.setVisible(has).setTexture(on ? 'star' : 'star_off').setAlpha(on ? 1 : 0.5);
        r.t.setVisible(has).setText(lines[j] || '').setColor(on ? T.white : '#d4cdf5');
        const mw = sw - 52; r.t.setScale(1); if (r.t.width > mw) r.t.setScale(mw / r.t.width, 1);
      });
      // Bouton ou verrou
      play.c.setVisible(lo); play.set(dn ? 'REJOUER' : 'JOUER', 210, true, true);
      lockMsg.setVisible(!lo); lockIc.setVisible(!lo);
      if (!lo) {
        const pp = prevPart(ch.id, part);
        lockIc.setPosition(play.c.x, play.c.y - 30);
        lockMsg.setPosition(play.c.x, play.c.y + 4).setText(!partOpen(ch.id, part) && pp ? `${PART_NEED} ★ en partie ${pp[1]}${pp[0] !== ch.id ? ` du chapitre ${pp[0]}` : ''}` : 'Termine le niveau précédent');
      }
    };
    select(current ?? lv[0]);

    const k = this.input.keyboard;
    const step = (d: number) => { const i = lv.indexOf(sel) + d; if (i >= 0 && i < lv.length) select(lv[i]); };
    k?.on('keydown-UP', () => step(-1)); k?.on('keydown-DOWN', () => step(1));
    k?.on('keydown-ENTER', () => levelOpen(sel, save.stars) && this.scene.start('Brief', { id: sel.id }));
    k?.once('keydown-ESC', back);
  }
}
