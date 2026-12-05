import { EXTRA, type Level, type PersonDef, type BlockDef, type HideDef } from './levels';
import { LOOKS } from './places';
import { GAP } from '../game/rooms';
import type { World } from '../game/world';

/* ======================================================================
 * Bzzrawl! — 2 contre 2 en ligne.
 * Carte symétrique : Nid Bleu (gauche) · Chambre du Roi (centre) · Nid Rose (droite).
 * Deux portes entre chaque pièce (haut et bas) : on peut couper par l'une ou l'autre.
 * ==================================================================== */

export const TEAM_NAME = ['Bleus', 'Roses'];
export const TEAM_CSS = ['#9be7ff', '#ff8a9a'];
export const TEAM_COL = [0x9be7ff, 0xff8a9a];

const RW = 600 + GAP;
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pk = <T,>(a: T[], h: number, k: number) => a[(h >>> k) % a.length];
const who = (name: string, x: number, y: number, dir: 1 | -1, furn: PersonDef['furn'], o: Partial<PersonDef> = {}): PersonDef => {
  const h = hash(name);
  return { name, x, y, dir, furn, skin: pk(LOOKS.skins, h, 1), hair: pk(LOOKS.hairs, h, 5), pj: pk(LOOKS.cloth, h, 9), blanket: pk(LOOKS.cloth, h, 13), ...o };
};
/** Pièce de gauche, et son reflet dans la pièce de droite. */
const pair = (a: string, b: string, x: number, y: number, dir: 1 | -1, furn: PersonDef['furn'], o: Partial<PersonDef> = {}) =>
  [who(a, x, y, dir, furn, o), who(b, 2 * RW + 600 - x, y, (-dir) as 1 | -1, furn, o)];

const PEOPLE = (): PersonDef[] => [
  ...pair('Bastien', 'Margaux', 380, 290, -1, 'bed'),
  ...pair('Mamie Jo', 'Papi Lu', 360, 800, -1, 'bed', { alertMul: 1.2 }),
  // Chambre du Roi : le lit doré au centre, deux veilleurs autour.
  who('Le Roi', RW + 300, 540, 1, 'bed', { vip: true, alertMul: 0.8 }),
  who('Garde Nord', RW + 300, 250, -1, 'bed', { alertMul: 1.3 }),
  who('Garde Sud', RW + 300, 840, 1, 'bed', { alertMul: 1.3 }),
];

/* ---------- Recoins et cachettes (carte symétrique) ---------- */
const MW = 2 * RW + 600;
const mirror = <T extends { x: number; w: number }>(a: T[]): T[] => [...a, ...a.map(b => ({ ...b, x: MW - b.x - b.w }))];
/** Nid : alcôve entre deux étagères, armoire entre les portes, coffre à jouets au milieu. */
const NEST_BLOCKS: BlockDef[] = [
  { x: 20, y: 430, w: 180, h: 30, kind: 'shelf' }, { x: 20, y: 660, w: 180, h: 30, kind: 'shelf' },
  { x: 500, y: 470, w: 60, h: 160, kind: 'wardrobe' }, { x: 290, y: 540, w: 100, h: 44, kind: 'chest' },
];
const NEST_HIDES: HideDef[] = [
  { x: 8, y: 98, w: 112, h: 152, kind: 'curtain' }, { x: 520, y: 98, w: 72, h: 110, kind: 'curtain' },
  { x: 470, y: 856, w: 122, h: 96, kind: 'plant' }, { x: 8, y: 846, w: 104, h: 106, kind: 'laundry' },
];
/** Chambre du Roi : deux piliers (couloirs sur les côtés), une cachette dans chaque coin. */
const KING_BLOCKS: BlockDef[] = [{ x: RW + 60, y: 480, w: 44, h: 120, kind: 'column' }];
const KING_HIDES: HideDef[] = [{ x: RW + 10, y: 98, w: 120, h: 104, kind: 'curtain' }, { x: RW + 10, y: 850, w: 120, h: 102, kind: 'plant' }];
export const BLOCKS = mirror([...NEST_BLOCKS, ...KING_BLOCKS]);
export const HIDES = mirror([...NEST_HIDES, ...KING_HIDES]);
/** Distance à laquelle on repère un ennemi caché. */
export const REVEAL = 110;

export const NESTS = [{ x: 110, y: 560, r: 70 }, { x: 2 * RW + 490, y: 560, r: 70 }];
export const KING = { x: RW + 300, y: 540, r: 150 };
export const FESTIN_GOAL = 300;
export const ROI_GOAL = 60;

const base = (id: string, name: string, mode: 'festin' | 'roi', pitch: string, rule: string, objText: (w: World) => string): Level => ({
  id, name, icon: mode === 'roi' ? 'crown' : 'drop', pitch, rule, scene: 'room', dur: 180, brawl: mode,
  throws: ['slipper', 'pillow'], ammo: 2, people: PEOPLE(),
  map: {
    cols: 3, rows: 1,
    rooms: [{ c: 0, r: 0, scene: 'teen', name: 'Nid des Bleus' }, { c: 1, r: 0, scene: 'room', name: 'Chambre du Roi' }, { c: 2, r: 0, scene: 'teen', name: 'Nid des Roses' }],
    doors: [{ a: 0, b: 1, at: 330 }, { a: 0, b: 1, at: 760 }, { a: 1, b: 2, at: 330 }, { a: 1, b: 2, at: 760 }],
    blocks: BLOCKS, hides: HIDES,
  },
  objText, fail: { lose: ['DÉFAITE…', 'L’équipe d’en face a été plus vorace.'], draw: ['ÉGALITÉ !', 'Personne n’a lâché. Revanche ?'] },
  win: 'Ton équipe règne sur la maison. Bzzz !',
});

const carry = (w: World) => Math.round(w.m.blood);
export const BRAWL: Level[] = [
  base('brawl_festin', 'Festin', 'festin', 'Le premier à 300 ml gagne.',
    `Pique les dormeurs, puis rapporte le sang à TON nid. Les ennemis peuvent te le voler avec le Dard-éclair. Première équipe à ${FESTIN_GOAL} ml.`,
    w => w.m.blood > 0 ? `Tu portes ${carry(w)} ml : rapporte-les au nid !` : 'Pique un dormeur pour remplir ton ventre'),
  base('brawl_roi', 'Le Lit du Roi', 'roi', 'Tenez le lit doré.',
    `Restez près du lit du Roi sans ennemi autour : 1 point par seconde. Première équipe à ${ROI_GOAL} points. Attention, le Roi frappe fort.`,
    w => { const b = w.brawl; return !b ? '' : b.hold === w.m.team ? 'Ton équipe tient le lit !' : b.hold === 2 ? 'Le lit est disputé !' : 'Prends le lit du Roi !'; }),
];
EXTRA.push(...BRAWL);
