/** Variante de rendu du build : '2d' (référence) ou '3d' (niveaux 3D). Choisie à la compilation : VITE_VARIANT=3d. */
export const VARIANT: '2d' | '3d' = (import.meta as any).env?.VITE_VARIANT === '3d' ? '3d' : '2d';
/** Niveaux rendus en 3D dans la variante 3D. */
export const LEVELS_3D = ['c1_1'];
export const is3d = (id: string) => VARIANT === '3d' && LEVELS_3D.includes(id);
/** Réglages de gameplay propres à la vue 3D (surcharges explicites du tableau d'équilibrage ; à ajuster après tests). */
export const VIEW3D = {
  tier: { noise: [1, 2], bite: [1, 2], noiseHi: [2, 3], biteHi: [2, 3], gap: [0.35, 0.8], windMul: 0.8, throwShare: 0.5, ammo: 6, throwSpeed: 1.3, wake: 3.5, atkGap: 0.5 } as const,
  annoyMul: 0.3, reach: 420, throwRange: 700,
  /** Niveau de test : Gérard lance sa pantoufle (à retirer avant la sortie). */
  testThrows: ['slipper'],
};

/** Vue de dessus (2D) : Gérard dans son lit = sprite Pixel Lab (lit + couverture jaune + dormeur) à la place du dessin par code. */
export const topBed = (q: { name: string; furn: string; exposed?: boolean }, scene: string) => q.name === 'Gérard' && q.furn === 'bed' && scene === 'room' && !q.exposed;
