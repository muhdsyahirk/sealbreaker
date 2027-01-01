// ============================================================
// World map and each region's job board, patrols and boss.
// ============================================================
import { D, type DropDef } from '../../shared/data';
import { refreshBoard, regionUnlocked, enemyLevelFor, getFlag, setFlag } from '../../shared/progress';
import { mathRng, randi, weighted } from '../../shared/rng';
import { audio } from '../core/audio';
import { ui, h, $, $$, go, toast, openModal, type Scene } from '../core/app';
import { gradedBackground, villageMode } from '../gfx/backgrounds';
import { S, save } from '../game';
import { runBattle } from '../battle/run';
import { hermitQuest, ironMonkFirst } from '../story/chapter1';
import { lotusQuest, lotusReady, bondQuest, bondReady } from '../story/chapter2';
import type { BattleResult } from '../battle/run';
import { endScene } from '../story/engine';
import { coin, roleName } from './common';
import { Village } from './village';
import { coop } from '../coop/net';
import { roomBadge } from '../coop/lobby';
import { BOSS_DROPS, type ContentReq } from '../../shared/coop';
import { gl } from '../gfx/glyphs';

export const WorldMap: Scene = {
  enter(openRegion) {
    audio.play('village');
    const st = S();
    const pins = [`<div class="map-pin here" data-v="1" style="left:400px;top:300px"><div class="dot"></div><div class="lbl">Tsukimori Village</div></div>`]
      .concat(Object.entries(D.REGIONS).map(([id, r]) => { const un = regionUnlocked(st, id); return `<div class="map-pin ${un ? '' : 'lock'}" data-r="${id}" style="left:${r.pos[0] * 2}px;top:${r.pos[1] * 2}px"><div class="dot"></div><div class="lbl">${un ? r.name : '???'}</div><div class="lr">${un ? `Lv ${r.lv[0]}–${r.lv[1]}` : 'Locked'}</div></div>`; }));
    const el = h(`<div style="position:absolute;inset:0">${pins.join('')}
      <div class="panel" style="position:absolute;left:14px;top:14px;padding:6px 14px"><h3>World Map</h3><div class="small-t muted">Choose where to go.</div></div>
      <div class="gold panel" style="position:absolute;right:14px;top:14px;padding:6px 14px;font:800 18px var(--display)">${coin(st.gold)} · Lv ${st.level | 0}</div></div>`);
    ui.appendChild(el);
    $('[data-v]', el).onclick = () => go(Village);
    $$('[data-r]', el).forEach(p => p.onclick = () => {
      if (!regionUnlocked(S(), p.dataset.r!)) { audio.sfx('error'); toast('Progress the story to unlock this region.'); return; }
      regionMenu(p.dataset.r!);
    });
    roomBadge();
    if (coop.inRoom) el.appendChild(h(`<div class="panel coop-map-hint">${coop.isHost ? 'Co-op room: every fight you pick here, your whole squad plays together.' : 'Co-op room: the host picks the fights. You\'ll join automatically.'}</div>`));
    if (typeof openRegion === 'string') setTimeout(() => regionMenu(openRegion), 60);
  },
  draw(c) { const m = c.getTransform(); c.drawImage(gradedBackground('map', 0.25, Math.hypot(m.a, m.b)), 0, 0, 960, 540); },
};

/** The Hermit's quest: Shadow Scrolls sometimes drop until you hold three. */
function scrollDrop(chance: number): DropDef[] {
  const st = S();
  if (!getFlag(st, 'hermit_hint') || getFlag(st, 'hermit_done') || (st.items.shadow_scroll || 0) >= 3) return [];
  return Math.random() < chance ? [{ type: 'item', id: 'shadow_scroll', n: 1, chance: 1 }] : [];
}

/** In a co-op room, the host's choice goes to the server and the whole squad fights it. Returns true if handled. */
function coopPick(m: { close(): void }, content: ContentReq) {
  if (!coop.inRoom) return false;
  if (!coop.isHost) { audio.sfx('error'); toast('In a co-op room, the host picks the fights.'); return true; }
  if (!coop.online) { audio.sfx('error'); toast('Not connected to the co-op server right now.'); return true; }
  m.close(); coop.send({ t: 'start', content }); toast('Starting the squad fight…');
  return true;
}

function regionMenu(id: string) {
  const r = D.REGIONS[id]!, st = S(), R = mathRng;
  const board = refreshBoard(st, id);
  const m = openModal(r.name, '', { cls: 'wide' });
  const hermitReady = id === 'bamboo' && getFlag(st, 'hermit_hint') && !getFlag(st, 'hermit_done') && (st.items.shadow_scroll || 0) >= 3;
  const lotusHere = id === 'frost' && lotusReady(st), bondHere = id === 'moon' && bondReady(st);
  // the Blood Lotus blooms for someone who wins on the peaks with death at their throat
  const nearDeath = (res: BattleResult) => { const p = res.carry.player; if (id === 'frost' && res.result === 'win' && p && p.hp > 0 && p.hp < 0.15 && st.story.done.includes('m14') && !getFlag(st, 'lotus_done') && !getFlag(st, 'lotus_sign')) { setFlag(st, 'lotus_sign', true); toast('A warm scent of flowers drifts over the snow…'); } };
  const bossDef = D.ENEMIES[r.boss]!, lvl = enemyLevelFor(st, id);
  const raid = D.RAIDS[id]!, raidDef = D.ENEMIES[raid.boss]!, raidOpen = !!getFlag(st, 'boss_' + id);
  const raidCard = `<div class="card"><div class="row"><b class="grow el-fire">${gl('swords')} Co-op Raid: ${raidOpen ? raidDef.name : '???'}</b><span class="small-t">Lv ${raid.lv}</span>${raidOpen && coop.isHost ? '<button class="btn small red" data-raid="1">Raid!</button>' : ''}</div>
    <div class="small-t muted">${!raidOpen ? `Beat ${bossDef.name} to unlock this region's co-op raid.` : raid.text + (coop.isHost ? '' : ' <b>Play it in a co-op room.</b>')}${getFlag(st, 'raid_' + id) ? ` <b class="el-wind">${gl('check')} Cleared</b>` : ''}</div></div>`;
  const body = h(`<div class="col" style="gap:10px;height:430px">
    <div class="row"><div class="muted grow">${r.desc}</div><span class="tag gold-t">Lv ${r.lv[0]}–${r.lv[1]}</span></div>
    ${st.level > r.lv[1] + 3 ? `<div class="card small-t">${gl('warn')} You've outgrown this region. Enemies here give less XP. Try a harder region!</div>` : st.level < r.lv[0] ? `<div class="card small-t el-fire">${gl('warn')} Danger: enemies here are stronger than you.</div>` : ''}
    <div class="grid2 grow scroll" style="align-content:start;padding-right:6px">
      ${board.map((mi, slot) => { const t = D.MISSIONS[id]![mi]!; return `<div class="card"><div class="row"><b class="grow">${t.name}</b><span class="gold-t">${gl('star', 13).repeat(t.stars)}<span class="dim">${gl('star', 13).repeat(3 - t.stars)}</span></span></div>
        <div class="small-t muted">${t.text}</div><div class="row small-t" style="margin-top:4px"><span>${t.waves.length} wave${t.waves.length > 1 ? 's' : ''} · ~Lv ${lvl}</span><span class="grow"></span><button class="btn small gold" data-m="${slot}">Go</button></div></div>`; }).join('')}
      <div class="card"><div class="row"><b class="grow">${gl('paw')} Patrol</b><button class="btn small green" data-p="1">Patrol</button></div><div class="small-t muted">Roam the region and meet wild creatures. Great for taming. Wild here: ${r.wild.map(([e]) => { const P = D.PETS[D.ENEMIES[e]!.tame!]!; return `${P.name} (${roleName(P.role)})`; }).join(', ')}.</div></div>
      <div class="card"><div class="row"><b class="grow el-fire">${gl('oni')} Boss: ${bossDef.name}</b><span class="small-t">Lv ${r.bossLv}</span><button class="btn small red" data-b="1">Challenge</button></div><div class="small-t muted">${id === 'ridge' && !getFlag(st, 'monk_done') ? 'Defeat him to learn a secret talent!' : 'Optional. Drops rare weapons and items.'}</div></div>
      ${raidCard}
      ${lotusHere ? `<div class="card hl"><div class="row"><b class="grow" style="color:#e0304a">${gl('spark')} A Red Flower in the Snow</b><button class="btn small gold" data-lotus="1">Approach</button></div><div class="small-t muted">A crimson lotus has opened where you nearly fell. Its petals are warm.</div></div>` : ''}
      ${bondHere ? `<div class="card hl"><div class="row"><b class="grow" style="color:#5ad8c0">${gl('paw')} The Spirit Grove</b><button class="btn small gold" data-bond="1">Follow</button></div><div class="small-t muted">Your partner tugs you toward a path behind the sanctum…</div></div>` : ''}
      ${hermitReady ? `<div class="card hl"><div class="row"><b class="grow el-shadow">${gl('scroll')} The Hermit's Trial</b><button class="btn small gold" data-h="1">Enter</button></div><div class="small-t muted">The three Shadow Scrolls are pulling you deeper into the grove…</div></div>` : ''}
    </div></div>`);
  m.body.appendChild(body);
  $$('[data-m]', body).forEach(b => b.onclick = async () => {
    const slot = +b.dataset.m!, t = D.MISSIONS[id]![board[slot]!]!;
    if (coopPick(m, { kind: 'mission', region: id, mission: board[slot]! })) return;
    m.close();
    const L = enemyLevelFor(st, id);
    const waves = t.waves.map(w => w.map(e => ({ id: e, lv: Math.max(1, L + randi(R, -1, 0)) })));
    const res = await runBattle({ title: t.name, bg: r.bg, waves, canFlee: true, xpMul: 1 + 0.1 * t.stars, goldMul: 1 + 0.15 * t.stars, bonusXp: Math.round((10 + L * 5) * t.stars * 0.6), drops: scrollDrop(id === 'bamboo' ? 0 : 0.22) });
    if (res.result === 'win') refreshBoard(st, id, slot);
    nearDeath(res); save(); go(WorldMap, id);
  });
  $('[data-p]', body).onclick = async () => {
    if (coopPick(m, { kind: 'patrol', region: id })) return;
    m.close();
    const n = weighted(R, [[1, 3], [2, 4], [3, 2]] as [number, number][]);
    const night = villageMode() === 'night';
    const list: { id: string; lv: number }[] = [];
    for (let i = 0; i < n; i++) {
      const L = enemyLevelFor(st, id);
      if (R() < (night ? 0.08 : 0.03) && !list.some(e => e.id === 'w_moon_hare')) list.push({ id: 'w_moon_hare', lv: L + 1 });
      else list.push({ id: R() < 0.65 ? weighted(R, r.wild) : weighted(R, r.pool), lv: L });
    }
    const pres = await runBattle({ title: 'Patrol: ' + r.name, bg: r.bg, waves: [list], canFlee: true, canTame: true, drops: scrollDrop(id === 'bamboo' ? 0 : 0.08), intro: list.some(e => e.id === 'w_moon_hare') ? `${gl('spark')} A <b class="gold-t">Moon Hare</b> appears! Incredibly rare!` : null });
    nearDeath(pres); save(); go(WorldMap, id);
  };
  $('[data-b]', body).onclick = async () => {
    if (coopPick(m, { kind: 'boss', region: id })) return;
    m.close();
    const first = r.boss === 'iron_monk' && !getFlag(st, 'monk_done');
    const res = await runBattle({ title: bossDef.name, bg: r.bg, music: 'boss', waves: [[{ id: r.boss, lv: r.bossLv }]], canFlee: true, canTame: false, drops: first ? [] : BOSS_DROPS[r.boss], xpMul: 1.2 });
    if (res.result === 'win') setFlag(st, 'boss_' + id, true); // unlocks this region's co-op raid
    if (res.result === 'win' && first) await ironMonkFirst();
    nearDeath(res); save(); go(WorldMap, id);
  };
  const rb = $('[data-raid]', body);
  if (rb) rb.onclick = () => { coopPick(m, { kind: 'raid', region: id }); };
  const hb = $('[data-h]', body);
  if (hb && coop.inRoom) hb.onclick = () => { toast('The Hermit\'s Trial is solo. Leave the co-op room first.'); };
  else
  if (hb) hb.onclick = async () => { m.close(); await hermitQuest(); save(); go(WorldMap, id); };
  const solo = (el: HTMLElement | null, run: () => Promise<boolean>) => { if (el) el.onclick = async () => { if (coop.inRoom) { toast('Hidden quests are solo. Leave the co-op room first.'); return; } m.close(); await run(); endScene(); save(); go(WorldMap, id); }; };
  solo($('[data-lotus]', body), lotusQuest); solo($('[data-bond]', body), bondQuest);
}
