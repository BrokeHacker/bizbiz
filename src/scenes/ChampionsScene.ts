import Phaser from 'phaser';
import { T, FONT } from '../config';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { text, fadeIn, keys, bz } from '../ui';
import { OUT, PAL, type Pal, hd, bevel, gbtn, backBtn3, backdrop, fit } from '../ui3';
import { wallet, openShop } from './ShopScene';
import { liveAntennae } from '../antenna';
import { mosKey, equipped, equip, item, NEED, RARITY, type Rarity } from '../cosmetics';
import {
  CHAMPIONS, hasChamp, level, frags, nextCost, stat, statFrac, canUpgrade, upgrade, champName, ROLE,
  STAT_NAME, STAT_COL, ONLINE_CAP, type StatId,
} from '../champions';

/** Maquette de référence (planche « Champions A — Vitrine ») : tout est placé dans ce repère puis mis à l'échelle. */
const DW = 844, DH = 390;
const ORDER: Rarity[] = ['base', 'commun', 'rare', 'epique', 'legendaire', 'pass'];
/** Couleurs vives de rareté (face, tranche sombre, reflet). */
const RP: Record<Rarity, Pal> = {
  base: [0x9a94c8, 0x6b6596, 0xc9c3ee],
  commun: [0x4fb3f0, 0x2a73b0, 0x9fdcff],
  rare: [0xff9a3c, 0xc8621c, 0xffc98a],
  epique: [0xa66bff, 0x6a33c9, 0xd2b5ff],
  legendaire: [0x3fd67a, 0x1f8f4c, 0x9dffbf],
  pass: [0xff5d73, 0xae2138, 0xff9fab],
};

/** Textures douces générées une fois (lueur ronde, rayons, faisceau), teintées ensuite. */
function softTex(scene: Phaser.Scene) {
  const T = scene.textures;
  if (!T.exists('ch_glow')) {
    const c = T.createCanvas('ch_glow', 256, 256)!, x = c.getContext();
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); c.refresh();
  }
  if (!T.exists('ch_rays')) {
    const c = T.createCanvas('ch_rays', 512, 512)!, x = c.getContext();
    const g = x.createRadialGradient(256, 256, 20, 256, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, w = Math.PI / 22;
      x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 256, a - w, a + w); x.closePath(); x.fill();
    }
    c.refresh();
  }
  if (!T.exists('ch_beam')) {
    const c = T.createCanvas('ch_beam', 128, 256)!, x = c.getContext();
    const g = x.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(8, 256); x.lineTo(120, 256); x.lineTo(100, 0); x.lineTo(28, 0); x.closePath(); x.fill();
    const h = x.createLinearGradient(0, 0, 128, 0);
    h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 128, 256); c.refresh();
  }
}

/** Petite icône dessinée pour chaque compétence (pas d'émoji). */
function statIcon(g: Phaser.GameObjects.Graphics, s: StatId, x: number, y: number, c: number) {
  g.fillStyle(OUT).fillCircle(x, y, 12).fillStyle(Phaser.Display.Color.IntegerToColor(c).darken(30).color).fillCircle(x, y + 1, 10).fillStyle(c).fillCircle(x, y - 0.5, 9.5);
  g.fillStyle(0xffffff);
  if (s === 'spd') { for (const dx of [-4, 2]) g.fillTriangle(x + dx - 2, y - 5, x + dx + 4, y, x + dx - 2, y + 5); }
  else if (s === 'pow') { g.fillRect(x - 1, y - 7, 2.5, 10); g.fillTriangle(x - 3, y + 2, x + 4, y + 2, x + 0.5, y + 8); }
  else { g.fillPoints([{ x: x - 6, y: y - 6 }, { x: x + 6, y: y - 6 }, { x: x + 6, y: y }, { x: x, y: y + 7 }, { x: x - 6, y: y }], true); g.fillStyle(c).fillRect(x - 1, y - 4, 2, 7); }
}

/**
 * Écran Champions « vitrine » : le champion en grand sur son socle lumineux, sa fiche à droite,
 * toute la collection en carrousel au pouce en bas.
 */
export class ChampionsScene extends Phaser.Scene {
  landscapeReady = true;
  private sel = '';
  private static scroll = -1;
  private enter = true;
  private root?: Phaser.GameObjects.Container;
  private k = 1; private ox = 0; private oy = 0;
  constructor() { super('Champions'); }

  init(d: { id?: string }) { this.enter = !d?.id; this.sel = d?.id || this.sel || equipped('skin'); this.root = undefined; }

  create() {
    this.events.off('shopClosed');
    responsiveMenu(this, { id: this.sel }); fadeIn(this);
    this.events.on('shopClosed', () => this.scene.restart({ id: this.sel }));
    const v = view(this);
    const back = () => { ChampionsScene.scroll = -1; this.scene.start('Menu'); };
    keys(this, undefined, back);
    const id = this.sel, rar = item(id, 'skin')?.rarity ?? 'base';

    softTex(this);
    // Fond teinté par la rareté (mêlé au violet maison)
    const mix = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0x5b3fd1), Phaser.Display.Color.ValueToColor(RP[rar][1]), 100, 28);
    backdrop(this, v, Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b));
    // Repère de la maquette, centré et mis à l'échelle de l'écran
    this.k = Math.min(v.VW / DW, v.VH / DH);
    this.ox = v.x0 + (v.VW - DW * this.k) / 2; this.oy = v.y0 + (v.VH - DH * this.k) / 2;
    const first = this.children.list.length;

    // Barre du haut
    backBtn3(this, 16 + 25, 12 + 22, back);
    text(this, 76, 32, 'CHAMPIONS', 26, T.gold).setOrigin(0, 0.5);
    const all = CHAMPIONS(), got = all.filter(c => hasChamp(c.id)).length;
    const pg = this.add.graphics(), pt = hd(this, 0, 31, `${got} / ${all.length}`, 14);
    const pw = pt.width + 22; bevel(pg, DW - 196 - pw, 19, pw, 24, 9, PAL.purple, 4); pt.setX(DW - 196 - pw / 2); this.children.bringToTop(pt);
    wallet(this, DW - 96, 32);

    this.stage(id, rar);
    this.info(id, rar);
    this.sheet(id);
    this.rail(all.map(c => c.id));

    // Tout ce qui a été créé passe dans le repère mis à l'échelle
    const made = this.children.list.slice(first);
    this.root = this.add.container(this.ox, this.oy).setScale(this.k);
    this.root.add(made as Phaser.GameObjects.GameObject[]);
  }

  /** Halo, rayons, socle et champion. */
  private stage(id: string, rar: Rarity) {
    const have = hasChamp(id), p = RP[rar], cx = 250, cy = 180, base = 260;
    const ADD = Phaser.BlendModes.ADD;
    // Lueur et rayons doux (dégradés), qui respirent et tournent
    const glow = this.add.image(cx, cy + 10, 'ch_glow').setTint(p[0]).setDisplaySize(520, 400).setAlpha(0.55).setBlendMode(ADD);
    const rays = this.add.image(cx, cy + 6, 'ch_rays').setTint(p[2]).setDisplaySize(560, 560).setAlpha(0.45).setBlendMode(ADD);
    this.tweens.add({ targets: rays, angle: 360, duration: 60000, repeat: -1 });
    this.tweens.add({ targets: glow, alpha: 0.38, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const fade = this.add.graphics(); // les rayons s'éteignent derrière le socle
    fade.fillGradientStyle(0x14112a, 0x14112a, 0x14112a, 0x14112a, 0, 0, 0.55, 0.55).fillRect(-120, 262, 700, 70);
    // Socle : cylindre en relief, anneau lumineux, faisceau
    const s = this.add.graphics(), sw = 250, sh = 52, top = base - 10;
    s.fillStyle(0x000000, 0.35).fillEllipse(cx, base + 22, sw + 40, 30);
    s.fillStyle(OUT).fillEllipse(cx, base + 10, sw + 8, sh + 8).fillRect(cx - sw / 2 - 4, top, sw + 8, 20);
    s.fillStyle(OUT).fillEllipse(cx, top, sw + 8, sh + 8);
    s.fillStyle(p[1]).fillEllipse(cx, base + 10, sw, sh).fillRect(cx - sw / 2, top, sw, 20);
    s.fillStyle(0x000000, 0.18).fillRect(cx + sw * 0.18, top, sw * 0.32, 20).fillEllipse(cx + sw * 0.32, base + 10, sw * 0.36, sh * 0.6);
    s.fillStyle(0xffffff, 0.16).fillRect(cx - sw * 0.42, top + 2, sw * 0.14, 18);
    s.fillStyle(p[0]).fillEllipse(cx, top, sw, sh);
    s.fillStyle(p[2], 0.85).fillEllipse(cx, top - 2, sw - 18, sh - 14);
    s.fillStyle(p[0]).fillEllipse(cx, top + 1, sw - 34, sh - 22);
    s.fillStyle(p[1], 0.7).fillEllipse(cx, top + 2, sw - 90, sh - 30);
    for (let i = 0; i < 14; i++) { // liseré pixel sur la tranche
      const a = Math.PI * (0.06 + 0.88 * i / 13);
      s.fillStyle(p[2]).fillRect(cx - Math.cos(a) * (sw / 2 - 10) - 2, top + 14 + Math.sin(a) * (sh / 2 - 6), 4, 4);
    }
    const beam = this.add.image(cx, top - 2, 'ch_beam').setOrigin(0.5, 1).setTint(p[2]).setDisplaySize(190, 190).setAlpha(0.32).setBlendMode(ADD);
    this.tweens.add({ targets: beam, alpha: 0.18, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const sh2 = this.add.ellipse(cx, top + 2, 120, 16, 0x14112a, 0.4);
    // Particules qui montent du socle
    this.time.addEvent({
      delay: 260, loop: true, callback: () => {
        if (!this.root) return;
        const d = this.add.rectangle(cx + Phaser.Math.Between(-70, 70), top - 4, 4, 4, p[2], 0.9).setBlendMode(ADD);
        this.root.addAt(d, this.root.getIndex(beam) + 1);
        this.tweens.add({ targets: d, y: top - Phaser.Math.Between(80, 150), alpha: 0, duration: Phaser.Math.Between(1400, 2200), onComplete: () => d.destroy() });
      },
    });
    // Champion
    const im = fit(this.add.image(cx, cy - 4, mosKey('a', 2, id)), 236);
    const sc = im.scale;
    if (have) liveAntennae(this, im); else im.setTint(0x0e0b22).setAlpha(0.9);
    this.tweens.add({ targets: im, y: cy - 14, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: sh2, scaleX: 0.78, alpha: 0.24, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0; this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; im.setTexture(mosKey(f % 2 ? 'b' : 'a', 2, id)); } });
    // Arrivée : depuis le menu il tombe sur le socle ; en changeant de champion il « pop »
    if (this.enter) { im.y = cy - 140; im.setAlpha(0); this.tweens.add({ targets: im, y: cy - 4, alpha: have ? 1 : 0.9, duration: 520, ease: 'Back.out' }); }
    else { im.setScale(sc * 0.6); this.tweens.add({ targets: im, scale: sc, duration: 260, ease: 'Back.out' }); }
    // Petite touche BzzBzz : des « z » s'élèvent du socle
    this.time.addEvent({
      delay: 1300, loop: true, callback: () => {
        if (!this.root) return;
        const z = text(this, cx + Phaser.Math.Between(-90, 90), top, 'z', Phaser.Math.Between(13, 19), '#ffffff', { fontFamily: FONT }).setAlpha(0.75);
        this.root.addAt(z, this.root.getIndex(im));
        this.tweens.add({ targets: z, y: top - 70, x: z.x + Phaser.Math.Between(-16, 16), alpha: 0, duration: 2200, onComplete: () => z.destroy() });
      },
    });
    // Toucher le champion : il se trémousse
    this.add.zone(cx, cy, 240, 170).setInteractive({ useHandCursor: true }).on('pointerup', () => {
      sfx.unlock(); sfx.play('click');
      this.tweens.add({ targets: im, angle: { from: -9, to: 9 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => im.setAngle(0) });
    });
  }

  /** Rareté, nom, rôle, lore (haut gauche) et niveau + Bzzlood (bas gauche). */
  private info(id: string, rar: Rarity) {
    const p = RP[rar], x = 22, have = hasChamp(id);
    const tg = this.add.graphics(), lab = hd(this, 0, 79, RARITY[rar].label.toUpperCase(), 12).setOrigin(0, 0.5);
    bevel(tg, x, 67, lab.width + 18, 22, 8, p, 4); lab.setX(x + 9); this.children.bringToTop(lab);
    const n = hd(this, x, 122, champName(id), 40).setOrigin(0, 0.5);
    if (n.width > 220) n.setScale(220 / n.width);
    text(this, x + 1, 152, ROLE[id] || 'Équilibré', 14, RARITY[rar].css).setOrigin(0, 0.5);

    const y = 250, g = this.add.graphics();
    if (!have) {
      fit(this.add.image(x + 15, y + 22, 'lock'), 28);
      hd(this, x + 36, y + 22, 'À débloquer', 18, '#ffe27a').setOrigin(0, 0.5);
      return;
    }
    const lvl = level(id), nc = nextCost(id);
    bevel(g, x, y, 54, 50, 15, PAL.purple, 5);
    text(this, x + 27, y + 12, 'NIV', 10, '#ffffff');
    hd(this, x + 27, y + 31, String(lvl), 24);
    if (!nc) { hd(this, x + 66, y + 26, 'NIVEAU MAX', 18, '#ffe27a').setOrigin(0, 0.5); return; }
    const n2 = frags(id), ready = n2 >= nc.frags, bx = x + 66, by = y + 26, bw = 120;
    hd(this, bx, y + 10, 'Bzzlood', 12, '#ff8a9a').setOrigin(0, 0.5);
    g.fillStyle(OUT).fillRoundedRect(bx - 2.5, by - 2.5, bw + 5, 19, 9.5);
    g.fillStyle(0x1a1550).fillRoundedRect(bx, by, bw, 14, 7);
    const fw = Math.max(14, bw * Math.min(1, n2 / nc.frags));
    g.fillStyle(ready ? 0x5fd63b : 0xe8283c).fillRoundedRect(bx, by, fw, 14, 7);
    g.fillStyle(0xffffff, 0.4).fillRoundedRect(bx + 3, by + 2, fw - 6, 4, 2);
    hd(this, bx + bw / 2, by + 7, `${n2}/${nc.frags}`, 12);
    if (ready) {
      const a = this.add.container(bx + bw + 20, by + 6), ag = this.add.graphics();
      ag.fillStyle(OUT).fillCircle(0, 0, 14).fillStyle(0x2e9120).fillCircle(0, 1.5, 12).fillStyle(0x5fd63b).fillCircle(0, -0.5, 11.5);
      a.add([ag, hd(this, 0, -2, '↑', 15)]);
      this.tweens.add({ targets: a, y: a.y - 6, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.out' });
    }
  }

  /** Fiche de droite : compétences dans un panneau en relief, puis actions. */
  private sheet(id: string) {
    const it = item(id, 'skin'), have = hasChamp(id), lvl = level(id), nc = nextCost(id);
    const x = DW - 18 - 300, w = 300, y = 64, g = this.add.graphics();
    // Panneau compétences
    const ph = 104;
    g.fillStyle(OUT).fillRoundedRect(x - 3, y - 3, w + 6, ph + 11, 20);
    g.fillStyle(0x2a2270).fillRoundedRect(x, y, w, ph + 5, 18);
    g.fillStyle(0x7d70ee).fillRoundedRect(x, y, w, ph, 18);
    g.fillStyle(0x3d3399).fillRoundedRect(x + 4, y + 4, w - 8, ph - 8, 14);
    const bw = 108;
    (['spd', 'pow', 'res'] as StatId[]).forEach((s, i) => {
      const yy = y + 24 + i * 28, cur = stat(id, s), nxt = nc ? stat(id, s, lvl + 1) : cur;
      statIcon(g, s, x + 22, yy, STAT_COL[s]);
      hd(this, x + 40, yy, STAT_NAME[s], 13).setOrigin(0, 0.5);
      const bx = x + 122;
      g.fillStyle(OUT).fillRoundedRect(bx - 2.5, yy - 8.5, bw + 5, 17, 8.5);
      g.fillStyle(0x1a1550).fillRoundedRect(bx, yy - 6, bw, 12, 6);
      const fw = Math.max(12, bw * statFrac(cur)), nw = Math.max(fw, bw * statFrac(nxt));
      if (have && nc && nw > fw + 1) { // aperçu du gain : segment clair qui clignote
        const gp = this.add.graphics(); gp.fillStyle(0xffffff, 0.9).fillRoundedRect(bx, yy - 6, nw, 12, 6);
        this.tweens.add({ targets: gp, alpha: 0.25, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      const fg = this.add.graphics();
      fg.fillStyle(STAT_COL[s]).fillRoundedRect(bx, yy - 6, fw, 12, 6);
      fg.fillStyle(0xffffff, 0.45).fillRoundedRect(bx + 3, yy - 5, fw - 6, 3.5, 2);
      for (let t = 1; t < 6; t++) fg.fillStyle(OUT, 0.35).fillRect(bx + (bw * t) / 6, yy - 6, 1.5, 12);
      hd(this, bx + bw + 8, yy, String(cur), 14).setOrigin(0, 0.5);
      if (nc && have) hd(this, x + w - 8, yy, `+${nxt - cur}`, 11, '#7dffa8').setOrigin(1, 0.5);
      if (this.enter) { fg.setScale(0, 1); fg.x = bx; fg.setPosition(bx * (1 - 0) , 0); fg.scaleX = 0; this.tweens.add({ targets: fg, scaleX: 1, x: 0, duration: 600, delay: 200 + i * 90, ease: 'Cubic.out' }); }
    });
    const by = y + ph + 20;

    if (!have) {
      // Où le trouver : trois tuiles
      const tiles: [string, string, () => void][] = it.rarity === 'pass'
        ? [['Bzz Pass', 'saison en cours', () => this.scene.start('Pass')], ['Boutique', 'non vendu', () => openShop(this, 'style')], ['Coffres', 'non', () => openShop(this, 'style')]]
        : it.quest
          ? [['Défi', `${Math.min(it.quest.cur(), it.quest.max)}/${it.quest.max}`, () => undefined], ['Boutique', 'non vendu', () => openShop(this, 'style')], ['Coffres', 'Bzzlood', () => openShop(this, 'champs')]]
          : [['Boutique', NEED[it.rarity] ? `${NEED[it.rarity]} ★ requises` : 'onglet Style', () => openShop(this, 'style')], ['Coffres', 'avec de la chance', () => openShop(this, 'style')], ['Roue', 'tente ta chance', () => this.scene.start('Wheel')]];
      const tw = (w - 16) / 3;
      tiles.forEach(([a, b, go], i) => {
        const tx = x + i * (tw + 8), tg = this.add.graphics();
        tg.fillStyle(OUT).fillRoundedRect(tx - 3, by - 3, tw + 6, 50, 14);
        tg.fillStyle(0x2a2270).fillRoundedRect(tx, by, tw, 44, 12);
        tg.fillStyle(0x7d70ee).fillRoundedRect(tx, by, tw, 40, 12);
        tg.fillStyle(0x3d3399).fillRoundedRect(tx + 3, by + 3, tw - 6, 34, 10);
        hd(this, tx + tw / 2, by + 14, a, 13);
        text(this, tx + tw / 2, by + 29, b, 10, '#d9d3ff');
        this.add.zone(tx, by, tw, 44).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => { sfx.unlock(); sfx.play('click'); go(); });
      });
      const ly = by + 58 + 27;
      if (it.rarity === 'pass') gbtn(this, x + w / 2, ly, w - 10, 54, 'VOIR LE BZZ PASS', PAL.red, () => this.scene.start('Pass'), 20);
      else if (it.quest) gbtn(this, x + w / 2, ly, w - 10, 54, it.quest.label, PAL.grey, () => undefined, 15);
      else this.withBzz(gbtn(this, x + w / 2, ly, w - 10, 54, `OBTENIR · ${bz(it.price)}`, PAL.yellow, () => openShop(this, 'style'), 21));
      return;
    }

    // Débloqué : AMÉLIORER, puis ÉQUIPER + BZZLOOD
    const ay = by + 27;
    if (nc) {
      const why = canUpgrade(id), ok = !why;
      const b = gbtn(this, x + w / 2, ay, w - 10, 54, `AMÉLIORER · ${bz(nc.bzz)}`, ok ? PAL.green : PAL.grey, () => {
        if (why === 'bzz') { openShop(this, 'gems', nc.bzz - save.gems); return; }
        if (why === 'frags') { openShop(this, 'champs'); return; }
        if (upgrade(id)) { sfx.play('fanfare'); this.cameras.main.flash(250, 180, 150, 255); this.time.delayedCall(260, () => this.scene.restart({ id })); }
      }, 20);
      this.withBzz(b);
      if (ok) this.tweens.add({ targets: b.c, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else gbtn(this, x + w / 2, ay, w - 10, 54, 'NIVEAU MAX !', PAL.yellow, () => undefined, 20);
    const ry = ay + 56, hw = (w - 20) / 2;
    const eq = id === equipped('skin');
    gbtn(this, x + 5 + hw / 2, ry, hw, 44, eq ? '✓ ÉQUIPÉ' : 'ÉQUIPER', eq ? PAL.green : PAL.blue, () => {
      if (eq) return;
      if (id !== 'classique') equip(it); else { save.equip = { ...(save.equip || {}), skin: 'classique' }; persist(); }
      sfx.play('fanfare'); this.scene.restart({ id });
    }, 17);
    gbtn(this, x + w - 5 - hw / 2, ry, hw, 44, 'BZZLOOD', PAL.purple, () => openShop(this, 'champs'), 17);
    void ONLINE_CAP;
  }

  /** Ajoute l'icône Bzz à gauche du libellé d'un bouton. */
  private withBzz(b: { c: Phaser.GameObjects.Container; t: Phaser.GameObjects.Text }) {
    const ic = fit(this.add.image(0, -3, 'globule'), 26);
    b.c.add(ic);
    b.t.x = 15; ic.x = b.t.x - b.t.width / 2 - 18;
    b.c.on('pointerdown', () => (ic.y = 2)); b.c.on('pointerup', () => (ic.y = -3)); b.c.on('pointerout', () => (ic.y = -3));
  }

  /** Collection : vignettes cadrées par rareté, la choisie se soulève ; défilement au pouce. */
  private rail(ids: string[]) {
    const list = [...ids].sort((a, b) => ORDER.indexOf(item(a, 'skin')?.rarity ?? 'base') - ORDER.indexOf(item(b, 'skin')?.rarity ?? 'base'));
    const S = 58, gap = 10, x = 16, w = DW - 32, y = DH - 12 - S, total = list.length * (S + gap) - gap, maxS = Math.max(0, total - w);
    const band = this.add.graphics();
    band.fillGradientStyle(0x14112a, 0x14112a, 0x14112a, 0x14112a, 0, 0, 0.65, 0.65).fillRect(-200, DH - 92, DW + 400, 26);
    band.fillStyle(0x14112a, 0.65).fillRect(-200, DH - 66, DW + 400, 200);
    const c = this.add.container(x, y);
    list.forEach((cid, i) => {
      const have = hasChamp(cid), on = cid === this.sel, rr = item(cid, 'skin')?.rarity ?? 'base', p = RP[rr];
      const cx = i * (S + gap), cy = on ? -8 : 0, g = this.add.graphics();
      if (on) g.fillStyle(0xffe27a).fillRoundedRect(cx - 6, cy - 6, S + 12, S + 18, 18);
      g.fillStyle(OUT).fillRoundedRect(cx - 3, cy - 3, S + 6, S + (on ? 13 : 10), 16);
      g.fillStyle(have ? p[1] : 0x2a2560).fillRoundedRect(cx, cy, S, S + (on ? 7 : 4), 14);
      g.fillStyle(have ? p[0] : 0x5a548f).fillRoundedRect(cx, cy, S, S, 14);
      g.fillStyle(have ? 0x4a3fb0 : 0x3a3478).fillRoundedRect(cx + 4, cy + 4, S - 8, S - 8, 10);
      if (have) g.fillStyle(0xffffff, 0.14).fillEllipse(cx + S / 2, cy + S * 0.38, S * 0.7, S * 0.45);
      else g.fillStyle(p[0]).fillRoundedRect(cx + 10, cy + S - 9, S - 20, 4, 2); // filet de rareté
      if (on) g.fillStyle(0xffe27a).fillTriangle(cx + S / 2 - 7, cy + S + 14, cx + S / 2 + 7, cy + S + 14, cx + S / 2, cy + S + 8);
      const im = fit(this.add.image(cx + S / 2, cy + S / 2 - (have ? 0 : 2), mosKey('a', 2, cid)), on ? 52 : 46);
      if (!have) im.setTint(0x1c1840).setAlpha(0.85);
      c.add([g, im]);
      if (this.enter) {
        for (const o of [g, im]) { const oy = o.y; o.y = oy + 40; o.setAlpha(0); this.tweens.add({ targets: o, y: oy, alpha: o === im && !have ? 0.85 : 1, duration: 360, delay: 120 + i * 28, ease: 'Back.out' }); }
      }
      if (have) {
        const eq = cid === equipped('skin'), up = !canUpgrade(cid), bg = this.add.graphics(), tx = cx + S + 2, ty = cy + 2;
        const lab = eq ? '✓' : up ? '↑' : String(level(cid)), fill = eq ? 0x5fd63b : up ? 0xff3b55 : 0x8c60ff;
        bg.fillStyle(OUT).fillRoundedRect(tx - 14, ty - 11, 26, 22, 8).fillStyle(fill).fillRoundedRect(tx - 12, ty - 9, 22, 18, 6);
        c.add([bg, hd(this, tx - 1, ty - 1, lab, 12)]);
      }
    });
    const si = list.indexOf(this.sel);
    let off = ChampionsScene.scroll >= 0 ? ChampionsScene.scroll : si * (S + gap) - w / 2 + S / 2;
    off = Phaser.Math.Clamp(off, 0, maxS);
    const place = () => { c.x = x - off; };
    place();
    // Masque en coordonnées écran (le repère est mis à l'échelle)
    const k = this.k, mk = this.make.graphics({}, false);
    mk.fillRect(this.ox + (x - 8) * k, this.oy + (y - 20) * k, (w + 16) * k, (S + 34) * k);
    c.setMask(mk.createGeometryMask());
    const edge = this.add.graphics();
    if (maxS > 0) edge.fillGradientStyle(0x14112a, 0x14112a, 0x14112a, 0x14112a, 0, 0.85, 0, 0.85).fillRect(DW - 50, y - 12, 50, S + 22);
    // Glisser / toucher
    const z = this.add.zone(x, y - 12, w, S + 24).setOrigin(0).setInteractive();
    let sx = 0, so = 0, moved = false, down = false;
    z.on('pointerdown', (p: Phaser.Input.Pointer) => { down = true; moved = false; sx = p.x; so = off; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!down) return;
      const dx = (p.x - sx) / (this.cameras.main.zoom * k); if (Math.abs(dx) > 6) moved = true;
      off = Phaser.Math.Clamp(so - dx, 0, maxS); place();
    });
    this.input.on('pointerup', () => { down = false; });
    z.on('pointerup', (p: Phaser.Input.Pointer) => {
      down = false; if (moved) return;
      const wp = this.cameras.main.getWorldPoint(p.x, p.y), lx = (wp.x - this.ox) / k - c.x, i = Math.floor(lx / (S + gap));
      const cid = list[i]; if (!cid || lx - i * (S + gap) > S) return;
      sfx.unlock(); sfx.play('click'); ChampionsScene.scroll = off; this.scene.restart({ id: cid });
    });
  }
}
