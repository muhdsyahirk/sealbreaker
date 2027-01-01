// ============================================================
// Tsukimori Village and everything you can open from it.
// ============================================================
import { D } from '../../shared/data';
import { exportCode } from '../../shared/save';
import { describeSkill } from '../../shared/describe';
import { playerLook, playerStats, allyStats, allySkills, petStats, activePet, addItem, giveWeapon, giveCos, learn, talentSlots, storyDone, getFlag, levelCap } from '../../shared/progress';
import { audio } from '../core/audio';
import { ui, h, esc, fmt, $, $$, go, toast, confirm, info, openModal, time, scene, type Scene } from '../core/app';
import { gradedBackground, villageMode, SPOTS } from '../gfx/backgrounds';
import { Ambient } from '../gfx/ambient';
import { ninjaArt } from '../gfx/ninja';
import { creatureArt, restCPose } from '../gfx/creatures';
import { stance, cstance } from '../gfx/poses';
import { portraitImg, figureImg, creatureImg } from '../gfx/figures';
import { iconImg } from '../gfx/icons';
import { S, save, wipeSave, cloud } from '../game';
import { CAST } from '../story/engine';
import { STORY, nextStory, runStory } from '../story/chapter1';
import { lotusReady, bondHintReady, bondReady } from '../story/chapter2';
import { coin, elTag, elName, roleLine, roleName } from './common';
import { WorldMap } from './map';
import { coopMenu, roomBadge, refreshBadge } from '../coop/lobby';
import { coop } from '../coop/net';
import { Title } from './title';
import { gl } from '../gfx/glyphs';

// ---------------------------------------------------------------- the village square
const amb = new Ambient();
let bgName = 'village_day';
export const Village: Scene = {
  enter() {
    bgName = 'village_' + villageMode();
    amb.set(bgName);
    const st = S();
    audio.setVolume('music', st.settings.music); audio.setVolume('sfx', st.settings.sfx);
    audio.play('village');
    renderVillage();
    roomBadge();
    void coop.resume().then(ok => { if (ok) { toast('Back in co-op room <b>' + coop.code + '</b>'); refreshBadge(); } });
    // a brand new game continues straight into the first mission
    if (!st.story.done.includes('m1')) setTimeout(async () => { if (await runStory('m1')) go(Village); }, 100);
  },
  update(dt) { amb.update(dt); },
  draw(c) {
    const m = c.getTransform();
    c.drawImage(gradedBackground(bgName, 0.55, Math.hypot(m.a, m.b)), 0, 0, 960, 540);
    const st = S(); if (!st) return;
    const shadow = (x: number, y: number, w: number) => { c.globalAlpha = 0.28; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y + 2, w, 6, 0, 0, 6.283); c.fill(); c.globalAlpha = 1; };
    const H = 84;
    // your allies hang around the plaza, your pet next to you
    st.team.forEach((id, i) => {
      const a = D.ALLIES[id]; if (!a) return;
      const [x, y] = ([[584, 394], [404, 450]] as const)[i]!;
      shadow(x, y, 24); ninjaArt(a.look).draw(c, x, y, H, stance(time, i + 1, true), true);
    });
    const pet = activePet(st);
    if (pet) {
      const sp = D.PETS[pet.id]!.sp, art = creatureArt(sp), k = 0.2;
      shadow(468, 470, 20); art.draw(c, 468, 470, k, art.flies ? cstance(time, 3, true) : { ...restCPose(), y: Math.sin(time / 300) * 2 }, true);
    }
    shadow(520, 450, 24); ninjaArt(playerLook(st)).draw(c, 520, 450, H, stance(time, 0, true), false);
    amb.draw(c);
  },
};
const rerender = () => { if (scene === Village) renderVillage(); };
function renderVillage() {
  const st = S();
  ui.innerHTML = '';
  const next = nextStory(), storyReady = !!next && st.level >= next.lvl, jutsuNew = st.notices.some(n => n.t === 'jutsu');
  const hs = Object.entries(SPOTS).map(([k, s]) => `<div class="hot" data-s="${k}" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px">
      <div class="sign">${s.label}${(k === 'hall' && storyReady) || (k === 'academy' && jutsuNew) ? '<div class="bang">!</div>' : ''}</div></div>`).join('');
  const cap = st.level >= levelCap(st), xpPct = cap ? 100 : st.xp / D.xpNeeded(st.level) * 100;
  const look = playerLook(st);
  const el = h(`<div style="position:absolute;inset:0">${hs}
    <div class="hud">
      <div class="me panel">${portraitImg(look, 56, '')}
        <div class="col" style="gap:3px;min-width:200px"><div class="row" style="justify-content:space-between"><span class="lv">${esc(st.name)}</span><span class="tag gold-t">${D.RANKS.find(r => r.id === st.rank)!.name}</span></div>
        <div class="row small-t" style="gap:10px"><b>Lv ${st.level | 0}</b>${st.elements.map(e => `<span class="el-${e}">${elName(e)}</span>`).join(' ')}</div>
        <div class="bar xp" title="XP"><i style="width:${xpPct}%"></i><b>${cap ? (st.level >= D.LEVEL_CAP ? 'MAX (Ch.2)' : 'RANK EXAM') : fmt(st.xp) + ' / ' + fmt(D.xpNeeded(st.level))}</b></div></div></div>
      <div class="gold panel">${coin(st.gold)}</div>
      <div class="grow"></div>
      ${next ? `<div class="panel" style="padding:6px 12px;max-width:330px"><div class="small-t muted">Next story mission</div><div style="font:700 16px var(--display)">${esc(next.name)} ${storyReady ? '<span class="el-wind">· ready at the Mission Hall!</span>' : `<span class="muted">· Lv ${next.lvl}</span>`}</div></div>` : ''}
    </div>
    <div class="hud-menu">
      <button class="btn" data-m="ninja">Ninja</button><button class="btn" data-m="team">Team</button><button class="btn" data-m="bag">Bag</button><button class="btn" data-m="coop">${gl('people')} Co-op</button><button class="btn" data-m="settings" aria-label="Settings">${gl('gear', 18)}</button>
    </div></div>`);
  ui.appendChild(el);
  $$('.hot', el).forEach(x => x.onclick = () => visit(x.dataset.s!));
  const menus: Record<string, () => void> = { ninja: () => ninjaMenu(), team: teamMenu, bag: bagMenu, coop: () => { coopMenu(); }, settings: settingsMenu };
  $$('[data-m]', el).forEach(b => b.onclick = () => menus[b.dataset.m!]!());
}
function visit(k: string) {
  if (k === 'gate') { go(WorldMap); return; }
  ({ academy: academyMenu, hall: missionHall, shop: shopMenu, tailor: tailorMenu, petden: petDen, shrine: shrineVisit } as Record<string, () => void>)[k]!();
}

function shrineVisit() {
  const t = !storyDone(S(), 'm5') ? 'A rope barrier blocks the stone steps. A sign reads: <i>"By order of the Elders, no entry after dark."</i><br><br>For a moment you think you hear a heartbeat coming from the hill.'
    : getFlag(S(), 'ch2_done') ? 'Wardens line the steps, two by two. The violet light never goes out now. In nine days, the moon goes dark.<br><br><b class="gold-t">Chapter 3</b> continues this story…'
    : getFlag(S(), 'ch1_done') ? 'The Moonwell\'s crack is wide open now, and violet light spills up the steps. Moon Wardens in fox masks stand guard day and night.'
      : 'The violet crack in the Moonwell pulses faintly, slow and steady, like something breathing in its sleep.';
  info('Moonwell Shrine', `<div style="font-size:17px">${t}</div>`);
}

// ---------------------------------------------------------------- mission hall
function missionHall() {
  const st = S();
  const m = openModal('Mission Hall', '', { cls: 'wide' });
  const scrolls = st.items.shadow_scroll || 0, hidden: string[] = [];
  if (getFlag(st, 'hermit_hint') && !getFlag(st, 'hermit_done') && !st.talents.includes('shadow')) hidden.push(`<div class="card ${scrolls >= 3 ? 'hl' : ''}"><div class="row"><b class="el-shadow grow">${gl('scroll')} The Hermit's Scrolls</b><span class="small-t">${Math.min(3, scrolls)}/3 Shadow Scrolls</span></div>
    <div class="small-t muted">${scrolls >= 3 ? 'All three scrolls are humming. The Hermit waits in the <b>Bamboo Grove</b>.' : 'Shadow Scrolls sometimes turn up after missions in the Marsh, Caverns and Ridge.'}</div></div>`);
  if (storyDone(st, 'm10') && !getFlag(st, 'monk_done') && !st.talents.includes('iron')) hidden.push(`<div class="card"><b class="el-iron">${gl('peak')} The Iron Monk</b><div class="small-t muted">A legendary fighter trains at the summit of <b>Ashen Ridge</b> (optional boss, Lv 42). Defeat him to learn his secret talent.</div></div>`);
  if (storyDone(st, 'm14') && !getFlag(st, 'lotus_done') && !st.talents.includes('lotus')) hidden.push(`<div class="card ${lotusReady(st) ? 'hl' : ''}"><b style="color:#e0304a">${gl('spark')} A Red Flower in the Snow</b><div class="small-t muted">${lotusReady(st) ? 'A crimson lotus has bloomed where you nearly fell. Find it in the <b>Frostveil Peaks</b>.' : 'Climbers whisper about a crimson lotus on the peaks. It blooms only for someone who wins a fight there with death at their throat.'}</div></div>`);
  if (bondHintReady(st)) hidden.push(`<div class="card ${bondReady(st) ? 'hl' : ''}"><b style="color:#5ad8c0">${gl('paw')} The Keeper's Tale</b><div class="small-t muted">${bondReady(st) ? 'Your partner is restless. It wants to show you something behind the sanctum of the <b>Moonfall Ruins</b>.' : 'The Pet Den keeper tells of an old spirit grove in Moonfall, that only opens for a strong partner (Lv 48+) and a ninja who has befriended many kinds of creatures (6 species).'}</div></div>`);
  const body = h(`<div class="grid2" style="gap:14px;height:420px">
    <div class="col scroll" style="padding-right:6px">
      <div class="row">${portraitImg(CAST.ume!.look!, 52)}<div class="muted">“Story missions move the plot forward. Repeatable jobs are posted in each region. Leave through the <b>Village Gate</b>.”</div></div>
      <h3>Story</h3>
      <div class="list">${STORY.map((s, i) => {
        const done = storyDone(st, s.id), prevDone = i === 0 || storyDone(st, STORY[i - 1]!.id), ok = prevDone && st.level >= s.lvl;
        if (!prevDone && !done) return `<div class="card lock"><b>???</b> <span class="small-t muted">· Lv ${s.lvl}</span></div>`;
        return `<div class="card ${!done && ok ? 'hl' : ''} ${done || ok ? '' : 'lock'}"><div class="row"><b class="grow">${i + 1}. ${esc(s.name)}</b>${done ? `<span class="el-wind">${gl('check')} Done</span>` : ok ? `<button class="btn small gold" data-s="${s.id}">Start</button>` : `<span class="small-t muted">Requires Lv ${s.lvl}</span>`}</div>
          <div class="small-t muted">${esc(s.blurb)}</div></div>`;
      }).join('')}</div>
    </div>
    <div class="col scroll"><h3>Hidden Quests</h3>${hidden.length ? hidden.join('') : '<div class="muted small-t">None yet… keep your ears open.</div>'}
      <h3 style="margin-top:8px">Tips</h3>
      <div class="card small-t">${gl('up')} Gain levels by doing missions in the regions. Each region has its own level range.</div>
      <div class="card small-t">${gl('paw')} Use <b>Patrol</b> in a region to find wild creatures to tame. Some are very rare!</div>
      <div class="card small-t">${gl('oni')} Every region has an optional <b>boss</b> with rare weapons and outfits.</div>
      <div class="card small-t">${gl('moon')} Rumor has it a <b>Moon Hare</b> shows up on patrols more often at night (real time!).</div>
    </div></div>`);
  m.body.appendChild(body);
  $$('[data-s]', body).forEach(b => b.onclick = async () => {
    if (coop.inRoom) { toast('Story missions are solo. Leave the co-op room first (tap the room badge).'); return; }
    m.close(); const ok = await runStory(b.dataset.s!); go(Village); if (ok) toast('Story mission complete!'); });
}

// ---------------------------------------------------------------- academy
function academyMenu() {
  const m = openModal('Academy: Learn Jutsu', '', { cls: 'wide' });
  const draw = () => {
    const st = S(), els = st.elements;
    m.body.innerHTML = '';
    const body = h(`<div class="col" style="gap:10px;height:430px">
      <div class="row">${portraitImg(CAST.ren!.look!, 52)}<div class="muted grow">“New techniques open up as you level. Each costs gold to master. Equip up to 8 in the <b>Ninja</b> menu.”</div>${coin(st.gold)}</div>
      <div class="grid${Math.min(3, els.length)} scroll grow" style="padding-right:6px;align-items:start">${els.map(e => `<div class="col" style="gap:6px"><h3 class="el-${e}">${iconImg(e, 3)} ${elName(e)}</h3>
        ${Object.values(D.JUTSU).filter(j => j.el === e).map(j => {
          const learned = st.learned.includes(j.id), lvOk = st.level >= j.lvl, price = D.jutsuPrice(j);
          return `<div class="card ${learned ? '' : lvOk ? 'hl' : 'lock'}" style="padding:7px 9px"><div class="row"><b class="grow">${j.name}</b><span class="small-t muted">Lv ${j.lvl}</span></div>
            <div class="small-t muted">${j.desc}</div><div class="row small-t" style="margin-top:3px"><span style="color:var(--blue)">${j.cp} CP</span><span class="muted">CD ${j.cd}</span><span class="grow"></span>
            ${learned ? `<span class="el-wind">${gl('check')} Learned</span>` : lvOk ? `<button class="btn tiny gold" data-j="${j.id}" ${st.gold < price ? 'disabled' : ''}>Learn ${price ? '· ' + fmt(price) : '(free)'}</button>` : ''}</div></div>`;
        }).join('')}</div>`).join('')}</div></div>`);
    m.body.appendChild(body);
    $$('[data-j]', body).forEach(b => b.onclick = () => {
      const j = D.JUTSU[b.dataset.j!]!, price = D.jutsuPrice(j);
      if (st.gold < price) return;
      st.gold -= price; learn(st, j.id); audio.sfx('learn'); save();
      toast(`Learned <b class="el-${j.el}">${j.name}</b>!${st.loadout.includes(j.id) ? ' (equipped)' : ' Equip it in the Ninja menu.'}`);
      draw();
    });
  };
  draw();
  m.done.then(rerender);
}

// ---------------------------------------------------------------- smithy
function shopMenu() {
  const m = openModal('Smithy & Goods', '', { cls: 'wide' });
  let tab = 'weapons';
  const draw = () => {
    const st = S(), look = playerLook(st);
    const weapons = Object.entries(D.WEAPONS).filter(([, w]) => (w.price || 0) > 0).sort((a, b) => a[1].lvl - b[1].lvl);
    const items = Object.entries(D.ITEMS).filter(([, it]) => it.price > 0);
    m.body.innerHTML = '';
    const body = h(`<div class="col" style="gap:8px;height:430px">
      <div class="row">${portraitImg(CAST.tama!.look!, 52)}<div class="muted grow">“Sharp steel, fresh pills, and charms that the critters can't resist. No haggling!”</div>${coin(st.gold)}</div>
      <div class="tabs"><button class="btn small ${tab === 'weapons' ? 'sel' : ''}" data-t="weapons">Weapons</button><button class="btn small ${tab === 'items' ? 'sel' : ''}" data-t="items">Items & Charms</button></div>
      <div class="grid2 scroll grow" style="padding-right:6px;align-content:start">${tab === 'weapons' ? weapons.map(([id, w]) => {
        const own = st.weapons.includes(id), lvOk = st.level >= w.lvl;
        return `<div class="card ${own || lvOk ? '' : 'lock'} row"><div class="sprite-box" style="width:72px;height:72px">${figureImg({ ...look, weapon: w.shape, weaponColor: w.color }, 70)}</div>
          <div class="grow"><b class="r-${w.rarity}">${w.name}</b> <span class="small-t muted">Lv ${w.lvl}</span><div class="small-t">+${w.dmg} damage${w.desc ? ' · ' + w.desc : ''}</div></div>
          ${own ? '<span class="el-wind small-t">Owned</span>' : lvOk ? `<button class="btn small gold" data-w="${id}" ${st.gold < w.price! ? 'disabled' : ''}>${fmt(w.price!)}</button>` : `<span class="small-t muted">Lv ${w.lvl}</span>`}</div>`;
      }).join('') : items.map(([id, it]) => {
        const lvOk = !it.lvl || st.level >= it.lvl;
        return `<div class="card row ${lvOk ? '' : 'lock'}">${iconImg(it.icon, 4)}<div class="grow"><b>${it.name}</b> <span class="small-t muted">×${st.items[id]! | 0}</span><div class="small-t muted">${it.desc}</div></div>
          ${lvOk ? `<div class="col" style="gap:3px"><button class="btn tiny gold" data-i="${id}" data-n="1" ${st.gold < it.price ? 'disabled' : ''}>${fmt(it.price)}</button><button class="btn tiny" data-i="${id}" data-n="5" ${st.gold < it.price * 5 ? 'disabled' : ''}>×5 ${fmt(it.price * 5)}</button></div>` : `<span class="small-t muted">Lv ${it.lvl}</span>`}</div>`;
      }).join('')}</div></div>`);
    m.body.appendChild(body);
    $$('[data-t]', body).forEach(b => b.onclick = () => { tab = b.dataset.t!; draw(); });
    $$('[data-w]', body).forEach(b => b.onclick = async () => {
      const id = b.dataset.w!, w = D.WEAPONS[id]!; if (st.gold < w.price!) return;
      st.gold -= w.price!; giveWeapon(st, id); audio.sfx('coin');
      if (await confirm(`Bought <b class="r-${w.rarity}">${w.name}</b>! Equip it now?`, 'Equip', 'Later')) st.weapon = id;
      save(); draw();
    });
    $$('[data-i]', body).forEach(b => b.onclick = () => {
      const id = b.dataset.i!, it = D.ITEMS[id]!, n = +b.dataset.n!; if (st.gold < it.price * n) return;
      st.gold -= it.price * n; addItem(st, id, n); audio.sfx('coin'); save(); draw();
    });
  };
  draw();
  m.done.then(rerender);
}

// ---------------------------------------------------------------- tailor
function tailorMenu() {
  const m = openModal('Mei\'s Tailor', '', { cls: 'wide' });
  let tab: 'outfit' | 'back' | 'acc' = 'outfit';
  const draw = () => {
    const st = S();
    const list = Object.entries(D.COSMETICS).filter(([, c]) => c.slot === tab && (c.price || 0) > 0 && !c.drop);
    m.body.innerHTML = '';
    const body = h(`<div class="col" style="gap:8px;height:430px">
      <div class="row">${portraitImg(CAST.mei!.look!, 52)}<div class="muted grow">“Looking sharp is half of being a ninja! The other half is… also looking sharp.” <span class="small-t">(Cosmetic only.)</span></div>${coin(st.gold)}</div>
      <div class="tabs">${(['outfit', 'back', 'acc'] as const).map(t => `<button class="btn small ${tab === t ? 'sel' : ''}" data-t="${t}">${{ outfit: 'Outfits', back: 'Back items', acc: 'Accessories' }[t]}</button>`).join('')}</div>
      <div class="grid3 scroll grow" style="padding-right:6px;align-content:start">${list.map(([id, c]) => {
        const own = st.owned.includes(id);
        const look = playerLook({ ...st, cos: { ...st.cos, [tab]: id } }, { noWeapon: true });
        return `<div class="card col" style="align-items:center;gap:4px"><div class="sprite-box" style="width:100%;height:118px">${figureImg(look, 112)}</div>
          <b>${c.name}</b>${own ? '<span class="el-wind small-t">Owned</span>' : `<button class="btn small gold" data-c="${id}" ${st.gold < c.price! ? 'disabled' : ''}>${fmt(c.price!)}</button>`}</div>`;
      }).join('')}</div></div>`);
    m.body.appendChild(body);
    $$('[data-t]', body).forEach(b => b.onclick = () => { tab = b.dataset.t as typeof tab; draw(); });
    $$('[data-c]', body).forEach(b => b.onclick = async () => {
      const id = b.dataset.c!, c = D.COSMETICS[id]!; if (st.gold < c.price!) return;
      st.gold -= c.price!; giveCos(st, id); audio.sfx('coin');
      if (await confirm(`Bought <b>${c.name}</b>! Wear it now?`, 'Wear it', 'Later')) st.cos[c.slot] = id;
      save(); draw();
    });
  };
  draw();
  m.done.then(rerender);
}

// ---------------------------------------------------------------- pet den
function petDen() {
  const m = openModal('Pet Den', '', { cls: 'wide' });
  const draw = () => {
    const st = S();
    m.body.innerHTML = '';
    const all = Object.keys(D.PETS), seen = new Set(st.pets.map(p => p.id));
    const body = h(`<div class="col" style="gap:8px;height:430px">
      <div class="muted">Your active pet fights beside you and gains XP. Pets can't outlevel you. Collected: <b class="gold-t">${seen.size}/${all.length}</b> species.</div>
      <div class="grid2 scroll grow" style="padding-right:6px;align-content:start">
      ${st.pets.length ? st.pets.map(p => {
        const P = D.PETS[p.id]!, s = petStats(p), act = st.petActive === p.uid;
        return `<div class="card ${act ? 'hl' : ''}"><div class="row" style="align-items:flex-start">
          <div class="sprite-box" style="width:76px;height:76px">${creatureImg(P.sp, 72)}</div>
          <div class="grow col" style="gap:2px"><div class="row"><b class="grow">${esc(p.nick)}</b><span class="small-t r-${P.rarity}">${P.rarity}</span></div>
            <div class="small-t">${P.name} · Lv ${p.level | 0} · ${elTag(P.el)}</div>
            ${roleLine(P.role)}
            <div class="bar pet" style="height:8px"><i style="width:${p.xp / D.petXpNeeded(p.level) * 100}%"></i></div>
            <div class="small-t muted">HP ${s.hp} · Pow ${s.pow} · Def ${s.def} · Agi ${s.agi}</div>
            <div class="small-t">${P.moves.map(mv => `<span class="${p.level >= mv.lvl ? '' : 'dim'}">${esc(mv.name)}${p.level >= mv.lvl ? '' : ' (Lv ' + mv.lvl + ')'}</span>`).join(' · ')}</div>
            ${P.gold ? `<div class="small-t gold-t">+${P.gold * 100}% gold from battles</div>` : ''}
          </div></div>
          <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn tiny" data-mv="${esc(p.uid)}">Moves</button><button class="btn tiny" data-r="${esc(p.uid)}">Rename</button>${act ? `<span class="el-wind small-t">${gl('star', 12)} Active</span>` : `<button class="btn tiny gold" data-a="${esc(p.uid)}">Set active</button>`}</div></div>`;
      }).join('') : '<div class="muted">No pets yet. Tame wild creatures in battle!</div>'}
      ${all.filter(id => !seen.has(id)).map(id => `<div class="card lock row"><div class="sprite-box silh" style="width:76px;height:76px">${creatureImg(D.PETS[id]!.sp, 72)}</div><div><b>???</b><div class="small-t muted">${D.PETS[id]!.rarity} · ${roleName(D.PETS[id]!.role)} · ${Object.values(D.REGIONS).filter(r => r.wild.some(([e]) => D.ENEMIES[e]!.tame === id)).map(r => r.name).join(', ') || 'Anywhere… rarely'}</div></div></div>`).join('')}
      </div></div>`);
    m.body.appendChild(body);
    $$('[data-a]', body).forEach(b => b.onclick = () => { st.petActive = b.dataset.a!; save(); audio.sfx('select'); draw(); });
    $$('[data-mv]', body).forEach(b => b.onclick = () => { const p = st.pets.find(x => x.uid === b.dataset.mv); if (p) petMoves(p.uid); });
    $$('[data-r]', body).forEach(b => b.onclick = () => {
      const p = st.pets.find(x => x.uid === b.dataset.r); if (!p) return;
      const r = openModal('Rename pet', `<div class="col"><input class="name" id="pet-name" maxlength="14" value="${esc(p.nick)}"><div class="row" style="justify-content:flex-end"><button class="btn gold ok">Save</button></div></div>`, { cls: 'narrow' });
      $('.ok', r.body).onclick = () => { const v = ($('#pet-name', r.body) as HTMLInputElement).value.trim(); if (v) p.nick = v.slice(0, 14); save(); r.close(); draw(); };
    });
  };
  draw();
  m.done.then(rerender);
}

/** A pet's four moves: what each does, its cooldown, and when it unlocks. */
function petMoves(uid: string) {
  const p = S().pets.find(x => x.uid === uid); if (!p) return;
  const P = D.PETS[p.id]!;
  const who: Record<string, string> = { enemy: 'Single enemy', enemies: 'All enemies', random: 'Random enemies', self: 'Self', ally: 'One ally', allies: 'Whole team', lowally: 'Most hurt ally' };
  openModal(`${esc(p.nick)}'s moves`, `<div class="col" style="gap:10px">
    <div class="row" style="gap:12px;align-items:flex-start"><div class="sprite-box" style="width:72px;height:72px;flex:none">${creatureImg(P.sp, 68)}</div>
      <div class="col" style="gap:2px"><div><b>${esc(P.name)}</b> <span class="small-t muted">Lv ${p.level | 0}</span> ${elTag(P.el)}</div>${roleLine(P.role)}<div class="small-t muted">${esc(P.desc)}</div></div></div>
    <div class="list">${P.moves.map((mv, i) => {
      const ok = p.level >= mv.lvl;
      return `<div class="card ${ok ? '' : 'lock'}"><div class="row"><b class="grow">${esc(mv.name)}</b><span class="small-t ${ok ? 'el-wind' : 'muted'}">${ok ? 'Learned' : 'Unlocks at Lv ' + mv.lvl}</span></div>
        <div class="small-t muted">${who[mv.tgt] || ''} · ${mv.cd ? `Cooldown ${mv.cd} turns` : 'No cooldown'}${i === 0 ? ' · Basic attack' : ''}</div>
        <div class="small-t" style="margin-top:3px">${esc(mv.desc || describeSkill(mv))}</div></div>`;
    }).join('')}</div>
    <div class="small-t muted">In battle, hover a move to see this again. Set your pet to Manual in battle to pick its moves, or Skip its turn.</div></div>`, { cls: 'narrow' });
}

// ---------------------------------------------------------------- ninja
export function ninjaMenu(startTab = 'status') {
  const m = openModal('Ninja', '', { cls: 'wide' });
  let tab = startTab;
  const draw = () => {
    const st = S(), ps = playerStats(st), look = playerLook(st);
    m.body.innerHTML = '';
    const tabs = ['status', 'jutsu', 'talents', 'weapons', 'wardrobe', 'badges'];
    let inner = '';
    if (tab === 'status') {
      inner = `<div class="grid2" style="gap:14px"><div class="col" style="align-items:center"><div class="sprite-box" style="width:230px;height:250px">${figureImg(look, 240)}</div>
        <div class="row">${st.elements.map(e => iconImg(e, 3)).join('')}</div><div class="muted small-t">${D.RANKS.find(r => r.id === st.rank)!.name} · Lv ${st.level | 0}</div></div>
        <div class="col" style="gap:2px">
          ${([['Max HP', ps.hp], ['Max Chakra', ps.cp], ['Power', ps.pow], ['Defense', ps.def], ['Agility', ps.agi], ['Crit chance', Math.round(ps.crit * 100) + '%'], ['Evasion', Math.round(ps.evade * 100) + '%'], ['Weapon damage', '+' + ps.wdmg]] as [string, string | number][]).map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('')}
          <div style="margin-top:8px" class="col small-t">${st.elements.map(e => `<div><b class="el-${e}">${elName(e)}</b>: ${D.ELEMENTS[e]!.ptext}</div>`).join('')}
          ${st.talentEq.map(t => `<div><b class="el-${t}">${D.TALENTS[t]!.name}</b>: ${D.TALENTS[t]!.ptext}</div>`).join('')}</div>
          <div class="muted small-t" style="margin-top:8px">Battles won: ${st.stats.wins | 0} · Jutsu cast: ${st.stats.jutsu | 0} · Pets tamed: ${st.stats.tamed | 0}</div></div></div>`;
    } else if (tab === 'jutsu') {
      const learned = st.learned.filter(id => D.JUTSU[id]);
      inner = `<div class="muted small-t">Equipped jutsu appear in battle (max 8). Click to equip or unequip. Talent jutsu are added automatically.</div>
        <div class="row" style="margin:6px 0"><b class="gold-t">Equipped ${st.loadout.length}/8</b></div>
        <div class="grid4">${learned.map(id => { const j = D.JUTSU[id]!, on = st.loadout.includes(id); return `<button class="jbtn ${on ? 'on' : ''}" data-j="${id}"><span class="eb" style="background:${D.ELEMENTS[j.el]?.color || '#fff'}"></span>${on ? gl('star', 12) + ' ' : ''}${j.name}<small>${j.cp} CP · CD ${j.cd} · Lv ${j.lvl}</small></button>`; }).join('')}</div>
        ${st.talentEq.length ? `<div class="muted small-t" style="margin-top:10px">Secret arts from your talents (under the <b>Secret</b> button in battle): ${st.talentEq.flatMap(t => D.TALENTS[t]!.jutsu).map(id => `<b class="el-${D.JUTSU[id]!.el}">${D.JUTSU[id]!.name}</b>`).join(', ')}</div>` : ''}
        ${st.notices.some(n => n.t === 'jutsu') ? '<div class="card hl small-t" style="margin-top:10px">New jutsu are waiting to be learned at the Academy!</div>' : ''}`;
    } else if (tab === 'talents') {
      const slots = talentSlots(st);
      inner = `<div class="muted small-t">Secret talents are rare powers found through hidden quests. Slots: <b class="gold-t">${st.talentEq.length}/${slots}</b>${slots < 2 ? ' (reach Adept rank for a second slot)' : ''}.</div>
        <div class="grid2" style="margin-top:8px">${Object.values(D.TALENTS).map(t => {
          const own = st.talents.includes(t.id), on = st.talentEq.includes(t.id);
          if (!own) return `<div class="card lock"><b>??? Secret Talent</b><div class="small-t muted">${esc(t.how)}</div></div>`;
          return `<div class="card ${on ? 'hl' : ''}"><div class="row">${iconImg(t.icon, 4)}<b class="grow el-${t.id}">${t.name}</b><button class="btn small ${on ? 'red' : 'gold'}" data-t="${t.id}">${on ? 'Unequip' : 'Equip'}</button></div>
            <div class="small-t muted">${t.desc}</div><div class="small-t gold-t">Passive: ${t.ptext}</div>${t.jutsu.map(j => `<div class="small-t" title="${esc(D.JUTSU[j]!.desc || '')}"><b class="el-${t.id}">Secret Art: ${D.JUTSU[j]!.name}</b> · ${D.JUTSU[j]!.cp} CP · ${esc((D.JUTSU[j]!.desc || '').replace(/^SECRET ART\. /, ''))}</div>`).join('')}</div>`;
        }).join('')}</div>`;
    } else if (tab === 'weapons') {
      inner = `<div class="grid2">${st.weapons.map(id => { const w = D.WEAPONS[id]!, on = st.weapon === id; return `<div class="card row ${on ? 'hl' : ''}"><div class="sprite-box" style="width:72px;height:72px">${figureImg({ ...look, weapon: w.shape, weaponColor: w.color }, 70)}</div>
        <div class="grow"><b class="r-${w.rarity}">${w.name}</b><div class="small-t">+${w.dmg} damage${w.desc ? ' · ' + w.desc : ''}</div></div>${on ? '<span class="el-wind small-t">Equipped</span>' : `<button class="btn small gold" data-w="${id}">Equip</button>`}</div>`; }).join('')}</div>`;
    } else if (tab === 'wardrobe') {
      inner = `<div class="grid2" style="gap:14px"><div class="sprite-box" style="height:320px">${figureImg(look, 310)}</div><div class="col scroll" style="max-height:330px">
        ${(['outfit', 'back', 'acc'] as const).map(slot => `<h3>${{ outfit: 'Outfit', back: 'Back', acc: 'Accessory' }[slot]}</h3><div class="row wrap">${st.owned.filter(id => D.COSMETICS[id]?.slot === slot).map(id => `<button class="btn small ${st.cos[slot] === id ? 'sel' : ''}" data-c="${id}">${D.COSMETICS[id]!.name}</button>`).join('')}</div>`).join('')}
        <div class="muted small-t">Buy more at Mei's Tailor. Rare ones drop from bosses and hidden quests.</div></div></div>`;
    } else if (tab === 'badges') {
      inner = `<div class="grid4">${D.RANKS.slice(1).map(r => { const has = st.badges.includes(r.id); return `<div class="card col ${has ? 'hl' : 'lock'}" style="align-items:center;text-align:center">${has ? iconImg('crest', 6) : iconImg('lock', 6)}<b>${r.name} Crest</b><div class="small-t muted">${has ? 'Earned!' : `Rank exam at Lv ${r.lvl}`}</div></div>`; }).join('')}</div>`;
    }
    const body = h(`<div class="col" style="height:430px"><div class="tabs">${tabs.map(t => `<button class="btn small ${tab === t ? 'sel' : ''}" data-tab="${t}">${t[0]!.toUpperCase() + t.slice(1)}</button>`).join('')}</div><div class="scroll grow" style="padding-right:6px">${inner}</div></div>`);
    m.body.appendChild(body);
    $$('[data-tab]', body).forEach(b => b.onclick = () => { tab = b.dataset.tab!; draw(); });
    $$('[data-j]', body).forEach(b => b.onclick = () => {
      const id = b.dataset.j!;
      if (st.loadout.includes(id)) st.loadout = st.loadout.filter(x => x !== id);
      else if (st.loadout.length < 8) st.loadout.push(id); else { toast('Loadout full (8). Unequip one first.', '#e5484d'); return; }
      save(); draw();
    });
    $$('[data-t]', body).forEach(b => b.onclick = () => {
      const id = b.dataset.t!;
      if (st.talentEq.includes(id)) st.talentEq = st.talentEq.filter(x => x !== id);
      else if (st.talentEq.length < talentSlots(st)) st.talentEq.push(id); else { toast('No free talent slot.', '#e5484d'); return; }
      save(); draw();
    });
    $$('[data-w]', body).forEach(b => b.onclick = () => { st.weapon = b.dataset.w!; audio.sfx('select'); save(); draw(); });
    $$('[data-c]', body).forEach(b => b.onclick = () => { const id = b.dataset.c!, c = D.COSMETICS[id]!; st.cos[c.slot] = id; audio.sfx('select'); save(); draw(); });
  };
  draw();
  m.done.then(rerender);
}

// ---------------------------------------------------------------- team
function teamMenu() {
  const m = openModal('Team', '', { cls: 'wide' });
  const draw = () => {
    const st = S();
    m.body.innerHTML = '';
    const body = h(`<div class="col" style="gap:10px;height:430px">
      <div class="row"><div class="muted grow">Pick up to <b class="gold-t">2 allies</b> to bring into battle. They level up with you.</div>
        <button class="btn small ${st.settings.autoAllies ? 'sel' : ''}" data-auto="1">Allies: ${st.settings.autoAllies ? 'Auto' : 'Manual'}</button>
        <button class="btn small ${st.settings.autoPet !== false ? 'sel' : ''}" data-autopet="1">Pet: ${st.settings.autoPet !== false ? 'Auto' : 'Manual'}</button></div>
      <div class="grid3 scroll grow" style="align-content:start">${['aoi', 'daichi', 'kenji'].map(id => {
        const a = D.ALLIES[id]!, un = st.allies.includes(id), on = st.team.includes(id);
        if (!un) return `<div class="card lock col" style="align-items:center;text-align:center"><div class="sprite-box silh" style="width:100%;height:128px">${figureImg(a.look, 122)}</div><b>???</b><div class="small-t muted">Meet them in the story.</div></div>`;
        const s = allyStats(id, st.level);
        return `<div class="card ${on ? 'hl' : ''} col" style="gap:4px"><div class="sprite-box" style="height:128px">${figureImg(a.look, 122)}</div>
          <div class="row"><b class="grow">${a.full}</b>${elTag(a.el)}</div><div class="small-t gold-t">${a.role}</div><div class="small-t muted">${a.bio || ''}</div>
          <div class="small-t">HP ${s.hp} · Pow ${s.pow} · Def ${s.def} · Agi ${s.agi}</div>
          <div class="small-t">${allySkills(id, st.level).map(j => D.JUTSU[j]!.name).join(' · ')}</div>
          <button class="btn small ${on ? 'red' : 'gold'}" data-a="${id}">${on ? 'Remove' : 'Add to team'}</button></div>`;
      }).join('')}</div></div>`);
    m.body.appendChild(body);
    $$('[data-a]', body).forEach(b => b.onclick = () => {
      const id = b.dataset.a!;
      if (st.team.includes(id)) st.team = st.team.filter(x => x !== id);
      else { if (st.team.length >= 2) st.team.shift(); st.team.push(id); }
      audio.sfx('select'); save(); draw();
    });
    $('[data-auto]', body).onclick = () => { st.settings.autoAllies = !st.settings.autoAllies; save(); draw(); };
    $('[data-autopet]', body).onclick = () => { st.settings.autoPet = st.settings.autoPet === false; save(); draw(); };
  };
  draw();
  m.done.then(rerender);
}

// ---------------------------------------------------------------- bag & settings
function bagMenu() {
  const st = S(), ids = Object.keys(st.items).filter(k => st.items[k]! > 0 && D.ITEMS[k]);
  openModal('Bag', `<div class="grid2">${ids.length ? ids.map(k => `<div class="card row">${iconImg(D.ITEMS[k]!.icon, 4)}<div class="grow"><b>${D.ITEMS[k]!.name}</b> <span class="gold-t">×${st.items[k]! | 0}</span><div class="small-t muted">${D.ITEMS[k]!.desc}</div></div></div>`).join('') : '<div class="muted">Your bag is empty.</div>'}</div>`, { cls: '' });
}
function settingsMenu() {
  const st = S(), s = st.settings;
  const m = openModal('Settings', `<div class="col" style="gap:12px">
    <label class="row"><span style="width:140px">Music</span><input type="range" id="set-music" min="0" max="1" step="0.05" value="${+s.music || 0}"></label>
    <label class="row"><span style="width:140px">Sound effects</span><input type="range" id="set-sfx" min="0" max="1" step="0.05" value="${+s.sfx || 0}"></label>
    <div class="row"><span style="width:140px">Battle speed</span>${[1, 2, 3].map(v => `<button class="btn small ${s.speed === v ? 'sel' : ''}" data-sp="${v}">${v}x</button>`).join('')}</div>
    <div class="row"><span style="width:140px">Allies in battle</span><button class="btn small ${s.autoAllies ? 'sel' : ''}" data-al="1">Auto</button><button class="btn small ${!s.autoAllies ? 'sel' : ''}" data-al="0">Manual</button></div>
    <div class="row"><span style="width:140px">Screen flashes</span><button class="btn small ${s.flashes !== false ? 'sel' : ''}" data-fl="1">On</button><button class="btn small ${s.flashes === false ? 'sel' : ''}" data-fl="0">Off</button><span class="small-t muted">Impact frames on big hits</span></div>
    <div class="row"><span style="width:140px">Pet in battle</span><button class="btn small ${s.autoPet !== false ? 'sel' : ''}" data-ap="1">Auto</button><button class="btn small ${s.autoPet === false ? 'sel' : ''}" data-ap="0">Manual</button></div>
    <div class="card col" style="gap:6px"><b>Save</b><div class="small-t muted">Your progress saves automatically in this browser${cloud.on ? ' and to your account' : ''}. Copy a save code as a backup, or to move your ninja to another device.</div>
      <div class="row"><button class="btn small" data-a="copy">Copy save code</button><button class="btn small" data-a="title">Back to title</button><button class="btn small red" data-a="wipe">Delete save</button></div>
      <textarea class="code" id="save-code" readonly style="display:none" aria-label="Save code"></textarea></div></div>`, { cls: 'narrow' });
  const b = m.body;
  ($('#set-music', b) as HTMLInputElement).oninput = e => { s.music = +(e.target as HTMLInputElement).value; audio.setVolume('music', s.music); };
  ($('#set-sfx', b) as HTMLInputElement).oninput = e => { s.sfx = +(e.target as HTMLInputElement).value; audio.setVolume('sfx', s.sfx); audio.sfx('coin'); };
  $$('[data-sp]', b).forEach(x => x.onclick = () => { s.speed = +x.dataset.sp!; $$('[data-sp]', b).forEach(y => y.classList.toggle('sel', y === x)); });
  $$('[data-al]', b).forEach(x => x.onclick = () => { s.autoAllies = x.dataset.al === '1'; $$('[data-al]', b).forEach(y => y.classList.toggle('sel', y === x)); });
  $$('[data-fl]', b).forEach(x => x.onclick = () => { s.flashes = x.dataset.fl === '1'; $$('[data-fl]', b).forEach(y => y.classList.toggle('sel', y === x)); });
  $$('[data-ap]', b).forEach(x => x.onclick = () => { s.autoPet = x.dataset.ap === '1'; $$('[data-ap]', b).forEach(y => y.classList.toggle('sel', y === x)); });
  $('[data-a=copy]', b).onclick = async () => {
    const code = exportCode(st), ta = $('#save-code', b) as HTMLTextAreaElement; ta.style.display = 'block'; ta.value = code; ta.select();
    try { await navigator.clipboard.writeText(code); toast('Save code copied!'); } catch { toast('Select the code and copy it.'); }
  };
  $('[data-a=title]', b).onclick = () => { save(); m.close(); go(Title); };
  $('[data-a=wipe]', b).onclick = async () => {
    if (!(await confirm('Delete your save permanently? This cannot be undone.', 'Delete', 'Keep it'))) return;
    wipeSave(); m.close(); go(Title);
  };
  m.done.then(() => save());
}
