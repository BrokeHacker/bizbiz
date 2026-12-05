/**
 * Moteur musical v2 : instruments plus riches (lead désaccordé + vibrato, pluck, cloche FM, pad, basse),
 * batterie complète, bus d'effets (réverbe, écho, compression) et « pompe » de la musique sur la grosse caisse.
 * Les morceaux (songs.ts) sont compilés en événements, joués en boucle (intro une fois, puis la boucle).
 */

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'C#4', 'Bb3' → numéro MIDI. */
export function midi(n: string) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error('note ' + n);
  return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
}
export const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const QUAL: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7],
  dim: [0, 3, 6], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14], '5': [0, 7],
};
/** 'Am7', 'C/E', 'Bb' → { root (pitch class), notes (intervalles), bass (pitch class) }. */
export function chord(s: string) {
  const [main, sl] = s.split('/');
  const m = /^([A-G][#b]?)(.*)$/.exec(main);
  if (!m || !(m[2] in QUAL)) throw new Error('accord ' + s);
  const pc = (r: string) => ((midi(r + '4') % 12) + 12) % 12;
  const root = pc(m[1]);
  return { root, iv: QUAL[m[2]], bass: sl ? pc(sl) : root };
}

export type ChName = 'lead' | 'lead2' | 'bell' | 'pluck' | 'pad' | 'bass' | 'arp' | 'drums';
export interface ChCfg { pan: number; rev: number; dly: number }

/** Console de mixage : une tranche par instrument, réverbe et écho en envoi, compresseur en sortie. */
export class Mix {
  readonly out: GainNode;
  private duckG: GainNode;
  private ch = {} as Record<ChName, AudioNode>;
  private noise: AudioBuffer;
  constructor(readonly ac: BaseAudioContext, public STEP: number, cfg: Partial<Record<ChName, ChCfg>>) {
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.18;
    this.out = ac.createGain(); comp.connect(this.out);
    const master = ac.createGain(); master.gain.value = 0.9;
    const air = ac.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 3500; air.gain.value = 5; master.connect(air); air.connect(comp);
    this.duckG = ac.createGain(); this.duckG.connect(master);
    // Réverbe : réponse impulsionnelle de bruit stéréo qui décroît
    const rev = ac.createConvolver(), L = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, L, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); }
    rev.buffer = ir;
    const revIn = ac.createGain(), revLp = ac.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = 5200;
    revIn.connect(revLp); revLp.connect(rev); const revOut = ac.createGain(); revOut.gain.value = 0.55; rev.connect(revOut); revOut.connect(this.duckG);
    // Écho (croche pointée), légèrement à droite, qui s'assombrit
    const dly = ac.createDelay(2), fb = ac.createGain(), dLp = ac.createBiquadFilter(), dIn = ac.createGain(), dPan = ac.createStereoPanner();
    dly.delayTime.value = STEP * 3; fb.gain.value = 0.38; dLp.type = 'lowpass'; dLp.frequency.value = 2600; dPan.pan.value = 0.35;
    dIn.connect(dly); dly.connect(dLp); dLp.connect(fb); fb.connect(dly); dLp.connect(dPan); dPan.connect(this.duckG);
    const def: Record<ChName, ChCfg> = {
      lead: { pan: 0, rev: 0.22, dly: 0.18 }, lead2: { pan: 0.3, rev: 0.22, dly: 0.12 }, bell: { pan: 0.2, rev: 0.45, dly: 0.25 },
      pluck: { pan: -0.2, rev: 0.25, dly: 0.15 }, pad: { pan: 0, rev: 0.5, dly: 0 }, bass: { pan: 0, rev: 0.04, dly: 0 },
      arp: { pan: -0.35, rev: 0.3, dly: 0.22 }, drums: { pan: 0, rev: 0.1, dly: 0 },
    };
    for (const k of Object.keys(def) as ChName[]) {
      const c = { ...def[k], ...cfg[k] }, g = ac.createGain(), p = ac.createStereoPanner();
      p.pan.value = c.pan; g.connect(p); p.connect(k === 'drums' ? master : this.duckG);
      if (c.rev) { const s = ac.createGain(); s.gain.value = c.rev; p.connect(s); s.connect(revIn); }
      if (c.dly) { const s = ac.createGain(); s.gain.value = c.dly; p.connect(s); s.connect(dIn); }
      this.ch[k] = g;
    }
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** La musique « respire » sous la grosse caisse. */
  duck(t: number, depth = 0.45) {
    const g = this.duckG.gain; g.setValueAtTime(1, t); g.linearRampToValueAtTime(1 - depth, t + 0.01); g.setTargetAtTime(1, t + 0.03, 0.07);
  }

  private env(t: number, len: number, vol: number, atk: number, rel: number, sus = 1) {
    const g = this.ac.createGain(), p = g.gain;
    p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(vol, t + atk);
    if (sus < 1) p.exponentialRampToValueAtTime(Math.max(0.0001, vol * sus), t + atk + 0.12);
    p.setValueAtTime(Math.max(0.0001, vol * sus), t + Math.max(atk + 0.01, len));
    p.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.01, len) + rel);
    return g;
  }
  private osc(type: OscillatorType, f: number, t: number, end: number, det = 0) {
    const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.start(t); o.stop(end); return o;
  }

  /** Lead : deux oscillateurs désaccordés, vibrato qui arrive, filtre. */
  lead(t: number, f: number, len: number, vol: number, o: { wave?: OscillatorType; det?: number; cut?: number; vib?: number; ch?: ChName; glide?: number } = {}) {
    const end = t + len + 0.2, g = this.env(t, len, vol, 0.012, 0.09, 0.75), lp = this.ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = o.cut ?? 3200; lp.Q.value = 2;
    const lfo = this.osc('sine', 5.5, t, end), lg = this.ac.createGain();
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(len > 0.25 ? (o.vib ?? 14) : 0, t + Math.min(len, 0.35)); lfo.connect(lg);
    for (const dt of [-(o.det ?? 8), o.det ?? 8]) {
      const x = this.osc(o.wave ?? 'square', f, t, end, dt); lg.connect(x.detune);
      if (o.glide) { x.frequency.setValueAtTime(f * Math.pow(2, -o.glide / 12), t); x.frequency.exponentialRampToValueAtTime(f, t + 0.05); }
      x.connect(lp);
    }
    lp.connect(g); g.connect(this.ch[o.ch ?? 'lead']);
  }

  /** Pluck : attaque brillante qui se referme vite (pizzicato, harpe, guitare). */
  pluck(t: number, f: number, len: number, vol: number, o: { cut?: number; ch?: ChName; wave?: OscillatorType; dec?: number } = {}) {
    const dec = o.dec ?? Math.min(len, 0.35), end = t + dec + 0.15, g = this.ac.createGain(), lp = this.ac.createBiquadFilter(), cut = o.cut ?? 1800;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dec + 0.1);
    lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(cut * 4, t); lp.frequency.exponentialRampToValueAtTime(cut, t + 0.09);
    this.osc(o.wave ?? 'sawtooth', f, t, end).connect(lp); this.osc('triangle', f, t, end, 4).connect(lp);
    lp.connect(g); g.connect(this.ch[o.ch ?? 'pluck']);
  }

  /** Cloche / boîte à musique (synthèse FM). */
  bell(t: number, f: number, vol: number, o: { dec?: number; ratio?: number; ch?: ChName } = {}) {
    const dec = o.dec ?? 1.1, end = t + dec + 0.1, c = this.osc('sine', f, t, end), m = this.osc('sine', f * (o.ratio ?? 3.5), t, end), mg = this.ac.createGain();
    mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + dec * 0.6); m.connect(mg); mg.connect(c.frequency);
    const g = this.ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    c.connect(g); const h = this.osc('sine', f * 2, t, end), hg = this.ac.createGain(); hg.gain.setValueAtTime(vol * 0.25, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + dec * 0.4); h.connect(hg);
    hg.connect(this.ch[o.ch ?? 'bell']); g.connect(this.ch[o.ch ?? 'bell']);
  }

  /** Pad : nappe chaude de scies désaccordées, attaque lente. */
  pad(t: number, fs: number[], len: number, vol: number, cut = 1100) {
    const end = t + len + 0.7, g = this.env(t, len, vol, Math.min(0.35, len * 0.4), 0.5), lp = this.ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(cut * 0.6, t); lp.frequency.linearRampToValueAtTime(cut, t + len * 0.5);
    for (const f of fs) for (const dt of [-9, 9]) this.osc('sawtooth', f, t, end, dt).connect(lp);
    lp.connect(g); g.connect(this.ch.pad);
  }

  /** Basse : scie filtrée + sous-grave sinus. kind : 'pizz' (pincée courte), 'saw' (soutenue), 'drive' (rock). */
  bass(t: number, f: number, len: number, vol: number, kind: 'pizz' | 'saw' | 'drive' = 'saw') {
    const short = kind === 'pizz', l = short ? Math.min(len, 0.16) : len * 0.9, end = t + l + 0.2;
    const g = this.env(t, l, vol, 0.006, short ? 0.08 : 0.06, short ? 0.5 : 0.85), lp = this.ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = kind === 'drive' ? 6 : 4;
    const c0 = kind === 'drive' ? 2600 : short ? 1400 : 900;
    lp.frequency.setValueAtTime(c0, t); lp.frequency.exponentialRampToValueAtTime(c0 * 0.25, t + 0.15);
    this.osc(kind === 'drive' ? 'square' : 'sawtooth', f, t, end).connect(lp);
    const sub = this.osc('sine', f, t, end), sg = this.ac.createGain(); sg.gain.value = 0.5; sub.connect(sg); sg.connect(g);
    lp.connect(g); g.connect(this.ch.bass);
  }

  /* ── Batterie ── */
  private nz(t: number, vol: number, len: number, type: BiquadFilterType, fq: number, q = 1, atk = 0.001) {
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = fq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(this.ch.drums); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
    return f;
  }
  kick(t: number, vol = 0.9, duck = 0.45) {
    const o = this.osc('sine', 160, t, t + 0.3), g = this.ac.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(g); g.connect(this.ch.drums);
    this.nz(t, vol * 0.25, 0.012, 'highpass', 3000);
    if (duck) this.duck(t, duck);
  }
  snare(t: number, vol = 0.35) {
    this.nz(t, vol, 0.18, 'bandpass', 2200, 0.8);
    const o = this.osc('triangle', 200, t, t + 0.12), g = this.ac.createGain();
    o.frequency.setValueAtTime(280, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.06);
    g.gain.setValueAtTime(vol * 0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g); g.connect(this.ch.drums);
  }
  clap(t: number, vol = 0.3) { for (const d of [0, 0.011, 0.023]) this.nz(t + d, vol, d === 0.023 ? 0.16 : 0.03, 'bandpass', 1300, 1.4); }
  hat(t: number, vol = 0.12, open = false) { this.nz(t, vol, open ? 0.28 : 0.04, 'highpass', 7500); }
  shaker(t: number, vol = 0.08) { this.nz(t, vol, 0.07, 'bandpass', 6500, 1.5, 0.02); }
  rim(t: number, vol = 0.2) { this.nz(t, vol, 0.025, 'bandpass', 1700, 4); const o = this.osc('square', 820, t, t + 0.03), g = this.ac.createGain(); g.gain.setValueAtTime(vol * 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025); o.connect(g); g.connect(this.ch.drums); }
  tom(t: number, f: number, vol = 0.5) {
    const o = this.osc('sine', f, t, t + 0.35), g = this.ac.createGain();
    o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(this.ch.drums);
  }
  crash(t: number, vol = 0.18) { this.nz(t, vol, 1.6, 'highpass', 4200, 0.7); this.nz(t, vol * 0.6, 0.9, 'bandpass', 9000, 0.6); }
  /** Montée de bruit filtré (annonce une nouvelle partie). */
  riser(t: number, len: number, vol = 0.12) {
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.05);
    s.connect(f); f.connect(g); g.connect(this.ch.drums); s.start(t); s.stop(t + len + 0.1);
  }
}
