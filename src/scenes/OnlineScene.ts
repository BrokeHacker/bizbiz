import Phaser from 'phaser';
import { W, C, T, FONT, NUM } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { text, starfield, fadeIn, button, panel, SECONDARY } from '../ui';
import { Painter } from '../pixel/painter';
import { field, type Field } from '../domInput';
import { save } from '../save';
import { mosKey, mosTex, equipped } from '../cosmetics';
import { CAMPAIGN, levelOpen } from '../data/campaign';
import { shareText, toast } from '../share';
import { Room, current, NetError, type Mode } from '../net/room';
import { account } from '../net/account';
import { music } from '../music';
import { BRAWL, TEAM_CSS, TEAM_NAME } from '../data/brawl';
import { OUT, PAL, type Pal, hd, gbtn, card3, chip, ribbon, well, fit, softTex, shine, backdrop, backBtn3 } from '../ui3';
import { mosquitoHover } from '../hover';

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
    fadeIn(this); backdrop(this, view(this), this.mode === 'brawl' ? 0x6a3fc9 : 0x4a4fd1); music.play(this.mode === 'brawl' ? 'brawl' : 'coop');
    this.busy = false; this.body = null; this.sig = '';
    const v = view(this);
    this.LX = v.x0 + v.VW * 0.29; this.RX = v.x0 + v.VW * 0.75; this.R0 = v.x0 + v.VW * 0.52; this.RW = v.x1 - 18 - this.R0; this.Y0 = v.y0; this.Y1 = v.y1;
    backBtn3(this, v.x0 + 49, v.y0 + 34, () => { current?.leave(); this.scene.start('Menu'); });
    text(this, v.x0 + 86, v.y0 + 34, this.mode === 'brawl' ? 'BZZRAWL!' : 'CAMPAGNE CO-OP', 26, T.gold).setOrigin(0, 0.5);
    if (account.demo) text(this, v.x1 - 16, v.y0 + 14, 'MODE DÉMO', 12, T.pink).setOrigin(1, 0.5);
    if (current && !current.closed) this.salon(current); else this.home();
  }

  /* ---------------- Accueil : créer ou rejoindre ---------------- */
  private home() {
    const brawl = this.mode === 'brawl', v = view(this);
    const A = 0x3ea2ff, B = brawl ? 0xff5166 : 0x5fd63b, AP = PAL.blue, BP = brawl ? PAL.red : PAL.green;
    const X = this.LX, RX = this.RX, Y0 = this.Y0, ADD = Phaser.BlendModes.ADD;
    softTex(this);

    /* 1. Affiche : deux moustiques sur leurs socles, face à face */
    const H = v.y1 - Y0, hy = Y0 + Math.max(150, H * 0.33), dx = 140;
    const rays = this.add.image(X, hy, 'ch_rays').setTint(brawl ? 0xffcc33 : 0xffffff).setDisplaySize(520, 520).setAlpha(0.22).setBlendMode(ADD);
    this.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });
    const side = (sx: number, col: number, p: Pal, key: string, label: string, flip: boolean, k: number) => {
      const gl = this.add.image(sx, hy, 'ch_glow').setTint(col).setDisplaySize(300, 260).setAlpha(0.55).setBlendMode(ADD);
      this.tweens.add({ targets: gl, alpha: 0.32, duration: 1200 + k * 200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const s = this.add.graphics(), sw = 150, sh = 32, top = hy + 66;
      s.fillStyle(0x000000, 0.3).fillEllipse(sx, top + 22, sw + 30, 22);
      s.fillStyle(OUT).fillEllipse(sx, top + 10, sw + 8, sh + 8).fillRect(sx - sw / 2 - 4, top, sw + 8, 12).fillEllipse(sx, top, sw + 8, sh + 8);
      s.fillStyle(p[1]).fillEllipse(sx, top + 10, sw, sh).fillRect(sx - sw / 2, top, sw, 12);
      s.fillStyle(p[0]).fillEllipse(sx, top, sw, sh).fillStyle(p[2], 0.8).fillEllipse(sx, top - 2, sw - 14, sh - 10).fillStyle(p[0]).fillEllipse(sx, top + 1, sw - 26, sh - 16);
      const beam = this.add.image(sx, top - 2, 'ch_beam').setOrigin(0.5, 1).setTint(p[2]).setDisplaySize(120, 140).setAlpha(0.3).setBlendMode(ADD);
      this.tweens.add({ targets: beam, alpha: 0.12, duration: 1100, yoyo: true, repeat: -1 });
      const id = this.textures.exists(mosKey('a', 2, key)) ? key : 'classique';
      const m = fit(this.add.image(sx, hy - 4, mosTex(this, 'a', 2, id)), 170).setFlipX(flip);
      mosquitoHover(this, m, id, 5);
      let f = k; this.time.addEvent({ delay: 70, loop: true, callback: () => { f++; m.setTexture(mosKey(f % 2 ? 'b' : 'a', 2, id)); } });
      const c = chip(this, sx, top + 46, label, p, 15, 110);
      // Arrivée : chacun glisse depuis son bord
      for (const o of [gl, s, beam, m, c.g, c.t]) { const x0 = (o as unknown as { x: number }).x; (o as unknown as { x: number }).x = x0 + (flip ? 220 : -220); (o as unknown as { alpha: number }).alpha = 0; this.tweens.add({ targets: o, x: x0, alpha: o === gl ? 0.55 : o === beam ? 0.3 : 1, duration: 480, delay: 80 + k * 80, ease: 'Back.out' }); }
      return m;
    };
    side(X - dx, A, AP, equipped('skin'), brawl ? 'BLEUS' : 'TOI', false, 0);
    side(X + dx, B, BP, brawl ? 'coccinelle' : 'abeille', brawl ? 'ROSES' : 'TON POTE', true, 1);
    if (brawl) {
      const vs = hd(this, X, hy - 6, 'VS', 52, '#ffe27a').setScale(0);
      this.tweens.add({ targets: vs, scale: 1, duration: 420, delay: 500, ease: 'Back.out', onComplete: () => this.tweens.add({ targets: vs, scale: 1.14, angle: { from: -4, to: 4 }, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) });
      // Éclairs entre les deux équipes
      const zap = this.add.graphics().setBlendMode(ADD);
      this.time.addEvent({ delay: 1600, loop: true, callback: () => {
        zap.clear().lineStyle(4, 0xfff3a0, 1).beginPath(); let px = X - 40, py = hy - 40 + Math.random() * 20; zap.moveTo(px, py);
        for (let i = 0; i < 5; i++) { px += 16; py += (Math.random() - 0.5) * 26; zap.lineTo(px, py); }
        zap.strokePath(); zap.setAlpha(1); this.tweens.add({ targets: zap, alpha: 0, duration: 260 });
      } });
    } else {
      const h = fit(this.add.image(X, hy - 10, 'heart'), 54);
      const hs = h.scale; h.setScale(0);
      this.tweens.add({ targets: h, scale: hs, duration: 420, delay: 500, ease: 'Back.out', onComplete: () => this.tweens.add({ targets: h, scale: hs * 1.2, duration: 380, yoyo: true, repeat: -1, repeatDelay: 300, ease: 'Sine.inOut' }) });
      this.time.addEvent({ delay: 900, loop: true, callback: () => {
        const p = fit(this.add.image(X + Phaser.Math.Between(-20, 20), hy - 20, 'heart'), 16).setAlpha(0.9);
        this.tweens.add({ targets: p, y: hy - 90, alpha: 0, duration: 1400, onComplete: () => p.destroy() });
      } });
    }
    hd(this, X, hy + 150, brawl ? '2 contre 2 · en ligne' : 'À deux · en ligne', 24);
    text(this, X, hy + 180, brawl ? 'Volez-vous le sang, piquez plus vite que l’autre équipe.' : 'Les missions de la campagne, à deux moustiques.', 14, '#e4def9', { wordWrap: { width: 480 } });

    /* 2. Ce qui t'attend : deux cartes */
    const tips: [string, string, string, Pal][] = brawl
      ? [['drop', 'Festin', 'Ramène le sang au nid', PAL.red], ['crown', 'Lit du Roi', 'Tiens le lit doré', PAL.yellow]]
      : [['star', 'Mêmes missions', 'L’hôte choisit le niveau', PAL.yellow], ['drop', 'Score commun', 'Vos piqûres s’additionnent', PAL.red]];
    tips.forEach(([ic, t1, t2, p], k) => {
      const x = X - 232 + k * 240, y = Math.min(hy + 212, v.y1 - 100), g = this.add.graphics();
      card3(g, x, y, 224, 86, p, { face: 0x4a3fb0, r: 16 });
      const gl = this.add.image(x + 42, y + 43, 'ch_glow').setTint(p[0]).setDisplaySize(110, 110).setAlpha(0.45).setBlendMode(ADD);
      g.fillStyle(OUT).fillCircle(x + 42, y + 45, 27).fillStyle(0x221c5c).fillCircle(x + 42, y + 45, 24).fillStyle(0x2f2777).fillCircle(x + 42, y + 43, 22);
      const im = fit(this.add.image(x + 42, y + 43, ic), 34);
      this.tweens.add({ targets: im, angle: { from: -8, to: 8 }, duration: 1000 + k * 200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      void gl;
      hd(this, x + 78, y + 30, t1, 18).setOrigin(0, 0.5);
      text(this, x + 78, y + 58, t2, 12, '#e4def9', { align: 'left', wordWrap: { width: 136 } }).setOrigin(0, 0.5);
      for (const o of [g, im]) { const y0 = o.y; o.y = y0 + 30; o.alpha = 0; this.tweens.add({ targets: o, y: y0, alpha: 1, duration: 360, delay: 300 + k * 90, ease: 'Back.out' }); }
    });

    /* 3. Panneau d'action : créer une salle, ou rejoindre */
    const pw = Math.min(460, this.RW), px = RX - pw / 2, ph = Math.min(H - 110, 400), py = Y0 + 70 + (H - 70 - ph) / 2, pg = this.add.graphics();
    card3(pg, px, py, pw, ph, BP, { face: 0x3d3399, r: 22 });
    const rb = ribbon(this, RX, py + 2, 230, 34, BP, brawl ? 'LANCE LA BAGARRE' : 'JOUE À DEUX', 16); void rb;
    const cta = gbtn(this, RX, py + 96, pw - 50, 78, 'CRÉER UNE SALLE', brawl ? PAL.yellow : PAL.green, () => this.create_(this.mode), 28);
    this.tweens.add({ targets: cta.c, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const mk = this.make.graphics({}, false); mk.fillStyle(0xffffff).fillRoundedRect(RX - (pw - 50) / 2, py + 96 - 42, pw - 50, 78, 16);
    shine(this, mk.createGeometryMask(), RX - (pw - 50) / 2, py + 54, pw - 50, 78, 2200);
    text(this, RX, py + 160, 'Tu reçois un code à partager.', 13, '#d9d3ff');
    const dg = this.add.graphics(); dg.fillStyle(0x8a84c8, 0.6).fillRect(RX - pw / 2 + 30, py + 212, pw / 2 - 110, 2).fillRect(RX + 80, py + 212, pw / 2 - 110, 2);
    hd(this, RX, py + 212, 'ou rejoins un pote', 15, '#d9d3ff');
    const fy = py + 242;
    well(pg, RX - pw / 2 + 22, fy - 6, pw - 44, 80, 16, 0x2a2270);
    this.code = field(this, RX - pw / 2 + 32, fy + 2, pw - 44 - 20 - 170, 64, { placeholder: 'CODE', max: 4, onEnter: () => this.join() });
    Object.assign(this.code.el.style, { textTransform: 'uppercase', letterSpacing: '8px', textAlign: 'center', fontSize: '26px' });
    this.code.el.autocapitalize = 'characters';
    gbtn(this, RX + pw / 2 - 32 - 80, fy + 32, 160, 60, 'REJOINDRE', PAL.blue, () => this.join(), 20);
    this.msg = text(this, RX, fy + 98, '', 14, T.rose, { wordWrap: { width: pw - 30 } });
    if (!account.me) text(this, RX, py + ph - 20, 'Connecte-toi (Profil) pour que tes potes te reconnaissent.', 11, '#bdb6ea');
    for (const o of [pg, cta.c]) { const x0 = o.x; o.x = x0 + 80; o.alpha = 0; this.tweens.add({ targets: o, x: x0, alpha: 1, duration: 420, delay: 150, ease: 'Back.out' }); }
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
    button(this, X, Y0 + 252, 'Inviter un pote', () => shareText(this, `Viens jouer à Patrick's Gang avec moi ! Code de la salle : ${room.code}`), { w: 260, h: 48, size: 18, fill: 0x9be7ff, shadow: 0x4f8fb0 });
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
      c.add(panel(this, R0, y, RW, 60, p ? C.panel2 : C.panel, p && p.id === room.id ? C.gold : brawl ? (tm ? 0xff8a9a : 0x9be7ff) : C.border));
      if (!p) { c.add(text(this, R0 + RW / 2, y + 30, brawl ? `Place libre · ${TEAM_NAME[tm]}` : 'En attente d’un joueur…', 16, '#c9c3ee')); continue; }
      const tex = mosKey('a', 2, p.skin);
      c.add(this.add.image(R0 + 46, y + 30, this.textures.exists(tex) ? tex : mosTex(this, 'a', 2, 'classique')).setScale(1.2));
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
