import Phaser from 'phaser';
import { W, T, C } from '../config';
import { LEVELS, THROW, resolveLevel, type LvData } from '../data/levels';
import { dzFromId, dzName, dzCss, dzDesc } from '../data/diseases';
import { World } from '../game/world';
import { responsiveMenu, view } from '../view';
import { save } from '../save';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, panel, button, starfield, fadeIn, keys, SECONDARY } from '../ui';
import { PRE, unlockNew, isUnlocked, count, type Booster } from '../boosters';
import { wallet, openShop, hearts, openLives } from './ShopScene';
import { lives } from '../lives';
import { sfx } from '../audio';
import { C as CC } from '../config';
import { drawChest, TIERS_INFO } from '../chestArt';
import { chestTier } from '../loot';
import { equipped } from '../cosmetics';
import { CHAPTERS } from '../data/campaign';
import { tx, cap, glass, backBtn, pill, thumb, loadThumbs, cover, vgrad, INK } from '../ui2';

/**
 * Briefing d'une nuit : de haut en bas, ce qu'il faut savoir dans l'ordre où on en a besoin.
 * Titre → règle → objectif (encadré) → objets lancés → étoiles. Boutons ancrés en bas.
 */
export class BriefScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Brief'); }

  preload() {
    const d = this.scene.settings.data as LvData | undefined;
    if (d) { const L = resolveLevel(d); if (L.ch) loadThumbs(this, [L.id]); }
  }

  create(data: LvData) {
    const L = resolveLevel(data);
    const idx = LEVELS.indexOf(L);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play('campagne');
    const v = view(this), VL = v.x0 + 24, VR = v.x1 - 24, Y0 = v.y0, VB = v.y1;
    const camp = !!L.ch;
    // Fond : la capture du niveau, floutée et assombrie
    if (camp && this.textures.exists(thumb(L.id))) {
      const bg = this.add.image((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2, thumb(L.id)); cover(bg, v.VW + 40, v.VH + 40);
      (bg as any).preFX?.addBlur(1, 2, 2, 1.2);
      const ov = this.add.graphics(); ov.fillStyle(INK, 0.78).fillRect(v.x0, v.y0, v.VW, v.VH);
      if (L.ch) vgrad(ov, v.x0, v.y0, v.VW, 140, CHAPTERS[L.ch - 1].color, 0.35, 0);
    }
    const back = () => L.ch ? this.scene.start('Map', { ch: L.ch }) : this.scene.start('Menu');
    backBtn(this, VL + 21, Y0 + 32, back);
    cap(this, VL + 54, Y0 + 32, L.ch ? `Chapitre ${L.ch}  ·  Niveau ${L.num}` : idx >= 0 ? `Nuit ${idx + 1}` : L.daily ? 'Défi quotidien · même partie pour tous' : L.epidemic ? 'Mode épidémie' : 'Mode infini', '#e4def9').setOrigin(0, 0.5);
    if (camp) { wallet(this, VR - 80, Y0 + 32); hearts(this, VR - 250, Y0 + 32); }

    const top = Y0 + 64, H = VB - 16 - top, lw = Math.round((VR - VL - 16) * 0.58), rw = VR - VL - 16 - lw, rx0 = VL + lw + 16;
    glass(this.add.graphics(), VL, top, lw, H, 22, 0x15132a, 0.9);
    glass(this.add.graphics(), rx0, top, rw, H, 22, 0x15132a, 0.9);

    // ---- Colonne gauche : ce qu'il faut savoir
    const px = VL + 26, ww = lw - 52;
    const icol = L.ch ? CHAPTERS[L.ch - 1].color : C.border;
    const hasTh = !!L.ch && this.textures.exists(thumb(L.id)), BH = hasTh ? 132 : 70;
    if (hasTh) {
      const im = cover(this.add.image(VL + lw / 2, top + BH / 2, thumb(L.id)), lw - 4, BH);
      const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(VL + 2, top + 2, lw - 4, BH, { tl: 20, tr: 20, bl: 0, br: 0 });
      im.setMask(mk.createGeometryMask()).setTint(0xd8d4e8);
      const sc = this.add.graphics();
      vgrad(sc, VL + 2, top + 2, lw - 4, BH * 0.5, icol, 0.35, 0);
      vgrad(sc, VL + 2, top + BH * 0.3, lw - 4, BH * 0.7 + 2, 0x15132a, 0, 1);
      sc.lineStyle(1, 0xffffff, 0.08).lineBetween(VL + 20, top + BH + 1, VL + lw - 20, top + BH + 1);
    }
    const iy = top + BH - (hasTh ? 30 : 24);
    const ib = this.add.graphics();
    ib.fillStyle(0x000000, 0.35).fillRoundedRect(px, iy - 22, 50, 50, 14);
    ib.fillStyle(icol).fillRoundedRect(px, iy - 24, 48, 48, 14).lineStyle(1.5, 0xffffff, 0.35).strokeRoundedRect(px + 0.75, iy - 23.25, 46.5, 46.5, 13);
    const ic = this.add.image(px + 24, iy, L.icon); ic.setScale(30 / Math.max(ic.width, ic.height));
    const nm = tx(this, px + 64, iy, L.name.replace(/^BOSS( FINAL)? · /, ''), 30, T.white, { wordWrap: { width: ww - 64 }, shadow: { offsetY: 2, color: '#000', blur: 6, fill: true } }).setOrigin(0, 0.5);
    if (/^BOSS/.test(L.name)) { cap(this, px + 64, iy - nm.height / 2 - 4, /FINAL/.test(L.name) ? 'Boss final' : 'Boss', '#ff8a9a').setOrigin(0, 1); }
    let y = top + BH + 18;
    if (L.germ) {
      const g = dzFromId(L.germ)!;
      const from = data.chain?.length ? `Reçue de ${data.chain[data.chain.length - 1]} · génération ${data.gen}` : 'Ta souche de départ';
      const gb = this.add.graphics();
      const t1 = tx(this, px + 44, y + 12, dzName(g), 16, dzCss(g)).setOrigin(0, 0);
      const t0 = tx(this, px + 44 + t1.width + 10, y + 15, from, 11, '#9d95cf').setOrigin(0, 0);
      const ds = tx(this, px + 14, y + 38, dzDesc(g), 13, '#e4def9', { fontStyle: '800', wordWrap: { width: ww - 28 } }).setOrigin(0, 0);
      const bh = ds.height + 50;
      gb.fillStyle(0xd0142f, 0.14).fillRoundedRect(px, y, ww, bh, 12); gb.lineStyle(1.5, 0xd0142f, 0.4).strokeRoundedRect(px, y, ww, bh, 12);
      this.add.image(px + 24, y + 22, 'germ').setScale(0.8);
      void t0;
      y += bh + 12;
    }
    const rule = tx(this, px, y, L.rule, 15, '#e4def9', { fontStyle: '800', wordWrap: { width: ww }, lineSpacing: 3 }).setOrigin(0, 0);
    y += rule.height + 14;
    // Objectif mis en avant
    const ob = this.add.graphics();
    cap(this, px + 16, y + 12, 'Objectif', T.gold, 11).setOrigin(0, 0);
    const obj = tx(this, px + 16, y + 27, L.objText(new World(L)).replace(/\s*\(\d+\/\d+\)/, ''), 19, T.white, { wordWrap: { width: ww - 32 } }).setOrigin(0, 0);
    const bh = obj.height + 40;
    ob.fillStyle(C.gold, 0.13).fillRoundedRect(px, y, ww, bh, 12);
    ob.fillStyle(C.gold).fillRoundedRect(px, y, 5, bh, { tl: 12, bl: 12, tr: 0, br: 0 });
    y += bh + 18;
    // Objets lancés : tuiles
    if (L.throws.length && !L.epidemic && y < VB - 120) {
      cap(this, px, y, `Ils peuvent te lancer · ${L.ammo} chacun`, '#9d95cf').setOrigin(0, 0); y += 22;
      const ts = 64, n = L.throws.length, step = Math.min(ts + 34, ww / n);
      L.throws.forEach((t, i) => {
        const x = px + i * step, g = this.add.graphics();
        g.fillStyle(0xffffff, 0.06).fillRoundedRect(x, y, ts, ts, 14).lineStyle(1.5, 0xffffff, 0.1).strokeRoundedRect(x + 0.75, y + 0.75, ts - 1.5, ts - 1.5, 14);
        const tex = this.textures.get(t).getSourceImage() as HTMLCanvasElement;
        this.add.image(x + ts / 2, y + ts / 2, t).setScale(38 / Math.max(tex.width, tex.height));
        tx(this, x + ts / 2, y + ts + 12, THROW[t].name, 12, '#d4cdf5', { align: 'center' }).setOrigin(0.5);
      });
    }

    // ---- Colonne droite : coffre, étoiles, bonus, JOUER
    const rx = rx0 + rw / 2, rp = rx0 + 22, riw = rw - 44;
    let ry = top + 22;
    if (L.ch) {
      const got = !!save.chests?.[L.id], tier = chestTier(L), g = this.add.graphics();
      g.fillStyle(INK, 0.5).fillRoundedRect(rp, ry, riw, 76, 16).lineStyle(1.5, TIERS_INFO[tier].glow, got ? 0.15 : 0.55).strokeRoundedRect(rp + 0.75, ry + 0.75, riw - 1.5, 74.5, 16);
      g.fillStyle(TIERS_INFO[tier].glow, got ? 0.05 : 0.18).fillCircle(rp + 42, ry + 38, 30);
      drawChest(g, rp + 42, ry + 37, 0.85, equipped('chest'), tier, got ? 1 : 0, 0, got ? 0.5 : 1);
      cap(this, rp + 86, ry + 26, 'Coffre du niveau', '#9d95cf', 11).setOrigin(0, 0.5);
      tx(this, rp + 86, ry + 49, got ? 'Déjà récupéré' : `${TIERS_INFO[tier].name} · ${TIERS_INFO[tier].rar}`, 16, got ? '#9d95cf' : TIERS_INFO[tier].css).setOrigin(0, 0.5);
      ry += 94;
    }
    if (L.stars) {
      cap(this, rp, ry, 'Étoiles', '#9d95cf').setOrigin(0, 0); ry += 22;
      L.stars.forEach((s, i) => {
        const bits = !L.daily && save.sbits[L.id], got = bits ? !!(bits & (1 << i)) : (L.daily ? (save.daily.n === L.daily ? save.daily.stars : 0) : save.stars[L.id] || 0) > i;
        const g = this.add.graphics(); g.fillStyle(0xffffff, got ? 0.08 : 0.04).fillRoundedRect(rp, ry, riw, 38, 12);
        this.add.image(rp + 22, ry + 19, got ? 'star' : 'star_off').setScale(0.55).setAlpha(got ? 1 : 0.5);
        const t = tx(this, rp + 44, ry + 19, s, 15, got ? T.white : '#d4cdf5', { fontStyle: '800' }).setOrigin(0, 0.5);
        if (t.width > riw - 56) t.setScale((riw - 56) / t.width, 1);
        ry += 44;
      });
      ry += 8;
    } else if (save.best) {
      tx(this, rx, ry + 10, 'Record : ' + save.best.toLocaleString('fr-FR'), 18, T.gold, { align: 'center' }).setOrigin(0.5); ry += 40;
    }

    // Bonus de départ (campagne) : chaque bonus coché sera consommé au lancement.
    const chosen = new Set<string>(data.boost || []);
    if (camp) {
      const pre = PRE.filter(b => isUnlocked(b.id));
      if (pre.length && ry < VB - 170) {
        cap(this, rp, ry, 'Bonus de départ', '#9d95cf').setOrigin(0, 0);
        const ts = 58, by = ry + 24;
        pre.forEach((b, i) => {
          const x = rp + i * (ts + 12), yb = by;
          const g = this.add.graphics();
          const ic = this.add.image(x + ts / 2, yb + ts / 2, 'b_' + b.id).setScale(0.85);
          const bgB = this.add.graphics();
          const badge = tx(this, x + ts - 4, yb + 4, '', 11, '#1a1530', { align: 'center' }).setOrigin(0.5);
          const draw = () => {
            const on = chosen.has(b.id), k = count(b.id);
            g.clear();
            g.fillStyle(on ? C.gold : 0xffffff, on ? 0.2 : 0.06).fillRoundedRect(x, yb, ts, ts, 14);
            g.lineStyle(on ? 2.5 : 1.5, on ? C.gold : 0xffffff, on ? 1 : 0.12).strokeRoundedRect(x + 1, yb + 1, ts - 2, ts - 2, 14);
            bgB.clear().fillStyle(on ? 0x7dffa8 : k ? C.gold : 0x7dffa8).fillCircle(x + ts - 4, yb + 4, 11);
            badge.setText(on ? 'OK' : k ? String(k) : '+').setFontSize(on ? 9 : 12); ic.setAlpha(on || k ? 1 : 0.5);
          };
          this.children.bringToTop(ic); this.children.bringToTop(bgB); this.children.bringToTop(badge); draw();
          this.add.zone(x, yb, ts, ts).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
            sfx.unlock(); sfx.play('click');
            if (chosen.has(b.id)) chosen.delete(b.id);
            else if (count(b.id) > 0) chosen.add(b.id);
            else { openShop(this, 'boosters'); return; }
            draw();
          });
          this.events.on('shopClosed', draw);
        });
      }
    }
    const start = () => this.scene.start('Game', { id: L.id, boost: [...chosen] });
    const go = () => { if (camp && lives() < 1) openLives(this, start); else start(); };
    const play = pill(this, 62, 24, go, { glow: true });
    play.set('JOUER', riw, true, true); play.c.setPosition(rx, top + H - 22 - 31 - 2);
    keys(this, go, back);
    if (camp) { const nb = unlockNew(); if (nb.length) this.time.delayedCall(250, () => this.gift(nb, data)); }
  }

  /** Nouveau bonus débloqué : présentation + 3 exemplaires offerts. */
  private gift(list: Booster[], data: LvData) {
    const b = list[0];
    const v = this.add.container(0, 0).setDepth(40);
    const g = this.add.graphics(); new Painter(g).rect(-400, -400, W + 800, 1800, 0x05040c, 0.85); v.add(g);
    v.add(this.add.zone(-400, -400, W + 800, 1800).setOrigin(0).setInteractive());
    v.add(panel(this, 70, 250, W - 140, 460, CC.panel, CC.gold));
    v.add(text(this, W / 2, 300, 'NOUVEAU BONUS !', 30, T.gold));
    const ic = this.add.image(W / 2, 390, 'b_' + b.id).setScale(0); v.add(ic);
    this.tweens.add({ targets: ic, scale: 2.2, duration: 420, ease: 'Back.out' });
    v.add(text(this, W / 2, 470, b.name, 26, T.white));
    v.add(text(this, W / 2, 506, b.desc, 16, T.ice, { wordWrap: { width: W - 200 }, lineSpacing: 4 }).setOrigin(0.5, 0));
    v.add(text(this, W / 2, 600, b.kind === 'pre' ? 'À choisir ici, avant de lancer la mission.' : 'En partie : touche son bouton en bas à gauche.', 14, T.dim));
    v.add(button(this, W / 2, 654, '3 OFFERTS !', () => { if (list.length > 1) { v.destroy(); this.gift(list.slice(1), data); } else this.scene.restart(data); }, { w: 260, h: 54, size: 22, fill: 0x7dffa8, shadow: 0x3fae6a }));
    sfx.play('win');
  }
}
