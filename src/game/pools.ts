import Phaser from 'phaser';
import { TEXT_RES, FONT, BODY } from '../config';
import { noLig } from '../util';

/** Réserve d'images réutilisées d'une frame à l'autre (évite de créer/détruire en boucle). */
export class ImgPool {
  private list: Phaser.GameObjects.Image[] = [];
  private i = 0;
  constructor(private scene: Phaser.Scene, private depth: number, private onNew: (o: Phaser.GameObjects.GameObject) => void) {}
  begin() { this.i = 0; }
  get(key: string, x: number, y: number, scale = 1, rot = 0, alpha = 1, flipX = false) {
    let im = this.list[this.i];
    if (!im) { im = this.scene.add.image(0, 0, key).setDepth(this.depth); this.list.push(im); this.onNew(im); }
    this.i++;
    if (im.texture.key !== key) im.setTexture(key);
    im.clearTint();
    return im.setPosition(Math.round(x), Math.round(y)).setScale(scale).setRotation(rot).setAlpha(alpha).setFlipX(flipX).setVisible(true);
  }
  end() { for (let k = this.i; k < this.list.length; k++) this.list[k].setVisible(false); }
}

/** Images HD des personnages : échelle X/Y, origine et rotation libres. */
export class HdPool {
  private list: Phaser.GameObjects.Image[] = [];
  private i = 0;
  constructor(private scene: Phaser.Scene, private depth: number, private onNew: (o: Phaser.GameObjects.GameObject) => void) {}
  begin() { this.i = 0; }
  get(key: string, x: number, y: number, rot: number, sx: number, sy = sx, alpha = 1, ox = 0.5, oy = 0.5, flipY = false) {
    let im = this.list[this.i];
    if (!im) { im = this.scene.add.image(0, 0, key).setDepth(this.depth); this.list.push(im); this.onNew(im); }
    this.i++;
    if (im.texture.key !== key) im.setTexture(key);
    return im.setOrigin(ox, oy).setPosition(x, y).setRotation(rot).setScale(sx, sy).setAlpha(alpha).setFlipY(flipY).setVisible(true);
  }
  end() { for (let k = this.i; k < this.list.length; k++) this.list[k].setVisible(false); }
}

interface TOpts { alpha?: number; ox?: number; oy?: number; stroke?: boolean; wrap?: number }

/** Réserve de textes. Ne met à jour le canvas d'un texte que si son contenu/style change. */
export class TxtPool {
  private list: Phaser.GameObjects.Text[] = [];
  private i = 0;
  constructor(private scene: Phaser.Scene, private depth: number, private onNew: (o: Phaser.GameObjects.GameObject) => void) {}
  begin() { this.i = 0; }
  get(s: string, x: number, y: number, size: number, color: string, o: TOpts = {}) {
    let t = this.list[this.i];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#fff', stroke: '#1a1530', strokeThickness: 4, align: 'center' }).setDepth(this.depth).setResolution(TEXT_RES);
      this.list.push(t); this.onNew(t);
    }
    this.i++;
    if (size > 22) s = noLig(s);
    const st = o.stroke === false ? 0 : size <= 22 ? Math.max(2, Math.round(size / 6)) : Math.max(3, Math.round(size / 5));
    const sig = `${size}|${color}|${st}|${o.wrap || 0}`;
    if (t.getData('sig') !== sig) {
      const small = size <= 22;
      t.setFontFamily(small ? BODY : FONT).setFontStyle(small ? '800' : 'normal');
      t.setFontSize(size).setColor(color).setStroke('#1a1530', st);
      t.setWordWrapWidth(o.wrap || null as any);
      t.setData('sig', sig);
    }
    if (t.text !== s) t.setText(s);
    return t.setPosition(Math.round(x), Math.round(y)).setOrigin(o.ox ?? 0.5, o.oy ?? 0.5).setAlpha(o.alpha ?? 1).setVisible(true);
  }
  end() { for (let k = this.i; k < this.list.length; k++) this.list[k].setVisible(false); }
}
