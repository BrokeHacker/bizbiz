import { sfx } from './audio';
import { musicOn } from './settings';
import { save } from './save';
import './songs';
import menuUrl from './assets/music/menu.mp3?url';
import brawlUrl from './assets/music/brawl.mp3?url';
import landingUrl from './assets/music/landing.mp3?url';
import { TRACKS, type Api, type Opt, type TrackId } from './musicTracks';

/**
 * Musiques des menus, 100 % synthétisées (partitions dans musicTracks.ts).
 * Séquenceur à double tampon (programme les notes ~150 ms à l'avance), fondu enchaîné entre pistes.
 */

/** Instruments : utilisable sur le contexte du jeu ou hors ligne (rendu d'extraits). */
class Synth implements Api {
  private noise: AudioBuffer;
  constructor(private ac: BaseAudioContext, private out: AudioNode, public STEP: number) {
    this.noise = ac.createBuffer(1, ac.sampleRate * 0.8, ac.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  voice(type: OscillatorType, f: number, t: number, len: number, vol: number, o: Opt = {}) {
    const ac = this.ac, osc = ac.createOscillator(), g = ac.createGain(), atk = o.atk ?? 0.005;
    osc.type = type;
    if (o.f0) { osc.frequency.setValueAtTime(o.f0, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.03); } else osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(len, atk + 0.02));
    let src: AudioNode = osc;
    if (o.cut) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.cut; osc.connect(fl); src = fl; }
    src.connect(g); g.connect(this.out); osc.start(t); osc.stop(t + Math.max(len, atk + 0.02) + 0.03);
  }

  private burst(t: number, vol: number, len: number, type: BiquadFilterType, fq: number, q = 1) {
    const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = fq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 0.1); s.stop(t + len + 0.01);
  }

  kick(t: number, vol = 0.22) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.16);
  }
  hat(t: number, vol: number, len = 0.035) { this.burst(t, vol, len, 'highpass', 6000); }
  snare(t: number, vol = 0.08) { this.burst(t, vol, 0.16, 'bandpass', 1800, 0.7); this.voice('triangle', 190, t, 0.08, vol * 1.2, { f0: 260 }); }
  clap(t: number, vol = 0.06) { for (const d of [0, 0.012, 0.024]) this.burst(t + d, vol, 0.09, 'bandpass', 1400, 1.2); }
  tom(t: number, f: number, vol = 0.18) { this.voice('sine', f, t, 0.22, vol, { f0: f * 1.6 }); }
  crash(t: number, vol = 0.06) { this.burst(t, vol, 0.75, 'highpass', 4500); }
  block(t: number, f: number, vol = 0.06) { this.voice('sine', f, t, 0.05, vol, { f0: f * 1.4, atk: 0.002 }); }
}

class Player {
  readonly out: GainNode;
  private timer: number;
  private syn: Synth;
  private next: number;
  private step = 0;
  constructor(public readonly id: TrackId, ac: AudioContext, vol: number) {
    const tr = TRACKS[id];
    this.out = ac.createGain();
    this.out.gain.setValueAtTime(0.0001, ac.currentTime);
    this.out.gain.setTargetAtTime(vol, ac.currentTime, 0.12);
    this.out.connect(ac.destination);
    this.syn = new Synth(ac, this.out, 60 / tr.bpm / 4);
    this.next = ac.currentTime + 0.08;
    this.timer = window.setInterval(() => {
      while (this.next < ac.currentTime + 0.15) { sched(tr, this.syn, this.step, this.next); this.next += this.syn.STEP; this.step++; }
    }, 25);
  }
  end(ac: AudioContext) {
    clearInterval(this.timer);
    const o = this.out; o.gain.cancelScheduledValues(ac.currentTime); o.gain.setTargetAtTime(0, ac.currentTime, 0.18);
    setTimeout(() => o.disconnect(), 1400);
  }
}

/** Pistes enregistrées (fichiers audio) : remplacent la version synthétisée quand elles existent. */
const FILES: Partial<Record<TrackId, string>> = { main: menuUrl, brawl: brawlUrl, landing: landingUrl };
const FILE_GAIN = 0.75, XF = 1.2;
const raw: Partial<Record<TrackId, Promise<ArrayBuffer>>> = {};
const decoded = new Map<TrackId, Promise<AudioBuffer>>();
// Le téléchargement commence tout de suite ; le décodage attend le contexte audio.
const get = (id: TrackId) => (raw[id] ??= fetch(FILES[id]!).then(r => r.arrayBuffer()));
get('main'); get('landing'); // les autres pistes se chargent à la demande
// Décodage dès le chargement via un contexte hors ligne (aucun geste requis) : au premier toucher, la musique part sans attente.
let decCtx: BaseAudioContext | null = null;
function decode(ac: BaseAudioContext, b: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((ok, ko) => { const r = ac.decodeAudioData(b, ok, ko); if (r && typeof (r as any).then === 'function') (r as Promise<AudioBuffer>).then(ok, ko); });
}
function bufferOf(id: TrackId, ac: BaseAudioContext) {
  if (!decoded.has(id)) {
    decoded.set(id, get(id).then(async b => {
      try {
        const OAC = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
        decCtx ??= new OAC(2, 1, 44100);
        return await decode(decCtx!, b.slice(0));
      } catch { return decode(ac, b.slice(0)); }
    }));
  }
  return decoded.get(id)!;
}
bufferOf('landing', null as any); bufferOf('main', null as any);

/** Lecture d'un fichier en boucle, avec un fondu enchaîné à la jointure. */
class FilePlayer {
  readonly out: GainNode;
  private timer = 0;
  private dead = false;
  constructor(public readonly id: TrackId, ac: AudioContext, vol: number, fadeIn = 0.12) {
    this.out = ac.createGain();
    this.out.gain.setValueAtTime(0.0001, ac.currentTime);
    this.out.gain.setTargetAtTime(vol, ac.currentTime, fadeIn);
    this.out.connect(ac.destination);
    bufferOf(id, ac).then(buf => {
      if (this.dead) return;
      let next = ac.currentTime + 0.05, first = true;
      const one = () => {
        const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf;
        g.gain.setValueAtTime(first ? FILE_GAIN : 0.0001, next);
        if (!first) g.gain.linearRampToValueAtTime(FILE_GAIN, next + XF);
        const endAt = next + buf.duration;
        g.gain.setValueAtTime(FILE_GAIN, endAt - XF); g.gain.linearRampToValueAtTime(0.0001, endAt);
        s.connect(g); g.connect(this.out); s.start(next); s.stop(endAt + 0.05);
        first = false; next = endAt - XF;
      };
      one();
      this.timer = window.setInterval(() => { if (ac.currentTime > next - 3) one(); }, 500);
    }).catch(() => { /* fichier indisponible : silence */ });
  }
  end(ac: AudioContext, tc = 0.18) {
    this.dead = true; clearInterval(this.timer);
    const o = this.out; o.gain.cancelScheduledValues(ac.currentTime); o.gain.setTargetAtTime(0, ac.currentTime, tc);
    setTimeout(() => o.disconnect(), tc * 8000 + 400);
  }
}

function sched(tr: typeof TRACKS[TrackId], syn: Synth, i: number, t: number) {
  const s = i % (tr.song.length * 16);
  tr.play(syn, tr.song[Math.floor(s / 16)], s % 16, t);
}

class Music {
  private want: TrackId | null = null;
  private cur: Player | FilePlayer | null = null;

  constructor() {
    sfx.onUnlock = () => { if (this.want) this.begin(); };
    sfx.onMute = m => { if (this.cur && sfx.ctx) this.cur.out.gain.setTargetAtTime(m ? 0 : 1, sfx.ctx.currentTime, 0.05); };
    (window as any).__renderMusic = renderTrack;
  }

  /** Lance une piste (fondu enchaîné si une autre joue ; rien ne change si c'est déjà elle). */
  play(id: TrackId = 'main') { this.want = id; if (sfx.ctx) this.begin(); }

  /** Coupe la musique en fondu. */
  stop() { this.want = null; this.drop(); }

  private drop(tc = 0.18) { if (this.cur && sfx.ctx) (this.cur as any).end(sfx.ctx, tc); this.cur = null; }

  private begin() {
    const ac = sfx.ctx; if (!ac || !this.want || this.cur?.id === this.want) return;
    // Accueil → menu : vrai fondu enchaîné (l'accueil s'éteint pendant que le menu monte).
    const slow = this.cur?.id === 'landing';
    this.drop(slow ? 0.45 : 0.18);
    this.cur = FILES[this.want] ? new FilePlayer(this.want, ac, musicOn() ? 1 : 0.0001, slow ? 0.45 : 0.12) : new Player(this.want, ac, musicOn() ? 1 : 0.0001);
  }
}

/** Rendu hors ligne d'une piste (pour écouter les extraits sans lancer le jeu). */
export async function renderTrack(id: TrackId, loops = 1) {
  const tr = TRACKS[id], STEP = 60 / tr.bpm / 4, steps = tr.song.length * 16 * loops, sr = 44100;
  const ac = new OfflineAudioContext(1, Math.ceil((steps * STEP + 1.5) * sr), sr);
  const syn = new Synth(ac, ac.destination, STEP);
  for (let i = 0; i < steps; i++) sched(tr, syn, i, 0.05 + i * STEP);
  return ac.startRendering();
}

export const music = new Music();
