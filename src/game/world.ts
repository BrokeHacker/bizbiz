import { is3d, VIEW3D } from '../data/variant';
import { tierOf, slapRange, type Tier, type SlapCause } from '../data/balance';
import { PLACES } from '../data/places';
import { power, type Power } from '../champions';
import { equipped } from '../cosmetics';
import { PERKS, perkOf, mkPerk, type PerkState } from '../powers';
import { W, H } from '../config';
const TOPY = 140; // le moustique ne vole pas dans le mur du fond (il s'arrête à la plinthe)
const MARG = 20; // marge entre le centre du moustique et les murs/
import { Plan, type Rect } from './rooms';
import { THROW, THROW_SHOUT, VOICE_AIM, VOICE_AIM_OBJ, VOICE_THROW, LINES, type Level, type PersonDef, type GuardDef } from '../data/levels';
import { rand, clamp, dist, pick, segDist, angDiff } from '../util';
import { type Dz, dzFromId, dzName, dzCss, mutate, SECRETS } from '../data/diseases';
import { NESTS, KING, FESTIN_GOAL, ROI_GOAL, TEAM_NAME, TEAM_CSS, TEAM_COL, REVEAL } from '../data/brawl';

/**
 * Simulation pure du jeu : aucune dépendance au rendu.
 * La scène appelle update(dt), lit l'état et dessine. Les sons passent par `onSfx`.
 */

export type Pose = 'lying' | 'seated' | 'rising' | 'standing' | 'returning' | 'lowering';
export type PState = 'sleep' | 'awake' | 'rage';

export interface Zone { c?: boolean; x?: number; y?: number; r?: number; x1?: number; y1?: number; x2?: number; y2?: number; w?: number; name: string }
export interface Geo { standing?: boolean; hx: number; hy: number; e1x: number; e1y: number; e2x: number; e2y: number; ax1?: number; ay1?: number; ax2?: number; ay2?: number; zones: Zone[] }

export interface Person extends Omit<PersonDef, 'dz'> {
  annoy: number; alert: number; state: PState; st: number; itch: number;
  /** Où ça gratte (dernière piqûre) : zone + point, relatif au corps couché ou repère local debout. */
  itchZone?: string; itchX?: number; itchY?: number;
  hand: { x: number; y: number; t: number; wind: number; phase: 'wind' | 'slap' } | null;
  lvl: number; bubble: string; bubT: number; zt: number;
  slaps: number; pause: number; wantThrow: boolean; cracked: number;
  headset: number; hsMax: number; headsetBack: number; hsOffT: number; hsHint: number; alertMul: number;
  ammo: number; nextType: string | null;
  throwing: { t: number; type: string; wind: number; ax: number; ay: number } | null;
  pose: Pose; poseT: number; sx: number; sy: number; upT: number; face: number; walk: number; exposedT: number;
  /** Vitesse de marche lissée (accélère / freine au lieu de démarrer pile). */
  vx: number; vy: number; chase: boolean;
  /** Maladie (null = en bonne santé), incubation restante, minuteurs des symptômes. */
  dz: Dz | null; dzInc: number; dzCd: Record<string, number>;
  sw: number; swX: number; swY: number; sneezeT: number;
  /** En train de partir (resto, bureau…) / parti pour de bon. */
  leaving: boolean; out: boolean; regen: number; biteAge: number; wokeOnce: boolean;
  /** Pièce (niveaux à plusieurs pièces) et sang déjà donné. */
  room: number; given: number;
}

export interface Guard { d: GuardDef; x: number; y: number; i: number; dirn: 1 | -1; ang: number; look: number; pause: number; spotCd: number; walk: number; bubble: string; bubT: number }

export interface FloatText { x: number; y: number; t: string; c: string; big: boolean; life: number; max: number; id: number }
export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; c: number; r: number }
export interface Proj { x: number; y: number; vx: number; vy: number; type: string; rot: number; spin: number; trav: number; range: number; owner: Person; done?: boolean; drop?: boolean }

const ZONES: Record<string, { pts: number; an: number; al: number; bl: number; label?: string }> = {
  visage: { pts: 200, an: 18, al: 55, bl: 25 },
  bras: { pts: 120, an: 12, al: 35, bl: 32 },
  ventre: { pts: 280, an: 22, al: 40, bl: 40, label: 'VENTRE ! ' },
  'crâne': { pts: 220, an: 16, al: 50, bl: 28, label: 'CRÂNE ! ' },
};

let textId = 0;
/** Tourne un angle vers une cible d'au plus `max` radians (chemin le plus court). */
const turnTo = (a: number, b: number, max: number) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + Math.max(-max, Math.min(max, d)); };

export interface Mos {
  x: number; y: number; vx: number; vy: number; tx: number; ty: number; lives: number; blood: number;
  bite: null | { p: Person; zone: string; t: number; x: number; y: number }; inv: number; wing: number; dead: number; ang: number; germ: Dz | null; blow: number;
  /** En ligne : identifiant du joueur, pseudo, skin, équipe, pièce, position cible reçue du réseau. */
  id: string; name: string; skin: string; team: number; room: number; nx?: number; ny?: number; gone?: boolean;
  /** Bzzrawl! : étourdi, dard en cours, recharge du dard, réapparition, n° de réapparition, sang rapporté. */
  stun: number; dash: number; dashCd: number; dashHit: boolean; respawn: number; spawn: number; dep: number;
  /** Pouvoir signature du champion (null = aucun). */
  pk?: PerkState | null;
}
/** Durée d'une piqûre (s). */
const BITE_T = 0.5;
const mkMos = (): Mos => ({ x: 470, y: 700, vx: 0, vy: 0, tx: 470, ty: 700, lives: 3, blood: 70, bite: null, inv: 0, wing: 0, dead: 0, ang: 0, germ: null, blow: 0, id: '', name: '', skin: '', team: 0, room: 0, stun: 0, dash: 0, dashCd: 0, dashHit: false, respawn: 0, spawn: 0, dep: 0 });

/** Coffre : % de chances d'apparaître dans les 7 premières secondes (sinon forcé avant 30 s). */
const CHEST_EARLY = 0.4;
/** Durée de chaque fenêtre d'ouverture (s) : elle raccourcit à chaque ratage, 3 chances au total. */
const CHEST_LEN = [3.5, 3, 2.5];
/** Délai (s) avant le retour du coffre après le 1er, puis le 2e ratage. */
const CHEST_RETURN: [number, number][] = [[9, 13], [14, 19]];

export class World {
  L: Level; t = 0; dur: number; score = 0; combo = 1; comboT = 0; light = 0; shake = 0;
  over = false; result: string | null = null; endT = 0; pending: string | null = null; winT = -1;
  parts: Particle[] = []; texts: FloatText[] = []; proj: Proj[] = [];
  clouds: { x: number; y: number; r: number; t: number; max: number }[] = [];
  floor: { x: number; y: number; type: string; rot: number; life: number }[] = [];
  /** Coffre caché (campagne) : on le « pique » pour l'ouvrir. Contenu gagné si la mission réussit. */
  chest: { x: number; y: number; room: number; tier: string; t: number; opening: boolean; open: number; at: number; items: { label: string; icon: string; css: string }[];
    /** Fenêtres d'ouverture : instants de début (s), fenêtre en cours (temps restant), fenêtres manquées. */
    wins: number[]; win: number; missed: number } | null = null;
  /** Dernier dormeur qui a craqué (effets cosmétiques). */
  lastCrack: Person | null = null;
  bites = 0; cracks = 0; livesLost = 0; spotted = 0; babyMax = 0;
  buzzVol = 0; buzzFreq = 520;
  /** Moustique « courant » : celui du joueur local, ou celui qu'on met à jour (voir use()). */
  m: Mos = mkMos();
  /** Tous les moustiques de la partie (plusieurs en ligne). mos[0] = l'hôte. */
  mos: Mos[] = [this.m];
  /** Indice du moustique du joueur local. */
  me = 0;
  /** Invité en ligne : la partie est calculée par l'hôte, on ne fait qu'afficher et piloter son moustique. */
  puppet = false;
  private cyc = 0;
  /** Statistiques de contagion. */
  infections = 0; mutations = 0; epi = false; seen = new Set<string>();
  onDiscover: (id: string) => void = () => {};
  people: Person[];
  torch: { owner: number; cd: number; on: number; ang: number; base: number; spotCd: number } | null;
  baby: { x: number; y: number; alert: number; cry: boolean; z: number } | null;
  onSfx: (name: string) => void = () => {};
  /** Tirage du butin à l'ouverture du coffre (fourni par la scène) : ce qui s'affiche au-dessus du coffre. */
  onChestOpen: () => { label: string; icon: string; css: string }[] = () => [];
  /* Mécaniques de lieu */
  guards: Guard[] = [];
  lampT = 0; spotCd = 0;
  bumpT = 0; bumpWarn = 0;
  gust = { t: 0, on: 0, x: 0, y: 0 };
  flashT = 0; flashing = 0;
  /* Suivi des missions */
  /** Bonus actifs : multiplicateurs de départ et minuteurs des bonus en partie. */
  boost = { speed: 1, drain: 1, panne: 0, trompe: 0, berceuse: 0 };
  /** Joystick du joueur local : vitesse voulue (0..~1), ou null quand le pouce est levé. */
  joy: [number, number] | null = null;
  /** Compétences du champion joué (rapidité, piqûre, résistance) — voir champions.ts. */
  pow: Power = power();
  continues = 0;
  /** Plan à plusieurs pièces : pièce du moustique, pièce éclairée, portes ouvertes. */
  plan: Plan | null = null; mRoom = 0; lightRoom = -1; doorOpen: boolean[] = []; doorWarn: number[] = [];
  /** Bzzrawl! : scores d'équipe, équipe qui tient le lit (-1 personne, 2 disputé), gagnant, gouttes de sang au sol. */
  brawl: { mode: 'festin' | 'roi'; score: [number, number]; goal: number; hold: number; win: number; drops: { x: number; y: number; v: number; t: number }[] } | null = null;
  sucked = 0; zoneBites: Record<string, number> = {}; left = 0; maxCombo = 1; woke = 0; protectMax = 0;

  /** Paliers d'équilibrage du niveau (claques, lancers, vitesses) : voir data/balance.ts. */
  tier: Tier;
  constructor(L: Level) {
    this.tier = tierOf(L);
    if (is3d(L.id)) this.tier = { ...this.tier, ...(VIEW3D.tier as any) };
    this.L = L; this.dur = L.dur; this.pow = power(undefined, !!L.brawl);
    this.people = L.people.map(d => ({
      pose: 'lying', poseT: 0, sx: 0, sy: 0, upT: 0, face: 0, walk: 0, exposedT: 0, vx: 0, vy: 0, chase: false,
      ammo: this.tier.ammo, throwing: null, nextType: L.throws.length ? pick(L.throws) : null, wantThrow: false,
      annoy: 0, alert: 0, state: 'sleep', st: 0, itch: 0, hand: null, lvl: 1, bubble: '', bubT: 0, zt: Math.random() * 3,
      slaps: 0, pause: 0.25, cracked: 0, headsetBack: 0, hsOffT: 0, alertMul: 1, hsHint: 0,
      sw: 0, swX: 0, swY: 0, sneezeT: 0, room: 0, given: 0, dzInc: 0, dzCd: {}, leaving: false, out: false, regen: 0, biteAge: 99, wokeOnce: false,
      ...d, headset: d.headset || 0, hsMax: d.headset || 0, dz: d.dz ? dzFromId(d.dz) : null,
    } as Person));
    // Classe : à chaque partie, les élèves prennent des bureaux au hasard (et ne sont jamais pile au centre).
    if (L.scene === 'classroom' && !L.map) {
      const free = PLACES.classroom.spots.map(s => ({ ...s })).sort(() => Math.random() - 0.5);
      for (const p of this.people) if (p.seat !== undefined) { const s = free.pop(); if (s) { p.x = s.x + rand(-9, 9); p.y = s.y + rand(-4, 10); } }
    }
    for (const p of this.people) {
      if (p.seat !== undefined) { p.pose = 'seated'; p.sx = p.x; p.sy = p.y; p.face = p.seat; }
      p.alertMul *= this.tier.wake;
      if (p.exposed) p.exposedT = 1e9;
      if (p.awake) { p.state = 'awake'; (p as any).sl = 0; (p as any).wk = ((p as any).wk || 0) + 1; p.alert = 75; p.slaps = this.rollSlaps(p, 'noise', false); p.st = 0; p.pause = rand(0.5, 1.5); }
    }
    if (L.map) {
      const pl = this.plan = new Plan(L.map);
      this.bounds = { x0: 0, y0: 0, x1: pl.MW, y1: pl.MH };
      for (const p of this.people) p.room = Math.max(0, pl.roomAt(p.x, p.y));
      this.updDoors();
    }
    if (L.start) { const m = this.m; m.x = m.tx = L.start.x; m.y = m.ty = L.start.y; }
    if (this.plan) this.mRoom = this.m.room = Math.max(0, this.plan.roomAt(this.m.x, this.m.y));
    this.guards = (L.guards || []).map(d => ({ d, x: d.path[0][0], y: d.path[0][1], i: 0, dirn: 1, ang: 0, look: 0, pause: 1, spotCd: 0, walk: 0, bubble: '', bubT: 0 }));
    this.bumpT = rand(4, 7); this.gust.t = rand(5, 8); this.flashT = L.flash || 0;
    if (L.germ) this.m.germ = dzFromId(L.germ);
    this.torch = L.torch !== undefined ? { owner: L.torch, cd: rand(5, 7), on: 0, ang: 0, base: 0, spotCd: 0 } : null;
    this.baby = L.baby ? { x: L.baby.x, y: L.baby.y, alert: 0, cry: false, z: 0 } : null;
    if (L.brawl) { this.brawl = { mode: L.brawl, score: [0, 0], goal: L.brawl === 'roi' ? ROI_GOAL : FESTIN_GOAL, hold: -1, win: -1, drops: [] }; this.m.blood = 0; }
  }

  /* ---------- Bzzrawl! ---------- */
  /** Remet le moustique courant à son nid. */
  spawnAt(k = 0) {
    const m = this.m, n = NESTS[m.team] || NESTS[0];
    m.x = m.tx = n.x + (m.team ? -20 : 20); m.y = m.ty = n.y + (k % 2 ? 50 : -50);
    m.vx = m.vy = 0; m.dead = 0; m.inv = 2; m.stun = 0; m.dash = 0; m.bite = null; m.respawn = 0; m.spawn++; m.blood = 0; m.lives = 3;
    if (this.plan) this.mRoom = m.room = Math.max(0, this.plan.roomAt(m.x, m.y));
  }
  /** Dard-éclair : ruée vers la cible. */
  dash() {
    const m = this.m; if (!this.brawl || m.dashCd > 0 || m.dead > 0 || m.stun > 0 || m.bite || this.over) return false;
    let dx = m.tx - m.x, dy = m.ty - m.y; const d = Math.hypot(dx, dy);
    if (d < 20) { dx = Math.cos(m.ang); dy = Math.sin(m.ang); } else { dx /= d; dy /= d; }
    m.vx = dx * 980; m.vy = dy * 980; m.ang = Math.atan2(dy, dx); m.dash = 0.22; m.dashCd = 4; m.dashHit = false;
    this.onSfx('click'); return true;
  }
  /** Le moustique est-il dans une cachette ? */
  inHide(o: Mos) { return !!this.plan && o.dead <= 0 && this.plan.hideAt(o.x, o.y) >= 0; }
  /**
   * Bzzrawl! : `o` est-il invisible pour `viewer` ? Oui s'il est caché, ennemi, et pas trop près.
   * Piquer, lancer son dard ou être étourdi fait sortir de l'ombre.
   */
  hiddenFor(o: Mos, viewer: Mos) {
    if (!this.brawl || o === viewer || o.team === viewer.team || !this.inHide(o)) return false;
    if (o.dash > 0 || o.stun > 0 || o.bite) return false;
    return dist(o.x, o.y, viewer.x, viewer.y) > REVEAL;
  }
  /** Laisse tomber du sang au sol (vol, chute). */
  dropBlood(x: number, y: number, v: number) {
    const b = this.brawl; if (!b || v < 1) return;
    const n = Math.min(4, Math.max(1, Math.round(v / 15)));
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283), r = rand(40, 70); let dx = x + Math.cos(a) * r, dy = y + Math.sin(a) * r;
      if (this.plan && !this.plan.free(dx, dy, this.doorOpen)) { dx = x; dy = y; } // jamais dans un meuble
      b.drops.push({ x: dx, y: dy, v: v / n, t: 15 });
    }
  }
  /** Chez l'hôte : dards, dépôts au nid, gouttes, lit du roi, victoire. */
  private updBrawl(dt: number) {
    const b = this.brawl!, alive = (m: Mos) => !m.gone && m.dead <= 0;
    this.mos.forEach((a, i) => {
      if (!alive(a)) return;
      // Dard : touche le premier ennemi croisé.
      if (a.dash > 0 && !a.dashHit) for (const e of this.mos) {
        if (e === a || e.team === a.team || !alive(e) || e.inv > 0 || e.stun > 0 || dist(a.x, a.y, e.x, e.y) > 46) continue;
        a.dashHit = true; e.stun = 1.5; e.bite = null; e.vx = a.vx * 0.5; e.vy = a.vy * 0.5; a.vx *= 0.2; a.vy *= 0.2; a.dash = 0;
        const lost = Math.floor(e.blood / 2); e.blood -= lost; this.dropBlood(e.x, e.y, lost);
        this.float(e.x, e.y - 34, lost > 0 ? `DARD ! −${lost} ml` : 'DARD !', TEAM_CSS[a.team], true);
        this.shake = Math.max(this.shake, 8); this.onSfx('hit'); this.burst(e.x, e.y, 12, [0xffffff, TEAM_COL[a.team]], [80, 260], 0.5, [2, 4]);
        break;
      }
      if (a.stun > 0) return;
      // Gouttes au sol
      for (const d of b.drops) if (d.v > 0 && a.blood < 100 && dist(a.x, a.y, d.x, d.y) < 36) { const k = Math.min(d.v, 100 - a.blood); a.blood += k; d.v -= k; if (i === this.me) this.onSfx('click'); }
      // Dépôt au nid
      const n = NESTS[a.team];
      if (b.mode === 'festin' && a.blood > 0 && dist(a.x, a.y, n.x, n.y) < n.r) {
        const k = Math.min(a.blood, 140 * dt); a.blood -= k; a.dep += k; b.score[a.team] = Math.min(b.goal, b.score[a.team] + k);
        if (a.blood <= 0.01) { a.blood = 0; this.float(n.x, n.y - 80, 'Sang déposé !', TEAM_CSS[a.team]); this.onSfx('power'); }
      }
    });
    b.drops.forEach(d => d.t -= dt); b.drops = b.drops.filter(d => d.v > 0.5 && d.t > 0);
    if (b.mode === 'roi') {
      const inside = this.mos.filter(m => alive(m) && m.stun <= 0 && dist(m.x, m.y, KING.x, KING.y) < KING.r);
      const teams = new Set(inside.map(m => m.team));
      const prev = b.hold; b.hold = teams.size === 0 ? -1 : teams.size > 1 ? 2 : inside[0].team;
      if (b.hold === 0 || b.hold === 1) { b.score[b.hold] = Math.min(b.goal, b.score[b.hold] + dt); for (const m of inside) m.dep += dt; }
      if (b.hold !== prev && (b.hold === 0 || b.hold === 1)) this.float(KING.x, KING.y - 170, `Les ${TEAM_NAME[b.hold]} tiennent le lit !`, TEAM_CSS[b.hold]);
    }
    if (this.pending) return;
    const [s0, s1] = b.score, end = s0 >= b.goal || s1 >= b.goal || this.t >= this.dur;
    if (end) {
      b.win = s0 === s1 ? -1 : s0 > s1 ? 0 : 1; this.pending = 'brawl'; this.endT = 1.8; this.onSfx('win');
      this.float(KING.x, KING.y - 60, b.win < 0 ? 'ÉGALITÉ !' : `VICTOIRE DES ${TEAM_NAME[b.win].toUpperCase()} !`, b.win < 0 ? '#ffd166' : TEAM_CSS[b.win], true);
    }
  }

  /* ---------- Entrées ---------- */
  /** Zone où le moustique peut voler (la zone visible, qui dépasse la zone de jeu sur grand écran). */
  bounds = { x0: 0, y0: 0, x1: W, y1: H };
  /** Niveau en vraie 3D (paysage) : arène plus large, Gérard dans son lit contre le mur ouest, moustique au centre. y0 = décalage du plan 3D dans le monde. */
  arena3d(rw: number, rd: number, y0: number) {
    this.bounds = { x0: 0, y0: 0, x1: rw, y1: y0 + rd };
    const g = this.people[0]; if (g) { g.x = 150; g.y = y0 + 520; g.dir = 1; g.sx = g.x; g.sy = g.y; }
    const m = this.m; m.x = m.tx = 560; m.y = m.ty = y0 + 380;
  }
  setTarget(x: number, y: number) { const b = this.bounds; this.m.tx = clamp(x, b.x0 + 12, b.x1 - 12); this.m.ty = clamp(y, Math.max(b.y0 + 100, TOPY), b.y1 - 12); }

  /* ---------- Plusieurs moustiques (en ligne) ---------- */
  /** Rend le moustique i « courant » (toutes les règles s'appliquent à this.m). */
  use(i: number) { this.m = this.mos[i] || this.mos[0]; this.mRoom = this.m.room; }
  /** Exécute f pour le moustique i, puis revient au joueur local. */
  act<T>(i: number, f: () => T): T { this.use(i); try { return f(); } finally { this.use(this.me); } }
  addMos(id: string, name: string, skin: string, team = 0) {
    const a = this.mos[0], n = mkMos();
    Object.assign(n, { id, name, skin, team, x: a.x + 60 * this.mos.length, y: a.y, tx: a.x + 60 * this.mos.length, ty: a.y, room: a.room, germ: a.germ });
    this.mos.push(n); return this.mos.length - 1;
  }
  /** Indice du moustique vivant le plus proche d'un point. */
  nearest(x: number, y: number) {
    let best = this.me, bd = 1e9;
    this.mos.forEach((m, i) => { if (m.gone || m.dead > 0) return; const d = dist(m.x, m.y, x, y); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  /** Place le coffre loin des dormeurs (dans la dernière pièce si le niveau en a plusieurs). */
  placeChest(tier: string) {
    const pl = this.plan, room = pl ? pl.rooms.length - 1 : 0, r = pl ? pl.rooms[room] : { x0: 0, y0: 0, x1: W, y1: H };
    const cands = [[90, 850], [W - 90, 850], [90, 560], [W - 90, 560], [W / 2, 880], [W / 2, 330]].map(([x, y]) => ({ x: r.x0 + x, y: r.y0 + y }));
    const far = (c: { x: number; y: number }) => Math.min(...this.people.map(p => dist(c.x, c.y, p.x, p.y)), 1e9);
    let seed = [...this.L.id].reduce((a, ch) => a * 17 + ch.charCodeAt(0), 3);
    // Niveau d'une seule pièce : l'écran montre tout le niveau, et les boutons du bas (PIQUER à droite, bonus à gauche)
    // captent le doigt. Le doigt se pose ~60 px sous le moustique : on écarte les coffres qu'on ne pourrait pas atteindre.
    const b = this.bounds, reach = (c: { x: number; y: number }) => pl || !((c.x > b.x1 - 230 && c.y + 60 > b.y1 - 300) || (c.y + 60 > b.y1 - 110));
    cands.splice(0, cands.length, ...cands.filter(reach));
    if (!cands.length) cands.push({ x: r.x0 + W / 2, y: r.y0 + 560 });
    const ok = cands.filter(c => far(c) > 190);
    const c = ok.length ? ok[(seed >>> 0) % ok.length] : cands.sort((a, b) => far(b) - far(a))[0];
    // Apparition pondérée (indépendante de la durée de la mission, certaines se jouent en 20 s) :
    // CHEST_EARLY % de chances d'apparaître dans les 7 premières secondes ; sinon, forcément dans les 23 suivantes.
    const first = this.L.id === 'c1_1' ? 5 : Math.random() < CHEST_EARLY ? rand(1.5, 7) : rand(7, 30); // 1-1 (tutoriel) : le coffre s'ouvre toujours à 5 s
    this.chest = { x: c.x, y: c.y, room, tier, t: 0, opening: false, open: 0, at: 0, items: [], wins: [first], win: 0, missed: 0 };
  }
  /** Début de la prochaine fenêtre d'ouverture du coffre (null s'il n'y en a plus). */
  chestNext() { const c = this.chest; return c && c.wins.length ? c.wins[0] : null; }
  /** Ouvrir le coffre fait un peu de bruit : les dormeurs de la pièce s'agitent. */
  private openChest() {
    const c = this.chest!; c.open = 0.01; c.opening = false; c.at = this.t; c.items = this.onChestOpen();
    this.shake = Math.max(this.shake, 6); this.onSfx('chestOpen');
    this.burst(c.x, c.y - 10, 26, [0xffd166, 0xfff6c8, 0xffffff], [120, 320], 0.8, [3, 6]);

    for (const p of this.people) if (!p.out && p.state === 'sleep' && (!this.plan || p.room === c.room)) { p.alert += 18 * p.alertMul; if (p.alert > 30) this.say(p, 'Hein ? CRIIIC ?', 1.2); }
  }

  /** Appui sur PIQUER pendant un recul/étourdissement : mémorisé 0,3 s puis rejoué. */
  biteBuf = 0;
  tryBite() {
    const m = this.m; if (m.bite || this.over) return;
    if (m.dead > 0 || m.stun > 0 || m.blow > 0) { this.biteBuf = 0.3; return; }
    this.biteBuf = 0;
    const c = this.chest;
    if (c && c.open <= 0 && !c.opening && dist(m.x, m.y, c.x, c.y - 6) < 72) {
      if (c.win > 0) { c.opening = true; c.t = 0; this.onSfx('click'); return; }
      const nx = this.chestNext(); this.onSfx('miss');
      this.float(c.x, c.y + 46, nx === null ? 'Verrouillé pour de bon…' : 'Verrouillé…', '#ffd166'); return;
    }
    if (c?.opening) return;
    if (this.baby) { const bh = this.babyHead(); if (dist(m.x, m.y, bh.x, bh.y) < 45) { this.float(m.x, m.y - 24, 'Pas le bébé, malheureux !', '#9be7ff'); return; } }
    const s = this.findBiteSpot();
    if (!s) { const dry = this.L.bloodCap ? this.findBiteSpot(true) : null; if (dry) { this.float(m.x, m.y - 30, dry.p.name + ' est À SEC !', '#ffd166', true); this.float(m.x, m.y - 6, 'Va piquer ailleurs', '#9ab3c9'); this.onSfx('miss'); return; } }
    if (s) m.bite = { p: s.p, zone: s.zone, t: 0, x: m.x, y: m.y };
    else { this.float(m.x, m.y - 24, 'Rien à piquer ici', '#9ab3c9'); this.onSfx('miss'); }
  }

  /* ---------- Géométrie ---------- */
  babyHead() { const b = this.baby!; return { x: b.x - 40, y: b.y }; }

  geo(p: Person): Geo {
    const d = p.dir;
    if (p.pose !== 'lying') {
      const sx = p.sx, sy = p.sy, f = p.face || 0, cf = Math.cos(f), sf = Math.sin(f), px = -sf, py = cf;
      const g: Geo = { standing: true, hx: sx, hy: sy, e1x: sx + px * 20, e1y: sy + py * 20, e2x: sx - px * 20, e2y: sy - py * 20, zones: [{ c: true, x: sx, y: sy, r: 22, name: 'crâne' }] };
      for (const s of [1, -1]) { const shx = sx + px * 30 * s, shy = sy + py * 30 * s; g.zones.push({ x1: shx, y1: shy, x2: shx + cf * 36, y2: shy + sf * 36, w: 17, name: 'bras' }); }
      return g;
    }
    const hx = p.x - 88 * d, hy = p.y;
    const g: Geo = { hx, hy, e1x: hx, e1y: hy - 25, e2x: hx, e2y: hy + 25, ax1: p.x - 30 * d, ay1: p.y + 28, ax2: p.x + 40 * d, ay2: p.y + 30, zones: [] };
    g.zones = [{ c: true, x: hx, y: hy, r: 30, name: 'visage' }, { x1: g.ax1, y1: g.ay1, x2: g.ax2, y2: g.ay2, w: 19, name: 'bras' }];
    if (p.exposedT > 0) g.zones.push({ x1: p.x - 50 * d, y1: p.y - 8, x2: p.x + 62 * d, y2: p.y - 8, w: 24, name: 'ventre' });
    return g;
  }

  /* ---------- Pièces ---------- */
  /** Rectangle de la pièce d'une personne (tout l'écran sur un niveau classique). */
  box(p: Person): Rect { return this.plan ? this.plan.rooms[p.room] : { x0: 0, y0: 0, x1: W, y1: H }; }
  /** Le moustique est-il dans la même pièce que cette personne ? */
  here(p: Person) { return !this.plan || p.room === this.mRoom; }
  /** Centre de la pièce du moustique (textes au milieu de l'écran). */
  ctr(dy = 0) { const r = this.plan ? this.plan.rooms[this.mRoom] : { x0: 0, y0: 0 }; return { x: r.x0 + 300, y: r.y0 + 480 + dy }; }
  doorState(i: number) {
    const d = this.plan!.doors[i].d;
    if (d.by !== undefined) return { open: this.people[d.by].cracked > 0, warn: 0 };
    if (!d.cycle) return { open: true, warn: 0 };
    const [o, c, ph = 0] = d.cycle, k = (this.t + ph) % (o + c);
    return { open: k < o, warn: k < o && k > o - 1.3 ? (k - (o - 1.3)) / 1.3 : 0 };
  }
  updDoors() {
    if (!this.plan) return;
    const before = this.doorOpen.slice();
    this.plan.doors.forEach((_, i) => { const s = this.doorState(i); this.doorOpen[i] = s.open; this.doorWarn[i] = s.warn; });
    this.doorOpen.forEach((o, i) => {
      if (before[i] === undefined || before[i] === o) return;
      const g = this.plan!.doors[i];
      if (g.d.by !== undefined && o) { this.float(g.cx, g.cy - 40, 'PORTE OUVERTE !', '#7dffa8', true); this.onSfx('power'); }
      else if (dist(this.m.x, this.m.y, g.cx, g.cy) < 700) { this.float(g.cx, g.cy - 30, o ? 'Porte ouverte' : 'CLAC ! Porte fermée', o ? '#7dffa8' : '#ffb36e'); if (!o) this.onSfx('thud'); }
    });
  }
  /** Point vers lequel voler : la cible, ou la prochaine porte si elle est dans une autre pièce. */
  steerPt() {
    const m = this.m, pl = this.plan;
    if (!pl) return { x: m.tx, y: m.ty };
    const tr = pl.roomAt(m.tx, m.ty);
    if (tr < 0 || tr === this.mRoom) return { x: m.tx, y: m.ty };
    const path = pl.path(this.mRoom, tr, this.doorOpen);
    // Porte fermée sur le chemin : on va l'attendre devant.
    const wait = path ? null : pl.path(this.mRoom, tr, this.doorOpen.map(() => true));
    if (wait?.length) { const g = pl.doors[wait[0]]; return g.d.a === this.mRoom ? g.pa : g.pb; }
    if (!path || !path.length) return { x: m.tx, y: m.ty };
    const g = pl.doors[path[0]], fromA = g.d.a === this.mRoom, near = fromA ? g.pa : g.pb, far = fromA ? g.pb : g.pa;
    const inDoor = m.x >= g.pass.x0 && m.x <= g.pass.x1 && m.y >= g.pass.y0 && m.y <= g.pass.y1;
    return inDoor || dist(m.x, m.y, near.x, near.y) < 50 ? far : near;
  }
  /** Déplace le moustique en glissant le long des murs. */
  moveMos(nx: number, ny: number) {
    const m = this.m, pl = this.plan;
    // Pas de téléportation à travers un mur fin (gros dt, élan d'une rafale ou d'un dash) : on avance par petits pas.
    const dx = nx - m.x, dy = ny - m.y, n = Math.min(40, Math.ceil(Math.hypot(dx, dy) / 8));
    if (n > 1) { const x0 = m.x, y0 = m.y; for (let i = 1; i <= n; i++) this.moveMos1(x0 + dx * i / n, y0 + dy * i / n); return; }
    this.moveMos1(nx, ny);
  }
  private moveMos1(nx: number, ny: number) {
    const m = this.m, pl = this.plan;
    if (!pl) { m.x = nx; m.y = ny; return; }
    const o = this.doorOpen;
    if (pl.free(nx, ny, o)) { m.x = nx; m.y = ny; }
    else if (pl.free(nx, m.y, o)) { m.x = nx; m.vy *= 0.5; }
    else if (pl.free(m.x, ny, o)) { m.y = ny; m.vx *= 0.5; }
    else { m.vx *= -0.3; m.vy *= -0.3; }
    if (!pl.free(m.x, m.y, o)) {
      // Coincé (porte refermée, meuble, rafale…) : on ressort au point libre le plus proche, sans tuer l'élan —
      // avant, le moustique pouvait rester figé indéfiniment s'il atterrissait dans un meuble.
      let s = pl.snap(m.x, m.y, this.mRoom);
      if (!pl.free(s.x, s.y, o)) {
        found: for (let r = 10; r <= 260; r += 10) for (let i = 0; i < 24; i++) {
          const a = i / 24 * Math.PI * 2, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r;
          if (pl.free(x, y, o)) { s = { x, y }; break found; }
        }
      }
      m.x = s.x; m.y = s.y; m.vx *= 0.3; m.vy *= 0.3;
    }
    const r = pl.roomAt(m.x, m.y); if (r >= 0 && pl.air[r] && m.y >= pl.air[r].y0) this.mRoom = m.room = r;
  }

  bodyPos(p: Person) { return p.pose === 'lying' ? { x: p.x, y: p.y } : { x: p.sx, y: p.sy }; }
  upSpot(p: Person) { if (p.seat !== undefined) return { x: p.x, y: p.y }; const b = this.box(p), s = p.upSide || (p.y - b.y0 < 480 ? -1 : 1); return { x: clamp(p.x + 30 * p.dir, b.x0 + 50, b.x1 - 50), y: clamp(p.y + 92 * s, b.y0 + 180, b.y1 - 40) }; }

  /** Zone de piqûre : tolérante (marge) pour que « j'étais dessus » compte toujours, surtout au doigt. */
  biteDur() { return this.boost.trompe > 0 ? 0.15 : BITE_T / this.pow.bite; }
  findBiteSpot(withDry = false) {
    const m = this.m; if (m.dead > 0) return null;
    for (const grace of [0, 22]) {
      for (const p of this.people) {
        if (p.state === 'rage' || p.out) continue;
        if (!withDry && this.L.bloodCap && p.given >= this.L.bloodCap) continue; // à sec : on ne perd pas de temps dessus
        for (const z of this.geo(p).zones) {
          if (z.c ? dist(m.x, m.y, z.x!, z.y!) < z.r! + grace : segDist(m.x, m.y, z.x1!, z.y1!, z.x2!, z.y2!) < z.w! + grace) return { p, zone: z.name };
        }
      }
    }
    return null;
  }

  /** Piqûre interrompue : si elle était bien avancée, elle compte quand même (pas de frustration). */
  private abortBite(msg = 'Piqûre ratée !') {
    const b = this.m.bite; if (!b) return;
    const dur = this.biteDur();
    this.m.bite = null;
    if (!this.puppet && b.t >= dur * 0.45) this.finishBite(b);
    else this.float(this.m.x, this.m.y - 30, msg, '#ffb3c0');
  }

  nightFactor() { return this.L.infinite ? 1 + Math.min(this.t / 150, 3) * 0.6 : 1 + this.t / this.dur * 0.6; }

  /* ---------- Utilitaires ---------- */
  say(p: Person, t: string, d = 1.7) { p.bubble = t; p.bubT = d; }
  float(x: number, y: number, t: string, c: string, big = false) { this.texts.push({ x, y, t, c, big, life: big ? 1.6 : 1.1, max: big ? 1.6 : 1.1, id: ++textId }); }
  burst(x: number, y: number, n: number, c: number[], spd: [number, number], life: number, r: [number, number], ring = 0) {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), s = rand(spd[0], spd[1]); this.parts.push({ x: x + Math.cos(a) * ring, y: y + Math.sin(a) * ring, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, c: c[i % c.length], r: rand(r[0], r[1]) }); }
  }

  /** Nombre de claques d'après le tableau d'équilibrage : cause (bruit / piqûre) × jauge de craquage (< ou ≥ 75 %). */
  rollSlaps(p: Person, cause: SlapCause, hi?: boolean) {
    const [a, b] = slapRange(this.tier, cause, hi === undefined ? p.annoy : hi ? 100 : 0);
    return a + Math.floor(Math.random() * (b - a + 1));
  }
  resetAtk(p: Person, a: number, b: number) { p.st = 0; p.pause = rand(a, b); p.wantThrow = Math.random() < this.tier.throwShare; }
  canThrow(p: Person) { return this.L.throws.length > 0 && p.ammo > 0; }

  /* ---------- Piqûres ---------- */
  finishBite(b: NonNullable<World['m']['bite']>) {
    const p = b.p, m = this.m, Z = ZONES[b.zone] || ZONES.bras;
    let bl = Z.bl;
    if (this.L.bloodCap) {
      bl = Math.max(0, Math.min(bl, this.L.bloodCap - p.given)); p.given += bl;
      if (bl <= 0) this.float(b.x, b.y - 50, 'À SEC ! Va voir ailleurs', '#9ab3c9');
      else if (p.given >= this.L.bloodCap) this.float(b.x, b.y - 50, p.name + ' est à sec !', '#ffb36e');
    }
    this.sucked += bl; this.zoneBites[b.zone] = (this.zoneBites[b.zone] || 0) + 1;
    m.blood = Math.min(100, m.blood + bl);
    const pts = Math.round(Z.pts * this.combo * (this.boost.trompe > 0 ? 2 : 1) * this.pow.bite); this.score += pts; this.bites++;
    const hs = p.headset > 0;
    p.annoy = Math.min(100, p.annoy + Z.an * (hs ? 0.4 : 1) * this.pow.bite * (is3d(this.L.id) ? VIEW3D.annoyMul : 1)); p.alert += Z.al * p.alertMul; p.itch = hs ? 2 : 7;
    p.itchZone = b.zone;
    if (p.pose === 'lying') { p.itchX = b.x - p.x; p.itchY = b.y - p.y; }
    else { const f = p.face || 0, c = Math.cos(f), s = Math.sin(f), dx = b.x - p.sx, dy = b.y - p.sy; p.itchX = dx * c + dy * s; p.itchY = -dx * s + dy * c; }
    this.onSfx('bite');
    this.float(b.x, b.y - 24, (Z.label || '') + '+' + pts, '#ff8a9a', b.zone === 'ventre');
    if (hs) {
      p.headset--;
      this.float(p.x, p.y - 70, p.headset > 0 ? 'Le casque glisse…' : 'CASQUE TOMBÉ !', '#9be7ff', p.headset === 0);
      if (p.headset === 0) p.hsOffT = p.headsetBack;
    }
    p.biteAge = 0;
    if (p.state === 'awake') { const n = this.rollSlaps(p, 'bite'); if (n > p.slaps) { p.slaps = n; this.float(p.x + 70, p.y - 60, `${n} claque${n > 1 ? 's' : ''} !`, '#ff8a9a'); } }
    this.burst(b.x, b.y, 7, [0xd0142f], [30, 90], 0.6, [2, 3]);
    this.germBite(p, b.x, b.y);
  }

  /* ---------- Maladies ---------- */
  /** Croisement de la souche du moustique avec la personne piquée. */
  germBite(p: Person, x: number, y: number) {
    const m = this.m, g = m.germ;
    if (g && !p.dz) { this.infect(p, g, 'PIQÛRE'); return; }
    if (!p.dz) return;
    if (g && g.id !== p.dz.id) {
      const mu = mutate(g, p.dz);
      if (mu) {
        p.dz = mu; p.dzInc = 1.5; p.dzCd = {}; this.mutations++; m.germ = mu;
        const pts = 800 * this.combo; this.score += pts; this.shake = Math.max(this.shake, 8); this.onSfx('rage');
        this.float(x, y - 84, 'MUTATION !', dzCss(mu), true);
        this.float(x, y - 58, dzName(mu), dzCss(mu));
        this.float(x, y - 30, '+' + pts, dzCss(mu));
        this.burst(x, y, 18, [0x8bc34a, 0xf06292, 0xfff176], [60, 200], 0.9, [2, 4]);
        this.discover(mu); return;
      }
    }
    if (!g || g.id !== p.dz.id) { m.germ = p.dz; this.float(x, y - 54, 'Germe : ' + dzName(p.dz), dzCss(p.dz)); this.discover(p.dz); this.onSfx('click'); }
  }

  discover(d: Dz) { if (!this.seen.has(d.id)) { this.seen.add(d.id); this.onDiscover(d.id); } }

  infect(p: Person, d: Dz, how: string) {
    if (p.dz) return false;
    p.dz = d; p.dzInc = 2.5; p.dzCd = {}; this.infections++;
    const pts = 300 * this.combo; this.score += pts;
    const g = this.geo(p);
    this.float(g.hx, g.hy - 62, how + ' : CONTAMINÉ ! +' + pts, dzCss(d));
    this.burst(g.hx, g.hy, 12, [0x8bc34a, 0xc5e1a5], [40, 120], 0.8, [2, 3]);
    this.discover(d);
    if (!this.epi && this.people.length > 1 && this.people.every(q => q.dz)) {
      this.epi = true; const b = 1500 * this.combo; this.score += b; this.shake = 10; this.onSfx('spot');
      this.float(300, 440, 'ÉPIDÉMIE TOTALE ! +' + b, '#a5d66b', true);
    }
    return true;
  }

  has(p: Person, f: string) { return !!p.dz && p.dzInc <= 0 && p.dz.fx.includes(f as any); }
  near(p: Person, r: number) { const a = this.bodyPos(p); return this.people.filter(q => q !== p && !q.out && dist(a.x, a.y, this.bodyPos(q).x, this.bodyPos(q).y) < r); }

  /** Un ronfleur endormi à proximité couvre le bourdonnement. */
  snoreMask(g: Geo) {
    for (const q of this.people) if (this.has(q, 'ronfle') && q.state === 'sleep') { const h = this.geo(q); if (dist(h.hx, h.hy, g.hx, g.hy) < 260) return 0.4; }
    return 1;
  }

  updDisease(p: Person, dt: number, g: Geo) {
    if (!p.dz || p.state === 'rage') return;
    if (p.dzInc > 0) { p.dzInc -= dt; return; }
    const cd = p.dzCd, asleep = p.state === 'sleep', d = p.dir, col = dzCss(p.dz);
    const tick = (k: string, a: number, b: number) => { cd[k] = (cd[k] ?? rand(a * 0.3, b * 0.6)) - dt; if (cd[k] <= 0) { cd[k] = rand(a, b); return true; } return false; };
    if (this.has(p, 'ronfle') && asleep && tick('ronfle', 1.6, 2.4)) this.float(g.hx + 30 * d, g.hy - 34, 'RRRZZZ', '#a5d66b');
    if (this.has(p, 'hoquet') && tick('hoquet', 2.6, 4.2)) { this.float(g.hx, g.hy - 40, 'HIC !', '#ffc777'); p.alert = Math.min(100, p.alert + 4); }
    if (this.has(p, 'rire') && asleep && tick('rire', 6, 9)) {
      this.float(g.hx, g.hy - 46, 'HI HI HI !', '#ff8ab0', true); p.annoy += 3; this.score += 40 * this.combo;
      for (const q of this.near(p, 300)) if (q.state !== 'rage') { q.alert = Math.min(100, q.alert + 14); q.annoy += 5; }
      if (this.baby && dist(g.hx, g.hy, this.baby.x, this.baby.y) < 330) { this.baby.alert += 12; this.float(this.baby.x, this.baby.y - 70, 'Le bébé bouge…', '#9be7ff'); }
    }
    if (this.has(p, 'parle') && asleep && p.bubT <= 0 && tick('parle', 7, 10)) {
      this.say(p, pick(SECRETS), 2.8); const pts = 60 * this.combo; this.score += pts; this.float(g.hx, g.hy + 40, '+' + pts + ' potin', '#7fd6ff');
      for (const q of this.near(p, 300)) if (q.state !== 'rage') q.annoy += 3;
    }
    if (this.has(p, 'atchoum')) {
      if (p.sneezeT > 0) { p.sneezeT -= dt; if (p.sneezeT <= 0) this.sneeze(p); }
      else if (tick('atchoum', 7, 11)) { p.sneezeT = 0.9; this.float(g.hx, g.hy - 40, 'A… a…', '#fff39a'); }
    }
    if (this.has(p, 'somnam') && asleep && p.pose === 'lying' && tick('somnam', 11, 17)) this.sleepwalk(p);
    void col;
  }

  sneeze(p: Person) {
    const g = this.geo(p), m = this.m;
    this.float(g.hx, g.hy - 50, 'ATCHOUM !', '#fff39a', true); this.shake = Math.max(this.shake, 5); this.onSfx('spray');
    this.burst(g.hx, g.hy, 20, [0xd4e157, 0xf0f4c3], [80, 260], 0.7, [2, 3]);
    p.alert = Math.min(100, p.alert + 8);
    const dm = dist(m.x, m.y, g.hx, g.hy);
    if (m.dead <= 0 && dm < 170) {
      const a = Math.atan2(m.y - g.hy, m.x - g.hx); m.vx = Math.cos(a) * 1300; m.vy = Math.sin(a) * 1300; m.blow = 0.45; m.bite = null;
      this.float(m.x, m.y - 30, 'SOUFFLÉ !', '#fff39a');
    }
    for (const q of this.people) if (q !== p && !q.dz) { const h = this.geo(q); if (dist(h.hx, h.hy, g.hx, g.hy) < 230) this.infect(q, p.dz!, 'POSTILLONS'); }
  }

  sleepwalk(p: Person) {
    p.pose = 'rising'; p.poseT = 0; const s = this.upSpot(p); p.sx = s.x; p.sy = s.y; p.upT = 0; p.exposedT = 0;
    p.sw = rand(7, 10); p.swX = p.sx; p.swY = p.sy;
    this.say(p, pick(['…faut que j’aille au boulot…', '…j’arrive, maman…', '…où est la mer…', '…les croissants…', '…je vole…']), 1.8);
  }

  /** Errance du somnambule : marche au hasard et contamine ceux qu'il frôle. */
  updSleepwalk(p: Person, dt: number) {
    p.sw -= dt;
    if (p.sw <= 0) { p.pose = 'returning'; return; }
    if (dist(p.sx, p.sy, p.swX, p.swY) < 10) { const b = this.box(p); p.swX = clamp(p.sx + rand(-220, 220), b.x0 + 50, b.x1 - 50); p.swY = clamp(p.y + rand(-200, 200), b.y0 + 190, b.y1 - 40); }
    this.stepWalk(p, p.swX, p.swY, 60, dt); p.walk -= dt * 2; // pas traînants
    for (const q of this.people) if (q !== p && !q.dz) { const b = this.bodyPos(q); if (dist(p.sx, p.sy, b.x, b.y) < 100) this.infect(q, p.dz!, 'CONTACT'); }
  }

  /* ---------- Lancers ---------- */
  startThrow(p: Person) {
    const T = THROW[p.nextType!];
    p.throwing = { t: 0, type: p.nextType!, wind: T.wind * Math.max(0.7, 1 - (p.lvl - 1) * 0.06) * this.tier.windMul, ax: this.m.x, ay: this.m.y };
    if (p.pose === 'lying') p.exposedT = p.throwing.wind + 3.5;
    // Réplique parlée : celles de l'objet ont plus de chances de sortir ; sinon un cri drôle écrit (voix synthétique).
    const own = VOICE_AIM_OBJ[p.nextType!] ?? [], r = Math.random();
    const vl = own.length && r < 0.5 ? pick(own) : r < 0.85 ? pick(VOICE_AIM) : null;
    if (vl) { this.say(p, vl.t, p.throwing.wind + 0.4); this.onSfx(`line:${p.name}|${vl.id}`); }
    else { this.say(p, pick(THROW_SHOUT[p.nextType!] ?? LINES.throw), p.throwing.wind + 0.3); this.onSfx('shout:' + p.name); }
  }
  updThrow(p: Person, dt: number) {
    const th = p.throwing!, m = this.m; th.t += dt;
    const f = Math.min(1, dt * 3.2); th.ax += (m.x - th.ax) * f; th.ay += (m.y - th.ay) * f;
    if (th.t < th.wind) return;
    const g = this.geo(p), T = THROW[th.type];
    const tx = th.ax + m.vx * 0.15, ty = th.ay + m.vy * 0.15;
    let dx = tx - g.hx, dy = ty - g.hy; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    if (this.has(p, 'hoquet')) { const a = Math.atan2(dy, dx) + rand(-0.55, 0.55); dx = Math.cos(a); dy = Math.sin(a); this.float(g.hx, g.hy - 40, 'HIC !', '#ffc777'); }
    this.proj.push({ x: g.hx + dx * 20, y: g.hy + dy * 20, vx: dx * T.speed * this.tier.throwSpeed, vy: dy * T.speed * this.tier.throwSpeed, type: th.type, rot: 0, spin: rand(8, 14) * (Math.random() < 0.5 ? -1 : 1), trav: 0, range: T.cloud ? len : len + (is3d(this.L.id) ? VIEW3D.throwRange : 220), owner: p });
    { const vl = pick(VOICE_THROW); this.say(p, vl.t, 0.8); this.onSfx(`line:${p.name}|${vl.id}`); }
    this.onSfx('throw'); p.ammo--; p.slaps--; p.throwing = null; p.nextType = pick(this.L.throws); this.resetAtk(p, 0.7, 1.4);
  }
  updProj(dt: number) {
    const hitMos = (x: number, y: number, r: number) => this.mos.findIndex(m => !m.gone && m.dead <= 0 && m.inv <= 0 && dist(x, y, m.x, m.y) < r);
    for (const q of this.proj) {
      const T = THROW[q.type];
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.spin * dt; q.trav += Math.hypot(q.vx, q.vy) * dt;
      const j = hitMos(q.x, q.y, T.r);
      if (j >= 0) { this.say(q.owner, pick(LINES.hit)); this.use(j); this.loseLife(T.hit); q.done = true; q.drop = !T.cloud; }
      else if (q.trav >= q.range) { q.done = true; if (T.cloud) { this.clouds.push({ x: q.x, y: q.y, r: T.cloud, t: T.cloudT!, max: T.cloudT! }); this.onSfx('spray'); } else q.drop = true; }
      else if (this.plan && !this.plan.free(q.x, q.y, this.doorOpen) && this.plan.roomAt(q.x, q.y) !== q.owner.room) { q.done = true; q.drop = true; }
      else if (q.x < this.bounds.x0 - 60 || q.x > this.bounds.x1 + 60 || q.y < this.bounds.y0 + 40 || q.y > this.bounds.y1 + 60) q.done = true;
      if (q.done && q.drop) {
        const b = this.box(q.owner);
        this.floor.push({ x: clamp(q.x, b.x0 + 20, b.x1 - 20), y: clamp(q.y, b.y0 + 160, b.y1 - 20), type: q.type, rot: q.rot, life: 30 });
        this.onSfx('thud');
        if (this.baby && !this.baby.cry && dist(q.x, q.y, this.baby.x, this.baby.y) < 190) { this.baby.alert += 25; this.float(this.baby.x, this.baby.y - 70, 'Le bébé bouge…', '#9be7ff'); }
      }
    }
    this.proj = this.proj.filter(q => !q.done);
    for (const c of this.clouds) {
      c.t -= dt; const grow = Math.min(1, (c.max - c.t) * 4);
      const j = hitMos(c.x, c.y, c.r * grow); if (j >= 0) { this.use(j); this.loseLife('ASPHYXIÉ !'); }
    }
    this.clouds = this.clouds.filter(c => c.t > 0);
    for (const f of this.floor) f.life -= dt;
    this.floor = this.floor.filter(f => f.life > 0);
  }

  /* ---------- Se lever / marcher ---------- */
  /** Une seule attaque de dormeur à la fois (claque, lancer ou lever), avec une pause entre deux : lisibilité avant tout. */
  atkCd = 0; private wasAct = false;
  private actingNow(except?: Person) { return this.people.some(q => q !== except && !q.out && (q.throwing || q.hand || q.pose === 'rising')); }
  private atkFree(p: Person) { return this.atkCd <= 0 && !this.actingNow(p); }
  private atkTick(dt: number) {
    const act = this.actingNow();
    if (this.wasAct && !act) this.atkCd = this.tier.atkGap;
    this.wasAct = act; if (this.atkCd > 0) this.atkCd -= dt;
  }
  getUp(p: Person) {
    p.pose = 'rising'; p.poseT = 0; const s = this.upSpot(p); p.sx = s.x; p.sy = s.y; p.upT = 0; if (!p.exposed) p.exposedT = 0;
    this.say(p, pick(LINES.getUp), 1.4); this.onSfx('wake');
  }
  /** Marche lissée vers (gx,gy) : accélération, freinage à l'arrivée, pas proportionnels à la vitesse, demi-tours progressifs. */
  stepWalk(p: Person, gx: number | null, gy: number, spd: number, dt: number, turn = true) {
    let tx = 0, ty = 0, L = 0;
    if (gx !== null) { const dx = gx - p.sx, dy = gy - p.sy; L = Math.hypot(dx, dy); if (L > 3) { const v = spd * Math.min(1, L / 60); tx = dx / L * v; ty = dy / L * v; } }
    const a = Math.min(1, dt * 7); p.vx += (tx - p.vx) * a; p.vy += (ty - p.vy) * a;
    const sp = Math.hypot(p.vx, p.vy);
    p.sx += p.vx * dt; p.sy += p.vy * dt; p.walk += dt * (sp / 105) * 10;
    if (turn && sp > 20) p.face = turnTo(p.face, Math.atan2(p.vy, p.vx), dt * 9);
    return { L, sp };
  }

  updPose(p: Person, dt: number) {
    const m = this.m;
    if (p.pose === 'rising') { p.poseT += dt; if (p.sw <= 0) p.face = Math.atan2(m.y - p.sy, m.x - p.sx); if (p.poseT >= 0.45) { p.pose = 'standing'; p.upT = 0; } return; }
    if (p.pose === 'standing' && p.sw > 0 && p.state === 'sleep') { this.updSleepwalk(p, dt); this.clampStand(p); return; }
    if (p.pose === 'lowering') { p.poseT += dt; if (p.poseT >= 0.45) { if (p.seat !== undefined) { p.pose = 'seated'; p.sx = p.x; p.sy = p.y; p.face = p.seat; } else { p.pose = 'lying'; p.exposedT = p.exposed ? 1e9 : 0; } } return; }
    if (p.pose !== 'standing' && p.pose !== 'returning') return;
    p.upT += dt;
    let gx: number | null = null, gy = 0, spd = 105 + p.lvl * 12, turn = true;
    if (p.pose === 'returning') { const s = this.upSpot(p); gx = s.x; gy = s.y; spd = 160; }
    else {
      if (p.state !== 'rage') { p.face = turnTo(p.face, Math.atan2(m.y - p.sy, m.x - p.sx), dt * 10); turn = false; }
      if (p.upT > 9 && p.state !== 'rage') { p.pose = 'returning'; this.say(p, p.seat !== undefined ? 'Bon, je me rassois.' : 'Bon, je retourne me coucher.'); return; }
      const d = dist(m.x, m.y, p.sx, p.sy);
      // Hystérésis : il repart quand le moustique s'éloigne vraiment, au lieu de piétiner sur place.
      p.chase = p.chase ? d > 112 : d > 150;
      if (!(p.state === 'rage' || p.hand || p.throwing || m.dead > 0 || !this.here(p)) && p.chase) { gx = m.x + (p.sx - m.x) / d * 105; gy = m.y + (p.sy - m.y) / d * 105; }
    }
    const { L } = this.stepWalk(p, gx, gy, spd, dt, turn);
    if (gx !== null && L > 3 && this.baby && !this.baby.cry && dist(p.sx, p.sy, this.baby.x, this.baby.y) < 160) {
      this.baby.alert += 14 * dt;
      if (Math.random() < dt * 0.8) this.float(this.baby.x, this.baby.y - 70, 'Chut, les pas…', '#9be7ff');
    }
    this.clampStand(p);
    if (p.pose === 'returning' && L < 6) { p.pose = 'lowering'; p.poseT = 0; p.sw = 0; p.vx = p.vy = 0; }
  }
  clampStand(p: Person) { if (p.leaving) return; const b = this.box(p); p.sx = clamp(p.sx, b.x0 + 40, b.x1 - 40); p.sy = clamp(p.sy, b.y0 + 175, b.y1 - 30); }

  /* ---------- Craquage / vies ---------- */
  crack(p: Person) {
    p.state = 'rage'; p.st = 0; p.hand = null; p.throwing = null; p.lvl++; p.cracked++; this.cracks++; this.lastCrack = p;
    this.say(p, pick(this.L.noLight ? LINES.rageWhisper : p.leaves ? LINES.leave : LINES.rage), 2.6);
    if (p.protect === 'crack' && !this.pending && !this.L.done?.(this)) { this.pending = 'protect'; this.endT = 1.6; this.shake = 18; }
    const pts = 1000 * this.combo; this.score += pts; this.float(p.x, p.y - 95, 'CRAQUAGE ! +' + pts, '#ff5d73', true);
    if (p.hsMax && p.headsetBack) { p.headset = p.hsMax; this.float(p.x, p.y + 80, 'Il remet son casque !', '#9be7ff'); }
    this.combo = Math.min(this.combo + 1, 5); this.comboT = 14; this.maxCombo = Math.max(this.maxCombo, this.combo); this.shake = 12; this.onSfx('rage');
    if (!this.L.noLight && !this.L.day) { this.light = 3.2; this.lightRoom = p.room; }
    if (this.baby) { this.baby.alert += 22; this.float(this.baby.x, this.baby.y - 70, 'Chuuut !', '#9be7ff'); }
    if (this.m.bite && this.m.bite.p === p) this.abortBite();
  }
  /** Pouvoir signature d'un moustique (créé à la demande). */
  pk(m: Mos = this.m): PerkState | null {
    if (m.pk === undefined) {
      const local = m === (this.mos[this.me] || this.m), id = (local ? equipped('skin') : m.skin) || 'classique';
      m.pk = perkOf(id) ? mkPerk(id, local ? this.pow.lvl : 1) : null;
    }
    return m.pk;
  }
  /** Ninja caché (invisible pour les dormeurs et les gardes). */
  hid(m: Mos = this.m) { return !!m.pk?.hid; }
  private reveal(m: Mos) {
    const k = m.pk; if (!k?.hid) return; k.hid = false; k.still = 0;
    this.burst(m.x, m.y, 10, [0x2a2240, 0x6b5a9a, 0xb69cff], [40, 140], 0.45, [3, 6]);
  }
  loseLife(txt: string) {
    const m = this.m, pk = this.pk(m);
    // Coccinelle : la carapace encaisse une tape, puis se recharge.
    if (pk?.id === 'coccinelle' && pk.cd <= 0 && txt !== 'ÉPUISÉ !' && m.dead <= 0) {
      pk.cd = PERKS.coccinelle.val[pk.tier]; m.inv = 1.2; m.bite = null; this.shake = Math.max(this.shake, 9); this.onSfx('shell');
      this.burst(m.x, m.y, 18, [0xff3b4e, 0x1a1414, 0xff3b4e, 0xffe0e0], [90, 280], 0.6, [3, 5], 36);
      this.float(m.x, m.y - 30, 'CARAPACE !', '#ff6b78', true); return;
    }
    this.reveal(m);
    // Résistance du champion : une chance d'encaisser le coup sans dommage.
    if (txt !== 'ÉPUISÉ !' && m.dead <= 0 && Math.random() < this.pow.dodge) {
      m.inv = 1; m.bite = null; this.shake = Math.max(this.shake, 6); this.onSfx('hit');
      this.float(m.x, m.y - 30, 'ESQUIVE !', '#7dffa8', true); return;
    }
    if (this.brawl) {
      // Bzzrawl! : pas de game over. On lâche son sang et on réapparaît au nid.
      if (m.dead > 0) return;
      this.livesLost++; m.bite = null; m.stun = 0; m.dash = 0; this.shake = Math.max(this.shake, 10); this.onSfx('hit');
      this.burst(m.x, m.y, 16, [0x3a2a20, 0xc0102a, 0x3a2a20], [60, 240], 0.7, [2, 4]);
      this.float(m.x, m.y - 30, txt, '#ff5d73', true);
      this.dropBlood(m.x, m.y, Math.floor(m.blood)); m.blood = 0;
      m.dead = 1; m.respawn = 3; m.vx = 0; m.vy = 0; return;
    } m.lives--; this.livesLost++; m.inv = 2; m.bite = null; this.shake = 16; this.onSfx('hit');
    this.burst(m.x, m.y, 16, [0x3a2a20, 0xc0102a, 0x3a2a20], [60, 240], 0.7, [2, 4]);
    this.float(m.x, m.y - 30, txt, '#ff5d73', true);
    this.combo = 1; this.comboT = 0;
    if (m.lives <= 0) { m.dead = 1; m.vx = 0; m.vy = 0; if (!this.pending && this.mos.every(x => x.dead > 0 || x.gone)) { this.pending = 'splat'; this.endT = 1.1; } }
    else { m.vx = rand(-300, 300); m.vy = -260; }
  }

  /* ---------- Mises à jour ---------- */
  updMos(dt: number) {
    const m = this.m; m.wing += dt * 70; if (m.inv > 0) m.inv -= dt;
    const pk = this.pk(m);
    if (pk) {
      if (pk.cd > 0) pk.cd = Math.max(0, pk.cd - dt); if (pk.on > 0) pk.on = Math.max(0, pk.on - dt);
      if (pk.hid && (m.dash > 0 || m.stun > 0 || m.bite || m.dead > 0 || m.blow > 0)) this.reveal(m);
    }
    if (m.dashCd > 0) m.dashCd = Math.max(0, m.dashCd - dt);
    if (this.brawl && m.dead > 0 && !this.puppet) { m.respawn -= dt; if (m.respawn <= 0) { this.spawnAt(m.spawn); return; } }
    if (m.stun > 0 && m.dead <= 0) {
      m.stun -= dt; m.vx *= Math.pow(0.02, dt); m.vy *= Math.pow(0.02, dt); m.ang += dt * 14;
      this.moveMos(clamp(m.x + m.vx * dt, this.bounds.x0 + MARG, this.bounds.x1 - MARG), clamp(m.y + m.vy * dt, Math.max(this.bounds.y0 + 98, TOPY), Math.min(this.bounds.y1, this.plan ? 1e9 : H) - MARG));
      m.tx = m.x; m.ty = m.y; return;
    }
    if (m.dash > 0 && m.dead <= 0 && !m.bite) {
      m.dash -= dt;
      this.moveMos(clamp(m.x + m.vx * dt, this.bounds.x0 + MARG, this.bounds.x1 - MARG), clamp(m.y + m.vy * dt, Math.max(this.bounds.y0 + 98, TOPY), Math.min(this.bounds.y1, this.plan ? 1e9 : H) - MARG));
      if (m.dash <= 0) { m.vx *= 0.3; m.vy *= 0.3; }
      return;
    }
    if (m.dead > 0) { m.vy += 900 * dt; m.y = Math.min(this.bounds.y1 - 24, m.y + m.vy * dt); return; }
    if (m.bite) {
      const b = m.bite; b.t += dt; const k = Math.min(1, dt * 20); m.x += (b.x - m.x) * k; m.y += (b.y - m.y) * k; m.vx = 0; m.vy = 0;
      if (!this.puppet && b.t >= this.biteDur()) { this.finishBite(b); m.bite = null; }
      return;
    }
    if (m.blow > 0) {
      m.blow -= dt; m.vx *= Math.pow(0.05, dt); m.vy *= Math.pow(0.05, dt);
      this.moveMos(clamp(m.x + m.vx * dt, this.bounds.x0 + MARG, this.bounds.x1 - MARG), clamp(m.y + m.vy * dt, Math.max(this.bounds.y0 + 98, TOPY), Math.min(this.bounds.y1, this.plan ? 1e9 : H) - MARG));
      m.ang += dt * 25; return;
    }
    const spd = this.boost.speed * this.pow.speed, J = m === this.m ? this.joy : null;
    let MAX = 470 * spd * (pk?.on ? 1.45 : 1);
    const v0 = Math.hypot(m.vx, m.vy), wob = pk?.hid ? 0.12 : 1, tg0 = J ? null : this.steerPt();
    // Intention du joueur : direction du joystick, ou vers le point visé.
    const ix = J ? J[0] : tg0!.x - m.x, iy = J ? J[1] : tg0!.y - m.y, im = J ? Math.hypot(ix, iy) : Math.hypot(ix, iy) / 120;
    // Volt : virage serré à pleine vitesse → décharge (on repart net dans la nouvelle direction).
    if (pk?.id === 'robot' && pk.cd <= 0 && v0 > 200 && im > 0.5 && angDiff(Math.atan2(iy, ix), Math.atan2(m.vy, m.vx)) > 1.2) {
      pk.cd = PERKS.robot.val[pk.tier]; pk.on = 0.55; MAX = 470 * spd * 1.45;
      const a = Math.atan2(iy, ix); m.vx = Math.cos(a) * MAX; m.vy = Math.sin(a) * MAX; this.onSfx('zap');
      this.burst(m.x, m.y, 14, [0x5fe3ff, 0xfff176, 0xffffff], [120, 320], 0.4, [2, 3]);
    }
    if (J) {
      // Joystick : on vise une vitesse (et non un point) → réponse immédiate, freinage net quand on relâche le pouce.
      const vx = J[0] * MAX, vy = J[1] * MAX, k = Math.min(1, dt * 11);
      m.vx += (vx - m.vx) * k; m.vy += (vy - m.vy) * k;
      const wt = this.t * 7; m.vx += Math.sin(wt * 1.3) * 140 * wob * dt; m.vy += Math.cos(wt * 1.7) * 140 * wob * dt;
      MAX *= Math.max(1, Math.hypot(J[0], J[1])); m.tx = m.x + m.vx * 0.2; m.ty = m.y + m.vy * 0.2;
    } else {
      const tg = tg0!, ac = 28 * spd * spd, ax = (tg.x - m.x) * ac - m.vx * 7.5, ay = (tg.y - m.y) * ac - m.vy * 7.5;
      m.vx += ax * dt; m.vy += ay * dt;
      const wt = this.t * 7; m.vx += Math.sin(wt * 1.3) * 380 * wob * dt; m.vy += Math.cos(wt * 1.7) * 380 * wob * dt;
    }
    const sp = Math.hypot(m.vx, m.vy); if (sp > MAX) { m.vx *= MAX / sp; m.vy *= MAX / sp; }
    this.moveMos(clamp(m.x + m.vx * dt, this.bounds.x0 + MARG, this.bounds.x1 - MARG), clamp(m.y + m.vy * dt, Math.max(this.bounds.y0 + 98, TOPY), Math.min(this.bounds.y1, this.plan ? 1e9 : H) - MARG));
    // Ninja : immobile assez longtemps → disparaît ; bouger le révèle.
    if (pk?.id === 'ninja') {
      if (im < (J ? 0.15 : 0.3)) { pk.still += dt; if (!pk.hid && pk.still >= PERKS.ninja.val[pk.tier]) { pk.hid = true; this.onSfx('vanish'); this.burst(m.x, m.y, 12, [0x2a2240, 0x6b5a9a, 0xb69cff], [30, 110], 0.6, [4, 7]); } }
      else this.reveal(m);
    }
    if (sp > 40) { let da = Math.atan2(m.vy, m.vx) - m.ang; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; m.ang += da * Math.min(1, dt * 10); }
    if (!this.puppet && !this.brawl) { m.blood -= 2.3 * this.boost.drain * dt; if (m.blood <= 0) { m.blood = 55; this.loseLife('ÉPUISÉ !'); } }
  }

  updPerson(p: Person, dt: number) {
    if (p.out) return;
    if (p.leaving) { this.updLeave(p, dt); return; }
    const m = this.m, g = this.geo(p), lv = p.lvl, night = this.nightFactor();
    p.bubT -= dt; p.zt += dt; p.biteAge += dt; if (p.hsHint > 0) p.hsHint -= dt; if (p.exposedT > 0) p.exposedT -= dt;
    let stim = false;
    this.updPose(p, dt);
    if (p.state !== 'rage' && m.dead <= 0 && this.here(p)) {
      const d = Math.min(dist(m.x, m.y, g.e1x, g.e1y), dist(m.x, m.y, g.e2x, g.e2y)), R = 85;
      if (d < R) {
        if (p.headset > 0) { if (p.hsHint <= 0) { this.float(g.hx, g.hy - 50, 'Il entend rien… (casque)', '#9be7ff'); p.hsHint = 2.5; } }
        else { const k = 1 - d / R, wake = p.state === 'awake' ? 1.5 : 1; p.annoy += k * 22 * wake * dt * (is3d(this.L.id) ? VIEW3D.annoyMul : 1); p.alert += k * (40 + lv * 8) * night * p.alertMul * this.snoreMask(g) * dt; stim = true; this.score += k * 60 * dt * this.combo; }
      }
    }
    if (p.itch > 0) { p.itch -= dt; p.annoy += 3.5 * dt; }
    this.updDisease(p, dt, g);
    if (p.headsetBack && p.hsMax && p.headset === 0 && p.state === 'sleep') {
      p.hsOffT -= dt;
      if (p.hsOffT <= 0) { p.headset = p.hsMax; this.say(p, '*remet son casque*'); this.float(p.x, p.y - 70, 'Casque remis !', '#9be7ff'); }
    }
    if (this.light > 0 && p.state !== 'rage' && (!this.plan || p.room === this.lightRoom)) { p.alert += 45 * dt; stim = true; }
    if (!stim) { p.alert -= (p.state === 'sleep' ? 9 : 6) * dt; if (p.itch <= 0) p.annoy -= 1 * dt; }
    p.alert = clamp(p.alert, 0, 100); p.annoy = clamp(p.annoy, 0, 100);
    if (p.annoy >= 100 && p.state !== 'rage') { this.crack(p); return; }

    if (p.awake) p.alert = Math.max(p.alert, 70);
    if (p.protect) this.protectMax = Math.max(this.protectMax, p.protect === 'wake' ? p.alert : p.annoy);
    if (p.state === 'sleep') {
      if (p.alert >= 62 && p.protect === 'wake' && !this.pending && !this.L.done?.(this)) { this.pending = 'protect'; this.endT = 1.6; this.shake = 14; this.say(p, 'HEIN ?!'); }
      if (p.alert >= 62) { this.woke++; p.wokeOnce = true; if (p.sw > 0) { p.sw = 0; this.float(g.hx, g.hy - 50, 'Hein ? Où je suis ?', '#c9b8ec'); } p.state = 'awake'; (p as any).sl = 0; (p as any).wk = ((p as any).wk || 0) + 1; p.slaps = this.rollSlaps(p, p.biteAge < 1.5 ? 'bite' : 'noise'); this.resetAtk(p, 0.2, 0.6); this.say(p, p.slaps ? pick(LINES.wake) : '…bof, flemme.'); this.onSfx('wake'); }
      else if (p.alert > 30 && p.bubT <= 0 && Math.random() < dt * 0.6) this.say(p, pick(LINES.grumble));
    } else if (p.state === 'awake') {
      p.st += dt;
      const busy = p.pose === 'rising' || p.pose === 'lowering' || p.pose === 'returning', standing = p.pose === 'standing';
      if (p.throwing) this.updThrow(p, dt);
      else if (!p.hand) {
        if (!busy) {
          const bp = this.bodyPos(p), reach = this.light > 0 ? 520 : (is3d(this.L.id) ? VIEW3D.reach : standing ? 200 : 285), d = dist(m.x, m.y, bp.x, bp.y), ready = m.dead <= 0 && !this.hid(m) && p.st > p.pause && this.here(p) && this.atkFree(p);
          if (p.slaps <= 0 && p.awake) {
            // Éveillé en permanence : il reprend des forces au lieu de se rendormir.
            if (standing) p.pose = 'returning';
            p.regen += dt; if (p.regen > rand(2.5, 4)) { p.regen = 0; p.slaps = this.rollSlaps(p, 'noise'); this.resetAtk(p, 0.3, 1); }
          }
          else if (p.slaps <= 0) {
            if (standing) p.pose = 'returning';
            else if (p.st > 0.8) { p.state = 'sleep'; p.alert = Math.min(p.alert, 42); this.say(p, pick(LINES.backToBed)); }
          }
          else if (ready && this.canThrow(p) && (!is3d(this.L.id) || standing || ((p as any).wk >= 2 && (p as any).sl > 0) || d > reach * 1.6) && (d > reach || p.wantThrow)) { if (!standing && (is3d(this.L.id) ? (p as any).wk >= 2 && Math.random() < 0.5 : Math.random() < 0.35)) this.getUp(p); else this.startThrow(p); }
          else if (ready && d < reach) { const up = p.pose !== 'lying'; p.hand = { x: g.hx + (up ? Math.cos(p.face) * 40 : 40 * p.dir), y: g.hy + (up ? Math.sin(p.face) * 40 : 0), t: 0, wind: Math.max(0.42, 1.0 - lv * 0.1) * this.tier.windMul, phase: 'wind' }; }
          else if (ready && !standing && (!is3d(this.L.id) || ((p as any).wk >= 2 && (p as any).sl > 0)) && d > reach && Math.random() < dt * 0.35) this.getUp(p);
          else if (standing && p.alert < 30) p.pose = 'returning';
          else if (!standing && p.alert < 40 && !p.awake) { p.state = 'sleep'; this.say(p, '…zzz'); }
        }
      } else {
        const h = p.hand; h.t += dt;
        if (h.phase === 'wind') {
          const f = this.hid(m) ? 0 : Math.min(1, dt * (2.3 + lv * 0.5)); h.x += (m.x - h.x) * f; h.y += (m.y - h.y) * f;
          if (h.t >= h.wind) {
            h.phase = 'slap'; h.t = 0; this.onSfx('slap'); this.shake = Math.max(this.shake, 6);
            if (this.has(p, 'hoquet')) { h.x += rand(-70, 70); h.y += rand(-70, 70); this.float(h.x, h.y - 40, 'HIC ! Raté', '#ffc777'); }
            this.burst(h.x, h.y, 10, [0xfff0c8], [80, 200], 0.35, [2, 2], 30);
            if (this.baby && dist(h.x, h.y, this.baby.x, this.baby.y) < 180) { this.baby.alert += 30; this.float(this.baby.x, this.baby.y - 70, 'Le bébé bouge…', '#9be7ff'); }
            if (m.inv <= 0 && m.dead <= 0 && !this.hid(m) && dist(m.x, m.y, h.x, h.y) < 46) { this.say(p, pick(LINES.hit)); this.loseLife('SPLAT !'); }
            else if (this.hid(m)) this.say(p, 'Il a… disparu ?!', 1.2);
            else this.say(p, pick(LINES.miss), 1.2);
          }
        } else if (h.t > 0.35) { p.hand = null; p.slaps--; (p as any).sl = ((p as any).sl || 0) + 1; p.alert = Math.max(45, p.alert - 10); this.resetAtk(p, this.tier.gap[0], this.tier.gap[1]); }
      }
    } else if (p.state === 'rage') {
      p.st += dt; p.annoy = 100;
      if (p.st > 2.6 && p.leaves) { this.startLeave(p); return; }
      if (p.st > 2.6) { p.state = 'awake'; (p as any).sl = 0; (p as any).wk = ((p as any).wk || 0) + 1; p.st = 0; p.alert = 55; p.annoy = 0; p.hand = null; p.slaps = this.rollSlaps(p, 'bite', true); this.resetAtk(p, 0.3, 0.3); p.ammo = Math.max(p.ammo, this.tier.ammo); }
    }
  }

  /* ---------- Départs (resto, bureau, cinéma) ---------- */
  startLeave(p: Person) {
    p.leaving = true; p.hand = null; p.throwing = null; p.bubT = 0;
    if (p.pose === 'lying' || p.pose === 'seated') { p.sx = p.x; p.sy = p.y; }
    p.pose = 'standing'; this.left++;
    this.say(p, pick(LINES.leave), 2);
    this.float(p.x, p.y - 80, 'IL S’EN VA !', '#7dffa8', true);
  }
  updLeave(p: Person, dt: number) {
    const e0 = this.L.exit || { x: 300, y: H + 60 }, bx = this.box(p), e = { x: e0.x + bx.x0, y: e0.y + bx.y0 };
    const dx = e.x - p.sx, dy = e.y - p.sy, L = Math.hypot(dx, dy);
    if (L < 16) { p.out = true; return; }
    this.stepWalk(p, e.x, e.y, 170, dt);
    p.bubT -= dt;
  }

  /** Repéré (garde, lampe, explosion…) : tout le monde se réveille un peu. */
  spot(x: number, y: number, txt: string, src?: Person) {
    if (this.spotCd > 0 || this.m.dead > 0 || this.boost.panne > 0 || this.hid()) return;
    this.spotted++; this.spotCd = 2.2; this.onSfx('spot'); this.float(x, y - 34, txt, '#ffe08a', true);
    for (const q of this.people) if (q.state !== 'rage' && !q.out) q.alert = Math.min(100, q.alert + (q === src ? 100 : 45));
    if (this.L.maxSpotted !== undefined && this.spotted > this.L.maxSpotted && !this.pending) { this.pending = 'spotted'; this.endT = 1.4; }
  }

  updGuards(dt: number) {
    const m = this.m;
    for (const g of this.guards) {
      g.bubT -= dt; if (g.spotCd > 0) g.spotCd -= dt;
      const P = g.d.path, cone = g.d.cone ?? 250;
      if (g.pause > 0) { g.pause -= dt; g.look += dt; g.ang += Math.sin(g.look * 1.6) * dt * 1.4; }
      else {
        const [tx, ty] = P[g.i], dx = tx - g.x, dy = ty - g.y, L = Math.hypot(dx, dy), sp = (g.d.speed ?? 70) * dt;
        if (L <= sp) {
          g.x = tx; g.y = ty; g.pause = rand(1.2, 2.6); g.look = 0;
          if (P.length > 1) { if (g.i + g.dirn >= P.length || g.i + g.dirn < 0) g.dirn = (-g.dirn) as 1 | -1; g.i += g.dirn; }
          if (g.d.line && Math.random() < 0.4) { g.bubble = pick(g.d.line); g.bubT = 1.8; }
        } else {
          g.x += dx / L * sp; g.y += dy / L * sp; g.walk += dt * 10;
          let da = Math.atan2(dy, dx) - g.ang; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; g.ang += da * Math.min(1, dt * 6);
        }
      }
      const d = dist(m.x, m.y, g.x, g.y);
      if (m.dead <= 0 && g.spotCd <= 0 && d < cone && (!this.plan || this.plan.roomAt(g.x, g.y) === this.mRoom) && d > 20 && angDiff(Math.atan2(m.y - g.y, m.x - g.x), g.ang) < 0.42) {
        g.spotCd = 2.4; g.bubble = 'UN MOUSTIQUE !'; g.bubT = 1.6; this.spot(m.x, m.y, 'REPÉRÉ !');
      }
    }
  }

  lampOn(l: NonNullable<Level['lamps']>[number]) { if (this.boost.panne > 0) return false; if (!l.on) return true; const T = l.on + (l.off || 0); return ((this.t + (l.ph || 0)) % T) < l.on; }
  updEnv(dt: number) {
    const m = this.m, L = this.L;
    if (this.spotCd > 0) this.spotCd -= dt;
    this.updGuards(dt);
    // Lampes : y rester plus d'une demi-seconde = repéré
    let lit = false;
    for (const l of L.lamps || []) if (this.lampOn(l) && dist(m.x, m.y, l.x, l.y) < l.r && (!this.plan || this.plan.roomAt(l.x, l.y) === this.mRoom)) lit = true;
    this.lampT = lit && m.dead <= 0 ? this.lampT + dt : 0;
    if (this.lampT > 0.6) { this.spot(m.x, m.y, 'DANS LA LUMIÈRE !'); this.lampT = 0; }
    // Secousses du véhicule
    if (L.bumps) {
      if (this.bumpWarn > 0) {
        this.bumpWarn -= dt;
        if (this.bumpWarn <= 0) {
          const s = L.bumps; this.shake = Math.max(this.shake, 8 + s * 4); this.onSfx('slap');
          if (m.dead <= 0) { m.vx += rand(-1, 1) * 420 * s; m.vy += rand(-1, 1) * 420 * s; m.blow = 0.18 + 0.06 * s; if (m.bite) this.abortBite(); }
          for (const q of this.people) if (q.state === 'sleep') q.alert = Math.min(100, q.alert + 4 * s);
          this.bumpT = rand(5, 9) / (0.7 + 0.3 * s);
        }
      } else { this.bumpT -= dt; if (this.bumpT <= 0) { this.bumpWarn = 1; this.float(300, 300, pick(LINES.bump[L.scene] || LINES.bump.bus), '#ffe36e', true); } }
    }
    // Ventilateurs : tourbillon
    for (const f of L.fans || []) {
      const dx = m.x - f.x, dy = m.y - f.y, d = Math.hypot(dx, dy);
      if (d < f.r && d > 1 && m.dead <= 0 && !m.bite) { const k = (1 - d / f.r) * f.s; m.vx += (-dy / d * 1 + dx / d * 0.35) * k * 900 * dt; m.vy += (dx / d * 1 + dy / d * 0.35) * k * 900 * dt; }
    }
    // Coups de vent
    if (L.gusts) {
      const G = this.gust;
      if (G.on > 0) { G.on -= dt; if (m.dead <= 0 && !m.bite) { m.vx += G.x * L.gusts * 700 * dt; m.vy += G.y * L.gusts * 700 * dt; } }
      else { G.t -= dt; if (G.t <= 0) { const a = pick([0, Math.PI, 0.4, Math.PI - 0.4]); G.x = Math.cos(a); G.y = Math.sin(a); G.on = 2.6; G.t = rand(6, 10); this.float(300, 300, G.x > 0 ? 'COUP DE VENT →' : '← COUP DE VENT', '#bfe7ff', true); } }
    }
    // Cinéma : explosion à l'écran = la salle s'illumine
    if (L.flash) {
      if (this.flashing > 0) this.flashing -= dt;
      this.flashT -= dt;
      if (this.flashT <= 2.4 && this.flashT + dt > 2.4) this.float(300, 230, 'Ça va exploser à l’écran…', '#ffb36e');
      if (this.flashT <= 0) {
        this.flashT = rand(L.flash * 0.8, L.flash * 1.2); this.flashing = 0.7; this.shake = 10; this.onSfx('rage');
        this.float(300, 200, 'BOUM !', '#ffb36e', true);
        for (const q of this.people) if (!q.out && q.state !== 'rage') { const b = this.bodyPos(q); if (dist(m.x, m.y, b.x, b.y) < 130) this.spot(m.x, m.y, 'VU DANS LE FLASH !', q); }
      }
    }
  }

  updTorch(dt: number) {
    const t = this.torch; if (!t) return;
    const p = this.people[t.owner], g = this.geo(p), m = this.m;
    if (t.spotCd > 0) t.spotCd -= dt;
    if (p.state === 'rage' || this.boost.panne > 0) { t.on = 0; return; }
    if (t.on > 0) {
      t.on -= dt; const el = 4 - t.on; t.ang = t.base + Math.sin(el * 1.5 - 1.2) * 1.15;
      const d = dist(m.x, m.y, g.hx, g.hy);
      if (m.dead <= 0 && t.spotCd <= 0 && d < 430 && d > 25 && angDiff(Math.atan2(m.y - g.hy, m.x - g.hx), t.ang) < 0.36) {
        t.spotCd = 2.2; this.spotCd = 0; this.spot(m.x, m.y, 'REPÉRÉ !', p);
      }
      if (t.on <= 0) t.cd = Math.max(4, rand(7, 11) - this.t / 40);
    } else {
      t.cd -= dt;
      if (t.cd <= 0) { t.on = 4; t.base = Math.atan2(600 - g.hy, 300 - g.hx); t.ang = t.base; this.say(p, pick(LINES.torch), 1.4); }
    }
  }

  updBaby(dt: number) {
    const b = this.baby; if (!b || b.cry) return;
    const m = this.m, h = this.babyHead(), d = dist(m.x, m.y, h.x, h.y);
    if (m.dead <= 0 && d < 140) b.alert += (1 - d / 140) * 50 * dt; else b.alert -= 6 * dt;
    b.alert = clamp(b.alert, 0, 100); b.z += dt; this.babyMax = Math.max(this.babyMax, b.alert);
    if (b.alert >= 100 && !this.pending) { b.cry = true; this.onSfx('cry'); this.shake = 14; this.float(b.x, b.y - 80, 'OUINNNNN !!!', '#9be7ff', true); this.pending = 'baby'; this.endT = 1.4; }
  }

  /* ---------- Bonus ---------- */
  /** Bonus de départ, appliqués avant la première image. */
  applyPre(ids: string[]) {
    if (ids.includes('vie')) this.m.lives = 4;
    if (ids.includes('turbo')) this.boost.speed = 1.3;
    if (ids.includes('panse')) { this.boost.drain = 0.5; this.m.blood = 100; }
  }

  /** Bonus déclenché en partie. Renvoie false s'il ne peut pas servir maintenant. */
  useBooster(id: string): boolean {
    const m = this.m; if (this.pending || this.over || m.dead > 0) return false;
    if (id === 'berceuse') {
      for (const p of this.people) {
        if (p.out || p.leaving || p.state === 'rage') continue;
        p.alert = 0; p.annoy *= 0.3; p.hand = null; p.throwing = null; p.itch = 0;
        if (p.state === 'awake' && !p.awake) { p.state = 'sleep'; if (p.pose === 'standing' || p.pose === 'rising') p.pose = 'returning'; this.say(p, '…zzz'); }
      }
      if (this.baby) this.baby.alert = 0;
      if (this.torch) this.torch.on = 0;
      this.light = 0; this.boost.berceuse = 2.5;
      const c0 = this.ctr();
      for (let i = 0; i < 14; i++) this.float(c0.x + rand(-220, 220), c0.y + rand(-220, 380), 'z', '#c9b8ec');
      this.float(c0.x, c0.y - 60, 'BERCEUSE… zzz', '#c9b8ec', true);
    } else if (id === 'panne') {
      this.boost.panne = 10; this.lampT = 0; if (this.torch) this.torch.on = 0; this.flashing = 0;
      for (const g of this.guards) { g.bubble = 'Qui a éteint ?!'; g.bubT = 1.8; }
      this.float(this.ctr().x, this.ctr(-60).y, 'COUPURE DE COURANT !', '#ffe08a', true);
    } else if (id === 'trompe') {
      this.boost.trompe = 10;
      this.float(m.x, m.y - 40, 'TROMPE TURBO !', '#ffb36e', true);
    } else return false;
    this.shake = Math.max(this.shake, 6); this.onSfx('chestOpen');
    return true;
  }

  /** Seconde chance : annule l'échec et reprend la partie là où elle s'est arrêtée. */
  revive() {
    const m = this.m, r = this.result;
    if (r === 'splat') { m.dead = 0; m.lives = 2; m.inv = 3; m.blood = Math.max(m.blood, 80); m.vx = 0; m.vy = 0; m.y = Math.max(this.bounds.y0 + 200, m.y - 260); m.tx = m.x; m.ty = m.y; }
    else if (r === 'timeout') this.dur += 20;
    else if (r === 'baby' && this.baby) { this.baby.cry = false; this.baby.alert = 15; }
    else if (r === 'protect') { for (const p of this.people) if (p.protect) { p.alert = 0; p.annoy = Math.min(p.annoy, 20); if (p.state === 'awake') p.state = 'sleep'; } }
    else if (r === 'spotted') this.spotted = this.L.maxSpotted ?? 0;
    for (const p of this.people) { p.hand = null; p.throwing = null; if (p.state !== 'rage') p.alert = Math.min(p.alert, 30); }
    this.proj = []; this.clouds = []; this.light = 0;
    this.over = false; this.result = null; this.pending = null; this.endT = 0; this.continues++;
    m.inv = Math.max(m.inv, 2.5);
    this.float(this.ctr().x, this.ctr(-40).y, r === 'timeout' ? '+20 SECONDES !' : 'SECONDE CHANCE !', '#7dffa8', true);
  }

  update(dt: number) {
    if (this.biteBuf > 0) { this.biteBuf -= dt; const mm = this.m; if (mm.dead <= 0 && mm.stun <= 0 && mm.blow <= 0 && !mm.bite && !this.over) this.tryBite(); }
    if (this.over) return;
    this.t += dt;
    this.updDoors();
    for (const k of ['panne', 'trompe', 'berceuse'] as const) if (this.boost[k] > 0) this.boost[k] = Math.max(0, this.boost[k] - dt);
    if (this.puppet) return this.updPuppet(dt);
    const n = this.mos.length;
    for (let i = 0; i < n; i++) { if (this.mos[i].gone) continue; this.use(i); this.updMos(dt); this.updChest(dt); }
    for (const p of this.people) { this.use(this.nearest(p.x, p.y)); this.updPerson(p, dt); }
    // Lampes, vent, lampe torche, bébé : un moustique par image (à tour de rôle) en ligne.
    this.use(n > 1 ? this.cyc++ % n : 0);
    this.atkTick(dt); this.updProj(dt); this.updTorch(dt); this.updBaby(dt); this.updEnv(dt);
    this.use(this.me);
    if (this.brawl) this.updBrawl(dt);
    this.updRest(dt);
  }

  private updChest(dt: number) {
    if (this.chest) {
      const c = this.chest, m = this.m;
      // Fenêtres d'ouverture : préavis 2 s (tic-tac), puis 3 s ouvert.
      if (c.open <= 0 && m === (this.mos[this.me] || this.m)) {
        const nx = this.chestNext();
        if (c.win > 0) {
          c.win -= dt;
          if (c.win <= 0 && !c.opening) {
            // Raté : il se referme et revient plus tard, avec une fenêtre plus courte. Après la 3e, c'est fini.
            c.win = 0; c.missed++; this.onSfx('miss');
            const last = c.missed >= CHEST_LEN.length;
            if (!last) c.wins.push(this.t + rand(CHEST_RETURN[c.missed - 1][0], CHEST_RETURN[c.missed - 1][1]));
            this.float(c.x, c.y + 50, last ? 'Coffre refermé pour de bon !' : 'Refermé ! Il reviendra…', '#ff8a9a', true);
          }
        } else if (nx !== null && this.t >= nx) { c.win = CHEST_LEN[Math.min(c.missed, CHEST_LEN.length - 1)]; c.wins.shift(); this.onSfx('power'); this.shake = Math.max(this.shake, 5); }
      }
      if (c.opening) {
        if (m.dead > 0 || m.inv > 0 || dist(m.x, m.y, c.x, c.y - 6) > 80) { c.opening = false; this.float(c.x, c.y - 40, 'Ouverture ratée !', '#ffb3c0'); }
        else { c.t += dt; m.vx *= 0.5; m.vy *= 0.5; if (c.t >= 1.1) this.openChest(); }
      }
      if (c.open > 0) c.open = Math.min(1, c.open + dt * 3);
    }
  }

  /** Invité en ligne : on pilote son moustique, les autres glissent vers leur position reçue. */
  private updPuppet(dt: number) {
    this.updDoors();
    this.mos.forEach((m, i) => {
      if (i === this.me) { this.use(i); this.updMos(dt); return; }
      m.wing += dt * 70; if (m.inv > 0) m.inv -= dt;
      if (m.nx !== undefined) { const k = Math.min(1, dt * 12); m.x += (m.nx - m.x) * k; m.y += (m.ny! - m.y) * k; }
    });
    this.use(this.me);
    this.updRest(dt);
  }

  private updRest(dt: number) {
    // Contagion lente entre voisins proches (même lit, même pièce)
    if (!this.puppet) for (const p of this.people) if (p.dz && p.dzInc <= 0 && !p.out) for (const q of this.near(p, 290)) if (!q.dz && Math.random() < dt * 0.03) this.infect(q, p.dz, 'CONTAGION');
    if (this.light > 0) this.light -= dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 1; }
    this.shake *= Math.pow(0.02, dt);
    for (const q of this.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.92; q.vy = q.vy * 0.92 + 300 * dt; }
    this.parts = this.parts.filter(q => q.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 28 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);

    const m = this.m;
    if (m.dead > 0 || m.bite) { this.buzzVol = m.bite ? 0.015 : 0; }
    else {
      let dmin = 999;
      for (const p of this.people) { if (p.out) continue; const g = this.geo(p); dmin = Math.min(dmin, dist(m.x, m.y, g.e1x, g.e1y), dist(m.x, m.y, g.e2x, g.e2y)); }
      const k = clamp(1 - dmin / 240, 0, 1); this.buzzVol = 0.025 + 0.13 * k * k; this.buzzFreq = 520 + Math.hypot(m.vx, m.vy) * 0.3;
    }

    if (this.puppet) return; // fin de partie décidée par l'hôte
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) { this.over = true; this.result = this.pending; } return; }
    if (this.brawl) return;
    if (this.L.done && !this.pending && this.L.done(this)) {
      this.pending = 'win'; this.winT = this.t; this.endT = 1.8; this.onSfx('win'); this.float(this.ctr().x, this.ctr().y, this.L.epidemic ? 'IMMEUBLE CONTAMINÉ !' : this.L.clock ? 'MISSION RÉUSSIE !' : 'NUIT RÉUSSIE !', '#7dffa8', true);
      if (this.L.epidemic) { const b = Math.round(this.dur - this.t) * 60; this.score += b; this.float(this.ctr().x, this.ctr(50).y, 'Bonus vitesse +' + b, '#ffe36e'); }
    } else if (!this.pending && this.t >= this.dur) {
      if (this.L.surviveWin) { this.pending = 'win'; this.winT = this.t; this.endT = 1.2; this.onSfx('win'); this.float(this.ctr().x, this.ctr().y, 'TU AS TENU !', '#7dffa8', true); }
      else { this.pending = 'timeout'; this.over = true; this.result = 'timeout'; }
    }
  }

  /** Étoiles obtenues (niveaux de campagne). */
  starConds(): boolean[] {
    if (this.L.starFns) return this.L.starFns.map(f => f(this));
    const won = this.result === 'win';
    return [won && this.livesLost === 0, won && !!this.L.star3?.(this), false];
  }
}
