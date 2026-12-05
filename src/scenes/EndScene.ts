import { TEAM_CSS, TEAM_NAME, FESTIN_GOAL, ROI_GOAL } from '../data/brawl';
import Phaser from 'phaser';
import { ribbon, PAL } from '../ui3';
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
import { drawChest, TIERS_INFO, TIER_ORDER, type Tier } from '../chestArt';
import { lootLabel, type Loot } from '../loot';
import { champName } from '../champions';
import { equipped, mosKey } from '../cosmetics';
import { preview } from '../stylePreview';
import { sfx } from '../audio';
import { view } from '../view';
import { passTier, passState, XP_PER_TIER, TIERS } from '../cosmetics';
import { bz, text, panel, button, starfield, fadeIn, keys, SECONDARY } from '../ui';
import { Painter } from '../pixel/painter';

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
  landscapeReady = true;
  constructor() { super('End'); }

  create(d: EndData) {
    const L = resolveLevel(d), idx = LEVELS.indexOf(L), epi = !!L.epidemic;
    const nxt = L.ch ? nextLevel(L) : undefined;
    const won = d.result === 'win', hasNext = won && !!nxt && levelOpen(nxt, save.stars);
    responsiveMenu(this, d); fadeIn(this); starfield(this);
    this.time.delayedCall(won ? 700 : 300, () => music.play(d.net ? (L.brawl ? 'brawl' : 'coop') : 'campagne'));
    // Paysage : à gauche le verdict et le score, à droite le résultat (étoiles…) et les boutons.
    const v = view(this), pw = Math.min(v.VW - 36, 1060), px = W / 2 - pw / 2, py = v.y0 + 34, ph = v.VH - 48;
    const lw = Math.round(pw * 0.48), lx = px + lw / 2, rx0 = px + lw, rw = pw - lw, rx = rx0 + rw / 2, Y = py, B = py + ph;
    panel(this, px, py, pw, ph, C.panel);
    ribbon(this, px + pw / 2, py + 2, Math.min(480, pw - 180), 50, d.result === 'win' ? PAL.green : PAL.red, L.ch ? `Niveau ${L.num} · ${L.name.replace(/^BOSS( FINAL)? · /, '')}` : L.name, 26);
    new Painter(this.add.graphics()).rect(rx0, py + 18, 3, ph - 36, C.border);

    /* 1. Verdict */
    const icon = won ? L.icon : d.result === 'baby' ? 'baby' : d.result === 'protect' ? 'shield' : d.result === 'spotted' ? 'flashlight' : d.result === 'draw' ? 'crown' : 'splat';
    if (won) celebrate(this, lx, Y + 90, 3);
    else { const ic = this.add.image(lx, Y + 84, icon).setScale(0.5); this.tweens.add({ targets: ic, scale: 2.2, duration: 320, ease: 'Back.out' }); }
    if (d.unlockedNow?.length) {
      // Défi réussi : bandeau par-dessus tout, quelques secondes.
      const b = text(this, W / 2, Y + 4, `DÉFI RÉUSSI ! ${d.unlockedNow.join(', ')} débloqué`, 18, '#1a1530', { fontFamily: NUM, backgroundColor: '#7dffa8', padding: { x: 12, y: 6 }, stroke: undefined, strokeThickness: 0, wordWrap: { width: W - 80 } }).setDepth(20).setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 300, delay: 900, ease: 'Back.out' });
    }
    if (d.passXP) {
      // Bzz Pass : XP gagnée et progression vers le palier suivant.
      const tier = passTier(), max = tier >= TIERS.length, into = max ? XP_PER_TIER : passState().xp - tier * XP_PER_TIER;
      const bx = px + 18, by = B - 72, g = this.add.graphics();
      g.fillStyle(0x1a1530, 0.85).fillRoundedRect(bx, by, 132, 52, 10).lineStyle(2, 0xff5d73, 1).strokeRoundedRect(bx, by, 132, 52, 10);
      g.fillStyle(0x2a2346, 1).fillRect(bx + 10, by + 36, 112, 8);
      const bar = this.add.graphics(); const k0 = Math.max(0, (into - d.passXP) / XP_PER_TIER);
      const o = { k: d.passUp ? 0 : k0 };
      this.tweens.add({ targets: o, k: into / XP_PER_TIER, duration: 700, delay: 400, onUpdate: () => bar.clear().fillStyle(0xff5d73, 1).fillRect(bx + 10, by + 36, 112 * Math.min(1, o.k), 8) });
      text(this, bx + 66, by + 16, `PASS +${d.passXP} XP`, 15, '#ff8a9a', { fontFamily: NUM });
      if (d.passUp) { const up = text(this, bx + 200, by + 26, `PALIER ${tier} !`, 16, T.gold, { fontFamily: NUM }); this.tweens.add({ targets: up, scale: 1.15, duration: 380, yoyo: true, repeat: 3 }); }
    }
    const FAIL: Record<string, [string, string]> = { protect: ['RATÉ !', 'Il ne fallait pas le toucher.'], spotted: ['REPÉRÉ !', 'On t’a vu une fois de trop.'], ...(L.fail || {}) };
    if (L.clock) { TITLE.timeout = ['Temps écoulé…', T.gold]; SUB.timeout = 'La mission n’est pas remplie à temps.'; TITLE.win = ['MISSION RÉUSSIE !', T.green]; }
    else { TITLE.timeout = ['6 h 00… raté', T.gold]; SUB.timeout = "Le réveil sonne, l'objectif n'est pas atteint."; TITLE.win = ['NUIT RÉUSSIE !', T.green]; }
    if (L.brawl) TITLE.win = ['VICTOIRE !', T.green];
    for (const k of Object.keys(FAIL)) { TITLE[k] = [FAIL[k][0], k === 'draw' ? T.gold : T.pink]; SUB[k] = FAIL[k][1]; }
    const [title, col] = L.infinite ? ['SPLAT !', T.pink] : epi ? (won ? ['IMMEUBLE CONTAMINÉ !', T.green] : d.result === 'timeout' ? ['BILAN', T.gold] : TITLE[d.result] || ['Fin', T.white]) : TITLE[d.result] || ['Fin', T.white];
    text(this, lx, Y + 176, title, 36, col, { wordWrap: { width: lw - 30 } });
    const s = Math.floor(d.t);
    const sub = L.infinite ? `Tu as tenu ${Math.floor(s / 60)} min ${s % 60} s.` : won ? L.win || '' : epi && d.result === 'timeout' ? 'Le réveil sonne. Voici les dégâts.' : SUB[d.result] || '';
    text(this, lx, Y + 210, sub, 15, T.dim, { wordWrap: { width: lw - 60 }, lineSpacing: 3 }).setOrigin(0.5, 0);

    /* 2. Résultat */
    const dz = dzFromId(d.strain);
    if (L.brawl) {
      const bs = d.bs || [0, 0], me = d.team ?? 0, u = L.brawl === 'roi' ? ' pts' : ' ml';
      text(this, rx - 110, Y + 50, 'Bleus', 20, TEAM_CSS[0]);
      text(this, rx + 110, Y + 50, 'Roses', 20, TEAM_CSS[1]);
      text(this, rx - 110, Y + 98, String(bs[0]), 44, TEAM_CSS[0]); text(this, rx, Y + 98, '–', 30, T.dim); text(this, rx + 110, Y + 98, String(bs[1]), 44, TEAM_CSS[1]);
      text(this, rx, Y + 156, `Ton équipe : les ${TEAM_NAME[me]}`, 18, TEAM_CSS[me]);
      text(this, rx, Y + 190, `Mode ${L.name} · objectif ${L.brawl === 'roi' ? ROI_GOAL + u : FESTIN_GOAL + u}`, 15, T.dim);
    } else if (epi) {
      for (let i = 0; i < 8; i++) {
        const on = i < d.infected, g = this.add.image(rx - 175 + i * 50, Y + 50, on ? 'germ_w' : 'germ_w').setScale(0);
        if (on && dz) g.setTint(dzColor(dz)); else g.setAlpha(0.18);
        this.tweens.add({ targets: g, scale: 1.05, duration: 220, delay: 200 + i * 90, ease: 'Back.out' });
      }
      text(this, rx, Y + 96, `${d.infected}/8 contaminés · ${d.mutations} mutation${d.mutations > 1 ? 's' : ''}`, 20, T.white);
      L.stars!.forEach((label, i) => {
        const y = Y + 136 + i * 30, on = d.stars[i];
        this.add.image(rx0 + 40, y, on ? 'star' : 'star_off').setScale(0.55);
        text(this, rx0 + 64, y, label, 17, on ? T.white : '#c9c3ee').setOrigin(0, 0.5);
      });
      if (dz) text(this, rx, Y + 236, 'Souche finale : ' + dzName(dz), 17, dzCss(dz));
    } else if (L.infinite) {
      text(this, rx, Y + 80, rankOf(d.score), 26, T.rose);
      if (d.record) {
        const r = text(this, rx, Y + 130, 'NOUVEAU RECORD !', 20, T.green);
        this.tweens.add({ targets: r, scale: 1.12, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else text(this, rx, Y + 130, `Record : ${save.best.toLocaleString('fr-FR')}`, 18, T.dim);
      text(this, rx, Y + 180, `${d.cracks} craquage${d.cracks > 1 ? 's' : ''} · ${d.bites} piqûre${d.bites > 1 ? 's' : ''}`, 16, T.dim);
    } else {
      d.stars.forEach((on, i) => {
        const st = this.add.image(rx - 84 + i * 84, Y + 66, on ? 'star' : 'star_off').setScale(0);
        this.tweens.add({ targets: st, scale: 1.7, duration: 280, delay: 250 + i * 200, ease: 'Back.out' });
      });
      L.stars!.forEach((label, i) => {
        const y = Y + 136 + i * 34, on = d.stars[i];
        this.add.image(rx0 + 40, y, on ? 'star' : 'star_off').setScale(0.6);
        text(this, rx0 + 66, y, label, 16, on ? T.white : '#c9c3ee').setOrigin(0, 0.5);
      });
    }
    if (d.gemsWon) {
      const gw = text(this, rx + 14 - (d.lifeLost ? 120 : 0), Y + 260, `+${bz(d.gemsWon)} Bzz`, 26, T.gold, { fontFamily: NUM }); this.add.image(gw.x - gw.width / 2 - 6 - 14, Y + 260, 'globule').setScale(1.2);
      // Compteur qui défile : le gain se « remplit » sous les yeux du joueur.
      const n = d.gemsWon, cnt = { v: 0 }; gw.setText('+0 Bzz');
      this.tweens.add({ targets: cnt, v: n, duration: Math.min(1400, 500 + n * 0.6), delay: 500, ease: 'Cubic.out', onUpdate: () => gw.setText(`+${bz(cnt.v)} Bzz`),
        onComplete: () => this.tweens.add({ targets: gw, scale: 1.18, duration: 200, yoyo: true, ease: 'Back.out' }) });
    }
    if (d.lifeLost) {
      const lt = text(this, rx + 16 + (d.gemsWon ? 70 : 0), Y + 260, d.gemsWon ? `−1 vie (reste ${lives()})` : `−1 vie · il t'en reste ${lives()}`, 20, T.pink, { fontFamily: NUM }); this.add.image(lt.x - lt.width / 2 - 8 - 16, Y + 260, 'heart');
    }

    /* 3. Score (compte à rebours animé) */
    text(this, lx, Y + 290, L.brawl ? (L.brawl === 'roi' ? 'TON TEMPS SUR LE LIT (s)' : 'TON SANG RAPPORTÉ (ml)') : 'SCORE', 15, T.dim);
    const sc = text(this, lx, Y + 332, '0', 46, T.gold);
    const counter = { v: 0 };
    this.tweens.add({ targets: counter, v: d.score, duration: 700, delay: 200, ease: 'Cubic.out', onUpdate: () => sc.setText(Math.round(counter.v).toLocaleString('fr-FR')) });
    if (epi) text(this, lx, Y + 376, d.record ? (L.daily ? 'Meilleur score du jour !' : 'Nouveau record Épidémie !') : L.daily ? `Ton meilleur aujourd'hui : ${save.daily.best.toLocaleString('fr-FR')}` : `Record : ${save.epiBest.toLocaleString('fr-FR')}`, 15, d.record ? T.green : T.dim);
    else if (!L.infinite && !L.brawl) text(this, lx, Y + 376, `${d.cracks} craquage${d.cracks > 1 ? 's' : ''} · ${d.bites} piqûre${d.bites > 1 ? 's' : ''} · ${d.livesLost} vie${d.livesLost > 1 ? 's' : ''} perdue${d.livesLost > 1 ? 's' : ''}`, 15, T.dim);

    if (d.chestLost) text(this, lx, Y + 404, 'Coffre perdu… Réussis la mission pour le garder !', 15, T.rose);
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
      button(this, rx, B - 116, 'RETOUR AU SALON', back, { w: Math.min(400, rw - 40), h: 62, size: 24, fill: 0x9be7ff, shadow: 0x4f8fb0 });
      button(this, rx, B - 44, 'Partager', share, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, back, back);
    } else if (hasNext) {
      const next = () => this.scene.start('Brief', { id: nxt!.id });
      button(this, rx, B - 116, nxt!.ch !== L.ch ? 'CHAPITRE SUIVANT' : 'NIVEAU SUIVANT', next, { w: Math.min(400, rw - 40), h: 62, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a });
      button(this, rx - 154, B - 44, 'Rejouer', replay, { w: 144, h: 48, size: 17, ...SECONDARY });
      button(this, rx, B - 44, 'Partager', share, { w: 144, h: 48, size: 17, ...SECONDARY });
      button(this, rx + 154, B - 44, L.ch ? 'Carte' : 'Menu', menu, { w: 144, h: 48, size: 17, ...SECONDARY });
      keys(this, next, menu);
    } else if (epi) {
      button(this, rx, B - 116, 'PARTAGER & CONTAMINER', share, { w: Math.min(440, rw - 40), h: 62, size: 22, fill: 0x8bc34a, shadow: 0x557a2b, icon: 'germ', iconScale: 0.7 });
      button(this, rx - 104, B - 44, 'Rejouer', replay, { w: 192, h: 48, size: 18, ...SECONDARY });
      button(this, rx + 104, B - 44, L.ch ? 'Carte' : 'Menu', menu, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, replay, menu);
    } else {
      if (won && nxt && !levelOpen(nxt, save.stars)) {
        text(this, rx, B - 168, `Suite verrouillée : ${PART_NEED} ★ requises sur cette partie (${partStars(L.ch!, partOf(L))}/${PART_NEED})`, 13, T.gold, { wordWrap: { width: rw - 30 } });
      }
      button(this, rx, B - 116, 'REJOUER', replay, { w: Math.min(400, rw - 40), h: 62, size: 24 });
      button(this, rx - 104, B - 44, 'Partager', share, { w: 192, h: 48, size: 18, ...SECONDARY });
      button(this, rx + 104, B - 44, L.ch ? 'Carte' : 'Menu', menu, { w: 192, h: 48, size: 18, ...SECONDARY });
      keys(this, replay, menu);
    }
  }

  /**
   * Ouverture du coffre, en 4 temps : il tombe et rebondit ; au toucher il se charge (tremble, s'écrase,
   * la lumière fuit) ; il explose (flash, onde, rayons, gerbe d'étoiles et de pièces) ; le butin jaillit
   * du coffre vers sa ligne, les Bzz défilent. Tout est plus long et plus fort quand le coffre est rare.
   */
  /** Goutte de Bzzlood (pixel) : rond + pointe. */
  drop(x: number, y: number, r: number) {
    const g = this.add.graphics({ x, y });
    g.fillStyle(0x7a0f1e, 1).fillCircle(0, 1, r + 1.5).fillTriangle(-r - 1, 0, r + 1, 0, 0, -r * 2.1 - 1.5);
    g.fillStyle(0xe8283c, 1).fillCircle(0, 1, r).fillTriangle(-r, 0, r, 0, 0, -r * 2.1);
    g.fillStyle(0xff9aa5, 1).fillCircle(-r * 0.35, -r * 0.1, r * 0.28);
    return g;
  }

  private reveal(tier: Tier, loot: Loot[]) {
    const v = view(this), c = this.add.container(0, 0).setDepth(40);
    const info = TIERS_INFO[tier], rank = TIER_ORDER.indexOf(tier), col = info.glow;
    const CX = W / 2, CY = v.y0 + v.VH * 0.56, skin = equipped('chest');
    const bg = this.add.graphics().fillStyle(0x05040c, 1).fillRect(v.x0, v.y0, v.VW, v.VH); c.add(bg);
    c.add(this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive());
    const fx = this.add.graphics(); c.add(fx);          // rayons, halo, onde (derrière le coffre)
    const g = this.add.graphics(); c.add(g);            // coffre
    const px = this.add.graphics(); c.add(px);          // particules (devant)
    const title = text(this, CX, v.y0 + 44, info.name.toUpperCase(), 36, info.css).setAlpha(0), rar = text(this, CX, v.y0 + 80, info.rar.toUpperCase(), 17, info.css).setAlpha(0);
    const hint = text(this, CX, v.y1 - 40, '', 24, T.gold, { fontFamily: NUM }).setAlpha(0); c.add([title, rar, hint]);
    const st = { y: v.y0 - 140, s: 5.2, sx: 1, sy: 1, open: 0, shake: 0, charge: 0, rays: 0, ring: -1, t: 0, phase: 'drop' as 'drop' | 'idle' | 'charge' | 'open' };
    type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; col: number; kind: 0 | 1 };
    const parts: P[] = [];
    const spark = (n: number, sp: [number, number], up = 0, coins = 0) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = sp[0] + Math.random() * (sp[1] - sp[0]), coin = Math.random() < coins;
        parts.push({ x: CX, y: st.y - 20, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, life: 0, max: 0.7 + Math.random() * 0.8, size: 2 + Math.floor(Math.random() * 3),
          col: coin ? 0xffd166 : [col, 0xffffff, col, 0xfff3b0][i % 4], kind: coin ? 1 : 0 });
      }
    };
    const star = (G: Phaser.GameObjects.Graphics, x: number, y: number, s: number, cl: number, a: number) => {
      const p = 3, k = Math.max(1, Math.round(s)); x = Math.round(x / p) * p; y = Math.round(y / p) * p;
      G.fillStyle(cl, a).fillRect(x - k * p, y, (2 * k + 1) * p, p).fillRect(x, y - k * p, p, (2 * k + 1) * p);
      if (k > 1) G.fillRect(x - p, y - p, 3 * p, 3 * p);
    };
    const ev = this.time.addEvent({ delay: 16, loop: true, callback: () => {
      const dt = 0.016; st.t += dt;
      // fond : lueur de rareté et rayons qui tournent (plus nombreux et plus forts quand c'est rare)
      fx.clear();
      const pu = 0.5 + 0.5 * Math.sin(st.t * 3), glowA = (st.phase === 'open' ? 0.22 : 0.08 + st.charge * 0.18) * (0.6 + rank * 0.2);
      for (let r = 230; r > 40; r -= 30) fx.fillStyle(col, glowA * (1 - r / 260) * (0.8 + 0.2 * pu)).fillCircle(CX, st.y - 10, r);
      const nr = 8 + rank * 4, rl = 260 + rank * 60;
      if (st.rays > 0) for (let i = 0; i < nr; i++) {
        const a = st.t * (0.35 + rank * 0.08) + (i / nr) * Math.PI * 2, w = 0.07 + (i % 2) * 0.04;
        fx.fillStyle(i % 2 ? 0xffffff : col, 0.13 * st.rays).fillTriangle(CX, st.y - 20, CX + Math.cos(a - w) * rl, st.y - 20 + Math.sin(a - w) * rl, CX + Math.cos(a + w) * rl, st.y - 20 + Math.sin(a + w) * rl);
      }
      if (st.ring >= 0) { st.ring += dt * 2.2; const R = 40 + st.ring * 340, A = Math.max(0, 1 - st.ring); fx.lineStyle(10 * A + 2, col, A).strokeCircle(CX, st.y - 20, R); fx.lineStyle(4 * A + 1, 0xffffff, A * 0.8).strokeCircle(CX, st.y - 20, R * 0.85); if (A <= 0) st.ring = -1; }
      // coffre (écrasement + tremblement)
      const dx = st.shake ? (Math.random() * 2 - 1) * st.shake : 0, dy = st.shake ? (Math.random() * 2 - 1) * st.shake * 0.5 : 0;
      const bob = st.phase === 'idle' ? Math.sin(st.t * 2.4) * 4 : 0;
      g.clear().setPosition(CX + dx, st.y + dy + bob).setScale(st.sx, st.sy);
      drawChest(g, 0, 0, st.s, skin, tier, st.open, st.t);
      // fuite de lumière par les jointures pendant la charge
      if (st.charge > 0 && st.open <= 0) {
        const L = st.charge;
        g.fillStyle(0xffffff, 0.5 * L).fillRect(-21 * st.s, -7 * st.s, 42 * st.s, 3 * st.s);
        for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.35; g.lineStyle(4 * st.s * L, col, 0.35 * L).lineBetween(0, -6 * st.s, Math.cos(a) * 60 * L * st.s, -6 * st.s + Math.sin(a) * 60 * L * st.s); }
      }
      // particules (étoiles et pièces), gravité
      px.clear();
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
        p.vy += 520 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
        const a = Math.min(1, (p.max - p.life) * 3);
        if (p.kind) { px.fillStyle(0x7a4a00, a).fillCircle(p.x, p.y, p.size * 2 + 1); px.fillStyle(0xffd166, a).fillCircle(p.x, p.y, p.size * 2); px.fillStyle(0xfff3b0, a).fillRect(p.x - 1, p.y - p.size, 2, p.size); }
        else star(px, p.x, p.y, p.size * (1 - p.life / p.max) + 0.6, p.col, a);
      }
      // en attente : quelques étincelles qui montent
      if ((st.phase === 'idle' || st.phase === 'charge') && Math.random() < 0.08 + rank * 0.05 + st.charge * 0.3)
        parts.push({ x: CX + (Math.random() - 0.5) * 120, y: st.y - 10, vx: 0, vy: -120 - Math.random() * 80, life: 0, max: 0.8, size: 1 + (Math.random() < 0.3 ? 1 : 0), col: Math.random() < 0.5 ? col : 0xffffff, kind: 0 });
    } });

    // 1 · le coffre tombe du ciel au centre et rebondit
    this.tweens.add({ targets: st, y: CY, duration: 520, ease: 'Quad.in', onComplete: () => {
      sfx.play('land'); this.cameras.main.shake(160, 0.008);
      spark(12, [60, 180], 40); st.sx = 1.3; st.sy = 0.7;
      this.tweens.add({ targets: st, sx: 1, sy: 1, duration: 420, ease: 'Elastic.out' });
      this.tweens.add({ targets: [title, rar], alpha: 1, duration: 300 });
      this.tweens.add({ targets: title, scale: { from: 1.4, to: 1 }, duration: 380, ease: 'Back.out' });
      hint.setText('TAPE LE COFFRE !');
      this.tweens.add({ targets: hint, alpha: 1, duration: 300, delay: 200, onComplete: () => this.tweens.add({ targets: hint, scale: 1.12, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) });
      st.phase = 'idle'; drawDots();
    } });

    // 2 · trois taps : chaque coup écrase le coffre, le fait trembler et laisse fuir plus de lumière
    const NT = 3; let taps = 0;
    const dots = this.add.graphics(); c.add(dots);
    function drawDots() {
      dots.clear();
      for (let i = 0; i < NT; i++) { const x = CX + (i - 1) * 36, y = CY + 112; dots.fillStyle(0x000000, 0.5).fillCircle(x, y + 2, 11); dots.fillStyle(i < taps ? col : 0x2a2450, 1).fillCircle(x, y, 10); if (i < taps) dots.fillStyle(0xffffff, 0.8).fillCircle(x - 3, y - 3, 3); }
    }
    const tap = () => {
      if (st.phase !== 'idle') return;
      taps++; drawDots();
      if (taps >= NT) { st.phase = 'charge'; hint.setVisible(false); this.tweens.killTweensOf(hint); charge(); return; }
      sfx.play('hit'); sfx.play('rumble');
      const k = taps / NT;
      this.cameras.main.shake(120 + taps * 60, 0.006 + taps * 0.004);
      this.tweens.killTweensOf(st);
      st.sx = 1.28; st.sy = 0.74; st.shake = 4 + taps * 4;
      this.tweens.add({ targets: st, sx: 1, sy: 1, duration: 380, ease: 'Elastic.out' });
      this.tweens.add({ targets: st, charge: k * 0.75, duration: 200 });
      this.tweens.add({ targets: st, shake: 1.5 * taps, duration: 300 });
      spark(10 + taps * 8, [120, 300 + taps * 60], 120, 0.2);
      hint.setText(taps === NT - 1 ? 'ENCORE UN !' : 'ENCORE !');
      this.tweens.add({ targets: hint, scale: { from: 1.5, to: 1 }, duration: 260, ease: 'Back.out' });
    };
    const charge = () => {
      sfx.play('click');
      const ms = [450, 550, 700, 950][rank], ticks = 4 + rank * 2;
      for (let i = 0; i < ticks; i++) this.time.delayedCall((ms * i) / ticks, () => sfx.play('rumble'));
      this.tweens.add({ targets: st, charge: 1, shake: 10 + rank * 3, sx: 1.15, sy: 0.84, duration: ms, ease: 'Quad.in', onComplete: burst });
    };

    // 3 · explosion
    const burst = () => {
      dots.destroy();
      st.phase = 'open'; st.charge = 0; st.shake = 0; st.sx = 0.8; st.sy = 1.35; st.ring = 0; sfx.play('pop');
      this.cameras.main.shake(300 + rank * 80, 0.016 + rank * 0.004);
      this.tweens.add({ targets: st, sx: 1, sy: 1, duration: 600, ease: 'Elastic.out' });
      this.tweens.add({ targets: st, open: 1, duration: 260, ease: 'Back.out' });
      this.tweens.add({ targets: st, rays: 1, duration: 300 });
      const fl = this.add.graphics().fillStyle(0xffffff, 1).fillRect(v.x0, v.y0, v.VW, v.VH); c.add(fl);
      const fl2 = this.add.graphics().fillStyle(col, 0.6).fillRect(v.x0, v.y0, v.VW, v.VH); c.add(fl2);
      this.tweens.add({ targets: fl, alpha: 0, duration: 260, onComplete: () => fl.destroy() });
      this.tweens.add({ targets: fl2, alpha: 0, duration: 700, onComplete: () => fl2.destroy() });
      spark([40, 55, 80, 120][rank], [200, 560 + rank * 60], 240, 0.4);
      if (rank >= 2) this.time.delayedCall(220, () => spark(25 + rank * 10, [120, 380], 300, 0.5));
      if (tier === 'or') this.time.delayedCall(300, () => sfx.play('fanfare'));
      // le coffre descend et rapetisse pour laisser la scène au butin
      this.time.delayedCall(500, () => {
        this.tweens.add({ targets: [title, rar], alpha: 0, duration: 250 });
        this.tweens.add({ targets: st, y: v.y1 - 70, s: 2, rays: 0.55, duration: 450, ease: 'Quad.inOut', onComplete: () => next() });
      });
    };

    // 4 · le butin, un par un, en grand au centre (tap pour le suivant)
    const icon = (l: Loot, k: number) => {
      const ic = this.add.container(0, 0);
      if (l.k === 'gems') ic.add(this.add.image(0, 0, 'globule').setScale(1.2 * k));
      else if (l.k === 'boost') ic.add(this.add.image(0, 0, 'b_' + l.id).setScale(0.6 * k));
      else if (l.k === 'life') ic.add(this.add.image(0, 0, 'heart').setScale(0.9 * k));
      else if (l.k === 'xp') ic.add([this.add.graphics().fillStyle(0xff5d73, 1).fillRoundedRect(-20 * k, -14 * k, 40 * k, 28 * k, 8 * k), text(this, 0, 0, 'XP', 15 * k, '#1a1530', { stroke: undefined, strokeThickness: 0 })]);
      else if (l.k === 'frags') ic.add([this.add.image(0, 0, mosKey('a', 2, l.id)).setScale(0.9 * k), this.drop(15 * k, 11 * k, 7 * k)]);
      else for (const o of preview(this, l.item, 0, 0, 0.45 * k)) ic.add(o);
      return ic;
    };
    const KIND = (l: Loot) => l.k === 'gems' ? 'Bzz' : l.k === 'boost' ? lootLabel(l).replace(/^\+\d+ /, '') : l.k === 'life' ? 'Vie' : l.k === 'xp' ? 'Bzz Pass' : l.k === 'frags' ? `Bzzlood · ${champName(l.id)}` : 'NOUVEAU COSMÉTIQUE !';
    const LCOL = (l: Loot) => l.k === 'item' ? '#9dffbf' : l.k === 'gems' ? T.gold : l.k === 'frags' ? '#d6c8ff' : l.k === 'xp' ? '#ff8a9a' : T.white;
    const short = (l: Loot) => l.k === 'gems' ? bz(l.n) : l.k === 'item' ? l.item.name : l.k === 'frags' ? `+${l.n} Bzzlood` : l.k === 'xp' ? `+${l.n} XP` : l.k === 'life' ? `+${l.n} vie` : `+${l.n}`;
    const tray: Phaser.GameObjects.Container[] = [], MY = v.y0 + v.VH * 0.4;
    const layoutTray = (y: number, sc: number, dur = 300) => {
      const gap = 130 * sc; tray.forEach((t, i) => this.tweens.add({ targets: t, x: CX + (i - (tray.length - 1) / 2) * gap, y, scale: sc, duration: dur, ease: 'Back.out' }));
    };
    let idx = 0, cur: Phaser.GameObjects.Container | null = null, ready = false;
    const counter = text(this, CX, v.y0 + 30, '', 16, T.dim).setAlpha(0); c.add(counter);
    const more = text(this, CX, MY + 172, 'Touche pour continuer', 15, T.dim).setAlpha(0); c.add(more);
    const next = () => {
      ready = false; more.setAlpha(0); this.tweens.killTweensOf(more);
      // la carte affichée part se ranger dans la rangée du haut
      if (cur) {
        const l = loot[idx - 1], t = this.add.container(cur.x, cur.y); c.add(t);
        t.add(icon(l, 1)); t.add(text(this, 0, 42, short(l), 16, LCOL(l), { fontFamily: '"Lilita One", sans-serif' }));
        tray.push(t); cur.destroy(); cur = null; layoutTray(v.y0 + 70, 0.8, 260);
      }
      if (idx >= loot.length) return finish();
      const l = loot[idx++];
      counter.setText(`${idx} / ${loot.length}`).setAlpha(1);
      const card = this.add.container(CX, MY); c.add(card); cur = card;
      const special = l.k === 'item' || (l.k === 'frags' && rank >= 2);
      const hal = this.add.graphics(); card.add(hal);
      for (let r = 150; r > 30; r -= 24) hal.fillStyle(special ? 0x9dffbf : col, 0.07).fillCircle(0, 0, r);
      this.tweens.add({ targets: hal, angle: 360, duration: 8000, repeat: -1 });
      const ic = icon(l, 2.6); card.add(ic);
      const big = text(this, 0, 96, l.k === 'gems' ? '+0' : short(l), 40, LCOL(l), { fontFamily: '"Lilita One", sans-serif' }); card.add(big);
      const sub = text(this, 0, 134, KIND(l), 20, special ? '#9dffbf' : T.dim); card.add(sub);
      // jaillit du coffre en arc, grossit, puis « pop »
      const from = { x: CX, y: st.y - 30 }, arc = { k: 0 };
      card.setPosition(from.x, from.y).setScale(0.2); big.setAlpha(0); sub.setAlpha(0); sfx.play('throw');
      st.sx = 1.2; st.sy = 0.8; this.tweens.add({ targets: st, sx: 1, sy: 1, duration: 300, ease: 'Back.out' });
      this.tweens.add({ targets: arc, k: 1, duration: 380, ease: 'Quad.out', onUpdate: () => {
        const k = arc.k; card.setPosition(from.x, from.y + (MY - from.y) * k - Math.sin(k * Math.PI) * 60); card.setScale(0.2 + 0.95 * k);
      }, onComplete: () => {
        sfx.play(special ? 'fanfare' : 'coin'); this.cameras.main.shake(120, special ? 0.01 : 0.004);
        this.tweens.add({ targets: card, scale: 1, duration: 300, ease: 'Back.out' });
        this.tweens.add({ targets: [big, sub], alpha: 1, duration: 150 });
        this.tweens.add({ targets: big, scale: { from: 1.6, to: 1 }, duration: 320, ease: 'Back.out' });
        st.ring = 0;
        for (let k = 0; k < (special ? 36 : 18); k++) { const a = (k / (special ? 36 : 18)) * Math.PI * 2, sp = 200 + Math.random() * 200; parts.push({ x: CX, y: MY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0, max: 0.7, size: 2, col: special ? 0x9dffbf : [col, 0xffffff, 0xffd166][k % 3], kind: l.k === 'gems' && k % 3 === 0 ? 1 : 0 }); }
        if (l.k === 'gems') { const n = { v: 0 }; this.tweens.add({ targets: n, v: l.n, duration: 700, ease: 'Quad.out', onUpdate: () => { big.setText('+' + bz(Math.round(n.v))); if (Math.random() < 0.4) sfx.play('tick'); } }); }
        this.time.delayedCall(300, () => { ready = true; this.tweens.add({ targets: more, alpha: { from: 0, to: 1 }, duration: 300 }); this.tweens.add({ targets: more, alpha: 0.35, duration: 650, yoyo: true, repeat: -1, delay: 300 }); });
      } });
    };

    // 5 · récapitulatif : tout le butin au centre, en grand
    const finish = () => {
      counter.setText('TU AS GAGNÉ').setColor(T.gold).setFontSize(22).setY(v.y0 + 70);
      this.tweens.add({ targets: st, y: v.y1 + 140, duration: 400, ease: 'Quad.in' });
      const sc = Math.min(1.35, (v.VW - 80) / (130 * Math.max(1, tray.length)));
      layoutTray(v.y0 + v.VH * 0.44, sc, 420);
      sfx.play('power');
      this.time.delayedCall(450, () => {
        const b = button(this, CX, v.y1 - 60, 'Super !', () => { ev.remove(); c.destroy(); }, { w: 260, h: 60, size: 24 });
        c.add(b); this.tweens.add({ targets: b, scale: { from: 0, to: 1 }, duration: 300, ease: 'Back.out' });
      });
    };

    // N'importe où sur l'écran : taper le coffre, puis passer au butin suivant.
    const z = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive({ useHandCursor: true }); c.add(z);
    z.on('pointerdown', () => { if (st.phase === 'idle') tap(); else if (st.phase === 'open' && ready) { sfx.play('click'); next(); } });
  }
}
