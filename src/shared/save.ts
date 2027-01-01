// ============================================================
// Saves: the shape of a save, starting a new one, save codes, and cleaning any save that gets
// loaded (from this browser, a save code, the cloud copy, or an older version of the game).
// ============================================================
import { D, type ClothDef, type ElementId } from './data';
import { SKINS, HAIR_COLORS, EYE_COLORS, CLOTH_COLORS, HAIR_STYLES } from './look';
import { uid as makeUid } from './rng';

/** Where the browser keeps the save. Same key as the original game, so old saves load as they are. */
export const SAVE_KEY = 'sealbreaker.save.v1';

export interface PlayerLook { style: 0 | 1; skin: number; hair: string; hairColor: string; eyes: string; cloth: ClothDef; band: boolean; bandColor: string }
export interface PetSave { uid: string; id: string; level: number; xp: number; nick: string }
export type FlagValue = boolean | number | string | null;
export interface Settings { music: number; sfx: number; speed: number; autoAllies: boolean; autoPet: boolean; flashes: boolean }
export interface SaveState {
  v: 1; savedAt: number; playTime: number; chapter: number;
  name: string; look: PlayerLook;
  level: number; xp: number; gold: number;
  elements: ElementId[]; learned: string[]; loadout: string[];
  talents: string[]; talentEq: string[];
  weapon: string; weapons: string[];
  cos: { outfit: string; back: string; acc: string }; owned: string[];
  items: Record<string, number>;
  pets: PetSave[]; petActive: string | null;
  allies: string[]; team: string[];
  story: { done: string[]; flags: Record<string, FlagValue> };
  quest: { scrolls: number };
  badges: string[]; rank: string;
  board: Record<string, number[]>; notices: { t: 'jutsu'; id: string }[];
  stats: { battles: number; wins: number; tamed: number; jutsu: number };
  settings: Settings;
}

export const defaultLook = (): PlayerLook => ({ style: 0, skin: 1, hair: 'spiky', hairColor: 'black', eyes: 'brown', cloth: { main: 'navy', pants: 'black', sash: 'crimson' }, band: false, bandColor: 'navy' });

export function newState(name: string, look: PlayerLook = defaultLook(), now = Date.now()): SaveState {
  return {
    v: 1, savedAt: now, playTime: 0, chapter: 1,
    name, look,
    level: 1, xp: 0, gold: 150,
    elements: [], learned: [], loadout: [],
    talents: [], talentEq: [],
    weapon: 'training_kunai', weapons: ['training_kunai'],
    cos: { outfit: 'o_custom', back: 'b_none', acc: 'a_none' }, owned: ['o_custom', 'b_none', 'a_none'],
    items: { pill: 4, cpill: 2, charm: 3 },
    pets: [], petActive: null,
    allies: [], team: [],
    story: { done: [], flags: {} },
    quest: { scrolls: 0 },
    badges: [], rank: 'initiate',
    board: {}, notices: [],
    stats: { battles: 0, wins: 0, tamed: 0, jutsu: 0 },
    settings: { music: 0.45, sfx: 0.7, speed: 1, autoAllies: true, autoPet: true, flashes: true },
  };
}

// ---------------- save codes ----------------
// A save code is the save as JSON, UTF-8, then base64: exactly what the original game made.
export function exportCode(st: SaveState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(st));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function importCode(code: unknown, opts?: MigrateOptions): SaveState {
  const c = String(code).trim();
  if (!c || c.length > 300000) throw new Error('bad');
  const bin = atob(c);
  const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
  const st = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (!st || typeof st !== 'object' || !st.name || !st.look) throw new Error('bad');
  return migrate(st, opts);
}

// ---------------- cleaning a loaded save ----------------
// Every save that gets loaded is rebuilt here from scratch. Only known fields survive: ids must exist
// in the game data, numbers must be real numbers in range, and free text (names) is trimmed.
// So a hand-made save code can't sneak markup or junk into the game.
type Obj = Record<string, unknown>;
const own = (o: object) => (k: unknown): k is string => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const num = (v: unknown, def: number, lo: number, hi: number, int = true) => {
  let n = typeof v === 'number' ? v : def;
  if (!Number.isFinite(n)) n = def;
  if (int) n = Math.floor(n);
  return Math.min(hi, Math.max(lo, n));
};
const text = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '';
const pick = <T>(v: unknown, ok: (x: unknown) => boolean, def: T): T => ok(v) ? v as T : def;
const list = <T = string>(arr: unknown, ok: (x: unknown) => boolean, max: number): T[] => Array.isArray(arr) ? [...new Set(arr.filter(ok))].slice(0, max) as T[] : [];
const SAFE_ID = /^[a-z][a-z0-9_]{0,39}$/;
const safeId = (k: unknown): k is string => typeof k === 'string' && SAFE_ID.test(k);
const obj = (v: unknown): Obj => v && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {};

export function cleanLook(raw: unknown): PlayerLook {
  const L = obj(raw), c = obj(L.cloth), cloth = own(CLOTH_COLORS), hairStyle = (h: unknown) => (HAIR_STYLES as readonly unknown[]).includes(h);
  return {
    style: L.style === 1 ? 1 : 0,
    skin: num(L.skin, 1, 0, SKINS.length - 1),
    hair: pick(L.hair, hairStyle, 'spiky'),
    hairColor: pick(L.hairColor, own(HAIR_COLORS), 'black'),
    eyes: pick(L.eyes, own(EYE_COLORS), 'brown'),
    cloth: { main: pick(c.main, cloth, 'navy'), pants: pick(c.pants, cloth, 'black'), sash: pick(c.sash, cloth, 'crimson') },
    band: L.band === true,
    bandColor: pick(L.bandColor, cloth, 'navy'),
  };
}

export interface MigrateOptions { uid?: () => string; now?: () => number }

export function migrate(raw: unknown, opts: MigrateOptions = {}): SaveState {
  if (!raw || typeof raw !== 'object') throw new Error('bad save');
  const r = raw as Obj, newUid = opts.uid ?? (() => makeUid()), now = opts.now ?? Date.now;
  const base = newState('Ninja'), st = newState('Ninja');
  st.name = text(r.name, 12) || 'Ninja';
  st.look = cleanLook(r.look);
  st.savedAt = num(r.savedAt, now(), 0, 1e15);
  st.playTime = num(r.playTime, 0, 0, 1e12, false);
  st.chapter = num(r.chapter, 1, 1, 99);
  st.level = num(r.level, 1, 1, 100);
  st.xp = num(r.xp, 0, 0, 1e9);
  st.gold = num(r.gold, base.gold, 0, 1e9);

  st.elements = list<ElementId>(r.elements, e => (D.EL_ORDER as unknown[]).includes(e), 5);
  st.learned = list(r.learned, own(D.JUTSU), 500);
  st.loadout = list(r.loadout, own(D.JUTSU), 8);
  st.talents = list(r.talents, own(D.TALENTS), 20);
  st.talentEq = list(r.talentEq, t => st.talents.includes(t as string), 2);

  st.weapons = list(r.weapons, own(D.WEAPONS), 500);
  if (!st.weapons.includes('training_kunai')) st.weapons.unshift('training_kunai');
  st.weapon = pick(r.weapon, w => st.weapons.includes(w as string), 'training_kunai');

  st.owned = list(r.owned, own(D.COSMETICS), 500);
  const cos = obj(r.cos);
  for (const slot of ['outfit', 'back', 'acc'] as const) {
    const def = base.cos[slot];
    if (!st.owned.includes(def)) st.owned.push(def);
    st.cos[slot] = pick(cos[slot], id => st.owned.includes(id as string) && D.COSMETICS[id as string]!.slot === slot, def);
  }

  const items = obj(r.items);
  st.items = {};
  for (const k of Object.keys(D.ITEMS)) if (own(items)(k)) st.items[k] = num(items[k], 0, 0, 99999);

  // pets keep their ids where they can; a Map (not a plain object) so odd ids like "__proto__" are harmless
  const uids = new Set<string>(), uidMap = new Map<string, string>();
  st.pets = (Array.isArray(r.pets) ? r.pets : []).filter((p): p is Obj => !!p && typeof p === 'object' && own(D.PETS)((p as Obj).id)).slice(0, 300).map(p => {
    let id = typeof p.uid === 'string' && /^[a-z0-9]{1,16}$/.test(p.uid) ? p.uid : newUid();
    while (uids.has(id)) id = newUid();
    uids.add(id);
    if (typeof p.uid === 'string' && !uidMap.has(p.uid)) uidMap.set(p.uid, id);
    const petId = p.id as string;
    return { uid: id, id: petId, level: num(p.level, 1, 1, 100), xp: num(p.xp, 0, 0, 1e9), nick: text(p.nick, 14) || D.PETS[petId]!.name };
  });
  st.petActive = r.petActive == null ? null : ((typeof r.petActive === 'string' && uidMap.get(r.petActive)) || (st.pets[0] ? st.pets[0].uid : null));

  st.allies = list(r.allies, own(D.ALLIES), 20);
  st.team = list(r.team, a => st.allies.includes(a as string), 2);

  const story = obj(r.story), flags = obj(story.flags);
  st.story = { done: list(story.done, safeId, 1000), flags: {} };
  for (const k of Object.keys(flags)) {
    const v = flags[k];
    if (safeId(k) && (typeof v === 'boolean' || v === null || (typeof v === 'number' && Number.isFinite(v)) || safeId(v))) st.story.flags[k] = v as FlagValue;
  }
  st.quest = { scrolls: num(obj(r.quest).scrolls, 0, 0, 99) };

  const isRank = (x: unknown) => D.RANKS.some(rk => rk.id === x);
  st.badges = list(r.badges, isRank, 20);
  st.rank = pick(r.rank, isRank, 'initiate');

  const board = obj(r.board);
  st.board = {};
  for (const region of Object.keys(D.MISSIONS)) {
    const b = board[region], n = D.MISSIONS[region]!.length;
    if (Array.isArray(b) && b.length === 4 && b.every(i => Number.isInteger(i) && i >= 0 && i < n) && new Set(b).size === 4) st.board[region] = b.slice();
  }
  st.notices = (Array.isArray(r.notices) ? r.notices : []).filter((n): n is Obj => !!n && (n as Obj).t === 'jutsu' && own(D.JUTSU)((n as Obj).id)).slice(0, 200).map(n => ({ t: 'jutsu' as const, id: n.id as string }));

  const stats = obj(r.stats);
  for (const k of Object.keys(base.stats) as (keyof SaveState['stats'])[]) st.stats[k] = num(stats[k], 0, 0, 1e9);
  const set = obj(r.settings);
  st.settings = {
    music: num(set.music, base.settings.music, 0, 1, false),
    sfx: num(set.sfx, base.settings.sfx, 0, 1, false),
    speed: num(set.speed, 1, 1, 3),
    autoAllies: typeof set.autoAllies === 'boolean' ? set.autoAllies : true,
    // older saves had one switch for allies and pet together: keep what they picked
    autoPet: typeof set.autoPet === 'boolean' ? set.autoPet : (typeof set.autoAllies === 'boolean' ? set.autoAllies : true),
    // impact frames and bright flashes in battle (saves from before this setting get them on)
    flashes: typeof set.flashes === 'boolean' ? set.flashes : true,
  };
  return st;
}
