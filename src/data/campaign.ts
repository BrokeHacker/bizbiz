import type { World, Person } from '../game/world';
import { LEVELS, EXTRA, type Level, type PersonDef, type GuardDef, type LampDef } from './levels';
import { PLACES, LOOKS } from './places';
import { GAP } from '../game/rooms';

/**
 * Campagne : 5 chapitres de 10 niveaux.
 * Chaque chapitre enseigne une ou deux mécaniques de lieu, les teste, les tord,
 * puis se termine par un « boss » qui combine tout. Difficulté en dents de scie.
 */

export interface Chapter { id: number; name: string; sub: string; icon: string; color: number; need: number }
export const CHAPTERS: Chapter[] = [
  { id: 1, name: 'À la maison', sub: 'Chambres, salon, bébé', icon: 'bulb', color: 0x5b4bb7, need: 0 },
  { id: 2, name: 'Vacances', sub: 'Camping, colo, plage, train', icon: 'flashlight', color: 0x2f8a4a, need: 8 },
  { id: 3, name: 'En ville', sub: 'Bus, école, bibliothèque', icon: 'book', color: 0x3d6ea8, need: 20 },
  { id: 4, name: 'Sorties', sub: 'Resto, cinéma, bureau', icon: 'popcorn', color: 0xa8456b, need: 34 },
  { id: 5, name: 'Grand voyage', sub: 'Avion et retour', icon: 'plane', color: 0xd46a2f, need: 50 },
];

/* ---------- Fabrication des personnages ---------- */
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pk = <T,>(a: T[], h: number, k: number) => a[(h >>> k) % a.length];

interface Opt extends Partial<PersonDef> { }
/** Place `name` sur la place `i` du lieu, avec une apparence stable (dérivée du prénom). */
function at(place: string, i: number, name: string, o: Opt = {}): PersonDef {
  const s = PLACES[place].spots[i], h = hash(name);
  const lying = s.seat === undefined;
  return {
    name, x: s.x, y: s.y, dir: s.dir || 1, seat: s.seat,
    skin: pk(LOOKS.skins, h, 1), hair: pk(LOOKS.hairs, h, 5), pj: pk(LOOKS.cloth, h, 9), blanket: pk(LOOKS.cloth, h, 13),
    furn: !lying ? 'seat' : place === 'beach' ? 'towel' : place === 'train' || place === 'colo' ? 'bunk' : place === 'living' ? 'couch' : 'bed',
    ...o,
  };
}
const many = (place: string, idx: number[], names: string[], o: Opt = {}) => idx.map((i, k) => at(place, i, names[k], o));

/* ---------- Missions ---------- */
const alive = (w: World) => w.people.filter(p => !p.protect);
const nCracked = (w: World) => alive(w).filter(p => p.cracked > 0).length;
const vip = (w: World) => w.people.find(p => p.vip) as Person;
type M = Pick<Level, 'objText' | 'done'>;
const crack = (n: number): M => ({ objText: w => `Fais craquer ${n} personne${n > 1 ? 's' : ''} (${Math.min(n, nCracked(w))}/${n})`, done: w => nCracked(w) >= n });
const crackAll = (): M => ({ objText: w => `Fais craquer tout le monde (${nCracked(w)}/${alive(w).length})`, done: w => nCracked(w) >= alive(w).length });
const crackVip = (n: number): M => ({ objText: w => `Fais craquer ${vip(w).name} ${n > 1 ? n + ' fois ' : ''}(${Math.min(n, vip(w).cracked)}/${n})`, done: w => vip(w).cracked >= n });
const leave = (n: number): M => ({ objText: w => `Fais partir ${n} personne${n > 1 ? 's' : ''} (${Math.min(n, w.left)}/${n})`, done: w => w.left >= n });
const leaveVip = (): M => ({ objText: w => `Fais partir ${vip(w).name}${vip(w).out ? ' ✓' : ''}`, done: w => vip(w).out });
const bites = (n: number): M => ({ objText: w => `Pique ${n} fois (${Math.min(n, w.bites)}/${n})`, done: w => w.bites >= n });
const belly = (n: number): M => ({ objText: w => `Pique ${n} ventres à l'air (${Math.min(n, w.zoneBites.ventre || 0)}/${n})`, done: w => (w.zoneBites.ventre || 0) >= n });
const suck = (n: number): M => ({ objText: w => `Bois ${n} gouttes de sang (${Math.min(n, Math.floor(w.sucked))}/${n})`, done: w => w.sucked >= n });
const infect = (n: number): M => ({ objText: w => `Contamine ${n} personnes (${Math.min(n, w.people.filter(p => p.dz).length)}/${n})`, done: w => w.people.filter(p => p.dz).length >= n });
const wakeAll = (): M => ({ objText: w => `Réveille tout le monde au moins une fois (${alive(w).filter(p => p.wokeOnce).length}/${alive(w).length})`, done: w => alive(w).every(p => p.wokeOnce) });
const survive = (): M => ({ objText: w => `Tiens jusqu'au matin · ${w.m.lives} vie${w.m.lives > 1 ? 's' : ''}`, done: undefined });

/* ---------- Étoiles bonus (3e étoile) ---------- */
type S = [string, (w: World) => boolean];
const noSpot: S = ['Jamais repéré', w => w.spotted === 0];
const fast = (k: number): S => [`Réussir en moins de ${k} s`, w => w.winT >= 0 && w.winT < k];
const combo = (n: number): S => [`Atteindre le combo ×${n}`, w => w.maxCombo >= n];
const score = (n: number): S => [`Score de ${n.toLocaleString('fr-FR')} ou plus`, w => w.score >= n];
const calm = (who: string): S => [`${who} toujours sous 50 %`, w => w.protectMax < 50];
const noFace: S = ['Sans piquer un seul visage', w => !(w.zoneBites.visage || 0)];
const bites10: S = ['Au moins 10 piqûres', w => w.bites >= 10];
const allLeave: S = ['Vider la salle entière', w => w.people.filter(p => !p.protect).every(p => p.out)];

/* ---------- Ce qu'on peut leur lancer, selon le lieu ---------- */
const TH: Record<string, string[]> = {
  room: ['slipper', 'phone', 'pillow', 'book'], teen: ['phone', 'sock', 'pad'], tent: ['boot', 'can', 'spray'], parents: ['slipper', 'book', 'teddy'],
  living: ['slipper', 'mag', 'pillow'], colo: ['pillow', 'sock', 'teddy'], beach: ['tong', 'ball', 'mag'], train: ['boot', 'sock', 'pillow'],
  bus: ['cup', 'mag', 'phone'], classroom: ['paper', 'eraser', 'pen'], library: ['book', 'paper', 'mag'],
  restaurant: ['napkin', 'bread', 'cup'], cinema: ['popcorn', 'cup', 'phone'], office: ['cup', 'pen', 'paper'], plane: ['pillow', 'cup', 'mag'],
};

/* ---------- Surveillants ---------- */
const G = (name: string, path: [number, number][], o: Partial<GuardDef> = {}): GuardDef => {
  const h = hash(name);
  return { name, path, speed: 70, cone: 240, skin: pk(LOOKS.skins, h, 2), hair: pk(LOOKS.hairs, h, 6), pj: pk(LOOKS.cloth, h, 10), ...o };
};
const TEACHER = (o: Partial<GuardDef> = {}) => G('Mme Lefort', [[215, 300], [215, 930], [385, 930], [385, 300]], { pj: 0x8a2f6f, line: ['On se réveille !', 'Page 42 !', 'Silence !', 'Qui dort là ?'], ...o });
const MONITOR = (o: Partial<GuardDef> = {}) => G('Le mono', [[300, 950], [300, 210]], { pj: 0xff8a5c, line: ['On dort, les loulous !', 'Chuuut…', 'Je vous entends !'], ...o });
const LIFEGUARD = (o: Partial<GuardDef> = {}) => G('Maître-nageur', [[70, 292], [530, 292]], { pj: 0xd14b3a, speed: 60, line: ['Baignade surveillée !', 'Crème solaire !'], ...o });
const CONDUCTOR = (o: Partial<GuardDef> = {}) => G('Le contrôleur', [[300, 970], [300, 200]], { pj: 0x2f4a7a, line: ['Billets, s’il vous plaît.', 'Prochain arrêt : Lyon.'], ...o });
const LIBRARIAN = (o: Partial<GuardDef> = {}) => G('Bibliothécaire', [[300, 290], [300, 940]], { pj: 0x6b4f8a, speed: 55, line: ['Chhhut !', 'Silence, ici.'], ...o });
const HOSTESS = (o: Partial<GuardDef> = {}) => G('Hôtesse', [[300, 270], [300, 960]], { pj: 0x3d6ea8, line: ['Boisson ?', 'Attachez vos ceintures.'], ...o });
const CHEF = (o: Partial<GuardDef> = {}) => G('Le chef', [[495, 175], [495, 440], [300, 440], [300, 920]], { pj: 0xffffff, line: ['Service !', 'Un moustique en salle ?!'], ...o });

const LIB_LAMPS: LampDef[] = [[165, 330], [435, 330], [165, 610], [435, 610]].map(([x, y]) => ({ x, y, r: 92 }));
const TV: LampDef = { x: 300, y: 300, r: 150, on: 2.2, off: 1.6 };

const DRIVER = (name = 'Gilles') => at('bus', 0, name, { awake: true, protect: 'crack', pj: 0x2f4a7a });
const BUS_FAIL = { protect: ['ACCIDENT !', 'Le chauffeur a perdu son sang-froid. Tout le monde descend.'] as [string, string] };
const SPOT_FAIL = { spotted: ['REPÉRÉ !', 'On t’a vu une fois de trop. Opération annulée.'] as [string, string] };

/* ---------- Les 50 niveaux ---------- */
type Def = Omit<Level, 'throws' | 'ammo' | 'icon' | 'id' | 'ch' | 'num'> & { icon?: string; throws?: string[]; ammo?: number };
const won = (w: World) => w.result === 'win';
const noLoss: S = ['Aucune vie perdue', w => w.livesLost === 0];
/**
 * Trois étoiles = trois défis. Réussir la mission ne donne jamais d'étoile à lui seul :
 * elle débloque le niveau suivant, les étoiles récompensent la manière.
 * Le troisième défi est choisi selon le niveau (discrétion s'il y a des surveillants, sinon vitesse, sinon combo).
 */
const extraStar = (d: Partial<Def> & { stars3: S }): S => {
  const watched = d.maxSpotted !== 0 && !!(d.guards?.length || d.lamps?.length || d.flash || d.torch !== undefined || d.maxSpotted !== undefined);
  if (watched && d.stars3[0] !== noSpot[0]) return noSpot;
  if (!d.surviveWin && !d.stars3[0].startsWith('Réussir en moins')) return fast(Math.round((d.dur ?? 120) * 0.55 / 5) * 5);
  return d.stars3[0].startsWith('Atteindre le combo') ? bites10 : combo(2);
};
const N = (scene: string, d: Partial<Def> & Pick<Def, 'name' | 'pitch' | 'rule' | 'people'> & M & { stars3: S }): Def => {
  const list: S[] = [noLoss, d.stars3, extraStar(d)];
  return { scene, dur: 120, objText: d.objText, ...d, stars: list.map(x => x[0]), starFns: list.map(([, f]) => (w: World) => won(w) && f(w)) } as Def;
};

const HOME_ROOM = [{ x: 205, y: 265, dir: 1 as const, furn: 'bed' as const }, { x: 400, y: 530, dir: -1 as const, furn: 'bed' as const }, { x: 225, y: 790, dir: 1 as const, furn: 'couch' as const }];
const room = (i: number, name: string, o: Opt = {}): PersonDef => { const h = hash(name); return { name, ...HOME_ROOM[i], skin: pk(LOOKS.skins, h, 1), hair: pk(LOOKS.hairs, h, 5), pj: pk(LOOKS.cloth, h, 9), blanket: pk(LOOKS.cloth, h, 13), ...o }; };
/** Place un personnage dans la pièce (c, r) d'un plan à plusieurs pièces. */
const shift = (c: number, r: number, d: PersonDef): PersonDef => ({ ...d, x: d.x + c * (600 + GAP), y: d.y + r * (960 + GAP) });
const TENT = (o1: Opt = {}, o2: Opt = {}) => [
  { name: 'Julie', x: 300, y: 330, dir: 1 as const, blanket: 0xd46a2f, skin: 0xe7b48f, hair: 0x7a3b1c, pj: 0xf2e3c6, furn: 'bag' as const, ...o1 },
  { name: 'Marco', x: 300, y: 640, dir: -1 as const, blanket: 0x2f6fd4, skin: 0xc98a62, hair: 0x1d1410, pj: 0x9ccc65, furn: 'bag' as const, ...o2 },
];
const PARENTS = () => [
  { name: 'Paul', x: 230, y: 315, dir: 1 as const, blanket: 0xc9a227, skin: 0xf1c6a5, hair: 0x8a5a2b, pj: 0xb39ddb, furn: 'none' as const, dz: 'rire' },
  { name: 'Inès', x: 230, y: 425, dir: 1 as const, blanket: 0xc9a227, skin: 0xb07a55, hair: 0x141010, pj: 0xf8bbd0, furn: 'none' as const, barBelow: true, upSide: 1 as const },
];
const CTEACHER = (o: Partial<GuardDef> = {}) => TEACHER({ path: [[28, 640], [28, 292], [575, 292], [575, 610], [575, 292], [28, 292]], ...o });
const KIDS = ['Léo', 'Jade', 'Hugo', 'Inaya', 'Noé', 'Lina', 'Tom', 'Rose', 'Sacha', 'Mia', 'Enzo', 'Zoé'];
const ADULTS = ['Bernard', 'Chantal', 'Yanis', 'Odette', 'Karim', 'Fatou', 'Hervé', 'Nina', 'Rémi', 'Josiane', 'Momo', 'Agathe', 'Lou', 'Dédé', 'Pascal', 'Sylvie'];

const DEFS: Def[][] = [
  /* ===== Chapitre 1 · À la maison ===== */
  [
    N('room', { name: 'Gérard dort', icon: 'bulb', pitch: 'Ton tout premier dormeur.', dur: 120,
      rule: 'Approche-toi de Gérard : ton bourdonnement l’agace. Pique-le (bouton PIQUER) pour remplir ta jauge de sang. Quand sa jauge d’énervement est pleine, il craque.',
      people: [room(0, 'Gérard', { alertMul: 0.7 })], ...crack(1), stars3: fast(60), throws: [] }),
    { ...LEVELS[0] } as Def,
    N('room', { name: 'Canicule', icon: 'bulb', pitch: 'Il fait 32 °C. Tout le monde dort ventre à l’air… et à cran.', dur: 80,
      rule: 'Pique 5 ventres, mais personne ne doit craquer (bouclier bleu) : un ventre piqué énerve très vite, alors répartis-toi entre les trois. Le ventilo te déporte.',
      fans: [{ x: 300, y: 400, r: 110, s: 1 }, { x: 330, y: 680, r: 100, s: 0.9 }],
      fail: { protect: ['TROP CHAUD !', 'Quelqu’un a craqué et a mis la clim à fond. Plus de moustique.'] },
      people: [room(0, 'Gérard', { exposed: true, protect: 'crack', alertMul: 1.15 }), room(1, 'Sophie', { exposed: true, protect: 'crack', alertMul: 1.15 }), room(2, 'Kevin', { exposed: true, protect: 'crack', alertMul: 1.15 })],
      ...belly(5), stars3: noFace, throws: ['slipper', 'pillow'] }),
    N('living', { name: 'Sieste du dimanche', icon: 'bulb', pitch: 'Papi devant la télé, Mamie sur le canapé.', day: true, clock: [14, 16],
      rule: 'La télé éclaire la pièce par moments : ne traîne pas dans la lumière, sinon ils te repèrent. Papi dort assis dans son fauteuil.',
      lamps: [TV], people: [at('living', 0, 'Mamie Jo'), at('living', 1, 'Papi Raymond', { hair: 0xbdbdbd })], ...crackAll(), stars3: noSpot }),
    { ...LEVELS[2] } as Def,
    N('room', { name: 'Petit creux', icon: 'drop', pitch: 'Toute la maison dort. Fais le tour du frigo… euh, des chambres.', dur: 110,
      rule: 'Bois 150 gouttes de sang, mais chacun n’en a que 60 à donner : passe de pièce en pièce. Tu ne traverses que les portes ouvertes. Celle de la chambre d’ami claque avec le courant d’air : quand elle tremble, dépêche-toi.',
      map: { cols: 2, rows: 2, rooms: [{ c: 0, r: 0, scene: 'room', name: 'Chambre' }, { c: 1, r: 0, scene: 'living', name: 'Salon' }, { c: 0, r: 1, scene: 'teen', name: 'Chambre d’ami' }],
        doors: [{ a: 0, b: 1, at: 600 }, { a: 0, b: 2, at: 470, cycle: [6, 4] }] },
      bloodCap: 60, start: { x: 420, y: 700 },
      people: [room(0, 'Gérard'), shift(1, 0, at('living', 0, 'Sophie')), shift(0, 1, { ...room(1, 'Tonton Marc'), x: 300, y: 500, dir: 1 })], ...suck(150), stars3: fast(70), throws: ['slipper', 'pillow'] }),
    N('room', { name: 'La coloc', icon: 'bulb', pitch: 'Trois colocs, zéro patience.', dur: 150,
      rule: 'Quand quelqu’un craque, il allume la lumière : tout le monde se réveille plus vite. Enchaîne les craquages pour monter le combo.',
      people: [room(0, 'Gérard'), room(1, 'Sophie'), room(2, 'Kevin')], ...crackAll(), stars3: combo(3) }),
    N('living', { name: 'Ne réveille pas Mamie', icon: 'shield', pitch: 'Les cousins font la sieste. Mamie aussi.', day: true, clock: [14, 16],
      rule: 'Fais craquer les deux cousins, mais Mamie ne doit surtout pas se réveiller (bouclier bleu) : elle vous mettrait tous dehors.',
      lamps: [TV], fail: { protect: ['MAMIE EST RÉVEILLÉE', 'Elle a tout vu. Tout le monde au jardin.'] },
      people: [at('living', 0, 'Mamie Jo', { protect: 'wake' }), at('living', 1, 'Cousin Max'), at('living', 2, 'Cousine Lily')], ...crack(2), stars3: calm('Mamie') }),
    N('parents', { name: 'Bébé numéro 2', icon: 'baby', pitch: 'Ils ont deux enfants maintenant. Courage.', dur: 150, baby: { x: 440, y: 740 }, noLight: true,
      rule: 'Même règle que chez les jeunes parents, mais ils sont plus coriaces. Fais craquer chacun deux fois. Le bébé ne doit pas pleurer.',
      people: PARENTS().map(p => ({ ...p, alertMul: 1.15 })), objText: w => `Fais craquer chaque parent 2 fois (${w.people.reduce((a, p) => a + Math.min(2, p.cracked), 0)}/4)`,
      done: w => w.people.every(p => p.cracked >= 2), stars3: ['Bébé jamais au-dessus de 50 %', w => w.babyMax <= 50] }),
    N('room', { name: 'BOSS · La grande maison', icon: 'crown', pitch: 'Toute la famille. Kevin a son casque.', dur: 180,
      rule: 'Gérard parle en dormant, Kevin porte un casque. Fais craquer tout le monde, et Gérard deux fois (la couronne).',
      people: [room(0, 'Gérard', { vip: true, dz: 'parle' }), room(1, 'Sophie'), room(2, 'Kevin', { headset: 2, headsetBack: 14 })],
      objText: w => `Tout le monde craque · Gérard ×2 (${Math.min(2, w.people[0].cracked)}/2, ${nCracked(w)}/3)`, done: w => nCracked(w) >= 3 && w.people[0].cracked >= 2, stars3: score(12000) }),
  ],
  /* ===== Chapitre 2 · Vacances ===== */
  [
    { ...LEVELS[1] } as Def,
    N('tent', { name: 'Camping sauvage', icon: 'flashlight', pitch: 'Pique en douce. Pas vu, pas pris.', dur: 120, torch: 0,
      rule: 'Julie fait des rondes à la lampe. Une seule fois dans le faisceau et c’est fini. Pique 6 fois sans te faire voir.',
      maxSpotted: 0, fail: SPOT_FAIL, people: TENT(), ...bites(6), stars3: fast(70) }),
    N('colo', { name: 'Dortoir de colo', icon: 'flashlight', pitch: 'Le mono fait sa ronde.', dur: 140,
      rule: 'Le mono patrouille dans l’allée avec sa lampe. S’il te voit, il réveille tout le dortoir. Reste hors de son cône de lumière.',
      guards: [MONITOR({ speed: 50 })], people: many('colo', [0, 3, 4, 7], KIDS), ...crack(2), stars3: noSpot }),
    N('colo', { name: 'Bataille de polochons', icon: 'pillow', pitch: 'Six enfants, une montagne d’oreillers.', dur: 160,
      rule: 'Les enfants lancent leurs oreillers et le mono va plus vite. Fais-en craquer quatre.',
      guards: [MONITOR({ speed: 75 })], people: many('colo', [0, 1, 2, 4, 5, 7], KIDS.slice(4)), ...crack(4), stars3: combo(2), ammo: 4 }),
    N('beach', { name: 'Coup de soleil', icon: 'tong', pitch: 'Ventres au soleil. Festin.', day: true, clock: [13, 16], dur: 120, gusts: 0.8,
      rule: 'Sur la plage, tout le monde bronze ventre à l’air. Attention aux coups de vent qui te poussent : annoncés à l’écran, ils durent quelques secondes.',
      people: many('beach', [0, 2, 3], ADULTS.slice(4), { exposed: true }), ...belly(5), stars3: noFace }),
    N('beach', { name: 'Le maître-nageur', icon: 'tong', pitch: 'Il surveille la plage. Et toi.', day: true, clock: [14, 17], dur: 150, gusts: 1,
      rule: 'Le maître-nageur longe le rivage. S’il te repère, toute la plage se réveille. Fais craquer trois baigneurs.',
      guards: [LIFEGUARD()], people: many('beach', [0, 1, 2, 3, 4], ADULTS, { exposed: true }), ...crack(3), stars3: noSpot }),
    N('train', { name: 'Train de nuit', icon: 'drop', pitch: 'Paris–Nice en couchettes.', dur: 140, bumps: 1,
      rule: 'Le train secoue : à chaque secousse (« ! » au-dessus de toi), tu es déporté et ta piqûre est ratée. Pique entre deux secousses.',
      people: many('train', [0, 1, 2, 3], ADULTS.slice(8)), ...crack(3), stars3: bites10 }),
    N('train', { name: 'Le contrôleur', icon: 'flashlight', pitch: 'Billets, s’il vous plaît.', dur: 160, bumps: 1,
      rule: 'Le contrôleur traverse les compartiments. Repéré plus de deux fois et c’est terminé.',
      maxSpotted: 2, fail: SPOT_FAIL, guards: [CONDUCTOR()], people: many('train', [0, 1, 3, 4, 5, 6], ADULTS.slice(2)), ...crack(4), stars3: noSpot }),
    N('colo', { name: 'Nuit blanche', icon: 'flashlight', pitch: 'Personne ne dormira ce soir.', dur: 150,
      rule: 'Réveille les huit enfants au moins une fois chacun. Le mono patrouille.',
      guards: [MONITOR({ speed: 60 })], people: many('colo', [0, 1, 2, 3, 4, 5, 6, 7], KIDS), ...wakeAll(), stars3: fast(100) }),
    N('beach', { name: 'BOSS · Festival de plage', icon: 'crown', pitch: 'Six baigneurs, du vent, un maître-nageur.', day: true, clock: [12, 18], dur: 170, gusts: 1.4,
      rule: 'Tout ce que tu as appris : coups de vent, maître-nageur, ventres à l’air. Fais craquer les six baigneurs.',
      guards: [LIFEGUARD({ speed: 80 })], people: many('beach', [0, 1, 2, 3, 4, 5], ADULTS.slice(6), { exposed: true }), ...crackAll(), stars3: score(15000) }),
  ],
  /* ===== Chapitre 3 · En ville ===== */
  [
    N('bus', { name: 'Bus de nuit', icon: 'shield', pitch: 'Ligne N12. Le chauffeur est à cran.', clock: [23, 24.5], dur: 140, bumps: 1,
      rule: 'Les passagers dorment assis. Le chauffeur, lui, est éveillé : s’il craque, c’est l’accident (bouclier bleu). Laisse-le tranquille.',
      fail: BUS_FAIL, people: [DRIVER(), ...many('bus', [2, 5, 11], ADULTS)], ...crack(2), stars3: calm('Le chauffeur') }),
    N('bus', { name: 'Terminus', icon: 'drop', pitch: 'Ils dorment tous. Buffet à volonté.', clock: [0, 1], dur: 120, bumps: 2,
      rule: 'Pique 12 fois avant le terminus. Les secousses sont plus fortes.',
      fail: BUS_FAIL, people: [DRIVER('Nadia'), ...many('bus', [1, 4, 6, 7, 10, 15], ADULTS.slice(5))], ...bites(12), stars3: fast(80) }),
    N('classroom', { name: 'Interro surprise', icon: 'pen', pitch: 'Cours de 8 h. Ils dorment sur leur table.', day: true, clock: [8, 9], dur: 140,
      rule: 'La prof fait le tour de la classe. Si elle te voit, elle réveille tout le monde. Fais craquer deux élèves.',
      guards: [CTEACHER({ speed: 45 })], people: many('classroom', [1, 4, 6, 9, 11, 14], KIDS), ...crack(2), stars3: noSpot }),
    N('classroom', { name: 'Cours de maths', icon: 'pen', pitch: 'Neuf élèves, une prof sur les nerfs.', day: true, clock: [10, 11], dur: 160,
      rule: 'Repéré plus d’une fois, et la prof sort l’insecticide : mission ratée. Fais craquer trois élèves.',
      maxSpotted: 1, fail: SPOT_FAIL, guards: [CTEACHER({ speed: 65 })], people: many('classroom', [0, 2, 3, 5, 7, 9, 10, 13, 16], KIDS.slice(2).concat(KIDS)), ...crack(3), stars3: noSpot }),
    N('library', { name: 'Nocturne', icon: 'book', pitch: 'Bibliothèque ouverte tard.', clock: [19, 22], dur: 140,
      rule: 'Les lampes de table éclairent fort : si tu restes dans la lumière plus d’une demi-seconde, on te voit. Passe par les côtés.',
      lamps: LIB_LAMPS, people: many('library', [0, 3, 4, 7], ADULTS.slice(3)), ...crack(2), stars3: noSpot }),
    N('library', { name: 'Chhhut !', icon: 'shield', pitch: 'La bibliothécaire déteste le bruit.', clock: [19, 22], dur: 150,
      rule: 'La bibliothécaire est assise à l’accueil : si elle craque, elle ferme la salle. Fais craquer trois lecteurs sans la rendre folle.',
      lamps: LIB_LAMPS, fail: { protect: ['FERMETURE !', 'La bibliothécaire a hurlé. Tout le monde dehors.'] },
      people: [{ ...at('library', 0, 'Mme Plume', { awake: true, protect: 'crack', pj: 0x6b4f8a }), x: 300, y: 270, seat: Math.PI / 2 }, ...many('library', [0, 1, 2, 5, 6], ADULTS.slice(9))], ...crack(3), stars3: calm('Mme Plume') }),
    N('bus', { name: 'La star du bus', icon: 'crown', pitch: 'Un influenceur dort au fond, casque sur les oreilles.', clock: [1, 2], dur: 150, bumps: 2,
      rule: 'Fais craquer l’influenceur (couronne) deux fois. Son casque tombe au bout de deux piqûres.',
      fail: BUS_FAIL, people: [DRIVER(), at('bus', 19, 'Kylian', { vip: true, headset: 2, headsetBack: 10 }), ...many('bus', [3, 8, 13], ADULTS.slice(10))], ...crackVip(2), stars3: calm('Le chauffeur') }),
    N('bus', { name: 'Sortie scolaire', icon: 'pen', pitch: 'Retour de classe verte. La maîtresse veille.', clock: [17, 18], day: true, dur: 160, bumps: 2,
      rule: 'La maîtresse arpente l’allée du bus. Repéré plus de deux fois : terminé. Fais craquer quatre enfants.',
      maxSpotted: 2, fail: { ...SPOT_FAIL, ...BUS_FAIL }, guards: [TEACHER({ path: [[300, 330], [300, 930]], speed: 50 })],
      people: [DRIVER(), ...many('bus', [1, 2, 6, 7, 9, 12, 14, 18], KIDS)], ...crack(4), stars3: noSpot }),
    N('classroom', { name: 'L’épidémie de hoquet', icon: 'germ', pitch: 'Tu arrives avec un hoquet tout frais.', day: true, clock: [14, 15], dur: 150, germ: 'hoquet',
      rule: 'Tu transportes le hoquet : chaque piqûre contamine. Les malades ratent leurs claques. Contamine sept élèves.',
      guards: [CTEACHER({ speed: 50 })], people: many('classroom', [1, 2, 4, 7, 8, 11, 12, 15, 16], KIDS.slice(1)), ...infect(7), stars3: noSpot }),
    N('library', { name: 'BOSS · Révisions du bac', icon: 'crown', pitch: 'Huit lycéens, des lampes, une surveillante.', clock: [20, 23], dur: 180,
      rule: 'Lampes, surveillante qui patrouille, huit lecteurs. Repéré plus de deux fois : fini. Fais craquer cinq lycéens.',
      maxSpotted: 2, fail: SPOT_FAIL, lamps: LIB_LAMPS.map((l, i) => ({ ...l, on: 3, off: 1.5, ph: i * 1.1 })), guards: [LIBRARIAN({ speed: 60 })],
      people: many('library', [0, 1, 2, 3, 4, 5, 6, 7], KIDS.slice(3).concat(KIDS)), ...crack(5), stars3: score(14000) }),
  ],
  /* ===== Chapitre 4 · Sorties ===== */
  [
    N('restaurant', { name: 'Dîner aux chandelles', icon: 'bread', pitch: 'Un couple. Une soirée à gâcher.', day: true, clock: [20, 22], dur: 120,
      rule: 'Ici, personne ne dort : les clients sont éveillés et tapent dès que tu approches. Énerve-les assez et ils quittent le restaurant.',
      people: [at('restaurant', 2, 'Romain', { awake: true, leaves: true }), at('restaurant', 3, 'Clara', { awake: true, leaves: true })], ...leave(2), stars3: fast(70) }),
    N('restaurant', { name: 'Le coup de feu', icon: 'bread', pitch: 'Samedi soir, salle pleine.', day: true, clock: [20, 23], dur: 150,
      rule: 'Les ventilateurs du plafond te font tourbillonner. Fais partir quatre clients.',
      fans: [{ x: 300, y: 440, r: 110, s: 1 }, { x: 300, y: 680, r: 110, s: 1 }],
      people: many('restaurant', [0, 1, 4, 5, 6, 7], ADULTS, { awake: true, leaves: true }), ...leave(4), stars3: combo(2) }),
    N('cinema', { name: 'Séance de 22 h', icon: 'popcorn', pitch: 'Film d’auteur. Ils dorment tous.', clock: [22, 24], dur: 140, flash: 9, noLight: true,
      rule: 'Quand ça explose à l’écran, la salle s’illumine : si tu es près de quelqu’un à ce moment-là, tu es repéré. Un message te prévient avant.',
      people: many('cinema', [1, 3, 8, 10, 13, 16], ADULTS.slice(2)), ...crack(3), stars3: noSpot }),
    N('cinema', { name: 'Film d’horreur', icon: 'popcorn', pitch: 'Ils sont déjà sur les nerfs.', clock: [23, 25], dur: 150, flash: 7, noLight: true,
      rule: 'Les spectateurs sont réveillés et tendus. Fais-en partir cinq avant la fin du film.',
      people: many('cinema', [0, 2, 4, 7, 9, 11, 14, 17, 20, 25], ADULTS, { awake: true, leaves: true, alertMul: 1 }), ...leave(5), stars3: allLeave }),
    N('office', { name: 'Lundi matin', icon: 'cup', pitch: 'Open space. Café. Réunion à 10 h.', day: true, clock: [9, 12], dur: 140,
      rule: 'Les collègues sont éveillés. Assez énervés, ils démissionnent sur-le-champ et filent à l’ascenseur. Le climatiseur te fait tourbillonner.',
      fans: [{ x: 280, y: 615, r: 100, s: 0.8 }], people: many('office', [1, 2, 3, 6], ADULTS.slice(6), { awake: true, leaves: true }), ...leave(3), stars3: fast(90) }),
    N('office', { name: 'Le chef', icon: 'crown', pitch: 'Fais craquer le chef. Juste le chef.', day: true, clock: [14, 17], dur: 150,
      rule: 'Le chef (couronne) est dans son bureau vitré. Fais-le partir. Les collègues autour te tapent aussi.',
      fans: [{ x: 280, y: 615, r: 100, s: 0.8 }],
      people: [at('office', 0, 'M. Duval', { awake: true, leaves: true, vip: true, pj: 0x222034, alertMul: 1.2 }), ...many('office', [1, 4, 5, 8], ADULTS.slice(2), { awake: true, leaves: true })], ...leaveVip(), stars3: ['Le chef seul est parti', w => w.left === 1] }),
    N('restaurant', { name: 'Repas de famille', icon: 'shield', pitch: 'Les 80 ans de Mamie. Ne gâche pas SA soirée.', day: true, clock: [12, 15], dur: 160,
      rule: 'Fais partir quatre convives, mais Mamie (bouclier) ne doit pas craquer.',
      fail: { protect: ['MAMIE PLEURE', 'Tu as gâché son anniversaire. Honte à toi.'] },
      people: [at('restaurant', 4, 'Mamie Jo', { awake: true, protect: 'crack', hair: 0xbdbdbd }), ...many('restaurant', [0, 1, 2, 3, 5, 6, 7], ADULTS.slice(8), { awake: true, leaves: true })], ...leave(4), stars3: calm('Mamie') }),
    N('cinema', { name: 'Avant-première', icon: 'crown', pitch: 'Un critique éveillé au milieu des dormeurs.', clock: [21, 23], dur: 160, flash: 8, noLight: true,
      rule: 'Le critique (couronne) est réveillé, les autres dorment. Fais-le craquer deux fois. Repéré plus de deux fois : terminé.',
      maxSpotted: 2, fail: SPOT_FAIL,
      people: [at('cinema', 15, 'Le critique', { awake: true, vip: true, pj: 0x222034 }), ...many('cinema', [1, 4, 8, 10, 19, 22, 27], ADULTS.slice(1))], ...crackVip(2), stars3: noSpot }),
    N('office', { name: 'Afterwork contagieux', icon: 'germ', pitch: 'Quelqu’un a ramené le hoquet.', day: true, clock: [18, 20], dur: 150,
      rule: 'Un collègue a le hoquet, et ça se transmet. Pique-le pour récupérer le germe, puis contamine sept personnes.',
      people: [at('office', 1, 'Jean-Mi', { awake: true, dz: 'hoquet' }), ...many('office', [0, 2, 3, 4, 5, 6, 7, 8], ADULTS.slice(4), { awake: true })], ...infect(7), stars3: ['Créer une mutation', w => w.mutations > 0] }),
    N('restaurant', { name: 'BOSS · Restaurant étoilé', icon: 'crown', pitch: 'Douze clients, ventilateurs, et le chef qui rôde.', day: true, clock: [20, 24], dur: 180,
      rule: 'Le chef sort de sa cuisine et patrouille. Repéré plus de trois fois : il sort la tapette. Fais partir huit clients.',
      maxSpotted: 3, fail: SPOT_FAIL, guards: [CHEF()], fans: [{ x: 300, y: 440, r: 100, s: 1.1 }, { x: 300, y: 680, r: 100, s: 1.1 }],
      people: many('restaurant', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], ADULTS, { awake: true, leaves: true }), ...leave(8), stars3: score(18000) }),
  ],
  /* ===== Chapitre 5 · Grand voyage ===== */
  [
    N('plane', { name: 'Vol de nuit', icon: 'plane', pitch: 'Paris–Montréal. Lumières éteintes.', clock: [1, 4], dur: 140,
      rule: 'L’hôtesse remonte l’allée. Les passagers dorment assis. Fais-en craquer deux.',
      guards: [HOSTESS({ speed: 55 })], people: many('plane', [0, 3, 5, 6, 9, 12], ADULTS.slice(3)), ...crack(2), stars3: noSpot }),
    N('plane', { name: 'Turbulences', icon: 'plane', pitch: 'Attachez vos ceintures.', clock: [2, 5], dur: 150, bumps: 3,
      rule: 'Les turbulences sont violentes. Fais craquer trois passagers entre deux trous d’air.',
      people: many('plane', [0, 1, 4, 7, 10, 13, 18, 21], ADULTS.slice(6)), ...crack(3), stars3: bites10 }),
    N('plane', { name: 'Bébé à bord', icon: 'baby', pitch: 'Un bébé dort près de l’allée.', clock: [3, 6], dur: 150, baby: { x: 300, y: 250 }, noLight: true,
      rule: 'Fais craquer trois passagers sans faire pleurer le bébé.',
      guards: [HOSTESS({ path: [[300, 360], [300, 960]], speed: 50 })], people: many('plane', [1, 2, 6, 8, 11, 15, 17], ADULTS.slice(9)), ...crack(3), stars3: ['Bébé jamais au-dessus de 50 %', w => w.babyMax <= 50] }),
    N('plane', { name: 'Le copilote', icon: 'shield', pitch: 'Le copilote fait sa pause en cabine.', clock: [2, 5], dur: 160, bumps: 1,
      rule: 'Le copilote dort au premier rang (bouclier) : s’il se réveille, il te traque. Fais craquer quatre passagers.',
      fail: { protect: ['COPILOTE RÉVEILLÉ', 'Il a sorti la bombe anti-moustique.'] },
      guards: [HOSTESS({ speed: 60 })], people: [at('plane', 0, 'Copilote', { protect: 'wake', pj: 0x222034 }), ...many('plane', [2, 5, 7, 9, 12, 14, 19, 22], ADULTS)], ...crack(4), stars3: calm('Le copilote') }),
    N('bus', { name: 'Navette de l’aéroport', icon: 'germ', pitch: 'Tu as attrapé un truc dans l’avion.', clock: [6, 7], day: true, dur: 150, bumps: 2, germ: 'atchoum',
      rule: 'Tu transportes l’éternuement : contamine huit passagers. Attention, les malades éternuent et te soufflent loin.',
      fail: BUS_FAIL, people: [DRIVER(), ...many('bus', [1, 2, 4, 6, 9, 11, 13, 16, 18, 20], ADULTS.slice(2))], ...infect(8), stars3: calm('Le chauffeur') }),
    N('restaurant', { name: 'Buffet de l’hôtel', icon: 'bread', pitch: 'Petit-déj de touristes affamés.', day: true, clock: [7, 10], dur: 160,
      rule: 'Les touristes sont éveillés et grognons. Fais-en partir six avant la fin du service.',
      fans: [{ x: 300, y: 560, r: 120, s: 1 }], people: many('restaurant', [0, 1, 2, 3, 5, 6, 8, 9, 10, 11], ADULTS.slice(5), { awake: true, leaves: true }), ...leave(6), stars3: combo(3) }),
    N('train', { name: 'Train du retour', icon: 'flashlight', pitch: 'Dernière nuit avant la maison.', dur: 170, bumps: 2,
      rule: 'Contrôleur, secousses, huit dormeurs. Repéré plus de deux fois : fini. Fais craquer six voyageurs.',
      maxSpotted: 2, fail: SPOT_FAIL, guards: [CONDUCTOR({ speed: 80 })], people: many('train', [0, 1, 2, 3, 4, 5, 6, 7], ADULTS.slice(7)), ...crack(6), stars3: noSpot }),
    N('colo', { name: 'Colo : le retour', icon: 'flashlight', pitch: 'Deux monos cette fois.', dur: 170,
      rule: 'Deux monos patrouillent en sens inverse. Fais craquer cinq enfants.',
      guards: [MONITOR({ speed: 65 }), G('La mono', [[300, 210], [300, 950]], { pj: 0x7dffa8, speed: 65, line: ['Au lit !', 'Je compte jusqu’à trois…'] })],
      people: many('colo', [0, 1, 2, 3, 4, 5, 6, 7], KIDS.slice(2).concat(KIDS)), ...crack(5), stars3: noSpot }),
    N('room', { name: 'La longue nuit', icon: 'drop', pitch: 'De retour à la maison. Tiens jusqu’au matin.', dur: 150, surviveWin: true,
      rule: 'Ils sont de plus en plus vigilants. Survis jusqu’à 6 h sans perdre tes trois vies. Pique pour ne pas mourir d’épuisement.',
      people: [room(0, 'Gérard', { alertMul: 1.3 }), room(1, 'Sophie', { alertMul: 1.3 }), room(2, 'Kevin', { alertMul: 1.3 })], ...survive(), stars3: score(10000) }),
    N('plane', { name: 'BOSS FINAL · Long-courrier', icon: 'crown', pitch: 'Douze heures de vol. Tout le monde à bord.', clock: [0, 6], dur: 200, bumps: 2, baby: { x: 300, y: 250 }, noLight: true,
      rule: 'Hôtesse et steward, turbulences, bébé, quatorze passagers. Fais craquer huit passagers. Bonne chance.',
      guards: [HOSTESS({ path: [[300, 360], [300, 960]], speed: 70 }), G('Steward', [[300, 960], [300, 360]], { pj: 0x2f4a7a, speed: 70, line: ['Plateau-repas ?', 'Tout va bien ?'] })],
      people: many('plane', [0, 1, 2, 3, 4, 6, 7, 9, 11, 12, 14, 16, 19, 22], ADULTS.concat(KIDS)), ...crack(8), stars3: score(20000) }),
  ],
];

/* ---------- Partie 2 de chaque chapitre : plusieurs pièces ----------
 * Le lieu du niveau est dupliqué en 2 à 4 pièces ; les personnages sont répartis entre elles
 * (même place, dans leur pièce). Portes : toujours ouverte (6-7), courant d'air (8-9),
 * et au boss une porte qui ne s'ouvre que quand un dormeur précis craque.
 */
const ROOM_NAMES: Record<string, string[]> = {
  room: ['Chambre', 'Chambre d’ami', 'Bureau', 'Grenier'], living: ['Salon', 'Véranda', 'Salle à manger', 'Bibliothèque'], parents: ['Chambre des parents', 'Chambre des enfants', 'Couloir', 'Dressing'],
  teen: ['Chambre', 'Salle de jeux', 'Débarras', 'Grenier'], beach: ['Plage nord', 'Plage sud', 'Crique', 'Dunes'], train: ['Voiture 11', 'Voiture 12', 'Voiture 13', 'Voiture 14'],
  colo: ['Dortoir des grands', 'Dortoir des petits', 'Dortoir des moyens', 'Infirmerie'], library: ['Salle de lecture', 'Réserve', 'Archives', 'Salle d’étude'],
  bus: ['Car n°1', 'Car n°2', 'Car n°3', 'Car n°4'], classroom: ['Classe A', 'Classe B', 'Classe C', 'Permanence'], office: ['Open space', 'Salle de réunion', 'Bureau du chef', 'Cafétéria'],
  restaurant: ['Grande salle', 'Salon privé', 'Terrasse', 'Mezzanine'], cinema: ['Salle 1', 'Salle 2', 'Salle 3', 'Salle 4'], plane: ['Cabine avant', 'Cabine arrière', 'Classe affaires', 'Première'],
};
const LAYOUT: Record<number, [number, number][]> = { 2: [[0, 0], [1, 0]], 3: [[0, 0], [1, 0], [0, 1]], 4: [[0, 0], [1, 0], [0, 1], [1, 1]] };
function multiRoom(L: Level): Level {
  const big = (L.num ?? 0) <= 5 && L.ch === 1 && L.scene === 'room'; // chapitre 1 : la chambre est doublée (caméra zoomée)
  if (L.map || ((L.num ?? 0) <= 5 && !big)) return L;
  const want = L.num === 10 ? 4 : L.num === 9 ? 3 : 2, k = Math.max(2, Math.min(want, L.people.length));
  // Niveau 8 : deux pièces l'une sous l'autre (on défile en hauteur) ; sinon côte à côte d'abord.
  const cells = k === 2 && L.num === 8 ? [[0, 0], [0, 1]] as [number, number][] : LAYOUT[k];
  const off = (i: number) => ({ x: cells[i][0] * (600 + GAP), y: cells[i][1] * (960 + GAP) });
  const names = ROOM_NAMES[L.scene] || ROOM_NAMES.room;
  const rooms = cells.map(([c, r], i) => ({ c, r, scene: L.scene, name: names[i % names.length] }));
  const people = L.people.map((p, i) => { const o = off(big && L.people.length < 3 ? 0 : i % k); return { ...p, x: p.x + o.x, y: p.y + o.y }; });
  // Portes : on relie chaque pièce à une voisine.
  const link = (a: number, b: number) => { const [ca, ra] = cells[a], [cb, rb] = cells[b]; return ra === rb ? { a, b, at: 560 } : { a, b, at: 300 }; };
  const doors: NonNullable<Level['map']>['doors'] = [];
  if (k === 2) doors.push({ ...link(0, 1), ...(L.num! >= 8 ? { cycle: [7, 4] as [number, number] } : {}) });
  else if (k === 3) doors.push(link(0, 1), { ...link(0, 2), cycle: [6, 4] });
  else {
    doors.push(link(0, 1), { ...link(0, 2), cycle: [6, 4] });
    const key = people.findIndex((p, i) => i % k === 0 && !p.protect && !p.awake);
    doors.push(key >= 0 ? { ...link(1, 3), by: key } : { ...link(1, 3), cycle: [5, 5, 2] });
  }
  const g4 = doors.find(d => d.by !== undefined);
  // Surveillants, lampes et ventilos : copiés dans les pièces (sauf la dernière, où l'on souffle).
  const guardRooms = k === 2 ? [0] : cells.slice(0, k - 1).map((_, i) => i);
  const guards = L.guards?.flatMap(gd => guardRooms.map(i => ({ ...gd, path: gd.path.map(([x, y]) => [x + off(i).x, y + off(i).y] as [number, number]) })));
  const lamps = L.lamps?.flatMap(l => cells.map((_, i) => ({ ...l, x: l.x + off(i).x, y: l.y + off(i).y })));
  const fans = L.fans?.flatMap(f => cells.map((_, i) => ({ ...f, x: f.x + off(i).x, y: f.y + off(i).y })));
  const extra = ` · ${k} pièces : tu ne passes que par les portes ouvertes` + (k >= 3 ? ', l’une claque avec le courant d’air (elle tremble avant)' : L.num! >= 8 ? ' et celle-ci claque avec le courant d’air' : '')
    + (g4 ? `. La ${rooms[3].name.toLowerCase()} ne s’ouvre que quand ${people[g4.by!].name} a craqué.` : '.');
  return { ...L, map: { cols: Math.max(...cells.map(c => c[0])) + 1, rows: Math.max(...cells.map(c => c[1])) + 1, rooms, doors },
    people, guards, lamps, fans, dur: big ? L.dur : L.dur + 20 * (k - 1), rule: big ? L.rule : L.rule + extra };
}

/** Tous les niveaux de campagne, dans l'ordre, avec leurs identifiants. */
export const CAMPAIGN: Level[] = DEFS.flatMap((ch, ci) => ch.map((d, li) => {
  const keep = d as Level;
  const id = keep.id && ['n1', 'n2', 'n3'].includes(keep.id) ? keep.id : `c${ci + 1}_${li + 1}`;
  return multiRoom({
    icon: 'drop', ammo: 3, ...d, throws: ci === 0 && li < 5 ? [] : d.throws || TH[d.scene] || ['slipper'], // pas de lancers sur les 5 premiers niveaux
    exit: d.exit || PLACES[d.scene]?.exit, id, ch: ci + 1, num: li + 1,
  } as Level);
}));

EXTRA.push(...CAMPAIGN);

import { save as SAVE } from '../save';
/** Niveau terminé au moins une fois (indépendant des étoiles). */
export const isDone = (id: string) => !!SAVE.done[id];
export const chapterLevels = (ch: number) => CAMPAIGN.filter(l => l.ch === ch);
export const starsTotal = (stars: Record<string, number>) => CAMPAIGN.reduce((a, l) => a + (stars[l.id] || 0), 0);
/* Chaque chapitre est coupé en 2 parties de 5 niveaux (15 ★ max chacune).
 * Il faut 13 ★ dans une partie pour ouvrir la suivante : impossible sans avoir fini les 5 niveaux. */
export const PART_SIZE = 5, PART_NEED = 13;
/** Phase de test : tous les niveaux sont ouverts. Repasser à false avant la sortie. */
export const UNLOCK_ALL = true;
export const partOf = (L: Level) => L.num! <= PART_SIZE ? 1 : 2;
export const partLevels = (ch: number, part: number) => chapterLevels(ch).slice((part - 1) * PART_SIZE, part * PART_SIZE);
export const partStars = (ch: number, part: number, stars: Record<string, number> = SAVE.stars) => partLevels(ch, part).reduce((a, l) => a + (stars[l.id] || 0), 0);
/** Partie précédant (ch, part) : celle dont il faut 13 ★. */
export const prevPart = (ch: number, part: number): [number, number] | null => part === 2 ? [ch, 1] : ch > 1 ? [ch - 1, 2] : null;
export const partOpen = (ch: number, part: number, stars: Record<string, number> = SAVE.stars) => {
  if (UNLOCK_ALL || SAVE.all) return true;
  const pp = prevPart(ch, part);
  return !pp || partStars(pp[0], pp[1], stars) >= PART_NEED;
};
export const chapterOpen = (ch: number, stars: Record<string, number>) => partOpen(ch, 1, stars);
/** Dans une partie ouverte, un niveau s'ouvre quand le précédent est réussi. */
export const levelOpen = (L: Level, stars: Record<string, number>) => {
  if (UNLOCK_ALL || SAVE.all) return true;
  const part = partOf(L);
  if (!partOpen(L.ch!, part, stars)) return false;
  if (L.num === 1 || L.num === PART_SIZE + 1) return true;
  const prev = chapterLevels(L.ch!)[L.num! - 2];
  return isDone(prev.id);
};
export const nextLevel = (L: Level) => { const i = CAMPAIGN.indexOf(CAMPAIGN.find(c => c.id === L.id)!); return i >= 0 ? CAMPAIGN[i + 1] : undefined; };
