import Phaser from 'phaser';
import { W, T, C, NUM, FONT } from '../config';
import { CosFx } from '../game/cosfx';
import { TxtPool } from '../game/pools';
import { celebrate } from '../celebrate';
import { drawChest } from '../chestArt';
import { centerCam, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { bz, text, panel, button, SECONDARY } from '../ui';
import { lives, nextIn, fmt, addLife, watchAd, MAX_LIVES, REFILL_PRICE } from '../lives';
import { liveAntennae } from '../antenna';
import { mosKey, SEASON, passState, starsHave, NEED, ITEMS, RARITY, locked, checkQuests, owned, equipped, equip, buy, item, dailyOffers, buyOffer, msToMidnight, type Item, type Kind, type Offer } from '../cosmetics';
import { preview } from '../stylePreview';
import { BOOSTERS, PACKS, WHEEL, CONTINUE_PRICE, purchase, buyBooster, bundlePrice, isUnlocked, count, spend, give, today, wheelReady, pickWheel, type BId, type Pack } from '../boosters';

/* ======================================================================
 * Fenêtres posées par-dessus une autre scène (qui est mise en pause) :
 * boutique, seconde chance, roue du jour. Petit utilitaire « porte-monnaie ».
 * ==================================================================== */

/** Pastille Bzz cliquable (ouvre la boutique). Renvoie une fonction de mise à jour. */
export function wallet(scene: Phaser.Scene, x: number, y: number) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics(); const p = new Painter(g);
  const t = text(scene, 6, 0, '', 21, T.white, { fontFamily: NUM }).setOrigin(0, 0.5);
  const draw = () => {
    t.setText(bz(save.gems)); const w = t.width + 76;
    g.clear(); p.rrect(-w / 2 - 3, -21, w + 6, 42, 20, C.ink); p.rrect(-w / 2, -18, w, 36, 17, C.panel2);
    ic.x = -w / 2 + 20; t.x = ic.x + 18; plus.x = w / 2 - 17; pg.clear(); new Painter(pg).circle(plus.x, 0, 12, 0x7dffa8);
  };
  const ic = scene.add.image(0, 0, 'globule');
  const pg = scene.add.graphics();
  const plus = text(scene, 0, -1, '+', 20, '#1a1530', { stroke: undefined, strokeThickness: 0, fontStyle: 'bold' });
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
  g.clear(); p.rrect(-w / 2 - 3, -21, w + 6, 42, 20, C.ink); p.rrect(-w / 2, -18, w, 36, 17, C.panel2);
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
export type ShopTab = 'gems' | 'boosters' | 'style' | 'offers';
export function openShop(scene: Phaser.Scene, tab: ShopTab = 'gems', need = 0) {
  scene.scene.launch('Shop', { from: scene.scene.key, tab, need });
  scene.scene.pause();
}

function veil(scene: Phaser.Scene, a = 0.86) {
  const v = view(scene);
  const g = scene.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, a);
  scene.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive(); // bloque les clics dessous
  return v;
}

export class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }
  private tabsC?: Phaser.GameObjects.Container; private drawTabs = () => {}; private from = ''; private tab: ShopTab = 'gems'; private need = 0;
  private kind: Kind = 'skin'; private sel: Item | null = null; private page = -1;
  private body: Phaser.GameObjects.Container | null = null;
  private bal!: Phaser.GameObjects.Text; private balIc!: Phaser.GameObjects.Image;

  create(d: { from: string; tab: ShopTab; need: number; kind?: Kind }) {
    if (d.kind) this.kind = d.kind; this.page = -1;
    this.events.off('shopClosed');
    this.from = d.from; this.tab = d.tab; this.need = d.need || 0;
    centerCam(this); veil(this);
    panel(this, 40, 60, W - 80, 840, C.panel, C.gold);
    text(this, W / 2, 104, 'BOUTIQUE', 32, T.gold);
    this.balIc = this.add.image(W / 2 - 40, 146, 'globule');
    this.bal = text(this, W / 2 - 20, 146, '', 22, T.white, { fontFamily: NUM }).setOrigin(0, 0.5);
    const tabs: [ShopTab, string][] = [['gems', 'BZZ'], ['boosters', 'BONUS'], ['style', 'STYLE'], ['offers', 'OFFRES']];
    this.drawTabs = () => { this.tabsC?.destroy(); this.tabsC = this.add.container(0, 0);
      tabs.forEach(([k, label], i) => this.tabsC!.add(button(this, W / 2 - 177 + i * 118, 196, label, () => { this.tab = k; this.sel = null; this.render(); }, { w: 110, h: 44, size: 17, ...(this.tab === k ? {} : SECONDARY) }))); };
    button(this, W / 2, 858, 'Fermer', () => this.close(), { w: 200, h: 48, size: 18, ...SECONDARY });
    this.input.keyboard?.once('keydown-ESC', () => this.close());
    this.events.on('shopClosed', () => this.render());
    this.render();
  }

  private close() {
    this.scene.stop();
    const f = this.scene.get(this.from); this.scene.resume(this.from); f.events.emit('shopClosed');
  }

  private render() {
    if (this.detail && !this.detail.active) this.detail = null;
    this.drawTabs(); this.body?.destroy(); const c = this.body = this.add.container(0, 0);
    this.bal.setText(this.tab === 'gems' && this.need > save.gems ? `${bz(save.gems)} Bzz · il t’en manque ${bz(this.need - save.gems)}` : `${bz(save.gems)} Bzz`).setColor(this.tab === 'gems' && this.need > save.gems ? T.rose : T.white);
    this.bal.x = W / 2 - this.bal.width / 2 + 16; this.balIc.x = this.bal.x - 22;
    const add = <O extends Phaser.GameObjects.GameObject>(o: O) => { c.add(o); return o; };
    const row = (y: number, h = 76) => { const g = add(this.add.graphics()); const p = new Painter(g); p.rrect(64, y - h / 2, W - 128, h, 12, C.panel2); return p; };
    if (this.tab === 'style') return this.renderStyle(add);
    if (this.tab === 'offers') return this.renderOffers(add);
    if (this.tab === 'gems') {
      // Rangées avec un vrai espace entre elles : l'étiquette (« POPULAIRE »…) se pose dans cet espace, jamais sur la carte du dessus.
      let top = 252;
      // Bzz Pass en tête : c'est l'achat qu'on veut pousser (petit prix, récompenses toute la saison).
      if (!passState().premium) {
        const h = 76, cy = top + h / 2, g = add(this.add.graphics()), P = new Painter(g);
        P.rrect(62, top - 2, W - 124, h + 4, 13, C.gold); P.rrect(65, top + 1, W - 130, h - 2, 11, 0x2a2140);
        add(this.add.image(104, cy, 'crown').setScale(1.6));
        add(text(this, 132, cy - 13, 'Bzz Pass', 24, T.gold, { fontFamily: NUM }).setOrigin(0, 0.5));
        add(text(this, 132, cy + 14, `${SEASON.name.replace('Saison 1 · ', 'Saison ')} · 30 récompenses`, 14, T.white, { align: 'left' }).setOrigin(0, 0.5));
        add(button(this, W - 136, cy, SEASON.price, () => this.openPass(), { w: 132, h: 48, size: 24, fill: 0xffd166, shadow: 0xb08a2a, font: NUM }));
        top += h + 14;
      }
      for (const pk of PACKS) {
        if (pk.once && save.bought[pk.id]) continue;
        const big = pk.id === 'starter', h = big ? 100 : 60, cy = top + h / 2, y = big ? top + 32 : cy;
        row(cy, h);
        if (big) {
          // Toute la carte du pack Débutant ouvre son détail (le bouton prix reste au-dessus et achète directement).
          add(this.add.zone(64, top, W - 128, h).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => { sfx.play('click'); this.openPack(pk); });
          add(text(this, W - 136, top + 78, 'Voir le détail ›', 14, T.sky));
        }
        add(this.add.image(104, y, 'globule').setScale(pk.gems >= 1000 ? 1.6 : pk.gems >= 300 ? 1.45 : pk.gems >= 140 ? 1.35 : pk.gems >= 60 ? 1.2 : 1.1));
        const amt = add(text(this, 132, y - 11, `${bz(pk.gems)} Bzz`, 22, T.white, { fontFamily: NUM }).setOrigin(0, 0.5));
        if (pk.tag) add(text(this, amt.x + amt.width + 10, y - 11, pk.tag, 11, T.green, { fontFamily: NUM, backgroundColor: '#1f3a2c', padding: { x: 5, y: 2 }, stroke: undefined, strokeThickness: 0 }).setOrigin(0, 0.5));
        const extra = pk.once ? `${pk.name} · une seule fois` : [pk.bonus ? `+${pk.bonus} offerts` : pk.name, pk.items ? `+${Object.values(pk.items)[0]} de chaque bonus`.replace(' bonus', pk.bonus! >= 400 ? '' : ' bonus') : ''].filter(Boolean).join(' · ');
        add(text(this, 132, y + 13, extra, 14, pk.bonus ? T.green : T.dim, { ...(pk.bonus ? { fontFamily: NUM } : {}), wordWrap: { width: 240 }, align: 'left' }).setOrigin(0, 0.5));
        if (big) { const ids = Object.keys(pk.items!) as BId[]; ids.forEach((id, i) => add(this.add.image(146 + i * 36, top + 76, 'b_' + id).setScale(0.58))); add(text(this, 146 + ids.length * 36 - 8, top + 76, '×2', 17, T.white, { fontFamily: NUM }).setOrigin(0, 0.5)); }
        add(button(this, W - 136, y, pk.price, async () => {
          if (await purchase(pk)) { sfx.play('coin'); this.toast(`+${bz(pk.gems + (pk.bonus || 0))} Bzz !`); this.render(); }
        }, { w: 132, h: 46, size: 22, fill: 0x7dffa8, shadow: 0x3fae6a, font: NUM }));
        top += h + 12;
      }
      add(text(this, W / 2, 818, 'Démo : les achats sont simulés, rien n’est débité.', 13, T.dim));
    } else {
      let y = 276;
      for (const b of BOOSTERS) {
        row(y, 84);
        const ok = isUnlocked(b.id);
        add(this.add.image(104, y, 'b_' + b.id).setAlpha(ok ? 1 : 0.35));
        add(text(this, 136, y - 22, b.name, 20, ok ? T.white : '#6b6596').setOrigin(0, 0.5));
        add(text(this, 136, y + 4, ok ? b.short : `Débloqué après ${b.need} missions`, 14, ok ? T.dim : '#6b6596', { align: 'left', wordWrap: { width: 196 } }).setOrigin(0, 0.5));
        if (ok) add(text(this, 136, y + 28, `En stock : ${count(b.id)}`, 15, T.ice).setOrigin(0, 0.5));
        if (ok) for (const [n, dx] of [[1, -96], [3, -6]] as const) {
          const price = bundlePrice(b.id, n);
          add(button(this, W - 120 + dx, y, `×${n}\n${bz(price)}`, () => {
            if (buyBooster(b.id, n)) { sfx.play('coin'); this.toast(`+${n} ${b.name}`); this.render(); }
            else { this.need = price; this.tab = 'gems'; this.render(); }
          }, { w: 84, h: 62, size: 19, font: NUM, ...(n === 3 ? { fill: C.gold } : SECONDARY) }));
        }
        y += 92;
      }
      add(text(this, W / 2, 812, 'Lot de 3 : tu paies 2,5', 17, T.dim, { fontFamily: NUM }));
    }
  }

  /** Onglet STYLE : sous-catégories, grille de cartes, détail de l'objet choisi. */
  private renderStyle(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O) {
    for (const i of checkQuests()) this.toast('Défi réussi : ' + i.name + ' !');
    const cats: [Kind, string][] = [['skin', 'Moustiques'], ['trail', 'Traînées'], ['crack', 'Craquages'], ['win', 'Victoires'], ['chest', 'Coffres']];
    cats.forEach(([k, label], i) => add(button(this, W / 2 + (i - 2) * 94, 246, label, () => { this.kind = k; this.sel = null; this.page = -1; this.render(); }, { w: 90, h: 36, size: 13, ...(this.kind === k ? { fill: C.gold } : SECONDARY) })));
    const list = ITEMS.filter(i => i.kind === this.kind), eq = equipped(this.kind);
    if (!this.sel || this.sel.kind !== this.kind) this.sel = list.find(i => i.id === eq) || list[0];
    const cw = 146, ch = 112, x0 = W / 2 - cw - 8, PER = 9, pages = Math.ceil(list.length / PER);
    if (this.page < 0) this.page = Math.max(0, Math.floor(list.indexOf(this.sel!) / PER));
    this.page = Math.min(this.page, pages - 1);
    if (pages > 1) {
      const py = 706, go = (d: number) => { this.page = (this.page + d + pages) % pages; sfx.play('click'); this.render(); };
      add(button(this, W / 2 - 110, py, '‹', () => go(-1), { w: 56, h: 40, size: 22, ...SECONDARY }));
      add(button(this, W / 2 + 110, py, '›', () => go(1), { w: 56, h: 40, size: 22, ...SECONDARY }));
      add(text(this, W / 2, py, `${this.page + 1} / ${pages}`, 18, T.white, { fontFamily: NUM }));
    }
    list.slice(this.page * PER, this.page * PER + PER).forEach((it, n) => {
      const cx = x0 + (n % 3) * (cw + 8), cy = 336 + Math.floor(n / 3) * (ch + 8), R = RARITY[it.rarity], sel = this.sel === it, own = owned(it);
      const g = add(this.add.graphics()); const p = new Painter(g);
      p.rrect(cx - cw / 2 - 3, cy - ch / 2 - 3, cw + 6, ch + 6, 14, sel ? 0xffffff : R.color);
      p.rrect(cx - cw / 2, cy - ch / 2, cw, ch, 12, C.panel2);
      p.rrect(cx - cw / 2, cy + ch / 2 - 26, cw, 26, 10, R.color, 0.35);
      for (const o of preview(this, it, cx, cy - 14, 0.85)) add(o);
      const lk = !own && it.rarity !== 'pass' ? locked(it) : null, q = it.quest;
      const tag = it.id === eq ? 'ÉQUIPÉ' : own ? 'À toi' : it.rarity === 'pass' ? 'BZZ PASS' : q ? `DÉFI ${Math.min(q.cur(), q.max) >= 1000 ? Math.floor(q.cur() / 1000) + 'k' : Math.min(q.cur(), q.max)}/${q.max >= 1000 ? q.max / 1000 + 'k' : q.max}` : lk ? `${NEED[it.rarity]} ★` : bz(it.price);
      const coin = !own && it.rarity !== 'pass' && !lk;
      const tt = add(text(this, cx + (coin ? 10 : 0), cy + ch / 2 - 13, tag, 15, it.id === eq ? T.green : own ? T.white : q ? '#9dffbf' : lk ? '#8a84b0' : T.gold, { fontFamily: NUM }));
      if (coin) add(this.add.image(tt.x - tt.width / 2 - 12, tt.y, 'globule').setScale(0.6));
      if (!own) add(this.add.image(cx + cw / 2 - 16, cy - ch / 2 + 16, 'lock').setScale(0.5).setAlpha(0.8));
      const z = add(this.add.zone(cx, cy, cw, ch).setInteractive({ useHandCursor: true }));
      z.on('pointerup', () => { sfx.play('click'); this.sel = it; this.render(); this.openDetail(it); });
    });
    add(text(this, W / 2, pages > 1 ? 752 : 720, 'Touche un objet pour le voir en grand', 14, T.dim));
  }

  /* ---------- Fenêtre détail d'un cosmétique : aperçu animé en grand, infos, action ---------- */
  private detail: Phaser.GameObjects.Container | null = null; private detailStop: (() => void) | null = null;
  private closeDetail() { this.detailStop?.(); this.detailStop = null; this.detail?.destroy(); this.detail = null; }
  private openDetail(it: Item) {
    this.closeDetail();
    const c = this.detail = this.add.container(0, 0).setDepth(50), R = RARITY[it.rarity], own = owned(it), eq = it.id === equipped(it.kind);
    const v = view(this), bg = this.add.graphics(); c.add(bg);
    new Painter(bg).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, 0.82);
    const shield = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive(); c.add(shield);
    shield.on('pointerup', (pt: Phaser.Input.Pointer) => { const wp = this.cameras.main.getWorldPoint(pt.x, pt.y); if (wp.y < 130 || wp.y > 870 || wp.x < 34 || wp.x > W - 34) this.closeDetail(); });
    const g = this.add.graphics(), P = new Painter(g); c.add(g);
    const X0 = 40, Y0 = 136, PW = W - 80, PH = 728, sx = 64, sy = 186, sw = W - 128, sh = 330, cx = W / 2, cy = sy + sh / 2;
    P.rrect(X0 - 4, Y0 - 4, PW + 8, PH + 8, 20, R.color); P.rrect(X0, Y0, PW, PH, 17, C.panel);
    P.rrect(sx, sy, sw, sh, 14, 0x0d0a1c);
    for (let k = 0; k < 26; k++) { const h = (k * 7919) % 997; P.rect(sx + 10 + (h * 13) % (sw - 20), sy + 10 + (h * 31) % (sh - 20), 2, 2, 0xffffff, 0.25 + (k % 3) * 0.15); }
    P.rrect(sx, sy + sh - 40, sw, 40, 12, R.color, 0.18);
    const xb = button(this, X0 + PW - 30, Y0 + 26, '×', () => this.closeDetail(), { w: 44, h: 40, size: 22, ...SECONDARY }); c.add(xb);
    // Scène animée, découpée au cadre
    const stage = this.add.container(0, 0); c.add(stage);
    const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(sx, sy, sw, sh, 14);
    stage.setMask(mk.createGeometryMask());
    const fxg = this.add.graphics(), FP = new Painter(fxg), fx = new CosFx(); stage.add(fxg);
    const pool = new TxtPool(this, 51, o => stage.add(o));
    fx.skin = it.kind === 'skin' ? it.id : equipped('skin'); fx.trail = it.kind === 'trail' ? it.id : 'aucune'; fx.crackFx = it.kind === 'crack' ? it.id : '';
    let t0 = this.time.now, f = 0, lastFx = -9, stop: () => void = () => {};
    const flier = it.kind === 'skin' || it.kind === 'trail' || it.kind === 'crack';
    const skinId = it.kind === 'skin' ? it.id : equipped('skin');
    const mos = flier ? this.add.image(cx, cy, mosKey('a', 2, skinId)).setScale(it.kind === 'skin' ? 2.6 : 2.2) : null; if (mos) { stage.add(mos); liveAntennae(this, mos); }
    // Zoom autour du centre du cadre : les effets (pensés à l'échelle du jeu) deviennent bien lisibles.
    const z = it.kind === 'skin' ? 1.6 : it.kind === 'trail' ? 1.7 : 1; stage.setScale(z).setPosition(cx * (1 - z), cy * (1 - z));
    let cel: { stop: () => void } | null = null;
    if (it.kind === 'win') { const before = new Set(this.children.list); cel = celebrate(this, cx - 40, cy + 30, 4, it.id, equipped('skin')); for (const o of this.children.list.slice()) if (!before.has(o)) stage.add(o); }
    const ev = this.time.addEvent({ delay: 16, loop: true, callback: () => {
      const t = (this.time.now - t0) / 1000; f++; FP.clear(); pool.begin();
      if (mos) {
        let x = cx, y = cy;
        if (it.kind === 'skin') { x = cx + Math.sin(t * 0.9) * 70; y = cy - 6 + Math.sin(t * 1.8) * 22; fx.aura(FP, x, y, t); }
        else if (it.kind === 'trail') { x = cx + Math.sin(t * 1.4) * 100; y = cy - 4 + Math.sin(t * 2.8) * 42; }
        else { x = cx + Math.sin(t * 0.8) * 60; y = cy - 90 + Math.sin(t * 1.6) * 16; }
        const dx = Math.cos(t * (it.kind === 'trail' ? 1.4 : 0.9));
        mos.setPosition(x, y).setTexture(mosKey(f % 4 < 2 ? 'a' : 'b', 2, skinId)).setFlipX(dx < 0).setRotation(it.kind === 'skin' ? Math.sin(t * 1.8) * 0.12 : 0);
        fx.step(t, x, y, true);
        if (it.kind === 'skin' && t - lastFx > 2.2) { lastFx = t; fx.bite(x, y + 10); }
        if (it.kind === 'crack' && t - lastFx > 2.6) { lastFx = t; fx.crack(cx, cy + 120); }
      }
      if (it.kind === 'crack') { // un dormeur stylisé
        FP.ellipse(cx, cy + 128, 70, 18, 0x2a2140); FP.circle(cx - 44, cy + 112, 20, 0xf2c6a0); FP.rect(cx - 30, cy + 102, 92, 22, 0x6b7fd7);
        const z = (t * 0.8) % 1; FP.rect(cx - 30 + z * 30, cy + 70 - z * 40, 8, 2, 0xffffff, 1 - z);
      }
      if (it.kind === 'chest') {
        const ph = t % 4, open = ph < 2 ? 0 : ph < 2.4 ? (ph - 2) / 0.4 : ph < 3.4 ? 1 : 1 - (ph - 3.4) / 0.6;
        drawChest(fxg, cx, cy + 40, 4.2, it.id, 'or', open, t);
        if (ph > 2.3 && ph < 3.4) for (let k = 0; k < 8; k++) { const a = k * 0.785 + t, r = 60 + (ph - 2.3) * 90; FP.rect(cx + Math.cos(a) * r - 3, cy - 40 + Math.sin(a) * r * 0.6 - 3, 6, 6, 0xffd166, 1 - (ph - 2.3)); }
      }
      fx.draw(FP, pool, t); pool.end();
    } });
    this.detailStop = () => { ev.remove(); cel?.stop(); mk.destroy(); };
    // Infos
    const cat = ({ skin: 'Moustique', trail: 'Traînée', crack: 'Craquage', win: 'Victoire', chest: 'Coffre' } as const)[it.kind];
    c.add(text(this, cx, 556, it.name, 32, T.white, { fontFamily: FONT }));
    const chip = text(this, cx, 598, `${R.label.toUpperCase()}  ·  ${cat.toUpperCase()}`, 14, R.css, { fontFamily: NUM, backgroundColor: '#1d1838', padding: { x: 10, y: 5 } }); c.add(chip);
    c.add(text(this, cx, 642, it.desc, 17, T.dim, { wordWrap: { width: 440 } }));
    const why = !own && it.rarity !== 'pass' ? locked(it) : null, q = it.quest, by = 770;
    if (eq) { c.add(text(this, cx, 704, 'Équipé', 16, T.green, { fontFamily: NUM })); c.add(button(this, cx, by, 'ÉQUIPÉ ✓', () => {}, { w: 320, h: 64, size: 22, fill: 0x2f8a4a, shadow: 0x1f5a32 })); }
    else if (own) { c.add(text(this, cx, 704, 'Dans ta collection', 16, T.dim, { fontFamily: NUM })); c.add(button(this, cx, by, 'ÉQUIPER', () => { equip(it); sfx.play('power'); this.toast(it.name + ' équipé !'); this.render(); this.openDetail(it); }, { w: 320, h: 64, size: 24 })); }
    else if (it.rarity === 'pass') { c.add(text(this, cx, 704, 'Récompense du Bzz Pass', 16, T.rose, { fontFamily: NUM })); c.add(button(this, cx, by, 'VOIR LE BZZ PASS', () => { this.closeDetail(); this.openPass(); }, { w: 320, h: 64, size: 21, fill: 0xff5d73, shadow: 0xa8304a })); }
    else if (q) {
      const cur = Math.min(q.cur(), q.max), k = cur / q.max;
      c.add(text(this, cx, 700, `Défi : ${q.label}`, 16, '#9dffbf', { fontFamily: NUM }));
      P.rrect(cx - 180, by - 14, 360, 28, 14, 0x1d1838); P.rrect(cx - 180, by - 14, Math.max(28, 360 * k), 28, 14, 0x7dffa8);
      c.add(text(this, cx, by, `${bz(cur)} / ${bz(q.max)}`, 16, T.white, { fontFamily: NUM }));
    }
    else if (why) {
      c.add(text(this, cx, 704, `Il te faut ${NEED[it.rarity]} ★ de campagne (tu en as ${starsHave()})`, 15, T.rose, { fontFamily: NUM }));
      c.add(button(this, cx, by, bz(it.price), () => {}, { w: 320, h: 64, size: 26, font: NUM, icon: 'lock', iconScale: 0.7, fill: 0x4a4570, shadow: 0x2a2648, color: '#8a84b0' }));
    }
    else {
      const ok = save.gems >= it.price;
      c.add(text(this, cx, 704, ok ? `Tu as ${bz(save.gems)} Bzz` : `Il te manque ${bz(it.price - save.gems)} Bzz`, 15, ok ? T.dim : T.rose, { fontFamily: NUM }));
      c.add(button(this, cx, by, bz(it.price), () => {
        if (buy(it)) { sfx.play('coin'); this.toast(it.name + ' !'); this.render(); this.openDetail(it); }
        else { this.closeDetail(); this.need = it.price; this.tab = 'gems'; this.render(); }
      }, { w: 320, h: 64, size: 28, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 1 }));
    }
    c.add(text(this, cx, 830, 'Touche en dehors pour fermer', 13, '#6b6596'));
    c.setScale(0.92).setAlpha(0); this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 180, ease: 'Back.out' });
    // le zoom part du centre de l'écran
    c.setPosition(W / 2 * 0.08, 480 * 0.08); this.tweens.add({ targets: c, x: 0, y: 0, duration: 180, ease: 'Back.out' });
  }

  /** Détail d'un pack (Débutant) : ce qu'il y a dedans, ce que ça vaut, achat. */
  private openPack(pk: Pack) {
    this.closeDetail();
    const c = this.detail = this.add.container(0, 0).setDepth(50), v = view(this), cx = W / 2;
    const bg = this.add.graphics(); c.add(bg); new Painter(bg).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, 0.82);
    const shield = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive(); c.add(shield);
    shield.on('pointerup', (pt: Phaser.Input.Pointer) => { const wp = this.cameras.main.getWorldPoint(pt.x, pt.y); if (wp.y < 110 || wp.y > 890 || wp.x < 34 || wp.x > W - 34) this.closeDetail(); });
    const g = this.add.graphics(), P = new Painter(g); c.add(g);
    const X0 = 40, Y0 = 116, PW = W - 80, PH = 768;
    P.rrect(X0 - 4, Y0 - 4, PW + 8, PH + 8, 20, 0x7dffa8); P.rrect(X0, Y0, PW, PH, 17, C.panel);
    c.add(button(this, X0 + PW - 30, Y0 + 26, '×', () => this.closeDetail(), { w: 44, h: 40, size: 22, ...SECONDARY }));
    c.add(text(this, cx, Y0 + 42, pk.name, 30, T.white, { fontFamily: FONT }));
    c.add(text(this, cx, Y0 + 78, pk.once ? 'Une seule fois · pour bien démarrer' : 'Ce qu’il y a dedans', 15, T.green, { fontFamily: NUM }));
    // Les Bzz
    P.rrect(64, Y0 + 104, W - 128, 92, 14, 0x0d0a1c);
    const gl = this.add.image(120, Y0 + 150, 'globule').setScale(2); c.add(gl);
    this.tweens.add({ targets: gl, y: Y0 + 144, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    c.add(text(this, 160, Y0 + 136, `${bz(pk.gems + (pk.bonus || 0))} Bzz`, 30, T.gold, { fontFamily: NUM }).setOrigin(0, 0.5));
    c.add(text(this, 160, Y0 + 170, 'De quoi t’offrir tes premiers looks', 14, T.dim).setOrigin(0, 0.5));
    // Les bonus, un par ligne
    const items = Object.entries(pk.items || {}) as [BId, number][];
    let y = Y0 + 236, value = pk.gems + (pk.bonus || 0);
    c.add(text(this, 64, y - 12, 'BONUS', 13, T.dim, { fontFamily: NUM }).setOrigin(0, 0.5));
    y += 22;
    for (const [id, n] of items) {
      const b = BOOSTERS.find(x => x.id === id)!; value += b.price * n;
      c.add(this.add.image(92, y, 'b_' + id).setScale(0.7));
      c.add(text(this, 124, y - 10, b.name, 18, T.white).setOrigin(0, 0.5));
      c.add(text(this, 124, y + 12, b.kind === 'pre' ? `${b.short} · avant la mission` : `${b.short} · en pleine partie`, 13, T.dim, { align: 'left' }).setOrigin(0, 0.5));
      c.add(text(this, W - 72, y, `×${n}`, 22, T.green, { fontFamily: NUM }).setOrigin(1, 0.5));
      y += 54;
    }
    // Valeur et achat
    const by = Y0 + PH - 64;
    c.add(text(this, cx, by - 74, `Vaut ${bz(value)} Bzz en boutique`, 17, T.gold, { fontFamily: NUM }));
    c.add(text(this, cx, by - 48, 'Les bonus pas encore débloqués t’attendent dans ton stock.', 13, T.dim));
    c.add(button(this, cx, by, pk.price, async () => {
      if (await purchase(pk)) { sfx.play('coin'); this.closeDetail(); this.toast(`+${bz(pk.gems + (pk.bonus || 0))} Bzz !`); this.render(); }
    }, { w: 320, h: 64, size: 28, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a }));
    c.setScale(0.92).setAlpha(0); this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 180, ease: 'Back.out' });
    c.setPosition(W / 2 * 0.08, 480 * 0.08); this.tweens.add({ targets: c, x: 0, y: 0, duration: 180, ease: 'Back.out' });
  }

  /** Onglet OFFRES : 3 offres du jour + lot du week-end + accès au Bzz Pass. */
  private renderOffers(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O) {
    const { offers, weekend } = dailyOffers();
    const left = () => { const ms = msToMidnight(); return `Nouvelles offres dans ${Math.floor(ms / 3600000)} h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`; };
    const cd = add(text(this, W / 2, 244, left(), 16, T.dim, { fontFamily: NUM }));
    this.time.addEvent({ delay: 30000, loop: true, callback: () => cd.active && cd.setText(left()) });
    const row = (o: Offer, y: number, h: number, hl: boolean) => {
      const g = add(this.add.graphics()); const p = new Painter(g);
      const R = RARITY[o.items[0].rarity];
      p.rrect(61, y - h / 2 - 3, W - 122, h + 6, 14, hl ? C.gold : R.color); p.rrect(64, y - h / 2, W - 128, h, 12, C.panel2);
      o.items.forEach((it, n) => { for (const ob of preview(this, it, 116 + n * 76, y + (o.items.length > 1 ? 4 : 0), o.items.length > 1 ? 0.7 : 0.8)) add(ob); });
      const tx = 104 + o.items.length * 76 - 20;
      add(text(this, tx, y - 20, o.items.map(i => i.name).join(' + '), 17, T.white, { wordWrap: { width: 240 } }).setOrigin(0, 0.5));
      add(text(this, tx, y + 6, o.items.length > 1 ? 'Lot · 2 objets' : RARITY[o.items[0].rarity].label + ' · ' + ({ skin: 'Moustique', trail: 'Traînée', crack: 'Craquage', win: 'Victoire', chest: 'Coffre' } as const)[o.items[0].kind], 13, o.items.length > 1 ? T.gold : R.css, { fontFamily: NUM }).setOrigin(0, 0.5));
      const full = add(text(this, tx, y + 28, `${bz(o.full)} Bzz`, 15, '#8a84b0', { fontFamily: NUM }).setOrigin(0, 0.5));
      const st = add(this.add.graphics()); st.fillStyle(0xff5d73, 1).fillRect(full.x - 2, full.y - 1, full.width + 4, 2);
      add(text(this, W - 70, y - h / 2 - 2, o.tag, 14, '#1a1530', { fontFamily: NUM, backgroundColor: '#ffd166', padding: { x: 7, y: 3 }, stroke: undefined, strokeThickness: 0, fontStyle: 'normal' }).setOrigin(1, 0.5));
      const done = o.items.every(owned);
      if (done) add(text(this, W - 132, y + 6, 'ACHETÉ', 18, T.green, { fontFamily: NUM }));
      else add(button(this, W - 132, y + 6, bz(o.price), () => {
        if (buyOffer(o)) { sfx.play('coin'); this.toast('Offre achetée !'); this.render(); }
        else { this.need = o.price; this.tab = 'gems'; this.render(); }
      }, { w: 120, h: 50, size: 22, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 0.8 }));
    };
    offers.forEach((o, n) => row(o, 318 + n * 112, 96, n === 0));
    if (!offers.length) add(text(this, W / 2, 400, 'Gagne des étoiles pour débloquer les offres', 16, T.dim));
    if (weekend) row(weekend, 662, 110, true);
    else {
      const g = add(this.add.graphics()); new Painter(g).rrect(64, 620, W - 128, 84, 12, C.panel2, 0.6);
      add(text(this, W / 2, 648, 'LOT DU WEEK-END', 17, T.gold));
      add(text(this, W / 2, 678, 'Revient samedi : un skin + une traînée à −30 %', 14, T.dim));
    }
    add(button(this, W / 2, 776, 'BZZ PASS · SAISON NOËL', () => this.openPass(), { w: 400, h: 58, size: 20, fill: 0xff5d73, shadow: 0xa8304a }));
  }

  private openPass() { this.scene.launch('Pass', { from: 'Shop' }); this.scene.pause(); }

  private toast(s: string) {
    const t = text(this, W / 2, 470, s, 28, T.green).setDepth(5);
    this.tweens.add({ targets: t, y: 420, alpha: 0, duration: 1100, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
}

/** Seconde chance après un échec : on paie en Bzz pour reprendre la partie. */
export class ContinueScene extends Phaser.Scene {
  constructor() { super('Continue'); }
  create(d: { title: string; sub: string; left: string; n: number; timeout: boolean; onYes: () => void; onNo: () => void }) {
    centerCam(this); veil(this, 0.78);
    panel(this, 60, 230, W - 120, 520, 0x2a1220, C.pink);
    text(this, W / 2, 290, d.title, 36, T.pink);
    text(this, W / 2, 334, d.sub, 16, T.dim, { wordWrap: { width: W - 180 } });
    text(this, W / 2, 392, 'Si près du but…', 18, T.white);
    text(this, W / 2, 428, d.left, 18, T.gold, { wordWrap: { width: W - 180 } }).setOrigin(0.5, 0);
    const price = CONTINUE_PRICE[Math.min(d.n, CONTINUE_PRICE.length - 1)];
    text(this, W / 2, 528, d.timeout ? '+20 secondes pour finir' : 'Reprends là où tu en étais, avec 2 vies', 16, T.ice);
    // Pas de boutique en plein niveau : sans assez de Bzz, le bouton est grisé.
    const ok = save.gems >= price;
    const yes = () => { if (ok && spend(price)) { sfx.play('power'); this.scene.stop(); d.onYes(); } else sfx.play('miss'); };
    button(this, W / 2, 600, `CONTINUER · ${bz(price)}`, yes, { w: 320, h: 62, size: 26, font: NUM, icon: 'globule', iconScale: 1, ...(ok ? { fill: 0x7dffa8, shadow: 0x3fae6a } : { fill: 0x4a4570, shadow: 0x2a2648, color: '#8a84b0' }) });
    text(this, W / 2, 650, ok ? `Tu as ${bz(save.gems)} Bzz` : `Pas assez de Bzz (tu en as ${bz(save.gems)})`, 16, ok ? T.dim : T.rose, { fontFamily: NUM });
    button(this, W / 2, 704, 'Abandonner', () => { this.scene.stop(); d.onNo(); }, { w: 200, h: 46, size: 17, ...SECONDARY });
  }
}

/** Pause en partie : reprendre, recommencer, quitter. En ligne, la partie continue derrière. */
export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }
  create(d: { name: string; obj: string; online: boolean; onResume: () => void; onRestart?: () => void; onQuit: () => void }) {
    centerCam(this); veil(this, 0.8);
    panel(this, 70, 250, W - 140, 470, C.panel, C.gold);
    text(this, W / 2, 304, 'PAUSE', 40, T.gold, { fontFamily: FONT });
    text(this, W / 2, 352, d.name, 18, T.white);
    text(this, W / 2, 392, d.obj, 16, T.dim, { wordWrap: { width: W - 200 } }).setOrigin(0.5, 0);
    if (d.online) text(this, W / 2, 448, 'En ligne, la partie continue pendant la pause.', 14, T.rose);
    const close = (f: () => void) => { this.scene.stop(); f(); };
    button(this, W / 2, 510, 'REPRENDRE', () => close(d.onResume), { w: 320, h: 64, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a });
    if (d.onRestart) button(this, W / 2, 590, 'Recommencer', () => close(d.onRestart!), { w: 260, h: 52, size: 19, ...SECONDARY });
    button(this, W / 2, d.onRestart ? 660 : 600, d.online ? 'Quitter la salle' : 'Quitter le niveau', () => close(d.onQuit), { w: 260, h: 52, size: 19, fill: 0x4a2030, shadow: 0x2a1018, color: '#ffb3c0' });
    this.input.keyboard?.once('keydown-ESC', () => close(d.onResume));
  }
}

/** Plus de vies : attendre, regarder une pub (+1) ou payer le plein en Bzz. */
export class LivesScene extends Phaser.Scene {
  constructor() { super('Lives'); }
  create(d: { from: string; onReady?: () => void }) {
    centerCam(this); veil(this);
    const close = (ready = false) => {
      this.scene.stop(); this.scene.resume(d.from); this.scene.get(d.from).events.emit('shopClosed');
      if (ready && d.onReady) d.onReady();
    };
    panel(this, 60, 200, W - 120, 600, 0x2a1220, C.pink);
    const k = lives(), full = k >= MAX_LIVES;
    text(this, W / 2, 256, full ? 'VIES AU MAX' : k ? 'TES VIES' : 'PLUS DE VIES !', 32, T.pink);
    const hy = 340;
    for (let i = 0; i < MAX_LIVES; i++) this.add.image(W / 2 + (i - 2) * 64, hy, 'heart').setScale(1.7).setAlpha(i < k ? 1 : 0.22);
    const timer = text(this, W / 2, 410, '', 20, T.white, { fontFamily: NUM });
    const upd = () => {
      const ms = nextIn();
      timer.setText(lives() >= MAX_LIVES ? 'Tu as toutes tes vies !' : `Prochaine vie dans ${fmt(ms)}`);
      if (lives() !== k) this.scene.restart(d);
    };
    upd(); this.time.addEvent({ delay: 1000, loop: true, callback: upd });
    text(this, W / 2, 446, 'Une vie revient toutes les 20 min', 16, T.dim, { fontFamily: NUM });
    if (!full) {
      button(this, W / 2, 530, 'Regarder une pub · +1', () => this.ad(() => { addLife(1); sfx.play('power'); close(true); }),
        { w: 380, h: 60, size: 22, ...SECONDARY, font: NUM });
      button(this, W / 2, 620, `Le plein (5) · ${bz(REFILL_PRICE)}`, () => {
        if (spend(REFILL_PRICE)) { addLife(MAX_LIVES); sfx.play('coin'); close(true); }
        else { this.scene.launch('Shop', { from: 'Lives', tab: 'gems', need: REFILL_PRICE }); this.scene.pause(); }
      }, { w: 380, h: 62, size: 24, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 1 });
      text(this, W / 2, 672, `Tu as ${bz(save.gems)} Bzz`, 16, T.dim, { fontFamily: NUM });
    }
    this.events.on('shopClosed', () => this.scene.restart(d));
    button(this, W / 2, 746, full && d.onReady ? 'Jouer' : 'Fermer', () => close(full), { w: 200, h: 48, size: 18, ...(full && d.onReady ? {} : SECONDARY) });
  }

  /** Pub simulée : 5 secondes d'écran « publicité ». */
  private ad(done: () => void) {
    const v = this.add.container(0, 0).setDepth(50);
    const vw = view(this);
    const g = this.add.graphics(); new Painter(g).rect(vw.x0, vw.y0, vw.VW, vw.VH, 0x000000, 1); v.add(g);
    v.add(this.add.zone(vw.x0, vw.y0, vw.VW, vw.VH).setOrigin(0).setInteractive());
    v.add(text(this, W / 2, 420, 'PUBLICITÉ', 34, T.white));
    v.add(text(this, W / 2, 470, '(démo : pas de vraie pub)', 16, T.dim));
    const c = text(this, W / 2, 560, '5', 48, T.gold, { fontFamily: NUM }); v.add(c);
    let n = 5;
    this.time.addEvent({ delay: 1000, repeat: 4, callback: async () => {
      n--; c.setText(String(n));
      if (n <= 0 && await watchAd()) { v.destroy(); done(); }
    } });
  }
}

/** Roue du jour : un tirage gratuit par jour (bonus ou Bzz). */
export class WheelScene extends Phaser.Scene {
  constructor() { super('Wheel'); }
  create(d: { from: string }) {
    centerCam(this); veil(this);
    panel(this, 50, 120, W - 100, 740, C.panel, C.gold);
    text(this, W / 2, 168, 'ROUE DU JOUR', 32, T.gold);
    text(this, W / 2, 206, 'Un tour gratuit par jour', 16, T.dim);
    const cx = W / 2, cy = 470, R = 190, n = WHEEL.length;
    const wheel = this.add.container(cx, cy);
    const g = this.add.graphics(); const p = new Painter(g); wheel.add(g);
    p.circle(0, 0, R + 8, C.ink);
    WHEEL.forEach((s, i) => {
      p.shape(-R, -R, R, R, (x, y) => { if (x * x + y * y > R * R) return false; const a = (Math.atan2(y, x) + Math.PI * 2.5) % (Math.PI * 2); return Math.floor(a / (Math.PI * 2 / n)) === i; }, s.c);
      const a = (i + 0.5) * (Math.PI * 2 / n) - Math.PI / 2, rx = Math.cos(a), ry = Math.sin(a);
      const ic = this.add.image(rx * R * 0.68, ry * R * 0.68, s.id ? 'b_' + s.id : 'globule').setScale(s.id ? 0.9 : 1.3).setRotation(a + Math.PI / 2);
      const t = text(this, rx * R * 0.4, ry * R * 0.4, s.gems ? bz(s.gems) : '', 18, T.white).setRotation(a + Math.PI / 2);
      wheel.add([ic, t]);
    });
    p.circle(0, 0, 30, C.ink); p.circle(0, 0, 26, C.gold);
    const ptr = this.add.graphics(); new Painter(ptr).shape(cx - 22, cy - R - 30, cx + 22, cy - R + 14, (x, y) => Math.abs(x - cx) < (cy - R + 14 - y) * 0.5, C.white);
    const close = () => { this.scene.stop(); this.scene.resume(d.from); this.scene.get(d.from).events.emit('shopClosed'); };
    const msg = text(this, W / 2, 712, '', 22, T.green);
    if (!wheelReady()) {
      const left = (today() + 1) * 86400000 + new Date().getTimezoneOffset() * 60000 - Date.now();
      msg.setText(`Prochain tour dans ${Math.floor(left / 3600000)} h ${Math.floor(left / 60000) % 60} min`).setColor(T.dim).setFontSize(17);
      button(this, W / 2, 800, 'Fermer', close, { w: 200, h: 50, size: 18, ...SECONDARY });
      return;
    }
    let spun = false;
    const spin = button(this, W / 2, 790, 'TOURNER !', () => {
      if (spun) return; spun = true; spin.setVisible(false);
      const k = pickWheel(), seg = Math.PI * 2 / n;
      const end = -(k + 0.5) * seg + Math.PI * 2 * 6;
      save.wheel = today(); persist();
      let last = 0;
      this.tweens.add({ targets: wheel, rotation: end, duration: 4200, ease: 'Cubic.out',
        onUpdate: () => { const s = Math.floor(wheel.rotation / seg); if (s !== last) { last = s; sfx.play('click'); } },
        onComplete: () => {
          const r = WHEEL[k]; sfx.play('coin');
          if (r.gems) { save.gems += r.gems; persist(); msg.setText(`+${bz(r.gems)} Bzz !`); }
          else { give(r.id!, r.n); msg.setText(`+${r.n} ${BOOSTERS.find(b => b.id === r.id)!.name} !`); }
          this.tweens.add({ targets: msg, scale: 1.15, duration: 300, yoyo: true, repeat: 2 });
          button(this, W / 2, 800, 'Super !', close, { w: 220, h: 54, size: 20 });
        } });
    }, { w: 280, h: 62, size: 26 });
    this.tweens.add({ targets: spin, scale: 1.06, duration: 500, yoyo: true, repeat: -1 });
    button(this, W - 100, 150, '×', close, { w: 44, h: 40, size: 22, ...SECONDARY });
  }
}
