import Phaser from 'phaser';
import { C, T, NUM } from '../config';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { text, starfield, fadeIn, button, panel, bar, keys, bz, SECONDARY } from '../ui';
import { wallet, openShop } from './ShopScene';
import { liveAntennae } from '../antenna';
import { mosKey, equipped, equip, item, RARITY, type Rarity } from '../cosmetics';
import {
  CHAMPIONS, hasChamp, level, frags, nextCost, stat, statFrac, canUpgrade, upgrade, champName, ROLE,
  STAT_NAME, STAT_COL, MAX_LVL, ONLINE_CAP, type StatId,
} from '../champions';

/**
 * Écran Champions (paysage) : grille des moustiques à gauche, fiche du champion choisi à droite
 * (compétences, niveau, fragments d'ADN, bouton Améliorer).
 */
export class ChampionsScene extends Phaser.Scene {
  landscapeReady = true;
  private sel = '';
  constructor() { super('Champions'); }

  init(d: { id?: string }) { this.sel = d?.id || this.sel || equipped('skin'); }

  create() {
    this.events.off('shopClosed');
    responsiveMenu(this, { id: this.sel }); fadeIn(this); starfield(this);
    this.events.on('shopClosed', () => this.scene.restart({ id: this.sel }));
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, B = v.y1;
    const back = () => this.scene.start('Menu');
    keys(this, undefined, back);

    // Barre du haut
    button(this, L + 56, Y0 + 34, '‹ Menu', back, { w: 112, h: 42, size: 17, ...SECONDARY });
    text(this, L + 132, Y0 + 34, 'CHAMPIONS', 28, T.gold).setOrigin(0, 0.5);
    wallet(this, R - 80, Y0 + 34);

    // Grille
    const dw = Math.min(420, Math.max(380, (R - L) * 0.36)), gx0 = L, gx1 = R - dw - 20, gy0 = Y0 + 76, gy1 = B - 12;
    const list = CHAMPIONS().sort((a, b) => Number(hasChamp(b.id)) - Number(hasChamp(a.id)));
    const gap = 10, gw = gx1 - gx0, gh = gy1 - gy0;
    let cols = 4, cw = 0, ch = 0;
    for (cols = 4; cols <= 9; cols++) {
      cw = Math.min(124, (gw - gap * (cols - 1)) / cols); ch = cw * 1.12;
      if (Math.ceil(list.length / cols) * (ch + gap) - gap <= gh) break;
    }
    const ox = gx0 + (gw - (cols * (cw + gap) - gap)) / 2;
    list.forEach((it, i) => this.card(it.id, it.rarity, ox + (i % cols) * (cw + gap), gy0 + Math.floor(i / cols) * (ch + gap), cw, ch));

    this.detail(R - dw, gy0, dw, gy1 - gy0);
  }

  /** Vignette d'un champion dans la grille. */
  private card(id: string, rarity: Rarity, x: number, y: number, w: number, h: number) {
    const have = hasChamp(id), on = id === this.sel, eq = id === equipped('skin');
    const col = RARITY[rarity].color, g = new Painter(this.add.graphics());
    const gg = g.g, rim = have ? col : 0x5a5680, dkr = Phaser.Display.Color.IntegerToColor(rim).darken(30).color;
    if (on) gg.fillStyle(0xffe27a).fillRoundedRect(x - 7, y - 7, w + 14, h + 19, 19);
    gg.fillStyle(0x14112a).fillRoundedRect(x - 3, y - 3, w + 6, h + 12, 16);
    gg.fillStyle(dkr).fillRoundedRect(x, y, w, h + 6, 13);
    gg.fillStyle(rim).fillRoundedRect(x, y, w, h, 13);
    gg.fillStyle(have ? 0x4a3fb0 : 0x2e2a5e).fillRoundedRect(x + 4, y + 4, w - 8, h - 8, 10);
    gg.fillStyle(0xffffff, have ? 0.1 : 0.04).fillEllipse(x + w / 2, y + h * 0.42, w * 0.8, h * 0.5);
    const im = this.add.image(x + w / 2, y + h * 0.42, mosKey('a', 2, id)).setScale(w / 84);
    if (have) liveAntennae(this, im); else im.setTint(0x2a2450).setAlpha(0.8);
    text(this, x + w / 2, y + h - 16, champName(id), 12, have ? T.white : T.dim, { wordWrap: { width: w - 6 } });
    if (have) {
      // Niveau (rond violet) + pastille verte si une amélioration est possible
      g.circle(x + 16, y + 22, 13, C.ink); g.circle(x + 16, y + 22, 11, 0x8e6cff);
      text(this, x + 16, y + 22, String(level(id)), 13, '#ffffff', { fontFamily: NUM });
      if (!canUpgrade(id)) { g.circle(x + w - 14, y + 20, 10, C.ink); g.circle(x + w - 14, y + 20, 8, 0x7dffa8); text(this, x + w - 14, y + 19, '↑', 12, '#1a1530', { stroke: undefined, strokeThickness: 0 }); }
      else if (eq) text(this, x + w - 8, y + 20, '✓', 15, T.green).setOrigin(1, 0.5);
      const nc = nextCost(id);
      bar(g, x + 10, y + h - 34, w - 20, 7, nc ? frags(id) / nc.frags : 1, 0xb39ddb, 0x2a2244);
    } else this.add.image(x + w / 2, y + h * 0.42, 'lock').setScale(0.8);
    const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    z.on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.restart({ id }); });
  }

  /** Fiche du champion choisi. */
  private detail(x: number, y: number, w: number, h: number) {
    const id = this.sel, have = hasChamp(id), lvl = level(id), nc = nextCost(id), it = id === 'classique' ? null : item(id, 'skin');
    const rar = it ? RARITY[it.rarity] : RARITY.base, cx = x + w / 2;
    panel(this, x, y, w, h, C.panel, rar.color);
    // Portrait
    const g = new Painter(this.add.graphics());
    g.circle(x + 78, y + 84, 62, 0x2a2450);
    const im = this.add.image(x + 78, y + 84, mosKey('a', 2, id)).setScale(2.6);
    if (have) liveAntennae(this, im); else im.setTint(0x2a2450);
    this.tweens.add({ targets: im, y: y + 76, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0; this.time.addEvent({ delay: 80, loop: true, callback: () => { f++; im.setTexture(mosKey(f % 2 ? 'b' : 'a', 2, id)); } });
    const tx = x + 156;
    text(this, tx, y + 36, champName(id), 24, T.white).setOrigin(0, 0.5);
    text(this, tx, y + 64, (ROLE[id] || 'Équilibré') + ' · ' + rar.label, 13, rar.css).setOrigin(0, 0.5);
    // Niveau
    g.rrect(tx, y + 84, 112, 34, 12, C.ink); g.rrect(tx + 2, y + 86, 108, 30, 11, 0x8e6cff);
    text(this, tx + 56, y + 101, `NIVEAU ${lvl}`, 15, '#ffffff', { fontStyle: 'bold' });
    text(this, tx + 122, y + 101, `/ ${MAX_LVL}`, 13, T.dim).setOrigin(0, 0.5);
    text(this, tx, y + 134, `En ligne : niveau ${Math.min(lvl, ONLINE_CAP)} max ${ONLINE_CAP}`, 11, T.dim).setOrigin(0, 0.5);

    // Compétences : valeur actuelle + gain du prochain niveau
    const sy = y + 170, bw = w - 216;
    (['spd', 'pow', 'res'] as StatId[]).forEach((s, i) => {
      const yy = sy + i * 32, cur = stat(id, s), nxt = nc ? stat(id, s, lvl + 1) : cur;
      text(this, x + 20, yy, STAT_NAME[s], 15, T.white).setOrigin(0, 0.5);
      bar(g, x + 130, yy - 6, bw, 12, statFrac(cur), STAT_COL[s], 0x2a2244);
      text(this, x + 138 + bw, yy, String(cur), 15, T.white).setOrigin(0, 0.5);
      if (nc && have) text(this, x + w - 18, yy, `+${nxt - cur}`, 13, T.green).setOrigin(1, 0.5);
    });

    // Bzzlood (fragments propres au champion)
    const fy = sy + 108;
    if (have && nc) {
      text(this, x + 20, fy, 'Bzzlood', 15, '#ff7a8a').setOrigin(0, 0.5);
      bar(g, x + 100, fy - 8, w - 120, 16, frags(id) / nc.frags, 0xe8283c, 0x2a2244);
      text(this, x + 100 + (w - 120) / 2, fy, `${frags(id)} / ${nc.frags}`, 13, '#ffffff');
    } else if (have) text(this, cx, fy, 'Niveau maximum atteint !', 16, T.gold);

    // Actions
    const by = y + h - 40;
    if (!have) {
      text(this, cx, fy, 'Champion à débloquer', 16, T.dim);
      text(this, cx, fy + 26, 'Boutique (onglet Style) ou coffres', 13, T.dim);
      button(this, cx, by, 'VOIR EN BOUTIQUE', () => openShop(this, 'style'), { w: w - 40, h: 54, size: 20 });
      return;
    }
    if (nc) {
      const why = canUpgrade(id), ok = !why;
      const lab = `AMÉLIORER · ${bz(nc.bzz)}`;
      const b = button(this, cx, by - 62, lab, () => {
        if (why === 'bzz') { openShop(this, 'gems', nc.bzz - save.gems); return; }
        if (why === 'frags') { openShop(this, 'champs'); return; }
        if (upgrade(id)) { sfx.play('fanfare'); this.cameras.main.flash(250, 180, 150, 255); this.time.delayedCall(260, () => this.scene.restart({ id })); }
      }, { w: w - 40, h: 54, size: 20, icon: 'globule', ...(ok ? { fill: 0x7dffa8, shadow: 0x3fa866 } : SECONDARY) });
      if (ok) this.tweens.add({ targets: b, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (why) text(this, cx, by - 104, why === 'frags' ? `Il manque ${nc.frags - frags(id)} Bzzlood · coffres, Bzz Pass, boutique` : `Il manque ${bz(nc.bzz - save.gems)} Bzz`, 12, T.rose);
    }
    const eq = id === equipped('skin');
    if (eq) text(this, cx, by, '✓ ÉQUIPÉ', 18, T.green);
    else button(this, cx, by, 'ÉQUIPER', () => { if (it) equip(it); else { save.equip = { ...(save.equip || {}), skin: 'classique' }; persist(); } this.scene.restart({ id }); }, { w: w - 40, h: 46, size: 18, ...SECONDARY });
  }
}
