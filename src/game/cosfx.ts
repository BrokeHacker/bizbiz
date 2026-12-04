import type { Painter } from '../pixel/painter';
import type { TxtPool } from './pools';
import { equipped } from '../cosmetics';

/** Particules purement visuelles des cosmétiques : traînée, craquage, piqûre des skins légendaires. */
interface P { x: number; y: number; vx: number; vy: number; t: number; max: number; c: number; s: number; k: 'dot' | 'sq' | 'note' | 'flake' | 'gift' | 'bolt' | 'ring' | 'coin' | 'spark'; g?: number; rot?: number }
interface T { s: string; x: number; y: number; t: number; max: number; c: string; size: number }
const R = (a: number, b: number) => a + Math.random() * (b - a);
const RAINBOW = [0xff5d73, 0xffa94d, 0xffe066, 0x7dffa8, 0x4fc3f7, 0xb36bff];

export class CosFx {
  ps: P[] = []; txt: T[] = [];
  private last = -1; private acc = 0; private hist: { x: number; y: number }[] = [];
  trail = equipped('trail'); crackFx = equipped('crack'); skin = equipped('skin');

  private add(p: Partial<P> & { x: number; y: number }) { this.ps.push({ vx: 0, vy: 0, t: 0, max: 0.8, c: 0xffffff, s: 4, k: 'dot', g: 0, ...p }); }

  /** Appelé chaque image avec le temps du monde et la position du moustique. */
  step(now: number, mx: number, my: number, flying: boolean) {
    const dt = this.last < 0 ? 0 : Math.min(0.05, now - this.last); this.last = now;
    for (const p of this.ps) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.rot !== undefined) p.rot += dt * 4; }
    this.ps = this.ps.filter(p => p.t < p.max);
    for (const t of this.txt) { t.t += dt; t.y -= 30 * dt; }
    this.txt = this.txt.filter(t => t.t < t.max);
    // Traînée
    this.hist.unshift({ x: mx, y: my }); if (this.hist.length > 16) this.hist.pop();
    if (!flying || this.trail === 'aucune') return;
    const moved = this.hist.length > 2 && Math.hypot(this.hist[0].x - this.hist[2].x, this.hist[0].y - this.hist[2].y) > 3;
    this.acc += dt; const every = this.trail === 'flammes' ? 0.025 : this.trail === 'notes' ? 0.16 : 0.05;
    if (!moved || this.acc < every || this.trail === 'arcenciel') return; this.acc = 0;
    const x = mx + R(-6, 6), y = my + R(-6, 6);
    if (this.trail === 'paillettes') this.add({ x, y, vy: R(10, 40), max: 0.7, c: [0xffe066, 0xffffff, 0xff9ad5, 0x9be7ff][Math.floor(R(0, 4))], s: R(3, 6), k: 'sq', rot: R(0, 3) });
    else if (this.trail === 'notes') this.add({ x, y, vy: -40, vx: R(-20, 20), max: 1.1, c: [0xffe066, 0x9be7ff, 0xff9ad5][Math.floor(R(0, 3))], s: 1, k: 'note' });
    else if (this.trail === 'flammes') this.add({ x, y, vy: R(-60, -20), vx: R(-15, 15), max: R(0.3, 0.5), c: [0xffe066, 0xffa94d, 0xff5d3a][Math.floor(R(0, 3))], s: R(5, 9), k: 'dot' });
    else if (this.trail === 'flocons') this.add({ x, y, vy: R(20, 50), vx: R(-15, 15), max: 1.2, c: 0xffffff, s: R(4, 7), k: 'flake', rot: 0 });
  }

  /** Un dormeur craque : feu d'artifice, éclair, K.O.… */
  crack(x: number, y: number) {
    const f = this.crackFx;
    if (f === 'confettis') for (let i = 0; i < 40; i++) this.add({ x, y: y - 40, vx: R(-260, 260), vy: R(-420, -120), g: 700, max: R(1, 1.6), c: RAINBOW[i % 6], s: R(5, 8), k: 'sq', rot: R(0, 3) });
    else if (f === 'eclair') { this.add({ x, y: y - 40, max: 0.45, c: 0xfff39a, s: 1, k: 'bolt' }); for (let i = 0; i < 14; i++) this.add({ x, y, vx: R(-200, 200), vy: R(-200, 60), max: 0.5, c: 0xfff39a, s: 4, k: 'spark' }); }
    else if (f === 'ko') { this.txt.push({ s: 'K.O. !', x, y: y - 140, t: 0, max: 1.4, c: '#ff5d73', size: 56 }); for (let i = 0; i < 6; i++) this.add({ x: x + R(-40, 40), y: y - 60, vx: R(-60, 60), vy: R(-60, 0), max: 1.2, c: 0xffe066, s: 9, k: 'flake', rot: 0 }); }
    else if (f === 'artifice') for (let b = 0; b < 3; b++) { const cx = x + R(-110, 110), cy = y - R(80, 200), c = RAINBOW[Math.floor(R(0, 6))]; this.add({ x: cx, y: cy, max: 0.5, c, s: 1, k: 'ring' }); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, v = R(140, 220); this.add({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, max: R(0.7, 1.1), c, s: 5, k: 'dot' }); } }
    else if (f === 'cadeaux') for (let i = 0; i < 9; i++) this.add({ x: x + R(-90, 90), y: y - R(160, 260), vy: R(60, 160), g: 400, max: 1.3, c: [0xff5d73, 0x7dffa8, 0x4fc3f7][i % 3], s: 1, k: 'gift' });
  }

  /** Piqûre : effet signature des skins légendaires. */
  bite(x: number, y: number) {
    if (this.skin === 'dore') for (let i = 0; i < 10; i++) this.add({ x, y, vx: R(-160, 160), vy: R(-300, -120), g: 800, max: 0.9, c: 0xffd166, s: 1, k: 'coin' });
    else if (this.skin === 'dragon') for (let i = 0; i < 16; i++) this.add({ x, y, vx: R(-180, 180), vy: R(-220, 40), max: R(0.4, 0.7), c: [0xffe066, 0xff8a50, 0xd84315][i % 3], s: R(4, 7), k: 'dot' });
    else if (this.skin === 'renne') for (let i = 0; i < 8; i++) this.add({ x, y, vx: R(-120, 120), vy: R(-160, -40), max: 0.9, c: 0xffffff, s: R(4, 6), k: 'flake', rot: 0 });
  }

  /** Dessin sous le moustique (traînée en ruban) et particules. */
  draw(G: Painter, T: TxtPool, now: number) {
    if (this.trail === 'arcenciel' && this.hist.length > 3) {
      for (let i = 1; i < this.hist.length; i++) {
        const a = this.hist[i - 1], b = this.hist[i], al = 1 - i / this.hist.length;
        RAINBOW.forEach((c, k) => { const o = (k - 2.5) * 3 + Math.sin(now * 8 + i * 0.6) * 2; G.line(a.x, a.y + o, b.x, b.y + o, 3, c, al * 0.85); });
      }
    }
    for (const p of this.ps) {
      const k = p.t / p.max, a = 1 - k * k;
      switch (p.k) {
        case 'dot': G.circle(p.x, p.y, p.s * (1 - k * 0.5), p.c, a); break;
        case 'spark': G.rect(p.x - 2, p.y - 2, 4, 4, p.c, a); break;
        case 'sq': { const w = p.s * Math.abs(Math.cos(p.rot || 0)); G.rect(p.x - w / 2, p.y - p.s / 2, Math.max(1, w), p.s, p.c, a); break; }
        case 'note': G.circle(p.x, p.y, 5, p.c, a); G.rect(p.x + 3, p.y - 16, 3, 16, p.c, a); G.rect(p.x + 3, p.y - 16, 8, 3, p.c, a); break;
        case 'flake': { const s = p.s; G.rect(p.x - s, p.y - 1, s * 2, 2, p.c, a); G.rect(p.x - 1, p.y - s, 2, s * 2, p.c, a); G.rect(p.x - s * 0.6, p.y - s * 0.6, 2, 2, p.c, a); G.rect(p.x + s * 0.6 - 2, p.y + s * 0.6 - 2, 2, 2, p.c, a); break; }
        case 'coin': G.circle(p.x, p.y, 6, 0x1a1530, a); G.ellipse(p.x, p.y, 5 * Math.abs(Math.cos(p.t * 14)) + 1, 5, p.c, a); break;
        case 'gift': G.rect(p.x - 12, p.y - 12, 24, 24, 0x1a1530, a); G.rect(p.x - 10, p.y - 10, 20, 20, p.c, a); G.rect(p.x - 2, p.y - 10, 4, 20, 0xffe066, a); G.rect(p.x - 10, p.y - 2, 20, 4, 0xffe066, a); break;
        case 'ring': G.ring(p.x, p.y, 20 + k * 90, 4, p.c, a * 0.8); break;
        case 'bolt': {
          let x = p.x, y = p.y - 520; const pts: [number, number][] = [[x, y]];
          for (let i = 0; i < 8; i++) { y += 65; x = p.x + (i % 2 ? 1 : -1) * R(10, 34); pts.push([x, y]); }
          pts[pts.length - 1] = [p.x, p.y];
          for (let i = 1; i < pts.length; i++) { G.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 12, 0xffffff, a * 0.35); G.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 5, p.c, a); }
          break;
        }
      }
    }
    for (const t of this.txt) { const k = t.t / t.max; T.get(t.s, t.x, t.y, Math.round(t.size * (k < 0.15 ? 0.6 + k * 2.7 : 1)), t.c, { alpha: k > 0.7 ? (1 - k) / 0.3 : 1 } as any); }
  }

  /** Aura des skins légendaires, dessinée sous le sprite. */
  aura(G: Painter, x: number, y: number, now: number) {
    if (this.skin === 'dore') { const pu = 0.5 + 0.5 * Math.sin(now * 5); G.circle(x, y, 34, 0xffd166, 0.12 + 0.1 * pu); for (let i = 0; i < 3; i++) { const a = now * 2 + i * 2.1; G.rect(x + Math.cos(a) * 30 - 2, y + Math.sin(a) * 30 - 2, 4, 4, 0xfff6c8, 0.9); } }
    else if (this.skin === 'dragon') G.circle(x, y, 32, 0xff8a50, 0.12 + 0.06 * Math.sin(now * 9));
    else if (this.skin === 'renne') { const pu = 0.5 + 0.5 * Math.sin(now * 6); G.circle(x, y, 30, 0xff1744, 0.06 + 0.08 * pu); }
  }
}
