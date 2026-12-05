import Phaser from 'phaser';
import { PX } from '../config';
import { refineSprite, css } from './refine';

/**
 * Sprites pixel art définis en texte : 1 caractère = 1 pixel, '.' = transparent.
 * Générés en textures au démarrage (aucun fichier image à charger).
 */
export type Pal = Record<string, string>;

const SPR: Record<string, { pal: Pal; rows: string[]; k: number }> = {};
/** k = finesse : k=2 → chaque caractère fait un demi-pixel du jeu (sprite « HD »). */
const def = (key: string, pal: Pal, rows: string[], k = 1) => { SPR[key] = { pal, rows, k }; };

/* ---------- Moustique (vue de dessus, tête à droite) ---------- */
export const mosqBase: Pal = { w: '#e8f4ff', W: '#a9c8e8', b: '#4a3426', B: '#2e2018', h: '#3a2a20', E: '#c0102a', p: '#1b120d', l: '#241812' };
export const MOSQ_UP = [
  '..ww...........',
  '.wWWw..........',
  '..wWWw.........',
  '....wW..l......',
  'l.bbbBBBhh.....',
  'bbRRRbBBhhEpppp',
  'l.bbbBBBhh.....',
  '....wW..l......',
  '..wWWw.........',
  '.wWWw..........',
  '..ww...........',
];
export const MOSQ_DOWN = [
  '...............',
  '...............',
  '...www.........',
  '..wWWWw.l......',
  'l.bbbBBBhh.....',
  'bbRRRbBBhhEpppp',
  'l.bbbBBBhh.....',
  '..wWWWw.l......',
  '...www.........',
  '...............',
  '...............',
];
export const MOSQ_UP_HD = [
  '.............................................',
  '............................l................',
  '...........................ll................',
  '...WWWWWWW.................l.................',
  '...WwwvvvwWWWW............l..................',
  '...WwwwwwvvvwwWW.........ll..................',
  '....WWvvwwwwvvwwWW.......l...................',
  '......WwvvvwwwvvwwWW....l..........lllll.....',
  '.......WWwwvvwwwvvvwWW..l.......lll..........',
  '.........WWwwvvvwwwvvwW.l.....ll.....ll......',
  '...........WWwwvvvwwwvvWW....l......ll.......',
  '.............WWwwwvvwwwwvW..ll......l........',
  '...............WWWWwvvsssss.l......ll........',
  '....sBsssBsssBsss..WWSSSBBBs...eE.l..........',
  '..ssbBbbbBbbbBbbbBs.sBBBBBBBs.hEEE...........',
  'bbbbRRRRRRRRRRRRRRbBBBBBBBBBBhhhhh...........',
  'bbbRRRRRRRRRRRRRRRRBBBBBBBBBBhhhhhppppppppppp',
  'bbbbRRRRRRRRRRRRRRbBBBBBBBBBBhhhhh...........',
  '..ssbBbbbBbbbBbbbBs.sBBBBBBBs.hEEE...........',
  '....sBsssBsssBsss..WWSSSBBBs...eE.l..........',
  '...............WWWWwvvsssss.l......ll........',
  '.............WWwwwvvwwwwvW..ll......l........',
  '...........WWwwvvvwwwvvWW....l......ll.......',
  '.........WWwwvvvwwwvvwW.l.....ll.....ll......',
  '.......WWwwvvwwwvvvwWW..l.......lll..........',
  '......WwvvvwwwvvwwWW....l..........lllll.....',
  '....WWvvwwwwvvwwWW.......l...................',
  '...WwwwwwvvvwwWW.........ll..................',
  '...WwwvvvwWWWW............l..................',
  '...WWWWWWW.................l.................',
  '...........................ll................',
  '............................l................',
  '.............................................',
];
export const MOSQ_DOWN_HD = [
  '.............................................',
  '............................l................',
  '...........................ll................',
  '...........................l.................',
  '..........................l..................',
  '......lll................ll..................',
  '........lllll............l...................',
  '.............ll.........l..........lllll.....',
  '..............ll........l.......lll..........',
  '................ll......l.....ll.....ll......',
  '...WWWWWWWWWWWWWWWW.....l....l......ll.......',
  '..WwwwvvvvvvvvvvvvvWWWW.l...ll......l........',
  '..Wwwwwwwwwwwwwwwwwwwvsssss.l......ll........',
  '...WsBsssBsssBsssvwwwSSSBBBs...eE.l..........',
  '..ssbBbbbBbbbBbbbBsvsBBBBBBBs.hEEE...........',
  'bbbbRRRRRRRRRRRRRRbBBBBBBBBBBhhhhh...........',
  'bbbRRRRRRRRRRRRRRRRBBBBBBBBBBhhhhhppppppppppp',
  'bbbbRRRRRRRRRRRRRRbBBBBBBBBBBhhhhh...........',
  '..ssbBbbbBbbbBbbbBsvsBBBBBBBs.hEEE...........',
  '...WsBsssBsssBsssvwwwSSSBBBs...eE.l..........',
  '..Wwwwwwwwwwwwwwwwwwwvsssss.l......ll........',
  '..WwwwvvvvvvvvvvvvvWWWW.l...ll......l........',
  '...WWWWWWWWWWWWWWWW.....l....l......ll.......',
  '................ll......l.....ll.....ll......',
  '..............ll........l.......lll..........',
  '.............ll.........l..........lllll.....',
  '........lllll............l...................',
  '......lll................ll..................',
  '..........................l..................',
  '...........................l.................',
  '...........................ll................',
  '............................l................',
  '.............................................',
];
export const mosqHD: Pal = { v: '#c9def2', s: '#6a4c38', S: '#8a6a50', e: '#ffffff' };
export const BLOOD = ['#4a3426', '#7a1a20', '#d0142f'];
BLOOD.forEach((r, i) => {
  def(`mosq_a${i}`, { ...mosqBase, ...mosqHD, R: r }, MOSQ_UP_HD, 3);
  def(`mosq_b${i}`, { ...mosqBase, ...mosqHD, R: r }, MOSQ_DOWN_HD, 3);
});
def('splat', { r: '#c0102a', d: '#5a0d16', k: '#2e2018' }, [
  '..r....r.',
  '.rrd..rr.',
  '..rdkkdr.',
  'r.dkkkkd.',
  '.rdkkkkdr',
  '..dkkkd..',
  '.rr.dd.r.',
  'r....r...',
]);

/* ---------- Objets lancés ---------- */
def('slipper', { p: '#c2557a', P: '#ff8fb1', w: '#ffe4ec' }, [
  '............',
  '...pppp.....',
  '..pPPPPp....',
  '.pPPPPPPp...',
  '.pPPwwPPp...',
  '.pPPwwPPPp..',
  '..pPPPPPPPp.',
  '...pPPPPPPPp',
  '....pPPPPPPp',
  '.....pppppp.',
]);
def('phone', { k: '#222034', S: '#4fa8e0', s: '#c8f0ff', d: '#5b5f73' }, [
  'kkkkkk',
  'kSSSSk',
  'kSssSk',
  'kSssSk',
  'kSSSSk',
  'kSssSk',
  'kSSSSk',
  'kSSSSk',
  'kkddkk',
  'kkkkkk',
]);
def('sock', { g: '#e0e0e0', G: '#ff5d73' }, [
  'gggg....',
  'GGGG....',
  'gggg....',
  'GGGG....',
  'gggg....',
  'GGGGg...',
  'ggggGGg.',
  'GGGGgggg',
  '.ggggGGG',
  '..gggg..',
]);
def('pad', { k: '#1a1530', G: '#5b5f73', w: '#ffffff', r: '#ff5d73', b: '#4fc3f7', y: '#ffd166' }, [
  '..kkkkkkkk..',
  '.kGGGGGGGGk.',
  'kGGwGGGGrGGk',
  'kGwwwGGrGbGk',
  'kGGwGGGGyGGk',
  'kGGGGkkGGGGk',
  '.kGGk..kGGk.',
  '..kk....kk..',
]);
def('boot', { k: '#241812', B: '#8a5a2b', D: '#3a2a20', L: '#c98a4a' }, [
  'kkkk......',
  'kBLk......',
  'kBBk......',
  'kBLk......',
  'kBBBkkk...',
  'kBBBBBBkk.',
  'kBBBBBBBBk',
  'kkkkkkkkkk',
  'kDDDDDDDDk',
  '.kkkkkkkk.',
]);
def('can', { k: '#3a3a48', S: '#b0b8c0', R: '#d14b3a', w: '#ffd166' }, [
  '.kkkkkk.',
  'kSSSSSSk',
  'kRRRRRRk',
  'kRwwwwRk',
  'kRwRRwRk',
  'kRwwwwRk',
  'kRRRRRRk',
  'kSSSSSSk',
  '.kkkkkk.',
]);
def('book', { k: '#1a1530', W: '#fdf6e3', l: '#9a8a70', B: '#3d6ea8' }, [
  'kkkkkkkkkkkk',
  'kWWWWkWWWWWk',
  'kWllWkWlllWk',
  'kWWWWkWWWWWk',
  'kWllWkWllWWk',
  'kWWWWkWWWWWk',
  'kBBBBBBBBBBk',
  'kkkkkkkkkkkk',
]);
def('teddy', { T: '#b07a45', t: '#7a4f28', k: '#1a1530', n: '#3a2a20', L: '#e0b88a' }, [
  '.tt.....tt.',
  'tTTt...tTTt',
  '.tTTTTTTTt.',
  '..TkTTTkT..',
  '..TTTnTTT..',
  '...TTTTT...',
  '..tTTTTTt..',
  '.tTTLLLTTt.',
  '.tTLLLLLTt.',
  '..TTLLLTT..',
  '...tt.tt...',
]);
def('pillow', { k: '#9a948a', W: '#f4f1ea', w: '#d8d2c4' }, [
  '.kkkkkkkkkkkkkk.',
  'kWWWWWWWWWWWWWWk',
  'kWWWWWWWWWWWWWWk',
  'kWWWwwwwwwwwWWWk',
  'kWWWWWWWWWWWWWWk',
  'kWWWWWWWWWWWWWWk',
  '.kkkkkkkkkkkkkk.',
]);
def('spray', { k: '#1a1530', G: '#4caf50', w: '#c8f7c5', Y: '#ffd166', R: '#ff5d73' }, [
  '..kk...',
  '.kRRk..',
  '.kkkk..',
  'kGGGGk.',
  'kGwwGk.',
  'kGwGGk.',
  'kGGGGk.',
  'kYYYYk.',
  'kYYYYk.',
  'kGGGGk.',
  '.kkkk..',
]);

/* ---------- Icônes d'interface ---------- */
def('life', { ...mosqBase, ...mosqHD, R: '#d0142f' }, [
  '...........................',
  '...........................',
  '..WWWW..........l..........',
  '..WvwwWWW......l...........',
  '..WWvvvwwWWW..l.....ll.....',
  '....WwwvvvwwW.l...ll.......',
  '.....WWWwwvvvWW..ll....l...',
  '........WWWwwvW.l.....l....',
  '...BbbBbbB.WWssss..EEll....',
  '.bbbbRRRRbbbBBBBBBhhh......',
  'bbRRRRRRRRRRBBBBBBhhhpppppp',
  '.bbbbRRRRbbbBBBBBBhhh......',
  '...BbbBbbB.WWBBBB..EEll....',
  '........WWWwwvW.l.....l....',
  '.....WWWwwvvvWW..ll....l...',
  '....WwwvvvwwW.l...ll.......',
  '..WWvvvwwWWW..l.....ll.....',
  '..WvwwWWW......l...........',
  '..WWWW..........l..........',
  '...........................',
  '...........................',
], 3);
def('life_off', { w: '#3d3762' }, [
  '...........................',
  '...........................',
  '..wwww..........w..........',
  '..wwwwwww......w...........',
  '..wwwwwwwwww..w.....ww.....',
  '....wwwwwwwww.w...ww.......',
  '.....wwwwwwwwww..ww....w...',
  '........wwwwwww.w.....w....',
  '...wwwwwww.wwwwww..wwww....',
  '.wwwwwwwwwwwwwwwwwwww......',
  'wwwwwwwwwwwwwwwwwwwwwwwwwww',
  '.wwwwwwwwwwwwwwwwwwww......',
  '...wwwwwww.wwwwww..wwww....',
  '........wwwwwww.w.....w....',
  '.....wwwwwwwwww..ww....w...',
  '....wwwwwwwww.w...ww.......',
  '..wwwwwwwwww..w.....ww.....',
  '..wwwwwww......w...........',
  '..wwww..........w..........',
  '...........................',
  '...........................',
], 3);
def('drop', { R: '#d0142f', r: '#ff8a9a' }, [
  '...R...',
  '..RRR..',
  '..RRR..',
  '.RRrRR.',
  '.RrRRR.',
  'RRrRRRR',
  'RRRRRRR',
  '.RRRRR.',
  '..RRR..',
]);
def('hand', { s: '#f1c6a5', S: '#c99a7a' }, [
  '.s.s.s..',
  '.s.s.s..',
  '.s.s.s.s',
  '.sssss.s',
  '.ssssssS',
  '.sssssss',
  '..sssss.',
  '..SSSSS.',
]);
const STAR = [
  '....Y....',
  '....Y....',
  '...YYY...',
  'YYYYYYYYY',
  '.YYYYYYY.',
  '..YYYYY..',
  '..YYYYY..',
  '.YY...YY.',
  '.Y.....Y.',
];
def('star', { Y: '#ffd166' }, STAR);
def('star_off', { Y: '#3d3762' }, STAR);
def('lock', { k: '#1a1530', Y: '#9a94c8', y: '#6b6596' }, [
  '..kkkk..',
  '.k....k.',
  '.k....k.',
  'kkkkkkkk',
  'kYYYYYYk',
  'kYYkkYYk',
  'kYYkkYYk',
  'kyyyyyyk',
  'kkkkkkkk',
]);
def('speaker', { w: '#f4f1ff' }, [
  '....w.....',
  '...ww..w..',
  'wwwww...w.',
  'wwwww.w.w.',
  'wwwww.w.w.',
  'wwwww...w.',
  '...ww..w..',
  '....w.....',
]);
def('speaker_off', { w: '#f4f1ff', r: '#ff5d73' }, [
  '....w.....',
  '...ww.....',
  'wwwww.r.r.',
  'wwwww..r..',
  'wwwww.r.r.',
  'wwwww.....',
  '...ww.....',
  '....w.....',
]);
def('home', { w: '#f4f1ff', y: '#ffd166' }, [
  '....w....',
  '...www...',
  '..wwwww..',
  '.wwwwwww.',
  'wwwwwwwww',
  '.ww...ww.',
  '.ww.y.ww.',
  '.ww...ww.',
  '.wwwwwww.',
]);
const FACE = (eyes: string[], mouth: string[], skin = 'y') => [
  `..${skin.repeat(5)}..`,
  `.${skin.repeat(7)}.`,
  ...eyes,
  skin.repeat(9),
  ...mouth,
  `.${skin.repeat(7)}.`,
  `..${skin.repeat(5)}..`,
];
def('face_sleep', { y: '#ffd166', k: '#1a1530', o: '#c9873a' }, FACE(['yyyyyyyyy', 'ykkyyykky', 'yyyyyyyyy'], ['yyyyoyyyy']));
def('face_uneasy', { y: '#ffd166', k: '#1a1530' }, FACE(['yykyyykyy', 'yyykykyyy', 'yykyyykyy'], ['yykkkkkyy']));
def('face_angry', { y: '#ffb347', k: '#1a1530' }, FACE(['ykkyyykky', 'yykyyykyy', 'yykyyykyy'], ['yyykkkyyy']));
def('face_rage', { r: '#ff5d73', k: '#1a1530' }, FACE(['rkkrrrkkr', 'rrkrrrkrr', 'rrkrrrkrr'], ['rrkkkkkrr'], 'r'));
def('baby', { s: '#f6d3bb', k: '#1a1530', p: '#ff9ab0', b: '#9ad0f5' }, FACE(['sssssssss', 'skkssskks', 'sssssssss'], ['sssspssss'], 's').map((r, i) => i === 0 ? '..bbbbb..' : r));
def('headset', { k: '#222034', R: '#e53950', r: '#ff8a9a' }, [
  '..kkkkkk..',
  '.k......k.',
  'k........k',
  'k........k',
  'RR......RR',
  'Rr......rR',
  'RR......RR',
  '.R......R.',
]);
def('flashlight', { k: '#1a1530', G: '#5b5f73', g: '#9a9fb5', Y: '#ffe08a', y: '#fff6c8' }, [
  '........YY',
  '......YYyY',
  'kkkkkkkyyY',
  'kGgGGGkyyY',
  'kGgGGGkyyY',
  'kkkkkkkyyY',
  '......YYyY',
  '........YY',
]);
def('napkin', { k: '#8a8478', W: '#fdfdf8', r: '#d14b3a' }, [
  'kkkkkkkkkk',
  'kWWWWWWWWk',
  'kWrWWWWrWk',
  'kWWWWWWWWk',
  'kWWWrrWWWk',
  'kWWWWWWWWk',
  'kWrWWWWrWk',
  'kkkkkkkkkk',
]);
def('bread', { k: '#6b3f17', B: '#d99a4e', b: '#f2c27a' }, [
  '....kkkk....',
  '..kkBBBBkk..',
  '.kBbBBbBBBk.',
  'kBBBbBBbBBBk',
  'kBBBBBBBBBBk',
  '.kBbBBbBBBk.',
  '..kkBBBBkk..',
  '....kkkk....',
]);
def('paper', { k: '#9a9fb5', W: '#ffffff', l: '#cfd8ff' }, [
  '..kkkk..',
  '.kWlWWk.',
  'kWWWlWWk',
  'kWlWWWlk',
  'kWWlWWWk',
  '.kWWWlk.',
  '..kkkk..',
]);
def('eraser', { k: '#1a1530', P: '#ff8fb1', B: '#4fa8e0' }, [
  'kkkkkkkkk',
  'kPPPPBBBk',
  'kPPPPBBBk',
  'kPPPPBBBk',
  'kkkkkkkkk',
]);
def('popcorn', { k: '#1a1530', R: '#d14b3a', W: '#fdfdf8', Y: '#ffe08a' }, [
  '.WYW.YW.',
  'WYWWYWWY',
  'kWWYWWWk',
  'kRWRWRWk',
  'kRWRWRWk',
  '.kRWRWk.',
  '.kRWRWk.',
  '..kkkk..',
]);
def('tong', { k: '#1a1530', B: '#4fc3f7', b: '#0288d1', w: '#ffffff' }, [
  '..kkkk..',
  '.kBBBBk.',
  'kBBwBBBk',
  'kBwBwBBk',
  'kBBBBBBk',
  'kBBBBBBk',
  '.kBBBBk.',
  '.kBBBBk.',
  '..kbbk..',
  '..kkkk..',
]);
def('ball', { k: '#1a1530', R: '#ff5d73', W: '#ffffff', Y: '#ffd166', B: '#4fa8e0' }, [
  '...kkkk...',
  '..kRRWWk..',
  '.kRRRWWWk.',
  'kRRRWWWBBk',
  'kYYWWWBBBk',
  'kYYYWWBBBk',
  '.kYYWWWBk.',
  '..kYYWWk..',
  '...kkkk...',
]);
def('mag', { k: '#1a1530', P: '#f06292', W: '#fdf6e3', Y: '#ffd166' }, [
  'kkkkkkkkkk',
  'kPPPPPPPPk',
  'kPYYYPPPPk',
  'kPPPPPPPPk',
  'kPWWWWWWPk',
  'kPWWWWWWPk',
  'kPPPPPPPPk',
  'kkkkkkkkkk',
]);
def('cup', { k: '#1a1530', W: '#fdfdf8', b: '#6b3f17', g: '#c9c2b0' }, [
  'kkkkkkk..',
  'kbbbbbkkk',
  'kWWWWWk.k',
  'kWWWWWk.k',
  'kWWWWWkkk',
  'kWWWWWk..',
  '.kgggk...',
  '..kkk....',
]);
def('pen', { k: '#1a1530', B: '#3d6ea8', W: '#e0e0e0', Y: '#ffd166' }, [
  'kk..........',
  'kBkkkkkkkkk.',
  'kBBBBBBBBWYk',
  'kBkkkkkkkkk.',
  'kk..........',
]);
def('crown', { k: '#1a1530', Y: '#ffd166', R: '#ff5d73' }, [
  'k..k..k',
  'kYkYkYk',
  'kYYYYYk',
  'kYRYRYk',
  'kkkkkkk',
]);
def('shield', { k: '#1a1530', B: '#9be7ff', b: '#4fa8e0' }, [
  'kkkkkkk',
  'kBBBBbk',
  'kBBBBbk',
  'kBBBbbk',
  '.kBBbk.',
  '..kbk..',
  '...k...',
]);
def('plane', { k: '#1a1530', W: '#e8eef7', B: '#4fa8e0' }, [
  '.....kk.....',
  '.....kWk....',
  '.....kWk....',
  'kkkkkkWkkkkk',
  'kWWWWWBWWWWk',
  'kkkkkkWkkkkk',
  '.....kWk....',
  '....kkWkk...',
  '....kWWWk...',
  '....kkkkk...',
]);
def('germ', { k: '#1a1530', g: '#8bc34a', G: '#c5e1a5' }, [
  '...k..k..k...',
  '....k.k.k....',
  '..k.kkkkk.k..',
  '...kgggggk...',
  'k.kgGggGggk.k',
  '.kgGGgggggk..',
  'kkggggggGgkkk',
  '..kgggGgggk..',
  'k.kggggggGk.k',
  '...kgGgggk...',
  '..k.kkkkk.k..',
  '....k.k.k....',
  '...k..k..k...',
]);
def('germ_w', { k: '#5a5a5a', g: '#e8e8e8', G: '#ffffff' }, [
  '...k..k..k...',
  '....k.k.k....',
  '..k.kkkkk.k..',
  '...kgggggk...',
  'k.kgGggGggk.k',
  '.kgGGgggggk..',
  'kkggggggGgkkk',
  '..kgggGgggk..',
  'k.kggggggGk.k',
  '...kgGgggk...',
  '..k.kkkkk.k..',
  '....k.k.k....',
  '...k..k..k...',
]);
def('dex', { k: '#1a1530', g: '#5a3550', G: '#8bc34a' }, [
  'kkkkkkkkkk.',
  'kgggggggggk',
  'kgGGGGGGgGk',
  'kgGkkkkGgGk',
  'kgGGGGGGgGk',
  'kgGkkkGGgGk',
  'kgGGGGGGgGk',
  'kgGGkGGGgGk',
  'kgGkkkGGgGk',
  'kgGGkGGGgGk',
  'kgGGGGGGgGk',
  'kgggggggggk',
  'kkkkkkkkkk.',
]);
def('infinity', { y: '#ffd166' }, [
  '.yy...yy.',
  'y..y.y..y',
  'y...y...y',
  'y..y.y..y',
  '.yy...yy.',
]);
def('bulb', { y: '#ffe08a', Y: '#fff6c8', g: '#9a9fb5' }, [
  '.yyy.',
  'yYYYy',
  'yYYYy',
  'yYYYy',
  '.yyy.',
  '.ggg.',
  '.ggg.',
]);

/** Génère toutes les textures (taille finale = pixels × PX). */

/* ---------- Grand moustique de l'écran d'accueil (vue de profil) ---------- */
const HERO_PAL: Pal = { k: '#1a1530', w: '#cfeeff', v: '#7fb8de', l: '#5a4a80', b: '#4a3a6e', B: '#3a2d5a', h: '#6a58a0', H: '#55447e', s: '#b9a7ef', R: '#e0405a', E: '#ff3d5a', e: '#ffffff', p: '#8a7ab0' };
def('hero_a', HERO_PAL, [
  '................................................................',
  '................................................................',
  '...............................................kkkkkk...........',
  '............................................kkkwwwwwwvk.........',
  '..........................................kkwwwwwwwwvvwk........',
  '........................................kkwwwwwwwwvvwwk.........',
  '......................................kkwwwwwwwwwvvwwwk.........',
  '.....................................kwwwwwwwwwvvwwwwk..........',
  '....................................kwwwwwwwwvvvwwwwwk..........',
  '............l.....................kkwwwwwwwwvvwwwwwwkkk.........',
  '.............l.l.................kwwwwwwwwvvwwwwwwvkwwwkkkk.....',
  '.............ll.l...............kwwwwwwwvvvwwwwwwwwwwwwwwwwk....',
  '..............lll..............kwwwwwwwvvwwwwwwwwwwwwwwwvvv.....',
  '...............l.l............kwwwwwwvvwwwwwwwwwwwwwvvvvvwwk....',
  '................lll..........kwwwwwvvvwwwwwwwwwwvvvvvwwwwwk.....',
  '................lll........kkkhwwwvvwwwwwwwwvvvvvwwwwwwwwk......',
  '.................lll.....kkhhhhhBBwwwwwwvvvvvwwwwwwwwwwkk.......',
  '..................ll.kk.khhhhhhhBBBBvvvvvvvvvvvvvvvvvkk.........',
  '.................kEllHHkBBBBBBBBBBBBBwwwwwwwwwwwwwk.............',
  '................kEeeEHHHBBBBBBBBBBBBBwwwwwwwwwwkkk..............',
  '...............kEEEEEEHHHBBBBBBBBBBBBbbbbbbkkkkk................',
  '...............kEEEEEEHHHBBBBBBBBBBBBBbbbbbbbbbbkkk.............',
  '..............kHHEEEEHHHHHBBBBBBBBBBBbbbbbbbbbbbssskkk..........',
  '...............kHHEEHHHHHBBBBBBBBBBBBbbbbbbbbbbbsssbbbkk........',
  '...............kHHHHHHHHHBBBBBBBBBBBBbbbbbbbbbbssssbbbsskk......',
  '................pHHHHHHHkBBBBBBBBBBBbbbbbbbbbbbsssbbbbsssbk.....',
  '...............ppkHHHHHk.klBBBBBBBkkRRRRbbbbbbbsssbbbssssbbk....',
  '..............pp..kkkkk..llkkkBkkll.kRRRRRRbbbssssbbbsssbbbbk...',
  '.............pp.........ll....l...ll.kkRRRRRRRsssbbbbsssbbbssk..',
  '............ppp........lll....l....ll..kkRRRRRRRRRbbssssbbbsssk.',
  '...........ppp........lll.....l....lll...kkkRRRRRRRRRsssbbbsssk.',
  '...........pp.........ll.....ll.....lll.....kkkRRRRRRRsbbbbssk..',
  '..........pp.........ll......ll......ll........kkkkkRRsbbbskk...',
  '.........pp.........ll.......l........ll............kkkkkkk.....',
  '........pp.........ll........l.........ll.......................',
  '.......ppp.........l.........l..........ll......................',
  '......ppp.........l..........l...........l......................',
  '......pp..........l.........ll...........l......................',
  '.....pp..........l..........l............ll.....................',
  '....pp...........l.........l..............l.....................',
  '...pp...........l..........l..............l.....................',
  '................l.........l...............ll....................',
  '...............l..........l................l....................',
  '...............l.........l.................l....................',
  '..............l..........l.................ll...................',
  '........................l...................l...................',
]);
def('hero_b', HERO_PAL, [
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '................................................................',
  '............l...................................................',
  '.............l.l................................................',
  '.............ll.l...................kkkkkkkkkkkkkkkk............',
  '..............lll..............kkkkkwwwwwwwwwwwwwwwwkkk.........',
  '...............l.l...........kkwwwwwwwwwwwwwwwwwwwwwwwwk........',
  '................lll........kvwwwwwwwwwwwwwwwwwwwwvvvvvvv........',
  '................lll.......kwwvhvvvvvvwwwwwwwwwwvvvvvvvwwk.......',
  '.................lll.....kkhhhhhBBvvvwwwwwwwwwwwwwwwwwwk........',
  '..................ll.kk.khhhhhhhBBBBvvvvvvvwwwwwwwwwwwwwkk......',
  '.................kEllHHkBBBBBBBBBBBBBwwvvvvvvvvvvvvvvwwwwwk.....',
  '................kEeeEHHHBBBBBBBBBBBBBwwwwwvvvwwwwwvvvvvvvvv.....',
  '...............kEEEEEEHHHBBBBBBBBBBBBbbbbbbwwvvvwwwwwwwwwwwk....',
  '...............kEEEEEEHHHBBBBBBBBBBBBBbbbbbbbbbbvvvwwwwwkkk.....',
  '..............kHHEEEEHHHHHBBBBBBBBBBBbbbbbbbbbbbssskkkkk........',
  '...............kHHEEHHHHHBBBBBBBBBBBBbbbbbbbbbbbsssbbbkk........',
  '...............kHHHHHHHHHBBBBBBBBBBBBbbbbbbbbbbssssbbbsskk......',
  '................pHHHHHHHkBBBBBBBBBBBbbbbbbbbbbbsssbbbbsssbk.....',
  '...............ppkHHHHHk.klBBBBBBBkkRRRRbbbbbbbsssbbbssssbbk....',
  '..............pp..kkkkk..llkkkBkkll.kRRRRRRbbbssssbbbsssbbbbk...',
  '.............pp.........ll....l...ll.kkRRRRRRRsssbbbbsssbbbssk..',
  '............ppp........lll....l....ll..kkRRRRRRRRRbbssssbbbsssk.',
  '...........ppp........lll.....l....lll...kkkRRRRRRRRRsssbbbsssk.',
  '...........pp.........ll.....ll.....lll.....kkkRRRRRRRsbbbbssk..',
  '..........pp.........ll......ll......ll........kkkkkRRsbbbskk...',
  '.........pp.........ll.......l........ll............kkkkkkk.....',
  '........pp.........ll........l.........ll.......................',
  '.......ppp.........l.........l..........ll......................',
  '......ppp.........l..........l...........l......................',
  '......pp..........l.........ll...........l......................',
  '.....pp..........l..........l............ll.....................',
  '....pp...........l.........l..............l.....................',
  '...pp...........l..........l..............l.....................',
  '................l.........l...............ll....................',
  '...............l..........l................l....................',
  '...............l.........l.................l....................',
  '..............l..........l.................ll...................',
  '........................l...................l...................',
]);

export function makeTextures(scene: Phaser.Scene) {
  for (const [key, { pal, rows, k }] of Object.entries(SPR)) {
    if (scene.textures.exists(key)) continue;
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    if (k === 1 && PX === 3) {
      // sprite d'origine : affiné automatiquement en HD (1 pixel HD = 1 unité de jeu)
      const g = refineSprite(rows, pal), tex = scene.textures.createCanvas(key, w * PX, h * PX)!, ctx = tex.getContext();
      g.forEach((row, y) => row.forEach((c, x) => { if (c) { ctx.fillStyle = css(c); ctx.fillRect(x, y, 1, 1); } }));
      tex.refresh(); continue;
    }
    if (k === 3) { // sprite déjà dessiné en HD : 1 caractère = 1 unité = 1 texel
      paintRows(scene, key, rows, pal);
      if (key.startsWith('mosq_')) paintRows(scene, key + '_x', stripAntennae(rows), pal);
      continue;
    }
    const tex = scene.textures.createCanvas(key, w * PX, h * PX)!;
    const ctx = tex.getContext();
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = pal[row[x]]; if (!c) continue;
        ctx.fillStyle = c; ctx.fillRect(x * PX, y * PX, PX, PX);
      }
    });
    tex.refresh();
  }
}

/** Texture HD : 1 caractère = 1 texel = 1 unité de jeu. */
export function paintRows(scene: Phaser.Scene, key: string, rows: string[], pal: Pal) {
  if (scene.textures.exists(key)) return;
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const tex = scene.textures.createCanvas(key, w, h)!, ctx = tex.getContext();
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = pal[row[x]]; if (!c || row[x] === '.') continue; ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); } });
  tex.refresh();
}

/**
 * Antennes du moustique HD (grille 45 × 33) : en jeu, elles sont retirées du sprite (texture « _x »)
 * et dessinées à part, avec un peu de physique (elles traînent, rebondissent, frémissent).
 */
export const ANT = { root: [11, -2], tip: [16, -7], len: 7.5 }; // par rapport au centre du sprite, antenne du haut
const ANT_PX: [number, number][] = [[33, 14], [34, 13], [35, 12], [36, 11], [37, 10], [38, 9], [37, 9], [36, 10], [39, 8]];
export function stripAntennae(rows: string[]): string[] {
  const g = rows.map(r => r.split(''));
  for (const [x, y] of ANT_PX) for (const yy of [y, 32 - y]) if (g[yy] && 'ly'.includes(g[yy][x])) g[yy][x] = '.';
  return g.map(r => r.join(''));
}

export const ITEM_KEYS = ['slipper', 'phone', 'sock', 'pad', 'boot', 'can', 'book', 'teddy', 'pillow', 'spray'];
