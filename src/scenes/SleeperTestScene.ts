import Phaser from 'phaser';
import { BODY } from '../config';
import { centerCam } from '../view';

/**
 * Banc d'essai des sprites HD de Mamie Jo (Pixel Lab), vue de dessus.
 * Les pièces sont dessinées « tête en haut » puis le tout est tourné (tête à gauche, comme dans le jeu).
 */
type Mood = 'sleep' | 'pain' | 'open' | 'groggy' | 'rage';
const KEYS = ['head_sleep', 'head_pain', 'head_open', 'head_groggy', 'head_rage', 'blanket', 'pillow', 'arm_fist', 'arm_open'];
const TINTS = [0xffffff, 0xffb8cf, 0xb8ffc8, 0xffe9a0, 0xc4b8ff];
const REST = 80, RAISED = -48;

export class SleeperTestScene extends Phaser.Scene {
  landscapeReady = true;
  private root!: Phaser.GameObjects.Container; private rig!: Phaser.GameObjects.Container;
  private head!: Phaser.GameObjects.Image; private shadow!: Phaser.GameObjects.Ellipse; private blanket!: Phaser.GameObjects.Image; private pillow!: Phaser.GameObjects.Image;
  private arm!: Phaser.GameObjects.Image; private arm2!: Phaser.GameObjects.Image;
  private mood: Mood = 'sleep'; private busy = false; private tint = 0; private zoom = 2; private upright = false;
  private shake = 0; private armBase = REST; private armBaseScale = 0.6;

  constructor() { super('SleeperTest'); }
  preload() { for (const k of KEYS) if (!this.textures.exists('mm_' + k)) this.load.image('mm_' + k, `chars/mamie/${k}.png`); }

  create() {
    const v = centerCam(this), cx = v.x0 + v.VW / 2, cy = v.y0 + v.VH / 2;
    this.add.rectangle(cx, cy, v.VW, v.VH, 0x3b2f58).setDepth(-10);
    // parquet très simple pour juger les contours sur fond de chambre
    const g = this.add.graphics().setDepth(-9);
    for (let y = v.y0; y < v.y1; y += 64) g.fillStyle(((y / 64) & 1) ? 0x44376a : 0x3f3361, 1).fillRect(v.x0, y, v.VW, 64);

    this.root = this.add.container(cx, cy - 40);
    this.rig = this.add.container(0, -94); this.root.add(this.rig);
    this.pillow = this.add.image(0, 0, 'mm_pillow').setScale(1.2);
    this.shadow = this.add.ellipse(5, 10, 104, 108, 0x1a1530, 0.28);
    // bras lointain (rage seulement) : sous la couverture, côté droit
    this.arm2 = this.add.image(62, 56, 'mm_arm_fist').setOrigin(0.145, 0.5).setScale(0.6).setFlipY(true).setAngle(180 - REST).setVisible(false);
    this.blanket = this.add.image(0, 58, 'mm_blanket').setOrigin(0.5, 0);
    this.arm = this.add.image(-62, 56, 'mm_arm_fist').setOrigin(0.145, 0.5).setScale(0.6).setAngle(REST);
    this.head = this.add.image(0, 0, 'mm_head_sleep').setOrigin(0.5, 0.9);
    this.rig.add([this.pillow, this.shadow, this.arm2, this.blanket, this.arm, this.head]);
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
    this.mood = m; this.head.setTexture('mm_head_' + m);
    this.shake = m === 'rage' ? 1 : 0; this.arm2.setVisible(m === 'rage');
    if (m !== 'sleep' && !this.busy) { this.arm.setTexture('mm_arm_fist'); }
  }

  private sting() {
    if (this.busy) return; this.busy = true; const prev = this.mood;
    this.head.setTexture('mm_head_pain');
    this.tweens.add({ targets: this.head, angle: { from: -6, to: 6 }, duration: 55, yoyo: true, repeat: 5, onComplete: () => this.head.setAngle(0) });
    this.tweens.add({ targets: this.blanket, scaleY: 1.03, duration: 120, yoyo: true });
    this.time.delayedCall(650, () => { this.busy = false; this.head.setTexture('mm_head_' + (prev === 'pain' ? 'sleep' : prev)); });
  }

  /** Main qui se lève, vise la joue, s'abat (écrasement) et revient. */
  private slap() {
    if (this.busy) return; this.busy = true; const prev = this.mood;
    this.head.setTexture('mm_head_open'); this.arm.setTexture('mm_arm_open');
    const o = { a: REST, s: 0.6 };
    const upd = () => this.arm.setAngle(o.a).setScale(o.s);
    this.tweens.chain({
      targets: o,
      tweens: [
        { a: REST + 14, s: 0.58, duration: 140, ease: 'Sine.easeOut', onUpdate: upd },
        { a: RAISED, s: 0.78, duration: 260, ease: 'Sine.easeOut', onUpdate: upd },
        { a: RAISED, s: 0.8, duration: 160, onUpdate: upd },
        { a: -22, s: 0.64, duration: 90, ease: 'Quad.easeIn', onUpdate: upd, onComplete: () => { this.cameras.main.shake(110, 0.004); this.head.setTexture('mm_head_pain'); this.head.setAngle(14); this.tweens.add({ targets: this.head, angle: 0, duration: 420, ease: 'Back.easeOut' }); } },
        { a: -22, s: 0.6, duration: 220, onUpdate: upd },
        { a: REST, s: 0.6, duration: 380, ease: 'Sine.easeInOut', onUpdate: upd, onComplete: () => { this.arm.setTexture('mm_arm_fist'); this.busy = false; this.head.setTexture('mm_head_' + (prev === 'pain' ? 'sleep' : prev === 'sleep' ? 'groggy' : prev)); this.mood = prev === 'sleep' ? 'groggy' : prev; } },
      ],
    });
  }

  update(t: number) {
    const s = t / 1000, br = Math.sin(s * 1.9);
    const amp = this.mood === 'sleep' ? 1 : this.mood === 'rage' ? 2.4 : 1.4;
    this.blanket.setScale(1 + 0.006 * br * amp, 1 + 0.01 * br * amp);
    if (this.busy) return;
    const rr = this.mood === 'rage';
    // la tête pivote autour du cou (origine basse) : elle ne flotte plus
    this.head.setPosition(0, 44).setAngle(rr ? Math.sin(s * 40) * 1.6 : this.mood === 'sleep' ? Math.sin(s * 0.7) * 0.6 : 0);
    if (rr) {
      // trépigne : chaque poing se lève puis s'abat sur la couverture, en alternance
      const hit = (ph: number) => { const k = Math.max(0, Math.sin(s * 11 + ph)); return k * k; };
      const a = hit(0), b = hit(Math.PI);
      this.arm.setAngle(70 - 100 * a).setScale(0.6 + 0.08 * a);
      this.arm2.setAngle(180 - (70 - 100 * b)).setScale(0.6 + 0.08 * b);
    } else this.arm.setAngle(REST + 0.6 * br).setScale(0.6);
  }
}
