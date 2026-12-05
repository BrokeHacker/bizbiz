// Sources de lumière et meubles de chaque type de pièce, en px du jeu (pièce de 600 × 960).
//   solids : boîtes [x, y, w, h] qui projettent une ombre
//   emit   : pixels qui brillent eux-mêmes { x, y, r } (disque) ou { rect: [x, y, w, h] }, e = force 0..255
//   lights : lampes { x, y, color: 0xRRGGBB, intensity, radius, soft?, aspect? }
//   window : vitre (lumière de lune qui entre par le bas de la fenêtre)

const WARM = 0xffb36b, MOON = 0x8fb0ff, SCREEN = 0x8ccaff;

export const SCENES = {
  room: {
    solids: [[48, 208, 30, 50], [348, 213, 60, 58], [505, 110, 77, 132], [0, 395, 58, 238], [468, 378, 113, 44],
      [468, 468, 58, 50], [432, 636, 156, 50], [530, 685, 60, 62], [14, 378, 76, 32]],
    emit: [{ x: 378, y: 241, r: 15, e: 235 }, { x: 497, y: 487, r: 11, e: 235 }, { rect: [470, 624, 44, 30], e: 150 }],
    lights: [
      { x: 378, y: 241, color: WARM, intensity: 1.5, radius: 210 },
      { x: 497, y: 487, color: WARM, intensity: 1.1, radius: 150 },
      { x: 492, y: 646, color: SCREEN, intensity: 0.8, radius: 110, soft: true },
      { x: 400, y: 380, color: MOON, intensity: 0.55, radius: 170, soft: true, aspect: 0.6 },
    ],
    window: [244, 100, 126, 42],
  },
  teen: {
    solids: [[428, 185, 154, 95], [482, 280, 46, 42], [512, 640, 53, 145], [38, 380, 72, 86], [20, 560, 32, 120],
      [440, 698, 72, 38], [18, 150, 96, 120]],
    emit: [
      ...[25, 55, 85, 115, 145, 175, 205, 235, 265, 295, 325, 355, 385, 415, 445, 475, 505, 535, 565].map(x => ({ x, y: 64, r: 5, e: 200 })),
      { rect: [468, 204, 70, 36], e: 160 }, { x: 450, y: 172, r: 10, e: 210 }, { rect: [400, 600, 72, 50], e: 90 },
    ],
    lights: [
      { x: 90, y: 70, color: 0xff7aa8, intensity: 0.55, radius: 110 },
      { x: 230, y: 70, color: 0x7dffa8, intensity: 0.5, radius: 110 },
      { x: 400, y: 70, color: 0xffd166, intensity: 0.55, radius: 110 },
      { x: 540, y: 70, color: 0x8fd8ff, intensity: 0.5, radius: 110 },
      { x: 503, y: 236, color: SCREEN, intensity: 1.2, radius: 220 },
      { x: 450, y: 175, color: 0xff6ec7, intensity: 0.9, radius: 130 },
      { x: 436, y: 640, color: 0xff4d5e, intensity: 0.7, radius: 110, soft: true },
      { x: 330, y: 300, color: MOON, intensity: 0.45, radius: 170, soft: true, aspect: 0.6 },
    ],
    window: [252, 96, 106, 48],
  },
  parents: {
    solids: [[95, 236, 272, 270], [383, 230, 62, 62], [498, 108, 94, 154], [470, 358, 110, 74], [35, 293, 42, 64],
      [0, 378, 58, 162], [530, 850, 70, 80]],
    emit: [{ x: 70, y: 698, r: 9, e: 230 }],
    lights: [
      { x: 70, y: 698, color: 0xffa3c4, intensity: 1.2, radius: 200 },
      { x: 430, y: 330, color: MOON, intensity: 0.6, radius: 190, soft: true, aspect: 0.6 },
    ],
    window: [400, 94, 118, 50],
  },
};

/** Meubles posés sous les dormeurs (mêmes boîtes que furniture() dans backgrounds.ts), en coordonnées de la pièce. */
export function personSolids(p) {
  if (p.furn === 'bed') return [[p.x - 128, p.y - 64, 256, 128]];
  if (p.furn === 'couch') return [[p.x - 132, p.y - 60, 264, 120]];
  return [];
}
