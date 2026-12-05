import Phaser from 'phaser';
import { W, T, C, NUM } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { text, button, SECONDARY, starfield } from '../ui';
import { bevel, gbar, hd, PAL, OUT } from '../ui3';
import { SEASON, TIERS, XP_PER_TIER, passState, passTier, claimable, claim, buyPremium, item, mosKey, rewardLabel, RARITY, type Reward } from '../cosmetics';
import { preview } from '../stylePreview';
import { B } from '../boosters';


/** Bzz Pass : 30 paliers, piste gratuite (gauche) et premium (droite). */
export class PassScene extends Phaser.Scene {
  constructor() { super('Pass'); }
  private from = ''; private page = 0; private body: Phaser.GameObjects.Container | null = null;

  landscapeReady = true;
  private per = 5;

  create(d: { from: string; page?: number }) {
    this.from = d.from;
    centerCam(this);
    const v = view(this);
    this.per = Math.max(4, Math.min(8, Math.floor((v.VW - 36 - 110 + 12) / (148 + 12))));
    this.page = d.page ?? Math.min(Math.ceil(TIERS.length / this.per) - 1, Math.floor(Math.max(0, this.firstTodo()) / this.per));
    starfield(this, 0x8a3fc4);
    this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive();
    this.input.keyboard?.once('keydown-ESC', () => this.close());
    this.render();
  }

  /** Premier palier qui reste à réclamer (sinon le palier en cours). */
  private firstTodo() {
    for (let i = 0; i < TIERS.length; i++) if (claimable(i, false) || claimable(i, true)) return i;
    return Math.min(TIERS.length - 1, passTier());
  }

  private close() { this.scene.stop(); this.scene.resume(this.from); this.scene.get(this.from).events.emit('shopClosed'); }

  /** Paysage : piste horizontale façon Brawl Stars, premium en haut, gratuit en bas. */
  private render() {
    this.body?.destroy(); const c = this.body = this.add.container(0, 0);
    const add = <O extends Phaser.GameObjects.GameObject>(o: O) => { c.add(o); return o; };
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, B = v.y1, PER = this.per;
    const p = passState(), tier = passTier(), maxed = tier >= TIERS.length;
    add(text(this, L, Y0 + 30, 'BZZ PASS', 30, '#ff8a9a').setOrigin(0, 0.5));
    const days = Math.max(0, Math.ceil((SEASON.ends - Date.now()) / 86400000));
    add(text(this, L, Y0 + 60, `${SEASON.name} · fin dans ${days} j`, 13, T.dim, { fontFamily: NUM }).setOrigin(0, 0.5));
    // Progression (au centre du bandeau)
    const into = maxed ? XP_PER_TIER : p.xp - tier * XP_PER_TIER;
    const gb = add(this.add.graphics()); const P = new Painter(gb);
    const bx = L + 200, bw = Math.max(180, R - 300 - bx - 70);
    gb.fillStyle(OUT).fillCircle(bx + 20, Y0 + 38, 23).fillStyle(0xae2138).fillCircle(bx + 20, Y0 + 40, 20).fillStyle(0xff5166).fillCircle(bx + 20, Y0 + 37, 19);
    add(text(this, bx + 20, Y0 + 39, String(tier), 20, T.white, { fontFamily: NUM }));
    gbar(gb, bx + 50, Y0 + 29, bw, 18, into / XP_PER_TIER, 0xff5166);
    add(text(this, bx + 50 + bw / 2, Y0 + 38, maxed ? 'MAX' : `${into} / ${XP_PER_TIER} XP`, 12, T.white, { fontFamily: NUM }));
    add(text(this, bx + 50 + bw / 2, Y0 + 64, 'XP : victoire +20, chaque étoile +10, défaite +6', 11, T.dim, { fontFamily: NUM }));
    if (!p.premium) add(button(this, R - 70 - 120, Y0 + 36, `PREMIUM · ${SEASON.price}`, () => { buyPremium(); sfx.play('power'); this.toast('Pass premium activé !'); this.render(); }, { w: 220, h: 48, size: 16, fill: C.gold }));
    else add(text(this, R - 70 - 120, Y0 + 36, 'PREMIUM ACTIVÉ', 18, T.gold));
    add(button(this, R - 22, Y0 + 34, '×', () => this.close(), { w: 44, h: 40, size: 22, ...SECONDARY }));

    // Piste
    const top = Y0 + 100, bot = B - 70, cw = 148, gap = 12, lab = 100;
    const ch = Math.min(150, (bot - top - 60) / 2), yPrem = top + ch / 2, yMid = top + ch + 30, yFree = yMid + 30 + ch / 2;
    const x0 = L + lab + (R - L - lab - (PER * (cw + gap) - gap)) / 2;
    add(text(this, L + lab / 2 - 6, yPrem, 'PREMIUM', 14, T.gold, { fontFamily: NUM }));
    add(text(this, L + lab / 2 - 6, yFree, 'GRATUIT', 14, T.dim, { fontFamily: NUM }));
    gbar(gb, x0 - 10, yMid - 5, PER * (cw + gap) - gap + 20, 10, 0);
    for (let r = 0; r < PER; r++) {
      const i = this.page * PER + r; if (i >= TIERS.length) break;
      const x = x0 + r * (cw + gap) + cw / 2, reached = i < tier;
      if (reached) gb.fillStyle(0xff5166).fillRect(x - (cw + gap) / 2, yMid - 3, cw + gap, 6);
      if (i === tier && !maxed) gb.fillStyle(0xffe27a).fillCircle(x, yMid, 26);
      gb.fillStyle(OUT).fillCircle(x, yMid, 21).fillStyle(reached ? 0xae2138 : 0x2a2270).fillCircle(x, yMid + 2, 18).fillStyle(reached ? 0xff5166 : 0x5a4fc4).fillCircle(x, yMid - 1, 17);
      add(text(this, x, yMid + 1, String(i + 1), 16, T.white, { fontFamily: NUM }));
      this.cell(add, TIERS[i][1], i, true, x, yPrem, cw, ch, reached, p.premium);
      this.cell(add, TIERS[i][0], i, false, x, yFree, cw, ch, reached, true);
    }
    // Pages
    const pages = Math.ceil(TIERS.length / PER), py = B - 34, pcx = (L + R) / 2;
    add(text(this, pcx, py, `Paliers ${this.page * PER + 1}–${Math.min(TIERS.length, (this.page + 1) * PER)}`, 14, T.dim, { fontFamily: NUM }));
    if (this.page > 0) add(button(this, pcx - 150, py, '‹', () => { this.page--; this.render(); }, { w: 64, h: 42, size: 18, ...SECONDARY }));
    if (this.page < pages - 1) add(button(this, pcx + 150, py, '›', () => { this.page++; this.render(); }, { w: 64, h: 42, size: 18, ...SECONDARY }));
  }

  private cell(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O, r: Reward | null, i: number, prem: boolean, x: number, y: number, w: number, h: number, reached: boolean, unlocked: boolean) {
    const g = add(this.add.graphics()), P = new Painter(g);
    if (!r) { g.fillStyle(0x1a1550, 0.45).fillRoundedRect(x - w / 2, y - h / 2, w, h, 14); return; }
    const can = claimable(i, prem), got = !!passState().got[`${i}${prem ? 'p' : 'f'}`];
    const cos = 'item' in r, R = cos ? RARITY[item(r.item, r.kind).rarity] : null;
    const rim = can ? 0x5fd63b : cos ? 0xff5166 : prem ? 0xffcc33 : 0x7d70ee, face = prem ? 0x5a3ab0 : 0x4a3fb0;
    g.fillStyle(OUT).fillRoundedRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 12, 17);
    g.fillStyle(Phaser.Display.Color.IntegerToColor(rim).darken(30).color).fillRoundedRect(x - w / 2, y - h / 2, w, h + 6, 14);
    g.fillStyle(rim).fillRoundedRect(x - w / 2, y - h / 2, w, h, 14);
    g.fillStyle(face).fillRoundedRect(x - w / 2 + 4, y - h / 2 + 4, w - 8, h - 8, 11);
    g.fillStyle(0xffffff, 0.08).fillRoundedRect(x - w / 2 + 4, y - h / 2 + 4, w - 8, 26, { tl: 11, tr: 11, bl: 0, br: 0 });
    if (!(reached || can)) g.fillStyle(0x14112a, 0.3).fillRoundedRect(x - w / 2, y - h / 2, w, h + 6, 14);
    const iy = y - h * 0.16;
    if ('gems' in r) add(this.add.image(x, iy, 'globule').setScale(1.8));
    else if ('boost' in r) add(this.add.image(x, iy, 'b_' + r.boost).setScale(0.9));
    else if ('frags' in r) add(this.add.image(x, iy, mosKey('a', 2)).setScale(1.4));
    else for (const o of preview(this, item(r.item, r.kind), x, iy, 0.75)) add(o);
    add(text(this, x, y + h / 2 - (cos ? 34 : 24), 'boost' in r ? `${r.n}× ${B[r.boost].name}` : rewardLabel(r), cos || 'boost' in r ? 13 : 17, cos ? T.white : 'boost' in r ? T.ice : 'frags' in r ? '#d6c8ff' : T.gold, { fontFamily: NUM, wordWrap: { width: w - 12 } }));
    if (cos) add(text(this, x, y + h / 2 - 14, ({ skin: 'Moustique', trail: 'Traînée', crack: 'Craquage', win: 'Victoire', chest: 'Coffre' } as const)[r.kind], 11, R!.css, { fontFamily: NUM }));
    if (got) { const k = add(this.add.graphics()); new Painter(k).circle(x + w / 2 - 14, y - h / 2 + 14, 12, 0x7dffa8); add(text(this, x + w / 2 - 14, y - h / 2 + 14, '✓', 16, '#1a1530', { stroke: undefined, strokeThickness: 0 })); }
    else if (!unlocked || !reached) add(this.add.image(x + w / 2 - 16, y - h / 2 + 16, 'lock').setScale(0.45).setAlpha(0.85));
    if (can) {
      const z = add(this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }));
      const hint = add(text(this, x, y - h / 2 + 2, 'RÉCUPÉRER', 14, '#ffffff', { fontFamily: NUM, backgroundColor: '#2e9120', padding: { x: 6, y: 3 }, stroke: '#14112a', strokeThickness: 4 }));
      this.tweens.add({ targets: hint, scale: 1.08, duration: 450, yoyo: true, repeat: -1 });
      z.on('pointerup', () => { const got = claim(i, prem); if (got) { sfx.play('coin'); this.toast('+ ' + ('boost' in got ? `${got.n} bonus` : rewardLabel(got)) + (('item' in got) ? ' · équipé' : '')); this.render(); } });
    }
  }

  private toast(s: string) {
    const t = text(this, W / 2, 470, s, 26, T.green).setDepth(5);
    this.tweens.add({ targets: t, y: 420, alpha: 0, duration: 1300, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
}
