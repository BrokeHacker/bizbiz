import Phaser from 'phaser';
import { W, C, T, NUM } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { bz, text, fadeIn, SECONDARY } from '../ui';
import { gbtn, card3, backBtn3, backdrop, PAL, fit, type Pal } from '../ui3';

/* Boutons et panneaux au style maison (ui3), avec la même signature que les anciens. */
type BOpts = { w: number; h: number; size: number; fill?: number; shadow?: number; color?: string };
function button(s: Phaser.Scene, x: number, y: number, label: string, go: () => void, o: BOpts) {
  const pal: Pal = o.fill === 0xff5d73 ? PAL.red : o.fill === SECONDARY.fill ? PAL.purple : o.fill === 0x9be7ff ? PAL.blue : PAL.green;
  return gbtn(s, x, y, o.w, o.h, label, pal, go, Math.round(o.size * 0.95)).c;
}
function panel(s: Phaser.Scene, x: number, y: number, w: number, h: number, _fill?: number, border?: number) {
  const g = s.add.graphics(); card3(g, x, y, w, h - 6, border === C.gold ? PAL.yellow : PAL.blue, { face: 0x3d3399, r: 14 }); return g;
}
import { field, type Field } from '../domInput';
import { save, persist } from '../save';
import { liveAntennae } from '../antenna';
import { ITEMS, owned, mosKey, mosTex, HD_CHAMPS, passTier } from '../cosmetics';
import { CAMPAIGN, starsTotal } from '../data/campaign';
import { DEX } from '../data/diseases';
import { shareText, toast } from '../share';
import { account, avatarOf, pseudoOf, myCode, friends, addFriend, removeFriend, board, signOut, deleteAccount, pushNow, NetError, type Profile, type BoardKind } from '../net/account';

type Tab = 'stats' | 'amis' | 'top';
const PROVIDER = { email: 'email', google: 'Google', apple: 'Apple' } as const;

/** Onglet Profil : avatar, pseudo, compte, statistiques, amis et classements. */
export class ProfileScene extends Phaser.Scene {
  landscapeReady = true;
  private tab: Tab = 'stats';
  private body!: Phaser.GameObjects.Container;
  private fields: Field[] = [];
  private scope: 'friends' | 'world' = 'friends';
  private kind: BoardKind = 'stars';
  private gen = 0;
  private X = 0; private RW = 600; private Y1 = 960;
  constructor() { super('Profile'); }

  init(d: { tab?: Tab }) { this.tab = d.tab || this.tab; }

  create() {
    this.fields = [];
    // Pas de redémarrage au redimensionnement : le clavier du téléphone redimensionne la page.
    centerCam(this); this.scale.on('resize', this.recenter, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.recenter, this));
    fadeIn(this);
    // Paysage : colonne de gauche = identité + onglets, à droite = contenu de l'onglet.
    const v = view(this), L = v.x0 + 18, R = v.x1 - 18, Y0 = v.y0, lw = 290, cx = L + lw / 2;
    this.X = L + lw + 24; this.RW = R - this.X; this.Y1 = v.y1;

    backdrop(this, v);
    backBtn3(this, v.x0 + 49, Y0 + 34, () => this.scene.start('Menu'));
    text(this, v.x0 + 86, Y0 + 34, 'PROFIL', 26, T.gold).setOrigin(0, 0.5);
    if (account.demo) text(this, R, Y0 + 14, 'MODE DÉMO', 12, T.pink).setOrigin(1, 0.5);
    panel(this, L, Y0 + 66, lw, v.VH - 84, C.panel);

    // Avatar (touche pour changer)
    const ay = Y0 + 150, g = this.add.graphics(), p = new Painter(g);
    p.circle(cx, ay, 62, C.ink); p.circle(cx, ay, 56, C.gold); p.circle(cx, ay, 50, C.panel2);
    const hdA = HD_CHAMPS[avatarOf()] && this.textures.exists(HD_CHAMPS[avatarOf()].tex), av = hdA ? fit(this.add.image(cx, ay, HD_CHAMPS[avatarOf()].tex), 112) : this.add.image(cx, ay, mosKey('a', 2, avatarOf())).setScale(2.4); liveAntennae(this, av);
    let f = 0; if (!hdA) this.time.addEvent({ delay: 90, loop: true, callback: () => av.setTexture(mosKey(++f % 2 ? 'b' : 'a', 2, avatarOf())) });
    const pen = this.add.graphics(); const pp = new Painter(pen); pp.circle(cx + 44, ay + 42, 18, C.ink); pp.circle(cx + 44, ay + 42, 15, C.gold);
    text(this, cx + 44, ay + 42, '✎', 16, '#1a1530', { stroke: undefined, strokeThickness: 0 });
    this.add.zone(cx, ay, 130, 130).setInteractive({ useHandCursor: true }).on('pointerup', () => { sfx.play('click'); this.pickAvatar(); });

    // Pseudo (touche pour modifier) et compte
    const ps = text(this, cx, Y0 + 236, pseudoOf() + '  ✎', 24, T.white).setInteractive({ useHandCursor: true });
    ps.on('pointerup', () => { sfx.play('click'); this.editPseudo(); });
    const me = account.me;
    if (me) text(this, cx, Y0 + 270, `Connecté avec ${PROVIDER[me.provider]}${me.provider === 'email' || !me.email.includes('privaterelay') ? ' · ' + me.email : ''}`, 13, T.green, { wordWrap: { width: lw - 24 } });
    else {
      text(this, cx, Y0 + 266, 'Invité · progression sur ce téléphone', 13, T.rose, { wordWrap: { width: lw - 24 } });
      button(this, cx, Y0 + 314, 'Créer un compte', () => this.scene.start('Auth', { next: 'Profile' }), { w: lw - 40, h: 44, size: 17, fill: 0x9be7ff, shadow: 0x4f8fb0 });
    }

    // Onglets (verticaux)
    const ty = me ? Y0 + 322 : Y0 + 382;
    const tabs: [Tab, string][] = [['stats', 'Stats'], ['amis', 'Amis'], ['top', 'Classement']];
    tabs.forEach(([id, label], i) => {
      const on = id === this.tab;
      button(this, cx, ty + i * 54, label, () => { if (this.tab !== id) { this.tab = id; this.scene.restart({ tab: id }); } },
        on ? { w: lw - 40, h: 46, size: 18 } : { w: lw - 40, h: 46, size: 18, ...SECONDARY });
    });

    this.body = this.add.container(0, 0);
    const top = Y0 + 20;
    if (this.tab === 'stats') this.stats(top);
    else if (this.tab === 'amis') this.friends(top);
    else this.board(top);

    if (me) {
      button(this, cx, v.y1 - 70, 'Se déconnecter', async () => { await signOut(); toast(this, 'Déconnecté.'); this.scene.restart(); }, { w: lw - 60, h: 42, size: 16, ...SECONDARY });
      const del = text(this, cx, v.y1 - 32, 'Supprimer mon compte', 13, '#8a83b8').setInteractive({ useHandCursor: true });
      del.on('pointerup', () => this.confirmDelete());
    }
  }

  private recenter() { centerCam(this); }

  /* ---------------- Stats ---------------- */
  private stats(y: number) {
    const st = save.stats || { wins: 0, cracks: 0 };
    const missions = CAMPAIGN.filter(l => save.done[l.id]).length;
    const cos = ITEMS.filter(i => i.rarity !== 'base' && owned(i)).length, cosAll = ITEMS.filter(i => i.rarity !== 'base').length;
    const cells: [string, string, string][] = [
      ['Missions', `${missions}/${CAMPAIGN.length}`, T.white], ['Étoiles', `${starsTotal(save.stars)}/${CAMPAIGN.length * 3}`, T.gold],
      ['Record Infini', save.best.toLocaleString('fr-FR'), T.gold], ['Victoires', `${st.wins}`, T.green],
      ['Dormeurs craqués', `${st.cracks}`, T.pink], ['Coffres ouverts', `${st.chests || 0}`, T.lamp],
      ['Maladex', `${DEX.filter(d => save.dex[d.id]).length}/${DEX.length}`, T.green], ['Cosmétiques', `${cos}/${cosAll}`, T.sky],
      ['Palier Bzz Pass', `${passTier()}`, T.gold], ['Bzz', bz(save.gems), T.sky],
    ];
    const cols = this.RW >= 760 ? 3 : 2, gap = 14, cw = (this.RW - gap * (cols - 1)) / cols, rows = Math.ceil(cells.length / cols);
    const ch = Math.min(80, (this.Y1 - 20 - y) / rows - gap);
    cells.forEach(([label, val, col], i) => {
      const x = this.X + (i % cols) * (cw + gap), yy = y + Math.floor(i / cols) * (ch + gap);
      this.body.add(panel(this, x, yy, cw, ch, C.panel2));
      this.body.add(text(this, x + cw / 2, yy + ch * 0.3, label, 14, T.dim));
      this.body.add(text(this, x + cw / 2, yy + ch * 0.68, val, 24, col, { fontFamily: NUM, strokeThickness: 4 }));
    });
  }

  /* ---------------- Amis ---------------- */
  private needAccount(y: number, s: string) {
    this.body.add(text(this, this.X + this.RW / 2, y + 60, s, 18, T.dim, { wordWrap: { width: Math.min(460, this.RW - 40) } }));
  }

  private friends(y: number) {
    if (!account.me) return this.needAccount(y, 'Crée un compte (ou connecte-toi) pour ajouter tes potes et comparer vos scores.');
    const code = myCode();
    const X = this.X, RW = this.RW, MX = X + RW / 2;
    this.body.add(panel(this, X, y, RW, 80, C.panel2));
    this.body.add(text(this, X + 24, y + 24, 'Ton code ami', 14, T.dim, { align: 'left' }).setOrigin(0, 0.5));
    this.body.add(text(this, X + 24, y + 54, code, 30, T.gold, { fontFamily: NUM, align: 'left', strokeThickness: 5 }).setOrigin(0, 0.5));
    this.body.add(button(this, X + RW - 95, y + 40, 'Partager', () => shareText(this, `Ajoute-moi sur Patrick's Gang ! Mon code ami : ${code}`), { w: 150, h: 46, size: 17, fill: 0x9be7ff, shadow: 0x4f8fb0 }));

    const fy = y + 100;
    const inp = field(this, X, fy, Math.min(320, RW - 190), 52, { placeholder: 'Code d’un ami', max: 6, onEnter: () => add() });
    inp.el.style.textTransform = 'uppercase'; inp.el.autocapitalize = 'characters';
    this.fields.push(inp);
    const add = async () => {
      const c = inp.value; if (c.length < 6) return toast(this, 'Un code ami fait 6 caractères.');
      try { const fr = await addFriend(c); inp.value = ''; toast(this, `${fr.pseudo} ajouté !`); this.scene.restart({ tab: 'amis' }); }
      catch (e) { toast(this, e instanceof NetError ? e.message : 'Oups, réessaie.'); }
    };
    this.body.add(button(this, X + RW - 95, fy + 26, 'Ajouter', add, { w: 150, h: 50, size: 18 }));

    const ly = fy + 74, gen = ++this.gen;
    const wait = text(this, MX, ly + 40, 'Chargement…', 16, T.dim); this.body.add(wait);
    friends().then(list => {
      if (gen !== this.gen || !this.scene.isActive()) return;
      wait.destroy();
      if (!list.length) return this.body.add(text(this, MX, ly + 50, 'Pas encore d’amis. Partage ton code !', 17, T.dim));
      list.sort((a, b) => b.stars - a.stars).slice(0, Math.max(1, Math.floor((this.Y1 - 10 - ly) / 62))).forEach((fr, i) => {
        const yy = ly + i * 62;
        this.row(yy, fr, `${fr.stars} ★`, `Record ${fr.best.toLocaleString('fr-FR')}`);
        const x = text(this, X + RW - 22, yy + 27, '✕', 18, '#8a83b8').setInteractive({ useHandCursor: true });
        x.on('pointerup', () => this.confirm(`Retirer ${fr.pseudo} de tes amis ?`, 'Retirer', async () => { await removeFriend(fr.uid); this.scene.restart({ tab: 'amis' }); }));
        this.body.add(x);
      });
    }).catch(() => wait.setText('Pas de connexion internet.'));
  }

  /** Ligne joueur : avatar, pseudo, deux valeurs. */
  private row(y: number, pr: Profile, big: string, small: string, rank = 0, mine = false) {
    this.body.add(panel(this, this.X, y, this.RW, 54, mine ? 0x3b3216 : C.panel2, mine ? C.gold : C.border));
    let x = this.X + 24;
    if (rank) { this.body.add(text(this, x + 10, y + 27, `${rank}`, 20, rank <= 3 ? T.gold : T.dim, { fontFamily: NUM, strokeThickness: 4 })); x += 34; }
    const tex = mosKey('a', 2, pr.avatar), ok = this.textures.exists(tex);
    this.body.add(this.add.image(x + 18, y + 27, ok ? tex : mosTex(this, 'a', 2, 'classique')).setScale(1.1));
    this.body.add(text(this, x + 46, y + 27, pr.pseudo, 18, mine ? T.gold : T.white, { align: 'left' }).setOrigin(0, 0.5));
    this.body.add(text(this, this.X + this.RW - 44, y + 19, big, 18, T.gold, { fontFamily: NUM, strokeThickness: 4 }).setOrigin(1, 0.5));
    this.body.add(text(this, this.X + this.RW - 44, y + 40, small, 12, T.dim).setOrigin(1, 0.5));
  }

  /* ---------------- Classement ---------------- */
  private board(y: number) {
    const sw = (labels: [string, string][], cur: string, set: (s: string) => void, yy: number, side: number) => labels.forEach(([id, l], i) => {
      const on = id === cur, x = this.X + this.RW * (side ? 0.75 : 0.25) + (i - 0.5) * Math.min(150, this.RW / 4);
      const b = button(this, x, yy, l, () => { if (!on) { set(id); this.scene.restart({ tab: 'top' }); } }, on ? { w: Math.min(140, this.RW / 4 - 10), h: 40, size: 16, fill: 0x9be7ff, shadow: 0x4f8fb0 } : { w: Math.min(140, this.RW / 4 - 10), h: 40, size: 16, ...SECONDARY });
      this.body.add(b);
    });
    sw([['friends', 'Amis'], ['world', 'Monde']], this.scope, s => this.scope = s as 'friends' | 'world', y + 20, 0);
    sw([['stars', 'Étoiles'], ['best', 'Infini']], this.kind, s => this.kind = s as BoardKind, y + 20, 1);
    const ly = y + 52, gen = ++this.gen;
    if (this.scope === 'friends' && !account.me) return this.needAccount(ly, 'Connecte-toi pour te mesurer à tes potes. Le classement Monde est ouvert à tous.');
    const wait = text(this, this.X + this.RW / 2, ly + 40, 'Chargement…', 16, T.dim); this.body.add(wait);
    pushNow().finally(() => board(this.kind, this.scope).then(list => {
      if (gen !== this.gen || !this.scene.isActive()) return;
      wait.destroy();
      const uid = account.me?.uid, fmt = (p: Profile) => this.kind === 'stars' ? `${p.stars} ★` : p.best.toLocaleString('fr-FR');
      const sub = (p: Profile) => this.kind === 'stars' ? `Record ${p.best.toLocaleString('fr-FR')}` : `${p.stars} ★`;
      if (!list.length) return this.body.add(text(this, this.X + this.RW / 2, ly + 50, 'Personne pour l’instant !', 17, T.dim));
      const M = Math.max(2, Math.floor((this.Y1 - 10 - ly) / 60)), mi = list.findIndex(p => p.uid === uid), N = mi >= M ? M - 1 : M;
      list.slice(0, N).forEach((p, i) => this.row(ly + i * 60, p, fmt(p), sub(p), i + 1, p.uid === uid));
      if (mi >= M) this.row(ly + (M - 1) * 60 + 4, list[mi], fmt(list[mi]), sub(list[mi]), mi + 1, true);
    })).catch(() => wait.setText('Pas de connexion internet.'));
  }

  /* ---------------- Fenêtres ---------------- */
  private overlay(h: number, pw = 500) {
    this.fields.forEach(f => f.hide());
    const v = view(this), c = this.add.container(0, 0).setDepth(50);
    const g = this.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x0b0d1a, 0.92);
    const z = this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive();
    c.add([g, z, panel(this, W / 2 - pw / 2, 480 - h / 2, pw, h)]);
    const close = () => { c.destroy(); this.fields.forEach(f => f.show()); };
    return { c, close };
  }

  private confirm(msg: string, yes: string, cb: () => void, danger = false) {
    const { c, close } = this.overlay(240);
    c.add(text(this, W / 2, 420, msg, 19, T.white, { wordWrap: { width: 420 } }));
    c.add(button(this, W / 2 - 100, 520, 'Annuler', close, { w: 170, h: 50, size: 17, ...SECONDARY }));
    c.add(button(this, W / 2 + 100, 520, yes, () => { close(); cb(); }, danger ? { w: 170, h: 50, size: 17, fill: 0xff5d73, shadow: 0xa8304a, color: '#fdf6e3' } : { w: 170, h: 50, size: 17 }));
  }

  private confirmDelete() {
    this.confirm('Supprimer ton compte ? Ta sauvegarde en ligne, tes amis et tes scores seront effacés. La progression sur ce téléphone reste.', 'Supprimer', async () => {
      try { await deleteAccount(); toast(this, 'Compte supprimé.'); this.scene.restart(); }
      catch { toast(this, 'Impossible pour l’instant. Réessaie.'); }
    }, true);
  }

  private editPseudo() {
    const { c, close } = this.overlay(300);
    c.add(text(this, W / 2, 370, 'Ton pseudo', 26, T.gold));
    const f = field(this, 110, 410, 380, 56, { max: 16, value: save.pseudo, onEnter: () => ok() });
    const err = text(this, W / 2, 488, '', 14, T.rose); c.add(err);
    const ok = () => {
      const s = f.value.replace(/\s+/g, ' ');
      if (s.length < 3) return err.setText('3 caractères minimum.');
      save.pseudo = s; persist(); f.kill(); close(); pushNow(); this.scene.restart();
    };
    c.add(button(this, W / 2 - 100, 548, 'Annuler', () => { f.kill(); close(); }, { w: 170, h: 50, size: 17, ...SECONDARY }));
    c.add(button(this, W / 2 + 100, 548, 'Valider', ok, { w: 170, h: 50, size: 17 }));
    this.time.delayedCall(200, () => f.focus());
  }

  /** Choix de l'avatar parmi les skins possédés. */
  private pickAvatar() {
    const skins = ITEMS.filter(i => i.kind === 'skin');
    const pw = Math.min(view(this).VW - 40, 940), cols = Math.floor((pw - 30) / 104);
    const { c, close } = this.overlay(560, pw);
    c.add(text(this, W / 2, 238, 'Ton avatar', 26, T.gold));
    c.add(text(this, W / 2, 272, 'Débloque d’autres moustiques dans Style.', 14, T.dim));
    skins.forEach((it, i) => {
      const x = W / 2 + ((i % cols) - (cols - 1) / 2) * 104, y = 340 + Math.floor(i / cols) * 108, mine = owned(it), cur = avatarOf() === it.id;
      c.add(panel(this, x - 46, y - 46, 92, 92, cur ? 0x3b3216 : C.panel2, cur ? C.gold : C.border));
      c.add(this.add.image(x, y - 6, mosKey('a', 2, it.id)).setScale(1.5).setAlpha(mine ? 1 : 0.25).setTint(mine ? 0xffffff : 0x55507a));
      c.add(text(this, x, y + 34, mine ? it.name.split(' ')[0] : 'À débloquer', 12, mine ? T.white : T.dim));
      if (!mine) return;
      const z = this.add.zone(x, y, 92, 92).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { sfx.play('click'); save.avatar = it.id; persist(); close(); pushNow(); this.scene.restart(); });
      c.add(z);
    });
    c.add(button(this, W / 2, 720, 'Fermer', close, { w: 200, h: 50, size: 17, ...SECONDARY }));
  }
}
