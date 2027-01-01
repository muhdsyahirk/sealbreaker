// ============================================================
// The battle engine: every rule of a fight, and nothing about how it looks.
// No drawing, no timers, no DOM. It takes actions and returns events ("Aoi used Tidal Wave on
// Toad A: 142 damage, critical"), and the screen plays those events as animations.
// The same engine runs in the browser for solo fights and on the co-op server for team fights,
// so with the same seed and the same actions, every screen sees exactly the same battle.
// Ported from the original battle.js. Chapter 2 added talent passives, secret arts, revive,
// turn rush, black flame, Exposed and Fortify (everything else is the original rules).
// ============================================================
import { D, type SkillEffects, type Target } from '../data';
import { enemyStats, type Stats } from '../progress';
import { mulberry, clamp } from '../rng';

export type Side = 'P' | 'E';
export type Kind = 'player' | 'ally' | 'pet' | 'enemy';
export type Result = 'win' | 'lose' | 'flee';
export interface Status { t: string; turns: number; v?: number; fresh: boolean }
export interface Skill extends SkillEffects { id: string; name: string; el: string; cp: number; cd: number; tgt: Target; lvl?: number; isStrike?: boolean }

export interface Unit {
  uid: string; side: Side; kind: Kind; id: string; name: string;
  /** Who controls it: a player id like "p0" for their ninja, allies and pet; "E" for enemies. */
  owner: string;
  el: string; level: number; slot: string; scale: number;
  maxHP: number; hp: number; maxCP: number; cp: number;
  pow: number; def: number; agi: number; crit: number; evade: number; wdmg: number; cpRegen: number;
  boost: Partial<Record<string, number>>; wfx: Partial<Record<string, number>> | null;
  skills: Skill[]; dead: boolean; st: Status[]; cds: Record<string, number>; ct: number;
  enemy?: string; boss?: boolean; tame?: string | null; minHP?: number; baseName?: string; letter?: string;
  guest?: boolean; petUid?: string;
  /** How many turns this enemy has had (for bosses that rage). */
  acts?: number;
  /** A player's equipped secret talents (their passives work in battle). */
  tal?: string[];
  /** Iron Body already saved this fighter once this battle. */
  endured?: boolean;
}
/** What a fighter needs to join a battle. */
export interface UnitInit {
  kind: 'player' | 'ally' | 'pet'; id: string; name: string; owner: string; el: string; level: number;
  stats: Stats; skills: Skill[]; slot: string; hp?: number; cp?: number; guest?: boolean; petUid?: string; tal?: string[];
}

export type Action =
  | { type: 'skill'; skill: string; target?: string | null }
  | { type: 'focus' }
  | { type: 'flee' }
  | { type: 'skip' }
  | { type: 'item'; id: string; target?: string | null }
  | { type: 'tame'; charm: string; target: string };

export interface SkillView { id: string; name: string; el: string; fx?: string; tgt: Target; mult: number; melee: boolean; isStrike: boolean; lvl: number; cd: number; buff: string | null }
export interface UnitState { uid: string; hp: number; cp: number; dead: boolean; st: Status[]; ct: number; cds: Record<string, number> }

/** Everything that happens in a fight, in order. The screen animates these one by one. */
export type BEvent =
  | { t: 'spawn'; u: Unit; entrance: boolean }
  | { t: 'rename'; u: string; name: string }
  | { t: 'turn'; u: string; n: number }
  | { t: 'cp'; u: string; amt: number; cp: number; why: 'turn' | 'focus' | 'strike' | 'skill' | 'item' | 'wave' }
  | { t: 'dot'; u: string; k: string; dmg: number; hp: number }
  | { t: 'heal'; u: string; amt: number; hp: number; why: 'regen' | 'skill' | 'item' | 'drain' }
  | { t: 'stunned'; u: string }
  | { t: 'focus'; u: string }
  | { t: 'flee'; ok: boolean }
  | { t: 'skip'; u: string }
  /** Iron Body: a knockout blow leaves this fighter standing at 1 HP. */
  | { t: 'endure'; u: string }
  /** Spirit Bond: a pet jumps in front of its owner and takes the hit. */
  | { t: 'guard'; u: string; for: string }
  | { t: 'revive'; u: string; hp: number }
  /** Wind: this fighter's next turn comes right away. */
  | { t: 'rush'; u: string }
  | { t: 'use'; u: string; skill: SkillView; targets: string[] }
  | { t: 'swing'; u: string; tg: string; i: number }
  | { t: 'back'; u: string }
  | { t: 'miss'; u: string; by: string; clone: boolean }
  | { t: 'hit'; u: string; by: string; dmg: number; hp: number; crit: boolean; em: number; absorbed: number; big: boolean }
  | { t: 'status'; u: string; k: string; turns: number }
  | { t: 'shield'; u: string; amt: number }
  | { t: 'cleanse'; u: string }
  | { t: 'ko'; u: string }
  | { t: 'item'; u: string; id: string; targets: string[] }
  | { t: 'tame'; u: string; tg: string; charm: string; chance: number; ok: boolean; shakes: number; pet: string }
  | { t: 'tamehint' }
  | { t: 'speech'; u: string; text: string }
  | { t: 'wave'; w: number; of: number }
  | { t: 'yield'; u: string }
  | { t: 'end'; result: Result }
  | { t: 'sync'; active: string | null; units: UnitState[] };

export interface BattleOptions {
  waves: { id: string; lv: number }[][];
  /** The player whose story this is: tutorials and the tame hint follow their bag. */
  host: string;
  /** Each player's items for this fight. Used items are counted in `used`. */
  bags: Record<string, Record<string, number>>;
  canTame?: boolean; canFlee?: boolean; tameTutorial?: boolean;
  /** Co-op: enemies get tougher with more players. */
  enemyMul?: { hp: number; pow: number };
  /** Co-op: a pet acts right after its owner instead of on its own speed. */
  petsFollowOwner?: boolean;
}

export interface FoeRecord { id: string; level: number; boss: boolean }
export interface TameRecord { id: string; owner: string; level: number }

// enemy positions: six normal spots, or a big boss in the middle with up to four helpers around it
export const ESLOTS = ['e0', 'e1', 'e2', 'e3', 'e4', 'e5'];
export const BOSS_SLOT = 'boss';
export const BOSS_ADDS = ['ba0', 'ba1', 'ba2', 'ba3'];

// ---------------- statuses ----------------
export const has = (u: Unit, t: string) => u.st.some(s => s.t === t);
export const sval = (u: Unit, t: string) => { const s = u.st.find(x => x.t === t); return s ? (s.v || 0) : 0; };
export function addStatus(u: Unit, t: string, turns: number, v?: number, fresh = true) {
  const ex = u.st.find(s => s.t === t);
  if (ex) { ex.turns = Math.max(ex.turns, turns); ex.v = Math.max(ex.v || 0, v || 0); ex.fresh = ex.fresh || fresh; return; }
  u.st.push({ t, turns, v, fresh });
}
export const removeStatus = (u: Unit, t: string) => { u.st = u.st.filter(s => s.t !== t); };
export const speedOf = (u: Unit) => u.agi * (has(u, 'haste') ? 1 + sval(u, 'haste') : 1) * (has(u, 'slow') ? 0.65 : 1);
const isBad = (k: string) => !!(D.STATUS[k] || {}).bad;
/** Cleanses remove harmful effects, except sticky ones like black flame. */
const cleansable = (k: string) => isBad(k) && !(D.STATUS[k] || {}).sticky;
const hasTal = (u: Unit, t: string) => !!u.tal && u.tal.includes(t);

// ---------------- skills ----------------
export const strikeSkill = (): Skill => ({ id: 'strike', name: 'Strike', el: 'none', cp: 0, cd: 0, tgt: 'enemy', mult: 1.0, fx: 'strike', melee: true, isStrike: true });
/** Fill in cost and cooldown, and give element-less moves the user's own element. */
export function norm<T extends object>(src: T, kindEl?: string): Skill {
  const s = Object.assign({ cp: 0, cd: 0 }, src) as unknown as Skill;
  if (!s.el || s.el === 'self') s.el = kindEl || 'none';
  return s;
}
export const jutsuSkill = (id: string) => norm(D.JUTSU[id]!);
export const enemySkill = (id: string, el: string) => Object.assign({ id }, norm(D.ES[id]!, el));
export const usable = (u: Unit, s: Skill) => (u.cds[s.id] || 0) <= 0 && (u.side === 'E' || u.cp >= (s.cp || 0));
export const skillView = (s: Skill): SkillView => ({ id: s.id, name: s.isStrike ? 'Strike' : s.name, el: s.el, fx: s.fx, tgt: s.tgt, mult: s.mult || 0, melee: !!s.melee, isStrike: !!s.isStrike, lvl: s.lvl || 0, cd: s.cd || 0, buff: s.buff ? s.buff[0]![0] : null });
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export class Battle {
  units: Unit[] = [];
  wave = 0; turn = 0; now = 0;
  result: Result | null = null;
  active: string | null = null;
  bossUid: string | null = null;
  yielded: FoeRecord | null = null;
  yieldedUid: string | null = null;
  defeated: FoeRecord[] = [];
  tamed: TameRecord[] = [];
  addsUsed: string[] = [];
  used: Record<string, Record<string, number>> = {};
  jutsuCast: Record<string, number> = {};
  tameHinted = false;
  follow: string | null = null;
  followTurn = false;
  seq = 0;
  /** Random generator state, so a battle can be saved and resumed exactly. */
  rs: number;
  events: BEvent[] = [];
  bags: Record<string, Record<string, number>>;

  constructor(readonly opts: BattleOptions, party: UnitInit[], seed: number) {
    this.rs = seed >>> 0;
    this.bags = clone(opts.bags);
    for (const p of party) this.units.push(this.mk(p));
  }

  // ---------------- random numbers ----------------
  r() { const [v, next] = mulberry(this.rs); this.rs = next; return v; }
  rand(a: number, b: number) { return a + this.r() * (b - a); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.r() * a.length)]!; }
  weighted<T>(list: [T, number][]): T {
    const tot = list.reduce((s, x) => s + x[1], 0); let r = this.r() * tot;
    for (const [it, w] of list) { if ((r -= w) <= 0) return it; }
    return list[list.length - 1]![0];
  }

  // ---------------- lookups ----------------
  unit(uid: string | null | undefined) { return uid ? this.units.find(u => u.uid === uid) : undefined; }
  party() { return this.units.filter(u => u.side === 'P'); }
  foes(u: Unit) { return this.units.filter(x => x.side !== u.side && !x.dead); }
  friends(u: Unit) { return this.units.filter(x => x.side === u.side && !x.dead); }
  alive(side: Side) { return this.units.filter(u => u.side === side && !u.dead); }
  ownerUnit(owner: string) { return this.units.find(u => u.kind === 'player' && u.owner === owner); }
  bag(owner: string) { return this.bags[owner] || (this.bags[owner] = {}); }
  canTame(owner = this.opts.host) { const b = this.bag(owner); return this.opts.canTame !== false && ((b.charm || 0) + (b.mooncharm || 0)) > 0; }
  private emit(e: BEvent) { this.events.push(e); }
  /** Hand over the events since the last call. */
  take(): BEvent[] { const e = this.events; this.events = []; return e; }
  state(u: Unit): UnitState { return { uid: u.uid, hp: u.hp, cp: u.cp, dead: u.dead, st: clone(u.st), ct: u.ct, cds: { ...u.cds } }; }
  private sync() { this.emit({ t: 'sync', active: this.active, units: this.units.map(u => this.state(u)) }); }

  // ---------------- setup ----------------
  private mk(o: UnitInit | (Omit<UnitInit, 'kind'> & { kind: 'enemy' })): Unit {
    const s = o.stats;
    return {
      uid: 'u' + this.seq++, side: o.kind === 'enemy' ? 'E' : 'P', kind: o.kind, id: o.id, name: o.name, owner: o.owner,
      el: o.el, level: o.level, slot: o.slot, scale: 2,
      maxHP: s.hp, hp: o.hp != null ? o.hp : s.hp, maxCP: s.cp, cp: o.cp != null ? o.cp : s.cp,
      pow: s.pow, def: s.def, agi: s.agi, crit: s.crit, evade: s.evade, wdmg: s.wdmg || 0, cpRegen: s.cpRegen || 0,
      boost: s.boost || {}, wfx: s.wfx || null,
      skills: o.skills, dead: false, st: [], cds: Object.fromEntries(o.skills.filter(k => k.cd0).map(k => [k.id, k.cd0!])), ct: 0,
      ...(o.guest ? { guest: true } : {}), ...(o.petUid ? { petUid: o.petUid } : {}), ...(o.kind !== 'enemy' && o.tal && o.tal.length ? { tal: o.tal.slice() } : {}),
    };
  }
  /** Line everyone up and bring out the first wave. */
  start() {
    for (const u of this.party()) u.ct = 100 / speedOf(u) * this.rand(0.2, 0.9);
    this.spawnWave(this.opts.waves[0]!, true);
    // Shadow Step: an afterimage takes the first blow of the fight
    for (const u of this.party()) if (hasTal(u, 'shadow')) { addStatus(u, 'clone', 99, 1, true); this.emit({ t: 'status', u: u.uid, k: 'clone', turns: 99 }); }
    this.sync();
    return this.take();
  }
  private spawnWave(list: { id: string; lv: number }[], entrance: boolean) {
    const big = (id: string) => { const d = D.ENEMIES[id]!; return !!d.boss && (d.scale || 2) >= 3; };
    const hasBig = list.some(e => big(e.id));
    let si = 0, bigUsed = false;
    for (const e of list) {
      let slot: string;
      if (big(e.id) && !bigUsed) { slot = BOSS_SLOT; bigUsed = true; }
      else slot = hasBig ? BOSS_ADDS[si++ % BOSS_ADDS.length]! : ESLOTS[si++ % ESLOTS.length]!;
      this.spawn(e.id, e.lv, slot, entrance);
    }
  }
  private spawn(id: string, lv: number, slot: string, entrance: boolean) {
    const def = D.ENEMIES[id]!;
    const stats = enemyStats(def, lv);
    const mul = this.opts.enemyMul;
    if (mul) { stats.hp = Math.round(stats.hp * mul.hp); stats.pow = Math.round(stats.pow * mul.pow); }
    const u = this.mk({ kind: 'enemy', id: def.id, name: def.name, owner: 'E', el: def.el, level: lv, stats, skills: def.skills.map(k => enemySkill(k, def.el)), slot });
    u.enemy = def.id; u.scale = def.scale || 2; u.boss = !!def.boss; u.tame = def.tame || null; u.baseName = def.name;
    // two of the same enemy? call them "Marsh Toad A" and "Marsh Toad B" so you can tell them apart
    const same = this.units.filter(x => x.side === 'E' && x.baseName === def.name), alive = same.filter(x => !x.dead);
    if (alive.length) {
      const used = new Set(same.map(x => x.letter).filter(Boolean));
      const next = () => { for (const L of 'ABCDEFGHIJKL') if (!used.has(L)) { used.add(L); return L; } return '?'; };
      for (const x of alive) if (!x.letter) { x.letter = next(); x.name = def.name + ' ' + x.letter; this.emit({ t: 'rename', u: x.uid, name: x.name }); }
      u.letter = next(); u.name = def.name + ' ' + u.letter;
    }
    if (def.boss && !this.bossUid) this.bossUid = u.uid;
    if (this.opts.tameTutorial && def.tame) u.minHP = Math.ceil(stats.hp * 0.15);
    u.ct = (this.now || 0) + 100 / speedOf(u) * this.rand(0.3, 1.0);
    this.units.push(u);
    this.emit({ t: 'spawn', u: clone(u), entrance });
    return u;
  }

  // ---------------- turns ----------------
  private nextUnit() {
    const follows = this.opts.petsFollowOwner;
    const l = this.units.filter(u => !u.dead && !(follows && u.kind === 'pet' && this.ownerAlive(u)));
    l.sort((a, b) => a.ct - b.ct || (a.side === 'P' ? -1 : 1));
    return l[0];
  }
  private ownerAlive(pet: Unit) { const o = this.ownerUnit(pet.owner); return !!o && !o.dead; }

  /**
   * Start the next turn. Returns the fighter who must now choose an action (then call act()),
   * or null when the turn already ended by itself (stunned, or knocked out by burn or poison).
   */
  beginTurn(): Unit | null {
    if (this.result) return null;
    let u: Unit | undefined;
    if (this.follow) { const f = this.unit(this.follow); this.follow = null; if (f && !f.dead) u = f; }
    this.followTurn = !!u;
    if (!u) u = this.nextUnit();
    if (!u) return null;
    this.active = u.uid;
    if (!this.followTurn) this.now = u.ct;
    this.turn++;
    this.emit({ t: 'turn', u: u.uid, n: this.turn });
    if (this.startTurn(u)) return u;
    this.finishTurn(u);
    return null;
  }
  /** Carry out the active fighter's action and end their turn. */
  act(a: Action) {
    const u = this.unit(this.active);
    if (!u || this.result) throw new Error('no active fighter');
    this.execute(u, a);
    this.finishTurn(u);
  }
  private startTurn(u: Unit) {
    if (u.side === 'E') this.countRage(u);
    for (const k in u.cds) if (u.cds[k]! > 0) u.cds[k]!--;
    if (u.side === 'P' && u.kind !== 'pet') {
      const g = Math.round(u.maxCP * 0.04) + u.cpRegen;
      u.cp = Math.min(u.maxCP, u.cp + g);
      this.emit({ t: 'cp', u: u.uid, amt: g, cp: u.cp, why: 'turn' });
    }
    for (const s of u.st) {
      if (s.t === 'burn' || s.t === 'poison' || s.t === 'pyre') {
        const dmg = Math.max(1, Math.round(s.v || 5));
        this.changeHP(u, -dmg, hp => ({ t: 'dot', u: u.uid, k: s.t, dmg, hp }));
        if (u.dead) return false;
      }
      if (s.t === 'regen') { const h = Math.round(u.maxHP * s.v!); u.hp = Math.min(u.maxHP, u.hp + h); this.emit({ t: 'heal', u: u.uid, amt: h, hp: u.hp, why: 'regen' }); }
    }
    if (has(u, 'stun')) { removeStatus(u, 'stun'); this.emit({ t: 'stunned', u: u.uid }); return false; }
    return true;
  }
  /** A boss that has fought too long loses its patience: no more healing or shields, and more damage every turn. */
  private countRage(u: Unit) {
    u.acts = (u.acts || 0) + 1;
    // bosses without their own rage line still lose patience eventually, and so does anyone else
    // after a very long fight: a team of healers can't keep a fight going forever
    const def = D.ENEMIES[u.enemy!];
    const r = def?.rage || (def?.boss ? { at: 45, line: 'Enough of this. No more holding back!' } : { at: 60, line: '' });
    if (u.acts < r.at) return;
    const s = u.st.find(x => x.t === 'rage');
    if (s) { s.v = Math.min(3, (s.v || 0) + 0.1); return; }
    removeStatus(u, 'shield'); removeStatus(u, 'regen');
    addStatus(u, 'rage', 999, 0.5, true);
    if (r.line) this.emit({ t: 'speech', u: u.uid, text: r.line });
    this.emit({ t: 'status', u: u.uid, k: 'rage', turns: 999 });
  }
  private finishTurn(u: Unit) {
    for (const s of u.st) { if (s.fresh) s.fresh = false; else s.turns--; }
    u.st = u.st.filter(s => s.turns > 0 && !(s.t === 'shield' && s.v! <= 0) && !(s.t === 'clone' && s.v! <= 0));
    if (!this.followTurn) u.ct += 100 / speedOf(u);
    this.afterAction();
    if (this.opts.petsFollowOwner && u.kind === 'player' && !this.result) {
      const pet = this.units.find(x => x.kind === 'pet' && x.owner === u.owner && !x.dead);
      if (pet) this.follow = pet.uid;
    }
    this.active = null;
    this.sync();
    if (this.result) this.emit({ t: 'end', result: this.result });
  }
  private afterAction() {
    // a sparring partner gives up
    for (const e of this.alive('E')) {
      const def = D.ENEMIES[e.enemy!]!;
      if (def.yieldAt && e.hp / e.maxHP <= def.yieldAt) { this.result = 'win'; this.yieldedUid = e.uid; this.yielded = { id: e.enemy!, level: e.level, boss: !!e.boss }; this.emit({ t: 'yield', u: e.uid }); return; }
    }
    // reinforcements
    for (const e of this.alive('E')) {
      const a = D.ENEMIES[e.enemy!]!.adds; if (!a) continue;
      const r = e.hp / e.maxHP;
      if (r <= a.at && !this.addsUsed.includes(e.uid + '1')) { this.addsUsed.push(e.uid + '1'); this.reinforce(e, a.ids, a.line); }
      if (a.at2 && r <= a.at2 && !this.addsUsed.includes(e.uid + '2')) { this.addsUsed.push(e.uid + '2'); this.reinforce(e, a.ids2!, a.line2!); }
    }
    if (!this.alive('P').length) { this.result = 'lose'; return; }
    if (!this.alive('E').length) {
      if (this.wave < this.opts.waves.length - 1) {
        this.wave++; this.bossUid = null;
        this.units = this.units.filter(u => u.side === 'P');
        this.emit({ t: 'wave', w: this.wave, of: this.opts.waves.length });
        for (const u of this.party()) if (!u.dead) { const g = Math.round(u.maxCP * 0.2); u.cp = Math.min(u.maxCP, u.cp + g); this.emit({ t: 'cp', u: u.uid, amt: g, cp: u.cp, why: 'wave' }); }
        this.spawnWave(this.opts.waves[this.wave]!, true);
      } else this.result = 'win';
    }
  }
  private reinforce(e: Unit, ids: string[], line: string) {
    this.emit({ t: 'speech', u: e.uid, text: line });
    const L = e.level;
    const occupied = new Set(this.alive('E').map(u => u.slot));
    const boss = this.unit(this.bossUid);
    const slots = (boss && boss.scale >= 3 ? BOSS_ADDS : ESLOTS).filter(s => !occupied.has(s));
    ids.forEach((id, i) => { const slot = slots[i] || this.pick(ESLOTS); this.spawn(id, Math.max(1, L - 1), slot, true); });
  }

  // ---------------- choosing ----------------
  skillOf(u: Unit, id: string): Skill | null {
    if (id === 'strike' && u.side === 'P') return strikeSkill();
    return u.skills.find(s => s.id === id) || (u.side === 'E' && id === 'hit' ? enemySkill('hit', u.el) : null);
  }
  /** What the computer does for an enemy, an ally, an auto-battling player or a pet. */
  aiAction(u: Unit): Action {
    if (u.kind === 'player' && this.opts.tameTutorial && this.canTame()) {
      const w = this.alive('E').find(e => e.tame && e.hp / e.maxHP <= 0.6);
      if (w) return { type: 'tame', charm: (this.bag(this.opts.host).charm || 0) > 0 ? 'charm' : 'mooncharm', target: w.uid };
    }
    const raging = has(u, 'rage');
    const skills = u.skills.filter(s => usable(u, s) && !(raging && !s.mult && (s.heal || s.shield || s.teamHeal || s.teamShield)) && !(s.hpCost && u.hp / u.maxHP < 0.25));
    const foes = this.foes(u), friends = this.friends(u);
    const low = friends.filter(f => f.hp / f.maxHP < 0.5).sort((a, b) => a.hp / a.maxHP - b.hp / b.maxHP);
    const hurt = friends.filter(f => f.hp / f.maxHP < 0.72);
    const isE = u.side === 'E';
    const use = (s: Skill, target?: Unit): Action => ({ type: 'skill', skill: s.id, target: target ? target.uid : null });
    // support first
    for (const s of skills) {
      if (s.revive && this.units.some(x => x.side === u.side && x.dead)) return use(s);
      if (s.rush && s.tgt === 'ally') {
        const best = friends.filter(f => f !== u && f.kind !== 'pet').sort((a, b) => b.pow - a.pow)[0];
        if (best && foes.length && this.r() < 0.5) return use(s, best);
        continue;
      }
      if ((s.heal || s.teamHeal) && !s.mult) {
        if (s.tgt === 'self' && u.hp / u.maxHP < 0.45) return use(s);
        if ((s.tgt === 'allies' && (hurt.length >= 2 || low.length >= 1))) return use(s);
        if (s.tgt === 'lowally' && low.length) return use(s, low[0]);
      }
      if (s.shield && !s.mult) {
        if (s.tgt === 'self' && u.hp / u.maxHP < 0.65 && !has(u, 'shield')) return use(s);
        if (s.tgt === 'allies' && hurt.length >= 2 && !friends.some(f => has(f, 'shield'))) return use(s);
        if (s.tgt === 'lowally' && low.length) return use(s, low[0]);
      }
      if (s.self && s.self.some(x => x[0] === 'taunt') && !friends.some(f => has(f, 'taunt')) && low.some(l => l !== u) && u.hp / u.maxHP > 0.5) return use(s);
      if ((s.buff || (s.self && !s.mult)) && !s.heal) {
        const key = (s.buff || s.self)![0]![0];
        const tg = s.tgt === 'allies' ? friends : [u];
        if (key === 'regen' && !hurt.length) continue;
        if (key !== 'taunt' && !tg.some(f => has(f, key)) && this.r() < (isE ? 0.35 : 0.55) && foes.length) return use(s);
      }
      if (s.cpGain && u.cp / u.maxCP < 0.4) return use(s);
    }
    // then the hardest-hitting move, with a little randomness
    const off = skills.filter(s => s.mult);
    if (!isE) off.push(strikeSkill());
    let best: Skill | null = null, bestScore = -1;
    for (const s of off) {
      let sc: number;
      const ems = foes.map(f => D.elMult(s.el, f.el));
      if (s.tgt === 'enemies') sc = s.mult! * ems.reduce((a, b) => a + b, 0);
      else if (s.tgt === 'random') sc = s.mult! * (s.hits || 1) * (ems.reduce((a, b) => a + b, 0) / Math.max(1, ems.length));
      else sc = s.mult! * Math.max(...ems, 1);
      if (s.st) sc *= 1.12;
      if (!isE) sc -= (s.cp || 0) / Math.max(1, u.cp) * 0.6;
      if (!isE && s.isStrike) sc = 0.85 + (u.cp < 20 ? 0.8 : 0);
      sc *= 0.85 + this.r() * 0.3;
      if (sc > bestScore) { bestScore = sc; best = s; }
    }
    if (!best) best = isE ? enemySkill('hit', u.el) : strikeSkill();
    let target: Unit | undefined;
    if (best.tgt === 'enemy') {
      const taunter = foes.find(f => has(f, 'taunt'));
      if (taunter) target = taunter;
      else if (isE) target = this.weighted(foes.map(f => [f, (1.35 - f.hp / f.maxHP) * (f.kind === 'pet' ? 0.7 : f.kind === 'player' ? 1.2 : 1)] as [Unit, number]));
      else target = foes.slice().sort((a, b) => (D.elMult(best!.el, b.el) - D.elMult(best!.el, a.el)) || (a.hp / a.maxHP - b.hp / b.maxHP))[0];
    }
    return use(best, target);
  }
  /**
   * Check an action that came from a player (their screen, or the network). Never trust it:
   * it must be something this fighter can really do right now. Returns a clean action or null.
   */
  validate(u: Unit, raw: unknown): Action | null {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Record<string, unknown>;
    const foe = (id: unknown) => typeof id === 'string' ? this.foes(u).find(x => x.uid === id) : undefined;
    const pal = (id: unknown) => typeof id === 'string' ? this.friends(u).find(x => x.uid === id) : undefined;
    const isPlayer = u.kind === 'player';
    const bag = this.bag(u.owner);
    if (r.type === 'focus' && isPlayer) return { type: 'focus' };
    if (r.type === 'flee' && isPlayer && this.opts.canFlee) return { type: 'flee' };
    // pets and allies may pass their turn (players have Focus instead)
    if (r.type === 'skip' && (u.kind === 'pet' || u.kind === 'ally')) return { type: 'skip' };
    if (r.type === 'skill' && typeof r.skill === 'string') {
      if (r.skill === 'strike' && !isPlayer) return null;
      const s = this.skillOf(u, r.skill);
      if (!s || !usable(u, s)) return null;
      if (s.tgt === 'enemy') { const t = foe(r.target); return t ? { type: 'skill', skill: s.id, target: t.uid } : null; }
      if (s.tgt === 'ally' || s.tgt === 'lowally') { const t = pal(r.target); return { type: 'skill', skill: s.id, target: t ? t.uid : null }; }
      return { type: 'skill', skill: s.id, target: null };
    }
    if (r.type === 'item' && isPlayer && typeof r.id === 'string' && Object.prototype.hasOwnProperty.call(D.ITEMS, r.id)) {
      const it = D.ITEMS[r.id]!;
      if (!it.battle || !((bag[r.id] || 0) > 0)) return null;
      if (it.tgt === 'ally') { const t = pal(r.target); return t ? { type: 'item', id: r.id, target: t.uid } : null; }
      return { type: 'item', id: r.id, target: u.uid };
    }
    if (r.type === 'tame' && isPlayer && (r.charm === 'charm' || r.charm === 'mooncharm') && (bag[r.charm] || 0) > 0 && this.opts.canTame !== false) {
      const t = foe(r.target);
      if (!t || !t.tame || t.hp / t.maxHP > 0.6) return null;
      return { type: 'tame', charm: r.charm, target: t.uid };
    }
    return null;
  }

  // ---------------- doing ----------------
  private useBag(owner: string, id: string) {
    const b = this.bag(owner);
    if (!b[id]) return false;
    b[id]--;
    const u = this.used[owner] || (this.used[owner] = {});
    u[id] = (u[id] || 0) + 1;
    return true;
  }
  private execute(u: Unit, a: Action) {
    if (a.type === 'focus') {
      const g = Math.round(u.maxCP * 0.3); u.cp = Math.min(u.maxCP, u.cp + g); addStatus(u, 'guard', 1);
      this.emit({ t: 'focus', u: u.uid }); this.emit({ t: 'cp', u: u.uid, amt: g, cp: u.cp, why: 'focus' });
      return;
    }
    if (a.type === 'skip') { this.emit({ t: 'skip', u: u.uid }); return; }
    if (a.type === 'flee') { const ok = this.r() < 0.7; this.emit({ t: 'flee', ok }); if (ok) this.result = 'flee'; return; }
    if (a.type === 'item') return this.useItem(u, a);
    if (a.type === 'tame') return this.tame(u, a);
    const s = this.skillOf(u, a.skill);
    if (!s) throw new Error('unknown skill ' + a.skill);
    u.cp = Math.max(0, u.cp - (s.cp || 0));
    if (s.cd) u.cds[s.id] = s.cd + 1;
    // some secret arts cost blood: a share of your HP (never enough to knock you out)
    if (s.hpCost) { const c = Math.min(u.hp - 1, Math.round(u.hp * s.hpCost)); if (c > 0) { u.hp -= c; this.emit({ t: 'dot', u: u.uid, k: 'blood', dmg: c, hp: u.hp }); } }
    if (u.kind === 'player' && !s.isStrike) this.jutsuCast[u.owner] = (this.jutsuCast[u.owner] || 0) + 1;
    const chosen = this.unit(a.target);
    const foes = this.foes(u), friends = this.friends(u);
    let targets: (Unit | undefined)[] = [];
    if (s.tgt === 'enemy') targets = [chosen && !chosen.dead ? chosen : this.pick(foes)];
    else if (s.tgt === 'enemies') targets = foes;
    else if (s.tgt === 'allies') targets = friends;
    else if (s.tgt === 'self') targets = [u];
    else if (s.tgt === 'ally' || s.tgt === 'lowally') targets = [chosen && !chosen.dead ? chosen : friends.sort((x, y) => x.hp / x.maxHP - y.hp / y.maxHP)[0]];
    const tg = targets.filter((t): t is Unit => !!t);
    this.emit({ t: 'use', u: u.uid, skill: skillView(s), targets: tg.map(t => t.uid) });
    // offense
    if (s.mult) {
      if (s.tgt === 'random') {
        for (let i = 0; i < (s.hits || 1); i++) {
          const f = this.foes(u); if (!f.length) break;
          const t = this.pick(f);
          this.emit({ t: 'swing', u: u.uid, tg: t.uid, i });
          this.hit(u, t, s);
        }
      } else for (const t of tg) this.hit(u, t, s);
      this.emit({ t: 'back', u: u.uid });
      if (s.isStrike && u.side === 'P') { u.cp = Math.min(u.maxCP, u.cp + 8); this.emit({ t: 'cp', u: u.uid, amt: 8, cp: u.cp, why: 'strike' }); }
    }
    // support
    if (s.revive) for (const f of this.units.filter(x => x.side === u.side && x.dead)) {
      f.dead = false; f.st = []; f.hp = Math.max(1, Math.round(f.maxHP * s.revive)); f.ct = this.now + 100 / speedOf(f) * 0.5;
      this.emit({ t: 'revive', u: f.uid, hp: f.hp });
    }
    if (s.heal && !s.mult) for (const t of tg) { const amt = Math.round(t.maxHP * s.heal); this.changeHP(t, amt, hp => ({ t: 'heal', u: t.uid, amt, hp, why: 'skill' })); }
    if (s.shield && !s.mult) for (const t of tg) { const amt = Math.round(u.maxHP * s.shield); addStatus(t, 'shield', 3, amt, t === u); this.emit({ t: 'shield', u: t.uid, amt }); }
    if (s.buff) for (const t of tg) for (const [k, , turns, v] of s.buff) { addStatus(t, k, turns, v, t === u); this.emit({ t: 'status', u: t.uid, k, turns }); }
    if (s.cleanse) for (const t of tg) { t.st = t.st.filter(x => !cleansable(x.t)); this.emit({ t: 'cleanse', u: t.uid }); }
    if (s.rush) for (const t of tg) if (t !== u && !t.dead) { t.ct = this.now; this.emit({ t: 'rush', u: t.uid }); }
    if (s.self) for (const [k, , turns, v] of s.self) { addStatus(u, k, turns, v); this.emit({ t: 'status', u: u.uid, k, turns }); }
    if (s.cpGain) { const g = Math.round(u.maxCP * s.cpGain); u.cp = Math.min(u.maxCP, u.cp + g); this.emit({ t: 'cp', u: u.uid, amt: g, cp: u.cp, why: 'skill' }); }
    if (s.teamHeal) for (const f of this.friends(u)) { const amt = Math.round(f.maxHP * s.teamHeal); this.changeHP(f, amt, hp => ({ t: 'heal', u: f.uid, amt, hp, why: 'skill' })); }
    if (s.teamShield) for (const f of this.friends(u)) { const amt = Math.round(u.maxHP * s.teamShield); addStatus(f, 'shield', 3, amt, f === u); this.emit({ t: 'shield', u: f.uid, amt }); }
    if (s.teamCleanse) for (const f of this.friends(u)) { f.st = f.st.filter(x => !cleansable(x.t)); this.emit({ t: 'cleanse', u: f.uid }); }
  }
  private useItem(u: Unit, a: Extract<Action, { type: 'item' }>) {
    const it = D.ITEMS[a.id]!;
    if (!this.useBag(u.owner, a.id)) return;
    const targets = it.tgt === 'allies' ? this.friends(u) : [this.unit(a.target) || u];
    this.emit({ t: 'item', u: u.uid, id: a.id, targets: targets.map(t => t.uid) });
    for (const t of targets) {
      if (it.heal) { const amt = Math.round(t.maxHP * it.heal); this.changeHP(t, amt, hp => ({ t: 'heal', u: t.uid, amt, hp, why: 'item' })); }
      if (it.cp) { const g = Math.round(t.maxCP * it.cp); t.cp = Math.min(t.maxCP, t.cp + g); this.emit({ t: 'cp', u: t.uid, amt: g, cp: t.cp, why: 'item' }); }
      if (it.cleanse) { t.st = t.st.filter(x => !cleansable(x.t)); this.emit({ t: 'cleanse', u: t.uid }); }
    }
  }
  private tame(u: Unit, a: Extract<Action, { type: 'tame' }>) {
    const t = this.unit(a.target)!, it = D.ITEMS[a.charm]!;
    if (!this.useBag(u.owner, a.charm)) return;
    const P = D.PETS[t.tame!]!;
    const base = ({ common: 0.95, uncommon: 0.8, rare: 0.6, epic: 0.42 } as Record<string, number>)[P.rarity] || 0.7;
    const ratio = t.hp / t.maxHP;
    const chance = clamp(base * Math.pow(1 - ratio, 0.55) * it.tame! + (has(t, 'stun') ? 0.12 : 0), 0.05, 0.97);
    const ok = this.r() < chance;
    // the charm wobbles up to three times; a creature that breaks free may do it sooner
    let shakes = 0;
    for (let i = 0; i < 3; i++) { shakes++; if (!ok && i === (chance > 0.6 ? 2 : Math.floor(this.r() * 3))) break; }
    this.emit({ t: 'tame', u: u.uid, tg: t.uid, charm: a.charm, chance, ok, shakes, pet: t.tame! });
    if (ok) {
      t.dead = true;
      this.defeated.push({ id: t.enemy!, level: t.level, boss: !!t.boss });
      const owner = this.ownerUnit(u.owner);
      this.tamed.push({ id: t.tame!, owner: u.owner, level: Math.min(t.level, owner ? owner.level : u.level) }); // whoever lands the charm gets the pet
      this.emit({ t: 'ko', u: t.uid });
    } else { addStatus(t, 'power', 2, 0.2, false); this.emit({ t: 'status', u: t.uid, k: 'power', turns: 2 }); }
  }
  private hit(att: Unit, t: Unit, s: Skill) {
    if (t.dead) return;
    // Spirit Bond: when its owner is badly hurt, the pet may leap in and take a single-target blow
    if (s.tgt === 'enemy' && t.kind === 'player' && hasTal(t, 'bond') && t.hp / t.maxHP < 0.4) {
      const pet = this.units.find(x => x.kind === 'pet' && x.owner === t.owner && !x.dead);
      if (pet && this.r() < 0.5) { this.emit({ t: 'guard', u: pet.uid, for: t.uid }); t = pet; }
    }
    // dodge
    if (!s.nodge) {
      if (has(t, 'clone')) { const c = t.st.find(x => x.t === 'clone')!; c.v!--; this.emit({ t: 'miss', u: t.uid, by: att.uid, clone: true }); return; }
      const ev = clamp(t.evade + sval(t, 'evade') + (t.agi - att.agi) * 0.003, 0.02, 0.45);
      if (this.r() < ev) { this.emit({ t: 'miss', u: t.uid, by: att.uid, clone: false }); return; }
    }
    const em = D.elMult(s.el, t.el);
    let dmg = (att.pow + (s.isStrike ? att.wdmg : att.wdmg * 0.5)) * s.mult! * em;
    if (att.boost && att.boost[s.el]) dmg *= 1 + att.boost[s.el]!;
    if (has(att, 'power')) dmg *= 1 + sval(att, 'power');
    if (has(att, 'rage')) dmg *= 1 + sval(att, 'rage');
    if (has(att, 'weaken')) dmg *= 0.7;
    // Blood Lotus: the closer to death, the harder you hit (up to +50%)
    if (hasTal(att, 'lotus')) dmg *= 1 + 0.5 * (1 - att.hp / att.maxHP);
    if (s.desperate) dmg *= 1 + s.desperate * (1 - att.hp / att.maxHP);
    if (s.vsBurn && (has(t, 'burn') || has(t, 'pyre'))) dmg *= 1 + s.vsBurn;
    if (has(t, 'exposed')) dmg *= 1 + sval(t, 'exposed');
    if (has(t, 'fortify')) dmg *= 1 - sval(t, 'fortify');
    dmg *= 60 / (60 + t.def * (1 - (s.pierce || 0)));
    const critC = att.crit + (s.crit || 0) + sval(att, 'critup');
    const crit = this.r() < critC;
    if (crit) dmg *= 1.6;
    if (has(t, 'guard')) dmg *= 0.5;
    dmg *= this.rand(0.9, 1.1);
    dmg = Math.max(1, Math.round(dmg));
    // a shield soaks up damage first
    const sh = t.st.find(x => x.t === 'shield');
    let absorbed = 0;
    if (sh) { absorbed = Math.min(sh.v!, dmg); sh.v! -= absorbed; dmg -= absorbed; if (sh.v! <= 0) removeStatus(t, 'shield'); }
    const final = dmg;
    this.changeHP(t, -final, hp => ({ t: 'hit', u: t.uid, by: att.uid, dmg: final, hp, crit, em, absorbed, big: crit || s.mult! >= 2 }));
    if (s.drain && !att.dead) { const h = Math.round(final * s.drain); att.hp = Math.min(att.maxHP, att.hp + h); this.emit({ t: 'heal', u: att.uid, amt: h, hp: att.hp, why: 'drain' }); }
    if (t.dead) return;
    // statuses
    const sts: [string, number, number, number?][] = (s.st || []).slice();
    if (s.isStrike && att.wfx) for (const k in att.wfx) sts.push([k, att.wfx[k]!, k === 'stun' ? 1 : 3]);
    for (const [k, ch, turns, v] of sts) {
      let c = ch; if (k === 'stun' && t.boss) c *= 0.4;
      if (this.r() < c) {
        const val = k === 'burn' ? Math.max(2, Math.round(att.pow * 0.32)) : k === 'pyre' ? Math.max(3, Math.round(att.pow * 0.55)) : k === 'poison' ? Math.max(2, Math.round(Math.min(t.maxHP * 0.06, att.pow * 0.6))) : v;
        addStatus(t, k, turns, val, false);
        this.emit({ t: 'status', u: t.uid, k, turns });
      }
    }
  }
  private changeHP(t: Unit, delta: number, ev: (hp: number) => BEvent) {
    if (t.dead) return;
    t.hp = clamp(t.hp + delta, 0, t.maxHP);
    // Iron Body: once per battle, a knockout blow leaves you standing
    let endure = false;
    if (t.hp <= 0 && hasTal(t, 'iron') && !t.endured) { t.hp = 1; t.endured = true; endure = true; }
    let hint = false;
    if (t.minHP && t.hp < t.minHP && this.canTame()) { t.hp = t.minHP; if (!this.tameHinted) { this.tameHinted = true; hint = true; } }
    this.emit(ev(t.hp));
    if (endure) this.emit({ t: 'endure', u: t.uid });
    if (hint) this.emit({ t: 'tamehint' });
    if (t.hp <= 0) this.ko(t);
  }
  private ko(t: Unit) {
    t.dead = true; t.st = [];
    if (t.side === 'E') this.defeated.push({ id: t.enemy!, level: t.level, boss: !!t.boss });
    this.emit({ t: 'ko', u: t.uid });
    // co-op: a pet whose owner falls goes back to acting on its own speed
    if (this.opts.petsFollowOwner && t.kind === 'player') {
      const pet = this.units.find(x => x.kind === 'pet' && x.owner === t.owner && !x.dead);
      if (pet) pet.ct = Math.max(pet.ct, this.now + 100 / speedOf(pet) * 0.5);
    }
  }

  // ---------------- for the screen ----------------
  /** Who acts next, for the turn order strip at the top. */
  timeline(n = 8) {
    const sim = this.units.filter(u => !u.dead && !(this.opts.petsFollowOwner && u.kind === 'pet' && this.ownerAlive(u))).map(u => ({ u, ct: u.ct }));
    const out: Unit[] = [];
    for (let i = 0; i < n && sim.length; i++) { sim.sort((a, b) => a.ct - b.ct); const s = sim[0]!; out.push(s.u); s.ct += 100 / speedOf(s.u); }
    return out;
  }
  /** Each fighter's HP and chakra left, so a story can carry them into the next fight. */
  carry() {
    const c: Record<string, { hp: number; cp: number }> = {};
    for (const u of this.party()) c[u.id] = { hp: u.dead ? 0.15 : u.hp / u.maxHP, cp: u.cp / u.maxCP };
    return c;
  }
}
