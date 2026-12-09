import { is3d, topBed } from '../data/variant';
import { CosFx } from './cosfx';
import { mosKey, equipped, antennaColors, hdOf } from '../cosmetics';
import { AntennaSim } from '../antenna';
import { drawChest, TIERS_INFO, TIER_ORDER, type Tier } from '../chestArt';
import Phaser from 'phaser';
import { WarpFX } from './warpfx';
import type { Room3D } from './room3d';
import { opt } from '../settings';
import { dzColor, dzName, dzCss } from '../data/diseases';
import { W, H, C, T } from '../config';
import { Painter } from '../pixel/painter';
import { THROW } from '../data/levels';
import { clamp, dist, rand } from '../util';
import { sfx } from '../audio';
import { ImgPool, TxtPool, HdPool } from './pools';
import { INDOOR, bakeBackground, bakeMap, MAP_PAD, ZOOM_SCENES } from './backgrounds';
import { GAP } from './rooms';
import { LIGHTMAPS } from '../data/lightmaps';
import { view, type View } from '../view';
import { softTex } from '../ui3';
import type { World, Person } from './world';
import { BodySim, ik2, clampReach } from './body';
import { LIVE, isUnlocked, count, type BId } from '../boosters';
import { NESTS, KING, TEAM_COL, TEAM_CSS, TEAM_NAME } from '../data/brawl';
import { PERKS } from '../powers';

/** Zones tactiles du HUD (partagées avec la scène pour l'entrée). */
/** Positions en coordonnées écran ; recalculées à chaque changement de taille (voir layout()). */
export const BTN = { x: 512, y: 868, r: 62 };
/** Bouton du Dard-éclair (Bzzrawl!). */
export const DASH = { x: 400, y: 900, r: 44 };
export const HOME = { x: W - 82, y: 118, r: 22 };
export const MUTE = { x: W - 34, y: 118, r: 22 };
/** Joystick virtuel (paysage, tactile) : base où le pouce s'est posé, décalage du pouce. */
export const JOY = { on: false, ox: 0, oy: 0, dx: 0, dy: 0, R: 70 };
/** Boutons des bonus en partie (bas gauche). */
/** Instant du dernier appui sur un bonus épuisé (le bouton tremble). */
export const DENY: Record<string, number> = {};
export const BOOST_BTN: { id: BId; x: number; y: number; r: number }[] = [];

const INK = 0x1a1530;

/**
 * Dessine l'état d'un World. Deux caméras : le monde (qui tremble) et le HUD (fixe).
 * Couches (profondeur) : décor 0 · objets au sol 1 · dormeurs 2 · obscurité 3 · debout 4 · lampe 5
 * · surimpressions 6 · icônes 7 · moustique 8 · lancers 9 · textes 10 · HUD 20+.
 */
const SPR_O: Record<string, [number, number]> = {"gt0": [0.471, 0.746], "gt1": [0.479, 0.746], "gt2": [0.545, 0.742], "gt3": [0.521, 0.742], "gt4": [0.523, 0.742], "gi0": [0.496, 0.863], "gi1": [0.49, 0.863], "gi2": [0.498, 0.863], "gi3": [0.5, 0.863], "gi4": [0.502, 0.863], "gi5": [0.504, 0.863], "gi6": [0.496, 0.863]};
export class Renderer {
  private cos = new CosFx(); private seenCracks = 0; private seenBites = 0;
  private worldObjs: Phaser.GameObjects.GameObject[] = [];
  private hudObjs: Phaser.GameObjects.GameObject[] = [];
  private hudCam: Phaser.Cameras.Scene2D.Camera;

  private gPeople: Painter; private gDark: Phaser.GameObjects.Graphics; private gStand: Painter;
  private gTorch: Phaser.GameObjects.Graphics; private gOver: Painter; private gMos: Painter; private gThrow: Painter;
  private gHud: Painter; private gArms: Painter; private hdHead: HdPool; private hdMos: HdPool; private bill!: HdPool; private billP!: HdPool; private billSh!: HdPool; private hdFlip = new WeakMap<object, boolean>(); private biteAt: [number, number, number] | null = null; private gAn = { t: 0, li: 0, prevTh: false, swing: 0, vs: 0, left: false, head: null as null | [number, number], off: null as null | [number, number, number], hand: null as null | [number, number], pj: new WeakMap<object, { x: number; y: number }>() };
  private floorImg: ImgPool; private overImg: ImgPool; private mosImg: ImgPool; private throwImg: ImgPool; private hudImg: ImgPool;
  private overTxt: TxtPool; private fxTxt: TxtPool; private hudTxt: TxtPool;
  private bg: Phaser.GameObjects.RenderTexture | null = null;
  /** Éclairage calculé (pixelcore) : par pièce, un calque qui assombrit (ombres, nuit) et un qui ajoute la lumière des lampes. */
  private lit: { m: Phaser.GameObjects.Image; a: Phaser.GameObjects.Image }[] | null = null;
  private addW!: (o: Phaser.GameObjects.GameObject) => void;
  private v!: View;
  /** Étendue du décor en coordonnées de monde (en paysage, la pièce entière, que la caméra parcourt). */
  private wv!: View; private camYs = 0; private camYInit = false;
  /** Plan à plusieurs pièces : la caméra suit le moustique (tactile) ou montre tout (souris). */
  private follow = false; private zoom = 1; private roomZoom = 1; private camXs = 0; private camX = 0; private camY = 0; private camInit = false;
  /** Niveau 1-1 en paysage : décor en vraie 3D (room3d.ts) ; Phaser ne dessine que le monde 2D, plaqué en perspective sur le lit/le sol. */
  private mode3d = false; private r3d: Room3D | null = null; private rm3 = { RW: 1000, RD: 720, PLANE_Y: 50 };
  private addedH: ((o: Phaser.GameObjects.GameObject) => void) | null = null; private bgCam: Phaser.Cameras.Scene2D.Camera | null = null; private bgCanvas: HTMLCanvasElement | null = null; private bgTex: Phaser.Textures.CanvasTexture | null = null; private bgImg: Phaser.GameObjects.Image | null = null;
  private t3 = 0; private litNow = 0; private static readonly Y0 = 110;
  /** Bzzrawl! sur écran horizontal : HUD compact d'une seule ligne. */
  private wide = false;
  private get hudTop() { return this.wide ? 66 : 141; }

  constructor(private scene: Phaser.Scene, private w: World) {
    const addW = (o: Phaser.GameObjects.GameObject) => { this.worldObjs.push(o); this.hudCam?.ignore(o); this.bgCam?.ignore(o); };
    const addH = (o: Phaser.GameObjects.GameObject) => { this.hudObjs.push(o); scene.cameras.main.ignore(o); this.bgCam?.ignore(o); };
    this.mode3d = view(scene).wide && is3d(w.L.id) && scene.sys.game.renderer.type === Phaser.WEBGL && !/[?&]flat=1/.test(location.search);
    if (this.mode3d) w.arena3d(this.rm3.RW, this.rm3.RD, Renderer.Y0);
    this.hudCam = scene.cameras.add(0, 0, W, H);
    if (this.mode3d) this.init3d();
    this.addW = addW;
    this.layout();
    const gfx = (depth: number, add: typeof addW) => { const g = scene.add.graphics().setDepth(depth); add(g); return g; };
    this.floorImg = new ImgPool(scene, 1, addW);
    this.gPeople = new Painter(gfx(2, addW));
    this.hdHead = new HdPool(scene, 2.3, addW); this.hdMos = new HdPool(scene, 8.5, addW);
    softTex(scene); this.billSh = new HdPool(scene, 14, addH); this.bill = new HdPool(scene, 15, addH); this.billP = new HdPool(scene, 14.5, addH);   // niveau 3D : moustique debout, hors déformation
    this.gArms = new Painter(gfx(2.4, addW));
    this.gDark = gfx(3, addW);
    this.gStand = new Painter(gfx(4, addW));
    this.gTorch = gfx(5, addW);
    this.gOver = new Painter(gfx(6, addW));
    this.overImg = new ImgPool(scene, 7, addW);
    this.overTxt = new TxtPool(scene, 7.5, addW);
    this.gMos = new Painter(gfx(8, addW));
    this.mosImg = new ImgPool(scene, 8.5, addW);
    this.gThrow = new Painter(gfx(9, addW));
    this.throwImg = new ImgPool(scene, 9.5, addW);
    this.fxTxt = new TxtPool(scene, 10, addW);
    this.gHud = new Painter(gfx(20, addH));
    this.hudImg = new ImgPool(scene, 21, addH);
    this.hudTxt = new TxtPool(scene, 22, addH);
    this.loadLights();
  }

  /** Charge les cartes de lumière du niveau, s'il en a (sinon : le voile de nuit uniforme). */
  private loadLights() {
    const L = this.w.L, n = LIGHTMAPS[L.id], sc = this.scene;
    if (this.mode3d) return;
    if (!n || L.day || /[?&]nolight=1/.test(location.search)) return;
    const keys = Array.from({ length: n }, (_, i) => `light_${L.id}_${i}`);
    const make = () => {
      if (!sc.sys.isActive() || this.lit) return;
      const rooms = this.w.plan ? this.w.plan.rooms : [{ x0: 0, y0: 0 }];
      this.lit = keys.map((k, i) => {
        const m = sc.add.image(rooms[i].x0, rooms[i].y0, k + '_m').setOrigin(0).setDepth(3).setBlendMode(Phaser.BlendModes.MULTIPLY);
        const a = sc.add.image(rooms[i].x0, rooms[i].y0, k + '_a').setOrigin(0).setDepth(3.05).setBlendMode(Phaser.BlendModes.ADD);
        this.addW(m); this.addW(a); return { m, a };
      });
    };
    const names = keys.flatMap(k => [k + '_m', k + '_a']).filter(t => !sc.textures.exists(t));
    if (!names.length) { make(); return; }
    // Balises <img> plutôt que le chargeur Phaser (XHR) : certains hébergeurs (page partagée,
    // WebView) bloquent les requêtes XHR. En dernier recours : copie intégrée en base64.
    const img = (src: string) => new Promise<HTMLImageElement>((ok, ko) => {
      const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = src;
    });
    const add = (t: string, im: HTMLImageElement) => { if (!sc.textures.exists(t)) sc.textures.addImage(t, im); };
    Promise.all(names.map(t => img(`light/${t.slice(6)}.png`).then(im => add(t, im))))
      .catch(() => import('../data/lightmapsData').then(({ default: D }) =>
        Promise.all(names.filter(t => !sc.textures.exists(t)).map(t => img('data:image/png;base64,' + D[t.slice(6)]).then(im => add(t, im))))))
      .then(make)
      .catch(e => console.warn('[lumière] cartes indisponibles', e));
  }

  destroy() {
    const cm = this.scene.cameras;
    cm.remove(this.hudCam);
    if (this.mode3d) {
      this.mode3d = false;
      try { if (this.addedH) this.scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, this.addedH); } catch { /* idem */ }
      this.addedH = null; const bc = this.bgCam; this.bgCam = null;
      try { if (bc) cm.remove(bc); cm.main?.resetPostPipeline(true); } catch { /* la scène se ferme : les caméras sont peut-être déjà détruites */ }
      try { this.r3d?.destroy(); } catch { /* idem */ }
      this.r3d = null;
    }
  }

  /* ================= Décor 3D (niveau 1-1, paysage) ================= */
  private init3d() {
    const sc = this.scene, v = view(sc), main = sc.cameras.main;
    const bg = this.bgCam = sc.cameras.add(0, 0, v.VW, v.VH);
    const cs = sc.cameras.cameras; cs.splice(cs.indexOf(bg), 1); cs.unshift(bg);   // le fond se dessine avant le monde
    this.bgImg = null; this.makeBg(v);
    this.addedH = (o: Phaser.GameObjects.GameObject) => { if (o !== this.bgImg) this.bgCam?.ignore(o); };
    sc.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, this.addedH);   // (retiré à la fermeture : sinon, à la relance, l'ancien écouteur cache le nouveau fond)
    bg.ignore(sc.children.list.filter(o => o !== this.bgImg));
    const R = sc.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    if (!R.pipelines.getPostPipeline('Warp')) R.pipelines.addPostPipeline('Warp', WarpFX);
    main.resetPostPipeline(true); main.setPostPipeline('Warp');
    // (le module est déjà en cache à la relance : la scène n'est pas encore « active » quand il arrive)
    import('./room3d').then(m => { if (!this.mode3d || sc.sys.settings.status > Phaser.Scenes.RUNNING) return; this.rm3 = { RW: m.RW, RD: m.RD, PLANE_Y: m.PLANE_Y }; this.r3d = new m.Room3D(); this.makeBg(this.v); });
  }
  private makeBg(v: View) {
    const sc = this.scene, h = 380, w = Math.round(h * v.VW / v.VH), key = 'r3d_bg';
    if (!this.bgCanvas) this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = w; this.bgCanvas.height = h;
    this.r3d?.setSize(w, h);
    if (sc.textures.exists(key)) sc.textures.remove(key);
    this.bgTex = sc.textures.addCanvas(key, this.bgCanvas) as Phaser.Textures.CanvasTexture; this.bgTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (!this.bgImg) { this.bgImg = sc.add.image(0, 0, key).setOrigin(0).setDepth(0); sc.cameras.main.ignore(this.bgImg); this.hudCam.ignore(this.bgImg); }
    else this.bgImg.setTexture(key);
    this.bgImg.setDisplaySize(v.VW, v.VH);
    this.bgCam?.setSize(v.VW, v.VH);
  }
  private cam3d(shx: number, shy: number) {
    const w = this.w, v = this.v, cam = this.scene.cameras.main, r = this.r3d, Y0 = Renderer.Y0;
    if (!r || !this.bgCanvas || !this.bgTex) return;
    const now = performance.now(), dt = Math.min(0.05, this.t3 ? (now - this.t3) / 1000 : 0.016); this.t3 = now;
    r.frame(w.m.x, w.m.y - Y0, dt, this.litNow);
    // Le canvas WebGL de Three est copié tel quel dans la texture de Phaser (sans relecture des pixels).
    (this.scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer).canvasToTexture(r.canvas, this.bgTex.source[0].glTexture, true, false);
    // Fenêtre 2D : la caméra de Phaser regarde de dessus la zone du sol visible par la caméra 3D.
    const fp = r.footprint(this.rm3.PLANE_Y), bw = fp.x1 - fp.x0, bh = fp.z1 - fp.z0;
    const z3 = Math.min(v.VW / bw, v.VH / bh), cx = (fp.x0 + fp.x1) / 2, cz = (fp.z0 + fp.z1) / 2;
    cam.setZoom(z3).centerOn(cx + shx, cz + Y0 + shy);
    const fx = cam.getPostPipeline('Warp') as WarpFX | undefined;
    if (fx) { fx.inv.set(r.invViewProj()); fx.planeY = this.rm3.PLANE_Y; fx.win = [cx - v.VW / (2 * z3), cz - v.VH / (2 * z3), v.VW / z3, v.VH / z3]; fx.flip = 1; }
  }

  /** Adapte tout à la taille de l'écran : caméras, décor, limites de vol, HUD. */
  layout() {
    const v = this.v = view(this.scene), w = this.w;
    this.scene.cameras.main.setSize(v.VW, v.VH);
    this.hudCam.setSize(v.VW, v.VH);
    // Pièces fermées : sur grand écran, le moustique reste entre les murs.
    const closed = INDOOR.has(w.L.scene);
    this.bg?.destroy();
    this.wv = v;
    if (w.plan) {
      const pl = w.plan;
      // Souris : vue d'ensemble si le plan tient à une taille lisible, sinon la caméra suit aussi.
      // Jeu pensé pour le mobile : la caméra suit toujours le moustique, sans zoom.
      this.follow = true;
      this.zoom = 1;
      this.scene.cameras.main.setZoom(this.zoom).setBackgroundColor(0x0b0d1a);
      this.camInit = false;
      this.bg = bakeMap(this.scene, w, pl).setDepth(0); this.addW(this.bg);
    } else if (this.mode3d) {
      this.wv = v; this.camYInit = false; this.roomZoom = 1;
      w.bounds = { x0: 0, y0: 0, x1: this.rm3.RW, y1: Renderer.Y0 + this.rm3.RD };
      if (this.bgImg) this.makeBg(v);
    } else {
      // Zoom de caméra (prototype « vue rapprochée ») : la pièce est plus grande que l'écran, la caméra suit le moustique en x et en y.
      const zp = /[?&]zoom=([\d.]+)/.exec(location.search);
      this.roomZoom = v.wide && ZOOM_SCENES.has(w.L.scene) ? (zp ? Math.max(1, Math.min(3, +zp[1])) : 1) : 1;
      this.scene.cameras.main.setZoom(this.roomZoom);
      // Paysage : la pièce (600 × 960) est plus haute que l'écran ; on peint toute la hauteur et la caméra suit.
      const wv = this.wv = v.wide ? { ...v, y0: Math.min(v.y0, -100), y1: Math.max(v.y1, H + 40) } : v;
      if (wv !== v) { wv.VH = wv.y1 - wv.y0; wv.OY = -wv.y0; }
      this.camYInit = false;
      w.bounds = { x0: closed ? Math.max(v.x0, 4) : v.x0, y0: v.wide ? -90 : v.y0, x1: closed ? Math.min(v.x1, W - 4) : v.x1, y1: v.wide ? H + 20 : v.y1 };
      this.bg = bakeBackground(this.scene, w, wv).setDepth(0); this.addW(this.bg);
    }
    // HUD : en haut, bords gauche/droit de l'écran ; bouton PIQUER en bas à droite
    this.wide = v.wide;
    if (this.wide) {
      // Paysage : pause à gauche, son à droite, dans la barre ; pouce droit = PIQUER + DARD.
      HOME.x = 34; HOME.y = 31; MUTE.x = v.VW - 34; MUTE.y = 31;
      BTN.x = v.VW - 84; BTN.y = v.VH - 82; DASH.x = v.VW - 212; DASH.y = v.VH - 66;
    } else {
      HOME.x = v.VW - 82; MUTE.x = v.VW - 34; HOME.y = MUTE.y = 118;
      BTN.x = v.VW - 88; BTN.y = v.VH - 92; DASH.x = v.VW - 222; DASH.y = v.VH - 64;
    }
    BOOST_BTN.length = 0;
    if (!w.L.infinite && !w.L.epidemic && !w.brawl) LIVE.filter(b => isUnlocked(b.id)).forEach((b, i) => BOOST_BTN.push(this.wide ? { id: b.id, x: v.VW - 200 - i * 74, y: v.VH - 46, r: 30 } : { id: b.id, x: 52 + i * 80, y: v.VH - 62, r: 32 }));
  }

  /* ================= Frame ================= */
  draw() {
    const w = this.w, cam = this.scene.cameras.main;
    const s = w.shake > 0.5 ? w.shake : 0, v = this.v;
    const sh = () => (s ? Math.round(rand(-s, s)) : 0);
    if (this.mode3d) this.cam3d(sh(), sh());
    else if (w.plan) this.moveCam(sh(), sh());
    else if (this.wide) {
      // Paysage : la caméra suit le moustique en hauteur, sous la barre du HUD.
      const z = this.roomZoom, wv = this.wv;
      if (z > 1) {
        // Vue rapprochée : la caméra suit le moustique dans les deux axes et reste entre les murs de la pièce.
        const VW = v.VW / z, VH = v.VH / z, top = this.hudTop / z, m = w.m;
        const lo = -24, hi = W + 24, fitX = hi - lo <= VW;
        const tx = fitX ? (lo + hi - VW) / 2 : clamp(m.x - VW / 2, lo, hi - VW);
        const ty = clamp(m.y - top - (VH - top) / 2, wv.y0, wv.y1 - VH);
        if (!this.camYInit) { this.camYInit = true; this.camYs = ty; this.camXs = tx; }
        this.camYs += (ty - this.camYs) * 0.15; this.camXs += (tx - this.camXs) * 0.15;
        cam.centerOn(Math.round(this.camXs + VW / 2) + sh(), Math.round(this.camYs + VH / 2) + sh());
      } else {
      const top = this.hudTop, ty = clamp(w.m.y - top - (v.VH - top) / 2, wv.y0, wv.y1 - v.VH);
      if (!this.camYInit) { this.camYInit = true; this.camYs = ty; }
      this.camYs += (ty - this.camYs) * 0.15;
      cam.setScroll(-v.OX + sh(), Math.round(this.camYs) + sh());
      }
    } else cam.setScroll(-v.OX + sh(), -v.OY + sh());

    for (const p of [this.floorImg, this.overImg, this.mosImg, this.throwImg, this.hudImg]) p.begin();
    for (const p of [this.overTxt, this.fxTxt, this.hudTxt]) p.begin();
    this.hdHead.begin(); this.hdMos.begin(); this.bill.begin(); this.billSh.begin(); this.billP.begin();
    for (const g of [this.gPeople, this.gArms, this.gStand, this.gOver, this.gMos, this.gThrow, this.gHud]) g.clear();
    this.gDark.clear(); this.gTorch.clear();

    for (const f of w.floor) this.item(this.floorImg, f.type, f.x, f.y, f.rot, 30, Math.min(1, f.life / 3) * 0.9);
    this.drawBaby();
    const ch = w.chest, chSkin = equipped('chest');
    if (ch) {
      // Préavis : le coffre tremble ; ouvert : il sautille un peu.
      const nx = w.chestNext(), warn = false, jig = ch.win > 0 ? Math.abs(Math.sin(w.t * 9)) * -3 : 0;
      drawChest(this.gPeople.g, ch.x + (warn ? jig : 0), ch.y + (ch.win > 0 ? jig : 0), 1.6, chSkin, ch.tier as Tier, ch.open, w.t);
      if (ch.open <= 0) this.drawChestLock(ch, nx, warn);
    }
    if (ch && ch.open <= 0 && ch.win > 0) this.drawChestStars(ch.x, ch.y, ch.tier as Tier, w.t);
    for (const p of w.people) if (!p.out) this.drawPerson(p);

    const lit = w.light > 0 ? Math.min(1, w.light / 0.4) * (w.light > 2.9 ? (Math.random() < 0.5 ? 0.6 : 1) : 1) : 0;
    const panne = w.boost.panne > 0, dark = Math.min(0.85, (w.L.day ? 0.08 : 0.5) + (panne ? 0.25 : 0));
    if (w.plan) {
      // Obscurité pièce par pièce : seule la pièce où quelqu'un a craqué s'allume.
      const pl = w.plan, P = MAP_PAD;
      this.gDark.fillStyle(C.night, dark).fillRect(-P, -P, pl.MW + 2 * P, GAP / 2 + P);
      pl.rooms.forEach((r, i) => {
        const on = i === w.lightRoom ? lit : 0, lm = this.lit?.[i];
        if (lm) { lm.m.setAlpha(1 - on); lm.a.setAlpha(1 - on); if (panne) this.gDark.fillStyle(C.night, 0.25 * (1 - on)).fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); }
        else this.gDark.fillStyle(C.night, dark * (1 - on)).fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
        if (on > 0) this.gDark.fillStyle(0xffe696, 0.12 * on).fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
      });
      this.drawDoors();
    } else {
      const wv = this.wv, lm = this.lit?.[0], X0 = wv.x0 - 40, Y0 = wv.y0 - 40, X1 = wv.x1 + 40, Y1 = wv.y1 + 40;
      if (lm) {
        // La pièce prend sa carte de lumière ; ce qui dépasse (grand écran) garde le voile uniforme.
        lm.m.setAlpha(1 - lit); lm.a.setAlpha(1 - lit);
        const g = this.gDark.fillStyle(C.night, dark * (1 - lit));
        if (Y0 < 0) g.fillRect(X0, Y0, X1 - X0, -Y0);
        if (Y1 > H) g.fillRect(X0, H, X1 - X0, Y1 - H);
        if (X0 < 0) g.fillRect(X0, 0, -X0, H);
        if (X1 > W) g.fillRect(W, 0, X1 - W, H);
        if (panne) this.gDark.fillStyle(C.night, 0.25 * (1 - lit)).fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      } else this.gDark.fillStyle(C.night, dark * (1 - lit)).fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      if (lit > 0) this.gDark.fillStyle(0xffe696, 0.12 * lit).fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    }

    if (this.mode3d) { this.gDark.clear(); this.litNow = lit; }
    for (const p of w.people) if (p.pose !== 'lying' && !p.out && !(this.mode3d && this.r3d && p === w.people[0])) this.drawStanding(p);
    this.drawEnv();
    this.drawTorch();
    for (const p of w.people) if (!p.out) this.drawOverPerson(p);
    this.drawBabyOver();
    for (const q of w.parts) { const r = Math.max(3, Math.round(q.r)); this.gOver.rect(q.x - r / 2, q.y - r / 2, r, r, q.c, q.life / q.max); }
    {
      const m = w.m, cs = this.cos;
      cs.step(w.t, m.x, m.y, m.dead <= 0 && !m.bite);
      if (w.cracks > this.seenCracks && w.lastCrack) { const q = w.lastCrack; cs.crack(q.x, q.y); }
      if (w.bites > this.seenBites) cs.bite(m.x, m.y);
      this.seenCracks = w.cracks; this.seenBites = w.bites;
      cs.draw(this.gOver, this.fxTxt, w.t);
    }
    if (ch && ch.open > 0 && ch.items.length) {
      // Coffre ouvert mais contenu gardé secret : il ne se révèle qu'en fin de mission (si elle est réussie).
      const age = w.t - ch.at, inf = TIERS_INFO[ch.tier as Tier];
      if (age < 3.6) {
        const fade = age > 2.9 ? 1 - (age - 2.9) / 0.7 : 1, pop = Math.min(1, age / 0.25), cx = clamp(ch.x, 150, (w.plan ? w.plan.MW : W) - 150), top = ch.y - 150;
        this.gOver.rrect(cx - 140, top - 20 + (1 - pop) * 20, 280, 96, 14, 0x0c0a1c, 0.85 * fade);
        this.fxTxt.get(inf.name.toUpperCase() + ' !', cx, top + 2, 19, inf.css, { alpha: fade });
        for (let i = 0; i < 3; i++) {
          const k = Math.min(1, Math.max(0, (age - 0.2 - i * 0.18) / 0.25)), bob = Math.sin(w.t * 6 + i * 1.7) * 4;
          if (k > 0) this.fxTxt.get('?', cx - 46 + i * 46, top + 36 + bob + (1 - k) * 20, 30, '#ffd166', { alpha: k * fade });
        }
        this.fxTxt.get('Surprise en fin de mission !', cx, top + 64, 13, '#c9c4bb', { alpha: fade });
      }
    }
    if (ch && ch.open <= 0) {
      // Scintillement visible même dans le noir, et anneau d'ouverture.
      const k = (w.t % 1.6) / 1.6, a = Math.sin(k * Math.PI);
      this.gOver.rect(ch.x + 16 - 1, ch.y - 30 - 6 * a, 3, 12 * a, 0xfff6c8, a); this.gOver.rect(ch.x + 16 - 6 * a, ch.y - 25, 12 * a, 3, 0xfff6c8, a);
      if (ch.opening) this.gMos.ring(ch.x, ch.y - 4, 44, 6, 0xffd166, 1, 0, 0, Math.PI * 2 * Math.min(1, ch.t / 1.1));
    }
    if (w.brawl) this.drawBrawl();
    this.drawMos();
    this.drawThrows();
    if (w.boost.trompe > 0 && w.m.dead <= 0) { const k = 0.5 + 0.5 * Math.sin(w.t * 18); this.gThrow.ring(w.m.x, w.m.y, 30 + k * 6, 3, 0xffb36e, 0.7); }
    const tx0 = w.plan ? 90 : v.x0 + 90, tx1 = w.plan ? w.plan.MW - 90 : v.x1 - 90;
    for (const t of w.texts) this.fxTxt.get(t.t, clamp(t.x, tx0, tx1), t.y, t.big ? 26 : 17, t.c, { alpha: Math.min(1, t.life / t.max * 2) });
    if (lit > 0 && !w.L.day) {
      const r0 = w.plan ? w.plan.rooms[Math.max(0, w.lightRoom)] : { x0: 0, y0: 0 };
      this.fxTxt.get(w.plan ? 'LUMIÈRE ! Change de pièce !' : 'LUMIÈRE ! Cache-toi !', r0.x0 + 316, r0.y0 + 180, 20, T.lamp);
      this.overImg.get('bulb', r0.x0 + (w.plan ? 140 : 170), r0.y0 + 180, 1);
    }
    this.drawHUD();

    for (const p of [this.floorImg, this.overImg, this.mosImg, this.throwImg, this.hudImg, this.hdHead, this.hdMos, this.bill, this.billSh, this.billP]) p.end();
    for (const p of [this.overTxt, this.fxTxt, this.hudTxt]) p.end();
  }

  /* ================= Objets ================= */
  private item(pool: ImgPool, type: string, x: number, y: number, rot: number, size: number, alpha = 1) {
    const tex = this.scene.textures.get(type).getSourceImage() as HTMLCanvasElement;
    const k = size / Math.max(tex.width, tex.height);
    return pool.get(type, x, y, k, rot, alpha);
  }

  /* ================= Dormeurs allongés ================= */
  private drawPerson(p: Person) {
    const P = this.gPeople, w = this.w, d = p.dir, g = w.geo(p);
    if (this.mode3d && this.r3d && p === w.people[0] && p.seat === undefined && p.furn !== 'towel') { if (p.pose !== 'lying') this.gerard3d(p, null, p.state === 'rage', 0); else this.drawLying(p); return; }
    if (p.pose !== 'lying' && (p.seat !== undefined || p.furn === 'towel')) return;
    if (p.pose !== 'lying') {
      const hx0 = p.x - 88 * d, a1 = p.x + 5 * d, a2 = p.x + 118 * d;
      P.box(Math.min(a1, a2), p.y - 40, Math.abs(a2 - a1), 80, 24, p.blanket);
      for (const o of [-14, 6, 24]) P.line(a1 + 10 * d, p.y + o, a2 - 10 * d, p.y + o - 6, 3, 0x000000, 0.18);
      P.circle(hx0, p.y, 22, 0x000000, 0.25);
      return;
    }
    this.drawLying(p);
  }

  /** Visage HD (Pixel Lab) : seulement la tête ; le corps garde son dessin et sa physique d'origine. `?nohd=1` le désactive. */
  private hdKit(p: Person) { return p.name === 'Mamie Jo' && !/[?&]nohd=1/.test(location.search); }

  /** Corps animés (ressorts + IK), un par dormeur — voir body.ts. */
  private bodies = new WeakMap<Person, BodySim>();
  private body(p: Person) { let b = this.bodies.get(p); if (!b) this.bodies.set(p, b = new BodySim(p)); return b; }

  /** Membre : ombre douce puis os 1 (manche) et os 2 (peau), sans contour (même style que le reste du corps). */
  private limb(P: Painter, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w1: number, w2: number, c1: number, c2: number) {
    P.line(x0 + 2, y0 + 3, x1 + 2, y1 + 3, w1, 0x000000, 0.18); P.line(x1 + 2, y1 + 3, x2 + 2, y2 + 3, w2, 0x000000, 0.18);
    P.line(x1, y1, x2, y2, w2, c2); P.line(x0, y0, x1, y1, w1, c1);
    P.circle(x1, y1, w1 / 2, c1);
  }
  /** Main vue de dessus : un poing au repos ; levée, elle grossit (plus près de la caméra) et ouvre les doigts. */
  private palm(P: Painter, x: number, y: number, ang: number, r: number, skin: number, lift: number, squash: number, shadow = true) {
    if (shadow && lift > 0.05) P.ellipse(x + 4, y + 10 * lift + 4, r * (1 + lift * 0.2), r * 0.8, 0x000000, 0.2 * Math.min(1, lift * 2));
    const yy = y - lift * 12, s = 1 + lift * 0.5 + squash * 0.35, R = r * s;
    P.circle(x, yy, R, skin);
    if (lift < 0.2 && squash < 0.05) return;
    const ca = Math.cos(ang), sa = Math.sin(ang), open = Math.min(1, Math.max(squash, (lift - 0.2) * 2));
    for (const o of [-0.5, 0, 0.5]) P.circle(x + ca * R * (0.7 + 0.35 * open) - sa * R * o, yy + sa * R * (0.7 + 0.35 * open) + ca * R * o, R * 0.4, skin);
    P.circle(x + sa * R * 0.85, yy - ca * R * 0.85, R * 0.36, skin);
    P.circle(x - ca * R * 0.2, yy - sa * R * 0.2 - R * 0.3, R * 0.35, 0xffffff, 0.12);
  }

  /** Niveau 3D : Gérard = sprites (lit, debout, lancer). Le lit est dessiné par code d'animation, jamais en double avec le personnage debout. */
  private gerard3d(p: Person, B: ReturnType<BodySim['stepLying']> | null, rage: boolean, br: number) {
    const r3 = this.r3d!, v = this.v, Y0 = Renderer.Y0, w = this.w, t = w.t, d = p.dir, tx = this.scene.textures, A = this.gAn;
    const dt = Math.min(0.1, Math.max(0, t - A.t)); A.t = t;
    const proj = (x: number, h: number, y: number) => { const c = r3.project(x, h, y - Y0), c1 = r3.project(x + 100, h, y - Y0); return { x: c.x * v.VW, y: c.y * v.VH, ppu: Math.abs(c1.x - c.x) * v.VW / 100 }; };
    const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
    const fx = p.x - 88 * d, fy = p.y, th = p.throwing, hd = p.hand;
    // Il lance depuis le lit (la logique du jeu ne le lève pas toujours) : visuellement il se lève, lance, puis se recouche.
    if (p.pose === 'lying') A.vs = Math.max(0, Math.min(0.3, A.vs + ((th || A.swing > 0) ? dt : -dt))); else A.vs = 0;
    const virt = p.pose === 'lying' && A.vs > 0, pose = virt ? 'virt' : p.pose;
    if (A.prevTh && !th && (pose === 'standing' || virt)) A.swing = 0.36;
    A.prevTh = !!th; if (A.swing > 0) A.swing -= dt;

    // ---- Lit : image selon la pose (rien d'autre ne dessine Gérard quand il est couché).
    const bp = proj(fx + 6, 38, fy), bk = (W: number) => (W * bp.ppu) / 256, bs = bk(346);
    const bed = (key: string, al = 1, tint = 0xffffff, sy = 1, q = 0) => {
      if (!tx.exists(key)) return;
      this.billP.get(key, bp.x + q, bp.y, -0.5, bs, bs * sy, al, 0.395, 0.36).setTint(tint);
    };
    let standA = 0;
    if (pose === 'lying') {
      const LY = [5, 6, 7, 8, 9, 11], target = p.state === 'sleep' ? LY.length - 1 : 0;
      A.li += Math.sign(target - A.li) * Math.min(Math.abs(target - A.li), 9 * dt);
      const f = LY[Math.round(A.li)], flinch = B ? B.flinch > 0.25 : false, q = rage ? Math.sin(t * 45) * 1.5 : 0;
      bed('gb' + f, 1, flinch ? 0xffd2d2 : 0xffffff, 1 + (p.state === 'sleep' ? br * 0.012 : 0), q);
    } else if (pose === 'rising' || pose === 'virt') {
      const u = pose === 'virt' ? clamp01(A.vs / 0.3) : clamp01(p.poseT / 0.45), fade = clamp01((u - 0.65) / 0.35);
      A.li = 0;
      if (fade >= 0.5) { bed('gbE'); standA = 1; } else { bed('gb' + [5, 4, 3][Math.min(2, Math.floor(u / 0.22))]); standA = 0; } // coupe franche : jamais deux Gérard à l'écran
    } else if (pose === 'lowering') {
      const u = clamp01(p.poseT / 0.45), fade = clamp01(u / 0.3);
      A.li = 0;
      if (fade < 0.5) { bed('gbE'); standA = 1; } else { bed('gb' + [3, 4, 5][Math.min(2, Math.floor((u - 0.3) / 0.24))]); standA = 0; }
    } else { bed('gbE'); standA = 1; }
    if (pose === 'lying' && hd && B && !this.scene.textures.exists('gerard_slap')) {
      const sp = (x: number, y: number, h: number): [number, number] => { const o = r3.project(x, h, y - Y0); return [o.x * v.VW, o.y * v.VH]; };
      const PY = this.rm3.PLANE_Y, a1 = B.a1, P = this.gHud, pj = 0x9fb8dc, w1 = 14 * bp.ppu * 1.15, w2 = 12 * bp.ppu * 1.15;
      const s0 = sp(B.sh.x, B.sh.y, PY - 4), e0 = sp(a1.ex, a1.ey, PY), h0 = sp(a1.hx, a1.hy, PY + B.lift * 4);
      this.limb(P, s0[0], s0[1], e0[0], e0[1], h0[0], h0[1], w1, w2, pj, p.skin);
      this.palm(P, h0[0], h0[1], Math.atan2(h0[1] - e0[1], h0[0] - e0[0]), 9 * bp.ppu * 1.15, p.skin, B.lift, B.squash);
    }
    A.head = null; A.off = null;
    if (standA <= 0.01 || pose === 'lying') return;

    // ---- Debout : image selon l'action (idée : un seul bras visible à la fois, c'est le sprite qui le porte).
    const us0 = w.upSpot(p), spx = virt ? us0.x : p.sx, spy = virt ? us0.y : p.sy, fce = virt ? Math.atan2(w.m.y - spy, w.m.x - spx) : p.face;
    const sp0 = proj(spx, 0.5, spy), cf = Math.cos(fce);
    // Point du sol « à côté du lit » (repère de l'image du lit, tourné comme elle) : c'est là que Gérard se lève ; ses déplacements s'y ajoutent.
    { const us = w.upSpot(p), u0 = proj(us.x, 0.5, us.y), cs = Math.cos(-0.5), sn = Math.sin(-0.5), dx = (90 - 101) * bs, dy = (205 - 92) * bs;
      const ox = bp.x + dx * cs - dy * sn - u0.x, oy = bp.y + dx * sn + dy * cs - u0.y;
      sp0.x += ox; sp0.y += oy; A.off = [ox, oy, 205 * sp0.ppu]; }
    if (cf < -0.2) A.left = true; else if (cf > 0.2) A.left = false;
    const moving = Math.hypot(p.vx, p.vy) > 25;
    let key = 'gi' + (Math.floor(t * (moving ? 13 : 8)) % 7), throwF = false;
    if (th || (hd && hd.phase === 'wind')) { const kk = th ? th.t / th.wind : hd!.t / hd!.wind; key = kk < 0.55 ? 'gt0' : 'gt1'; throwF = true; }
    else if (hd) { key = 'gt' + (2 + Math.min(2, Math.floor((hd.t / 0.35) * 3))); throwF = true; }
    else if (A.swing > 0) { key = 'gt' + (2 + Math.min(2, Math.floor((0.36 - A.swing) / 0.08))); throwF = true; }
    if (!tx.exists(key)) return;
    const o = SPR_O[key] ?? [0.5, 0.9], k = (240 * sp0.ppu) / 186 * (throwF ? 1.44 : 1);
    const sx = (throwF ? (A.left ? -1 : 1) : (A.left ? 1 : -1)) * k;
    const bob = moving ? Math.abs(Math.sin(t * 14)) * 4 * sp0.ppu : 0, q = rage ? Math.sin(t * 45) * 1.5 : 0;
    A.head = [sp0.x, sp0.y - bob - 240 * sp0.ppu]; A.hand = [sp0.x + (A.left ? -1 : 1) * 50 * sp0.ppu, sp0.y - bob - 150 * sp0.ppu];
    const sw = 70 * sp0.ppu;
    this.billSh.get('ch_glow', sp0.x, sp0.y, 0, sw / 128, sw * 0.32 / 128, 0.55 * standA).setTint(0x000000);
    this.billP.get(key, sp0.x + q, sp0.y - bob, moving ? Math.sin(t * 14) * 0.03 : 0, sx, k, standA, o[0], o[1]).clearTint();
  }

  private drawLying(p: Person) {
    const P = this.gPeople, w = this.w, d = p.dir, g = w.geo(p), B = this.body(p).stepLying(p, w), t = w.t;
    const ex0 = clamp(p.exposedT / 0.3, 0, 1), pj = p.pj || 0xe7e2f5, rage = p.state === 'rage';
    const qx = Math.sin(t * 53) * 2.5 * B.quiver, qy = Math.cos(t * 47) * 2 * B.quiver, lx = B.lean.x * 0.5, ly = B.lean.y * 0.5;
    const br = B.breath, chest = p.state === 'sleep' ? 3.5 : 2;
    if (this.mode3d && this.r3d && p === w.people[0]) { this.gerard3d(p, B, rage, br); return; }
    const spr = topBed(p, w.L.scene), A = spr ? this.gArms : P, K = 1.17 * (1 + Math.max(0, br) * 0.006);

    // --- Bras lointain (côté −y) : dessiné AVANT la couverture, seule la main dépasse au repos.
    // Bras lointain : reste sous la couverture, ne sort que pour s'agiter en rage.
    if (rage && !spr) {
      const a2 = B.a2, f2 = Math.atan2(a2.hy - a2.ey, a2.hx - a2.ex);
      this.limb(A, B.sh2.x, B.sh2.y, a2.ex, a2.ey, a2.hx, a2.hy, 13, 12, pj, p.skin);
      this.palm(A, a2.hx, a2.hy, f2, 8, p.skin, 0.3, 0, false);
    }

    if (spr) { // le lit, la couverture et le dormeur : un seul sprite, centré sur le lit (tête côté oreiller)
      this.hdHead.get('gTop', p.x + qx, p.y + qy, -d * Math.PI / 2, K);
      if (ex0 > 0) { // couverture repoussée : torse en pyjama par-dessus le sprite, drap jaune ramené sur le bas du corps
        const t1 = g.hx + 18 * d + lx, t2 = p.x + 40 * d + lx;
        A.box(Math.min(t1, t2), p.y - 34 - br * 1.5 + ly, Math.abs(t2 - t1), 68 + br * 3, 16, pj);
        A.ellipse((t1 + t2) / 2 + 8 * d, p.y + ly, Math.abs(t2 - t1) / 3, 18 + br * 2, p.skin);
        const c1 = p.x + 40 * d, c2 = p.x + 118 * d;
        A.rrect(Math.min(c1, c2), p.y - 56, Math.abs(c2 - c1), 112, 12, 0xf2c230);
        A.rect(Math.min(c1, c2) + 4, p.y - 50, Math.abs(c2 - c1) - 8, 5, 0xffffff, 0.2);
      }
    }
    // --- Torse découvert (canicule, lancer…) : haut de pyjama + ventre, qui gonfle avec la respiration.
    if (!spr && ex0 > 0) {
      const t1 = g.hx + 18 * d + lx, t2 = p.x + 84 * d + lx;
      P.box(Math.min(t1, t2), p.y - 40 - br * chest * 0.5 + ly, Math.abs(t2 - t1), 80 + br * chest, 18, pj);
      const b1 = p.x - 48 * d + lx, b2 = p.x + 60 * d + lx, bh = 28 + br * chest;
      P.ellipse((b1 + b2) / 2, p.y - 8 + ly, Math.abs(b2 - b1) / 2, bh / 2 + 2, p.skin);
      P.rect(p.x + 8 * d - 2 + lx, p.y - 10 + ly, 3, 3, 0x000000, 0.35);
    }

    // --- Couverture : volume du buste (respire), bosses des pieds, plis qui bougent.
    if (!spr) {
    const bx1 = g.hx + 22 * d + ex0 * 136 * d + qx, bx2 = p.x + 116 * d + qx, bl = Math.min(bx1, bx2), bw = Math.abs(bx2 - bx1);
    const top = p.y - 46 + qy, hgt = 92, bag = p.furn === 'bag';
    const lumpX = bx1 + 40 * d, lumpRY = 51 + br * chest * 1.4, footX = p.x + 114 * d + qx;
    const showLump = ex0 < 0.5, showFeet = bw > 90;
    // contour
    P.rrect(bl - 2, top - 2, bw + 4, hgt + 4, (bag ? 36 : 14) + 2, INK);
    if (showLump) P.ellipse(lumpX + lx * 0.6, p.y + qy + ly * 0.4, 36, lumpRY + 2, INK);
    if (showFeet) for (const s of [-1, 1]) P.ellipse(footX, p.y + 18 * s + qy, 12, 16, INK);
    // remplissage
    P.rrect(bl, top, bw, hgt, bag ? 36 : 14, p.blanket);
    if (showLump) P.ellipse(lumpX + lx * 0.6, p.y + qy + ly * 0.4, 34, lumpRY, p.blanket);
    if (showFeet) for (const s of [-1, 1]) P.ellipse(footX, p.y + 18 * s + qy, 10, 14, p.blanket);
    // plis (ondulent légèrement avec le souffle)
    for (const [o, k] of [[-24, 0.5], [4, 0.35], [26, 0.6]] as const) {
      const xa = p.x - 10 * d + qx, xb = p.x + 40 * d + qx, xc = p.x + 84 * d + qx, yo = p.y + o + qy, wv = br * 2 * k;
      if ((xa - bl) * d < 0 && ex0 > 0) continue;
      P.line(xa, yo + wv, xb, yo - 5 + wv, 3, 0x000000, 0.16); P.line(xb, yo - 5 + wv, xc, yo + 2 - wv, 3, 0x000000, 0.13);
    }
    if (showLump) { P.ellipse(lumpX - 8 * d + lx * 0.6, p.y - 20 + qy, 13, 20, 0xffffff, 0.16); P.ellipse(lumpX + 12 * d + lx * 0.6, p.y + 24 + qy, 16, 14, 0x000000, 0.1); }
    P.rect(d > 0 ? bl + 6 : bl + bw - 18, top + 6, 12, 80, 0xffffff, 0.13);
    P.rect(bl + 6, top + 76, bw - 12, 6, 0x000000, 0.15);
    // revers du drap près du cou
    if (ex0 < 1) { P.rrect(Math.min(bx1, bx1 + 14 * d), top + 2, 14, hgt - 4, 6, 0xffffff, 0.22); }
    if (ex0 > 0) { P.line(bx1, p.y - 42, bx1 + 9 * d, p.y, 3, 0x000000, 0.22); P.line(bx1 + 9 * d, p.y, bx1, p.y + 42, 3, 0x000000, 0.22); }
    }

    // --- Bras proche : manche de pyjama puis avant-bras, main qui se lève, vise et s'abat.
    const a1 = B.a1, f1 = Math.atan2(a1.hy - a1.ey, a1.hx - a1.ex), hand = p.hand;
    if (!spr) {
      this.limb(A, B.sh.x, B.sh.y, a1.ex, a1.ey, a1.hx, a1.hy - B.lift * 6, 14, 12, pj, p.skin);
      this.palm(A, a1.hx, a1.hy, f1, 9, p.skin, B.lift, B.squash);
    }
    if (spr && hand) this.palm(A, a1.hx, a1.hy, f1, 9, p.skin, B.lift, B.squash); // sprite : aucun bras dessiné, seulement la main qui claque
    if (B.scratch2 && !spr) { // l'autre main sort et frotte le bras piqué
      const a2 = B.a2, f2 = Math.atan2(a2.hy - a2.ey, a2.hx - a2.ex);
      this.limb(A, B.sh2.x, B.sh2.y, a2.ex, a2.ey, a2.hx, a2.hy, 13, 12, pj, p.skin);
      this.palm(A, a2.hx, a2.hy, f2, 9, p.skin, 0.12, 0, false);
    }
    if (hand && hand.phase === 'wind') { // traînée de vitesse quand la main s'emballe
      const v = Math.hypot(this.body(p).hand.vx, this.body(p).hand.vy);
      if (v > 260) for (let k = 1; k <= 3; k++) P.circle(a1.hx - this.body(p).hand.vx * 0.012 * k, a1.hy - B.lift * 12 - this.body(p).hand.vy * 0.012 * k, 10 - k * 2, 0xffffff, 0.18);
    }

    // --- Tête : roule, sursaute, regarde le moustique.
    const ox = B.head.x + lx * 0.8, oy = B.head.y + ly * 0.8, hx = g.hx + ox, hy = g.hy + oy, e1y = g.e1y + oy, e2y = g.e2y + oy, eX = g.e1x + ox;
    const hd = this.hdKit(p), Q = hd ? this.gArms : P;
    if (spr) { // visage du sprite : yeux fermés d'origine ; on les remplace quand il est éveillé, ça pique ou il est en rage
      const awake = p.state !== 'sleep', hurt = B.flinch > 0.25;
      if (awake || hurt) {
        const ex2 = (u: number, v: number) => [p.x + qx + d * v * K, p.y + qy - d * u * K] as const;
        for (const u of [-7, 10]) {
          const [x, y] = ex2(u, -46);
          A.ellipse(x, y, 7.5, 5, 0xe5ad8d); // peau par-dessus la paupière dessinée
          if (hurt && !rage) { A.line(x - 4, y - 4, x + 4, y + 4, 2.5, 0x3a2a25); A.line(x + 4, y - 4, x - 4, y + 4, 2.5, 0x3a2a25); }
          else {
            A.circle(x, y, rage ? 5 : 4.5 + B.flinch * 1.5, 0xffffff);
            const m = w.m, a = Math.atan2(m.y - y, m.x - x);
            A.rect(x + Math.cos(a) * 2 - 1.5, y + Math.sin(a) * 2 - 1.5, 3.4, 3.4, 0x111111);
            if (rage || hand) { const [bx, by] = ex2(u + (u < 0 ? 2 : -2), -53); A.line(bx - 6, by + (u < 0 ? -3 : 3) * d, bx + 6, by + (u < 0 ? 3 : -3) * d, 2.5, 0x2a1a16); }
          }
        }
        if (rage) { const [mx, my] = ex2(1.5, -22); A.ellipse(mx, my, 4, 3, 0x7a2a2a); }
        if (rage || hurt) A.ellipse(p.x + qx + d * -46 * K, p.y + qy, 24, 26, 0xff4a4a, rage ? 0.16 : 0.1);
      }
    } else     if (hd) { // tête HD (sprite Pixel Lab) : même position, même ressort, même sursaut que le dessin d'origine
      const rot = -d * Math.PI / 2, K = 0.5;
      P.ellipse(hx + 3, hy + 5, 29, 29, 0x000000, 0.16);
      let tilt = Math.sin(t * 0.7) * 0.02;
      if (p.state !== 'sleep') { const a = Math.atan2(w.m.y - hy, w.m.x - hx) - rot; tilt = Math.sin(a) * 0.18 * -d; }
      tilt += B.flinch * Math.sin(t * 55) * 0.07 + (rage ? Math.sin(t * 40) * 0.03 : 0);
      const key = rage ? 'head_rage' : B.flinch > 0.25 ? 'head_pain' : p.state === 'sleep' ? 'head_sleep' : 'head_open';
      this.hdHead.get('mm_' + key, hx - 2 * d, hy, rot + tilt, K);
    } else {
    P.circle(eX, e1y, 9, INK); P.circle(eX, e2y, 9, INK);
      P.circle(eX, e1y, 7, p.skin); P.circle(eX, e2y, 7, p.skin);
      P.circle(hx - 8 * d, hy, 28, INK); P.circle(hx - 8 * d, hy, 26, p.hair);
      P.circle(hx + 3 * d, hy, 22, rage ? 0xe8726a : p.skin);
      P.circle(hx + 6 * d, hy - 9, 6, 0xffffff, 0.12);
      const ex = hx;
      if (p.state === 'sleep') {
        if (B.flinch > 0.25) for (const s of [-8, 8]) { P.line(ex - 3 * d, hy + s - 4, ex + 3 * d, hy + s, 3, 0x3a2a25); P.line(ex + 3 * d, hy + s, ex - 3 * d, hy + s + 4, 3, 0x3a2a25); }
        else for (const s of [-8, 8]) { P.rect(ex - 1, hy + s - 4, 3, 9, 0x3a2a25); P.rect(ex + 2 * d - 1, hy + s - 4, 3, 3, 0x3a2a25); P.rect(ex + 2 * d - 1, hy + s + 3, 3, 3, 0x3a2a25); }
        const mo = 2.5 + Math.max(0, br) * 1.5 + B.flinch * 3;
        P.ellipse(hx + 14 * d, hy, mo * 0.8, mo, 0x9a5a50);
      } else {
        const m = w.m, wide = 6 + B.flinch * 2;
        for (const s of [-8, 8]) {
          P.circle(ex, hy + s, wide, 0xffffff);
          const a = Math.atan2(m.y - (hy + s), m.x - ex);
          P.rect(ex + Math.cos(a) * 2.5 - 2, hy + s + Math.sin(a) * 2.5 - 2, 5, 5, 0x111111);
        }
        if (rage || hand) for (const s of [-8, 8]) P.line(ex - 8 * d, hy + s - 6 * Math.sign(s), ex - 6 * d, hy + s + 5 * Math.sign(s), 3, 0x2a1a16);
        P.ellipse(hx + 14 * d, hy, rage ? 6 : 3 + B.flinch * 2, rage ? 8 : 5 + B.flinch * 2, 0x5a2020);
      }
    }
    if (p.headset > 0) {
      const tilt = p.headset === 1 ? 8 : 0, cx = hx - 4 * d + tilt * d, cy = hy;
      Q.shape(cx - 31, cy - 31, cx + 31, cy + 31, (x, y) => { const r = Math.hypot(x - cx, y - cy); return r >= 24 && r <= 30 && (x - cx) * d <= 0; }, 0x222034);
      for (const [ex2, ey2] of [[eX, e1y - 2], [eX, e2y + 2]]) { Q.circle(ex2 + tilt * d, ey2, 11, 0xe53950); Q.circle(ex2 + tilt * d, ey2, 5, 0x222034); }
    }
    // Main qui gratte la joue : repassée devant la tête.
    if (B.faceScratch && !spr) { this.limb(Q, B.sh.x, B.sh.y, a1.ex, a1.ey, a1.hx, a1.hy - B.lift * 6, 14, 12, pj, p.skin); this.palm(Q, a1.hx, a1.hy, f1, 9, p.skin, B.lift, 0); }
    // Rougeur qui pique, là où on a été piqué.
    if (p.itch > 0 && !hand) {
      const ix = p.x + (p.itchX ?? 10 * d), iy = p.y + (p.itchY ?? 4);
      for (let i = 0; i < 3; i++) P.rect(ix + (-14 + i * 14) * d - 3, iy - 14 + Math.sin(t * 30 + i) * 3, 6, 6, 0xe0525f);
    }
  }

  /* ================= Dormeurs debout (vue de dessus) ================= */
  private standSims = new WeakMap<object, BodySim>();
  private drawStanding(p: Person, key: object = p) {
    const S = this.gStand, rage = p.state === 'rage';
    let sim = this.standSims.get(key); if (!sim) this.standSims.set(key, sim = new BodySim(p));
    const B = sim.stepStanding(p, this.w), t = this.w.t, f = B.face;
    let k = 1;
    if (p.pose === 'rising') k = 0.75 + 0.25 * Math.min(1, p.poseT / 0.45);
    if (p.pose === 'lowering') k = 1 - 0.25 * Math.min(1, p.poseT / 0.45);
    // Classe : élèves à l'échelle des pupitres (rendu seulement) ; ils reprennent leur taille en se levant.
    if (p.seat !== undefined && this.w.L.scene === 'classroom') {
      const SK = 0.6, u = Math.min(1, p.poseT / 0.45);
      k *= p.pose === 'seated' ? SK : p.pose === 'rising' ? SK + (1 - SK) * u : p.pose === 'lowering' ? 1 - (1 - SK) * u : 1;
    }
    const shk = rage ? Math.sin(t * 45) * 2 : 0, lean = B.squash * 6 + B.move * 3;
    // Repère du bassin (jambes) et repère du buste, qui se tord légèrement à chaque pas (balancier épaules/hanches).
    const mk = (ang: number, sc: number) => { const c = Math.cos(ang), s2 = Math.sin(ang); return (lx: number, ly: number): [number, number] => [p.sx + shk + ((lx + lean) * c - ly * s2) * k * sc, p.sy + ((lx + lean) * s2 + ly * c) * k * sc]; };
    const Lh = mk(f - B.sway * 0.6, 1), L = mk(f + B.sway, 1 + B.bob * 0.035);
    const step = Math.sin(p.walk) * 14 * B.move, bw = 1 + B.breath * 0.04;
    S.ellipse(p.sx + 5, p.sy + 8, 44 * k, 34 * k, 0x000000, 0.3);
    for (const s of [1, -1]) {
      const fwd = step * s, up = Math.max(0, Math.cos(p.walk) * s) * B.move; // le pied qui avance se lève (un peu plus gros, plus clair)
      const [x, y] = Lh(fwd + 4, 13 * s); S.ellipse(x, y, (11 + up * 2) * k, (7 + up) * k, p.skin, 1, f - B.sway * 0.6);
      if (up > 0.3) S.ellipse(x, y, 6 * k, 4 * k, 0xffffff, 0.15, f);
    }
    const [cx, cy] = L(0, 0);
    S.ellipse(cx, cy, 20 * k * bw, 40 * k * bw, p.pj || 0xe7e2f5, 1, f + B.sway);
    S.ellipse(...L(-4, -10), 9 * k, 22 * k, 0xffffff, 0.1, f + B.sway);
    // Bras : épaule → coude → main, mains à ressort (repère local du buste).
    const arm = (s: number, hs: typeof sim.hl) => {
      const [shx, shy] = L(0, 28 * s), [t0x, t0y] = L(hs.x, hs.y), [px, py] = L(-14, 75 * s);
      const [tx, ty] = clampReach(shx, shy, t0x, t0y, 57 * k);
      const a = ik2(shx, shy, tx, ty, 30 * k, 28 * k, px, py);
      this.limb(S, shx, shy, a.ex, a.ey, a.hx, a.hy, 10 * k, 9 * k, p.pj || 0xe7e2f5, p.skin);
      const big = s === 1 && p.hand ? (p.hand.phase === 'wind' ? 0.6 : 0) : 0;
      this.palm(S, a.hx, a.hy, Math.atan2(a.hy - a.ey, a.hx - a.ex), 7 * k, p.skin, big, s === 1 ? B.squash : 0);
    };
    arm(1, sim.hl); arm(-1, sim.hr);
    const Hd = mk(f + B.sway * 0.4, 1), n = B.nod, [e1x, e1y] = Hd(n, 20), [e2x, e2y] = Hd(n, -20), [hx, hy] = Hd(n - 3, 0), [fx, fy] = Hd(n + 9, 0);
    S.circle(e1x, e1y, 7 * k, p.skin); S.circle(e2x, e2y, 7 * k, p.skin);
    S.circle(hx, hy, 21 * k, p.hair);
    S.ellipse(fx, fy, 10 * k, 15 * k, rage ? 0xe8726a : p.skin, 1, f);
    if (p.headset > 0) for (const [x, y] of [[e1x, e1y], [e2x, e2y]]) S.circle(x, y, 9, 0xe53950);
    if (B.headScratch) arm(-1, sim.hr); // la main qui se gratte le crâne passe devant la tête
    this.overTxt.get(p.name, p.sx, p.sy - 50, 14, '#e8e4ff');
  }

  /* ================= Surimpressions par dormeur ================= */
  private drawOverPerson(p: Person) {
    const O = this.gOver, w = this.w, g = w.geo(p), d = p.dir;
    if (p.leaving) {
      if (p.bubT > 0 && p.bubble) { const t = this.overTxt.get(p.bubble, p.sx, p.sy - 56, 15, '#ffffff', { alpha: Math.min(1, p.bubT * 3) }); void t; }
      return;
    }
    if (p.state === 'sleep') { const z = (p.zt % 2.4) / 2.4; this.overTxt.get('z', g.hx - 20 * d + z * 18, g.hy - 34 - z * 40, 16 + Math.round(z * 10), T.ice, { alpha: 1 - z }); }
    if (p.headset > 0 && p.state === 'sleep') { const z = ((p.zt + 1.2) % 1.8) / 1.8; this.overTxt.get('♪', g.hx + 30 * d + z * 10, g.hy + 30 - z * 30, 16, T.sky, { alpha: 1 - z }); }

    if (p.pose === 'lying' && p.exposedT > 0) {
      const z = g.zones.find(z => z.name === 'ventre');
      if (z) {
        const pu = 0.5 + 0.5 * Math.sin(w.t * 12), x1 = Math.min(z.x1!, z.x2!) - 6, x2 = Math.max(z.x1!, z.x2!) + 6, y1 = z.y1! - z.w!, y2 = z.y1! + z.w!;
        const a = 0.5 + 0.5 * pu, ph = w.t * 40;
        O.dashed(x1, y1, x2, y1, 3, 0xff788c, a, 8, ph); O.dashed(x1, y2, x2, y2, 3, 0xff788c, a, 8, ph);
        O.dashed(x1, y1, x1, y2, 3, 0xff788c, a, 8, ph); O.dashed(x2, y1, x2, y2, 3, 0xff788c, a, 8, ph);
        this.overTxt.get("Ventre à l'air !", p.x, p.y - 8, 15, '#ffb3c0');
      }
    }

    const h = p.hand, in3p = !!(this.mode3d && this.r3d && p === w.people[0] && p.pose !== 'lying'); // en 3D, c'est Gérard (sprite) qui claque : pas de main fantôme
    // Couché : le vrai bras atteint la cible (IK étirable) → plus besoin de la main fantôme.
    const real = !!h && p.pose === 'lying' && dist(h.x, h.y, p.x - 58 * d, p.y + 30) < 110;
    if (h) {
      if (h.phase === 'wind') {
        const k = h.t / h.wind;
        O.circle(h.x, h.y, 46, 0xff3c50, 0.08 + 0.22 * k);
        O.ring(h.x, h.y, 46, 3, 0xff5a6e, 0.4 + 0.6 * k, 9, w.t * 30);
        O.ring(h.x, h.y, 46 * (1 - k) + 6, 2, 0xffc8c8, 0.7);
        if (!real && !in3p) this.overImg.get('hand', h.x, h.y - 30 * (1 - k), 0.8 + 0.4 * k, 0, 0.35 + 0.4 * k);
      } else {
        const a = 1 - h.t / 0.35;
        if (!real && !in3p) this.overImg.get('hand', h.x, h.y, 1.3, 0, a);
        for (let i = 0; i < 8; i++) { const an = i * 0.785; O.line(h.x + Math.cos(an) * 50, h.y + Math.sin(an) * 50, h.x + Math.cos(an) * 66, h.y + Math.sin(an) * 66, 3, 0xfff3c4, a); }
      }
    }

    // Jauges : énervement (couleur) + vigilance (jaune, seuil de réveil à 62 %)
    const sit = p.seat !== undefined, BW = sit ? 84 : 124;
    const in3 = !!(this.mode3d && this.r3d && p === w.people[0]);
    const O3 = in3 ? this.gHud : O, IMG = in3 ? this.hudImg : this.overImg, TXT = in3 ? this.hudTxt : this.overTxt;
    let ax = p.x, ay = p.y;
    if (in3) { const c = this.r3d!.project(g.hx + 70, 38, g.hy - Renderer.Y0); ax = c.x * this.v.VW; ay = c.y * this.v.VH + 8; if (this.gAn.head) { ax = this.gAn.head[0]; ay = this.gAn.head[1] + 66; } }
    const bx = ax - BW / 2, by = in3 ? ay - 92 : (p.barBelow ? p.y + (sit ? 52 : 60) : p.y - (sit ? 66 : 92));
    O3.rect(bx - 3, by - 3, BW + 6, 21, INK, 0.8);
    const a = p.annoy / 100;
    O3.rect(bx, by, BW * a, 9, Phaser.Display.Color.HSLToColor((110 - 110 * a) / 360, 0.8, 0.55).color);
    if (!p.awake) { O3.rect(bx, by + 12, BW * (p.alert / 100), 3, C.gold); O3.rect(bx + BW * 0.62, by + 10, 3, 6, 0xffffff, 0.6); }
    else O3.rect(bx, by + 12, BW, 3, 0xff8a5c, 0.6);
    if (p.dz) {
      const col = dzColor(p.dz), inc = p.dzInc > 0, pu = 0.5 + 0.5 * Math.sin(w.t * 5 + p.x);
      if (!inc || Math.floor(w.t * 6) % 2) {
        if (!in3) O3.circle(g.hx, g.hy, 40, col, 0.10 + 0.08 * pu);
        if (!in3) O3.ring(g.hx, g.hy, 40, 2, col, 0.35 + 0.3 * pu, 7, w.t * 15);
      }
      IMG.get('germ_w', bx + BW + 14, by + 7, 0.6).setTint(col);
      if (p.dz.fx[1]) IMG.get('germ_w', bx + BW + 24, by + 15, 0.35).setTint(dzColor({ id: '', fx: [p.dz.fx[1]] }));
    }
    const face = p.state === 'rage' ? 'face_rage' : p.state === 'awake' ? 'face_angry' : p.annoy > 50 ? 'face_uneasy' : 'face_sleep';
    IMG.get(face, bx - 18, by + 7, 1);
    const labY = p.barBelow ? by + 30 : by - 14;
    const lab = TXT.get(p.name + (p.cracked ? ' ✓' : ''), bx + BW / 2, labY, sit ? 13 : 15, p.vip ? T.gold : p.protect ? '#9be7ff' : '#e8e4ff');
    if (p.vip) IMG.get('crown', bx + BW / 2 - lab.width / 2 - 12, labY, 1);
    if (p.protect) IMG.get('shield', bx + BW / 2 - lab.width / 2 - 12, labY, 1);
    if (p.state === 'awake' && p.slaps > 0) { IMG.get('hand', bx + BW + (p.dz ? 48 : 16), by + 7, 0.45).setTint(0xff8a9a); TXT.get('×' + p.slaps, bx + BW + (p.dz ? 60 : 28), by + 7, 17, T.rose, { ox: 0 }); }
    if (w.L.throws.length && !w.L.epidemic && p.state !== 'rage' && p.nextType) {
      const al = p.ammo > 0 ? 1 : 0.35;
      this.item(IMG, p.nextType, bx - 6, labY, 0, 20, al);
      TXT.get('×' + p.ammo, bx + 8, labY, 14, '#e8e4ff', { ox: 0, alpha: al });
    }
    if (w.L.bloodCap) {
      const left = Math.max(0, w.L.bloodCap - p.given), lx = bx + BW / 2 + lab.width / 2 + 16;
      IMG.get('drop', lx, labY, 0.6, 0, left > 0 ? 1 : 0.35);
      TXT.get(left > 0 ? String(Math.ceil(left)) : 'à sec', lx + 10, labY, 14, left > 0 ? '#ff8a9a' : T.dim, { ox: 0 });
    }
    if (p.headsetBack && p.hsMax && p.headset === 0 && p.state === 'sleep') {
      IMG.get('headset', bx + BW + 18, by + 7, 0.7);
      TXT.get(Math.ceil(p.hsOffT) + 's', bx + BW + 34, by + 7, 17, p.hsOffT < 4 ? T.rose : T.sky, { ox: 0 });
    }
    if (p.bubT > 0 && p.bubble) {
      const rageB = p.state === 'rage' || !!p.throwing; // le cri du lanceur ressort en rouge
      const t = this.overTxt.get(p.bubble, 0, 0, 16, rageB ? '#ffffff' : '#1a1530', { stroke: false, alpha: Math.min(1, p.bubT * 3), ox: 0 });
      const bb = w.box(p), bw = t.width + 20, x = clamp(g.hx - bw / 2 + 20 * d, bb.x0 + 6, bb.x1 - bw - 6), y = (g.hy < 300 ? g.hy + 40 : g.hy - 82) - (p.throwing ? Math.abs(Math.sin(w.t * 14)) * 4 : 0);
      t.setPosition(Math.round(x + 10), Math.round(y + 15));
      O.box(x, y, bw, 30, 9, rageB ? C.pink : 0xfffdf5, INK, Math.min(1, p.bubT * 3));
    }
  }

  /* ================= Bébé ================= */
  private drawBaby() {
    const b = this.w.baby; if (!b) return;
    const P = this.gPeople, h = this.w.babyHead();
    P.box(b.x - 72, b.y - 48, 144, 96, 22, 0xd8c39a); P.rrect(b.x - 62, b.y - 38, 124, 76, 16, 0xfdf6e3);
    for (let i = -60; i <= 60; i += 15) { P.rect(b.x + i, b.y - 46, 3, 8, 0x785a32, 0.5); P.rect(b.x + i, b.y + 38, 3, 8, 0x785a32, 0.5); }
    P.rrect(b.x - 28, b.y - 30, 84, 60, 14, 0x9ad0f5);
    P.circle(h.x, h.y, 16, 0xf6d3bb);
    if (b.cry || b.alert > 70) {
      P.rect(h.x - 2, h.y - 7, 5, 5, 0x111111); P.rect(h.x - 2, h.y + 3, 5, 5, 0x111111);
      P.ellipse(h.x + 8, h.y, b.cry ? 5 : 3, b.cry ? 6 : 3, 0x7a2a2a);
    } else {
      for (const s of [-5, 5]) P.rect(h.x - 1, h.y + s - 3, 3, 6, 0x5a3a30);
      P.circle(h.x + 9, h.y, 4, 0xff9ab0);
    }
  }
  private drawBabyOver() {
    const b = this.w.baby; if (!b) return;
    const O = this.gOver, h = this.w.babyHead();
    if (!b.cry && b.alert < 50) { const z = (b.z % 2.4) / 2.4; this.overTxt.get('z', h.x - 14 + z * 14, h.y - 26 - z * 34, 13 + Math.round(z * 8), T.ice, { alpha: 1 - z }); }
    if (!b.cry && dist(this.w.m.x, this.w.m.y, h.x, h.y) < 140) O.ring(h.x, h.y, 140, 3, C.sky, 0.3, 10, this.w.t * 20);
    const bx = b.x - 60, by = b.y - 78, a = b.alert / 100;
    O.rect(bx - 3, by - 3, 126, 16, INK, 0.8);
    O.rect(bx, by, 120 * a, 10, a > 0.5 ? C.pink : 0x7dd3fc);
    this.overImg.get('baby', bx - 18, by + 5, 0.9);
    this.overTxt.get('Sommeil du bébé', b.x, by - 14, 14, T.ice);
  }

  /* ================= Lampe torche ================= */
  /* ================= Mécaniques de lieu ================= */
  private drawEnv() {
    const w = this.w, L = w.L, G = this.gTorch, O = this.gOver, v = this.v;
    for (const l of L.lamps || []) {
      if (!w.lampOn(l)) continue;
      const fl = 1 + Math.sin(w.t * 9 + l.x) * 0.03;
      for (const [k, a] of [[1, 0.09], [0.75, 0.1], [0.5, 0.12]] as const) { G.fillStyle(0xffe6a0, a); G.fillCircle(l.x, l.y, l.r * k * fl); }
    }
    if (w.lampT > 0) { const m = w.m; O.ring(m.x, m.y, 30, 4, 0xffe08a, 0.4 + w.lampT); }
    for (const gd of w.guards) {
      const c = gd.d.cone ?? 250;
      for (const [R, al] of [[c, 0.08], [c * 0.7, 0.09], [c * 0.4, 0.11]] as const) { G.fillStyle(0xfff3b0, al); G.slice(gd.x, gd.y, R, gd.ang - 0.42, gd.ang + 0.42, false); G.fillPath(); }
      this.drawStanding({ sx: gd.x, sy: gd.y, face: gd.ang, walk: gd.walk, pj: gd.d.pj, skin: gd.d.skin, hair: gd.d.hair, pose: 'standing', state: 'awake', name: gd.d.name, headset: 0, hand: null, throwing: null, x: gd.x, y: gd.y, sw: 0 } as unknown as Person, gd);
      if (gd.bubT > 0 && gd.bubble) {
        const t = this.overTxt.get(gd.bubble, 0, 0, 15, '#1a1530', { stroke: false, ox: 0 });
        const bw = t.width + 18, x = clamp(gd.x - bw / 2, v.x0 + 6, v.x1 - bw - 6), y = gd.y - 86;
        t.setPosition(Math.round(x + 9), Math.round(y + 14)); O.box(x, y, bw, 28, 9, 0xfffdf5, INK);
      }
    }
    for (const f of L.fans || []) {
      O.ring(f.x, f.y, f.r, 2, 0xbfe7ff, 0.12, 10, w.t * 40);
      for (let i = 0; i < 3; i++) { const a = w.t * 9 + i * 2.094; O.line(f.x, f.y, f.x + Math.cos(a) * 46, f.y + Math.sin(a) * 46, 12, 0xd9d4c7, 0.85); }
      O.circle(f.x, f.y, 10, 0x8a8478);
    }
    if (L.gusts && w.gust.on > 0) {
      const gx = w.gust.x, gy = w.gust.y;
      for (let i = 0; i < 9; i++) {
        const x = v.x0 + ((i * 173 + w.t * 520 * Math.sign(gx || 1)) % v.VW + v.VW) % v.VW, y = 180 + ((i * 97) % 700);
        O.line(x, y, x - gx * 60, y - gy * 60, 3, 0xe0f4ff, 0.35);
      }
    }
    if (w.flashing > 0) { G.fillStyle(0xfff0d0, 0.5 * (w.flashing / 0.7)); { const wv = this.scene.cameras.main.worldView; G.fillRect(wv.x - 20, wv.y - 20, wv.width + 40, wv.height + 40); } }
    if (w.bumpWarn > 0 && Math.floor(w.t * 8) % 2) this.fxTxt.get('!', w.m.x, w.m.y - 40, 30, T.gold);
  }

  private drawTorch() {
    const t = this.w.torch; if (!t || t.on <= 0) return;
    const p = this.w.people[t.owner], g = this.w.geo(p), G = this.gTorch, A = 0.36;
    // Faisceau en bandes (dégradé "pixel") : plusieurs secteurs superposés
    for (const [R, al] of [[430, 0.1], [330, 0.1], [230, 0.12], [130, 0.15]] as const) {
      G.fillStyle(0xffeca0, al); G.slice(g.hx, g.hy, R, t.ang - A, t.ang + A, false); G.fillPath();
    }
    G.fillStyle(0xfff6c8, 1).fillRect(Math.round(g.hx + Math.cos(t.ang) * 20) - 6, Math.round(g.hy + Math.sin(t.ang) * 20) - 6, 12, 12);
  }

  /* ================= Bzzrawl! ================= */
  private drawBrawl() {
    const w = this.w, b = w.brawl!, G = this.gOver, t = w.t, me = w.mos[w.me];
    NESTS.forEach((n, i) => {
      const pu = 0.5 + 0.5 * Math.sin(t * 3 + i);
      G.circle(n.x, n.y, n.r + 10, TEAM_COL[i], 0.08 + 0.06 * pu); G.circle(n.x, n.y, n.r * 0.6, TEAM_COL[i], 0.12);
      G.ring(n.x, n.y, n.r, 4, TEAM_COL[i], 0.8, 10, t * 20);
      this.fxTxt.get(i === me.team ? 'TON NID' : 'NID ' + TEAM_NAME[i].toUpperCase(), n.x, n.y - n.r - 18, 15, TEAM_CSS[i]);
      if (b.mode === 'festin') this.fxTxt.get(Math.floor(b.score[i]) + ' ml', n.x, n.y, 20, '#ffffff');
    });
    if (b.mode === 'roi') {
      const c = b.hold === 0 || b.hold === 1 ? TEAM_COL[b.hold] : b.hold === 2 ? 0xffffff : 0xffd166;
      G.circle(KING.x, KING.y, KING.r, c, b.hold >= 0 ? 0.14 : 0.08);
      G.ring(KING.x, KING.y, KING.r, 7, c, b.hold === 2 ? 0.5 + 0.5 * Math.sin(t * 14) : 0.85, 14, -t * 25);
      this.fxTxt.get(b.hold === 2 ? 'DISPUTÉ !' : 'LIT DU ROI', KING.x, KING.y + KING.r + 16, 15, b.hold === 0 || b.hold === 1 ? TEAM_CSS[b.hold] : '#ffd166');
    }
    for (const d of b.drops) {
      const a = Math.min(1, d.t / 2) * (0.75 + 0.25 * Math.sin(t * 8 + d.x));
      G.circle(d.x, d.y + 6, 10, 0x000000, 0.25 * a); this.overImg.get('drop', d.x, d.y - 2 * Math.sin(t * 5 + d.y), 1.2, 0, a);
    }
  }

  /* ================= Moustique ================= */
  private drawMos() {
    this.biteAt = null;
    const w = this.w;
    // En ligne : les autres moustiques, avec leur pseudo (couleur d'équipe en Bzzrawl).
    // Bzzrawl! : un ennemi caché n'est pas dessiné du tout ; les cachés visibles (soi, alliés, ennemi tout proche) sont translucides.
    const me = w.mos[w.me] || w.m, ghost = (o: World['m']) => (w.brawl && w.inHide(o) ? 0.45 : 1);
    if (w.mos.length > 1) w.mos.forEach((o, i) => { if (i !== w.me && !o.gone && !w.hiddenFor(o, me)) this.drawOne(o, true, ghost(o)); });
    this.drawOne(me, false, ghost(me));
  }
  /** Antennes physiques (ressort amorti) par moustique — voir antenna.ts. */
  private ant = new WeakMap<object, AntennaSim>();
  private antennae(m: World['m'], skin: string, qa: number, alpha: number) {
    const { c, tip } = antennaColors(skin);
    let sim = this.ant.get(m); if (!sim) this.ant.set(m, sim = new AntennaSim());
    for (const g of sim.step(this.w.t, Math.round(m.x), Math.round(m.y), qa, 1, 1, Math.hypot(m.vx, m.vy))) {
      this.gMos.line(g.rx, g.ry, g.mx, g.my, 1.5, c, alpha);
      this.gMos.line(g.mx, g.my, g.tx, g.ty, 1.3, c, alpha);
      if (tip !== undefined) this.gMos.circle(g.tx, g.ty, 1.4, tip, alpha);
    }
  }

  private drawOne(m: World['m'], other: boolean, alpha = 1) {
    const M = this.gMos;
    const br = this.w.brawl;
    if (other) this.fxTxt.get(m.name || 'Moustique', m.x, m.y - 38, 13, m.team ? '#ff8a9a' : '#9be7ff', { alpha: Math.max(0.6, alpha) });
    else if (alpha < 1 && m.dead <= 0) this.fxTxt.get('CACHÉ', m.x, m.y - 40, 13, '#cfe3ff');
    if (br && m.dead > 0) { if (m.respawn > 0 && !other) this.fxTxt.get('Retour au nid… ' + Math.ceil(m.respawn), m.x, m.y - 40, 15, '#ffd166'); }
    if (m.dead > 0) { this.mosImg.get('splat', m.x, m.y, 1.4); return; }
    if (br) {
      M.ring(m.x, m.y, 26, 3, TEAM_COL[m.team], 0.55);
      if (other && m.blood >= 1) this.fxTxt.get(Math.round(m.blood) + ' ml', m.x, m.y + 34, 12, '#ff8a9a');
      if (m.dash > 0) for (let k = 1; k <= 4; k++) M.circle(m.x - m.vx * 0.012 * k, m.y - m.vy * 0.012 * k, 14 - k * 2, TEAM_COL[m.team], 0.35 - k * 0.07);
      if (m.stun > 0) for (let k = 0; k < 3; k++) { const a = this.w.t * 6 + k * 2.09; this.fxTxt.get('★', m.x + Math.cos(a) * 22, m.y - 26 + Math.sin(a) * 7, 14, '#ffe36e'); }
    }
    // Pouvoirs signature (voir powers.ts).
    const pk = this.w.pk(m), t = this.w.t;
    if (pk?.hid) alpha *= other ? 0.18 : 0.3;
    if (pk?.hid && !other) this.fxTxt.get('OMBRE', m.x, m.y - 40, 13, PERKS.ninja.css);
    if (pk?.id === 'coccinelle') {
      const P = PERKS.coccinelle, rdy = pk.cd <= 0;
      if (rdy) { const pu = 0.5 + 0.5 * Math.sin(t * 5); M.ring(m.x, m.y, 27, 3, P.col, 0.55 + 0.3 * pu, 10, t * 25); M.circle(m.x, m.y, 25, P.col, 0.08 + 0.05 * pu); }
      else M.ring(m.x, m.y, 27, 2, P.col, 0.35, 0, -Math.PI / 2, Math.PI * 2 * (1 - pk.cd / P.val[pk.tier]));
    }
    if (pk?.id === 'robot' && pk.on > 0) {
      const sk = other ? m.skin || 'classique' : equipped('skin'), qa0 = Math.round(m.ang / (Math.PI / 8)) * (Math.PI / 8);
      for (let k = 3; k >= 1; k--) this.mosImg.get(mosKey('a', 0, sk, true), m.x - m.vx * 0.03 * k, m.y - m.vy * 0.03 * k, 1, qa0, (0.5 - k * 0.12) * Math.min(1, pk.on * 3)).setTintFill(0x5fe3ff);
      if (Math.random() < 0.5) M.line(m.x + rand(-14, 14), m.y + rand(-14, 14), m.x + rand(-22, 22), m.y + rand(-22, 22), 2, 0xfff176, 0.9);
    }
    if (m.inv > 0 && Math.floor(m.inv * 12) % 2 === 0) return;
    M.circle(m.x, m.y, 30, 0xbee6ff, 0.08 * alpha); M.circle(m.x, m.y, 20, 0xbee6ff, 0.1 * alpha);
    if (m.germ) { const c = dzColor(m.germ), pu = 0.5 + 0.5 * Math.sin(this.w.t * 8); M.ring(m.x, m.y, 30, 3, c, 0.4 + 0.4 * pu, 6, -this.w.t * 30); this.mosImg.get('germ_w', m.x + 22, m.y - 22, 0.4).setTint(c); }
    const up = Math.sin(m.wing) > 0 ? 'a' : 'b', bl = m.blood > 66 ? 2 : m.blood > 33 ? 1 : 0;
    if (!other) this.cos.aura(M, m.x, m.y, this.w.t);
    const skin = other ? m.skin || 'classique' : equipped('skin'), qa = Math.round(m.ang / (Math.PI / 8)) * (Math.PI / 8);
    const hd = hdOf(skin, other ? 1 : undefined);
    const topKey = hd?.top ? hd.top + Math.floor(this.w.t * 16) % (hd.topN || 1) : '';
    const r3 = this.mode3d ? this.r3d : null;
    if (r3 && hd && this.scene.textures.exists(hd.tex)) {
      // Niveau 3D : le moustique est un sprite debout (3/4), projeté depuis sa position dans la pièce, avec altitude et ombre au sol.
      const v = this.v, Y0 = Renderer.Y0, zz = m.y - Y0, t = this.w.t, alt = 24 + Math.sin(t * 5 + m.x * 0.01) * 3, PY = this.rm3.PLANE_Y;
      const P = r3.project(m.x, PY + alt, zz), P1 = r3.project(m.x + 100, PY + alt, zz), ppu = Math.abs(P1.x - P.x) * v.VW / 100;
      const S = r3.project(m.x, 0.5, zz), S1 = r3.project(m.x + 100, 0.5, zz), spu = Math.abs(S1.x - S.x) * v.VW / 100;
      // Gérard debout : son sprite est décalé (à côté du lit) et sa tête est haut. Près de lui, le moustique est dessiné là où est la tête, sinon impossible de viser.
      const G = this.gAn, p0 = this.w.people[0];
      if (G.off && p0 && p0.pose !== 'lying' && p0.pose !== 'seated') {
        const dd = Math.hypot(m.x - p0.sx, m.y - p0.sy), c = Math.max(0, Math.min(1, 1 - (dd - 30) / 120));
        P.x += G.off[0] * c / v.VW; P.y += (G.off[1] - G.off[2]) * c / v.VH; S.x += G.off[0] * c / v.VW; S.y += G.off[1] * c / v.VH;
      }
      let fl = this.hdFlip.get(m) ?? false; const cx = Math.cos(m.ang); if (cx < -0.25) fl = true; else if (cx > 0.25) fl = false; this.hdFlip.set(m, fl);
      const tilt = Math.sin(m.ang) * 0.3 * (fl ? -1 : 1), tw = this.scene.textures.get(hd.tex).getSourceImage().width, k = (hd.w * 1.2 * ppu) / tw, flap = up === 'a' ? 1 : 0.95;
      const sw = hd.w * 1.15 * spu * (1 - alt / 220);
      this.billSh.get('ch_glow', S.x * v.VW, S.y * v.VH, 0, sw / 256, sw * 0.34 / 256, 0.6 * alpha).setTint(0x000000);
      this.bill.get(hd.tex, P.x * v.VW, P.y * v.VH, tilt, fl ? -k : k, k * flap, alpha, 0.5, 0.55);
      this.biteAt = [P.x * v.VW, P.y * v.VH, Math.max(26, hd.w * 0.5 * ppu)];
    } else if (topKey && this.scene.textures.exists(topKey)) {
      // Champion HD vue de dessus : rotation libre selon le cap, animation de vol image par image.
      const k = (hd.topW || 54) / this.scene.textures.get(topKey).getSourceImage().width;
      this.hdMos.get(topKey, m.x, m.y, m.ang, k, hd.topN === 1 ? k * (up === 'a' ? 1 : 0.94) : k, alpha);
    } else if (hd && this.scene.textures.exists(hd.tex)) {
      // Champion HD (vue de côté) : miroir selon le sens du vol, inclinaison douce, battement d'ailes en écrasant un peu.
      let fl = this.hdFlip.get(m) ?? false; const cx = Math.cos(m.ang); if (cx < -0.25) fl = true; else if (cx > 0.25) fl = false; this.hdFlip.set(m, fl);
      const tilt = Math.sin(m.ang) * 0.32 * (fl ? -1 : 1), k = hd.w / this.scene.textures.get(hd.tex).getSourceImage().width, flap = up === 'a' ? 1 : 0.95;
      this.hdMos.get(hd.tex, m.x, m.y, tilt, fl ? -k : k, k * flap, alpha);
    } else {
      this.antennae(m, skin, qa, alpha);
      this.mosImg.get(mosKey(up, bl, skin, true), m.x, m.y, 1, qa, alpha);
    }
    if (m.bite) {
      const k = Math.min(1, m.bite.t / this.w.biteDur());
      if (this.biteAt) { const [bx, by, br] = this.biteAt; this.gHud.ring(bx, by, br, 6, 0xff4d6a, 1, 0, 0, Math.PI * 2 * k); }
      else M.ring(m.x, m.y, 22, 5, 0xff4d6a, 1, 0, 0, Math.PI * 2 * k);
    }
  }

  /* ================= Lancers, nuages ================= */
  /** Niveau 3D : le projectile part de la main de Gérard (à l'écran) et file en ligne droite jusqu'au moustique, en descendant vers le plan de vol. */
  private drawThrows3d() {
    const r3 = this.r3d!, v = this.v, Y0 = Renderer.Y0, A = this.gAn, PY = this.rm3.PLANE_Y;
    const pr = (x: number, h: number, y: number) => { const c = r3.project(x, h, y - Y0), c1 = r3.project(x + 100, h, y - Y0); return { x: c.x * v.VW, y: c.y * v.VH, ppu: Math.abs(c1.x - c.x) * v.VW / 100 }; };
    for (const q of this.w.proj) {
      let st = A.pj.get(q); if (!st) { st = { x: q.x, y: q.y }; A.pj.set(q, st); }
      const path = Math.hypot(q.x - st.x, q.y - st.y), s = Math.min(1, path / 150), h = PY + 70 * (1 - s);
      const P = pr(q.x, h, q.y), P0 = pr(st.x, PY + 70, st.y);
      const hx = A.hand ? A.hand[0] - P0.x : 0, hy = A.hand ? A.hand[1] - P0.y : 0;
      const X = P.x + hx * (1 - s), Y = P.y + hy * (1 - s), sz = 40 * P.ppu * 1.4;
      this.item(this.hudImg, q.type, X - (q.vx / 640) * 14, Y, q.rot - 0.4, sz, 0.25);
      this.item(this.hudImg, q.type, X, Y, q.rot, sz * 1.1);
    }
  }

  private drawThrows() {
    const w = this.w, G = this.gThrow;
    for (const c of w.clouds) {
      const grow = Math.min(1, (c.max - c.t) * 4), a = Math.min(1, c.t / 0.6), R = c.r * grow;
      G.circle(c.x, c.y, R, 0x96e6a0, 0.18 * a); G.circle(c.x, c.y, R * 0.7, 0xbeffbe, 0.2 * a); G.circle(c.x, c.y, R * 0.4, 0xbeffbe, 0.2 * a);
      G.ring(c.x, c.y, R, 3, 0xa0ffaa, 0.5 * a, 6, w.t * 20);
    }
    if (this.mode3d && this.r3d) { this.drawThrows3d(); return; }
    for (const p of w.people) {
      const th = p.throwing; if (!th) continue;
      const g = w.geo(p), TD = THROW[th.type], k = th.t / th.wind, ang = Math.atan2(th.ay - g.hy, th.ax - g.hx);
      // Pas de ligne de visée : c'est le cri du lanceur (bulle rouge) et ce gros « ! » qui préviennent.
      if (TD.cloud) G.ring(th.ax, th.ay, TD.cloud, 3, 0xa0ffaa, 0.2 + 0.3 * k);
      const hop = Math.abs(Math.sin(w.t * 12)) * 6, bx = g.hx, by = g.hy < 300 ? g.hy + 96 : g.hy - 104;
      this.overTxt.get('!', bx, by - hop, 40, '#ff5064', { alpha: 0.6 + 0.4 * k });
      this.item(this.throwImg, th.type, g.hx - Math.cos(ang) * 12 * k, g.hy - Math.sin(ang) * 12 * k - 18, -0.6 * k * p.dir, 34);
    }
    for (const q of w.proj) {
      this.item(this.throwImg, q.type, q.x - q.vx * 0.03, q.y - q.vy * 0.03, q.rot - 0.4, 34, 0.25);
      this.item(this.throwImg, q.type, q.x, q.y, q.rot, 38);
    }
  }

  /* ================= Plan à plusieurs pièces ================= */
  private moveCam(sx: number, sy: number) {
    const w = this.w, pl = w.plan!, cam = this.scene.cameras.main, v = this.v;
    if (!this.follow) {
      // Souris / grand écran : tout le plan d'un coup d'œil, sous le HUD.
      const z = this.zoom;
      // Phaser zoome autour du centre de la caméra : on recentre en coordonnées de monde.
      cam.centerOn(pl.MW / 2 + sx, pl.MH / 2 - 10 / z + sy);
      return;
    }
    // Tactile : la caméra suit le moustique, avec une zone morte au centre.
    const z = this.zoom, m = w.m, top = this.hudTop / z, bot = (this.wide ? 20 : v.touch ? 120 : 80) / z, VW = v.VW / z, VH = v.VH / z;
    const fit = (lo: number, hi: number, size: number) => (hi - lo <= size ? (lo + hi - size) / 2 : null);
    const loX = -40, hiX = pl.MW + 40, loY = -top - 10, hiY = pl.MH + bot;
    const fx = fit(loX, hiX, VW), fy = fit(loY, hiY, VH);
    let tx = this.camX, ty = this.camY;
    const dzx = VW * 0.18, dzy = (VH - top - bot) * 0.16, cx = tx + VW / 2, cy = ty + top + (VH - top - bot) / 2;
    if (m.x < cx - dzx) tx = m.x + dzx - VW / 2; else if (m.x > cx + dzx) tx = m.x - dzx - VW / 2;
    if (m.y < cy - dzy) ty = m.y + dzy - top - (VH - top - bot) / 2; else if (m.y > cy + dzy) ty = m.y - dzy - top - (VH - top - bot) / 2;
    tx = fx ?? clamp(tx, loX, hiX - VW); ty = fy ?? clamp(ty, loY, hiY - VH);
    if (!this.camInit) { this.camInit = true; this.camX = tx; this.camY = ty; }
    this.camX += (tx - this.camX) * 0.2; this.camY += (ty - this.camY) * 0.2;
    // Avec un zoom, Phaser zoome autour du centre : on place le centre de la vue.
    cam.centerOn(Math.round(this.camX + VW / 2) + sx, Math.round(this.camY + VH / 2) + sy);
  }

  /** Battants des portes : ouverts contre le mur, fermés en travers, qui tremblent avant de claquer. */
  private drawDoors() {
    const w = this.w, pl = w.plan!, D = this.gPeople;
    pl.doors.forEach((g, i) => {
      const open = w.doorOpen[i], warn = w.doorWarn[i], a = g.leaf, wood = 0x8a5a2b, dark = 0x5b3a29;
      const wob = warn > 0 ? Math.sin(w.t * 40) * 4 * warn : 0;
      if (g.vert) {
        const x = (a.x0 + a.x1) / 2, len = a.y1 - a.y0;
        if (!open) { D.box(x - 8, a.y0, 16, len, 3, wood, INK); D.rect(x - 2, a.y0 + 8, 4, len - 16, dark); }
        else {
          const th = Math.PI / 2 * 0.35 * warn + wob * 0.01;
          D.line(a.x0, a.y0, a.x0 - len * Math.cos(th), a.y0 + len * Math.sin(th), 10, wood);
        }
      } else {
        const y = (a.y0 + a.y1) / 2, len = a.x1 - a.x0;
        if (!open) { D.box(a.x0, y - 8, len, 16, 3, wood, INK); D.rect(a.x0 + 8, y - 2, len - 16, 4, dark); }
        else { const th = Math.PI / 2 * 0.35 * warn + wob * 0.01; D.line(a.x0, a.y0, a.x0 + len * Math.sin(th), a.y0 - len * Math.cos(th), 10, wood); }
      }
      if (warn > 0 && Math.floor(w.t * 6) % 2) this.overTxt.get('!', g.cx, g.cy - (g.vert ? 80 : 30), 30, T.gold);
      if (!open && g.d.by !== undefined) {
        const who = w.people[g.d.by];
        this.overTxt.get(`Fermée · fais craquer ${who.name}`, g.cx, g.cy + (g.vert ? 90 : 34), 14, '#ffb36e');
      }
    });
  }

  /** Flèche épaisse (contour encre) de pointe (x, y), orientée selon ang. */
  private arrow(x: number, y: number, ang: number, c: number, sz = 1) {
    const g = this.gHud.g, ca = Math.cos(ang), sa = Math.sin(ang), pt = (f: number, s2: number) => [x + ca * f * sz - sa * s2 * sz, y + sa * f * sz + ca * s2 * sz];
    const draw = (col: number, k: number) => {
      const [ax, ay] = pt(k * 0.9, 0), [bx, by] = pt(-24 - k, -18 - k), [cx, cy] = pt(-24 - k, 18 + k);
      g.fillStyle(col, 1).fillTriangle(ax, ay, bx, by, cx, cy);
      const q = [pt(-22, -8 - k), pt(-48 - k, -8 - k), pt(-48 - k, 8 + k), pt(-22, 8 + k)];
      g.fillPoints(q.map(([u, v]) => new Phaser.Geom.Point(u, v)), true);
    };
    draw(INK, 4); draw(c, 0);
  }

  /** Flèches vers les portes de la pièce où se trouve le moustique (au bord de l'écran si la porte est hors champ). */
  private drawDoorArrows() {
    const w = this.w, pl = w.plan!, v = this.v, cam = this.scene.cameras.main, wv = cam.worldView, z = cam.zoom;
    const top = this.hudTop + 9, bot = v.VH - (this.wide ? 40 : 140), bob = Math.sin(w.t * 6) * 6;
    pl.doors.forEach((g, i) => {
      if (g.d.a !== w.mRoom && g.d.b !== w.mRoom) return;
      const open = w.doorOpen[i], col = open ? 0x7dffa8 : 0xffb36e;
      const near = g.d.a === w.mRoom ? g.pa : g.pb;
      // vers où pointe la flèche : de la pièce du moustique vers la porte
      const dir = Math.atan2(g.cy - near.y, g.cx - near.x);
      const sx = (g.cx - wv.x) * z, sy = (g.cy - wv.y) * z;
      let ax: number, ay: number, ang: number;
      if (sx > 20 && sx < v.VW - 20 && sy > top && sy < bot) {
        ax = sx - Math.cos(dir) * (46 + bob); ay = sy - Math.sin(dir) * (46 + bob); ang = dir;
      } else {
        ax = clamp(sx, 40, v.VW - 40); ay = clamp(sy, top + 20, bot - 20);
        ang = Math.atan2(sy - ay, sx - ax);
        ax -= Math.cos(ang) * bob; ay -= Math.sin(ang) * bob;
      }
      this.arrow(ax, ay, ang, col);
      const lx = ax - Math.cos(ang) * 70, ly = ay - Math.sin(ang) * 70 + (Math.abs(Math.sin(ang)) > 0.7 ? 0 : -2);
      this.hudTxt.get(open ? 'PORTE' : 'FERMÉE', clamp(lx, 50, v.VW - 50), clamp(ly, top + 10, bot), 15, open ? '#7dffa8' : '#ffb36e');
    });
  }

  /** Coffre verrouillé (cadenas + compte à rebours) ou fenêtre ouverte (anneau qui se vide). */
  private drawChestLock(c: NonNullable<World['chest']>, nx: number | null, warn: boolean) {
    const w = this.w, G = this.gOver, x = c.x, y = c.y - 14;
    if (c.win > 0) {
      const f = c.win / 3, pu = 0.5 + 0.5 * Math.sin(w.t * 14);
      const gl = TIERS_INFO[c.tier as Tier].glow;
      G.circle(x, y, 64, gl, 0.1 + 0.08 * pu);
      G.ring(x, y, 62, 5, 0x1a1530, 0.6); G.ring(x, y, 62, 5, f > 0.34 ? gl : 0xff5d73, 1, 0, -Math.PI / 2, Math.PI * 2 * f);
      return;
    }
    // Chaîne horizontale qui ceinture le coffre + cadenas détaillé (maillons, anse, corps doré, trou de serrure, rivets, éclat)
    const X = Math.round(x / 2) * 2, Y = Math.round(y / 2) * 2, R = (dx: number, dy: number, w: number, h: number, c: number, a = 1) => G.rect(X + dx, Y + dy, w, h, c, a);
    const INK = 0x1a1530, ST = 0x8f8aa3, HI = 0xe4e0f2, DK = 0x5a5466;
    const linkH = (cx: number, cy: number) => {      // maillon de face (ovale, trou au centre)
      R(cx - 6, cy - 4, 12, 10, INK); R(cx - 8, cy - 2, 16, 6, INK);
      R(cx - 6, cy - 2, 12, 6, ST); R(cx - 6, cy - 2, 12, 2, HI); R(cx - 6, cy + 2, 12, 2, DK);
      R(cx - 4, cy, 8, 2, INK);
    };
    const linkV = (cx: number, cy: number) => {      // maillon vu par la tranche
      R(cx - 4, cy - 4, 8, 10, INK); R(cx - 2, cy - 2, 4, 6, ST); R(cx - 2, cy - 2, 2, 6, HI); R(cx, cy - 2, 2, 6, DK);
    };
    for (const sd of [-1, 1]) {
      R(sd * 40 - 4, -8, 8, 16, INK); R(sd * 40 - 2, -6, 4, 12, DK); R(sd * 40 - 2, -6, 2, 12, ST);   // platine rivetée sur le flanc
      R(sd * 40 - 2, -4, 2, 2, HI); R(sd * 40 - 2, 2, 2, 2, HI);
      linkV(sd * 31, -1); linkH(sd * 22, 0); linkV(sd * 13, 1);
    }
    // ombre portée du cadenas sur le coffre
    R(-12, 24, 24, 4, 0x000000, 0.3);
    // anse (U en acier) : contour d'encre puis acier, reflet à gauche
    R(-8, -14, 16, 6, INK); R(-8, -14, 6, 18, INK); R(2, -14, 6, 18, INK);
    R(-6, -12, 12, 2, HI); R(-6, -12, 2, 14, HI); R(4, -12, 2, 14, DK); R(-6, -10, 12, 0, ST);
    // corps : contour, or, reflets, ombres
    R(-12, 2, 24, 20, INK); R(-10, 0, 20, 2, INK); R(-10, 22, 20, 2, INK);
    R(-10, 2, 20, 20, 0xffcc33); R(-10, 2, 20, 2, 0xfff0a8); R(-10, 4, 2, 16, 0xffe27a); R(-10, 20, 20, 2, 0xc98b1a); R(8, 4, 2, 16, 0xd9a020);
    R(-6, 4, 10, 2, 0xffe9a0, 0.7);
    for (const [rx, ry] of [[-8, 4], [6, 4], [-8, 18], [6, 18]]) R(rx, ry, 2, 2, 0x7a4f00);
    // trou de serrure : disque + fente
    R(-2, 6, 4, 2, INK); R(-4, 8, 8, 4, INK); R(-2, 12, 4, 2, INK); R(-2, 14, 4, 4, INK); R(-2, 8, 2, 2, 0x4a4468);
    // éclat qui balaie le cadenas toutes les ~2,5 s
    const sw = (w.t * 0.4) % 1; if (sw < 0.35) { const k = sw / 0.35, gx = Math.round((-8 + k * 16) / 2) * 2, a = Math.sin(k * Math.PI);
      R(gx, 4, 2, 16, 0xffffff, 0.5 * a); R(gx - 2, 10, 6, 2, 0xffffff, 0.8 * a); R(gx, 8, 2, 6, 0xffffff, 0.8 * a); }
    if (nx === null) { this.overTxt.get('Refermé', x, y - 60, 14, '#9a94b8'); return; }
    // Aucun compte à rebours : le moment d'ouverture reste invisible, seules les étoiles et l'anneau le signalent.
  }

  /** Étoiles pixel autour du coffre fermé : plus la rareté monte, plus c'est dense. Au-dessus de la nuit. */
  private drawChestStars(x: number, y: number, tier: Tier, t: number) {
    const g = this.gOver.g, P = 2, rank = TIER_ORDER.indexOf(tier), glow = TIERS_INFO[tier].glow;
    const pal = [[0xffffff, 0xfff3d6, glow], [glow, 0xffffff, 0xcfe8ff], [glow, 0xe9d5ff, 0xffffff, 0xff9be8], [glow, 0xfff3b0, 0xffffff, 0xffd166]][rank];
    const col = (i: number) => pal[i % pal.length];
    const nTw = [8, 12, 16, 22][rank], nUp = [8, 12, 18, 26][rank], nRing = [8, 12, 16, 20][rank], big = [1, 1.15, 1.3, 1.55][rank];
    const snap = (v: number) => Math.round(v / P) * P;
    // Étincelle pixel à 4 branches effilées + diagonales + cœur blanc
    const star = (sx: number, sy: number, s: number, c: number, a = 1) => {
      s = Math.round(s); if (s <= 0) return;
      const X = snap(sx), Y = snap(sy);
      if (s >= 3) { // ombre d'encre décalée pour lire sur fond clair
        g.fillStyle(0x1a0b2e, a * 0.45).fillRect(X - s * P + P, Y + P, (2 * s + 1) * P, P).fillRect(X + P, Y - s * P + P, P, (2 * s + 1) * P);
      }
      g.fillStyle(c, a);
      const fat = Math.ceil(s / 3);
      for (let k = 1; k <= s; k++) {
        const h = k <= fat ? 1 : 0;
        g.fillRect(X + k * P, Y - h * P, P, (2 * h + 1) * P).fillRect(X - k * P, Y - h * P, P, (2 * h + 1) * P);
        g.fillRect(X - h * P, Y + k * P, (2 * h + 1) * P, P).fillRect(X - h * P, Y - k * P, (2 * h + 1) * P, P);
      }
      g.fillRect(X - P, Y - P, 3 * P, 3 * P);
      if (s >= 4) { g.fillStyle(c, a * 0.7); for (let k = 2; k <= Math.min(4, s - 1); k++) for (const [ax, ay] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.fillRect(X + ax * k * P, Y + ay * k * P, P, P); }
      g.fillStyle(0xffffff, a).fillRect(X, Y, P, P);
      if (s >= 3) g.fillRect(X - P, Y, 3 * P, P).fillRect(X, Y - P, P, 3 * P);
    };
    // 0 · pilier de lumière (Épique, Légendaire) : colonne de pixels qui défile vers le haut
    if (rank >= 2) {
      const H = rank === 3 ? 150 : 110, wd = rank === 3 ? 14 : 10;
      for (let k = 0; k < H / 6; k++) {
        const fall = 1 - k / (H / 6), on = (Math.floor(t * 9) + k) % 3;
        g.fillStyle(glow, 0.1 + fall * 0.14).fillRect(snap(x - wd), snap(y - 26 - k * 6), wd * 2, 6);
        if (on === 0) g.fillStyle(0xffffff, 0.3 * fall + 0.1).fillRect(snap(x - 2), snap(y - 26 - k * 6), 4, 4);
      }
      if (rank === 3) for (let k = 0; k < H / 8; k++) g.fillStyle(0xfff3b0, 0.07 * (1 - k / (H / 8))).fillRect(snap(x - 30), snap(y - 26 - k * 8), 60, 8);
    }
    // 1 · couronne de pixels qui chasse autour du coffre
    for (let i = 0; i < nRing; i++) {
      const a = (i / nRing) * Math.PI * 2 + t * 1.4, bright = ((t * 2.2 - i / nRing) % 1 + 1) % 1;
      const rx = 54, ry = 20, px = x + Math.cos(a) * rx, py = y - 6 + Math.sin(a) * ry;
      const sz = bright > 0.7 ? 2 * P : P;
      g.fillStyle(bright > 0.85 ? 0xffffff : col(i), 0.35 + 0.65 * bright).fillRect(snap(px), snap(py), sz, sz);
    }
    // 2 · scintillement dense : positions fixes (spirale), chacune s'allume à son tour
    for (let i = 0; i < nTw; i++) {
      const a = i * 2.399, r = 26 + ((i * 13) % 48);
      const dx = Math.cos(a) * r * 1.25, dy = -26 - Math.abs(Math.sin(a)) * r * 1.35;
      const p = (t * 0.85 + i * 0.29) % 1; if (p > 0.6) continue;
      star(x + dx, y + dy, Math.sin((p / 0.6) * Math.PI) * (2 + (i % 4)) * big, col(i));
    }
    // 3 · envol : étoiles et poussière qui montent et s'éteignent
    for (let i = 0; i < nUp; i++) {
      const p = (t * 0.5 + i / nUp) % 1, sx = x - 44 + ((i * 23) % 88) + Math.sin(t * 2.2 + i) * 7, sy = y - 30 - p * 110, al = Math.min(1, (1 - p) * 2);
      if (i % 3 === 0) star(sx, sy, ((1 - p) * 2.6 + 0.6) * big, col(i + 1), al);
      else g.fillStyle(col(i + 1), al).fillRect(snap(sx), snap(sy), i % 2 ? P : 2 * P, i % 2 ? P : 2 * P);
    }
    // 4 · grosse étincelle maîtresse qui pulse au-dessus du coffre (tout en haut du pilier en Légendaire)
    const pulse = 0.75 + 0.25 * Math.sin(t * 6), hy = y - (rank === 3 ? 120 : 62) + Math.sin(t * 3) * 3;
    star(x, hy, [4, 5, 7, 9][rank] * pulse, 0xffffff);
    star(x, hy, [5, 6, 8, 11][rank] * pulse * 0.75, glow, 0.8);
  }

  /** Flèche dorée vers le coffre quand il est hors de l'écran. */
  private drawChestArrow() {
    const w = this.w, b = w.brawl;
    if (b) {
      // Bzzrawl! : flèche vers son nid quand on porte du sang, vers le lit du roi sinon.
      const m = w.m; if (m.dead > 0) return;
      if (b.mode === 'festin' && m.blood >= 1) this.pointAt(NESTS[m.team].x, NESTS[m.team].y, TEAM_COL[m.team], 'TON NID');
      else if (b.mode === 'roi') this.pointAt(KING.x, KING.y, 0xffd166, 'LIT DU ROI');
      return;
    }
    // Pas de flèche vers le coffre : ses étoiles suffisent.
  }
  private pointAt(x: number, y: number, col: number, label: string) {
    const w = this.w, c = { x, y };
    const v = this.v, cam = this.scene.cameras.main, wv = cam.worldView, z = cam.zoom, top = this.hudTop + 9, bot = v.VH - (this.wide ? 40 : 140);
    const sx = (c.x - wv.x) * z, sy = (c.y - wv.y) * z;
    if (sx > 0 && sx < v.VW && sy > top - 40 && sy < bot + 40) return;
    const bob = Math.sin(w.t * 6) * 5;
    let ax = clamp(sx, 40, v.VW - 40), ay = clamp(sy, top + 20, bot - 20);
    const ang = Math.atan2(sy - ay, sx - ax); ax -= Math.cos(ang) * bob; ay -= Math.sin(ang) * bob;
    this.arrow(ax, ay, ang, col);
    if (label) this.hudTxt.get(label, clamp(ax - Math.cos(ang) * 64, 50, v.VW - 50), clamp(ay - Math.sin(ang) * 64, top + 10, bot), 15, '#' + col.toString(16).padStart(6, '0'));
  }

  /* ================= HUD paysage (Bzzrawl!) ================= */
  private hudWide() {
    const w = this.w, m = w.m, b = w.brawl!, P = this.gHud, X = this.hudTxt, I = this.hudImg, VW = this.v.VW, cx = VW / 2;
    P.rect(0, 0, VW, 62, 0x0c0a1c, 0.93); P.rect(0, 62, VW, 3, C.border);
    // Sang porté (à droite du bouton pause)
    X.get('Sang porté', 68, 16, 13, T.dim, { ox: 0 });
    I.get('drop', 76, 42, 0.8);
    this.perkBadge(300, 31);
    P.rect(90, 33, 132, 18, INK); P.rect(93, 36, 126, 12, 0x2a2244); P.rect(93, 36, 126 * Math.min(1, m.blood / 100), 12, m.blood < 1 ? 0x2a2244 : C.blood);
    X.get(Math.round(m.blood) + ' ml', 230, 42, 14, m.blood >= 99 ? T.gold : T.white, { ox: 0 });
    // Score au centre : Bleus · minuterie · Roses
    const left = Math.max(0, Math.ceil(w.dur - w.t)), mm = Math.floor(left / 60), ss = left % 60;
    X.get(mm + ':' + (ss < 10 ? '0' : '') + ss, cx, 20, 24, left <= 15 ? T.rose : T.gold);
    X.get(b.mode === 'roi' ? 'Lit du Roi · ' + b.goal + ' pts' : 'Festin · ' + b.goal + ' ml', cx, 46, 12, T.dim);
    const bw = 110;
    X.get(String(Math.floor(b.score[0])), cx - 58, 22, 28, TEAM_CSS[0], { ox: 1 });
    P.rect(cx - 58 - bw, 44, bw, 7, 0x2a2244); { const f = bw * Math.min(1, b.score[0] / b.goal); P.rect(cx - 58 - f, 44, f, 7, TEAM_COL[0]); }
    X.get(String(Math.floor(b.score[1])), cx + 58, 22, 28, TEAM_CSS[1], { ox: 0 });
    P.rect(cx + 58, 44, bw, 7, 0x2a2244); P.rect(cx + 58, 44, bw * Math.min(1, b.score[1] / b.goal), 7, TEAM_COL[1]);
    this.minimap(VW - 76, 8);
    X.get(w.L.objText(w), cx, 84, 15, T.gold);
  }

  /** Badge du pouvoir signature : icône + anneau de recharge (ou de mise en ombre pour Ninja). */
  private perkBadge(x: number, y: number) {
    const w = this.w, pk = w.pk(w.mos[w.me] || w.m); if (!pk) return;
    const D = PERKS[pk.id], P = this.gHud, v = D.val[pk.tier], t = w.t;
    const f = pk.id === 'ninja' ? (pk.hid ? 1 : Math.min(1, pk.still / v)) : pk.cd <= 0 ? 1 : 1 - pk.cd / v;
    const rdy = pk.id === 'ninja' ? pk.hid : pk.cd <= 0, hot = pk.on > 0 || (pk.id === 'coccinelle' && pk.cd > v - 0.6);
    P.circle(x, y, 16, INK, 0.95); P.circle(x, y, 13, rdy ? 0x2a2550 : 0x1c1934);
    if (hot) P.circle(x, y, 13, 0xffffff, 0.35 + 0.3 * Math.sin(t * 30));
    P.ring(x, y, 15, 3, D.col, rdy ? 0.95 : 0.5, 0, -Math.PI / 2, Math.PI * 2 * f);
    const a = rdy ? 1 : 0.45;
    if (pk.id === 'robot') {
      P.line(x + 3, y - 9, x - 4, y + 1, 3, 0xfff176, a); P.line(x - 4, y + 1, x + 4, y - 1, 3, 0xfff176, a); P.line(x + 4, y - 1, x - 3, y + 9, 3, 0xfff176, a);
    } else if (pk.id === 'coccinelle') {
      P.circle(x, y, 8, 0xff3b4e, a); P.rect(x - 1, y - 8, 2, 16, INK, a);
      for (const [dx, dy] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) P.rect(x + dx - 1, y + dy - 1, 3, 3, INK, a);
    } else {
      P.circle(x, y, 8, D.col, a); P.rect(x - 8, y - 3, 16, 5, INK, a); P.rect(x - 5, y - 2, 3, 2, 0xffffff, a); P.rect(x + 2, y - 2, 3, 2, 0xffffff, a);
    }
  }

  /** HUD paysage des niveaux solo : une seule barre (vies + sang à gauche, heure au centre, score à droite). */
  private hudWideSolo() {
    const w = this.w, m = w.m, L = w.L, P = this.gHud, X = this.hudTxt, I = this.hudImg, VW = this.v.VW, cx = VW / 2;
    P.rect(0, 0, VW, 62, 0x0c0a1c, 0.93); P.rect(0, 62, VW, 3, C.border);
    for (let i = 0; i < Math.max(3, m.lives); i++) I.get(i < m.lives ? 'life' : 'life_off', 84 + i * 34, 19, 1);
    this.perkBadge(84 + Math.max(3, m.lives) * 34 + 4, 20);
    I.get('drop', 76, 45, 0.7);
    P.rect(88, 37, 136, 16, INK); P.rect(90, 39, 132, 12, 0x2a2244);
    P.rect(90, 39, 132 * Math.min(1, m.blood / 100), 12, m.blood < 25 ? 0xff3355 : C.blood);
    if (m.blood < 25 && Math.floor(w.t * 4) % 2) X.get("Pique quelqu'un !", 232, 45, 13, T.rose, { ox: 0 });
    if (L.infinite) {
      const sec = Math.floor(w.t), mm = Math.floor(sec / 60), ss = sec % 60;
      I.get('infinity', cx - 40, 22, 0.8); X.get(mm + ':' + (ss < 10 ? '0' : '') + ss, cx + 14, 22, 26, T.gold);
      X.get('Difficulté x' + w.nightFactor().toFixed(1), cx, 48, 12, T.dim);
    } else {
      const [h0, h1] = L.clock || [0, 6], mins = Math.floor(h0 * 60 + Math.min(1, w.t / w.dur) * (h1 - h0) * 60), hh = Math.floor(mins / 60) % 24, mm = mins % 60;
      X.get((hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm, cx, 22, 28, T.gold);
      X.get(L.name, cx, 48, 12, T.dim);
    }
    X.get(Math.floor(w.score).toLocaleString('fr-FR'), VW - 68, 22, 24, T.white, { ox: 1 });
    if (w.combo > 1) X.get('COMBO x' + w.combo, VW - 68, 48, 14, '#ff8a5c', { ox: 1 });
    // Objectif juste sous la barre, à gauche (le centre reste dégagé pour voir le moustique).
    const ob = X.get(L.objText(w), 16, 84, 15, T.gold, { ox: 0 });
    P.rrect(6, 72, ob.width + 20, m.germ ? 46 : 25, 8, 0x0c0a1c, 0.6);
    if (m.germ) { I.get('germ_w', 24, 104, 0.45).setTint(dzColor(m.germ)); X.get('Germe : ' + dzName(m.germ), 38, 104, 14, dzCss(m.germ), { ox: 0 }); }
  }

  /** Mini-carte des pièces (coin haut droit, collée au bouton son) : alliés toujours, ennemis seulement s'ils ne sont pas cachés. */
  private minimap(xr: number, y: number) {
    const w = this.w, pl = w.plan; if (!pl) return;
    const P = this.gHud, cw = 30, ch = 46, gap = 3, n = pl.rooms.length, x0 = xr - n * (cw + gap);
    P.rect(x0 - 4, y - 4, n * (cw + gap) + 5, ch + 8, INK, 0.9);
    const me = w.mos[w.me] || w.m;
    pl.rooms.forEach((r, i) => {
      const x = x0 + i * (cw + gap);
      P.rect(x, y, cw, ch, i === me.room ? 0x3a3466 : 0x221d40);
      if (i === me.room) { P.rect(x, y, cw, 2, 0xf4f1ff); P.rect(x, y + ch - 2, cw, 2, 0xf4f1ff); P.rect(x, y, 2, ch, 0xf4f1ff); P.rect(x + cw - 2, y, 2, ch, 0xf4f1ff); }
    });
    const dot = (o: World['m'], c: number, s: number) => {
      const i = pl.roomAt(o.x, o.y); if (i < 0) return;
      const r = pl.rooms[i], x = x0 + i * (cw + gap) + (o.x - r.x0) / (r.x1 - r.x0) * cw, yy = y + (o.y - r.y0) / (r.y1 - r.y0) * ch;
      P.rect(Math.round(x - s / 2), Math.round(yy - s / 2), s, s, c);
    };
    for (const o of w.mos) if (o !== me && !o.gone && o.dead <= 0 && !w.hiddenFor(o, me)) dot(o, TEAM_COL[o.team], 5);
    if (me.dead <= 0) dot(me, 0xffffff, 6);
  }

  /* ================= HUD ================= */
  private drawHUD() {
    const w = this.w, m = w.m, L = w.L, P = this.gHud, I = this.hudImg, X = this.hudTxt, VW = this.v.VW, cx = VW / 2;
    if (this.wide) { if (w.brawl) this.hudWide(); else this.hudWideSolo(); } else {
      P.rect(0, 0, VW, 90, 0x0c0a1c, 0.94); P.rect(0, 90, VW, 3, C.border); P.rect(0, 93, VW, 48, 0x0c0a1c, 0.55);
      if (!w.brawl) for (let i = 0; i < Math.max(3, m.lives); i++) I.get(i < m.lives ? 'life' : 'life_off', 30 + i * 40, 27, 1);
      this.perkBadge(w.brawl ? 140 : 30 + Math.max(3, m.lives) * 40 + 6, 27);
      if (w.brawl) X.get('Sang porté', 16, 27, 15, T.dim, { ox: 0 });
      I.get('drop', 22, 63, 1);
      P.rect(39, 51, 156, 22, INK); P.rect(42, 54, 150, 16, 0x2a2244);
      P.rect(42, 54, 150 * (m.blood / 100), 16, m.blood < 25 ? 0xff3355 : C.blood);
      if (w.brawl) X.get(Math.round(m.blood) + ' ml', 204, 62, 14, m.blood >= 99 ? T.gold : T.white, { ox: 0 });
      else if (m.blood < 25 && Math.floor(w.t * 4) % 2) X.get("Pique quelqu'un !", 204, 62, 14, T.rose, { ox: 0 });
      if (w.brawl) {
        const b = w.brawl, left = Math.max(0, Math.ceil(w.dur - w.t)), mm = Math.floor(left / 60), ss = left % 60;
        X.get(mm + ':' + (ss < 10 ? '0' : '') + ss, cx, 24, 24, left <= 15 ? T.rose : T.gold);
        const f = (v: number) => b.mode === 'roi' ? String(Math.floor(v)) : Math.floor(v) + '';
        X.get(f(b.score[0]), cx - 22, 60, 30, TEAM_CSS[0], { ox: 1 }); X.get('–', cx, 60, 22, T.dim); X.get(f(b.score[1]), cx + 22, 60, 30, TEAM_CSS[1], { ox: 0 });
        const bw = 70;
        P.rect(cx - 30 - bw, 80, bw, 6, 0x2a2244); P.rect(cx - 30 - bw * Math.min(1, b.score[0] / b.goal), 80, bw * Math.min(1, b.score[0] / b.goal), 6, TEAM_COL[0]);
        P.rect(cx + 30, 80, bw, 6, 0x2a2244); P.rect(cx + 30, 80, bw * Math.min(1, b.score[1] / b.goal), 6, TEAM_COL[1]);
      } else if (L.infinite) {
        const sec = Math.floor(w.t), mm = Math.floor(sec / 60), ss = sec % 60;
        X.get(mm + ':' + (ss < 10 ? '0' : '') + ss, cx + 18, 32, 32, T.gold);
        I.get('infinity', cx - 38, 32, 1);
        X.get('Difficulté x' + w.nightFactor().toFixed(1), cx, 68, 14, T.dim);
      } else {
        const [h0, h1] = L.clock || [0, 6], mins = Math.floor(h0 * 60 + Math.min(1, w.t / w.dur) * (h1 - h0) * 60), hh = Math.floor(mins / 60) % 24, mm = mins % 60;
        X.get((hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm, cx, 32, 34, T.gold);
        X.get(L.name, cx, 68, 14, T.dim);
      }
      if (w.brawl) X.get(w.brawl.mode === 'roi' ? 'Lit du Roi' : 'Festin', VW - 16, 30, 18, T.dim, { ox: 1 });
      else X.get(Math.floor(w.score).toLocaleString('fr-FR'), VW - 16, 30, 28, T.white, { ox: 1 });
      if (w.combo > 1 && !w.brawl) X.get('COMBO x' + w.combo, VW - 16, 64, 16, '#ff8a5c', { ox: 1 });
      if (m.germ) {
        X.get(L.objText(w), 14, 107, 15, T.gold, { ox: 0 });
        I.get('germ_w', 24, 129, 0.45).setTint(dzColor(m.germ)); X.get('Germe : ' + dzName(m.germ), 38, 129, 14, dzCss(m.germ), { ox: 0 });
      } else X.get(L.objText(w), 14, 118, 16, T.gold, { ox: 0 });
    }
    P.box(HOME.x - 20, HOME.y - 18, 40, 36, 6, C.panel2, INK, 0.9); P.rect(HOME.x - 9, HOME.y - 10, 6, 20, 0xf4f1ff); P.rect(HOME.x + 3, HOME.y - 10, 6, 20, 0xf4f1ff); // pause
    P.box(MUTE.x - 20, MUTE.y - 18, 40, 36, 6, C.panel2, INK, 0.9); I.get(sfx.muted ? 'speaker_off' : 'speaker', MUTE.x, MUTE.y, 1);

    if (w.plan) this.drawDoorArrows();
    this.drawChestArrow();
    const cc = w.chest;
    if (cc && cc.open > 0 && cc.items.length && w.t - cc.at > 3.2) {
      // Rappel permanent : un coffre mystère en poche, ouvert seulement si la mission est réussie.
      const inf = TIERS_INFO[cc.tier as Tier], txt = `${inf.name} en poche · contenu mystère ???`;
      const y = this.wide ? 120 : 148, bw = Math.min(this.v.VW - 20, 420), bx = (this.v.VW - bw) / 2;
      this.gHud.rrect(bx, y, bw, 46, 10, 0x0c0a1c, 0.8);
      this.hudTxt.get(txt, this.v.VW / 2, y + 14, 14, inf.css, { wrap: bw - 20 });
      this.hudTxt.get('Réussis la mission pour l\'ouvrir', this.v.VW / 2, y + 34, 12, '#c9c4bb');
    }

    // Bonus en partie : icône, stock (ou + pour en acheter), minuteur de l'effet en cours
    for (const B of BOOST_BTN) {
      const dt = Date.now() - (DENY[B.id] || 0), b = dt < 400 ? { ...B, x: B.x + Math.sin(dt / 25) * 5 * (1 - dt / 400) } : B;
      const n = count(b.id), act = b.id === 'panne' ? w.boost.panne / 10 : b.id === 'trompe' ? w.boost.trompe / 10 : b.id === 'berceuse' ? w.boost.berceuse / 2.5 : 0;
      P.circle(b.x, b.y + 5, b.r, INK, 0.6); P.circle(b.x, b.y, b.r + 3, act > 0 ? 0xffd166 : C.border); P.circle(b.x, b.y, b.r - 1, 0x221d40, 0.95);
      if (act > 0) P.shape(b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r, (x, y) => { const d = Math.hypot(x - b.x, y - b.y); const a = (Math.atan2(x - b.x, -(y - b.y)) + 2 * Math.PI) % (2 * Math.PI); return d < b.r - 1 && a < act * 2 * Math.PI; }, 0xffd166, 0.35);
      I.get('b_' + b.id, b.x, b.y, 1, 0, n > 0 ? 1 : 0.35);
      P.circle(b.x + 24, b.y - 24, 15, INK); P.circle(b.x + 24, b.y - 24, 13, n > 0 ? C.gold : 0x6b6596); X.get(String(n), b.x + 24, b.y - 25, 18, '#1a1530');
      if (!this.v.touch) X.get(LIVE.find(l => l.id === b.id)!.key!, b.x - 24, b.y + 24, 13, T.dim);
    }
    const can = !m.bite && !!w.findBiteSpot();
    if (!this.v.touch) {
      // Souris : pas de bouton à aller chercher (le moustique suivrait le curseur jusqu'en bas à droite).
      X.get(can ? 'CLIC pour piquer !' : 'Clic ou Espace pour piquer', VW - 16, this.v.VH - 24, can ? 18 : 15, can ? T.rose : T.dim, { ox: 1 });
      return;
    }
    if (this.wide && opt().pilot === 'joy') {
      // Joystick : base discrète en bas à gauche au repos, sous le pouce quand il est posé.
      const J = JOY, bx = J.on ? J.ox : 120, by = J.on ? J.oy : this.v.VH - 120;
      P.circle(bx, by, J.R + 6, 0xffffff, J.on ? 0.14 : 0.07); P.ring(bx, by, J.R + 6, 3, 0xffffff, J.on ? 0.35 : 0.18);
      P.circle(bx + (J.on ? J.dx : 0), by + (J.on ? J.dy : 0), 30, 0xf4f1ff, J.on ? 0.55 : 0.2);
    }
    if (w.brawl) {
      const cd = m.dashCd, ok = cd <= 0 && m.dead <= 0 && m.stun <= 0, D = DASH, tc = TEAM_COL[m.team];
      P.circle(D.x, D.y + 5, D.r, INK, 0.6); P.circle(D.x, D.y, D.r + 3, ok ? tc : 0x4a4070); P.circle(D.x, D.y, D.r - 3, ok ? 0x2a2050 : 0x221d40, 0.95);
      if (cd > 0) P.ring(D.x, D.y, D.r - 8, 6, tc, 0.8, 0, 0, Math.PI * 2 * (1 - cd / 4));
      { const bc = ok ? 0xffe36e : 0x6b6596, x = D.x, y = D.y - 10; P.line(x + 6, y - 14, x - 5, y + 1, 5, bc); P.line(x - 5, y + 1, x + 5, y + 1, 5, bc); P.line(x + 5, y + 1, x - 6, y + 15, 5, bc); } X.get('DARD', D.x, D.y + 18, 14, ok ? T.white : '#6b6596');
    }
    const r = BTN.r + (can ? Math.round(Math.sin(w.t * 10) * 1.5) * 3 : 0);
    P.circle(BTN.x, BTN.y + 6, r, INK, 0.6);
    P.circle(BTN.x, BTN.y, r + 3, can ? 0xffb3c0 : 0x4a4070);
    P.circle(BTN.x, BTN.y, r - 3, can ? C.blood : 0x3c2850, can ? 1 : 0.85);
    I.get('drop', BTN.x, BTN.y - 14, 2);
    X.get('PIQUER', BTN.x, BTN.y + 26, 17, T.white);
  }
}
