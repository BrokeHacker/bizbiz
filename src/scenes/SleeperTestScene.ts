import Phaser from 'phaser';
import { BODY } from '../config';
import { centerCam } from '../view';

/**
 * Banc d'essai des sprites HD de Mamie Jo (Pixel Lab), vue de dessus.
 * Les pièces sont dessinées « tête en haut » puis le tout est tourné (tête à gauche, comme dans le jeu).
 */
type Mood = 'sleep' | 'pain' | 'open' | 'groggy' | 'rage';
const KEYS = ['head_sleep', 'head_pain', 'head_open', 'head_groggy', 'head_rage', 'blanket', 'pillow', 'arm_up', 'fore_fist', 'fore_open'];
const TINTS = [0xffffff, 0xffb8cf, 0xb8ffc8, 0xffe9a0, 0xc4b8ff];
const SC = 0.6, UX = 1.3, L1 = 79, L2 = 92, SX = 62, SY = 56;
const REST = { x: -60, y: 200 };

/** Bras à deux segments : manche (épaule→coude) et avant-bras + main (coude→main), résolus par IK. */
class Arm {
  up: Phaser.GameObjects.Image; fore: Phaser.GameObjects.Image;
  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, private side: number) {
    this.fore = scene.add.image(0, 0, 'mm_fore_fist').setOrigin(26 / 184, 43 / 87).setScale(SC);
    this.up = scene.add.image(side * SX, SY, 'mm_arm_up').setOrigin(44 / 146, 43 / 87).setScale(SC * UX, SC);
    if (side > 0) { this.fore.setFlipY(true); this.up.setFlipY(true); }
    parent.add([this.fore, this.up]);
  }
  /** (tx,ty) : cible de la main, côté "mon bras" (x positif = vers le milieu du corps). */
  set(tx: number, ty: number, open: boolean) {
    const s = this.side, sx = s * SX, sy = SY;
    const wx = -s * tx; let dx = wx - sx, dy = ty - sy; let d = Math.hypot(dx, dy);
    const dmax = L1 + L2 - 1, dmin = Math.abs(L1 - L2) + 1;
    d = Math.max(dmin, Math.min(dmax, d)); const ang = Math.atan2(dy, dx);
    dx = Math.cos(ang) * d; dy = Math.sin(ang) * d;
    // triangle épaule-coude-main
    const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const e1 = { x: sx + Math.cos(ang + a) * L1, y: sy + Math.sin(ang + a) * L1 }, e2 = { x: sx + Math.cos(ang - a) * L1, y: sy + Math.sin(ang - a) * L1 };
    const E = (e1.x - sx) * s > (e2.x - sx) * s ? e1 : e2; // coude vers l'extérieur
    const hx = sx + dx, hy = sy + dy;
    this.up.setRotation(Math.atan2(E.y - sy, E.x - sx));
    this.fore.setPosition(E.x, E.y).setRotation(Math.atan2(hy - E.y, hx - E.x)).setTexture(open ? 'mm_fore_open' : 'mm_fore_fist');
    this.fore.setOrigin(26 / (open ? 203 : 184), (open ? 47 : 43) / (open ? 95 : 87));
  }
  setVisible(v: boolean) { this.up.setVisible(v); this.fore.setVisible(v); }
}

export class SleeperTestScene extends Phaser.Scene {
  landscapeReady = true;
  private root!: Phaser.GameObjects.Container; private rig!: Phaser.GameObjects.Container;
  private head!: Phaser.GameObjects.Image; private shadow!: Phaser.GameObjects.Ellipse;
  private blanket!: Phaser.GameObjects.Image; private pillow!: Phaser.GameObjects.Image;
  private near!: Arm; private far!: Arm;
  private mood: Mood = 'sleep'; private busy = false; private tint = 0; private zoom = 2; private upright = false;
  private tgt = { x: REST.x, y: REST.y }; private open = false;

  constructor() { super('SleeperTest'); }
  preload() { for (const k of KEYS) if (!this.textures.exists('mm_' + k)) this.load.image('mm_' + k, `chars/mamie/${k}.png`); }

  create() {
    const v = centerCam(this), cx = v.x0 + v.VW / 2, cy = v.y0 + v.VH / 2;
    this.add.rectangle(cx, cy, v.VW, v.VH, 0x3b2f58).setDepth(-10);
    const g = this.add.graphics().setDepth(-9);
    for (let y = v.y0; y < v.y1; y += 64) g.fillStyle(((y / 64) & 1) ? 0x44376a : 0x3f3361, 1).fillRect(v.x0, y, v.VW, 64);
    this.root = this.add.container(cx, cy - 40);
    this.rig = this.add.container(0, -94); this.root.add(this.rig);
    this.pillow = this.add.image(0, 0, 'mm_pillow').setScale(1.2);
    this.shadow = this.add.ellipse(5, 10, 104, 108, 0x1a1530, 0.28);
    this.rig.add([this.pillow, this.shadow]);
    this.far = new Arm(this, this.rig, 1); this.far.setVisible(false);
    this.blanket = this.add.image(0, 58, 'mm_blanket').setOrigin(0.5, 0); this.rig.add(this.blanket);
    this.near = new Arm(this, this.rig, -1);
    this.head = this.add.image(0, 44, 'mm_head_sleep').setOrigin(0.5, 0.9); this.rig.add(this.head);
    this.apply();
    this.makeButtons(v);
    this.add.text(v.x0 + 24, v.y0 + 18, 'Test sprites · Mamie Jo (Pixel Lab)', { fontFamily: BODY, fontSize: '30px', color: '#ffffff' });
  }
  private apply() {
    this.root.setRotation(this.upright ? 0 : -Math.PI / 2).setScale(this.zoom);
    this.rig.setPosition(0, this.upright ? -94 : -94);
  }

  private btn(x: number, y: number, label: string, cb: () => void) {
    const t = this.add.text(x, y, label, { fontFamily: BODY, fontSize: '32px', color: '#1a1530', backgroundColor: '#ffd84d', padding: { x: 14, y: 8 } }).setOrigin(0.5, 1).setDepth(50);
    t.setInteractive({ useHandCursor: true }).on('pointerdown', () => { t.setScale(0.94); cb(); }).on('pointerup', () => t.setScale(1)).on('pointerout', () => t.setScale(1));
    return t;
  }

  private makeButtons(v: ReturnType<typeof centerCam>) {
    const items: [string, () => void][] = [
      ['Dormir', () => this.setMood('sleep')], ['Piqûre', () => this.sting()], ['Réveil', () => this.setMood('open')],
      ['Groggy', () => this.setMood('groggy')], ['Rage', () => this.setMood('rage')], ['Claque', () => this.slap()],
      ['Couleur', () => { this.tint = (this.tint + 1) % TINTS.length; this.blanket.setTint(TINTS[this.tint]); }],
      ['Taille', () => { this.zoom = this.zoom === 2 ? 3 : this.zoom === 3 ? 0.5 : this.zoom === 0.5 ? 1 : 2; this.apply(); }],
      ['Vue', () => { this.upright = !this.upright; this.apply(); }],
      ['Retour', () => this.scene.start('Landing')],
    ];
    const gap = 14; let x = v.x0 + 20;
    const ts = items.map(([l, cb]) => this.btn(0, v.y1 - 16, l, cb));
    const total = ts.reduce((s, t) => s + t.width + gap, -gap), sc = Math.min(1, (v.VW - 40) / total);
    x = v.x0 + (v.VW - total * sc) / 2;
    for (const t of ts) { t.setScale(sc).setX(x + (t.width * sc) / 2); x += (t.width + gap) * sc; t.setData('sc', sc); }
  }

  private setMood(m: Mood) {
    this.mood = m; this.head.setTexture('mm_head_' + m); this.open = false;
    this.far.setVisible(m === 'rage');
    if (!this.busy) this.tgt = { x: REST.x, y: REST.y };
  }

  private sting() {
    if (this.busy) return; this.busy = true; const prev = this.mood;
    this.head.setTexture('mm_head_pain');
    this.tweens.add({ targets: this.head, angle: { from: -6, to: 6 }, duration: 55, yoyo: true, repeat: 5, onComplete: () => this.head.setAngle(0) });
    this.tweens.add({ targets: this.blanket, scaleY: 1.03, duration: 120, yoyo: true });
    this.time.delayedCall(650, () => { this.busy = false; this.head.setTexture('mm_head_' + (prev === 'pain' ? 'sleep' : prev)); });
  }

  /** Claque : la main part du flanc, monte à côté de la tête (coude plié), puis s'abat sur la joue. */
  private slap() {
    if (this.busy) return; this.busy = true; const prev = this.mood;
    this.head.setTexture('mm_head_open');
    const T = this.tgt, go = (x: number, y: number, duration: number, ease = 'Sine.easeInOut') => ({ x, y, duration, ease });
    this.tweens.chain({
      targets: T,
      tweens: [
        { ...go(-66, 150, 160), onStart: () => { this.open = true; } },     // recul
        go(-96, 16, 280, 'Sine.easeOut'),                                      // lève la main à côté de la tête
        go(-96, 14, 150),                                                      // vise
        { ...go(-34, 6, 80, 'Quad.easeIn'), onComplete: () => {                // claque sur la joue
          this.cameras.main.shake(110, 0.004); this.head.setTexture('mm_head_pain'); this.head.setAngle(14);
          this.tweens.add({ targets: this.head, angle: 0, duration: 420, ease: 'Back.easeOut' }); } },
        go(-34, 6, 200),
        { ...go(REST.x, REST.y, 420), onComplete: () => { this.open = false; this.busy = false; this.mood = prev === 'sleep' ? 'groggy' : prev; this.head.setTexture('mm_head_' + this.mood); } },
      ],
    });
  }

  update(t: number) {
    const s = t / 1000, br = Math.sin(s * 1.9), rr = this.mood === 'rage';
    const amp = this.mood === 'sleep' ? 1 : rr ? 2.4 : 1.4;
    this.blanket.setScale(1 + 0.006 * br * amp, 1 + 0.01 * br * amp);
    if (!this.busy) {
      this.head.setPosition(0, 44).setAngle(rr ? Math.sin(s * 40) * 1.6 : this.mood === 'sleep' ? Math.sin(s * 0.7) * 0.6 : 0);
      if (!rr) { this.tgt.x = REST.x; this.tgt.y = REST.y + 1.5 * br; }
    }
    if (rr && !this.busy) {
      // trépigne : chaque poing monte (coude plié) puis s'écrase sur la couverture, en alternance
      const hit = (ph: number) => { const k = (Math.sin(s * 9 + ph) + 1) / 2; return k * k; };
      const a = hit(0), b = hit(Math.PI);
      this.near.set(-60 + 6 * a, 200 - 100 * a, false); this.far.set(-60 + 6 * b, 200 - 100 * b, false);
    } else {
      this.near.set(this.tgt.x, this.tgt.y, this.open);
    }
  }
}
