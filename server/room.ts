// ============================================================
// One co-op room: up to 6 players, a lobby, and the fight the server runs for them.
// Pure logic with no Cloudflare parts, so the tests can run it directly. worker.ts plugs it into
// real WebSockets. The server decides everything; browsers only send choices.
// ============================================================
import { Battle, type Unit } from '../src/shared/battle/engine';
import { rollRewards, petGoldBonus } from '../src/shared/battle/rewards';
import { mulberry } from '../src/shared/rng';
import type { SaveState } from '../src/shared/save';
import {
  COOP_VERSION, MAX_PLAYERS, TURN_SECONDS, buildFight, cleanProfile, coopParty, enemyScale, parseClient, playerView,
  type ClientMsg, type FightDef, type MyResults, type ServerMsg,
} from '../src/shared/coop';

export interface Conn { send(text: string): void; close(code: number, reason: string): void }
export interface Clock { now(): number; set(fn: () => void, ms: number): unknown; clear(id: unknown): void }

interface Player {
  pid: string; token: string; st: SaveState; conn: Conn | null;
  ready: boolean; auto: boolean; leftAt: number;
  /** Rewards from a fight that ended while this player was offline (handed over when they come back). */
  pending?: Extract<ServerMsg, { t: 'results' }>;
  /** Simple flood protection: messages allowed right now, refilled over time. */
  bucket: number; bucketAt: number;
}
interface Fight {
  id: number; b: Battle; def: FightDef;
  /** Whose turn is waiting on a person, if any. */
  wait: { uid: string; pid: string; turn: number; timer: unknown; started: boolean } | null;
}

const ROOM_IDLE_MS = 20 * 60_000;   // close a room nobody has touched for 20 minutes
const AWAY_MS = 3_000;              // a player who dropped out gets AI after 3 seconds on their turn
const CATCH_UP_MAX_MS = 25_000;     // longest we wait for a screen to finish its animations
const SEAT_KEEP_MS = 60_000;        // after a fight, an offline player's seat (and rewards) is kept this long
const LOBBY_KEEP_MS = 45_000;        // someone who drops in the lobby (a page refresh, a flaky phone) keeps their seat, and host, this long

export class RoomCore {
  players: Player[] = [];
  host = '';
  fight: Fight | null = null;
  private fights = 0;
  private seq = 0;
  private idle: unknown = null;
  private rs: number;
  closed = false;

  constructor(readonly code: string, private clock: Clock, seed: number, private onEmpty: () => void = () => {}) {
    this.rs = seed >>> 0;
    this.touch();
  }
  private rng = () => { const [v, n] = mulberry(this.rs); this.rs = n; return v; };

  // ---------------------------------------------------------------- connections
  /** A new socket for this room. Nothing happens until it says hello. */
  open(conn: Conn, create: boolean) {
    if (!create && !this.players.length) { this.sendTo(conn, { t: 'error', code: 'missing', text: 'Room not found. Check the code.' }); conn.close(4004, 'missing'); return null; }
    return { conn, pid: null as string | null, create };
  }

  message(s: { conn: Conn; pid: string | null; create: boolean }, raw: unknown) {
    if (this.closed) return;
    const m = parseClient(raw);
    if (!m) return;
    this.touch();
    if (!s.pid) { if (m.t === 'hello') s.pid = this.hello(s.conn, m, s.create); return; }
    const p = this.players.find(x => x.pid === s.pid);
    if (!p || p.conn !== s.conn) return;
    if (!this.allow(p)) { this.sendTo(s.conn, { t: 'error', code: 'rate', text: 'Too many messages. Slow down.' }); return; }
    this.handle(p, m);
  }

  closeConn(s: { conn: Conn; pid: string | null }) {
    const p = s.pid ? this.players.find(x => x.pid === s.pid) : null;
    if (!p || p.conn !== s.conn) return;
    p.conn = null; p.leftAt = this.clock.now();
    if (this.fight?.wait?.pid === p.pid) this.armTimer(AWAY_MS);
    if (!this.fight) this.keepSeat(p, LOBBY_KEEP_MS);
    this.broadcastRoom();
    this.checkEmpty();
  }

  private hello(conn: Conn, m: Extract<ClientMsg, { t: 'hello' }>, create: boolean): string | null {
    if (m.v !== COOP_VERSION) { this.sendTo(conn, { t: 'error', code: 'version', text: 'Your game is out of date. Refresh the page (Ctrl+F5) and try again.' }); conn.close(4000, 'version'); return null; }
    // coming back after a drop: same secret token, same seat
    const back = this.players.find(x => x.token === m.token);
    if (back) {
      if (back.conn && back.conn !== conn) back.conn.close(4001, 'replaced');
      back.conn = conn;
      const st = cleanProfile(m.profile); if (st && !this.fight) back.st = st;
      this.sendTo(conn, { t: 'welcome', you: back.pid, code: this.code, host: this.host });
      this.broadcastRoom();
      if (this.fight) this.resendFight(back);
      else if (back.pending) { this.sendTo(conn, back.pending); back.pending = undefined; }
      return back.pid;
    }
    if (!create && !this.players.length) { this.sendTo(conn, { t: 'error', code: 'missing', text: 'Room not found. Check the code.' }); conn.close(4004, 'missing'); return null; }
    if (create && this.players.length) { this.sendTo(conn, { t: 'error', code: 'busy', text: 'That room code is taken. Try again.' }); conn.close(4009, 'busy'); return null; }
    if (this.players.length >= MAX_PLAYERS) { this.sendTo(conn, { t: 'error', code: 'full', text: 'This room is full (6 players).' }); conn.close(4003, 'full'); return null; }
    if (this.fight) { this.sendTo(conn, { t: 'error', code: 'busy', text: 'This squad is in a fight. Try again when it ends.' }); conn.close(4009, 'busy'); return null; }
    const st = cleanProfile(m.profile);
    if (!st) { this.sendTo(conn, { t: 'error', code: 'bad', text: 'Your save could not be read.' }); conn.close(4002, 'bad'); return null; }
    const pid = 'p' + this.seq++;
    this.players.push({ pid, token: m.token, st, conn, ready: false, auto: false, leftAt: 0, bucket: 20, bucketAt: this.clock.now() });
    if (!this.host) this.host = pid;
    this.sendTo(conn, { t: 'welcome', you: pid, code: this.code, host: this.host });
    this.broadcastRoom();
    return pid;
  }

  private handle(p: Player, m: ClientMsg) {
    switch (m.t) {
      case 'ping': this.sendTo(p.conn!, { t: 'pong' }); return;
      case 'profile': { if (this.fight) return; const st = cleanProfile(m.profile); if (st) { p.st = st; this.broadcastRoom(); } return; }
      case 'ready': p.ready = m.on; this.broadcastRoom(); return;
      case 'auto': p.auto = m.on; this.broadcastRoom(); if (m.on && this.fight?.wait?.pid === p.pid) this.armTimer(300); return;
      case 'emote': this.broadcast({ t: 'emote', pid: p.pid, id: m.id }); return;
      case 'kick': {
        if (p.pid !== this.host || m.pid === p.pid) return;
        const k = this.players.find(x => x.pid === m.pid); if (!k) return;
        if (k.conn) { this.sendTo(k.conn, { t: 'error', code: 'kicked', text: 'The host removed you from the room.' }); k.conn.close(4005, 'kicked'); }
        k.conn = null;
        if (this.fight) k.auto = true; else this.removePlayer(k.pid);
        this.broadcastRoom(); return;
      }
      case 'leave': {
        if (p.conn) p.conn.close(1000, 'left');
        p.conn = null; p.leftAt = this.clock.now();
        if (this.fight) { p.auto = true; if (this.fight.wait?.pid === p.pid) this.armTimer(200); } else this.removePlayer(p.pid);
        this.broadcastRoom(); this.checkEmpty(); return;
      }
      case 'start': {
        if (p.pid !== this.host || this.fight) return;
        const def = buildFight(m.content, p.st, this.rng);
        if (!def) { this.sendTo(p.conn!, { t: 'notice', text: 'That fight is not available.' }); return; }
        this.startFight(def); return;
      }
      case 'caught': {
        const w = this.fight?.wait;
        if (w && w.pid === p.pid && w.turn === m.turn && !w.started) { w.started = true; this.armTimer(TURN_SECONDS * 1000 + 1500); this.broadcast({ t: 'timer', id: this.fight!.id, turn: w.turn, seconds: TURN_SECONDS }); }
        return;
      }
      case 'act': {
        const f = this.fight, w = f?.wait;
        if (!f || !w || w.pid !== p.pid || w.turn !== m.turn) return;
        const u = f.b.unit(w.uid)!;
        const a = (m.action as { type: string }).type === 'auto' ? f.b.aiAction(u) : f.b.validate(u, m.action);
        if (!a) { this.sendTo(p.conn!, { t: 'reject', turn: w.turn }); return; }
        this.clock.clear(w.timer); f.wait = null;
        f.b.act(a);
        this.flush(); this.advance(); return;
      }
    }
  }

  // ---------------------------------------------------------------- the fight
  private startFight(def: FightDef) {
    const ps = this.players.filter(p => p.conn);
    const n = ps.length;
    const b = new Battle({
      waves: def.waves, host: this.host, bags: Object.fromEntries(ps.map(p => [p.pid, { ...p.st.items }])),
      canTame: def.canTame, canFlee: false, enemyMul: n > 1 ? enemyScale(n) : undefined, petsFollowOwner: true,
    }, coopParty(ps.map(p => ({ pid: p.pid, st: p.st })), this.host), Math.floor(this.rng() * 2 ** 32));
    this.fight = { id: ++this.fights, b, def, wait: null };
    for (const p of ps) p.ready = false;
    const party = JSON.parse(JSON.stringify(b.party())) as Unit[];
    const events = b.start();
    this.broadcast({
      t: 'battle', id: this.fight.id, title: def.title, bg: def.bg, music: def.music, waves: def.waves.length, intro: def.intro, canTame: def.canTame,
      party, looks: Object.fromEntries(ps.map(p => [p.pid, playerView(p.pid, p.st, { ready: p.ready, online: !!p.conn, auto: p.auto }).look])), bags: b.bags, events,
    });
    this.broadcastRoom();
    this.advance();
  }

  private pendingEvents: import('../src/shared/battle/engine').BEvent[] = [];
  private flush() {
    const f = this.fight; if (!f) return;
    this.pendingEvents.push(...f.b.take());
    if (this.pendingEvents.length) { this.broadcast({ t: 'events', id: f.id, events: this.pendingEvents }); this.pendingEvents = []; }
  }

  /** Play every computer turn until a person has to choose, or the fight ends. */
  private advance() {
    const f = this.fight; if (!f) return;
    for (let guard = 0; guard < 5000 && !f.b.result; guard++) {
      const u = f.b.beginTurn();
      if (!u) continue;
      const p = u.kind === 'player' ? this.players.find(x => x.pid === u.owner) : undefined;
      if (p && p.conn && !p.auto) {
        this.flush();
        f.wait = { uid: u.uid, pid: p.pid, turn: f.b.turn, timer: null, started: false };
        this.broadcast({ t: 'prompt', id: f.id, uid: u.uid, pid: p.pid, turn: f.b.turn, seconds: TURN_SECONDS });
        this.armTimer(CATCH_UP_MAX_MS + TURN_SECONDS * 1000);
        return;
      }
      f.b.act(f.b.aiAction(u)); // enemies, pets, allies, and players who dropped out or chose Auto
    }
    this.flush();
    if (f.b.result) this.endFight();
  }

  /** When the waiting player runs out of time (or has gone), the computer plays their turn. */
  private armTimer(ms: number) {
    const w = this.fight?.wait; if (!w) return;
    this.clock.clear(w.timer);
    w.timer = this.clock.set(() => {
      const f = this.fight; if (!f || f.wait !== w) return;
      f.wait = null;
      f.b.act(f.b.aiAction(f.b.unit(w.uid)!));
      this.flush(); this.advance();
    }, ms);
  }

  private endFight() {
    const f = this.fight!; const b = f.b;
    for (const p of this.players) {
      if (!b.ownerUnit(p.pid)) continue; // joined after the fight started
      const me: MyResults = { result: b.result!, rewards: null, used: b.used[p.pid] || {}, jutsu: b.jutsuCast[p.pid] || 0, tamed: b.tamed.filter(t => t.owner === p.pid), flags: [] };
      if (b.result === 'win') {
        me.rewards = rollRewards(b, { level: p.st.level, petGold: petGoldBonus(p.st) }, { ...f.def.reward, bonus: 1.1 }, p.pid === this.host);
        me.flags = f.def.winFlags;
      }
      const msg = { t: 'results' as const, id: f.id, me };
      if (p.conn) this.sendTo(p.conn, msg); else p.pending = msg;
    }
    this.fight = null;
    // anyone who dropped out during the fight keeps their seat (and rewards) for a minute, then is gone
    for (const p of this.players) if (!p.conn) this.keepSeat(p, SEAT_KEEP_MS);
    for (const p of this.players) p.auto = false;
    this.broadcastRoom();
    this.checkEmpty();
  }

  /** A player who reconnects mid-fight gets the fight from where it is now. */
  private resendFight(p: Player) {
    const f = this.fight!; const b = f.b;
    const party = JSON.parse(JSON.stringify(b.party())) as Unit[];
    const foes = b.units.filter(u => u.side === 'E' && !u.dead).map(u => ({ t: 'spawn' as const, u: JSON.parse(JSON.stringify(u)) as Unit, entrance: false }));
    this.sendTo(p.conn!, {
      t: 'battle', id: f.id, title: f.def.title, bg: f.def.bg, music: f.def.music, waves: f.def.waves.length, intro: null, canTame: f.def.canTame,
      party, looks: Object.fromEntries(this.players.map(x => [x.pid, playerView(x.pid, x.st, { ready: x.ready, online: !!x.conn, auto: x.auto }).look])), bags: b.bags,
      events: [...foes, { t: 'sync', active: b.active, units: b.units.map(u => b.state(u)) }],
    });
    if (f.wait) {
      this.sendTo(p.conn!, { t: 'prompt', id: f.id, uid: f.wait.uid, pid: f.wait.pid, turn: f.wait.turn, seconds: TURN_SECONDS });
      if (f.wait.pid === p.pid) { f.wait.started = false; this.armTimer(CATCH_UP_MAX_MS + TURN_SECONDS * 1000); }
    }
  }

  // ---------------------------------------------------------------- room upkeep
  private removePlayer(pid: string) {
    this.players = this.players.filter(p => p.pid !== pid);
    if (this.host === pid) this.host = this.players.find(p => p.conn)?.pid || this.players[0]?.pid || '';
  }
  /** Hold a dropped player's seat for `ms`; if they are not back by then (and no fight is on), they leave. */
  private keepSeat(p: Player, ms: number) {
    this.clock.set(() => {
      if (p.conn || !this.players.includes(p) || this.fight) return;
      this.removePlayer(p.pid); this.broadcastRoom(); this.checkEmpty();
    }, ms);
  }
  /** Close the room when nobody is left. Seats being held in the lobby keep it open until they run out. */
  private checkEmpty() {
    if (this.players.some(p => p.conn)) return;
    if (this.fight || !this.players.length) this.shutdown();
  }
  shutdown() {
    if (this.closed) return;
    this.closed = true;
    if (this.fight?.wait) this.clock.clear(this.fight.wait.timer);
    this.clock.clear(this.idle);
    for (const p of this.players) p.conn?.close(1001, 'closed');
    this.players = []; this.fight = null;
    this.onEmpty();
  }
  private touch() {
    this.clock.clear(this.idle);
    this.idle = this.clock.set(() => this.shutdown(), ROOM_IDLE_MS);
  }
  /** 20 messages at once, then 5 a second. More than that is ignored. */
  private allow(p: Player) {
    const now = this.clock.now();
    p.bucket = Math.min(20, p.bucket + (now - p.bucketAt) / 200); p.bucketAt = now;
    if (p.bucket < 1) return false;
    p.bucket -= 1; return true;
  }

  roomMsg(): ServerMsg {
    return { t: 'room', code: this.code, host: this.host, phase: this.fight ? 'battle' : 'lobby',
      players: this.players.map(p => playerView(p.pid, p.st, { ready: p.ready, online: !!p.conn, auto: p.auto })) };
  }
  private broadcastRoom() { this.broadcast(this.roomMsg()); }
  private broadcast(m: ServerMsg) { const s = JSON.stringify(m); for (const p of this.players) if (p.conn) p.conn.send(s); }
  private sendTo(c: Conn, m: ServerMsg) { c.send(JSON.stringify(m)); }
}
