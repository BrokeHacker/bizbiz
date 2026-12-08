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
import { prologueState } from './PrologueScene';
import { liveAntennae } from '../antenna';
import { mosquitoHover } from '../hover';
import { OUT, PAL, RARP, type Pal, hd, card3, gbtn, gbar, chip, ribbon, badge, fit, softTex, shine } from '../ui3';
import { statIcon } from './ChampionsScene';
import { mosKey, mosTex, claimable, TIERS, passTier, passState, XP_PER_TIER, equipped, item, HD_CHAMPS } from '../cosmetics';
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
    (HD_CHAMPS[avatarOf()] && this.textures.exists(HD_CHAMPS[avatarOf()].tex) ? fit(this.add.image(px, py, HD_CHAMPS[avatarOf()].tex), 40) : this.add.image(px, py, mosKey('a', 2, avatarOf())).setScale(0.85));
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
    return; // plus d'ouverture automatique : le cadre de la carte clignote à la place
    if (!wheelReady() || wheelAuto === today()) return;
    wheelAuto = today();
    this.time.delayedCall(7000, () => { if (this.scene.isActive() && !this.scene.isPaused()) { this.scene.launch('Wheel', { from: 'Menu' }); this.scene.pause(); } });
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

  /** Carte de menu en relief, couleur propre, avec appui (s'enfonce) et halo. */
  private nav(x: number, y: number, w: number, h: number, p: Pal, onTap: () => void, face = 0x4a3fb0, band = true) {
    const c = this.add.container(x + w / 2, y + h / 2), g = this.add.graphics();
    card3(g, -w / 2, -h / 2, w, h, p, { face, r: 18 }); c.add(g);
    // Bande de couleur en haut de carte (repère visuel par fonction)
    const tg = this.add.graphics(); if (band) tg.fillStyle(p[0], 0.22).fillRoundedRect(-w / 2 + 6, -h / 2 + 6, w - 12, h * 0.42, { tl: 14, tr: 14, bl: 0, br: 0 }); c.add(tg);
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.95, duration: 70 }));
    c.on('pointerout', () => this.tweens.add({ targets: c, scale: 1, duration: 120 }));
    c.on('pointerup', () => { this.tweens.add({ targets: c, scale: 1, duration: 120, ease: 'Back.out' }); sfx.unlock(); sfx.play('click'); onTap(); });
    return c;
  }

  /** Écrin rond pour l'icône d'une carte, avec lueur colorée. */
  private gem(c: Phaser.GameObjects.Container, x: number, y: number, r: number, col: number) {
    const gl = this.add.image(x, y, 'ch_glow').setTint(col).setDisplaySize(r * 3.4, r * 3.4).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD);
    const g = this.add.graphics();
    g.fillStyle(OUT).fillCircle(x, y + 2, r + 3).fillStyle(0x221c5c).fillCircle(x, y + 2, r).fillStyle(0x2f2777).fillCircle(x, y, r - 2);
    g.fillStyle(col, 0.35).fillCircle(x, y, r - 6);
    c.add([gl, g]);
    this.tweens.add({ targets: gl, alpha: 0.3, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /**
   * Accueil en paysage, façon Brawl Stars :
   * raccourcis à gauche, champion équipé au centre (sur son socle), modes + JOUER à droite.
   */
  private layout() {
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, B = v.y1;
    softTex(this);
    const top = Y0 + 70, lw = 214, rw = Math.min(390, Math.max(340, (R - L) * 0.34));
    const rx = R - rw, cx = (L + lw + rx) / 2;
    let k = 0; const enter = (o: Phaser.GameObjects.Container, dx: number) => {
      const x0 = o.x; o.x += dx; o.alpha = 0;
      this.tweens.add({ targets: o, x: x0, alpha: 1, duration: 360, delay: 60 * k++, ease: 'Back.out' });
    };

    // ----- Colonne de gauche : Boutique, Champions, Roue, Pass -----
    const n = 4, gp = 14, th = (B - 14 - top - gp * (n - 1)) / n, mid = 0;
    const ty = (i: number) => top + i * (th + gp);
    const ix = -lw / 2 + 38, tx = -lw / 2 + 74;
    const lines = (c: Phaser.GameObjects.Container, t1: string, t2: string, c2 = '#d9d3ff') => {
      c.add(hd(this, tx, mid - 11, t1, 19).setOrigin(0, 0.5));
      c.add(text(this, tx, mid + 13, t2, 13, c2, { align: 'left', wordWrap: { width: lw - 84 } }).setOrigin(0, 0.5));
    };
    const shop = this.nav(L, ty(0), lw, th, PAL.yellow, () => openShop(this, 'gems'));
    this.gem(shop, ix, mid, 24, 0xffcc33);
    const gl = fit(this.add.image(ix, mid, 'globule'), 40); shop.add(gl);
    this.tweens.add({ targets: gl, scale: gl.scale * 1.12, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    lines(shop, 'Boutique', 'Bzz, Bzzlood, offres');
    enter(shop, -60);

    const nUp = ownedChamps().filter(id => !canUpgrade(id)).length;
    const champ = this.nav(L, ty(1), lw, th, PAL.purple, () => this.scene.start('Champions'));
    this.gem(champ, ix, mid, 24, 0xb38cff);
    const cm = fit(this.add.image(ix, mid, mosTex(this, 'a', 2)), 46); champ.add(cm); liveAntennae(this, cm);
    mosquitoHover(this, cm, equipped('skin'), 2);
    lines(champ, 'Champions', nUp ? `${nUp} à améliorer !` : `${ownedChamps().length} / ${CHAMPIONS().length} débloqués`, nUp ? '#7dffa8' : '#d9d3ff');
    if (nUp) this.badge(champ, lw, th, '↑');
    enter(champ, -60);

    const ready = wheelReady();
    const wheel = this.nav(L, ty(2), lw, th, PAL.blue, () => { this.scene.launch('Wheel', { from: 'Menu' }); this.scene.pause(); });
    this.gem(wheel, ix, mid, 24, 0x3ea2ff);
    const wg = this.add.graphics(), WC = [0xff5d73, 0xffd166, 0x3ea2ff, 0x5fd63b];
    wg.fillStyle(OUT).fillCircle(0, 0, 21);
    for (let i = 0; i < 4; i++) wg.fillStyle(WC[i]).slice(0, 0, 18, i * Math.PI / 2, (i + 1) * Math.PI / 2).fillPath();
    wg.fillStyle(OUT).fillCircle(0, 0, 5).fillStyle(0xffffff).fillCircle(0, 0, 2.5);
    wg.setPosition(ix, mid); wheel.add(wg);
    this.tweens.add({ targets: wg, angle: 360, duration: ready ? 2600 : 14000, repeat: -1 });
    lines(wheel, 'Roue du jour', ready ? '1 tour gratuit !' : 'Reviens demain', ready ? '#7dffa8' : '#d9d3ff');
    if (ready) {
      // Cadre doré bien visible : halo + double trait + léger battement de la carte
      const halo = this.add.image(0, 0, 'ch_glow').setTint(0xffd23f).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(lw * 1.5, th * 1.9).setAlpha(0);
      wheel.addAt(halo, 0);
      const fr = this.add.graphics();
      fr.lineStyle(10, 0xffe14a, 1).strokeRoundedRect(-lw / 2 - 5, -th / 2 - 5, lw + 10, th + 10, 22);
      fr.lineStyle(3, 0xffffff, 1).strokeRoundedRect(-lw / 2 - 1, -th / 2 - 1, lw + 2, th + 2, 19);
      fr.setAlpha(0); wheel.add(fr);
      this.tweens.add({ targets: [fr, halo], alpha: { from: 0, to: 1 }, duration: 380, hold: 260, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: wheel, scaleX: 1.04, scaleY: 1.04, duration: 640, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.badge(wheel, lw, th, '!'); // ajouté en dernier : au premier plan, devant le cadre
    }
    enter(wheel, -60);

    const tier = passTier(), xp = passState().xp % XP_PER_TIER, full = tier >= TIERS.length;
    const toClaim = TIERS.reduce((a, _, i) => a + (claimable(i, false) ? 1 : 0) + (claimable(i, true) ? 1 : 0), 0);
    const pass = this.nav(L, ty(3), lw, th, PAL.red, () => { this.scene.launch('Pass', { from: 'Menu' }); this.scene.pause(); });
    this.gem(pass, ix, mid, 24, 0xff5166);
    const cr = fit(this.add.image(ix, mid, 'crown'), 38); pass.add(cr);
    this.tweens.add({ targets: cr, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    pass.add(hd(this, tx, mid - 14, 'Bzz Pass', 19).setOrigin(0, 0.5));
    const pg = this.add.graphics(); pass.add(pg);
    gbar(pg, tx, mid + 2, lw / 2 - 16 - tx, 12, full ? 1 : xp / XP_PER_TIER, 0xffcc33);
    pass.add(text(this, tx, mid + 26, toClaim ? `${toClaim} récompense${toClaim > 1 ? 's' : ''} !` : full ? 'Saison terminée' : `Palier ${tier} / ${TIERS.length}`, 12, toClaim ? '#7dffa8' : '#ffd0d6').setOrigin(0, 0.5));
    if (toClaim) this.badge(pass, lw, th, String(toClaim));
    enter(pass, -60);

    // ----- Centre : logo + champion équipé sur son socle (tap → Champions) -----
    logo(this, cx, Y0 + 40, 2.4);
    const id = equipped('skin'), lvl = level(id), p = RARP[item(id, 'skin')?.rarity ?? 'base'];
    const ADD = Phaser.BlendModes.ADD, cy = Y0 + (B - Y0) * 0.37, stp0 = cy + 84, base = stp0 + 8;
    const glow = this.add.image(cx, cy, 'ch_glow').setTint(p[0]).setDisplaySize(440, 340).setAlpha(0.5).setBlendMode(ADD);
    const rays = this.add.image(cx, cy, 'ch_rays').setTint(p[2]).setDisplaySize(460, 460).setAlpha(0.35).setBlendMode(ADD);
    this.tweens.add({ targets: rays, angle: 360, duration: 60000, repeat: -1 });
    this.tweens.add({ targets: glow, alpha: 0.32, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const s = this.add.graphics(), sw = 172, sh = 34, stp = stp0;
    s.fillStyle(0x000000, 0.35).fillEllipse(cx, base + 16, sw + 30, 22);
    s.fillStyle(OUT).fillEllipse(cx, base + 8, sw + 8, sh + 8).fillRect(cx - sw / 2 - 4, stp, sw + 8, 12).fillEllipse(cx, stp, sw + 8, sh + 8);
    s.fillStyle(p[1]).fillEllipse(cx, base + 8, sw, sh).fillRect(cx - sw / 2, stp, sw, 12);
    s.fillStyle(0xffffff, 0.16).fillRect(cx - sw * 0.42, stp + 2, sw * 0.14, 10);
    s.fillStyle(p[0]).fillEllipse(cx, stp, sw, sh).fillStyle(p[2], 0.85).fillEllipse(cx, stp - 2, sw - 16, sh - 12).fillStyle(p[0]).fillEllipse(cx, stp + 1, sw - 30, sh - 18);
    const beam = this.add.image(cx, stp - 2, 'ch_beam').setOrigin(0.5, 1).setTint(p[2]).setDisplaySize(160, 170).setAlpha(0.3).setBlendMode(ADD);
    this.tweens.add({ targets: beam, alpha: 0.15, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.time.addEvent({ delay: 300, loop: true, callback: () => {
      const d = this.add.rectangle(cx + Phaser.Math.Between(-60, 60), stp - 4, 4, 4, p[2], 0.9).setBlendMode(ADD).setDepth(1);
      this.tweens.add({ targets: d, y: stp - Phaser.Math.Between(70, 130), alpha: 0, duration: Phaser.Math.Between(1300, 2000), onComplete: () => d.destroy() });
    } });
    const shd = this.add.ellipse(cx, stp + 2, 110, 16, 0x000000, 0.4).setDepth(1);
    this.tweens.add({ targets: shd, scaleX: 0.78, alpha: 0.2, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const big = fit(this.add.image(cx, cy - 4, mosTex(this, 'a', 2)), 192).setDepth(2); liveAntennae(this, big);
    const bs = big.scale; big.setScale(0); this.tweens.add({ targets: big, scale: bs, duration: 420, delay: 200, ease: 'Back.out' });
    mosquitoHover(this, big, id, 5);
    let f = 0;
    this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; big.setTexture(mosTex(this, f % 2 ? 'b' : 'a', 2)); } });
    // « z » qui s'échappent : signature Patrick's Gang
    this.time.addEvent({ delay: 1400, loop: true, callback: () => {
      const z = hd(this, cx + Phaser.Math.Between(40, 90), cy - 60, 'z', Phaser.Math.Between(14, 22), '#d9d3ff').setDepth(3);
      this.tweens.add({ targets: z, x: z.x + 30, y: z.y - 60, alpha: 0, angle: 20, duration: 1800, onComplete: () => z.destroy() });
    } });
    // Plaque du champion : niveau + nom, rôle, puis les 3 stats en jauges segmentées animées
    const ny = base + 56;
    const nm = hd(this, cx + 16, ny, champName(id), 28).setDepth(3);
    const lb = badge(this, 0, 0, String(lvl), 0x8c60ff, 17); lb.g.setPosition(nm.x - nm.width / 2 - 24, ny).setDepth(3); lb.t.setPosition(nm.x - nm.width / 2 - 24, ny - 1).setDepth(3);
    const rc = chip(this, cx, ny + 44, `${(ROLE[id] || 'Équilibré').toUpperCase()} · NIV. ${lvl} / 9`, p as Pal, 11); rc.g.setDepth(3); rc.t.setDepth(3);
    const sw2 = Math.min(330, rx - L - lw - 60), sx0 = cx - sw2 / 2, SEG = 12, rowH = Math.min(34, (B - 8 - (ny + 100)) / 3);
    (['spd', 'pow', 'res'] as StatId[]).forEach((st, i) => {
      const y = ny + 102 + i * rowH, col = STAT_COL[st], fr = statFrac(stat(id, st)), dk = Phaser.Display.Color.IntegerToColor(col).darken(35).color;
      const bx = sx0 + 34, bw = sw2 - 34 - 52, bh = 14, sgW = (bw - (SEG - 1) * 3) / SEG;
      const tg = this.add.graphics().setDepth(3), fg = this.add.graphics().setDepth(3), ig = this.add.graphics().setDepth(4);
      // Piste en creux
      tg.fillStyle(OUT).fillRoundedRect(bx - 4, y - bh / 2 - 4, bw + 8, bh + 8, 8).fillStyle(0x1a1550).fillRoundedRect(bx - 1, y - bh / 2 - 1, bw + 2, bh + 2, 6);
      for (let k = 0; k < SEG; k++) tg.fillStyle(0x2a2270).fillRect(bx + k * (sgW + 3), y - bh / 2 + 1, sgW, bh - 2);
      statIcon(ig, st, 0, 0, col); ig.setPosition(sx0 + 14, y).setScale(1.15);
      const val = hd(this, sx0 + sw2, y, '0', 17, '#' + col.toString(16).padStart(6, '0')).setOrigin(1, 0.5).setDepth(4);
      const o = { f: 0 }, target = stat(id, st);
      const draw = () => {
        fg.clear(); const on = o.f * SEG;
        for (let k = 0; k < SEG; k++) {
          const a = Math.max(0, Math.min(1, on - k)); if (a <= 0) break;
          const x = bx + k * (sgW + 3), w = sgW * a;
          fg.fillStyle(dk).fillRect(x, y - bh / 2 + 1, w, bh - 2).fillStyle(col).fillRect(x, y - bh / 2 + 1, w, bh - 6).fillStyle(0xffffff, 0.45).fillRect(x, y - bh / 2 + 2, w, 3);
        }
        val.setText(String(Math.round(target * o.f / Math.max(fr, 0.001))));
      };
      this.tweens.add({ targets: o, f: fr, duration: 700, delay: 350 + i * 140, ease: 'Cubic.out', onUpdate: draw, onComplete: () => {
        draw(); this.tweens.add({ targets: val, scale: 1.3, duration: 110, yoyo: true });
        // Étincelle qui parcourt la jauge de temps en temps
        const sp = this.add.rectangle(bx, y, 6, bh - 2, 0xffffff, 0.8).setDepth(4).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: sp, x: bx + bw * fr, alpha: { from: 0.9, to: 0 }, duration: 600, repeat: -1, repeatDelay: 2600 + i * 400, delay: i * 300 });
      } });
      this.tweens.add({ targets: ig, scale: { from: 0, to: 1.15 }, duration: 300, delay: 300 + i * 140, ease: 'Back.out' });
    });
    this.add.zone(cx, cy, 300, 260).setInteractive({ useHandCursor: true }).on('pointerup', () => {
      sfx.unlock(); sfx.play('click');
      this.tweens.add({ targets: big, angle: { from: -12, to: 12 }, duration: 80, yoyo: true, repeat: 2, onComplete: () => this.scene.start('Champions') });
    });

    // ----- Droite : modes en ligne, puis la mission en cours avec JOUER -----
    const mw = (rw - 14) / 2, mh = 146;
    const brawl = this.nav(rx, top, mw, mh, PAL.red, () => this.scene.start('Online', { mode: 'brawl' }), 0x5a2f8a);
    const by0 = -mh / 2;
    const nb = chip(this, -mw / 2 + 52, by0 + 18, 'NOUVEAU', PAL.red, 11); brawl.add([nb.g, nb.t]);
    this.tweens.add({ targets: [nb.g, nb.t], scale: 1.08, duration: 500, yoyo: true, repeat: -1 });
    const hy = by0 + 66;
    brawl.add(this.add.image(0, hy, 'ch_glow').setTint(0xff5166).setDisplaySize(mw * 1.1, 110).setAlpha(0.5).setBlendMode(ADD));
    const m1 = fit(this.add.image(-48, hy, mosTex(this, 'a', 2)), 64), m2 = fit(this.add.image(48, hy, mosTex(this, 'a', 2)), 64).setFlipX(true).setTint(0xff9fb0);
    const vs = hd(this, 0, hy, 'VS', 30, '#ffe27a');
    brawl.add([m1, m2, vs]);
    this.tweens.add({ targets: m1, x: -40, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: m2, x: 40, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: vs, scale: 1.18, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    brawl.add(hd(this, -mw / 2 + 14, mh / 2 - 38, 'Bzzrawl!', 22).setOrigin(0, 0.5));
    brawl.add(text(this, -mw / 2 + 14, mh / 2 - 16, 'Bleus contre Roses', 12, '#ffc2cb').setOrigin(0, 0.5));
    enter(brawl, 60);

    const coop = this.nav(rx + mw + 14, top, mw, mh, PAL.green, () => this.scene.start('Online', { mode: 'coop' }), 0x2f5a78);
    coop.add(this.add.image(0, hy, 'ch_glow').setTint(0x5fd63b).setDisplaySize(mw * 1.1, 110).setAlpha(0.45).setBlendMode(ADD));
    const c1 = fit(this.add.image(-46, hy + 4, mosTex(this, 'a', 2)), 60), c2 = fit(this.add.image(46, hy + 4, mosTex(this, 'a', 2, 'classique')), 60).setFlipX(true);
    const heart = fit(this.add.image(0, hy - 10, 'heart'), 30);
    coop.add([c1, c2, heart]);
    this.tweens.add({ targets: heart, y: hy - 18, scale: heart.scale * 1.15, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    coop.add(hd(this, -mw / 2 + 14, mh / 2 - 38, 'Co-op', 22).setOrigin(0, 0.5));
    coop.add(text(this, -mw / 2 + 14, mh / 2 - 16, 'La campagne à deux', 12, '#bff5d2').setOrigin(0, 0.5));
    enter(coop, 60);

    const ry = top + mh + 22;
    this.resume(rx, ry, rw, B - 14 - ry, enter);
  }

  /** Pastille qui pulse en haut à droite d'une carte. */
  private badge(c: Phaser.GameObjects.Container, w: number, h: number, s: string) {
    const b = badge(this, 0, 0, s, 0xff3b55, 13); c.add([b.g, b.t]);
    b.g.setPosition(w / 2 - 6, -h / 2 + 4); b.t.setPosition(w / 2 - 6, -h / 2 + 3);
    this.tweens.add({ targets: [b.g, b.t], scale: 1.15, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Carte « Reprendre » : la prochaine mission de la campagne, gros bouton JOUER. */
  private resume(x: number, y: number, w: number, h: number, enter: (o: Phaser.GameObjects.Container, dx: number) => void) {
    const cur = CAMPAIGN.find(l => !isDone(l.id) && levelOpen(l, save.stars)) || null;
    const go = () => cur ? this.scene.start('Brief', { id: cur.id }) : this.scene.start('Chapters');
    const card = this.nav(x, y, w, h, PAL.yellow, go, 0x3d3399, false);
    const X = -w / 2, Y = -h / 2, ch = cur ? CHAPTERS[cur.ch! - 1] : null, bh = Math.min(72, h * 0.34);
    // En-tête : ce qu'on reprend + accès à la carte
    card.add(hd(this, X + 18, Y + 27, cur ? 'REPRENDRE' : 'CAMPAGNE', 15, '#ffe27a').setOrigin(0, 0.5));
    if (ch) card.add(text(this, X + 18 + 96, Y + 24, `Chapitre ${ch.id} · ${ch.name}`, 12, '#d9d3ff').setOrigin(0, 0.5).setY(Y + 27));
    const map = gbtn(this, X + w - 54, Y + 27, 80, 28, 'CARTE ›', PAL.blue, () => this.scene.start('Chapters'), 13);
    map.c.on('pointerup', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e?.stopPropagation?.());
    card.add(map.c);
    // Fiche mission dans un écrin : icône, nom, accroche, étoiles
    const wy = Y + 50, wh = h - bh - 50 - 28, wg = this.add.graphics(); card.add(wg);
    wg.fillStyle(OUT).fillRoundedRect(X + 12, wy - 2, w - 24, wh + 4, 16).fillStyle(0x221c5c).fillRoundedRect(X + 14, wy, w - 28, wh, 14).fillStyle(0x2f2777).fillRoundedRect(X + 14, wy + 4, w - 28, wh - 4, 14);
    const icx = X + 14 + Math.min(54, wh / 2), icy = wy + wh / 2;
    this.gem(card, icx, icy, Math.min(36, wh / 2 - 8), 0xffcc33);
    const icon = fit(this.add.image(icx, icy, cur?.icon && this.textures.exists(cur.icon) ? cur.icon : 'drop'), Math.min(54, wh - 30));
    card.add(icon);
    this.tweens.add({ targets: icon, angle: { from: -8, to: 8 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const tx = icx + Math.min(54, wh / 2) + 4, tw = X + w - 24 - tx;
    const nm = hd(this, tx, icy - 30, cur ? `Mission ${cur.num} · ${cur.name}` : 'Campagne terminée !', 19, '#ffffff', { align: 'left' }).setOrigin(0, 0.5);
    if (nm.width > tw) nm.setScale(tw / nm.width); card.add(nm);
    if (cur && wh > 96) card.add(text(this, tx, icy - 14, `« ${cur.pitch} »`, 12, '#9de8ff', { align: 'left', wordWrap: { width: tw } }).setOrigin(0, 0));
    const got = cur ? save.stars[cur.id] || 0 : 3, sy = icy + 26;
    for (let i = 0; i < 3; i++) {
      const st = fit(this.add.image(tx + 14 + i * 34, sy, 'star'), 30); card.add(st); if (i >= got) st.setTint(0x7069b8);
      if (i >= got) this.tweens.add({ targets: st, scale: st.scale * 1.12, duration: 500, delay: i * 160, yoyo: true, repeat: -1, repeatDelay: 1400 });
    }
    const total = starsTotal(save.stars);
    const sc = chip(this, X + w - 24 - 46, sy, `★ ${total} / 150`, PAL.purple, 12); card.add([sc.g, sc.t]);
    const play = gbtn(this, 0, Y + h - bh / 2 - 16, w - 36, bh, 'JOUER', PAL.green, go, 38);
    card.add(play.c);
    this.tweens.add({ targets: play.c, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(x + 18, y + h - bh - 16 - 3, w - 36, bh, 16);
    shine(this, mk.createGeometryMask(), x + 18, y + h - bh - 19, w - 36, bh, 2400);
    enter(card, 60);
  }
}
