import Phaser from 'phaser';
import { W, H } from './config';

/**
 * Orientation de l'écran.
 * Le jeu est pensé en portrait (zone logique 600 × 960). Bzzrawl! se joue en paysage :
 * pendant le match, la zone logique devient 960 × 600, ce qui garde la même taille
 * de texte et de boutons qu'en portrait.
 */
export const LW = 960, LH = 600;

export const winLandscape = () => window.innerWidth > window.innerHeight;

/** Change la zone logique de référence (mode EXPAND). Renvoie true si elle a changé. */
export function setBase(game: Phaser.Game, landscape: boolean) {
  const c = game.config as unknown as { width: number; height: number };
  const [w, h] = landscape ? [LW, LH] : [W, H];
  if (c.width === w && c.height === h) return false;
  c.width = w; c.height = h; game.scale.refresh();
  return true;
}

/**
 * Verrouille l'orientation. Dans l'app : plugin Capacitor « ScreenOrientation » (s'il est installé).
 * Dans le navigateur : API standard (Android seulement ; sans effet sur iPhone).
 */
export function lockOrientation(o: 'landscape' | 'portrait') {
  const plug = (window as unknown as { Capacitor?: { Plugins?: { ScreenOrientation?: { lock: (a: { orientation: string }) => Promise<void> } } } }).Capacitor?.Plugins?.ScreenOrientation;
  if (plug) { plug.lock({ orientation: o }).catch(() => {}); return; }
  const so = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
  try { so?.lock?.(o)?.catch(() => {}); } catch { /* non pris en charge */ }
}

/** Le joueur a choisi de rester en portrait (pour toute la session). */
export let portraitOK = false;

/**
 * Écran « Tourne ton téléphone » avant un match Bzzrawl! (en HTML, par-dessus le jeu).
 * Se ferme tout seul dès que l'écran passe à l'horizontale.
 */
export function rotatePrompt(title: string, teams: [string[], string[]], me: string) {
  const css = (s: string) => s.replace(/\s+/g, ' ');
  const el = document.createElement('div');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Tourne ton téléphone');
  el.style.cssText = css(`position:fixed;inset:0;z-index:1000;background:#0b0d1e;color:#f4f1ff;
    font-family:Nunito,sans-serif;display:flex;flex-direction:column;align-items:center;
    padding:calc(48px + env(safe-area-inset-top)) 24px calc(32px + env(safe-area-inset-bottom));gap:20px;box-sizing:border-box`);
  const team = (i: number) => {
    const col = i ? '#ff8a9a' : '#9be7ff', bg = i ? '#36142a' : '#142036';
    const names = teams[i].length ? teams[i] : ['…'];
    return `<div style="background:${bg};border:3px solid ${col};border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:6px;${i ? 'text-align:right' : ''}">
      <span style="font-size:12px;font-weight:900;color:${col}">${i ? 'ROSES' : 'BLEUS'}</span>
      ${names.map(n => `<span style="font-weight:900;font-size:15px">${esc(n)}${n === me ? ' <span style="color:#b9b2e0;font-size:11px">(toi)</span>' : ''}</span>`).join('')}
    </div>`;
  };
  el.innerHTML = `
    <div style="font-family:'Pixelify Sans',monospace;font-weight:700;font-size:18px;color:#ff8a9a;letter-spacing:2px">${esc(title)}</div>
    <div style="width:100%;max-width:360px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px">
      ${team(0)}<div style="font-family:'Lilita One',sans-serif;font-size:30px;color:#ffd166">VS</div>${team(1)}
    </div>
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px">
      <div class="bz-rot" style="width:110px;height:60px;border-radius:12px;border:4px solid #ffd166;background:#221d40;display:flex;align-items:center;justify-content:center;font-family:'Pixelify Sans',monospace;font-weight:700;color:#ffd166">BZZ</div>
      <div style="font-family:'Pixelify Sans',monospace;font-weight:700;font-size:28px;text-align:center">Tourne ton téléphone</div>
      <div style="font-size:15px;font-weight:800;color:#b9b2e0;text-align:center;max-width:280px">Bzzrawl! se joue à l’horizontale : tu vois toute l’action et tes deux pouces sont libres.</div>
    </div>
    <button type="button" style="min-height:48px;padding:0 26px;border-radius:14px;border:2px solid #3a3466;background:#17152b;color:#f4f1ff;font:900 14px Nunito,sans-serif;cursor:pointer">Jouer en portrait quand même</button>
    <style>@keyframes bzrot{0%,25%{transform:rotate(-90deg)}60%,100%{transform:rotate(0)}}.bz-rot{animation:bzrot 1.8s ease-in-out infinite alternate}@media (prefers-reduced-motion:reduce){.bz-rot{animation:none}}</style>`;
  document.body.appendChild(el);
  const close = () => { window.removeEventListener('resize', onR); el.remove(); };
  const onR = () => { if (winLandscape()) close(); };
  window.addEventListener('resize', onR);
  el.querySelector('button')!.addEventListener('click', () => { portraitOK = true; close(); });
  return { close };
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Voile « Tourne ton téléphone » tant que l'écran est en portrait (tout le jeu est en paysage). */
export function portraitVeil() {
  const el = document.createElement('div');
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Tourne ton téléphone');
  el.style.cssText = 'position:fixed;inset:0;z-index:999;background:#0b0d1e;color:#f4f1ff;font-family:Nunito,sans-serif;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px';
  el.innerHTML = `<div style="font-size:64px;animation:bzzrot 1.6s ease-in-out infinite">📱</div>
    <div style="font-family:'Pixelify Sans',monospace;font-weight:700;font-size:24px;color:#ffd166">Tourne ton téléphone</div>
    <div style="font-weight:800;font-size:15px;color:#b9b2e0">BzzBzz se joue à l'horizontale.</div>
    <style>@keyframes bzzrot{0%,20%{transform:rotate(0)}50%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}</style>`;
  document.body.appendChild(el);
  const upd = () => { el.style.display = window.innerHeight > window.innerWidth ? 'flex' : 'none'; };
  upd(); window.addEventListener('resize', upd); window.addEventListener('orientationchange', upd);
}
