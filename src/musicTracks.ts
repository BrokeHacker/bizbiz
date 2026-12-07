/**
 * Partitions des musiques, 100 % synthétisées.
 * Notation : 16 doubles-croches par mesure, séparées par des espaces. '.' = silence (prolonge la note d'avant).
 *
 *  - main      : menu principal (thème historique, sautillant)
 *  - campagne  : carte / briefing / fin de nuit solo — joyeux, espiègle, « sur la pointe des pieds »
 *  - coop      : salon co-op — deux voix qui se répondent puis jouent ensemble
 *  - brawl     : Bzzrawl! — épique, basse au galop, accords de puissance, tambours
 */

export type TrackId = 'main' | 'campagne' | 'coop' | 'brawl' | 'landing';

export interface Opt { f0?: number; cut?: number; atk?: number }
export interface Api {
  STEP: number;
  voice(type: OscillatorType, f: number, t: number, len: number, vol: number, o?: Opt): void;
  kick(t: number, vol?: number): void;
  hat(t: number, vol: number, len?: number): void;
  snare(t: number, vol?: number): void;
  clap(t: number, vol?: number): void;
  tom(t: number, f: number, vol?: number): void;
  crash(t: number, vol?: number): void;
  block(t: number, f: number, vol?: number): void;
}

export interface Bar { ch: string[]; m1: string[]; m2: string[] | null; tag: string; first: boolean; last: boolean }
export interface Track { bpm: number; song: Bar[]; play(a: Api, b: Bar, k: number, t: number): void }

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function freq(n: string) {
  const m = /^([A-G]#?)(\d)$/.exec(n);
  if (!m) throw new Error('note ' + n);
  return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
}

const CH: Record<string, { root: string; fifth: string; stab: string[] }> = {
  C: { root: 'C3', fifth: 'G2', stab: ['C4', 'E4', 'G4'] },
  D: { root: 'D3', fifth: 'A2', stab: ['F#4', 'A4', 'D5'] },
  Dm: { root: 'D3', fifth: 'A2', stab: ['F4', 'A4', 'D5'] },
  D7: { root: 'D3', fifth: 'A2', stab: ['F#4', 'A4', 'C5'] },
  Em: { root: 'E2', fifth: 'B2', stab: ['E4', 'G4', 'B4'] },
  E7: { root: 'E2', fifth: 'B2', stab: ['D4', 'E4', 'G#4'] },
  F: { root: 'F2', fifth: 'C3', stab: ['F4', 'A4', 'C5'] },
  G: { root: 'G2', fifth: 'D3', stab: ['G4', 'B4', 'D5'] },
  Gm: { root: 'G2', fifth: 'D3', stab: ['G4', 'A#4', 'D5'] },
  G7: { root: 'G2', fifth: 'D3', stab: ['F4', 'G4', 'B4'] },
  A: { root: 'A2', fifth: 'E3', stab: ['A4', 'C#5', 'E5'] },
  Am: { root: 'A2', fifth: 'E3', stab: ['A4', 'C5', 'E5'] },
  A7: { root: 'A2', fifth: 'E3', stab: ['G4', 'A4', 'C#5'] },
  'A#': { root: 'A#2', fifth: 'F2', stab: ['F4', 'A#4', 'D5'] },
  B7: { root: 'B2', fifth: 'F#2', stab: ['A4', 'B4', 'D#5'] },
};

/** Section : liste de [accords, mélodie 1, mélodie 2?]. */
type Row = [string, string, string?];
function section(tag: string, rows: Row[], over?: (r: Row, i: number) => Row): Bar[] {
  return rows.map((r0, i) => {
    const r = over ? over(r0, i) : r0;
    const sp = (s: string) => { const a = s.trim().split(/\s+/); if (a.length !== 16) throw new Error(`mesure de ${a.length} pas : ${s}`); for (const n of a) if (n !== '.') freq(n); return a; };
    const ch = r[0].split(' '); for (const c of ch) if (!CH[c]) throw new Error('accord ' + c);
    return { ch, m1: sp(r[1]), m2: r[2] ? sp(r[2]) : null, tag, first: i === 0, last: i === rows.length - 1 };
  });
}
const chordAt = (b: Bar, k: number) => CH[b.ch[b.ch.length > 1 && k >= 8 ? 1 : 0]];
/** Durée d'une note = elle-même + les silences qui la suivent (max 6 pas). */
const hold = (m: string[], k: number) => { let n = 1; while (k + n < 16 && m[k + n] === '.' && n < 6) n++; return n; };
const rest = (s: string) => s.replace(/\S+/g, '.');
const EMPTY = rest('x '.repeat(16));

/* ───────────────────────── MAIN (thème historique) ───────────────────────── */
const MAIN_A: Row[] = [
  ['C', 'E5 . G5 . E5 . C5 . D#5 E5 . . G5 . . .'],
  ['C', 'A5 . G5 . E5 . C5 . D5 . E5 . D5 . . .'],
  ['F', 'F5 . A5 . C6 . A5 . G#5 A5 . . F5 . . .'],
  ['G', 'G5 . F5 . E5 . D5 . B4 . D5 . G5 . . .'],
  ['C', 'E5 . G5 . E5 . C5 . D#5 E5 . . G5 . . .'],
  ['A7', 'A5 . C#6 . E6 . C#6 . A5 . G5 . E5 . . .'],
  ['D7', 'F#5 . A5 . C6 . A5 . F#5 . D5 . C5 . . .'],
  ['G7', 'B4 . D5 . F5 . D5 . B4 . G4 . G4 G#4 A4 B4'],
];
const MAIN_B: Row[] = [
  ['F', 'A4 . . A4 C5 . A4 . . . G#4 A4 C5 . . .'],
  ['F', 'D5 . C5 . A4 . F4 . G4 . A4 . C5 . . .'],
  ['C', 'E5 . . E5 G5 . E5 . . . D#5 E5 G5 . . .'],
  ['C', 'C6 . B5 . G5 . E5 . D5 . C5 . E5 . . .'],
  ['D7', 'F#5 . . F#5 A5 . F#5 . . . F5 F#5 A5 . . .'],
  ['D7', 'C6 . A5 . F#5 . D5 . E5 . F#5 . A5 . . .'],
  ['G', 'G5 . . . B5 . . . D6 . . . B5 . . .'],
  ['G7', 'G5 F5 E5 D5 C5 B4 A4 G4 F4 . G4 . B4 . . .'],
];
const main: Track = {
  bpm: 138,
  song: [...section('A', MAIN_A), ...section('hi', MAIN_A), ...section('B', MAIN_B)],
  play(a, b, k, t) {
    const S = a.STEP, ch = chordAt(b, k), hi = b.tag === 'hi', n = b.m1[k];
    if (n !== '.') {
      let f = freq(n); if (hi) f *= 2;
      const len = b.m1[k + 1] === '.' ? S * 1.6 : S * 0.8;
      a.voice('square', f, t, len, hi ? 0.035 : 0.045, { f0: f * 1.02 });
      if (hi) a.voice('triangle', f / 2, t, len, 0.05);
    }
    if (k % 4 === 0) a.voice('triangle', freq(k % 8 === 0 ? ch.root : ch.fifth), t, S * 0.9, 0.16);
    if (k === 14 && hi) a.voice('triangle', freq(ch.fifth), t, S * 0.6, 0.1);
    if (k === 4 || k === 12) for (const c of ch.stab) a.voice('square', freq(c), t, S * 0.5, 0.014);
    if (k % 8 === 0) a.kick(t);
    if (k % 4 === 2) a.hat(t, 0.025);
    if (k === 4 || k === 12) a.hat(t, 0.05, 0.09);
  },
};

/* ───────────────────────── CAMPAGNE : « sur la pointe des pieds » ───────────────────────── */
const CAMP_A: Row[] = [
  ['G', 'D5 . B4 . G4 . B4 . D5 . G5 . . F#5 G5 .'],
  ['Em', 'E5 . . D5 B4 . . . G4 . A4 . B4 . . .'],
  ['C', 'C5 . E5 . G5 . E5 . C6 . . B5 A5 . G5 .'],
  ['D', 'F#5 . . . A5 . . . D5 . E5 . F#5 . A5 .'],
  ['G', 'D5 . B4 . G4 . B4 . D5 . G5 . . F#5 G5 .'],
  ['E7', 'G#5 . . G#5 B5 . G#5 . E5 . D5 . B4 . . .'],
  ['Am D7', 'C5 . E5 . A5 . . . F#5 . A5 . C6 . . .'],
  ['G', 'B5 . G5 . D5 . B4 . G4 . . . D4 . G4 .'],
];
// Contre-chant (2e passage) : petites réponses en tierces dans les trous de la mélodie
const CAMP_A2: string[] = [
  '. . . . . . . . . . . . B4 . . .',
  '. . . . . . . . . . . . . . G4 A4',
  '. . . . . . . . . . . . E5 . . .',
  '. . D5 . . . F#5 . . . . . . . . .',
  '. . . . . . . . . . . . B4 . . .',
  '. . . . . . . . . . . . G#4 . A4 B4',
  '. . . . . . C5 . . . . . A5 . . .',
  '. . . . . . . . . . B4 . . . . .',
];
// Pont : le moustique se faufile (chromatismes, silences, pas feutrés)
const CAMP_B: Row[] = [
  ['Em', 'E4 . . . F#4 . . . G4 . . . G#4 . A4 .'],
  ['Em', 'B4 . . . . . E5 . D#5 . E5 . . . . .'],
  ['Am', 'A4 . . . B4 . . . C5 . . . C#5 . D5 .'],
  ['Am', 'E5 . . . . . A5 . G#5 . A5 . . . . .'],
  ['C', 'G5 . E5 . C5 . E5 . G5 . A5 . G5 . E5 .'],
  ['B7', 'D#5 . F#5 . A5 . F#5 . D#5 . B4 . . . . .'],
  ['Em', 'E5 . G5 . B5 . . . A5 G5 F#5 E5 D#5 . E5 .'],
  ['D7', 'F#5 . . . A5 . . . C6 . . . . . . .'],
];
const campagne: Track = {
  bpm: 128,
  song: [
    ...section('A', CAMP_A),
    ...section('A2', CAMP_A, (r, i) => [r[0], r[1], CAMP_A2[i]]),
    ...section('B', CAMP_B),
    ...section('A2', CAMP_A, (r, i) => [r[0], r[1], CAMP_A2[i]]),
  ],
  play(a, b, k, t) {
    const S = a.STEP, ch = chordAt(b, k), sneak = b.tag === 'B';
    // Mélodie « marimba » : triangle percuté + petit clic de mailloche
    const n = b.m1[k];
    if (n !== '.') {
      const f = freq(n), h = hold(b.m1, k);
      a.voice('triangle', f, t, S * Math.min(h, 3) * 0.95, 0.11);
      a.voice('sine', f * 4, t, 0.035, 0.012);
      a.voice('square', f, t, S * 0.5, sneak ? 0.012 : 0.018);
    }
    // Contre-chant : sifflet (sinus + octave douce)
    const n2 = b.m2?.[k];
    if (n2 && n2 !== '.') { const f = freq(n2) * 2; a.voice('sine', f, t, S * hold(b.m2!, k) * 0.9, 0.035, { atk: 0.02 }); }
    // Basse sur la pointe des pieds
    if (sneak) { if (k === 0 || k === 10) a.voice('triangle', freq(k === 0 ? ch.root : ch.fifth), t, S * 0.7, 0.15); }
    else if (k % 4 === 0) a.voice('triangle', freq(k % 8 === 0 ? ch.root : ch.fifth), t, S * 0.7, 0.15);
    // Pizzicati à contretemps
    if (k % 4 === 2 && !(sneak && k % 8 === 6)) for (const c of ch.stab) a.voice('square', freq(c), t, S * 0.35, 0.009);
    // Percus : bloc de bois, charleston feutré
    if (k === 6 || k === 14) a.block(t, k === 6 ? 1500 : 1100, sneak ? 0.05 : 0.07);
    if (!sneak && k % 8 === 0) a.kick(t, 0.16);
    if (k % 2 === 1) a.hat(t, 0.012);
    // Clin d'œil : un petit « bzz » qui passe à la fin du pont
    if (sneak && b.last && k === 12) a.voice('sawtooth', 620, t, 0.45, 0.025, { f0: 380, cut: 1800 });
  },
};

/* ───────────────────────── CO-OP : deux voix qui se répondent ───────────────────────── */
const COOP_A: Row[] = [
  ['F', 'C5 . F5 . A5 . F5 . . . . . . . . .', '. . . . . . . . A4 . C5 . F5 . . .'],
  ['Dm', 'D5 . F5 . A5 . G5 . F5 . . . . . . .', '. . . . . . . . . . D5 . E5 . F5 .'],
  ['A#', 'D5 . F5 . A#5 . . . . . . . . . . .', '. . . . . . . . A#4 . D5 . F5 . D5 .'],
  ['C', 'C5 . E5 . G5 . C6 . A#5 . . . . . . .', '. . . . . . . . . . E5 . D5 . C5 .'],
  ['F', 'C5 . F5 . A5 . F5 . . . . . . . . .', '. . . . . . . . F5 . G5 . A5 . . .'],
  ['Dm', 'F5 . E5 . D5 . A4 . . . . . . . . .', '. . . . . . . . D5 . E5 . F5 . A5 .'],
  ['Gm C', 'G5 . A#5 . . . A5 . G5 . . . . . . .', '. . . . . . . . E5 . G5 . C6 . A#5 .'],
  ['F', 'A5 . . . F5 . . . C5 . . . F5 . . .', 'F5 . . . C5 . . . A4 . . . C5 . . .'],
];
// Pont : les deux joueurs jouent ensemble, en tierces
const COOP_B: Row[] = [
  ['A#', 'F5 . . F5 G5 . F5 . D5 . . . A#4 . . .', 'D5 . . D5 E5 . D5 . A#4 . . . F4 . . .'],
  ['C', 'G5 . . G5 A5 . G5 . E5 . . . C5 . . .', 'E5 . . E5 F5 . E5 . C5 . . . G4 . . .'],
  ['A7', 'A5 . . A5 G5 . F5 . E5 . F5 . G5 . . .', 'C#5 . . C#5 E5 . D5 . C#5 . D5 . E5 . . .'],
  ['Dm', 'F5 . . . D5 . . . A4 . D5 . F5 . A5 .', 'D5 . . . A4 . . . F4 . A4 . D5 . F5 .'],
  ['A#', 'F5 . . F5 G5 . F5 . D5 . . . A#4 . . .', 'D5 . . D5 E5 . D5 . A#4 . . . F4 . . .'],
  ['C', 'G5 . . G5 A5 . G5 . E5 . . . C5 . . .', 'E5 . . E5 F5 . E5 . C5 . . . G4 . . .'],
  ['F D7', 'A5 . C6 . A5 . F5 . F#5 . A5 . C6 . A5 .', 'F5 . A5 . F5 . C5 . D5 . F#5 . A5 . F#5 .'],
  ['Gm C', 'A#5 . . A5 G5 . . . G5 . A5 . A#5 . C6 .', 'G5 . . F5 E5 . . . E5 . F5 . G5 . A5 .'],
];
const coop: Track = {
  bpm: 124,
  song: [...section('A', COOP_A), ...section('A', COOP_A), ...section('B', COOP_B), ...section('A', COOP_A)],
  play(a, b, k, t) {
    const S = a.STEP, ch = chordAt(b, k), together = b.tag === 'B';
    // Joueur 1 : carré vif
    const n = b.m1[k];
    if (n !== '.') { const f = freq(n), h = hold(b.m1, k); a.voice('square', f, t, S * Math.min(h, 4) * 0.85, 0.04, { f0: f * 1.02, cut: 4200 }); }
    // Joueur 2 : flûte (triangle + sinus à l'octave)
    const n2 = b.m2?.[k];
    if (n2 && n2 !== '.') {
      const f = freq(n2), h = hold(b.m2!, k), len = S * Math.min(h, 4) * 0.85;
      a.voice('triangle', f, t, len, together ? 0.09 : 0.11, { atk: 0.012 });
      a.voice('sine', f * 2, t, len, 0.025, { atk: 0.012 });
    }
    // Basse bondissante
    if (k === 0) a.voice('triangle', freq(ch.root), t, S * 1.5, 0.16);
    if (k === 6) a.voice('triangle', freq(ch.fifth), t, S * 0.8, 0.13);
    if (k === 8) a.voice('triangle', freq(ch.root) * 2, t, S * 1.2, 0.12);
    if (k === 12) a.voice('triangle', freq(ch.fifth), t, S * 0.8, 0.13);
    if (k === 4 || k === 12) for (const c of ch.stab) a.voice('square', freq(c), t, S * 0.5, 0.011);
    // Percus : kick, claps, shaker
    if (k === 0 || k === 8 || (together && k === 10)) a.kick(t, 0.2);
    if (k === 4 || k === 12) a.clap(t, 0.06);
    if (k % 2 === 0) a.hat(t, k % 4 === 2 ? 0.026 : 0.012);
    if (b.last && k >= 12) a.block(t, 900 + (k - 12) * 250, 0.05);
  },
};

/* ───────────────────────── BZZRAWL! : épique ───────────────────────── */
const BR_A: Row[] = [
  ['Dm', 'D5 . . . A4 . . . D5 . E5 . F5 . . .'],
  ['Dm', 'G5 . F5 . E5 . . . D5 . . . A4 . . .'],
  ['A#', 'A#4 . . . D5 . . . F5 . . . A#5 . . .'],
  ['C', 'A5 . . G5 . . E5 . . . C5 . . . . .'],
  ['Dm', 'D5 . . . A4 . . . D5 . E5 . F5 . . .'],
  ['Dm', 'A5 . G5 . F5 . . . E5 . F5 . G5 . . .'],
  ['A#', 'A#5 . . . A5 . . . G5 . . . F5 . . .'],
  ['A', 'E5 . . . . . . . C#5 . D5 . E5 . . .'],
];
// Refrain héroïque : ça monte, on passe en majeur
const BR_B: Row[] = [
  ['F', 'A5 . . . . . C6 . . . A5 . . . F5 .'],
  ['C', 'G5 . . . . . E5 . . . C5 . . . E5 .'],
  ['Dm', 'F5 . . . . . E5 . . . D5 . . . A4 .'],
  ['A#', 'A#4 . . . D5 . . . F5 . . . A#5 . C6 .'],
  ['F', 'D6 . . . C6 . . . A5 . . . C6 . . .'],
  ['C', 'A#5 . . . A5 . . . G5 . . . E5 . . .'],
  ['A#', 'F5 . . . G5 . . . A5 . . . A#5 . . .'],
  ['A', 'A5 . . . . . . . C#6 . . . E6 . . .'],
];
const brawl: Track = {
  bpm: 148,
  song: [
    ...section('I', BR_A.slice(0, 4), r => [r[0], EMPTY]),
    ...section('A', BR_A),
    ...section('B', BR_B),
    ...section('A2', BR_A),
    ...section('B2', BR_B),
  ],
  play(a, b, k, t) {
    const S = a.STEP, ch = chordAt(b, k), intro = b.tag === 'I', big = b.tag === 'B' || b.tag === 'B2';
    const root = freq(ch.root) / 2, fifth = root * 1.5;
    // Basse au galop (da-da-DUM)
    if (k % 4 !== 1) {
      const f = k % 8 === 0 ? root : k % 4 === 0 ? root * 2 : root;
      a.voice('sawtooth', f, t, S * 0.75, 0.085, { cut: 650 });
      a.voice('triangle', f, t, S * 0.75, 0.09);
    }
    // Accords de puissance 3+3+2
    if (!intro && (k === 0 || k === 6 || k === 12)) {
      for (const f of [root * 4, fifth * 4, root * 8]) a.voice('sawtooth', f, t, S * (k === 12 ? 3.5 : 5), big ? 0.022 : 0.017, { cut: big ? 2400 : 1600 });
    }
    // Nappe « chœur » tenue sur la mesure
    if (k === 0 && !intro) for (const c of ch.stab) a.voice('sawtooth', freq(c) / 2, t, S * 15, 0.011, { cut: 900, atk: 0.18 });
    // Thème héroïque
    const n = b.m1[k];
    if (n !== '.') {
      const f = freq(n), len = S * hold(b.m1, k) * 0.92;
      a.voice('sawtooth', f, t, len, 0.034, { cut: 3200, atk: 0.01 });
      a.voice('square', f / 2, t, len, 0.018, { cut: 2000 });
      if (b.tag === 'A2' || b.tag === 'B2') a.voice('sine', f * 2, t, len, 0.016, { atk: 0.02 });
    }
    // Batterie
    if (b.first && k === 0 && !intro) a.crash(t, 0.06);
    if (k === 0 || k === 8 || (big && k === 10) || (intro && k === 14)) a.kick(t, 0.26);
    if (!intro || b.last) { if (k === 4 || k === 12) a.snare(t, 0.09); }
    if (k % 2 === 0 && !(intro && !b.last && k < 8)) a.hat(t, k % 4 === 0 ? 0.018 : 0.03);
    // Roulements de toms en fin de section
    if (b.last && k >= 12) a.tom(t, [220, 180, 150, 120][k - 12], 0.18);
    if (intro && b.last && k >= 8 && k < 12) a.snare(t, 0.05 + (k - 8) * 0.012);
  },
};

export const TRACKS: Record<TrackId, Track> = { main, campagne, coop, brawl, landing: main };
