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

/**
 * Écran Champions « vitrine » : le champion en grand sur son socle lumineux, sa fiche à droite,
 * toute la collection en carrousel au pouce en bas.
 */
export class ChampionsScene extends Phaser.Scene {
  landscapeReady = true;
  private sel = '';
  private static scroll = -1;
  private root?: Phaser.GameObjects.Container;
  private k = 1; private ox = 0; private oy = 0;
  constructor() { super('Champions'); }

  init(d: { id?: string }) { this.sel = d?.id || this.sel || equipped('skin'); this.root = undefined; }

  create() {
    this.events.off('shopClosed');
    responsiveMenu(this, { id: this.sel }); fadeIn(this);
    this.events.on('shopClosed', () => this.scene.restart({ id: this.sel }));
    const v = view(this);
    const back = () => { ChampionsScene.scroll = -1; this.scene.start('Menu'); };
    keys(this, undefined, back);
    const id = this.sel, rar = item(id, 'skin')?.rarity ?? 'base';

    backdrop(this, v, 0x5b3fd1);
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
    const have = hasChamp(id), p = RP[rar], cx = 250, cy = 186, base = 258;
    // Lueur de rareté
    const glow = this.add.graphics();
    for (let r = 170; r > 20; r -= 10) glow.fillStyle(p[0], 0.035).fillEllipse(270, 192, r * 2.1, r * 1.6);
    // Rayons qui tournent lentement
    const rays = this.add.graphics();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, b = a + Math.PI / 36;
      rays.fillStyle(p[2], 0.12).fillTriangle(0, 0, Math.cos(a) * 240, Math.sin(a) * 240, Math.cos(b) * 240, Math.sin(b) * 240);
    }
    rays.setPosition(cx, cy + 4);
    this.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });
    const fade = this.add.graphics(); // estompe les rayons vers le bas
    fade.fillGradientStyle(0x2a1b78, 0x2a1b78, 0x2a1b78, 0x2a1b78, 0, 0, 0.9, 0.9).fillRect(-100, 250, 660, 80);
    // Socle : disque en relief couleur de rareté
    const s = this.add.graphics(), sw = 260, sh = 44;
    s.fillStyle(0x000000, 0.3).fillEllipse(cx, base + 14, sw + 24, sh + 6);
    s.fillStyle(OUT).fillEllipse(cx, base + 4, sw + 6, sh + 14);
    s.fillStyle(p[1]).fillEllipse(cx, base + 6, sw, sh + 4);
    s.fillStyle(p[0]).fillEllipse(cx, base - 2, sw, sh - 8);
    s.fillStyle(p[2], 0.6).fillEllipse(cx - 20, base - 8, sw * 0.6, 10);
    for (let i = 0; i < 12; i++) { // petits rivets pixel sur la tranche
      const a = Math.PI * (0.08 + 0.84 * i / 11);
      s.fillStyle(p[2], 0.9).fillRect(cx - Math.cos(a) * sw * 0.46 - 2, base + 6 + Math.sin(a) * (sh * 0.38), 4, 4);
    }
    const sh2 = this.add.ellipse(cx, base - 2, 130, 16, 0x14112a, 0.35);
    // Champion
    const im = fit(this.add.image(cx, cy - 6, mosKey('a', 2, id)), 228);
    if (have) liveAntennae(this, im); else im.setTint(0x000000).setAlpha(0.78);
    this.tweens.add({ targets: im, y: cy - 16, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: sh2, scaleX: 0.8, alpha: 0.2, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0; this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; im.setTexture(mosKey(f % 2 ? 'b' : 'a', 2, id)); } });
    // Petite touche BzzBzz : des « z » s'élèvent du socle
    this.time.addEvent({
      delay: 1100, loop: true, callback: () => {
        if (!this.root) return;
        const z = text(this, cx + Phaser.Math.Between(-100, 100), base - 6, 'z', Phaser.Math.Between(13, 20), '#ffffff', { fontFamily: FONT }).setAlpha(0.7);
        this.root.addAt(z, this.root.getIndex(im));
        this.tweens.add({ targets: z, y: base - 70, x: z.x + Phaser.Math.Between(-16, 16), alpha: 0, duration: 2200, onComplete: () => z.destroy() });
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
    const bw = 140;
    (['spd', 'pow', 'res'] as StatId[]).forEach((s, i) => {
      const yy = y + 24 + i * 28, cur = stat(id, s), nxt = nc ? stat(id, s, lvl + 1) : cur;
      hd(this, x + 16, yy, STAT_NAME[s], 14).setOrigin(0, 0.5);
      const bx = x + 102;
      g.fillStyle(OUT).fillRoundedRect(bx - 2.5, yy - 8.5, bw + 5, 16, 8);
      g.fillStyle(0x1a1550).fillRoundedRect(bx, yy - 6, bw, 11, 5.5);
      const fw = Math.max(11, bw * statFrac(cur));
      g.fillStyle(STAT_COL[s]).fillRoundedRect(bx, yy - 6, fw, 11, 5.5);
      g.fillStyle(0xffffff, 0.4).fillRoundedRect(bx + 3, yy - 5, fw - 6, 3.5, 2);
      hd(this, bx + bw + 8, yy, String(cur), 14).setOrigin(0, 0.5);
      if (nc && have) hd(this, x + w - 10, yy, `+${nxt - cur}`, 12, '#7dffa8').setOrigin(1, 0.5);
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
    const why = nc ? canUpgrade(id) : null;
    const note = why === 'frags' && nc ? `Il manque ${nc.frags - frags(id)} Bzzlood` : why === 'bzz' && nc ? `Il manque ${bz(nc.bzz - save.gems)} Bzz` : lvl >= ONLINE_CAP ? `En ligne : niveau ${ONLINE_CAP} max` : '';
    if (note) text(this, x + w / 2, y - 12, note, 11, '#ffc2ca');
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
      g.fillStyle(have ? p[1] : 0x1e1a46).fillRoundedRect(cx, cy, S, S + (on ? 7 : 4), 14);
      g.fillStyle(have ? p[0] : 0x4f4a85).fillRoundedRect(cx, cy, S, S, 14);
      g.fillStyle(have ? 0x4a3fb0 : 0x2e2a5e).fillRoundedRect(cx + 4, cy + 4, S - 8, S - 8, 10);
      if (have) g.fillStyle(0xffffff, 0.12).fillEllipse(cx + S / 2, cy + S * 0.4, S * 0.7, S * 0.45);
      const im = fit(this.add.image(cx + S / 2, cy + S / 2, mosKey('a', 2, cid)), on ? 52 : 46);
      if (!have) im.setTint(0x000000).setAlpha(0.7);
      c.add([g, im]);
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
