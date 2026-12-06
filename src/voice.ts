import { sfx } from './audio';

/**
 * Voix de dessin animé synthétisées (charabia façon « Animal Crossing ») :
 * une scie qui chante à travers deux filtres de formants (voyelles), avec une petite consonne de bruit.
 * Chaque dormeur a sa hauteur de voix, tirée de son nom.
 */
const VOWELS: [number, number][] = [[800, 1200], [400, 2200], [300, 2600], [500, 900], [350, 800], [600, 1700]];

function hash(s: string) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
/** Hauteur de base d'une voix (Hz) : graves 120-170, aiguës 220-330. */
function basePitch(seed: string) { const h = hash(seed); return h % 2 ? 120 + (h >> 3) % 50 : 220 + (h >> 3) % 110; }

let noiseBuf: AudioBuffer | null = null;
function noise(ac: BaseAudioContext) {
  if (!noiseBuf || noiseBuf.sampleRate !== ac.sampleRate) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** Une syllabe : consonne (bruit court) + voyelle chantée avec un contour de hauteur. */
function syl(ac: BaseAudioContext, out: AudioNode, t: number, f0: number, f1: number, dur: number, vol: number, v: [number, number], cons = true) {
  const o = ac.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 9; vg.gain.value = f0 * 0.03; vib.connect(vg); vg.connect(o.frequency);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  const mix = ac.createGain(); mix.gain.value = 1;
  for (const [fq, q, a] of [[v[0], 6, 1], [v[1], 9, 0.55]] as const) {
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q;
    const ga = ac.createGain(); ga.gain.value = a * 3; o.connect(bp); bp.connect(ga); ga.connect(mix);
  }
  mix.connect(g); g.connect(out);
  o.start(t); vib.start(t); o.stop(t + dur + 0.02); vib.stop(t + dur + 0.02);
  if (cons) {
    const n = ac.createBufferSource(); n.buffer = noise(ac);
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500 + Math.random() * 2500;
    const ng = ac.createGain(); ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(vol * 0.35, t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.035);
    n.connect(hp); hp.connect(ng); ng.connect(out); n.start(t); n.stop(t + 0.05);
  }
}

const pickV = () => VOWELS[Math.floor(Math.random() * VOWELS.length)];

/** Cri pendant la visée : 3 à 4 syllabes rapides et excitées qui montent. */
export function shout(seed = '', ac: BaseAudioContext | null = sfx.ctx, t = ac ? ac.currentTime + 0.01 : 0) {
  if (!ac) return;
  const b = basePitch(seed), n = 3 + Math.floor(Math.random() * 2);
  const out = ac.createGain(); out.gain.value = 0.55; out.connect(ac.destination);
  for (let i = 0; i < n; i++) {
    const up = 1 + i * 0.12, d = 0.075 + Math.random() * 0.03, f = b * up * (0.95 + Math.random() * 0.15);
    syl(ac, out, t + i * 0.095, f, f * (i === n - 1 ? 1.35 : 1.08), i === n - 1 ? d * 1.8 : d, 0.22, pickV(), i > 0 && Math.random() < 0.7);
  }
}

/** Cri au lâcher : un « HAH ! » court et puissant qui retombe. */
export function yell(seed = '', ac: BaseAudioContext | null = sfx.ctx, t = ac ? ac.currentTime + 0.01 : 0) {
  if (!ac) return;
  const b = basePitch(seed);
  const out = ac.createGain(); out.gain.value = 0.65; out.connect(ac.destination);
  syl(ac, out, t, b * 1.15, b * 1.6, 0.06, 0.2, [500, 1500], true);
  syl(ac, out, t + 0.06, b * 1.7, b * 0.95, 0.24, 0.3, [750, 1250], false);
}

sfx.extra.shout = s => shout(s);
sfx.extra.yell = s => yell(s);

/** Extrait hors ligne (tests) : enchaîne cri + lâcher pour quelques voix. */
export async function renderVoices(names: string[]) {
  const sr = 44100, ac = new OfflineAudioContext(1, sr * names.length * 1.6, sr);
  names.forEach((n, i) => { shout(n, ac, i * 1.6 + 0.05); yell(n, ac, i * 1.6 + 0.75); });
  const b = await ac.startRendering(), d = b.getChannelData(0);
  return Array.from(d, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767));
}
(window as any).__renderVoices = renderVoices;
