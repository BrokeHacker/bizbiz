import Phaser from 'phaser';
import { W, T, C, NUM } from '../config';
import { centerCam, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { text, panel, button, SECONDARY } from '../ui';
import { lives, nextIn, fmt, addLife, watchAd, MAX_LIVES, REFILL_PRICE } from '../lives';
import { BOOSTERS, PACKS, WHEEL, CONTINUE_PRICE, purchase, buyBooster, bundlePrice, isUnlocked, count, spend, give, today, wheelReady, type BId } from '../boosters';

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
    t.setText(String(save.gems)); const w = t.width + 76;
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
export function openShop(scene: Phaser.Scene, tab: 'gems' | 'boosters' = 'gems', need = 0) {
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
  private tabsC?: Phaser.GameObjects.Container; private drawTabs = () => {}; private from = ''; private tab: 'gems' | 'boosters' = 'gems'; private need = 0;
  private body: Phaser.GameObjects.Container | null = null;
  private bal!: Phaser.GameObjects.Text;

  create(d: { from: string; tab: 'gems' | 'boosters'; need: number }) {
    this.from = d.from; this.tab = d.tab; this.need = d.need || 0;
    centerCam(this); veil(this);
    panel(this, 40, 60, W - 80, 840, C.panel, C.gold);
    text(this, W / 2, 104, 'BOUTIQUE', 32, T.gold);
    this.add.image(W / 2 - 40, 146, 'globule');
    this.bal = text(this, W / 2 - 20, 146, '', 22, T.white, { fontFamily: NUM }).setOrigin(0, 0.5);
    const tabs: ['gems' | 'boosters', string][] = [['gems', 'BZZ'], ['boosters', 'BONUS']];
    this.drawTabs = () => { this.tabsC?.destroy(); this.tabsC = this.add.container(0, 0);
      tabs.forEach(([k, label], i) => this.tabsC!.add(button(this, W / 2 - 100 + i * 200, 196, label, () => { this.tab = k; this.render(); }, { w: 180, h: 44, size: 18, ...(this.tab === k ? {} : SECONDARY) }))); };
    button(this, W / 2, 858, 'Fermer', () => this.close(), { w: 200, h: 48, size: 18, ...SECONDARY });
    this.input.keyboard?.once('keydown-ESC', () => this.close());
    this.render();
  }

  private close() {
    this.scene.stop();
    const f = this.scene.get(this.from); this.scene.resume(this.from); f.events.emit('shopClosed');
  }

  private render() {
    this.drawTabs(); this.body?.destroy(); const c = this.body = this.add.container(0, 0);
    this.bal.setText(`${save.gems} Bzz`);
    const add = <O extends Phaser.GameObjects.GameObject>(o: O) => { c.add(o); return o; };
    const row = (y: number, h = 76) => { const g = add(this.add.graphics()); const p = new Painter(g); p.rrect(64, y - h / 2, W - 128, h, 12, C.panel2); return p; };
    if (this.tab === 'gems') {
      if (this.need > save.gems) add(text(this, W / 2, 242, `Il te manque ${this.need - save.gems} Bzz`, 18, T.rose));
      let y = 282;
      for (const pk of PACKS) {
        if (pk.once && save.bought[pk.id]) continue;
        const big = pk.id === 'starter', h = big ? 118 : 72, cy = y + (big ? 22 : 0);
        const p = row(cy, h); if (big || pk.items) p.rrect(64, cy - h / 2, 8, h, 4, C.gold);
        add(this.add.image(104, y, 'globule').setScale(pk.gems >= 1000 ? 2 : pk.gems >= 300 ? 1.8 : pk.gems >= 140 ? 1.6 : pk.gems >= 60 ? 1.4 : 1.2));
        add(text(this, 132, y - 13, `${pk.gems} Bzz`, 26, T.gold, { fontFamily: NUM }).setOrigin(0, 0.5));
        const extra = pk.once ? pk.name : [pk.bonus ? `+${pk.bonus} offerts` : pk.name, pk.items ? `+${Object.values(pk.items)[0]} de chaque bonus`.replace(' bonus', pk.bonus! >= 400 ? '' : ' bonus') : ''].filter(Boolean).join(' · ');
        add(text(this, 132, y + 16, extra, 16, pk.bonus ? T.green : T.dim, { ...(pk.bonus ? { fontFamily: NUM } : {}), wordWrap: { width: 250 } }).setOrigin(0, 0.5));
        if (pk.tag) add(text(this, W - 72, cy - h / 2 - 2, pk.tag, 15, '#1a1530', { fontFamily: NUM, backgroundColor: '#ffd166', padding: { x: 7, y: 3 }, stroke: undefined, strokeThickness: 0, fontStyle: 'normal' }).setOrigin(1, 0.5));
        if (big) { const ids = Object.keys(pk.items!) as BId[]; ids.forEach((id, i) => add(this.add.image(146 + i * 42, y + 60, 'b_' + id).setScale(0.72))); add(text(this, 146 + ids.length * 42 - 6, y + 60, '×2', 20, T.white, { fontFamily: NUM }).setOrigin(0, 0.5)); }
        add(button(this, W - 142, y + 2, pk.price, async () => {
          if (await purchase(pk)) { sfx.play('coin'); this.toast(`+${pk.gems} Bzz !`); this.render(); }
        }, { w: 140, h: 54, size: 26, fill: 0x7dffa8, shadow: 0x3fae6a, font: NUM }));
        y += big ? 140 : 82;
      }
      add(text(this, W / 2, 812, 'Démo : les achats sont simulés, rien n’est débité.', 14, T.dim));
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
          add(button(this, W - 120 + dx, y, `×${n}\n${price} Bzz`, () => {
            if (buyBooster(b.id, n)) { sfx.play('coin'); this.toast(`+${n} ${b.name}`); this.render(); }
            else { this.need = price; this.tab = 'gems'; this.render(); }
          }, { w: 84, h: 62, size: 19, font: NUM, ...(n === 3 ? { fill: C.gold } : SECONDARY) }));
        }
        y += 92;
      }
      add(text(this, W / 2, 812, 'Lot de 3 : tu paies 2,5', 17, T.dim, { fontFamily: NUM }));
    }
  }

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
    button(this, W / 2, 600, `CONTINUER · ${price}`, yes, { w: 320, h: 62, size: 26, font: NUM, icon: 'globule', iconScale: 1, ...(ok ? { fill: 0x7dffa8, shadow: 0x3fae6a } : { fill: 0x4a4570, shadow: 0x2a2648, color: '#8a84b0' }) });
    text(this, W / 2, 650, ok ? `Tu as ${save.gems} Bzz` : `Pas assez de Bzz (tu en as ${save.gems})`, 16, ok ? T.dim : T.rose, { fontFamily: NUM });
    button(this, W / 2, 704, 'Abandonner', () => { this.scene.stop(); d.onNo(); }, { w: 200, h: 46, size: 17, ...SECONDARY });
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
      button(this, W / 2, 620, `Le plein (5) · ${REFILL_PRICE}`, () => {
        if (spend(REFILL_PRICE)) { addLife(MAX_LIVES); sfx.play('coin'); close(true); }
        else { this.scene.launch('Shop', { from: 'Lives', tab: 'gems', need: REFILL_PRICE }); this.scene.pause(); }
      }, { w: 380, h: 62, size: 24, font: NUM, fill: 0x7dffa8, shadow: 0x3fae6a, icon: 'globule', iconScale: 1 });
      text(this, W / 2, 672, `Tu as ${save.gems} Bzz`, 16, T.dim, { fontFamily: NUM });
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
      const t = text(this, rx * R * 0.4, ry * R * 0.4, s.gems ? '×' + s.gems : '', 18, T.white).setRotation(a + Math.PI / 2);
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
      const k = Math.floor(Math.random() * n), seg = Math.PI * 2 / n;
      const end = -(k + 0.5) * seg + Math.PI * 2 * 6;
      save.wheel = today(); persist();
      let last = 0;
      this.tweens.add({ targets: wheel, rotation: end, duration: 4200, ease: 'Cubic.out',
        onUpdate: () => { const s = Math.floor(wheel.rotation / seg); if (s !== last) { last = s; sfx.play('click'); } },
        onComplete: () => {
          const r = WHEEL[k]; sfx.play('coin');
          if (r.gems) { save.gems += r.gems; persist(); msg.setText(`+${r.gems} Bzz !`); }
          else { give(r.id!, r.n); msg.setText(`+${r.n} ${BOOSTERS.find(b => b.id === r.id)!.name} !`); }
          this.tweens.add({ targets: msg, scale: 1.15, duration: 300, yoyo: true, repeat: 2 });
          button(this, W / 2, 800, 'Super !', close, { w: 220, h: 54, size: 20 });
        } });
    }, { w: 280, h: 62, size: 26 });
    this.tweens.add({ targets: spin, scale: 1.06, duration: 500, yoyo: true, repeat: -1 });
    button(this, W - 100, 150, '×', close, { w: 44, h: 40, size: 22, ...SECONDARY });
  }
}
