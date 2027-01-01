import { describe, it, expect } from 'vitest';
import { D } from '../src/shared/data';
import { loadLegacy } from './legacy';

// Chapter 2 adds a lot (regions, enemies, pets, gear) and reworks the jutsu, talents and level cap on
// purpose. Everything else from Chapter 1 must be exactly as the old version had it.
describe('Chapter 1 data is unchanged, apart from the Chapter 2 changes', () => {
  const old = loadLegacy().data;
  const tables = Object.keys(old).filter(k => typeof old[k] !== 'function');
  it('exports the same names', () => expect(Object.keys(D).sort()).toEqual(Object.keys(old).sort()));
  // reworked on purpose: every jutsu got its element's role, talents got secret arts, allies learn the
  // new jutsu, the cap rose to 60; bosses that rage (2027-01-01)
  const reworked = new Set(['JUTSU', 'TALENTS', 'ALLIES', 'LEVEL_CAP']);
  const intended = (k: string, t: any) => {
    if (k === 'ENEMIES') delete t.iron_monk.rage;
    return t;
  };
  for (const k of tables.filter(k => !reworked.has(k))) it(k, () => {
    const now = intended(k, JSON.parse(JSON.stringify((D as any)[k]))), was = JSON.parse(JSON.stringify(old[k]));
    if (Array.isArray(was)) expect(now).toEqual(was);
    // every old entry is still there, exactly the same; new entries are Chapter 2 content
    else for (const id of Object.keys(was)) expect(now[id], `${k}.${id}`).toEqual(was[id]);
  });
  it('every old jutsu still exists, with the same element and level', () => {
    for (const [id, j] of Object.entries<any>(old.JUTSU)) {
      if (/^(shadow|iron)\d$/.test(id)) continue; // talent jutsu were replaced by secret arts
      expect(D.JUTSU[id], id).toBeTruthy();
      expect([D.JUTSU[id]!.el, D.JUTSU[id]!.lvl], id).toEqual([j.el, j.lvl]);
    }
  });
  it('allies keep every old skill at the same level, and learn the new ones later', () => {
    for (const [id, a] of Object.entries<any>(old.ALLIES)) expect(D.ALLIES[id]!.skills.slice(0, a.skills.length), id).toEqual(a.skills);
  });
  it('every element has a basic attack and a jutsu at every Chapter 2 level', () => {
    for (const el of D.EL_ORDER) {
      const js = Object.values(D.JUTSU).filter(j => j.el === el);
      expect(js.find(j => j.lvl === 1 && j.mult && !j.cd), el).toBeTruthy();
      for (const L of [44, 50, 56]) expect(js.some(j => j.lvl === L), `${el} at ${L}`).toBe(true);
    }
  });
  it('each secret talent has a passive and two secret arts', () => {
    for (const t of Object.values(D.TALENTS)) {
      expect(t.jutsu, t.id).toHaveLength(2);
      for (const j of t.jutsu) expect(D.JUTSU[j]!.secret, j).toBe(true);
    }
  });
  it('formulas', () => {
    for (let L = 0; L <= 100; L++) { expect(D.xpNeeded(L)).toBe(old.xpNeeded(L)); expect(D.petXpNeeded(L)).toBe(old.petXpNeeded(L)); }
    for (const a of [...D.EL_ORDER, 'none', 'shadow']) for (const b of [...D.EL_ORDER, 'none']) expect(D.elMult(a, b)).toBe(old.elMult(a, b));
    for (const j of Object.values(D.JUTSU)) expect(D.jutsuPrice(j)).toBe(old.jutsuPrice(j));
  });
});
