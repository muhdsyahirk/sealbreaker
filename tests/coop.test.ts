import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { RoomCore, type Conn, type Clock } from '../server/room';
import { COOP_VERSION, buildFight, cleanProfile, enemyScale, parseClient, profileOf, type ServerMsg } from '../src/shared/coop';
import { levelCap } from '../src/shared/progress';
import { migrate, type SaveState } from '../src/shared/save';
import { seeded } from '../src/shared/rng';

const dir = new URL('./fixtures/old-saves/', import.meta.url);
const saves: SaveState[] = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => migrate(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** A clock the test moves by hand. */
function fakeClock() {
  let t = 0, id = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const clock: Clock = { now: () => t, set: (fn, ms) => { timers.set(++id, { at: t + ms, fn }); return id; }, clear: x => { timers.delete(x as number); } };
  const advance = (ms: number) => {
    const end = t + ms;
    for (;;) {
      const next = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]); t = next[1].at; next[1].fn();
    }
    t = end;
  };
  return { clock, advance, timers };
}
/** A pretend browser connected to the room. */
function client(room: RoomCore, st: SaveState, create = false, token = 'tok_' + Math.random().toString(36).slice(2).padEnd(16, 'x')) {
  const inbox: ServerMsg[] = [];
  let closed: number | null = null;
  const conn: Conn = { send: t => inbox.push(JSON.parse(t)), close: c => { closed = c; } };
  const s = room.open(conn, create);
  const send = (m: object) => s && room.message(s, JSON.stringify(m));
  send({ t: 'hello', v: COOP_VERSION, token, profile: profileOf(st) });
  return { inbox, send, s, token, get closed() { return closed; }, drop: () => s && room.closeConn(s), last: <T extends ServerMsg['t']>(t: T) => inbox.filter(m => m.t === t).pop() as Extract<ServerMsg, { t: T }> | undefined };
}

describe('co-op rooms', () => {
  it('six players fight a mission together, take turns, and each get their own rewards', () => {
    const { clock, advance } = fakeClock();
    const room = new RoomCore('ABCDE', clock, 42);
    const base = saves.find(s => s.level >= 28)!;
    const cs = Array.from({ length: 6 }, (_, i) => { const st = clone(base); st.name = 'P' + i; return client(room, st, i === 0); });
    expect(cs.every(c => c.last('welcome'))).toBe(true);
    expect(room.players).toHaveLength(6);
    // a seventh is turned away
    const extra = client(room, clone(base));
    expect(extra.last('error')?.code).toBe('full');
    // only the host can start
    cs[3]!.send({ t: 'start', content: { kind: 'patrol', region: 'bamboo' } });
    expect(room.fight).toBeNull();
    cs[0]!.send({ t: 'start', content: { kind: 'mission', region: 'marsh', mission: 0 } });
    expect(room.fight).not.toBeNull();
    const battle = cs[4]!.last('battle')!;
    expect(battle.party.filter(u => u.kind === 'player')).toHaveLength(6);
    expect(battle.party.filter(u => u.kind === 'ally')).toHaveLength(0);
    // play: whoever is prompted picks a move; sometimes someone sends a move out of turn or a fake one
    let turns = 0, rejects = 0;
    for (let guard = 0; guard < 2000 && room.fight; guard++) {
      const p = cs[0]!.last('prompt')!;
      const who = cs.find(c => c.last('welcome')!.you === p.pid)!;
      const other = cs.find(c => c !== who)!;
      other.send({ t: 'act', turn: p.turn, action: { type: 'focus' } }); // not their turn: ignored
      who.send({ t: 'caught', turn: p.turn });
      if (guard % 7 === 0) { who.send({ t: 'act', turn: p.turn, action: { type: 'skill', skill: 'mega_nuke', target: null } }); if (who.last('reject')) rejects++; }
      who.send({ t: 'act', turn: p.turn, action: { type: 'auto' } });
      turns++;
      advance(500);
    }
    expect(room.fight).toBeNull();
    expect(turns).toBeGreaterThan(6);
    expect(rejects).toBeGreaterThan(0);
    for (const c of cs) {
      const r = c.last('results')!;
      expect(r, 'every player gets results').toBeTruthy();
      if (r.me.result === 'win') expect(r.me.rewards!.xp).toBeGreaterThan(0);
    }
  });

  it('a player who drops out is played by the computer, and can come back', () => {
    const { clock, advance } = fakeClock();
    const room = new RoomCore('QWERT', clock, 7);
    const a = client(room, clone(saves[0]!), true), b = client(room, clone(saves[1]!));
    a.send({ t: 'start', content: { kind: 'boss', region: 'bamboo' } });
    expect(room.fight).not.toBeNull();
    b.drop();
    // the fight carries on by itself whenever it's b's turn; a just waits out the timer every time
    for (let i = 0; i < 400 && room.fight; i++) advance(60_000);
    expect(room.fight).toBeNull();
    expect(a.last('results')).toBeTruthy();
  });

  it('rejoining mid-fight with the same secret puts you back in your seat', () => {
    const { clock } = fakeClock();
    const room = new RoomCore('ZXCVB', clock, 9);
    const a = client(room, clone(saves[0]!), true), b = client(room, clone(saves[1]!));
    a.send({ t: 'start', content: { kind: 'patrol', region: 'bamboo' } });
    const pid = b.last('welcome')!.you;
    b.drop();
    const b2 = client(room, clone(saves[1]!), false, b.token);
    expect(b2.last('welcome')!.you).toBe(pid);
    expect(b2.last('battle')).toBeTruthy();
    expect(room.players).toHaveLength(2);
  });

  it('a player who was away when the fight ended still gets their rewards when they come back', () => {
    const { clock, advance } = fakeClock();
    const room = new RoomCore('ASDFG', clock, 7);
    const a = client(room, clone(saves[0]!), true), b = client(room, clone(saves[1]!)), c = client(room, clone(saves[2]!));
    a.send({ t: 'start', content: { kind: 'patrol', region: 'bamboo' } });
    b.drop(); c.drop();
    for (let i = 0; i < 400 && room.fight; i++) advance(60_000);
    expect(room.fight).toBeNull();
    expect(room.players).toHaveLength(3); // their seats are kept for a minute
    const b2 = client(room, clone(saves[1]!), false, b.token);
    expect(b2.last('results')?.me.result).toBe(a.last('results')!.me.result);
    advance(61_000); // c never came back
    expect(room.players.map(p => p.token)).toEqual([a.token, b.token]);
  });

  it('a page refresh in the lobby keeps your seat and host; someone who never comes back leaves after 45 s', () => {
    const { clock, advance } = fakeClock();
    const room = new RoomCore('LKJHG', clock, 5);
    const a = client(room, clone(saves[0]!), true), b = client(room, clone(saves[1]!)), c = client(room, clone(saves[2]!));
    const hostPid = a.last('welcome')!.you;
    a.drop(); c.drop();
    expect(room.players).toHaveLength(3);
    expect(room.host).toBe(hostPid);
    advance(3_000);
    const a2 = client(room, clone(saves[0]!), false, a.token);
    expect(a2.last('welcome')).toMatchObject({ you: hostPid, host: hostPid });
    advance(42_000); // c never came back
    expect(room.players.map(p => p.token)).toEqual([a.token, b.token]);
    expect(b.last('room')!.players).toHaveLength(2);
    // the host can still start fights
    a2.send({ t: 'start', content: { kind: 'patrol', region: 'bamboo' } });
    expect(room.fight).not.toBeNull();
  });

  it('a room where everyone dropped in the lobby closes once their seats run out', () => {
    const { clock, advance } = fakeClock();
    let closed = false;
    const room = new RoomCore('MNBVC', clock, 5, () => { closed = true; });
    const a = client(room, clone(saves[0]!), true);
    a.drop();
    expect(closed).toBe(false);
    advance(46_000);
    expect(closed).toBe(true);
  });

  it('refuses old game versions, unknown rooms and impossible ninjas', () => {
    const { clock } = fakeClock();
    const room = new RoomCore('ASDFG', clock, 1);
    const inbox: ServerMsg[] = [];
    const s = room.open({ send: t => inbox.push(JSON.parse(t)), close: () => {} }, false);
    expect(s).toBeNull();
    expect(inbox[0]).toMatchObject({ t: 'error', code: 'missing' });
    const host = client(room, clone(saves[0]!), true);
    expect(host.last('welcome')).toBeTruthy();
    const old: ServerMsg[] = [];
    const s2 = room.open({ send: t => old.push(JSON.parse(t)), close: () => {} }, false)!;
    room.message(s2, JSON.stringify({ t: 'hello', v: 0, token: 'x'.repeat(20), profile: {} }));
    expect(old[0]).toMatchObject({ t: 'error', code: 'version' });
    // a hacked save: level 999, jutsu of an element they don't have, a pet above their level
    const st = clone(saves[0]!);
    const hacked = { ...profileOf(st), level: 999, loadout: ['earth7', ...st.loadout], pets: [{ uid: 'x', id: 'gale_fox', level: 500, xp: 0 }], petActive: 'x' };
    const clean = cleanProfile(hacked)!;
    expect(clean.level).toBe(levelCap(clean)); // no higher than their rank allows
    expect(clean.level).toBeLessThanOrEqual(60);
    expect(clean.loadout.every(j => clean.elements.includes(j.replace(/\d+$/, '') as never))).toBe(true);
    expect(clean.pets.every(p => p.level <= clean.level)).toBe(true);
  });

  it('ignores junk and floods', () => {
    expect(parseClient('not json')).toBeNull();
    expect(parseClient(JSON.stringify({ t: 'emote', id: 99 }))).toBeNull();
    expect(parseClient('x'.repeat(30_000))).toBeNull();
    expect(parseClient(JSON.stringify({ t: 'act', turn: -1, action: {} }))).toBeNull();
    const { clock } = fakeClock();
    const room = new RoomCore('POIUY', clock, 3);
    const a = client(room, clone(saves[0]!), true);
    for (let i = 0; i < 60; i++) a.send({ t: 'emote', id: 0 });
    expect(a.inbox.filter(m => m.t === 'emote').length).toBeLessThanOrEqual(21);
    expect(a.last('error')?.code).toBe('rate');
  });

  it('only the host\'s unlocked content can be started, and enemies scale with the squad', () => {
    const fresh = clone(saves.find(s => s.level < 20)!);
    fresh.story.flags = {};
    expect(buildFight({ kind: 'patrol', region: 'ridge' }, fresh, seeded(1))).toBeNull();
    expect(buildFight({ kind: 'raid', region: 'bamboo' }, fresh, seeded(1))).toBeNull();
    expect(buildFight({ kind: 'mission', region: 'bamboo', mission: 999 }, fresh, seeded(1))).toBeNull();
    expect(buildFight({ kind: 'mission', region: 'bamboo', mission: 0 }, fresh, seeded(1))).not.toBeNull();
    expect(enemyScale(2).hp).toBeCloseTo(1.31, 1);
    expect(enemyScale(6).hp).toBeGreaterThan(enemyScale(4).hp);
  });
});
