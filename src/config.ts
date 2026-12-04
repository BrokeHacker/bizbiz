/** Résolution logique du jeu (portrait, pensée mobile d'abord). */
export const W = 600;
export const H = 960;

/** Taille d'un "pixel" du pixel art, en unités logiques. Tout est aligné sur cette grille. */
export const PX = 3;

export const FONT = '"Pixelify Sans", monospace';

/** Palette commune (couleurs en 0xRRGGBB pour Phaser, en '#rrggbb' pour les textes). */
export const C = {
  ink: 0x1a1530,
  night: 0x06082a,
  gold: 0xffd166,
  pink: 0xff5d73,
  blood: 0xd0142f,
  sky: 0x9be7ff,
  panel: 0x17152b,
  panel2: 0x221d40,
  border: 0x3a3466,
  white: 0xf4f1ff,
};

export const T = {
  gold: '#ffd166',
  pink: '#ff5d73',
  rose: '#ff8a9a',
  sky: '#9be7ff',
  ice: '#cfe3ff',
  white: '#f4f1ff',
  dim: '#b9b2e0',
  green: '#7dffa8',
  lamp: '#ffe08a',
  grey: '#9ab3c9',
};
