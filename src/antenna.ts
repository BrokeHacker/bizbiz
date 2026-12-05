import Phaser from 'phaser';
import { antennaColors } from './cosmetics';

/**
 * Antennes souples du moustique HD (grille 45 × 33, centre du sprite = origine).
 * Chaque bout est un ressort amorti qui suit sa position de repos : les antennes traînent
 * quand le moustique accélère ou tourne, rebondissent, se couchent en vol rapide et
 * frémissent au repos. Sert en jeu (render.ts) et dans tous les aperçus animés (liveAntennae).
 */
export interface Seg { rx: number; ry: number; mx: number; my: number; tx: number; ty: number }
type Tip = { x: number; y: number; vx: number; vy: number };

export class AntennaSim {
  private p: (Tip | undefined)[] = [];
  private t = -1; private lx = NaN; private ly = NaN; private v = 0;

  /**
   * Avance la simulation et renvoie les 2 antennes (racine, milieu, bout) dans le repère parent.
   * sx : échelle horizontale signée (négative si le sprite est retourné), sc : échelle.
   */
  step(time: number, X: number, Y: number, rot: number, sx: number, sc: number, speed?: number): Seg[] {
    const dt = this.t < 0 ? 0 : Math.min(0.05, Math.max(0, time - this.t)); this.t = time;
    if (speed === undefined) { // vitesse estimée à partir du déplacement (aperçus)
      if (dt > 0 && !isNaN(this.lx)) this.v += (Math.hypot(X - this.lx, Y - this.ly) / dt / Math.max(0.5, sc) - this.v) * Math.min(1, dt * 8);
      speed = this.v;
    }
    this.lx = X; this.ly = Y;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const at = (dx: number, dy: number) => { const ax = dx * sx, ay = dy * sc; return { x: X + ax * cs - ay * sn, y: Y + ax * sn + ay * cs }; };
    const fold = Math.min(1, speed / 900), out: Seg[] = [];
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const wob = Math.sin(time * 7.3 + i * 2.1) * 0.6 + Math.sin(time * 13.1 + i) * 0.3;
      const root = at(10.5, -0.5 + s * 2), rest = at(15.5 - fold * 3.5, -0.5 + s * (7 - fold * 2.5) + wob);
      let p = this.p[i];
      if (!p || Math.hypot(p.x - rest.x, p.y - rest.y) > 40 * sc) p = this.p[i] = { x: rest.x, y: rest.y, vx: 0, vy: 0 };
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
      for (let k = 0; k < n; k++) {
        p.vx += ((rest.x - p.x) * 420 - p.vx * 14) * h; p.vy += ((rest.y - p.y) * 420 - p.vy * 14) * h;
        p.x += p.vx * h; p.y += p.vy * h;
      }
      // Longueur à peu près constante depuis la racine (une antenne ne s'étire pas).
      const L = Math.hypot(rest.x - root.x, rest.y - root.y), dx = p.x - root.x, dy = p.y - root.y, d = Math.hypot(dx, dy) || 1;
      const k2 = Math.min(L * 1.08, Math.max(L * 0.85, d)) / d;
      p.x = root.x + dx * k2; p.y = root.y + dy * k2;
      // Le milieu reste plus proche de la pose de repos → l'antenne se courbe et fouette.
      out.push({ rx: root.x, ry: root.y, mx: root.x + (rest.x - root.x) * 0.3 + (p.x - root.x) * 0.25, my: root.y + (rest.y - root.y) * 0.3 + (p.y - root.y) * 0.25, tx: p.x, ty: p.y });
    }
    return out;
  }
}

/** Skin d'après une clé de texture « mosq_[skin_]a2[_x] ». */
export const skinOfKey = (key: string) => { const p = key.replace(/^mosq_/, '').replace(/_x$/, '').split('_'); return p.length > 1 ? p[0] : 'classique'; };

/**
 * Donne des antennes physiques à une image de moustique (boutique, menus, profil, célébrations…).
 * L'image passe sur la texture sans antennes ; un Graphics juste derrière dessine les antennes
 * et suit position, échelle, rotation, retournement, alpha et visibilité de l'image.
 * À appeler après avoir placé l'image dans son conteneur éventuel.
 */
export function liveAntennae(scene: Phaser.Scene, im: Phaser.GameObjects.Image) {
  const g = scene.add.graphics(), sim = new AntennaSim();
  const parent = im.parentContainer;
  if (parent) { parent.remove(g); parent.addAt(g, parent.getIndex(im)); }
  else { g.setDepth(im.depth); scene.children.moveBelow(g as any, im as any); }
  g.setScrollFactor(im.scrollFactorX, im.scrollFactorY);
  const tick = () => {
    if (!im.active || !im.scene) { scene.events.off('postupdate', tick); g.destroy(); return; }
    // Pas de place pour des antennes sur les toutes petites vignettes : on garde le sprite fixe.
    const key = im.texture.key;
    if (!key.startsWith('mosq_')) { g.clear(); return; }
    if (!key.endsWith('_x') && scene.textures.exists(key + '_x')) im.setTexture(key + '_x');
    g.clear();
    if (parent && parent.getIndex(g) > parent.getIndex(im)) { parent.remove(g); parent.addAt(g, parent.getIndex(im)); }
    if (!parent && g.depth !== im.depth) g.setDepth(im.depth);
    g.setVisible(im.visible).setAlpha(im.alpha);
    if (!im.visible || im.alpha <= 0 || im.scaleX === 0) return;
    const sc = Math.abs(im.scaleY), sx = im.scaleX * (im.flipX ? -1 : 1);
    const { c, tip } = antennaColors(skinOfKey(key));
    const segs = sim.step(scene.time.now / 1000, im.x, im.y, im.rotation, sx, sc);
    const w = Math.max(1, 1.4 * sc);
    for (const s of segs) {
      g.lineStyle(w, c, 1).beginPath().moveTo(s.rx, s.ry).lineTo(s.mx, s.my).lineTo(s.tx, s.ty).strokePath();
      if (tip !== undefined) g.fillStyle(tip, 1).fillCircle(s.tx, s.ty, Math.max(1, 1.3 * sc));
    }
  };
  scene.events.on('postupdate', tick);
  tick();
  return g;
}
