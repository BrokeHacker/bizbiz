import Phaser from 'phaser';
import { W, C, T } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { bz, text, starfield, fadeIn, logo, button, panel, SECONDARY } from '../ui';
import { field, type Field } from '../domInput';
import { save, persist } from '../save';
import { mosKey } from '../cosmetics';
import { liveAntennae } from '../antenna';
import { account, signIn, signUp, oauth, resetPassword, playAsGuest, useCloud, keepLocal, summary, pushNow, NetError } from '../net/account';

type Mode = 'login' | 'signup';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Connexion : Apple, Google, ou email + mot de passe. On peut aussi jouer sans compte
 * (Apple refuse les jeux qui imposent un compte pour jouer).
 */
export class AuthScene extends Phaser.Scene {
  private mode: Mode = 'login';
  private next = 'Menu';
  private busy = false;
  private email!: Field; private pw!: Field;
  private msg!: Phaser.GameObjects.Text;
  private kept = { email: '', pw: '' };
  landscapeReady = true;
  constructor() { super('Auth'); }

  init(d: { mode?: Mode; next?: string; email?: string }) {
    this.mode = d.mode || 'login'; this.next = d.next || 'Menu'; this.busy = false;
    this.kept = { email: d.email ?? this.kept.email, pw: '' };
  }

  create() {
    // Pas de redémarrage au redimensionnement : le clavier du téléphone redimensionne la page.
    centerCam(this); const rc = () => centerCam(this); this.scale.on('resize', rc);
    this.events.once('shutdown', () => this.scale.off('resize', rc));
    fadeIn(this); starfield(this);
    const v = view(this), signup = this.mode === 'signup';

    // Paysage : à gauche l'accueil (moustique, logo), à droite les moyens de connexion.
    const LX = v.x0 + v.VW * 0.27, RX = v.x0 + v.VW * 0.72, Y0 = v.y0, fw = Math.min(400, v.x1 - 30 - (v.x0 + v.VW * 0.5));
    const mos = this.add.image(LX, Y0 + 150, mosKey('a', 2)).setScale(3.4); liveAntennae(this, mos);
    this.tweens.add({ targets: mos, y: Y0 + 136, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    logo(this, LX, Y0 + 256, 5);
    text(this, LX, Y0 + 320, signup ? 'Crée ton compte' : 'Connecte-toi', 30, T.gold);
    text(this, LX, Y0 + 358, 'Sauvegarde ta progression et défie tes potes', 16, T.dim, { wordWrap: { width: v.VW * 0.42 } });
    if (account.demo) text(this, v.x1 - 16, v.y0 + 18, 'MODE DÉMO', 12, T.pink).setOrigin(1, 0.5);

    // Back (si on vient du profil)
    if (this.next !== 'Menu') button(this, v.x0 + 74, v.y0 + 34, '‹ Retour', () => this.scene.start(this.next), { w: 112, h: 42, size: 17, ...SECONDARY });

    // Fournisseurs
    button(this, RX, Y0 + 62, 'Continuer avec Apple', () => this.run(() => oauth('apple')), { w: fw, h: 52, size: 19, fill: 0x0a0a0a, shadow: 0x000000, color: '#ffffff' });
    button(this, RX, Y0 + 126, 'Continuer avec Google', () => this.run(() => oauth('google')), { w: fw, h: 52, size: 19, fill: 0xffffff, shadow: 0xb9b2e0, color: '#1f1f1f' });

    const g = this.add.graphics(); const p = new Painter(g);
    p.rect(RX - fw / 2, Y0 + 178, fw / 2 - 30, 3, C.border); p.rect(RX + 30, Y0 + 178, fw / 2 - 30, 3, C.border);
    text(this, RX, Y0 + 179, 'ou', 16, T.dim);

    this.email = field(this, RX - fw / 2, Y0 + 202, fw, 50, { type: 'email', placeholder: 'Email', value: this.kept.email, auto: 'email' });
    this.pw = field(this, RX - fw / 2, Y0 + 262, fw, 50, { type: 'password', placeholder: signup ? 'Mot de passe (8 caractères min.)' : 'Mot de passe', auto: signup ? 'new-password' : 'current-password', onEnter: () => this.submit() });
    this.msg = text(this, RX, Y0 + 334, '', 15, T.rose, { wordWrap: { width: fw + 20 } });

    button(this, RX, Y0 + 386, signup ? 'Créer mon compte' : 'Se connecter', () => this.submit(), { w: fw, h: 56, size: 21 });

    if (!signup) this.link(RX, Y0 + 442, 'Mot de passe oublié ?', () => this.forgot());
    this.link(RX, signup ? Y0 + 446 : Y0 + 482, signup ? 'Déjà un compte ? Se connecter' : 'Pas encore de compte ? Créer un compte',
      () => { this.kept.email = this.email.value; this.scene.restart({ mode: signup ? 'login' : 'signup', next: this.next, email: this.email.value }); }, T.sky);

    if (this.next === 'Menu') {
      this.link(LX, Y0 + 460, 'Jouer sans compte', () => { playAsGuest(); this.leave(); }, T.white, 18);
      text(this, LX, Y0 + 490, 'Ta progression restera seulement sur ce téléphone.', 13, T.dim);
    }
  }

  private link(x: number, y: number, s: string, cb: () => void, color = T.dim, size = 16) {
    const t = text(this, x, y, s, size, color).setInteractive({ useHandCursor: true });
    const u = this.add.graphics(); new Painter(u).rect(x - t.width / 2, y + t.height / 2 - 2, t.width, 2, Phaser.Display.Color.HexStringToColor(color).color, 0.5);
    t.on('pointerup', () => { if (this.busy) return; sfx.unlock(); sfx.play('click'); cb(); });
    return t;
  }

  private say(s: string, color = T.rose) { this.msg.setText(s).setColor(color); }

  private submit() {
    const email = this.email.value.toLowerCase(), pw = this.pw.el.value;
    if (!EMAIL.test(email)) return this.say('Entre une adresse email valide.');
    if (this.mode === 'signup' && pw.length < 8) return this.say('Mot de passe : 8 caractères minimum.');
    if (!pw) return this.say('Entre ton mot de passe.');
    this.run(() => this.mode === 'signup' ? signUp(email, pw) : signIn(email, pw));
  }

  private async forgot() {
    const email = this.email.value.toLowerCase();
    if (!EMAIL.test(email)) return this.say('Écris ton email ci-dessus, puis touche « Mot de passe oublié ? ».');
    this.busy = true; this.say('Envoi…', T.dim);
    try { await resetPassword(email); this.say('Email envoyé ! Suis le lien pour choisir un nouveau mot de passe.', T.green); }
    catch (e) { this.say(e instanceof NetError ? e.message : 'Oups, réessaie.'); }
    this.busy = false;
  }

  /** Lance une connexion, gère l'attente et les erreurs, puis enchaîne. */
  private async run(f: () => Promise<'ok' | 'conflict' | null>) {
    if (this.busy) return;
    this.busy = true; this.say('Connexion…', T.dim);
    try {
      const r = await f();
      if (!this.scene.isActive()) return;
      this.busy = false;
      if (r === null) return this.say('');
      if (r === 'conflict') return this.conflict();
      this.afterAll();
    } catch (e) {
      this.busy = false;
      if (this.scene.isActive()) this.say(e instanceof NetError ? e.message : 'Oups, le serveur ne répond pas. Réessaie.', e instanceof NetError && /créé/.test(e.message) ? T.green : T.rose);
    }
  }

  private afterAll() { if (!save.pseudo) this.askPseudo(); else this.leave(); }
  private leave() { sfx.play('click'); this.cameras.main.fadeOut(200, 11, 13, 26); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(this.next)); }

  /** Fenêtre par-dessus l'écran (les champs HTML sont cachés pendant ce temps). */
  private overlay(h: number) {
    this.email.hide(); this.pw.hide();
    const v = view(this), c = this.add.container(0, 0).setDepth(50);
    const g = this.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x0b0d1a, 0.92);
    c.add([g, this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive()]);
    c.add(panel(this, 50, 480 - h / 2, W - 100, h));
    return c;
  }

  /** Le compte a déjà une progression différente de celle du téléphone : le joueur choisit. */
  private conflict() {
    const c = this.overlay(400), cl = summary(JSON.parse(account.conflict!.data)), lo = summary(save);
    c.add(text(this, W / 2, 285, 'Deux sauvegardes !', 28, T.gold));
    c.add(text(this, W / 2, 326, 'Laquelle veux-tu garder ? L’autre sera remplacée.', 16, T.dim, { wordWrap: { width: 440 } }));
    const card = (y: number, title: string, s: { stars: number; done: number; gems: number; at: number }, pick: () => void) => {
      c.add(panel(this, 80, y, W - 160, 112, C.panel2));
      c.add(text(this, 104, y + 26, title, 20, T.white, { align: 'left' }).setOrigin(0, 0.5));
      c.add(text(this, 104, y + 60, `${s.done} mission${s.done > 1 ? 's' : ''} · ${s.stars} ★ · ${bz(s.gems)} Bzz`, 16, T.gold, { align: 'left' }).setOrigin(0, 0.5));
      c.add(text(this, 104, y + 88, s.at ? `Modifiée le ${new Date(s.at).toLocaleDateString('fr-FR')}` : '', 13, T.dim, { align: 'left' }).setOrigin(0, 0.5));
      c.add(button(this, W - 150, y + 56, 'Garder', pick, { w: 120, h: 46, size: 17 }));
    };
    card(372, 'Compte en ligne', cl, () => { useCloud(); this.afterAll(); });
    card(510, 'Ce téléphone', lo, async () => { await keepLocal(); this.afterAll(); });
  }

  /** Première connexion : choisir un pseudo (visible par les amis et dans les classements). */
  private askPseudo() {
    const c = this.overlay(330);
    c.add(text(this, W / 2, 352, 'Choisis ton pseudo', 28, T.gold));
    c.add(text(this, W / 2, 392, 'Tes potes le verront dans les classements.', 16, T.dim));
    const f = field(this, 110, 430, 380, 56, { placeholder: 'Pseudo', max: 16, value: '', onEnter: () => ok() });
    const err = text(this, W / 2, 508, '', 14, T.rose); c.add(err);
    const ok = () => {
      const s = f.value.replace(/\s+/g, ' ');
      if (s.length < 3) return err.setText('3 caractères minimum.');
      save.pseudo = s; persist(); f.kill(); pushNow(); this.leave();
    };
    c.add(button(this, W / 2, 566, 'C’est parti !', ok, { w: 300, h: 56, size: 21 }));
    this.time.delayedCall(250, () => f.focus());
  }
}

