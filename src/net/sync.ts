import type { World, Person } from '../game/world';
import { dzFromId } from '../data/diseases';

/* ======================================================================
 * Synchronisation d'une partie en ligne.
 *   - L'HÔTE calcule tout (dormeurs, piqûres, projectiles) et envoie un instantané ~10 fois/s.
 *   - Chaque INVITÉ pilote son propre moustique (réactif, sans attendre le réseau) et envoie sa position.
 * ==================================================================== */

const r1 = (v: number) => Math.round(v * 10) / 10;
const round = (o: unknown): unknown => typeof o === 'number' ? r1(o) : Array.isArray(o) ? o.map(round) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(v)])) : o;

/** Champs des dormeurs qui changent pendant la partie. */
const PKEYS = ['x', 'y', 'dir', 'pose', 'poseT', 'sx', 'sy', 'upT', 'face', 'walk', 'exposedT', 'ammo', 'throwing', 'nextType', 'wantThrow', 'annoy', 'alert', 'state', 'st', 'itch',
  'hand', 'lvl', 'bubble', 'bubT', 'zt', 'slaps', 'pause', 'cracked', 'headset', 'hsMax', 'headsetBack', 'hsOffT', 'alertMul', 'hsHint', 'sw', 'swX', 'swY', 'sneezeT', 'room', 'given',
  'dzInc', 'leaving', 'out', 'regen', 'wokeOnce'] as const;
const GKEYS = ['x', 'y', 'i', 'dirn', 'ang', 'look', 'pause', 'walk', 'bubble', 'bubT'] as const;
const WKEYS = ['t', 'score', 'combo', 'comboT', 'light', 'lightRoom', 'shake', 'spotted', 'cracks', 'bites', 'livesLost', 'infections', 'mutations', 'lampT', 'bumpWarn', 'flashing', 'woke', 'sucked', 'maxCombo', 'babyMax'] as const;

export interface Snap { [k: string]: unknown }

export function snapshot(w: World, sfx: string[]): Snap {
  const W = w as unknown as Record<string, unknown>, pi = (p: Person | null | undefined) => p ? w.people.indexOf(p) : -1;
  const s: Snap = {};
  for (const k of WKEYS) s[k] = W[k];
  s.doorOpen = w.doorOpen; s.gust = w.gust; s.boost = w.boost; s.pending = w.pending;
  s.m = w.mos.map(m => [m.x, m.y, m.vx, m.vy, m.ang, m.lives, m.blood, m.inv, m.dead, m.blow, m.room, m.germ?.id || '', m.gone ? 1 : 0,
    m.bite ? [m.bite.x, m.bite.y, m.bite.t, pi(m.bite.p), m.bite.zone] : 0, m.stun, m.dash, m.spawn, m.dep]);
  s.brawl = w.brawl;
  s.p = w.people.map(p => { const o: Record<string, unknown> = {}; const P = p as unknown as Record<string, unknown>; for (const k of PKEYS) o[k] = P[k]; o.dz = p.dz?.id || ''; return o; });
  s.g = w.guards.map(g => { const o: Record<string, unknown> = {}; const G = g as unknown as Record<string, unknown>; for (const k of GKEYS) o[k] = G[k]; return o; });
  s.proj = w.proj.map(q => ({ ...q, owner: pi(q.owner) }));
  s.clouds = w.clouds; s.floor = w.floor; s.texts = w.texts; s.torch = w.torch; s.baby = w.baby;
  s.chest = w.chest ? { ...w.chest } : null;
  s.sfx = sfx;
  return round(s) as Snap;
}

/** Applique un instantané de l'hôte chez un invité. */
export function applySnap(w: World, s: Snap) {
  const W = w as unknown as Record<string, unknown>;
  for (const k of WKEYS) W[k] = s[k];
  w.doorOpen = s.doorOpen as boolean[]; Object.assign(w.gust, s.gust); Object.assign(w.boost, s.boost); w.pending = s.pending as string | null;
  (s.p as Record<string, unknown>[]).forEach((o, i) => {
    const p = w.people[i]; if (!p) return;
    const { dz, ...rest } = o; Object.assign(p, rest);
    if ((p.dz?.id || '') !== dz) p.dz = dz ? dzFromId(dz as string) : null;
  });
  (s.g as Record<string, unknown>[]).forEach((o, i) => { if (w.guards[i]) Object.assign(w.guards[i], o); });
  w.proj = (s.proj as (World['proj'][number] & { owner: number })[]).map(q => ({ ...q, owner: w.people[q.owner as unknown as number] }));
  w.clouds = s.clouds as World['clouds']; w.floor = s.floor as World['floor'];
  w.texts = s.texts as World['texts']; w.torch = s.torch as World['torch']; w.baby = s.baby as World['baby'];
  w.chest = s.chest as World['chest'];
  if (s.brawl) w.brawl = s.brawl as World['brawl'];
  (s.m as unknown[][]).forEach((a, i) => {
    const m = w.mos[i]; if (!m) return;
    const [x, y, vx, vy, ang, lives, blood, inv, dead, blow, room, germ, gone, bite, stun, dash, spawn, dep] = a as [number, number, number, number, number, number, number, number, number, number, number, string, number, 0 | [number, number, number, number, string], number, number, number, number];
    const respawned = spawn !== m.spawn;
    Object.assign(m, { lives, blood, inv, dead, blow, gone: !!gone, stun, spawn, dep });
    if (i !== w.me) m.dash = dash;
    if ((m.germ?.id || '') !== germ) m.germ = germ ? dzFromId(germ) : null;
    m.bite = bite ? { x: bite[0], y: bite[1], t: bite[2], p: w.people[bite[3]], zone: bite[4] } : null;
    if (i === w.me) {
      // Mon moustique : je garde ma position, sauf quand l'hôte l'impose (piqûre, chute, bourrasque).
      if (m.bite || dead > 0 || blow > 0 || stun > 0 || respawned) { m.x = x; m.y = y; m.vx = vx; m.vy = vy; m.room = room; if (respawned) { m.tx = x; m.ty = y; } }
    } else { m.nx = x; m.ny = y; m.vx = vx; m.vy = vy; m.ang = ang; m.room = room; if (m.x === undefined || Math.abs(m.x - x) > 400) { m.x = x; m.y = y; } }
  });
  w.use(w.me);
}

/** Ce que l'invité envoie : l'état de vol de son moustique. */
export function myInput(w: World) { const m = w.mos[w.me]; return [r1(m.x), r1(m.y), r1(m.vx), r1(m.vy), r1(m.ang), r1(m.tx), r1(m.ty), m.room, m.spawn]; }

/** Chez l'hôte : applique la position reçue d'un invité (sauf si l'hôte contrôle le moustique à ce moment). */
export function applyInput(w: World, i: number, a: number[]) {
  const m = w.mos[i]; if (!m || m.bite || m.dead > 0 || m.blow > 0 || m.stun > 0) return;
  if (a[8] !== undefined && a[8] !== m.spawn) return; // ancienne vie : ignorée
  [m.x, m.y, m.vx, m.vy, m.ang, m.tx, m.ty, m.room] = a;
}
