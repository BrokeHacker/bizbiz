import { TEAM_CSS, TEAM_NAME, FESTIN_GOAL, ROI_GOAL } from '../data/brawl';
import Phaser from 'phaser';
import { ribbon, PAL, hd, card3, gbtn, gbtnNext, gbar, fit, backdrop, softTex } from '../ui3';

const DW = 844, DH = 390;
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
import { chestSfx } from '../chestSfx';
import { view } from '../view';
import { passTier, passState, XP_PER_TIER, TIERS } from '../cosmetics';
import { bz, text, pxText, panel, button, pxRect, starfield, fadeIn, keys, SECONDARY } from '../ui';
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
  root?: Phaser.GameObjects.Container;
  constructor() { super('End'); }

  create(d: EndData) {
    const L = resolveLevel(d), idx = LEVELS.indexOf(L), epi = !!L.epidemic;
    const nxt = L.ch ? nextLevel(L) : undefined;
    const won = d.result === 'win', hasNext = won && !!nxt && levelOpen(nxt, save.stars);
    responsiveMenu(this, d); fadeIn(this);
    this.time.delayedCall(won ? 700 : 300, () => music.play(d.net ? (L.brawl ? 'brawl' : 'coop') : 'campagne'));
    const v = view(this);
    softTex(this);
    backdrop(this, v, won ? 0x4b3fc9 : d.result === 'draw' || d.result === 'timeout' ? 0x6a3fa8 : 0x7a2f6a);
    // Repère de maquette 844 × 390, centré et mis à l'échelle (comme Champions)
    const k = Math.min(v.VW / DW, v.VH / DH), ox = v.x0 + (v.VW - DW * k) / 2, oy = v.y0 + (v.VH - DH * k) / 2;
    const first = this.children.list.length;
    const ADD = Phaser.BlendModes.ADD;

    /* Titre */
    const FAIL: Record<string, [string, string]> = { protect: ['RATÉ !', 'Il ne fallait pas le toucher.'], spotted: ['REPÉRÉ !', 'On t’a vu une fois de trop.'], ...(L.fail || {}) };
    if (L.clock) { TITLE.timeout = ['TEMPS ÉCOULÉ…', T.gold]; SUB.timeout = 'La mission n’est pas remplie à temps.'; TITLE.win = ['MISSION RÉUSSIE !', T.green]; }
    else { TITLE.timeout = ['6 H 00… RATÉ', T.gold]; SUB.timeout = "Le réveil sonne, l'objectif n'est pas atteint."; TITLE.win = ['NUIT RÉUSSIE !', T.green]; }
    if (L.brawl) TITLE.win = ['VICTOIRE !', T.green];
    for (const key of Object.keys(FAIL)) { TITLE[key] = [FAIL[key][0], key === 'draw' ? T.gold : T.pink]; SUB[key] = FAIL[key][1]; }
    const [title, col] = L.infinite ? ['SPLAT !', T.pink] : epi ? (won ? ['IMMEUBLE CONTAMINÉ !', T.green] : d.result === 'timeout' ? ['BILAN', T.gold] : TITLE[d.result] || ['FIN', T.white]) : TITLE[d.result] || ['FIN', T.white];
    const s = Math.floor(d.t);
    const sub = L.infinite ? `Tu as tenu ${Math.floor(s / 60)} min ${s % 60} s.` : won ? L.win || '' : epi && d.result === 'timeout' ? 'Le réveil sonne. Voici les dégâts.' : SUB[d.result] || '';
    const pal = won ? PAL.green : d.result === 'draw' || d.result === 'timeout' ? PAL.yellow : PAL.red;
    const accent = won ? 0x7dffa8 : d.result === 'draw' || d.result === 'timeout' ? 0xffd166 : 0xff5d73;
    ribbon(this, DW / 2, 30, 440, 40, pal, L.ch ? `Niveau ${L.num} · ${L.name.replace(/^BOSS( FINAL)? · /, '')}` : L.name, 20);

    /* ---------- Colonne gauche : héros, verdict, score ---------- */
    const LX = 206, HY = 128;
    const glow = this.add.image(LX, HY, 'ch_glow').setTint(accent).setDisplaySize(380, 300).setAlpha(0.5).setBlendMode(ADD);
    this.tweens.add({ targets: glow, alpha: 0.3, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (won) {
      const rays = this.add.image(LX, HY, 'ch_rays').setTint(accent).setDisplaySize(420, 420).setAlpha(0.35).setBlendMode(ADD);
      this.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });
    }
    // Socle : ellipse d'ombre sous le héros
    this.add.graphics().fillStyle(0x000000, 0.3).fillEllipse(LX, HY + 52, 150, 22);
    const icon = won ? L.icon : d.result === 'baby' ? 'baby' : d.result === 'protect' ? 'shield' : d.result === 'spotted' ? 'flashlight' : d.result === 'draw' ? 'crown' : 'splat';
    if (!won) {
      const ic = this.add.image(LX, HY, icon).setScale(0.4);
      this.tweens.add({ targets: ic, scale: 2.4, duration: 360, ease: 'Back.out' });
      this.tweens.add({ targets: ic, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 360 });
    }
    const tt = hd(this, LX, 210, title, 34, col);
    if (tt.width > 380) tt.setScale(380 / tt.width);
    const ts = tt.scale; tt.setScale(ts * 2.2).setAlpha(0);
    this.tweens.add({ targets: tt, scale: ts, alpha: 1, duration: 300, delay: 150, ease: 'Back.out', onComplete: () => { if (won) this.cameras.main.shake(140, 0.006); } });
    text(this, LX, 238, sub, 13, '#d9d3ff', { wordWrap: { width: 360 }, lineSpacing: 2 }).setOrigin(0.5, 0);

    // Carte score
    const SX = 40, SY = 274, SW = 332, SH = 86, sg = this.add.graphics();
    card3(sg, SX, SY, SW, SH, PAL.yellow, { face: 0x2c2470 });
    text(this, SX + 22, SY + 22, L.brawl ? (L.brawl === 'roi' ? 'TEMPS SUR LE LIT' : 'SANG RAPPORTÉ') : 'SCORE', 12, '#ffe27a').setOrigin(0, 0.5);
    const sc = hd(this, SX + 22, SY + 50, '0', 36, '#ffd166').setOrigin(0, 0.5);
    const counter = { v: 0 };
    this.tweens.add({ targets: counter, v: d.score, duration: 900, delay: 300, ease: 'Cubic.out', onUpdate: () => sc.setText(Math.round(counter.v).toLocaleString('fr-FR')),
      onComplete: () => this.tweens.add({ targets: sc, scale: 1.15, duration: 160, yoyo: true, ease: 'Back.out' }) });
    // Petites stats en pastilles, à droite du score
    const stats: [string, string][] = epi ? [[d.record ? 'RECORD !' : `Record ${(L.daily ? save.daily.best : save.epiBest).toLocaleString('fr-FR')}`, d.record ? '#7dffa8' : '#c9c3ee']]
      : L.infinite || L.brawl ? [[d.record ? 'NOUVEAU RECORD !' : `Record ${save.best.toLocaleString('fr-FR')}`, d.record ? '#7dffa8' : '#c9c3ee']]
      : [[`${d.bites} piqûre${d.bites > 1 ? 's' : ''}`, '#ffffff'], [`${d.cracks} craquage${d.cracks > 1 ? 's' : ''}`, '#ffffff'], [`${d.livesLost} vie${d.livesLost > 1 ? 's' : ''} perdue${d.livesLost > 1 ? 's' : ''}`, d.livesLost ? '#ff8a9a' : '#9dffbf']];
    if (L.brawl) stats.length = 0;
    stats.forEach(([str, c], i) => {
      const y = SY + 22 + i * 21 + (stats.length === 1 ? 20 : 0), x1 = SX + SW - 18;
      const t = text(this, x1 - 8, y, str, 12, c).setOrigin(1, 0.5);
      sg.fillStyle(0x1a1550, 1).fillRoundedRect(x1 - t.width - 18, y - 9, t.width + 20, 18, 9);
    });
    if (d.chestLost) text(this, LX, SY + SH + 18, 'Coffre perdu… son contenu restera un mystère !', 12, T.rose);

    /* ---------- Colonne droite : résultat, récompenses, actions ---------- */
    const RX = 432, RW = 394, RC = RX + RW / 2, rg = this.add.graphics();
    const dz = dzFromId(d.strain);
    const CY0 = 68, CH = 130;
    card3(rg, RX, CY0, RW, CH, won ? PAL.purple : PAL.grey, { face: 0x2c2470 });
    if (L.brawl) {
      const bs = d.bs || [0, 0], me = d.team ?? 0, u = L.brawl === 'roi' ? ' pts' : ' ml';
      hd(this, RC - 100, CY0 + 30, 'Bleus', 18, TEAM_CSS[0]); hd(this, RC + 100, CY0 + 30, 'Roses', 18, TEAM_CSS[1]);
      hd(this, RC - 100, CY0 + 68, String(bs[0]), 40, TEAM_CSS[0]); hd(this, RC, CY0 + 68, '–', 28, '#c9c3ee'); hd(this, RC + 100, CY0 + 68, String(bs[1]), 40, TEAM_CSS[1]);
      text(this, RC, CY0 + 104, `Ton équipe : les ${TEAM_NAME[me]} · objectif ${L.brawl === 'roi' ? ROI_GOAL + u : FESTIN_GOAL + u}`, 13, TEAM_CSS[me]);
    } else if (epi) {
      for (let i = 0; i < 8; i++) {
        const on = i < d.infected, g = this.add.image(RC - 154 + i * 44, CY0 + 30, 'germ_w').setScale(0);
        if (on && dz) g.setTint(dzColor(dz)); else g.setAlpha(0.18);
        this.tweens.add({ targets: g, scale: 0.85, duration: 220, delay: 200 + i * 90, ease: 'Back.out' });
      }
      hd(this, RC, CY0 + 60, `${d.infected}/8 contaminés · ${d.mutations} mutation${d.mutations > 1 ? 's' : ''}`, 17, '#ffffff');
      L.stars!.forEach((label, i) => {
        const y = CY0 + 84 + i * 17, on = d.stars[i];
        this.add.image(RX + 30, y, on ? 'star' : 'star_off').setScale(0.36);
        text(this, RX + 46, y, label, 12, on ? T.white : '#9a94c8').setOrigin(0, 0.5);
      });
      if (dz) text(this, RX + RW - 20, CY0 + 84, dzName(dz), 12, dzCss(dz)).setOrigin(1, 0.5);
    } else if (L.infinite) {
      text(this, RC, CY0 + 26, 'TON RANG', 12, '#c9c3ee');
      hd(this, RC, CY0 + 62, rankOf(d.score), 30, T.rose);
      text(this, RC, CY0 + 104, `${d.cracks} craquage${d.cracks > 1 ? 's' : ''} · ${d.bites} piqûre${d.bites > 1 ? 's' : ''}`, 13, '#c9c3ee');
    } else {
      // Trois grandes étoiles qui claquent une par une, puis la liste des défis
      const got = d.stars.filter(Boolean).length;
      d.stars.forEach((on, i) => {
        const x = RC - 74 + i * 74, y = CY0 + 34 - (i === 1 ? 6 : 0);
        this.add.image(x, y, 'star_off').setScale(1.25).setAlpha(0.55);
        if (!on) return;
        const st = this.add.image(x, y, 'star').setScale(0);
        const del = 450 + i * 260;
        this.tweens.add({ targets: st, scale: 1.4, duration: 300, delay: del, ease: 'Back.out', onStart: () => {
          chestSfx.pop(i, false);
          const b = this.add.graphics(); this.root?.add(b);
          const o = { t: 0 };
          this.tweens.add({ targets: o, t: 1, duration: 420, onUpdate: () => {
            b.clear(); const R = 14 + o.t * 40, a = 1 - o.t;
            b.lineStyle(4 * a + 1, 0xffe27a, a).strokeCircle(x, y, R);
            for (let j = 0; j < 8; j++) { const an = j * Math.PI / 4; b.fillStyle(0xfff3b0, a).fillRect(x + Math.cos(an) * R * 1.2 - 2, y + Math.sin(an) * R * 1.2 - 2, 4, 4); }
          }, onComplete: () => b.destroy() });
        } });
      });
      if (got === 3) {
        const pf = hd(this, RC + 150, CY0 + 22, 'PARFAIT !', 13, '#ffe27a').setAngle(12).setScale(0);
        this.tweens.add({ targets: pf, scale: 1, duration: 260, delay: 450 + 3 * 260, ease: 'Back.out', onComplete: () => this.tweens.add({ targets: pf, scale: 1.12, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) });
      }
      L.stars!.forEach((label, i) => {
        const y = CY0 + 74 + i * 20, on = d.stars[i];
        rg.fillStyle(on ? 0x3d3399 : 0x221c5c, 1).fillRoundedRect(RX + 16, y - 9, RW - 32, 18, 9);
        this.add.image(RX + 30, y, on ? 'star' : 'star_off').setScale(0.34);
        text(this, RX + 44, y, label, 12, on ? T.white : '#9a94c8').setOrigin(0, 0.5);
        if (on) hd(this, RX + RW - 30, y, '✓', 12, '#7dffa8');
      });
    }

    // Récompenses : tuiles en relief (Bzz, Pass, vie…)
    type Tile = { w: number; draw: (x: number, y: number, w: number) => void };
    const tiles: Tile[] = [], TY = CY0 + CH + 22, TH = 44;
    if (d.gemsWon) tiles.push({ w: 128, draw: (x, y) => {
      fit(this.add.image(x + 24, y + TH / 2, 'globule'), 26);
      const gw = hd(this, x + 44, y + TH / 2, '+0', 20, '#ffd166').setOrigin(0, 0.5);
      const n = d.gemsWon!, cnt = { v: 0 };
      this.tweens.add({ targets: cnt, v: n, duration: Math.min(1400, 500 + n * 0.6), delay: 900, ease: 'Cubic.out', onUpdate: () => gw.setText(`+${bz(cnt.v)}`),
        onComplete: () => { sfx.play('coin'); this.tweens.add({ targets: gw, scale: 1.2, duration: 180, yoyo: true, ease: 'Back.out' }); } });
    } });
    if (d.passXP) tiles.push({ w: 150, draw: (x, y, w) => {
      const tier = passTier(), max = tier >= TIERS.length, into = max ? XP_PER_TIER : passState().xp - tier * XP_PER_TIER;
      hd(this, x + 14, y + 13, `PASS +${d.passXP} XP`, 12, '#ff9fab').setOrigin(0, 0.5);
      const bar = this.add.graphics(), k0 = Math.max(0, (into - d.passXP!) / XP_PER_TIER), o = { k: d.passUp ? 0 : k0 };
      const draw = () => { bar.clear(); gbar(bar, x + 14, y + 26, w - 28, 9, Math.min(1, o.k), 0xff5d73); };
      draw(); this.tweens.add({ targets: o, k: into / XP_PER_TIER, duration: 800, delay: 1000, onUpdate: draw });
      if (d.passUp) { const up = hd(this, x + w - 8, y - 4, `PALIER ${tier} !`, 12, '#ffe27a').setAngle(8); this.tweens.add({ targets: up, scale: 1.15, duration: 380, yoyo: true, repeat: -1 }); }
    } });
    if (d.lifeLost) tiles.push({ w: 112, draw: (x, y) => {
      this.add.image(x + 24, y + TH / 2, 'heart').setScale(0.9);
      hd(this, x + 44, y + 13, '−1 vie', 14, '#ff8a9a').setOrigin(0, 0.5);
      text(this, x + 44, y + 31, `reste ${lives()}`, 11, '#d9d3ff').setOrigin(0, 0.5);
    } });
    if (tiles.length) {
      const gap = 10, tot = tiles.reduce((a, t) => a + t.w, 0) + gap * (tiles.length - 1);
      let x = RC - tot / 2;
      for (const t of tiles) { card3(rg, x, TY, t.w, TH, PAL.grey, { face: 0x221c5c, r: 12 }); t.draw(x, TY, t.w); x += t.w + gap; }
    } else if (!L.infinite && !L.brawl && !epi) text(this, RC, TY + TH / 2, won ? 'Pas de récompense cette fois.' : 'Retente ta chance !', 13, '#9a94c8');

    /* Partage : résultat + lien qui transmet la souche */
    const share = () => {
      const me = ensurePseudo();
      const st = { d: dz ? dz.id : 'hoquet', g: (d.gen || 0) + 1, n: [...(d.chain || []), me].slice(-4), s: d.score };
      const pts = d.score.toLocaleString('fr-FR') + ' pts';
      const head = L.brawl ? `Patrick\'s Gang 🦟 Bzzrawl! · ${L.name}` : L.daily ? `Patrick\'s Gang 🦟 Souche du jour #${L.daily}` : epi ? 'Patrick\'s Gang 🦟 Épidémie' : L.infinite ? 'Patrick\'s Gang 🦟 Mode Infini' : L.ch ? `Patrick\'s Gang 🦟 Chapitre ${L.ch} · niveau ${L.num}` : `Patrick\'s Gang 🦟 Nuit ${idx + 1} · ${L.name}`;
      const body = L.brawl ? `${d.result === 'win' ? '🏆 Victoire' : d.result === 'draw' ? '🤝 Égalité' : '💀 Défaite'} · ${(d.bs || [0, 0]).join(' – ')}` : epi ? `${'🤧'.repeat(d.infected)}${'😴'.repeat(8 - d.infected)} ${d.infected}/8\n🧬 ${d.mutations} mutation${d.mutations > 1 ? 's' : ''} · ${pts}`
        : L.infinite ? `${rankOf(d.score)} · ${pts}` : L.ch ? `${L.name}\n${d.stars.map(x => x ? '⭐' : '☆').join('')} · ${pts}` : `${d.stars.map(x => x ? '⭐' : '☆').join('')} · ${pts}`;
      const chain = st.n.length > 1 ? `\nChaîne : ${st.n.join(' → ')} → toi` : '';
      shareText(this, `${head}\n${body}\nJe t'ai refilé : ${dz ? dzName(dz) : 'un hoquet'} 🦠${chain}\nRiposte 👉 ${strainLink(st)}`);
    };

    /* Boutons : une grande action, puis trois secondaires de même taille */
    const replay = () => L.ch ? this.scene.start('Brief', { id: L.id }) : this.scene.start('Game', { ...d, boost: undefined, seed: L.daily ? d.seed : epi ? Math.floor(Math.random() * 1e9) : undefined });
    const menu = () => L.ch ? this.scene.start('Map', { ch: L.ch }) : this.scene.start('Menu');
    const BY = 300, BY2 = 352;
    let main: ReturnType<typeof gbtn>;
    const row = (list: [string, () => void][]) => {
      const gap = 10, w = (RW - gap * (list.length - 1)) / list.length;
      list.forEach(([l, f], i) => gbtn(this, RX + w / 2 + i * (w + gap), BY2, w, 36, l, PAL.blue, f, 16));
    };
    if (d.net) {
      const back = () => this.scene.start('Online');
      main = gbtn(this, RC, BY, RW, 50, 'RETOUR AU SALON', PAL.blue, back, 22);
      row([['Partager', share]]); keys(this, back, back);
    } else if (hasNext) {
      const next = () => this.scene.start('Brief', { id: nxt!.id });
      main = gbtnNext(this, RC, BY, RW, 50, nxt!.ch !== L.ch ? 'CHAPITRE SUIVANT' : 'NIVEAU SUIVANT', PAL.green, next, 22);
      row([['Rejouer', replay], ['Partager', share], [L.ch ? 'Carte' : 'Menu', menu]]); keys(this, next, menu);
    } else if (epi) {
      main = gbtn(this, RC, BY, RW, 50, 'PARTAGER & CONTAMINER', PAL.green, share, 20);
      row([['Rejouer', replay], [L.ch ? 'Carte' : 'Menu', menu]]); keys(this, replay, menu);
    } else {
      if (won && nxt && !levelOpen(nxt, save.stars)) text(this, RC, BY - 34, `Suite verrouillée : ${PART_NEED} ★ requises (${partStars(L.ch!, partOf(L))}/${PART_NEED})`, 11, T.gold);
      main = gbtn(this, RC, BY, RW, 50, 'REJOUER', won ? PAL.green : PAL.yellow, replay, 22);
      row([['Partager', share], [L.ch ? 'Carte' : 'Menu', menu]]); keys(this, replay, menu);
    }
    // L'action principale respire, pour guider le pouce
    main.c.setScale(0);
    this.tweens.add({ targets: main.c, scale: 1, duration: 320, delay: 700, ease: 'Back.out', onComplete: () => this.tweens.add({ targets: main.c, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) });

    // Tout ce qui a été créé passe dans le repère mis à l'échelle
    const made = this.children.list.slice(first);
    this.root = this.add.container(ox, oy).setScale(k);
    this.root.add(made as Phaser.GameObjects.GameObject[]);
    // Le héros vivant (célébration) est posé hors repère : ses effets créent des objets plus tard
    if (won) celebrate(this, ox + LX * k, oy + HY * k, 3 * k);

    if (d.unlockedNow?.length) {
      const b = text(this, v.x0 + v.VW / 2, v.y0 + 70, `DÉFI RÉUSSI ! ${d.unlockedNow.join(', ')} débloqué`, 18, '#1a1530', { fontFamily: NUM, backgroundColor: '#7dffa8', padding: { x: 12, y: 6 }, stroke: undefined, strokeThickness: 0, wordWrap: { width: v.VW - 80 } }).setDepth(20).setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 300, delay: 900, ease: 'Back.out' });
      this.tweens.add({ targets: b, alpha: 0, duration: 400, delay: 4200 });
    }
    if (d.chest) chestSfx.prepare(TIER_ORDER.indexOf(d.chest.tier as Tier));
    if (d.chest) { const tier0 = d.chest.tier as Tier, v0 = view(this);
      const tease = pxText(this, v0.x0 + v0.VW / 2, v0.y1 - 22, 'UN COFFRE T\'ATTEND…', 16, T.gold).setAlpha(0).setDepth(30);
      this.tweens.add({ targets: tease, alpha: 1, duration: 400, delay: 1800 });
      this.tweens.add({ targets: tease, scale: 1.1, duration: 450, yoyo: true, repeat: -1, delay: 2200, ease: 'Stepped', easeParams: [2] });
      this.time.delayedCall(3600, () => { tease.destroy(); this.reveal(tier0, d.chest!.loot); }); }
  }

  /**
   * Ouverture du coffre, en 4 temps : il tombe et rebondit ; au toucher il se charge (tremble, s'écrase,
   * la lumière fuit) ; il explose (flash, onde, rayons, gerbe d'étoiles et de pièces) ; le butin jaillit
   * du coffre vers sa ligne, les Bzz défilent. Tout est plus long et plus fort quand le coffre est rare.
   */
  /** Goutte de Bzzlood (pixel) : rond + pointe. */
  /** Goutte de sang en pixels (grille de carrés). */
  pxDrop(x: number, y: number, r: number) {
    const g = this.add.graphics({ x, y }), p = Math.max(2, Math.round(r / 3)), rows = ['..11..', '..11..', '.1221.', '.1221.', '123321', '123321', '122221', '.1111.'];
    const W = rows[0].length * p, H = rows.length * p, X = -W / 2, Y = -H * 0.75;
    const cols: Record<string, number> = { '1': 0x1a1530, '2': 0xe8283c, '3': 0xff9aa5 };
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') g.fillStyle(cols[ch], 1).fillRect(X + i * p, Y + j * p, p, p); }));
    return g;
  }
  drop(x: number, y: number, r: number) {
    const g = this.add.graphics({ x, y });
    g.fillStyle(0x7a0f1e, 1).fillCircle(0, 1, r + 1.5).fillTriangle(-r - 1, 0, r + 1, 0, 0, -r * 2.1 - 1.5);
    g.fillStyle(0xe8283c, 1).fillCircle(0, 1, r).fillTriangle(-r, 0, r, 0, 0, -r * 2.1);
    g.fillStyle(0xff9aa5, 1).fillCircle(-r * 0.35, -r * 0.1, r * 0.28);
    return g;
  }

  private reveal(tier: Tier, loot: Loot[]) {
    const v = view(this), c = this.add.container(0, 0).setDepth(40).setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 600 });
    const info = TIERS_INFO[tier], rank = TIER_ORDER.indexOf(tier), col = info.glow;
    chestSfx.prepare(rank);
    const CX = W / 2, CY = v.y0 + v.VH * 0.56, skin = equipped('chest');
    const bg = this.add.graphics().fillStyle(0x05040c, 1).fillRect(v.x0, v.y0, v.VW, v.VH); c.add(bg);
    c.add(this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive());
    const fx = this.add.graphics(); c.add(fx);          // rayons, halo, onde (derrière le coffre)
    const g = this.add.graphics(); c.add(g);            // coffre
    const px = this.add.graphics(); c.add(px);          // particules (devant)
    const title = pxText(this, CX, v.y0 + 44, info.name.toUpperCase(), 36, info.css, { fontStyle: 'normal' }).setAlpha(0), rar = pxText(this, CX, v.y0 + 80, info.rar.toUpperCase(), 17, info.css).setAlpha(0);
    const hint = pxText(this, CX, v.y1 - 40, '', 24, T.gold, { fontFamily: NUM }).setAlpha(0); c.add([title, rar, hint]);
    const st = { y: v.y0 - 140, s: 5.2, sx: 1, sy: 1, open: 0, shake: 0, charge: 0, rays: 0, ring: -1, t: 0, phase: 'drop' as 'drop' | 'idle' | 'charge' | 'open' };
    type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; col: number; kind: 0 | 1 };
    const parts: P[] = []; let cray: Phaser.GameObjects.Image | null = null;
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
      { const P0 = 3; for (let r = 232; r > 40; r -= 40) { fx.fillStyle(col, glowA * (1 - r / 260) * (0.8 + 0.2 * pu)); pxDisc(fx, Math.round(CX / P0) * P0, Math.round((st.y - 10) / P0) * P0, r, P0); } }
      if (!cray) { cray = this.add.image(CX, 0, rayTex()); c.add(cray); c.moveTo(cray, c.getIndex(fx) + 1); }
      cray.setVisible(st.rays > 0).setPosition(CX, st.y - 20).setScale((240 + rank * 50) / 188).setAlpha(Math.min(1, st.rays * 1.4)).setAngle(Math.floor(st.t * (22 + rank * 6) / 3) * 3);
      if (st.ring >= 0) {
        st.ring += dt * 2.2; const R = 40 + st.ring * 340, A = Math.max(0, 1 - st.ring), P0 = 2, cx0 = CX, cy0 = st.y - 20, nseg = Math.max(16, Math.round(2 * Math.PI * R / P0));
        for (let i = 0; i < nseg; i++) { const a = i / nseg * Math.PI * 2, x = Math.round((cx0 + Math.cos(a) * R) / P0) * P0, y = Math.round((cy0 + Math.sin(a) * R) / P0) * P0; fx.fillStyle(col, A).fillRect(x, y, P0, P0); if (A > 0.4) fx.fillStyle(0xffffff, A * 0.8).fillRect(Math.round((cx0 + Math.cos(a) * R * 0.85) / P0) * P0, Math.round((cy0 + Math.sin(a) * R * 0.85) / P0) * P0, P0, P0); }
        if (A <= 0) st.ring = -1;
      }
      // coffre (écrasement + tremblement)
      const dx = st.shake ? (Math.random() * 2 - 1) * st.shake : 0, dy = st.shake ? (Math.random() * 2 - 1) * st.shake * 0.5 : 0;
      const bob = st.phase === 'idle' ? Math.sin(st.t * 2.4) * 4 : 0;
      g.clear().setPosition(CX + dx, st.y + dy + bob).setScale(st.sx, st.sy);
      drawChest(g, 0, 0, st.s, skin, tier, st.open, st.t);
      // fuite de lumière par les jointures pendant la charge
      if (st.charge > 0 && st.open <= 0) {
        const L = st.charge;
        g.fillStyle(0xffffff, 0.5 * L).fillRect(-21 * st.s, -7 * st.s, 42 * st.s, 3 * st.s);
        for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.35; const q = Math.max(3, Math.round(st.s)), n2 = Math.round(14 * L); g.fillStyle(col, 0.5 * L); for (let j = 1; j <= n2; j++) { const d = j * 4.5 * st.s; g.fillRect(Math.round(Math.cos(a) * d / q) * q, Math.round((-6 * st.s + Math.sin(a) * d) / q) * q, q, q); } }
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
      chestSfx.land(); this.cameras.main.shake(160, 0.008);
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
      chestSfx.tap(taps);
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
      chestSfx.tap(3);
      const ms = [450, 550, 700, 950][rank], ticks = 4 + rank * 2;
      chestSfx.charge(ms / 1000, rank); void ticks;
      this.tweens.add({ targets: st, charge: 1, shake: 10 + rank * 3, sx: 1.15, sy: 0.84, duration: ms, ease: 'Quad.in', onComplete: burst });
    };

    // 3 · explosion
    const burst = () => {
      dots.destroy();
      st.phase = 'open'; st.charge = 0; st.shake = 0; st.sx = 0.8; st.sy = 1.35; st.ring = 0; chestSfx.burst(rank);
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
      // le coffre descend et rapetisse pour laisser la scène au butin
      this.time.delayedCall(500, () => {
        this.tweens.add({ targets: [title, rar], alpha: 0, duration: 250 });
        this.tweens.add({ targets: st, y: v.y1 - 70, s: 2, rays: 0.3, duration: 450, ease: 'Quad.inOut', onComplete: () => next() });
      });
    };

    // 4 · le butin, un par un, en grand au centre (tap pour le suivant)
    const icon = (l: Loot, k: number) => {
      const ic = this.add.container(0, 0);
      if (l.k === 'gems') ic.add(this.add.image(0, 0, 'globule').setScale(1.2 * k));
      else if (l.k === 'boost') ic.add(this.add.image(0, 0, 'b_' + l.id).setScale(0.6 * k));
      else if (l.k === 'life') ic.add(this.add.image(0, 0, 'heart').setScale(0.9 * k));
      else if (l.k === 'xp') { const g = this.add.graphics(), p = Math.max(2, Math.round(5 * k)); g.fillStyle(0x1a1530, 1); pxRect(g, -4 * p, -3 * p, 8 * p, 6 * p, p); g.fillStyle(0xff5d73, 1); pxRect(g, -4 * p + p, -3 * p + p, 6 * p, 4 * p, p); g.fillStyle(0xffffff, 0.45).fillRect(-3 * p, -2 * p, 4 * p, p / 2 > 1 ? Math.round(p / 2) : 1); ic.add([g, pxText(this, 0, 1, 'XP', Math.round(15 * k), '#1a1530', { stroke: undefined, strokeThickness: 0, shadow: undefined })]); }
      else if (l.k === 'frags') ic.add(l.id === '*' ? [fit(this.add.image(0, 0, 'bzzlood'), 40 * k)] : [this.add.image(0, 0, mosKey('a', 2, l.id)).setScale(0.9 * k), fit(this.add.image(15 * k, 6 * k, 'bzzlood'), 22 * k)]);
      else for (const o of preview(this, l.item, 0, 0, 0.45 * k)) ic.add(o);
      return ic;
    };
    const KIND = (l: Loot) => l.k === 'gems' ? 'Bzz' : l.k === 'boost' ? lootLabel(l).replace(/^\+\d+ /, '') : l.k === 'life' ? 'Vie' : l.k === 'xp' ? 'Bzz Pass' : l.k === 'frags' ? l.id === '*' ? 'Bzzlood' : `Bzzlood · ${champName(l.id)}` : 'NOUVEAU COSMÉTIQUE !';
    const LCOL = (l: Loot) => l.k === 'item' ? '#9dffbf' : l.k === 'gems' ? T.gold : l.k === 'frags' ? '#d6c8ff' : l.k === 'xp' ? '#ff8a9a' : T.white;
    const short = (l: Loot) => l.k === 'gems' ? bz(l.n) : l.k === 'item' ? l.item.name : l.k === 'frags' ? `+${l.n} Bzzlood` : l.k === 'xp' ? `+${l.n} XP` : l.k === 'life' ? `+${l.n} vie` : `+${l.n}`;
    // Mise en page PAYSAGE : l'icône à gauche, le texte à droite, la rangée de butin déjà vu en haut.
    const KC = Math.max(0.6, Math.min(1.15, v.VH / 540, v.VW / 960)), M = Math.round(Math.max(12, Math.min(v.VW, v.VH) * 0.045));
    const trayS = 0.85, trayY = v.y0 + M + 44 * trayS, bandTop = trayY + 52 * trayS, bandBot = v.y1 - 112;
    const tray: Phaser.GameObjects.Container[] = [], MY = Math.round((bandTop + bandBot) / 2);
    const layoutTray = (y: number, sc: number, dur = 300) => {
      const gap = 120 * sc; tray.forEach((t, i) => this.tweens.add({ targets: t, x: CX + (i - (tray.length - 1) / 2) * gap, y, scale: sc, duration: dur, ease: 'Back.out' }));
    };
    const pxDisc = (g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, p: number) => {
      for (let dy = -r; dy <= r; dy += p) { const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) / p) * p; if (hw > 0) g.fillRect(cx - hw, cy + dy, hw * 2, p); }
    };
    const rayTex = () => {
      const RK = 'jr2' + col; if (this.textures.exists(RK)) return RK;
      const ct = this.textures.createCanvas(RK, 384, 384)!, cx2 = ct.getContext(); cx2.translate(192, 192);
      for (let i = 0; i < 20; i++) { const a0 = (i / 20) * Math.PI * 2, a1 = a0 + Math.PI / 20; cx2.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(' + ((col >> 16) & 255) + ',' + ((col >> 8) & 255) + ',' + (col & 255) + ',0.24)'; cx2.beginPath(); cx2.moveTo(0, 0); cx2.lineTo(Math.cos(a0) * 188, Math.sin(a0) * 188); cx2.lineTo(Math.cos(a1) * 188, Math.sin(a1) * 188); cx2.closePath(); cx2.fill(); }
      ct.refresh(); ct.setFilter(Phaser.Textures.FilterMode.NEAREST); return RK;
    };
    let idx = 0, cur: Phaser.GameObjects.Container | null = null, ready = false;
    const counter = pxText(this, v.x0 + v.VW - M, v.y0 + M, '', 18, T.dim).setOrigin(1, 0).setAlpha(0); c.add(counter);
    const more = pxText(this, v.x0 + v.VW - M, v.y1 - M, 'Touche pour continuer', 18, T.dim).setOrigin(1, 1).setAlpha(0); c.add(more);
    const next = () => {
      ready = false; more.setAlpha(0); this.tweens.killTweensOf(more);
      // la carte affichée part se ranger dans la rangée du haut
      if (cur) {
        const l = loot[idx - 1], t = this.add.container(cur.x, cur.y); c.add(t);
        t.add(icon(l, 0.85)); t.add(pxText(this, 0, 34, short(l), 16, LCOL(l), {}));
        tray.push(t); cur.destroy(); cur = null; layoutTray(trayY, trayS, 260);
      }
      if (idx >= loot.length) return finish();
      const l = loot[idx++];
      counter.setText(`${idx} / ${loot.length}`).setAlpha(1);
      const card = this.add.container(CX, MY); c.add(card); cur = card;
      const special = l.k === 'item' || (l.k === 'frags' && rank >= 2);
      const hc = special ? 0x9dffbf : col;
      // rayons pixel qui tournent par à-coups + disque pixel derrière l'icône
      const P = Math.max(2, Math.round(1.5 * KC)), iconW = Math.round(150 * KC), gapT = Math.round(34 * KC);
      const big = pxText(this, 0, -22 * KC, l.k === 'gems' ? '+' + bz(l.n) : short(l), Math.round(50 * KC), LCOL(l), {}).setOrigin(0, 0.5);
      const sub = pxText(this, 0, 40 * KC, KIND(l), Math.round(22 * KC), special ? '#9dffbf' : T.dim, {}).setOrigin(0, 0.5);
      let fs = Math.round(50 * KC);
      for (let i = 0; i < 10 && iconW + gapT + Math.max(big.width, sub.width) > v.VW - 2 * M; i++) { fs = Math.round(fs * 0.9); big.setFontSize(fs); sub.setFontSize(Math.max(12, Math.round(fs * 0.44))); }
      const tw = Math.max(big.width, sub.width, Math.round(150 * KC)), left = -(iconW + gapT + tw) / 2, IX = Math.round(left + iconW / 2), TX = Math.round(left + iconW + gapT);
      big.setX(TX); sub.setX(TX); if (l.k === 'gems') big.setText('+0'); card.add([big, sub]);
      const rays = this.add.image(IX, 0, rayTex()).setScale(1.3 * KC).setAlpha(special ? 1 : 0.9); card.add(rays); card.sendToBack(rays);
      this.time.addEvent({ delay: 140, loop: true, callback: () => { if (rays.active) rays.angle += 3; } });
      const hal = this.add.graphics(); card.add(hal); card.moveTo(hal, 1);
      for (let r = Math.round(120 * KC / P) * P; r > 30; r -= 5 * P) { hal.fillStyle(hc, 0.1); pxDisc(hal, IX, 0, r, P); }
      hal.fillStyle(0x1a1530, 0.55); pxDisc(hal, IX, 0, Math.round(70 * KC / P) * P, P);
      const ic = icon(l, 2.6 * KC); ic.setPosition(IX, 0); card.add(ic);
      this.tweens.add({ targets: ic, y: -3 * P, duration: 700, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
      const bar = this.add.graphics(); bar.fillStyle(0x1a1530, 1).fillRect(TX - P, 12 * KC - P, tw + 2 * P, 2 * P).fillStyle(hc, 1).fillRect(TX, 12 * KC, tw, P); card.add(bar); bar.setAlpha(0);
      this.tweens.add({ targets: bar, alpha: 1, duration: 150, delay: 380 });
      // jaillit du coffre en arc, grossit, puis « pop »
      const from = { x: CX, y: st.y - 30 }, arc = { k: 0 };
      card.setPosition(from.x, from.y).setScale(0.2); big.setAlpha(0); sub.setAlpha(0); chestSfx.fly();
      st.sx = 1.2; st.sy = 0.8; this.tweens.add({ targets: st, sx: 1, sy: 1, duration: 300, ease: 'Back.out' });
      this.tweens.add({ targets: arc, k: 1, duration: 380, ease: 'Quad.out', onUpdate: () => {
        const k = arc.k; card.setPosition(from.x, from.y + (MY - from.y) * k - Math.sin(k * Math.PI) * 60); card.setScale(0.2 + 0.95 * k);
      }, onComplete: () => {
        chestSfx.pop(idx - 1, special); this.cameras.main.shake(120, special ? 0.01 : 0.004);
        this.tweens.add({ targets: card, scale: 1, duration: 300, ease: 'Back.out' });
        this.tweens.add({ targets: [big, sub], alpha: 1, duration: 150 });
        this.tweens.add({ targets: big, scale: { from: 1.6, to: 1 }, duration: 320, ease: 'Back.out' });
        st.ring = 0;
        for (let k = 0; k < (special ? 36 : 18); k++) { const a = (k / (special ? 36 : 18)) * Math.PI * 2, sp = 200 + Math.random() * 200; parts.push({ x: CX + IX, y: MY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0, max: 0.7, size: 2, col: special ? 0x9dffbf : [col, 0xffffff, 0xffd166][k % 3], kind: l.k === 'gems' && k % 3 === 0 ? 1 : 0 }); }
        if (l.k === 'gems') { const n = { v: 0 }; this.tweens.add({ targets: n, v: l.n, duration: 700, ease: 'Quad.out', onUpdate: () => { if (!big.active) return; big.setText('+' + bz(Math.round(n.v))); if (Math.random() < 0.4) chestSfx.tick(n.v / l.n); } }); }
        this.time.delayedCall(300, () => { ready = true; this.tweens.add({ targets: more, alpha: { from: 0, to: 1 }, duration: 300 }); this.tweens.add({ targets: more, alpha: 0.35, duration: 650, yoyo: true, repeat: -1, delay: 300 }); });
      } });
    };

    // 5 · récapitulatif « Jackpot » : rayons, bannière de rareté, gros total de Bzz, puces de butin qui jaillissent.
    const finish = () => {
      chestSfx.finish();
      tray.forEach(t => t.destroy()); counter.destroy(); more.destroy(); cur = null;
      this.tweens.add({ targets: st, y: v.y1 + 160, rays: 0, duration: 350, ease: 'Quad.in' });
      // ── Mise en page : marges, puis deux colonnes en paysage (titre + total à gauche, cartes + bouton à droite),
      //    ou une pile centrée quand l'écran est haut ou qu'il n'y a pas de cartes.
      const others = loot.filter(l => l.k !== 'gems'), n = others.length, total = loot.reduce((t, l) => t + (l.k === 'gems' ? l.n : 0), 0);
      const m = Math.round(Math.max(12, Math.min(v.VW, v.VH) * 0.045)), land = v.VW >= v.VH * 1.3 && n > 0;
      const gemSrc = this.textures.get('globule').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      type CardLay = { x: number; y: number; sc: number };
      const lay = { K: 1, ban: { x: CX, y: 0, bh: 0 }, bu: { x: CX, y: 0, size: 0 }, tot: { x: CX, y: 0, size: 0, w: 0 }, cards: [] as CardLay[], btn: { x: CX, y: 0, w: 0, h: 0, size: 0 }, glow: { x: CX, y: 0 } };
      const gridFit = (cw: number, ch: number, gap: number, cap: number) => {  // meilleure grille (colonnes) pour n cartes dans cw × ch
        let best = { sc: 0, cols: 1 };
        for (let cols = 1; cols <= Math.min(n, 4); cols++) {
          const rows = Math.ceil(n / cols), sc = Math.min(cap, (cw - gap * (cols - 1)) / cols / 132, (ch - gap * (rows - 1)) / rows / 112);
          if (sc > best.sc + 0.02) best = { sc, cols };
        }
        return best;
      };
      const place = (cx: number, top: number, sc: number, cols: number, gap: number) => {
        const rows = Math.ceil(n / cols), cw = 132 * sc, chh = 112 * sc;
        for (let i = 0; i < n; i++) {
          const r = Math.floor(i / cols), inRow = r < rows - 1 ? cols : n - cols * (rows - 1), ci = i - r * cols;
          lay.cards.push({ x: cx + (ci - (inRow - 1) / 2) * (cw + gap), y: top + r * (chh + gap) + chh / 2, sc });
        }
        return rows * chh + (rows - 1) * gap;
      };
      const numW = (size: number) => { const t = pxText(this, 0, 0, '+' + bz(total), size, '#fff', {}); const w = t.width; t.destroy(); return w; };
      const fitTotal = (maxSize: number, colW: number) => {
        let size = maxSize;
        for (let i = 0; i < 14; i++) { const cw = size * 0.9; if (cw + size * 0.2 + numW(size) <= colW) break; size = Math.round(size * 0.92); }
        return size;
      };
      if (land) {
        const K = Math.max(0.55, Math.min(1.25, v.VH / 400)); lay.K = K;
        const colW = (v.VW - 3 * m) / 2, lcx = v.x0 + m + colW / 2, rcx = v.x0 + v.VW - m - colW / 2, gap = Math.round(12 * K);
        // colonne gauche
        const bh = Math.round(46 * K), tsz = Math.round(66 * K), nsz = total > 0 ? fitTotal(Math.round(92 * K), colW) : 0, g1 = Math.round(14 * K), g2 = Math.round(14 * K);
        const th = Math.round(tsz * 0.95), nh = total > 0 ? Math.round(nsz * 1.05) : 0, H1 = bh + g1 + th + (total > 0 ? g2 + nh : 0), t0 = v.y0 + (v.VH - H1) / 2;
        lay.ban = { x: lcx, y: t0 + bh / 2, bh }; lay.bu = { x: lcx, y: t0 + bh + g1 + th / 2, size: tsz };
        lay.tot = { x: lcx, y: t0 + bh + g1 + th + g2 + nh / 2, size: nsz, w: colW }; lay.glow = { x: lcx, y: t0 + H1 / 2 };
        // colonne droite : cartes puis bouton
        const bH = Math.round(58 * K), ga = Math.round(18 * K), avail = v.VH - 2 * m - bH - ga;
        const gf = gridFit(colW, avail, gap, 1.25 * K), bW = Math.round(Math.max(180 * K, gf.cols * 132 * gf.sc + gap * (gf.cols - 1))), gh = 112 * gf.sc * Math.ceil(n / gf.cols) + gap * (Math.ceil(n / gf.cols) - 1), H2 = gh + ga + bH, r0 = v.y0 + (v.VH - H2) / 2;
        place(rcx, r0, gf.sc, gf.cols, gap);
        lay.btn = { x: rcx, y: r0 + gh + ga + bH / 2, w: bW, h: bH, size: Math.round(30 * K) };
      } else {
        const bhN = 48, tN = 76, nN = total > 0 ? 100 : 0, cN = n > 0 ? 112 : 0, bN = 64, g = [14, 12, 18, 22];
        const Hn = bhN + g[0] + tN + (total > 0 ? g[1] + nN : 0) + (n > 0 ? g[2] + cN : 0) + g[3] + bN;
        const K = Math.max(0.5, Math.min(1.15, (v.VH - 2 * m) / Hn, (v.VW - 2 * m) / 520)); lay.K = K;
        const t0 = v.y0 + (v.VH - Hn * K) / 2; let y = t0;
        lay.ban = { x: CX, y: y + bhN * K / 2, bh: bhN * K }; y += (bhN + g[0]) * K;
        lay.bu = { x: CX, y: y + tN * K / 2, size: Math.round(72 * K) }; y += tN * K;
        if (total > 0) { y += g[1] * K; lay.tot = { x: CX, y: y + nN * K / 2, size: fitTotal(Math.round(96 * K), v.VW - 2 * m), w: v.VW - 2 * m }; y += nN * K; }
        if (n > 0) { y += g[2] * K; const gp = Math.round(12 * K), sc = Math.min(K, (v.VW - 2 * m - gp * (n - 1)) / n / 132); y += place(CX, y, sc, n, gp); }
        y += g[3] * K; lay.btn = { x: CX, y: y + bN * K / 2, w: Math.round(300 * K), h: Math.round(bN * K), size: Math.round(32 * K) };
        lay.glow = { x: CX, y: t0 + Hn * K * 0.35 };
      }
      const K = lay.K, FONTL = '"Lilita One", sans-serif', jk = this.add.container(0, 0); c.add(jk); void FONTL;
      // fond : rayons qui tournent + lueur dorée
      const RK = 'jrays' + col; if (this.textures.exists(RK)) this.textures.remove(RK);
      { const ct = this.textures.createCanvas(RK, 384, 384)!, cx2 = ct.getContext(); cx2.translate(192, 192);
        for (let i = 0; i < 20; i++) { const a0 = (i / 20) * Math.PI * 2, a1 = a0 + Math.PI / 20; cx2.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(' + ((col >> 16) & 255) + ',' + ((col >> 8) & 255) + ',' + (col & 255) + ',0.24)'; cx2.beginPath(); cx2.moveTo(0, 0); cx2.lineTo(Math.cos(a0) * 300, Math.sin(a0) * 300); cx2.lineTo(Math.cos(a1) * 300, Math.sin(a1) * 300); cx2.closePath(); cx2.fill(); }
        ct.refresh(); ct.setFilter(Phaser.Textures.FilterMode.NEAREST); }
      const rg = this.add.image(lay.glow.x, lay.glow.y, RK).setScale(Math.max(v.VW, v.VH) * 1.6 / 384 * 1.15); jk.add(rg);
      this.time.addEvent({ delay: 140, loop: true, callback: () => { if (rg.active) rg.angle += 3; } });
      const gl = this.add.graphics(); jk.add(gl);
      { const P0 = Math.max(2, Math.round(1.6 * K)); for (let r = Math.round(330 * K / P0) * P0; r > 40; r -= 5 * P0) { gl.fillStyle(0xffd166, 0.05); pxDisc(gl, lay.glow.x, lay.glow.y, r, P0); } }
      // confettis (hors de la zone des textes : ils restent sur les bords)
      const CF = [col, 0xffd166, 0x5ab4ff, 0xff5d73, 0x9dffbf];
      const PX = Math.max(2, Math.round(1.5 * K));
      for (let i = 0; i < 30; i++) {
        const sz = PX * (2 + Math.floor(Math.random() * 3)), cx = Math.round((v.x0 + Math.random() * v.VW) / PX) * PX, cy = Math.round((v.y0 + Math.random() * v.VH) / PX) * PX;
        const r = this.add.rectangle(cx, cy, sz, i % 3 === 0 ? sz : sz * 1.5, CF[i % 5]).setAlpha(0); jk.add(r);
        this.tweens.add({ targets: r, alpha: 1, duration: 200, delay: 200 + Math.random() * 400 });
        this.tweens.add({ targets: r, y: cy + 10 * PX, duration: 1800 + Math.random() * 1200, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [8], delay: Math.random() * 800 });
      }
      // bannière de rareté
      const ban = this.add.container(lay.ban.x, lay.ban.y).setScale(0); jk.add(ban);
      const bt = pxText(this, 0, 0, info.rar.toUpperCase() + ' !', Math.round(lay.ban.bh * 0.62), '#ffffff', { strokeThickness: Math.max(2, Math.round(5 * K)) });
      const bw = Math.round((bt.width + lay.ban.bh * 1.1) / PX) * PX, bh = Math.round(lay.ban.bh / PX) * PX, bg2 = this.add.graphics();
      bg2.fillStyle(0x1a1530, 1); pxRect(bg2, -bw / 2 - PX, -bh / 2 - PX + PX * 2, bw + 2 * PX, bh + 2 * PX, PX); bg2.fillStyle(0x000000, 0.35); pxRect(bg2, -bw / 2, -bh / 2 + PX * 2, bw, bh, PX);
      bg2.fillStyle(0x1a1530, 1); pxRect(bg2, -bw / 2 - PX, -bh / 2 - PX, bw + 2 * PX, bh + 2 * PX, PX); bg2.fillStyle(col, 1); pxRect(bg2, -bw / 2, -bh / 2, bw, bh, PX);
      bg2.fillStyle(0xffffff, 0.45).fillRect(-bw / 2 + 3 * PX, -bh / 2 + PX, bw - 6 * PX, PX).fillStyle(0x000000, 0.18).fillRect(-bw / 2 + 2 * PX, bh / 2 - 2 * PX, bw - 4 * PX, PX);
      ban.add([bg2, bt]); this.tweens.add({ targets: ban, scale: 1, duration: 320, ease: 'Back.out' });
      // « BUTIN ! » en gras
      const bu = pxText(this, lay.bu.x, lay.bu.y, 'BUTIN !', lay.bu.size, T.gold, { fontStyle: 'bold', strokeThickness: Math.max(2, Math.round(lay.bu.size / 11)) }).setScale(2.2).setAlpha(0); jk.add(bu);
      this.tweens.add({ targets: bu, scale: 1, alpha: 1, duration: 340, delay: 120, ease: 'Back.out', onStart: () => this.cameras.main.shake(140, 0.006) });
      // total de Bzz : pièce + chiffre, l'ensemble centré dans sa colonne
      if (total > 0) {
        const sz = lay.tot.size, coinS = (sz * 0.9) / Math.max(1, gemSrc.width), coinW = sz * 0.9, gp = sz * 0.2;
        const num = pxText(this, 0, lay.tot.y, '+' + bz(total), sz, '#ffffff', {}).setOrigin(0, 0.5), rowW = coinW + gp + num.width, x0 = lay.tot.x - rowW / 2;
        const coin = this.add.image(x0 + coinW / 2, lay.tot.y, 'globule').setScale(coinS); num.setX(x0 + coinW + gp); num.setText('+0'); jk.add([coin, num]);
        coin.setScale(0); num.setAlpha(0);
        this.tweens.add({ targets: coin, scale: coinS, duration: 300, delay: 380, ease: 'Back.out' });
        this.tweens.add({ targets: coin, y: coin.y - 2 * PX, duration: 700, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
        this.time.delayedCall(380, () => {
          num.setAlpha(1); const nn = { v: 0 };
          this.tweens.add({ targets: nn, v: total, duration: 900, ease: 'Quad.out', onUpdate: () => { if (!num.active) return; num.setText('+' + bz(Math.round(nn.v))); if (Math.random() < 0.5) chestSfx.tick(nn.v / total); }, onComplete: () => { if (!num.active) return; num.setText('+' + bz(total)); this.tweens.add({ targets: num, scale: { from: 1.12, to: 1 }, duration: 260, ease: 'Back.out' }); } });
        });
      }
      // cartes de butin : stickers pixel qui jaillissent l'un après l'autre
      others.forEach((l, i) => {
        const { x, y, sc } = lay.cards[i], special = l.k === 'item', tw2 = 132 * sc, th = 112 * sc;
        const t = this.add.container(x, y).setScale(0); jk.add(t);
        const gx = this.add.graphics();
        const p = Math.max(2, Math.round(1.5 * sc)), W = Math.round(tw2 / p) * p, H = Math.round(th / p) * p, X0 = -W / 2, Y0 = -H / 2, bd = special ? 0x9dffbf : 0x4b3fc4, fc = special ? 0x1f4a35 : 0x1d1640;
        gx.fillStyle(0x000000, 0.4); pxRect(gx, X0, Y0 + 2 * p, W, H, p);
        gx.fillStyle(0x1a1530, 1); pxRect(gx, X0 - p, Y0 - p, W + 2 * p, H + 2 * p, p);
        gx.fillStyle(bd, 1); pxRect(gx, X0, Y0, W, H, p);
        gx.fillStyle(fc, 1); pxRect(gx, X0 + p, Y0 + p, W - 2 * p, H - 2 * p, p);
        gx.fillStyle(0xffffff, 0.14).fillRect(X0 + 3 * p, Y0 + p, W - 6 * p, p).fillStyle(0xffffff, 0.08).fillRect(X0 + p, Y0 + 3 * p, p, H - 6 * p);
        if (special) for (const [dx, dy] of [[-0.38, -0.32], [0.4, -0.2], [-0.3, 0.3], [0.34, 0.34]]) gx.fillStyle(0x9dffbf, 0.8).fillRect(Math.round(dx * W / p) * p, Math.round(dy * H / p) * p, p, p);
        const ic = icon(l, 1.05 * sc); ic.setPosition(0, -th * 0.22);
        t.add([gx, ic, pxText(this, 0, th * 0.18, special ? 'NOUVEAU !' : short(l), Math.max(12, Math.round(22 * sc)), special ? '#9dffbf' : LCOL(l), {}),
          pxText(this, 0, th * 0.38, special ? l.item.name : KIND(l), Math.max(10, Math.round(13 * sc)), special ? '#d8ffe6' : T.dim)]);
        this.tweens.add({ targets: t, scale: 1, duration: 300, delay: 900 + i * 110, ease: 'Back.out', onStart: () => { chestSfx.pop(i, special); } });
        if (special) this.tweens.add({ targets: t, y: y - 4 * sc, duration: 900, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3], delay: 1400 });
      });
      // bouton
      this.time.delayedCall(900 + n * 110 + 250, () => {
        const b = button(this, lay.btn.x, lay.btn.y, 'SUPER !', () => { ev.remove(); c.destroy(); }, { w: lay.btn.w, h: lay.btn.h, size: lay.btn.size, pixel: true });
        c.add(b); this.tweens.add({ targets: b, scale: { from: 0, to: 1 }, duration: 300, ease: 'Back.out', onComplete: () => this.tweens.add({ targets: b, scale: 1.05, duration: 550, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) });
      });
    };

    // N'importe où sur l'écran : taper le coffre, puis passer au butin suivant.
    const z = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive({ useHandCursor: true }); c.add(z);
    z.on('pointerdown', () => { if (st.phase === 'idle') tap(); else if (st.phase === 'open' && ready) { sfx.play('click'); next(); } });
  }
}
