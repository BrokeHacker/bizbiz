import { realtimeClient } from './backend';
import { account, avatarOf, pseudoOf } from './account';

/* ======================================================================
 * Salles en ligne : un hôte crée une salle (code à 4 lettres), les autres la rejoignent.
 * Transport : Supabase Realtime (vrai serveur) ou BroadcastChannel (démo, onglets du même navigateur).
 * Pas de présence côté serveur : chacun signale qu'il est là (battement toutes les 1,5 s).
 * ==================================================================== */

export type Mode = 'coop' | 'brawl';
export interface Player { id: string; name: string; skin: string; slot: number; team: number }
export interface Lobby { mode: Mode; max: number; players: Player[]; level: string | null; started: boolean }
type Msg = { e: string; d: unknown; f: string };
type Handler = (d: never, from: string) => void;

interface Transport { send(m: Msg): void; onMsg(cb: (m: Msg) => void): void; close(): void }

async function openTransport(code: string): Promise<Transport> {
  const sb = await realtimeClient();
  if (sb) {
    const ch = sb.channel(`bzz-${code}`, { config: { broadcast: { self: false, ack: false } } });
    let cb: (m: Msg) => void = () => {};
    ch.on('broadcast', { event: 'm' }, ({ payload }) => cb(payload as Msg));
    await new Promise<void>((ok, ko) => {
      const t = setTimeout(() => ko(new Error('timeout')), 8000);
      ch.subscribe(st => { if (st === 'SUBSCRIBED') { clearTimeout(t); ok(); } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(t); ko(new Error(st)); } });
    });
    return { send: m => { ch.send({ type: 'broadcast', event: 'm', payload: m }); }, onMsg: f => { cb = f; }, close: () => { sb.removeChannel(ch); } };
  }
  const bc = new BroadcastChannel(`bzz-${code}`);
  return { send: m => bc.postMessage(m), onMsg: f => { bc.onmessage = e => f(e.data as Msg); }, close: () => bc.close() };
}

/** Identifiant de ce joueur pour la partie (unique par onglet / appareil). */
const myId = () => {
  let s = sessionStorage.getItem('bzz_net_id');
  if (!s) { s = (account.me?.uid.slice(0, 8) || 'invite') + '-' + Math.random().toString(36).slice(2, 7); sessionStorage.setItem('bzz_net_id', s); }
  return s;
};
const CODE_A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from({ length: 4 }, () => CODE_A[Math.floor(Math.random() * CODE_A.length)]).join('');

export class NetError extends Error {}

export class Room {
  readonly id = myId();
  lobby: Lobby;
  private hs = new Map<string, Handler[]>();
  private seen = new Map<string, number>();
  private lastHost = Date.now();
  private timer = 0;
  closed = false;

  private constructor(readonly code: string, readonly isHost: boolean, private tr: Transport, mode: Mode) {
    this.lobby = { mode, max: mode === 'brawl' ? 4 : 2, players: [], level: null, started: false };
    tr.onMsg(m => this.recv(m));
    this.timer = window.setInterval(() => this.beat(), 1500);
  }

  get me() { return this.lobby.players.find(p => p.id === this.id); }
  get info() { return { id: this.id, name: pseudoOf(), skin: avatarOf() }; }

  /** Crée une salle (on en devient l'hôte). */
  static async create(mode: Mode) {
    const code = newCode();
    const r = new Room(code, true, await openTransport(code), mode);
    r.lobby.players = [{ ...r.info, slot: 0, team: 0 }];
    (window as never as Record<string, unknown>).__room = r;
    return (current = r);
  }

  /** Rejoint une salle par son code. Échoue si elle n'existe pas, est pleine ou a déjà commencé. */
  static async join(code: string) {
    code = code.toUpperCase().trim();
    let tr: Transport;
    try { tr = await openTransport(code); } catch { throw new NetError('Connexion impossible. Vérifie ton réseau.'); }
    const r = new Room(code, false, tr, 'coop');
    await new Promise<void>((ok, ko) => {
      const t = setTimeout(() => { r.leave(true); ko(new NetError('Salle introuvable. Vérifie le code.')); }, 5000);
      const hello = window.setInterval(() => r.send('hello', r.info), 800);
      r.send('hello', r.info);
      r.on('lobby', () => { if (r.me) { clearTimeout(t); clearInterval(hello); ok(); } });
      r.on('nope', (d: { to: string; why: string }) => { if (d.to === r.id) { clearTimeout(t); clearInterval(hello); r.leave(true); ko(new NetError(d.why)); } });
    });
    (window as never as Record<string, unknown>).__room = r;
    return (current = r);
  }

  send(e: string, d: unknown = null) { if (!this.closed) this.tr.send({ e, d, f: this.id }); }
  on<T>(e: string, h: (d: T, from: string) => void) { (this.hs.get(e) || this.hs.set(e, []).get(e)!).push(h as Handler); return () => this.off(e, h as Handler); }
  off(e: string, h: Handler) { const l = this.hs.get(e); if (l) this.hs.set(e, l.filter(x => x !== h)); }
  private emit(e: string, d: unknown, f: string) { for (const h of this.hs.get(e) || []) h(d as never, f); }

  private recv(m: Msg) {
    if (this.closed) return;
    this.seen.set(m.f, Date.now());
    if (!this.isHost && m.f === this.lobby.players[0]?.id) this.lastHost = Date.now();
    if (!this.isHost && m.e === 'bye' && m.f === this.lobby.players[0]?.id) { this.emit('hostGone', null, ''); this.leave(true); return; }
    if (this.isHost) this.hostRecv(m);
    else if (m.e === 'lobby') { this.lobby = m.d as Lobby; this.lastHost = Date.now(); }
    this.emit(m.e, m.d, m.f);
  }

  private hostRecv(m: Msg) {
    const L = this.lobby;
    if (m.e === 'hello') {
      const d = m.d as { id: string; name: string; skin: string };
      const p = L.players.find(x => x.id === d.id);
      if (p) { p.name = d.name; p.skin = d.skin; this.pushLobby(); return; }
      if (L.started) return this.send('nope', { to: d.id, why: 'La partie a déjà commencé.' });
      if (L.players.length >= L.max) return this.send('nope', { to: d.id, why: 'Salle pleine.' });
      const used = new Set(L.players.map(x => x.slot)); let slot = 0; while (used.has(slot)) slot++;
      L.players.push({ ...d, slot, team: L.mode === 'brawl' ? slot % 2 : 0 });
      L.players.sort((a, b) => a.slot - b.slot);
      this.pushLobby();
    } else if (m.e === 'bye') this.drop(m.f);
  }

  private drop(id: string) {
    const L = this.lobby, n = L.players.length;
    L.players = L.players.filter(p => p.id !== id || p.slot === 0);
    if (L.players.length !== n) { this.pushLobby(); this.emit('left', id, id); }
  }

  pushLobby() { if (this.isHost) { this.send('lobby', this.lobby); this.emit('lobby', this.lobby, this.id); } }

  private beat() {
    if (this.closed) return;
    const now = Date.now();
    if (this.isHost) {
      for (const p of this.lobby.players) if (p.slot !== 0 && now - (this.seen.get(p.id) || now) > 7000) this.drop(p.id);
      this.pushLobby();
    } else {
      this.send('hb');
      if (now - this.lastHost > 7000) { this.emit('hostGone', null, ''); this.leave(); }
    }
  }

  /** Lancement par l'hôte : tout le monde démarre la même partie. */
  start(level: string) { if (!this.isHost) return; this.lobby.started = true; this.lobby.level = level; this.pushLobby(); this.send('start', { level, players: this.lobby.players }); this.emit('start', { level, players: this.lobby.players }, this.id); }

  leave(silent = false) {
    if (this.closed) return;
    if (!silent) this.send('bye');
    this.closed = true; clearInterval(this.timer);
    setTimeout(() => this.tr.close(), 200);
    if (current === this) current = null;
  }
}

/** Salle en cours (partagée entre l'écran d'attente et la partie). */
export let current: Room | null = null;
