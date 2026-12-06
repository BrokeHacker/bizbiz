import { sfx } from './audio';
import { fxOn } from './settings';
import { Mix, hz, midi } from './music2';
import orUrl from './assets/sfx/chest_or.mp3?url';
import magUrl from './assets/sfx/chest_magique.mp3?url';
import argUrl from './assets/sfx/chest_argent.mp3?url';
import boisUrl from './assets/sfx/chest_bois.mp3?url';

/**
 * Bruitages enregistrés par rareté (rang 0 bois … 3 or) : remplacent la charge et l'explosion synthétisées.
 * hit = instant de l'impact dans le fichier (s) : il est calé sur l'éclatement du coffre à l'écran.
 */
const FILE: Record<number, { url: string; hit: number }> = { 0: { url: boisUrl, hit: 0.2 }, 1: { url: argUrl, hit: 0.55 }, 2: { url: magUrl, hit: 1.3 }, 3: { url: orUrl, hit: 0.05 } };
const files = new Map<number, Promise<AudioBuffer | null>>();
function fileFor(rank: number) {
  const ac = sfx.ctx, url = FILE[rank]?.url; if (!ac || !url) return null;
  if (!files.has(rank)) files.set(rank, fetch(url).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).catch(() => null));
  return files.get(rank)!;
}
const ready = new Map<number, AudioBuffer>();
let started = -1;
/** Lance le fichier de la rareté s'il est prêt, depuis « from » secondes. */
function playFile(rank: number, from: number) {
  const buf = ready.get(rank), ac = sfx.ctx;
  if (!buf || !ac || !fxOn() || ovr) return false;
  const s = ac.createBufferSource(), g = ac.createGain(), t0 = ac.currentTime, off = Math.max(0, from); s.buffer = buf; g.gain.value = 0.9;
  // Le fichier garde un long grésillement après l'impact : on le coupe en fondu ~1,2 s après l'éclatement.
  const hit = FILE[rank].hit, end = Math.max(0.3, hit - off + 1.2);
  g.gain.setValueAtTime(0.9, t0 + end - 0.5); g.gain.linearRampToValueAtTime(0, t0 + end);
  s.connect(g); g.connect(ac.destination); s.start(t0, off); s.stop(t0 + end + 0.05); return true;
}

/**
 * Sons de l'ouverture des coffres : tout est en do majeur pentatonique, pour que chaque son « tombe juste »
 * avec les autres. Montée (coups, charge) → explosion (accord + cascade de cloches) → butin (échelle
 * de « ding » qui monte à chaque objet) → « ta-da » final. Plus le coffre est rare, plus c'est long et riche.
 */

let mix: Mix | null = null;
let lastTick = -1;
let ovr: { m: Mix; t: number } | null = null;
function M() {
  if (ovr) return { m: ovr.m, t: ovr.t };
  const ac = sfx.ctx; if (!ac || !fxOn()) return null;
  if (!mix || mix.ac !== ac) {
    mix = new Mix(ac, 60 / 120 / 4, {
      bell: { pan: 0.1, rev: 0.5, dly: 0.18 }, arp: { pan: -0.15, rev: 0.45, dly: 0.22 },
      lead: { pan: 0, rev: 0.3, dly: 0.12 }, lead2: { pan: 0.2, rev: 0.3, dly: 0.12 }, pluck: { pan: 0, rev: 0.35, dly: 0.15 },
      pad: { pan: 0, rev: 0.6, dly: 0 }, drums: { pan: 0, rev: 0.18, dly: 0 },
    });
    mix.out.gain.value = 0.6; mix.out.connect(ac.destination);
  }
  return { m: mix, t: ac.currentTime + 0.01 };
}
const n = (s: string) => hz(midi(s));
/** Pentatonique de do, du grave à l'aigu. */
const PENTA = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7', 'G7'].map(n);

/** Paillettes : petites cloches aiguës qui retombent en s'éteignant. */
function sparkle(m: Mix, t: number, count: number, len: number, vol: number, from = 6) {
  for (let i = 0; i < count; i++) {
    const k = i / count, f = PENTA[Math.min(PENTA.length - 1, from + Math.floor(Math.random() * (PENTA.length - from)))];
    m.bell(t + k * len + Math.random() * 0.03, f, vol * (1 - k * 0.8), { dec: 0.5, ch: 'arp', ratio: 2.76 });
  }
}

export const chestSfx = {
  /** Le coffre tombe et se pose. */
  land() {
    const x = M(); if (!x) return; const { m, t } = x;
    m.kick(t, 0.8, 0); m.tom(t, 90, 0.4);
    m.bell(t + 0.05, n('G5'), 0.08, { dec: 0.6 });
  },
  /** Chaque coup sur le coffre : un toc de bois + une cloche qui monte (do, mi, sol). */
  tap(i: number) {
    const x = M(); if (!x) return; const { m, t } = x;
    m.tom(t, 150 + i * 25, 0.45); m.rim(t, 0.25); m.kick(t, 0.35, 0);
    const f = [n('C6'), n('E6'), n('G6')][Math.min(2, i - 1)];
    m.bell(t, f, 0.16, { dec: 0.9 }); m.bell(t + 0.06, f * 2, 0.05, { dec: 0.4, ch: 'arp' });
  },
  /** Charge : souffle qui monte + arpège de cloches qui accélère vers l'aigu. */
  charge(sec: number, rank: number) {
    started = -1;
    // fichier avec une montée : il démarre ici, pour que son impact tombe à l'éclatement
    const F = FILE[rank]; if (F && F.hit > sec * 0.5 && playFile(rank, F.hit - sec)) { started = rank; return; }
    const x = M(); if (!x) return; const { m, t } = x;
    m.riser(t, sec, 0.16);
    const cnt = 8 + rank * 4;
    for (let i = 0; i < cnt; i++) {
      const k = i / cnt, at = t + sec * (1 - Math.pow(1 - k, 1.8)) * 0.98;   // de plus en plus serré
      m.bell(at, PENTA[Math.min(PENTA.length - 1, i % 10 + Math.floor(i / 10) * 2)], 0.05 + 0.08 * k, { dec: 0.35, ch: 'arp' });
    }
    // nappe de suspense (sol7 sus) qui gonfle et se résoudra dans l'explosion
    m.pad(t, ['G3', 'C4', 'D4', 'F4'].map(n), sec, 0.035, 1600);
  },
  /** À appeler dès que le coffre apparaît : charge à l'avance le bruitage enregistré de sa rareté. */
  prepare(rank: number) { fileFor(rank)?.then(b => { if (b) ready.set(rank, b); }); },
  /** Explosion : bruitage enregistré s'il existe, sinon version synthétisée (boum, accord, cascade, fanfare). */
  burst(rank: number) {
    if (started === rank) { started = -1; return; }
    if (FILE[rank] && playFile(rank, FILE[rank].hit - 0.05)) return;
    const x = M(); if (!x) return; const { m, t } = x;
    m.kick(t, 1, 0); m.tom(t, 70, 0.5); m.crash(t, 0.07 + rank * 0.02); 
    const hold = 1.1 + rank * 0.35;
    m.pad(t, ['C4', 'E4', 'G4', 'D5'].map(n), hold, 0.05, 2600);
    for (const s of ['C5', 'E5', 'G5', 'C6']) m.lead(t, n(s), 0.5 + rank * 0.15, 0.05, { wave: 'sawtooth', cut: 3800, det: 12 });
    m.bass(t, n('C2'), hold, 0.3, 'saw');
    // cascade montante, plus longue quand c'est rare
    const steps = 6 + rank * 3;
    for (let i = 0; i < steps; i++) m.bell(t + 0.04 + i * 0.05, PENTA[Math.min(PENTA.length - 1, 3 + i)], 0.12, { dec: 0.8, ch: 'bell' });
    sparkle(m, t + 0.04 + steps * 0.05, 10 + rank * 6, 0.9 + rank * 0.3, 0.07);
    if (rank >= 3) {
      // fanfare « ta-ta-ta-taaa » en sol → do
      const f0 = t + 0.55, q = 0.11;
      [['G5', 0], ['C6', 1], ['E6', 2], ['G6', 3]].forEach(([s, i]) => m.lead(f0 + (i as number) * q, n(s as string), i === 3 ? 0.9 : q * 0.9, 0.08, { wave: 'square', cut: 4200, ch: 'lead2' }));
      m.pad(f0 + 3 * q, ['C4', 'G4', 'C5', 'E5'].map(n), 1.2, 0.05, 3000); m.crash(f0 + 3 * q, 0.06);
    }
  },
  /** Un objet jaillit du coffre. */
  fly() {
    const x = M(); if (!x) return; const { m, t } = x;
    m.riser(t, 0.22, 0.07);
  },
  /** Un objet atterrit : « ding » qui monte d'une note à chaque objet ; jingle pour un objet spécial. */
  pop(i: number, special: boolean) {
    const x = M(); if (!x) return; const { m, t } = x;
    const f = PENTA[Math.min(PENTA.length - 2, 3 + i)];
    m.pluck(t, f, 0.08, 0.15, { wave: 'square', cut: 3500, dec: 0.08 });
    m.pluck(t + 0.075, f * 1.5, 0.3, 0.15, { wave: 'square', cut: 3500, dec: 0.3 });   // ding-DING (quinte)
    m.bell(t + 0.075, f * 2, 0.1, { dec: 0.7 });
    m.kick(t, 0.3, 0);
    if (special) {
      const q = 0.09;
      ['C6', 'E6', 'G6', 'C7'].forEach((s, k) => m.lead(t + 0.16 + k * q, n(s), k === 3 ? 0.7 : q * 0.85, 0.07, { wave: 'square', cut: 4500, ch: 'lead2' }));
      m.pad(t + 0.16 + 3 * q, ['C4', 'E4', 'G4', 'B4'].map(n), 0.9, 0.045, 3000);
      sparkle(m, t + 0.2, 12, 0.8, 0.06);
    }
  },
  /** Compteur de Bzz qui défile : petit tic dont la note monte avec la progression (0 → 1). */
  tick(k: number) {
    const x = M(); if (!x) return; const { m, t } = x;
    if (t - lastTick < 0.09) return; lastTick = t;
    m.bell(t, PENTA[Math.min(PENTA.length - 1, 4 + Math.floor(k * 8))], 0.035, { dec: 0.15, ch: 'arp', ratio: 2 });
  },
  /** Récapitulatif : « ta-da ! » (fa → do), paillettes. */
  finish() {
    const x = M(); if (!x) return; const { m, t } = x;
    m.pad(t, ['F4', 'A4', 'C5'].map(n), 0.16, 0.05, 2600);
    for (const s of ['F5', 'A5', 'C6']) m.lead(t, n(s), 0.14, 0.04, { wave: 'square', cut: 3600 });
    const t2 = t + 0.2;
    m.kick(t2, 0.8, 0); m.crash(t2, 0.05);
    m.pad(t2, ['C4', 'E4', 'G4', 'C5', 'E5'].map(n), 1.3, 0.05, 3000);
    for (const s of ['C5', 'E5', 'G5', 'C6']) m.lead(t2, n(s), 0.9, 0.045, { wave: 'sawtooth', cut: 3800, det: 10 });
    m.bass(t2, n('C2'), 1, 0.28, 'saw');
    sparkle(m, t2 + 0.05, 14, 1.1, 0.06);
  },
  /** Coffre ouvert en pleine partie : version courte (pas trop fort, la maison dort). */
  inGame() {
    const x = M(); if (!x) return; const { m, t } = x;
    m.tom(t, 110, 0.35);
    for (let i = 0; i < 5; i++) m.bell(t + 0.03 + i * 0.05, PENTA[3 + i], 0.09, { dec: 0.6 });
    sparkle(m, t + 0.3, 6, 0.5, 0.05);
  },
};
sfx.extra.chestOpen = () => chestSfx.inGame();

/** Extrait à écouter : une ouverture complète hors ligne (rang 0 = bois … 3 = or). */
export async function renderChest(rank: number) {
  const sr = 44100, ac = new OfflineAudioContext(2, sr * 12, sr), m = new Mix(ac, 60 / 120 / 4, {});
  m.out.connect(ac.destination);
  const at = (t: number, f: () => void) => { ovr = { m, t }; f(); ovr = null; };
  const ms = [450, 550, 700, 950][rank] / 1000;
  at(0.1, () => chestSfx.land());
  at(0.9, () => chestSfx.tap(1)); at(1.4, () => chestSfx.tap(2)); at(1.9, () => { chestSfx.tap(3); chestSfx.charge(ms, rank); });
  const b = 1.9 + ms; at(b, () => chestSfx.burst(rank));
  let t = b + 1.4;
  for (let i = 0; i < 4; i++) {
    at(t, () => chestSfx.fly()); at(t + 0.38, () => chestSfx.pop(i, i === 3 && rank >= 2));
    if (i === 0) for (let k = 0; k < 8; k++) at(t + 0.4 + k * 0.08, () => chestSfx.tick(k / 8));
    t += 1.1;
  }
  at(t + 0.2, () => chestSfx.finish());
  return ac.startRendering();
}
(window as any).__renderChest = renderChest;
