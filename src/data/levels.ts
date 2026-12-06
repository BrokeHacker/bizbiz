import { save } from '../save';
import type { World } from '../game/world';

/* ---------- Objets que les humains lancent ---------- */
export interface ThrowDef {
  name: string;
  speed: number;   // px/s
  r: number;       // rayon de collision
  wind: number;    // durée de visée (s)
  hit: string;     // texte quand ça touche
  cloud?: number;  // spray : rayon du nuage toxique
  cloudT?: number; // spray : durée du nuage
}

export const THROW: Record<string, ThrowDef> = {
  slipper: { name: 'Pantoufle', speed: 640, r: 26, wind: 0.55, hit: 'PANTOUFLÉ !' },
  phone:   { name: 'Téléphone', speed: 920, r: 18, wind: 0.45, hit: 'TÉLÉPHONÉ !' },
  sock:    { name: 'Chaussette', speed: 470, r: 30, wind: 0.4, hit: 'CHAUSSETTÉ !' },
  pad:     { name: 'Manette', speed: 720, r: 22, wind: 0.5, hit: 'GAME OVER !' },
  boot:    { name: 'Chaussure', speed: 600, r: 30, wind: 0.6, hit: 'ÉCRABOUILLÉ !' },
  can:     { name: 'Conserve', speed: 680, r: 22, wind: 0.5, hit: 'MIS EN CONSERVE !' },
  book:    { name: 'Livre', speed: 560, r: 30, wind: 0.6, hit: 'BOUQUINÉ !' },
  teddy:   { name: 'Doudou', speed: 430, r: 34, wind: 0.5, hit: 'DOUDOUÉ !' },
  pillow:  { name: 'Oreiller', speed: 380, r: 46, wind: 0.7, hit: 'OREILLÉ !' },
  napkin:  { name: 'Serviette', speed: 420, r: 34, wind: 0.45, hit: 'SERVIETTÉ !' },
  bread:   { name: 'Baguette', speed: 620, r: 26, wind: 0.55, hit: 'BAGUETTÉ !' },
  paper:   { name: 'Boulette', speed: 760, r: 16, wind: 0.35, hit: 'BOULETTÉ !' },
  eraser:  { name: 'Gomme', speed: 820, r: 14, wind: 0.35, hit: 'GOMMÉ !' },
  popcorn: { name: 'Popcorn', speed: 560, r: 30, wind: 0.45, hit: 'POPCORNÉ !' },
  tong:    { name: 'Tong', speed: 660, r: 24, wind: 0.45, hit: 'TONGUÉ !' },
  ball:    { name: 'Ballon', speed: 520, r: 38, wind: 0.6, hit: 'BALLONNÉ !' },
  mag:     { name: 'Magazine', speed: 560, r: 32, wind: 0.5, hit: 'MAGAZINÉ !' },
  cup:     { name: 'Gobelet', speed: 600, r: 22, wind: 0.45, hit: 'CAFÉINÉ !' },
  pen:     { name: 'Stylo', speed: 880, r: 14, wind: 0.35, hit: 'STYLOTÉ !' },
  spray:   { name: 'Spray', speed: 520, r: 16, wind: 0.75, cloud: 78, cloudT: 2.6, hit: 'ASPHYXIÉ !' },
};

/**
 * Répliques parlées des lanceurs. Chaque réplique a un id : si un fichier
 * src/assets/voices/<voix>-<id>.mp3 existe (voix = homme | femme), on le joue ; sinon voix synthétique.
 */
export interface VLine { id: string; t: string }
export const VOICE_AIM: VLine[] = [
  { id: 'tiens', t: 'Tiens, prends ça !' },
  { id: 'avoir', t: "J'vais t'avoir !" },
  { id: 'reviens', t: 'Reviens ici, toi !' },
  { id: 'bouge', t: 'Bouge pas !' },
  { id: 'voler', t: 'Ça va voler !' },
  { id: 'prieres', t: 'Fais tes prières !' },
];
export const VOICE_AIM_OBJ: Record<string, VLine[]> = {
  slipper: [{ id: 'savate', t: 'Prends ma savate !' }],
  boot: [{ id: 'pompe', t: 'Coup de pompe !' }],
  pillow: [{ id: 'oreiller', t: "Bataille d'oreiller !" }],
  spray: [{ id: 'spray', t: 'Pschiiit ! Insecticide !' }],
};
export const VOICE_THROW: VLine[] = [
  { id: 'hiya', t: 'HIYA !' }, { id: 'vlan', t: 'ET VLAN !' }, { id: 'paf', t: 'PAF !' }, { id: 'hop', t: 'HOP !' },
];

/** Cri du lanceur pendant la visée, selon l'objet (une réplique tirée au hasard). */
export const THROW_SHOUT: Record<string, string[]> = {
  slipper: ['Goûte ma savate !', 'Pantoufle guidée !'],
  phone: ['Appel entrant !', 'Ne quitte pas…'],
  sock: ['Chaussette sale, GO !', 'Sens-moi ça !'],
  pad: ['Combo ultime !', 'Headshot !'],
  boot: ['Taille 45 !', 'Coup de pompe !'],
  can: ['Petits pois express !', 'Livraison en boîte !'],
  book: ['Chapitre final !', 'Lis ça !'],
  teddy: ['Nounours, attaque !', 'Câlin mortel !'],
  pillow: ["Bataille d'oreiller !", 'Plume fatale !'],
  napkin: ['Service !', 'Serviette volante !'],
  bread: ['Bien cuite !', 'Coup de baguette !'],
  paper: ['Panier à 3 points !', 'Boulette !'],
  eraser: ['Je te gomme !', 'Effacé !'],
  popcorn: ['Pop pop POP !', 'Avec du beurre !'],
  tong: ['Flip-flop-PAF !', 'Tong express !'],
  ball: ['Tir cadré !', 'BUUUT !'],
  mag: ['À la une : TOI !', 'Numéro spécial !'],
  cup: ['Cul sec !', 'Café bouillant !'],
  pen: ['Point final !', 'Signe ici !'],
  spray: ['Pschiiit !', 'Insecticide !'],
};

/* ---------- Dormeurs ---------- */
export interface PersonDef {
  name: string;
  x: number; y: number;
  dir: 1 | -1;           // 1 = tête à gauche
  blanket: number; skin: number; hair: number; pj?: number;
  furn: 'bed' | 'couch' | 'bag' | 'none' | 'seat' | 'towel' | 'bunk';
  /** Assis (bus, classe, resto…) : angle vers lequel la personne regarde. */
  seat?: number;
  awake?: boolean;       // éveillé en permanence (clients du resto, collègues)
  leaves?: boolean;      // quand il craque, il quitte les lieux
  protect?: 'crack' | 'wake'; // à ne pas faire craquer / réveiller (chauffeur, pilote…)
  exposed?: boolean;     // ventre à l'air en permanence (plage)
  vip?: boolean;         // cible de la mission (couronne)
  headset?: number;      // nb de piqûres pour faire tomber le casque
  headsetBack?: number;  // secondes avant qu'il le remette
  alertMul?: number;
  barBelow?: boolean;    // jauges sous la personne (lit double)
  upSide?: 1 | -1;       // côté où elle se lève
  dz?: string;           // maladie portée au début (porteur)
}

export interface GuardDef { name: string; path: [number, number][]; speed?: number; cone?: number; skin: number; hair: number; pj: number; line?: string[] }
export interface LampDef { x: number; y: number; r: number; on?: number; off?: number; ph?: number }

/* ---------- Plans à plusieurs pièces ---------- */
/** Une pièce = une case de la grille (600 × 960), avec son propre décor. */
export interface RoomDef { c: number; r: number; scene: string; name: string }
/**
 * Porte entre deux pièces voisines (indices dans rooms). `at` = position le long du mur,
 * en coordonnées de la pièce a (y pour un mur vertical, x pour un mur horizontal).
 * Sans `cycle` ni `by`, elle reste ouverte. `cycle` = [ouverte s, fermée s, décalage s] (courant d'air).
 * `by` = indice du dormeur qui l'ouvre en se levant (craquage) ; elle reste fermée avant.
 */
export interface DoorDef { a: number; b: number; at: number; cycle?: [number, number, number?]; by?: number }
/** Meuble infranchissable (coordonnées du plan). */
export interface BlockDef { x: number; y: number; w: number; h: number; kind: 'shelf' | 'wardrobe' | 'column' | 'chest' }
/** Cachette : un moustique dedans est invisible pour l'équipe adverse (coordonnées du plan). */
export interface HideDef { x: number; y: number; w: number; h: number; kind: 'curtain' | 'plant' | 'laundry' }
export interface MapDef { cols: number; rows: number; rooms: RoomDef[]; doors: DoorDef[]; blocks?: BlockDef[]; hides?: HideDef[] }

/* ---------- Niveaux ---------- */
export interface Level {
  id: string;
  name: string;
  icon: string;          // clé de sprite
  pitch: string;
  rule: string;
  scene: string;
  /** Campagne : chapitre (1-5) et numéro dans le chapitre (1-10). */
  ch?: number; num?: number;
  /** Heure affichée [début, fin] en heures (défaut : minuit → 6 h). */
  clock?: [number, number];
  day?: boolean;         // pas d'obscurité
  guards?: GuardDef[];   // surveillants qui patrouillent
  lamps?: LampDef[];     // zones éclairées (repéré si on y traîne)
  bumps?: number;        // secousses du véhicule (1-3)
  fans?: { x: number; y: number; r: number; s: number }[];
  gusts?: number;        // coups de vent (intensité)
  flash?: number;        // cinéma : période des explosions à l'écran
  exit?: { x: number; y: number };
  maxSpotted?: number;   // repéré plus de N fois : perdu
  surviveWin?: boolean;  // tenir jusqu'à la fin = victoire
  fail?: Record<string, [string, string]>; // titre + phrase pour chaque type d'échec
  dur: number;
  infinite?: boolean;
  torch?: number;        // index du dormeur qui a la lampe
  baby?: { x: number; y: number };
  noLight?: boolean;
  throws: string[];
  ammo: number;
  people: PersonDef[];
  objText: (w: World) => string;
  done?: (w: World) => boolean;
  stars?: string[];
  star3?: (w: World) => boolean;
  /** Conditions d'étoiles personnalisées (mode Épidémie). */
  starFns?: ((w: World) => boolean)[];
  win?: string;
  germ?: string;         // souche que le moustique transporte au départ
  epidemic?: boolean;    // mode Épidémie (immeuble, bilan de contamination)
  seed?: number;         // graine du hasard (Souche du jour)
  daily?: number;        // numéro de la Souche du jour
  /** Niveau à plusieurs pièces (coordonnées des personnages en coordonnées du plan). */
  map?: MapDef;
  /** Sang que chaque dormeur peut donner au total (missions « boire »). */
  bloodCap?: number;
  /** Position de départ du moustique. */
  start?: { x: number; y: number };
  /** Bzzrawl! (2 contre 2 en ligne) : mode de jeu. */
  brawl?: 'festin' | 'roi';
}

const cracked = (w: World) => w.people.filter(p => p.cracked > 0).length;

export const LEVELS: Level[] = [
  {
    id: 'n1', name: "La chambre d'ado", icon: 'headset', scene: 'teen', dur: 120,
    pitch: 'Théo dort avec son casque.',
    rule: "Avec son casque, Théo n'entend pas ton bourdonnement et sent à peine les piqûres. Pique-le 2 fois pour faire tomber le casque… mais s'il se rendort, il le remet au bout de 12 s. Et après chaque craquage, il le remet direct.",
    throws: ['phone', 'sock', 'pad'], ammo: 3, germ: 'hoquet',
    people: [{ name: 'Théo', x: 300, y: 500, dir: 1, blanket: 0x5b4bb7, skin: 0xf1c6a5, hair: 0x2d2a26, pj: 0x9fd3ff, furn: 'bed', headset: 2, headsetBack: 12 }],
    objText: w => `Fais craquer Théo 2 fois (${Math.min(2, w.cracks)}/2)`,
    done: w => w.cracks >= 2,
    stars: ['Aucune vie perdue', 'Réussir avant 04:00', 'Atteindre le combo ×2'],
    starFns: [w => w.result === 'win' && w.livesLost === 0, w => w.result === 'win' && w.winT < w.dur * 2 / 3, w => w.result === 'win' && w.maxCombo >= 2],
    win: 'Théo arrache son casque et part dormir sur le canapé.',
  },
  {
    id: 'n2', name: 'Le camping', icon: 'flashlight', scene: 'tent', dur: 150, torch: 0,
    pitch: 'Julie fait des rondes à la lampe.',
    rule: 'De temps en temps, Julie se redresse et balaie la tente avec sa lampe. Si le faisceau te touche : REPÉRÉ, tout le monde se réveille. Planque-toi derrière elle ou loin du faisceau.',
    throws: ['boot', 'can', 'spray'], ammo: 3,
    people: [
      { name: 'Julie', x: 300, y: 330, dir: 1, blanket: 0xd46a2f, skin: 0xe7b48f, hair: 0x7a3b1c, pj: 0xf2e3c6, furn: 'bag', dz: 'atchoum' },
      { name: 'Marco', x: 300, y: 640, dir: -1, blanket: 0x2f6fd4, skin: 0xc98a62, hair: 0x1d1410, pj: 0x9ccc65, furn: 'bag' },
    ],
    objText: w => `Fais craquer les 2 campeurs (${cracked(w)}/2)`,
    done: w => w.people.every(p => p.cracked > 0),
    stars: ['Aucune vie perdue', 'Jamais repéré par la lampe', 'Réussir en moins de 90 s'],
    starFns: [w => w.result === 'win' && w.livesLost === 0, w => w.result === 'win' && w.spotted === 0, w => w.result === 'win' && w.winT < 90],
    win: 'Julie et Marco finissent la nuit dans la voiture.',
  },
  {
    id: 'n3', name: 'Les jeunes parents', icon: 'baby', scene: 'parents', dur: 150,
    baby: { x: 440, y: 740 }, noLight: true,
    pitch: 'Surtout, ne réveille pas le bébé.',
    rule: "Le bébé a l'oreille fine : ne bourdonne pas près du berceau, et évite que les claques, les objets ou les pas tombent à côté. S'il pleure, c'est perdu. Les parents n'osent pas allumer la lumière.",
    throws: ['slipper', 'book', 'teddy'], ammo: 3,
    people: [
      { name: 'Paul', x: 230, y: 315, dir: 1, blanket: 0xc9a227, skin: 0xf1c6a5, hair: 0x8a5a2b, pj: 0xb39ddb, furn: 'none', dz: 'rire' },
      { name: 'Inès', x: 230, y: 425, dir: 1, blanket: 0xc9a227, skin: 0xb07a55, hair: 0x141010, pj: 0xf8bbd0, furn: 'none', barBelow: true, upSide: 1 },
    ],
    objText: w => `Fais craquer les 2 parents (${cracked(w)}/2)`,
    done: w => w.people.every(p => p.cracked > 0),
    stars: ['Aucune vie perdue', 'Bébé jamais au-dessus de 50 %', 'Réussir en moins de 90 s'],
    starFns: [w => w.result === 'win' && w.livesLost === 0, w => w.result === 'win' && w.babyMax <= 50, w => w.result === 'win' && w.winT < 90],
    win: 'Les parents capitulent. Le bébé, lui, dort comme un ange.',
  },
];

export const INFINITE: Level = {
  id: 'inf', name: 'Mode Infini', icon: 'infinity', scene: 'room', dur: Infinity, infinite: true,
  pitch: 'Pas de fin. Ça devient de plus en plus dur.',
  rule: 'Trois dormeurs, aucune limite de temps. Plus la nuit avance, plus ils se réveillent vite. Tiens le plus longtemps possible et fais exploser le score.',
  throws: ['slipper', 'phone', 'pillow', 'spray', 'book'], ammo: 4,
  people: [
    { name: 'Gérard', x: 205, y: 265, dir: 1, blanket: 0x3d6ea8, skin: 0xf1c6a5, hair: 0x6b4426, pj: 0xe7e2f5, furn: 'bed', dz: 'parle' },
    { name: 'Sophie', x: 400, y: 530, dir: -1, blanket: 0xa8456b, skin: 0xc98a62, hair: 0x1d1410, pj: 0xffe082, furn: 'bed' },
    { name: 'Kevin', x: 225, y: 790, dir: 1, blanket: 0x4f8a4a, skin: 0xf5d2b8, hair: 0xd9a441, pj: 0x90caf9, furn: 'couch', dz: 'somnam' },
  ],
  objText: () => 'Score max, survis le plus longtemps',
};

/* ---------- Mode Épidémie ---------- */
const NAMES = ['Mme Michu', 'Bernard', 'Chloé', 'Yanis', 'Odette', 'Lucas', 'Fatou', 'Hervé', 'Nina', 'Rémi', 'Josiane', 'Karim', 'Lou', 'Dédé', 'Agathe', 'Momo'];
const SKINS = [0xf1c6a5, 0xc98a62, 0xe7b48f, 0xb07a55, 0x8d5a3b, 0xf5d2b8];
const HAIRS = [0x2d2a26, 0x7a3b1c, 0xd9a441, 0x141010, 0xbdbdbd, 0x8a5a2b, 0xc0392b];
const COLS = [0x3d6ea8, 0xa8456b, 0x4f8a4a, 0xc9a227, 0x5b4bb7, 0xd46a2f, 0x2f8a8a, 0x8a2f6f];
const PJS = [0x9fd3ff, 0xffe082, 0xf8bbd0, 0x9ccc65, 0xe7e2f5, 0xb39ddb, 0xffab91];
export const FLOOR_Y = [265, 455, 645, 835];
const BASE_IDS = ['ronfle', 'somnam', 'hoquet', 'rire', 'parle', 'atchoum'];

/** Graine du jour : identique pour tout le monde (AAAAMMJJ). */
export function todaySeed(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
export function dailyNum(d = new Date()) { return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 1)) / 864e5) + 1; }
export function mulberry(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const infected = (w: World) => w.people.filter(p => p.dz).length;

/** Construit un immeuble de 8 dormeurs. `seed` fixe tout (souche du jour) ; `germ` impose la souche de départ. */
export function makeEpidemic(opts: { seed?: number; germ?: string; daily?: number } = {}): Level {
  const seed = opts.seed ?? Math.floor(Math.random() * 1e9), r = mulberry(seed);
  const pk = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const names = [...NAMES].sort(() => r() - 0.5);
  const germ = opts.germ ?? pk(BASE_IDS);
  const others = BASE_IDS.filter(b => !germ.split('+').includes(b)).sort(() => r() - 0.5);
  const carriers = new Set<number>(); while (carriers.size < 2) carriers.add(Math.floor(r() * 8));
  const ci = [...carriers];
  const people: PersonDef[] = [];
  for (let f = 0; f < 4; f++) for (let k = 0; k < 2; k++) {
    const i = f * 2 + k, col = pk(COLS);
    people.push({
      name: names[i], x: k ? 430 : 170, y: FLOOR_Y[f] + 8, dir: k ? -1 : 1, blanket: col, skin: pk(SKINS), hair: pk(HAIRS), pj: pk(PJS),
      furn: r() < 0.25 ? 'couch' : 'bed', alertMul: 0.85 + r() * 0.3,
      dz: ci[0] === i ? others[0] : ci[1] === i ? others[1] : undefined,
    });
  }
  const daily = opts.daily;
  return {
    id: daily ? 'daily' : 'epi', name: daily ? 'Souche du jour #' + daily : 'Épidémie', icon: 'germ', scene: 'building', dur: 120,
    pitch: daily ? 'Même immeuble, même souche pour tout le monde aujourd\'hui.' : 'Un immeuble. Huit dormeurs. Un seul moustique.',
    rule: "Tu transportes un germe : chaque piqûre contamine. Pique un malade pour récupérer sa maladie, puis pique quelqu'un d'autre malade pour créer une MUTATION. Les symptômes font le reste : éternuements, fous rires, somnambules… Contamine tout l'immeuble en 2 minutes.",
    throws: ['slipper', 'pillow', 'spray'], ammo: 3, germ, epidemic: true, seed, daily, people,
    objText: w => `Contaminés ${infected(w)}/8 · Mutations ${w.mutations}`,
    done: w => infected(w) >= 8,
    stars: ['Aucune vie perdue', 'Tout l\'immeuble en moins de 80 s', 'Créer une mutation'],
    starFns: [w => w.result === 'win' && w.livesLost === 0, w => w.result === 'win' && w.winT < 80, w => w.mutations > 0],
    win: 'L\'immeuble entier tousse, rit et ronfle. Mission accomplie.',
  };
}

export const ALL_LEVELS = [...LEVELS, INFINITE];
/** Niveaux ajoutés par d'autres modules (campagne). */
export const EXTRA: Level[] = [];

/** Ce qui circule entre Brief → Game → End pour rejouer exactement la même partie. */
export interface LvData { id: string; seed?: number; germ?: string; gen?: number; chain?: string[]; boost?: string[] }

/** Prépare les paramètres d'une partie (tire la graine d'une Épidémie libre). */
export function prepare(d: LvData): LvData {
  if (d.id === 'daily') return { id: 'daily', seed: todaySeed() };
  if (d.id === 'epi') return { ...d, seed: d.seed ?? Math.floor(Math.random() * 1e9) };
  return d;
}

export function resolveLevel(d: LvData): Level {
  if (d.id === 'daily') return makeEpidemic({ seed: d.seed ?? todaySeed(), daily: dailyNum() });
  if (d.id === 'epi') return makeEpidemic({ seed: d.seed, germ: d.germ });
  return EXTRA.find(l => l.id === d.id) || ALL_LEVELS.find(l => l.id === d.id) || LEVELS[0];
}

export const unlocked = (i: number, _stars: Record<string, number>) => i === 0 || !!save.done[LEVELS[i - 1].id];

export function rankOf(s: number) {
  return s < 3000 ? 'Moustique stagiaire' : s < 8000 ? 'Petit bourdonneur' : s < 15000 ? 'Terreur de la chambre'
    : s < 25000 ? "Fléau de l'été" : "Légende de l'insomnie";
}

/* ---------- Répliques ---------- */
export const LINES = {
  wake: ['Hein ?!', 'Qui est là ?', 'Encore toi…', "T'es où ?!", 'Ce bruit…'],
  grumble: ['Mmmh…', 'Nnngh…', 'Pfff…', '*gratte gratte*', 'Mais non…'],
  miss: ['Raté !', 'Rrrah !', 'Où il est ?!', 'Grr…', 'Reviens ici !'],
  rage: ["J'EN PEUX PLUUUS !", 'JE DORS DANS LA BAIGNOIRE !', 'QUI A OUVERT LA FENÊTRE ?!', 'RAAAAAH !!', 'JE VAIS DEVENIR FOU !'],
  rageWhisper: ['(chuchoté) JE VAIS LE TUER', '(chuchoté) RAAAH…', '(chuchoté) PITIÉ…'],
  hit: ['Eh eh. Bonne nuit.', "Ha ! Je t'ai eu !", 'Enfin la paix…', 'Et de un.'],
  throw: ['Prends ça !', 'Tiens !', 'ATTRAPE !', 'Ça va voler !'],
  release: ['HIYA !', 'PAF !', 'YAAAH !', 'HOP-LÀ !', 'BIM !', 'ET VLAN !'],
  getUp: ['Bon, je me lève !', 'Tu vas voir…', 'Cette fois je te chope !', 'RAAH, debout !'],
  backToBed: ['…zzz', 'Bon. Dodo.', 'Je laisse tomber…'],
  torch: ['Y a un truc…', 'Attends, je regarde.', "Marco, t'entends ?"],
  leave: ["JE M'EN VAIS !", "L'ADDITION !", 'PLUS JAMAIS ICI !', 'JE DÉMISSIONNE !', 'BON, SALUT !', 'REMBOURSEZ !'],
  bump: {
    bus: ['Nid-de-poule !', 'Ralentisseur !', 'Virage serré !', 'Coup de frein !'],
    train: ['Aiguillage !', 'Secousse !', 'Tunnel !'],
    plane: ['TURBULENCES !', 'Trou d’air !', 'Ça secoue !'],
  } as Record<string, string[]>,
};
