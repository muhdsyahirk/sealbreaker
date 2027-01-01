// ============================================================
// Running a fight on this computer: the shared battle engine decides, the battle view shows it.
// Same options as the original game's battles, so story chapters and menus work unchanged.
// ============================================================
import { D } from '../../shared/data';
import { Battle, type Action, type Result, type TameRecord } from '../../shared/battle/engine';
import { soloParty, type SoloOptions } from '../../shared/battle/setup';
import { rollRewards, applyRewards, applyUsage, petGoldBonus, type RewardOptions, type Drop } from '../../shared/battle/rewards';
import { playerLook, activePet, addPet, levelCap } from '../../shared/progress';
import type { PetSave } from '../../shared/save';
import { audio } from '../core/audio';
import { go, ui, wait, openModal, esc, fmt, $, $$, type Scene } from '../core/app';
import { iconImg } from '../gfx/icons';
import { S, save } from '../game';
import { BattleView } from './view';
import { gl } from '../gfx/glyphs';

export interface BattleConfig extends SoloOptions, RewardOptions {
  waves: { id: string; lv: number }[][];
  title?: string; bg?: string; music?: string;
  /** A line shown at the start instead of "Battle start!". */
  intro?: string | null;
  canTame?: boolean; canFlee?: boolean; tameTutorial?: boolean;
  noRewards?: boolean; noResults?: boolean;
  /** What a sparring partner says when they give up. */
  yieldLine?: string;
}
export interface BattleResult {
  result: Result; tamed: TameRecord[]; xp: number; gold: number; drops: Drop[];
  levels: number[]; jutsu: { id: string; name: string; el: string }[]; petUp?: boolean; newPets?: PetSave[];
  carry: Record<string, { hp: number; cp: number }>;
  choice?: 'retry' | 'retreat';
}

/** Run a fight as its own scene. Resolves when it is over (after Retry, if the player chose it). */
export async function runBattle(cfg: BattleConfig): Promise<BattleResult> {
  for (;;) {
    const res = await fightOnce(cfg);
    S().stats.battles++;
    if (res.result === 'lose' && res.choice === 'retry') continue;
    return res;
  }
}

async function fightOnce(cfg: BattleConfig): Promise<BattleResult> {
  const st = S(), me = 'p0';
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
  const b = new Battle({ waves: cfg.waves, host: me, bags: { [me]: { ...st.items } }, canTame: cfg.canTame, canFlee: cfg.canFlee, tameTutorial: cfg.tameTutorial }, soloParty(st, cfg, me), seed);
  const view = new BattleView({ bg: cfg.bg || 'training', title: cfg.title || 'Battle', waves: cfg.waves.length, looks: { [me]: playerLook(st) }, me, settings: st.settings });
  const scene: Scene = { enter() { view.mount(ui); audio.play(cfg.music || 'battle'); }, update: dt => view.update(dt), draw: c => view.draw(c), exit: () => view.destroy() };
  await go(scene);

  // fight!
  view.intro = cfg.intro || null;
  await view.enter(b.party());
  const start = b.start();
  view.canTameNow = b.canTame();
  const spawnsFirst = start.filter(e => e.t === 'spawn');
  await view.play(spawnsFirst); await view.play(start.filter(e => e.t !== 'spawn'));
  while (!b.result) {
    const u = b.beginTurn();
    await view.play(b.take());
    if (!u) continue;
    const set = st.settings;
    const manual = u.side === 'P' && !view.auto && (u.kind === 'player' || (u.kind === 'pet' ? set.autoPet === false : !set.autoAllies));
    let a: Action;
    if (manual) {
      a = await view.input({ unit: u, bag: b.bag(me), canTame: b.canTame(), canFlee: !!cfg.canFlee, ai: () => b.aiAction(u) });
      a = b.validate(u, a) || b.aiAction(u);
    } else { await view.wait(u.side === 'E' ? 380 : 260); a = b.aiAction(u); }
    b.act(a);
    view.canTameNow = b.canTame();
    await view.play(b.take());
  }
  return finish(b, view, cfg);
}

async function finish(b: Battle, view: BattleView, cfg: BattleConfig): Promise<BattleResult> {
  view.cancelInput();
  const st = S(), me = 'p0';
  applyUsage(st, b, me);
  const res: BattleResult = { result: b.result!, tamed: b.tamed, xp: 0, gold: 0, drops: [], levels: [], jutsu: [], carry: {} };
  for (const u of b.party()) res.carry[u.id] = { hp: u.dead ? 0.15 : u.hp / u.maxHP, cp: u.cp / Math.max(1, u.maxCP) };
  if (b.result === 'flee') { save(); audio.play('village'); return res; }
  if (b.result === 'lose') {
    save();
    audio.jingle('defeat');
    await wait(600);
    const m = openModal<'retry' | 'retreat'>('Defeated…', `<div class="col" style="gap:14px"><div style="font-size:18px">Your team has fallen. Regroup, train a little, and try again.</div>
      <div class="muted">Tip: hitting an enemy's <b class="el-wind">weakness</b> deals 50% more damage. Water beats Fire, Fire beats Wind, Wind beats Earth, Earth beats Lightning, and Lightning beats Water.</div>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-v="retreat">Retreat</button><button class="btn gold" data-v="retry">Retry</button></div></div>`, { cls: 'narrow', noClose: true, noBackdrop: true });
    $$('[data-v]', m.body).forEach(btn => btn.onclick = () => m.close(btn.dataset.v as 'retry' | 'retreat'));
    res.choice = (await m.done) || 'retreat';
    return res;
  }
  // victory
  audio.jingle('victory');
  await view.victory();
  if (b.yieldedUid) { const a = view.actor(b.yieldedUid); if (a) { const sp = view.speech(a, cfg.yieldLine || 'Enough! You win.'); await wait(1600); sp.remove(); } }
  st.stats.wins++;
  if (!cfg.noRewards) {
    const r = rollRewards(b, { level: st.level, petGold: petGoldBonus(st) }, cfg, true);
    const g = applyRewards(st, r);
    Object.assign(res, r, { levels: g.levels, jutsu: g.jutsu, petUp: g.petUp });
  }
  for (const t of b.tamed) if (t.owner === me) (res.newPets ||= []).push(addPet(st, t.id, t.level));
  save();
  await wait(900);
  if (!cfg.noResults) await showResults(res);
  return res;
}

function dropName(d: Drop) {
  if (d.type === 'item') return `${iconImg(D.ITEMS[d.id]!.icon, 2)} ${esc(D.ITEMS[d.id]!.name)}${d.n > 1 ? ' ×' + d.n : ''}`;
  if (d.type === 'weapon') return `<span class="r-${D.WEAPONS[d.id]!.rarity}">${gl('sword')} ${esc(D.WEAPONS[d.id]!.name)}</span>${d.dupe ? ' <span class="muted">(duplicate, sold for 200 gold)</span>' : ''}`;
  return `<span class="r-rare">${gl('spark')} ${esc(D.COSMETICS[d.id]!.name)}</span>${d.dupe ? ' <span class="muted">(owned)</span>' : ''}`;
}
export async function showResults(res: BattleResult, extra = '') {
  const st = S(), pet = activePet(st), cap = st.level >= levelCap(st);
  const body = `<div class="col" style="gap:10px">
    <div class="row" style="gap:24px;font:800 22px var(--display)"><span>+${fmt(res.xp)} XP</span><span class="gold-t"><span class="coin"></span> +${fmt(res.gold)}</span></div>
    <div><div class="row" style="justify-content:space-between"><span>Lv ${st.level | 0} ${esc(st.name)}</span><span class="muted small-t">${cap ? (st.level >= D.LEVEL_CAP ? 'Chapter 2 level cap' : 'Pass your rank exam to level up') : `${fmt(st.xp)} / ${fmt(D.xpNeeded(st.level))} XP`}</span></div>
    <div class="bar xp" style="height:12px"><i style="width:${cap ? 100 : st.xp / D.xpNeeded(st.level) * 100}%"></i></div></div>
    ${pet ? `<div class="muted small-t">${esc(pet.nick)} is Lv ${pet.level | 0}${res.petUp ? ` <b class="el-wind">(level up!)</b>` : ''}</div>` : ''}
    ${res.levels.length ? `<div class="lvup"><div class="big">LEVEL UP! Lv ${st.level | 0}</div></div>` : ''}
    ${res.jutsu.length ? `<div class="card hl">New jutsu available at the Academy: ${res.jutsu.map(j => `<b class="el-${j.el}">${esc(j.name)}</b>`).join(', ')}</div>` : ''}
    ${(res.newPets || []).map(p => `<div class="card hl"><b class="gold-t">New pet!</b> ${esc(D.PETS[p.id]!.name)} joined you (Lv ${p.level | 0}). Visit the Pet Den to set your active pet.</div>`).join('')}
    ${extra}
    ${res.drops.length ? `<div><div class="muted small-t">Loot</div><div class="col" style="gap:3px">${res.drops.map(d => `<div>${dropName(d)}</div>`).join('')}</div></div>` : ''}
    <div class="row" style="justify-content:flex-end"><button class="btn gold ok">Continue</button></div></div>`;
  if (res.levels.length) audio.sfx('levelup');
  const m = openModal('Victory!', body, { cls: 'narrow', noClose: true, noBackdrop: true });
  $('.ok', m.body).onclick = () => m.close(); setTimeout(() => ($('.ok', m.body) as HTMLButtonElement | null)?.focus(), 50);
  await m.done;
}
