import Phaser from 'phaser';
import { W, H } from './config';

/**
 * Orientation de l'écran.
 * Le jeu est pensé en portrait (zone logique 600 × 960). Bzzrawl! se joue en paysage :
 * pendant le match, la zone logique devient 960 × 600, ce qui garde la même taille
 * de texte et de boutons qu'en portrait.
 */
export const LW = 960, LH = 600;

/** Toujours vrai : en portrait, le jeu est tourné d'un quart de tour (voir forceLandscape). */
export const winLandscape = () => true;
/** L'écran est tenu en portrait et le jeu est affiché tourné. */
export const rotated = () => window.innerHeight > window.innerWidth;

/**
 * Paysage partout, sans écran « Tourne ton téléphone » : si le téléphone est tenu en portrait
 * (et que l'orientation ne peut pas être verrouillée, ex. iPhone dans le navigateur), on affiche
 * le jeu tourné d'un quart de tour. Phaser ne gère pas la rotation CSS : on corrige la taille
 * du conteneur et la position des touchers.
 */
export function forceLandscape(game: Phaser.Game) {
  const box = document.getElementById('game')!;
  const apply = () => {
    if (rotated()) {
      const W = window.innerWidth, H = window.innerHeight;
      Object.assign(box.style, { inset: 'auto', top: '0', left: '0', width: H + 'px', height: W + 'px', transformOrigin: '0 0',
        transform: `translateX(${W}px) rotate(90deg)`, boxSizing: 'border-box',
        padding: 'env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left) env(safe-area-inset-top)' });
    } else box.removeAttribute('style');
  };
  apply();
  const sm = game.scale as unknown as { getParentBounds: () => boolean; parentSize: Phaser.Structs.Size };
  const gpb = sm.getParentBounds.bind(sm);
  sm.getParentBounds = () => {
    if (!rotated()) return gpb();
    const cs = getComputedStyle(box);
    const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (sm.parentSize.width === w && sm.parentSize.height === h) return false;
    sm.parentSize.setSize(w, h); return true;
  };
  // Centrage : Phaser mesure la toile à l'écran (dimensions inversées une fois tournée) ; en EXPAND elle remplit le conteneur.
  const sc = game.scale as unknown as { updateCenter: () => void };
  const uc = sc.updateCenter.bind(sc);
  sc.updateCenter = () => {
    uc();
    if (!rotated()) return;
    const cs = getComputedStyle(box), c = game.canvas;
    const pw = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ph = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    c.style.marginLeft = Math.floor((pw - (parseFloat(c.style.width) || pw)) / 2) + 'px';
    c.style.marginTop = Math.floor((ph - (parseFloat(c.style.height) || ph)) / 2) + 'px';
  };
  // Touchers : coordonnées écran → repère du conteneur tourné, puis formule normale de Phaser.
  const im = game.input as unknown as { transformPointer: (p: unknown, x: number, y: number, m: boolean) => void };
  const tp = im.transformPointer.bind(im);
  im.transformPointer = (ptr, px, py, mv) => {
    if (!rotated()) return tp(ptr, px, py, mv);
    const c = game.canvas, sm2 = game.scale, b = sm2.canvasBounds, ds = sm2.displayScale;
    const lx = py, ly = window.innerWidth - px;                       // repère du conteneur tourné
    const k = sm2.width / (parseFloat(c.style.width) || c.clientWidth);  // unités de jeu par pixel CSS
    const gx = (lx - c.offsetLeft) * k, gy = (ly - c.offsetTop) * k;
    tp(ptr, b.left + gx / ds.x, b.top + gy / ds.y, mv);               // la formule de Phaser retombe sur (gx, gy)
  };
  const re = () => { apply(); setTimeout(() => { apply(); game.scale.refresh(); }, 120); };
  window.addEventListener('resize', re); window.addEventListener('orientationchange', re);
  game.scale.refresh();
}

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

