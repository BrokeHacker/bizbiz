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
import { tx, thumb, loadThumbs, cover, vgrad, INK } from '../ui2';
import { hd, bevel, board, well, gbtn, ribbon, backBtn3, badge, fit, PAL, OUT } from '../ui3';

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
    backBtn3(this, VL + 25, Y0 + 34, back);
    hd(this, VL + 62, Y0 + 34, L.ch ? `Chapitre ${L.ch} · Niveau ${L.num}` : idx >= 0 ? `Nuit ${idx + 1}` : L.daily ? 'Défi du jour' : L.epidemic ? 'Épidémie' : 'Mode infini', 22).setOrigin(0, 0.5);
    if (camp) { wallet(this, VR - 72, Y0 + 34); hearts(this, VR - 242, Y0 + 34); }

    // ---- Fenêtre centrale (façon « départ de niveau » de jeu mobile)
    const boss = /^BOSS/.test(L.name), PW = Math.min(VR - VL, 900), px = (VL + VR) / 2 - PW / 2, top = Y0 + 92, PH = VB - 14 - top;
    board(this.add.graphics(), px, top, PW, PH);
    const title = L.name.replace(/^BOSS( FINAL)? · /, '');
    ribbon(this, (VL + VR) / 2, top + 2, Math.min(520, PW - 150), 54, boss ? PAL.red : PAL.yellow, title, 30);
    if (boss) { const bt = hd(this, (VL + VR) / 2, top - 36, /FINAL/.test(L.name) ? 'BOSS FINAL' : 'BOSS', 16, '#ffd0d6'); bt.setDepth(1); }
    const ix = px + 22, iw = PW - 44;
    let y = top + 42;

    // Ligne 1 : les 3 étoiles (ou le record)
    if (L.stars) {
      const n = L.stars.length, gap = 12, cw = (iw - gap * (n - 1)) / n, ch = 74;
      L.stars.forEach((st, i) => {
        const bits = !L.daily && save.sbits[L.id], got = bits ? !!(bits & (1 << i)) : (L.daily ? (save.daily.n === L.daily ? save.daily.stars : 0) : save.stars[L.id] || 0) > i;
        const x = ix + i * (cw + gap), g = this.add.graphics();
        well(g, x, y, cw, ch, 16, got ? 0x3b2f8a : 0x241d66);
        if (got) g.fillStyle(0xffd166, 0.18).fillCircle(x + 38, y + ch / 2, 30);
        const si = fit(this.add.image(x + 38, y + ch / 2, 'star'), 48);
        if (!got) si.setTint(0x4b4390);
        const t = hd(this, x + 70, y + ch / 2, st, 18, got ? '#ffe27a' : '#ffffff', { wordWrap: { width: cw - 82 }, align: 'left' }).setOrigin(0, 0.5);
        if (t.height > ch - 10) t.setScale((ch - 10) / t.height);
      });
      y += ch + 14;
    } else if (save.best) {
      const g = this.add.graphics(); well(g, ix, y, iw, 54, 16);
      hd(this, ix + iw / 2, y + 27, 'Record : ' + save.best.toLocaleString('fr-FR'), 24, '#ffe27a');
      y += 68;
    }

    // Ligne 2 : objectif (gauche) | coffre + projectiles (droite)
    const lw = Math.round(iw * 0.6), rx = ix + lw + 14, rw = iw - lw - 14, btnH = 66, rowH = top + PH - 22 - btnH - 16 - y;
    const lH = top + PH - 18 - y, lg = this.add.graphics(); well(lg, ix, y, lw, lH, 18);
    // Pastille d'icône du niveau
    const ic0 = this.add.graphics(); bevel(ic0, ix + 16, y + 16, 60, 56, 16, boss ? PAL.red : PAL.purple, 5);
    fit(this.add.image(ix + 46, y + 44, L.icon), 38);
    hd(this, ix + 90, y + 24, 'OBJECTIF', 15, '#ffd166').setOrigin(0, 0.5);
    const obj = hd(this, ix + 90, y + 52, L.objText(new World(L)).replace(/\s*\(\d+\/\d+\)/, ''), 28, '#ffffff', { wordWrap: { width: lw - 106 }, align: 'left' }).setOrigin(0, 0.5);
    if (obj.width > lw - 106) obj.setScale((lw - 106) / obj.width);
    let ly = y + 92;
    if (L.germ) {
      const gm = dzFromId(L.germ)!, gg = this.add.graphics();
      // Germe : nom sur une ligne, effet en dessous (jamais rogné ni superposé)
      gg.fillStyle(0xd0142f, 0.22).fillRoundedRect(ix + 14, ly, lw - 28, 46, 12);
      this.add.image(ix + 34, ly + 23, 'germ').setScale(0.8);
      hd(this, ix + 56, ly + 14, 'GERME · ' + dzName(gm).toUpperCase(), 14, dzCss(gm)).setOrigin(0, 0.5);
      const gd = tx(this, ix + 56, ly + 32, data.chain?.length ? `de ${data.chain[data.chain.length - 1]} · gén. ${data.gen}` : dzDesc(gm), 13, '#e4def9').setOrigin(0, 0.5);
      if (gd.width > lw - 84) gd.setScale((lw - 84) / gd.width);
      ly += 56;
    }
    const pre = camp ? PRE.filter(b => isUnlocked(b.id)) : [];
    const lBot = y + lH - (pre.length ? 78 : 14);
    const rule = tx(this, ix + 18, ly, L.rule, 16, '#e2ddff', { fontStyle: '800', wordWrap: { width: lw - 36 }, lineSpacing: 3 }).setOrigin(0, 0);
    if (rule.height > lBot - ly) rule.setScale(Math.max(0.72, (lBot - ly) / rule.height));
    // Aperçu du niveau dans l'espace restant
    const ty0 = ly + rule.height * rule.scaleY + 14, th = lBot - ty0;
    if (camp && th >= 70 && this.textures.exists(thumb(L.id))) {
      const tw2 = lw - 36, fr = this.add.graphics();
      fr.fillStyle(OUT).fillRoundedRect(ix + 15, ty0 - 3, tw2 + 6, th + 6, 15);
      const im = cover(this.add.image(ix + 18 + tw2 / 2, ty0 + th / 2, thumb(L.id)), tw2, th);
      const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(ix + 18, ty0, tw2, th, 12);
      im.setMask(mk.createGeometryMask());
      const fr2 = this.add.graphics(); fr2.lineStyle(3, 0x7d70ee).strokeRoundedRect(ix + 18, ty0, tw2, th, 12);
      hd(this, ix + 30, ty0 + th - 16, 'APERÇU', 13, '#ffffff').setOrigin(0, 0.5);
    }

    const rg = this.add.graphics(); well(rg, rx, y, rw, rowH, 18);
    // Contenu centré verticalement dans le cadre (coffre et/ou lancers)
    const nT = L.throws.length && !L.epidemic ? L.throws.length : 0, tsz = nT ? Math.min(64, (rw - 32 - (nT - 1) * 12) / nT) : 0;
    const hC = camp ? 128 : 0, hT = nT ? 26 + tsz : 0, fitsT = nT > 0 && hC + 80 < rowH; // même seuil qu’avant
    let ry = y + Math.max(10, (rowH - hC - (fitsT ? hT : 0)) / 2);
    if (camp) {
      const got = !!save.chests?.[L.id], tier = chestTier(L), info0 = TIERS_INFO[tier], info = got ? info0 : { ...info0, glow: 0xb69cff, name: 'Coffre mystère', css: '#e4d6ff' };
      const cx0 = rx + rw / 2, cy0 = ry + 50;
      rg.fillStyle(info.glow, got ? 0.08 : 0.25).fillCircle(cx0, cy0, 42);
      const rays = this.add.graphics();
      for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; rays.fillStyle(info.glow, 0.12).slice(0, 0, 60, a, a + Math.PI / 10).fillPath(); }
      rays.setPosition(cx0, cy0); if (!got) this.tweens.add({ targets: rays, rotation: Math.PI * 2, duration: 14000, repeat: -1 }); else rays.setVisible(false);
      const cg = this.add.graphics(); drawChest(cg, cx0, cy0 - 4, 1.35, equipped('chest'), got ? tier : 'bois', got ? 1 : 0, 0, got ? 0.5 : 1);
      if (!got) { cg.fillStyle(0x1a1550, 0.55).fillRoundedRect(cx0 - 34, cy0 - 30, 68, 50, 10); const q = hd(this, cx0, cy0 - 6, '?', 34, '#ffe27a'); this.tweens.add({ targets: q, scale: 1.15, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
      const nm = hd(this, cx0, cy0 + 40, got ? 'Déjà récupéré' : info.name, 22, got ? '#b9b2e0' : info.css);
      if (nm.width > rw - 24) nm.setScale((rw - 24) / nm.width);
      if (!got) tx(this, cx0, cy0 + 59, 'S’ouvre 2 fois, 3 s chacune', 11, '#d9d3ff').setOrigin(0.5);
      if (!got) { const tg = this.add.graphics(); bevel(tg, cx0 - 46, ry + 2, 92, 20, 10, PAL.yellow, 3, 2); hd(this, cx0, ry + 11, 'À GAGNER', 12); }
      ry += 128;
    }
    if (fitsT) {
      hd(this, rx + rw / 2, ry + 8, 'ILS TE LANCENT', 14, '#c8c0ff'); ry += 26;
      const ts = tsz, tx0 = rx + rw / 2 - (L.throws.length * (ts + 12) - 12) / 2;
      L.throws.forEach((t, i) => {
        const x = tx0 + i * (ts + 12), g = this.add.graphics();
        bevel(g, x, ry, ts, ts - 4, 14, PAL.grey, 4);
        const tex = this.textures.get(t).getSourceImage() as HTMLCanvasElement;
        this.add.image(x + ts / 2, ry + ts / 2 - 3, t).setScale((ts - 18) / Math.max(tex.width, tex.height));
        badge(this, x + ts - 4, ry + 2, '×' + L.ammo, 0xff3b55, 12);
      });
    }

    // Ligne 3 : bonus de départ (gauche) + JOUER (droite)
    const by = top + PH - 22 - btnH / 2 - 4;
    const chosen = new Set<string>(data.boost || []);
    if (camp) {
      if (pre.length) {
        hd(this, ix + 20, y + lH - 40, 'BONUS', 15, '#c8c0ff').setOrigin(0, 0.5);
        const ts = 56;
        pre.forEach((b, i) => {
          const x = ix + 92 + i * (ts + 12), yb = y + lH - 40 - ts / 2;
          const g = this.add.graphics();
          const ic = fit(this.add.image(x + ts / 2, yb + ts / 2 - 2, 'b_' + b.id), 34);
          const bd = this.add.graphics(), bt = hd(this, x + ts - 3, yb + 3, '', 13);
          const draw = () => {
            const on = chosen.has(b.id), k = count(b.id);
            g.clear(); bevel(g, x, yb, ts, ts - 5, 14, on ? PAL.green : PAL.grey, 5);
            bd.clear().fillStyle(OUT).fillCircle(x + ts - 3, yb + 3, 13).fillStyle(on ? 0x5fd63b : k ? 0xff3b55 : 0x3ea2ff).fillCircle(x + ts - 3, yb + 3, 10.5);
            bt.setText(on ? 'OK' : k ? String(k) : '+').setFontSize(on ? 10 : 14); ic.setAlpha(on || k ? 1 : 0.55);
          };
          this.children.bringToTop(ic); this.children.bringToTop(bd); this.children.bringToTop(bt); draw();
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
    const play = gbtn(this, rx + rw / 2, by, Math.min(300, rw), btnH, 'JOUER', PAL.green, go, 32);
    this.tweens.add({ targets: play.c, scale: 1.04, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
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
