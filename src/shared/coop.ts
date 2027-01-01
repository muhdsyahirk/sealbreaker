// ============================================================
// Co-op rules shared by the server and the browser: the messages they send each other,
// the checks on each player's ninja, who stands where, and how a co-op fight is set up.
// The server runs the fight; browsers only send choices and draw what the server says happened.
// ============================================================
import { D, type DropDef } from './data';
import { migrate, type SaveState, type PlayerLook } from './save';
import { activePet, getFlag, regionUnlocked, playerLook, elementSlots, levelCap } from './progress';
import { clamp, randi, weighted, type Rng } from './rng';
import type { Action, BEvent, Result, TameRecord, Unit, UnitInit } from './battle/engine';
import { allyUnit, petUnit, playerUnit } from './battle/setup';
import type { RewardOptions, Rewards } from './battle/rewards';

/** Bump when the messages change, so an old browser is told to refresh instead of misbehaving. */
export const COOP_VERSION = 2; // 2: Chapter 2 (new jutsu, talents, regions)
export const MAX_PLAYERS = 6;
export const TURN_SECONDS = 30;
/** Room codes: 5 characters without look-alikes (no 0/O, 1/I/L). */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const isRoomCode = (s: unknown): s is string => typeof s === 'string' && /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$/.test(s);
export const EMOTES = ['Nice!', 'Heal me!', 'Go for the boss!', 'GG'];
/** Biggest message the server accepts, in characters. A full ninja profile is about 3 KB. */
export const MAX_MESSAGE = 24_000;

// ---------------------------------------------------------------- what can be played together
export type ContentReq =
  | { kind: 'mission'; region: string; mission: number }
  | { kind: 'patrol'; region: string }
  | { kind: 'boss'; region: string }
  | { kind: 'raid'; region: string };

export const BOSS_DROPS: Record<string, DropDef[]> = {
  bandit_chief: [{ type: 'weapon', id: 'redband_blade', chance: 0.35 }, { type: 'weapon', id: 'viper_fang', chance: 0.35 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.3 }],
  bog_king: [{ type: 'weapon', id: 'marsh_harpoon', chance: 0.4 }, { type: 'cos', id: 'a_crown', chance: 0.25 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.4 }],
  thunderhide: [{ type: 'weapon', id: 'thunder_claws', chance: 0.4 }, { type: 'weapon', id: 'geode_hammer', chance: 0.3 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.4 }],
  iron_monk: [{ type: 'weapon', id: 'cinder_blade', chance: 0.35 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.5 }],
  rimefang: [{ type: 'weapon', id: 'rimefang_claws', chance: 0.4 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.5 }],
  forgotten_warden: [{ type: 'weapon', id: 'sentinel_maul', chance: 0.4 }, { type: 'weapon', id: 'warden_spear', chance: 0.25 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.5 }],
};

export interface FightDef {
  content: ContentReq;
  title: string; bg: string; music: string;
  waves: { id: string; lv: number }[][];
  canTame: boolean;
  reward: RewardOptions;
  /** Flags every player gets for winning (a beaten region boss unlocks its raid). */
  winFlags: string[];
  intro: string | null;
}

/** Check a request from the host and turn it into a fight, from the host's world. Null = not allowed. */
export function buildFight(raw: unknown, host: SaveState, rng: Rng): FightDef | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>;
  const region = typeof q.region === 'string' && Object.prototype.hasOwnProperty.call(D.REGIONS, q.region) ? q.region : null;
  if (!region || !regionUnlocked(host, region)) return null;
  const r = D.REGIONS[region]!;
  const L = () => clamp(host.level + randi(rng, -1, 1), r.lv[0], r.lv[1]);
  if (q.kind === 'mission') {
    const list = D.MISSIONS[region]!, i = q.mission;
    if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= list.length) return null;
    const t = list[i]!, lv = L();
    return {
      content: { kind: 'mission', region, mission: i }, title: t.name, bg: r.bg, music: 'battle', canTame: true, intro: null,
      waves: t.waves.map(w => w.map(id => ({ id, lv: Math.max(1, lv + randi(rng, -1, 0)) }))),
      reward: { xpMul: 1 + 0.1 * t.stars, goldMul: 1 + 0.15 * t.stars, bonusXp: Math.round((10 + lv * 5) * t.stars * 0.6) }, winFlags: [],
    };
  }
  if (q.kind === 'patrol') {
    const n = weighted(rng, [[2, 3], [3, 4], [4, 2]] as [number, number][]); // a bigger squad meets more creatures
    const list: { id: string; lv: number }[] = [];
    for (let k = 0; k < n; k++) list.push({ id: rng() < 0.65 ? weighted(rng, r.wild) : weighted(rng, r.pool), lv: L() });
    return { content: { kind: 'patrol', region }, title: 'Patrol: ' + r.name, bg: r.bg, music: 'battle', canTame: true, intro: null, waves: [list], reward: {}, winFlags: [] };
  }
  if (q.kind === 'boss') {
    const boss = D.ENEMIES[r.boss]!;
    return { content: { kind: 'boss', region }, title: boss.name, bg: r.bg, music: 'boss', canTame: false, intro: null,
      waves: [[{ id: r.boss, lv: r.bossLv }]], reward: { xpMul: 1.2, drops: BOSS_DROPS[r.boss] || [] }, winFlags: ['boss_' + region] };
  }
  if (q.kind === 'raid') {
    const raid = D.RAIDS[region];
    if (!raid || !getFlag(host, 'boss_' + region)) return null;
    return { content: { kind: 'raid', region }, title: D.ENEMIES[raid.boss]!.name, bg: r.bg, music: 'boss', canTame: false,
      intro: `Co-op raid: <b class="el-fire">${D.ENEMIES[raid.boss]!.name}</b>!`,
      waves: [[{ id: raid.boss, lv: raid.lv }]], reward: { xpMul: 1.5, goldMul: 1.5, drops: raid.drops }, winFlags: ['raid_' + region] };
  }
  return null;
}

// ---------------------------------------------------------------- players
/**
 * Clean a player's ninja as sent by their browser. Saves live on each player's own device, so the
 * server can't know their real progress, but it refuses anything the game itself could never produce:
 * jutsu above their level or outside their elements, weapons too strong for them, pets above them.
 */
export function cleanProfile(raw: unknown): SaveState | null {
  if (!raw || typeof raw !== 'object') return null;
  let st: SaveState;
  try { st = migrate(raw, { uid: (() => { let n = 0; return () => 'c' + n++; })(), now: () => 0 }); } catch { return null; }
  st.level = clamp(Math.floor(st.level), 1, levelCap(st));
  st.name = (st.name || 'Ninja').replace(/[^\p{L}\p{N} '_-]/gu, '').slice(0, 16) || 'Ninja';
  const talentJutsu = new Set(st.talents.flatMap(t => D.TALENTS[t]?.jutsu || []));
  const okJutsu = (id: string) => { const j = D.JUTSU[id]; return !!j && j.lvl <= st.level && (st.elements.includes(j.el as never) || talentJutsu.has(id)); };
  st.loadout = st.loadout.filter(okJutsu).slice(0, 8);
  st.elements = st.elements.slice(0, elementSlots(st));
  const w = D.WEAPONS[st.weapon];
  if (!w || w.lvl > st.level) st.weapon = 'training_kunai';
  for (const p of st.pets) p.level = clamp(p.level, 1, st.level);
  for (const k of Object.keys(st.items)) st.items[k] = clamp(st.items[k] || 0, 0, 99);
  return st;
}

/** What everyone in the room may see about a player. */
export interface PlayerView {
  pid: string; name: string; level: number; elements: string[]; look: PlayerLook;
  pet: { id: string; name: string; level: number } | null;
  ready: boolean; online: boolean; auto: boolean;
}
export function playerView(pid: string, st: SaveState, s: { ready: boolean; online: boolean; auto: boolean }): PlayerView {
  const p = activePet(st);
  return { pid, name: st.name, level: st.level, elements: st.elements.slice(), look: playerLook(st) as PlayerLook,
    pet: p ? { id: p.id, name: p.nick || D.PETS[p.id]!.name, level: p.level } : null, ...s };
}

/**
 * The co-op squad: every player's ninja and their pet. With fewer than three players, the host's
 * allies fill in so a small group still has a full front line.
 * Slots: ninjas c0..c5 (front row c0-c2, back row c3-c5), pets cp0..cp5 next to their owner, allies fill c-slots.
 */
export function coopParty(players: { pid: string; st: SaveState }[], hostPid: string): UnitInit[] {
  const party: UnitInit[] = [];
  players.forEach((p, i) => {
    party.push(playerUnit(p.st, p.pid, 'c' + i, 'player'));
    const pet = activePet(p.st);
    if (pet) party.push(petUnit(pet, p.pid, 'cp' + i, p.st.talentEq.includes('bond')));
  });
  const host = players.find(p => p.pid === hostPid) || players[0]!;
  const fill = host.st.team.slice(0, Math.max(0, 3 - players.length));
  fill.forEach((id, k) => party.push(allyUnit(id, host.st.level, host.pid, 'c' + (players.length + k))));
  return party;
}

/** Enemies toughen up with the squad's size. 2 players: like the old co-op (HP x1.3); 6 players: HP x3. */
export function enemyScale(players: number) {
  const ninjas = Math.max(3, players), power = ninjas + 0.6 * players;
  return { hp: Math.round(1.12 * power / 3.6 * 100) / 100, pow: Math.round((1 + 0.05 * (players - 1)) * 100) / 100 };
}

// ---------------------------------------------------------------- messages
/** Browser → server. */
export type ClientMsg =
  | { t: 'hello'; v: number; token: string; profile: unknown }
  | { t: 'profile'; profile: unknown }
  | { t: 'ready'; on: boolean }
  | { t: 'start'; content: ContentReq }
  | { t: 'act'; turn: number; action: Action | { type: 'auto' } }
  | { t: 'caught'; turn: number }
  | { t: 'auto'; on: boolean }
  | { t: 'emote'; id: number }
  | { t: 'kick'; pid: string }
  | { t: 'leave' }
  | { t: 'ping' };

export interface MyResults {
  result: Result; rewards: Rewards | null; used: Record<string, number>; jutsu: number;
  tamed: TameRecord[]; flags: string[];
}
/** Server → browser. */
export type ServerMsg =
  | { t: 'welcome'; you: string; code: string; host: string }
  | { t: 'room'; code: string; host: string; players: PlayerView[]; phase: 'lobby' | 'battle' }
  | { t: 'battle'; id: number; title: string; bg: string; music: string; waves: number; intro: string | null; canTame: boolean;
      party: Unit[]; looks: Record<string, PlayerLook>; bags: Record<string, Record<string, number>>; events: BEvent[] }
  | { t: 'events'; id: number; events: BEvent[] }
  | { t: 'prompt'; id: number; uid: string; pid: string; turn: number; seconds: number }
  | { t: 'timer'; id: number; turn: number; seconds: number }
  | { t: 'reject'; turn: number }
  | { t: 'results'; id: number; me: MyResults }
  | { t: 'emote'; pid: string; id: number }
  | { t: 'notice'; text: string }
  | { t: 'error'; code: 'version' | 'full' | 'missing' | 'kicked' | 'bad' | 'busy' | 'rate'; text: string }
  | { t: 'pong' };

/** Parse one incoming message from a browser. Anything odd becomes null and is ignored. */
export function parseClient(raw: unknown): ClientMsg | null {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return null;
  let m: unknown;
  try { m = JSON.parse(raw); } catch { return null; }
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const o = m as Record<string, unknown>;
  const int = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < 1e9;
  switch (o.t) {
    case 'hello': return typeof o.v === 'number' && typeof o.token === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(o.token) ? { t: 'hello', v: o.v, token: o.token, profile: o.profile } : null;
    case 'profile': return { t: 'profile', profile: o.profile };
    case 'ready': return { t: 'ready', on: !!o.on };
    case 'auto': return { t: 'auto', on: !!o.on };
    case 'start': return o.content && typeof o.content === 'object' ? { t: 'start', content: o.content as ContentReq } : null;
    case 'act': return int(o.turn) && o.action && typeof o.action === 'object' ? { t: 'act', turn: o.turn as number, action: o.action as Action } : null;
    case 'caught': return int(o.turn) ? { t: 'caught', turn: o.turn as number } : null;
    case 'emote': return int(o.id) && (o.id as number) < EMOTES.length ? { t: 'emote', id: o.id as number } : null;
    case 'kick': return typeof o.pid === 'string' && o.pid.length < 12 ? { t: 'kick', pid: o.pid } : null;
    case 'leave': return { t: 'leave' };
    case 'ping': return { t: 'ping' };
  }
  return null;
}

/** The part of a save a player sends to the room: enough to build their fighter, nothing private. */
export function profileOf(st: SaveState) {
  const pet = activePet(st);
  return {
    v: 1, name: st.name, look: st.look, level: st.level, xp: 0, gold: 0, elements: st.elements, learned: st.loadout, loadout: st.loadout,
    talents: st.talents, talentEq: st.talentEq, weapon: st.weapon, weapons: [st.weapon], cos: st.cos, owned: [st.cos.outfit, st.cos.back, st.cos.acc],
    items: st.items, pets: pet ? [pet] : [], petActive: pet ? pet.uid : null, allies: st.allies, team: st.team,
    story: { done: [], flags: Object.fromEntries(Object.entries(st.story.flags).filter(([k]) => /^(region_|boss_|raid_)/.test(k))) },
  };
}
