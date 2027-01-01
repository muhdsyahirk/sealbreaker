import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { loadLegacy } from './legacy';
import { migrate, exportCode, importCode, newState, SAVE_KEY } from '../src/shared/save';
import { seeded, pick, randi } from '../src/shared/rng';
import { D } from '../src/shared/data';

const dir = new URL('./fixtures/old-saves/', import.meta.url);
const fixtures = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(readFileSync(new URL(f, dir), 'utf8'))] as const);
const NOW = 1_800_000_000_000;

// Both versions get the same fake clock and the same id generator, so their outputs can be compared.
function counterUid() { let n = 0; return () => 'z' + (n++).toString(36); }
let legacyUid = counterUid();
const old = loadLegacy(undefined, { SB: { uid: () => legacyUid() }, ctx: { Date: { now: () => NOW } } });
/** Settings the rebuild added on purpose (the old game never had them): checked, then left out of the comparison. */
function dropAdded(st: any) {
  if (st && typeof st === 'object' && st.settings) { expect(typeof st.settings.flashes).toBe('boolean'); delete st.settings.flashes; }
  return st;
}
const both = (raw: unknown) => {
  legacyUid = counterUid();
  let a: unknown, b: unknown;
  try { a = JSON.parse(JSON.stringify(old.migrate(raw))); } catch (e) { a = 'throws'; }
  try { b = dropAdded(JSON.parse(JSON.stringify(migrate(raw, { uid: counterUid(), now: () => NOW })))); } catch (e) { b = 'throws'; }
  return [a, b];
};

describe('loading saves: new version = old version', () => {
  it('uses the same storage key', () => expect(SAVE_KEY).toBe('sealbreaker.save.v1'));
  for (const [name, raw] of fixtures) it(`real save: ${name}`, () => { const [a, b] = both(raw); expect(b).toEqual(a); });

  it('2000 mangled saves', () => {
    const rng = seeded(1234);
    const junk: unknown[] = [null, undefined, true, false, 0, -1, 1e20, NaN, Infinity, -Infinity, 3.7, '', 'x', '<img src=x onerror=alert(1)>', '\u0000name\u001f', [], {}, [1, 2], { a: 1 },
      'fire', 'water', 'wind', 'nope', 'water1', 'fire7', 'shadow', 'iron', 'ember_kit', 'aoi', 'kenji', 'o_adept', 'a_crown', 'pill', 'mooncharm', 'adept', 'initiate', 'bamboo', 'spiky', 'hood', 'navy', 'gold', 'teal',
      ['fire', 'fire', 'lightning', 'x'], ['water1', 'water1', 'bad', 7], [{ uid: 'aaa', id: 'ember_kit', level: 500, xp: -3, nick: '<b>x</b>' }, { uid: 'aaa', id: 'gale_fox' }, { id: 'nope' }, null, { uid: 'BAD ID', id: 'moon_hare', nick: 42 }],
      { outfit: 'o_adept', back: 'a_crown', acc: 'a_crown' }, { pill: 5, nope: 3, cpill: -2, charm: 1e12 }, { done: ['m1', 'BAD', 'm2', 3], flags: { ok: true, n: 3, s: 'safe_id', bad: { x: 1 }, 'Bad Key': true, inf: Infinity } },
      { bamboo: [0, 1, 2, 3], marsh: [0, 0, 1, 2], ridge: [9, 1, 2, 3], caverns: [0, 1, 2] }, [{ t: 'jutsu', id: 'fire1' }, { t: 'x', id: 'fire1' }, { t: 'jutsu', id: 'nope' }],
      { music: 2, sfx: -1, speed: 9, autoAllies: 'yes', autoPet: false }, { music: 0.2, autoAllies: false }, { skin: 99, hair: 'hood', hairColor: 'nope', eyes: 'red', cloth: { main: 'navy', pants: 'nope' }, band: 'true', style: 1 }];
    const keys = Object.keys(fixtures[0]![1]);
    for (let i = 0; i < 2000; i++) {
      const base = JSON.parse(JSON.stringify(pick(rng, fixtures)[1]));
      const n = randi(rng, 1, 6);
      for (let k = 0; k < n; k++) base[pick(rng, keys)] = JSON.parse(JSON.stringify(pick(rng, junk) ?? null));
      if (rng() < 0.3) base.petActive = pick(rng, ['aaa', 'hpet1', 'qu9g2th', 'zzz', 5, null, undefined]);
      const [a, b] = both(base);
      expect(b, `case ${i}`).toEqual(a);
    }
  });

  it('non-objects are rejected the same way', () => {
    for (const raw of [null, undefined, 0, 'save', true]) { const [a, b] = both(raw); expect(a).toBe('throws'); expect(b).toBe('throws'); }
  });

  it('deliberate fix: a pet id like "__proto__" can no longer confuse the active pet', () => {
    for (const bad of ['__proto__', 'constructor', 'toString']) {
      const st = migrate({ ...fixtures[0]![1], petActive: bad });
      expect(typeof st.petActive).toBe('string');
    }
  });
});

describe('save codes', () => {
  it('a code from the old game loads in the new one', () => {
    for (const [, raw] of fixtures) {
      old.state = old.migrate(raw);
      const code = old.exportCode();
      expect(importCode(code, { uid: counterUid(), now: () => NOW })).toEqual(migrate(raw, { uid: counterUid(), now: () => NOW }));
      expect(exportCode(old.state)).toBe(code); // and the new game makes byte-identical codes
    }
  });
  it('names with any characters survive a round trip', () => {
    const st = newState('Hana 花 ✨', undefined, NOW);
    expect(importCode(exportCode(st)).name).toBe('Hana 花 ✨');
  });
  it('rejects junk codes', () => {
    for (const c of ['', 'not base64!!', btoa('{}'), btoa('[1,2]'), 'x'.repeat(300001)]) expect(() => importCode(c)).toThrow();
  });
});
