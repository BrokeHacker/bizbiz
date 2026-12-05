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
import { text, starfield, fadeIn, logo, button, panel, SECONDARY } from '../ui';
import { music } from '../music';
import { wallet, openShop, hearts } from './ShopScene';
import { wheelReady, today } from '../boosters';
import { liveAntennae } from '../antenna';
import { mosKey, claimable, TIERS, passTier, passState, XP_PER_TIER } from '../cosmetics';
import { avatarOf, account } from '../net/account';

/** Jour où la roue s'est déjà ouverte toute seule (évite de la rouvrir à chaque retour au menu). */
let wheelAuto = -1;

export class MenuScene extends Phaser.Scene {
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
    const mute = this.add.image(mv.x1 - 36, mv.y0 + 36, sfx.muted ? 'speaker_off' : 'speaker').setScale(1.2).setInteractive({ useHandCursor: true });
    wallet(this, mv.x1 - 150, mv.y0 + 36);
    hearts(this, mv.x1 - 300, mv.y0 + 36);
    mute.on('pointerup', () => { sfx.unlock(); sfx.toggleMute(); mute.setTexture(sfx.muted ? 'speaker_off' : 'speaker'); });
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
    p.rect(v.x0, 300, v.x1 - v.x0, v.y1 - 300, 0x0b0d1a, 0.92);
    const t = text(this, W / 2, 560, 'TOUCHE POUR COMMENCER', 26, T.gold);
    const hint = text(this, W / 2, 606, 'son conseillé', 15, T.dim);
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
   * Menu « Reprendre + cartes » : la mission en cours en grand avec JOUER,
   * les deux modes en ligne côte à côte, le Bzz Pass, puis trois raccourcis.
   */
  private layout() {
    // Sur les grands écrans, l'espace en plus agrandit les cartes et aère les blocs.
    const v = view(this), e = Math.max(0, v.y1 - v.y0 - 960);
    const gap = 26 + e * 0.08, ly = v.y0 + 112 + e * 0.06;
    // Logo compact, moustique qui volette à côté
    logo(this, W / 2 - 30, ly, 6);
    const mos = this.add.image(W / 2 + 196, ly - 6, mosKey('a', 2)).setScale(2.6); liveAntennae(this, mos);
    this.tweens.add({ targets: mos, y: ly - 18, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0;
    this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; mos.setTexture(mosKey(f % 2 ? 'b' : 'a', 2)); } });

    const rh = 250 + e * 0.18, ry = ly + 56;
    this.resume(30, ry, 540, rh);
    const my = ry + rh + gap, mh = 210 + e * 0.2;

    // Modes en ligne
    const brawl = this.tile(30, my, 262, mh, 0xff5d73, 0x3b1a2c, () => this.scene.start('Online', { mode: 'brawl' }));
    const bp = new Painter(this.add.graphics()); brawl.add(bp.g);
    bp.rrect(16, 16, 104, 30, 10, C.pink);
    brawl.add(text(this, 68, 31, 'NOUVEAU', 15, '#ffffff', { stroke: undefined, strokeThickness: 0 }));
    const hy = 56 + (mh - 112) / 2;
    const m1 = this.add.image(64, hy, mosKey('a', 2)).setScale(1.8), m2 = this.add.image(200, hy, mosKey('a', 2)).setScale(1.8).setFlipX(true).setTint(0xff9fb0);
    const vs = text(this, 132, hy, 'VS', 34, T.rose, { fontFamily: NUM });
    brawl.add([m1, m2, vs]);
    this.tweens.add({ targets: vs, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    brawl.add(text(this, 20, mh - 54, 'Bzzrawl!', 28, T.white).setOrigin(0, 0.5));
    brawl.add(text(this, 20, mh - 22, 'Bleus contre Roses', 15, '#ffc2cb').setOrigin(0, 0.5));

    const coop = this.tile(308, my, 262, mh, 0x7dffa8, 0x1a2a20, () => this.scene.start('Online', { mode: 'coop' }));
    const c1 = this.add.image(64, hy + 10, mosKey('a', 2)).setScale(1.8), c2 = this.add.image(200, hy + 10, mosKey('a', 2, 'classique')).setScale(1.8).setFlipX(true);
    const heart = text(this, 132, hy - 18, '♥', 30, T.green);
    coop.add([c1, c2, heart]);
    this.tweens.add({ targets: heart, y: hy - 26, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    coop.add(text(this, 20, mh - 54, 'Co-op', 28, T.white).setOrigin(0, 0.5));
    coop.add(text(this, 20, mh - 22, 'La campagne à deux', 15, '#bff5d2').setOrigin(0, 0.5));

    // Bzz Pass : progression du palier + récompenses à prendre
    const tier = passTier(), xp = passState().xp % XP_PER_TIER;
    const toClaim = TIERS.reduce((a, _, i) => a + (claimable(i, false) ? 1 : 0) + (claimable(i, true) ? 1 : 0), 0);
    const py = my + mh + gap;
    const pass = this.tile(30, py, 540, 84, toClaim ? C.gold : C.border, C.panel, () => { this.scene.launch('Pass', { from: 'Menu' }); this.scene.pause(); });
    pass.add(this.add.image(38, 42, 'crown').setScale(1.3));
    pass.add(text(this, 70, 42, 'BZZ PASS', 24, T.gold).setOrigin(0, 0.5));
    const full = tier >= TIERS.length;
    pass.add(text(this, 220, 28, full ? 'Saison terminée' : `Palier ${tier} / ${TIERS.length}`, 15, T.dim).setOrigin(0, 0.5));
    const pg = new Painter(this.add.graphics()); pass.add(pg.g);
    pg.rrect(220, 46, 170, 12, 6, C.border);
    pg.rrect(220, 46, Math.max(12, 170 * (full ? 1 : xp / XP_PER_TIER)), 12, 6, C.gold);
    const pillTxt = toClaim ? `${toClaim} à prendre` : 'Voir ›';
    const pill = text(this, 0, 42, pillTxt, 16, toClaim ? '#ffffff' : T.dim, toClaim ? { stroke: undefined, strokeThickness: 0 } : {});
    const pw = pill.width + 26; pill.x = 520 - pw / 2;
    if (toClaim) { pg.rrect(520 - pw, 26, pw, 32, 12, C.pink); this.tweens.add({ targets: pill, scale: 1.1, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
    pass.add(pill);

    // Raccourcis
    const sy = py + 84 + gap, sw = 170, sh = 100 + e * 0.04;
    const shop = this.tile(30, sy, sw, sh, C.border, C.panel, () => openShop(this, 'gems'));
    shop.add(this.add.image(sw / 2, 40, 'globule').setScale(1.4));
    shop.add(text(this, sw / 2, 78, 'Boutique', 18, T.white));
    const style = this.tile(215, sy, sw, sh, C.border, C.panel, () => openShop(this, 'style'));
    // Moustique équipé, en petit (même taille que les autres icônes), qui bat des ailes.
    const sm = this.add.image(sw / 2 - 4, 36, mosKey('a', 2)).setScale(1.35); style.add(sm); liveAntennae(this, sm);
    let sf = 0; this.time.addEvent({ delay: 90, loop: true, callback: () => { sf++; sm.setTexture(mosKey(sf % 2 ? 'b' : 'a', 2)); } });
    style.add(text(this, sw / 2, 78, 'Style', 18, T.white));
    const ready = wheelReady();
    const wheel = this.tile(400, sy, sw, sh, ready ? C.gold : C.border, C.panel, () => { this.scene.launch('Wheel', { from: 'Menu' }); this.scene.pause(); });
    const wg = new Painter(this.add.graphics()); wheel.add(wg.g);
    const WC = [0xff5d73, 0xffd166, 0x9be7ff, 0x7dffa8];
    wg.circle(sw / 2, 40, 22, C.ink);
    for (let i = 0; i < 4; i++) wg.g.fillStyle(WC[i]).slice(sw / 2, 40, 19, i * Math.PI / 2, (i + 1) * Math.PI / 2).fillPath();
    wg.circle(sw / 2, 40, 5, C.ink);
    wheel.add(text(this, sw / 2, 78, 'Roue du jour', 18, T.white));
    if (ready) {
      wg.rrect(sw - 66, -12, 74, 26, 10, C.pink);
      wheel.add(text(this, sw - 29, 1, 'PRÊTE', 14, '#ffffff', { stroke: undefined, strokeThickness: 0 }));
      this.tweens.add({ targets: wheel, scale: 1.04, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  /** Grande carte « Reprendre » : la prochaine mission de la campagne, JOUER en un geste. */
  private resume(x: number, y: number, w: number, h: number) {
    const cur = CAMPAIGN.find(l => !isDone(l.id) && levelOpen(l, save.stars)) || null;
    const go = () => cur ? this.scene.start('Brief', { id: cur.id }) : this.scene.start('Chapters');
    const card = this.tile(x, y, w, h, C.gold, 0x221d40, go);
    const ch = cur ? CHAPTERS[cur.ch! - 1] : null;
    card.add(text(this, 26, 34, cur ? 'REPRENDRE' : 'CAMPAGNE SOLO', 16, T.gold).setOrigin(0, 0.5));
    card.add(text(this, 26, 74, cur ? `Mission ${cur.num} · ${cur.name}` : 'Campagne terminée !', 26, T.white, { align: 'left', wordWrap: { width: 340 } }).setOrigin(0, 0.5));
    card.add(text(this, 26, 112, ch ? `Chapitre ${ch.id} · ${ch.name}` : 'Va chercher les 3 ★ partout', 16, T.dim).setOrigin(0, 0.5));
    const icon = this.add.image(486, 112, cur?.icon && this.textures.exists(cur.icon) ? cur.icon : 'drop').setScale(2.2).setAlpha(0.9);
    card.add(icon);
    this.tweens.add({ targets: icon, angle: { from: -6, to: 6 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Étoiles de la campagne
    const total = starsTotal(save.stars);
    card.add(this.add.image(36, h - 60, 'star').setScale(0.7));
    card.add(text(this, 56, h - 60, `${total} / 150 étoiles`, 16, T.white).setOrigin(0, 0.5));
    const g = new Painter(this.add.graphics()); card.add(g.g);
    g.rrect(26, h - 38, 220, 12, 6, C.border);
    g.rrect(26, h - 38, Math.max(12, 220 * total / 150), 12, 6, C.gold);
    // Lien vers la carte des chapitres
    const map = text(this, w - 22, 34, 'Carte ›', 17, T.sky).setOrigin(1, 0.5);
    card.add(map);
    map.setInteractive({ useHandCursor: true }).on('pointerup', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); sfx.unlock(); sfx.play('click'); this.scene.start('Chapters'); });
    const play = button(this, x + w - 126, y + h - 64, 'JOUER', go, { w: 200, h: 74, size: 34 });
    this.tweens.add({ targets: play, scale: 1.05, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Tuile cliquable (contour + ombre) ; renvoie un container où ajouter le contenu, en coordonnées locales. */
  private tile(x: number, y: number, w: number, h: number, edge: number, fill: number, onTap: () => void) {
    const c = this.add.container(x, y);
    const g = this.add.graphics(), p = new Painter(g);
    const draw = (down: boolean) => {
      g.clear();
      p.rrect(-3, -3, w + 6, h + 12, 18, C.ink);
      p.rrect(0, 6, w, h, 15, edge, 0.55);
      p.rrect(0, down ? 4 : 0, w, h, 15, edge);
      p.rrect(3, (down ? 4 : 0) + 3, w - 6, h - 6, 13, down ? Phaser.Display.Color.IntegerToColor(fill).lighten(6).color : fill);
    };
    draw(false);
    c.add(g);
    const z = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    c.add(z);
    z.on('pointerdown', () => draw(true));
    z.on('pointerout', () => draw(false));
    z.on('pointerup', () => { draw(false); sfx.unlock(); sfx.play('click'); onTap(); });
    return c;
  }
}
