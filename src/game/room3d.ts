// @ts-nocheck
/* Chambre de Gérard en vraie 3D (niveau 1-1, paysage). Rendue hors écran puis plaquée dans Phaser (voir render.ts). */
import * as THREE from 'three';

export const RW = 1000, RD = 720;
/** Hauteur du plan où l'on plaque les sprites 2D (dessus du matelas). */
export const PLANE_Y = 50;

export class Room3D {
  canvas = document.createElement('canvas');
  private renderer: THREE.WebGLRenderer; private cam: THREE.PerspectiveCamera; private scene = new THREE.Scene();
  private camT = new THREE.Vector3(); private init = false;
  private hemi: THREE.HemisphereLight; private base = 1.9;
  private DIST = 800; private PITCH = 50; private FOV = 42;

  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.6; r.setPixelRatio(1);
    const scene = this.scene; scene.background = new THREE.Color(0x0d0a1f); scene.fog = new THREE.Fog(0x0d0a1f, 1400, 3200);
    this.cam = new THREE.PerspectiveCamera(this.FOV, 2, 10, 3000);
/* ---------- textures pixel (canvas, « nearest ») ---------- */
    const WH = 300;
    const tex = (w, h, draw, rep) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
      if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
      t.anisotropy = 4; return t;
    };
    const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const P = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // sol : planches sombres
    const woodTex = tex(128, 128, (g, w, h) => {
      const cols = ['#4b3a3c', '#54413f', '#443436', '#503e40'];
      for (let i = 0; i < 8; i++) { P(g, 0, i * 16, w, 16, cols[i % 4]); P(g, 0, i * 16, w, 1, '#2a1e24'); P(g, 0, i * 16 + 15, w, 1, '#352830'); const o = (i * 41) % 128; P(g, o, i * 16, 1, 16, '#2a1e24');
        for (let k = 0; k < 10; k++) P(g, (rnd() * w) | 0, i * 16 + 3 + ((rnd() * 10) | 0), 5 + ((rnd() * 16) | 0), 1, 'rgba(20,10,14,.35)'); }
    }, [10, 7]);
    // papier peint : nord (lavande, fleurs de lys) / est & ouest (rose, rayures)
    const paperN = tex(64, 64, (g, w, h) => {
      P(g, 0, 0, w, h, '#6a5a8c'); for (let x = 0; x < w; x += 32) P(g, x, 0, 16, h, '#705f93');
      [[16, 14], [48, 46]].forEach(([x, y]) => { P(g, x - 1, y - 6, 3, 12, '#8a78b4'); P(g, x - 5, y - 2, 11, 3, '#8a78b4'); P(g, x - 3, y - 5, 2, 3, '#8a78b4'); P(g, x + 2, y - 5, 2, 3, '#8a78b4'); });
    }, [RW / 110, 1.8]);
    const paperE = tex(64, 64, (g, w, h) => {
      P(g, 0, 0, w, h, '#a06a88'); for (let x = 0; x < w; x += 16) { P(g, x, 0, 8, h, '#8f5c7b'); }
      [[8, 12], [24, 40], [40, 20], [56, 52]].forEach(([x, y]) => { P(g, x - 1, y - 4, 3, 8, '#b87fa0'); P(g, x - 3, y - 1, 7, 2, '#b87fa0'); });
    }, [RD / 110, 1.8]);
    const boards = tex(32, 32, (g, w, h) => { P(g, 0, 0, w, h, '#2b3350'); for (let x = 0; x < w; x += 8) { P(g, x, 0, 1, h, '#1b2038'); P(g, x + 1, 0, 1, h, '#38426a'); } }, [RW / 48, 1]);
    const boardsE = tex(32, 32, (g, w, h) => { P(g, 0, 0, w, h, '#2b3350'); for (let x = 0; x < w; x += 8) { P(g, x, 0, 1, h, '#1b2038'); P(g, x + 1, 0, 1, h, '#38426a'); } }, [RD / 48, 1]);
    const rugTex = tex(128, 96, (g, w, h) => {
      const e = (rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(64, 48, rx, ry, 0, 0, 7); g.fill(); };
      e(63, 47, '#7a6286'); e(58, 42, '#a8809c'); e(50, 35, '#8d6d93'); e(46, 31, '#b48ca6');
      for (let a = 0; a < 12; a++) { const x = 64 + Math.cos(a / 12 * 6.283) * 40, y = 48 + Math.sin(a / 12 * 6.283) * 26; P(g, x - 1, y - 1, 3, 3, '#6a527a'); }
      P(g, 63, 24, 3, 25, '#6a527a'); P(g, 63, 47, 22, 3, '#6a527a'); P(g, 62, 46, 5, 5, '#503a60');
    });
    const winTex = tex(64, 80, (g, w, h) => {
      P(g, 0, 0, w, h, '#d8d4e6'); for (let y = 0; y < 72; y += 1) { P(g, 4, 4 + y, 56, 1, y < 36 ? '#5f82c4' : '#4a6aa8'); }
      for (let i = 0; i < 18; i++) P(g, 6 + ((i * 17) % 50), 6 + ((i * 29) % 60), 2, 2, '#c8d8ff');
      P(g, 30, 4, 4, 72, '#d8d4e6'); P(g, 4, 22, 56, 3, '#d8d4e6'); P(g, 4, 40, 56, 3, '#d8d4e6'); P(g, 4, 58, 56, 3, '#d8d4e6'); P(g, 0, 74, 64, 6, '#c2bdd6');
    });
    const rocketTex = tex(36, 48, (g, w, h) => { P(g, 0, 0, w, h, '#1b2440'); for (let i = 0; i < 14; i++) P(g, (i * 13) % 34, (i * 19) % 44, 2, 2, '#fff'); P(g, 15, 10, 8, 20, '#e8e8f0'); P(g, 17, 6, 4, 4, '#e84a4a'); P(g, 11, 24, 4, 8, '#e84a4a'); P(g, 23, 24, 4, 8, '#e84a4a'); P(g, 17, 16, 4, 4, '#4ab0e8'); P(g, 17, 32, 4, 6, '#ffb040'); P(g, 0, 40, w, 8, '#3a7a4a'); P(g, 0, 0, w, 1, '#d8d4e6'); });
    const dinoTex = tex(36, 44, (g, w, h) => { P(g, 0, 0, w, h, '#a9b88a'); P(g, 8, 14, 16, 14, '#6b3d2a'); P(g, 22, 8, 8, 8, '#6b3d2a'); P(g, 10, 28, 4, 8, '#6b3d2a'); P(g, 20, 28, 4, 8, '#6b3d2a'); P(g, 4, 20, 6, 3, '#6b3d2a'); P(g, 0, 36, w, 8, '#6a8a58'); });
    const darkPoster = tex(32, 40, (g, w, h) => { P(g, 0, 0, w, h, '#1a2230'); P(g, 8, 8, 16, 20, '#2e5a50'); P(g, 12, 12, 8, 8, '#4a8a6a'); P(g, 6, 32, 20, 2, '#5a6a80'); });
    const mapPoster = tex(32, 40, (g, w, h) => { P(g, 0, 0, w, h, '#c9c6d6'); P(g, 4, 4, 24, 32, '#98a2b8'); for (let i = 0; i < 6; i++) P(g, 6 + i * 4, 8 + (i % 3) * 8, 3, 3, '#5a6a88'); });
    const faceTex = tex(32, 32, (g, w, h) => {
      P(g, 0, 0, w, h, '#f0b98d'); P(g, 0, 0, w, 11, '#3b2a1a'); P(g, 0, 0, 4, 20, '#3b2a1a'); P(g, 28, 0, 4, 20, '#3b2a1a');
      P(g, 7, 16, 6, 2, '#2a1a12'); P(g, 19, 16, 6, 2, '#2a1a12'); P(g, 12, 24, 8, 4, '#7a3030'); P(g, 6, 20, 3, 2, '#d98a8a'); P(g, 23, 20, 3, 2, '#d98a8a');
    });
    const blanketTex = tex(64, 64, (g, w, h) => { P(g, 0, 0, w, h, '#3d7ad6'); for (let i = 0; i < 8; i++) { P(g, 0, i * 8, w, 4, '#2f64b5'); P(g, 0, i * 8 + 4, w, 1, '#6da2f0'); } });
    
    const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...o });
    const EM = (color, em, k = 1.6) => new THREE.MeshStandardMaterial({ color, emissive: em, emissiveIntensity: k, roughness: 0.6 });
    const box = (w, h, d, mat, x, y, z, parent = scene, cast = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
    };
    const pln = (w, h, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
    
    /* ---------- sol, murs ---------- */
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(RW / 2, 0, RD / 2); floor.receiveShadow = true; scene.add(floor);
    const WB = 96; // hauteur du soubassement
    pln(RW, WH - WB, new THREE.MeshStandardMaterial({ map: paperN, roughness: 1 }), RW / 2, WB + (WH - WB) / 2, 0);
    pln(RW, WB, new THREE.MeshStandardMaterial({ map: boards, roughness: 1 }), RW / 2, WB / 2, 0.6);
    pln(RD, WH - WB, new THREE.MeshStandardMaterial({ map: paperE, roughness: 1 }), RW, WB + (WH - WB) / 2, RD / 2, -Math.PI / 2);
    pln(RD, WB, new THREE.MeshStandardMaterial({ map: boardsE, roughness: 1 }), RW - 0.6, WB / 2, RD / 2, -Math.PI / 2);
    pln(RD, WH - WB, new THREE.MeshStandardMaterial({ map: paperE, roughness: 1 }), 0, WB + (WH - WB) / 2, RD / 2, Math.PI / 2);
    pln(RD, WB, new THREE.MeshStandardMaterial({ map: boardsE, roughness: 1 }), 0.6, WB / 2, RD / 2, Math.PI / 2);
    const rail = M(0x161b30); box(RW, 6, 4, rail, RW / 2, WB - 3, 2, scene, false); box(4, 6, RD, rail, RW - 2, WB - 3, RD / 2, scene, false); box(4, 6, RD, rail, 2, WB - 3, RD / 2, scene, false);
    box(RW, 14, 5, M(0x161b30), RW / 2, 0, 2.5, scene, false); box(5, 14, RD, M(0x161b30), RW - 2.5, 0, RD / 2, scene, false); box(5, 14, RD, M(0x161b30), 2.5, 0, RD / 2, scene, false);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ map: rugTex, transparent: true, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.scale.set(210, 150, 1); rug.position.set(560, 1.4, 430); rug.receiveShadow = true;
    { const uv = rug.geometry.attributes.uv, pos = rug.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) * 0.5 + 0.5, pos.getY(i) * 0.5 + 0.5); }
    scene.add(rug);
    
    /* ---------- fenêtre, posters ---------- */
    const WX = 210; // centre de la fenêtre (mur nord)
    pln(140, 175, new THREE.MeshStandardMaterial({ map: winTex, emissive: 0x6f8fe0, emissiveMap: winTex, emissiveIntensity: 1.3 }), WX, 200, 1.5);
    pln(40, 50, new THREE.MeshBasicMaterial({ map: mapPoster }), 60, 190, 1.5);
    pln(46, 58, new THREE.MeshBasicMaterial({ map: darkPoster }), 520, 262, 1.5);
    pln(86, 112, new THREE.MeshBasicMaterial({ map: rocketTex }), RW - 1.5, 200, 250, -Math.PI / 2);
    pln(86, 104, new THREE.MeshBasicMaterial({ map: dinoTex }), RW - 1.5, 190, 560, -Math.PI / 2);
    // étagère murale (mur est) : livres, nounours
    box(24, 6, 170, M(0x6b4325), RW - 12, 172, 400, scene, false);
    [[0x3f8a8a, 20, 36], [0x2e5a50, 18, 40], [0x6a527a, 16, 34]].forEach(([c, d, h], i) => box(14, h, d, M(c), RW - 12, 178, 330 + i * 24, scene, false));
    { const b = M(0x9a5a38); box(18, 24, 22, b, RW - 12, 178, 445, scene, false); box(16, 16, 16, b, RW - 12, 202, 445, scene, false); box(5, 6, 5, b, RW - 12, 216, 438, scene, false); box(5, 6, 5, b, RW - 12, 216, 452, scene, false); }
    box(16, 28, 16, M(0x6a8ab8), RW - 12, 178, 475, scene, false);
    
    /* ---------- bureau, chaise, ordi ---------- */
    const DX = 215, DZ = 52;
    box(240, 8, 90, M(0xb98a5a), DX, 74, DZ); box(8, 74, 84, M(0x7a5638), DX - 116, 0, DZ); box(78, 66, 84, M(0x4a3a4a), DX + 76, 8, DZ);
    [0, 1, 2].forEach(i => box(66, 18, 2, M(0x6b5a6b), DX + 76, 12 + i * 21, DZ + 43, scene, false));
    const laptopBase = box(62, 4, 44, M(0x2b3040), DX - 10, 82, DZ + 4); const laptopScr = box(60, 40, 3, EM(0x7ad8ff, 0x3ab8ff, 2.2), DX - 10, 84, DZ - 16, scene, false); laptopScr.rotation.x = -0.22;
    box(14, 2, 10, M(0x3a3f50), DX + 40, 82, DZ + 14, scene, false); box(14, 16, 14, M(0x5a4a7a), DX - 96, 82, DZ + 10, scene, false);
    box(4, 10, 4, M(0xffb040), DX - 98, 98, DZ + 8, scene, false);
    const lampBase = box(16, 6, 16, M(0x5a3a28), DX + 50, 82, DZ - 18); box(5, 26, 5, M(0x5a3a28), DX + 50, 88, DZ - 18);
    box(30, 26, 30, EM(0xffe49a, 0xffc850, 2.4), DX + 50, 112, DZ - 18, scene, false);
    const lampL = new THREE.PointLight(0xffb850, 5500, 560, 1.6); lampL.position.set(DX + 50, 125, DZ + 8); scene.add(lampL);
    const laptopL = new THREE.PointLight(0x58b8ff, 3500, 420, 1.6); laptopL.position.set(DX - 10, 110, DZ + 40); scene.add(laptopL);
    { const c = M(0x7a4a34); box(52, 6, 50, c, DX - 10, 42, 150); box(52, 52, 6, c, DX - 10, 48, 174); box(6, 42, 6, c, DX - 30, 0, 135, scene, false); box(6, 42, 6, c, DX + 10, 0, 135, scene, false); box(6, 42, 6, c, DX - 30, 0, 165, scene, false); box(6, 42, 6, c, DX + 10, 0, 165, scene, false); }
    // piles de livres au sol près du bureau
    box(46, 8, 34, M(0x2e5a50), 80, 0, 150, scene, false); box(40, 8, 30, M(0x6a3a3a), 82, 8, 150, scene, false); box(32, 6, 24, M(0xc9c0d8), 80, 16, 152, scene, false);
    
    /* ---------- bibliothèque (coin) ---------- */
    { const bx = 470, bz = 28, wd = M(0x7a4a2a);
      box(6, 250, 44, wd, bx - 62, 0, bz); box(6, 250, 44, wd, bx + 62, 0, bz); box(130, 250, 4, M(0x3a2a22), bx, 0, bz - 20, scene, false);
      for (let r = 0; r < 6; r++) box(124, 5, 42, wd, bx, 6 + r * 42, bz, scene, false);
      const cs = [0x3f8a8a, 0x8a5a2a, 0xd2a84a, 0x2e5a50, 0x7a2a3a, 0x4a5a9a];
      for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) if ((i * 5 + r * 3) % 7 !== 0) box(10, 26 + ((i * 7 + r) % 10), 24, M(cs[(i + r * 2) % 6]), bx - 54 + i * 13.5, 11 + r * 42, bz + 3, scene, false);
      box(16, 22, 16, M(0x58a86a), bx - 30, 255, bz, scene, false); box(14, 24, 14, M(0x4a8ad0), bx + 20, 255, bz, scene, false); box(26, 8, 20, M(0x2e5a50), bx + 40, 255, bz, scene, false); }
    
    /* ---------- coffre à jouets, plante, désordre ---------- */
    { const tb = M(0x9a6a40); box(110, 46, 80, tb, 920, 0, 130); box(100, 4, 70, M(0x6b4a2a), 920, 46, 130, scene, false);
      box(22, 22, 22, M(0x58c27d), 890, 48, 120, scene, false); box(20, 20, 20, M(0x4a7fd9), 925, 48, 140, scene, false); box(26, 16, 34, M(0xe84a4a), 940, 48, 108, scene, false);
      const bm = M(0x8a5a38); box(26, 22, 20, bm, 905, 48, 150, scene, false); box(18, 16, 16, bm, 905, 68, 150, scene, false);
      box(60, 40, 50, M(0x7a6a58), 830, 0, 54);                               // carton
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(26, 20, 46, 10), M(0xb0603a)); pot.position.set(930, 23, 290); pot.castShadow = true; scene.add(pot);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, lf = box(16, 5, 64, M(i % 2 ? 0x3a8a4a : 0x4aa05a), 930 + Math.cos(a) * 22, 78 + (i % 3) * 10, 290 + Math.sin(a) * 22, scene, false); lf.rotation.y = -a + 1.57; lf.rotation.x = -0.5; }
    }
    const toss = (w, h, d, c, x, z, ry = 0, y = 0) => { const m = box(w, h, d, M(c), x, y, z, scene, false); m.rotation.y = ry; return m; };
    toss(44, 6, 30, 0xd6d0e0, 640, 590, 0.4); toss(26, 10, 14, 0x3a4060, 600, 640, 0.2); toss(26, 10, 14, 0x3a4060, 640, 650, -0.2);   // chaussures
    toss(40, 5, 52, 0x6a527a, 760, 610, 0.5); toss(46, 4, 40, 0xe4e0ec, 760, 470, 0.9); toss(20, 4, 12, 0xd8d4e0, 420, 360, 0.3); toss(26, 14, 16, 0xc8683a, 720, 330, 0.5, 0);
    toss(46, 5, 34, 0x8a98b4, 300, 330, 0.2);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(16, 12, 8), M(0xe8883c)); ball.position.set(380, 16, 560); ball.castShadow = true; scene.add(ball);
    
    const BX0 = 10, BX1 = 300, BZ = 520, BWD = 190, BXC = (BX0 + BX1) / 2;
    box(BX1 - BX0, 26, BWD, M(0x6b4325), BXC, 0, BZ); box(BX1 - BX0 - 10, 20, BWD - 12, M(0xf1ece0), BXC, 26, BZ);
    box(12, 90, BWD, M(0x5a3720), BX0 + 6, 0, BZ); box(12, 40, BWD, M(0x5a3720), BX1 - 6, 0, BZ);
    box(46, 40, 46, M(0x7a4d2a), 40, 0, 360);
    /* ---------- lumières ---------- */
    const hemi = new THREE.HemisphereLight(0xa59ad8, 0x4a3a60, 1.9); scene.add(hemi);
    const fill = new THREE.DirectionalLight(0x8a9cd8, 0.9); fill.position.set(300, 600, 900); scene.add(fill);
    // lune par la fenêtre : un projecteur qui dessine les carreaux au sol
    const cookie = tex(64, 64, (g, w, h) => { P(g, 0, 0, w, h, '#000'); P(g, 8, 4, 22, 26, '#fff'); P(g, 33, 4, 22, 26, '#fff'); P(g, 8, 34, 22, 26, '#fff'); P(g, 33, 34, 22, 26, '#fff'); });
    const moon = new THREE.SpotLight(0xa8c4ff, 8e4, 2000, 0.45, 0.4, 1.6); moon.position.set(WX, 210, 24); moon.target.position.set(560, 0, 430); moon.map = cookie;
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0004; moon.shadow.radius = 3; scene.add(moon, moon.target);
    // faisceau visible
    { const g = new THREE.BufferGeometry(); const v = [WX - 62, 270, 8, WX + 62, 270, 8, 700, 0, 380, 470, 0, 380, WX - 62, 130, 8, WX + 62, 130, 8, 700, 0, 560, 470, 0, 560];
      const col = [1, 1, 1, 1, 1, 1, .1, .1, .1, .1, .1, .1, 1, 1, 1, 1, 1, 1, .1, .1, .1, .1, .1, .1];
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6, 0, 4, 2, 4, 6, 2, 1, 5, 3, 5, 7, 3]);
      const beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: 0x9db8ff })); scene.add(beam); }
    
    
    this.hemi = hemi;
  }

  setSize(w: number, h: number) { this.renderer.setSize(w, h, false); this.cam.aspect = w / h; }

  /** Cadre la caméra sur le moustique (coordonnées de la pièce) et dessine. light = éclairage de la pièce quand quelqu'un craque (0..1). */
  frame(mx: number, mz: number, dt: number, light = 0) {
    const cam = this.cam, pr = this.PITCH * Math.PI / 180;
    const tgt = new THREE.Vector3(Math.max(260, Math.min(RW - 260, mx)), 70, Math.max(120, Math.min(RD - 130, mz - 90)));
    if (!this.init) { this.camT.copy(tgt); this.init = true; } else this.camT.lerp(tgt, 1 - Math.pow(0.0006, dt));
    cam.fov = Math.max(26, Math.min(62, 2 * Math.atan(Math.tan(this.FOV * Math.PI / 360) * 2.16 / cam.aspect) * 180 / Math.PI)); cam.updateProjectionMatrix();
    cam.position.set(this.camT.x, Math.sin(pr) * this.DIST + this.camT.y, this.camT.z + Math.cos(pr) * this.DIST); cam.lookAt(this.camT); cam.updateMatrixWorld();
    this.hemi.intensity = this.base + light * 3;
    this.renderer.render(this.scene, cam);
  }

  /** Inverse de (projection × vue) : sert au shader qui plaque le monde 2D sur le plan du lit. */
  invViewProj() {
    const m = new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse); return m.invert().elements;
  }
  /** Zone du plan (y = py) vue par la caméra : boîte englobante des 4 coins de l'écran. */
  footprint(py: number) {
    const rc = new THREE.Raycaster(), xs: number[] = [], zs: number[] = [];
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { rc.setFromCamera({ x, y }, this.cam); const o = rc.ray.origin, d = rc.ray.direction, t = (py - o.y) / d.y; xs.push(o.x + d.x * t); zs.push(o.z + d.z * t); }
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  }
  /** Point du monde (x, z) à l'écran (0..1), pour les repères éventuels. */
  project(x: number, y: number, z: number) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }
  destroy() {
    // libère vraiment le contexte WebGL (iOS en tolère très peu : sinon fuite → gel de tout le jeu)
    try { this.scene.traverse((o: any) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x: any) => { x.map?.dispose?.(); x.dispose?.(); }); }); } catch { }
    try { this.renderer.dispose(); this.renderer.forceContextLoss(); } catch { }
    try { this.renderer.domElement.width = 1; this.renderer.domElement.height = 1; } catch { }
  }
}
