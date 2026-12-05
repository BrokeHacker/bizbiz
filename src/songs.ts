import { Mix, midi, hz, chord, type ChName, type ChCfg } from './music2';

/**
 * Morceaux v2, écrits comme de vraies partitions : intro (jouée une fois) puis une boucle de parties
 * (couplet, refrain, pont, break…). Chaque partie empile des couches : batterie, basse, nappe, arpège,
 * accords plaqués et mélodies.
 *
 * Mélodies : jetons « Note:durée » en doubles-croches (« - » = silence). Une partie de N mesures doit
 * totaliser N × 16. Batterie / basse / arpèges : motifs de 16 caractères ('.' = rien).
 */

export type SongId = 'main' | 'campagne' | 'coop' | 'brawl';

interface Drum { k?: string; s?: string; c?: string; h?: string; H?: string; sh?: string; r?: string; t?: string }
interface Mel { ph: string; inst: 'lead' | 'lead2' | 'bell' | 'pluck'; vol: number; oct?: number; deg?: number; wave?: OscillatorType; cut?: number; det?: number; dec?: number }
interface Sec {
  ch: string[];                // un accord par mesure, ou deux séparés par une espace
  drums?: Drum; fill?: 'snare' | 'tom'; crash?: boolean; riser?: boolean;
  bass?: string; bassKind?: 'pizz' | 'saw' | 'drive'; bassVol?: number;
  pad?: number; padCut?: number;
  arp?: { pat: string; inst: 'bell' | 'pluck'; vol: number; base?: number };
  stab?: { pat: string; vol: number; cut?: number };
  mel?: Mel[];
}
interface Song { bpm: number; swing?: number; scale: number[]; mix?: Partial<Record<ChName, ChCfg>>; intro: Sec[]; loop: Sec[]; dv?: number }
interface Ev { s: number; f: (m: Mix, t: number) => void }

const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
const scale = (tonic: string, deg: number[]) => deg.map(d => (midi(tonic + '4') + d) % 12);

/* ───────────── Compilation ───────────── */

function phrase(ph: string, bars: number) {
  const out: { s: number; n: number | null; d: number }[] = []; let s = 0;
  for (const tok of ph.trim().split(/\s+/)) {
    const [n, d] = tok.split(':'); const len = +d;
    if (!len) throw new Error('durée ' + tok);
    out.push({ s, n: n === '-' ? null : midi(n), d: len }); s += len;
  }
  if (s !== bars * 16) throw new Error(`phrase de ${s} pas au lieu de ${bars * 16} : ${ph.slice(0, 40)}…`);
  return out;
}
/** Décale une note de « deg » degrés dans la gamme (harmonie à la tierce : deg = -2). */
function shiftDeg(m: number, deg: number, sc: number[]) {
  if (!deg) return m;
  const srt = [...sc].sort((x, y) => x - y); let snap = m;
  while (!srt.includes(((snap % 12) + 12) % 12)) snap--;
  const idx = Math.floor(snap / 12) * 7 + srt.indexOf(((snap % 12) + 12) % 12), j = idx + deg;
  return Math.floor(j / 7) * 12 + srt[((j % 7) + 7) % 7] + (m - snap);
}
const hits = (p: string | undefined) => (p ? [...p].map(c => (c === 'X' ? 1.3 : c === 'x' ? 1 : c === 'g' ? 0.4 : 0)) : []);

function compileSecs(song: Song, secs: Sec[]) {
  const ev: Ev[] = []; let base = 0; const dv = song.dv ?? 1;
  for (const sec of secs) {
    const bars = sec.ch.length;
    for (let b = 0; b < bars; b++) {
      const halves = sec.ch[b].split(' ').map(chord), at = (k: number) => halves[halves.length > 1 && k >= 8 ? 1 : 0];
      const S = base + b * 16, last = b === bars - 1;
      /* batterie */
      if (sec.drums) {
        const D = sec.drums, K = hits(D.k), SN = hits(D.s), C = hits(D.c), Hh = hits(D.h), Ho = hits(D.H), Sh = hits(D.sh), R = hits(D.r), T = hits(D.t);
        for (let k = 0; k < 16; k++) {
          const fillZone = last && sec.fill && k >= 12;
          if (K[k]) ev.push({ s: S + k, f: (m, t) => m.kick(t, 0.55 * K[k] * dv) });
          if (fillZone && sec.fill === 'snare') { ev.push({ s: S + k, f: (m, t) => m.snare(t, (0.18 + (k - 12) * 0.07) * dv) }); continue; }
          if (fillZone && sec.fill === 'tom') { const f = [196, 164, 130, 98][k - 12]; ev.push({ s: S + k, f: (m, t) => m.tom(t, f, 0.5 * dv) }); continue; }
          if (SN[k]) ev.push({ s: S + k, f: (m, t) => m.snare(t, 0.32 * SN[k] * dv) });
          if (C[k]) ev.push({ s: S + k, f: (m, t) => m.clap(t, 0.26 * C[k] * dv) });
          if (Hh[k]) ev.push({ s: S + k, f: (m, t) => m.hat(t, 0.16 * Hh[k] * dv) });
          if (Ho[k]) ev.push({ s: S + k, f: (m, t) => m.hat(t, 0.12 * Ho[k] * dv, true) });
          if (Sh[k]) ev.push({ s: S + k, f: (m, t) => m.shaker(t, 0.12 * Sh[k] * dv) });
          if (R[k]) ev.push({ s: S + k, f: (m, t) => m.rim(t, 0.2 * R[k] * dv) });
          if (T[k]) { const f = [150, 120, 100][k % 3]; ev.push({ s: S + k, f: (m, t) => m.tom(t, f, 0.4 * T[k] * dv) }); }
        }
      }
      if (b === 0 && sec.crash) ev.push({ s: S, f: (m, t) => m.crash(t, 0.16 * dv) });
      if (last && sec.riser) ev.push({ s: S, f: (m, t) => m.riser(t, m.STEP * 16, 0.1 * dv) });
      /* basse */
      if (sec.bass) {
        const p = sec.bass, vol = (sec.bassVol ?? 0.32) * 0.7 * dv;
        for (let k = 0; k < 16; k++) {
          const c = p[k]; if (c === '.' || c === undefined) continue;
          let n = 1; while (k + n < 16 && p[k + n] === '.') n++;
          const h = at(k), root = 31 + ((h.bass - 31) % 12 + 12) % 12;
          const iv = c === 'r' ? 0 : c === 'o' ? 12 : c === 'f' ? 7 : c === 't' ? h.iv[1] : c === '7' ? (h.iv[3] ?? 10) : c === 'd' ? -1 : c === 'u' ? 2 : 0;
          const f = hz(root + iv);
          ev.push({ s: S + k, f: (m, t) => m.bass(t, f, n * m.STEP, vol, sec.bassKind ?? 'saw') });
        }
      }
      /* nappe */
      if (sec.pad) for (const [k0, h] of (halves.length > 1 ? [[0, halves[0]], [8, halves[1]]] : [[0, halves[0]]]) as [number, ReturnType<typeof chord>][]) {
        const fs = h.iv.slice(0, 4).map(iv => hz(55 + (((h.root + iv - 55) % 12) + 12) % 12)), len = halves.length > 1 ? 8 : 16, v = sec.pad * dv;
        ev.push({ s: S + k0, f: (m, t) => m.pad(t, fs, len * m.STEP, v, sec.padCut) });
      }
      /* arpège */
      if (sec.arp) {
        const A = sec.arp;
        for (let k = 0; k < 16; k++) {
          const c = A.pat[k]; if (c === '.' || c === undefined) continue;
          const h = at(k), i = +c, n = h.iv.length, tone = h.root + h.iv[i % n] + 12 * Math.floor(i / n);
          const f = hz((A.base ?? 64) + ((tone - (A.base ?? 64)) % 12 + 12) % 12 + 12 * Math.floor(i / n)), v = A.vol * 1.6 * dv;
          ev.push({ s: S + k, f: A.inst === 'bell' ? (m, t) => m.bell(t, f, v, { dec: 0.6, ch: 'arp' }) : (m, t) => m.pluck(t, f, m.STEP * 2, v, { ch: 'arp', wave: 'square', cut: 2200 }) });
        }
      }
      /* accords plaqués */
      if (sec.stab) for (let k = 0; k < 16; k++) {
        const c = sec.stab.pat[k]; if (c === '.' || c === undefined) continue;
        const h = at(k), v = sec.stab.vol * 1.5 * (c === 'X' ? 1.3 : 1) * dv;
        const fs = h.iv.slice(0, 4).map(iv => hz(60 + (((h.root + iv - 60) % 12) + 12) % 12));
        for (const f of fs) ev.push({ s: S + k, f: (m, t) => m.pluck(t, f, m.STEP * 1.5, v, { ch: 'pluck', cut: sec.stab!.cut ?? 1600 }) });
      }
    }
    /* mélodies (sur toute la partie) */
    for (const M of sec.mel || []) for (const nt of phrase(M.ph, bars)) {
      if (nt.n === null) continue;
      const f = hz(shiftDeg(nt.n, M.deg ?? 0, song.scale) + 12 * (M.oct ?? 0)), d = nt.d, v = M.vol * 1.8 * dv;
      ev.push({ s: base + nt.s, f:
        M.inst === 'bell' ? (m, t) => m.bell(t, f, v, { dec: Math.max(0.5, d * m.STEP * 1.6), ...(M.dec ? { dec: M.dec } : {}) })
        : M.inst === 'pluck' ? (m, t) => m.pluck(t, f, d * m.STEP, v, { cut: M.cut ?? 2400, wave: M.wave })
        : (m, t) => m.lead(t, f, d * m.STEP * 0.92, v, { wave: M.wave, cut: M.cut, det: M.det, ch: M.inst as ChName }) });
    }
    base += bars * 16;
  }
  return { ev: ev.sort((a, b) => a.s - b.s), len: base };
}

const timeOf = (song: Song, s: number, STEP: number) => s * STEP + (song.swing && Math.floor(s) % 2 === 1 ? song.swing * STEP : 0);

/* ───────────── Les morceaux ───────────── */

/** MENU — espiègle, « sur la pointe des pieds », swing, la mineur, 112 BPM. */
const MAIN_A = [
  'A4:1 -:1 C5:1 -:1 E5:2 D#5:1 E5:1 -:2 C5:2 A4:2 -:2',
  'B4:2 C5:2 D5:2 C5:1 B4:1 A4:4 -:4',
  'A4:1 -:1 C5:1 -:1 F5:2 E5:1 F5:1 -:2 A5:2 G5:2 F5:2',
  'E5:2 D5:2 B4:2 G#4:2 B4:4 -:4',
  'A4:1 -:1 C5:1 -:1 E5:2 D#5:1 E5:1 -:2 C5:2 A4:2 -:2',
  'B4:2 C5:2 D5:2 E5:1 F5:1 G5:4 -:2 G#5:2',
  'A5:3 F5:1 D5:2 F5:2 A5:2 G5:2 F5:2 D5:2',
  'E5:2 G#5:2 B5:2 D6:2 C6:1 B5:1 G#5:2 -:4',
].join(' ');
const MAIN_B = [
  'C5:4 A4:2 C5:2 F5:6 E5:2', 'D5:4 B4:2 D5:2 G5:6 F5:2', 'E5:2 G5:2 B5:4 A5:2 G5:2 E5:4', 'C5:2 E5:2 A5:8 -:4',
  'D5:2 F5:2 A5:4 C6:2 A5:2 F5:4', 'G5:2 B5:2 D6:4 C6:2 B5:2 G5:4', 'E5:2 G5:2 C6:6 B5:2 A5:2 G5:2', 'G#5:4 B5:4 E5:4 -:4',
].join(' ');
const MAIN_TEASE = 'A4:1 -:1 C5:1 -:1 E5:2 D#5:1 E5:1 -:8 ' + '-:16 ' + 'A4:1 -:1 C5:1 -:1 F5:2 E5:1 F5:1 -:8 ' + 'E5:2 D5:2 B4:2 G#4:2 B4:4 -:4';
const mainDr: Drum = { k: 'x.....x...x.....', s: '....x.......x...', sh: 'xgxgxgxgxgxgxgxg', r: '..........g..g..' };
const MAIN: Song = {
  bpm: 112, swing: 0.16, scale: scale('A', MIN), mix: { bell: { pan: 0.25, rev: 0.4, dly: 0.28 } },
  intro: [
    { ch: ['Am', 'Am', 'F', 'E7'], bass: 'r...o...r...f...', bassKind: 'pizz', drums: { r: '..x...x...x..x..', sh: 'g.g.g.g.g.g.g.g.' }, pad: 0.035, mel: [{ ph: MAIN_TEASE, inst: 'bell', vol: 0.16 }], fill: 'snare', riser: true },
  ],
  loop: [
    { ch: ['Am', 'Am', 'F', 'E7', 'Am', 'Am', 'Dm', 'E7'], crash: true, drums: mainDr, bass: 'r...o...f.r...t.', bassKind: 'pizz', pad: 0.03,
      mel: [{ ph: MAIN_A, inst: 'pluck', vol: 0.13, cut: 2600 }, { ph: MAIN_A, inst: 'bell', vol: 0.07, oct: 1 }], fill: 'snare' },
    { ch: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'E7'], crash: true, drums: { ...mainDr, k: 'x.....x.x.....x.', c: '....x.......x...', H: '..............x.' }, bass: 'r..r..o.f..f..t.', bassKind: 'pizz', pad: 0.045,
      arp: { pat: '0.1.2.1.0.1.2.3.', inst: 'pluck', vol: 0.045 },
      mel: [{ ph: MAIN_B, inst: 'lead', vol: 0.09, wave: 'square', cut: 2400 }, { ph: MAIN_B, inst: 'lead2', vol: 0.05, deg: -2, wave: 'triangle' }], fill: 'tom' },
    { ch: ['Am', 'Am', 'F', 'E7', 'Am', 'Am', 'Dm', 'E7'], crash: true, drums: { ...mainDr, H: '..x...x...x...x.' }, bass: 'r.o.r.o.f.o.f.t.', bassKind: 'pizz', pad: 0.04,
      arp: { pat: '0.2.4.2.0.2.4.2.', inst: 'bell', vol: 0.04, base: 69 },
      mel: [{ ph: MAIN_A, inst: 'lead', vol: 0.085, oct: 1, wave: 'square', cut: 3000 }, { ph: MAIN_A, inst: 'pluck', vol: 0.1, cut: 2000 }], fill: 'snare' },
    { ch: ['Am', 'Am', 'F', 'E7'], bass: 'r.......f.......', bassKind: 'pizz', pad: 0.05, drums: { r: '..x...x...x..x..' },
      mel: [{ ph: MAIN_TEASE, inst: 'bell', vol: 0.17 }], riser: true, fill: 'snare' },
  ],
};

/** CAMPAGNE — nuit, boîte à musique, ré mineur, 92 BPM : on avance à pas de loup, puis ça s'anime. */
const CAMP_A = [
  'D5:2 -:1 E5:1 F5:2 -:2 A5:2 -:2 G5:1 F5:1 E5:2', 'D5:2 -:2 F5:2 -:2 Bb5:4 A5:2 G5:2',
  'G5:2 -:1 F5:1 D5:2 -:2 Bb4:2 -:2 C5:1 D5:1 E5:2', 'C#5:4 E5:4 A4:6 -:2',
  'D5:2 -:1 E5:1 F5:2 -:2 A5:2 -:2 G5:1 F5:1 E5:2', 'D5:2 F5:2 Bb5:2 D6:2 C6:2 Bb5:2 A5:4',
  'G5:3 A5:1 Bb5:2 A5:2 G5:2 F5:2 E5:4', 'E5:2 C#5:2 A4:2 G4:2 A4:8',
].join(' ');
const CAMP_B = [
  'Bb4:6 A4:2 G4:4 D5:4', 'F5:6 E5:2 D5:4 A4:4', 'Bb4:2 C5:2 D5:2 F5:2 Bb5:6 A5:2', 'A5:8 G5:2 F5:2 E5:4',
  'D5:6 C5:2 Bb4:4 G5:4', 'F5:6 E5:2 D5:2 F5:2 A5:4', 'D6:4 C6:2 Bb5:2 A5:2 G5:2 F5:4', 'E5:4 C#5:4 E5:4 A5:4',
].join(' ');
const CAMP: Song = {
  bpm: 92, scale: scale('D', MIN), mix: { bell: { pan: 0.15, rev: 0.55, dly: 0.3 }, lead: { pan: -0.1, rev: 0.35, dly: 0.25 } },
  intro: [
    { ch: ['Dm', 'Bb', 'Gm', 'A7'], pad: 0.04, padCut: 900, arp: { pat: '0.1.2.3.2.1.0.1.', inst: 'bell', vol: 0.07, base: 62 }, riser: true },
  ],
  loop: [
    { ch: ['Dm', 'Bb', 'Gm', 'A7', 'Dm', 'Bb', 'Gm', 'A7'], drums: { k: 'x.........x.....', r: '....x.......x...', h: 'g.g.g.g.g.g.g.g.' }, bass: 'r...r...f...r...', bassKind: 'pizz', pad: 0.03, padCut: 900,
      mel: [{ ph: CAMP_A, inst: 'bell', vol: 0.17 }], fill: 'snare' },
    { ch: ['Gm', 'Dm', 'Bb', 'A', 'Gm', 'Dm', 'Bb', 'A7'], crash: true, drums: { k: 'x.....x.x.......', c: '....x.......x...', h: 'x.g.x.g.x.g.x.gx', sh: '..g...g...g...g.' }, bass: 'r..r..o.r..f..t.', bassKind: 'saw', bassVol: 0.28, pad: 0.04,
      arp: { pat: '0.1.2.1.0.1.2.1.', inst: 'bell', vol: 0.035, base: 62 },
      mel: [{ ph: CAMP_B, inst: 'lead', vol: 0.08, wave: 'triangle', cut: 2600, det: 6 }, { ph: CAMP_B, inst: 'bell', vol: 0.06, oct: 1 }], fill: 'tom' },
    { ch: ['Dm', 'Bb', 'Gm', 'A7', 'Dm', 'Bb', 'Gm', 'A7'], crash: true, drums: { k: 'x.....x.x.......', c: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', r: '..g.......g..g..' }, bass: 'r..r..o.f..f..t.', bassKind: 'saw', bassVol: 0.28, pad: 0.035,
      mel: [{ ph: CAMP_A, inst: 'lead', vol: 0.075, wave: 'square', cut: 2200 }, { ph: CAMP_A, inst: 'bell', vol: 0.09, oct: 1 }, { ph: CAMP_A, inst: 'lead2', vol: 0.04, deg: -2, wave: 'triangle' }], fill: 'snare' },
    { ch: ['Dm', 'Dm', 'Bb', 'A7'], pad: 0.045, padCut: 800, bass: 'r.......r.......', bassKind: 'pizz', arp: { pat: '0.1.2.3.2.1.0.1.', inst: 'bell', vol: 0.07, base: 62 }, drums: { r: '....x.......x...' }, riser: true },
  ],
};

/** COOP — deux voix qui se répondent (gauche / droite) puis chantent ensemble, fa majeur, 122 BPM. */
const COOP_CALL = ['C5:2 F5:2 A5:2 G5:1 F5:1 G5:4 -:4', '-:16', 'D5:2 F5:2 A5:2 C6:2 A5:4 -:4', '-:16', 'A5:2 C6:2 A5:2 F5:2 G5:2 A5:2 -:4', '-:16', 'Bb5:2 A5:2 G5:2 F5:2 D5:4 -:4', '-:16'].join(' ');
const COOP_RESP = ['-:16', 'E5:2 G5:2 C6:2 Bb5:1 A5:1 G5:4 -:4', '-:16', 'D5:2 F5:2 Bb5:2 A5:2 F5:4 -:4', '-:16', 'G5:2 E5:2 C5:2 E5:2 G5:4 -:4', '-:16', 'C5:2 D5:2 E5:2 G5:2 C6:4 -:4'].join(' ');
const COOP_HOOK = [
  'F5:4 D5:2 F5:2 Bb5:6 A5:2', 'G5:4 E5:2 G5:2 C6:6 Bb5:2', 'A5:2 G5:2 E5:2 C5:2 E5:4 A5:4', 'F5:6 E5:2 D5:4 -:4',
  'D5:2 F5:2 Bb5:2 D6:2 C6:2 Bb5:2 A5:4', 'G5:2 A5:2 Bb5:2 C6:2 D6:4 E6:4', 'F6:8 C6:4 A5:4', 'F5:8 -:8',
].join(' ');
const coopDr: Drum = { k: 'x...x...x...x...', c: '....x.......x...', H: '..x...x...x...x.', sh: 'gxgxgxgxgxgxgxgx' };
const COOP: Song = {
  bpm: 122, scale: scale('F', MAJ), mix: { lead: { pan: -0.45, rev: 0.22, dly: 0.15 }, lead2: { pan: 0.45, rev: 0.22, dly: 0.15 } },
  intro: [
    { ch: ['F', 'C', 'Dm', 'Bb'], drums: { k: 'x...x...x...x...', sh: 'gxgxgxgxgxgxgxgx' }, bass: 'r.......r.......', pad: 0.035, stab: { pat: '..x...x...x...x.', vol: 0.05 }, riser: true, fill: 'snare' },
  ],
  loop: [
    { ch: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'], crash: true, drums: coopDr, bass: 'r.r.o.r.r.r.o.f.', bassKind: 'pizz', bassVol: 0.34, stab: { pat: '..x...x...x...x.', vol: 0.05 },
      mel: [{ ph: COOP_CALL, inst: 'lead', vol: 0.09, wave: 'square', cut: 2800 }, { ph: COOP_RESP, inst: 'lead2', vol: 0.11, wave: 'triangle', cut: 4000 }], fill: 'snare' },
    { ch: ['Bb', 'C', 'Am', 'Dm', 'Bb', 'C', 'F', 'F'], crash: true, drums: { ...coopDr, s: '............g...' }, bass: 'r..r..o.r..r..o.', bassKind: 'saw', pad: 0.04,
      arp: { pat: '0120012001200120', inst: 'pluck', vol: 0.035 },
      mel: [{ ph: COOP_HOOK, inst: 'lead', vol: 0.08, wave: 'square', cut: 3000 }, { ph: COOP_HOOK, inst: 'lead2', vol: 0.08, deg: -2, wave: 'triangle', cut: 4000 }, { ph: COOP_HOOK, inst: 'bell', vol: 0.05, oct: 1 }], fill: 'tom' },
    { ch: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'], crash: true, drums: { ...coopDr, H: 'x.x.x.x.x.x.x.x.' }, bass: 'r.r.o.r.r.r.o.f.', bassKind: 'pizz', bassVol: 0.34, pad: 0.03, stab: { pat: '..x...x...x...x.', vol: 0.045 },
      mel: [{ ph: COOP_RESP, inst: 'lead', vol: 0.1, wave: 'square', cut: 2800 }, { ph: COOP_CALL, inst: 'lead2', vol: 0.11, wave: 'triangle', cut: 4000 }, { ph: COOP_CALL, inst: 'bell', vol: 0.05, oct: 1 }], fill: 'snare' },
    { ch: ['Dm', 'Bb', 'Gm', 'C'], drums: { k: 'x.......x.......', c: '............x...' }, bass: 'r.......r.......', pad: 0.05, arp: { pat: '0123321001233210', inst: 'pluck', vol: 0.045 }, riser: true, fill: 'snare' },
  ],
};

/** BRAWL — frénétique, mi mineur, 150 BPM : basse qui galope, riff, partie épique, break de toms. */
const BR_RIFF = [
  'E5:1 E5:1 B4:1 E5:1 G5:2 F#5:2 E5:1 E5:1 B4:1 E5:1 A5:2 G5:2', 'G5:2 E5:2 C5:2 E5:2 G5:2 C6:2 B5:2 G5:2',
  'F#5:1 F#5:1 D5:1 F#5:1 A5:2 G5:2 F#5:2 A5:2 D6:4', 'B5:2 A5:2 F#5:2 D#5:2 B4:4 D#5:2 F#5:2',
  'E5:1 E5:1 B4:1 E5:1 G5:2 F#5:2 E5:1 E5:1 B4:1 E5:1 A5:2 G5:2', 'G5:2 C6:2 E6:2 D6:2 C6:2 B5:2 G5:2 E5:2',
  'F#5:2 A5:2 D6:2 C6:2 A5:2 F#5:2 D5:4', 'B5:4 A5:2 G5:2 F#5:4 D#5:4',
].join(' ');
const BR_EPIC = [
  'A5:6 B5:2 C6:4 E6:4', 'B5:6 A5:2 G5:4 E5:4', 'C6:6 D6:2 E6:4 G6:4', 'F#6:8 D#6:4 B5:4',
  'A5:6 B5:2 C6:4 E6:4', 'G6:6 F#6:2 E6:4 B5:4', 'C6:4 D6:4 E6:4 G6:4', 'B5:12 -:4',
].join(' ');
const brDr: Drum = { k: 'x.x...x.x.x...x.', s: '....X.......X...', h: 'x.x.x.x.x.x.x.x.', sh: '.g.g.g.g.g.g.g.g' };
const BRAWL: Song = {
  bpm: 150, scale: scale('E', MIN), dv: 1, mix: { lead: { pan: 0, rev: 0.18, dly: 0.14 }, lead2: { pan: 0.35, rev: 0.2, dly: 0.1 } },
  intro: [
    { ch: ['Em', 'Em', 'C', 'B7'], drums: { k: 'x...x...x...x...', t: '..........x.x.xx' }, bass: 'r.r.r.r.r.r.r.r.', bassKind: 'drive', bassVol: 0.26, stab: { pat: 'X.......X.....x.', vol: 0.06, cut: 2400 }, riser: true, fill: 'tom' },
  ],
  loop: [
    { ch: ['Em', 'C', 'D', 'B7', 'Em', 'C', 'D', 'B7'], crash: true, drums: brDr, bass: 'r.ror.rorororr.o', bassKind: 'drive', bassVol: 0.26,
      stab: { pat: 'X.....x.....x...', vol: 0.05, cut: 2200 },
      mel: [{ ph: BR_RIFF, inst: 'lead', vol: 0.085, wave: 'sawtooth', cut: 3200, det: 12 }, { ph: BR_RIFF, inst: 'lead2', vol: 0.05, oct: -1, wave: 'square', cut: 1800 }], fill: 'snare' },
    { ch: ['Am', 'Em', 'C', 'B7', 'Am', 'Em', 'C', 'B7'], crash: true, drums: { k: 'x...x...x...x...', s: '....X.......X...', H: '..x...x...x...x.', h: 'x...x...x...x...' }, bass: 'r.r.r.r.o.o.r.r.', bassKind: 'drive', bassVol: 0.26, pad: 0.05, padCut: 1800,
      arp: { pat: '0120012001200120', inst: 'pluck', vol: 0.04, base: 64 },
      mel: [{ ph: BR_EPIC, inst: 'lead', vol: 0.085, wave: 'sawtooth', cut: 3600, det: 14 }, { ph: BR_EPIC, inst: 'lead2', vol: 0.06, deg: -2, wave: 'square', cut: 2600 }], fill: 'tom' },
    { ch: ['Em', 'C', 'D', 'B7', 'Em', 'C', 'D', 'B7'], crash: true, drums: { ...brDr, H: '..............x.' }, bass: 'r.ror.rorororr.o', bassKind: 'drive', bassVol: 0.26, stab: { pat: 'X.....x.....x...', vol: 0.05, cut: 2200 },
      arp: { pat: '0.1.2.1.0.1.2.1.', inst: 'bell', vol: 0.035, base: 76 },
      mel: [{ ph: BR_RIFF, inst: 'lead', vol: 0.085, oct: 1, wave: 'square', cut: 3400, det: 10 }, { ph: BR_RIFF, inst: 'lead2', vol: 0.06, wave: 'sawtooth', cut: 2000 }], fill: 'snare' },
    { ch: ['Em', 'Em', 'Em', 'B7'], drums: { k: 'x.......x.......', t: 'x..x..x...x..x..' }, bass: 'r.......r.......', bassKind: 'drive', bassVol: 0.28, pad: 0.05, padCut: 1400, riser: true, fill: 'snare' },
  ],
};

export const SONGS: Record<SongId, Song> = { main: MAIN, campagne: CAMP, coop: COOP, brawl: BRAWL };

/* ───────────── Lecture ───────────── */

/** Lecture en temps réel : programme ~200 ms à l'avance ; l'intro une fois, puis la boucle à l'infini. */
export class SongPlayer {
  readonly mix: Mix;
  private timer: number;
  constructor(readonly id: SongId, ac: AudioContext, dest: AudioNode) {
    const song = SONGS[id], STEP = 60 / song.bpm / 4;
    this.mix = new Mix(ac, STEP, song.mix || {}); this.mix.out.connect(dest);
    const intro = compileSecs(song, song.intro), loop = compileSecs(song, song.loop);
    const t0 = ac.currentTime + 0.1; let part = intro, start = t0, i = 0;
    this.timer = window.setInterval(() => {
      const until = ac.currentTime + 0.2;
      for (;;) {
        if (i >= part.ev.length) { start += part.len * STEP; part = loop; i = 0; continue; }
        const e = part.ev[i], t = start + timeOf(song, e.s, STEP);
        if (t > until) break;
        if (t >= ac.currentTime - 0.02) e.f(this.mix, t);
        i++;
      }
    }, 40);
  }
  stop() { clearInterval(this.timer); }
}

/** Rendu hors ligne (extraits à écouter) : intro + boucle × loops. */
export async function renderSong(id: SongId, loops = 1) {
  const song = SONGS[id], STEP = 60 / song.bpm / 4, sr = 44100;
  const intro = compileSecs(song, song.intro), loop = compileSecs(song, song.loop);
  const total = (intro.len + loop.len * loops) * STEP + 3;
  const ac = new OfflineAudioContext(2, Math.ceil(total * sr), sr);
  const mix = new Mix(ac, STEP, song.mix || {}); mix.out.connect(ac.destination);
  for (const e of intro.ev) e.f(mix, 0.05 + timeOf(song, e.s, STEP));
  for (let l = 0; l < loops; l++) { const o = 0.05 + (intro.len + loop.len * l) * STEP; for (const e of loop.ev) e.f(mix, o + timeOf(song, e.s, STEP)); }
  return ac.startRendering();
}
(window as any).__renderSong = renderSong;
