import { save, persist } from './save';
import { fxOn, musicOn } from './settings';

/**
 * Sons 100 % synthétisés (WebAudio) : bourdonnement continu + bruitages.
 * Pas de fichiers audio à charger. Démarre au premier contact (règle des navigateurs).
 */
class Sfx {
  private ac: AudioContext | null = null;
  private buzzO: OscillatorNode | null = null;
  private buzzG: GainNode | null = null;

  get muted() { return save.muted; }
  /** Contexte audio (null tant que le joueur n'a pas touché l'écran). */
  get ctx() { return this.ac; }
  onUnlock: (() => void) | null = null;
  onMute: ((muted: boolean) => void) | null = null;

  toggleMute() {
    save.muted = !save.muted;
    persist();
    if (save.muted) this.buzz(0);
    this.onMute?.(!musicOn());
  }

  /** Réglages son modifiés : on applique tout de suite (musique et bourdonnement). */
  refresh() { if (!fxOn()) this.buzz(0); this.onMute?.(!musicOn()); }

  unlock() {
    if (!this.ac) {
      try {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        const ac: AudioContext = new AC();
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 560;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 950; f.Q.value = 1.3;
        const g = ac.createGain(); g.gain.value = 0;
        const lfo = ac.createOscillator(); lfo.frequency.value = 29;
        const lg = ac.createGain(); lg.gain.value = 22;
        lfo.connect(lg); lg.connect(o.frequency);
        o.connect(f); f.connect(g); g.connect(ac.destination);
        o.start(); lfo.start();
        this.ac = ac; this.buzzO = o; this.buzzG = g;
      } catch { this.ac = null; }
    }
    if (this.ac && this.ac.state === 'suspended') this.ac.resume();
    this.iosUnmute();
    this.onUnlock?.();
  }

  /**
   * Sur iPhone, le son WebAudio est coupé quand le bouton silencieux est activé.
   * On déclare une session « lecture » et on joue un fichier muet en boucle,
   * ce qui fait passer le jeu sur le canal média comme une vidéo.
   */
  private silent: HTMLAudioElement | null = null;
  private iosUnmute() {
    try { const as = (navigator as any).audioSession; if (as) as.type = 'playback'; } catch { /* navigateur ancien */ }
    if (this.silent) { this.silent.play().catch(() => {}); return; }
    try {
      const n = 4410, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
      const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 44100, true);
      v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
      const a = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
      a.loop = true; a.setAttribute('playsinline', ''); a.volume = 0.01;
      a.play().catch(() => {}); this.silent = a;
    } catch { /* pas grave */ }
  }

  buzz(vol: number, freq?: number) {
    if (!this.ac || !this.buzzG || !this.buzzO) return;
    const t = this.ac.currentTime;
    this.buzzG.gain.setTargetAtTime(fxOn() ? vol : 0, t, 0.05);
    if (freq) this.buzzO.frequency.setTargetAtTime(freq, t, 0.06);
  }

  private tone(type: OscillatorType, f1: number, f2: number, dur: number, vol: number, delay = 0) {
    const ac = this.ac!; const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.connect(g); g.connect(ac.destination);
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.03);
    o.start(t); o.stop(t + dur + 0.05);
  }

  private noise(len: number, vol: number, pow = 4) {
    const ac = this.ac!;
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, pow);
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(ac.destination); s.start();
  }

  /** Sons composés ailleurs (ex. coffres), appelés par leur nom. */
  /** Sons ajoutés par d'autres modules ; « nom:arg » passe arg (ex. la voix d'un dormeur). */
  extra: Record<string, (arg?: string) => void> = {};
  play(name: string) {
    if (!this.ac || !fxOn()) return;
    const ci = name.indexOf(':'), key = ci < 0 ? name : name.slice(0, ci);
    if (this.extra[key]) { this.extra[key](ci < 0 ? undefined : name.slice(ci + 1)); return; }
    try {
      switch (name) {
        case 'slap': this.noise(0.2, 0.55); break;
        case 'bite': this.tone('sine', 900, 280, 0.15, 0.16); break;
        case 'rage': this.tone('square', 240, 70, 0.75, 0.1); this.tone('sawtooth', 180, 60, 0.8, 0.06); break;
        case 'hit': this.tone('triangle', 520, 50, 0.45, 0.22); break;
        case 'wake': this.tone('sine', 300, 520, 0.14, 0.1); break;
        case 'miss': this.tone('sine', 260, 200, 0.1, 0.05); break;
        case 'spot': this.tone('square', 880, 880, 0.08, 0.07); this.tone('square', 660, 660, 0.1, 0.07, 0.11); break;
        case 'win': this.tone('sine', 520, 780, 0.18, 0.12); this.tone('sine', 780, 1040, 0.25, 0.12, 0.18); break;
        case 'cry': this.tone('sawtooth', 700, 520, 0.6, 0.09); break;
        case 'throw': this.tone('sine', 520, 170, 0.2, 0.08); break;
        case 'thud': this.tone('triangle', 150, 55, 0.14, 0.14); break;
        case 'spray': this.noise(0.6, 0.12, 1); break;
        case 'power': this.tone('sine', 440, 1320, 0.3, 0.1); this.tone('triangle', 660, 1760, 0.35, 0.08, 0.08); break;
        case 'coin': this.tone('square', 988, 988, 0.07, 0.06); this.tone('square', 1319, 1319, 0.2, 0.06, 0.07); break;
        case 'click': this.tone('square', 660, 880, 0.05, 0.05); break;
        case 'zap': this.tone('sawtooth', 300, 1400, 0.12, 0.07); this.noise(0.08, 0.06, 3); break;
        case 'shell': this.tone('triangle', 1200, 600, 0.12, 0.14); this.tone('square', 1800, 1800, 0.05, 0.05, 0.04); this.noise(0.12, 0.1, 3); break;
        case 'vanish': this.tone('sine', 700, 180, 0.3, 0.07); this.noise(0.25, 0.05, 1); break;
        case 'rumble': this.tone('triangle', 90, 60, 0.12, 0.16); this.noise(0.1, 0.08, 2); break;
        case 'land': this.tone('triangle', 160, 50, 0.2, 0.2); this.noise(0.15, 0.12, 3); break;
        case 'tick': this.tone('square', 1500, 1500, 0.025, 0.035); break;
        case 'pop': this.noise(0.35, 0.3, 3); this.tone('sine', 220, 880, 0.25, 0.14); [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.35, 0.07, 0.06 + i * 0.05)); break;
        case 'fanfare': [784, 988, 1175, 1568].forEach((f, i) => this.tone('square', f, f, i === 3 ? 0.5 : 0.12, 0.05, i * 0.11)); break;
      }
    } catch { /* ignore */ }
  }
}

export const sfx = new Sfx();
