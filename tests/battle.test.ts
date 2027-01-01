import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { loadLegacyBattle } from './legacy-battle';
import { D } from '../src/shared/data';
import { migrate, type SaveState } from '../src/shared/save';
import { seeded, randi, pick, clamp, type Rng } from '../src/shared/rng';
import { addPet, levelCap } from '../src/shared/progress';
import { Battle, type BEvent, type BattleOptions } from '../src/shared/battle/engine';
import { soloParty, type SoloOptions } from '../src/shared/battle/setup';
import { rollRewards, applyRewards, applyUsage, petGoldBonus, type RewardOptions } from '../src/shared/battle/rewards';

const dir = new URL('./fixtures/old-saves/', import.meta.url);
const saves: SaveState[] = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => migrate(JSON.parse(readFileSync(new URL(f, dir), 'utf8')), { uid: (() => { let n = 0; return () => 'fx' + n++; })(), now: () => 1 }));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

// the old game only knew the Chapter 1 regions
const CH1_REGIONS = Object.keys(D.REGIONS).filter(id => D.REGIONS[id]!.lv[1] <= 40);

type Cfg = SoloOptions & RewardOptions & { waves: { id: string; lv: number }[][]; canTame?: boolean; tameTutorial?: boolean; canFlee?: boolean };

// A varied set of fights: missions, region bosses, raid bosses, story fights, the taming tutorial
function scenario(i: number): { save: SaveState; cfg: Cfg; label: string } {
  const g = seeded(7000 + i);
  const st = clone(pick(g, saves));
  const regions = CH1_REGIONS;
  const kind = pick(g, ['mission', 'mission', 'mission', 'boss', 'raid', 'story', 'tutorial', 'wild']);
  let cfg: Cfg = { waves: [] };
  const R = D.REGIONS[pick(g, regions)]!;
  if (kind === 'mission') {
    const region = pick(g, regions), r = D.REGIONS[region]!, m = pick(g, D.MISSIONS[region]!);
    st.level = randi(g, r.lv[0], r.lv[1]);
    cfg = { waves: m.waves.map(w => w.map(id => ({ id, lv: clamp(st.level + randi(g, -1, 1), r.lv[0], r.lv[1]) }))), xpMul: 1 + 0.1 * m.stars, goldMul: 1 + 0.15 * m.stars, bonusXp: m.stars * 10 };
  } else if (kind === 'boss') {
    st.level = clamp(R.bossLv - randi(g, 0, 5), 1, 40);
    cfg = { waves: [[{ id: R.boss, lv: R.bossLv }]], canTame: false, drops: [{ type: 'item', id: 'mooncharm', chance: 0.5 }, { type: 'weapon', id: 'viper_fang', chance: 0.3 }] };
  } else if (kind === 'raid') {
    const raid = D.RAIDS[pick(g, Object.keys(D.RAIDS).filter(k => CH1_REGIONS.includes(k)))]!;
    st.level = clamp(raid.lv + randi(g, -3, 2), 1, 40);
    cfg = { waves: [[{ id: raid.boss, lv: raid.lv }]], canTame: false, drops: raid.drops };
  } else if (kind === 'story') {
    const fights: [string[], number, Partial<Cfg>][] = [
      [['ren_spar'], 8, { solo: true }], [['daichi_rival'], 5, { solo: true, noPet: true }], [['hermit'], 34, {}], [['veil_crow'], 28, {}],
      [['ash_mask'], 42, { guests: ['gendo'], guestLv: 42, canTame: false, xpMul: 1.5 }], [['iron_monk'], 42, {}], [['cand_fire', 'cand_water'], 38, {}],
      [['dummy', 'dummy', 'dummy'], 1, { solo: true, guests: ['ren'], guestSkills: { ren: ['wind1', 'wind2'] } }], [['seal_wisp', 'seal_wisp'], 20, { guests: ['ren'] }],
    ];
    const [ids, lv, extra] = pick(g, fights);
    st.level = clamp(lv + randi(g, -4, 0), 1, 40);
    cfg = { waves: [ids.map(id => ({ id, lv }))], ...extra };
  } else if (kind === 'tutorial') {
    st.level = randi(g, 2, 5);
    cfg = { waves: [[{ id: pick(g, ['w_mossfrog', 'w_ember_kit']), lv: 2 }]], team: ['aoi'], noPet: true, xpMul: 1.5, tameTutorial: true };
    st.items.charm = randi(g, 0, 2); st.items.mooncharm = randi(g, 0, 1);
  } else {
    st.level = randi(g, R.lv[0], R.lv[1]);
    cfg = { waves: [[{ id: pick(g, R.wild)[0], lv: st.level }, { id: pick(g, R.pool)[0], lv: st.level }]] };
  }
  // vary the party
  const allies = ['aoi', 'daichi', 'kenji'];
  if (g() < 0.5 && !cfg.team) cfg.team = allies.filter(() => g() < 0.6).slice(0, 2);
  if (g() < 0.15) cfg.noPet = true;
  if (g() < 0.15) cfg.carry = { player: { hp: 0.3 + g() * 0.6, cp: g() }, aoi: { hp: 0.5, cp: 0.2 } };
  if (g() < 0.2) { st.items.pill = randi(g, 0, 5); st.items.tea = randi(g, 0, 3); }
  return { save: st, cfg, label: `#${i} ${kind} ${cfg.waves.map(w => w.map(e => e.id + '@' + e.lv).join('+')).join(' / ')} (Lv ${st.level})` };
}

function runNew(save: SaveState, cfg: Cfg, seed: number) {
  const st = clone(save);
  const opts: BattleOptions = { waves: cfg.waves, host: 'p0', bags: { p0: st.items }, canTame: cfg.canTame, tameTutorial: cfg.tameTutorial, canFlee: cfg.canFlee };
  const b = new Battle(opts, soloParty(st, cfg), seed);
  const events: BEvent[] = [...b.start()];
  while (!b.result && b.turn < 3000) { const u = b.beginTurn(); if (u) b.act(b.aiAction(u)); events.push(...b.take()); }
  applyUsage(st, b, 'p0');
  let rewards = null;
  if (b.result === 'win') {
    st.stats.wins++;
    rewards = rollRewards(b, { level: st.level, petGold: petGoldBonus(st) }, cfg, true);
    applyRewards(st, rewards);
    let n = 0;
    for (const t of b.tamed) if (t.owner === 'p0') addPet(st, t.id, t.level, 'L' + (n++).toString(36));
  }
  return { b, st, rewards, events };
}

// new pets get random ids in real play; the tests compare everything else about them
// `settings.flashes` is new in the rebuild (the old game had no such setting)
const sameIds = (st: any) => { const c = clone(st); if (c.settings) delete c.settings.flashes; for (const p of c.pets) if (p.uid.startsWith('L')) p.uid = 'new'; if (String(c.petActive).startsWith('L')) c.petActive = 'new'; return c; };
const unitView = (u: any) => ({ name: u.name, side: u.side, kind: u.kind, level: u.level, maxHP: u.maxHP, hp: u.hp, maxCP: u.maxCP, cp: u.cp, dead: u.dead, ct: u.ct, cds: u.cds, st: clone(u.st) });

// Chapter 2 added rules the old code doesn't have. A fight where one of them comes into play
// can't match the old code from that moment on, so it only has to end.
const NEW_FIELDS = ['vsBurn', 'teamCleanse', 'revive', 'rush', 'hpCost', 'desperate', 'cd0', 'secret'] as const;
const NEW_STATUS = ['exposed', 'fortify', 'pyre'];
const usesNewRules = (events: BEvent[], b: Battle) => b.units.some(u => u.tal && u.tal.length) || events.some(e =>
  (e.t === 'use' && NEW_FIELDS.some(f => (D.JUTSU[e.skill.id] as unknown as Record<string, unknown> | undefined)?.[f])) ||
  (e.t === 'status' && NEW_STATUS.includes(e.k)) || e.t === 'endure' || e.t === 'guard' || e.t === 'revive' || e.t === 'rush');

describe('battle engine = original battle code', () => {
  // both engines get today's jutsu, allies, talents and statuses
  const legacy = loadLegacyBattle({ JUTSU: D.JUTSU, STATUS: D.STATUS, TALENTS: D.TALENTS, ALLIES: D.ALLIES });
  const N = 400;
  it(`${N} fights play out identically`, async () => {
    const results: Record<string, number> = {}, stalemates: string[] = [], raged: string[] = [], newRules: string[] = [];
    for (let i = 0; i < N; i++) {
      const { save, cfg, label } = scenario(i);
      const seed = 100 + i * 7919;
      legacy.SB.data.LEVEL_CAP = levelCap(save); // ranks cap levels now: an Adept may pass Lv 40
      const old = await legacy.fight(save, clone(cfg), seeded(seed));
      const now = runNew(save, clone(cfg), seed);
      const ctx = `fight ${label}`;
      // a boss that rages (new rule, 2027-01-01) plays differently from the old code from then on,
      // so those fights only have to end
      if (now.events.some(e => e.t === 'status' && e.k === 'rage')) { expect(now.b.result, ctx).not.toBeNull(); raged.push(label); continue; }
      if (usesNewRules(now.events, now.b)) { expect(now.b.result, ctx).not.toBeNull(); newRules.push(label); continue; }
      expect(now.b.result, ctx).toBe(old.b.result);
      expect(now.b.turn, ctx).toBe(old.b.turn);
      expect(now.b.units.map(unitView), ctx).toEqual(old.b.units.map(unitView));
      expect(now.b.defeated, ctx).toEqual(old.b.defeated.map((e: any) => ({ id: e.edef.id, level: e.level, boss: !!e.boss })));
      expect(now.b.tamed, ctx).toEqual(old.b.tamed.map((t: any) => ({ ...t, owner: 'p0' })));
      expect(clone(now.b.carry()), ctx).toEqual(clone(old.res.carry));
      // a fight that never ends hits the test's 3000-turn cap; the old code would then count it as won
      if (!now.b.result) { stalemates.push(label); continue; }
      if (now.rewards) expect({ xp: now.rewards.xp, gold: now.rewards.gold, drops: now.rewards.drops }, ctx).toEqual({ xp: old.res.xp, gold: old.res.gold, drops: clone(old.res.drops) });
      expect(sameIds(now.st), ctx).toEqual(sameIds(old.state));
      results[now.b.result!] = (results[now.b.result!] || 0) + 1;
    }
    // sanity: the scenarios really cover wins and losses
    expect(results.win).toBeGreaterThan(50);
    expect(results.lose).toBeGreaterThan(10);
    expect(stalemates, 'fights that never end').toEqual([]);
    // most fights must still be compared move by move
    expect(N - raged.length - newRules.length, 'fights compared exactly').toBeGreaterThan(250);
    console.log(`fights: ${JSON.stringify(results)}; raged: ${raged.length}; with Chapter 2 rules: ${newRules.length}`);
  }, 120_000);
});

describe('battle events tell the whole story', () => {
  it('replaying the events gives the final HP of every fighter', () => {
    for (let i = 0; i < 60; i++) {
      const { save, cfg } = scenario(i);
      const { b, events } = runNew(save, cfg, 5 + i);
      const hp: Record<string, number> = {};
      for (const u of b.units.filter(u => u.side === 'P')) hp[u.uid] = u.maxHP; // start values come from the party
      const startHP = Object.fromEntries(soloParty(clone(save), cfg).map((p, k) => ['u' + k, p.hp ?? p.stats.hp]));
      Object.assign(hp, startHP);
      for (const e of events) {
        if (e.t === 'spawn') hp[e.u.uid] = e.u.hp;
        if (e.t === 'hit' || e.t === 'dot' || e.t === 'heal') hp[e.u] = e.hp;
      }
      for (const u of b.units) expect(hp[u.uid], `fight ${i} ${u.name}`).toBe(u.hp);
      expect(events.filter(e => e.t === 'end')).toHaveLength(b.result ? 1 : 0);
    }
  });
});

describe('checking player actions', () => {
  const make = (rng: Rng = seeded(1)) => {
    const st = clone(saves[0]!);
    const b = new Battle({ waves: [[{ id: 'w_mossfrog', lv: 30 }, { id: 'wild_boar', lv: 30 }]], host: 'p0', bags: { p0: { pill: 1, charm: 1 } }, canFlee: true }, soloParty(st, {}), 42);
    b.start();
    let u = b.beginTurn();
    while (!u || u.kind !== 'player') { if (u) b.act(b.aiAction(u)); u = b.beginTurn(); }
    void rng;
    return { b, u };
  };
  it('accepts real moves and rejects made-up ones', () => {
    const { b, u } = make();
    const foe = b.foes(u)[0]!, me = u.uid;
    foe.hp = foe.maxHP; // a healthy creature can't be tamed
    expect(b.validate(u, { type: 'skill', skill: 'strike', target: foe.uid })).toEqual({ type: 'skill', skill: 'strike', target: foe.uid });
    expect(b.validate(u, { type: 'skill', skill: u.skills[0]!.id, target: foe.uid })).not.toBeNull();
    expect(b.validate(u, { type: 'focus' })).toEqual({ type: 'focus' });
    expect(b.validate(u, { type: 'flee' })).toEqual({ type: 'flee' });
    expect(b.validate(u, { type: 'item', id: 'pill', target: me })).toEqual({ type: 'item', id: 'pill', target: me });
    for (const bad of [null, 'x', 42, {}, { type: 'skill', skill: 'fire7_nope', target: foe.uid }, { type: 'skill', skill: 'strike', target: me }, { type: 'skill', skill: 'strike' },
      { type: 'item', id: 'mooncharm', target: me }, { type: 'item', id: '__proto__' }, { type: 'item', id: 'charm', target: me }, { type: 'tame', charm: 'charm', target: foe.uid }, { type: 'tame', charm: 'pill', target: foe.uid }])
      expect(b.validate(u, bad), JSON.stringify(bad)).toBeNull();
  });
  it('a skill on cooldown or without enough chakra is refused', () => {
    const { b, u } = make();
    const s = u.skills.find(x => x.cd > 0)!;
    u.cds[s.id] = 2;
    expect(b.validate(u, { type: 'skill', skill: s.id, target: b.foes(u)[0]!.uid })).toBeNull();
    u.cds[s.id] = 0; u.cp = 0;
    if (s.cp > 0) expect(b.validate(u, { type: 'skill', skill: s.id, target: b.foes(u)[0]!.uid })).toBeNull();
  });
});

describe('bosses that rage', () => {
  it('the Iron Monk rages on his 30th turn, stops healing, and the fight always ends', () => {
    let ragedFights = 0;
    for (let i = 0; i < 40; i++) {
      const st = clone(saves[i % saves.length]!); st.level = 30 + (i % 8);
      const b = new Battle({ waves: [[{ id: 'iron_monk', lv: 42 }]], host: 'p0', bags: { p0: {} }, canTame: false }, soloParty(st, { team: ['aoi'] }), 900 + i);
      const ev: BEvent[] = [...b.start()];
      const monk = b.units.find(u => u.enemy === 'iron_monk')!;
      let healsAfter = 0;
      while (!b.result && b.turn < 3000) {
        const u = b.beginTurn();
        if (u) { const a = b.aiAction(u); if (u === monk && (monk.acts || 0) > 30 && a.type === 'skill' && ['heal_self', 'iron_skin'].includes(a.skill)) healsAfter++; b.act(a); }
        ev.push(...b.take());
      }
      expect(b.result, `fight ${i}`).not.toBeNull();
      expect(healsAfter).toBe(0);
      const rage = ev.findIndex(e => e.t === 'status' && e.k === 'rage');
      if ((monk.acts || 0) >= 30) { expect(rage, `fight ${i}`).toBeGreaterThan(-1); ragedFights++; }
      else expect(rage).toBe(-1);
    }
    expect(ragedFights, 'some of these long fights must reach the rage').toBeGreaterThan(0);
  });
});

describe('co-op rules', () => {
  it('pets act right after their owner, and on their own once the owner falls', () => {
    const st = clone(saves[0]!);
    const party = soloParty(st, { team: [] });
    const b = new Battle({ waves: [[{ id: 'raid_voidhide', lv: 38 }]], host: 'p0', bags: { p0: {} }, petsFollowOwner: true }, party, 99);
    b.start();
    const pl = b.ownerUnit('p0')!;
    const pet = b.units.find(u => u.kind === 'pet')!;
    const order: { kind: string; ownerAlive: boolean; petAlive: boolean }[] = [];
    while (!b.result && b.turn < 400) {
      const alive = !pl.dead, petAlive = !pet.dead, u = b.beginTurn();
      order.push({ kind: u ? u.kind : 'skip', ownerAlive: alive, petAlive });
      if (u) b.act(b.aiAction(u));
    }
    // while the owner lives, a pet never acts except straight after its owner's turn
    for (let i = 1; i < order.length; i++) if (order[i]!.kind === 'pet' && order[i]!.ownerAlive) expect(['player', 'skip']).toContain(order[i - 1]!.kind);
    // and every turn the owner takes is followed by the pet's
    for (let i = 0; i < order.length - 1; i++) if (order[i]!.kind === 'player' && order[i + 1]!.petAlive) expect(order[i + 1]!.kind).toBe('pet');
    expect(order.filter(k => k.kind === 'pet').length).toBeGreaterThan(3);
  });
  it('tougher enemies in co-op', () => {
    const st = clone(saves[0]!);
    const a = new Battle({ waves: [[{ id: 'wild_boar', lv: 20 }]], host: 'p0', bags: {} }, soloParty(st, {}), 1); a.start();
    const b = new Battle({ waves: [[{ id: 'wild_boar', lv: 20 }]], host: 'p0', bags: {}, enemyMul: { hp: 1.3, pow: 1.05 } }, soloParty(st, {}), 1); b.start();
    const ea = a.alive('E')[0]!, eb = b.alive('E')[0]!;
    expect(eb.maxHP).toBe(Math.round(ea.maxHP * 1.3));
    expect(eb.pow).toBe(Math.round(ea.pow * 1.05));
  });
  it('a battle can be saved mid-fight and resumed with the same outcome', () => {
    const st = clone(saves[1]!);
    const opts: BattleOptions = { waves: [[{ id: 'smuggler', lv: 20 }, { id: 'marsh_toad', lv: 20 }], [{ id: 'old_brine', lv: 22 }]], host: 'p0', bags: { p0: st.items } };
    const a = new Battle(opts, soloParty(st, {}), 2024); a.start();
    for (let k = 0; k < 9 && !a.result; k++) { const u = a.beginTurn(); if (u) a.act(a.aiAction(u)); }
    const b = Object.assign(Object.create(Battle.prototype), JSON.parse(JSON.stringify(a))) as Battle;
    const play = (x: Battle) => { while (!x.result && x.turn < 2000) { const u = x.beginTurn(); if (u) x.act(x.aiAction(u)); } return x; };
    play(a); play(b);
    expect(b.result).toBe(a.result); expect(b.turn).toBe(a.turn); expect(b.units).toEqual(a.units);
  });
});

describe('Chapter 2 rules', () => {
  const setup = (tal: string[], skills: string[] = []) => {
    const st = clone(saves[0]!); st.level = 50; st.talents = tal.slice(); st.talentEq = tal.slice(); st.loadout = skills;
    const b = new Battle({ waves: [[{ id: 'stone_sentinel', lv: 50 }]], host: 'p0', bags: { p0: {} } }, soloParty(st, { team: [], noPet: true }), 7);
    const ev = b.start();
    return { b, ev, me: b.ownerUnit('p0')! };
  };
  it('secret arts start on cooldown, and talents are in play', () => {
    const { b, ev, me } = setup(['shadow', 'iron']);
    expect(me.skills.filter(s => s.secret).map(s => s.id)).toEqual(['shadow1', 'shadow2', 'iron1', 'iron2']);
    expect(me.cds.shadow1).toBe(2); expect(me.cds.iron2).toBe(1);
    // Shadow Step: an afterimage is ready before the first blow
    expect(ev.some(e => e.t === 'status' && e.u === me.uid && e.k === 'clone')).toBe(true);
    void b;
  });
  it('Iron Body saves you from one knockout, once', () => {
    const { b, me } = setup(['iron']);
    const foe = b.alive('E')[0]!;
    const big = { ...foe.skills[0]!, mult: 50, nodge: true };
    removeClone(me);
    (b as any).hit(foe, me, big);
    expect(me.hp).toBe(1); expect(me.dead).toBe(false);
    (b as any).hit(foe, me, big);
    expect(me.dead).toBe(true);
  });
  it('black flame survives a cleanse; a blood price never knocks you out', () => {
    const { b, me } = setup(['lotus'], ['water3']);
    me.st.push({ t: 'pyre', turns: 3, v: 10, fresh: false }, { t: 'burn', turns: 3, v: 5, fresh: false });
    b.active = me.uid; me.cp = me.maxCP;
    b.act({ type: 'skill', skill: 'water3' });
    expect(me.st.map(x => x.t)).toContain('pyre');
    expect(me.st.map(x => x.t)).not.toContain('burn');
    me.hp = 3; me.cp = me.maxCP; me.cds = {}; b.active = me.uid;
    b.act({ type: 'skill', skill: 'lotus2' });
    expect(me.dead).toBe(false); expect(me.hp).toBeGreaterThanOrEqual(1);
  });
});
function removeClone(u: { st: { t: string }[] }) { u.st = u.st.filter(s => s.t !== 'clone'); }
