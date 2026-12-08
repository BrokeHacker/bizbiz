import Phaser from 'phaser';
import { W } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { text } from '../ui';
import { gbar, hd, PAL, OUT, backdrop, gbtn, closeBtn3, chip, fit, glowAt, softTex, badge, type Pal } from '../ui3';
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
  private minX = 0; private scroll = 0;
  private tx0 = 0; private contentW = 1; private viewW = 1;
  private thumb: Phaser.GameObjects.Graphics | null = null; private thumbRect = { x: 0, y: 0, w: 1 };

  create(d: { from: string }) {
    this.from = d.from;
    centerCam(this); softTex(this);
    const v = view(this);
    backdrop(this, v, 0x7a2fb8);
    this.input.keyboard?.once('keydown-ESC', () => this.close());
    this.input.on('pointermove', (pt: Phaser.Input.Pointer) => {
      if (this.dragX === null || !pt.isDown || !this.track) return;
      const d = (pt.x - this.dragX) / this.cameras.main.zoom; this.dragged = Math.max(this.dragged, Math.abs(d));
      this.track.x = Phaser.Math.Clamp(this.dragStart + d, this.minX, this.tx0);
    });
    this.input.on('pointerup', () => (this.dragX = null));
    this.build(true);
  }

  private close() { this.scene.stop(); this.scene.resume(this.from); this.scene.get(this.from).events.emit('shopClosed'); }

  private build(first = false) {
    const keep = this.track ? this.track.x : null;
    this.track?.destroy(); this.ui?.destroy();
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, B = v.y1;
    const ui = this.ui = this.add.container(0, 0).setDepth(10);
    const p = passState(), tier = passTier(), maxed = tier >= TIERS.length;
    const U = <O extends Phaser.GameObjects.GameObject>(o: O) => { ui.add(o); return o; };

    // ---- En-tête ----
    U(hd(this, L, Y0 + 26, 'BZZ PASS', 30, '#ff8a9a').setOrigin(0, 0.5));
    const days = Math.max(0, Math.ceil((SEASON.ends - Date.now()) / 86400000));
    U(hd(this, L, Y0 + 54, `${SEASON.name} · fin dans ${days} j`, 13, '#e4def9').setOrigin(0, 0.5));
    const into = maxed ? XP_PER_TIER : p.xp - tier * XP_PER_TIER, gx = L + 220, gw = Math.max(160, R - 300 - gx - 40);
    const hg = U(this.add.graphics());
    hg.fillStyle(OUT).fillCircle(gx, Y0 + 34, 24).fillStyle(0xae2138).fillCircle(gx, Y0 + 36, 21).fillStyle(0xff5166).fillCircle(gx, Y0 + 33, 20);
    U(hd(this, gx, Y0 + 34, String(tier), 20));
    gbar(hg, gx + 32, Y0 + 24, gw, 20, into / XP_PER_TIER, 0xff5166);
    U(hd(this, gx + 32 + gw / 2, Y0 + 34, maxed ? 'MAX' : `${into} / ${XP_PER_TIER} XP`, 13));
    U(text(this, gx + 32 + gw / 2, Y0 + 58, 'XP : victoire +20, chaque étoile +10, défaite +6', 11, '#d9d3ff'));
    if (!p.premium) {
      const pb = gbtn(this, R - 60 - 112, Y0 + 32, 210, 46, `PREMIUM · ${SEASON.price}`, PAL.yellow, () => { buyPremium(); sfx.play('power'); this.toast('Pass premium activé !'); this.build(); }, 16);
      U(pb.c); this.tweens.add({ targets: pb.c, scale: 1.05, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else { const c = chip(this, R - 60 - 112, Y0 + 32, 'PREMIUM ACTIVÉ', PAL.yellow, 15); U(c.g); U(c.t); }
    U(closeBtn3(this, R - 23, Y0 + 32, () => this.close()).c);

    // ---- La ruche : alvéoles hexagonales (premium au-dessus, gratuit en dessous), centrée en hauteur ----
    const LAB = 132, TX0 = L + LAB, TX1 = R, top = Y0 + 84, bot = B - 62, avail = bot - top;
    const h = Math.min(98, Math.floor(avail / 2.62)), w = Math.round(h * 1.16), zig = Math.round(h / 2), gy0 = Math.round(top + (avail - (2 * h + zig)) / 2);
    this.tx0 = TX0;
    const PITCH = Math.round(w * 0.75), n = TIERS.length, X0 = Math.round(w / 2) + 6, contentW = X0 + (n - 1) * PITCH + w / 2 + 60;
    const tr = this.track = this.add.container(TX0, 0);
    const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRect(TX0, top - 14, TX1 - TX0, bot - top + 28);
    tr.setMask(mk.createGeometryMask());
    this.minX = Math.min(TX0, TX1 - contentW);
    this.contentW = contentW; this.viewW = TX1 - TX0;
    const T = <O extends Phaser.GameObjects.GameObject>(o: O) => { tr.add(o); return o; };
    const xOf = (i: number) => X0 + i * PITCH, yOfCol = (i: number) => gy0 + (i % 2 ? zig : 0);

    // Panneau fixe : le grand prix
    const last = TIERS[n - 1][1], gpx = L + LAB / 2 - 4, gpy = Math.round((top + bot) / 2);
    U(hd(this, gpx, gpy - h * 0.95, 'GRAND PRIX', 14, '#ffd166'));
    if ('item' in last && last.kind === 'skin') {
      const hdS = HD_CHAMPS[last.item] && this.textures.exists(HD_CHAMPS[last.item].tex);
      U(fit(this.add.image(gpx, gpy - 4, hdS ? HD_CHAMPS[last.item].tex : mosKey('a', 2, last.item)), Math.min(96, h * 1.05)));
    } else { const gc = this.capsule(last, n - 1, true, gpx, gpy - 4, true, false); U(gc); }
    U(hd(this, gpx, gpy + h * 0.62, rewardLabel(last).toUpperCase(), 17));
    U(hd(this, gpx, gpy + h * 0.62 + 20, `PALIER ${n}`, 12, '#ffe9a8'));

    let todo = 0;
    const hexPts = (cx: number, cy: number, ww: number, hh: number) => [
      new Phaser.Geom.Point(cx - ww / 2 + ww * 0.25, cy - hh / 2), new Phaser.Geom.Point(cx + ww / 2 - ww * 0.25, cy - hh / 2),
      new Phaser.Geom.Point(cx + ww / 2, cy), new Phaser.Geom.Point(cx + ww / 2 - ww * 0.25, cy + hh / 2),
      new Phaser.Geom.Point(cx - ww / 2 + ww * 0.25, cy + hh / 2), new Phaser.Geom.Point(cx - ww / 2, cy)];
    for (let i = 0; i < n; i++) {
      const x = xOf(i), yt = yOfCol(i), reached = i < tier, cur = i === tier;
      const [fr, pr] = TIERS[i];
      for (const [r, prem] of [[pr, true], [fr, false]] as const) {
        const cy = yt + (prem ? h / 2 : h * 1.5), can = !!r && claimable(i, prem);
        if (!r) { T(this.add.graphics()).fillStyle(OUT, 0.4).fillPoints(hexPts(x, cy, w - 6, h - 6), true); continue; }
        if (can) todo++;
        T(this.hexCell(r, i, prem, x, cy, w, h, reached, can, hexPts));
      }
      // Pastille du palier, à la jonction des deux alvéoles
      const nb = T(this.add.graphics()).setDepth(3), rr = Math.round(h * 0.17) + (cur ? 2 : 0), ny = yt + h;
      nb.fillStyle(OUT).fillCircle(x, ny, rr + 3).fillStyle(cur ? 0xffd166 : reached ? 0xff5166 : 0x4b2a9c).fillCircle(x, ny, rr);
      const nt = T(hd(this, x, ny, String(i + 1), cur ? 15 : 13, cur ? '#2a1760' : '#ffffff')).setDepth(4);
      if (cur) this.tweens.add({ targets: nb, alpha: 0.55, duration: 500, yoyo: true, repeat: -1 });
    }
    // ---- Bas : barre de défilement + un seul gros bouton pour tout récupérer ----
    const by = B - 32, cx = (L + R) / 2;
    this.thumb = U(this.add.graphics()) as Phaser.GameObjects.Graphics; this.thumbRect = { x: L + 90, y: by + 22, w: R - L - 180 };
    if (todo > 0) {
      const gb = gbtn(this, cx, by - 4, 300, 48, `TOUT RÉCUPÉRER · ${todo}`, PAL.green, () => this.claimAll(), 20); U(gb.c);
      this.tweens.add({ targets: gb.c, scale: 1.05, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else if (!maxed) {
      U(hd(this, cx, by - 4, `Encore ${XP_PER_TIER - into} XP pour le palier ${tier + 1} · joue une mission !`, 16, '#e4def9'));
    } else U(hd(this, cx, by - 4, 'Pass terminé, bravo !', 18, '#ffe27a'));
    const go = (d: number) => this.scrollTo(this.track.x + d * PITCH * 4, true);
    U(gbtn(this, L + 40, by - 4, 56, 44, '‹', PAL.blue, () => go(1), 24).c);
    U(gbtn(this, R - 40, by - 4, 56, 44, '›', PAL.blue, () => go(-1), 24).c);
    const S = PITCH, xOfFocus = xOf;

    // ---- Défilement au doigt ----
    const zone = this.add.zone(TX0, top - 14, TX1 - TX0, bot - top + 28).setOrigin(0).setInteractive(); ui.add(zone); zone.setDepth(-1);
    zone.on('pointerdown', (pt: Phaser.Input.Pointer) => { this.dragX = pt.x; this.dragStart = this.track.x; this.dragged = 0; });
    ui.sendToBack(zone);
    // Position : là où ça se passe (première récompense à prendre, sinon le moustique)
    let focus = tier; for (let i = 0; i < n; i++) if (claimable(i, false) || claimable(i, true)) { focus = i; break; }
    const want = TX0 + (TX1 - TX0) * 0.4 - xOfFocus(focus);
    this.scrollTo(keep ?? want, false);
    if (first && keep === null) { this.track.x = Phaser.Math.Clamp(want + 300, this.minX, TX0); this.scrollTo(want, true); }
  }
  update() {
    const t = this.thumb; if (!t || !this.track) return;
    const { x, y, w } = this.thumbRect, tw = Math.min(1, this.viewW / this.contentW), range = Math.max(1, this.tx0 - this.minX), p = range ? (this.tx0 - this.track.x) / range : 0;
    t.clear().fillStyle(OUT).fillRoundedRect(x, y, w, 10, 5).fillStyle(0xffd166).fillRoundedRect(x + 2 + (w - 4) * (1 - tw) * Phaser.Math.Clamp(p, 0, 1), y + 2, Math.max(16, (w - 4) * tw), 6, 3);
  }
  private dragged = 0; private dragX: number | null = null; private dragStart = 0;

  private scrollTo(x: number, anim: boolean) {
    const t = Phaser.Math.Clamp(x, this.minX, this.tx0);
    if (anim) this.tweens.add({ targets: this.track, x: t, duration: 450, ease: 'Cubic.out' }); else this.track.x = t;
  }

  /** Une alvéole hexagonale de récompense, dessinée autour de (x, y). */
  private hexCell(r: Reward, i: number, prem: boolean, x: number, y: number, w: number, h: number, reached: boolean, can: boolean, hexPts: (cx: number, cy: number, ww: number, hh: number) => Phaser.Geom.Point[]) {
    const p = passState(), got = !!p.got[`${i}${prem ? 'p' : 'f'}`], lockP = prem && !p.premium, cos = 'item' in r;
    const c = this.add.container(x, y), g = this.add.graphics(); c.add(g);
    const base = cos ? 0xd4811e : prem ? 0x7a3fd1 : 0x2f7fd8, lite = cos ? 0xffd166 : prem ? 0xb86bff : 0x5db8ff;
    const rim = can ? 0x7dff6a : got ? OUT : reached ? 0xffd166 : OUT;
    const P = (ww: number, hh: number) => hexPts(0, 0, ww, hh);
    g.fillStyle(rim).fillPoints(P(w - 2, h - 2), true);
    g.fillStyle(base).fillPoints(P(w - 10, h - 10), true);
    const q = P(w - 10, h - 10); g.fillStyle(lite, 0.9).fillPoints([q[0], q[1], q[2], new Phaser.Geom.Point(q[5].x, q[5].y)], true);
    g.fillStyle(base).fillPoints(P(w - 22, h - 20), true);
    g.fillStyle(0xffffff, 0.16).fillPoints([P(w - 22, h - 20)[0], P(w - 22, h - 20)[1], new Phaser.Geom.Point(P(w - 22, h - 20)[2].x - 6, P(w - 22, h - 20)[2].y - 6), new Phaser.Geom.Point(P(w - 22, h - 20)[5].x + 6, P(w - 22, h - 20)[5].y - 6)], true);
    if (can) { const gw = glowAt(this, 0, 0, w * 1.5, h * 1.5, 0x7dff6a, 0.8); c.addAt(gw, 0); this.tweens.add({ targets: gw, alpha: 0.25, duration: 520, yoyo: true, repeat: -1 }); }
    const isz = h * 0.4, iy = -h * 0.1;
    if ('gems' in r) c.add(fit(this.add.image(0, iy, 'globule'), isz));
    else if ('boost' in r) c.add(fit(this.add.image(0, iy, 'bb_' + r.boost), isz));
    else if ('frags' in r) c.add(fit(this.add.image(0, iy, 'bzzlood'), isz * 0.95));
    else if (r.kind === 'skin') c.add(fit(this.add.image(0, iy, mosKey('a', 2, r.item)), isz * 1.3));
    else for (const o of preview(this, item(r.item, r.kind), 0, iy, 0.36)) c.add(o);
    const lab = 'boost' in r ? `${r.n}×` : 'gems' in r ? String(r.gems) : 'frags' in r ? `${r.frags}` : rewardLabel(r);
    c.add(hd(this, 0, h * 0.28, lab, cos ? 12 : 15, '#ffffff'));
    if (got) {
      g.fillStyle(0x14112a, 0.55).fillPoints(P(w - 10, h - 10), true);
      const ck = this.add.graphics(), kx = w * 0.26, ky = -h * 0.28; ck.fillStyle(OUT).fillCircle(kx, ky, 12).fillStyle(0x5fd63b).fillCircle(kx, ky, 9)
        .lineStyle(3, 0xffffff).beginPath().moveTo(kx - 4, ky).lineTo(kx - 1, ky + 3).lineTo(kx + 5, ky - 4).strokePath(); c.add(ck);
    } else if (lockP) c.add(fit(this.add.image(w * 0.26, -h * 0.28, 'lock'), 20));
    else if (!reached) c.setAlpha(0.85);
    if (can) {
      const bd = badge(this, 0, 0, '!', 0x5fd63b, 12); bd.g.setPosition(w * 0.28, -h * 0.3); bd.t.setPosition(w * 0.28 + bd.t.x, -h * 0.3 + bd.t.y); c.add([bd.g, bd.t]);
      this.tweens.add({ targets: c, y: y - 5, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (i % 4) * 90 });
      const z = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true }); c.add(z);
      z.on('pointerup', () => { if (this.dragged < 10) this.claimOne(i, prem, c); });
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
      const bd = badge(this, 0, 0, '!', 0x5fd63b, 12); bd.g.setPosition(R0 * 0.75, -R0 * 0.8); bd.t.setPosition(R0 * 0.75 + bd.t.x, -R0 * 0.8 + bd.t.y); c.add([bd.g, bd.t]);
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
  private claimOne(i: number, prem: boolean, c: Phaser.GameObjects.Container) {
    const got = claim(i, prem); if (!got) return;
    sfx.play('coin'); this.burst(c);
    this.tweens.add({ targets: c, scale: 1.4, duration: 140, yoyo: true, onComplete: () => this.build() });
    this.toast('+ ' + ('boost' in got ? `${got.n} bonus` : rewardLabel(got)) + ('item' in got ? ' · équipé' : ''));
  }
  private claimAll() {
    let n = 0;
    for (let i = 0; i < TIERS.length; i++) for (const pr of [false, true]) if (claim(i, pr)) n++;
    if (!n) return;
    sfx.play('power');
    this.cameras.main.flash(180, 255, 230, 150);
    this.toast(`${n} récompense${n > 1 ? 's' : ''} récupérée${n > 1 ? 's' : ''} !`);
    this.build();
  }

  private toast(s: string) {
    const t = hd(this, W / 2, 470, s, 26, '#7dffa8').setDepth(40);
    this.tweens.add({ targets: t, y: 420, alpha: 0, duration: 1400, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
}
