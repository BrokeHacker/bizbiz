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
import { bz, text, panel, button, bar, SECONDARY, starfield } from '../ui';
import { tx, cap, glass, tag, clockIcon, GOLD_DARK } from '../ui2';
import { hd, bevel, board, gbtn, ribbon, PAL, OUT } from '../ui3';
import { fragOffers, offerBought, buyFragOffer, champName, nextCost, level, frags, isChampion, stat, statFrac, STAT_NAME, STAT_COL, type StatId } from '../champions';
import { ODDS, ODDS_BOSS } from '../loot';
import { TIER_ORDER, TIERS_INFO } from '../chestArt';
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
  if (a >= 0.9) starfield(scene);
  else { const g = scene.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, a); }
  scene.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive(); // bloque les clics dessous
  return v;
}

export class ShopScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Shop'); }
  private tabsC?: Phaser.GameObjects.Container; private drawTabs = () => {}; private from = ''; private tab: ShopTab = 'gems'; private need = 0;
  private kind: Kind = 'skin'; private sel: Item | null = null; private page = -1;
  private body: Phaser.GameObjects.Container | null = null;
  private bal!: Phaser.GameObjects.Text; private balIc!: Phaser.GameObjects.Image;
  /** Zone du contenu (sous les onglets), en coordonnées de monde. */
  private A = { x: 0, y: 0, w: 0, h: 0 };

  create(d: { from: string; tab: ShopTab; need: number; kind?: Kind }) {
    if (d.kind) this.kind = d.kind; this.page = -1;
    this.events.off('shopClosed');
    this.from = d.from; this.tab = d.tab; this.need = d.need || 0;
    centerCam(this); const v = veil(this, 0.94);
    const L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0;
    this.A = { x: L, y: Y0 + 84, w: R - L, h: v.y1 - 14 - (Y0 + 84) };
    text(this, L, Y0 + 32, 'BOUTIQUE', 28, T.gold).setOrigin(0, 0.5);
    this.balIc = this.add.image(0, Y0 + 32, 'globule');
    this.bal = text(this, 0, Y0 + 32, '', 20, T.white, { fontFamily: NUM }).setOrigin(1, 0.5);
    button(this, R - 22, Y0 + 32, '×', () => this.close(), { w: 44, h: 40, size: 22, ...SECONDARY });
    this.balR = R - 62;
    const tabs: [ShopTab, string][] = [['gems', 'BZZ'], ['offers', 'OFFRES'], ['champs', 'CHAMPIONS'], ['style', 'STYLE'], ['boosters', 'BONUS']];
    const tw = [84, 104, 134, 96, 96], tx0 = L + 190;
    this.drawTabs = () => { this.tabsC?.destroy(); this.tabsC = this.add.container(0, 0);
      let x = tx0; tabs.forEach(([k, label], i) => { this.tabsC!.add(button(this, x + tw[i] / 2, Y0 + 32, label, () => { this.tab = k; this.sel = null; this.render(); }, { w: tw[i], h: 40, size: 15, ...(this.tab === k ? {} : SECONDARY) })); x += tw[i] + 8; }); };
    this.input.keyboard?.once('keydown-ESC', () => this.close());
    this.events.on('shopClosed', () => this.render());
    this.render();
  }
  private balR = 0;

  private close() {
    this.scene.stop();
    const f = this.scene.get(this.from); this.scene.resume(this.from); f.events.emit('shopClosed');
  }

  /** Carte de boutique (fond + liseré), en coordonnées de monde. */
  private card(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O, x: number, y: number, w: number, h: number, edge: number = C.border, fill: number = C.panel2) {
    const g = add(this.add.graphics()), p = new Painter(g);
    const face = fill === C.panel2 || fill === C.panel ? 0x4a3fb0 : fill, rim = edge === C.border ? 0x7d70ee : edge;
    const dkr = Phaser.Display.Color.IntegerToColor(rim).darken(30).color;
    g.fillStyle(0x14112a).fillRoundedRect(x - 3, y - 3, w + 6, h + 12, 17);
    g.fillStyle(dkr).fillRoundedRect(x, y, w, h + 6, 14);
    g.fillStyle(rim).fillRoundedRect(x, y, w, h, 14);
    g.fillStyle(face).fillRoundedRect(x + 4, y + 4, w - 8, h - 8, 11);
    g.fillStyle(0xffffff, 0.08).fillRoundedRect(x + 4, y + 4, w - 8, Math.min(30, h * 0.25), { tl: 11, tr: 11, bl: 0, br: 0 });
    return p;
  }

  private render() {
    if (this.detail && !this.detail.active) this.detail = null;
    this.drawTabs(); this.body?.destroy(); const c = this.body = this.add.container(0, 0);
    const short = this.need > save.gems;
    this.bal.setText(short ? `${bz(save.gems)} · il manque ${bz(this.need - save.gems)}` : bz(save.gems)).setColor(short ? T.rose : T.white);
    this.bal.x = this.balR; this.balIc.x = this.bal.x - this.bal.width - 18;
    const add = <O extends Phaser.GameObjects.GameObject>(o: O) => { c.add(o); return o; };
    const A = this.A;
    if (this.tab === 'style') return this.renderStyle(add);
    if (this.tab === 'offers') return this.renderOffers(add);
    if (this.tab === 'champs') return this.renderChamps(add);
    if (this.tab === 'gems') {
      // Une rangée de cartes verticales : Bzz Pass en tête, puis les packs.
      const packs = PACKS.filter(pk => !(pk.once && save.bought[pk.id]));
      const n = packs.length + (passState().premium ? 0 : 1), gap = 12, cw = Math.min(190, (A.w - gap * (n - 1)) / n), ch = Math.min(A.h - 30, 380);
      let x = A.x + (A.w - (n * (cw + gap) - gap)) / 2; const y = A.y + 8, mx = (k: number) => x + k;
      if (!passState().premium) {
        this.card(add, x, y, cw, ch, C.gold, 0x2a2140);
        const cr = add(this.add.image(mx(cw / 2), y + 100, 'crown').setScale(3));
        this.tweens.add({ targets: cr, y: y + 92, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        add(text(this, mx(cw / 2), y + 32, 'BZZ PASS', 22, T.gold));
        add(text(this, mx(cw / 2), y + 180, SEASON.name.replace('Saison 1 · ', 'Saison '), 14, T.white));
        add(text(this, mx(cw / 2), y + 204, '30 récompenses\nskins, Bzzlood, Bzz', 13, T.dim));
        add(button(this, mx(cw / 2), y + ch - 40, SEASON.price, () => this.openPass(), { w: cw - 28, h: 50, size: 22, fill: 0xffd166, shadow: 0xb08a2a, font: NUM }));
        x += cw + gap;
      }
      for (const pk of packs) {
        const big = pk.id === 'starter', edge = big ? 0x7dffa8 : pk.tag ? C.pink : C.border, cx = x + cw / 2;
        this.card(add, x, y, cw, ch, edge);
        if (pk.tag || big) add(text(this, cx, y - 2, big ? 'UNE SEULE FOIS' : pk.tag!, 12, '#ffffff', { fontFamily: NUM, backgroundColor: big ? '#2f8a4a' : '#d63a55', padding: { x: 8, y: 3 }, stroke: undefined, strokeThickness: 0 }));
        add(text(this, cx, y + 32, pk.name, 15, T.white, { wordWrap: { width: cw - 20 } }));
        const sc = pk.gems >= 20000 ? 2.8 : pk.gems >= 10000 ? 2.5 : pk.gems >= 5000 ? 2.2 : 1.9;
        add(this.add.image(cx, y + 108, 'globule').setScale(sc));
        if (pk.gems >= 10000) { add(this.add.image(cx - 34, y + 128, 'globule').setScale(sc * 0.6)); add(this.add.image(cx + 34, y + 128, 'globule').setScale(sc * 0.6)); }
        add(text(this, cx, y + 178, bz(pk.gems), 26, T.white, { fontFamily: NUM }));
        if (pk.bonus) add(text(this, cx, y + 206, `+${bz(pk.bonus)} offerts`, 14, T.green, { fontFamily: NUM }));
        if (pk.items) {
          const ids = Object.keys(pk.items) as BId[], per = Math.min(6, ids.length), sp = Math.min(26, (cw - 30) / per);
          ids.forEach((id, i) => add(this.add.image(cx - (per - 1) * sp / 2 + i * sp, y + 238, 'b_' + id).setScale(0.42)));
          add(text(this, cx, y + 262, `×${Object.values(pk.items)[0]} de chaque bonus`, 12, T.dim));
        }
        if (big) {
          add(this.add.zone(x, y, cw, ch - 70).setOrigin(0).setInteractive({ useHandCursor: true })).on('pointerup', () => { sfx.play('click'); this.openPack(pk); });
          add(text(this, cx, y + ch - 84, 'Voir le détail ›', 13, T.sky));
        }
        add(button(this, cx, y + ch - 40, pk.price, async () => {
          if (await purchase(pk)) { sfx.play('coin'); this.toast(`+${bz(pk.gems + (pk.bonus || 0))} Bzz !`); this.render(); }
        }, { w: cw - 28, h: 50, size: 21, fill: 0x7dffa8, shadow: 0x3fae6a, font: NUM }));
        x += cw + gap;
      }
      add(text(this, A.x + A.w / 2, A.y + A.h - 10, 'Démo : les achats sont simulés, rien n’est débité.', 13, T.dim));
    } else {
      // Bonus : grille 3 × 2
      const cols = 3, gap = 14, cw = (A.w - gap * (cols - 1)) / cols, ch = (A.h - 40 - gap) / 2;
      BOOSTERS.forEach((b, i) => {
        const x = A.x + (i % cols) * (cw + gap), y = A.y + 4 + Math.floor(i / cols) * (ch + gap), ok = isUnlocked(b.id), cy = y + ch / 2;
        this.card(add, x, y, cw, ch);
        add(this.add.image(x + 50, cy - 18, 'b_' + b.id).setScale(1.2).setAlpha(ok ? 1 : 0.35));
        if (ok) add(text(this, x + 50, cy + 32, `Stock : ${count(b.id)}`, 13, T.ice));
        add(text(this, x + 100, y + 30, b.name, 18, ok ? T.white : '#c9c3ee').setOrigin(0, 0.5));
        add(text(this, x + 100, y + 58, ok ? b.short : `Débloqué après ${b.need} missions`, 13, ok ? T.dim : '#c9c3ee', { align: 'left', wordWrap: { width: cw - 116 } }).setOrigin(0, 0));
        if (ok) for (const [n, k] of [[1, 0], [3, 1]] as const) {
          const price = bundlePrice(b.id, n), bw = (cw - 116 - 10) / 2;
          add(button(this, x + 100 + bw / 2 + k * (bw + 10), y + ch - 34, `×${n} · ${bz(price)}`, () => {
            if (buyBooster(b.id, n)) { sfx.play('coin'); this.toast(`+${n} ${b.name}`); this.render(); }
            else { this.need = price; this.tab = 'gems'; this.render(); }
          }, { w: bw, h: 44, size: 15, font: NUM, ...(n === 3 ? { fill: C.gold } : SECONDARY) }));
        }
      });
      add(text(this, A.x + A.w / 2, A.y + A.h - 12, 'Lot de 3 : tu paies 2,5', 15, T.dim, { fontFamily: NUM }));
    }
  }

  /** Onglet CHAMPIONS : ADN du jour (3 offres) + chances des coffres. */
  private renderChamps(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O) {
    const A = this.A, offers = fragOffers(), oddsW = Math.min(330, A.w * 0.34), gap = 14;
    const ow = A.w - oddsW - gap, n = Math.max(1, offers.length), cw = (ow - gap * (n - 1)) / n, ch = A.h - 34;
    const left = () => { const ms = msToMidnight(); return `Bzzlood du jour · nouvelles offres dans ${Math.floor(ms / 3600000)} h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`; };
    add(text(this, A.x + ow / 2, A.y + 6, left(), 14, T.dim, { fontFamily: NUM }));
    if (!offers.length) add(text(this, A.x + ow / 2, A.y + A.h / 2, 'Débloque un champion pour recevoir des offres', 16, T.dim));
    offers.forEach((o, i) => {
      const x = A.x + i * (cw + gap), y = A.y + 28, cx = x + cw / 2, done = offerBought(o), hl = i === 2;
      this.card(add, x, y, cw, ch, hl ? C.gold : 0x8e6cff);
      if (i === 0) add(text(this, cx, y - 2, 'TON CHAMPION', 12, '#ffffff', { fontFamily: NUM, backgroundColor: '#6a4fd8', padding: { x: 8, y: 3 }, stroke: undefined, strokeThickness: 0 }));
      if (hl) add(text(this, cx, y - 2, 'MEILLEURE AFFAIRE', 12, '#1a1530', { fontFamily: NUM, backgroundColor: '#ffd166', padding: { x: 8, y: 3 }, stroke: undefined, strokeThickness: 0 }));
      const g = new Painter(add(this.add.graphics())); g.circle(cx, y + 104, 58, 0x2a2450);
      const im = add(this.add.image(cx, y + 104, mosKey('a', 2, o.id)).setScale(2)); liveAntennae(this, im);
      this.tweens.add({ targets: im, y: y + 96, duration: 900 + i * 120, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      add(text(this, cx, y + 186, champName(o.id), 17, T.white, { wordWrap: { width: cw - 16 } }));
      add(text(this, cx, y + 216, `+${o.n} Bzzlood`, 26, '#ff7a8a', { fontFamily: NUM }));
      const nc = nextCost(o.id);
      add(text(this, cx, y + 244, nc ? `Niv. ${level(o.id)} · ${frags(o.id)} / ${nc.frags} Bzzlood` : 'Niveau max', 12, T.dim));
      if (done) add(text(this, cx, y + ch - 40, 'ACHETÉ', 18, T.green, { fontFamily: NUM }));
      else add(button(this, cx, y + ch - 40, bz(o.price), () => {
        if (buyFragOffer(o)) { sfx.play('coin'); this.toast(`+${o.n} Bzzlood ${champName(o.id)}`); this.render(); }
        else { this.need = o.price; this.tab = 'gems'; this.render(); }
      }, { w: cw - 24, h: 50, size: 21, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 0.8 }));
    });
    // Chances des coffres (obligatoire en boutique : on affiche les vraies probabilités)
    const ox = A.x + A.w - oddsW, oy = A.y + 28, P = this.card(add, ox, oy, oddsW, ch, C.border, C.panel);
    add(text(this, ox + oddsW / 2, oy + 26, 'CHANCES DES COFFRES', 15, T.gold));
    add(text(this, ox + oddsW / 2, oy + 48, 'Coffres cachés dans les missions', 11, T.dim));
    TIER_ORDER.forEach((t, i) => {
      const y = oy + 84 + i * 50, inf = TIERS_INFO[t];
      const cg = add(this.add.graphics()); drawChest(cg, ox + 38, y + 10, 0.8, equipped('chest'), t, 0, 0);
      add(text(this, ox + 78, y - 6, inf.name, 13, inf.css).setOrigin(0, 0.5));
      add(text(this, ox + 78, y + 12, `${ODDS[t]} %  ·  boss : ${ODDS_BOSS[t]} %`, 12, T.white, { fontFamily: NUM }).setOrigin(0, 0.5));
    });
    const ty = oy + 84 + 4 * 50 + 4;
    P.rect(ox + 16, ty - 14, oddsW - 32, 2, C.border);
    add(text(this, ox + 16, ty, 'Bzzlood par coffre : bois 3–6 · argent 10–18\nmagique 25–40 ×2 · or 60–100 ×3\nNouveau champion : 5 % argent, 25 % magique,\n60 % or (jamais en bois)', 11, T.dim, { align: 'left', lineSpacing: 3 }).setOrigin(0, 0));
  }

  /** Onglet STYLE : catégories à gauche, grille de cartes, détail de l'objet choisi. */
  private renderStyle(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O) {
    for (const i of checkQuests()) this.toast('Défi réussi : ' + i.name + ' !');
    const A = this.A, cats: [Kind, string][] = [['skin', 'Moustiques'], ['trail', 'Traînées'], ['crack', 'Craquages'], ['win', 'Victoires'], ['chest', 'Coffres']];
    const lw = 130;
    cats.forEach(([k, label], i) => add(button(this, A.x + lw / 2, A.y + 24 + i * 54, label, () => { this.kind = k; this.sel = null; this.page = -1; this.render(); }, { w: lw, h: 44, size: 15, ...(this.kind === k ? { fill: C.gold } : SECONDARY) })));
    const list = ITEMS.filter(i => i.kind === this.kind), eq = equipped(this.kind);
    if (!this.sel || this.sel.kind !== this.kind) this.sel = list.find(i => i.id === eq) || list[0];
    const gx = A.x + lw + 20, gw = A.w - lw - 20, gap = 10, rows = 2, gh = A.h - 56;
    const ch = (gh - gap * (rows - 1)) / rows, cw = Math.min(170, ch * 1.2), cols = Math.max(1, Math.floor((gw + gap) / (cw + gap))), PER = cols * rows, pages = Math.ceil(list.length / PER);
    const ox = gx + (gw - (cols * (cw + gap) - gap)) / 2;
    if (this.page < 0) this.page = Math.max(0, Math.floor(list.indexOf(this.sel!) / PER));
    this.page = Math.min(this.page, pages - 1);
    const py = A.y + A.h - 20, pcx = gx + gw / 2;
    if (pages > 1) {
      const go = (d: number) => { this.page = (this.page + d + pages) % pages; sfx.play('click'); this.render(); };
      add(button(this, pcx - 100, py, '‹', () => go(-1), { w: 56, h: 36, size: 20, ...SECONDARY }));
      add(button(this, pcx + 100, py, '›', () => go(1), { w: 56, h: 36, size: 20, ...SECONDARY }));
      add(text(this, pcx, py, `${this.page + 1} / ${pages}`, 17, T.white, { fontFamily: NUM }));
    } else add(text(this, pcx, py, 'Touche un objet pour le voir en grand', 13, T.dim));
    list.slice(this.page * PER, this.page * PER + PER).forEach((it, n) => {
      const cx = ox + (n % cols) * (cw + gap) + cw / 2, cy = A.y + 4 + Math.floor(n / cols) * (ch + gap) + ch / 2, R = RARITY[it.rarity], sel = this.sel === it, own = owned(it);
      const g = add(this.add.graphics()); const p = new Painter(g);
      p.rrect(cx - cw / 2 - 3, cy - ch / 2 - 3, cw + 6, ch + 6, 14, sel ? 0xffffff : R.color);
      p.rrect(cx - cw / 2, cy - ch / 2, cw, ch, 12, C.panel2);
      p.rrect(cx - cw / 2, cy + ch / 2 - 30, cw, 30, 10, R.color, 0.35);
      for (const o of preview(this, it, cx, cy - 18, Math.min(1.1, ch / 150))) add(o);
      const lk = !own && it.rarity !== 'pass' ? locked(it) : null, q = it.quest;
      const tag = it.id === eq ? 'ÉQUIPÉ' : own ? 'À toi' : it.rarity === 'pass' ? 'BZZ PASS' : q ? `DÉFI ${Math.min(q.cur(), q.max) >= 1000 ? Math.floor(q.cur() / 1000) + 'k' : Math.min(q.cur(), q.max)}/${q.max >= 1000 ? q.max / 1000 + 'k' : q.max}` : lk ? `${NEED[it.rarity]} ★` : bz(it.price);
      const coin = !own && it.rarity !== 'pass' && !lk;
      const tt = add(text(this, cx + (coin ? 10 : 0), cy + ch / 2 - 15, tag, 15, it.id === eq ? T.green : own ? T.white : q ? '#9dffbf' : lk ? '#8a84b0' : T.gold, { fontFamily: NUM }));
      if (coin) add(this.add.image(tt.x - tt.width / 2 - 12, tt.y, 'globule').setScale(0.6));
      if (!own) add(this.add.image(cx + cw / 2 - 16, cy - ch / 2 + 16, 'lock').setScale(0.5).setAlpha(0.8));
      const z = add(this.add.zone(cx, cy, cw, ch).setInteractive({ useHandCursor: true }));
      z.on('pointerup', () => { sfx.play('click'); this.sel = it; this.render(); this.openDetail(it); });
    });
  }

  /** Fond + cadre des fenêtres de détail (paysage : 820 × 500 au centre). */
  private detailFrame(c: Phaser.GameObjects.Container, edge: number) {
    const v = view(this), bg = this.add.graphics(); c.add(bg);
    new Painter(bg).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, 0.82);
    const PW = Math.min(840, v.VW - 40), PH = Math.min(510, v.VH - 40), X0 = W / 2 - PW / 2, Y0 = 480 - PH / 2;
    const shield = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive(); c.add(shield);
    shield.on('pointerup', (pt: Phaser.Input.Pointer) => { const wp = this.cameras.main.getWorldPoint(pt.x, pt.y); if (wp.y < Y0 || wp.y > Y0 + PH || wp.x < X0 || wp.x > X0 + PW) this.closeDetail(); });
    const g = this.add.graphics(), P = new Painter(g); c.add(g);
    P.rrect(X0 - 4, Y0 - 4, PW + 8, PH + 8, 20, edge); P.rrect(X0, Y0, PW, PH, 17, C.panel);
    c.add(button(this, X0 + PW - 30, Y0 + 26, '×', () => this.closeDetail(), { w: 44, h: 40, size: 22, ...SECONDARY }));
    c.setAlpha(0); this.tweens.add({ targets: c, alpha: 1, duration: 160 });
    return { X0, Y0, PW, PH, P, g };
  }

  /* ---------- Fenêtre détail d'un cosmétique : aperçu animé à gauche, infos et action à droite ---------- */
  private detail: Phaser.GameObjects.Container | null = null; private detailStop: (() => void) | null = null;
  private closeDetail() { this.detailStop?.(); this.detailStop = null; this.detail?.destroy(); this.detail = null; }
  private openDetail(it: Item) {
    this.closeDetail();
    const c = this.detail = this.add.container(0, 0).setDepth(50), R = RARITY[it.rarity], own = owned(it), eq = it.id === equipped(it.kind);
    const { X0, Y0, PW, PH, P } = this.detailFrame(c, R.color);
    const sx = X0 + 22, sy = Y0 + 22, sw = Math.round(PW * 0.5), sh = PH - 44, cx = sx + sw / 2, cy = sy + sh / 2;
    P.rrect(sx, sy, sw, sh, 14, 0x0d0a1c);
    for (let k = 0; k < 26; k++) { const h = (k * 7919) % 997; P.rect(sx + 10 + (h * 13) % (sw - 20), sy + 10 + (h * 31) % (sh - 20), 2, 2, 0xffffff, 0.25 + (k % 3) * 0.15); }
    P.rrect(sx, sy + sh - 40, sw, 40, 12, R.color, 0.18);
    // Scène animée, découpée au cadre
    const stage = this.add.container(0, 0); c.add(stage);
    const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(sx, sy, sw, sh, 14);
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
    const cat = ({ skin: 'Moustique', trail: 'Traînée', crack: 'Craquage', win: 'Victoire', chest: 'Coffre' } as const)[it.kind];
    c.add(text(this, ix, Y0 + 84, it.name, 28, T.white, { fontFamily: FONT, wordWrap: { width: iw } }));
    c.add(text(this, ix, Y0 + 130, `${R.label.toUpperCase()}  ·  ${cat.toUpperCase()}`, 13, R.css, { fontFamily: NUM, backgroundColor: '#1d1838', padding: { x: 10, y: 5 } }));
    c.add(text(this, ix, Y0 + 186, it.desc, 16, T.dim, { wordWrap: { width: iw } }));
    if (it.kind === 'skin' && isChampion(it.id)) {
      const sy2 = Y0 + 250, bw = iw - 150;
      (['spd', 'pow', 'res'] as StatId[]).forEach((s, i) => {
        const yy = sy2 + i * 26, x0 = ix - iw / 2;
        c.add(text(this, x0, yy, STAT_NAME[s], 13, T.white).setOrigin(0, 0.5));
        bar(P, x0 + 100, yy - 5, bw, 10, statFrac(stat(it.id, s, 1)), STAT_COL[s], 0x2a2244);
        c.add(text(this, x0 + 110 + bw, yy, String(stat(it.id, s, 1)), 13, T.white).setOrigin(0, 0.5));
      });
    }
    const why = !own && it.rarity !== 'pass' ? locked(it) : null, q = it.quest, by = Y0 + PH - 60, ty = by - 52, bw2 = Math.min(320, iw);
    if (eq) { c.add(text(this, ix, ty, 'Équipé', 16, T.green, { fontFamily: NUM })); c.add(button(this, ix, by, 'ÉQUIPÉ ✓', () => {}, { w: bw2, h: 60, size: 22, fill: 0x2f8a4a, shadow: 0x1f5a32 })); }
    else if (own) { c.add(text(this, ix, ty, 'Dans ta collection', 16, T.dim, { fontFamily: NUM })); c.add(button(this, ix, by, 'ÉQUIPER', () => { equip(it); sfx.play('power'); this.toast(it.name + ' équipé !'); this.render(); this.openDetail(it); }, { w: bw2, h: 60, size: 24 })); }
    else if (it.rarity === 'pass') { c.add(text(this, ix, ty, 'Récompense du Bzz Pass', 16, T.rose, { fontFamily: NUM })); c.add(button(this, ix, by, 'VOIR LE BZZ PASS', () => { this.closeDetail(); this.openPass(); }, { w: bw2, h: 60, size: 20, fill: 0xff5d73, shadow: 0xa8304a })); }
    else if (q) {
      const cur = Math.min(q.cur(), q.max), k = cur / q.max;
      c.add(text(this, ix, ty, `Défi : ${q.label}`, 15, '#9dffbf', { fontFamily: NUM, wordWrap: { width: iw } }));
      P.rrect(ix - bw2 / 2, by - 14, bw2, 28, 14, 0x1d1838); P.rrect(ix - bw2 / 2, by - 14, Math.max(28, bw2 * k), 28, 14, 0x7dffa8);
      c.add(text(this, ix, by, `${bz(cur)} / ${bz(q.max)}`, 16, T.white, { fontFamily: NUM }));
    }
    else if (why) {
      c.add(text(this, ix, ty, `Il te faut ${NEED[it.rarity]} ★ de campagne (tu en as ${starsHave()})`, 14, T.rose, { fontFamily: NUM, wordWrap: { width: iw } }));
      c.add(button(this, ix, by, bz(it.price), () => {}, { w: bw2, h: 60, size: 26, font: NUM, icon: 'lock', iconScale: 0.7, fill: 0x4a4570, shadow: 0x2a2648, color: '#8a84b0' }));
    }
    else {
      const ok = save.gems >= it.price;
      c.add(text(this, ix, ty, ok ? `Tu as ${bz(save.gems)} Bzz` : `Il te manque ${bz(it.price - save.gems)} Bzz`, 15, ok ? T.dim : T.rose, { fontFamily: NUM }));
      c.add(button(this, ix, by, bz(it.price), () => {
        if (buy(it)) { sfx.play('coin'); this.toast(it.name + ' !'); this.render(); this.openDetail(it); }
        else { this.closeDetail(); this.need = it.price; this.tab = 'gems'; this.render(); }
      }, { w: bw2, h: 60, size: 28, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 1 }));
    }
  }

  /** Détail d'un pack (Débutant) : Bzz à gauche, bonus à droite, achat. */
  private openPack(pk: Pack) {
    this.closeDetail();
    const c = this.detail = this.add.container(0, 0).setDepth(50);
    const { X0, Y0, PW, PH, P } = this.detailFrame(c, 0x7dffa8);
    const lx = X0 + PW * 0.27;
    c.add(text(this, lx, Y0 + 50, pk.name, 28, T.white, { fontFamily: FONT }));
    c.add(text(this, lx, Y0 + 86, pk.once ? 'Une seule fois · pour bien démarrer' : 'Ce qu’il y a dedans', 14, T.green, { fontFamily: NUM }));
    P.rrect(X0 + 24, Y0 + 116, PW * 0.54 - 48, 200, 14, 0x0d0a1c);
    const gl = this.add.image(lx, Y0 + 190, 'globule').setScale(3.4); c.add(gl);
    this.tweens.add({ targets: gl, y: Y0 + 180, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    c.add(text(this, lx, Y0 + 268, `${bz(pk.gems + (pk.bonus || 0))} Bzz`, 30, T.gold, { fontFamily: NUM }));
    c.add(text(this, lx, Y0 + 298, 'De quoi t’offrir tes premiers looks', 13, T.dim));
    const items = Object.entries(pk.items || {}) as [BId, number][];
    let value = pk.gems + (pk.bonus || 0);
    const rx = X0 + PW * 0.54, step = Math.min(58, (PH - 120) / Math.max(1, items.length));
    c.add(text(this, rx, Y0 + 50, 'BONUS', 13, T.dim, { fontFamily: NUM }).setOrigin(0, 0.5));
    items.forEach(([id, n], i) => {
      const b = BOOSTERS.find(x => x.id === id)!, y = Y0 + 92 + i * step; value += b.price * n;
      c.add(this.add.image(rx + 22, y, 'b_' + id).setScale(0.62));
      c.add(text(this, rx + 52, y - 9, b.name, 16, T.white).setOrigin(0, 0.5));
      c.add(text(this, rx + 52, y + 11, b.kind === 'pre' ? `${b.short} · avant la mission` : `${b.short} · en partie`, 12, T.dim, { align: 'left' }).setOrigin(0, 0.5));
      c.add(text(this, X0 + PW - 28, y, `×${n}`, 20, T.green, { fontFamily: NUM }).setOrigin(1, 0.5));
    });
    const by = Y0 + PH - 56;
    c.add(text(this, lx, by - 92, `Vaut ${bz(value)} Bzz en boutique`, 16, T.gold, { fontFamily: NUM }));
    c.add(text(this, lx, by - 66, 'Les bonus pas encore débloqués\nt’attendent dans ton stock.', 12, T.dim));
    c.add(button(this, lx, by, pk.price, async () => {
      if (await purchase(pk)) { sfx.play('coin'); this.closeDetail(); this.toast(`+${bz(pk.gems + (pk.bonus || 0))} Bzz !`); this.render(); }
    }, { w: 300, h: 60, size: 28, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a }));
  }

  /** Onglet OFFRES : offres du jour + lot du week-end, en cartes côte à côte. */
  private renderOffers(add: <O extends Phaser.GameObjects.GameObject>(o: O) => O) {
    const A = this.A, { offers, weekend } = dailyOffers();
    const left = () => { const ms = msToMidnight(); return `Nouvelles offres dans ${Math.floor(ms / 3600000)} h ${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`; };
    const cd = add(text(this, A.x + A.w / 2, A.y + 6, left(), 14, T.dim, { fontFamily: NUM }));
    this.time.addEvent({ delay: 30000, loop: true, callback: () => cd.active && cd.setText(left()) });
    const all: (Offer | null)[] = [...offers, weekend], n = all.length, gap = 14, cw = Math.min(260, (A.w - gap * (n - 1)) / n), ch = A.h - 100;
    let x = A.x + (A.w - (n * (cw + gap) - gap)) / 2; const y = A.y + 30;
    all.forEach((o, k) => {
      const cx = x + cw / 2, isWe = k === all.length - 1;
      if (!o) {
        this.card(add, x, y, cw, ch, C.border, C.panel);
        add(text(this, cx, y + ch / 2 - 20, 'LOT DU WEEK-END', 17, T.gold));
        add(text(this, cx, y + ch / 2 + 14, 'Revient samedi :\nun skin + une traînée à −30 %', 13, T.dim));
        x += cw + gap; return;
      }
      const R = RARITY[o.items[0].rarity], hl = k === 0 || isWe;
      this.card(add, x, y, cw, ch, hl ? C.gold : R.color);
      add(text(this, cx, y - 2, isWe ? 'WEEK-END' : o.tag, 12, '#1a1530', { fontFamily: NUM, backgroundColor: '#ffd166', padding: { x: 8, y: 3 }, stroke: undefined, strokeThickness: 0 }));
      o.items.forEach((it, i) => { for (const ob of preview(this, it, cx + (o.items.length > 1 ? (i - 0.5) * 80 : 0), y + 96, 0.95)) add(ob); });
      add(text(this, cx, y + 176, o.items.map(i => i.name).join(' + '), 16, T.white, { wordWrap: { width: cw - 20 } }));
      add(text(this, cx, y + 208, o.items.length > 1 ? 'Lot · 2 objets' : R.label + ' · ' + ({ skin: 'Moustique', trail: 'Traînée', crack: 'Craquage', win: 'Victoire', chest: 'Coffre' } as const)[o.items[0].kind], 12, o.items.length > 1 ? T.gold : R.css, { fontFamily: NUM }));
      const full = add(text(this, cx, y + 232, `${bz(o.full)} Bzz`, 14, '#8a84b0', { fontFamily: NUM }));
      const st = add(this.add.graphics()); st.fillStyle(0xff5d73, 1).fillRect(full.x - full.width / 2 - 2, full.y - 1, full.width + 4, 2);
      if (o.items.every(owned)) add(text(this, cx, y + ch - 40, 'ACHETÉ', 18, T.green, { fontFamily: NUM }));
      else add(button(this, cx, y + ch - 40, bz(o.price), () => {
        if (buyOffer(o)) { sfx.play('coin'); this.toast('Offre achetée !'); this.render(); }
        else { this.need = o.price; this.tab = 'gems'; this.render(); }
      }, { w: cw - 28, h: 50, size: 22, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 0.8 }));
      x += cw + gap;
    });
    if (!offers.length) add(text(this, A.x + A.w / 2, A.y + A.h / 2, 'Gagne des étoiles pour débloquer les offres', 16, T.dim));
    add(button(this, A.x + A.w / 2, A.y + A.h - 30, 'BZZ PASS · SAISON NOËL', () => this.openPass(), { w: 360, h: 50, size: 18, fill: 0xff5d73, shadow: 0xa8304a }));
  }

  private openPass() { this.scene.launch('Pass', { from: 'Shop' }); this.scene.pause(); }

  private toast(s: string) {
    const t = text(this, W / 2, 470, s, 28, T.green).setDepth(60);
    this.tweens.add({ targets: t, y: 420, alpha: 0, duration: 1100, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }
}

/** Seconde chance après un échec : on paie en Bzz pour reprendre la partie. */
export class ContinueScene extends Phaser.Scene {
  landscapeReady = true;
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
  landscapeReady = true;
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
  landscapeReady = true;
  constructor() { super('Lives'); }
  create(d: { from: string; onReady?: () => void }) {
    centerCam(this); veil(this);
    const close = (ready = false) => {
      this.scene.stop(); this.scene.resume(d.from); this.scene.get(d.from).events.emit('shopClosed');
      if (ready && d.onReady) d.onReady();
    };
    panel(this, 60, 200, W - 120, 560, 0x2a1220, C.pink);
    const k = lives(), full = k >= MAX_LIVES;
    text(this, W / 2, 244, full ? 'VIES AU MAX' : k ? 'TES VIES' : 'PLUS DE VIES !', 32, T.pink);
    const hy = 304;
    for (let i = 0; i < MAX_LIVES; i++) this.add.image(W / 2 + (i - 2) * 64, hy, 'heart').setScale(1.7).setAlpha(i < k ? 1 : 0.22);
    const timer = text(this, W / 2, 360, '', 20, T.white, { fontFamily: NUM });
    const upd = () => {
      const ms = nextIn();
      timer.setText(lives() >= MAX_LIVES ? 'Tu as toutes tes vies !' : `Prochaine vie dans ${fmt(ms)}`);
      if (lives() !== k) this.scene.restart(d);
    };
    upd(); this.time.addEvent({ delay: 1000, loop: true, callback: upd });
    text(this, W / 2, 392, 'Une vie revient toutes les 20 min', 16, T.dim, { fontFamily: NUM });
    if (!full) {
      button(this, W / 2, 458, 'Regarder une pub · +1', () => this.ad(() => { addLife(1); sfx.play('power'); close(true); }),
        { w: 380, h: 60, size: 22, ...SECONDARY, font: NUM });
      button(this, W / 2, 538, `Le plein (5) · ${bz(REFILL_PRICE)}`, () => {
        if (spend(REFILL_PRICE)) { addLife(MAX_LIVES); sfx.play('coin'); close(true); }
        else { this.scene.launch('Shop', { from: 'Lives', tab: 'gems', need: REFILL_PRICE }); this.scene.pause(); }
      }, { w: 380, h: 62, size: 24, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 1 });
      text(this, W / 2, 586, `Tu as ${bz(save.gems)} Bzz`, 16, T.dim, { fontFamily: NUM });
    }
    this.events.on('shopClosed', () => this.scene.restart(d));
    button(this, W / 2, 700, full && d.onReady ? 'Jouer' : 'Fermer', () => close(full), { w: 200, h: 48, size: 18, ...(full && d.onReady ? {} : SECONDARY) });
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
  landscapeReady = true;
  constructor() { super('Wheel'); }
  create(d: { from: string }) {
    const v = centerCam(this); veil(this, 0.88);
    const CX = (v.x0 + v.x1) / 2, CY = (v.y0 + v.y1) / 2;
    const pw = Math.min(v.VW - 60, 900), ph = Math.min(v.VH - 40, 520), px = CX - pw / 2, py = CY - ph / 2;
    const pg = this.add.graphics();
    board(pg, px, py + 14, pw, ph - 14);
    const close = () => { this.scene.stop(); this.scene.resume(d.from); this.scene.get(d.from).events.emit('shopClosed'); };
    const cb = gbtn(this, px + pw - 12, py + 18, 44, 40, '', PAL.red, close); const xg = this.add.graphics(); ([[OUT, 7], [0xffffff, 4.5]] as const).forEach(([c, w]) => xg.lineStyle(w, c).lineBetween(-8, -11, 8, 5).lineBetween(8, -11, -8, 5)); cb.c.add(xg);

    // ---- La roue
    const R = Math.min(ph * 0.35, 180), cx = px + 40 + R + 14, cy = CY + 6, n = WHEEL.length, seg = Math.PI * 2 / n;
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
    const ptr = this.add.container(cx, cy - R - 16), pt = this.add.graphics();
    pt.fillStyle(0x000000, 0.35).fillTriangle(-17, -14, 17, -14, 0, 30);
    pt.fillStyle(0x1a1530).fillTriangle(-17, -18, 17, -18, 0, 26);
    pt.fillStyle(C.gold).fillTriangle(-13, -15, 13, -15, 0, 20);
    pt.fillStyle(0x1a1530).fillCircle(0, -14, 11); pt.fillStyle(0xd0142f).fillCircle(0, -14, 8); pt.fillStyle(0xffffff, 0.6).fillCircle(-3, -17, 3);
    ptr.add(pt);

    // ---- Colonne droite
    const rx0 = cx + R + 50, rw = px + pw - 36 - rx0, RX = rx0 + rw / 2;
    ribbon(this, CX, py + 14, Math.min(420, pw - 160), 52, PAL.yellow, 'Roue du jour', 30);
    hd(this, RX, py + 78, 'Un tour gratuit par jour !', 18, '#ffffff');
    const info = this.add.container(0, 0);
    const jack = tag(this, info, 0, 0, 'Gros lot : 5 000 Bzz', { icon: 'globule', bg: C.gold, ba: 0.16, color: T.gold, h: 30, size: 13 });
    info.setPosition(RX - jack / 2, py + 112);
    const card = this.add.container(RX, CY + 30).setVisible(false);
    if (!wheelReady()) {
      const left = (today() + 1) * 86400000 + new Date().getTimezoneOffset() * 60000 - Date.now();
      const cg = this.add.graphics(); glass(cg, RX - rw / 2, CY - 40, rw, 96, 18, 0x0b0d1a, 0.6);
      clockIcon(cg, RX, CY - 12, 12, 0xb9b2e0);
      tx(this, RX, CY + 22, `Prochain tour dans ${Math.floor(left / 3600000)} h ${Math.floor(left / 60000) % 60} min`, 15, T.white, { align: 'center' }).setOrigin(0.5);
      gbtn(this, RX, py + ph - 58, 220, 56, 'Fermer', PAL.blue, close);
      return;
    }
    // Lots possibles
    const lots = this.add.container(0, 0), cols = 4, gap = 8, tw = Math.min(78, (rw - gap * (cols - 1)) / cols), th = tw * 0.92;
    const gx0 = RX - (cols * tw + (cols - 1) * gap) / 2, gy0 = py + 176;
    lots.add(hd(this, RX, gy0 - 14, 'LOTS POSSIBLES', 14, '#c8c0ff'));
    WHEEL.forEach((s, i) => {
      const x = gx0 + (i % cols) * (tw + gap), y = gy0 + Math.floor(i / cols) * (th + gap), lg = this.add.graphics();
      const dk = Phaser.Display.Color.IntegerToColor(s.c).darken(25).color, lt = Phaser.Display.Color.IntegerToColor(s.c).lighten(18).color; bevel(lg, x, y, tw, th - 4, 12, [s.c, dk, lt], 4);
      const im = this.add.image(x + tw / 2, y + th * 0.38, s.id ? 'b_' + s.id : 'globule').setScale(s.id ? 0.8 : 1);
      const lb = hd(this, x + tw / 2, y + th * 0.74, s.gems ? bz(s.gems) : `×${s.n ?? 1}`, 15);
      lots.add([lg, im, lb]);
    });
    let spun = false;
    const spin = gbtn(this, RX, py + ph - 62, Math.min(280, rw), 66, 'TOURNER', PAL.green, () => {
      if (spun) return; spun = true; spin.c.setVisible(false);
      const k = pickWheel();
      const end = -(k + 0.5) * seg + Math.PI * 2 * 6;
      save.wheel = today(); persist();
      let last = 0;
      this.tweens.add({ targets: wheel, rotation: end, duration: 4600, ease: 'Cubic.out',
        onUpdate: () => {
          const s = Math.floor((wheel.rotation + seg / 2) / seg);
          if (s !== last) { last = s; sfx.play('click'); this.tweens.killTweensOf(ptr); ptr.rotation = -0.35; this.tweens.add({ targets: ptr, rotation: 0, duration: 140, ease: 'Back.out' }); }
        },
        onComplete: () => {
          const r = WHEEL[k]; sfx.play('coin'); fast = true;
          this.time.addEvent({ delay: 120, repeat: 16, callback: lights });
          let label: string, icon: string;
          if (r.gems) { save.gems += r.gems; persist(); label = `+${bz(r.gems)} Bzz`; icon = 'globule'; }
          else { give(r.id!, r.n); label = `+${r.n} ${BOOSTERS.find(b => b.id === r.id)!.name}`; icon = 'b_' + r.id; }
          info.setVisible(false); lots.setVisible(false);
          const cg = this.add.graphics(); glass(cg, -rw / 2, -110, rw, 180, 20, 0x0b0d1a, 0.7, C.gold, 0.5);
          cg.fillStyle(C.gold, 0.15).fillCircle(0, -50, 46);
          const im = this.add.image(0, -50, icon).setScale(0);
          const t = tx(this, 0, 24, label, 24, T.green, { align: 'center' }).setOrigin(0.5);
          card.add([cg, im, cap(this, 0, -96, 'Tu gagnes', '#ffd166').setOrigin(0.5), t]).setVisible(true).setScale(0.6).setAlpha(0);
          this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 360, ease: 'Back.out' });
          this.tweens.add({ targets: im, scale: r.gems ? 2.4 : 2, duration: 500, delay: 150, ease: 'Back.out' });
          this.confetti(RX, CY - 20);
          gbtn(this, RX, py + ph - 58, 240, 60, 'Super !', PAL.green, close);
        } });
    }, 32);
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
