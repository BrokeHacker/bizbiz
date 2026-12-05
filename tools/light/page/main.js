// BzzBzz — éclairage d'une pièce par pixelcore (vue du dessus). Page pilotée par build.py :
//   index.html?job=<nom>  lit ../work/jobs/<nom>.png (le décor, réduit d'un facteur K) et <nom>.json
// Le décor du jeu sert d'albedo ; le moteur calcule la lumière (lampes, ombres des meubles, lune, halo).
import { createApp, setFrame, keyLight, bakeScene, layerStack, Z, mergeEnv, withUrlEnv, addAreaLight, hexToLinear } from '../../pixelcore/assets/engine/pixelcore.js';

const job = new URLSearchParams(location.search).get('job');
const J = await (await fetch(`../work/jobs/${job}.json`)).json();
const K = J.K, Wd = Math.round(600 / K), Hd = Math.round(960 / K);
setFrame(Wd, Hd);

const img = new Image(); img.src = `../work/jobs/${job}.png`; await img.decode();
const cx = new OffscreenCanvas(Wd, Hd).getContext('2d'); cx.drawImage(img, 0, 0);
const PIX = cx.getImageData(0, 0, Wd, Hd).data;

const inBox = (x, y, [a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h;
const solidAt = (x, y) => J.solids.some(s => inBox(x, y, s));
const emisAt = (x, y) => {
  for (const e of J.emit) if (e.rect ? inBox(x, y, e.rect) : (x - e.x) ** 2 + (y - e.y) ** 2 <= e.r * e.r) return e.e;
  return J.window && inBox(x, y, J.window) ? 70 : 0;
};

const STACK = layerStack({ planes: [{ name: 'far', z: 0.92 }], near: 0, haze: { color: [0.05, 0.05, 0.08], near: [0.03, 0.03, 0.05], to: 0.62 } });

function bake(seed, view) {
  return bakeScene({
    seed, view, layers: STACK.layers,
    stages: [{
      name: 'room', paint(ctx) {
        const P = ctx.layers.surface;
        for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
          const i = (y * Wd + x) * 4, c = (PIX[i] << 16) | (PIX[i + 1] << 8) | PIX[i + 2];
          const gx = x * K + K / 2, gy = y * K + K / 2, e = emisAt(gx, gy), solid = !e && solidAt(gx, gy);
          // sol et murs : reçoivent la lumière sans la bloquer ; meubles : plus près, ils font de l'ombre
          P.brush({ z: solid ? Z.PROP : Z.WALL, occ: solid ? 255 : 0, emis: e });
          P.put(x, y, c);
        }
        P.computeNormals(0, 0, Wd, Hd, 1, 10);
      },
    }],
  });
}

// Pas de soleil : la nuit, une faible lumière ambiante bleutée, les lampes font le reste.
const ENV = withUrlEnv(STACK.apply(mergeEnv({
  palette: null,
  sky: { top: [0.01, 0.01, 0.02], bottom: [0.02, 0.02, 0.04] },
  ambient: { near: [0.16, 0.16, 0.24], far: [0.16, 0.16, 0.24] },
  gi: { sky: [0, 0, 0], emissiveGain: 2.2 },
  dark: 0.5, darkFar: 0.5, darkAmbient: 0.7,
  lights: { wobble: 0.25, soak: 10, shadow: 3, shadowMin: 0.3, normal: 0.45, dither: 0.02 },
  bloom: { threshold: 0.85, intensity: 1.3, radius: 3, quant: 0.05, glow: { gain: 1.5, radius: 3, window: 3 } },
  grade: { dither: 0.03, ditherFar: 0 },
  litClamp: 0.95, emissiveGain: 0.6, toe: [0.01, 0.01, 0.016, 5], actorLight: [0.1, 0.1, 0.12],
}, keyLight({ azimuth: 100, elevation: 70 }))));
ENV.sun.intensity = 0;                    // la clé doit exister (direction), mais éteinte

function roomScene(app) {
  const B = bake(app.seed, [app.width, app.height]);
  return {
    enter() { app.renderer?.setEnvironment(ENV); app.setLayers(B); },
    time() {},
    render(r) {
      for (const l of J.lights) {
        r.addLight({ x: l.x / K, y: l.y / K, radius: l.radius / K, color: hexToLinear(l.color), intensity: l.intensity, kind: 'point',
          ...(l.soft ? { soft: true, gi: 0.2 } : {}), ...(l.aspect ? { aspect: l.aspect } : {}) });
      }
      if (J.window) {
        const [x, y, w, h] = J.window;
        addAreaLight(r, { shape: 'rect', x: x / K, y: y / K, w: w / K, h: h / K, edges: 'b', offset: 1, color: [0.45, 0.6, 1], intensity: 0.5, radius: 160 / K });
      }
    },
  };
}

const app = await createApp({ canvas: document.getElementById('view'), width: Wd, height: Hd, seed: 1, scenes: { room: roomScene }, initial: 'room', rendererOptions: { depth: STACK.depth } });
app.start();
