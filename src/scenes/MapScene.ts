import Phaser from 'phaser';
import { T, C, BODY } from '../config';
import { CHAPTERS, chapterLevels, chapterOpen, levelOpen, starsTotal, CAMPAIGN, partStars, partOpen, partLevels, prevPart, PART_NEED, PART_SIZE } from '../data/campaign';
import { THROW, type Level } from '../data/levels';
import { dzFromId, dzName } from '../data/diseases';
import { World } from '../game/world';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, starfield, fadeIn } from '../ui';

const MAX = CAMPAIGN.length * 3;
const GOLD_DARK = 0xc99a2e;

/* ---------- Petits outils communs ---------- */

/** Texte moderne : police ronde, sans contour. */
function tx(s: Phaser.Scene, x: number, y: number, str: string, size: number, color: string, o: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  return text(s, x, y, str, size, color, { fontFamily: BODY, fontStyle: '900', stroke: undefined, strokeThickness: 0, align: 'left', ...o });
}
/** Étiquette en capitales espacées. */
function cap(s: Phaser.Scene, x: number, y: number, str: string, color = '#8f88c2', size = 11) {
  return tx(s, x, y, str.toUpperCase(), size, color).setLetterSpacing(2);
}
/** Vignette d'un niveau (capture du jeu), chargée à la demande. */
const thumb = (id: string) => 'th_' + id;
function loadThumbs(s: Phaser.Scene, ids: string[]) {
  ids.forEach(id => { if (!s.textures.exists(thumb(id))) s.load.image(thumb(id), `thumbs/${id}.jpg`); });
  s.load.on('filecomplete', (key: string) => { if (key.startsWith('th_')) s.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR); });
}
/** Image qui couvre une zone (comme background-size: cover). */
function cover(img: Phaser.GameObjects.Image, w: number, h: number) {
  const k = Math.max(w / img.width, h / img.height); img.setScale(k); return img;
}
/** Bouton retour rond. */
function backBtn(s: Phaser.Scene, x: number, y: number, go: () => void) {
  const c = s.add.container(x, y).setDepth(20), p = new Painter(s.add.graphics());
  p.circle(0, 0, 21, 0xffffff, 0.08);
  c.add([p.g, tx(s, -1, -2, '‹', 30, T.white, { align: 'center' })]);
  c.setSize(48, 48).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.92));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => { c.setScale(1); sfx.unlock(); sfx.play('click'); go(); });
}
/** Pastille « ★ x / y ». */
function chip(s: Phaser.Scene, rx: number, cy: number, label: string) {
  const t = tx(s, rx - 14, cy, label, 15, T.gold).setOrigin(1, 0.5).setDepth(21);
  const w = t.width + 50, p = new Painter(s.add.graphics().setDepth(20));
  p.rrect(rx - w, cy - 16, w, 32, 16, 0xffffff, 0.07);
  s.add.image(rx - w + 20, cy, 'star').setScale(0.42).setDepth(21);
}
/** Bouton pilule doré ; la largeur peut changer (redraw). */
function pill(s: Phaser.Scene, h: number, size: number, onTap: () => void) {
  const c = s.add.container(0, 0), g = s.add.graphics(), p = new Painter(g), t = tx(s, 0, 0, '', size, '#1a1530', { align: 'center' });
  c.add([g, t]);
  let w = 100, on = true;
  const draw = () => {
    g.clear();
    if (on) { p.rrect(-w / 2, -h / 2 + 4, w, h, h / 2, GOLD_DARK); p.rrect(-w / 2, -h / 2, w, h, h / 2, C.gold); }
    else p.rrect(-w / 2, -h / 2, w, h, h / 2, 0xffffff, 0.08);
    c.setSize(w, h);
  };
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => on && s.tweens.add({ targets: c, scale: 0.95, duration: 60 }));
  c.on('pointerout', () => s.tweens.add({ targets: c, scale: 1, duration: 90 }));
  c.on('pointerup', () => { s.tweens.add({ targets: c, scale: 1, duration: 90 }); if (on) { sfx.unlock(); sfx.play('click'); onTap(); } });
  return {
    c, t,
    set(label: string, width: number, active = true) { w = width; on = active; t.setText(label).setColor(active ? '#1a1530' : '#b9b2e0'); draw(); return this; },
  };
}
const clean = (n: string) => n.replace(/^BOSS( FINAL)? · /, '');
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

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
    chip(this, R, Y0 + 32, `${starsTotal(save.stars)} / ${MAX}`);

    const info = CHAPTERS.map(ch => {
      const lv = chapterLevels(ch.id);
      const open = chapterOpen(ch.id, save.stars), done = lv.filter(l => save.done[l.id]).length;
      return { ch, lv, open, done, got: lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0), next: open ? lv.find(l => levelOpen(l, save.stars) && !save.done[l.id]) : undefined };
    });
    let sel = info.findIndex(s => s.open && s.done < 10);
    if (sel < 0) sel = Math.max(0, info.map(s => s.open).lastIndexOf(true));

    const top = Y0 + 64, H = B - 14 - top, gap = 12, n = CHAPTERS.length;
    const EW = Math.round(Math.min(380, (R - L) * 0.4)), CW = (R - L - EW - gap * (n - 1)) / (n - 1);
    const ex: number[] = info.map((_, i) => (i === sel ? 1 : 0));

    const cards = info.map((s, i) => {
      const { ch, open } = s;
      const mg = this.make.graphics({}, false);
      const img = this.add.image(0, top + H / 2, thumb(s.lv[0].id));
      cover(img, EW, H);
      if (!open) img.setTint(0x55516e);
      const ov = this.add.graphics();
      img.setMask(mg.createGeometryMask()); ov.setMask(mg.createGeometryMask());
      const frame = this.add.graphics();
      const ib = new Painter(this.add.graphics());
      const icon = this.add.image(0, 0, open ? ch.icon : 'lock');
      const isz = Math.max(icon.width, icon.height); icon.setScale(26 / isz);
      const check = s.done >= 10 ? this.add.container(0, 0, [(() => { const p = new Painter(this.add.graphics()); p.circle(0, 0, 12, 0x3fcf74); return p.g; })(), tx(this, 0, 0, '✓', 14, T.white, { align: 'center' })]) : null;
      const capT = cap(this, 0, 0, `Chapitre ${ch.id}`, '#e4def9').setOrigin(0, 1);
      const nameT = tx(this, 0, 0, ch.name, 17, open ? T.white : '#b9b2e0', { lineSpacing: -2 }).setOrigin(0, 1);
      const subT = tx(this, 0, 0, ch.sub, 13, '#d4cdf5', { fontStyle: '800' }).setOrigin(0, 1);
      const bar = this.add.graphics();
      const starI = this.add.image(0, 0, 'star').setScale(0.36).setVisible(open);
      const gotT = tx(this, 0, 0, open ? `${s.got}/30` : '', 13, T.gold).setOrigin(0, 0.5);
      const misT = tx(this, 0, 0, open ? `${s.done}/10` : '', 13, '#d4cdf5').setOrigin(1, 0.5);
      const need = open ? 0 : partStars(ch.id - 1, 2);
      const lockT = open ? null : tx(this, 0, 0, `${PART_NEED} ★ en partie 2\ndu chapitre ${ch.id - 1} · ${need}/${PART_NEED}`, 12, '#d4cdf5', { fontStyle: '800' }).setOrigin(0, 1);
      const go = () => this.scene.start('Map', { ch: ch.id });
      const cta = pill(this, 44, 15, () => s.next ? this.scene.start('Brief', { id: s.next.id }) : go());
      const zone = this.add.zone(0, top, 10, H).setOrigin(0).setInteractive({ useHandCursor: true });
      this.children.bringToTop(cta.c);
      zone.on('pointerup', () => {
        sfx.unlock(); sfx.play('click');
        if (ex[i] > 0.5) { if (open) go(); } else expand(i);
      });
      return { s, mg, img, ov, frame, ib, icon, check, capT, nameT, subT, bar, starI, gotT, misT, lockT, cta, zone };
    });

    const place = (i: number, x: number, w: number) => {
      const c = cards[i], f = ex[i], { s } = c, col = s.open ? s.ch.color : 0x2a2648;
      c.mg.clear().fillStyle(0xffffff).fillRoundedRect(x, top, w, H, 20);
      c.img.x = x + w / 2;
      c.ov.clear();
      c.ov.fillGradientStyle(col, col, col, col, 0.85, 0.85, 0.1, 0.1); c.ov.fillRect(x, top, w, H * 0.42);
      c.ov.fillGradientStyle(0x0b0d1a, 0x0b0d1a, 0x0b0d1a, 0x0b0d1a, 0.1, 0.1, 0.96, 0.96); c.ov.fillRect(x, top + H * 0.42, w, H * 0.58);
      c.frame.clear();
      if (f > 0.01) { c.frame.lineStyle(3, C.gold, f); c.frame.strokeRoundedRect(x - 1.5, top - 1.5, w + 3, H + 3, 21); }
      c.ib.g.clear(); c.ib.rrect(x + 12, top + 12, 40, 40, 12, 0x000000, 0.35);
      c.icon.setPosition(x + 32, top + 32);
      c.check?.setPosition(x + w - 26, top + 30);
      const pad = 16, iw = w - pad * 2, bot = top + H - pad;
      // Bas de carte, de bas en haut
      c.cta.c.setVisible(f > 0.05 && s.open).setAlpha(f * f).setPosition(x + w / 2, bot - 22);
      if (s.open && f > 0.05) c.cta.set(s.next ? `${s.done ? 'CONTINUER' : 'JOUER'} · ${clean(s.next.name)} ▶` : 'VOIR LES NIVEAUX', iw, true);
      const sy = bot - f * 58 - 4;
      c.bar.clear();
      if (s.open) {
        c.bar.fillStyle(0xffffff, 0.15).fillRoundedRect(x + pad, sy, iw, 4, 2);
        if (s.done) c.bar.fillStyle(s.done >= 10 ? 0x3fcf74 : C.gold).fillRoundedRect(x + pad, sy, Math.max(4, iw * s.done / 10), 4, 2);
      }
      c.starI.setPosition(x + pad + 6, sy - 14); c.gotT.setPosition(x + pad + 16, sy - 14); c.misT.setPosition(x + w - pad, sy - 14);
      let y = s.open ? sy - 28 : bot;
      if (c.lockT) { c.lockT.setPosition(x + pad, y).setWordWrapWidth(iw); y -= c.lockT.height + 6; }
      c.subT.setPosition(x + pad, y).setAlpha(f).setVisible(s.open && f > 0.05).setWordWrapWidth(iw);
      if (s.open) y -= f * (c.subT.height + 6);
      c.nameT.setFontSize(Math.round(17 + f * 11)).setWordWrapWidth(iw).setPosition(x + pad, y);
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
      const objs = [c.img, c.ov, c.frame, c.ib.g, c.icon, c.capT, c.nameT, c.subT, c.bar, c.starI, c.gotT, c.misT, c.cta.c, ...(c.check ? [c.check] : []), ...(c.lockT ? [c.lockT] : [])];
      objs.forEach(o => { const a = (o as any).alpha; (o as any).setAlpha(0); this.tweens.add({ targets: o, alpha: a, duration: 260, delay: 40 + i * 50 }); });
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
    chip(this, R, Y0 + 32, `${lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0)} / ${lv.length * 3}`);

    const top = Y0 + 64, H = B - 14 - top, HW = Math.round((R - L) * 0.56), lx = L + HW + 16, LW = R - lx;
    // ---- Fiche (gauche)
    const mg = this.make.graphics({}, false); mg.fillStyle(0xffffff).fillRoundedRect(L, top, HW, H, 22);
    const img = this.add.image(L + HW * 0.62, top + H / 2, thumb(lv[0].id)); img.setMask(mg.createGeometryMask());
    const ov = this.add.graphics(); ov.setMask(mg.createGeometryMask());
    ov.fillGradientStyle(0x0b0d1a, 0x0b0d1a, 0x0b0d1a, 0x0b0d1a, 0.97, 0.15, 0.97, 0.15); ov.fillRect(L, top, HW, H);
    ov.fillGradientStyle(0x0b0d1a, 0x0b0d1a, 0x0b0d1a, 0x0b0d1a, 0, 0, 0.6, 0.6); ov.fillRect(L, top + H * 0.55, HW, H * 0.45);
    const fx = L + 24, fw = Math.min(330, HW * 0.66);
    const hCap = cap(this, fx, top + 30, '', T.gold).setOrigin(0, 0.5);
    const hName = tx(this, fx, top + 44, '', 30, T.white, { wordWrap: { width: fw }, lineSpacing: -4 }).setOrigin(0, 0);
    const hPitch = tx(this, fx, 0, '', 14, '#d4cdf5', { fontStyle: '800', wordWrap: { width: fw } }).setOrigin(0, 0);
    const hObj = tx(this, fx, 0, '', 14, T.gold, { wordWrap: { width: fw } }).setOrigin(0, 0);
    const chips = this.add.container(0, 0);
    const starRows = [0, 1, 2].map(() => ({ i: this.add.image(0, 0, 'star_off').setScale(0.4), t: tx(this, 0, 0, '', 13, '#d4cdf5', { fontStyle: '800', wordWrap: { width: fw - 26 } }).setOrigin(0, 0.5) }));
    let sel: Level = lv[0];
    const play = pill(this, 50, 18, () => this.scene.start('Brief', { id: sel.id }));
    const lockMsg = tx(this, fx, 0, '', 14, '#d4cdf5', { fontStyle: '800', wordWrap: { width: fw } }).setOrigin(0, 0.5);
    const lockIc = this.add.image(0, 0, 'lock').setScale(0.7);
    const fiche = [hCap, hName, hPitch, hObj, chips, ...starRows.flatMap(r => [r.i, r.t]), play.c, lockMsg, lockIc];

    // ---- Liste (droite)
    const rowsH = H - 2 * 28 - 8, rh = Math.min(46, rowsH / 10), tw = Math.round((rh - 8) * 1.6), nx = lx + 16 + tw + 12;
    let y = top + 4;
    const rows: { L: Level; hl: Phaser.GameObjects.Graphics; y: number }[] = [];
    let current: Level | null = null;
    [1, 2].forEach(part => {
      const open = partOpen(ch.id, part), got = partStars(ch.id, part);
      cap(this, lx + 8, y + 10, `Partie ${part}`).setOrigin(0, 0.5);
      if (open) tx(this, R - 8, y + 10, `★ ${got} / ${PART_SIZE * 3}`, 12, T.gold).setOrigin(1, 0.5);
      else {
        const pp = prevPart(ch.id, part)!, need = partStars(pp[0], pp[1]);
        const t = tx(this, R - 8, y + 10, `${need} / ${PART_NEED} ★ en partie ${pp[1]}`, 12, T.gold).setOrigin(1, 0.5);
        this.add.image(t.x - t.width - 10, y + 10, 'lock').setScale(0.45);
      }
      y += 24;
      partLevels(ch.id, part).forEach(Lv => {
        const lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], boss = /^BOSS/.test(Lv.name);
        const isCur = lo && !dn && !current; if (isCur) current = Lv;
        const cy = y + rh / 2, hl = this.add.graphics();
        const th = this.add.image(lx + 8 + tw / 2, cy, thumb(Lv.id)); th.setScale(tw / th.width);
        if (!lo) th.setTint(0x44405a);
        const a = lo ? 1 : 0.45;
        tx(this, nx, cy, boss ? '★' : String(Lv.num), 12, '#8f88c2', { align: 'center' }).setOrigin(0.5).setAlpha(a);
        const nm = tx(this, nx + 16, cy, clean(Lv.name), 13, boss ? T.rose : T.white).setOrigin(0, 0.5).setAlpha(a);
        const rx = R - 10, st = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0;
        if (lo && (dn || st)) [0, 1, 2].forEach(j => { const on = bits ? !!(bits & (1 << j)) : j < st; this.add.image(rx - 7 - (2 - j) * 15, cy, on ? 'star' : 'star_off').setScale(0.3).setAlpha(on ? 1 : 0.4); });
        else if (isCur) tx(this, rx, cy, 'EN COURS', 10, T.gold).setOrigin(1, 0.5).setLetterSpacing(1);
        else if (!lo) this.add.image(rx - 8, cy, 'lock').setScale(0.4).setAlpha(0.5);
        const maxW = R - 60 - (nx + 16); if (nm.width > maxW) nm.setScale(maxW / nm.width, 1);
        const z = this.add.zone(lx, y, LW, rh).setOrigin(0).setInteractive({ useHandCursor: true });
        z.on('pointerover', () => sel !== Lv && hover(hl, y, true));
        z.on('pointerout', () => sel !== Lv && hover(hl, y, false));
        z.on('pointerup', () => { sfx.unlock(); sfx.play('click'); if (sel === Lv && lo) this.scene.start('Brief', { id: Lv.id }); else select(Lv); });
        rows.push({ L: Lv, hl, y });
        y += rh;
      });
      y += 4;
    });
    const hover = (g: Phaser.GameObjects.Graphics, ry: number, on: boolean) => { g.clear(); if (on) g.fillStyle(0xffffff, 0.05).fillRoundedRect(lx, ry + 1, LW, rh - 2, 10); };

    const select = (Lv: Level) => {
      sel = Lv;
      rows.forEach(r => { r.hl.clear(); if (r.L === Lv) { r.hl.fillStyle(C.gold, 0.14).fillRoundedRect(lx, r.y + 1, LW, rh - 2, 10); r.hl.lineStyle(2, C.gold).strokeRoundedRect(lx, r.y + 1, LW, rh - 2, 10); } });
      const lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], boss = /^BOSS/.test(Lv.name), part = Lv.num! <= PART_SIZE ? 1 : 2;
      img.setTexture(thumb(Lv.id)); cover(img, HW * 0.9, H); img.setTint(lo ? 0xffffff : 0x55516e);
      img.setAlpha(0.3); this.tweens.add({ targets: img, alpha: 1, duration: 220 });
      hCap.setText(`NIVEAU ${Lv.num}  ·  PARTIE ${part}${boss ? '  ·  BOSS' : ''}`).setColor(boss ? T.rose : T.gold);
      hName.setText(clean(Lv.name));
      let yy = hName.y + hName.height + 6;
      hPitch.setText(Lv.pitch || '').setY(yy); yy += hPitch.height + 8;
      let obj = ''; try { obj = Lv.objText(new World(Lv)).replace(/\s*\(\d+\/\d+\)\s*$/, ''); } catch { obj = ''; }
      hObj.setText(obj ? '› ' + obj : '').setY(yy); yy += (obj ? hObj.height + 10 : 2);
      // Puces : durée, objets lancés, germe
      chips.removeAll(true);
      const items: [string, number, string][] = [[mmss(Lv.dur), 0xffffff, T.white]];
      Lv.throws.slice(0, 2).forEach(t => THROW[t] && items.push([THROW[t].name, 0xffffff, T.white]));
      if (Lv.germ) { const g = dzFromId(Lv.germ); if (g) items.push([dzName(g), 0xd0142f, T.rose]); }
      let cx = fx;
      items.forEach(([s, col, css]) => {
        const t = tx(this, 0, 0, s, 11, css).setOrigin(0, 0.5), w = t.width + 20;
        if (cx + w > fx + fw + 20) return;
        const g = new Painter(this.add.graphics()); g.rrect(cx, yy, w, 22, 11, col, col === 0xffffff ? 0.1 : 0.3);
        t.setPosition(cx + 10, yy + 11); chips.add([g.g, t]); cx += w + 6;
      });
      // Bas de fiche : objectifs des étoiles puis bouton
      const by = top + H - 22 - 25;
      play.c.setPosition(fx + 110, by).setVisible(lo);
      play.set(dn ? 'REJOUER ▶' : 'JOUER ▶', 220, true);
      lockMsg.setVisible(!lo); lockIc.setVisible(!lo);
      if (!lo) {
        const pp = prevPart(ch.id, part);
        lockIc.setPosition(fx + 12, by);
        lockMsg.setPosition(fx + 32, by).setText(!partOpen(ch.id, part) && pp ? `${PART_NEED} ★ en partie ${pp[1]}${pp[0] !== ch.id ? ` du chapitre ${pp[0]}` : ''} pour débloquer` : 'Termine le niveau précédent');
      }
      const st = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0, lines = Lv.stars || [];
      let sy = by - 44 - (lines.length - 1) * 22;
      sy = Math.max(sy, yy + 34);
      starRows.forEach((r, j) => {
        const has = j < lines.length, on = bits ? !!(bits & (1 << j)) : j < st;
        r.i.setVisible(has).setTexture(on ? 'star' : 'star_off').setAlpha(on ? 1 : 0.45).setPosition(fx + 8, sy + j * 22);
        r.t.setVisible(has).setText(lines[j] || '').setColor(on ? T.white : '#d4cdf5').setPosition(fx + 24, sy + j * 22);
      });
    };
    select(current ?? lv[0]);
    fiche.forEach(o => (o as any).setDepth?.(2));

    const k = this.input.keyboard;
    const step = (d: number) => { const i = lv.indexOf(sel) + d; if (i >= 0 && i < lv.length) select(lv[i]); };
    k?.on('keydown-UP', () => step(-1)); k?.on('keydown-DOWN', () => step(1));
    k?.on('keydown-ENTER', () => levelOpen(sel, save.stars) && this.scene.start('Brief', { id: sel.id }));
    k?.once('keydown-ESC', back);
  }
}
