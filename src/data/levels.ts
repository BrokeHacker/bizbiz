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
  spray:   { name: 'Spray', speed: 520, r: 16, wind: 0.75, cloud: 78, cloudT: 2.6, hit: 'ASPHYXIÉ !' },
};

/* ---------- Dormeurs ---------- */
export interface PersonDef {
  name: string;
  x: number; y: number;
  dir: 1 | -1;           // 1 = tête à gauche
  blanket: number; skin: number; hair: number; pj?: number;
  furn: 'bed' | 'couch' | 'bag' | 'none';
  headset?: number;      // nb de piqûres pour faire tomber le casque
  headsetBack?: number;  // secondes avant qu'il le remette
  alertMul?: number;
  barBelow?: boolean;    // jauges sous la personne (lit double)
  upSide?: 1 | -1;       // côté où elle se lève
}

/* ---------- Niveaux ---------- */
export interface Level {
  id: string;
  name: string;
  icon: string;          // clé de sprite
  pitch: string;
  rule: string;
  scene: 'room' | 'teen' | 'tent' | 'parents';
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
  win?: string;
}

const cracked = (w: World) => w.people.filter(p => p.cracked > 0).length;

export const LEVELS: Level[] = [
  {
    id: 'n1', name: "La chambre d'ado", icon: 'headset', scene: 'teen', dur: 120,
    pitch: 'Théo dort avec son casque.',
    rule: "Avec son casque, Théo n'entend pas ton bourdonnement et sent à peine les piqûres. Pique-le 2 fois pour faire tomber le casque… mais s'il se rendort, il le remet au bout de 12 s. Et après chaque craquage, il le remet direct.",
    throws: ['phone', 'sock', 'pad'], ammo: 3,
    people: [{ name: 'Théo', x: 300, y: 500, dir: 1, blanket: 0x5b4bb7, skin: 0xf1c6a5, hair: 0x2d2a26, pj: 0x9fd3ff, furn: 'bed', headset: 2, headsetBack: 12 }],
    objText: w => `Fais craquer Théo 2 fois (${Math.min(2, w.cracks)}/2)`,
    done: w => w.cracks >= 2,
    stars: ['Réussir la nuit', 'Aucune vie perdue', 'Réussir avant 04:00'],
    star3: w => w.winT >= 0 && w.winT < w.dur * 2 / 3,
    win: 'Théo arrache son casque et part dormir sur le canapé.',
  },
  {
    id: 'n2', name: 'Le camping', icon: 'flashlight', scene: 'tent', dur: 150, torch: 0,
    pitch: 'Julie fait des rondes à la lampe.',
    rule: 'De temps en temps, Julie se redresse et balaie la tente avec sa lampe. Si le faisceau te touche : REPÉRÉ, tout le monde se réveille. Planque-toi derrière elle ou loin du faisceau.',
    throws: ['boot', 'can', 'spray'], ammo: 3,
    people: [
      { name: 'Julie', x: 300, y: 330, dir: 1, blanket: 0xd46a2f, skin: 0xe7b48f, hair: 0x7a3b1c, pj: 0xf2e3c6, furn: 'bag' },
      { name: 'Marco', x: 300, y: 640, dir: -1, blanket: 0x2f6fd4, skin: 0xc98a62, hair: 0x1d1410, pj: 0x9ccc65, furn: 'bag' },
    ],
    objText: w => `Fais craquer les 2 campeurs (${cracked(w)}/2)`,
    done: w => w.people.every(p => p.cracked > 0),
    stars: ['Réussir la nuit', 'Aucune vie perdue', 'Jamais repéré par la lampe'],
    star3: w => w.spotted === 0,
    win: 'Julie et Marco finissent la nuit dans la voiture.',
  },
  {
    id: 'n3', name: 'Les jeunes parents', icon: 'baby', scene: 'parents', dur: 150,
    baby: { x: 440, y: 740 }, noLight: true,
    pitch: 'Surtout, ne réveille pas le bébé.',
    rule: "Le bébé a l'oreille fine : ne bourdonne pas près du berceau, et évite que les claques, les objets ou les pas tombent à côté. S'il pleure, c'est perdu. Les parents n'osent pas allumer la lumière.",
    throws: ['slipper', 'book', 'teddy'], ammo: 3,
    people: [
      { name: 'Paul', x: 230, y: 315, dir: 1, blanket: 0xc9a227, skin: 0xf1c6a5, hair: 0x8a5a2b, pj: 0xb39ddb, furn: 'none' },
      { name: 'Inès', x: 230, y: 425, dir: 1, blanket: 0xc9a227, skin: 0xb07a55, hair: 0x141010, pj: 0xf8bbd0, furn: 'none', barBelow: true, upSide: 1 },
    ],
    objText: w => `Fais craquer les 2 parents (${cracked(w)}/2)`,
    done: w => w.people.every(p => p.cracked > 0),
    stars: ['Réussir la nuit', 'Aucune vie perdue', 'Bébé jamais au-dessus de 50 %'],
    star3: w => w.babyMax <= 50,
    win: 'Les parents capitulent. Le bébé, lui, dort comme un ange.',
  },
];

export const INFINITE: Level = {
  id: 'inf', name: 'Mode Infini', icon: 'infinity', scene: 'room', dur: Infinity, infinite: true,
  pitch: 'Pas de fin. Ça devient de plus en plus dur.',
  rule: 'Trois dormeurs, aucune limite de temps. Plus la nuit avance, plus ils se réveillent vite. Tiens le plus longtemps possible et fais exploser le score.',
  throws: ['slipper', 'phone', 'pillow', 'spray', 'book'], ammo: 4,
  people: [
    { name: 'Gérard', x: 205, y: 265, dir: 1, blanket: 0x3d6ea8, skin: 0xf1c6a5, hair: 0x6b4426, pj: 0xe7e2f5, furn: 'bed' },
    { name: 'Sophie', x: 400, y: 530, dir: -1, blanket: 0xa8456b, skin: 0xc98a62, hair: 0x1d1410, pj: 0xffe082, furn: 'bed' },
    { name: 'Kevin', x: 225, y: 790, dir: 1, blanket: 0x4f8a4a, skin: 0xf5d2b8, hair: 0xd9a441, pj: 0x90caf9, furn: 'couch' },
  ],
  objText: () => 'Score max, survis le plus longtemps',
};

export const ALL_LEVELS = [...LEVELS, INFINITE];

export const unlocked = (i: number, stars: Record<string, number>) => i === 0 || (stars[LEVELS[i - 1].id] || 0) > 0;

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
  getUp: ['Bon, je me lève !', 'Tu vas voir…', 'Cette fois je te chope !', 'RAAH, debout !'],
  backToBed: ['…zzz', 'Bon. Dodo.', 'Je laisse tomber…'],
  torch: ['Y a un truc…', 'Attends, je regarde.', "Marco, t'entends ?"],
};
