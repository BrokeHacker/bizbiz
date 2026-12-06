/**
 * Corps procéduraux des dormeurs : ressorts amortis + bras articulés (IK épaule-coude-main).
 * Purement visuel : la jouabilité (zones, claques, lancers) reste calculée dans world.ts.
 */
import type { Person, World } from './world';

/** Ressort amorti 2D (masse unité). k = raideur, c = amortissement. */
export class Spring2 {
  vx = 0; vy = 0;
  constructor(public x = 0, public y = 0, public k = 140, public c = 16) {}
  step(tx: number, ty: number, dt: number, k = this.k, c = this.c) {
    this.vx += (k * (tx - this.x) - c * this.vx) * dt; this.vy += (k * (ty - this.y) - c * this.vy) * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
  }
  kick(vx: number, vy: number) { this.vx += vx; this.vy += vy; }
  snap(x: number, y: number) { this.x = x; this.y = y; this.vx = this.vy = 0; }
}
export class Spring1 {
  v = 0;
  constructor(public x = 0, public k = 120, public c = 14) {}
  step(t: number, dt: number, k = this.k, c = this.c) { this.v += (k * (t - this.x) - c * this.v) * dt; this.x += this.v * dt; return this.x; }
}

/**
 * IK à deux os : épaule (sx,sy) → main visée (tx,ty). Le bras peut s'étirer jusqu'à `stretch` × sa longueur
 * (style cartoon). `bend` = ±1 choisit de quel côté plie le coude.
 */
export function ik2(sx: number, sy: number, tx: number, ty: number, L1: number, L2: number, bend: number, stretch = 1.25) {
  let dx = tx - sx, dy = ty - sy, D = Math.hypot(dx, dy) || 1;
  const max = (L1 + L2) * stretch;
  if (D > max) { dx *= max / D; dy *= max / D; D = max; }
  const s = Math.max(1, D / (L1 + L2)), l1 = L1 * s, l2 = L2 * s; // étiré : les os s'allongent ensemble
  const hx = sx + dx, hy = sy + dy;
  const cosA = Math.min(1, Math.max(-1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)));
  const a = Math.atan2(dy, dx) + bend * Math.acos(cosA);
  return { ex: sx + Math.cos(a) * l1, ey: sy + Math.sin(a) * l1, hx, hy, reach: D / (L1 + L2) };
}

const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

/** État d'animation d'un dormeur. Un par personne, gardé par le renderer. */
export class BodySim {
  seed: number;
  last = -1;
  /** Décalage de la tête (roulis dans le sommeil, sursaut, regard vers le moustique). */
  head = new Spring2(0, 0, 90, 11);
  /** Mains (coordonnées monde) + hauteur au-dessus du lit (0 = posée, 1 = levée pour frapper). */
  hand = new Spring2(NaN, NaN, 160, 15); lift = new Spring1(0, 110, 12);
  hand2 = new Spring2(NaN, NaN, 120, 14);
  /** Penché du buste vers la cible et tremblement de la couverture. */
  lean = new Spring2(0, 0, 70, 12); quiver = 0;
  /** Respiration lissée (−1..1) et amplitude. */
  breath = 0;
  /** Sursaut en cours (1 → 0) et dernier état observé, pour détecter les transitions. */
  flinch = 0; prevAlert = 0; prevState = ''; prevBite = false; prevPhase = ''; twitchT = 3;
  /** Écrasement de la main au moment de la claque. */
  squash = 0;

  constructor(p: Person) { this.seed = hash(p.name + p.x + p.y) % 1000 / 1000 * 6.28; }

  /** Avance la simulation d'un dormeur couché. Retourne les points utiles au dessin. */
  stepLying(p: Person, w: World) {
    const t = w.t, dt = this.last < 0 ? 1 / 60 : Math.min(1 / 20, Math.max(0, t - this.last)); this.last = t;
    const d = p.dir, m = w.m, sleep = p.state === 'sleep', rage = p.state === 'rage', awake = p.state === 'awake';
    const hx0 = p.x - 88 * d, hy0 = p.y;

    // --- Respiration : lente et profonde endormi, rapide et courte réveillé / énervé.
    const bf = sleep ? 1.35 : rage ? 7 : 3.2, ba = sleep ? 1 : rage ? 0.5 : 0.45;
    this.breath = Math.sin(t * bf + this.seed) * ba;

    // --- Transitions → impulsions.
    const bitten = !!(m.bite && m.bite.p === p);
    if (bitten && !this.prevBite) this.jolt(p, m.bite!.x, m.bite!.y, 1);
    if (p.alert - this.prevAlert > 7) this.jolt(p, m.x, m.y, 0.5);
    if (p.state !== this.prevState && (awake || rage) && this.prevState === 'sleep') { this.head.kick(-60 * d, 0); this.flinch = 1; }
    if (rage && this.prevState !== 'rage') { this.flinch = 1.4; this.quiver = 1; }
    const ph = p.hand?.phase || '';
    if (ph === 'slap' && this.prevPhase !== 'slap') { this.squash = 1; this.lift.v -= 14; this.lean.kick(0, 0); this.quiver = Math.max(this.quiver, 0.6); }
    this.prevAlert = p.alert; this.prevState = p.state; this.prevBite = bitten; this.prevPhase = ph;
    this.flinch = Math.max(0, this.flinch - dt * 2.2); this.quiver = Math.max(0, this.quiver - dt * 1.6); this.squash = Math.max(0, this.squash - dt * 5);

    // Petits spasmes de rêve.
    if (sleep && (this.twitchT -= dt) < 0) { this.twitchT = 3 + ((this.seed * 97 + t) % 5); this.head.kick((Math.sin(t * 13) * 40), Math.cos(t * 7) * 40); }

    // --- Tête : roule doucement endormi, suit le moustique réveillé, tremble quand on la pique.
    let tx = 0, ty = 0;
    if (sleep) { tx = Math.sin(t * 0.37 + this.seed) * 3; ty = Math.sin(t * 0.23 + this.seed * 2) * 5; }
    else { const a = Math.atan2(m.y - hy0, m.x - hx0); tx = Math.cos(a) * 7; ty = Math.sin(a) * 7; }
    if (rage) { tx += Math.sin(t * 41) * 4; ty += Math.cos(t * 37) * 4; }
    if (bitten) { tx += Math.sin(t * 60) * 1.6; }
    this.head.step(tx, ty, dt);

    // --- Buste : se penche vers la main qui frappe.
    let lx = 0, ly = 0;
    const h = p.hand;
    if (h) { const dx = h.x - p.x, dy = h.y - p.y, D = Math.hypot(dx, dy) || 1, k = Math.min(1, D / 200) * (h.phase === 'slap' ? 22 : 12); lx = dx / D * k; ly = dy / D * k; }
    if (rage) { lx += Math.sin(t * 23) * 5; ly += Math.cos(t * 19) * 3; }
    this.lean.step(lx, ly, dt);

    // --- Bras proche (côté +y) : posé, se gratte, se lève, frappe.
    const sh = { x: p.x - 58 * d + this.lean.x * 0.6, y: p.y + 30 + this.lean.y * 0.6 };
    let ax = p.x + 40 * d, ay = p.y + 30, lift = 0, k = 160, c = 15;
    if (p.itch > 0 && !h) { // grattage : petits cercles rapides sur le ventre
      ax = p.x + 10 * d + Math.cos(t * 26) * 9; ay = p.y + 4 + Math.sin(t * 26) * 6; lift = 0.15;
    }
    if (awake && !h && !p.throwing) { // main levée, prête, vers le moustique
      const a = Math.atan2(m.y - sh.y, m.x - sh.x); ax = sh.x + Math.cos(a) * 62; ay = sh.y + Math.sin(a) * 62; lift = 0.35 + 0.08 * Math.sin(t * 5);
    }
    if (h) {
      if (h.phase === 'wind') { const kk = Math.min(1, h.t / h.wind); ax = h.x; ay = h.y; lift = 0.5 + 0.5 * kk; k = 70 + 120 * kk; c = 12; }
      else { ax = h.x; ay = h.y; lift = 0; k = 900; c = 30; }
    }
    if (p.throwing) { // armé derrière la tête puis jeté
      const kk = p.throwing.t / p.throwing.wind; ax = hx0 - 30 * d; ay = p.y + 50 - 20 * kk; lift = 0.6;
    }
    if (rage) { ax = sh.x + Math.cos(t * 17) * 55 + 30 * d; ay = sh.y + 20 + Math.sin(t * 21) * 40; lift = 0.4 + 0.3 * Math.sin(t * 13); k = 400; c = 18; }
    if (this.hand.x !== this.hand.x) this.hand.snap(ax, ay);
    this.hand.step(ax, ay, dt, k, c);
    this.lift.step(lift, dt);

    // --- Bras lointain (côté −y) : sous la couverture, la main dépasse au bord ; sort pour s'agiter en rage.
    const sh2 = { x: p.x - 58 * d + this.lean.x * 0.6, y: p.y - 30 + this.lean.y * 0.6 };
    let bx = p.x + 6 * d, by = p.y - 44;
    if (awake) { bx = p.x - 4 * d; by = p.y - 52; }
    if (rage) { bx = sh2.x + Math.cos(t * 19 + 1) * 50 + 30 * d; by = sh2.y - 25 + Math.sin(t * 15) * 35; }
    if (this.hand2.x !== this.hand2.x) this.hand2.snap(bx, by);
    this.hand2.step(bx, by, dt);

    const L1 = 50, L2 = 50;
    const a1 = ik2(sh.x, sh.y, this.hand.x, this.hand.y, L1, L2, d, 1.7);
    const a2 = ik2(sh2.x, sh2.y, this.hand2.x, this.hand2.y, L1, L2, -d, 1.2);
    return { sh, sh2, a1, a2, lift: Math.max(0, this.lift.x), head: this.head, lean: this.lean, breath: this.breath, flinch: this.flinch, quiver: this.quiver, squash: this.squash, armOut: awake || rage || !!h || p.itch > 0 };
  }

  /** Sursaut : la tête s'écarte du point touché, la couverture tremble. */
  jolt(p: Person, x: number, y: number, s: number) {
    const hx = p.x - 88 * p.dir, dx = hx - x, dy = p.y - y, D = Math.hypot(dx, dy) || 1;
    this.head.kick(dx / D * 160 * s, dy / D * 160 * s);
    this.flinch = Math.max(this.flinch, s); this.quiver = Math.max(this.quiver, s * 0.8);
  }

  /** Personnages debout / assis (vue de dessus). Mains en coordonnées locales (repère du corps). */
  hl = new Spring2(36, 30, 180, 16); hr = new Spring2(36, -30, 180, 16); bob = 0;
  /** Orientation affichée (lissée), quantité de marche (0..1), dernière phase de pas, balancier de la tête. */
  face = NaN; move = 0; lastWalk = NaN; nod = new Spring1(0, 90, 10);
  stepStanding(p: Person, w: World) {
    const t = w.t, dt = this.last < 0 ? 1 / 60 : Math.min(1 / 20, Math.max(0, t - this.last)); this.last = t;
    const f = p.face || 0;
    if (this.face !== this.face) this.face = f;
    { let d = f - this.face; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; this.face += d * Math.min(1, dt * 12); }
    const dw = this.lastWalk === this.lastWalk && dt > 0 ? (p.walk - this.lastWalk) / dt : 0; this.lastWalk = p.walk;
    this.move += (Math.min(1, Math.abs(dw) / 9) - this.move) * Math.min(1, dt * 8);
    this.nod.step(Math.sin(p.walk * 2) * 2.5 * this.move, dt);
    const rage = p.state === 'rage', sleep = p.state === 'sleep';
    this.breath = Math.sin(t * (sleep ? 1.35 : rage ? 7 : 3) + this.seed) * (sleep ? 1 : 0.5);
    const ph = p.hand?.phase || '';
    if (ph === 'slap' && this.prevPhase !== 'slap') this.squash = 1;
    this.prevPhase = ph; this.squash = Math.max(0, this.squash - dt * 5);
    const sw = Math.sin(p.walk) * 12 * this.move;
    let lx = 30 - sw, ly = 32, rx = 30 + sw, ry = -32, k = 180, c = 16;
    if (p.throwing) { const kk = p.throwing.t / p.throwing.wind; lx = -14 - 18 * kk; ly = 36; }
    if (p.hand) {
      if (p.hand.phase === 'wind') { const kk = Math.min(1, p.hand.t / p.hand.wind); lx = 30 - 20 * kk; ly = 44 + 6 * kk; }
      else { lx = 64; ly = 12; k = 1200; c = 34; }
    }
    if (rage) { lx = 30 + Math.sin(t * 19) * 22; ly = 34 + Math.cos(t * 23) * 14; rx = 30 + Math.cos(t * 17) * 22; ry = -34 + Math.sin(t * 21) * 14; k = 500; }
    if (sleep && p.sw > 0) { lx = 52; ly = 24; rx = 52; ry = -24; } // somnambule : bras tendus devant
    this.hl.step(lx, ly, dt, k, c); this.hr.step(rx, ry, dt);
    this.bob = Math.abs(Math.sin(p.walk)) * this.move;
    return { breath: this.breath, squash: this.squash, rage, face: this.face, move: this.move, sway: Math.sin(p.walk) * 0.09 * this.move, bob: this.bob, nod: this.nod.x };
  }
}
