import Phaser from 'phaser';
import { W, T, C, NUM } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { text, panel, button, SECONDARY } from '../ui';
import { SEASON, TIERS, XP_PER_TIER, passState, passTier, claimable, claim, buyPremium, item, mosKey, rewardLabel, RARITY, type Reward } from '../cosmetics';
import { preview } from '../stylePreview';
import { B } from '../boosters';

const PER = 6;

/** Bzz Pass : 30 paliers, piste gratuite (gauche) et premium (droite). */
export class PassScene extends Phaser.Scene {
  constructor() { super('Pass'); }
  private from = ''; private page = 0; private body: Phaser.GameObjects.Container | null = null;

  create(d: { from: string; page?: number }) {
    this.from = d.from;
    this.page = d.page ?? Math.min(Math.floor(TIERS.length / PER) - 1, Math.floor(Math.max(0, this.firstTodo()) / PER));
    centerCam(this);
    const v = view(this);
    const g = this.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, 0.9);
    this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive();
    panel(this, 30, 40, W - 60, 880, 0x2a1220, 0xff5d73);
    this.render();
  }

  /** Premier palier qui reste à réclamer (sinon le palier en cours). */
  private firstTodo() {
    for (let i = 0; i < TIERS.length; i++) if (claimable(i, false) || claimable(i, true)) return i;
    return Math.min(TIERS.length - 1, passTier());
  }

  private close() { this.scene.stop(); this.scene.resume(this.from); this.scene.get(this.from).events.emit('shopClosed'); }

  private render() {
    this.body?.destroy(); const c = this.body = this.add.container(0, 0);
    const add = <O extends Phaser.GameObjects.GameObject>(o: O) => { c.add(o); return o; };
    const p = passState(), tier = passTier(), maxed = tier >= TIERS.length;
    add(text(this, W / 2, 84, 'BZZ PASS', 34, '#ff8a9a'));
    const days = Math.max(0, Math.ceil((SEASON.ends - Date.now()) / 86400000));
    add(text(this, W / 2, 122, `${SEASON.name} · fin dans ${days} j`, 16, T.dim, { fontFamily: NUM }));
    // Progression
    const into = maxed ? XP_PER_TIER : p.xp - tier * XP_PER_TIER;
    const gb = add(this.add.graphics()); const P = new Painter(gb);
    P.rrect(70, 148, W - 140, 50, 12, C.ink); P.rrect(150, 166, W - 240, 14, 7, 0x3a2a40); P.rrect(150, 166, (W - 240) * into / XP_PER_TIER, 14, 7, 0xff5d73);
    add(text(this, 108, 173, String(tier), 28, T.gold, { fontFamily: NUM }));
    add(text(this, W - 140, 158, maxed ? 'MAX' : `${into} / ${XP_PER_TIER} XP`, 13, T.white, { fontFamily: NUM }).setOrigin(1, 0.5));
    add(text(this, W / 2, 214, 'XP : victoire +20, chaque étoile +10, défaite +6', 13, T.dim, { fontFamily: NUM }));
    // Premium
    if (!p.premium) add(button(this, W / 2, 262, `PASS PREMIUM · ${SEASON.price}`, () => { buyPremium(); sfx.play('power'); this.toast('Pass premium activé !'); this.render(); }, { w: 400, h: 54, size: 20, fill: 0xffd166, shadow: 0xb08a2a }));
    else add(text(this, W / 2, 262, 'PREMIUM ACTIVÉ', 20, T.gold));
    // En-têtes
    add(text(this, 155, 304, 'GRATUIT', 14, T.dim, { fontFamily: NUM }));
    add(text(this, W - 155, 304, 'PREMIUM', 14, T.gold, { fontFamily: NUM }));
    const y0 = 360, rh = 84;
    for (let r = 0; r < PER; r++) {
      const i = this.page * PER + r; if (i >= TIERS.length) break;
      const y = y0 + r * rh, reached = i < tier;
      // pastille du palier
      const g2 = add(this.add.graphics()); const Q = new Painter(g2);
      Q.circle(W / 2, y, 24, C.ink); Q.circle(W / 2, y, 20, reached ? 0xff5d73 : 0x4a3a50);
      if (i === tier && !maxed) Q.ring(W / 2, y, 27, 3, 0xffd166);
      add(text(this, W / 2, y + 1, String(i + 1), 18, reached ? T.white : '#9a8aa0', { fontFamily: NUM }));
      this.cell(add, TIERS[i][0], i, false, 155, y, reached, true);
      this.cell(add, TIERS[i][1], i, true, W - 155, y, reached, p.premium);
    }
    // Pages
    const pages = Math.ceil(TIERS.length / PER);
    add(text(this, W / 2, 864, `Paliers ${this.page * PER + 1}–${Math.min(TIERS.length, (this.page + 1) * PER)}`, 15, T.dim, { fontFamily: NUM }));
    if (this.page > 0) add(button(this, 100, 864, '◀', () => { this.page--; this.render(); }, { w: 64, h: 46, size: 20, ...SECONDARY }));
    if (this.page < pages - 1) add(button(this, W - 100, 864, '▶', () => { this.page++; this.render(); }, { w: 64, h: 46, size: 20, ...SECONDARY }));
    add(button(this, W - 66, 76, '×', () => this.close(), { w: 44, h: 40, size: 22, ...SECONDARY }));
  }

  private cell(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O, r: Reward | null, i: number, prem: boolean, x: number, y: number, reached: boolean, unlocked: boolean) {
    const w = 190, h = 70, g = add(this.add.graphics()), P = new Painter(g);
    if (!r) { P.rrect(x - w / 2, y - h / 2, w, h, 12, 0x1a1530, 0.4); return; }
    const can = claimable(i, prem), got = !!passState().got[`${i}${prem ? 'p' : 'f'}`];
    const cos = 'item' in r, R = cos ? RARITY[item(r.item, r.kind).rarity] : null;
    P.rrect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 14, can ? 0x7dffa8 : cos ? 0xff5d73 : C.ink);
    P.rrect(x - w / 2, y - h / 2, w, h, 12, prem ? 0x3a2a1a : C.panel2, reached || can ? 1 : 0.7);
    const ix = x - w / 2 + 38;
    if ('gems' in r) add(this.add.image(ix, y, 'globule').setScale(1.4));
    else if ('boost' in r) add(this.add.image(ix, y, 'b_' + r.boost).setScale(0.7));
    else if ('frags' in r) { add(this.add.image(ix, y, mosKey('a', 2)).setScale(1.1)); }
    else for (const o of preview(this, item(r.item, r.kind), ix, y, 0.62)) add(o);
    add(text(this, ix + 30, y - (cos ? 10 : 0), 'boost' in r ? `${r.n}× ${B[r.boost].name}` : rewardLabel(r), cos || 'boost' in r ? 15 : 18, cos ? T.white : 'boost' in r ? T.ice : 'frags' in r ? '#d6c8ff' : T.gold, { fontFamily: NUM, wordWrap: { width: 112 }, align: 'left' }).setOrigin(0, 0.5));
    if (cos) add(text(this, ix + 30, y + 16, ({ skin: 'Moustique', trail: 'Traînée', crack: 'Craquage', win: 'Victoire', chest: 'Coffre' } as const)[r.kind], 13, R!.css, { fontFamily: NUM }).setOrigin(0, 0.5));
    if (got) { const k = add(this.add.graphics()); new Painter(k).circle(x + w / 2 - 14, y - h / 2 + 14, 12, 0x7dffa8); add(text(this, x + w / 2 - 14, y - h / 2 + 14, '✓', 16, '#1a1530', { stroke: undefined, strokeThickness: 0 })); }
    else if (!unlocked || !reached) add(this.add.image(x + w / 2 - 16, y - h / 2 + 16, 'lock').setScale(0.45).setAlpha(0.85));
    if (can) {
      const z = add(this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }));
      const hint = add(text(this, x + w / 2 - 8, y + h / 2 - 2, 'RÉCUPÉRER', 12, '#1a1530', { fontFamily: NUM, backgroundColor: '#7dffa8', padding: { x: 5, y: 2 }, stroke: undefined, strokeThickness: 0 }).setOrigin(1, 0.5));
      this.tweens.add({ targets: hint, scale: 1.08, duration: 450, yoyo: true, repeat: -1 });
      z.on('pointerup', () => { const got = claim(i, prem); if (got) { sfx.play('coin'); this.toast('+ ' + ('boost' in got ? `${got.n} bonus` : rewardLabel(got)) + (('item' in got) ? ' · équipé' : '')); this.render(); } });
    }
  }

  private toast(s: string) {
    const t = text(this, W / 2, 470, s, 26, T.green).setDepth(5);
    this.tweens.add({ targets: t, y: 420, alpha: 0, duration: 1300, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
}
