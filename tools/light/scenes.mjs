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

  // ── Chapitres 2 à 5 ─────────────────────────────────────────────────────────
  tent: {
    solids: [[470, 470, 60, 80], [462, 800, 64, 84], [130, 640, 60, 60], [90, 520, 18, 46], [60, 726, 104, 48], [400, 410, 80, 40],
      [330, 730, 80, 56], [240, 874, 30, 40], [80, 150, 70, 40], [450, 150, 70, 40]],
    emit: [{ rect: [290, 234, 20, 18], e: 245 }, { x: 196, y: 449, r: 9, e: 235 }, { x: 20, y: 960, r: 26, e: 200 }],
    lights: [
      { x: 300, y: 250, color: 0xffd9a0, intensity: 1.0, radius: 230 },
      { x: 206, y: 449, color: 0xfff1c1, intensity: 0.9, radius: 120 },
      { x: 30, y: 940, color: 0xff8a3a, intensity: 1.0, radius: 220 },
      { x: 300, y: 600, color: MOON, intensity: 0.2, radius: 220, soft: true },
    ],
  },
  colo: {
    solids: [
      ...[280, 450, 620, 790].flatMap(y => [[40, y - 52, 240, 104], [320, y - 52, 240, 104]]),
      ...[280, 450, 620, 790].flatMap(y => [[240, y + 56, 40, 28], [320, y + 56, 40, 28]]),
      [490, 88, 92, 50], [260, 860, 90, 44],
    ],
    emit: [{ x: 276, y: 345, r: 6, e: 235 }, { x: 356, y: 515, r: 6, e: 235 }, { x: 276, y: 855, r: 6, e: 235 }],
    lights: [
      { x: 286, y: 345, color: 0xfff1c1, intensity: 0.9, radius: 120 },
      { x: 366, y: 515, color: 0xfff1c1, intensity: 0.9, radius: 120 },
      { x: 286, y: 855, color: 0xfff1c1, intensity: 0.9, radius: 120 },
      { x: 305, y: 330, color: MOON, intensity: 0.6, radius: 200, soft: true, aspect: 0.6 },
    ],
    window: [250, 96, 110, 48],
  },
  train: {
    solids: [
      ...[268, 450, 680, 862].flatMap(y => [[50, y - 52, 240, 104], [310, y - 52, 240, 104]]),
      [270, 338, 60, 34], [270, 750, 60, 34], [290, 490, 20, 60], [290, 890, 20, 60],
      [60, 172, 220, 16], [320, 172, 220, 16], [60, 596, 220, 16], [320, 596, 220, 16],
    ],
    emit: [{ x: 70, y: 430, r: 7, e: 235 }, { x: 510, y: 430, r: 7, e: 235 }, { x: 70, y: 842, r: 7, e: 235 }, { x: 510, y: 842, r: 7, e: 235 }],
    lights: [
      { x: 70, y: 430, color: 0xffd166, intensity: 1.3, radius: 200 },
      { x: 510, y: 430, color: 0xffd166, intensity: 1.3, radius: 200 },
      { x: 70, y: 842, color: 0xffd166, intensity: 1.3, radius: 200 },
      { x: 510, y: 842, color: 0xffd166, intensity: 1.3, radius: 200 },
      { x: 34, y: 360, color: MOON, intensity: 0.7, radius: 230, soft: true }, { x: 300, y: 300, color: 0xffd166, intensity: 0.4, radius: 160, soft: true },
      { x: 34, y: 772, color: MOON, intensity: 0.7, radius: 230, soft: true }, { x: 300, y: 712, color: 0xffd166, intensity: 0.4, radius: 160, soft: true },
    ],
  },
  bus: {
    solids: [[137, 195, 66, 62], ...[158, 232, 368, 442].flatMap(x => [372, 500, 628, 756, 884].map(y => [x - 33, y - 31, 66, 62])),
      [96, 160, 180, 40], [500, 220, 26, 34]],
    emit: [{ rect: [90, 130, 420, 18], e: 120 }, { rect: [254, 143, 92, 12], e: 220 }, { rect: [466, 162, 32, 12], e: 210 },
      ...[330, 458, 586, 714, 842].flatMap(y => [{ x: 272, y, r: 6, e: 220 }, { x: 328, y: y + 64, r: 6, e: 220 }])],
    lights: [
      { x: 300, y: 150, color: 0xff8a3a, intensity: 0.9, radius: 150 },
      { x: 482, y: 168, color: 0xff8a3a, intensity: 0.7, radius: 100 },
      { x: 300, y: 140, color: 0x9fd3ff, intensity: 0.5, radius: 200, soft: true, aspect: 0.4 },
      ...[330, 586, 842].map(y => ({ x: 300, y: y + 32, color: 0xffc94a, intensity: 0.7, radius: 110 })),
      ...[250, 506, 762].map(y => ({ x: 74, y, color: 0xffd166, intensity: 0.5, radius: 110, soft: true })),
      ...[378, 634, 890].map(y => ({ x: 526, y, color: 0xffd166, intensity: 0.5, radius: 110, soft: true })),
    ],
  },
  library: {
    solids: [[30, 80, 540, 60], [6, 180, 40, 760], [554, 180, 40, 760], [220, 180, 160, 60], [470, 840, 70, 46], [88, 858, 44, 44],
      ...[[165, 360], [435, 360], [165, 640], [435, 640]].flatMap(([x, y]) => [[x - 112, y - 44, 224, 92], [x - 80, y + 80, 56, 44], [x + 24, y + 80, 56, 44]])],
    emit: [[165, 330], [435, 330], [165, 610], [435, 610]].map(([x, y]) => ({ x, y, r: 12, e: 230 })),
    lights: [
      ...[[165, 360], [435, 360], [165, 640], [435, 640]].map(([x, y]) => ({ x, y: y - 22, color: 0xffd98a, intensity: 1.4, radius: 220 })),
      { x: 300, y: 210, color: 0xffd98a, intensity: 0.6, radius: 150, soft: true },
    ],
  },
  cinema: {
    solids: [96, 182, 268, 354, 440, 526].flatMap(x => [400, 528, 656, 784, 912].map(y => [x - 12 - 32, y - 30, 64, 60])),
    emit: [{ rect: [40, 140, 520, 34], e: 240 }, { rect: [548, 290, 50, 22], e: 180 },
      ...[320, 480, 640, 800].map(y => ({ x: 14, y, r: 9, e: 220 }))],
    lights: [
      { x: 150, y: 180, color: 0x9fc3ff, intensity: 1.3, radius: 420 },
      { x: 450, y: 180, color: 0x9fc3ff, intensity: 1.3, radius: 420 },
      { x: 300, y: 600, color: 0xdfe8ff, intensity: 0.35, radius: 360, soft: true, aspect: 0.5 },
      ...[320, 480, 640, 800].map(y => ({ x: 24, y, color: 0xffb34a, intensity: 0.8, radius: 110 })),
      { x: 570, y: 312, color: 0x7dffa8, intensity: 0.7, radius: 90 },
    ],
  },
  plane: {
    solids: [[110, 190, 140, 50], [350, 190, 140, 50], [110, 250, 380, 14],
      ...[128, 202, 398, 472].flatMap(x => [330, 450, 570, 690, 810, 930].map(y => [x - 32, y - 30, 64, 60]))],
    emit: [...[300, 420, 540, 660, 780, 900].flatMap(y => [{ rect: [264, y, 4, 8], e: 200 }, { rect: [332, y, 4, 8], e: 200 }]),
      { rect: [500, 206, 30, 14], e: 180 }, { rect: [84, 206, 16, 20], e: 160 }],
    lights: [
      ...[340, 580, 820].map(y => ({ x: 300, y, color: 0xffd166, intensity: 0.6, radius: 150, soft: true, aspect: 0.5 })),
      ...[300, 540, 780].flatMap(y => [{ x: 70, y, color: MOON, intensity: 0.45, radius: 110, soft: true }, { x: 530, y: y + 120, color: MOON, intensity: 0.45, radius: 110, soft: true }]),
      { x: 515, y: 213, color: 0x7dffa8, intensity: 0.6, radius: 80 },
      { x: 202, y: 690, color: 0xfff1c1, intensity: 1.0, radius: 120 },
      { x: 398, y: 450, color: 0xfff1c1, intensity: 1.0, radius: 120 },
    ],
  },
};

/** Meubles posés sous les dormeurs (mêmes boîtes que furniture() dans backgrounds.ts), en coordonnées de la pièce. */
export function personSolids(p) {
  if (p.furn === 'bed') return [[p.x - 128, p.y - 64, 256, 128]];
  if (p.furn === 'couch') return [[p.x - 132, p.y - 60, 264, 120]];
  return [];
}
