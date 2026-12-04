/**
 * Maladies imaginaires que le moustique transporte.
 * Chaque maladie de base a un effet de jeu ; deux maladies qui se rencontrent
 * donnent une mutation qui cumule les deux effets.
 */

export type Fx = 'ronfle' | 'somnam' | 'hoquet' | 'rire' | 'parle' | 'atchoum';

export interface BaseDz { id: Fx; name: string; short: string; color: number; css: string; desc: string }

export const BASES: BaseDz[] = [
  { id: 'ronfle', name: 'Ronflement tracteur', short: 'Ronflement', color: 0x8bc34a, css: '#a5d66b',
    desc: 'Il ronfle si fort que ton bzzz passe inaperçu autour de lui.' },
  { id: 'somnam', name: 'Somnambulisme', short: 'Somnambule', color: 0xb39ddb, css: '#c9b8ec',
    desc: 'Se lève les yeux fermés et erre. Contamine ceux qu’il frôle.' },
  { id: 'hoquet', name: 'Hoquet', short: 'Hoquet', color: 0xffb74d, css: '#ffc777',
    desc: 'HIC ! Ses claques et ses lancers partent de travers.' },
  { id: 'rire', name: 'Fou rire nocturne', short: 'Fou rire', color: 0xf06292, css: '#ff8ab0',
    desc: 'Éclate de rire en dormant et réveille ses voisins.' },
  { id: 'parle', name: 'Parle en dormant', short: 'Bavard', color: 0x4fc3f7, css: '#7fd6ff',
    desc: 'Balance ses secrets les plus gênants. Bonus de points à chaque potin.' },
  { id: 'atchoum', name: 'Éternuement', short: 'Atchoum', color: 0xfff176, css: '#fff39a',
    desc: 'ATCHOUM ! Souffle le moustique au loin et postillonne sur ses voisins.' },
];
export const BASE: Record<string, BaseDz> = Object.fromEntries(BASES.map(b => [b.id, b]));

/** Noms des 15 mutations (clé = deux effets triés, séparés par « + »). */
const MUT: Record<string, string> = {
  'hoquet+ronfle': 'Ronfloquet',
  'rire+ronfle': "Ronfl'hilare",
  'parle+ronfle': 'Bla-bla tracteur',
  'atchoum+ronfle': 'Ronflatchoum',
  'ronfle+somnam': 'Tracteur fantôme',
  'hoquet+rire': 'Hic-hic-hourra',
  'hoquet+parle': 'Potin-hic',
  'atchoum+hoquet': 'Hicatchoum',
  'hoquet+somnam': 'Zombie hoquetant',
  'parle+rire': 'Stand-up nocturne',
  'atchoum+rire': 'Hilaratchoum',
  'rire+somnam': 'Clown somnambule',
  'atchoum+parle': 'Postillons bavards',
  'parle+somnam': 'Somnambavard',
  'atchoum+somnam': 'Zombie enrhumé',
};

/** Une souche : un identifiant et ses effets (1 = maladie de base, 2 = mutation). */
export interface Dz { id: string; fx: Fx[] }

export const dzOf = (fx: Fx[]): Dz => {
  const u = [...new Set(fx)].sort() as Fx[];
  return { id: u.join('+'), fx: u };
};
export const dzFromId = (id: string): Dz | null => {
  const fx = id.split('+').filter(f => BASE[f]) as Fx[];
  if (!fx.length || fx.length > 2) return null;
  return dzOf(fx);
};
export const dzName = (d: Dz) => d.fx.length === 1 ? BASE[d.fx[0]].name : MUT[d.id] || 'Mutation inconnue';
export const dzShort = (d: Dz) => d.fx.length === 1 ? BASE[d.fx[0]].short : MUT[d.id] || '?';
export const dzColor = (d: Dz) => BASE[d.fx[0]].color;
export const dzCss = (d: Dz) => BASE[d.fx[0]].css;
export const dzDesc = (d: Dz) => d.fx.length === 1 ? BASE[d.fx[0]].desc : 'Mutation : ' + d.fx.map(f => BASE[f].short.toLowerCase()).join(' + ') + '. Les deux effets à la fois.';

/**
 * Croise la souche du moustique avec celle d'un dormeur.
 * Deux effets maximum : si la cible a déjà une mutation, l'effet du moustique remplace le plus ancien.
 */
export function mutate(carried: Dz, host: Dz): Dz | null {
  const add = carried.fx.filter(f => !host.fx.includes(f));
  if (!add.length) return null;
  const keep = host.fx.length >= 2 ? [host.fx[1]] : host.fx;
  return dzOf([...keep, add[0]]);
}

/** Toutes les entrées du Maladex, dans l'ordre d'affichage. */
export const DEX: Dz[] = [
  ...BASES.map(b => dzOf([b.id])),
  ...Object.keys(MUT).map(k => dzFromId(k)!),
];

/** Ce que les dormeurs racontent quand ils parlent en dormant. */
export const SECRETS = [
  "…c'est moi qui ai fini le yaourt…",
  '…je triche au Monopoly depuis 1998…',
  "…j'ai liké la photo de mon ex…",
  '…le chat, je l’ai jamais aimé…',
  "…j'ai mis du sel dans ton café…",
  "…mon mot de passe c'est 1234…",
  "…j'ai jamais lu Harry Potter…",
  '…je dors en chaussettes, et j’assume…',
  "…j'ai jamais couru de marathon…",
  "…c'est moi qui ai rayé la voiture…",
  "…j'aime pas tes lasagnes…",
  '…je chante sous la douche… du Céline Dion…',
  "…j'ai regardé la suite sans toi…",
  '…le cadeau de Noël, je l’ai revendu…',
];
