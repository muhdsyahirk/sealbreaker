// XP, gold and loot after a fight. In co-op each player gets their own full rolls.
import { D, type DropDef } from '../data';
import type { SaveState } from '../save';
import { activePet, addItem, gainPetXP, gainXP, giveCos, giveWeapon } from '../progress';
import type { Battle } from './engine';

export type RewardDrop = Omit<DropDef, 'chance'> & { chance?: number };
export interface RewardOptions {
  xpMul?: number; goldMul?: number; bonusXp?: number; bonusGold?: number;
  /** Extra loot this fight can drop (boss treasure, raid gear, story items). No chance = always. */
  drops?: RewardDrop[];
  /** Co-op bonus, e.g. 1.1 for +10%. */
  bonus?: number;
}
export interface Drop { type: 'weapon' | 'cos' | 'item'; id: string; n: number; dupe?: boolean }
export interface Rewards { xp: number; gold: number; drops: Drop[] }

/** Roll one player's rewards. `isHost`: story items only go to the player whose story it is. */
export function rollRewards(b: Battle, who: { level: number; petGold: number }, o: RewardOptions, isHost: boolean): Rewards {
  const r: Rewards = { xp: 0, gold: 0, drops: [] };
  const counted = b.yielded ? [b.yielded] : b.defeated;
  for (const e of counted) {
    const def = D.ENEMIES[e.id]!;
    let xp = (10 + e.level * 5) * (def.xp || 1);
    const gold = (6 + e.level * 2.2) * (def.gold || 1);
    if (e.level < who.level - 5) xp *= 0.5;
    r.xp += xp; r.gold += gold;
    if (!e.boss) {
      if (b.r() < 0.07) r.drops.push({ type: 'item', id: 'pill', n: 1 });
      if (b.r() < 0.045) r.drops.push({ type: 'item', id: 'charm', n: 1 });
      if (b.r() < 0.035) r.drops.push({ type: 'item', id: 'cpill', n: 1 });
    }
  }
  const co = o.bonus || 1;
  r.xp = Math.round((r.xp * (o.xpMul || 1) + (o.bonusXp || 0)) * co);
  r.gold = Math.round((r.gold * (o.goldMul || 1) * (1 + who.petGold) + (o.bonusGold || 0)) * co);
  for (const d of o.drops || []) {
    if (!isHost && d.type === 'item' && D.ITEMS[d.id] && D.ITEMS[d.id]!.key) continue;
    if (b.r() < (d.chance == null ? 1 : d.chance)) r.drops.push({ type: d.type, id: d.id, n: d.n || 1 });
  }
  return r;
}

/** The gold bonus of a player's active pet (the Jade Tanuki finds coins). */
export const petGoldBonus = (st: SaveState) => { const p = activePet(st); return p && D.PETS[p.id]!.gold ? D.PETS[p.id]!.gold! : 0; };

/** Add rewards to a save. Duplicate weapons are sold for 200 gold; duplicate looks are skipped. */
export function applyRewards(st: SaveState, res: Rewards) {
  st.gold += res.gold;
  const g = gainXP(st, res.xp);
  const petUp = gainPetXP(st, Math.round(res.xp * 0.9));
  for (const d of res.drops) {
    if (d.type === 'item') addItem(st, d.id, d.n || 1);
    else if (d.type === 'weapon') { d.dupe = st.weapons.includes(d.id); if (d.dupe) st.gold += 200; else giveWeapon(st, d.id); }
    else if (d.type === 'cos') { d.dupe = st.owned.includes(d.id); if (!d.dupe) giveCos(st, d.id); }
  }
  return { levels: g.levels, jutsu: g.jutsu, petUp };
}

/** Write what a player spent during the fight (items, jutsu count) into their save. */
export function applyUsage(st: SaveState, b: Battle, owner: string) {
  for (const [id, n] of Object.entries(b.used[owner] || {})) st.items[id] = Math.max(0, (st.items[id] || 0) - n);
  st.stats.jutsu += b.jutsuCast[owner] || 0;
}
