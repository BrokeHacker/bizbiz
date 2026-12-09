import Phaser from 'phaser';
import { perkInfo, tierOf, nextTierLvl } from '../powers';
import { T, FONT } from '../config';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { text, fadeIn, keys, bz } from '../ui';
import { OUT, PAL, type Pal, hd, bevel, gbtn, gbtnIco, backBtn3, backdrop, fit, softTex, card3, closeIn, gbar } from '../ui3';
import { wallet, openShop, topRight } from './ShopScene';
import { liveAntennae } from '../antenna';
import { mosquitoHover } from '../hover';
import { mosKey, equipped, equip, item, NEED, RARITY, hdOf, evoCrossed, type Rarity } from '../cosmetics';
import { playEvolution } from '../evolutionFx';
import {
  CHAMPIONS, vial, feed, hasChamp, level, frags, nextCost, stat, statFrac, canUpgrade, upgrade, champName, ROLE,
  STAT_NAME, STAT_COL, ONLINE_CAP, type StatId, pool, poolUse, spendPool,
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

/** Petite icône dessinée pour chaque compétence (pas d'émoji). */
export function statIcon(g: Phaser.GameObjects.Graphics, s: StatId, x: number, y: number, c: number) {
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
    const all = CHAMPIONS(), got = all.filter(c => hasChamp(c.id)).length;

    this.stage(id, rar);
    this.info(id, rar);
    this.sheet(id);
    this.rail(all.map(c => c.id));

    // Tout ce qui a été créé passe dans le repère mis à l'échelle
    const made = this.children.list.slice(first);
    this.root = this.add.container(this.ox, this.oy).setScale(this.k);
    this.root.add(made as Phaser.GameObjects.GameObject[]);
    // Barre du haut hors du repère mis à l'échelle : même taille et même place que sur tous les écrans
    backBtn3(this, v.x0 + 49, v.y0 + 34, back);
    text(this, v.x0 + 86, v.y0 + 34, 'CHAMPIONS', 26, T.gold).setOrigin(0, 0.5);
    topRight(this, v, `${got} / ${all.length}`);
    // TEST (à retirer avant la sortie) : deux boutons toujours visibles sur Kage pour montrer les évolutions niv. 4 et niv. 7 en un toucher.
    if (this.sel === 'ninja') {
      const tests = [{ to: 4, fr: 40, bz: 2000 }, { to: 7, fr: 300, bz: 10000 }];
      tests.forEach((t, i) => gbtn(this, (v.x0 + v.x1) / 2 + 40 + (i - 0.5) * 150, v.y0 + 34, 140, 36, `▶ ÉVOL. NIV. ${t.to}`, PAL.grey, () => {
        const before = t.to - 1;
        save.clvl = { ...(save.clvl || {}), ninja: before }; save.frags = { ...(save.frags || {}), ninja: Math.max(t.fr, save.frags?.ninja || 0) }; save.gems = Math.max(t.bz, save.gems || 0); persist();
        if (upgrade('ninja')) playEvolution(this, 'ninja', before, t.to, () => this.scene.restart({ id: 'ninja' }));
      }, 14));
    }
  }

  /** Halo, rayons, étagère et bocal : le champion virevolte dedans. */
  private stage(id: string, rar: Rarity) {
    const have = hasChamp(id), p = RP[rar], cx = 362, base = 258;
    const ADD = Phaser.BlendModes.ADD;
    const glow = this.add.image(cx, 150, 'ch_glow').setTint(p[0]).setDisplaySize(520, 400).setAlpha(0.55).setBlendMode(ADD);
    const rays = this.add.image(cx, 146, 'ch_rays').setTint(p[2]).setDisplaySize(560, 560).setAlpha(0.4).setBlendMode(ADD);
    this.tweens.add({ targets: rays, angle: 360, duration: 60000, repeat: -1 });
    this.tweens.add({ targets: glow, alpha: 0.38, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Étagère en bois
    const sh = this.add.graphics();
    const SW = 135;
    for (const k of [-SW + 26, SW - 26]) { // équerres
      sh.fillStyle(OUT).fillPoints([{ x: cx + k - 9, y: base + 18 }, { x: cx + k + 9, y: base + 18 }, { x: cx + k + 9, y: base + 30 }, { x: cx + k - 1, y: base + 30 }], true);
      sh.fillStyle(0x6d6896).fillRect(cx + k - 6, base + 20, 12, 6);
    }
    sh.fillStyle(0x000000, 0.3).fillRect(cx - SW, base + 24, SW * 2, 8);
    sh.fillStyle(OUT).fillRoundedRect(cx - SW, base - 4, SW * 2, 26, 6).fillStyle(0x6b3f1f).fillRoundedRect(cx - SW + 4, base, SW * 2 - 8, 18, 4)
      .fillStyle(0x9a6232).fillRoundedRect(cx - SW + 4, base, SW * 2 - 8, 10, 4).fillStyle(0xc88a4a, 0.6).fillRect(cx - SW + 12, base + 3, SW * 2 - 24, 3);
    for (const k of [-115, -30, 40, 100]) sh.fillStyle(0x6b3f1f).fillRect(cx + k, base + 4, 18, 2);
    // Bocal : dos du verre, puis le champion, puis la face avant (reflets, contour)
    const jw = 200, jh = 180, top = base - jh, R = 42;
    const jar = this.add.container(cx, base), back = this.add.graphics(), front = this.add.graphics();
    back.fillStyle(p[0], 0.2).fillRoundedRect(-jw / 2, -jh, jw, jh, R).fillStyle(p[2], 0.14).fillEllipse(0, -jh * 0.45, jw * 0.8, jh * 0.7)
      .fillStyle(0x000000, 0.22).fillEllipse(0, -10, jw - 30, 22);
    front.lineStyle(6, OUT).strokeRoundedRect(-jw / 2, -jh, jw, jh, R)
      .lineStyle(3, 0xffffff, 0.55).strokeRoundedRect(-jw / 2 + 6, -jh + 6, jw - 12, jh - 12, R - 6)
      .fillStyle(0xffffff, 0.32).fillRoundedRect(-jw / 2 + 16, -jh + 34, 14, jh - 80, 7).fillStyle(0xffffff, 0.5).fillRoundedRect(-jw / 2 + 36, -jh + 40, 6, 46, 3)
      .fillStyle(0xffffff, 0.18).fillRoundedRect(jw / 2 - 30, -jh + 60, 9, jh - 120, 5);
    // Col du bocal
    front.fillStyle(OUT).fillRoundedRect(-jw / 2 + 18, -jh - 14, jw - 36, 22, 8).fillStyle(0xd9f0ff, 0.5).fillRoundedRect(-jw / 2 + 22, -jh - 10, jw - 44, 14, 6);
    // Étiquette
    front.fillStyle(OUT).fillRoundedRect(-52, -40, 104, 26, 7).fillStyle(0xfff3d6).fillRoundedRect(-49, -37, 98, 20, 5).fillStyle(p[0]).fillRect(-49, -37, 98, 5);
    const lab = hd(this, 0, -25, item(id, 'skin')?.name ?? id, 13, '#3a2410', { stroke: '#fff3d6', strokeThickness: 2 });
    lab.setShadow(0, 0, '#000', 0);
    // Couvercle (à part : il saute)
    const lid = this.add.container(0, -jh - 18), lg = this.add.graphics();
    const lw = jw - 24;
    lg.fillStyle(OUT).fillRoundedRect(-lw / 2, -14, lw, 28, 8).fillStyle(0xc8701c).fillRoundedRect(-lw / 2 + 4, -10, lw - 8, 20, 6).fillStyle(0xffcc33).fillRoundedRect(-lw / 2 + 4, -10, lw - 8, 12, 6)
      .fillStyle(0xffffff, 0.45).fillRoundedRect(-lw / 2 + 12, -7, lw * 0.4, 3, 1.5);
    for (let i = 0; i < 8; i++) lg.fillStyle(0xc8701c).fillRect(-lw / 2 + 16 + i * ((lw - 32) / 7), -6, 3, 12);
    lid.add(lg);
    if (!have) { lid.add(fit(this.add.image(0, -16, 'lock'), 30)); }
    // Champion à l'intérieur (coordonnées du bocal)
    const hdT = this.hdTex(id);
    const im = fit(this.add.image(0, -jh * 0.5, hdT || mosKey('a', 2, id)), hdT ? 112 : 100);
    if (hdT) { const s0 = im.scaleY; if (have) this.tweens.add({ targets: im, scaleY: s0 * 0.94, duration: 120, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
    if (have) { if (!hdT) liveAntennae(this, im); } else im.setTint(0x0e0b22).setAlpha(0.9);
    let f = 0; if (!hdT) this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; im.setTexture(mosKey(f % 2 ? 'b' : 'a', 2, id)); } });
    jar.add([back, im, front, lab, lid]);
    // Vol : des cibles au hasard dans le bocal, virages penchés ; contre la vitre, « tok » et le bocal tremble
    const rx = jw / 2 - 58, ryT = -jh + 56, ryB = -80;
    let free = true;
    const hop = () => {
      if (!im.active || !free) return;
      const tx = Phaser.Math.Between(-rx, rx), ty = Phaser.Math.Between(ryT, ryB), dx = tx - im.x;
      im.setFlipX(dx < 0);
      const fast = have ? Phaser.Math.Between(380, 820) : 1600;
      this.tweens.add({ targets: im, x: tx, y: ty, angle: Phaser.Math.Clamp(dx * 0.12, -16, 16), duration: fast, ease: 'Sine.inOut', onComplete: () => {
        if (have && Math.abs(tx) > rx - 10) { // contre la vitre
          this.tweens.add({ targets: jar, angle: { from: tx > 0 ? 2.5 : -2.5, to: 0 }, duration: 260, ease: 'Bounce.out' });
          const sp = this.add.star(im.x + (tx > 0 ? 40 : -40), im.y, 4, 3, 8, 0xffffff).setBlendMode(ADD); jar.add(sp);
          this.tweens.add({ targets: sp, scale: 2, alpha: 0, duration: 300, onComplete: () => sp.destroy() });
        }
        this.time.delayedCall(have ? Phaser.Math.Between(40, 260) : 600, hop);
      } });
    };
    hop();
    // Arrivée : le bocal tombe sur l'étagère
    if (this.enter) { jar.y = base - 160; jar.setAlpha(0); this.tweens.add({ targets: jar, y: base, alpha: 1, duration: 520, ease: 'Bounce.out' }); }
    else { jar.setScale(0.85); this.tweens.add({ targets: jar, scale: 1, duration: 260, ease: 'Back.out' }); }
    // Toucher : le couvercle saute, le champion fait un tour dehors et revient
    const jz = this.add.zone(cx, base - jh / 2 - 10, 330, jh + 50).setInteractive({ useHandCursor: true });
    let jx0 = 0; jz.on('pointerdown', (pt: Phaser.Input.Pointer) => (jx0 = pt.x));
    jz.on('pointerup', (pt: Phaser.Input.Pointer) => {
      const dx = (pt.x - jx0) / (this.cameras.main.zoom * this.k);
      if (Math.abs(dx) > 30) { this.nav(dx < 0 ? 1 : -1); return; }
      sfx.unlock(); sfx.play('click');
      if (!have || !free) { this.tweens.add({ targets: jar, angle: { from: -5, to: 5 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => jar.setAngle(0) }); return; }
      free = false; this.tweens.killTweensOf(im);
      this.tweens.add({ targets: lid, y: -jh - 60, x: 80, angle: 30, duration: 260, ease: 'Quad.out' });
      this.tweens.chain({ targets: im, tweens: [
        { y: -jh - 34, x: 0, angle: 0, duration: 240, ease: 'Quad.out' },
        { x: 160, y: -jh * 0.55, angle: 20, duration: 300, onStart: () => im.setFlipX(false) },
        { x: 0, y: -jh - 50, angle: 0, duration: 300 },
        { x: -160, y: -jh * 0.55, angle: -20, duration: 300, onStart: () => im.setFlipX(true) },
        { x: 0, y: -jh - 34, angle: 0, duration: 260, onStart: () => im.setFlipX(false) },
        { x: 0, y: -jh * 0.5, duration: 360, ease: 'Quad.in', onComplete: () => {
          this.tweens.add({ targets: lid, y: -jh - 18, x: 0, angle: 0, duration: 300, ease: 'Bounce.out', onComplete: () => { free = true; hop(); } });
        } },
      ] });
    });
    gbtn(this, cx - 131, base + 6, 34, 42, '‹', PAL.blue, () => this.nav(-1), 24);
    gbtn(this, cx + 131, base + 6, 34, 42, '›', PAL.blue, () => this.nav(1), 24);
    // Petits « z » qui s'échappent du couvercle
    this.time.addEvent({
      delay: 1500, loop: true, callback: () => {
        if (!this.root || !free) return;
        const z = text(this, cx + Phaser.Math.Between(-50, 50), top - 26, 'z', Phaser.Math.Between(13, 19), '#ffffff', { fontFamily: FONT }).setAlpha(0.75);
        this.root.add(z);
        this.tweens.add({ targets: z, y: top - 60, x: z.x + Phaser.Math.Between(-16, 16), alpha: 0, duration: 2000, onComplete: () => z.destroy() });
      },
    });
  }

  /** Ordre de la collection (par rareté) : le même pour la rangée et le glissé. */
  /** Champions redessinés en HD (Pixel Lab) : une image fixe, animée par un petit battement. */
  private hdTex(id: string) { const h = hdOf(id); return h && this.textures.exists(h.tex) ? h.tex : null; }

  private order() { return CHAMPIONS().map(c => c.id).sort((a, b) => ORDER.indexOf(item(a, 'skin')?.rarity ?? 'base') - ORDER.indexOf(item(b, 'skin')?.rarity ?? 'base')); }
  private nav(d: number) {
    const l = this.order(), i = l.indexOf(this.sel), j = (i + d + l.length) % l.length;
    sfx.unlock(); sfx.play('click'); ChampionsScene.scroll = -1; this.scene.restart({ id: l[j] });
  }

  /** Colonne gauche : rareté, nom, rôle, puis les trois compétences (pour tous les champions). */
  private info(id: string, rar: Rarity) {
    const p = RP[rar], x = 22, have = hasChamp(id), lvl = level(id), nc = nextCost(id);
    const tg = this.add.graphics(), lab = hd(this, 0, 79, RARITY[rar].label.toUpperCase(), 12).setOrigin(0, 0.5);
    bevel(tg, x, 67, lab.width + 18, 22, 8, p, 4); lab.setX(x + 9); this.children.bringToTop(lab);
    const n = hd(this, x, 114, champName(id), 38).setOrigin(0, 0.5);
    if (n.width > 200) n.setScale(200 / n.width);
    // Rôle : placé sous le nom d'après sa hauteur réelle (trait + ombre inclus), jamais en recouvrement, quel que soit le champion
    const nameBottom = n.y + n.displayHeight / 2 - 4;
    const rl = hd(this, x + 1, Math.max(nameBottom + 9, 144), ROLE[id] || 'Équilibré', 13, RARITY[rar].css).setOrigin(0, 0.5);
    if (rl.width > 190) rl.setScale(190 / rl.width);
    // Compétences
    const y = 166, w = 190, h = 82, g = this.add.graphics();
    card3(g, x - 2, y, w, h, PAL.blue, { face: 0x2c2470, r: 14 });
    const bx = x + 102, bw = 50;
    (['spd', 'pow', 'res'] as StatId[]).forEach((s, i) => {
      const yy = y + 20 + i * 22, cur = stat(id, s), nxt = have && nc ? stat(id, s, lvl + 1) : cur;
      statIcon(g, s, x + 16, yy, STAT_COL[s]);
      text(this, x + 33, yy, STAT_NAME[s], 12, '#ffffff').setOrigin(0, 0.5);
      gbar(g, bx, yy - 5, bw, 10, statFrac(cur), STAT_COL[s]);
      const fw = bw * statFrac(cur), nw = bw * statFrac(nxt);
      if (nw > fw + 1) { const gp = this.add.graphics(); gp.fillStyle(0xffffff, 0.9).fillRoundedRect(bx + fw - 5, yy - 5, nw - fw + 5, 10, 5); this.tweens.add({ targets: gp, alpha: 0.25, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
      hd(this, bx + bw + 8, yy, String(cur), 13).setOrigin(0, 0.5);
    });
  }

  /** Colonne droite : pouvoir (ou description), progression, puis actions. */
  private sheet(id: string) {
    const it = item(id, 'skin'), have = hasChamp(id), lvl = level(id), nc = nextCost(id), pi = perkInfo(id), pk = pi?.d, soon = !!pi?.soon;
    const x = DW - 18 - 300, w = 300, y = 64, g = this.add.graphics(), ch = 84;
    // Carte du haut : le pouvoir signature, ou la description du champion
    card3(g, x, y, w, ch, pk ? PAL.purple : PAL.blue, { face: 0x2c2470, r: 14 });
    if (pk) {
      const tr = tierOf(lvl);
      g.fillStyle(OUT).fillCircle(x + 30, y + 30, 18).fillStyle(pk.col).fillCircle(x + 30, y + 31, 15).fillStyle(0xffffff, 0.35).fillEllipse(x + 30, y + 22, 16, 6);
      hd(this, x + 30, y + 31, pk.icon, 16);
      text(this, x + 56, y + 19, 'POUVOIR · ' + pk.fam.toUpperCase(), 9, '#c9c0f5').setOrigin(0, 0.5);
      hd(this, x + 56, y + 36, pk.name.toUpperCase(), 17, pk.css).setOrigin(0, 0.5);
      if (soon) {
        // Pouvoir prévu : on le montre, mais clairement « pas encore actif »
        const sg = this.add.graphics(), st = hd(this, 0, -1, 'BIENTÔT', 11), sc = this.add.container(x + w - 50, y + 24, [sg, st]);
        sg.fillStyle(OUT).fillRoundedRect(-38, -12, 76, 24, 9).fillStyle(0xffcc33).fillRoundedRect(-36, -10, 72, 20, 7);
        this.tweens.add({ targets: sc, angle: { from: -4, to: 4 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else {
      for (let k = 0; k < 4; k++) { const px = x + w - 66 + k * 13; g.fillStyle(OUT).fillCircle(px, y + 20, 5.5).fillStyle(k <= tr && have ? pk.col : 0x1a1550).fillCircle(px, y + 20, 4); }
      const nx = nextTierLvl(lvl);
      text(this, x + w - 14, y + 37, !have ? pk.tiers[0] : nx ? `niv. ${nx} : ${pk.tiers[tr + 1]}` : pk.tiers[tr], 10, '#d9d3ff').setOrigin(1, 0.5);
      }
      text(this, x + 16, y + 62, pk.desc, 13, '#ffffff').setOrigin(0, 0.5);
    } else {
      text(this, x + 16, y + 19, 'À PROPOS', 9, '#c9c0f5').setOrigin(0, 0.5);
      text(this, x + 16, y + 32, it?.desc || '', 13, '#ffffff', { align: 'left', wordWrap: { width: w - 32 }, lineSpacing: 3 }).setOrigin(0, 0);
    }
    const vl = have ? vial(id) : null;
    if (have) {
      // Progression : NIV n, puis la jauge de Bzzlood vers le niveau suivant (la prochaine fiole clignote)
      const py = 172;
      bevel(g, x, py - 15, 62, 30, 10, PAL.purple, 4);
      hd(this, x + 31, py - 1, `NIV ${lvl}`, 14);
      if (!nc) hd(this, x + 80, py, 'NIVEAU MAX', 18, '#ffe27a').setOrigin(0, 0.5);
      else {
        const bx = x + 84, bw2 = w - 84, n2 = frags(id), ready = n2 >= nc.frags, bh = 20;
        gbar(g, bx, py - bh / 2, bw2, bh, n2 / nc.frags, ready ? 0x5fd63b : 0xe8283c);
        if (vl) {
          const f0 = Math.min(1, n2 / nc.frags), f1 = Math.min(1, (n2 + vl.n) / nc.frags), gp = this.add.graphics();
          gp.fillStyle(0xffffff, 0.85).fillRoundedRect(bx + bw2 * f0, py - bh / 2, Math.max(8, bw2 * (f1 - f0)), bh, bh / 2);
          this.tweens.add({ targets: gp, alpha: 0.2, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        }
        hd(this, bx + bw2 / 2 + 8, py - 1, `${n2} / ${nc.frags}  →  NIV ${lvl + 1}`, 12);
        fit(this.add.image(bx - 2, py, 'bzzlood'), 28);
      }
    }
    const by = 166;

    if (!have) {
      // Où le trouver : trois tuiles
      const tiles: [string, string, () => void][] = it.rarity === 'pass'
        ? [['Bzz Pass', 'saison en cours', () => this.scene.start('Pass')], ['Boutique', 'non vendu', () => openShop(this, 'style')], ['Coffres', 'non', () => openShop(this, 'style')]]
        : it.quest
          ? [['Défi', `${Math.min(it.quest.cur(), it.quest.max)}/${it.quest.max}`, () => undefined], ['Boutique', 'non vendu', () => openShop(this, 'style')], ['Coffres', 'Bzzlood', () => this.bzzloodInfo()]]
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

    // Débloqué : une action principale (NOURRIR tant qu'il manque du Bzzlood, sinon AMÉLIORER), puis ÉQUIPER + ⓘ
    const ay = 220;
    const pu = poolUse(id);
    if (pu > 0) {
      const b = gbtn(this, x + w / 2, ay, w - 6, 46, `UTILISER ${pu} Bzzlood`, PAL.green, () => {
        const n = spendPool(id); if (!n) return;
        sfx.play('fanfare'); this.cameras.main.flash(200, 255, 120, 140); this.time.delayedCall(220, () => this.scene.restart({ id }));
      }, 19);
      this.tweens.add({ targets: b.c, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      hd(this, x + w / 2, ay - 30, `Ta réserve : ${pool()} Bzzlood`, 12, '#ff9fab');
    } else if (vl) {
      const b = gbtnIco(this, x + w / 2, ay, w - 6, 46, `NOURRIR +${vl.n} · ${bz(vl.price)}`, PAL.red, () => this.feedIt(id), 20);
      this.tweens.add({ targets: b.c, scale: 1.03, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (vl.deal) { const dg = this.add.graphics(), dt = hd(this, 0, -1, '−50 %', 12), dc = this.add.container(x + w - 22, ay - 25, [dg, dt]); dg.fillStyle(OUT).fillRoundedRect(-32, -11, 64, 22, 9).fillStyle(0xffcc33).fillRoundedRect(-30, -9, 60, 18, 7); this.tweens.add({ targets: dc, angle: { from: -6, to: 6 }, duration: 500, yoyo: true, repeat: -1 }); }
    } else if (nc) {
      const why = canUpgrade(id), ok = !why;
      const b = gbtn(this, x + w / 2, ay, w - 6, 46, `AMÉLIORER · ${bz(nc.bzz)}`, ok ? PAL.green : PAL.grey, () => {
        if (why === 'bzz') { openShop(this, 'gems', nc.bzz - save.gems); return; }
        const before = level(id);
        if (upgrade(id)) {
          if (evoCrossed(id, before, level(id))) playEvolution(this, id, before, level(id), () => this.scene.restart({ id }));
          else { sfx.play('fanfare'); this.cameras.main.flash(250, 180, 150, 255); this.time.delayedCall(260, () => this.scene.restart({ id })); }
        }
      }, 20);
      this.withBzz(b);
      if (ok) this.tweens.add({ targets: b.c, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else gbtn(this, x + w / 2, ay, w - 6, 46, 'NIVEAU MAX !', PAL.yellow, () => undefined, 20);
    const ry = ay + 48, iw = 46, ew = w - iw - 12;
    const eq = id === equipped('skin');
    gbtn(this, x + 3 + ew / 2, ry, ew, 38, eq ? '✓ ÉQUIPÉ' : 'ÉQUIPER', eq ? PAL.green : PAL.blue, () => {
      if (eq) return;
      if (id !== 'classique') equip(it); else { save.equip = { ...(save.equip || {}), skin: 'classique' }; persist(); }
      sfx.play('fanfare'); this.scene.restart({ id });
    }, 17);
    gbtn(this, x + w - 3 - iw / 2, ry, iw, 38, '?', PAL.purple, () => this.bzzloodInfo(), 20);
    void ONLINE_CAP;
  }

  /** Nourrir : une fiole de Bzzlood tombe dans le bocal, puis la fiche se met à jour. */
  private feedIt(id: string) {
    const v = vial(id); if (!v) return;
    if (save.gems < v.price) { openShop(this, 'gems', v.price - save.gems); return; }
    const n = feed(id); if (!n || !this.root) return;
    sfx.play('coin'); this.input.enabled = false;
    for (let k = 0; k < Math.min(8, 3 + Math.floor(n / 4)); k++) {
      const d = fit(this.add.image(362 + Phaser.Math.Between(-50, 50), 40, 'bzzlood'), 26).setAlpha(0); this.root.add(d);
      this.tweens.add({ targets: d, y: 200 + Phaser.Math.Between(-10, 20), alpha: { from: 1, to: 0.9 }, duration: 420, delay: k * 60, ease: 'Quad.in', onComplete: () => {
        d.destroy(); if (k === 0) sfx.play('bite');
      } });
    }
    const t = hd(this, 362, 70, `+${n} Bzzlood`, 26, '#ff5d73'); this.root.add(t);
    this.tweens.add({ targets: t, y: 40, alpha: { from: 1, to: 0 }, duration: 900, delay: 300 });
    this.time.delayedCall(820, () => { this.input.enabled = true; this.scene.restart({ id }); });
  }

  /** D'où vient le Bzzlood (remplace l'ancien onglet de la boutique). */
  private bzzloodInfo() {
    sfx.unlock(); sfx.play('click');
    const v = view(this), objs: Phaser.GameObjects.GameObject[] = [];
    const dim = this.add.rectangle(v.x0, v.y0, v.VW, v.VH, 0x0c0a1c, 0.7).setOrigin(0).setInteractive().setDepth(50); objs.push(dim);
    const w = Math.min(480, v.VW - 40), h = 280, x0 = v.x0 + (v.VW - w) / 2, y0 = v.y0 + (v.VH - h) / 2;
    const g = this.add.graphics().setDepth(50); card3(g, x0, y0, w, h, PAL.purple); objs.push(g);
    const L = x0 + 26, close = () => objs.forEach(o => o.destroy());
    objs.push(hd(this, x0 + w / 2, y0 + 34, "D'OÙ VIENT LE BZZLOOD ?", 20).setDepth(51));
    const rows: [string, string][] = [
      ['Coffres des missions', 'bois 60 % (3–6) · argent 27 % (10–18)\nmagique 10 % (25–40) · or 3 % (60–100)'],
      ['Nourrir', 'une fiole par appui · la première du jour à −50 %'],
      ['Bzz Pass', 'des fioles parmi les récompenses de saison'],
    ];
    let y = y0 + 70;
    rows.forEach(([a, b]) => {
      objs.push(fit(this.add.image(L + 10, y + 10, 'bzzlood'), 22).setDepth(51));
      objs.push(hd(this, L + 30, y, a, 17, '#ffe27a').setOrigin(0, 0).setDepth(51));
      const tb = text(this, L + 30, y + 22, b, 14, '#e4def9', { align: 'left', lineSpacing: 2 }).setOrigin(0, 0).setDepth(51); objs.push(tb);
      y += 32 + tb.height;
    });
    const cb = closeIn(this, x0, y0, w, close); (Array.isArray(cb) ? cb : [cb]).forEach((o: unknown) => { const go = (o as { c?: Phaser.GameObjects.Container }).c ?? o as Phaser.GameObjects.Container; go.setDepth?.(52); objs.push(go); });
    dim.on('pointerup', close);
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
    const list = this.order(); void ids;
    const S = 58, gap = 10, x = 16, w = DW - 32, y = DH - 12 - S, total = list.length * (S + gap) - gap, maxS = Math.max(0, total - w);
    const band = this.add.graphics();
    band.fillGradientStyle(0x14112a, 0x14112a, 0x14112a, 0x14112a, 0, 0, 0.65, 0.65).fillRect(-200, DH - 92, DW + 400, 26);
    band.fillStyle(0x14112a, 0.65).fillRect(-200, DH - 66, DW + 400, 200);
    band.fillStyle(OUT).fillRect(-200, DH - 14, DW + 400, 16).fillStyle(0x6b3f1f).fillRect(-200, DH - 11, DW + 400, 12).fillStyle(0x9a6232).fillRect(-200, DH - 11, DW + 400, 5);
    const c = this.add.container(x, y);
    list.forEach((cid, i) => {
      const have = hasChamp(cid), on = cid === this.sel, rr = item(cid, 'skin')?.rarity ?? 'base', p = RP[rr];
      const cx = i * (S + gap), cy = on ? -8 : 0, g = this.add.graphics();
      // Mini bocal : verre teinté par la rareté, couvercle doré
      if (on) g.fillStyle(0xffe27a, 0.9).fillRoundedRect(cx - 6, cy - 12, S + 12, S + 18, 18);
      g.fillStyle(have ? p[0] : 0x2a2560, have ? 0.35 : 0.8).fillRoundedRect(cx + 2, cy + 2, S - 4, S - 2, 14);
      g.lineStyle(3, OUT).strokeRoundedRect(cx + 2, cy + 2, S - 4, S - 2, 14);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(cx + 8, cy + 12, 5, S - 26, 3);
      g.fillStyle(OUT).fillRoundedRect(cx + 6, cy - 7, S - 12, 12, 4).fillStyle(have ? 0xffcc33 : 0x6d6896).fillRoundedRect(cx + 8, cy - 5, S - 16, 8, 3);
      g.fillStyle(p[0]).fillRoundedRect(cx + 14, cy + S - 8, S - 28, 4, 2); // filet de rareté
      if (on) g.fillStyle(0xffe27a).fillTriangle(cx + S / 2 - 7, cy + S + 14, cx + S / 2 + 7, cy + S + 14, cx + S / 2, cy + S + 8);
      const im = fit(this.add.image(cx + S / 2, cy + S / 2 + 2, this.hdTex(cid) || mosKey('a', 2, cid)), on ? 46 : 40);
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
