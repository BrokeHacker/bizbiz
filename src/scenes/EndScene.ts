import { TEAM_CSS, TEAM_NAME, FESTIN_GOAL, ROI_GOAL } from '../data/brawl';
import Phaser from 'phaser';
import { lives } from '../lives';
import { W, T, C, NUM } from '../config';
import { LEVELS, rankOf, resolveLevel, type LvData } from '../data/levels';
import { nextLevel, levelOpen, partOf, partStars, PART_NEED } from '../data/campaign';
import { dzFromId, dzName, dzCss, dzColor } from '../data/diseases';
import { strainLink, ensurePseudo, shareText } from '../share';
import { responsiveMenu } from '../view';
import { save } from '../save';
import { music } from '../music';
import { celebrate } from '../celebrate';
import { drawChest, TIERS_INFO, type Tier } from '../chestArt';
import { lootLabel, type Loot } from '../loot';
import { equipped } from '../cosmetics';
import { preview } from '../stylePreview';
import { sfx } from '../audio';
import { view } from '../view';
import { passTier, passState, XP_PER_TIER, TIERS } from '../cosmetics';
import { bz, text, panel, button, starfield, fadeIn, keys, divider, SECONDARY } from '../ui';

interface EndData extends LvData { infected: number; mutations: number; strain: string; result: string; score: number; gemsWon?: number; lifeLost?: boolean; record: boolean; stars: boolean[]; t: number; cracks: number; bites: number; livesLost: number; passXP?: number; passUp?: boolean; unlockedNow?: string[]; chest?: { tier: string; loot: Loot[] } | null; chestLost?: boolean; net?: boolean; bs?: number[]; team?: number }

const TITLE: Record<string, [string, string]> = {
  win: ['NUIT RÉUSSIE !', T.green],
  splat: ['SPLAT !', T.pink],
  baby: ['OUINNNN !', T.sky],
  timeout: ['6 h 00… raté', T.gold],
};
const SUB: Record<string, string> = {
  splat: "Une claque bien placée. C'était beau pourtant.",
  baby: 'Le bébé est réveillé. Toute la maison est debout.',
  timeout: "Le réveil sonne, l'objectif n'est pas atteint.",
};

/**
 * Écran de fin. Mise en page en trois blocs fixes, sans chevauchement possible :
 *   1. verdict (icône, titre, phrase)   y 140 → 300
 *   2. résultat (étoiles ou rang)       y 330 → 560
 *   3. score                            y 580 → 660
 *   + boutons ancrés en bas             y 740 / 822
 */
export class EndScene extends Phaser.Scene {
  constructor() { super('End'); }

  create(d: EndData) {
    const L = resolveLevel(d), idx = LEVELS.indexOf(L), epi = !!L.epidemic;
    const nxt = L.ch ? nextLevel(L) : undefined;
    const won = d.result === 'win', hasNext = won && !!nxt && levelOpen(nxt, save.stars);
    responsiveMenu(this, d); fadeIn(this); starfield(this);
    this.time.delayedCall(won ? 700 : 300, () => music.play(d.net ? (L.brawl ? 'brawl' : 'coop') : 'campagne'));
    panel(this, 40, 70, W - 80, 820, C.panel);

    /* 1. Verdict */
    const icon = won ? L.icon : d.result === 'baby' ? 'baby' : d.result === 'protect' ? 'shield' : d.result === 'spotted' ? 'flashlight' : d.result === 'draw' ? 'crown' : 'splat';
    if (won) celebrate(this, W / 2, 160, 3.4);
    else { const ic = this.add.image(W / 2, 150, icon).setScale(0.5); this.tweens.add({ targets: ic, scale: 2.2, duration: 320, ease: 'Back.out' }); }
    if (d.unlockedNow?.length) {
      // Défi réussi : bandeau par-dessus tout, quelques secondes.
      const b = text(this, W / 2, 40, `DÉFI RÉUSSI ! ${d.unlockedNow.join(', ')} débloqué`, 18, '#1a1530', { fontFamily: NUM, backgroundColor: '#7dffa8', padding: { x: 12, y: 6 }, stroke: undefined, strokeThickness: 0, wordWrap: { width: W - 80 } }).setDepth(20).setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 300, delay: 900, ease: 'Back.out' });
    }
    if (d.passXP) {
      // Bzz Pass : XP gagnée et progression vers le palier suivant.
      const tier = passTier(), max = tier >= TIERS.length, into = max ? XP_PER_TIER : passState().xp - tier * XP_PER_TIER;
      const bx = W - 186, by = 92, g = this.add.graphics();
      g.fillStyle(0x1a1530, 0.85).fillRoundedRect(bx, by, 132, 52, 10).lineStyle(2, 0xff5d73, 1).strokeRoundedRect(bx, by, 132, 52, 10);
      g.fillStyle(0x2a2346, 1).fillRect(bx + 10, by + 36, 112, 8);
      const bar = this.add.graphics(); const k0 = Math.max(0, (into - d.passXP) / XP_PER_TIER);
      const o = { k: d.passUp ? 0 : k0 };
      this.tweens.add({ targets: o, k: into / XP_PER_TIER, duration: 700, delay: 400, onUpdate: () => bar.clear().fillStyle(0xff5d73, 1).fillRect(bx + 10, by + 36, 112 * Math.min(1, o.k), 8) });
      text(this, bx + 66, by + 16, `PASS +${d.passXP} XP`, 15, '#ff8a9a', { fontFamily: NUM });
      if (d.passUp) { const up = text(this, bx + 66, by + 70, `PALIER ${tier} !`, 16, T.gold, { fontFamily: NUM }); this.tweens.add({ targets: up, scale: 1.15, duration: 380, yoyo: true, repeat: 3 }); }
    }
    const FAIL: Record<string, [string, string]> = { protect: ['RATÉ !', 'Il ne fallait pas le toucher.'], spotted: ['REPÉRÉ !', 'On t’a vu une fois de trop.'], ...(L.fail || {}) };
    if (L.clock) { TITLE.timeout = ['Temps écoulé…', T.gold]; SUB.timeout = 'La mission n’est pas remplie à temps.'; TITLE.win = ['MISSION RÉUSSIE !', T.green]; }
    else { TITLE.timeout = ['6 h 00… raté', T.gold]; SUB.timeout = "Le réveil sonne, l'objectif n'est pas atteint."; TITLE.win = ['NUIT RÉUSSIE !', T.green]; }
    if (L.brawl) TITLE.win = ['VICTOIRE !', T.green];
    for (const k of Object.keys(FAIL)) { TITLE[k] = [FAIL[k][0], k === 'draw' ? T.gold : T.pink]; SUB[k] = FAIL[k][1]; }
    const [title, col] = L.infinite ? ['SPLAT !', T.pink] : epi ? (won ? ['IMMEUBLE CONTAMINÉ !', T.green] : d.result === 'timeout' ? ['BILAN', T.gold] : TITLE[d.result] || ['Fin', T.white]) : TITLE[d.result] || ['Fin', T.white];
    text(this, W / 2, 222, title, 40, col);
    const s = Math.floor(d.t);
    const sub = L.infinite ? `Tu as tenu ${Math.floor(s / 60)} min ${s % 60} s.` : won ? L.win || '' : epi && d.result === 'timeout' ? 'Le réveil sonne. Voici les dégâts.' : SUB[d.result] || '';
    text(this, W / 2, 268, sub, 17, T.dim, { wordWrap: { width: W - 180 }, lineSpacing: 4 }).setOrigin(0.5, 0);

    /* 2. Résultat */
    const dz = dzFromId(d.strain);
    if (L.brawl) {
      const bs = d.bs || [0, 0], me = d.team ?? 0, u = L.brawl === 'roi' ? ' pts' : ' ml';
      text(this, W / 2, 352, 'Bleus', 20, TEAM_CSS[0]).setX(W / 2 - 130);
      text(this, W / 2, 352, 'Roses', 20, TEAM_CSS[1]).setX(W / 2 + 130);
      text(this, W / 2 - 130, 400, String(bs[0]), 44, TEAM_CSS[0]); text(this, W / 2, 400, '–', 30, T.dim); text(this, W / 2 + 130, 400, String(bs[1]), 44, TEAM_CSS[1]);
      text(this, W / 2, 462, `Ton équipe : les ${TEAM_NAME[me]}`, 18, TEAM_CSS[me]);
      text(this, W / 2, 500, `Mode ${L.name} · objectif ${L.brawl === 'roi' ? ROI_GOAL + u : FESTIN_GOAL + u}`, 15, T.dim);
    } else if (epi) {
      for (let i = 0; i < 8; i++) {
        const on = i < d.infected, g = this.add.image(W / 2 - 175 + i * 50, 340, on ? 'germ_w' : 'germ_w').setScale(0);
        if (on && dz) g.setTint(dzColor(dz)); else g.setAlpha(0.18);
        this.tweens.add({ targets: g, scale: 1.05, duration: 220, delay: 200 + i * 90, ease: 'Back.out' });
      }
      text(this, W / 2, 388, `${d.infected}/8 contaminés · ${d.mutations} mutation${d.mutations > 1 ? 's' : ''}`, 20, T.white);
      L.stars!.forEach((label, i) => {
        const y = 432 + i * 32, on = d.stars[i];
        this.add.image(170, y, on ? 'star' : 'star_off').setScale(0.55);
        text(this, 196, y, label, 17, on ? T.white : '#6b6596').setOrigin(0, 0.5);
      });
      if (dz) text(this, W / 2, 540, 'Souche finale : ' + dzName(dz), 17, dzCss(dz));
    } else if (L.infinite) {
      text(this, W / 2, 390, rankOf(d.score), 26, T.rose);
      if (d.record) {
        const r = text(this, W / 2, 440, 'NOUVEAU RECORD !', 20, T.green);
        this.tweens.add({ targets: r, scale: 1.12, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else text(this, W / 2, 440, `Record : ${save.best.toLocaleString('fr-FR')}`, 18, T.dim);
      text(this, W / 2, 500, `${d.cracks} craquage${d.cracks > 1 ? 's' : ''} · ${d.bites} piqûre${d.bites > 1 ? 's' : ''}`, 16, T.dim);
    } else {
      d.stars.forEach((on, i) => {
        const st = this.add.image(W / 2 - 84 + i * 84, 360, on ? 'star' : 'star_off').setScale(0);
        this.tweens.add({ targets: st, scale: 1.7, duration: 280, delay: 250 + i * 200, ease: 'Back.out' });
      });
      L.stars!.forEach((label, i) => {
        const y = 436 + i * 38, on = d.stars[i];
        this.add.image(150, y, on ? 'star' : 'star_off').setScale(0.6);
        text(this, 178, y, label, 18, on ? T.white : '#6b6596').setOrigin(0, 0.5);
      });
    }
    if (d.gemsWon) {
      const gw = text(this, W / 2 + 14 - (d.lifeLost ? 120 : 0), 548, `+${bz(d.gemsWon)} Bzz`, 26, T.gold, { fontFamily: NUM }); this.add.image(gw.x - gw.width / 2 - 6 - 14, 548, 'globule').setScale(1.2);
      // Compteur qui défile : le gain se « remplit » sous les yeux du joueur.
      const n = d.gemsWon, cnt = { v: 0 }; gw.setText('+0 Bzz');
      this.tweens.add({ targets: cnt, v: n, duration: Math.min(1400, 500 + n * 0.6), delay: 500, ease: 'Cubic.out', onUpdate: () => gw.setText(`+${bz(cnt.v)} Bzz`),
        onComplete: () => this.tweens.add({ targets: gw, scale: 1.18, duration: 200, yoyo: true, ease: 'Back.out' }) });
    }
    if (d.lifeLost) {
      const lt = text(this, W / 2 + 16 + (d.gemsWon ? 70 : 0), 548, d.gemsWon ? `−1 vie (reste ${lives()})` : `−1 vie · il t'en reste ${lives()}`, 20, T.pink, { fontFamily: NUM }); this.add.image(lt.x - lt.width / 2 - 8 - 16, 548, 'heart');
    }
    divider(this, 572);

    /* 3. Score (compte à rebours animé) */
    text(this, W / 2, 604, L.brawl ? (L.brawl === 'roi' ? 'TON TEMPS SUR LE LIT (s)' : 'TON SANG RAPPORTÉ (ml)') : 'SCORE', 15, T.dim);
    const sc = text(this, W / 2, 646, '0', 46, T.gold);
    const counter = { v: 0 };
    this.tweens.add({ targets: counter, v: d.score, duration: 700, delay: 200, ease: 'Cubic.out', onUpdate: () => sc.setText(Math.round(counter.v).toLocaleString('fr-FR')) });
    if (epi) text(this, W / 2, 688, d.record ? (L.daily ? 'Meilleur score du jour !' : 'Nouveau record Épidémie !') : L.daily ? `Ton meilleur aujourd'hui : ${save.daily.best.toLocaleString('fr-FR')}` : `Record : ${save.epiBest.toLocaleString('fr-FR')}`, 15, d.record ? T.green : T.dim);
    else if (!L.infinite && !L.brawl) text(this, W / 2, 688, `${d.cracks} craquage${d.cracks > 1 ? 's' : ''} · ${d.bites} piqûre${d.bites > 1 ? 's' : ''} · ${d.livesLost} vie${d.livesLost > 1 ? 's' : ''} perdue${d.livesLost > 1 ? 's' : ''}`, 15, T.dim);

    if (d.chestLost) text(this, W / 2, 712, 'Coffre perdu… Réussis la mission pour le garder !', 15, T.rose);
    if (d.chest) this.time.delayedCall(1100, () => this.reveal(d.chest!.tier as Tier, d.chest!.loot));

    /* Partage : résultat + lien qui transmet la souche */
    const share = () => {
      const me = ensurePseudo();
      const st = { d: dz ? dz.id : 'hoquet', g: (d.gen || 0) + 1, n: [...(d.chain || []), me].slice(-4), s: d.score };
      const pts = d.score.toLocaleString('fr-FR') + ' pts';
      const head = L.brawl ? `BzzBzz 🦟 Bzzrawl! · ${L.name}` : L.daily ? `BzzBzz 🦟 Souche du jour #${L.daily}` : epi ? 'BzzBzz 🦟 Épidémie' : L.infinite ? 'BzzBzz 🦟 Mode Infini' : L.ch ? `BzzBzz 🦟 Chapitre ${L.ch} · niveau ${L.num}` : `BzzBzz 🦟 Nuit ${idx + 1} · ${L.name}`;
      const body = L.brawl ? `${d.result === 'win' ? '🏆 Victoire' : d.result === 'draw' ? '🤝 Égalité' : '💀 Défaite'} · ${(d.bs || [0, 0]).join(' – ')}` : epi ? `${'🤧'.repeat(d.infected)}${'😴'.repeat(8 - d.infected)} ${d.infected}/8\n🧬 ${d.mutations} mutation${d.mutations > 1 ? 's' : ''} · ${pts}`
        : L.infinite ? `${rankOf(d.score)} · ${pts}` : L.ch ? `${L.name}\n${d.stars.map(x => x ? '⭐' : '☆').join('')} · ${pts}` : `${d.stars.map(x => x ? '⭐' : '☆').join('')} · ${pts}`;
      const chain = st.n.length > 1 ? `\nChaîne : ${st.n.join(' → ')} → toi` : '';
      shareText(this, `${head}\n${body}\nJe t'ai refilé : ${dz ? dzName(dz) : 'un hoquet'} 🦠${chain}\nRiposte 👉 ${strainLink(st)}`);
    };

    /* Boutons */
    const replay = () => L.ch ? this.scene.start('Brief', { id: L.id }) : this.scene.start('Game', { ...d, boost: undefined, seed: L.daily ? d.seed : epi ? Math.floor(Math.random() * 1e9) : undefined });
    const menu = () => L.ch ? this.scene.start('Map', { ch: L.ch }) : this.scene.start('Menu');
    if (d.net) {
      const back = () => this.scene.start('Online');
      button(this, W / 2, 752, 'RETOUR AU SALON', back, { w: 400, h: 62, size: 24, fill: 0x9be7ff, shadow: 0x4f8fb0 });
      button(this, W / 2, 834, 'Partager', share, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, back, back);
    } else if (hasNext) {
      const next = () => this.scene.start('Brief', { id: nxt!.id });
      button(this, W / 2, 752, nxt!.ch !== L.ch ? 'CHAPITRE SUIVANT' : 'NIVEAU SUIVANT', next, { w: 400, h: 62, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a });
      button(this, W / 2 - 160, 834, 'Rejouer', replay, { w: 144, h: 48, size: 17, ...SECONDARY });
      button(this, W / 2, 834, 'Partager', share, { w: 144, h: 48, size: 17, ...SECONDARY });
      button(this, W / 2 + 160, 834, L.ch ? 'Carte' : 'Menu', menu, { w: 144, h: 48, size: 17, ...SECONDARY });
      keys(this, next, menu);
    } else if (epi) {
      button(this, W / 2, 752, 'PARTAGER & CONTAMINER', share, { w: 440, h: 62, size: 22, fill: 0x8bc34a, shadow: 0x557a2b, icon: 'germ', iconScale: 0.7 });
      button(this, W / 2 - 104, 834, 'Rejouer', replay, { w: 192, h: 48, size: 18, ...SECONDARY });
      button(this, W / 2 + 104, 834, L.ch ? 'Carte' : 'Menu', menu, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, replay, menu);
    } else {
      if (won && nxt && !levelOpen(nxt, save.stars)) {
        text(this, W / 2, 708, `Suite verrouillée : ${PART_NEED} ★ requises sur cette partie (${partStars(L.ch!, partOf(L))}/${PART_NEED})`, 15, T.gold);
      }
      button(this, W / 2, 752, 'REJOUER', replay, { w: 400, h: 62, size: 24 });
      button(this, W / 2 - 104, 834, 'Partager', share, { w: 192, h: 48, size: 18, ...SECONDARY });
      button(this, W / 2 + 104, 834, L.ch ? 'Carte' : 'Menu', menu, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, replay, menu);
    }
  }

  /** Ouverture du coffre à la Clash Royale : il tremble, s'ouvre, puis le butin sort objet par objet. */
  private reveal(tier: Tier, loot: Loot[]) {
    const v = view(this), c = this.add.container(0, 0).setDepth(40);
    const bg = this.add.graphics().fillStyle(0x05040c, 0.92).fillRect(v.x0, v.y0, v.VW, v.VH); c.add(bg);
    c.add(this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive());
    const info = TIERS_INFO[tier];
    c.add(text(this, W / 2, 186, info.name.toUpperCase(), 34, info.css));
    c.add(text(this, W / 2, 222, info.rar.toUpperCase(), 17, info.css));
    const hint = text(this, W / 2, 262, 'Touche le coffre !', 17, T.dim); c.add(hint);
    const g = this.add.graphics(); c.add(g);
    const st = { open: 0, shake: 0, t: 0, s: 3.2, opened: false };
    const skin = equipped('chest');
    const ev = this.time.addEvent({ delay: 16, loop: true, callback: () => {
      st.t += 0.016; const dx = st.shake ? Math.sin(st.t * 60) * st.shake : 0;
      g.clear(); drawChest(g, W / 2 + dx, 420, st.s, skin, tier, st.open, st.t);
    } });
    const open = () => {
      if (st.opened) return; st.opened = true; hint.setVisible(false); sfx.play('click');
      this.tweens.add({ targets: st, shake: 8, s: 3.6, duration: 600, ease: 'Sine.in', onComplete: () => {
        st.shake = 0; sfx.play('power');
        this.tweens.add({ targets: st, open: 1, s: 3, duration: 280, ease: 'Back.out' });
        const fl = this.add.graphics().fillStyle(0xffffff, 1).fillRect(v.x0, v.y0, v.VW, v.VH); c.add(fl);
        this.tweens.add({ targets: fl, alpha: 0, duration: 400, onComplete: () => fl.destroy() });
        loot.forEach((l, i) => this.time.delayedCall(350 + i * 380, () => {
          const y = 548 + i * 50, row = this.add.container(W / 2, y).setScale(0); c.add(row);
          const ix = -150;
          if (l.k === 'gems') row.add(this.add.image(ix, 0, 'globule').setScale(1.2));
          else if (l.k === 'boost') row.add(this.add.image(ix, 0, 'b_' + l.id).setScale(0.6));
          else if (l.k === 'life') row.add(this.add.image(ix, 0, 'heart').setScale(0.9));
          else if (l.k === 'xp') { const b = this.add.graphics().fillStyle(0xff5d73, 1).fillRoundedRect(ix - 20, -14, 40, 28, 8); row.add([b, text(this, ix, 0, 'XP', 15, '#1a1530', { stroke: undefined, strokeThickness: 0 })]); }
          else for (const o of preview(this, l.item, 0, 0, 0.45)) { (o as unknown as Phaser.GameObjects.Components.Transform).x += ix; row.add(o); }
          row.add(text(this, ix + 36, 0, lootLabel(l) + (l.k === 'item' ? ' !' : ''), 22, l.k === 'item' ? '#9dffbf' : l.k === 'gems' ? T.gold : T.white, { fontFamily: '"Lilita One", sans-serif' }).setOrigin(0, 0.5));
          sfx.play('coin');
          this.tweens.add({ targets: row, scale: 1, duration: 260, ease: 'Back.out' });
        }));
        this.time.delayedCall(450 + loot.length * 380, () => c.add(button(this, W / 2, Math.max(760, 590 + loot.length * 50), 'Super !', () => { ev.remove(); c.destroy(); }, { w: 220, h: 56, size: 22 })));
      } });
    };
    const z = this.add.zone(W / 2, 420, 260, 220).setInteractive({ useHandCursor: true }); c.add(z);
    z.on('pointerup', open);
    this.time.delayedCall(2500, open); // s'ouvre tout seul si on ne touche pas
  }
}
