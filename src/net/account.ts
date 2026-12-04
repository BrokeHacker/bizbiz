import { save, persist, replaceSave, onPersist } from '../save';
import { starsTotal } from '../data/campaign';
import { equipped, item, owned } from '../cosmetics';
import { backend, codeOf, NetError, type Me, type Profile, type CloudSave, type BoardKind } from './backend';

/* ======================================================================
 * Le compte du joueur, côté jeu : qui est connecté, et la synchro de la sauvegarde.
 * ==================================================================== */

export { NetError };
export type { Me, Profile, BoardKind };

export const account = {
  me: null as Me | null,
  profile: null as Profile | null,
  demo: true,
  /** Sauvegarde cloud en attente de choix (conflit avec celle du téléphone). */
  conflict: null as CloudSave | null,
};

export const avatarOf = () => {
  const a = save.avatar && item(save.avatar, 'skin');
  return a && owned(a) ? a.id : equipped('skin');
};
export const pseudoOf = () => save.pseudo || 'Moustique';
export const signedIn = () => !!account.me;
/** Le joueur a déjà choisi (compte ou invité) : on ne lui remontre plus l'écran de connexion. */
export const authChosen = () => !!save.auth || !!account.me;

export interface Summary { stars: number; done: number; gems: number; at: number }
export const summary = (s: { stars?: Record<string, number>; done?: Record<string, boolean>; gems?: number; at?: number }): Summary =>
  ({ stars: starsTotal(s.stars || {}), done: Object.keys(s.done || {}).length, gems: s.gems || 0, at: s.at || 0 });
const hasProgress = (s: Summary) => s.done > 0 || s.stars > 0;

/** Au lancement : reprend la session et synchronise sans bloquer le jeu. */
export async function initAccount() {
  try {
    const b = await backend(); account.demo = b.demo;
    account.me = await b.restore();
    if (account.me) await afterLogin();
  } catch { /* hors ligne : on joue en local */ }
}

/** Après connexion : récupère le profil et rapproche les sauvegardes. Renvoie 'conflict' si le joueur doit choisir. */
export async function afterLogin(): Promise<'ok' | 'conflict'> {
  const b = await backend(), me = account.me!;
  save.auth = 'account'; persist(true);
  const [cloud, prof] = await Promise.all([b.pullSave(me.uid), b.getProfile(me.uid)]);
  if (prof && !save.pseudo) { save.pseudo = prof.pseudo; persist(true); }
  if (prof?.avatar && !save.avatar) { save.avatar = prof.avatar; persist(true); }
  account.profile = prof;
  if (cloud) {
    const c = summary(JSON.parse(cloud.data)), l = summary(save);
    if (cloud.at !== save.at && hasProgress(c)) {
      if (!hasProgress(l)) { useCloud(cloud); return 'ok'; }
      account.conflict = cloud; return 'conflict';
    }
  }
  await pushNow();
  return 'ok';
}

/** Le joueur garde la sauvegarde du cloud (ou celle du téléphone). */
export function useCloud(c = account.conflict!) {
  replaceSave(c.data, { muted: save.muted, auth: 'account' });
  account.conflict = null;
}
export async function keepLocal() { account.conflict = null; await pushNow(); }

let timer: number | null = null;
/** Envoie la sauvegarde et le profil public au serveur. */
export async function pushNow() {
  const me = account.me; if (!me || account.conflict) return;
  if (timer) { clearTimeout(timer); timer = null; }
  try {
    const b = await backend();
    if (!save.at) { save.at = Date.now(); persist(true); }
    await b.pushSave(me.uid, { data: JSON.stringify(save), at: save.at! });
    account.profile = await b.putProfile({ uid: me.uid, pseudo: pseudoOf(), avatar: avatarOf(), stars: starsTotal(save.stars), best: save.best, wins: save.stats?.wins || 0 });
  } catch { /* on réessaiera à la prochaine sauvegarde */ }
}
// Chaque sauvegarde locale part au serveur quelques secondes plus tard (regroupées).
onPersist(() => { if (account.me && !timer) timer = window.setTimeout(() => { timer = null; pushNow(); }, 4000); });
document.addEventListener('visibilitychange', () => { if (document.hidden && timer) pushNow(); });

async function login(p: Promise<Me | null>) {
  const me = await p; if (!me) return null;
  account.me = me;
  return afterLogin();
}
export const signIn = async (email: string, pw: string) => login((await backend()).signIn(email, pw));
export const signUp = async (email: string, pw: string) => login((await backend()).signUp(email, pw));
export const oauth = async (p: 'google' | 'apple') => login((await backend()).oauth(p));
export const resetPassword = async (email: string) => (await backend()).resetPassword(email);

export function playAsGuest() { save.auth = 'guest'; persist(true); }

export async function signOut() {
  await pushNow();
  await (await backend()).signOut();
  account.me = null; account.profile = null; account.conflict = null;
  save.auth = 'guest'; persist(true);
}
export async function deleteAccount() {
  await (await backend()).deleteAccount();
  account.me = null; account.profile = null;
  save.auth = 'guest'; persist(true);
}

export const myCode = () => account.profile?.code || (account.me ? codeOf(account.me.uid) : '');
export const friends = async () => account.me ? (await backend()).friends(account.me.uid) : [];
export const addFriend = async (code: string) => (await backend()).addFriend(account.me!.uid, code);
export const removeFriend = async (uid: string) => (await backend()).removeFriend(account.me!.uid, uid);
export const board = async (kind: BoardKind, scope: 'friends' | 'world') => (await backend()).board(kind, account.me?.uid || '', scope);
