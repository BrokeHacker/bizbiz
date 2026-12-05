import Phaser from 'phaser';
import { W, C, T, NUM } from '../config';
import { LEVELS, INFINITE, unlocked, makeEpidemic, dailyNum, prepare, type Level, type LvData } from '../data/levels';
import { starsTotal, CAMPAIGN, CHAPTERS, isDone, levelOpen } from '../data/campaign';
import { DEX, dzFromId, dzName, dzCss } from '../data/diseases';
import { readIncoming } from '../share';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { text, starfield, fadeIn, logo, button, panel, tile, bar, SECONDARY } from '../ui';
import { music } from '../music';
import { wallet, openShop, hearts } from './ShopScene';
import { wheelReady, today } from '../boosters';
import { liveAntennae } from '../antenna';
import { mosKey, claimable, TIERS, passTier, passState, XP_PER_TIER, equipped } from '../cosmetics';
import { CHAMPIONS, ownedChamps, canUpgrade, level, champName, ROLE, stat, statFrac, STAT_NAME, STAT_COL, type StatId } from '../champions';
import { avatarOf, account } from '../net/account';

/** Jour où la roue s'est déjà ouverte toute seule (évite de la rouvrir à chaque retour au menu). */
let wheelAuto = -1;

export class MenuScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Menu'); }

  create() {
    this.events.off('shopClosed');
    sfx.buzz(0);
    responsiveMenu(this); fadeIn(this); starfield(this); music.play();

    this.layout();
    this.events.on('shopClosed', () => this.scene.restart());

    // Maladex (en haut à gauche)
    const mv0 = view(this), found = DEX.filter(dz => save.dex[dz.id]).length;
    const dexBtn = this.add.image(mv0.x0 + 106, mv0.y0 + 36, 'dex').setScale(1.1).setInteractive({ useHandCursor: true });
    text(this, mv0.x0 + 134, mv0.y0 + 36, `${found}/${DEX.length}`, 16, T.green).setOrigin(0, 0.5);
    dexBtn.on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.start('Dex'); });

    // Profil (avatar rond) : point rose si le joueur n'a pas encore de compte
    const px = mv0.x0 + 40, py = mv0.y0 + 36, pg = this.add.graphics(), pp = new Painter(pg);
    pp.circle(px, py, 28, C.ink); pp.circle(px, py, 25, C.gold); pp.circle(px, py, 22, C.panel2);
    this.add.image(px, py, mosKey('a', 2, avatarOf())).setScale(0.85);
    if (!account.me) { pp.circle(px + 20, py - 20, 8, C.ink); pp.circle(px + 20, py - 20, 6, C.pink); }
    this.add.zone(px, py, 56, 56).setInteractive({ useHandCursor: true }).on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.start('Profile'); });

    readIncoming();
    if (save.received) this.received(); else if (!sfx.ctx) this.startVeil(); else this.autoWheel();

    const mv = view(this);
    // Roue crantée : réglages (son, joystick).
    const gx = mv.x1 - 36, gy = mv.y0 + 36, gp = new Painter(this.add.graphics());
    gp.circle(gx, gy, 22, C.ink); gp.circle(gx, gy, 20, C.panel2);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; gp.circle(gx + Math.cos(a) * 11, gy + Math.sin(a) * 11, 4.5, 0xd8d2f5); }
    gp.circle(gx, gy, 10, 0xd8d2f5); gp.circle(gx, gy, 4.5, C.panel2);
    this.add.zone(gx, gy, 52, 52).setInteractive({ useHandCursor: true }).on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.launch('Settings', { from: 'Menu' }); this.scene.pause(); });
    wallet(this, mv.x1 - 150, mv.y0 + 36);
    hearts(this, mv.x1 - 300, mv.y0 + 36);
  }

  /**
   * Les navigateurs bloquent le son tant que le joueur n'a pas touché la page.
   * Au tout premier écran, un voile « Touche pour commencer » obtient ce contact
   * et lance la musique tout de suite.
   */
  private startVeil() {
    const veil = this.add.container(0, 0).setDepth(50);
    const g = this.add.graphics(); const p = new Painter(g);
    const v = view(this);
    p.rect(v.x0, v.y0, v.VW, v.VH, 0x0b0d1a, 0.88);
    const t = text(this, W / 2, 470, 'TOUCHE POUR COMMENCER', 26, T.gold);
    const hint = text(this, W / 2, 512, 'son conseillé', 15, T.dim);
    veil.add([g, t, hint]);
    this.tweens.add({ targets: t, alpha: 0.25, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const zone = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive().setDepth(51);
    const go = () => {
      zone.destroy(); this.input.keyboard?.off('keydown', go);
      sfx.unlock(); music.play(); sfx.play('click');
      this.tweens.add({ targets: veil, alpha: 0, duration: 260, onComplete: () => veil.destroy() });
      this.autoWheel();
    };
    zone.once('pointerdown', go);
    this.input.keyboard?.once('keydown', go);
  }

  /** Première arrivée du jour sur le menu : la roue s'ouvre toute seule (une fois par jour). */
  private autoWheel() {
    if (!wheelReady() || wheelAuto === today()) return;
    wheelAuto = today();
    this.time.delayedCall(450, () => { if (this.scene.isActive()) { this.scene.launch('Wheel', { from: 'Menu' }); this.scene.pause(); } });
  }

  /** Quelqu'un t'a envoyé une souche : on propose de riposter. */
  private received() {
    const st = save.received!, dz = dzFromId(st.d)!, v = view(this);
    const veil = this.add.container(0, 0).setDepth(50);
    const g = this.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x0b0d1a, 0.9);
    const z = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive();
    veil.add([g, z]);
    const pn = panel(this, 60, 300, W - 120, 420, 0x1c2a1a, 0x8bc34a); veil.add(pn);
    const ic = this.add.image(W / 2, 360, 'germ').setScale(2.2); veil.add(ic);
    this.tweens.add({ targets: ic, angle: 360, duration: 6000, repeat: -1 });
    const from = st.n[st.n.length - 1] || 'Un inconnu';
    veil.add(text(this, W / 2, 428, 'TU AS ÉTÉ CONTAMINÉ !', 26, T.green));
    veil.add(text(this, W / 2, 470, `${from} t'a refilé :`, 17, T.dim));
    veil.add(text(this, W / 2, 504, dzName(dz), 26, dzCss(dz)));
    veil.add(text(this, W / 2, 546, `Génération ${st.g}` + (st.n.length > 1 ? ` · ${st.n.join(' → ')}` : '') + ` · ${st.s.toLocaleString('fr-FR')} pts`, 14, T.ice, { wordWrap: { width: W - 170 } }));
    const close = () => { save.received = null; persist(); sfx.unlock(); music.play(); this.tweens.add({ targets: veil, alpha: 0, duration: 200, onComplete: () => veil.destroy() }); };
    veil.add(button(this, W / 2, 616, 'RIPOSTER', () => {
      save.received = null; persist(); sfx.unlock();
      this.scene.start('Brief', prepare({ id: 'epi', germ: st.d, gen: st.g, chain: st.n }));
    }, { w: 320, h: 58, size: 24, fill: 0x8bc34a, shadow: 0x557a2b }));
    veil.add(button(this, W / 2, 686, 'Plus tard', close, { w: 180, h: 42, size: 16, ...SECONDARY }));
  }

  /**
   * Accueil en paysage, façon Brawl Stars :
   * raccourcis à gauche, champion équipé au centre, modes + JOUER à droite.
   */
  private layout() {
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, B = v.y1;
    const top = Y0 + 74, lw = 200, rw = Math.min(380, Math.max(340, (R - L) * 0.33));
    const rx = R - rw, cx = (L + lw + rx) / 2;

    // ----- Colonne de gauche : Boutique, Champions, Roue, Pass -----
    const n = 4, g = 14, th = (B - 16 - top - g * (n - 1)) / n;
    const ty = (i: number) => top + i * (th + g), mid = th / 2;
    // Chaque tuile : icône à gauche, titre + une ligne d'info utile (même gabarit partout).
    const lines = (c: Phaser.GameObjects.Container, t1: string, c1: string, t2: string, c2: string) => {
      c.add(text(this, 70, mid - 11, t1, 17, c1).setOrigin(0, 0.5));
      c.add(text(this, 70, mid + 12, t2, 13, c2, { wordWrap: { width: lw - 78 } }).setOrigin(0, 0.5));
    };
    const shop = tile(this, L, ty(0), lw, th, C.border, C.panel, () => openShop(this, 'gems'));
    shop.add(this.add.image(38, mid, 'globule').setScale(1.6));
    lines(shop, 'Boutique', T.white, 'Bzz, Bzzlood, offres', T.dim);

    const nUp = ownedChamps().filter(id => !canUpgrade(id)).length;
    const champ = tile(this, L, ty(1), lw, th, nUp ? C.gold : C.border, nUp ? 0x2a2244 : C.panel, () => this.scene.start('Champions'));
    const cm = this.add.image(38, mid, mosKey('a', 2)).setScale(1.2); champ.add(cm); liveAntennae(this, cm);
    lines(champ, 'Champions', nUp ? T.gold : T.white, nUp ? `${nUp} à améliorer` : `${ownedChamps().length} / ${CHAMPIONS().length} débloqués`, nUp ? T.green : T.dim);
    if (nUp) this.badge(champ, lw, '↑');

    const ready = wheelReady();
    const wheel = tile(this, L, ty(2), lw, th, ready ? C.gold : C.border, C.panel, () => { this.scene.launch('Wheel', { from: 'Menu' }); this.scene.pause(); });
    const wg = new Painter(this.add.graphics()); wheel.add(wg.g);
    const WC = [0xff5d73, 0xffd166, 0x9be7ff, 0x7dffa8];
    wg.circle(38, mid, 22, C.ink);
    for (let i = 0; i < 4; i++) wg.g.fillStyle(WC[i]).slice(38, mid, 19, i * Math.PI / 2, (i + 1) * Math.PI / 2).fillPath();
    wg.circle(38, mid, 5, C.ink);
    lines(wheel, 'Roue du jour', ready ? T.gold : T.white, ready ? '1 tour gratuit !' : 'Reviens demain', ready ? T.green : T.dim);
    if (ready) this.badge(wheel, lw, '!');

    const tier = passTier(), xp = passState().xp % XP_PER_TIER, full = tier >= TIERS.length;
    const toClaim = TIERS.reduce((a, _, i) => a + (claimable(i, false) ? 1 : 0) + (claimable(i, true) ? 1 : 0), 0);
    const pass = tile(this, L, ty(3), lw, th, toClaim ? C.gold : C.border, C.panel, () => { this.scene.launch('Pass', { from: 'Menu' }); this.scene.pause(); });
    pass.add(this.add.image(38, mid, 'crown').setScale(1.4));
    pass.add(text(this, 70, mid - 13, 'Bzz Pass', 17, T.gold).setOrigin(0, 0.5));
    const pg = new Painter(this.add.graphics()); pass.add(pg.g);
    bar(pg, 70, mid + 2, lw - 88, 8, full ? 1 : xp / XP_PER_TIER, C.gold);
    pass.add(text(this, 70, mid + 20, toClaim ? `${toClaim} récompense${toClaim > 1 ? 's' : ''} !` : full ? 'Saison terminée' : `Palier ${tier} / ${TIERS.length}`, 12, toClaim ? T.green : T.dim).setOrigin(0, 0.5));
    if (toClaim) this.badge(pass, lw, String(toClaim));

    // ----- Centre : logo + champion équipé (tap → Champions) -----
    logo(this, cx, Y0 + 58, 5);
    const id = equipped('skin'), lvl = level(id), cy = Y0 + (B - Y0) * 0.44;
    const glow = new Painter(this.add.graphics());
    glow.circle(cx, cy + 6, 120, 0x2a2450, 0.55); glow.circle(cx, cy + 6, 86, 0x342c62, 0.6);
    glow.g.fillStyle(0x05040c, 0.45).fillEllipse(cx, cy + 112, 150, 22);
    const big = this.add.image(cx, cy, mosKey('a', 2)).setScale(4.4); liveAntennae(this, big);
    this.tweens.add({ targets: big, y: cy - 14, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0;
    this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; big.setTexture(mosKey(f % 2 ? 'b' : 'a', 2)); } });
    const ny = B - 132;
    const nm = text(this, cx, ny, champName(id), 24, T.white);
    const lvB = new Painter(this.add.graphics()), bx = cx - nm.width / 2 - 34;
    lvB.circle(bx, ny, 19, C.ink); lvB.circle(bx, ny, 16, 0x8e6cff); text(this, bx, ny, String(lvl), 18, '#ffffff', { fontFamily: NUM });
    text(this, cx, ny + 26, `${ROLE[id] || 'Équilibré'} · Niveau ${lvl} / 9`, 13, T.dim);
    const sw = Math.min(320, rx - L - lw - 60);
    (['spd', 'pow', 'res'] as StatId[]).forEach((st, i) => {
      const y = ny + 54 + i * 22, x0 = cx - sw / 2;
      text(this, x0, y, STAT_NAME[st], 14, T.white).setOrigin(0, 0.5);
      bar(lvB, x0 + 100, y - 5, sw - 100 - 40, 11, statFrac(stat(id, st)), STAT_COL[st]);
      text(this, x0 + sw, y, String(stat(id, st)), 15, T.white, { fontFamily: NUM }).setOrigin(1, 0.5);
    });
    this.add.zone(cx, cy, 300, 300).setInteractive({ useHandCursor: true }).on('pointerup', () => { sfx.unlock(); sfx.play('click'); this.scene.start('Champions'); });

    // ----- Droite : modes en ligne, puis la mission en cours avec JOUER -----
    const mw = (rw - 14) / 2, mh = 150;
    const brawl = tile(this, rx, top, mw, mh, 0xff5d73, 0x3b1a2c, () => this.scene.start('Online', { mode: 'brawl' }));
    const bp = new Painter(this.add.graphics()); brawl.add(bp.g);
    bp.rrect(12, 12, 86, 24, 9, C.pink);
    brawl.add(text(this, 55, 24, 'NOUVEAU', 13, '#ffffff', { stroke: undefined, strokeThickness: 0 }));
    const hy = 70;
    const m1 = this.add.image(mw / 2 - 52, hy, mosKey('a', 2)).setScale(1.4), m2 = this.add.image(mw / 2 + 52, hy, mosKey('a', 2)).setScale(1.4).setFlipX(true).setTint(0xff9fb0);
    const vs = text(this, mw / 2, hy, 'VS', 28, T.rose, { fontFamily: NUM });
    brawl.add([m1, m2, vs]);
    this.tweens.add({ targets: vs, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    brawl.add(text(this, 14, mh - 40, 'Bzzrawl!', 22, T.white).setOrigin(0, 0.5));
    brawl.add(text(this, 14, mh - 16, 'Bleus contre Roses', 12, '#ffc2cb').setOrigin(0, 0.5));

    const coop = tile(this, rx + mw + 14, top, mw, mh, 0x7dffa8, 0x1a2a20, () => this.scene.start('Online', { mode: 'coop' }));
    const c1 = this.add.image(mw / 2 - 52, hy + 6, mosKey('a', 2)).setScale(1.4), c2 = this.add.image(mw / 2 + 52, hy + 6, mosKey('a', 2, 'classique')).setScale(1.4).setFlipX(true);
    const heart = text(this, mw / 2, hy - 10, '♥', 26, T.green);
    coop.add([c1, c2, heart]);
    this.tweens.add({ targets: heart, y: hy - 18, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    coop.add(text(this, 14, mh - 40, 'Co-op', 22, T.white).setOrigin(0, 0.5));
    coop.add(text(this, 14, mh - 16, 'La campagne à deux', 12, '#bff5d2').setOrigin(0, 0.5));

    const ry = top + mh + 22;
    this.resume(rx, ry, rw, B - 16 - ry);
  }

  /** Pastille rose en haut à droite d'une tuile. */
  private badge(c: Phaser.GameObjects.Container, w: number, s: string) {
    const t = text(this, 0, 0, s, 13, '#ffffff', { stroke: undefined, strokeThickness: 0 });
    const bw = Math.max(26, t.width + 16), g = new Painter(this.add.graphics());
    g.rrect(w - bw + 8, -10, bw, 24, 11, C.ink); g.rrect(w - bw + 9, -9, bw - 2, 22, 10, C.pink);
    t.setPosition(w - bw / 2 + 8, 2); c.add([g.g, t]);
    this.tweens.add({ targets: t, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Carte « Reprendre » : la prochaine mission de la campagne, gros bouton JOUER. */
  private resume(x: number, y: number, w: number, h: number) {
    const cur = CAMPAIGN.find(l => !isDone(l.id) && levelOpen(l, save.stars)) || null;
    const go = () => cur ? this.scene.start('Brief', { id: cur.id }) : this.scene.start('Chapters');
    const card = tile(this, x, y, w, h, C.gold, 0x221d40, go);
    const ch = cur ? CHAPTERS[cur.ch! - 1] : null;
    card.add(text(this, 20, 26, cur ? 'REPRENDRE' : 'CAMPAGNE SOLO', 14, T.gold).setOrigin(0, 0.5));
    card.add(text(this, 20, 58, cur ? `Mission ${cur.num} · ${cur.name}` : 'Campagne terminée !', 21, T.white, { align: 'left', wordWrap: { width: w - 100 } }).setOrigin(0, 0.5));
    card.add(text(this, 20, 90, ch ? `Chapitre ${ch.id} · ${ch.name}` : 'Va chercher les 3 ★ partout', 13, T.dim).setOrigin(0, 0.5));
    const icon = this.add.image(w - 44, 60, cur?.icon && this.textures.exists(cur.icon) ? cur.icon : 'drop').setScale(1.7).setAlpha(0.9);
    card.add(icon);
    this.tweens.add({ targets: icon, angle: { from: -6, to: 6 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Le pitch de la mission + ses étoiles : on sait ce qui attend avant de toucher JOUER.
    if (cur) {
      const bh0 = Math.min(84, h - 160), free = h - bh0 - 36 - 116;
      if (free > 40) card.add(text(this, 20, 116, `« ${cur.pitch} »`, 14, T.ice, { align: 'left', wordWrap: { width: w - 40 }, lineSpacing: 3 }).setOrigin(0, 0));
      const got = save.stars[cur.id] || 0, sy = 116 + Math.min(free, 70) - 6;
      if (free > 90) for (let i = 0; i < 3; i++) card.add(this.add.image(30 + i * 30, sy, i < got ? 'star' : 'star_off').setScale(0.5));
      if (free > 90) card.add(text(this, 118, sy, 'à gagner dans cette mission', 12, T.dim).setOrigin(0, 0.5));
    }
    const total = starsTotal(save.stars);
    card.add(text(this, w - 18, 90, `★ ${total} / 150`, 13, T.gold).setOrigin(1, 0.5));
    const map = text(this, w - 18, 26, 'Carte ›', 15, T.sky).setOrigin(1, 0.5);
    card.add(map);
    map.setInteractive({ useHandCursor: true }).on('pointerup', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); sfx.unlock(); sfx.play('click'); this.scene.start('Chapters'); });
    const bh = Math.min(84, h - 160);
    const play = button(this, x + w / 2, y + h - bh / 2 - 18, 'JOUER', go, { w: w - 40, h: bh, size: 36 });
    this.tweens.add({ targets: play, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}
