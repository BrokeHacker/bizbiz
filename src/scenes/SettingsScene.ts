import Phaser from 'phaser';
import { W, T, C, FONT } from '../config';
import { centerCam, view } from '../view';
import { sfx } from '../audio';
import { Painter } from '../pixel/painter';
import { text, button, SECONDARY } from '../ui';
import { opt, setOpt, SENS_LABEL } from '../settings';
import { card3, closeIn, PAL } from '../ui3';

/** Données passées par le jeu (menu pause). Sans `game` : réglages ouverts depuis l'accueil. */
interface GameMenu { name: string; obj: string; online: boolean; onResume: () => void; onRestart?: () => void; onQuit: () => void }
type Data = Partial<GameMenu> & { from?: string };

/**
 * Menu en jeu (bouton pause) et réglages :
 *   à gauche  — reprendre, recommencer, retour au menu principal (seulement en jeu)
 *   à droite  — musique, effets sonores, sensibilité et type de joystick
 */
export class SettingsScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Settings'); }

  create(d: Data) {
    centerCam(this);
    const v = view(this), inGame = !!d.onResume;
    const g = this.add.graphics(); new Painter(g).rect(v.x0, v.y0, v.VW, v.VH, 0x05040c, 0.84);
    this.add.zone(v.x0, v.y0, v.VW, v.VH).setOrigin(0).setInteractive();

    const pw = Math.min(v.VW - 40, inGame ? 900 : 560), ph = Math.min(v.VH - 40, inGame ? 520 : 430);
    const px = W / 2 - pw / 2, py = 480 - ph / 2;
    card3(this.add.graphics(), px, py, pw, ph - 6, PAL.blue, { face: 0x3d3399, r: 24 }); // même cadre que les fenêtres de la boutique
    const close = (f?: () => void) => { this.scene.stop(); if (f) f(); else if (d.from) this.scene.resume(d.from); };

    // ----- Colonne « partie » (en jeu seulement) -----
    let sx = px, sw = pw;
    if (inGame) {
      const lw = Math.round(pw * 0.42), lx = px + lw / 2;
      text(this, lx, py + 48, 'PAUSE', 36, T.gold, { fontFamily: FONT });
      text(this, lx, py + 90, d.name!, 18, T.white, { wordWrap: { width: lw - 40 } });
      text(this, lx, py + 118, d.obj!, 14, T.dim, { wordWrap: { width: lw - 40 }, lineSpacing: 3 }).setOrigin(0.5, 0);
      if (d.online) text(this, lx, py + ph - 214, 'En ligne, la partie continue pendant la pause.', 13, T.rose, { wordWrap: { width: lw - 40 } });
      const bw = lw - 50;
      button(this, lx, py + ph - 170, 'REPRENDRE', () => close(d.onResume), { w: bw, h: 58, size: 22, fill: 0x7dffa8, shadow: 0x3fae6a });
      if (d.onRestart) button(this, lx, py + ph - 104, 'Recommencer', () => close(d.onRestart), { w: bw, h: 46, size: 17, ...SECONDARY });
      button(this, lx, py + ph - 46, d.online ? 'Quitter la salle' : 'Menu principal', () => close(d.onQuit), { w: bw, h: 46, size: 17, fill: 0x4a2030, shadow: 0x2a1018, color: '#ffb3c0' });
      new Painter(this.add.graphics()).rect(px + lw, py + 20, 3, ph - 40, C.border);
      sx = px + lw; sw = pw - lw;
      this.input.keyboard?.once('keydown-ESC', () => close(d.onResume));
    } else this.input.keyboard?.once('keydown-ESC', () => close());

    // ----- Réglages -----
    const o = opt(), cx = sx + sw / 2, L = sx + 28, R = sx + sw - 28;
    text(this, cx, py + 48, 'RÉGLAGES', inGame ? 24 : 30, T.gold, { fontFamily: FONT });
    const redo = () => this.scene.restart(d);
    const row = (y: number, label: string, sub?: string) => {
      text(this, L, sub ? y - 9 : y, label, 18, T.white).setOrigin(0, 0.5);
      if (sub) text(this, L, y + 13, sub, 12, T.dim).setOrigin(0, 0.5);
    };
    const toggle = (y: number, on: boolean, set: (b: boolean) => void) =>
      button(this, R - 46, y, on ? 'OUI' : 'NON', () => { set(!on); sfx.unlock(); sfx.refresh(); sfx.play('click'); redo(); },
        on ? { w: 92, h: 40, size: 17, fill: 0x7dffa8, shadow: 0x3fae6a } : { w: 92, h: 40, size: 17, ...SECONDARY });

    // Une ligne par réglage, toutes au même pas ; libellé à gauche, commande alignée à droite.
    const STEP = inGame ? 64 : 52;
    let y = py + (inGame ? 106 : 98);
    row(y, 'Musique'); toggle(y, o.music, b => setOpt({ music: b }));
    y += STEP; row(y, 'Effets sonores', 'Bourdonnement, piqûres, claques'); toggle(y, o.fx, b => setOpt({ fx: b }));

    // Pilotage : doigt / joystick flottant / fixe, sur la même ligne que son libellé
    const cur = o.pilot === 'finger' ? 'finger' : o.joy;
    y += STEP; row(y, 'Pilotage', cur === 'finger' ? 'Le moustique suit ton doigt' : cur === 'fixed' ? 'Joystick fixe en bas à gauche' : 'Joystick sous ton pouce');
    const py0 = y;
    const seg = (x: number, id: 'finger' | 'float' | 'fixed', l: string) => button(this, x, py0, l, () => { if (cur !== id) { setOpt(id === 'finger' ? { pilot: 'finger' } : { pilot: 'joy', joy: id }); sfx.play('click'); redo(); } },
      cur === id ? { w: 92, h: 40, size: 15, fill: 0x9be7ff, shadow: 0x4f8fb0 } : { w: 92, h: 40, size: 15, ...SECONDARY });
    seg(R - 46 - 196, 'finger', 'Doigt'); seg(R - 46 - 98, 'float', 'Flottant'); seg(R - 46, 'fixed', 'Fixe');

    // Sensibilité : – [5 crans] +
    y += STEP; row(y, 'Sensibilité du joystick', SENS_LABEL[o.sens]);
    const set = (k: number) => { const n = Math.max(0, Math.min(4, k)); if (n !== o.sens) { setOpt({ sens: n }); sfx.play('click'); redo(); } };
    y += inGame ? 50 : 40;
    button(this, L + 22, y, '–', () => set(o.sens - 1), { w: 44, h: 40, size: 22, ...SECONDARY });
    button(this, R - 22, y, '+', () => set(o.sens + 1), { w: 44, h: 40, size: 22, ...SECONDARY });
    const pg = new Painter(this.add.graphics()), x0 = L + 58, x1 = R - 58, step = (x1 - x0) / 5;
    for (let i = 0; i < 5; i++) {
      const on = i <= o.sens, bx = x0 + i * step + 3, bh = 12 + i * 5;
      pg.rrect(bx, y + 12 - bh, step - 6, bh, 4, on ? C.gold : 0x2a2244);
      this.add.zone(bx, y - 20, step - 6, 40).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => set(i));
    }

    if (!inGame) {
      y += 50;
      button(this, cx, y, 'Revoir le prologue', () => { sfx.play('click'); this.scene.stop(); this.scene.stop('Menu'); this.scene.start('Prologue'); }, { w: Math.min(280, sw - 56), h: 42, size: 17, ...SECONDARY });
    }

    if (!inGame) closeIn(this, px, py, pw, () => close()); // même croix que les autres fenêtres
  }
}
