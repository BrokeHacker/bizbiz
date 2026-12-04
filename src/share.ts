import Phaser from 'phaser';
import { save, persist, discover, type Strain } from './save';
import { dzFromId } from './data/diseases';
import { text } from './ui';
import { T } from './config';

/* ---------- « Infecte tes potes » : la souche voyage dans l'URL ---------- */
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function strainLink(st: Strain) {
  const u = new URL(location.href); u.search = ''; u.hash = '';
  return u.toString() + '?souche=' + b64(JSON.stringify(st));
}

/** Lit une souche reçue dans l'URL, la range dans la sauvegarde et nettoie la barre d'adresse. */
export function readIncoming() {
  try {
    const q = new URLSearchParams(location.search).get('souche');
    if (!q) return;
    const st = JSON.parse(unb64(q)) as Strain;
    if (!st || typeof st.d !== 'string' || !dzFromId(st.d)) return;
    st.g = Math.max(1, Math.min(999, st.g | 0)); st.n = (st.n || []).slice(-4).map(x => String(x).slice(0, 14)); st.s = st.s | 0;
    save.received = st; discover(st.d); persist();
    history.replaceState(null, '', location.pathname);
  } catch { /* lien abîmé : on ignore */ }
}

export function ensurePseudo() {
  if (save.pseudo) return save.pseudo;
  const p = (window.prompt('Ton pseudo (il voyagera avec ta souche) :', '') || '').trim().slice(0, 14);
  save.pseudo = p || 'Moustique' + Math.floor(Math.random() * 900 + 100); persist();
  return save.pseudo;
}

/** Partage natif sur mobile, sinon copie dans le presse-papiers avec un petit message. */
export async function shareText(scene: Phaser.Scene, msg: string) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: msg }); return; }
  } catch { return; /* partage annulé */ }
  let ok = false;
  try { await navigator.clipboard.writeText(msg); ok = true; } catch {
    const ta = document.createElement('textarea'); ta.value = msg; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch { /* ignore */ } ta.remove();
  }
  toast(scene, ok ? 'Copié ! Colle-le à tes potes.' : 'Impossible de copier.');
}

export function toast(scene: Phaser.Scene, s: string) {
  const cam = scene.cameras.main;
  const t = text(scene, cam.scrollX + cam.width / 2, cam.scrollY + cam.height - 70, s, 18, '#1a1530', { backgroundColor: '#ffe36e', padding: { x: 14, y: 8 }, stroke: undefined, strokeThickness: 0 }).setDepth(99).setAlpha(0);
  scene.tweens.add({ targets: t, alpha: 1, y: t.y - 16, duration: 180, yoyo: true, hold: 1800, onComplete: () => t.destroy() });
}
