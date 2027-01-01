import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { loadLegacy } from './legacy';
import { migrate } from '../src/shared/save';
import * as P from '../src/shared/progress';
import { D } from '../src/shared/data';

const dir = new URL('./fixtures/old-saves/', import.meta.url);
const saves = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const old = loadLegacy();
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
// the old code runs with today's tables, so these tests check the formulas and rules, not the content
for (const k of ['JUTSU', 'TALENTS', 'ALLIES', 'PETS', 'ENEMIES', 'WEAPONS', 'COSMETICS', 'ITEMS', 'REGIONS', 'STATUS', 'ES']) old.data[k] = clone((D as any)[k]);

describe('progression: new version = old version', () => {
  it('player looks and stats', () => {
    for (const raw of saves) for (const level of [1, 7, 23, 40]) {
      const st = migrate(raw); st.level = level; old.state = clone(st);
      expect(clone(P.playerLook(st))).toEqual(clone(old.playerLook(old.state)));
      expect(clone(P.playerLook(st, { noWeapon: true }))).toEqual(clone(old.playerLook(old.state, { noWeapon: true })));
      expect(clone(P.playerStats(st))).toEqual(clone(old.playerStats(old.state)));
      expect(P.availableJutsu(st).map(j => j.id)).toEqual(old.availableJutsu(old.state).map((j: any) => j.id));
      expect(P.talentSlots(st)).toBe(old.talentSlots(old.state));
    }
  });
  it('ally, pet and enemy stats at every level', () => {
    for (let L = 1; L <= 60; L++) {
      for (const id of Object.keys(D.ALLIES)) { expect(clone(P.allyStats(id, L))).toEqual(clone(old.allyStats(id, L))); expect(P.allySkills(id, L)).toEqual(old.allySkills(id, L)); }
      for (const id of Object.keys(D.PETS)) { const pet = { id, level: L }; expect(clone(P.petStats(pet))).toEqual(clone(old.petStats(pet))); expect(clone(P.petMoves(pet))).toEqual(clone(old.petMoves(pet))); }
      for (const e of Object.values(D.ENEMIES)) expect(clone(P.enemyStats(e, L))).toEqual(clone(old.enemyStats(e, L)));
    }
  });
  it('XP and pet XP gains', () => {
    for (const raw of saves) for (const amount of [0, 1, 55, 999, 25000, 400000]) {
      const st = migrate(raw); st.level = Math.min(st.level, 35); old.state = clone(st);
      old.data.LEVEL_CAP = P.levelCap(st); // ranks cap levels now: an Initiate stops at 40, an Adept at 60
      expect(clone(P.gainXP(st, amount))).toEqual(clone(old.gainXP(amount)));
      expect(clone(P.gainPetXP(st, amount))).toEqual(clone(old.gainPetXP(amount)));
      expect(clone(st)).toEqual(clone(old.state));
    }
  });
  it('items, gear, learning and flags', () => {
    const st = migrate(saves[0]); old.state = clone(st);
    P.addItem(st, 'tea', 2); old.addItem('tea', 2);
    expect(P.useItem(st, 'tea')).toBe(old.useItem('tea')); expect(P.useItem(st, 'nope')).toBe(old.useItem('nope'));
    P.giveWeapon(st, 'sunderflame'); old.giveWeapon('sunderflame'); P.giveCos(st, 'a_crown'); old.giveCos('a_crown');
    P.learn(st, 'water2'); old.learn('water2'); P.learn(st, 'water2'); old.learn('water2');
    P.setFlag(st, 'x_flag', 3); old.flag('x_flag', 3);
    expect(P.getFlag(st, 'x_flag')).toBe(old.flag('x_flag'));
    for (const id of Object.keys(D.REGIONS)) expect(P.regionUnlocked(st, id)).toBe(old.regionUnlocked(id));
    expect(clone(st)).toEqual(clone(old.state));
  });
});
