import Phaser from 'phaser';
import { W, C, T } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { text, starfield, fadeIn, button, panel, SECONDARY } from '../ui';
import { field, type Field } from '../domInput';
import { save } from '../save';
import { mosKey } from '../cosmetics';
import { CAMPAIGN, levelOpen } from '../data/campaign';
import { shareText, toast } from '../share';
import { Room, current, NetError, type Mode } from '../net/room';
import { account } from '../net/account';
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
  constructor() { super('Online'); }

  create(data?: { mode?: Mode }) {
    if (data?.mode) this.mode = data.mode;
    if (current && !current.closed && current.lobby.mode) this.mode = current.lobby.mode;
    centerCam(this); const rc = () => centerCam(this); this.scale.on('resize', rc);
    this.events.once('shutdown', () => this.scale.off('resize', rc));
    fadeIn(this); starfield(this);
    this.busy = false; this.body = null; this.sig = '';
    const v = view(this);
    const back = text(this, v.x0 + 24, v.y0 + 34, '‹ Menu', 20, T.dim).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    back.on('pointerup', () => { sfx.play('click'); current?.leave(); this.scene.start('Menu'); });
    text(this, W / 2, v.y0 + 34, this.mode === 'brawl' ? 'BZZRAWL!' : 'CAMPAGNE CO-OP', 26, T.gold);
    if (account.demo) text(this, v.x1 - 16, v.y0 + 34, 'MODE DÉMO', 12, T.pink).setOrigin(1, 0.5);
    if (current && !current.closed) this.salon(current); else this.home();
  }

  /* ---------------- Accueil : créer ou rejoindre ---------------- */
  private home() {
    const card = (y: number, title: string, sub: string, color: number, edge: number, ok: boolean, label: string, cb: () => void) => {
      panel(this, 50, y, W - 100, 150, ok ? color : 0x141226, ok ? edge : C.border);
      text(this, 80, y + 34, title, 26, ok ? T.white : '#6b6596', { align: 'left' }).setOrigin(0, 0.5);
      text(this, 80, y + 72, sub, 15, ok ? T.dim : '#55507a', { align: 'left', wordWrap: { width: W - 170 } }).setOrigin(0, 0.5);
      if (ok) button(this, W / 2, y + 116, label, cb, { w: 300, h: 50, size: 19 });
      else text(this, W / 2, y + 116, label, 18, T.pink);
    };
    if (this.mode === 'brawl') card(200, 'Bzzrawl!', 'De 2 à 4 joueurs, Bleus contre Roses. Volez-vous le sang, tenez le lit du Roi.', 0x2a1220, 0xff5d73, true, 'Créer une salle', () => this.create_('brawl'));
    else card(200, 'Campagne co-op', 'À deux sur les missions de la campagne. Vos piqûres comptent ensemble.', 0x1a2a3a, 0x9be7ff, true, 'Créer une salle', () => this.create_('coop'));

    text(this, W / 2, 498, 'Rejoindre une salle', 22, T.gold);
    text(this, W / 2, 530, 'Demande le code à 4 lettres à ton pote.', 15, T.dim);
    this.code = field(this, 100, 560, 220, 58, { placeholder: 'CODE', max: 4, onEnter: () => this.join() });
    this.code.el.style.textTransform = 'uppercase'; this.code.el.style.letterSpacing = '6px'; this.code.el.style.textAlign = 'center';
    this.code.el.autocapitalize = 'characters';
    button(this, 410, 590, 'Rejoindre', () => this.join(), { w: 170, h: 58, size: 20, fill: 0x9be7ff, shadow: 0x4f8fb0 });
    this.msg = text(this, W / 2, 660, '', 16, T.rose, { wordWrap: { width: 460 } });
    if (!account.me) text(this, W / 2, 900, 'Astuce : connecte-toi (Profil) pour que tes potes te reconnaissent.', 13, T.dim);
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

    text(this, W / 2, 100, 'SALLE', 18, T.dim);
    text(this, W / 2, 150, room.code, 64, T.gold, { letterSpacing: 10 } as never);
    button(this, W / 2, 222, 'Inviter un pote', () => shareText(this, `Viens jouer à BzzBzz avec moi ! Code de la salle : ${room.code}`), { w: 260, h: 48, size: 18, fill: 0x9be7ff, shadow: 0x4f8fb0 });
    text(this, W / 2, 278, room.lobby.mode === 'brawl' ? 'Bzzrawl! · 1 contre 1 à 2 contre 2' : 'Campagne co-op · 2 joueurs', 17, T.white);

    const offs = [
      room.on('lobby', () => this.render(room, levels)),
      room.on<{ level: string }>('start', d => { sfx.play('click'); this.scene.start('Game', { id: d.level, net: true }); }),
      room.on('hostGone', () => { toast(this, 'L’hôte a fermé la salle.'); this.time.delayedCall(900, () => this.scene.restart()); }),
    ];
    this.events.once('shutdown', () => offs.forEach(f => f()));
    this.render(room, levels);

    button(this, W / 2, 900, 'Quitter la salle', () => { room.leave(); this.scene.restart(); }, { w: 260, h: 48, size: 17, ...SECONDARY });
  }

  /** Bzzrawl! : choix du mode et lancement (au moins un joueur dans chaque équipe). */
  private brawlPart(room: Room, c: Phaser.GameObjects.Container, ly: number) {
    const L = room.lobby, idx = Math.max(0, BRAWL.findIndex(b => b.id === L.level)), lv = BRAWL[idx];
    c.add(text(this, W / 2, ly, 'Mode', 15, T.dim));
    c.add(text(this, W / 2, ly + 30, lv.name, 24, T.gold));
    c.add(text(this, W / 2, ly + 62, lv.pitch, 15, T.dim, { wordWrap: { width: 360 } }));
    if (room.isHost) {
      const step = (d: number) => { L.level = BRAWL[(idx + d + BRAWL.length) % BRAWL.length].id; room.pushLobby(); };
      c.add(button(this, 74, ly + 40, '‹', () => step(-1), { w: 52, h: 48, size: 26, ...SECONDARY }));
      c.add(button(this, W - 74, ly + 40, '›', () => step(1), { w: 52, h: 48, size: 26, ...SECONDARY }));
    }
    const by = ly + 130, ok = [0, 1].every(t => L.players.some(p => p.team === t));
    if (room.isHost && ok) c.add(button(this, W / 2, by, 'LANCER LA PARTIE', () => room.start(L.level!), { w: 380, h: 64, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a }));
    else {
      const t = text(this, W / 2, by, room.isHost ? 'Il faut au moins un joueur dans chaque équipe.' : 'En attente que l’hôte lance la partie…', 17, T.dim, { wordWrap: { width: 440 } }); c.add(t);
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
      const p = L.players.find(x => x.slot === s), y = 316 + s * 78;
      const brawl = L.mode === 'brawl', tm = s % 2;
      c.add(panel(this, 70, y, W - 140, 64, p ? C.panel2 : 0x141226, p && p.id === room.id ? C.gold : brawl ? (tm ? 0xff8a9a : 0x9be7ff) : C.border));
      if (!p) { c.add(text(this, W / 2, y + 32, brawl ? `Place libre · ${TEAM_NAME[tm]}` : 'En attente d’un joueur…', 16, '#6b6596')); continue; }
      const tex = mosKey('a', 2, p.skin);
      c.add(this.add.image(116, y + 32, this.textures.exists(tex) ? tex : mosKey('a', 2, 'classique')).setScale(1.2));
      c.add(text(this, 156, y + 32, p.name, 20, T.white, { align: 'left' }).setOrigin(0, 0.5));
      const tag = [brawl ? TEAM_NAME[p.team] : '', s === 0 ? 'Hôte' : '', p.id === room.id ? 'Toi' : ''].filter(Boolean).join(' · ');
      if (tag) c.add(text(this, W - 94, y + 32, tag, 14, brawl ? TEAM_CSS[p.team] : T.gold).setOrigin(1, 0.5));
    }

    const ly = 316 + L.max * 78 + 30;
    if (L.mode === 'brawl') { this.brawlPart(room, c, ly); return; }
    const lv = CAMPAIGN.find(x => x.id === L.level);
    c.add(text(this, W / 2, ly, 'Mission', 15, T.dim));
    c.add(text(this, W / 2, ly + 34, lv ? `Ch. ${lv.ch} · ${lv.num} — ${lv.name}` : '…', 20, T.gold, { wordWrap: { width: 380 } }));
    if (room.isHost && levels.length > 1) {
      const step = (d: number) => { this.lvIdx = (this.lvIdx + d + levels.length) % levels.length; L.level = levels[this.lvIdx].id; room.pushLobby(); };
      c.add(button(this, 74, ly + 34, '‹', () => step(-1), { w: 52, h: 48, size: 26, ...SECONDARY }));
      c.add(button(this, W - 74, ly + 34, '›', () => step(1), { w: 52, h: 48, size: 26, ...SECONDARY }));
    }

    const by = ly + 120;
    if (room.isHost) {
      if (L.players.length >= L.max) c.add(button(this, W / 2, by, 'LANCER LA PARTIE', () => room.start(L.level!), { w: 380, h: 64, size: 24, fill: 0x7dffa8, shadow: 0x3fae6a }));
      else {
        const t = text(this, W / 2, by, 'Partage le code à ton pote pour commencer.', 17, T.dim); c.add(t);
        this.tweens.add({ targets: t, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
      }
    } else {
      const t = text(this, W / 2, by, 'En attente que l’hôte lance la partie…', 17, T.dim); c.add(t);
      this.tweens.add({ targets: t, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
    }
  }
}
