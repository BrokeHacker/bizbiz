/**
 * Lieux de la campagne : coordonnées des places assises / couchages.
 * Le décor dessine TOUTES les places (un bus a tous ses sièges, même vides)
 * et les niveaux installent leurs personnages sur certaines d'entre elles.
 */
export const UP = -Math.PI / 2, DOWN = Math.PI / 2;

export interface Spot { x: number; y: number; seat?: number; dir?: 1 | -1 }

const grid = (xs: number[], ys: number[], seat: number): Spot[] => ys.flatMap(y => xs.map(x => ({ x, y, seat })));

export const PLACES: Record<string, { spots: Spot[]; exit: { x: number; y: number } }> = {
  /** Bus de nuit : chauffeur en haut à gauche, 2 + 2 sièges par rangée. */
  bus: {
    spots: [{ x: 170, y: 228, seat: UP }, ...grid([158, 232, 368, 442], [372, 500, 628, 756, 884], UP)],
    exit: { x: 560, y: 300 },
  },
  /** Salle de classe : 3 colonnes de pupitres, le bureau du prof en haut. */
  classroom: { spots: [...grid([130, 238, 339, 445], [415, 527, 640, 748], UP).map((p, i) => ({ ...p, x: p.x + [-9, 6, 11, -5, 8, -12, 4, 9, -6, 12, -8, 3, 10, -4, 7, -11][i], y: p.y + [6, -4, 10, 2, -3, 9, 0, 7, 11, -2, 5, -5, 3, 8, -1, 6][i] })), { x: 552, y: 748, seat: UP }], exit: { x: 40, y: 800 } },
  /** Restaurant : 6 tables de deux, face à face. */
  restaurant: {
    spots: [[170, 320], [430, 320], [170, 560], [430, 560], [170, 800], [430, 800]].flatMap(([x, y]) => [
      { x, y: y - 64, seat: DOWN }, { x, y: y + 64, seat: UP },
    ]),
    exit: { x: 300, y: 1010 },
  },
  /** Cinéma : 5 rangées de fauteuils face à l'écran. */
  cinema: { spots: grid([96, 182, 268, 354, 440, 526].map(x => x - 12), [400, 528, 656, 784, 912], UP), exit: { x: 590, y: 330 } },
  /** Bibliothèque : 4 grandes tables, deux lecteurs par table. */
  library: {
    spots: [[165, 360], [435, 360], [165, 640], [435, 640]].flatMap(([x, y]) => [
      { x: x - 52, y: y + 86, seat: UP }, { x: x + 52, y: y + 86, seat: UP },
    ]),
    exit: { x: 300, y: 1010 },
  },
  /** Open space : îlots de deux bureaux face à face + le bureau vitré du chef. */
  office: {
    spots: [
      { x: 470, y: 262, seat: DOWN },
      ...[[150, 470], [400, 470], [150, 760], [400, 760]].flatMap(([x, y]) => [
        { x, y: y - 72, seat: DOWN }, { x, y: y + 72, seat: UP },
      ]),
    ],
    exit: { x: 60, y: 200 },
  },
  /** Avion : 2 + 2 sièges, allée centrale. */
  plane: { spots: grid([128, 202, 398, 472], [330, 450, 570, 690, 810, 930], UP), exit: { x: 300, y: 1010 } },
  /** Train couchettes : deux compartiments, quatre couchettes chacun. */
  train: {
    spots: [[170, 268, 1], [430, 268, -1], [170, 450, 1], [430, 450, -1], [170, 680, 1], [430, 680, -1], [170, 862, 1], [430, 862, -1]]
      .map(([x, y, d]) => ({ x, y, dir: d as 1 | -1 })),
    exit: { x: 300, y: 1010 },
  },
  /** Dortoir de colo : 8 lits superposés vus de dessus, tête au mur. */
  colo: {
    spots: [280, 450, 620, 790].flatMap(y => [{ x: 160, y, dir: 1 as const }, { x: 440, y, dir: -1 as const }]),
    exit: { x: 300, y: 1010 },
  },
  /** Plage : serviettes sur le sable. */
  beach: {
    spots: [[180, 370, 1], [440, 340, -1], [170, 560, 1], [430, 600, -1], [190, 790, 1], [430, 840, -1]].map(([x, y, d]) => ({ x, y, dir: d as 1 | -1 })),
    exit: { x: 300, y: 1010 },
  },
  /** Salon : canapé, fauteuil, télé. */
  living: { spots: [{ x: 300, y: 560, dir: 1 }, { x: 470, y: 820, seat: -2.4 }, { x: 140, y: 820, seat: -0.7 }], exit: { x: 300, y: 1010 } },
};

/** Les dormeurs placés sur `idx` du lieu, avec leur apparence. */
export const LOOKS = {
  skins: [0xf1c6a5, 0xc98a62, 0xe7b48f, 0xb07a55, 0x8d5a3b, 0xf5d2b8],
  hairs: [0x2d2a26, 0x7a3b1c, 0xd9a441, 0x141010, 0xbdbdbd, 0x8a5a2b, 0xc0392b, 0x5b4bb7],
  cloth: [0x3d6ea8, 0xa8456b, 0x4f8a4a, 0xc9a227, 0x5b4bb7, 0xd46a2f, 0x2f8a8a, 0x8a2f6f, 0x9fd3ff, 0xffe082, 0xf8bbd0, 0x9ccc65],
};
