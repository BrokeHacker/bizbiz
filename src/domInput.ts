import Phaser from 'phaser';
import { view } from './view';

/**
 * Vrai champ de saisie HTML posé par-dessus le jeu (Phaser ne sait pas ouvrir le clavier du téléphone).
 * Coordonnées en unités logiques du jeu (zone 600 × 960). Retiré automatiquement quand l'écran se ferme.
 */
export interface FieldOpts { type?: 'text' | 'email' | 'password'; placeholder?: string; value?: string; max?: number; onEnter?: () => void; auto?: string }

let styled = false;
function css() {
  if (styled) return; styled = true;
  const s = document.createElement('style');
  s.textContent = `.bzz-field{position:absolute;box-sizing:border-box;border:3px solid #14112a;border-radius:14px;background:#2a2270;box-shadow:inset 0 4px 0 rgba(0,0,0,.35),0 3px 0 #6a5fd8;
    color:#f4f1ff;font:800 17px Nunito,sans-serif;padding:0 14px;outline:none;-webkit-user-select:text;user-select:text;
    touch-action:manipulation;-webkit-appearance:none;appearance:none;z-index:10;caret-color:#ffd166}
  .bzz-field::placeholder{color:#9d96d8}.bzz-field:focus{border-color:#ffd166;background:#33298a}`;
  document.head.appendChild(s);
}

export function field(scene: Phaser.Scene, x: number, y: number, w: number, h: number, o: FieldOpts = {}) {
  css();
  const el = document.createElement('input');
  el.className = 'bzz-field';
  el.type = o.type || 'text';
  el.placeholder = o.placeholder || '';
  el.value = o.value || '';
  if (o.max) el.maxLength = o.max;
  el.autocomplete = (o.auto || (o.type === 'email' ? 'email' : o.type === 'password' ? 'current-password' : 'off')) as AutoFill;
  el.autocapitalize = 'off'; el.spellcheck = false;
  if (o.type === 'email') el.inputMode = 'email';
  el.enterKeyHint = o.onEnter ? 'go' : 'next';
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { el.blur(); o.onEnter?.(); } });
  el.addEventListener('keyup', e => e.stopPropagation());
  (scene.game.canvas.parentElement || document.body).appendChild(el); // dans le conteneur du jeu : suit sa rotation

  const place = () => {
    const c = scene.game.canvas, v = view(scene);
    const k = (parseFloat(c.style.width) || c.clientWidth) / v.VW;
    Object.assign(el.style, { left: `${c.offsetLeft + (x + v.OX) * k}px`, top: `${c.offsetTop + (y + v.OY) * k}px`, width: `${w * k}px`, height: `${h * k}px`,
      fontSize: `${Math.max(16, 17 * k)}px` }); // ≥ 16 px : sinon iOS zoome sur le champ
  };
  place();
  const onR = () => place();
  window.addEventListener('resize', onR);
  const kill = () => { window.removeEventListener('resize', onR); el.remove(); };
  scene.events.once('shutdown', kill);
  scene.events.once('destroy', kill);
  // Quand l'écran est mis en pause (une fenêtre s'ouvre par-dessus), on cache le champ.
  const hide = () => { el.style.display = 'none'; }, show = () => { el.style.display = ''; place(); };
  scene.events.on('pause', hide); scene.events.on('sleep', hide); scene.events.on('resume', show); scene.events.on('wake', show);
  return { el, get value() { return el.value.trim(); }, set value(s: string) { el.value = s; }, hide, show, kill, focus: () => el.focus() };
}
export type Field = ReturnType<typeof field>;
