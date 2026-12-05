import Phaser from 'phaser';
import { W, T, C } from '../config';
import { LEVELS, THROW, resolveLevel, type LvData } from '../data/levels';
import { dzFromId, dzName, dzCss, dzDesc } from '../data/diseases';
import { World } from '../game/world';
import { responsiveMenu } from '../view';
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
  constructor() { super('Brief'); }

  create(data: LvData) {
    const L = resolveLevel(data);
    const idx = LEVELS.indexOf(L);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play('campagne');
    panel(this, 40, 50, W - 80, 850, C.panel);

    this.add.image(W / 2, 112, L.icon).setScale(2.2);
    if (L.ch) {
      // Coffre du niveau : à trouver, ou déjà récupéré.
      const got = !!save.chests?.[L.id], tier = chestTier(L), g = this.add.graphics();
      drawChest(g, W - 104, 100, 0.9, equipped('chest'), tier, got ? 1 : 0, 0, got ? 0.5 : 1);
      text(this, W - 104, 132, got ? 'Récupéré' : TIERS_INFO[tier].name.replace('Coffre ', ''), 13, got ? T.dim : TIERS_INFO[tier].css);
    }
    text(this, W / 2, 168, L.ch ? `CHAPITRE ${L.ch} · NIVEAU ${L.num}` : idx >= 0 ? `NUIT ${idx + 1}` : L.daily ? 'DÉFI QUOTIDIEN · MÊME PARTIE POUR TOUS' : L.epidemic ? 'MODE ÉPIDÉMIE' : 'MODE INFINI', 15, T.dim);
    text(this, W / 2, 202, L.name, 34, T.gold);
    let y = 240;
    if (L.germ) {
      const g = dzFromId(L.germ)!;
      const from = data.chain?.length ? `Reçue de ${data.chain[data.chain.length - 1]} · génération ${data.gen}` : 'Ta souche de départ';
      text(this, W / 2, y + 4, from, 14, T.dim);
      this.add.image(W / 2 - 10 - text(this, W / 2 + 14, y + 34, dzName(g), 22, dzCss(g)).width / 2, y + 34, 'germ').setScale(0.8);
      const ds = text(this, W / 2, y + 56, dzDesc(g), 14, T.ice, { wordWrap: { width: W - 170 } }).setOrigin(0.5, 0);
      y += 70 + ds.height;
    }
    const rule = text(this, W / 2, y, L.rule, 17, T.white, { wordWrap: { width: W - 150 }, lineSpacing: 5 }).setOrigin(0.5, 0);
    y += rule.height + 22;

    // Objectif mis en avant dans un encadré
    const box = this.add.graphics(); const p = new Painter(box);
    const obj = text(this, W / 2, y + 16, L.objText(new World(L)), 18, T.gold, { wordWrap: { width: W - 180 } }).setOrigin(0.5, 0);
    const bh = obj.height + 32;
    p.rrect(70, y - 3, W - 140, bh + 6, 12, C.gold); p.rrect(73, y, W - 146, bh, 10, 0x2a2412);
    y += bh + 26;

    if (L.throws.length && !L.epidemic) {
      text(this, W / 2, y, `Ils peuvent te lancer (${L.ammo} chacun) :`, 15, T.dim); y += 40;
      const n = L.throws.length, step = Math.min(110, (W - 160) / n), x0 = W / 2 - (n - 1) * step / 2;
      L.throws.forEach((t, i) => {
        const tex = this.textures.get(t).getSourceImage() as HTMLCanvasElement;
        this.add.image(x0 + i * step, y, t).setScale(40 / Math.max(tex.width, tex.height));
        text(this, x0 + i * step, y + 34, THROW[t].name, 13, T.ice);
      });
      y += 72;
    }

    let starsEnd = y;
    if (L.stars) {
      const sp = y > 560 ? 30 : 34; starsEnd = y + (L.stars.length - 1) * sp + 14;
      L.stars.forEach((s, i0) => { const i = i0; const yy = y + i * sp;
        const bits = !L.daily && save.sbits[L.id], got = bits ? !!(bits & (1 << i)) : (L.daily ? (save.daily.n === L.daily ? save.daily.stars : 0) : save.stars[L.id] || 0) > i;
        this.add.image(150, yy, got ? 'star' : 'star_off').setScale(0.6);
        text(this, 178, yy, s, 17, got ? T.white : T.dim).setOrigin(0, 0.5);
      });
    } else if (save.best) {
      text(this, W / 2, y, 'Record : ' + save.best.toLocaleString('fr-FR'), 18, T.gold);
    }

    // Bonus de départ (campagne) : cases à cocher, chaque bonus coché sera consommé au lancement.
    const chosen = new Set<string>(data.boost || []);
    const camp = !!L.ch;
    if (camp) {
      const pre = PRE.filter(b => isUnlocked(b.id));
      if (pre.length) {
        // Page chargée (boss…) : pas de titre, les pastilles « + » parlent d'elles-mêmes.
        if (starsEnd < 636) text(this, W / 2, 652, 'Bonus de départ', 15, T.dim);
        const by = starsEnd < 636 ? 700 : Math.min(712, starsEnd + 46);
        const n = pre.length, x0 = W / 2 - (n - 1) * 46;
        pre.forEach((b, i) => {
          const x = x0 + i * 92, y = by;
          const g = this.add.graphics(); const p = new Painter(g);
          const ic = this.add.image(x, y, 'b_' + b.id);
          const badge = text(this, x + 25, y - 25, '', 18, '#1a1530', { stroke: undefined, strokeThickness: 0, fontStyle: 'bold' });
          const draw = () => {
            const on = chosen.has(b.id), k = count(b.id);
            g.clear(); p.circle(x, y + 4, 34, CC.ink); p.circle(x, y, 33, on ? CC.gold : CC.border); p.circle(x, y, 29, on ? 0x3b3216 : CC.panel2);
            p.circle(x + 25, y - 25, 15, CC.ink); p.circle(x + 25, y - 25, 13, on ? 0x7dffa8 : k ? CC.gold : 0x7dffa8);
            badge.setText(on ? 'OK' : k ? String(k) : '+'); badge.setFontSize(on ? 13 : 18); ic.setAlpha(on || k ? 1 : 0.5);
          };
          this.children.bringToTop(ic); this.children.bringToTop(badge); draw();
          this.add.zone(x, y, 70, 70).setInteractive({ useHandCursor: true }).on('pointerup', () => {
            sfx.unlock(); sfx.play('click');
            if (chosen.has(b.id)) chosen.delete(b.id);
            else if (count(b.id) > 0) chosen.add(b.id);
            else { openShop(this, 'boosters'); return; }
            draw();
          });
          this.events.on('shopClosed', draw);
        });
      }
      wallet(this, W - 116, 22);
      hearts(this, 104, 22);
    }
    const start = () => this.scene.start('Game', { id: L.id, boost: [...chosen] });
    const go = () => { if (camp && lives() < 1) openLives(this, start); else start(); };
    const back = () => L.ch ? this.scene.start('Map', { ch: L.ch }) : this.scene.start('Menu');
    button(this, W / 2, 776, 'JOUER', go, { w: 400, h: 64, size: 26 });
    button(this, W / 2, 856, 'Retour', back, { w: 192, h: 48, size: 18, ...SECONDARY });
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
