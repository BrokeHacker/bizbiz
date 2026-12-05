import Phaser from 'phaser';
import { W, C, T, FONT, NUM } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { text, starfield, fadeIn, button, panel, SECONDARY } from '../ui';
import { Painter } from '../pixel/painter';
import { field, type Field } from '../domInput';
import { save } from '../save';
import { mosKey } from '../cosmetics';
import { CAMPAIGN, levelOpen } from '../data/campaign';
import { shareText, toast } from '../share';
import { Room, current, NetError, type Mode } from '../net/room';
import { account } from '../net/account';
import { music } from '../music';
import { BRAWL, TEAM_CSS, TEAM_NAME } from '../data/brawl';

/**
 * Jouer en ligne : créer une salle (co-op ou Bzzrawl!), rejoindre avec un code, salon d'attente.
 */
export class OnlineScene extends Phaser.Scene {
  private code!: Field;
  private msg!: Phaser.GameObjects.Text;
  private busy = false;
  private body: Phaser.GameObjects.Container | null = null;
  private sig = '';
  private lvIdx = 0;
  /** Mode choisi depuis le menu (co-op ou Bzzrawl!). */
  private mode: Mode = 'coop';
  landscapeReady = true;
  /** Paysage : colonne gauche (affiche / code de salle), colonne droite (actions / joueurs). */
  private LX = 300; private RX = 300; private R0 = 0; private RW = 600; private Y0 = 0; private Y1 = 960;
  constructor() { super('Online'); }

  create(data?: { mode?: Mode }) {
    if (data?.mode) this.mode = data.mode;
    if (current && !current.closed && current.lobby.mode) this.mode = current.lobby.mode;
    centerCam(this); const rc = () => centerCam(this); this.scale.on('resize', rc);
    this.events.once('shutdown', () => this.scale.off('resize', rc));
    fadeIn(this); starfield(this); music.play(this.mode === 'brawl' ? 'brawl' : 'coop');
    this.busy = false; this.body = null; this.sig = '';
    const v = view(this);
    this.LX = v.x0 + v.VW * 0.29; this.RX = v.x0 + v.VW * 0.75; this.R0 = v.x0 + v.VW * 0.52; this.RW = v.x1 - 18 - this.R0; this.Y0 = v.y0; this.Y1 = v.y1;
    button(this, v.x0 + 74, v.y0 + 34, '‹ Menu', () => { current?.leave(); this.scene.start('Menu'); }, { w: 112, h: 42, size: 17, ...SECONDARY });
    text(this, W / 2, v.y0 + 34, this.mode === 'brawl' ? 'BZZRAWL!' : 'CAMPAGNE CO-OP', 26, T.gold);
    if (account.demo) text(this, v.x1 - 16, v.y0 + 14, 'MODE DÉMO', 12, T.pink).setOrigin(1, 0.5);
    if (current && !current.closed) this.salon(current); else this.home();
  }

  /* ---------------- Accueil : créer ou rejoindre ---------------- */
  private home() {
    const brawl = this.mode === 'brawl';
    const A = brawl ? 0x9be7ff : 0x9be7ff, B = brawl ? 0xff8a9a : 0x7dffa8;
    const g = this.add.graphics(); const P = new Painter(g), X = this.LX, RX = this.RX, Y0 = this.Y0;

    /* 1. Affiche : deux moustiques face à face (VS) ou côte à côte (co-op) */
    const hy = Y0 + 160;
    P.circle(X - 130, hy, 90, A, 0.08); P.circle(X - 130, hy, 60, A, 0.1);
    P.circle(X + 130, hy, 90, B, 0.08); P.circle(X + 130, hy, 60, B, 0.1);
    const skL = mosKey('a', 2), skR = mosKey('a', 2, brawl ? 'coccinelle' : 'abeille');
    const mL = this.add.image(X - 130, hy, skL).setScale(3.4);
    const mR = this.add.image(X + 130, hy, this.textures.exists(skR) ? skR : mosKey('a', 2, 'classique')).setScale(3.4).setFlipX(true);
    let f = 0;
    this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; mL.setTexture(mosKey(f % 2 ? 'b' : 'a', 2)); const r = mosKey(f % 2 ? 'b' : 'a', 2, brawl ? 'coccinelle' : 'abeille'); if (this.textures.exists(r)) mR.setTexture(r); } });
    this.tweens.add({ targets: mL, y: hy - 14, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: mR, y: hy - 14, duration: 760, delay: 380, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (brawl) {
      const vs = text(this, X, hy, 'VS', 44, T.gold, { fontFamily: FONT });
      this.tweens.add({ targets: vs, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      text(this, X - 130, hy + 84, 'BLEUS', 18, '#9be7ff', { fontFamily: NUM });
      text(this, X + 130, hy + 84, 'ROSES', 18, '#ff8a9a', { fontFamily: NUM });
    } else {
      const h = this.add.image(X, hy - 6, 'heart').setScale(2.2);
      this.tweens.add({ targets: h, scale: 2.6, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      text(this, X - 130, hy + 84, 'TOI', 18, '#9be7ff', { fontFamily: NUM });
      text(this, X + 130, hy + 84, 'TON POTE', 18, '#7dffa8', { fontFamily: NUM });
    }
    text(this, X, Y0 + 290, brawl ? '2 contre 2 · en ligne' : 'À deux · en ligne', 22, T.white);
    text(this, X, Y0 + 322, brawl ? 'Volez-vous le sang, piquez plus vite que l’autre équipe.' : 'Les missions de la campagne, à deux moustiques.', 16, T.dim, { wordWrap: { width: 480 } });

    /* 2. Ce qui t'attend : deux pastilles */
    const tips: [string, string, string][] = brawl
      ? [['drop', 'Festin', 'Ramène le sang au nid'], ['crown', 'Lit du Roi', 'Tiens le lit doré']]
      : [['star', 'Mêmes missions', 'L’hôte choisit le niveau'], ['drop', 'Score commun', 'Vos piqûres s’additionnent']];
    tips.forEach(([ic, t1, t2], k) => {
      const x = X - 227 + k * 234, y = Y0 + 372;
      P.rrect(x, y, 220, 92, 14, C.ink); P.rrect(x + 3, y + 3, 214, 86, 12, 0x1d1838);
      this.add.image(x + 40, y + 46, ic).setScale(ic === 'crown' ? 1.6 : 1.4);
      text(this, x + 74, y + 30, t1, 18, T.white, { align: 'left' }).setOrigin(0, 0.5);
      text(this, x + 74, y + 62, t2, 13, T.dim, { align: 'left', wordWrap: { width: 136 } }).setOrigin(0, 0.5);
    });

    /* 3. Action principale */
    const cta = button(this, RX, Y0 + 190, 'CRÉER UNE SALLE', () => this.create_(this.mode), { w: Math.min(420, this.RW - 20), h: 76, size: 26, ...(brawl ? { fill: 0xff5d73, shadow: 0xa8304a, color: '#fdf6e3' } : { fill: 0x7dffa8, shadow: 0x3fae6a }) });
    this.tweens.add({ targets: cta, scale: 1.03, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    text(this, RX, Y0 + 248, 'Tu reçois un code à partager.', 14, T.dim);

    /* 4. Rejoindre */
    P.rect(RX - 200, Y0 + 318, 50, 2, C.border); P.rect(RX + 150, Y0 + 318, 50, 2, C.border);
    text(this, RX, Y0 + 319, 'ou rejoins un pote', 16, T.dim);
    this.code = field(this, RX - 205, Y0 + 350, 220, 64, { placeholder: 'CODE', max: 4, onEnter: () => this.join() });
    Object.assign(this.code.el.style, { textTransform: 'uppercase', letterSpacing: '8px', textAlign: 'center', fontSize: '26px' });
    this.code.el.autocapitalize = 'characters';
    button(this, RX + 110, Y0 + 382, 'Rejoindre', () => this.join(), { w: 180, h: 64, size: 21, fill: 0x9be7ff, shadow: 0x4f8fb0 });
    this.msg = text(this, RX, Y0 + 446, '', 16, T.rose, { wordWrap: { width: this.RW - 20 } });
    if (!account.me) text(this, RX, Y0 + 500, 'Connecte-toi (Profil) pour que tes potes te reconnaissent.', 13, T.dim);
  }

  private async create_(mode: Mode) {
    if (this.busy) return; this.busy = true; this.msg.setText('Création…').setColor(T.dim);
    try { await Room.create(mode); this.scene.restart(); }
    catch { this.busy = false; this.msg.setText('Connexion impossible. Vérifie ton réseau.').setColor(T.rose); }
  }

  private async join() {
    const c = this.code.value.toUpperCase();
    if (c.length !== 4) { this.msg.setText('Le code fait 4 lettres.').setColor(T.rose); return; }
    if (this.busy) return; this.busy = true; this.msg.setText('Recherche de la salle…').setColor(T.dim);
    try { await Room.join(c); this.scene.restart(); }
    catch (e) { this.busy = false; this.msg.setText(e instanceof NetError ? e.message : 'Connexion impossible.').setColor(T.rose); }
  }

  /* ---------------- Salon d'attente ---------------- */
  private salon(room: Room) {
    if (room.isHost && room.lobby.started) { room.lobby.started = false; room.pushLobby(); }
    const levels = CAMPAIGN.filter(L => save.all || levelOpen(L, save.stars));
    if (room.isHost && room.lobby.mode === 'brawl') { if (!BRAWL.some(b => b.id === room.lobby.level)) { room.lobby.level = BRAWL[0].id; room.pushLobby(); } }
    else if (room.isHost) {
      const cur = levels.findIndex(L => L.id === room.lobby.level);
      const todo = levels.findIndex(x => !save.done[x.id]);
      this.lvIdx = cur >= 0 ? cur : todo >= 0 ? todo : Math.max(0, levels.length - 1);
      room.lobby.level = levels[this.lvIdx]?.id || CAMPAIGN[0].id;
    }

    const X = this.LX, Y0 = this.Y0;
    text(this, X, Y0 + 110, 'SALLE', 18, T.dim);
    text(this, X, Y0 + 170, room.code, 64, T.gold, { letterSpacing: 10 } as never);
    button(this, X, Y0 + 252, 'Inviter un pote', () => shareText(this, `Viens jouer à BzzBzz avec moi ! Code de la salle : ${room.code}`), { w: 260, h: 48, size: 18, fill: 0x9be7ff, shadow: 0x4f8fb0 });
    text(this, X, Y0 + 310, room.lobby.mode === 'brawl' ? 'Bzzrawl! · 1 contre 1 à 2 contre 2' : 'Campagne co-op · 2 joueurs', 17, T.white);

    const offs = [
      room.on('lobby', () => this.render(room, levels)),
      room.on<{ level: string }>('start', d => { sfx.play('click'); this.scene.start('Game', { id: d.level, net: true }); }),
      room.on('hostGone', () => { toast(this, 'L’hôte a fermé la salle.'); this.time.delayedCall(900, () => this.scene.restart()); }),
    ];
    this.events.once('shutdown', () => offs.forEach(f => f()));
    this.render(room, levels);

    button(this, X, this.Y1 - 56, 'Quitter la salle', () => { room.leave(); this.scene.restart(); }, { w: 260, h: 48, size: 17, ...SECONDARY });
  }

  /** Bzzrawl! : choix du mode et lancement (au moins un joueur dans chaque équipe). */
  private brawlPart(room: Room, c: Phaser.GameObjects.Container, ly: number) {
    const MX = this.R0 + this.RW / 2;
    const L = room.lobby, idx = Math.max(0, BRAWL.findIndex(b => b.id === L.level)), lv = BRAWL[idx];
    c.add(text(this, MX, ly, 'Mode', 15, T.dim));
    c.add(text(this, MX, ly + 30, lv.name, 24, T.gold));
    c.add(text(this, MX, ly + 62, lv.pitch, 15, T.dim, { wordWrap: { width: 360 } }));
    if (room.isHost) {
      const step = (d: number) => { L.level = BRAWL[(idx + d + BRAWL.length) % BRAWL.length].id; room.pushLobby(); };
      c.add(button(this, this.R0 + 30, ly + 40, '‹', () => step(-1), { w: 52, h: 48, size: 26, ...SECONDARY }));
      c.add(button(this, this.R0 + this.RW - 30, ly + 40, '›', () => step(1), { w: 52, h: 48, size: 26, ...SECONDARY }));
    }
    const by = ly + 118, ok = [0, 1].every(t => L.players.some(p => p.team === t));
    if (room.isHost && ok) c.add(button(this, MX, by, 'LANCER LA PARTIE', () => room.start(L.level!), { w: 380, h: 64, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a }));
    else {
      const t = text(this, MX, by, room.isHost ? 'Il faut au moins un joueur dans chaque équipe.' : 'En attente que l’hôte lance la partie…', 17, T.dim, { wordWrap: { width: 440 } }); c.add(t);
      this.tweens.add({ targets: t, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
    }
  }

  /** Partie dynamique du salon (joueurs, niveau, bouton) : redessinée seulement si elle change. */
  private render(room: Room, levels: typeof CAMPAIGN) {
    const L = room.lobby, sig = JSON.stringify([L.players, L.level, L.max]);
    if (sig === this.sig || !this.scene.isActive()) return;
    this.sig = sig; this.body?.destroy(true);
    const c = this.body = this.add.container(0, 0);

    for (let s = 0; s < L.max; s++) {
      const p = L.players.find(x => x.slot === s), y = this.Y0 + 74 + s * 70, R0 = this.R0, RW = this.RW;
      const brawl = L.mode === 'brawl', tm = s % 2;
      c.add(panel(this, R0, y, RW, 60, p ? C.panel2 : 0x141226, p && p.id === room.id ? C.gold : brawl ? (tm ? 0xff8a9a : 0x9be7ff) : C.border));
      if (!p) { c.add(text(this, R0 + RW / 2, y + 30, brawl ? `Place libre · ${TEAM_NAME[tm]}` : 'En attente d’un joueur…', 16, '#c9c3ee')); continue; }
      const tex = mosKey('a', 2, p.skin);
      c.add(this.add.image(R0 + 46, y + 30, this.textures.exists(tex) ? tex : mosKey('a', 2, 'classique')).setScale(1.2));
      c.add(text(this, R0 + 86, y + 30, p.name, 20, T.white, { align: 'left' }).setOrigin(0, 0.5));
      const tag = [brawl ? TEAM_NAME[p.team] : '', s === 0 ? 'Hôte' : '', p.id === room.id ? 'Toi' : ''].filter(Boolean).join(' · ');
      if (tag) c.add(text(this, R0 + RW - 24, y + 30, tag, 14, brawl ? TEAM_CSS[p.team] : T.gold).setOrigin(1, 0.5));
    }

    const ly = this.Y0 + 74 + L.max * 70 + 26, MX = this.R0 + this.RW / 2;
    if (L.mode === 'brawl') { this.brawlPart(room, c, ly); return; }
    const lv = CAMPAIGN.find(x => x.id === L.level);
    c.add(text(this, MX, ly, 'Mission', 15, T.dim));
    c.add(text(this, MX, ly + 34, lv ? `Ch. ${lv.ch} · ${lv.num} — ${lv.name}` : '…', 20, T.gold, { wordWrap: { width: 380 } }));
    if (room.isHost && levels.length > 1) {
      const step = (d: number) => { this.lvIdx = (this.lvIdx + d + levels.length) % levels.length; L.level = levels[this.lvIdx].id; room.pushLobby(); };
      c.add(button(this, this.R0 + 30, ly + 34, '‹', () => step(-1), { w: 52, h: 48, size: 26, ...SECONDARY }));
      c.add(button(this, this.R0 + this.RW - 30, ly + 34, '›', () => step(1), { w: 52, h: 48, size: 26, ...SECONDARY }));
    }

    const by = ly + 104;
    if (room.isHost) {
      if (L.players.length >= L.max) c.add(button(this, MX, by, 'LANCER LA PARTIE', () => room.start(L.level!), { w: 380, h: 64, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a }));
      else {
        const t = text(this, MX, by, 'Partage le code à ton pote pour commencer.', 17, T.dim); c.add(t);
        this.tweens.add({ targets: t, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
      }
    } else {
      const t = text(this, MX, by, 'En attente que l’hôte lance la partie…', 17, T.dim); c.add(t);
      this.tweens.add({ targets: t, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
    }
  }
}
