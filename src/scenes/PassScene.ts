import Phaser from 'phaser';
import { W } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { text, bz } from '../ui';
import { hd, PAL, OUT, gbtn, backBtn3, chip, fit, glowAt, softTex, badge, type Pal } from '../ui3';
import { save } from '../save';
import { UNLOCK_ALL } from '../data/campaign';
import { SEASON, TIERS, XP_PER_TIER, passState, passTier, claimable, claim, buyPremium, item, mosKey, rewardLabel, equipped, HD_CHAMPS, type Reward } from '../cosmetics';
import { preview } from '../stylePreview';

/** Bzz Pass : la ruche. Des alvéoles hexagonales en quinconce (premium au-dessus, gratuit en dessous), centrées en hauteur ;
 *  le grand prix est fixé à gauche. On fait défiler au doigt. */
export class PassScene extends Phaser.Scene {
  constructor() { super('Pass'); }
  landscapeReady = true;
  private from = '';
  private track!: Phaser.GameObjects.Container;
  private ui: Phaser.GameObjects.Container | null = null;
  private taps: { x: number; y: number; w: number; h: number; fn: () => void }[] = [];
  private minX = 0; private scroll = 0;
  private tx1 = 0; private cellW = 100;
  private tx0 = 0; private contentW = 1; private viewW = 1;
  private thumb: Phaser.GameObjects.Graphics | null = null; private thumbRect = { x: 0, y: 0, w: 1 };

  create(d: { from: string }) {
    this.from = d.from;
    centerCam(this); softTex(this);
    const v = view(this);
    this.vivid(v);
    this.input.keyboard?.once('keydown-ESC', () => this.close());
    this.input.on('pointermove', (pt: Phaser.Input.Pointer) => {
      if (this.dragX === null || !pt.isDown || !this.track) return;
      const d = (pt.x - this.dragX) / this.cameras.main.zoom; this.dragged = Math.max(this.dragged, Math.abs(d));
      this.track.x = Phaser.Math.Clamp(this.dragStart + d, this.minX, this.tx0);
    });
    this.input.on('pointerup', () => (this.dragX = null));
    if (UNLOCK_ALL) { const ps = passState(); ps.premium = true; ps.xp = TIERS.length * XP_PER_TIER; ps.got = {}; }  // test : toute la frise est à récupérer, à chaque ouverture
    this.build(true);
  }

  /** Fond vif : dégradé violet → magenta, confettis qui montent. */
  private vivid(v: { x0: number; y0: number; VW: number; VH: number }) {
    const g = this.add.graphics().setDepth(-20);
    g.fillGradientStyle(0x4a2cb0, 0x4a2cb0, 0x2a1678, 0x2a1678, 1).fillRect(v.x0 - 40, v.y0 - 40, v.VW + 80, v.VH + 80);
    g.fillStyle(0x8a6cff, 0.3).fillCircle(v.x0 + v.VW * 0.8, v.y0 + v.VH * 1.0, v.VH * 0.75);
    g.fillStyle(0x4fb8ff, 0.2).fillCircle(v.x0 + v.VW * 0.1, v.y0 - v.VH * 0.05, v.VH * 0.65);
    g.fillStyle(0xffc933, 0.12).fillCircle(v.x0 + v.VW * 0.5, v.y0 + v.VH * 0.55, v.VH * 0.6);
    const cols = [0xffe27a, 0xff7ad9, 0x7affd9, 0xffffff, 0x8fd3ff];
    for (let k = 0; k < 34; k++) {
      const x = v.x0 + Math.random() * v.VW, y0 = v.y0 + v.VH * (0.1 + Math.random() * 0.9), sz = 5 + Math.random() * 8;
      const st = this.add.star(x, y0, 4, sz * 0.4, sz, cols[k % cols.length], 0.0).setDepth(-15);
      this.tweens.add({ targets: st, y: y0 - 60 - Math.random() * 80, alpha: { from: 0, to: 0.85 }, angle: 90, duration: 2600 + Math.random() * 2600, yoyo: false, repeat: -1, delay: Math.random() * 3000, onRepeat: () => { st.y = y0; } });
    }
  }

  private close() { this.scene.stop(); this.scene.resume(this.from); this.scene.get(this.from).events.emit('shopClosed'); }

  private cells: { i: number; prem: boolean; c: Phaser.GameObjects.Container }[] = [];
  private build(first = false) {
    const keep = this.track ? this.track.x : null;
    this.taps = []; this.cells = [];
    this.track?.destroy(); this.ui?.destroy();
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, B = v.y1;
    const ui = this.ui = this.add.container(0, 0).setDepth(10);
    const p = passState(), tier = passTier(), maxed = tier >= TIERS.length;
    const U = <O extends Phaser.GameObjects.GameObject>(o: O) => { ui.add(o); return o; };
    const HEAD = 50, FOOT = 46, BAR = 0x24106a;
    let todo = 0;
    for (let i = 0; i < TIERS.length; i++) for (const pr of [false, true]) if (TIERS[i][pr ? 1 : 0] && claimable(i, pr)) todo++;

    // ---- Fond : lueur dorée + rayons autour de la zone de jeu ----
    const bg = U(this.add.graphics()).setDepth(-5) as Phaser.GameObjects.Graphics;
    ui.sendToBack(bg);
    const gx0 = v.x0 + v.VW * 0.22, gy0b = Y0 + v.VH * 0.55;
    for (let k = 0; k < 18; k++) { const a0 = (k / 18) * Math.PI * 2, a1 = a0 + 0.17, r = v.VW * 1.2; bg.fillStyle(0xffffff, 0.08).fillPoints([{ x: gx0, y: gy0b }, { x: gx0 + Math.cos(a0) * r, y: gy0b + Math.sin(a0) * r }, { x: gx0 + Math.cos(a1) * r, y: gy0b + Math.sin(a1) * r }], true); }
    const glow = U(glowAt(this, v.x0 + v.VW * 0.5, Y0 + v.VH * 0.58, v.VW * 0.95, v.VH * 0.95, 0x8a6cff, 0.28)); ui.sendToBack(glow);

    // ---- Barre du haut ----
    const hb = U(this.add.graphics());
    hb.fillStyle(OUT).fillRect(v.x0 - 40, Y0 - 40, v.VW + 80, HEAD + 40 + 4).fillStyle(BAR).fillRect(v.x0 - 40, Y0 - 40, v.VW + 80, HEAD + 40).fillStyle(0xffd166).fillRect(v.x0 - 40, Y0 + HEAD - 4, v.VW + 80, 3);
    const cy = Y0 + HEAD / 2 - 1;
    U(backBtn3(this, L + 28, cy, () => this.close()).c);
    const ttl = U(hd(this, L + 66, cy - 1, 'BZZ PASS', 32, '#ffd166').setOrigin(0, 0.5)) as Phaser.GameObjects.Text;
    const days = Math.max(0, Math.ceil((SEASON.ends - Date.now()) / 86400000));
    const s1 = U(hd(this, 0, cy - 9, SEASON.name.toUpperCase(), 14, '#d9d3ff').setOrigin(0, 0.5)) as Phaser.GameObjects.Text;
    const s2 = U(hd(this, 0, cy + 10, `fin dans ${days} j`, 15, '#ffffff').setOrigin(0, 0.5)) as Phaser.GameObjects.Text;
    const sx = L + 66 + ttl.displayWidth + 16; s1.x = sx; s2.x = sx;
    const into = maxed ? XP_PER_TIER : p.xp - tier * XP_PER_TIER;
    const tcx = sx + Math.max(s1.displayWidth, s2.displayWidth) + 34, ctr = this.gemsPill(R - 6, cy, U);
    const hg = U(this.add.graphics());
    hg.fillStyle(OUT).fillCircle(tcx, cy, 22).fillStyle(0xae2138).fillCircle(tcx, cy + 2, 19).fillStyle(0xff5166).fillCircle(tcx, cy, 19).fillStyle(0xffffff, 0.35).fillEllipse(tcx - 3, cy - 10, 20, 6);
    U(hd(this, tcx, cy - 1, String(tier), 20));
    const bx = tcx + 24, bw = Math.max(120, ctr - 14 - bx);
    hg.fillStyle(OUT).fillRoundedRect(bx, cy - 13, bw, 26, 7).fillStyle(0x1a1550).fillRoundedRect(bx + 3, cy - 10, bw - 6, 20, 5);
    const fw = Math.max(8, (bw - 6) * Math.min(1, into / XP_PER_TIER));
    hg.fillStyle(0xff5166).fillRoundedRect(bx + 3, cy - 10, fw, 20, 5).fillStyle(0xffffff, 0.38).fillRoundedRect(bx + 5, cy - 9, Math.max(4, fw - 4), 6, 3);
    U(hd(this, bx + bw / 2, cy, maxed ? 'MAX' : `${into} / ${XP_PER_TIER} XP`, 14));

    // ---- La ruche : alvéoles hexagonales (premium au-dessus, gratuit en dessous), centrée en hauteur ----
    const LAB = 138, TX0 = L + LAB, TX1 = R + 8, top = Y0 + HEAD + 3, bot = B - FOOT - 3, avail = bot - top;
    const h = Math.min(150, Math.floor(avail / 2.74)), w = Math.round(h * 1.16), zig = Math.round(h / 2), lidH = p.premium ? 0 : Math.round(h * 0.23), gy0 = Math.round(top + lidH + (avail - lidH - (2 * h + zig)) / 2);
    this.tx0 = TX0; this.tx1 = TX1; this.cellW = w;
    const PITCH = Math.round(w * 0.75), n = TIERS.length, X0 = Math.round(w / 2) + 6, contentW = X0 + (n - 1) * PITCH + w / 2 + 70;
    const tr = this.track = this.add.container(TX0, 0);
    const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRect(TX0 - 4, top - 16, TX1 - TX0 + 4, bot - top + 30);
    tr.setMask(mk.createGeometryMask());
    this.minX = Math.min(TX0, TX1 - contentW);
    this.contentW = contentW; this.viewW = TX1 - TX0;
    const T = <O extends Phaser.GameObjects.GameObject>(o: O) => { tr.add(o); return o; };
    const xOf = (i: number) => X0 + i * PITCH, yOfCol = (i: number) => gy0 + (i % 2 ? zig : 0);

    // Panneau fixe : le grand prix
    {
      // panneau fixe de gauche, opaque : les alvéoles glissent dessous (comme Brawl Stars), bord net + ombre douce
      const pg = U(this.add.graphics()) as Phaser.GameObjects.Graphics, py0 = Y0 + HEAD, py1 = B - FOOT, px0 = L - 40;
      pg.fillGradientStyle(0x3a2096, 0x3a2096, 0x24106a, 0x24106a, 1).fillRect(px0, py0, TX0 - px0 - 2, py1 - py0);
      for (let k = 0; k < 14; k++) pg.fillStyle(0x0a0430, 0.32 * Math.pow(1 - k / 14, 2)).fillRect(TX0 - 2 + k * 2, py0, 2, py1 - py0);
      pg.fillStyle(0x8a6cff, 0.45).fillRect(TX0 - 4, py0, 2, py1 - py0);
      ui.sendToBack(pg);
    }
    const last = TIERS[n - 1][1], gpx = L + LAB / 2 - 6, gpy = Math.round((top + bot) / 2);
    const rays = U(this.add.graphics().setPosition(gpx, gpy - 4)) as Phaser.GameObjects.Graphics;
    for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = a0 + 0.2, rr = h * 1.3; rays.fillStyle(0xffe27a, 0.28).fillPoints([{ x: 0, y: 0 }, { x: Math.cos(a0) * rr, y: Math.sin(a0) * rr }, { x: Math.cos(a1) * rr, y: Math.sin(a1) * rr }], true); }
    this.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });
    const gg = U(glowAt(this, gpx, gpy - 4, h * 2.4, h * 2.4, 0xffd166, 0.55)); this.tweens.add({ targets: gg, alpha: 0.25, duration: 900, yoyo: true, repeat: -1 });
    U(hd(this, gpx, gpy - h * 1.0, 'GRAND PRIX', 15, '#ffd166'));
    const gi = U(fit(this.add.image(gpx, gpy - 2, 'item' in last && last.kind === 'skin' && this.textures.exists('patrick') ? 'patrick' : 'bzzlood'), Math.min(112, h * 1.08)));
    this.tweens.add({ targets: gi, y: gi.y - 6, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    U(hd(this, gpx, gpy + h * 0.66, 'SKIN ' + rewardLabel(last).toUpperCase(), 17));
    U(hd(this, gpx, gpy + h * 0.66 + 20, `PALIER ${n}`, 13, '#ffe9a8'));

    const hexPts = (cx: number, cy: number, ww: number, hh: number) => [
      new Phaser.Geom.Point(cx - ww / 2 + ww * 0.25, cy - hh / 2), new Phaser.Geom.Point(cx + ww / 2 - ww * 0.25, cy - hh / 2),
      new Phaser.Geom.Point(cx + ww / 2, cy), new Phaser.Geom.Point(cx + ww / 2 - ww * 0.25, cy + hh / 2),
      new Phaser.Geom.Point(cx - ww / 2 + ww * 0.25, cy + hh / 2), new Phaser.Geom.Point(cx - ww / 2, cy)];
    for (let i = 0; i < n; i++) {
      const x = xOf(i), yt = yOfCol(i), reached = i < tier, cur = i === tier;
      const [fr, pr] = TIERS[i];
      for (const [r, prem] of [[pr, true], [fr, false]] as const) {
        const cyh = yt + (prem ? h / 2 : h * 1.5), can = !!r && claimable(i, prem);
        if (!r) { T(this.add.graphics()).fillStyle(OUT, 0.35).fillPoints(hexPts(x, cyh, w - 8, h - 8), true); continue; }
        const cell = T(this.hexCell(r, i, prem, x, cyh, w, h, reached, can)) as Phaser.GameObjects.Container;
        if (first && keep === null) { cell.setScale(0); this.tweens.add({ targets: cell, scale: 1, duration: 380, delay: 250 + i * 45 + (prem ? 0 : 60), ease: 'Back.out' }); }
      }
      // Pastille du palier, à la jonction des deux alvéoles
      const nb = T(this.add.graphics()).setDepth(3), rr = 14 + (cur ? 2 : 0), ny = yt + h;
      nb.fillStyle(OUT).fillCircle(x, ny, rr + 4).fillStyle(cur ? 0xffd166 : reached ? 0xff2f55 : 0x7a4dff).fillCircle(x, ny, rr).fillStyle(0xffffff, 0.3).fillEllipse(x - 2, ny - rr * 0.5, rr * 1.2, rr * 0.45);
      T(hd(this, x, ny - 1, String(i + 1), cur ? 16 : 14, cur ? '#2a1760' : '#ffffff', cur ? { stroke: '#ffe9a8', strokeThickness: 2, shadow: undefined } : {})).setDepth(4);
      if (cur) this.tweens.add({ targets: nb, alpha: 0.6, duration: 450, yoyo: true, repeat: -1 });
    }
    // Fondu à droite : la ruche continue

    // ---- Barre du bas : premium, défilement, récupérer tout ----
    const fb = U(this.add.graphics()), fy = B - FOOT, fcy = fy + FOOT / 2 + 1;
    fb.fillStyle(OUT).fillRect(v.x0 - 40, fy - 4, v.VW + 80, FOOT + 44).fillStyle(BAR).fillRect(v.x0 - 40, fy, v.VW + 80, FOOT + 40).fillStyle(0xffd166).fillRect(v.x0 - 40, fy + 1, v.VW + 80, 3);
    let leftEnd: number;
    if (!p.premium) {
      const pb = gbtn(this, L + 138, fcy - 2, 262, 40, `DÉBLOQUER PREMIUM · ${SEASON.price}`, PAL.yellow, () => { buyPremium(); sfx.play('power'); this.toast('Pass premium activé !'); this.build(); }, 17); U(pb.c);
      this.tweens.add({ targets: pb.c, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); leftEnd = L + 276;
    } else { const c = chip(this, L + 90, fcy - 2, 'PREMIUM ACTIVÉ', PAL.yellow, 16, 170); U(c.g); U(c.t); leftEnd = L + 180; }
    let rightStart = R;
    if (todo > 0) {
      const gb = gbtn(this, R - 100, fcy - 2, 200, 40, `TOUT RÉCUPÉRER · ${todo}`, PAL.green, () => this.claimAll(), 16); U(gb.c);
      this.tweens.add({ targets: gb.c, scale: 1.05, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); rightStart = R - 214;
    } else { const t = U(hd(this, R, fcy - 1, maxed ? 'Pass terminé, bravo !' : `+${XP_PER_TIER - into} XP pour le palier ${tier + 1}`, 14, '#d9d3ff').setOrigin(1, 0.5)) as Phaser.GameObjects.Text; rightStart = R - t.displayWidth - 14; }
    this.thumb = U(this.add.graphics()) as Phaser.GameObjects.Graphics; this.thumbRect = { x: leftEnd + 16, y: fcy - 7, w: Math.max(60, rightStart - leftEnd - 32) };

    // ---- Défilement au doigt ----
    const zone = this.add.zone(TX0, top - 16, TX1 - TX0, bot - top + 30).setOrigin(0).setInteractive(); ui.add(zone); zone.setDepth(-1);
    zone.on('pointerdown', (pt: Phaser.Input.Pointer) => { this.dragX = pt.x; this.dragStart = this.track.x; this.dragged = 0; });
    zone.on('pointerup', (pt: Phaser.Input.Pointer) => {
      if (this.dragged >= 10) return;
      const lx = pt.worldX - this.track.x, ly = pt.worldY - this.track.y;
      const hit = this.taps.find(t => Math.abs(lx - t.x) < t.w * 0.45 && Math.abs(ly - t.y) < t.h * 0.5);
      hit?.fn();
    });
    ui.sendToBack(zone);
    let focus = tier; for (let i = 0; i < n; i++) if (claimable(i, false) || claimable(i, true)) { focus = i; break; }
    const want = TX0 + (TX1 - TX0) * 0.4 - xOf(focus);
    this.scrollTo(keep ?? want, false);
    if (first && keep === null) { this.track.x = Phaser.Math.Clamp(want + 300, this.minX, TX0); this.scrollTo(want, true); }
  }

  /** Compteur de Bzz (en haut à droite) ; renvoie son bord gauche. */
  private gemsPill(rx: number, cy: number, U: <O extends Phaser.GameObjects.GameObject>(o: O) => O) {
    const str = String(save.gems).replace(/\B(?=(\d{3})+(?!\d))/g, ' '), t = hd(this, rx - 12, cy - 1, str, 20, '#ffffff').setOrigin(1, 0.5);
    const wd = t.displayWidth + 44, x = rx - wd, g = U(this.add.graphics()) as Phaser.GameObjects.Graphics;
    g.fillStyle(OUT).fillRoundedRect(x, cy - 18, wd, 36, 18); g.fillStyle(0x1a1550).fillRoundedRect(x + 3, cy - 15, wd - 6, 30, 15);
    U(t); U(fit(this.add.image(x + 20, cy, 'globule'), 28));
    return x;
  }

  update() {
    const t = this.thumb; if (!t || !this.track) return;
    // fondu doux des alvéoles qui glissent sous le panneau de gauche / sortent à droite
    const sm = (k: number) => { const c = Phaser.Math.Clamp(k, 0, 1); return c * c * (3 - 2 * c); };
    const W = this.cellW, tx = this.track.x;
    for (const o of this.track.list as Phaser.GameObjects.Components.Transform[] & Phaser.GameObjects.GameObject[]) {
      const ox = (o as unknown as { x: number }).x + tx;
      (o as unknown as { alpha: number }).alpha = Math.min(sm((ox - (this.tx0 - W * 0.4)) / (W * 1.4)), sm((this.tx1 + W * 0.1 - ox) / (W * 1.0)));
    }
    const { x, y, w } = this.thumbRect, tw = Math.min(1, this.viewW / this.contentW), range = Math.max(1, this.tx0 - this.minX), p = range ? (this.tx0 - this.track.x) / range : 0;
    t.clear().fillStyle(OUT).fillRoundedRect(x, y, w, 10, 5).fillStyle(0xffd166).fillRoundedRect(x + 2 + (w - 4) * (1 - tw) * Phaser.Math.Clamp(p, 0, 1), y + 2, Math.max(16, (w - 4) * tw), 6, 3);
  }
  private dragged = 0; private dragX: number | null = null; private dragStart = 0;

  private scrollTo(x: number, anim: boolean) {
    const t = Phaser.Math.Clamp(x, this.minX, this.tx0);
    if (anim) this.tweens.add({ targets: this.track, x: t, duration: 450, ease: 'Cubic.out' }); else this.track.x = t;
  }

  /** Une alvéole hexagonale de récompense, dessinée autour de (x, y). */
  private hexCell(r: Reward, i: number, prem: boolean, x: number, y: number, w: number, h: number, reached: boolean, can: boolean) {
    const p = passState(), got = !!p.got[`${i}${prem ? 'p' : 'f'}`], lockP = prem && !p.premium, cos = 'item' in r;
    const c = this.add.container(x, y), g = this.add.graphics(); c.add(g);
    const sc = h / 90;
    // tranche de l'hexagone entre deux hauteurs relatives (0 = haut, 1 = bas)
    const slice = (ww: number, hh: number, t1: number, t2: number) => {
      const hw = (t: number) => ww * (t <= 0.5 ? 0.25 + 0.5 * t : 0.25 + 0.5 * (1 - t)), ys = [t1, ...[0.5].filter(m => m > t1 && m < t2), t2];
      return [...ys.map(t => new Phaser.Geom.Point(-hw(t), (t - 0.5) * hh)), ...ys.reverse().map(t => new Phaser.Geom.Point(hw(t), (t - 0.5) * hh))];
    };
    const bands = (ww: number, hh: number, cols: number[]) => cols.forEach((cl, k) => g.fillStyle(cl).fillPoints(slice(ww, hh, k / cols.length, (k + 1) / cols.length), true));
    g.fillStyle(0x0a0430, 0.6).fillPoints(slice(w, h, 0, 1).map(pt => new Phaser.Geom.Point(pt.x, pt.y + 7)), true);
    if (prem) {
      // Alvéole premium : lueur dorée, cadre doré double, cœur violet (ou ambre pour les cosmétiques)
      g.fillStyle(0xffe27a, can ? 0.0 : 0.55).fillPoints(slice(w + 12, h + 12, 0, 1), true);
      g.fillStyle(OUT).fillPoints(slice(w, h, 0, 1), true);
      bands(w - 6, h - 6, [0xfff2a8, 0xffd96b, 0xffb92e]);
      g.fillStyle(OUT).fillPoints(slice(w - 14, h - 14, 0, 1), true);
      bands(w - 20, h - 20, cos ? [0xffe27a, 0xffb52e, 0xf08a10] : [0xf0e0ff, 0xdcc0ff, 0xc29aff]);
    } else {
      g.fillStyle(can ? 0x7dff6a : OUT).fillPoints(slice(w, h, 0, 1), true);
      bands(w - 8, h - 8, [0x2cc0ff, 0x16a2ff, 0x0e86f2]);
      g.fillStyle(0xffffff, 0.1).fillPoints(slice(w - 14, h - 16, 0.04, 0.2), true);
    }
    if (can) {
      // anneau vert pulsant derrière l'alvéole : toute la case dit « prends-moi »
      const ring = this.add.graphics(); ring.fillStyle(0x7dff6a).fillPoints(slice(w + 14, h + 14, 0, 1), true); c.addAt(ring, 0);
      this.tweens.add({ targets: ring, alpha: 0.25, duration: 520, yoyo: true, repeat: -1 });
    }
    if (can) { const gw = glowAt(this, 0, 0, w * 1.6, h * 1.6, 0x7dff6a, 0.8); c.addAt(gw, 0); this.tweens.add({ targets: gw, alpha: 0.2, duration: 520, yoyo: true, repeat: -1 }); }
    if (prem && !can && !cos) { const aura = glowAt(this, 0, 0, w * 1.7, h * 1.7, 0xffc933, 0.5); c.addAt(aura, 0); this.tweens.add({ targets: aura, alpha: 0.2, duration: 1100, yoyo: true, repeat: -1, delay: (i % 5) * 200 }); }
    if (prem && !cos) c.add(glowAt(this, 0, -h * 0.12, h * 0.9, h * 0.9, 0xffd166, 0.5));
    const icg = glowAt(this, 0, -h * 0.12, h * 0.95, h * 0.95, 0xffffff, prem ? 0.14 : 0.12); c.add(icg);
    const isz = h * 0.54, iy = -h * 0.12, ICO: Record<string, number> = { trail: 13, crack: 11, win: 11, chest: 12 };
    const sheet = (k: string) => { const im = this.add.image(0, iy, 'pass_ico', ICO[k] ?? 14); im.setScale(isz / 64); return im; };
    if ('gems' in r) c.add(fit(this.add.image(0, iy, 'globule'), isz));
    else if ('boost' in r) c.add(fit(this.add.image(0, iy, 'bb_' + r.boost), isz));
    else if ('frags' in r) c.add(fit(this.add.image(0, iy, 'bzzlood'), isz * 1.05));
    else if (r.kind === 'skin') c.add(fit(this.add.image(0, iy, mosKey('a', 2, r.item)), isz * 1.35));
    else c.add(sheet(r.kind));
    const lab = 'boost' in r ? `${r.n}×` : 'gems' in r ? String(r.gems) : 'frags' in r ? `+${r.frags}` : rewardLabel(r);
    c.add(hd(this, 0, h * 0.2, lab, cos ? 15 : 22, prem ? '#fff2a0' : '#ffffff'));
    if (lockP) {
      // Bocal : verre brillant + couvercle doré percé
      const gl = this.add.graphics(); c.add(gl);
      gl.fillStyle(0xffffff, 0.02).fillPoints(slice(w - 20, h - 20, 0, 1), true).fillStyle(0xffffff, 0.04).fillPoints(slice(w - 20, h - 20, 0, 0.4), true);
      const stripe = (sx: number, sy: number, len: number, th: number, a: number, al: number) => {
        const ca = Math.cos(a), sa = Math.sin(a), pts = [[-len / 2, -th / 2], [len / 2, -th / 2], [len / 2, th / 2], [-len / 2, th / 2]].map(([x, y]) => new Phaser.Geom.Point(sx + x * ca - y * sa, sy + x * sa + y * ca));
        gl.fillStyle(0xffffff, al).fillPoints(pts, true);
      };
      stripe(-w * 0.2, -h * 0.28, 34 * sc, 5 * sc, -0.52, 0.8); stripe(-w * 0.27, -h * 0.1, 14 * sc, 4 * sc, -0.52, 0.55);
      const top0 = -h / 2, neckW = 44 * sc, neckH = 9 * sc, lw = 52 * sc, lh = 20 * sc;
      gl.fillStyle(OUT).fillRoundedRect(-neckW / 2 - 3, top0 - 3, neckW + 6, neckH + 3, { tl: 0, tr: 0, bl: 8 * sc, br: 8 * sc });
      gl.fillStyle(0xe9eefc).fillRoundedRect(-neckW / 2, top0, neckW, neckH, { tl: 0, tr: 0, bl: 7 * sc, br: 7 * sc }).fillStyle(0xaebbd8).fillRect(-neckW / 2 + 2, top0 + neckH - 3 * sc, neckW - 4, 3 * sc);
      const ly = top0 - lh + 1 * sc;
      gl.fillStyle(OUT).fillRoundedRect(-lw / 2 - 3, ly - 3, lw + 6, lh + 5, 8 * sc);
      gl.fillStyle(0xffb92e).fillRoundedRect(-lw / 2, ly, lw, lh, 6 * sc).fillStyle(0xfff2a8).fillRoundedRect(-lw / 2, ly, lw, lh * 0.55, { tl: 6 * sc, tr: 6 * sc, bl: 0, br: 0 }).fillStyle(0xd98a14).fillRect(-lw / 2 + 3, ly + lh - 4 * sc, lw - 6, 3 * sc);
      for (const dx of [-13, 0, 13]) gl.fillStyle(OUT).fillCircle(dx * sc, ly + lh * 0.5, 2.6 * sc);
    }
    if (got) {
      g.fillStyle(0x14112a, 0.6).fillPoints(slice(w - 20, h - 20, 0, 1), true);
      const ck = this.add.graphics(), kx = 0, ky = -h * 0.02; ck.fillStyle(OUT).fillCircle(kx, ky, 17).fillStyle(0x5fd63b).fillCircle(kx, ky, 13)
        .lineStyle(4, 0xffffff).beginPath().moveTo(kx - 6, ky).lineTo(kx - 1, ky + 5).lineTo(kx + 7, ky - 6).strokePath(); c.add(ck);
    }
    if (prem) for (const [sx, sy, sz, dl, cl] of [[-w * 0.38, -h * 0.2, 13, 0, 0xffffff], [w * 0.36, h * 0.18, 11, 600, 0xfff2a0], [w * 0.3, -h * 0.34, 9, 1100, 0xffffff], [-w * 0.3, h * 0.3, 8, 300, 0xffe27a]] as const) {
      const st = this.add.star(sx, sy, 4, sz * 0.3, sz, cl).setAlpha(0); c.add(st);
      this.tweens.add({ targets: st, alpha: 1, scale: 1.5, angle: 45, duration: 550, yoyo: true, repeat: -1, delay: dl + (i % 5) * 160, repeatDelay: 700 });
    }
    if (lockP) this.taps.push({ x, y, w, h, fn: () => {
      sfx.play('miss');
      this.tweens.add({ targets: c, x: x + 5, duration: 50, yoyo: true, repeat: 3, onComplete: () => { c.x = x; } });
      this.lockMsg();
    } });
    if (can) {
      this.cells.push({ i, prem, c });
      this.tweens.add({ targets: c, y: y - 5, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (i % 4) * 90 });
      this.taps.push({ x, y, w, h, fn: () => this.claimOne(i, prem, c) });
    }
    return c;
  }

  /** Une capsule de récompense, dessinée autour de (0,0) pour pouvoir sauter et grossir. */
  private capsule(r: Reward, i: number, prem: boolean, x: number, y: number, big: boolean, reached: boolean) {
    const p = passState(), can = claimable(i, prem), got = !!p.got[`${i}${prem ? 'p' : 'f'}`], lockP = prem && !p.premium;
    const cos = 'item' in r, R0 = big ? 34 : prem ? 27 : 23;
    const rim: Pal = cos ? PAL.red : prem ? PAL.yellow : PAL.blue;
    const c = this.add.container(x, y), g = this.add.graphics(); c.add(g);
    if (can) { const gw = glowAt(this, 0, 0, R0 * 4, R0 * 4, 0x7dff6a, 0.9); c.add(gw); this.tweens.add({ targets: gw, alpha: 0.35, duration: 520, yoyo: true, repeat: -1 }); }
    if (big) {
      g.fillStyle(OUT).fillRoundedRect(-R0 - 4, -R0 + 2, R0 * 2 + 8, R0 * 2 + 4, 14).fillStyle(rim[1]).fillRoundedRect(-R0, -R0 + 2, R0 * 2, R0 * 2, 11).fillStyle(rim[0]).fillRoundedRect(-R0, -R0 + 2, R0 * 2, R0 * 2 - 6, 11)
        .fillStyle(0x3d3399).fillRoundedRect(-R0 + 6, -R0 + 8, R0 * 2 - 12, R0 * 2 - 18, 8);
    } else {
      g.fillStyle(OUT).fillCircle(0, 2, R0 + 4).fillStyle(rim[1]).fillCircle(0, 2, R0).fillStyle(rim[0]).fillCircle(0, 0, R0).fillStyle(0x3d3399).fillCircle(0, 0, R0 - 5)
        .fillStyle(0xffffff, 0.12).fillCircle(-R0 * 0.3, -R0 * 0.35, R0 * 0.35);
    }
    const isz = R0 * 1.25;
    if ('gems' in r) c.add(fit(this.add.image(0, 0, 'globule'), isz));
    else if ('boost' in r) c.add(fit(this.add.image(0, 0, 'bb_' + r.boost), isz));
    else if ('frags' in r) c.add(fit(this.add.image(0, 0, 'bzzlood'), isz * 0.9));
    else if (r.kind === 'skin') c.add(fit(this.add.image(0, 0, mosKey('a', 2, r.item)), isz * 1.3));
    else for (const o of preview(this, item(r.item, r.kind), 0, 0, 0.42)) c.add(o);
    const lab = 'boost' in r ? `${r.n}×` : 'gems' in r ? String(r.gems) : 'frags' in r ? `${r.frags}` : rewardLabel(r);
    c.add(hd(this, 0, R0 + 10, lab, cos ? 11 : 13, prem ? '#ffe27a' : '#ffffff'));
    if (got) {
      g.fillStyle(0x14112a, 0.55).fillCircle(0, 0, R0 + 4);
      const ck = this.add.graphics(); ck.fillStyle(OUT).fillCircle(R0 * 0.7, -R0 * 0.7, 12).fillStyle(0x5fd63b).fillCircle(R0 * 0.7, -R0 * 0.7, 9)
        .lineStyle(3, 0xffffff).beginPath().moveTo(R0 * 0.7 - 4, -R0 * 0.7).lineTo(R0 * 0.7 - 1, -R0 * 0.7 + 3).lineTo(R0 * 0.7 + 5, -R0 * 0.7 - 4).strokePath(); c.add(ck);
    } else if (lockP) c.add(fit(this.add.image(R0 * 0.7, -R0 * 0.7, 'lock'), 20));
    else if (!reached) c.setAlpha(0.8);
    if (can) {
      this.cells.push({ i, prem, c });
      this.tweens.add({ targets: c, y: y - 6, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (i % 4) * 90 });
      const z = this.add.zone(0, 0, R0 * 2 + 16, R0 * 2 + 16).setInteractive({ useHandCursor: true }); c.add(z);
      z.on('pointerup', () => { if (this.dragged < 10) this.claimOne(i, prem, c); });
    }
    return c;
  }

  private burst(c: Phaser.GameObjects.Container) {
    const m = this.track.getWorldTransformMatrix(), wx = c.x + m.tx, wy = c.y + m.ty;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, s = this.add.star(wx, wy, 5, 4, 9, k % 2 ? 0xffe27a : 0xffffff).setDepth(30);
      this.tweens.add({ targets: s, x: wx + Math.cos(a) * 70, y: wy + Math.sin(a) * 70, alpha: 0, angle: 180, duration: 550, ease: 'Quad.out', onComplete: () => s.destroy() });
    }
  }
  /** Icône d'une récompense, centrée en (0,0), à la taille voulue. */
  private rewardIcon(r: Reward, size: number) {
    const ICO: Record<string, number> = { trail: 13, crack: 11, win: 11, chest: 12 };
    if ('gems' in r) return fit(this.add.image(0, 0, 'globule'), size);
    if ('boost' in r) return fit(this.add.image(0, 0, 'bb_' + r.boost), size);
    if ('frags' in r) return fit(this.add.image(0, 0, 'bzzlood'), size);
    if (r.kind === 'skin') return fit(this.add.image(0, 0, mosKey('a', 2, r.item)), size * 1.25);
    return this.add.image(0, 0, 'pass_ico', ICO[r.kind] ?? 14).setScale(size / 64);
  }
  /** Un écran plein par récompense, comme à l'ouverture d'un coffre : rayons, halo, la récompense jaillit, on touche pour la suivante. */
  private reveal(list: Reward[], done: () => void) {
    const v = view(this), cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2, W = v.x1 - v.x0, H = v.y1 - v.y0;
    const root = this.add.container(0, 0).setDepth(90);
    const veil = this.add.rectangle(cx, cy, W + 60, H + 60, 0x1a0c5a, 0.92).setAlpha(0).setInteractive();
    root.add(veil); this.tweens.add({ targets: veil, alpha: 1, duration: 200 });
    const hint = hd(this, cx, v.y1 - 26, 'Touche pour continuer', 17, '#c9c3ee').setAlpha(0);
    const cnt = hd(this, v.x1 - 18, v.y0 + 22, '', 18, '#c9c3ee').setOrigin(1, 0.5);
    root.add([hint, cnt]);
    this.tweens.add({ targets: hint, alpha: { from: 0.2, to: 1 }, duration: 650, yoyo: true, repeat: -1 });
    const KIND = (r: Reward) => 'gems' in r ? 'Bzz' : 'boost' in r ? 'Bonus' : 'frags' in r ? 'Bzzlood' : r.kind === 'skin' ? 'Nouveau skin !' : 'Nouveau cosmétique !';
    const BIG = (r: Reward) => 'gems' in r ? `+${bz(r.gems)}` : 'boost' in r ? `${r.n}×` : 'frags' in r ? `+${r.frags}` : rewardLabel(r);
    let k = 0, ready = false;
    const show = () => {
      const r = list[k], special = 'item' in r, col = special ? 0x9dffbf : 'frags' in r ? 0xd6c8ff : 0xffe27a, css = special ? '#9dffbf' : '#ffe27a';
      cnt.setText(list.length > 1 ? `${k + 1} / ${list.length}` : '');
      const card = this.add.container(cx, cy - 8).setScale(0.2).setAlpha(0); root.add(card); root.bringToTop(hint);
      const rays = this.add.graphics(); for (let j = 0; j < 14; j++) { const a = (j / 14) * Math.PI * 2; rays.fillStyle(j % 2 ? col : 0xffffff, special ? 0.22 : 0.16).fillTriangle(0, 0, Math.cos(a) * 560, Math.sin(a) * 560, Math.cos(a + 0.18) * 560, Math.sin(a + 0.18) * 560); }
      const halo = glowAt(this, 0, 0, 340, 340, col, 0.55);
      const isz = Math.min(H * 0.42, 170), ic = this.rewardIcon(r, isz);
      const big = hd(this, 0, isz * 0.5 + 38, BIG(r), special ? 40 : 54, css), sub = hd(this, 0, isz * 0.5 + 84, KIND(r), 20, special ? '#9dffbf' : '#ffffff');
      big.setScale(Math.min(1, (W - 60) / big.width));
      card.add([rays, halo, ic, big, sub]); card.sendToBack(rays);
      this.tweens.add({ targets: rays, angle: 360, duration: 16000, repeat: -1 });
      this.tweens.add({ targets: halo, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
      // jaillit du bas, grossit, puis « pop »
      card.y = cy + 60; sfx.play(special ? 'fanfare' : 'coin');
      this.tweens.add({ targets: card, y: cy - 8, scale: 1, alpha: 1, duration: 380, ease: 'Back.out', onComplete: () => {
        ready = true; this.cameras.main.shake(110, special ? 0.01 : 0.004);
        this.tweens.add({ targets: ic, y: -8, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        // satisfaction : l'icône claque (écrasée puis rebondit), ondes de choc, éclair blanc, étincelles qui orbitent
        const sx = ic.scaleX, sy = ic.scaleY;
        this.tweens.add({ targets: ic, scaleX: { from: sx * 1.5, to: sx }, scaleY: { from: sy * 0.7, to: sy }, duration: 380, ease: 'Elastic.out', easeParams: [1.2, 0.5] });
        const fl = this.add.rectangle(cx, cy, W + 60, H + 60, 0xffffff, 0.55); root.add(fl); root.moveTo(fl, 1);
        this.tweens.add({ targets: fl, alpha: 0, duration: 320, onComplete: () => fl.destroy() });
        for (let w = 0; w < (special ? 3 : 2); w++) {
          const rg = this.add.graphics().setPosition(cx, cy - 8); root.add(rg); const o = { t: 0 };
          this.tweens.add({ targets: o, t: 1, duration: 650, delay: w * 140, ease: 'Cubic.out', onUpdate: () => { rg.clear(); rg.lineStyle(7 * (1 - o.t) + 1, w % 2 ? 0xffffff : col, 1 - o.t).strokeCircle(0, 0, 30 + o.t * Math.max(W, H) * 0.5); }, onComplete: () => rg.destroy() });
        }
        for (let j = 0; j < 5; j++) {
          const st = this.add.star(0, 0, 4, 3, 11, j % 2 ? 0xffffff : col); card.add(st); const ph = j * 1.2566, o = { a: ph };
          this.tweens.add({ targets: o, a: ph + Math.PI * 2, duration: 2600, repeat: -1, onUpdate: () => { st.setPosition(Math.cos(o.a) * isz * 0.62, Math.sin(o.a) * isz * 0.5); st.setScale(0.6 + 0.6 * Math.abs(Math.sin(o.a * 2))); st.angle += 4; } });
        }
      } });
      this.tweens.add({ targets: big, scale: { from: big.scale * 1.7, to: big.scale }, duration: 340, delay: 260, ease: 'Back.out' });
      if ('gems' in r) { const o = { v: 0 }; this.tweens.add({ targets: o, v: r.gems, duration: 700, delay: 300, ease: 'Quad.out', onUpdate: () => big.setText('+' + bz(Math.round(o.v))) }); }
      for (let j = 0; j < (special ? 30 : 16); j++) {
        const a = (j / (special ? 30 : 16)) * Math.PI * 2, sp = 150 + (j % 3) * 60, st = this.add.star(cx, cy - 8, 5, 4, 9, [col, 0xffffff, 0xffd166][j % 3]).setDepth(91);
        root.add(st); this.tweens.add({ targets: st, x: cx + Math.cos(a) * sp * 1.4, y: cy - 8 + Math.sin(a) * sp, alpha: 0, angle: 220, delay: 330, duration: 750, ease: 'Quad.out', onComplete: () => st.destroy() });
      }
      return card;
    };
    let cur = show();
    veil.on('pointerup', () => {
      if (!ready) return; ready = false; sfx.play('click');
      this.tweens.add({ targets: cur, alpha: 0, scale: 1.25, duration: 160, onComplete: () => cur.destroy() });
      if (++k >= list.length) { this.tweens.add({ targets: root, alpha: 0, duration: 220, delay: 120, onComplete: () => { root.destroy(); done(); } }); return; }
      this.time.delayedCall(180, () => { cur = show(); });
    });
  }
  private claimOne(i: number, prem: boolean, c: Phaser.GameObjects.Container) {
    const got = claim(i, prem); if (!got) return;
    sfx.play('coin');
    // l'alvéole se détache de la frise, file au milieu de l'écran en tournant de plus en plus vite et en grossissant, puis EXPLOSE
    const v = view(this), cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2 - 8;
    const m = this.track.getWorldTransformMatrix(), sx0 = c.x + m.tx, sy0 = c.y + m.ty;
    this.tweens.killTweensOf(c); c.setAngle(0).setAlpha(1);
    this.track.remove(c); this.add.existing(c); c.setPosition(sx0, sy0).setDepth(85);
    const veil = this.add.rectangle(cx, cy, v.x1 - v.x0 + 60, v.y1 - v.y0 + 60, 0x1a0c5a, 0).setDepth(80); this.tweens.add({ targets: veil, alpha: 0.75, duration: 1200 });
    const o = { t: 0 }; let last = 0; const big = Math.min((v.y1 - v.y0) * 0.0105, 3.4);
    this.tweens.add({ targets: o, t: 1, duration: 1400, ease: 'Cubic.in', onUpdate: () => {
      const e = Phaser.Math.Easing.Sine.InOut(Math.min(1, o.t * 1.25)), sc = 1 + (big - 1) * o.t;
      c.setPosition(sx0 + (cx - sx0) * e, sy0 + (cy - sy0) * e);
      const ph = o.t * 11;                                  // 11 demi-tours, de plus en plus rapprochés
      c.scaleX = Math.cos(ph * Math.PI) * sc; c.scaleY = sc;
      if (Math.floor(ph) > last) { last = Math.floor(ph); sfx.play('click'); }
      c.setAngle(Math.sin(o.t * 40) * 4 * o.t);              // petit tremblement qui monte
    }, onComplete: () => {
      sfx.play('power'); this.cameras.main.flash(180, 255, 255, 255); this.cameras.main.shake(200, 0.012);
      // explosion : l'alvéole gonfle et s'évanouit, onde de choc + éclats
      this.tweens.add({ targets: c, scaleX: big * 1.5, scaleY: big * 1.5, alpha: 0, duration: 220, ease: 'Quad.out', onComplete: () => c.destroy() });
      const ring = this.add.graphics().setDepth(86).setPosition(cx, cy), r = { t: 0 };
      this.tweens.add({ targets: r, t: 1, duration: 520, ease: 'Cubic.out', onUpdate: () => { ring.clear().lineStyle(10 * (1 - r.t) + 1, 0xffffff, 1 - r.t).strokeCircle(0, 0, 40 + r.t * 420); }, onComplete: () => ring.destroy() });
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2 + Math.random() * 0.2, d = 150 + Math.random() * 230, st = this.add.star(cx, cy, 5, 4, 8 + (k % 3) * 4, [0xffe27a, 0xffffff, 0xa68aff][k % 3]).setDepth(87);
        this.tweens.add({ targets: st, x: cx + Math.cos(a) * d * 1.4, y: cy + Math.sin(a) * d, alpha: 0, angle: 260, duration: 700, ease: 'Quad.out', onComplete: () => st.destroy() });
      }
      this.time.delayedCall(140, () => { this.reveal([got], () => this.build()); this.time.delayedCall(320, () => veil.destroy()); });
    } });
  }
  /** Tout récupérer : un écran par récompense, les petits gains d'abord, les skins en bouquet final. */
  private claimAll() {
    const list: Reward[] = [];
    for (let i = 0; i < TIERS.length; i++) for (const pr of [false, true]) { const g = claim(i, pr); if (g) list.push(g); }
    if (!list.length) return;
    const rank = (r: Reward) => 'item' in r ? (r.kind === 'skin' ? 2 : 1) : 0;
    list.sort((a, b) => rank(a) - rank(b));
    sfx.play('power'); this.cameras.main.flash(180, 255, 230, 150);
    this.reveal(list, () => this.build());
  }

  private lockMsg() {
    const v = view(this), cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2 - 10, W = 560, H = 96;
    const c = this.add.container(cx, cy).setDepth(60).setScale(0.6).setAlpha(0);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-W / 2, -H / 2 + 7, W, H, 20);
    g.fillStyle(OUT).fillRoundedRect(-W / 2 - 4, -H / 2 - 4, W + 8, H + 8, 22);
    g.fillStyle(0x4a2aa8).fillRoundedRect(-W / 2, -H / 2, W, H, 18);
    g.fillStyle(0x7650ee).fillRoundedRect(-W / 2, -H / 2, W, H - 8, 18);
    g.fillStyle(0xa68aff).fillRoundedRect(-W / 2 + 3, -H / 2 + 3, W - 6, 6, 3);
    g.fillStyle(OUT).fillRoundedRect(-W / 2 + 9, -H / 2 + 9, W - 18, H - 18, 12);
    g.fillStyle(0xcf8710).fillRoundedRect(-W / 2 + 12, -H / 2 + 12, W - 24, H - 24, 10);
    g.fillStyle(0xffcc33).fillRoundedRect(-W / 2 + 12, -H / 2 + 12, W - 24, H - 24 - 8, 10);
    g.fillStyle(0xffeb9a).fillRoundedRect(-W / 2 + 16, -H / 2 + 15, W - 32, 6, 3);
    c.add([g, hd(this, 0, -14, 'Réservé au BzzPass', 30, '#ffffff'), hd(this, 0, 20, 'Débloque-le pour avoir accès aux plus belles récompenses !', 17, '#ffffff')]);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: c, alpha: 0, y: cy - 20, delay: 1900, duration: 350, onComplete: () => c.destroy() });
  }

  private toast(s: string, col = '#7dffa8', sub?: string) {
    const v = view(this), cx = (v.x0 + v.x1) / 2, t = hd(this, cx, v.y1 - 90, s, 26, col).setDepth(40);
    const u = sub ? hd(this, cx, v.y1 - 62, sub, 16, '#ffffff').setDepth(40) : null;
    this.tweens.add({ targets: [t, ...(u ? [u] : [])], y: '-=50', alpha: 0, delay: sub ? 900 : 0, duration: 1400, ease: 'Cubic.out', onComplete: () => { t.destroy(); u?.destroy(); } });
  }
}
