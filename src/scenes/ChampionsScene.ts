import Phaser from 'phaser';
import { T, FONT } from '../config';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { text, fadeIn, keys, bz } from '../ui';
import { OUT, PAL, type Pal, hd, bevel, well, gbtn, gbar, backBtn3, backdrop, fit } from '../ui3';
import { wallet, openShop } from './ShopScene';
import { liveAntennae } from '../antenna';
import { mosKey, equipped, equip, item, locked, RARITY, type Rarity } from '../cosmetics';
import {
  CHAMPIONS, hasChamp, level, frags, nextCost, stat, statFrac, canUpgrade, upgrade, champName, ROLE,
  STAT_NAME, STAT_COL, MAX_LVL, ONLINE_CAP, type StatId,
} from '../champions';

const ORDER: Rarity[] = ['base', 'commun', 'rare', 'epique', 'legendaire', 'pass'];
const shade = (c: number, k: number) => k > 0 ? Phaser.Display.Color.IntegerToColor(c).lighten(k).color : Phaser.Display.Color.IntegerToColor(c).darken(-k).color;
const rpal = (c: number): Pal => [c, shade(c, -28), shade(c, 22)];

/**
 * Écran Champions « vitrine » : le champion choisi flotte au-dessus de son oreiller, sous la lampe de chevet ;
 * sa fiche (compétences, Bzzlood, actions) à droite ; toute la collection défile au pouce en bas.
 */
export class ChampionsScene extends Phaser.Scene {
  landscapeReady = true;
  private sel = '';
  private static scroll = -1;
  constructor() { super('Champions'); }

  init(d: { id?: string }) { this.sel = d?.id || this.sel || equipped('skin'); }

  create() {
    this.events.off('shopClosed');
    responsiveMenu(this, { id: this.sel }); fadeIn(this);
    this.events.on('shopClosed', () => this.scene.restart({ id: this.sel }));
    const v = view(this), L = v.x0 + 16, R = v.x1 - 16, Y0 = v.y0, B = v.y1;
    const back = () => { ChampionsScene.scroll = -1; this.scene.start('Menu'); };
    keys(this, undefined, back);

    const id = this.sel, it = item(id, 'skin'), rar = RARITY[it?.rarity ?? 'base'];
    backdrop(this, v, 0x4f37c4);

    // Barre du haut
    backBtn3(this, L + 26, Y0 + 32, back);
    text(this, L + 62, Y0 + 30, 'CHAMPIONS', 26, T.gold).setOrigin(0, 0.5);
    const all = CHAMPIONS(), got = all.filter(c => hasChamp(c.id)).length;
    const cg = this.add.graphics(); bevel(cg, R - 268, Y0 + 17, 64, 26, 10, PAL.purple, 4);
    hd(this, R - 236, Y0 + 29, `${got}/${all.length}`, 15);
    wallet(this, R - 96, Y0 + 32);

    const railH = 78, stageB = B - railH - 6, colW = Math.min(310, (R - L) * 0.38);
    this.stage(id, rar.color, L, Y0 + 58, R - colW - 18, stageB);
    this.info(id, L, Y0 + 66);
    this.sheet(id, R - colW, Y0 + 62, colW, stageB - Y0 - 62);
    this.rail(all.map(c => c.id), L, B - railH + 4, R - L, railH - 10);
  }

  /** Scène : lampe de chevet, halo de rareté, oreiller, champion qui bourdonne. */
  private stage(id: string, col: number, x0: number, y0: number, x1: number, y1: number) {
    const have = hasChamp(id), cx = (x0 + x1) / 2 + 30, py = y1 - 44;
    const g = this.add.graphics();
    // Cône de lumière de la lampe, en marches de pixels
    for (let i = 0; i < 6; i++) {
      const t = i / 6, w0 = 30 + i * 10, w1 = 150 + i * 30;
      g.fillStyle(0xfff1b8, 0.045).fillPoints([{ x: cx - w0, y: y0 - 60 }, { x: cx + w0, y: y0 - 60 }, { x: cx + w1, y: py + 10 }, { x: cx - w1, y: py + 10 }], true);
      void t;
    }
    // Halo de rareté (anneaux pixel)
    const halo = this.add.graphics();
    for (let r = 150; r > 40; r -= 22) halo.fillStyle(col, 0.08).fillCircle(0, 0, r);
    halo.setPosition(cx, py - 100);
    this.tweens.add({ targets: halo, scale: 1.08, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Poussières dans la lumière
    for (let i = 0; i < 14; i++) {
      const d = this.add.rectangle(cx + Phaser.Math.Between(-130, 130), Phaser.Math.Between(y0, py), 3, 3, 0xfff1b8, 0.5);
      this.tweens.add({ targets: d, y: d.y - 40, alpha: 0, duration: Phaser.Math.Between(2500, 4500), repeat: -1, delay: i * 200 });
    }
    // Oreiller (pixel) avec passepoil couleur de rareté
    const pw = 290, ph = 54, px = cx - pw / 2, pg = this.add.graphics();
    pg.fillStyle(0x000000, 0.3).fillEllipse(cx, py + ph / 2 + 10, pw + 30, 22);
    pg.fillStyle(OUT).fillRoundedRect(px - 3, py - 3, pw + 6, ph + 6, 22);
    pg.fillStyle(0xb9b2e0).fillRoundedRect(px, py, pw, ph, 20);
    pg.fillStyle(0xeeeaff).fillRoundedRect(px, py, pw, ph - 10, 20);
    pg.fillStyle(0xffffff, 0.8).fillRoundedRect(px + 18, py + 6, pw * 0.45, 8, 4);
    for (let i = 0; i < 11; i++) pg.fillStyle(col).fillRect(px + 24 + i * 22, py + ph - 14, 12, 5); // passepoil pointillé
    for (const s of [-1, 1]) { // coins (petits pompons)
      const ex = cx + s * (pw / 2 + 2);
      pg.fillStyle(OUT).fillCircle(ex, py + 6, 8).fillCircle(ex, py + ph - 4, 8);
      pg.fillStyle(col).fillCircle(ex, py + 6, 5.5).fillCircle(ex, py + ph - 4, 5.5);
    }
    // Ombre du champion sur l'oreiller
    const sh = this.add.ellipse(cx, py + 12, 150, 18, 0x14112a, 0.35);
    // Champion
    const im = fit(this.add.image(cx, py - 100, mosKey('a', 2, id)), 330);
    if (have) liveAntennae(this, im); else im.setTint(0x14112a).setAlpha(0.92);
    this.tweens.add({ targets: im, y: py - 114, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: sh, scaleX: 0.8, alpha: 0.22, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0; this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; im.setTexture(mosKey(f % 2 ? 'b' : 'a', 2, id)); } });
    if (!have) {
      const q = hd(this, cx, py - 104, '?', 72, '#ffe27a');
      this.tweens.add({ targets: q, scale: 1.12, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // Des « z » s'échappent de l'oreiller
    this.time.addEvent({
      delay: 900, loop: true, callback: () => {
        const z = text(this, cx + Phaser.Math.Between(-90, 90), py + 4, 'z', Phaser.Math.Between(14, 22), '#d9d3ff', { fontFamily: FONT }).setAlpha(0.9);
        this.tweens.add({ targets: z, y: py - 50, x: z.x + Phaser.Math.Between(-20, 20), alpha: 0, duration: 2200, onComplete: () => z.destroy() });
      },
    });
    // Toucher le champion : petit bourdonnement de joie
    this.add.zone(cx, py - 92, 220, 160).setInteractive({ useHandCursor: true }).on('pointerup', () => {
      sfx.unlock(); sfx.play('click');
      this.tweens.add({ targets: im, angle: { from: -10, to: 10 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => im.setAngle(0) });
    });
  }

  /** Nom, rareté, rôle et petite phrase de lore (haut gauche). */
  private info(id: string, x: number, y: number) {
    const it = id === 'classique' ? item('classique', 'skin') : item(id, 'skin'), rar = RARITY[it.rarity];
    const tg = this.add.graphics(), lab = hd(this, 0, y + 12, rar.label.toUpperCase(), 13).setOrigin(0, 0.5);
    bevel(tg, x, y, lab.width + 20, 22, 8, rpal(rar.color), 4); lab.setX(x + 10); this.children.bringToTop(lab);
    const n = hd(this, x, y + 52, champName(id), 40).setOrigin(0, 0.5);
    if (n.width > 250) n.setScale(250 / n.width);
    text(this, x + 2, y + 82, ROLE[id] || 'Équilibré', 15, rar.css).setOrigin(0, 0.5);
    text(this, x + 2, y + 100, '« ' + it.desc + ' »', 12, '#c9c3ee', { fontStyle: 'italic', wordWrap: { width: 190 }, align: 'left' }).setOrigin(0, 0);
  }

  /** Fiche : niveau + fiole de Bzzlood, compétences, actions. */
  private sheet(id: string, x: number, y: number, w: number, h: number) {
    const have = hasChamp(id), lvl = level(id), nc = nextCost(id), it = item(id, 'skin');
    const g = this.add.graphics();
    // Niveau + fiole
    if (have) {
      bevel(g, x, y, 54, 50, 14, PAL.purple, 5);
      text(this, x + 27, y + 12, 'NIV', 11, '#ffffff');
      hd(this, x + 27, y + 32, String(lvl), 24);
      if (nc) this.vial(x + 66, y + 6, w - 66, frags(id), nc.frags);
      else hd(this, x + 66, y + 26, 'NIVEAU MAX !', 20, '#ffe27a').setOrigin(0, 0.5);
    } else {
      const why = locked(it);
      well(g, x, y, w, 54, 14);
      hd(this, x + 14, y + 17, it.rarity === 'pass' ? 'Récompense du Bzz Pass' : 'À débloquer', 16, '#ffe27a').setOrigin(0, 0.5);
      text(this, x + 14, y + 38, why || 'Boutique (onglet Style) ou coffres', 12, '#d9d3ff', { align: 'left', wordWrap: { width: w - 24 } }).setOrigin(0, 0.5);
    }
    // Compétences
    const sy = y + 68, sh = 108;
    well(g, x, sy, w, sh, 16);
    const bw = w - 166;
    (['spd', 'pow', 'res'] as StatId[]).forEach((s, i) => {
      const yy = sy + 22 + i * 32, cur = stat(id, s), nxt = nc ? stat(id, s, lvl + 1) : cur;
      hd(this, x + 12, yy, STAT_NAME[s], 14).setOrigin(0, 0.5);
      gbar(g, x + 96, yy - 6, bw, 12, statFrac(cur), STAT_COL[s]);
      hd(this, x + 104 + bw, yy, String(cur), 14).setOrigin(0, 0.5);
      if (nc && have) hd(this, x + w - 8, yy, `+${nxt - cur}`, 12, '#7dffa8').setOrigin(1, 0.5);
    });
    // Actions
    const by = sy + sh + 16, bx = x + w / 2;
    if (!have) {
      if (it.rarity === 'pass') { gbtn(this, bx, by + 26, w, 52, 'VOIR LE BZZ PASS', PAL.red, () => this.scene.start('Pass'), 20); return; }
      if (it.quest) {
        const c = Math.min(it.quest.cur(), it.quest.max);
        hd(this, x, by + 6, it.quest.label, 13, '#ffe27a').setOrigin(0, 0.5);
        gbar(g, x, by + 20, w, 16, c / it.quest.max, 0xffcc33);
        hd(this, bx, by + 27, `${c} / ${it.quest.max}`, 12);
        return;
      }
      const b = gbtn(this, bx, by + 26, w, 52, `OBTENIR · ${bz(it.price)}`, PAL.yellow, () => openShop(this, 'style'), 20);
      this.icon(b, w);
      return;
    }
    const eq = id === equipped('skin');
    if (nc) {
      const why = canUpgrade(id), ok = !why;
      const b = gbtn(this, bx, by + 26, w, 52, `AMÉLIORER · ${bz(nc.bzz)}`, ok ? PAL.green : PAL.grey, () => {
        if (why === 'bzz') { openShop(this, 'gems', nc.bzz - save.gems); return; }
        if (why === 'frags') { openShop(this, 'champs'); return; }
        if (upgrade(id)) { sfx.play('fanfare'); this.cameras.main.flash(250, 180, 150, 255); this.time.delayedCall(260, () => this.scene.restart({ id })); }
      }, 19);
      this.icon(b, w);
      if (ok) this.tweens.add({ targets: b.c, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      else text(this, bx, by + 66, why === 'frags' ? `Il manque ${nc.frags - frags(id)} Bzzlood` : `Il manque ${bz(nc.bzz - save.gems)} Bzz`, 12, '#ff9fab');
    }
    const ey = by + (nc ? 96 : 26);
    if (eq) {
      const t = hd(this, bx, ey, '✓ ÉQUIPÉ', 18, '#7dffa8');
      void t;
    } else gbtn(this, bx, ey, w, 42, 'ÉQUIPER', PAL.blue, () => {
      if (id !== 'classique') equip(it); else { save.equip = { ...(save.equip || {}), skin: 'classique' }; persist(); }
      sfx.play('fanfare'); this.scene.restart({ id });
    }, 17);
    if (lvl > ONLINE_CAP) text(this, bx, ey + 30, `En ligne : niveau ${ONLINE_CAP} max`, 11, '#b9b2e0');
  }

  /** Icône Bzz à gauche du libellé d'un bouton. */
  private icon(b: { c: Phaser.GameObjects.Container; t: Phaser.GameObjects.Text }, w: number) {
    const ic = this.add.image(0, -3, 'globule').setScale(1.1);
    b.c.add(ic); ic.x = -b.t.width / 2 - 4; b.t.x = 14;
    void w;
  }

  /** Fiole de Bzzlood : tube de verre, bouchon, sang qui se remplit ; flèche qui saute quand c'est prêt. */
  private vial(x: number, y: number, w: number, n: number, need: number) {
    const g = this.add.graphics(), f = Math.min(1, n / need), ready = n >= need, h = 30, tw = w - 46;
    hd(this, x + 2, y - 2, 'Bzzlood', 12, '#ff8a9a').setOrigin(0, 0.5);
    const ty = y + 8;
    g.fillStyle(OUT).fillRoundedRect(x - 3, ty - 3, tw + 6, h + 6, 14);
    g.fillStyle(0x8a6b4a).fillRect(x + tw - 4, ty - 2, 14, h + 4); // bouchon
    g.fillStyle(OUT).fillRect(x + tw + 10, ty - 2, 3, h + 4);
    g.fillStyle(0x2a1d4f).fillRoundedRect(x, ty, tw - 4, h, 12);
    if (f > 0) {
      const fw = Math.max(18, (tw - 4) * f);
      g.fillStyle(0xb3122a).fillRoundedRect(x, ty + 4, fw, h - 4, 12);
      g.fillStyle(0xff3048).fillRoundedRect(x, ty + 4, fw, h - 12, 10);
      for (let i = 0; i < 3; i++) g.fillStyle(0xff9fab, 0.8).fillRect(x + 10 + i * fw * 0.3, ty + 10 + (i % 2) * 6, 4, 4); // bulles
    }
    g.fillStyle(0xffffff, 0.3).fillRoundedRect(x + 8, ty + 4, tw - 24, 5, 3); // reflet du verre
    hd(this, x + (tw - 4) / 2, ty + h / 2, `${n} / ${need}`, 14);
    if (ready) {
      const a = this.add.container(x + tw + 32, ty + h / 2), ag = this.add.graphics();
      ag.fillStyle(OUT).fillCircle(0, 0, 14).fillStyle(0x2e9120).fillCircle(0, 1.5, 12).fillStyle(0x5fd63b).fillCircle(0, -0.5, 11.5);
      a.add([ag, hd(this, 0, -2, '↑', 16)]);
      this.tweens.add({ targets: a, y: a.y - 6, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.out' });
    }
  }

  /** Collection en bas : vignettes triées par rareté, défilement au pouce. */
  private rail(ids: string[], x: number, y: number, w: number, h: number) {
    const list = [...ids].sort((a, b) => ORDER.indexOf(item(a, 'skin')?.rarity ?? 'base') - ORDER.indexOf(item(b, 'skin')?.rarity ?? 'base'));
    const s = h - 8, gap = 10, total = list.length * (s + gap) - gap, maxS = Math.max(0, total - w + 20);
    const bg = this.add.graphics(); bg.fillStyle(OUT, 0.45).fillRoundedRect(x, y - 6, w, h + 8, 18);
    const c = this.add.container(x + 10, y);
    const mk = this.make.graphics({}, false); mk.fillRect(x, y - 20, w, h + 30);
    c.setMask(mk.createGeometryMask());
    list.forEach((cid, i) => {
      const have = hasChamp(cid), on = cid === this.sel, r = RARITY[item(cid, 'skin')?.rarity ?? 'base'];
      const cx = i * (s + gap), cy = on ? -6 : 0, g = this.add.graphics();
      if (on) g.fillStyle(0xffe27a).fillRoundedRect(cx - 5, cy - 5, s + 10, s + 16, 17);
      bevel(g, cx, cy, s, s, 13, have ? rpal(r.color) : [0x2e2a5e, 0x1e1a46, 0x3d3878], 5);
      g.fillStyle(have ? 0x4a3fb0 : 0x241f52).fillRoundedRect(cx + 5, cy + 5, s - 10, s - 10, 9);
      const im = fit(this.add.image(cx + s / 2, cy + s / 2, mosKey('a', 2, cid)), s - 12);
      if (!have) im.setTint(0x14112a).setAlpha(0.85);
      c.add([g, im]);
      if (have) {
        const eq = cid === equipped('skin'), up = !canUpgrade(cid);
        if (eq || up) {
          const bg2 = this.add.graphics(), bx = cx + s - 4, byy = cy + 4;
          bg2.fillStyle(OUT).fillCircle(bx, byy, 11).fillStyle(eq ? 0x5fd63b : 0xff3b55).fillCircle(bx, byy, 8.5);
          c.add([bg2, hd(this, bx, byy - 1, eq ? '✓' : '↑', 11)]);
        }
        if (level(cid) > 1) c.add(hd(this, cx + 12, cy + s - 10, String(level(cid)), 13, '#ffe27a'));
      }
    });
    // Position initiale : garder la place, sinon centrer le champion choisi
    const si = list.indexOf(this.sel);
    let off = ChampionsScene.scroll >= 0 ? ChampionsScene.scroll : Phaser.Math.Clamp(si * (s + gap) - w / 2 + s / 2, 0, maxS);
    off = Phaser.Math.Clamp(off, 0, maxS);
    const place = () => { c.x = x + 10 - off; };
    place();
    // Glisser / toucher
    const z = this.add.zone(x, y - 10, w, h + 20).setOrigin(0).setInteractive();
    let sx = 0, so = 0, moved = false, down = false;
    z.on('pointerdown', (p: Phaser.Input.Pointer) => { down = true; moved = false; sx = p.x; so = off; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!down) return;
      const dx = p.x - sx; if (Math.abs(dx) > 8) moved = true;
      off = Phaser.Math.Clamp(so - dx / this.cameras.main.zoom, 0, maxS); place();
    });
    this.input.on('pointerup', () => { down = false; });
    z.on('pointerup', (p: Phaser.Input.Pointer) => {
      down = false; if (moved) return;
      const wp = this.cameras.main.getWorldPoint(p.x, p.y), i = Math.floor((wp.x - c.x) / (s + gap));
      const cid = list[i]; if (!cid || (wp.x - c.x) - i * (s + gap) > s) return;
      sfx.unlock(); sfx.play('click'); ChampionsScene.scroll = off; this.scene.restart({ id: cid });
    });
    // Indices de défilement
    if (maxS > 0) {
      const fade = this.add.graphics();
      fade.fillGradientStyle(0x2a1b78, 0x2a1b78, 0x2a1b78, 0x2a1b78, 0, 0.9, 0, 0.9).fillRect(x + w - 40, y - 6, 40, h + 8);
    }
    void MAX_LVL;
  }
}
