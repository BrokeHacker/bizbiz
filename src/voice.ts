import { sfx } from './audio';

/**
 * Voix de dessin animé synthétisées : une onde qui « chante » à travers deux filtres de formants (voyelles),
 * avec consonnes de bruit, grognement (modulation d'amplitude) et glissés de voyelles.
 * Plusieurs STYLES ; ACTIVE dit lesquels le jeu utilise (un tiré au hasard par dormeur, stable).
 * Chaque dormeur a sa hauteur de voix, tirée de son nom.
 */
type V = [number, number];
const A: V = [800, 1200], E: V = [500, 1800], I: V = [300, 2500], O: V = [500, 900], U: V = [350, 750], AE: V = [650, 1700], M: V = [280, 900];
const VOWELS: V[] = [A, E, I, O, U, AE];
const pickV = () => VOWELS[Math.floor(Math.random() * VOWELS.length)];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function hash(s: string) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
/** Hauteur de base d'une voix (Hz) : graves 120-170, aiguës 220-330. */
function basePitch(seed: string) { const h = hash(seed); return h % 2 ? 120 + (h >> 3) % 50 : 220 + (h >> 3) % 110; }

let noiseBuf: AudioBuffer | null = null;
function noise(ac: BaseAudioContext) {
  if (!noiseBuf || noiseBuf.sampleRate !== ac.sampleRate) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

interface Syl {
  t: number; f0: number; f1: number; dur: number; vol: number; v: V;
  v2?: V;                 // voyelle d'arrivée (glissé « wou-hou », « wah »)
  wave?: OscillatorType;
  cons?: 'k' | 'h' | 'p' | false; // consonne : claquée, soufflée, explosive grave
  growl?: number;         // fréquence de grognement (Hz)
  buzz?: boolean;         // son de kazoo (saturé)
  vib?: number;           // profondeur de vibrato (fraction de f0)
  q?: number;             // netteté des formants
}

function syl(ac: BaseAudioContext, out: AudioNode, s: Syl) {
  const { t, dur, vol } = s;
  const o = ac.createOscillator(); o.type = s.wave ?? 'sawtooth';
  o.frequency.setValueAtTime(s.f0, t); o.frequency.exponentialRampToValueAtTime(s.f1, t + dur);
  const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 9; vg.gain.value = s.f0 * (s.vib ?? 0.03); vib.connect(vg); vg.connect(o.frequency);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.3)); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  let src: AudioNode = o;
  if (s.buzz) {
    const ws = ac.createWaveShaper(), c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * 6); }
    ws.curve = c; o.connect(ws); src = ws;
  }
  const mix = ac.createGain(); mix.gain.value = 1;
  const q = s.q ?? 1;
  ([[0, 6 * q, 1], [1, 9 * q, 0.55]] as const).forEach(([k, qq, a]) => {
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = qq;
    bp.frequency.setValueAtTime(s.v[k], t); if (s.v2) bp.frequency.exponentialRampToValueAtTime(s.v2[k], t + dur * 0.85);
    const ga = ac.createGain(); ga.gain.value = a * 3; src.connect(bp); bp.connect(ga); ga.connect(mix);
  });
  let last: AudioNode = mix;
  if (s.growl) {
    const am = ac.createGain(); am.gain.value = 0.55;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = s.growl; lg.gain.value = 0.45; lfo.connect(lg); lg.connect(am.gain);
    mix.connect(am); last = am; lfo.start(t); lfo.stop(t + dur + 0.02);
  }
  last.connect(g); g.connect(out);
  o.start(t); vib.start(t); o.stop(t + dur + 0.02); vib.stop(t + dur + 0.02);
  if (s.cons) {
    const n = ac.createBufferSource(); n.buffer = noise(ac);
    const f = ac.createBiquadFilter(), ng = ac.createGain(), cl = s.cons === 'h' ? 0.07 : s.cons === 'p' ? 0.03 : 0.035;
    if (s.cons === 'h') { f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = 0.8; }
    else if (s.cons === 'p') { f.type = 'lowpass'; f.frequency.value = 700; }
    else { f.type = 'highpass'; f.frequency.value = rnd(2500, 5000); }
    const cv = vol * (s.cons === 'p' ? 1.2 : s.cons === 'h' ? 0.5 : 0.35);
    ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(cv, t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0008, t + cl);
    n.connect(f); f.connect(ng); ng.connect(out); n.start(t); n.stop(t + cl + 0.02);
  }
}

/** Un style = ce que dit le perso pendant la visée (shout) et au lâcher (yell), à partir de sa hauteur b. */
interface Style { name: string; shout: (b: number, t: number) => Syl[]; yell: (b: number, t: number) => Syl[]; gain?: number }

export const STYLES: Record<string, Style> = {
  charabia: {
    name: 'Charabia',
    shout: (b, t) => { const n = 3 + Math.floor(Math.random() * 2); return Array.from({ length: n }, (_, i) => { const f = b * (1 + i * 0.12) * rnd(0.95, 1.1), d = rnd(0.075, 0.105); return { t: t + i * 0.095, f0: f, f1: f * (i === n - 1 ? 1.35 : 1.08), dur: i === n - 1 ? d * 1.8 : d, vol: 0.22, v: pickV(), cons: i > 0 && Math.random() < 0.7 ? 'k' : false }; }); },
    yell: (b, t) => [{ t, f0: b * 1.15, f1: b * 1.6, dur: 0.06, vol: 0.2, v: E, cons: 'k' }, { t: t + 0.06, f0: b * 1.7, f1: b * 0.95, dur: 0.24, vol: 0.3, v: A }],
  },
  ecureuil: {
    name: 'Écureuil (accéléré, très aigu)',
    shout: (b, t) => Array.from({ length: 6 }, (_, i) => { const f = b * 2 * rnd(0.95, 1.2) * (1 + i * 0.06); return { t: t + i * 0.055, f0: f, f1: f * 1.1, dur: 0.05, vol: 0.18, v: pickV(), wave: 'triangle', cons: i % 2 ? 'k' : false, q: 1.3 }; }),
    yell: (b, t) => [{ t, f0: b * 2.6, f1: b * 3.4, dur: 0.16, vol: 0.28, v: I, v2: E, wave: 'triangle', cons: 'k' }],
  },
  grogne: {
    name: 'Grognon (« mmh mmh… HAN ! »)',
    shout: (b, t) => [0, 1].map(i => ({ t: t + i * 0.18, f0: b * 0.62, f1: b * 0.55, dur: 0.15, vol: 0.3, v: M, wave: 'square' as OscillatorType, q: 1.5 })),
    yell: (b, t) => [{ t, f0: b * 0.8, f1: b * 0.6, dur: 0.3, vol: 0.34, v: A, cons: 'h', growl: 34 }],
  },
  rire: {
    name: 'Rire malin (« hé hé hé… HOP ! »)',
    shout: (b, t) => [0, 1, 2].map(i => ({ t: t + i * 0.12, f0: b * (1.45 - i * 0.12), f1: b * (1.3 - i * 0.12), dur: 0.08, vol: 0.24, v: E, cons: 'h' as const })),
    yell: (b, t) => [{ t, f0: b * 1.3, f1: b * 1.9, dur: 0.12, vol: 0.32, v: O, cons: 'h', q: 1.2 }, { t: t + 0.1, f0: b * 1.9, f1: b * 1.9, dur: 0.03, vol: 0.2, v: U, cons: 'p' }],
  },
  grrr: {
    name: 'Rage (« grrrr… YAAAH ! »)',
    shout: (b, t) => [{ t, f0: b * 0.7, f1: b * 0.85, dur: 0.42, vol: 0.3, v: E, growl: 30 }],
    yell: (b, t) => [{ t, f0: b * 1.2, f1: b * 1.9, dur: 0.12, vol: 0.32, v: I, v2: A }, { t: t + 0.12, f0: b * 1.9, f1: b * 1.1, dur: 0.26, vol: 0.34, v: A, growl: 22 }],
  },
  wouhou: {
    name: 'Fête (« wou-HOU… PAF ! »)',
    shout: (b, t) => [{ t, f0: b, f1: b * 1.05, dur: 0.14, vol: 0.26, v: U, v2: O }, { t: t + 0.15, f0: b * 1.3, f1: b * 1.9, dur: 0.22, vol: 0.28, v: U, v2: O, vib: 0.05 }],
    yell: (b, t) => [{ t, f0: b * 1.4, f1: b * 1.0, dur: 0.14, vol: 0.32, v: A, cons: 'p' }],
  },
  wahwah: {
    name: 'Trompette bouchée (« wah wah… WAAAH ! »)',
    shout: (b, t) => [0, 1, 2].map(i => ({ t: t + i * 0.13, f0: b * (1.2 - i * 0.05), f1: b * (1.2 - i * 0.05), dur: 0.11, vol: 0.24, v: U, v2: A, wave: 'square' as OscillatorType, q: 1.6 })),
    yell: (b, t) => [{ t, f0: b * 1.3, f1: b * 0.7, dur: 0.42, vol: 0.32, v: U, v2: A, wave: 'square', q: 1.6, vib: 0.06 }],
  },
  kazoo: {
    name: 'Kazoo (« dou-dou-di… DAAH ! »)',
    shout: (b, t) => [0, 1, 2].map(i => ({ t: t + i * 0.1, f0: b * [1, 1, 1.5][i], f1: b * [1, 1, 1.6][i], dur: 0.085, vol: 0.16, v: [U, U, I][i], buzz: true, cons: 'p' as const })),
    yell: (b, t) => [{ t, f0: b * 1.6, f1: b * 1.2, dur: 0.3, vol: 0.2, v: A, buzz: true, cons: 'p', vib: 0.05 }],
  },
  kungfu: {
    name: 'Kung-fu (« hou-ha… HIYAAA ! »)',
    shout: (b, t) => [{ t, f0: b * 1.2, f1: b * 1.25, dur: 0.1, vol: 0.26, v: U, cons: 'h' }, { t: t + 0.13, f0: b * 1.3, f1: b * 1.4, dur: 0.12, vol: 0.28, v: A, cons: 'h' }],
    yell: (b, t) => [{ t, f0: b * 1.8, f1: b * 2.2, dur: 0.07, vol: 0.26, v: I, cons: 'h' }, { t: t + 0.07, f0: b * 2.3, f1: b * 1.5, dur: 0.34, vol: 0.34, v: A, v2: AE, vib: 0.05 }],
  },
  pirate: {
    name: 'Pirate (« ho ho… ARRR ! »)',
    shout: (b, t) => [0, 1].map(i => ({ t: t + i * 0.16, f0: b * 0.85, f1: b * 0.8, dur: 0.12, vol: 0.28, v: O, cons: 'h' as const })),
    yell: (b, t) => [{ t, f0: b * 0.95, f1: b * 0.75, dur: 0.4, vol: 0.34, v: A, v2: O, growl: 26 }],
  },
};

/** Styles utilisés en jeu (on en tire un par dormeur, toujours le même pour un nom donné). */
export const ACTIVE = ['charabia'];
const styleOf = (seed: string) => STYLES[ACTIVE[(hash(seed) >> 5) % ACTIVE.length]] ?? STYLES.charabia;

function say(kind: 'shout' | 'yell', seed: string, ac: BaseAudioContext | null, t: number, st = styleOf(seed), b = basePitch(seed)) {
  if (!ac) return;
  const out = ac.createGain(); out.gain.value = (kind === 'yell' ? 0.65 : 0.55) * (st.gain ?? 1); out.connect(ac.destination);
  for (const s of st[kind](b, t)) syl(ac, out, s);
}
/** Cri pendant la visée. */
export function shout(seed = '', ac: BaseAudioContext | null = sfx.ctx, t = ac ? ac.currentTime + 0.01 : 0) { say('shout', seed, ac, t); }
/** Cri au lâcher. */
export function yell(seed = '', ac: BaseAudioContext | null = sfx.ctx, t = ac ? ac.currentTime + 0.01 : 0) { say('yell', seed, ac, t); }

/* ---------- Répliques enregistrées (fichiers src/assets/voices/<voix>-<id>.mp3) ---------- */
const FILES = import.meta.glob('./assets/voices/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const URLS: Record<string, string> = {};
for (const [k, u] of Object.entries(FILES)) URLS[k.split('/').pop()!.replace('.mp3', '')] = u;
const VOICES = ['homme', 'femme'];
const bufs: Record<string, Promise<AudioBuffer | null>> = {};
function load(key: string) {
  const ac = sfx.ctx; if (!ac || !URLS[key]) return null;
  return (bufs[key] ??= fetch(URLS[key]).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).catch(() => null));
}
/** Voix d'un dormeur : homme ou femme selon son nom, et une légère variation de hauteur pour qu'ils ne sonnent pas pareil. */
const voiceOf = (seed: string) => VOICES[hash(seed) % VOICES.length];
const rateOf = (seed: string) => 0.92 + ((hash(seed) >> 7) % 17) / 100;
/** Joue la réplique enregistrée si elle existe, sinon la voix synthétique (cri pendant la visée, « HAH » au lâcher). */
const busy: Record<string, number> = {};
function line(arg = '') {
  const [seed, id] = arg.split('|'), ac = sfx.ctx; if (!ac) return;
  const release = ['hiya', 'vlan', 'paf', 'hop'].includes(id);
  // Le perso parle encore (réplique de visée longue) : on ne lui coupe pas la parole avec le cri du lâcher.
  if (release && ac.currentTime < (busy[seed] ?? 0) - 0.15) return;
  const p = load(`${voiceOf(seed)}-${id}`);
  if (!p) { (release ? yell : shout)(seed); return; }
  p.then(b => {
    if (!b) return;
    const s = ac.createBufferSource(), g = ac.createGain(), r = rateOf(seed); s.buffer = b; s.playbackRate.value = r; g.gain.value = 0.9;
    s.connect(g); g.connect(ac.destination); s.start(); busy[seed] = ac.currentTime + b.duration / r;
  });
}
export const hasVoiceFiles = () => Object.keys(URLS).length > 0;
/** Décode toutes les répliques à l'avance (appelé au début d'une partie). */
export function preloadVoices() { for (const k of Object.keys(URLS)) load(k); }
sfx.extra.line = line;

sfx.extra.shout = s => shout(s);
sfx.extra.yell = s => yell(s);

/** Extrait hors ligne d'un style : voix grave puis voix aiguë, chacune visée puis lâcher. */
export async function renderStyle(id: string) {
  const sr = 44100, ac = new OfflineAudioContext(1, sr * 3.4, sr), st = STYLES[id];
  [150, 270].forEach((b, i) => { say('shout', '', ac, i * 1.7 + 0.05, st, b); say('yell', '', ac, i * 1.7 + 0.85, st, b); });
  const r = await ac.startRendering(), d = r.getChannelData(0);
  return Array.from(d, x => Math.round(Math.max(-1, Math.min(1, x || 0)) * 32767));
}
(window as any).__renderStyle = renderStyle;
(window as any).__styles = () => Object.entries(STYLES).map(([k, s]) => [k, s.name]);
