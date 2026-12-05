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

/**
 * Briefing d'une nuit : de haut en bas, ce qu'il faut savoir dans l'ordre où on en a besoin.
 * Titre → règle → objectif (encadré) → objets lancés → étoiles. Boutons ancrés en bas.
 */
export class BriefScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Brief'); }

  create(data: LvData) {
    const L = resolveLevel(data);
    const idx = LEVELS.indexOf(L);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play('campagne');
    // Paysage : à gauche ce qu'il faut savoir (titre, règle, objectif, objets), à droite étoiles, bonus et JOUER.
    const v = view(this), VL = v.x0 + 18, VR = v.x1 - 18, Y0 = v.y0, VB = v.y1;
    const pw = Math.min(VR - VL, 1060), px = W / 2 - pw / 2, py = Y0 + 66, ph = VB - 12 - py;
    const lw = Math.round(pw * 0.56), lx = px + lw / 2, rx0 = px + lw, rw = pw - lw, rx = rx0 + rw / 2;
    panel(this, px, py, pw, ph, C.panel);
    const sep = new Painter(this.add.graphics()); sep.rect(rx0, py + 18, 3, ph - 36, C.border);

    this.add.image(px + 50, py + 46, L.icon).setScale(1.5);
    if (L.ch) {
      // Coffre du niveau : à trouver, ou déjà récupéré.
      const got = !!save.chests?.[L.id], tier = chestTier(L), g = this.add.graphics();
      drawChest(g, rx0 + rw - 60, py + 42, 0.8, equipped('chest'), tier, got ? 1 : 0, 0, got ? 0.5 : 1);
      text(this, rx0 + rw - 60, py + 72, got ? 'Récupéré' : TIERS_INFO[tier].rar, 12, got ? T.dim : TIERS_INFO[tier].css);
    }
    text(this, px + 92, py + 30, L.ch ? `CHAPITRE ${L.ch} · NIVEAU ${L.num}` : idx >= 0 ? `NUIT ${idx + 1}` : L.daily ? 'DÉFI QUOTIDIEN · MÊME PARTIE POUR TOUS' : L.epidemic ? 'MODE ÉPIDÉMIE' : 'MODE INFINI', 13, T.dim).setOrigin(0, 0.5);
    text(this, px + 92, py + 60, L.name, 28, T.gold, { wordWrap: { width: lw - 110 }, align: 'left' }).setOrigin(0, 0.5);
    let y = py + 98;
    const ww = lw - 60;
    if (L.germ) {
      const g = dzFromId(L.germ)!;
      const from = data.chain?.length ? `Reçue de ${data.chain[data.chain.length - 1]} · génération ${data.gen}` : 'Ta souche de départ';
      text(this, lx, y + 4, from, 13, T.dim);
      this.add.image(lx - 10 - text(this, lx + 14, y + 30, dzName(g), 20, dzCss(g)).width / 2, y + 30, 'germ').setScale(0.7);
      const ds = text(this, lx, y + 48, dzDesc(g), 13, T.ice, { wordWrap: { width: ww } }).setOrigin(0.5, 0);
      y += 60 + ds.height;
    }
    const rule = text(this, lx, y, L.rule, 15, T.white, { wordWrap: { width: ww }, lineSpacing: 4 }).setOrigin(0.5, 0);
    y += rule.height + 16;

    // Objectif mis en avant dans un encadré
    const box = this.add.graphics(); const p = new Painter(box);
    const obj = text(this, lx, y + 12, L.objText(new World(L)), 17, T.gold, { wordWrap: { width: ww - 30 } }).setOrigin(0.5, 0);
    const bh = obj.height + 24;
    p.rrect(lx - ww / 2 - 3, y - 3, ww + 6, bh + 6, 12, C.gold); p.rrect(lx - ww / 2, y, ww, bh, 10, 0x2a2412);
    y += bh + 20;

    if (L.throws.length && !L.epidemic && y < VB - 110) {
      text(this, lx, y, `Ils peuvent te lancer (${L.ammo} chacun) :`, 13, T.dim); y += 36;
      const n = L.throws.length, step = Math.min(100, (ww - 20) / n), x0 = lx - (n - 1) * step / 2;
      L.throws.forEach((t, i) => {
        const tex = this.textures.get(t).getSourceImage() as HTMLCanvasElement;
        this.add.image(x0 + i * step, y, t).setScale(36 / Math.max(tex.width, tex.height));
        text(this, x0 + i * step, y + 30, THROW[t].name, 12, T.ice);
      });
    }

    // Colonne de droite : étoiles
    let ry = py + 110;
    if (L.stars) {
      const sp = 30;
      L.stars.forEach((s, i) => { const yy = ry + i * sp;
        const bits = !L.daily && save.sbits[L.id], got = bits ? !!(bits & (1 << i)) : (L.daily ? (save.daily.n === L.daily ? save.daily.stars : 0) : save.stars[L.id] || 0) > i;
        this.add.image(rx0 + 34, yy, got ? 'star' : 'star_off').setScale(0.55);
        text(this, rx0 + 56, yy, s, 15, got ? T.white : T.dim, { wordWrap: { width: rw - 76 }, align: 'left' }).setOrigin(0, 0.5);
      });
      ry += L.stars.length * sp + 14;
    } else if (save.best) {
      text(this, rx, ry, 'Record : ' + save.best.toLocaleString('fr-FR'), 18, T.gold); ry += 40;
    }

    // Bonus de départ (campagne) : cases à cocher, chaque bonus coché sera consommé au lancement.
    const chosen = new Set<string>(data.boost || []);
    const camp = !!L.ch;
    if (camp) {
      const pre = PRE.filter(b => isUnlocked(b.id));
      if (pre.length) {
        text(this, rx, ry + 4, 'Bonus de départ', 13, T.dim);
        const by = ry + 58;
        const n = pre.length, x0 = rx - (n - 1) * 43;
        pre.forEach((b, i) => {
          const x = x0 + i * 86, y = by;
          const g = this.add.graphics(); const p = new Painter(g);
          const ic = this.add.image(x, y, 'b_' + b.id).setScale(0.9);
          const badge = text(this, x + 23, y - 23, '', 18, '#1a1530', { stroke: undefined, strokeThickness: 0, fontStyle: 'bold' });
          const draw = () => {
            const on = chosen.has(b.id), k = count(b.id);
            g.clear(); p.circle(x, y + 4, 31, CC.ink); p.circle(x, y, 30, on ? CC.gold : CC.border); p.circle(x, y, 26, on ? 0x3b3216 : CC.panel2);
            p.circle(x + 23, y - 23, 14, CC.ink); p.circle(x + 23, y - 23, 12, on ? 0x7dffa8 : k ? CC.gold : 0x7dffa8);
            badge.setText(on ? 'OK' : k ? String(k) : '+'); badge.setFontSize(on ? 12 : 17); ic.setAlpha(on || k ? 1 : 0.5);
          };
          this.children.bringToTop(ic); this.children.bringToTop(badge); draw();
          this.add.zone(x, y, 66, 66).setInteractive({ useHandCursor: true }).on('pointerup', () => {
            sfx.unlock(); sfx.play('click');
            if (chosen.has(b.id)) chosen.delete(b.id);
            else if (count(b.id) > 0) chosen.add(b.id);
            else { openShop(this, 'boosters'); return; }
            draw();
          });
          this.events.on('shopClosed', draw);
        });
      }
      wallet(this, VR - 80, Y0 + 32);
      hearts(this, VR - 250, Y0 + 32);
    }
    const start = () => this.scene.start('Game', { id: L.id, boost: [...chosen] });
    const go = () => { if (camp && lives() < 1) openLives(this, start); else start(); };
    const back = () => L.ch ? this.scene.start('Map', { ch: L.ch }) : this.scene.start('Menu');
    const play = button(this, rx, py + ph - 50, 'JOUER', go, { w: rw - 40, h: 70, size: 32 });
    this.tweens.add({ targets: play, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    button(this, VL + 56, Y0 + 32, '‹ Retour', back, { w: 112, h: 42, size: 16, ...SECONDARY });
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
