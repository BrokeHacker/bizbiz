import Phaser from 'phaser';
import { preloadVoices } from '../voice';
import { loseLife } from '../lives';
import { resolveLevel, mulberry, type LvData } from '../data/levels';
import { World } from '../game/world';
import { opt, joyVel } from '../settings';
import { Renderer, BTN, DASH, HOME, MUTE, BOOST_BTN, DENY, JOY } from '../game/render';
import { DEPTH } from '../game/backgrounds';
import { use, count, LIVE, GEMS_PER_STAR, CONTINUE_PRICE, BRAWL_WIN, BRAWL_CAP, today, type BId } from '../boosters';
import { sfx } from '../audio';
import { music } from '../music';
import { save, persist, discover } from '../save';
import { dist } from '../util';
import { onResize, view } from '../view';
import { addXP, addBrawlXP, buzzMul, addStats, checkQuests, mosKey } from '../cosmetics';
import { hasChest, chestTier, rollLoot, applyLoot, lootLabel, type Loot } from '../loot';
import { current, type Room } from '../net/room';
import { snapshot, applySnap, myInput, applyInput, type Snap } from '../net/sync';
import { toast } from '../share';
import { setBase, winLandscape, lockOrientation, rotatePrompt, portraitOK } from '../orient';

/** Partie en ligne : LvData + drapeau. */
export type NetLv = LvData & { net?: boolean };

export class GameScene extends Phaser.Scene {
  private loot: Loot[] | null = null;
  private world!: World;
  private rend!: Renderer;
  private steer: number | null = null;
  private ended = false;
  /** En ligne : la salle, et les étoiles décidées par l'hôte (chez l'invité). */
  private room: Room | null = null;
  private finStars: boolean[] | null = null;

  constructor() { super('Game'); }

  private lv!: LvData;
  private aim: (p: Phaser.Input.Pointer) => void = () => {};

  create(data: NetLv) {
    this.lv = data;
    this.room = data.net ? current : null; this.finStars = null;
    const L = resolveLevel(data);
    // Souche du jour : tout le hasard de la partie suit la graine commune.
    const rnd = Math.random;
    if (L.daily) Math.random = mulberry(L.seed! ^ 0x5eed);
    this.events.once('shutdown', () => { Math.random = rnd; });
    this.world = new World(L);
    this.world.onDiscover = id => discover(id);
    this.world.onSfx = n => sfx.play(n);
    this.loot = null;
    if (this.room) this.setupNet(this.room);
    else if (hasChest(L)) {
      this.world.placeChest(chestTier(L));
      // Le butin est tiré dès l'ouverture mais reste secret : il n'est révélé (et donné) qu'en fin de mission réussie.
      this.world.onChestOpen = () => {
        const loot = this.loot = rollLoot(this.world.chest!.tier as never);
        return loot.map(l => ({ label: lootLabel(l), icon: l.k === 'gems' ? 'globule' : l.k === 'boost' ? 'b_' + l.id : l.k === 'life' ? 'heart' : l.k === 'xp' ? 'xp' : l.k === 'frags' ? (l.id === '*' ? 'bzzlood' : mosKey('a', 2, l.id)) : 'star', css: l.k === 'gems' ? '#ffd166' : l.k === 'frags' ? '#b39ddb' : l.k === 'item' ? '#9dffbf' : l.k === 'xp' ? '#ff8a9a' : '#ffffff' }));
      };
    }
    // Bonus de départ choisis au briefing : consommés maintenant.
    const pre = this.room ? [] : (data.boost || []).filter(id => use(id as BId));
    this.world.applyPre(pre);
    // Bzzrawl! se joue en paysage : zone logique horizontale dès que l'écran l'est.
    const brawl = !!this.world.brawl;
    if (brawl) {
      lockOrientation('landscape');
      if (!winLandscape() && !portraitOK) {
        const w = this.world, me = w.mos[w.me] || w.m, teams: [string[], string[]] = [[], []];
        for (const o of w.mos) if (!o.gone) teams[o.team ? 1 : 0].push(o.name || 'Moustique');
        const pr = rotatePrompt('BZZRAWL! · ' + w.L.name.toUpperCase(), teams, me.name || 'Moustique');
        this.events.once('shutdown', pr.close);
      }
    }
    this.rend = new Renderer(this, this.world);
    // Le rendu a fixé les limites de l'écran : on replace le coffre là où le doigt peut l'atteindre.
    if (!this.room && this.world.chest) this.world.placeChest(this.world.chest.tier);
    this.steer = null; this.ended = false;
    // Bzzrawl! se joue en musique ; les autres modes restent silencieux (on doit entendre les dormeurs).
    sfx.unlock(); if (this.world.brawl) music.play('brawl'); else music.stop(); preloadVoices();
    this.cameras.main.fadeIn(180, 11, 13, 26);
    // Profondeur (vue 3/4) : vignette, étalonnage et léger flou « maquette » sur les bords. Lieux déjà passés en 3/4 seulement.
    if (DEPTH.has(this.world.L.scene) && this.renderer.type === Phaser.WEBGL && !/[?&]nofx=1/.test(location.search)) {
      const fx = this.cameras.main.postFX;
      const cm = fx.addColorMatrix(); cm.saturate(0.3); cm.contrast(0.08); cm.brightness(1.2, true);
      fx.addTiltShift(0.5, 1.2, 0.3, 0.7, 1.2, 0.8);
      fx.addVignette(0.5, 0.5, 0.85, 0.3);
    }

    // Le doigt cache le moustique : sur tactile, on vise un peu au-dessus du doigt.
    const aim = this.aim = (p: Phaser.Input.Pointer) => { const c = this.cameras.main, q = c.getWorldPoint(p.x, p.y); this.world.setTarget(q.x, q.y - (p.wasTouch ? 56 : 0) / c.zoom); };
    const hit = (p: Phaser.Input.Pointer, b: { x: number; y: number; r: number }, pad = 10) => dist(p.x, p.y, b.x, b.y) < b.r + pad;

    // Sur téléphone, le navigateur rejoue chaque toucher en faux événement souris (à l'endroit tapé) :
    // sur un appareil tactile, on ignore donc complètement la souris.
    const touchDev = view(this).touch || navigator.maxTouchPoints > 0;
    let touchSeen = touchDev;
    const isMouse = (p: Phaser.Input.Pointer) => !p.wasTouch && !(p.event as PointerEvent | undefined)?.pointerType?.match(/touch|pen/);
    // Zone de PIQUER, large : un pouce qui tape à côté du bouton pique quand même, et ne déplace JAMAIS le moustique.
    const inBiteZone = (p: Phaser.Input.Pointer) => { const v = view(this), low = v.wide ? 210 : 290; return hit(p, BTN, 50) || (p.x > v.VW - 200 && p.y > v.VH - low); };
    const inBoostZone = (p: Phaser.Input.Pointer) => BOOST_BTN.some(b => hit(p, b, 22));
    const inDash = (p: Phaser.Input.Pointer) => !!this.world.brawl && hit(p, DASH, 22);
    const overHud = (p: Phaser.Input.Pointer) => inDash(p) || inBiteZone(p) || hit(p, HOME, 10) || hit(p, MUTE, 10) || inBoostZone(p);
    const boost = (id: BId) => {
      if (this.world.over || this.world.pending) return;
      if (this.room) { toast(this, 'Pas de bonus en ligne (pour l’instant).'); return; }
      if (count(id) <= 0) { DENY[id] = Date.now(); sfx.play('miss'); return; } // pas de boutique en plein niveau
      if (this.world.useBooster(id)) use(id);
    };
    const release = (p?: Phaser.Input.Pointer) => {
      if (!p || this.steer === p.id) { this.steer = null; if (JOY.on) { JOY.on = false; const m = this.world.m; this.world.setTarget(m.x, m.y); } }
    };
    // Paysage tactile : joystick flottant, posé là où le pouce touche l'écran.
    const joyMove = (p: Phaser.Input.Pointer) => { const dx = p.x - JOY.ox, dy = p.y - JOY.oy, d = Math.hypot(dx, dy), k = d > JOY.R ? JOY.R / d : 1; JOY.dx = dx * k; JOY.dy = dy * k; };
    JOY.on = false;

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const mouse = isMouse(p);
      if (!mouse) touchSeen = true; else if (touchSeen) return;
      sfx.unlock();
      // Un doigt qui sert à un bouton ne pilote jamais le moustique (même s'il réutilise l'identifiant d'un ancien doigt).
      if (!mouse && this.steer === p.id) { this.steer = null; JOY.on = false; JOY.dx = JOY.dy = 0; }
      const bb = BOOST_BTN.find(b => hit(p, b, 14)); if (bb) { boost(bb.id); return; }
      if (!mouse && inDash(p)) { this.dash(); return; }
      if (!mouse && inBiteZone(p)) { this.bite(); return; }
      if (hit(p, HOME, 12)) { sfx.play('click'); this.pauseGame(); return; }
      if (hit(p, MUTE, 8)) { sfx.toggleMute(); return; }
      if (!mouse && overHud(p)) return;
      // Bord de l'écran : souvent la paume ou le pouce qui tient le téléphone. Pas de pilotage depuis là.
      if (!mouse) { const v = view(this); if (p.x < 14 || p.x > v.VW - 14) return; }
      // Souris (ordinateur) : le moustique suit déjà le curseur, donc n'importe quel clic pique.
      if (mouse) { if (!overHud(p)) aim(p); this.bite(); return; }
      this.steer = p.id;
      if (view(this).wide && opt().pilot === 'joy') {
        // Flottant : la base se pose sous le pouce. Fixe : base toujours en bas à gauche.
        JOY.on = true; JOY.dx = JOY.dy = 0;
        if (opt().joy === 'fixed') { JOY.ox = 120; JOY.oy = view(this).VH - 120; joyMove(p); } else { JOY.ox = p.x; JOY.oy = p.y; }
        return;
      }
      aim(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const mouse = isMouse(p);
      // Doigt toujours posé mais « perdu » (sortie de l'écran, touchcancel iOS…) : on le reprend au vol au lieu de figer le moustique.
      if (!mouse && this.steer === null && p.isDown && !overHud(p) && !inBiteZone(p)) {
        this.steer = p.id;
        if (view(this).wide && opt().pilot === 'joy') { JOY.on = true; if (opt().joy !== 'fixed') { JOY.ox = p.x; JOY.oy = p.y; JOY.dx = JOY.dy = 0; } }
      }
      if (this.steer === p.id && !mouse) {
        if (!p.isDown) { release(p); return; } // doigt levé sans « pointerup » (appel, notification…)
        if (JOY.on) { joyMove(p); return; }
        aim(p); // le doigt qui pilote peut glisser partout, même sur PIQUER : sinon le coin bas-droit est inatteignable (coffres)
        return;
      }
      // Souris sans clic (ordinateur seulement) : le moustique suit le curseur, sauf au-dessus des boutons.
      if (mouse && !touchSeen && !overHud(p)) aim(p);
    });
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    // Le pouce qui déborde du jeu ne doit pas lâcher le joystick : seule la souris est concernée par « gameout ».
    this.input.on('gameout', () => { if (!touchSeen) release(); });
    const cancel = () => release();
    this.game.canvas.addEventListener('touchcancel', cancel);
    this.events.once('shutdown', () => this.game.canvas.removeEventListener('touchcancel', cancel));
    this.input.mouse?.disableContextMenu();
    this.input.keyboard?.on('keydown-SPACE', () => this.bite());
    this.input.keyboard?.on('keydown-E', () => this.dash());
    this.input.keyboard?.on('keydown-SHIFT', () => this.dash());
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => { const b = LIVE.find(l => l.key === e.key); if (b && BOOST_BTN.some(x => x.id === b.id)) boost(b.id); });

    onResize(this, () => this.rend.layout());
    this.events.once('shutdown', () => { sfx.buzz(0); this.rend.destroy(); });
  }

  private pauseGame() {
    const w = this.world; if (w.over || this.ended || this.scene.isActive('Settings')) return;
    this.steer = null; JOY.on = false; JOY.dx = JOY.dy = 0; sfx.buzz(0);
    const L = w.L;
    this.scene.launch('Settings', { name: L.name, obj: L.objText(w), online: !!this.room,
      onResume: () => { if (!this.room) this.scene.resume(); },
      onRestart: !this.room && L.ch ? () => { this.scene.stop(); this.scene.start('Brief', { id: L.id }); } : undefined,
      onQuit: () => { if (!this.room) this.scene.resume(); this.quit(); } });
    if (!this.room) this.scene.pause();
  }
  private quit() { sfx.buzz(0); this.room?.leave(); this.scene.start(this.room ? 'Online' : 'Menu'); }

  /** Piquer : en ligne, l'invité demande à l'hôte (c'est lui qui décide). */
  private bite() { if (this.room && !this.room.isHost) { if (!this.world.m.bite) this.room.send('bite'); } else this.world.tryBite(); }

  /** Dard-éclair (Bzzrawl!) : l'invité le lance chez lui (réactif) et prévient l'hôte, qui gère l'impact. */
  private dash() {
    const w = this.world; if (!w.brawl) return;
    if (w.dash() && this.room && !this.room.isHost) this.room.send('dash');
  }

  /** Bzzrawl! : résultat vu par ce joueur. */
  private brawlResult() { const b = this.world.brawl!; return b.win < 0 ? 'draw' : b.win === this.world.mos[this.world.me].team ? 'win' : 'lose'; }

  /** Partie en ligne : moustiques des autres joueurs, échanges réseau. */
  private setupNet(room: Room) {
    const w = this.world, players = room.lobby.players;
    for (const p of players) {
      if (p.slot === 0) Object.assign(w.mos[0], { id: p.id, name: p.name, skin: p.skin, team: p.team });
      else w.addMos(p.id, p.name, p.skin, p.team);
    }
    w.me = Math.max(0, w.mos.findIndex(m => m.id === room.id));
    if (w.brawl) { const k = [0, 0]; w.mos.forEach((_, i) => { w.use(i); w.spawnAt(k[w.m.team]++); w.m.spawn = 1; }); }
    w.use(w.me);
    w.puppet = !room.isHost;
    const idx = (id: string) => w.mos.findIndex(m => m.id === id);
    const offs: (() => void)[] = [];
    if (room.isHost) {
      const q: string[] = [];
      w.onSfx = n => { sfx.play(n); q.push(n); };
      offs.push(room.on<number[]>('in', (a, f) => { const i = idx(f); if (i > 0) applyInput(w, i, a); }));
      offs.push(room.on('bite', (_d, f) => { const i = idx(f); if (i > 0) w.act(i, () => w.tryBite()); }));
      offs.push(room.on('dash', (_d, f) => { const i = idx(f); if (i > 0) w.act(i, () => w.dash()); }));
      offs.push(room.on<string>('left', id => { const i = idx(id); if (i > 0) { w.mos[i].gone = true; toast(this, `${w.mos[i].name} a quitté la partie.`); } }));
      this.time.addEvent({ delay: 100, loop: true, callback: () => { if (!w.over) room.send('st', snapshot(w, q.splice(0))); } });
    } else {
      offs.push(room.on<Snap>('st', s => { if (w.over) return; applySnap(w, s); for (const n of s.sfx as string[]) sfx.play(n); }));
      offs.push(room.on<{ result: string; stars: boolean[]; score: number; win?: number; bs?: [number, number] }>('fin', d => {
        w.score = d.score; w.result = d.result; w.over = true; this.finStars = d.stars;
        if (w.brawl && d.win !== undefined) { w.brawl.win = d.win; if (d.bs) w.brawl.score = d.bs; }
      }));
      offs.push(room.on('hostGone', () => { if (!w.over) { toast(this, 'L’hôte a quitté la partie.'); this.time.delayedCall(1200, () => this.scene.start('Online')); } }));
      this.time.addEvent({ delay: 80, loop: true, callback: () => { if (!w.over) room.send('in', myInput(w)); } });
    }
    this.events.once('shutdown', () => offs.forEach(f => f()));
  }

  update(_t: number, dms: number) {
    const w = this.world;
    if (!w.over) {
      // Filet de sécurité anti-joystick bloqué : le joystick n'est actif que si SON doigt est réellement posé.
      if (JOY.on) {
        const fp = this.steer === null ? undefined : this.input.manager.pointers.find(q => q.id === this.steer);
        if (!fp || !fp.isDown) { this.steer = null; JOY.on = false; JOY.dx = JOY.dy = 0; const m = w.m; w.setTarget(m.x, m.y); }
      } else if (this.steer !== null) {
        const fp = this.input.manager.pointers.find(q => q.id === this.steer);
        if (!fp || !fp.isDown) this.steer = null;
      }
      w.joy = JOY.on ? joyVel(JOY.dx, JOY.dy, JOY.R) : null;
      w.update(Math.min(0.033, dms / 1000));
      sfx.buzz(w.buzzVol, w.buzzFreq * buzzMul());
    }
    this.rend.draw();
    if (w.over && !this.ended) {
      this.ended = true; sfx.buzz(0);
      // Seconde chance (missions de campagne) : on propose de reprendre contre des Bzz.
      const L0 = w.L;
      if (this.room?.isHost) this.room.send('fin', { result: w.result, stars: w.result === 'win' && !w.brawl ? w.starConds() : [false, false, false], score: Math.floor(w.score), win: w.brawl?.win, bs: w.brawl?.score });
      if (!this.room && w.result && w.result !== 'win' && !L0.infinite && !L0.epidemic && w.continues < CONTINUE_PRICE.length) {
        const TT: Record<string, [string, string]> = { splat: ['SPLAT !', 'Une claque bien placée.'], timeout: ['Temps écoulé…', 'Il te manquait quelques secondes.'], baby: ['OUINNNN !', 'Le bébé s’est réveillé.'], protect: ['RATÉ !', 'Il ne fallait pas le toucher.'], spotted: ['REPÉRÉ !', 'On t’a vu une fois de trop.'] };
        const [title, sub] = L0.fail?.[w.result] || TT[w.result] || ['Raté…', ''];
        this.scene.launch('Continue', { title, sub, left: L0.objText(w), n: w.continues, timeout: w.result === 'timeout',
          onYes: () => { w.revive(); this.ended = false; this.scene.resume(); },
          onNo: () => { this.scene.resume(); this.finish(); } });
        this.scene.pause();
        return;
      }
      this.finish();
    }
  }

  private finish() {
    const w = this.world;
    if (w.brawl) {
      const res = this.brawlResult(), me = w.mos[w.me], won = res === 'win', b = w.brawl;
      const pass = addBrawlXP(won);
      addStats(won, w.cracks, true);
      // Bzz de victoire, plafonnés par jour.
      let gemsWon = 0;
      if (won) {
        const bd = save.brawlDay && save.brawlDay.d === today() ? save.brawlDay : { d: today(), n: 0 };
        if (bd.n < BRAWL_CAP) { bd.n++; gemsWon = BRAWL_WIN; save.gems += gemsWon; }
        save.brawlDay = bd; persist();
      }
      this.time.delayedCall(450, () => this.scene.start('End', {
        ...this.lv, passXP: pass.xp, passUp: pass.up, unlockedNow: checkQuests().map(i => i.name), gemsWon, result: res, score: Math.round(me.dep), record: false, stars: [], t: w.t,
        cracks: w.cracks, bites: w.bites, livesLost: w.livesLost, infected: 0, mutations: 0, strain: '', bs: b.score.map(Math.floor), team: me.team, boost: undefined,
      }));
      return;
    }
    {
      const L = w.L, score = Math.floor(w.score);
      let stars: boolean[] = [], record = false, gemsWon = 0, lifeLost = false;
      const infected = w.people.filter(p => p.dz).length;
      if (L.infinite) { if (score > save.best) { save.best = score; record = true; persist(); } }
      else if (L.epidemic) {
        stars = w.starConds(); const n = stars.filter(Boolean).length;
        if (L.daily) {
          const dd = save.daily;
          if (dd.n !== L.daily) { save.daily = { n: L.daily, best: 0, stars: 0, inf: 0 }; }
          if (score > save.daily.best) { save.daily.best = score; record = true; }
          save.daily.stars = Math.max(save.daily.stars, n); save.daily.inf = Math.max(save.daily.inf, infected);
        } else {
          if (score > save.epiBest) { save.epiBest = score; record = true; }
          save.stars.epi = Math.max(save.stars.epi || 0, n);
        }
        persist();
      }
      else {
        // Étoiles d'UNE seule partie, et seulement si elle est gagnée. On garde le meilleur total.
        const won = w.result === 'win';
        stars = this.finStars || (won ? w.starConds() : [false, false, false]);
        if (won) save.done[L.id] = true;
        else if (L.ch && !this.room) { loseLife(); lifeLost = true; }
        const n = stars.filter(Boolean).length, best = save.stars[L.id] || 0;
        if (n > best) {
          gemsWon = (n - best) * GEMS_PER_STAR; save.gems += gemsWon;
          save.stars[L.id] = n;
          save.sbits[L.id] = stars.reduce((b, on, i) => b | (on ? 1 << i : 0), 0);
        }
        persist();
      }
      const won = w.result === 'win', nst = stars.filter(Boolean).length;
      const pass = addXP(won, nst, score, !!(L.infinite || L.epidemic));
      addStats(won, w.cracks);
      // Coffre : gagné seulement si la mission est réussie.
      let chest: { tier: string; loot: Loot[] } | null = null, chestLost = false;
      if (w.chest && w.chest.open > 0) {
        if (won) { const loot = this.loot || rollLoot(w.chest.tier as never); if (applyLoot(L.id, loot)) pass.up = true; chest = { tier: w.chest.tier, loot }; }
        else chestLost = true;
      }
      const unlockedNow = checkQuests().map(i => i.name);
      this.time.delayedCall(450, () => this.scene.start('End', {
        passXP: pass.xp, passUp: pass.up, unlockedNow, chest, chestLost,
        ...this.lv, result: w.result, score, record, stars, t: w.t,
        cracks: w.cracks, bites: w.bites, livesLost: w.livesLost,
        infected, mutations: w.mutations, gemsWon, lifeLost, boost: undefined, strain: (w.m.germ || { id: L.germ || '' }).id,
      }));
    }
  }
}
