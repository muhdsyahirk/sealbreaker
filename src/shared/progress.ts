// ============================================================
// Progression: looks, stats, XP and levels, items, pets, story flags, mission boards.
// Every function takes the save it works on, so it runs the same in the game and on the server.
// ============================================================
import { D, type JutsuDef, type LookDef, type PetMoveDef, type StatMods, type EnemyDef } from './data';
import type { SaveState, PetSave, FlagValue } from './save';
import { type Rng, mathRng, randi, clamp, shuffle, pick, uid as makeUid } from './rng';

// ---------------- looks ----------------
/** The full look of a player: their creator look plus outfit, back item, accessory and weapon. */
/** What your shadow looks like in the Shadow Exam: you, dressed in black, with red eyes. */
export function shadowLook(st: SaveState): LookDef {
  const l = playerLook(st);
  l.cloth = { main: 'black', pants: 'black', sash: 'purple' };
  l.eyes = 'red'; l.hairColor = 'black'; l.back = 'none';
  return l;
}
export function playerLook(st: SaveState, opts: { noWeapon?: boolean } = {}): LookDef {
  const l: LookDef = JSON.parse(JSON.stringify(st.look));
  const o = D.COSMETICS[st.cos.outfit] || D.COSMETICS.o_custom!;
  if (!o.custom) { l.cloth = Object.assign({}, o.cloth, { vest: o.vest }); l.outfitStyle = o.style; } else l.outfitStyle = 'gi';
  const b = D.COSMETICS[st.cos.back]; l.back = b ? b.item : 'none';
  const a = D.COSMETICS[st.cos.acc]; l.acc = a ? a.item : 'none'; if (a && a.accColor) l.accColor = a.accColor;
  const w = D.WEAPONS[st.weapon] || D.WEAPONS.training_kunai!;
  l.weapon = opts.noWeapon ? 'none' : w.shape; if (w.color) l.weaponColor = w.color;
  return l;
}

// ---------------- stats ----------------
export interface Stats {
  hp: number; cp: number; pow: number; def: number; agi: number; crit: number; evade: number;
  wdmg: number; cpRegen?: number; boost: Partial<Record<string, number>>; wfx?: Partial<Record<string, number>> | null;
}
function applyMods(s: Stats, mods: StatMods | undefined) {
  if (!mods) return;
  if (mods.hp) s.hp *= 1 + mods.hp; if (mods.pow) s.pow *= 1 + mods.pow; if (mods.def) s.def *= 1 + mods.def;
  if (mods.agi) s.agi *= 1 + mods.agi; if (mods.crit) s.crit += mods.crit; if (mods.evade) s.evade += mods.evade;
}
export function playerStats(st: SaveState): Stats {
  const L = st.level;
  const s: Stats = { hp: 90 + L * 18, cp: 40 + L * 5, pow: 10 + L * 2.2, def: 4 + L * 1.15, agi: 10 + L * 0.6, crit: 0.06, evade: 0.05, wdmg: 0, cpRegen: 0, boost: {}, wfx: null };
  st.elements.forEach(e => applyMods(s, D.ELEMENTS[e]!.passive));
  st.talentEq.forEach(t => D.TALENTS[t] && applyMods(s, D.TALENTS[t]!.passive));
  const w = D.WEAPONS[st.weapon];
  if (w) { s.wdmg = w.dmg; if (w.crit) s.crit += w.crit; if (w.def) s.def *= 1 + w.def; if (w.cpRegen) s.cpRegen = w.cpRegen; s.boost = w.boost || {}; s.wfx = w.fx || null; }
  s.hp = Math.round(s.hp); s.cp = Math.round(s.cp); s.pow = Math.round(s.pow); s.def = Math.round(s.def); s.agi = Math.round(s.agi);
  return s;
}
export function allyStats(id: string, L: number): Stats {
  const a = D.ALLIES[id]!, m = a.m;
  const s: Stats = { hp: (90 + L * 18) * m.hp, cp: 40 + L * 5, pow: (10 + L * 2.2) * m.pow, def: (4 + L * 1.15) * m.def, agi: (10 + L * 0.6) * m.agi, crit: 0.06, evade: 0.05, wdmg: 3 + L * 1.1, boost: {} };
  applyMods(s, D.ELEMENTS[a.el] && D.ELEMENTS[a.el]!.passive);
  s.hp = Math.round(s.hp); s.pow = Math.round(s.pow); s.def = Math.round(s.def); s.agi = Math.round(s.agi);
  return s;
}
export const allySkills = (id: string, L: number) => D.ALLIES[id]!.skills.filter(([, lv]) => L >= lv).map(([j]) => j);
export function petStats(pet: Pick<PetSave, 'id' | 'level'>): Stats {
  const p = D.PETS[pet.id]!, m = p.m, L = pet.level;
  return { hp: Math.round((70 + L * 14) * m.hp), cp: 0, pow: Math.round((8 + L * 1.9) * m.pow), def: Math.round((3 + L * 1.0) * m.def), agi: Math.round((10 + L * 0.62) * m.agi), crit: 0.06, evade: 0.06, wdmg: 0, boost: {} };
}
export const petMoves = (pet: Pick<PetSave, 'id' | 'level'>): PetMoveDef[] => D.PETS[pet.id]!.moves.filter(mv => pet.level >= mv.lvl);
export function enemyStats(e: Pick<EnemyDef, 'm'>, L: number): Stats {
  const m = e.m;
  return { hp: Math.round((40 + L * 18) * m.hp), cp: 999, pow: Math.round((8 + L * 2.6 + L * L * 0.045) * m.pow), def: Math.round((3 + L * 1.0) * m.def), agi: Math.round((9 + L * 0.55) * m.agi), crit: 0.05, evade: 0.04, wdmg: 0, boost: {} };
}

// ---------------- progression ----------------
export const availableJutsu = (st: SaveState): JutsuDef[] => Object.values(D.JUTSU).filter(j => (st.elements as string[]).includes(j.el) && j.lvl <= st.level);

/** Where your rank stops you: an Initiate can't pass Lv 40 until the Adept Exam, an Adept can't pass 60, and so on. */
export function levelCap(st: SaveState) {
  const i = Math.max(0, D.RANKS.findIndex(r => r.id === st.rank)), next = D.RANKS[i + 1];
  return Math.min(D.LEVEL_CAP, next ? next.lvl : D.LEVEL_CAP);
}
/** Two elements to start, one more for each rank exam passed. */
export const elementSlots = (st: SaveState) => Math.min(5, 2 + Math.max(0, D.RANKS.findIndex(r => r.id === st.rank)));
export function gainXP(st: SaveState, amount: number) {
  const res = { levels: [] as number[], jutsu: [] as JutsuDef[] };
  const cap = levelCap(st);
  if (st.level >= cap) { st.xp = 0; return res; }
  st.xp += amount;
  while (st.level < cap && st.xp >= D.xpNeeded(st.level)) {
    st.xp -= D.xpNeeded(st.level); st.level++; res.levels.push(st.level);
    const nj = Object.values(D.JUTSU).filter(j => (st.elements as string[]).includes(j.el) && j.lvl === st.level);
    nj.forEach(j => { res.jutsu.push(j); st.notices.push({ t: 'jutsu', id: j.id }); });
  }
  if (st.level >= cap) st.xp = 0;
  return res;
}
export const activePet = (st: SaveState) => st.pets.find(p => p.uid === st.petActive) || null;
export function gainPetXP(st: SaveState, amount: number) {
  const pet = activePet(st); if (!pet) return null;
  const before = pet.level; pet.xp += amount;
  while (pet.level < st.level && pet.xp >= D.petXpNeeded(pet.level)) { pet.xp -= D.petXpNeeded(pet.level); pet.level++; }
  if (pet.level >= st.level) pet.xp = Math.min(pet.xp, D.petXpNeeded(pet.level) - 1);
  return pet.level > before ? { pet, from: before } : null;
}
export const addItem = (st: SaveState, id: string, n = 1) => { st.items[id] = (st.items[id] || 0) + n; };
export const useItem = (st: SaveState, id: string) => { if (!st.items[id]) return false; st.items[id]--; return true; };
export function addPet(st: SaveState, id: string, level: number, uid = makeUid()): PetSave {
  const pet: PetSave = { uid, id, level: Math.max(1, level), xp: 0, nick: D.PETS[id]!.name };
  st.pets.push(pet); if (!st.petActive) st.petActive = pet.uid; st.stats.tamed++;
  return pet;
}
export const giveWeapon = (st: SaveState, id: string) => { if (!st.weapons.includes(id)) st.weapons.push(id); };
export const giveCos = (st: SaveState, id: string) => { if (!st.owned.includes(id)) st.owned.push(id); };
export function learn(st: SaveState, id: string) {
  if (st.learned.includes(id)) return;
  st.learned.push(id);
  if (st.loadout.length < 8) st.loadout.push(id);
  st.notices = st.notices.filter(n => !(n.t === 'jutsu' && n.id === id));
}
export const talentSlots = (st: SaveState) => st.rank === 'initiate' ? 1 : 2;
export const storyDone = (st: SaveState, id: string) => st.story.done.includes(id);
export const getFlag = (st: SaveState, k: string): FlagValue | undefined => st.story.flags[k];
export const setFlag = (st: SaveState, k: string, v: FlagValue) => { st.story.flags[k] = v; };

export function refreshBoard(st: SaveState, region: string, replaceIdx: number | 'all' | null = null, rng: Rng = mathRng): number[] {
  const list = D.MISSIONS[region]; if (!list) return [];
  let b = st.board[region];
  if (!b || b.length !== 4 || replaceIdx === 'all') { b = shuffle(rng, list.map((_, i) => i)).slice(0, 4); }
  else if (replaceIdx != null) {
    const avail = list.map((_, i) => i).filter(i => !b!.includes(i));
    if (avail.length) b[replaceIdx] = pick(rng, avail);
  }
  st.board[region] = b; return b;
}
export const regionUnlocked = (st: SaveState, id: string) => { const r = D.REGIONS[id]!; return !r.unlock || !!getFlag(st, 'region_' + r.unlock); };
export const enemyLevelFor = (st: SaveState, region: string, rng: Rng = mathRng) => {
  const r = D.REGIONS[region]!;
  return clamp(st.level + randi(rng, -1, 1), r.lv[0], r.lv[1]);
};
