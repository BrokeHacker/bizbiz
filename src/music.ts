import { sfx } from './audio';
import { save } from './save';

/**
 * Musique des menus : petit morceau chiptune sautillant et espiègle, 100 % synthétisé.
 * Séquenceur à double tampon (programme les notes ~150 ms à l'avance).
 *
 * Notation : 16 doubles-croches par mesure, séparées par des espaces. '.' = silence.
 */

const BPM = 138;
const STEP = 60 / BPM / 4;

// Partie A : thème principal (C | C | F | G | C | A7 | D7 | G7)
const A = [
  'E5 . G5 . E5 . C5 . D#5 E5 . . G5 . . .',
  'A5 . G5 . E5 . C5 . D5 . E5 . D5 . . .',
  'F5 . A5 . C6 . A5 . G#5 A5 . . F5 . . .',
  'G5 . F5 . E5 . D5 . B4 . D5 . G5 . . .',
  'E5 . G5 . E5 . C5 . D#5 E5 . . G5 . . .',
  'A5 . C#6 . E6 . C#6 . A5 . G5 . E5 . . .',
  'F#5 . A5 . C6 . A5 . F#5 . D5 . C5 . . .',
  'B4 . D5 . F5 . D5 . B4 . G4 . G4 G#4 A4 B4',
];
// Partie B : « sur la pointe des pieds » (F | F | C | C | D7 | D7 | G | G7)
const B = [
  'A4 . . A4 C5 . A4 . . . G#4 A4 C5 . . .',
  'D5 . C5 . A4 . F4 . G4 . A4 . C5 . . .',
  'E5 . . E5 G5 . E5 . . . D#5 E5 G5 . . .',
  'C6 . B5 . G5 . E5 . D5 . C5 . E5 . . .',
  'F#5 . . F#5 A5 . F#5 . . . F5 F#5 A5 . . .',
  'C6 . A5 . F#5 . D5 . E5 . F#5 . A5 . . .',
  'G5 . . . B5 . . . D6 . . . B5 . . .',
  'G5 F5 E5 D5 C5 B4 A4 G4 F4 . G4 . B4 . . .',
];
const CHORDS: Record<string, { root: string; fifth: string; stab: string[] }> = {
  C: { root: 'C3', fifth: 'G2', stab: ['C4', 'E4', 'G4'] },
  F: { root: 'F2', fifth: 'C3', stab: ['F4', 'A4', 'C5'] },
  G: { root: 'G2', fifth: 'D3', stab: ['G4', 'B4', 'D5'] },
  G7: { root: 'G2', fifth: 'D3', stab: ['F4', 'G4', 'B4'] },
  A7: { root: 'A2', fifth: 'E3', stab: ['G4', 'A4', 'C#5'] },
  D7: { root: 'D3', fifth: 'A2', stab: ['F#4', 'A4', 'C5'] },
};
const SONG = [
  ...A.map((m, i) => ({ mel: m, ch: ['C', 'C', 'F', 'G', 'C', 'A7', 'D7', 'G7'][i], hi: false })),
  ...A.map((m, i) => ({ mel: m, ch: ['C', 'C', 'F', 'G', 'C', 'A7', 'D7', 'G7'][i], hi: true })),
  ...B.map((m, i) => ({ mel: m, ch: ['F', 'F', 'C', 'C', 'D7', 'D7', 'G', 'G7'][i], hi: false })),
].map(b => ({ ...b, notes: b.mel.split(/\s+/) }));

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function freq(n: string) {
  const m = /^([A-G]#?)(\d)$/.exec(n)!;
  return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
}

class Music {
  private want = false;
  private timer: number | null = null;
  private out: GainNode | null = null;
  private next = 0;
  private step = 0;

  constructor() {
    sfx.onUnlock = () => { if (this.want) this.begin(); };
    sfx.onMute = m => { if (this.out && sfx.ctx) this.out.gain.setTargetAtTime(m ? 0 : 1, sfx.ctx.currentTime, 0.05); };
  }

  /** Lance la musique (ou la laisse jouer si elle tourne déjà). */
  play() { this.want = true; if (sfx.ctx) this.begin(); }

  /** Coupe la musique en fondu. */
  stop() {
    this.want = false;
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    const ac = sfx.ctx;
    if (this.out && ac) { const o = this.out; o.gain.setTargetAtTime(0, ac.currentTime, 0.08); setTimeout(() => o.disconnect(), 600); }
    this.out = null;
  }

  private begin() {
    const ac = sfx.ctx; if (!ac || this.timer !== null) return;
    this.out = ac.createGain(); this.out.gain.value = save.muted ? 0 : 1; this.out.connect(ac.destination);
    this.next = ac.currentTime + 0.08; this.step = 0;
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  private tick() {
    const ac = sfx.ctx; if (!ac || !this.out) return;
    while (this.next < ac.currentTime + 0.15) { this.schedule(this.step, this.next); this.next += STEP; this.step++; }
  }

  private schedule(i: number, t: number) {
    const total = SONG.length * 16, s = i % total, bar = SONG[Math.floor(s / 16)], k = s % 16, ch = CHORDS[bar.ch];
    // Mélodie : carré piqué (staccato), avec un petit « bip » d'attaque
    const n = bar.notes[k];
    if (n && n !== '.') {
      let f = freq(n); if (bar.hi) f *= 2;
      const len = bar.notes[k + 1] === '.' ? STEP * 1.6 : STEP * 0.8;
      this.voice('square', f, t, len, bar.hi ? 0.035 : 0.045, f * 1.02);
      if (bar.hi) this.voice('triangle', f / 2, t, len, 0.05);
    }
    // Basse « pas de souris » : fondamentale / quinte en croches piquées
    if (k % 4 === 0) this.voice('triangle', freq(k % 8 === 0 ? ch.root : ch.fifth), t, STEP * 0.9, 0.16);
    if (k === 14 && s % 32 >= 16) this.voice('triangle', freq(ch.fifth), t, STEP * 0.6, 0.1);
    // Accords pincés sur les temps 2 et 4
    if (k === 4 || k === 12) for (const c of ch.stab) this.voice('square', freq(c), t, STEP * 0.5, 0.014);
    // Percussions légères
    if (k % 8 === 0) this.kick(t);
    if (k % 4 === 2) this.hat(t, 0.025);
    if (k === 4 || k === 12) this.hat(t, 0.05, 0.09);
  }

  private voice(type: OscillatorType, f: number, t: number, len: number, vol: number, f0?: number) {
    const ac = sfx.ctx!, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    if (f0) { o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); } else o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(this.out!); o.start(t); o.stop(t + len + 0.02);
  }

  private kick(t: number) {
    const ac = sfx.ctx!, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(this.out!); o.start(t); o.stop(t + 0.16);
  }

  private noiseBuf: AudioBuffer | null = null;
  private hat(t: number, vol: number, len = 0.035) {
    const ac = sfx.ctx!;
    if (!this.noiseBuf) {
      this.noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = 6000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(this.out!); s.start(t); s.stop(t + len + 0.01);
  }
}

export const music = new Music();
