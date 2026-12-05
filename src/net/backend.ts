/* ======================================================================
 * Comptes joueurs : connexion, profil public, sauvegarde cloud, amis, classements.
 *
 * Deux implémentations derrière la même interface :
 *   - Supabase (vrai serveur) dès que VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY sont définis ;
 *   - un serveur de DÉMO local (stocké sur le téléphone) sinon, pour tester les écrans sans réseau.
 * Le schéma SQL du serveur est dans supabase/schema.sql.
 * ==================================================================== */

export type Provider = 'email' | 'google' | 'apple';
export interface Me { uid: string; email: string; provider: Provider }
export interface Profile { uid: string; pseudo: string; avatar: string; code: string; stars: number; best: number; wins: number }
export interface CloudSave { data: string; at: number }
export type BoardKind = 'stars' | 'best';

export interface Backend {
  readonly demo: boolean;
  /** Récupère la session existante (au lancement). */
  restore(): Promise<Me | null>;
  signUp(email: string, pw: string): Promise<Me>;
  signIn(email: string, pw: string): Promise<Me>;
  /** Apple / Google. Sur le web, la page part puis revient : la promesse peut ne jamais se résoudre. */
  oauth(p: 'google' | 'apple'): Promise<Me | null>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  /** Profil public (pseudo, avatar, scores) : visible par les autres joueurs. */
  getProfile(uid: string): Promise<Profile | null>;
  putProfile(p: Omit<Profile, 'code'>): Promise<Profile>;
  pullSave(uid: string): Promise<CloudSave | null>;
  pushSave(uid: string, s: CloudSave): Promise<void>;
  addFriend(uid: string, code: string): Promise<Profile>;
  removeFriend(uid: string, friend: string): Promise<void>;
  friends(uid: string): Promise<Profile[]>;
  board(kind: BoardKind, uid: string, scope: 'friends' | 'world'): Promise<Profile[]>;
}

/** Erreur affichable telle quelle au joueur. */
export class NetError extends Error {}

export const codeOf = (uid: string) => {
  // Code ami court et lisible (sans 0/O ni 1/I) dérivé de l'identifiant.
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = 2166136261;
  for (const c of uid) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  let s = '';
  for (let i = 0; i < 6; i++) { s += A[h % A.length]; h = (Math.floor(h / A.length) ^ Math.imul(h, 2654435761)) >>> 0; }
  return s;
};

/* ---------------------------------------------------------------------
 * Serveur de démo (local)
 * ------------------------------------------------------------------- */
interface DemoDb {
  users: Record<string, { pw: string; uid: string; provider: Provider }>;
  profiles: Record<string, Profile>;
  saves: Record<string, CloudSave>;
  friends: Record<string, string[]>;
  session: Me | null;
}
const DB_KEY = 'bzz_demo_server';
const FAKE: [string, string, number, number][] = [
  ['Moustikator', 'vampire', 142, 48210], ['Zizi la Mouche', 'fluo', 118, 31570], ['NuitBlanche', 'pyjama', 97, 27400],
  ['Dracula75', 'vampire', 88, 22950], ['Bzzzzt', 'robot', 76, 19880], ['Tigrou', 'tigre', 64, 15120],
  ['CapitaineDard', 'pirate', 51, 12040], ['Insomnie', 'classique', 39, 9870], ['Piqûre_d_or', 'dore', 133, 40110],
  ['Ronfleur', 'classique', 22, 5200], ['MademoiselleBzz', 'fluo', 45, 11030], ['Le Zonzon', 'tigre', 30, 7480],
];

class DemoBackend implements Backend {
  readonly demo = true;
  private db: DemoDb;
  constructor() {
    let db: DemoDb | null = null;
    try { db = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch { /* base neuve */ }
    this.db = db || { users: {}, profiles: {}, saves: {}, friends: {}, session: null };
    FAKE.forEach(([pseudo, avatar, stars, best], i) => {
      const uid = `bot-${i}`;
      this.db.profiles[uid] = { uid, pseudo, avatar, stars, best, wins: stars * 2, code: codeOf(uid) };
    });
    for (const p of Object.values(this.db.profiles)) p.code = codeOf(p.uid);
    this.save();
  }
  private save() { try { localStorage.setItem(DB_KEY, JSON.stringify(this.db)); } catch { /* ignore */ } }
  private wait<T>(v: T, ms = 350) { return new Promise<T>(r => setTimeout(() => r(v), ms)); }
  private login(email: string, provider: Provider): Me {
    const me = { uid: this.db.users[email].uid, email, provider }; this.db.session = me; this.save(); return me;
  }
  async restore() { return this.wait(this.db.session, 0); }
  async signUp(email: string, pw: string) {
    await this.wait(0);
    if (this.db.users[email]) throw new NetError('Un compte existe déjà avec cet email.');
    this.db.users[email] = { pw, uid: `demo-${Date.now().toString(36)}`, provider: 'email' };
    return this.login(email, 'email');
  }
  async signIn(email: string, pw: string) {
    await this.wait(0);
    const u = this.db.users[email];
    if (!u || u.pw !== pw) throw new NetError('Email ou mot de passe incorrect.');
    return this.login(email, 'email');
  }
  async oauth(p: 'google' | 'apple') {
    await this.wait(0, 600);
    const email = p === 'apple' ? 'demo@privaterelay.appleid.com' : 'demo@gmail.com';
    if (!this.db.users[email]) this.db.users[email] = { pw: '', uid: `demo-${p}`, provider: p };
    return this.login(email, p);
  }
  async resetPassword() { await this.wait(0); }
  async signOut() { this.db.session = null; this.save(); }
  async deleteAccount() {
    const me = this.db.session; if (!me) return;
    delete this.db.users[me.email]; delete this.db.profiles[me.uid]; delete this.db.saves[me.uid]; delete this.db.friends[me.uid];
    for (const k in this.db.friends) this.db.friends[k] = this.db.friends[k].filter(f => f !== me.uid);
    this.db.session = null; this.save();
  }
  async getProfile(uid: string) { return this.wait(this.db.profiles[uid] || null, 150); }
  async putProfile(p: Omit<Profile, 'code'>) {
    const full = { ...p, code: codeOf(p.uid) }; this.db.profiles[p.uid] = full; this.save(); return this.wait(full, 150);
  }
  async pullSave(uid: string) { return this.wait(this.db.saves[uid] || null, 200); }
  async pushSave(uid: string, s: CloudSave) { this.db.saves[uid] = s; this.save(); }
  async addFriend(uid: string, code: string) {
    await this.wait(0);
    const f = Object.values(this.db.profiles).find(p => p.code === code.toUpperCase().trim());
    if (!f) throw new NetError('Aucun joueur avec ce code.');
    if (f.uid === uid) throw new NetError('C’est ton propre code !');
    const l = this.db.friends[uid] ||= [];
    if (l.includes(f.uid)) throw new NetError(`${f.pseudo} est déjà ton ami.`);
    l.push(f.uid); (this.db.friends[f.uid] ||= []).push(uid); this.save();
    return f;
  }
  async removeFriend(uid: string, friend: string) {
    this.db.friends[uid] = (this.db.friends[uid] || []).filter(x => x !== friend);
    this.db.friends[friend] = (this.db.friends[friend] || []).filter(x => x !== uid); this.save();
  }
  async friends(uid: string) { return this.wait((this.db.friends[uid] || []).map(f => this.db.profiles[f]).filter(Boolean), 200); }
  async board(kind: BoardKind, uid: string, scope: 'friends' | 'world') {
    const ids = scope === 'world' ? Object.keys(this.db.profiles) : [uid, ...(this.db.friends[uid] || [])];
    const list = ids.map(i => this.db.profiles[i]).filter(Boolean).sort((a, b) => b[kind] - a[kind]).slice(0, 50);
    return this.wait(list, 250);
  }
}

/* ---------------------------------------------------------------------
 * Supabase (vrai serveur) — chargé seulement s'il est configuré.
 * ------------------------------------------------------------------- */
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** Adresse de retour après Apple/Google dans l'app (à déclarer dans Supabase et dans les projets iOS/Android). */
export const NATIVE_REDIRECT = 'fr.alexgirerd.bzzbzz://login';

const FR: [RegExp, string][] = [
  [/invalid login/i, 'Email ou mot de passe incorrect.'],
  [/already registered|already exists/i, 'Un compte existe déjà avec cet email.'],
  [/email not confirmed/i, 'Confirme d’abord ton email (regarde ta boîte de réception).'],
  [/password should be|weak password/i, 'Mot de passe trop faible : 8 caractères minimum.'],
  [/rate limit|too many/i, 'Trop d’essais. Réessaie dans quelques minutes.'],
  [/fetch|network/i, 'Pas de connexion internet.'],
];
const fr = (e: unknown) => {
  const m = (e as { message?: string })?.message || String(e);
  for (const [re, s] of FR) if (re.test(m)) return new NetError(s);
  console.error('[compte]', e);
  return new NetError(`Oups, le serveur a refusé (${m.slice(0, 80)}).`);
};

async function makeSupabase(): Promise<Backend> {
  const { createClient } = await import('@supabase/supabase-js');
  const { Capacitor } = await import('@capacitor/core');
  const native = Capacitor.isNativePlatform();
  const sb = createClient(URL_!, KEY_!, { auth: { flowType: 'pkce', detectSessionInUrl: !native, persistSession: true, autoRefreshToken: true }, realtime: { params: { eventsPerSecond: 40 } } });
  sbClient = sb;
  const meOf = (u: { id: string; email?: string; app_metadata?: { provider?: string } }): Me =>
    ({ uid: u.id, email: u.email || '', provider: (u.app_metadata?.provider as Provider) || 'email' });
  const ok = <T>(r: { data: T; error: unknown }) => { if (r.error) throw fr(r.error); return r.data; };
  const COLS = 'uid:id, pseudo, avatar, code, stars, best, wins';

  return {
    demo: false,
    async restore() { const { data } = await sb.auth.getSession(); return data.session ? meOf(data.session.user) : null; },
    async signUp(email, pw) {
      const d = ok(await sb.auth.signUp({ email, password: pw }));
      if (!d.session) throw new NetError('Compte créé ! Clique sur le lien reçu par email, puis connecte-toi.');
      return meOf(d.user!);
    },
    async signIn(email, pw) { return meOf(ok(await sb.auth.signInWithPassword({ email, password: pw })).user); },
    async oauth(p) {
      if (!native) { ok(await sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: location.origin + location.pathname } })); return null; }
      // Dans l'app : on ouvre la page de connexion dans un navigateur intégré, qui revient par NATIVE_REDIRECT.
      const { Browser } = await import('@capacitor/browser');
      const { App } = await import('@capacitor/app');
      const d = ok(await sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: NATIVE_REDIRECT, skipBrowserRedirect: true } }));
      return new Promise<Me | null>((resolve, reject) => {
        let done = false;
        const subs: { remove: () => void }[] = [];
        const end = () => { done = true; subs.forEach(s => s.remove()); Browser.close().catch(() => {}); };
        App.addListener('appUrlOpen', async ({ url }) => {
          if (!url.startsWith(NATIVE_REDIRECT) || done) return;
          end();
          const code = new URL(url).searchParams.get('code');
          if (!code) return reject(new NetError('Connexion annulée.'));
          try { resolve(meOf(ok(await sb.auth.exchangeCodeForSession(code)).user)); } catch (e) { reject(fr(e)); }
        }).then(s => subs.push(s));
        Browser.addListener('browserFinished', () => { if (!done) { end(); resolve(null); } }).then(s => subs.push(s));
        Browser.open({ url: d.url!, presentationStyle: 'popover' });
      });
    },
    async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email)); },
    async signOut() { await sb.auth.signOut(); },
    async deleteAccount() { ok(await sb.rpc('delete_me')); await sb.auth.signOut(); },
    async getProfile(uid) { return ok(await sb.from('profiles').select(COLS).eq('id', uid).maybeSingle()) as Profile | null; },
    async putProfile(p) {
      return ok(await sb.from('profiles').upsert({ id: p.uid, pseudo: p.pseudo, avatar: p.avatar, stars: p.stars, best: p.best, wins: p.wins }).select(COLS).single()) as Profile;
    },
    async pullSave(uid) {
      const r = ok(await sb.from('saves').select('data, at').eq('user_id', uid).maybeSingle()) as { data: unknown; at: number } | null;
      return r ? { data: JSON.stringify(r.data), at: Number(r.at) } : null;
    },
    async pushSave(uid, s) { ok(await sb.from('saves').upsert({ user_id: uid, data: JSON.parse(s.data), at: s.at })); },
    async addFriend(_uid, code) {
      const r = ok(await sb.rpc('add_friend', { friend_code: code.toUpperCase().trim() })) as { error?: string; profile?: Profile };
      if (r.error) throw new NetError(r.error);
      return r.profile!;
    },
    async removeFriend(_uid, friend) { ok(await sb.rpc('remove_friend', { friend })); },
    async friends(uid) {
      const ids = (ok(await sb.from('friends').select('friend_id').eq('user_id', uid)) as { friend_id: string }[]).map(r => r.friend_id);
      if (!ids.length) return [];
      return ok(await sb.from('profiles').select(COLS).in('id', ids)) as Profile[];
    },
    async board(kind, uid, scope) {
      let q = sb.from('profiles').select(COLS).order(kind, { ascending: false }).limit(50);
      if (scope === 'friends') {
        const ids = (ok(await sb.from('friends').select('friend_id').eq('user_id', uid)) as { friend_id: string }[]).map(r => r.friend_id);
        q = q.in('id', [uid, ...ids]);
      }
      return ok(await q) as Profile[];
    },
  };
}

/** Client Supabase brut (pour le temps réel des parties en ligne), ou null en mode démo. */
let sbClient: import('@supabase/supabase-js').SupabaseClient | null = null;
export async function realtimeClient() { await backend(); return sbClient; }

let backendP: Promise<Backend> | null = null;
export function backend(): Promise<Backend> {
  return backendP ||= (URL_ && KEY_ ? makeSupabase().catch(() => new DemoBackend()) : Promise.resolve(new DemoBackend()));
}
