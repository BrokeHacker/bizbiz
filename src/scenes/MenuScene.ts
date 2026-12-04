import Phaser from 'phaser';
import { W, C, T } from '../config';
import { LEVELS, INFINITE, unlocked, makeEpidemic, dailyNum, prepare, type Level, type LvData } from '../data/levels';
import { starsTotal } from '../data/campaign';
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
import { mosKey, claimable, TIERS } from '../cosmetics';
import { avatarOf, account } from '../net/account';

/** Jour où la roue s'est déjà ouverte toute seule (évite de la rouvrir à chaque retour au menu). */
let wheelAuto = -1;

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    this.events.off('shopClosed');
    sfx.buzz(0);
    responsiveMenu(this); fadeIn(this); starfield(this); music.play();

    const mos = this.add.image(W / 2, 120, mosKey('a', 2)).setScale(4);
    this.tweens.add({ targets: mos, y: 104, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let f = 0;
    this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; mos.setTexture(mosKey(f % 2 ? 'b' : 'a', 2)); mos.x = W / 2 + Math.sin(f * 0.3) * 18; } });

    logo(this, W / 2, 208);
    text(this, W / 2, 266, 'Tu es un moustique. Ils veulent dormir.', 19, T.dim);

    const Y0 = 304, DY = 112;
    const total = starsTotal(save.stars);
    this.card(Y0, { ...INFINITE, icon: 'star' }, { id: '__campaign' }, 'Campagne', '50 missions · 5 chapitres · 15 lieux', true, -1, '', ['Étoiles', `${total}/150`]);
    this.card(Y0 + DY, INFINITE, { id: 'inf' }, INFINITE.name, INFINITE.pitch, true, -1, 'gold', save.best ? ['Record', save.best.toLocaleString('fr-FR')] : null);
    const epi = makeEpidemic({ seed: 1 });
    this.card(Y0 + 2 * DY, epi, { id: 'epi' }, 'Épidémie', '8 dormeurs. Contamine tout l\'immeuble.', true, save.stars.epi || 0, 'green');
    const n = dailyNum(), played = save.daily.n === n;
    this.card(Y0 + 3 * DY, { ...epi, icon: 'germ' }, { id: 'daily' }, `Souche du jour #${n}`, played ? 'Même partie pour tout le monde. Bats tes potes.' : 'Nouvelle souche ! Même partie pour tous.', true, -1, 'pink',
      played ? ['Ton score', save.daily.best.toLocaleString('fr-FR')] : ['', 'NOUVEAU'], !played);

    // Boutique et roue du jour
    button(this, W / 2 - 128, 760, 'Boutique', () => openShop(this, 'gems'), { w: 230, h: 54, size: 19, ...SECONDARY, icon: 'globule', iconScale: 0.9 });
    const ready = wheelReady();
    const wb = button(this, W / 2 + 128, 760, ready ? 'Roue du jour !' : 'Roue du jour', () => { this.scene.launch('Wheel', { from: 'Menu' }); this.scene.pause(); }, ready ? { w: 230, h: 54, size: 19, fill: 0xff5d73, shadow: 0xa8304a, color: '#fdf6e3' } : { w: 230, h: 54, size: 19, ...SECONDARY });
    if (ready) this.tweens.add({ targets: wb, scale: 1.06, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Style (cosmétiques) et Bzz Pass
    button(this, W / 2 - 128, 830, 'Style', () => openShop(this, 'style'), { w: 230, h: 54, size: 19, ...SECONDARY });
    const toClaim = TIERS.some((_, i) => claimable(i, false) || claimable(i, true));
    const pb = button(this, W / 2 + 128, 830, toClaim ? 'Bzz Pass !' : 'Bzz Pass', () => { this.scene.launch('Pass', { from: 'Menu' }); this.scene.pause(); }, { w: 230, h: 54, size: 19, fill: 0xffd166, shadow: 0xb08a2a });
    if (toClaim) this.tweens.add({ targets: pb, scale: 1.06, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.events.on('shopClosed', () => this.scene.restart());
    text(this, W / 2, 900, view(this).touch ? 'Glisse pour voler · PIQUER pour piquer' : 'La souris guide le moustique · Clic (ou Espace) pour piquer', 15, T.dim);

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

  private card(y: number, L: Level, data: LvData, title: string, sub: string, ok: boolean, stars: number, tone: '' | 'gold' | 'green' | 'pink' = '', right: [string, string] | null = null, pulse = false) {
    const x = 40, w = W - 80, h = 84;
    const TONES = { '': [0x0e0c20, C.panel, C.panel2], gold: [0x5a4a1a, 0x2a2412, 0x3b3216], green: [0x2f4a1f, 0x1a2a14, 0x26391c], pink: [0x5a1f35, 0x2a1220, 0x3b1a2c] };
    const [edge, base, hov] = TONES[tone];
    const g = this.add.graphics(); const p = new Painter(g);
    const draw = (hover: boolean) => {
      g.clear();
      p.rrect(x - 3, y - 3, w + 6, h + 12, 15, C.ink);
      p.rrect(x, y, w, h + 6, 12, edge);
      p.rrect(x, y, w, h, 12, !ok ? 0x141226 : hover ? hov : base);
      p.rrect(x + 3, y + 3, w - 6, 3, 2, 0xffffff, ok ? 0.08 : 0.03);
    };
    draw(false);
    const tex = this.textures.get(ok ? L.icon : 'lock').getSourceImage() as HTMLCanvasElement;
    this.add.image(x + 44, y + h / 2, ok ? L.icon : 'lock').setScale(Math.min(1.5, 44 / Math.max(tex.width, tex.height))).setAlpha(ok ? 1 : 0.7);
    text(this, x + 86, y + 28, title, 20, ok ? T.white : '#6b6596', { align: 'left' }).setOrigin(0, 0.5);
    text(this, x + 86, y + 58, sub, 14, ok ? T.dim : '#55507a', { align: 'left', wordWrap: { width: w - 230 } }).setOrigin(0, 0.5);
    if (stars >= 0) for (let i = 0; i < 3; i++) this.add.image(x + w - 84 + i * 30, y + h / 2, i < stars ? 'star' : 'star_off').setScale(0.8);
    if (right) {
      if (right[0]) text(this, x + w - 20, y + 28, right[0], 13, T.dim).setOrigin(1, 0.5);
      const r = text(this, x + w - 20, y + (right[0] ? 56 : h / 2), right[1], right[0] ? 20 : 18, right[0] ? T.gold : T.pink).setOrigin(1, 0.5);
      if (pulse) this.tweens.add({ targets: r, scale: 1.12, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    if (!ok) return;
    const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true)); zone.on('pointerout', () => draw(false));
    zone.on('pointerup', () => { sfx.unlock(); sfx.play('click'); if (data.id === '__campaign') this.scene.start('Chapters'); else this.scene.start('Brief', prepare(data)); });
  }
}
