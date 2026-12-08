import Phaser from 'phaser';
import { perkInfo } from '../powers';
import { W, T, C, NUM, FONT } from '../config';
import { CosFx } from '../game/cosfx';
import { TxtPool } from '../game/pools';
import { celebrate } from '../celebrate';
import { drawChest } from '../chestArt';
import { centerCam, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { bz, text, panel, button, bar, SECONDARY, starfield } from '../ui';
import { tx, cap, glass, tag, clockIcon, GOLD_DARK } from '../ui2';
import { hd, bevel, board, gbtn, ribbon, PAL, OUT, RARP, type Pal, softTex, glowAt, card3, gbtnIco, chip, closeBtn3, closeIn, well, gbar, badge, fit, backdrop } from '../ui3';
import { fragOffers, offerBought, buyFragOffer, champName, nextCost, level, frags, isChampion, stat, statFrac, STAT_NAME, STAT_COL, type StatId, type FragOffer } from '../champions';
import { ODDS, ODDS_BOSS } from '../loot';
import { TIER_ORDER, TIERS_INFO } from '../chestArt';
import { lives, nextIn, fmt, addLife, watchAd, MAX_LIVES, REFILL_PRICE } from '../lives';
import { liveAntennae } from '../antenna';
import { mosquitoHover } from '../hover';
import { mosKey, HD_CHAMPS, SEASON, passState, starsHave, NEED, ITEMS, RARITY, locked, checkQuests, owned, equipped, equip, buy, item, dailyOffers, buyOffer, msToMidnight, type Item, type Kind, type Offer } from '../cosmetics';
import { preview } from '../stylePreview';
import { BOOSTERS, PACKS, WHEEL, CONTINUE_PRICE, purchase, buyBooster, bundlePrice, isUnlocked, count, spend, give, today, wheelReady, pickWheel, doneCount, BCOL, type BId, type Pack } from '../boosters';

/* ======================================================================
 * Fenêtres posées par-dessus une autre scène (qui est mise en pause) :
 * boutique, seconde chance, roue du jour. Petit utilitaire « porte-monnaie ».
 * ==================================================================== */

/** Pastille Bzz cliquable (ouvre la boutique). Renvoie une fonction de mise à jour. */
/** Coin haut-droit des écrans : compteur (optionnel) + portefeuille, sur la ligne du bouton retour. */
export function topRight(scene: Phaser.Scene, v: { x1: number; y0: number }, count?: string) {
  const wx = v.x1 - 24 - 72, y = v.y0 + 34;
  wallet(scene, wx, y);
  if (!count) return;
  const g = scene.add.graphics(), t = hd(scene, 0, y - 1, count, 14), w = t.width + 22, x1 = wx - 84;
  bevel(g, x1 - w, y - 13, w, 26, 9, PAL.purple, 4); t.setX(x1 - w / 2); scene.children.bringToTop(t);
}
export function wallet(scene: Phaser.Scene, x: number, y: number) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics(); const p = new Painter(g);
  const t = text(scene, 6, 0, '', 21, T.white, { fontFamily: NUM }).setOrigin(0, 0.5);
  const draw = () => {
    t.setText(bz(save.gems)); const w = t.width + 76;
    g.clear(); g.fillStyle(0x14112a).fillRoundedRect(-w / 2 - 3, -20, w + 6, 42, 20).fillStyle(0x2a2270).fillRoundedRect(-w / 2, -17, w, 34, 17).fillStyle(0x3d3399).fillRoundedRect(-w / 2, -17, w, 30, 15);
    ic.x = -w / 2 + 20; t.x = ic.x + 18; plus.x = w / 2 - 17; pg.clear(); pg.fillStyle(0x14112a).fillCircle(plus.x, 0, 13).fillStyle(0x2e9120).fillCircle(plus.x, 1.5, 11).fillStyle(0x5fd63b).fillCircle(plus.x, -0.5, 10.5);
  };
  const ic = scene.add.image(0, 0, 'globule');
  const pg = scene.add.graphics();
  const plus = text(scene, 0, -2, '+', 20, '#ffffff', { fontFamily: NUM, stroke: '#14112a', strokeThickness: 4 });
  c.add([g, ic, t, pg, plus]); draw();
  c.setSize(150, 42).setInteractive({ useHandCursor: true });
  c.on('pointerup', () => { sfx.unlock(); sfx.play('click'); openShop(scene, 'gems'); });
  scene.events.on('shopClosed', draw);
  return draw;
}

/** Compteur de vies (cœur + nombre + minuteur), cliquable : ouvre la fenêtre des vies. */
export function hearts(scene: Phaser.Scene, x: number, y: number) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics(); const p = new Painter(g);
  const ic = scene.add.image(0, 0, 'heart');
  const n = text(scene, 0, 1, '', 18, T.white, { fontFamily: NUM });
  const t = text(scene, 0, 0, '', 18, T.white, { fontFamily: NUM }).setOrigin(0, 0.5);
  const w = 138;
  g.clear(); g.fillStyle(0x14112a).fillRoundedRect(-w / 2 - 3, -20, w + 6, 42, 20).fillStyle(0x2a2270).fillRoundedRect(-w / 2, -17, w, 34, 17).fillStyle(0x3d3399).fillRoundedRect(-w / 2, -17, w, 30, 15);
  ic.x = -w / 2 + 20; n.x = ic.x; t.x = ic.x + 24;
  c.add([g, ic, n, t]);
  const draw = () => { const k = lives(), ms = nextIn(); n.setText(String(k)); t.setText(k >= MAX_LIVES ? 'PLEIN' : fmt(ms)); t.setColor(k >= MAX_LIVES ? T.green : T.white); };
  draw(); scene.time.addEvent({ delay: 1000, loop: true, callback: draw });
  c.setSize(w, 42).setInteractive({ useHandCursor: true });
  c.on('pointerup', () => { sfx.unlock(); sfx.play('click'); openLives(scene); });
  scene.events.on('shopClosed', draw);
  return draw;
}

/** Ouvre la fenêtre des vies par-dessus la scène courante. */
export function openLives(scene: Phaser.Scene, onReady?: () => void) {
  scene.scene.launch('Lives', { from: scene.scene.key, onReady });
  scene.scene.pause();
}

/** Ouvre la boutique par-dessus la scène courante (mise en pause). */
export type ShopTab = 'gems' | 'boosters' | 'style' | 'offers' | 'champs';
export function openShop(scene: Phaser.Scene, tab: ShopTab = 'gems', need = 0) {
  scene.scene.launch('Shop', { from: scene.scene.key, tab, need });
  scene.scene.pause();
}

function veil(scene: Phaser.Scene, a = 0.86) {
  const v = view(scene);
  if (a >= 0.9) backdrop(scene, v, 0x5b3fd1);
  else { const g = scene.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, a); }
  scene.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive(); // bloque les clics dessous
  return v;
}

type Add = <O extends Phaser.GameObjects.GameObject>(o: O) => O;
const KIND_LABEL = { skin: 'Moustique', trail: 'Traînée', crack: 'Craquage', win: 'Victoire', chest: 'Coffre' } as const;
const rp = (r: keyof typeof RARP) => RARP[r];
const mix = (a: number, b: number, t: number) => { const c = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return c(16) | c(8) | c(0); };

export class ShopScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Shop'); }
  private tabsC?: Phaser.GameObjects.Container; private drawTabs = () => {}; private from = ''; private tab: ShopTab = 'gems'; private need = 0;
  private kind: Kind = 'skin'; private sel: Item | null = null; private page = -1;
  private body: Phaser.GameObjects.Container | null = null;
  private bal!: Phaser.GameObjects.Text; private balIc!: Phaser.GameObjects.Image; private balG!: Phaser.GameObjects.Graphics;
  /** Zone du contenu (sous les onglets), en coordonnées de monde. */
  private A = { x: 0, y: 0, w: 0, h: 0 };

  create(d: { from: string; tab: ShopTab; need: number; kind?: Kind }) {
    if (d.kind) this.kind = d.kind; this.page = -1;
    this.events.off('shopClosed');
    this.from = d.from; this.tab = d.tab === 'champs' ? 'offers' : d.tab; this.need = d.need || 0;
    centerCam(this); const v = veil(this, 0.94); softTex(this);
    const L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0;
    this.A = { x: L, y: Y0 + 78, w: R - L, h: v.y1 - 16 - (Y0 + 78) };
    text(this, L, Y0 + 32, 'BOUTIQUE', 28, T.gold).setOrigin(0, 0.5);
    this.balG = this.add.graphics();
    this.balIc = fit(this.add.image(0, Y0 + 32, 'globule'), 26);
    this.bal = hd(this, 0, Y0 + 31, '', 19).setOrigin(1, 0.5);
    closeBtn3(this, R - 23, Y0 + 32, () => this.close());
    this.balR = R - 60; this.balY = Y0 + 32;
    const tabs: [ShopTab, string][] = [['gems', 'BZZ'], ['offers', 'OFFRES'], ['style', 'STYLE'], ['boosters', 'BONUS']];
    const tw = [70, 92, 122, 82, 84], tx0 = L + 176;
    this.drawTabs = () => {
      this.tabsC?.destroy(); this.tabsC = this.add.container(0, 0);
      let x = tx0;
      tabs.forEach(([k, label], i) => {
        const on = this.tab === k;
        const b = gbtn(this, x + tw[i] / 2, Y0 + 32 - (on ? 3 : 0), tw[i], on ? 42 : 38, label, on ? PAL.yellow : PAL.blue, () => { this.tab = k; this.sel = null; this.page = -1; this.render(); }, 15);
        if (!on) b.c.setAlpha(0.92);
        this.tabsC!.add(b.c); x += tw[i] + 6;
      });
    };
    this.input.keyboard?.once('keydown-ESC', () => this.close());
    this.events.on('shopClosed', () => this.render());
    this.fan = null; this.fanDrag = null; this.fanDeal = true; this.fanInput();
    this.render();
  }
  private balR = 0; private balY = 0;

  private close() {
    this.scene.stop();
    const f = this.scene.get(this.from); this.scene.resume(this.from); f.events.emit('shopClosed');
  }

  /** Solde : pilule en relief (rose si un achat attend des Bzz). */
  private drawBal() {
    const short = this.need > save.gems;
    this.bal.setText(short ? `${bz(save.gems)} · il manque ${bz(this.need - save.gems)}` : bz(save.gems)).setColor(short ? '#ff9fab' : '#ffffff');
    const w = this.bal.width + 52, x = this.balR - w, y = this.balY, g = this.balG.clear();
    g.fillStyle(OUT).fillRoundedRect(x - 3, y - 19, w + 6, 40, 20).fillStyle(0x2a2270).fillRoundedRect(x, y - 16, w, 34, 17).fillStyle(0x3d3399).fillRoundedRect(x, y - 16, w, 30, 15);
    this.bal.x = this.balR - 12; this.balIc.x = x + 18;
  }

  private render() {
    if (this.detail && !this.detail.active) this.detail = null;
    this.drawTabs(); this.drawBal(); this.body?.destroy(); const c = this.body = this.add.container(0, 0);
    const add: Add = o => { c.add(o); return o; };
    if (this.tab === 'style') return this.renderStyle(add);
    if (this.tab === 'offers') return this.renderOffers(add);
    if (this.tab === 'champs') return this.renderChamps(add);
    if (this.tab === 'gems') return this.renderGems(add);
    return this.renderBoosters(add);
  }

  /** Petite entrée en cascade des cartes. */
  private pop(objs: Phaser.GameObjects.GameObject[], i: number) {
    for (const o of objs as (Phaser.GameObjects.GameObject & { y: number; alpha: number })[]) {
      if (typeof o.y !== 'number') continue;
      const y0 = o.y; o.y = y0 + 24; o.alpha = 0;
      this.tweens.add({ targets: o, y: y0, alpha: 1, duration: 300, delay: i * 45, ease: 'Back.out' });
    }
  }

  /** Onglet BZZ : Bzz Pass puis les packs, en cartes verticales. */
  private renderGems(add: Add) {
    const A = this.A, packs = PACKS.filter(pk => !(pk.once && save.bought[pk.id]));
    const n = packs.length + (passState().premium ? 0 : 1), gap = 12, cw = Math.min(170, (A.w - gap * (n - 1)) / n), ch = A.h - 30, f = Math.max(1, (ch - 70) / 260);
    let x = A.x + (A.w - (n * (cw + gap) - gap)) / 2, k = 0; const y = A.y + 14;
    const card = (p: Pal, draw: (cx: number) => void) => {
      const first = this.body!.length, g = add(this.add.graphics()); card3(g, x, y, cw, ch, p);
      draw(x + cw / 2); this.pop(this.body!.list.slice(first), k++); x += cw + gap;
    };
    if (!passState().premium) card(PAL.red, cx => {
      add(glowAt(this, cx, y + 106 * f, cw * 1.3, 150, 0xffcc33, 0.55));
      const cr = add(fit(this.add.image(cx, y + 106 * f, 'crown'), Math.min(96, cw - 40)));
      this.tweens.add({ targets: cr, y: y + 98 * f, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      add(ribbon(this, cx, y + 4, cw - 18, 28, PAL.red, 'BZZ PASS', 15).g); add(this.children.list[this.children.list.length - 1]);
      add(hd(this, cx, y + 176 * f, SEASON.name.replace('Saison 1 · ', 'Saison '), 17));
      add(text(this, cx, y + 204 * f, '30 récompenses\nskins, Bzzlood, Bzz', 12, '#e4def9'));
      add(gbtn(this, cx, y + ch - 36, cw - 22, 48, SEASON.price, PAL.yellow, () => this.openPass(), 20).c);
    });
    for (const pk of packs) {
      const big = pk.id === 'starter', p = big ? PAL.green : pk.tag ? PAL.purple : PAL.blue;
      card(p, cx => {
        if (pk.tag || big) { const r = ribbon(this, cx, y + 4, cw - 18, 26, big ? PAL.green : PAL.red, big ? 'UNE SEULE FOIS' : pk.tag!, 13); add(r.g); add(r.t); }
        add(hd(this, cx, y + 44 * f, pk.name, 15, '#ffffff', { wordWrap: { width: cw - 24 }, align: 'center' }));
        const sc = pk.gems >= 20000 ? 74 : pk.gems >= 10000 ? 66 : pk.gems >= 5000 ? 58 : 50;
        add(glowAt(this, cx, y + 112 * f, cw * 1.2, 130, 0xffcc33, 0.4));
        if (pk.gems >= 10000) { add(fit(this.add.image(cx - 30, y + 128 * f, 'globule'), sc * 0.6)); add(fit(this.add.image(cx + 30, y + 128 * f, 'globule'), sc * 0.6)); }
        const gl = add(fit(this.add.image(cx, y + 112 * f, 'globule'), sc));
        this.tweens.add({ targets: gl, scale: gl.scale * 1.06, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        add(hd(this, cx, y + 170 * f, bz(pk.gems), 26, '#ffe27a'));
        if (pk.bonus) { const c = chip(this, cx, y + 200 * f, `+${bz(pk.bonus)} offerts`, PAL.green, 12); add(c.g); add(c.t); }
        if (pk.items) {
          const ids = Object.keys(pk.items) as BId[], per = Math.min(6, ids.length), sp = Math.min(24, (cw - 26) / per);
          ids.forEach((id, i) => add(fit(this.add.image(cx - (per - 1) * sp / 2 + i * sp, y + 232 * f, 'b_' + id), 24)));
          add(text(this, cx, y + 254 * f, `×${Object.values(pk.items)[0]} de chaque bonus`, 11, '#d9d3ff'));
        }
        if (big) add(this.add.zone(x, y, cw, ch - 70).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => { sfx.play('click'); this.openPack(pk); });
        add(gbtn(this, cx, y + ch - 36, cw - 22, 48, pk.price, PAL.green, async () => {
          if (await purchase(pk)) { sfx.play('coin'); this.toast(`+${bz(pk.gems + (pk.bonus || 0))} Bzz !`); this.render(); }
        }, 20).c);
      });
    }
    add(text(this, A.x + A.w / 2, A.y + A.h - 4, 'Démo : les achats sont simulés, rien n’est débité.', 11, '#c9c3ee'));
  }

  /** Onglet BONUS : une carte par bonus, à sa couleur, avec sa pastille animée (chaque bonus a son propre petit numéro). */
  private renderBoosters(add: Add) {
    const A = this.A, cols = 3, gap = 14, cw = (A.w - gap * (cols - 1)) / cols, ch = (A.h - 34 - gap) / 2;
    const unl = BOOSTERS.filter(b => isUnlocked(b.id)).length;
    add(hd(this, A.x + A.w / 2, A.y + 8, unl < BOOSTERS.length ? `${unl} / ${BOOSTERS.length} bonus débloqués · les missions débloquent les suivants` : 'Tous les bonus sont débloqués · fais le plein !', 14, '#e4def9'));
    BOOSTERS.forEach((b, i) => {
      const first = this.body!.length, col = BCOL[b.id], p: Pal = [col[0], col[1], col[2]];
      const x = A.x + (i % cols) * (cw + gap), y = A.y + 30 + Math.floor(i / cols) * (ch + gap), ok = isUnlocked(b.id);
      const g = add(this.add.graphics()); card3(g, x, y, cw, ch, p, { face: mix(col[1], 0x231c5c, ok ? 0.45 : 0.7) });
      // Pastille : rayons + halo + numéro propre au bonus
      const ws = Math.min(ch - 26, 132), tx0 = x + 12 + ws / 2, ty0 = y + ch / 2 + 2;
      const rays = add(this.add.image(tx0, ty0, 'ch_rays').setTint(col[2]).setDisplaySize(ws * 1.5, ws * 1.5).setAlpha(ok ? 0.55 : 0.25).setBlendMode(Phaser.BlendModes.ADD));
      this.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
      add(glowAt(this, tx0, ty0, ws * 1.5, ws * 1.5, col[0], ok ? 0.7 : 0.35));
      const ic = add(this.add.image(tx0, ty0, 'bb_' + b.id)); ic.setScale(ws * 0.86 / 128);
      this.tokenFx(ic, b.id, add);
      if (ok) { const bd = badge(this, tx0 + ws * 0.36, ty0 - ws * 0.36, '×' + count(b.id), col[1], 15); add(bd.g); add(bd.t); }
      else {
        const lg = add(this.add.graphics()); lg.fillStyle(OUT).fillCircle(0, 0, 19).fillStyle(0x3a3478).fillCircle(0, 0, 16).setPosition(tx0 + ws * 0.34, ty0 + ws * 0.32);
        add(fit(this.add.image(tx0 + ws * 0.34, ty0 + ws * 0.32, 'lock'), 24));
      }
      // Texte : nom, quand ça sert, effet
      const tx = x + 24 + ws, tw = x + cw - 14 - tx;
      add(hd(this, tx, y + 26, b.name, 20, '#ffffff', { wordWrap: { width: tw } }).setOrigin(0, 0.5));
      const k = chip(this, 0, 0, b.kind === 'live' ? 'EN PLEINE PARTIE' : 'AVANT LA MISSION', b.kind === 'live' ? PAL.red : PAL.blue, 10);
      k.g.setPosition(tx + k.w / 2, y + 52); k.t.setPosition(tx + k.w / 2, y + 51); add(k.g); add(k.t);
      add(hd(this, tx, y + 68, b.short, 15, '#' + col[2].toString(16).padStart(6, '0'), { wordWrap: { width: tw } }).setOrigin(0, 0));
      if (ok) {
        const bw = (tw - 8) / 2, by = y + ch - 28;
        add(gbtnIco(this, tx + bw / 2, by, bw, 40, `×1 · ${bz(bundlePrice(b.id, 1))}`, PAL.blue, () => this.buyB(b.id, b.name, 1, ic), 13).c);
        const b3 = gbtnIco(this, tx + bw * 1.5 + 8, by, bw, 40, `×3 · ${bz(bundlePrice(b.id, 3))}`, PAL.yellow, () => this.buyB(b.id, b.name, 3, ic), 13); add(b3.c);
        const st = chip(this, 0, 0, '−17 %', PAL.red, 11); st.g.setPosition(tx + bw * 2 + 2, by - 22); st.t.setPosition(tx + bw * 2 + 2, by - 23); add(st.g); add(st.t);
        this.tweens.add({ targets: [st.g, st.t], angle: { from: -8, to: 8 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else {
        const done = Math.min(doneCount(), b.need), by = y + ch - 34;
        add(hd(this, tx, by - 18, `Débloqué à ${b.need} missions`, 14, '#ffe27a').setOrigin(0, 0.5));
        const pg = add(this.add.graphics()); gbar(pg, tx, by, tw, 22, done / b.need, col[0]);
        add(hd(this, tx + tw / 2, by + 11, `${done} / ${b.need}`, 13));
      }
      this.pop(this.body!.list.slice(first), i);
    });
  }
  /** Numéro de chaque pastille : la lune berce, le cœur bat, l'éclair claque, l'ampoule grésille, les ailes filent, la goutte tremble. */
  private tokenFx(ic: Phaser.GameObjects.Image, id: BId, add: Add) {
    const s0 = ic.scale, x0 = ic.x, y0 = ic.y, R = ic.displayWidth / 2, col = BCOL[id];
    const ev = (delay: number, cb: () => void) => this.time.addEvent({ delay, loop: true, callback: () => { if (ic.active) cb(); } });
    if (id === 'berceuse') {
      this.tweens.add({ targets: ic, angle: { from: -12, to: 12 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      ev(900, () => { const z = add(hd(this, x0 + R * 0.5, y0 - R * 0.4, 'z', 14 + Math.random() * 8, '#c9b8ff')); this.tweens.add({ targets: z, x: z.x + 18 + Math.random() * 14, y: z.y - 46, alpha: 0, angle: 20, duration: 1600, onComplete: () => z.destroy() }); });
    } else if (id === 'vie') {
      ev(1100, () => this.tweens.add({ targets: ic, scale: s0 * 1.13, duration: 110, yoyo: true, repeat: 1, ease: 'Quad.out' }));
      ev(1700, () => { const h = add(fit(this.add.image(x0 + (Math.random() - 0.5) * R, y0 - R * 0.6, 'heart'), 16)); this.tweens.add({ targets: h, y: h.y - 40, alpha: 0, duration: 1200, onComplete: () => h.destroy() }); });
    } else if (id === 'trompe') {
      const fl = add(this.add.image(x0, y0, 'bb_' + id).setScale(s0).setTintFill(0xffffff).setVisible(false).setBlendMode(Phaser.BlendModes.ADD));
      ev(1500, () => {
        fl.setVisible(true); this.tweens.add({ targets: fl, alpha: { from: 0.55, to: 0 }, duration: 260, onComplete: () => fl.setVisible(false) });
        this.tweens.add({ targets: ic, x: { from: x0 - 4, to: x0 }, angle: { from: -6, to: 0 }, duration: 260, ease: 'Bounce.out' });
      });
    } else if (id === 'panne') {
      ev(140, () => { const r = Math.random(); ic.setAlpha(r < 0.12 ? 0.45 : 1); ic.setTint(r < 0.2 ? 0x8890c0 : 0xffffff); });
    } else if (id === 'turbo') {
      this.tweens.add({ targets: ic, x: x0 + 4, duration: 90, yoyo: true, repeat: -1 });
      ev(180, () => {
        const yy = y0 + (Math.random() - 0.5) * R * 1.3, l = add(this.add.rectangle(x0 - R * 0.6, yy, 16 + Math.random() * 14, 3, col[2]).setOrigin(1, 0.5));
        this.tweens.add({ targets: l, x: l.x - 34, alpha: 0, duration: 380, onComplete: () => l.destroy() });
      });
    } else {
      this.tweens.add({ targets: ic, scaleX: s0 * 1.07, scaleY: s0 * 0.94, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      ev(1300, () => { const d = add(fit(this.add.image(x0 + (Math.random() - 0.5) * R * 0.6, y0 + R * 0.7, 'drop'), 12)); this.tweens.add({ targets: d, y: d.y + 24, alpha: 0, duration: 700, ease: 'Quad.in', onComplete: () => d.destroy() }); });
    }
  }
  private buyB(id: BId, name: string, n: number, ic?: Phaser.GameObjects.Image) {
    const price = bundlePrice(id, n);
    if (buyBooster(id, n)) {
      sfx.play('coin'); this.toast(`+${n} ${name} !`);
      if (ic) for (let k = 0; k < 8 + n * 3; k++) { const a = Math.random() * 6.28, sp = this.add.image(ic.x, ic.y, 'bb_' + id).setScale(0.14).setDepth(60); this.tweens.add({ targets: sp, x: ic.x + Math.cos(a) * (60 + Math.random() * 50), y: ic.y + Math.sin(a) * (60 + Math.random() * 50), scale: 0.04, alpha: 0, duration: 600, ease: 'Quad.out', onComplete: () => sp.destroy() }); }
      this.time.delayedCall(260, () => this.render());
    }
    else { this.need = price; this.tab = 'gems'; this.render(); }
  }

  /** Onglet CHAMPIONS : Bzzlood du jour (3 offres) + chances des coffres. */
  private renderChamps(add: Add) {
    const A = this.A, offers = fragOffers(), oddsW = Math.min(300, A.w * 0.32), gap = 16;
    const ow = A.w - oddsW - gap, ch = A.h - 34, y = A.y + 30;
    const left = () => { const ms = msToMidnight(); return `Bzzlood du jour · nouvelles offres dans ${Math.floor(ms / 3600000)} h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`; };
    add(hd(this, A.x + ow / 2, A.y + 6, left(), 13, '#e4def9'));
    if (!offers.length) add(hd(this, A.x + ow / 2, A.y + A.h / 2, 'Débloque un champion pour recevoir des offres', 16, '#e4def9'));
    // Une carte par champion ; s'il a plusieurs offres, elles s'empilent dans sa carte.
    const groups: FragOffer[][] = [];
    for (const o of offers) { const g0 = groups.find(g => g[0].id === o.id); if (g0) g0.push(o); else groups.push([o]); }
    const wt = groups.map(g => g.length > 1 ? 2.2 : 1), tw = wt.reduce((a, b) => a + b, 0), unit = (ow - gap * (groups.length - 1)) / tw;
    const buyO = (o: FragOffer) => {
      if (buyFragOffer(o)) { sfx.play('coin'); this.toast(`+${o.n} Bzzlood ${champName(o.id)}`); this.render(); }
      else { this.need = o.price; this.tab = 'gems'; this.render(); }
    };
    let x = A.x;
    groups.forEach((grp, i) => {
      const first = this.body!.length, cw = unit * wt[i], id = grp[0].id, multi = grp.length > 1;
      const rar = rp(item(id, 'skin')?.rarity ?? 'base'), mine = id === equipped('skin');
      const g = add(this.add.graphics()); card3(g, x, y, cw, ch, mine ? PAL.purple : PAL.blue);
      if (mine) { const r = ribbon(this, x + (multi ? cw * 0.22 : cw / 2), y + 2, Math.min(cw - 16, 170), 26, PAL.purple, 'TON CHAMPION', 12); add(r.g); add(r.t); }
      // Colonne champion : scène teintée, le champion virevolte, badge de niveau, grosse jauge de Bzzlood
      const sw = multi ? Math.min(cw * 0.44, 260) : cw, scx = x + sw / 2, f = Math.max(1, (ch - 60) / 270), sy = y + 30 + 86 * f;
      const wg = add(this.add.graphics()), wy = y + 34, wh = sy + 64 - wy;
      well(wg, x + 14, wy, sw - 22, wh, 16, mix(rar[1], 0x14112a, 0.45));
      const rays = add(this.add.image(scx, sy - 10, 'ch_rays').setTint(rar[2]).setDisplaySize(sw * 1.05, sw * 1.05).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD));
      this.tweens.add({ targets: rays, angle: 360, duration: 20000, repeat: -1 });
      const rmk = this.make.graphics({}, false); rmk.fillStyle(0xffffff).fillRoundedRect(x + 14, wy, sw - 22, wh, 16); rays.setMask(rmk.createGeometryMask());
      add(glowAt(this, scx, sy - 10, sw * 1.1, wh * 1.1, rar[0], 0.6));
      const sh = add(this.add.ellipse(scx, sy + 46, 90, 16, 0x000000, 0.3));
      const hdS = HD_CHAMPS[id] && this.textures.exists(HD_CHAMPS[id].tex); const im = add(fit(this.add.image(scx, sy - 10, hdS ? HD_CHAMPS[id].tex : mosKey('a', 2, id)), Math.min(118 * Math.min(f, 1.4), sw - 70))); if (!hdS) liveAntennae(this, im);
      if (!hdS) { let fr = 0; this.time.addEvent({ delay: 70, loop: true, callback: () => { if (im.active) im.setTexture(mosKey(++fr % 2 ? 'b' : 'a', 2, id)); } }); }
      // Vol en huit dans la scène
      { const pr = { t: 0 }, ax = (sw - 22) / 2 - 64, ay = wh * 0.16;
        this.tweens.add({ targets: pr, t: Math.PI * 2, duration: 4200, repeat: -1, onUpdate: () => {
          if (!im.active) return; const px = scx + Math.sin(pr.t) * ax, py = sy - 10 + Math.sin(pr.t * 2) * ay;
          im.setFlipX(Math.cos(pr.t) < 0).setAngle(Math.cos(pr.t) * 8 * (Math.cos(pr.t) < 0 ? -1 : 1)); im.setPosition(px, py); sh.setX(px).setScale(1 - (py - sy + 10) / -120 * 0.2);
        } }); }
      // Badge de niveau
      { const bx0 = x + 40, by0 = wy + 26, bg = add(this.add.graphics());
        bg.fillStyle(OUT).fillCircle(bx0, by0, 24).fillStyle(0xc8701c).fillCircle(bx0, by0 + 2, 21).fillStyle(0xffcc33).fillCircle(bx0, by0, 20).fillStyle(0xffffff, 0.4).fillEllipse(bx0, by0 - 9, 22, 7);
        add(hd(this, bx0, by0 - 9, 'NIV', 9, '#7a3d0a', { stroke: '#ffcc33', strokeThickness: 0 }));
        add(hd(this, bx0, by0 + 4, String(level(id)), 20)); }
      const nm = add(hd(this, scx, sy + 92, champName(id), 26)); if (nm.width > sw - 30) nm.setScale((sw - 30) / nm.width);
      const nc = nextCost(id), bw = sw - 60, bx = scx - bw / 2 + 12, by = sy + 118;
      if (nc) {
        const ready = frags(id) >= nc.frags, pg = add(this.add.graphics());
        gbar(pg, bx, by, bw, 22, frags(id) / nc.frags, ready ? 0x5fd63b : 0xe8283c);
        const pend = grp.filter(o => !offerBought(o)), best = pend.length ? Math.max(...pend.map(o => o.n)) : 0;
        const now = Math.min(1, frags(id) / nc.frags), after = Math.min(1, (frags(id) + best) / nc.frags);
        if (!ready && after > now) { const gp = add(this.add.graphics()); gp.fillStyle(0xffffff, 0.85).fillRoundedRect(bx + bw * now, by, Math.max(6, bw * (after - now)), 22, 10); this.tweens.add({ targets: gp, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 }); }
        add(hd(this, scx + 12, by + 10, `${frags(id)} / ${nc.frags}`, 14));
        const dr = add(fit(this.add.image(bx - 6, by + 10, 'bzzlood'), 34)); this.tweens.add({ targets: dr, scale: dr.scale * 1.15, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        if (ready && multi) {
          const ub = add(gbtn(this, scx, y + ch - 34, sw - 30, 48, `NIVEAU ${level(id) + 1} ↑`, PAL.green, () => { const fr = this.from; this.scene.stop(fr); this.scene.start('Champions', { id }); }, 18).c);
          this.tweens.add({ targets: ub, scale: 1.06, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          add(hd(this, scx, y + ch - 72, 'Prêt à améliorer !', 13, '#7dffa8'));
        } else if (multi) add(text(this, scx, y + ch - 46, `encore ${nc.frags - frags(id)} Bzzlood\npour le niveau ${level(id) + 1}`, 14, '#ff9fab'));
      } else add(hd(this, scx, by + 10, 'Niveau max', 16, '#ffe27a'));
      // Compétences en mini-jauges si la place le permet
      if (multi && y + ch - 84 - (by + 36) >= 66) (['spd', 'pow', 'res'] as StatId[]).forEach((st, k) => {
        const ry = by + 44 + k * 24, sg = add(this.add.graphics()), lx = x + 22, bx2 = x + 104, bw2 = sw - 104 - 46;
        sg.fillStyle(STAT_COL[st]).fillCircle(lx + 6, ry, 6);
        add(text(this, lx + 18, ry, STAT_NAME[st], 12, '#e4def9').setOrigin(0, 0.5));
        gbar(sg, bx2, ry - 6, bw2, 12, statFrac(stat(id, st)), STAT_COL[st]);
        add(hd(this, bx2 + bw2 + 6, ry, String(stat(id, st)), 12).setOrigin(0, 0.5));
      });
      if (!multi) {
        const o = grp[0];
        add(hd(this, scx, sy + 168, `+${o.n}`, 34, '#ff5d73'));
        add(text(this, scx, sy + 192, 'Bzzlood', 13, '#ff9fab'));
        if (offerBought(o)) this.stamp(add, scx, y + ch - 40, 'ACHETÉ');
        else add(gbtnIco(this, scx, y + ch - 36, cw - 24, 48, bz(o.price), PAL.green, () => buyO(o), 20).c);
      } else {
        // Trois tuiles côte à côte : la pile de gouttes grossit avec le pack
        const NAMES = ['GORGÉE', 'BIBERON', 'PERFUSION'], TP: Pal[] = [PAL.blue, PAL.purple, PAL.red];
        const rx = x + sw + 4, rw = x + cw - 12 - rx, n = grp.length, tg = 10, tW = (rw - tg * (n - 1)) / n, tH = ch - 46, ty = y + 34;
        const bestI = grp.reduce((bi, o, k) => o.n / o.price > grp[bi].n / grp[bi].price ? k : bi, 0);
        grp.forEach((o, k) => {
          const tx = rx + k * (tW + tg), tcx = tx + tW / 2, done = offerBought(o), hl = k === bestI && !done, tp = TP[k % 3];
          const tg3 = add(this.add.graphics()); card3(tg3, tx, ty, tW, tH, tp, { face: mix(tp[1], 0x231c5c, done ? 0.78 : 0.55), sel: hl, r: 14 }); if (done) tg3.setAlpha(0.8);
          const rb = ribbon(this, tcx, ty + 2, tW - 4, 24, tp, NAMES[k] ?? 'PACK', 12); add(rb.g); add(rb.t);
          const py = ty + tH * 0.42, nd = [1, 3, 6][k] ?? 6;
          if (!done) add(glowAt(this, tcx, py, tW * 1.3, tH * 0.6, 0xff3b55, 0.45 + k * 0.1));
          // Pile en pyramide
          const rows = nd === 1 ? [1] : nd === 3 ? [1, 2] : [1, 2, 3], ds = Math.min(34, tW / 3.4) * (nd === 1 ? 1.3 : 1);
          rows.forEach((cnt, r) => { for (let q = 0; q < cnt; q++) {
            const dx = tcx + (q - (cnt - 1) / 2) * ds * 0.78, dy = py - (rows.length - 1) * ds * 0.36 + r * ds * 0.62;
            const d = add(fit(this.add.image(dx, dy, 'bzzlood'), ds)); if (done) d.setAlpha(0.35);
            else this.tweens.add({ targets: d, y: dy - 4, duration: 600 + q * 90 + r * 70, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (q + r) * 120 });
          } });
          add(hd(this, tcx, ty + tH * 0.68, `+${o.n}`, Math.min(30, tW / 3.6), done ? '#c9c3ee' : '#ff5d73')).setAlpha(done ? 0.6 : 1);
          add(text(this, tcx, ty + tH * 0.68 + 22, 'Bzzlood', 12, done ? '#c9c3ee' : '#ff9fab')).setAlpha(done ? 0.6 : 1);
          if (hl && n > 1) { const c = chip(this, tcx, ty + 32, 'MEILLEURE AFFAIRE', PAL.yellow, 9, tW - 16); add(c.g); add(c.t); }
          if (done) { this.stamp(add, tcx, py + 6, 'ACHETÉ'); const ms = msToMidnight(); add(text(this, tcx, ty + tH - 30, `Revient dans\n${Math.floor(ms / 3600000)} h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`, 12, '#d9d3ff')); }
          else add(gbtnIco(this, tcx, ty + tH - 28, tW - 16, 42, bz(o.price), PAL.green, () => buyO(o), 16).c);
        });
      }
      this.pop(this.body!.list.slice(first), i);
      x += cw + gap;
    });
    // Chances des coffres (obligatoire en boutique : on affiche les vraies probabilités)
    const ox = A.x + A.w - oddsW, oy = A.y + 30, g = add(this.add.graphics());
    card3(g, ox, oy, oddsW, ch, PAL.purple, { face: 0x3d3399 });
    add(hd(this, ox + oddsW / 2, oy + 26, 'CHANCES DES COFFRES', 15, '#ffe27a'));
    add(text(this, ox + oddsW / 2, oy + 46, 'Coffres cachés dans les missions', 11, '#d9d3ff'));
    const rh = Math.min(48, (ch - 150) / 4);
    TIER_ORDER.forEach((t, i) => {
      const y = oy + 62 + i * (rh + 6), inf = TIERS_INFO[t];
      well(g, ox + 12, y, oddsW - 24, rh, 12, 0x2a2270);
      const cg = add(this.add.graphics()); drawChest(cg, 0, 0, 0.7, equipped('chest'), t, 0, 0); cg.setPosition(ox + 38, y + rh / 2 + 4);
      this.tweens.add({ targets: cg, y: cg.y - 3, angle: { from: -3, to: 3 }, duration: 700 + i * 130, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 400 });
      add(hd(this, ox + 66, y + rh * 0.32, inf.name, 13, inf.css).setOrigin(0, 0.5));
      add(text(this, ox + 66, y + rh * 0.72, `boss : ${ODDS_BOSS[t]} %`, 11, '#d9d3ff').setOrigin(0, 0.5));
      add(hd(this, ox + oddsW - 22, y + rh / 2, `${ODDS[t]} %`, 17).setOrigin(1, 0.5));
    });
    const ty = oy + 62 + 4 * (rh + 6) + 4;
    add(text(this, ox + 16, ty, 'Bzzlood : bois 3–6 · argent 10–18 · magique 25–40 ×2 · or 60–100 ×3. Nouveau champion : 5 % argent, 25 % magique, 60 % or.', 10, '#d9d3ff', { align: 'left', wordWrap: { width: oddsW - 32 }, lineSpacing: 2 }).setOrigin(0, 0));
  }

  /** Tampon penché « ACHETÉ » qui s'écrase sur la carte. */
  private stamp(add: Add, x: number, y: number, label: string) {
    const t = hd(this, 0, 0, label, 20, '#ff5d73'), w = t.width + 26, g = this.add.graphics();
    g.fillStyle(0x14112a, 0.75).fillRoundedRect(-w / 2, -20, w, 40, 8).lineStyle(4, 0xff5d73).strokeRoundedRect(-w / 2, -20, w, 40, 8).lineStyle(1.5, 0xff5d73, 0.7).strokeRoundedRect(-w / 2 + 5, -15, w - 10, 30, 5);
    const c = this.add.container(x, y, [g, t]).setAngle(-12); add(c);
    c.setScale(2.2); this.tweens.add({ targets: c, scale: 1, duration: 260, ease: 'Back.out', delay: 250 });
  }

  /** Onglet STYLE (concept S4) : fiche à gauche, objets tenus en éventail au centre, qu'on bat au doigt. */
  private fanPos = 0; private fanDeal = true;
  private fan: null | { list: Item[]; n: number; loop: boolean; cards: { c: Phaser.GameObjects.Container; j: number }[]; fcx: number; R: number; pivot: number; CH: number; SP: number; rect: Phaser.Geom.Rectangle; lay: (p: number, t?: number) => void; tick: number } = null;
  private fanDrag: null | { x0: number; p0: number; moved: boolean; hist: { x: number; t: number }[] } = null;
  private fanTw?: Phaser.Tweens.Tween; private fanWob?: Phaser.Tweens.Tween;
  private wrapO(o: number, n: number) { return ((o % n) + n * 1.5) % n - n / 2; }
  private fanSnap(target: number) {
    const F = this.fan; if (!F) return;
    if (!F.loop) target = Phaser.Math.Clamp(target, 0, F.n - 1);
    this.fanTw?.stop();
    const pr = { v: this.fanPos };
    const dur = Phaser.Math.Clamp(Math.abs(target - this.fanPos) * 140, 160, 420);
    this.fanTw = this.tweens.add({ targets: pr, v: target, duration: dur, ease: 'Cubic.out', onUpdate: () => { this.fanPos = pr.v; F.lay(pr.v); }, onComplete: () => {
      this.fanPos = target; const idx = ((Math.round(target) % F.n) + F.n) % F.n;
      if (this.fan === F && this.sel !== F.list[idx]) { this.sel = F.list[idx]; this.render(); }
    } });
  }
  /** Entrées du doigt pour l'éventail (branchées une seule fois). */
  private fanInput() {
    const wp = (p: Phaser.Input.Pointer) => this.cameras.main.getWorldPoint(p.x, p.y);
    // Heure de l'événement tactile lui-même (pas celle où le jeu le traite : une image lente fausserait la vitesse)
    const evT = (p: Phaser.Input.Pointer) => { const e = p.event as Event | undefined; return e && e.timeStamp > 0 ? e.timeStamp : performance.now(); };
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const F = this.fan; if (this.tab !== 'style' || this.detail || !F) return;
      const q = wp(p); if (!F.rect.contains(q.x, q.y)) return;
      this.fanTw?.stop(); this.fanWob?.stop(); this.fanDrag = { x0: q.x, p0: this.fanPos, moved: false, hist: [{ x: q.x, t: evT(p) }] };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const F = this.fan, d = this.fanDrag; if (!F || !d || !p.isDown) return;
      const q = wp(p); if (!d.moved && Math.abs(q.x - d.x0) > 10) { d.moved = true; d.x0 += Math.sign(q.x - d.x0) * 10; d.p0 = this.fanPos; } // pas de saut au démarrage
      // Vitesse mesurée à l'horloge réelle, sur les 100 dernières ms (l'horloge du jeu n'avance qu'à chaque image)
      const now = evT(p); d.hist.push({ x: q.x, t: now }); while (d.hist.length > 2 && now - d.hist[0].t > 100) d.hist.shift();
      if (!d.moved) return;
      const dx = q.x - d.x0;
      let pos = d.p0 - dx / F.SP;
      if (!F.loop) { const lo = 0, hi = F.n - 1; if (pos < lo) pos = lo - (lo - pos) * 0.35; if (pos > hi) pos = hi + (pos - hi) * 0.35; }
      this.fanPos = pos; F.lay(pos);
      const k = Math.round(pos); if (k !== F.tick) { F.tick = k; sfx.play('click'); }
    });
    const up = (p: Phaser.Input.Pointer) => {
      const F = this.fan, d = this.fanDrag; this.fanDrag = null; if (!F || !d) return;
      if (d.moved) {
        // Lancer : seulement si le doigt bougeait encore au moment de lâcher ; au plus 3 cartes de plus.
        const now = evT(p), h = d.hist.filter(e => now - e.t < 100), a = h[0], b = h[h.length - 1];
        const v = a && b && b.t - a.t > 8 && now - b.t < 60 ? (b.x - a.x) / (b.t - a.t) : 0; // px/ms
        const base = Math.round(this.fanPos), fl = Math.abs(v) < 0.35 ? 0 : -Math.sign(v) * Math.min(3, Math.round(Math.abs(v) * 1.6));
        this.fanSnap(fl ? base + fl : base); return;
      }
      // Toucher : la carte sous le doigt
      const q = wp(p), dx = q.x - F.fcx, half = F.CH * 0.36, o = Math.abs(dx) < half ? 0 : Math.sign(dx) * Math.max(1, Math.round((Math.abs(dx) - half) / F.SP + 0.5));
      if (q.y < F.pivot - F.CH * 0.6 && o === 0) return;
      if (o === 0) {
        const it = this.sel; if (!it) return; sfx.play('click');
        if (owned(it) && it.id !== equipped(it.kind)) { equip(it); sfx.play('power'); this.cameras.main.flash(180, 255, 230, 120); this.toast(it.name + ' équipé !'); this.render(); }
        else this.openDetail(it);
      }
      else { sfx.play('click'); this.fanSnap(Math.round(this.fanPos) + o); }
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up); // doigt qui sort de l'écran : on se cale quand même
  }
  private renderStyle(add: Add) {
    for (const i of checkQuests()) this.toast('Défi réussi : ' + i.name + ' !');
    const A = this.A, cats: [Kind, string][] = [['skin', 'Moustiques'], ['trail', 'Traînées'], ['crack', 'Craquages'], ['win', 'Victoires'], ['chest', 'Coffres']];
    const list = ITEMS.filter(i => i.kind === this.kind), eq = equipped(this.kind), n = list.length, loop = n >= 8;
    if (!this.sel || this.sel.kind !== this.kind) { this.sel = list.find(i => i.id === eq) || list[0]; this.fanDeal = true; }
    const si = Math.max(0, list.indexOf(this.sel!)), it = this.sel!;
    if ((((Math.round(this.fanPos) % n) + n) % n) !== si) this.fanPos = si;
    const pR = rp(it.rarity), bot = A.y + A.h + 18, U = Math.min((A.w + 36) / 844, (bot - A.y) / 300), fcx = A.x + A.w / 2;
    // Étoiles qui scintillent
    for (let k = 0; k < 14; k++) {
      const st = add(this.add.rectangle(A.x + ((k * 157) % A.w), A.y + 40 + ((k * 89) % (A.h - 60)), 5, 5, 0xffffff).setAngle(45).setAlpha(0.15));
      this.tweens.add({ targets: st, alpha: 0.8, duration: 700 + (k % 5) * 260, yoyo: true, repeat: -1, delay: k * 140 });
    }
    // Catégories : rangée d'onglets en haut
    const tx0 = A.x + 240 * U, cw = Math.min(124, (A.x + A.w - tx0 - 4 * 12) / 5);
    cats.forEach(([k, label], i) => {
      const on = this.kind === k, bx = tx0 + cw / 2 + i * (cw + 12);
      add(gbtn(this, bx, A.y + 16 - (on ? 3 : 0), cw, on ? 40 : 36, label, on ? PAL.yellow : PAL.blue, () => { if (this.kind === k) return; this.kind = k; this.sel = null; this.render(); }, 14).c);
      const all = ITEMS.filter(x => x.kind === k), mine = all.filter(x => owned(x)).length;
      const bd = badge(this, bx + cw / 2 - 6, A.y - 2, `${mine}/${all.length}`, on ? 0xd94a1e : 0x6a33c9, 11); add(bd.g); add(bd.t);
    });
    add(text(this, A.x + A.w - 4, A.y + 48, 'Glisse pour battre les cartes', 12, '#d9d3ff').setOrigin(1, 0.5));
    add(text(this, A.x + A.w - 4, A.y + 66, owned(it) && it.id !== eq ? 'Touche la carte : équiper' : 'Touche la carte : voir en grand', 12, '#ffe27a').setOrigin(1, 0.5));
    // La main de cartes : la choisie prend toute la hauteur, les autres débordent en bas comme une main
    const vv = view(this), V = Math.min(vv.VH / 390, vv.VW / 844), sb = vv.y1, SH = 220 * V, SW = 160 * V, NS = 130 / 160, SP = 86 * V, selY = sb - (390 - 240) * V; // repère exact du concept S4
    // Vignette : les bords s'assombrissent, le centre est éclairé
    const beam = add(this.add.graphics().setBlendMode(Phaser.BlendModes.ADD));
    beam.fillStyle(pR[2], 0.12).fillPoints([{ x: fcx - SW * 0.25, y: A.y + 20 }, { x: fcx + SW * 0.25, y: A.y + 20 }, { x: fcx + SW * 1.1, y: bot }, { x: fcx - SW * 1.1, y: bot }], true);
    add(glowAt(this, fcx, selY, SW * 3.2, SH * 1.9, pR[0], 0.9));
    const rays = add(this.add.image(fcx, selY, 'ch_rays').setTint(pR[2]).setDisplaySize(SH * 2.6, SH * 2.6).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD));
    this.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });
    const shown: number[] = [], span = loop ? Math.ceil(n / 2) : n; // toutes les cartes : un long glissé ne tombe jamais dans le vide
    for (let o = -span; o <= span; o++) { const j = loop ? ((si + o) % n + n) % n : si + o; if (j >= 0 && j < n && !shown.includes(j)) shown.push(j); }
    const fanC = add(this.add.container(0, 0));
    const cards = shown.map(j => { const c = this.add.container(0, 0); fanC.add(c); this.card(c, list[j], SW, SH, j === si, list[j].id === eq); return { c, j }; });
    const nh = SH * NS;
    const lay = (pos: number, t = 1) => {
      for (const { c, j } of cards) {
        let o = j - pos; if (loop) o = this.wrapO(o, n);
        const ao = Math.abs(o), vis = ao < 6.2; c.setVisible(vis); if (!vis) continue;
        const w = Math.max(0, 1 - ao), ot = o * t, side = 0;
        const yN = sb - (390 - 300) * V + Math.pow(Math.abs(ot), 1.6) * 10 * V;
        c.setPosition(fcx + ot * SP + side, yN + (selY - yN) * w);
        c.setAngle(ot * 9 * (1 - w)).setScale(NS + (1 - NS) * w);
        c.setDepth(100 - ao * 10);
      }
      fanC.sort('depth');
    };
    this.fan = { list, n, loop, cards, fcx, R: 0, pivot: selY, CH: SH, SP, rect: new Phaser.Geom.Rectangle(A.x - 18, A.y + 40, A.w + 36, bot - A.y - 40), lay, tick: Math.round(this.fanPos) };
    lay(this.fanPos);
    const selC = cards.find(k => k.j === si)!.c;
    if (this.fanDeal) { this.fanDeal = false; const pr = { t: 0 }; this.tweens.add({ targets: pr, t: 1, duration: 620, ease: 'Back.out', onUpdate: () => lay(this.fanPos, pr.t) }); }
    else { // la nouvelle carte saute au visage
      selC.setScale(0.9); // petit « pop » sur place, sans déplacer la carte que le doigt vient de poser
      this.tweens.add({ targets: selC, scale: 1, duration: 260, ease: 'Back.out(2)' });
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2, sp = add(this.add.image(fcx, selY, 'star').setTint(k % 2 ? 0xffe27a : pR[2]).setScale(1.4).setBlendMode(Phaser.BlendModes.ADD));
        this.tweens.add({ targets: sp, x: fcx + Math.cos(a) * SW * 0.95, y: selY + Math.sin(a) * SH * 0.6, scale: 0, angle: 180, duration: 520, ease: 'Cubic.out', onComplete: () => sp.destroy() });
      }
    }
    // Elle flotte et se balance doucement
    this.fanWob = this.tweens.add({ targets: selC, angle: { from: -2.2, to: 2.2 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 360 });
    // Fiche flottante en haut à gauche, comme sur le concept
    const own = owned(it), isEq = it.id === eq, lk = !own && it.rarity !== 'pass' ? locked(it) : null, q = it.quest, x = A.x + 4;
    let y = A.y + 30;
    const nm = add(hd(this, x, y + 4, it.name, 50).setOrigin(0, 0.5)); if (nm.width > 250 * U) nm.setScale(250 * U / nm.width); this.tweens.add({ targets: nm, scale: { from: nm.scale * 1.25, to: nm.scale }, duration: 300, ease: 'Back.out' });
    y += 42; const rc = chip(this, 0, 0, RARITY[it.rarity].label.toUpperCase(), pR, 17, 150 * U);
    rc.g.setPosition(x + rc.w / 2, y); rc.t.setPosition(x + rc.w / 2, y - 1); add(rc.g); add(rc.t);
    y += 22; const ds = add(text(this, x, y + 4, it.desc, 15, '#ffffff', { align: 'left', wordWrap: { width: 210 * U }, lineSpacing: 2 }).setOrigin(0, 0));
    const piC = it.kind === 'skin' ? perkInfo(it.id) : null, pkC = piC?.d;
    if (pkC) { y += ds.height + 10; const pt = add(hd(this, x, y + 8, pkC.icon + ' ' + pkC.name + ' : ', 14, pkC.css).setOrigin(0, 0.5)); y += 2; add(text(this, x + pt.width, y + 6, pkC.desc + (piC?.soon ? ' (bientôt)' : ''), 13, '#ffffff').setOrigin(0, 0.5)); y -= ds.height - 6; }
    y += ds.height + 38; const bw = 170 * U, bx = x + bw / 2;
    if (isEq) { const c = chip(this, bx, y, '✓ ÉQUIPÉ', PAL.green, 17, bw); add(c.g); add(c.t); }
    else if (own) { const b = add(gbtn(this, bx, y, bw, 46, 'ÉQUIPER', PAL.green, () => { equip(it); sfx.play('power'); this.toast(it.name + ' équipé !'); this.render(); }, 19).c); this.tweens.add({ targets: b, scale: 1.06, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
    else if (it.rarity === 'pass') add(gbtn(this, bx, y, bw, 46, 'BZZ PASS', PAL.red, () => this.openPass(), 19).c);
    else if (q) { const c = chip(this, bx, y, `DÉFI ${Math.min(q.cur(), q.max)}/${q.max}`, PAL.grey, 15, bw); add(c.g); add(c.t); }
    else if (lk) add(gbtn(this, bx, y, bw, 46, `${NEED[it.rarity]} ★`, PAL.grey, () => this.openDetail(it), 19).c);
    else add(gbtnIco(this, bx, y, bw, 46, bz(it.price), PAL.green, () => this.openDetail(it), 19).c);
  }
  /** Carte d'objet façon concept : cadre à la couleur de rareté, bandeau en haut, grand sprite, dessinée autour de (0,0). */
  private card(c: Phaser.GameObjects.Container, it: Item, w: number, h: number, sel: boolean, isEq: boolean) {
    const own = owned(it), p = rp(it.rarity), g = this.add.graphics(), r = Math.round(w * 0.1), bh = Math.round(h * 0.12);
    if (sel) { const sg = glowAt(this, 0, 0, w * 2, h * 1.6, 0xffe27a, 0.9); c.add(sg); this.tweens.add({ targets: sg, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 }); g.fillStyle(OUT).fillRoundedRect(-w / 2 - 15, -h / 2 - 15, w + 30, h + 30, r + 12).fillStyle(0xd98a1c).fillRoundedRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 24, r + 10).fillStyle(0xffe27a).fillRoundedRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 19, r + 10).fillStyle(0xfff3b0).fillRoundedRect(-w / 2 - 6, -h / 2 - 7, w + 12, 5, 3); }
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 - 3, -h / 2 + 3, w + 6, h + 6, r + 3);
    g.fillStyle(OUT).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, r + 3);
    g.fillStyle(p[1]).fillRoundedRect(-w / 2, -h / 2, w, h, r).fillStyle(p[0]).fillRoundedRect(-w / 2, -h / 2, w, h - 5, r).fillStyle(p[2], 0.7).fillRoundedRect(-w / 2 + 12, -h / 2 + 2, w - 24, 3, 1.5);
    g.fillStyle(mix(p[1], 0x2a2466, 0.45)).fillRoundedRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 16, r - 6);
    c.add(g);
    c.add(glowAt(this, 0, -h * 0.04, w * 1.25, h * 0.95, p[0], own ? 1 : 0.75)); c.add(glowAt(this, 0, -h * 0.04, w * 0.7, h * 0.5, p[2], 0.5));
    const tg = this.add.graphics(); c.add(tg);
    tg.fillStyle(p[1]).fillRoundedRect(-w / 2 + 7, -h / 2 + 7, w - 14, bh, { tl: r - 6, tr: r - 6, bl: 0, br: 0 }).fillStyle(0xffffff, 0.18).fillRect(-w / 2 + 7, -h / 2 + 9, w - 14, 4).fillStyle(OUT).fillRect(-w / 2 + 7, -h / 2 + 7 + bh, w - 14, 3);
    const lab = hd(this, 0, -h / 2 + 6 + bh / 2, RARITY[it.rarity].label.toUpperCase(), Math.round(w * 0.085)); if (lab.width > w - 20) lab.setScale((w - 20) / lab.width); c.add(lab);
    const pv = preview(this, it, 0, -2, w / 145);
    for (const o of pv) { c.add(o); if (!own && it.kind === 'skin') (o as Phaser.GameObjects.Image).setTint?.(0xb8b2e0); }
    if (it.kind === 'skin' && pv[0]) {
      const im = pv[0] as Phaser.GameObjects.Image; mosquitoHover(this, im, it.id, sel ? 6 : 2);
      if (sel) { let fr = 0; this.time.addEvent({ delay: 60, loop: true, callback: () => { if (im.active) im.setTexture(mosKey(++fr % 2 ? 'b' : 'a', 2, it.id)); } }); }
    }
    const nm = hd(this, 0, h / 2 - h * 0.09, it.name, Math.round(w * 0.12)); if (nm.width > w - 16) nm.setScale((w - 16) / nm.width); c.add(nm);
    if (!own) { const lg = this.add.graphics(); lg.fillStyle(OUT).fillCircle(w / 2 - 24, -h / 2 + bh + 28, 18).fillStyle(0x3a3478).fillCircle(w / 2 - 24, -h / 2 + bh + 28, 15); c.add(lg); c.add(fit(this.add.image(w / 2 - 24, -h / 2 + bh + 28, 'lock'), 22)); }
    if (isEq) { const k = chip(this, -w / 2 + 30, -h / 2 + bh + 28, '✓', PAL.green, 20); c.add([k.g, k.t]); }
    if (it.rarity === 'epique' || it.rarity === 'legendaire' || it.rarity === 'pass') { // reflet holographique
      const hg = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD); c.add(hg);
      const HUE = [0xff5fa2, 0xffe27a, 0x7dffa8, 0x1fc8ff, 0xa66bff], pr = { b: -w };
      const x0 = -w / 2 + 6, x1 = w / 2 - 6, y0 = -h / 2 + 6, y1 = h / 2 - 6, sk = h * 0.35;
      this.tweens.add({ targets: pr, b: w + sk, duration: 1400, repeat: -1, repeatDelay: 1100 + Math.random() * 900, onUpdate: () => {
        if (!c.active) return; hg.clear();
        HUE.forEach((col, k) => { const b = pr.b - k * 10, cl = (v: number) => Phaser.Math.Clamp(v, x0, x1);
          hg.fillStyle(col, 0.25).fillPoints([{ x: cl(b), y: y0 }, { x: cl(b + 10), y: y0 }, { x: cl(b + 10 - sk), y: y1 }, { x: cl(b - sk), y: y1 }], true); });
      } });
    }
    if (sel) this.time.addEvent({ delay: 340, loop: true, callback: () => {
      if (!c.active) return;
      const sp = this.add.image((Math.random() - 0.5) * (w + 30), (Math.random() - 0.5) * (h + 20), 'star').setTint(p[2]).setScale(0).setBlendMode(Phaser.BlendModes.ADD); c.add(sp);
      this.tweens.add({ targets: sp, scale: 1.8, angle: 90, duration: 300, yoyo: true, onComplete: () => sp.destroy() });
    } });
  }

  /** Fond + cadre des fenêtres de détail (grand panneau au centre). */
  private detailFrame(c: Phaser.GameObjects.Container, edge: Pal) {
    const v = view(this), bg = this.add.graphics(); c.add(bg);
    new Painter(bg).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, 0.8);
    const PW = Math.min(840, v.VW - 40), PH = Math.min(500, v.VH - 40), X0 = W / 2 - PW / 2, Y0 = 480 - PH / 2;
    const shield = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive(); c.add(shield);
    shield.on('pointerup', (pt: Phaser.Input.Pointer) => { const wp = this.cameras.main.getWorldPoint(pt.x, pt.y); if (wp.y < Y0 || wp.y > Y0 + PH || wp.x < X0 || wp.x > X0 + PW) this.closeDetail(); });
    const g = this.add.graphics(), P = new Painter(g); c.add(g);
    card3(g, X0, Y0, PW, PH, edge, { face: 0x3d3399, r: 24 });
    c.add(closeIn(this, X0, Y0, PW, () => this.closeDetail()).c);
    c.setScale(0.92).setAlpha(0); c.setPosition(W / 2 * 0.08, 480 * 0.08);
    this.tweens.add({ targets: c, alpha: 1, scale: 1, x: 0, y: 0, duration: 220, ease: 'Back.out' });
    return { X0, Y0, PW, PH, P, g };
  }

  /* ---------- Fenêtre détail d'un cosmétique : aperçu animé à gauche, infos et action à droite ---------- */
  private detail: Phaser.GameObjects.Container | null = null; private detailStop: (() => void) | null = null;
  private closeDetail() { this.detailStop?.(); this.detailStop = null; this.detail?.destroy(); this.detail = null; }
  private openDetail(it: Item) {
    this.closeDetail();
    const c = this.detail = this.add.container(0, 0).setDepth(50), R = RARITY[it.rarity], p = rp(it.rarity), own = owned(it), eq = it.id === equipped(it.kind);
    const { X0, Y0, PW, PH, g } = this.detailFrame(c, p);
    const sx = X0 + 22, sy = Y0 + 22, sw = Math.round(PW * 0.5), sh = PH - 44, cx = sx + sw / 2, cy = sy + sh / 2;
    well(g, sx, sy, sw, sh, 18, 0x1a1550);
    const gl = glowAt(this, cx, cy, sw * 1.1, sh * 1.1, p[0], 0.45); c.add(gl);
    // Scène animée, découpée au cadre
    const stage = this.add.container(0, 0); c.add(stage);
    const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(sx, sy, sw, sh, 18);
    stage.setMask(mk.createGeometryMask());
    const fxg = this.add.graphics(), FP = new Painter(fxg), fx = new CosFx(); stage.add(fxg);
    const pool = new TxtPool(this, 51, o => stage.add(o));
    fx.skin = it.kind === 'skin' ? it.id : equipped('skin'); fx.trail = it.kind === 'trail' ? it.id : 'aucune'; fx.crackFx = it.kind === 'crack' ? it.id : '';
    const t0 = this.time.now; let f = 0, lastFx = -9;
    const flier = it.kind === 'skin' || it.kind === 'trail' || it.kind === 'crack';
    const skinId = it.kind === 'skin' ? it.id : equipped('skin');
    const mos = flier ? this.add.image(cx, cy, mosKey('a', 2, skinId)).setScale(it.kind === 'skin' ? 2.6 : 2.2) : null; if (mos) { stage.add(mos); liveAntennae(this, mos); }
    const z = it.kind === 'skin' ? 1.5 : it.kind === 'trail' ? 1.5 : 1; stage.setScale(z).setPosition(cx * (1 - z), cy * (1 - z));
    let cel: { stop: () => void } | null = null;
    if (it.kind === 'win') { const before = new Set(this.children.list); cel = celebrate(this, cx - 40, cy + 30, 4, it.id, equipped('skin')); for (const o of this.children.list.slice()) if (!before.has(o)) stage.add(o); }
    const amp = sw / 420;
    const ev = this.time.addEvent({ delay: 16, loop: true, callback: () => {
      const t = (this.time.now - t0) / 1000; f++; FP.clear(); pool.begin();
      if (mos) {
        let x = cx, y = cy;
        if (it.kind === 'skin') { x = cx + Math.sin(t * 0.9) * 60 * amp; y = cy - 6 + Math.sin(t * 1.8) * 30; fx.aura(FP, x, y, t); }
        else if (it.kind === 'trail') { x = cx + Math.sin(t * 1.4) * 90 * amp; y = cy - 4 + Math.sin(t * 2.8) * 50; }
        else { x = cx + Math.sin(t * 0.8) * 60 * amp; y = cy - 90 + Math.sin(t * 1.6) * 16; }
        const dx = Math.cos(t * (it.kind === 'trail' ? 1.4 : 0.9));
        mos.setPosition(x, y).setTexture(mosKey(f % 4 < 2 ? 'a' : 'b', 2, skinId)).setFlipX(dx < 0).setRotation(it.kind === 'skin' ? Math.sin(t * 1.8) * 0.12 : 0);
        fx.step(t, x, y, true);
        if (it.kind === 'skin' && t - lastFx > 2.2) { lastFx = t; fx.bite(x, y + 10); }
        if (it.kind === 'crack' && t - lastFx > 2.6) { lastFx = t; fx.crack(cx, cy + 120); }
      }
      if (it.kind === 'crack') {
        FP.ellipse(cx, cy + 128, 70, 18, 0x2a2140); FP.circle(cx - 44, cy + 112, 20, 0xf2c6a0); FP.rect(cx - 30, cy + 102, 92, 22, 0x6b7fd7);
        const zz = (t * 0.8) % 1; FP.rect(cx - 30 + zz * 30, cy + 70 - zz * 40, 8, 2, 0xffffff, 1 - zz);
      }
      if (it.kind === 'chest') {
        const ph = t % 4, open = ph < 2 ? 0 : ph < 2.4 ? (ph - 2) / 0.4 : ph < 3.4 ? 1 : 1 - (ph - 3.4) / 0.6;
        drawChest(fxg, cx, cy + 40, 4.2, it.id, 'or', open, t);
        if (ph > 2.3 && ph < 3.4) for (let k = 0; k < 8; k++) { const a = k * 0.785 + t, r = 60 + (ph - 2.3) * 90; FP.rect(cx + Math.cos(a) * r - 3, cy - 40 + Math.sin(a) * r * 0.6 - 3, 6, 6, 0xffd166, 1 - (ph - 2.3)); }
      }
      fx.draw(FP, pool, t); pool.end();
    } });
    this.detailStop = () => { ev.remove(); cel?.stop(); mk.destroy(); };
    // Infos (colonne de droite)
    const ix = sx + sw + (X0 + PW - sx - sw) / 2, iw = X0 + PW - sx - sw - 40;
    const cat = KIND_LABEL[it.kind];
    const ch1 = chip(this, ix, Y0 + 60, `${R.label.toUpperCase()} · ${cat.toUpperCase()}`, p, 12); c.add(ch1.g); c.add(ch1.t);
    c.add(hd(this, ix, Y0 + 104, it.name, 34, '#ffffff', { wordWrap: { width: iw }, align: 'center' }));
    const piD = it.kind === 'skin' ? perkInfo(it.id) : null, pkD = piD?.d;
    if (pkD) {
      c.add(hd(this, ix, Y0 + 152, pkD.icon + ' POUVOIR : ' + pkD.name.toUpperCase() + (piD?.soon ? ' · BIENTÔT' : ''), 15, pkD.css));
      c.add(text(this, ix, Y0 + 176, pkD.desc, 15, '#ffffff', { wordWrap: { width: iw } }));
    } else c.add(text(this, ix, Y0 + 150, it.desc, 15, '#e4def9', { wordWrap: { width: iw } }).setOrigin(0.5, 0));
    if (it.kind === 'skin' && isChampion(it.id)) {
      const sy2 = Y0 + 232, bw = iw - 150, x0 = ix - iw / 2;
      well(g, x0 - 8, sy2 - 20, iw + 16, 92, 14, 0x2a2270);
      (['spd', 'pow', 'res'] as StatId[]).forEach((s, i) => {
        const yy = sy2 + i * 26, v = stat(it.id, s, 1);
        c.add(hd(this, x0 + 6, yy, STAT_NAME[s], 13).setOrigin(0, 0.5));
        gbar(g, x0 + 100, yy - 6, bw, 12, statFrac(v), STAT_COL[s]);
        c.add(hd(this, x0 + 110 + bw, yy, String(v), 13).setOrigin(0, 0.5));
      });
    }
    const why = !own && it.rarity !== 'pass' ? locked(it) : null, q = it.quest, by = Y0 + PH - 58, ty = by - 50, bw2 = Math.min(320, iw);
    if (eq) c.add(gbtn(this, ix, by, bw2, 58, '✓ ÉQUIPÉ', PAL.green, () => {}, 22).c);
    else if (own) { c.add(text(this, ix, ty, 'Dans ta collection', 14, '#e4def9')); c.add(gbtn(this, ix, by, bw2, 58, 'ÉQUIPER', PAL.blue, () => { equip(it); sfx.play('power'); this.toast(it.name + ' équipé !'); this.render(); this.openDetail(it); }, 24).c); }
    else if (it.rarity === 'pass') { c.add(hd(this, ix, ty, 'Récompense du Bzz Pass', 15, '#ff9fab')); c.add(gbtn(this, ix, by, bw2, 58, 'VOIR LE BZZ PASS', PAL.red, () => { this.closeDetail(); this.openPass(); }, 20).c); }
    else if (q) {
      const cur = Math.min(q.cur(), q.max);
      c.add(hd(this, ix, ty, `Défi : ${q.label}`, 15, '#9dffbf', { wordWrap: { width: iw }, align: 'center' }));
      gbar(g, ix - bw2 / 2, by - 12, bw2, 24, cur / q.max, 0x5fd63b);
      c.add(hd(this, ix, by, `${bz(cur)} / ${bz(q.max)}`, 15));
    }
    else if (why) {
      c.add(hd(this, ix, ty, `Il te faut ${NEED[it.rarity]} ★ de campagne (tu en as ${starsHave()})`, 14, '#ff9fab', { wordWrap: { width: iw }, align: 'center' }));
      c.add(gbtnIco(this, ix, by, bw2, 58, bz(it.price), PAL.grey, () => {}, 24, 'lock').c);
    }
    else {
      const ok = save.gems >= it.price;
      c.add(text(this, ix, ty, ok ? `Tu as ${bz(save.gems)} Bzz` : `Il te manque ${bz(it.price - save.gems)} Bzz`, 14, ok ? '#e4def9' : '#ff9fab'));
      c.add(gbtnIco(this, ix, by, bw2, 58, bz(it.price), PAL.green, () => {
        if (buy(it)) { sfx.play('coin'); this.toast(it.name + ' !'); this.render(); this.openDetail(it); }
        else { this.closeDetail(); this.need = it.price; this.tab = 'gems'; this.render(); }
      }, 26).c);
    }
  }

  /** Détail d'un pack (Débutant) : Bzz à gauche, bonus à droite, achat. */
  private openPack(pk: Pack) {
    this.closeDetail();
    const c = this.detail = this.add.container(0, 0).setDepth(50);
    const { X0, Y0, PW, PH, g } = this.detailFrame(c, PAL.green);
    const lx = X0 + PW * 0.27;
    c.add(hd(this, lx, Y0 + 50, pk.name, 28));
    c.add(text(this, lx, Y0 + 84, pk.once ? 'Une seule fois · pour bien démarrer' : 'Ce qu’il y a dedans', 13, '#9dffbf'));
    well(g, X0 + 24, Y0 + 108, PW * 0.54 - 48, 200, 16, 0x1a1550);
    c.add(glowAt(this, lx, Y0 + 180, 300, 220, 0xffcc33, 0.5));
    const gl = fit(this.add.image(lx, Y0 + 180, 'globule'), 110); c.add(gl);
    this.tweens.add({ targets: gl, y: Y0 + 170, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    c.add(hd(this, lx, Y0 + 266, `${bz(pk.gems + (pk.bonus || 0))} Bzz`, 30, '#ffe27a'));
    const items = Object.entries(pk.items || {}) as [BId, number][];
    let value = pk.gems + (pk.bonus || 0);
    const rx = X0 + PW * 0.54, step = Math.min(58, (PH - 120) / Math.max(1, items.length));
    c.add(hd(this, rx, Y0 + 50, 'BONUS', 15, '#ffe27a').setOrigin(0, 0.5));
    items.forEach(([id, n], i) => {
      const b = BOOSTERS.find(x => x.id === id)!, y = Y0 + 92 + i * step; value += b.price * n;
      c.add(fit(this.add.image(rx + 22, y, 'b_' + id), 36));
      c.add(hd(this, rx + 52, y - 9, b.name, 15).setOrigin(0, 0.5));
      c.add(text(this, rx + 52, y + 11, b.kind === 'pre' ? `${b.short} · avant la mission` : `${b.short} · en partie`, 11, '#d9d3ff', { align: 'left' }).setOrigin(0, 0.5));
      c.add(hd(this, X0 + PW - 28, y, `×${n}`, 20, '#7dffa8').setOrigin(1, 0.5));
    });
    const by = Y0 + PH - 54;
    c.add(hd(this, lx, by - 84, `Vaut ${bz(value)} Bzz en boutique`, 16, '#ffe27a'));
    c.add(text(this, lx, by - 58, 'Les bonus pas encore débloqués t’attendent dans ton stock.', 11, '#d9d3ff'));
    c.add(gbtn(this, lx, by, 300, 58, pk.price, PAL.green, async () => {
      if (await purchase(pk)) { sfx.play('coin'); this.closeDetail(); this.toast(`+${bz(pk.gems + (pk.bonus || 0))} Bzz !`); this.render(); }
    }, 26).c);
  }

  /** Onglet OFFRES : offres du jour + lot du week-end, en cartes côte à côte. */
  private renderOffers(add: Add) {
    const A = this.A, { offers, weekend } = dailyOffers();
    const left = () => { const ms = msToMidnight(); return `Nouvelles offres dans ${Math.floor(ms / 3600000)} h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`; };
    const cd = add(hd(this, A.x + A.w / 2, A.y + 6, left(), 13, '#e4def9'));
    this.time.addEvent({ delay: 30000, loop: true, callback: () => cd.active && cd.setText(left()) });
    const all: (Offer | null)[] = [...offers, weekend], n = all.length, gap = 16, cw = Math.min(240, (A.w - gap * (n - 1)) / n), ch = A.h - 108, f = Math.max(1, (ch - 60) / 230);
    let x = A.x + (A.w - (n * (cw + gap) - gap)) / 2; const y = A.y + 32;
    all.forEach((o, k) => {
      const first = this.body!.length, cx = x + cw / 2, isWe = k === all.length - 1;
      if (!o) {
        const g = add(this.add.graphics()); card3(g, x, y, cw, ch, PAL.grey, { face: 0x3a3478 });
        add(fit(this.add.image(cx, y + ch / 2 - 70, 'lock'), 54)).setAlpha(0.8); add(hd(this, cx, y + ch / 2 - 22, 'LOT DU WEEK-END', 17, '#ffe27a'));
        add(text(this, cx, y + ch / 2 + 12, 'Revient samedi :\nun skin + une traînée à −30 %', 12, '#d9d3ff'));
        this.pop(this.body!.list.slice(first), k); x += cw + gap; return;
      }
      const p = rp(o.items[0].rarity), hl = k === 0 || isWe;
      const g = add(this.add.graphics()); card3(g, x, y, cw, ch, hl ? PAL.yellow : p);
      const r = ribbon(this, cx, y + 2, Math.min(cw - 16, 160), 26, isWe ? PAL.red : PAL.yellow, isWe ? 'WEEK-END' : o.tag, 13); add(r.g); add(r.t);
      const py = y + 30 + 66 * f; add(glowAt(this, cx, py, cw * 1.3, 170 * f, p[0], 0.5));
      o.items.forEach((it, i) => { for (const ob of preview(this, it, cx + (o.items.length > 1 ? (i - 0.5) * 80 : 0), py, 0.9 * Math.min(f, 1.35))) add(ob); });
      const ny = y + ch - 150; add(hd(this, cx, ny, o.items.map(i => i.name).join(' + '), 16, '#ffffff', { wordWrap: { width: cw - 20 }, align: 'center' }));
      add(text(this, cx, ny + 26, o.items.length > 1 ? 'Lot · 2 objets' : RARITY[o.items[0].rarity].label + ' · ' + KIND_LABEL[o.items[0].kind], 12, o.items.length > 1 ? '#ffe27a' : RARITY[o.items[0].rarity].css));
      const full = add(hd(this, cx, ny + 52, `${bz(o.full)} Bzz`, 16, '#c9c3ee'));
      const st = add(this.add.graphics()); st.fillStyle(0xff3b55, 1).fillRect(full.x - full.width / 2 - 3, full.y - 1, full.width + 6, 3);
      const pct = Math.round((1 - o.price / o.full) * 100);
      if (o.items.every(owned)) { const c = chip(this, cx, y + ch - 36, '✓ ACHETÉ', PAL.grey, 16, cw - 40); add(c.g); add(c.t); }
      else add(gbtnIco(this, cx, y + ch - 36, cw - 24, 48, bz(o.price), PAL.green, () => {
        if (buyOffer(o)) { sfx.play('coin'); this.toast('Offre achetée !'); this.render(); }
        else { this.need = o.price; this.tab = 'gems'; this.render(); }
      }, 20).c);
      this.pop(this.body!.list.slice(first), k);
      x += cw + gap;
    });
    if (!offers.length) add(hd(this, A.x + A.w / 2, A.y + A.h / 2, 'Gagne des étoiles pour débloquer les offres', 16, '#e4def9'));
    add(gbtn(this, A.x + A.w / 2, A.y + A.h - 22, 360, 44, 'BZZ PASS · SAISON NOËL', PAL.red, () => this.openPass(), 17).c); // sous les cartes, jamais dessus
  }

  private openPass() { this.scene.launch('Pass', { from: 'Shop' }); this.scene.pause(); }

  private toast(s: string) {
    const t = hd(this, W / 2, 470, s, 30, '#7dffa8').setDepth(60);
    this.tweens.add({ targets: t, y: 420, alpha: 0, duration: 1100, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
}

/** Popup commun : voile, planche centrée, ruban-titre. Retourne le centre et la taille. */
function popup(s: Phaser.Scene, title: string, rp: Pal, pw0 = 620, ph0 = 360, a = 0.8) {
  const v = centerCam(s); veil(s, a);
  const CX = (v.x0 + v.x1) / 2, CY = (v.y0 + v.y1) / 2 + 10;
  const pw = Math.min(v.VW - 60, pw0), ph = Math.min(v.VH - 70, ph0), px = CX - pw / 2, py = CY - ph / 2;
  const g = s.add.graphics(); board(g, px, py, pw, ph);
  const c = s.add.container(0, 0); c.add(g);
  const r = ribbon(s, CX, py - 8, Math.min(pw - 60, 340), 46, rp, title, 26); c.add(r.g); c.add(r.t);
  c.setScale(0.9).setAlpha(0).setPosition(CX * 0.1, CY * 0.1);
  s.tweens.add({ targets: c, scale: 1, alpha: 1, x: 0, y: 0, duration: 220, ease: 'Back.out' });
  return { CX, CY, pw, ph, px, py, g, c };
}

/** Seconde chance après un échec : continuer contre des Bzz, ou abandonner. */
export class ContinueScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Continue'); }
  create(d: { title: string; sub: string; left: string; n: number; timeout: boolean; onYes: () => void; onNo: () => void }) {
    const { CX, py, pw, ph, g, c } = popup(this, 'MISSION ÉCHOUÉE', PAL.red, 640, 380, 0.78);
    c.add(hd(this, CX, py + 44, d.title, 20, '#ff9fab'));
    c.add(text(this, CX, py + 68, d.sub, 15, '#e4def9', { wordWrap: { width: pw - 80 } }));
    well(g, CX - pw / 2 + 30, py + 88, pw - 60, 96, 16, 0x2a2270);
    c.add(hd(this, CX, py + 108, 'Si près du but…', 18));
    c.add(hd(this, CX, py + 138, d.left, 17, '#ffe27a', { wordWrap: { width: pw - 100 }, align: 'center' }).setOrigin(0.5, 0));
    const price = CONTINUE_PRICE[Math.min(d.n, CONTINUE_PRICE.length - 1)];
    c.add(text(this, CX, py + 206, d.timeout ? '+20 secondes pour finir' : 'Reprends là où tu en étais, avec 2 vies', 15, '#9de8ff'));
    // Pas de boutique en plein niveau : sans assez de Bzz, le bouton est grisé.
    const ok = save.gems >= price;
    const yes = () => { if (ok && spend(price)) { sfx.play('power'); this.scene.stop(); d.onYes(); } else sfx.play('miss'); };
    const b = gbtnIco(this, CX + 90, py + ph - 70, 300, 60, `CONTINUER · ${bz(price)}`, ok ? PAL.green : PAL.grey, yes, 22);
    c.add(b.c); if (ok) this.tweens.add({ targets: b.c, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    c.add(hd(this, CX + 90, py + ph - 28, ok ? `Tu as ${bz(save.gems)} Bzz` : `Pas assez de Bzz (tu en as ${bz(save.gems)})`, 13, ok ? '#d9d3ff' : '#ff9fab'));
    c.add(gbtn(this, CX - 170, py + ph - 70, 160, 52, 'Abandonner', PAL.red, () => { this.scene.stop(); d.onNo(); }, 15).c);
  }
}

/** Pause en partie : reprendre, recommencer, quitter. En ligne, la partie continue derrière. */
export class PauseScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Pause'); }
  create(d: { name: string; obj: string; online: boolean; onResume: () => void; onRestart?: () => void; onQuit: () => void }) {
    const { CX, py, pw, ph, g, c } = popup(this, 'PAUSE', PAL.yellow, 560, 350);
    c.add(hd(this, CX, py + 50, d.name, 20));
    well(g, CX - pw / 2 + 30, py + 72, pw - 60, 64, 14, 0x2a2270);
    c.add(text(this, CX, py + 104, d.obj, 14, '#e4def9', { wordWrap: { width: pw - 90 } }));
    if (d.online) c.add(hd(this, CX, py + 152, 'En ligne, la partie continue pendant la pause.', 13, '#ff9fab'));
    const close = (f: () => void) => { this.scene.stop(); f(); };
    c.add(gbtn(this, CX, py + ph - 116, 300, 60, 'REPRENDRE', PAL.green, () => close(d.onResume), 24).c);
    const y2 = py + ph - 46;
    if (d.onRestart) {
      c.add(gbtn(this, CX - 110, y2, 200, 48, 'Recommencer', PAL.blue, () => close(d.onRestart!), 16).c);
      c.add(gbtn(this, CX + 110, y2, 200, 48, d.online ? 'Quitter la salle' : 'Quitter', PAL.red, () => close(d.onQuit), 16).c);
    } else c.add(gbtn(this, CX, y2, 240, 48, d.online ? 'Quitter la salle' : 'Quitter le niveau', PAL.red, () => close(d.onQuit), 16).c);
    this.input.keyboard?.once('keydown-ESC', () => close(d.onResume));
  }
}

/** Plus de vies : attendre, regarder une pub (+1) ou payer le plein en Bzz. */
export class LivesScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Lives'); }
  create(d: { from: string; onReady?: () => void }) {
    const k = lives(), full = k >= MAX_LIVES;
    const { CX, py, pw, ph, g, c } = popup(this, full ? 'VIES AU MAX' : k ? 'TES VIES' : 'PLUS DE VIES !', PAL.red, 600, full && !d.onReady ? 230 : 380, 0.9);
    const close = (ready = false) => {
      this.scene.stop(); this.scene.resume(d.from); this.scene.get(d.from).events.emit('shopClosed');
      if (ready && d.onReady) d.onReady();
    };
    c.add(closeIn(this, CX - pw / 2, py, pw, () => close(false)).c);
    // sortie de secours : retour au menu quoi qu'il arrive
    if (d.from !== 'Menu') c.add(gbtn(this, CX - pw / 2 + 112, py + ph - 36, 190, 44, 'Retour au menu', PAL.grey, () => { this.scene.stop(); this.scene.stop(d.from); this.scene.start('Menu'); }, 15).c);
    well(g, CX - 170, py + 40, 340, 74, 18, 0x2a2270);
    c.add(glowAt(this, CX, py + 77, 420, 140, 0xff5d73, 0.35));
    for (let i = 0; i < MAX_LIVES; i++) {
      const h = c.add(fit(this.add.image(CX + (i - 2) * 62, py + 77, 'heart'), 48).setAlpha(i < k ? 1 : 0.25)) as unknown as Phaser.GameObjects.Image;
      if (i < k) this.tweens.add({ targets: h, scale: h.scale * 1.1, duration: 500, delay: i * 90, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const timer = hd(this, CX, py + 138, '', 19); c.add(timer);
    const upd = () => {
      timer.setText(lives() >= MAX_LIVES ? 'Tu as toutes tes vies !' : `Prochaine vie dans ${fmt(nextIn())}`);
      if (lives() !== k) this.scene.restart(d);
    };
    upd(); this.time.addEvent({ delay: 1000, loop: true, callback: upd });
    c.add(text(this, CX, py + 164, 'Une vie revient toutes les 20 min', 13, '#d9d3ff'));
    if (!full) {
      const bw = (pw - 80) / 2, by = py + ph - 80;
      c.add(gbtn(this, CX - bw / 2 - 10, by, bw, 60, 'PUB · +1 VIE', PAL.blue, () => this.ad(() => { addLife(1); sfx.play('power'); close(true); }), 19).c);
      c.add(gbtnIco(this, CX + bw / 2 + 10, by, bw, 60, `LE PLEIN · ${bz(REFILL_PRICE)}`, PAL.green, () => {
        if (spend(REFILL_PRICE)) { addLife(MAX_LIVES); sfx.play('coin'); close(true); }
        else { this.scene.launch('Shop', { from: 'Lives', tab: 'gems', need: REFILL_PRICE }); this.scene.pause(); }
      }, 18).c);
      c.add(hd(this, CX + bw / 2 + 10, by + 44, `Tu as ${bz(save.gems)} Bzz`, 12, '#d9d3ff'));
    } else if (d.onReady) c.add(gbtn(this, CX, py + ph - 70, 260, 60, 'JOUER', PAL.green, () => close(true), 24).c);
    this.events.on('shopClosed', () => this.scene.restart(d));
  }

  /** Pub simulée : 5 secondes d'écran « publicité ». */
  private ad(done: () => void) {
    const v = this.add.container(0, 0).setDepth(50);
    const vw = view(this);
    const g = this.add.graphics(); new Painter(g).rect(vw.x0, vw.y0, vw.VW, vw.VH, 0x000000, 1); v.add(g);
    v.add(this.add.zone(vw.x0, vw.y0, vw.VW, vw.VH).setOrigin(0).setInteractive());
    const cx = (vw.x0 + vw.x1) / 2, cy = (vw.y0 + vw.y1) / 2;
    v.add(hd(this, cx, cy - 50, 'PUBLICITÉ', 34));
    v.add(text(this, cx, cy - 10, '(démo : pas de vraie pub)', 15, '#a9a4cf'));
    const c = hd(this, cx, cy + 60, '5', 52, '#ffe27a'); v.add(c);
    let n = 5;
    this.time.addEvent({ delay: 1000, repeat: 4, callback: async () => {
      n--; c.setText(String(n));
      if (n <= 0 && await watchAd()) { v.destroy(); done(); }
    } });
  }
}

/** Roue du jour : un tirage gratuit par jour (bonus ou Bzz). */
export class WheelScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Wheel'); }
  create(d: { from: string }) {
    const v = centerCam(this); veil(this, 0.88);
    const CX = (v.x0 + v.x1) / 2, CY = (v.y0 + v.y1) / 2;
    const pw = Math.min(v.VW - 60, 900), ph = Math.min(v.VH - 40, 520), px = CX - pw / 2, py = CY - ph / 2;
    const pg = this.add.graphics();
    board(pg, px, py + 14, pw, ph - 14);
    const close = () => { this.scene.stop(); this.scene.resume(d.from); this.scene.get(d.from).events.emit('shopClosed'); };
    closeIn(this, px, py + 14, pw, close);

    // ---- La roue
    const R = Math.min(ph * 0.34, 180), cx = px + 40 + R + 14, cy = CY + 16, n = WHEEL.length, seg = Math.PI * 2 / n;
    const rays = this.add.container(cx, cy), rg = this.add.graphics();
    for (let i = 0; i < 18; i++) { const a = i * Math.PI * 2 / 18; rg.fillStyle(0xffd166, i % 2 ? 0.05 : 0.1).slice(0, 0, R + 70, a, a + Math.PI / 18).fillPath(); }
    rays.add(rg);
    this.tweens.add({ targets: rays, rotation: Math.PI * 2, duration: 40000, repeat: -1 });
    const glow = this.add.graphics(); glow.fillStyle(0xffd166, 0.12).fillCircle(cx, cy, R + 34); glow.fillStyle(0x000000, 0.4).fillCircle(cx, cy + 10, R + 18);
    const wheel = this.add.container(cx, cy);
    const g = this.add.graphics(); wheel.add(g);
    WHEEL.forEach((s, i) => {
      const a0 = i * seg - Math.PI / 2, a1 = a0 + seg;
      g.fillStyle(s.c).slice(0, 0, R, a0, a1).fillPath();
      g.fillStyle(0xffffff, 0.1).slice(0, 0, R, a0, a0 + seg / 2).fillPath();
      g.fillStyle(0x000000, 0.18).slice(0, 0, R * 0.36, a0, a1).fillPath();
    });
    g.lineStyle(3, 0xffe7a3, 0.9);
    WHEEL.forEach((_, i) => { const a = i * seg - Math.PI / 2; g.lineBetween(Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * R, Math.sin(a) * R); });
    WHEEL.forEach((s, i) => {
      const a = (i + 0.5) * seg - Math.PI / 2, rx = Math.cos(a), ry = Math.sin(a);
      const ic = this.add.image(rx * R * 0.72, ry * R * 0.72, s.id ? 'b_' + s.id : 'globule').setScale(s.id ? 1 : 1.35).setRotation(a + Math.PI / 2);
      const t = text(this, rx * R * 0.48, ry * R * 0.48, s.gems ? bz(s.gems) : '', s.gems && s.gems >= 1000 ? 17 : 20, T.white, { fontFamily: NUM, stroke: '#1a1530', strokeThickness: 5 }).setRotation(a + Math.PI / 2);
      wheel.add([ic, t]);
    });
    // Jante dorée + ampoules
    const rim = this.add.graphics();
    rim.lineStyle(24, 0x1a1530).strokeCircle(cx, cy, R + 10);
    rim.lineStyle(20, GOLD_DARK).strokeCircle(cx, cy, R + 9);
    rim.lineStyle(5, 0xffe7a3, 0.9).strokeCircle(cx, cy, R + 4);
    rim.lineStyle(2, 0x1a1530, 0.8).strokeCircle(cx, cy, R);
    const bulbs = Array.from({ length: 20 }, (_, i) => {
      const a = i * Math.PI / 10;
      return this.add.circle(cx + Math.cos(a) * (R + 9), cy + Math.sin(a) * (R + 9), 5.5, 0xfff6c8).setStrokeStyle(1.5, 0x5a3d0c);
    });
    let blink = 0, fast = false;
    const lights = () => { blink++; bulbs.forEach((b, i) => { const on = fast ? blink % 2 === 0 : (i + blink) % 2 === 0; b.setFillStyle(on ? 0xfff6c8 : 0x8a6420); b.setScale(on ? 1.15 : 0.9); }); };
    lights(); this.time.addEvent({ delay: 380, loop: true, callback: () => { if (!fast) lights(); } });
    // Moyeu
    const hub = this.add.graphics();
    hub.fillStyle(0x000000, 0.35).fillCircle(cx, cy + 4, 36); hub.fillStyle(0x1a1530).fillCircle(cx, cy, 36);
    hub.fillStyle(GOLD_DARK).fillCircle(cx, cy, 32); hub.fillStyle(C.gold).fillCircle(cx, cy - 2, 29); hub.fillStyle(0xfff1b8, 0.5).fillEllipse(cx - 8, cy - 14, 22, 10);
    const mos = this.add.image(cx, cy - 1, 'mosq_a0').setScale(1);
    this.tweens.add({ targets: mos, y: cy - 4, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Pointeur
    const PR = Math.PI / 2, ptr = this.add.container(cx + R + 16, cy).setRotation(PR), pt = this.add.graphics();
    pt.fillStyle(0x000000, 0.35).fillTriangle(-17, -14, 17, -14, 0, 30);
    pt.fillStyle(0x1a1530).fillTriangle(-17, -18, 17, -18, 0, 26);
    pt.fillStyle(C.gold).fillTriangle(-13, -15, 13, -15, 0, 20);
    pt.fillStyle(0x1a1530).fillCircle(0, -14, 11); pt.fillStyle(0xd0142f).fillCircle(0, -14, 8); pt.fillStyle(0xffffff, 0.6).fillCircle(-3, -17, 3);
    ptr.add(pt);

    // ---- Colonne droite : carte des lots + action (même grammaire que les autres fenêtres)
    const rx0 = cx + R + 62, rw = px + pw - 36 - rx0, RX = rx0 + rw / 2;
    ribbon(this, CX, py + 14, Math.min(360, pw - 200), 52, PAL.yellow, 'Roue du jour', 30);
    const bh = 52, btnY = py + ph - 40, cardY = py + 80, cardH = btnY - bh / 2 - 22 - cardY;
    const side = this.add.container(0, 0), sg = this.add.graphics(); side.add(sg);
    card3(sg, rx0, cardY, rw, cardH, PAL.purple, { face: 0x3d3399 });
    side.add(cap(this, RX, cardY + 20, '1 tour gratuit par jour', '#c8c0ff', 13).setOrigin(0.5));
    // Gros lot : creux doré sous le titre
    const jy = cardY + 36, jh = 38;
    well(sg, rx0 + 12, jy, rw - 24, jh, 12, 0x2a2270);
    sg.lineStyle(2, 0xffcc33, 0.55).strokeRoundedRect(rx0 + 12, jy, rw - 24, jh, 12);
    const jc = fit(this.add.image(0, jy + jh / 2, 'globule'), 28);
    const jl = cap(this, 0, jy + jh / 2, 'Gros lot', '#c8c0ff', 13).setOrigin(0, 0.5);
    const jv = hd(this, 0, jy + jh / 2 - 1, `${bz(Math.max(...WHEEL.map(w => w.gems ?? 0)))} Bzz`, 19, '#ffd166').setOrigin(0, 0.5);
    const jW = jc.displayWidth + 8 + jl.width + 8 + jv.width; let jx = RX - jW / 2;
    jc.x = jx + jc.displayWidth / 2; jx += jc.displayWidth + 8; jl.x = jx; jx += jl.width + 8; jv.x = jx;
    side.add([jc, jl, jv]);
    this.tweens.add({ targets: jc, angle: { from: -10, to: 10 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const cols = 4, gap = 7, gx0 = rx0 + 12, tw = (rw - 24 - gap * (cols - 1)) / cols, gy0 = jy + jh + 14;
    const avail = cardY + cardH - 14 - gy0, th = Math.min(tw * 1.1, (avail - gap) / 2);
    const gy = gy0 + (avail - (th * 2 + gap)) / 2;
    const tiles: Phaser.GameObjects.Graphics[] = [];
    const jackI = WHEEL.reduce((m, s, i) => ((s.gems ?? 0) > (WHEEL[m].gems ?? 0) ? i : m), 0);
    WHEEL.forEach((s, i) => {
      const x = gx0 + (i % cols) * (tw + gap), y = gy + Math.floor(i / cols) * (th + gap), lg = this.add.graphics();
      const dk = Phaser.Display.Color.IntegerToColor(s.c).darken(25).color, lt = Phaser.Display.Color.IntegerToColor(s.c).lighten(18).color;
      if (i === jackI) { const gl = glowAt(this, x + tw / 2, y + th / 2, tw * 1.9, th * 1.9, 0xffcc33, 0.55); side.add(gl); this.tweens.add({ targets: gl, alpha: 0.2, duration: 800, yoyo: true, repeat: -1 }); }
      bevel(lg, x, y, tw, th - 4, 11, [s.c, dk, lt], 4); tiles.push(lg);
      const im = fit(this.add.image(x + tw / 2, y + th * 0.38, s.id ? 'b_' + s.id : 'globule'), Math.min(tw, th) * 0.52);
      const lb = hd(this, x + tw / 2, y + th * 0.72, s.gems ? bz(s.gems) : `×${s.n ?? 1}`, 15);
      side.add([lg, im, lb]);
    });

    if (!wheelReady()) {
      // Bouton gris « minuteur » : même place et même taille que TOURNER
      const left = () => Math.max(0, (today() + 1) * 86400000 + new Date().getTimezoneOffset() * 60000 - Date.now());
      const f2 = (n: number) => String(Math.floor(n)).padStart(2, '0');
      const lab = () => { const l = left() / 1000; return `${f2(l / 3600)}:${f2((l / 60) % 60)}:${f2(l % 60)}`; };
      const wait = gbtn(this, RX, btnY, rw, bh, lab(), PAL.grey, () => {
        this.tweens.killTweensOf(wait.c); wait.c.x = RX;
        this.tweens.add({ targets: wait.c, x: RX + 6, duration: 50, yoyo: true, repeat: 3, onComplete: () => (wait.c.x = RX) });
      }, 22);
      const ck = chip(this, -rw / 2 + 74, -bh / 2 - 6, 'PROCHAIN TOUR', PAL.blue, 13); wait.c.add([ck.g, ck.t]);
      const ci = this.add.graphics(); clockIcon(ci, 0, -3, 10, 0xffffff); wait.c.add(ci);
      const place = () => { ci.x = -wait.t.width / 2 - 18; wait.t.x = 12; };
      place();
      this.time.addEvent({ delay: 1000, loop: true, callback: () => { wait.t.setText(lab()); place(); } });
      wheel.setAlpha(0.85);
      return;
    }
    let spun = false;
    const go = () => {
      if (spun) return; spun = true; spin.c.setVisible(false);
      const k = pickWheel();
      const end = PR - (k + 0.5) * seg + Math.PI * 2 * 6;
      save.wheel = today(); persist();
      let last = 0;
      this.tweens.add({ targets: wheel, rotation: end, duration: 4600, ease: 'Cubic.out',
        onUpdate: () => {
          const s = Math.floor((wheel.rotation + seg / 2) / seg);
          if (s !== last) { last = s; sfx.play('click'); this.tweens.killTweensOf(ptr); ptr.rotation = PR - 0.35; this.tweens.add({ targets: ptr, rotation: PR, duration: 140, ease: 'Back.out' }); }
        },
        onComplete: () => {
          const r = WHEEL[k]; sfx.play('coin'); fast = true;
          this.time.addEvent({ delay: 120, repeat: 16, callback: lights });
          // Case gagnante : cadre doré qui clignote (dans la roue, donc pile sous le pointeur)
          const a0 = k * seg - Math.PI / 2, a1 = a0 + seg, rin = 34, rout = R - 3, hl = this.add.graphics();
          const outline = (w: number, c: number) => {
            hl.lineStyle(w, c, 1).beginPath();
            hl.moveTo(Math.cos(a0) * rin, Math.sin(a0) * rin); hl.lineTo(Math.cos(a0) * rout, Math.sin(a0) * rout);
            hl.arc(0, 0, rout, a0, a1); hl.lineTo(Math.cos(a1) * rin, Math.sin(a1) * rin);
            hl.arc(0, 0, rin, a1, a0, true); hl.closePath().strokePath();
          };
          hl.fillStyle(0xffffff, 0.22).slice(0, 0, rout, a0, a1).fillPath();
          outline(11, OUT); outline(6, 0xffd23f); outline(2, 0xfff6c8);
          wheel.add(hl);
          this.tweens.add({ targets: hl, alpha: 0.25, duration: 240, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          let label: string, icon: string;
          if (r.gems) { save.gems += r.gems; persist(); label = `+${bz(r.gems)} Bzz`; icon = 'globule'; }
          else { give(r.id!, r.n); label = `+${r.n} ${BOOSTERS.find(b => b.id === r.id)!.name}`; icon = 'b_' + r.id; }
          side.setVisible(false);
          // Carte « gain » : même emplacement que la carte des lots
          const card = this.add.container(RX, cardY + cardH / 2), cg = this.add.graphics();
          card3(cg, -rw / 2, -cardH / 2, rw, cardH, PAL.yellow, { face: 0x3d3399 });
          const gl = glowAt(this, 0, -6, rw * 0.9, cardH * 0.9, 0xffcc33, 0.5);
          const im = fit(this.add.image(0, -4, icon), Math.min(110, cardH * 0.5)), s0 = im.scale; im.setScale(0);
          const t = hd(this, 0, cardH / 2 - 30, label, 24, '#7dffa8');
          if (t.width > rw - 30) t.setScale((rw - 30) / t.width);
          card.add([cg, gl, im, hd(this, 0, -cardH / 2 + 24, 'TU GAGNES !', 22, '#ffd166'), t]).setScale(0.6).setAlpha(0);
          this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 360, ease: 'Back.out' });
          this.tweens.add({ targets: im, scale: s0, duration: 500, delay: 150, ease: 'Back.out' });
          this.tweens.add({ targets: gl, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 });
          this.confetti(RX, cardY + cardH / 2);
          gbtn(this, RX, btnY, rw, bh, 'Super !', PAL.green, close);
        } });
    };
    const spin = gbtn(this, RX, btnY, rw, bh, 'TOURNER', PAL.green, go, 26);
    // On peut aussi lancer la roue en la touchant ou en la balayant du doigt
    this.add.zone(cx, cy, R * 2, R * 2).setInteractive({ hitArea: new Phaser.Geom.Circle(R, R, R), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true })
      .on('pointerup', () => { sfx.unlock(); go(); });
    const gk = chip(this, rw / 2 - 48, -bh / 2 - 6, 'GRATUIT', PAL.red, 13); spin.c.add([gk.g, gk.t]);
    this.tweens.add({ targets: spin.c, scale: 1.05, duration: 550, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Pluie de confettis. */
  private confetti(x: number, y: number) {
    const cols = [0xffd166, 0xff5d73, 0x7dffa8, 0x9be7ff, 0xb36bff, 0xffffff];
    for (let i = 0; i < 46; i++) {
      const r = this.add.rectangle(x, y, 6 + Math.random() * 5, 9 + Math.random() * 6, cols[i % cols.length]).setDepth(40);
      const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 170;
      this.tweens.add({ targets: r, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6 + 140 + Math.random() * 120, angle: Math.random() * 720 - 360,
        alpha: 0, duration: 1200 + Math.random() * 700, ease: 'Cubic.out', onComplete: () => r.destroy() });
    }
  }
}
