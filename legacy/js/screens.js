'use strict';
// ============================================================
// Screens: title, creation, village, map, menus & shops
// ============================================================
(() => {
  const D = SB.data, G = SB.gfx;
  const coin = n => `<span class="gold-t"><span class="coin"></span> ${SB.fmt(n)}</span>`;
  const elTag = e => `<span class="tag el-${e}">${(D.ELEMENTS[e] || { name: e === 'shadow' ? 'Shadow' : e === 'iron' ? 'Iron' : '—' }).name}</span>`;
  const portraitImg = (look, px = 48, key) => `<img class="pix" src="${G.url(G.portrait(look, 24), 2, 'hp:' + (key || JSON.stringify(look)))}" style="width:${px}px;height:${px}px;background:#0a0d22;border:2px solid #000;flex:none">`;
  const humanImg = (look, scale = 3, key) => `<img class="pix" src="${G.url(G.human(look), scale, 'hb:' + (key || JSON.stringify(look)))}" style="width:${32 * scale}px;height:${34 * scale}px;flex:none">`;
  const petImg = (id, scale = 3) => `<img class="pix" src="${G.url(G.creature(D.PETS[id].sp), scale, 'pc:' + id)}" style="width:${22 * scale}px;height:${22 * scale}px;transform:scaleX(-1);flex:none">`;
  SB.ui_helpers = { coin, elTag, portraitImg, humanImg, petImg };

  // ============================================================
  // TITLE
  // ============================================================
  const Title = {
    enter() {
      SB.audio.play('title');
      const has = !!SB.loadLocal();
      SB.ui.appendChild(SB.h(`<div class="title-wrap">
        <div class="logo">SEALBREAKER</div>
        <div class="logo-sub">CHAPTER 1 · THE BREAKING SEAL</div>
        <div class="title-menu">
          ${has ? '<button class="btn gold" data-a="cont">Continue</button>' : ''}
          <button class="btn ${has ? '' : 'gold'}" data-a="new">New Game</button>
          <button class="btn small" data-a="load">Load save code</button>
        </div>
        <div class="title-foot">An original ninja RPG · art & music made in code</div></div>`));
      const q = a => SB.ui.querySelector(`[data-a=${a}]`);
      if (q('cont')) q('cont').onclick = () => { SB.cloudNewer = null; SB.cloud.release(); SB.state = SB.migrate(SB.loadLocal()); SB.toast(`Welcome back, ${SB.esc(SB.state.name)}!`); SB.go(Village); };
      q('new').onclick = async () => { if ((has || SB.cloudNewer) && !(await SB.confirm('Start a new game? Your current save will be overwritten.', 'Start over', 'Cancel'))) return; SB.go(Create); };
      q('load').onclick = () => loadCodeModal();
      if (SB.cloudNewer) {
        const c = SB.cloudNewer;
        SB.ui.querySelector('.title-menu').prepend(SB.h(`<button class="btn green" data-a="cloud">Load cloud save (${SB.esc(c.name)}, Lv ${c.level | 0})</button>`));
        q('cloud').onclick = () => { SB.state = SB.migrate(c); SB.cloudNewer = null; SB.cloud.release(); SB.save(); SB.go(Village); };
      }
    },
    draw(ctx) {
      ctx.drawImage(SB.bg.get('title'), 0, 0);
      SB.bg.ambient(ctx, 'title', 16);
      // lone ninja on the hill
      const look = { skin: 1, hair: 'spiky', hairColor: 'black', eyes: 'brown', cloth: { main: 'black', pants: 'black', sash: 'crimson' }, acc: 'scarf', accColor: 'crimson', back: 'sword', weapon: 'none' };
      const img = G.human(look);
      G.draw(ctx, G.dark(img), 96 - 16, 150 - 30 + (Math.floor(SB.time / 600) % 2), 1, false, 0.95);
    },
  };
  function loadCodeModal() {
    const m = SB.openModal('Load save code', `<div class="col"><div class="muted">Paste a save code you copied from Settings.</div><textarea class="code" id="loadcode" aria-label="Save code"></textarea><div class="row" style="justify-content:flex-end"><button class="btn gold go">Load</button></div></div>`, { cls: 'narrow' });
    m.body.querySelector('.go').onclick = () => {
      try { SB.state = SB.importCode(m.body.querySelector('#loadcode').value); SB.cloudNewer = null; SB.cloud.release(); SB.save(); m.close(); SB.toast('Save loaded!'); SB.go(Village); }
      catch (e) { SB.audio.sfx('error'); SB.toast('That code doesn\'t look right.', '#e5484d'); }
    };
  }

  // ============================================================
  // CHARACTER CREATION
  // ============================================================
  const HAIR_STYLES = ['spiky', 'short', 'messy', 'ponytail', 'long', 'bob', 'buns', 'topknot', 'bald'];
  const HAIR_COLS = Object.keys(G.HAIRS), EYE_COLS = Object.keys(G.EYES), CLOTHS = Object.keys(G.CLOTH);
  const Create = {
    enter() {
      SB.audio.play('village');
      this.look = { style: 0, skin: 1, hair: 'spiky', hairColor: 'black', eyes: 'brown', cloth: { main: 'navy', pants: 'black', sash: 'crimson' }, band: true, bandColor: 'navy' };
      this.name = '';
      this.render();
    },
    draw(ctx) { ctx.drawImage(SB.bg.get('village_dusk'), 0, 0); SB.bg.ambient(ctx, 'village_dusk', 16); ctx.fillStyle = '#0008'; ctx.fillRect(0, 0, 480, 270); },
    render() {
      const L = this.look;
      const sw = (key, list, map, cur) => `<div class="swatches">${list.map(k => { const c = Array.isArray(map[k]) ? map[k][0] : map[k]; return `<div class="sw ${cur === k ? 'sel' : ''}" data-k="${key}" data-v="${k}" style="background:${c}" title="${k}"></div>`; }).join('')}</div>`;
      SB.ui.innerHTML = '';
      const el = SB.h(`<div class="create">
        <div class="pv panel"><h2>Your Ninja</h2><canvas class="pix" id="pvc" width="192" height="204" style="width:192px;height:204px;background:#0a0d22;border:3px solid #000"></canvas>
          <button class="btn small" data-a="rand">🎲 Randomize</button>
          <div class="muted small-t" style="text-align:center">Outfits, back items and accessories can be collected later.</div></div>
        <div class="opts panel scroll">
          <label class="col" style="gap:4px"><span class="gold-t">Name</span><input class="name" id="ninja-name" maxlength="12" placeholder="Enter a name" value="${SB.esc(this.name)}" autocomplete="off"></label>
          <div class="opt"><span>Style</span><button class="btn" data-c="style" data-d="-1">◀</button><div class="val">${L.style ? 'B' : 'A'}</div><button class="btn" data-c="style" data-d="1">▶</button></div>
          <div class="opt"><span>Hairstyle</span><button class="btn" data-c="hair" data-d="-1">◀</button><div class="val">${L.hair}</div><button class="btn" data-c="hair" data-d="1">▶</button></div>
          <div class="row"><span style="width:104px;flex:none">Hair color</span>${sw('hairColor', HAIR_COLS, G.HAIRS, L.hairColor)}</div>
          <div class="row"><span style="width:104px;flex:none">Skin</span>${sw('skin', [0, 1, 2, 3, 4], G.SKINS, L.skin)}</div>
          <div class="row"><span style="width:104px;flex:none">Eyes</span>${sw('eyes', EYE_COLS, G.EYES, L.eyes)}</div>
          <div class="row"><span style="width:104px;flex:none">Outfit</span>${sw('main', CLOTHS, G.CLOTH, L.cloth.main)}</div>
          <div class="row"><span style="width:104px;flex:none">Pants</span>${sw('pants', CLOTHS, G.CLOTH, L.cloth.pants)}</div>
          <div class="row"><span style="width:104px;flex:none">Sash</span>${sw('sash', CLOTHS, G.CLOTH, L.cloth.sash)}</div>
          <div class="row"><span style="width:104px;flex:none">Headband</span><button class="btn small ${L.band ? 'sel' : ''}" data-a="band">${L.band ? 'On' : 'Off'}</button>${L.band ? sw('bandColor', CLOTHS, G.CLOTH, L.bandColor) : ''}</div>
          <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn gold" data-a="go">Begin your journey ▸</button></div>
        </div></div>`);
      SB.ui.appendChild(el);
      const pv = el.querySelector('#pvc').getContext('2d'); pv.imageSmoothingEnabled = false;
      pv.drawImage(G.human(Object.assign({}, L, { weapon: 'kunai' })), 0, 0, 192, 204);
      const nm = el.querySelector('#ninja-name'); nm.oninput = () => this.name = nm.value;
      el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
        const d = +b.dataset.d;
        if (b.dataset.c === 'style') L.style = L.style ? 0 : 1;
        if (b.dataset.c === 'hair') L.hair = HAIR_STYLES[(HAIR_STYLES.indexOf(L.hair) + d + HAIR_STYLES.length) % HAIR_STYLES.length];
        this.render();
      });
      el.querySelectorAll('.sw').forEach(s => s.onclick = () => {
        const k = s.dataset.k, v = s.dataset.v;
        if (k === 'skin') L.skin = +v; else if (['main', 'pants', 'sash'].includes(k)) L.cloth[k] = v; else L[k] = v;
        this.render();
      });
      el.querySelector('[data-a=band]').onclick = () => { L.band = !L.band; this.render(); };
      el.querySelector('[data-a=rand]').onclick = () => {
        L.style = SB.randi(0, 1); L.skin = SB.randi(0, 4); L.hair = SB.pick(HAIR_STYLES.slice(0, 8)); L.hairColor = SB.pick(HAIR_COLS); L.eyes = SB.pick(EYE_COLS);
        L.cloth = { main: SB.pick(CLOTHS), pants: SB.pick(['black', 'navy', 'grey', 'brown', 'white']), sash: SB.pick(CLOTHS) }; L.band = Math.random() < 0.7; L.bandColor = SB.pick(CLOTHS);
        this.render();
      };
      el.querySelector('[data-a=go]').onclick = async () => {
        const name = (this.name || '').trim();
        if (!name) { SB.audio.sfx('error'); SB.toast('Your ninja needs a name!', '#e5484d'); nm.focus(); return; }
        SB.state = SB.newState(name.slice(0, 12), JSON.parse(JSON.stringify(L))); SB.cloudNewer = null; SB.cloud.release();
        SB.save();
        await SB.prologue();
        await SB.runStory('m1');
        SB.go(Village);
      };
    },
  };

  // ============================================================
  // VILLAGE
  // ============================================================
  const Village = {
    enter() {
      this.mode = SB.bg.villageMode(); this.bgName = 'village_' + this.mode;
      SB.audio.setVolume('music', SB.state.settings.music); SB.audio.setVolume('sfx', SB.state.settings.sfx);
      SB.audio.play('village');
      this.render();
      // continue the story automatically if a mission is unfinished from a fresh game
      const st = SB.state;
      if (!st.story.done.includes('m1')) { setTimeout(async () => { if (await SB.runStory('m1')) SB.go(Village); }, 100); }
    },
    render() {
      const st = SB.state, ps = SB.playerStats();
      SB.ui.innerHTML = '';
      const next = SB.nextStory();
      const storyReady = next && st.level >= next.lvl;
      const jutsuNew = st.notices.some(n => n.t === 'jutsu');
      const spots = SB.bg.SPOTS;
      const hs = Object.entries(spots).map(([k, s]) => `<div class="hot" data-s="${k}" style="left:${s.x * 2}px;top:${s.y * 2}px;width:${s.w * 2}px;height:${s.h * 2}px">
          <div class="sign">${s.label}</div>${(k === 'hall' && storyReady) || (k === 'academy' && jutsuNew) ? '<div class="bang">!</div>' : ''}</div>`).join('');
      const xpPct = st.level >= D.LEVEL_CAP ? 100 : st.xp / D.xpNeeded(st.level) * 100;
      this.meImg = G.human(SB.playerLook());
      const ui = SB.h(`<div style="position:absolute;inset:0">${hs}
        <div class="hud">
          <div class="me panel">${portraitImg(SB.playerLook(), 52, 'me' + JSON.stringify(SB.playerLook()))}
            <div class="col" style="gap:3px;min-width:200px"><div class="row" style="justify-content:space-between"><span class="lv">${SB.esc(st.name)}</span><span class="tag gold-t">${D.RANKS.find(r => r.id === st.rank).name}</span></div>
            <div class="row small-t" style="gap:10px"><b>Lv ${st.level | 0}</b>${st.elements.map(e => `<span class="el-${e}">${D.ELEMENTS[e].name}</span>`).join(' ')}</div>
            <div class="bar xp" title="XP"><i style="width:${xpPct}%"></i><b>${st.level >= D.LEVEL_CAP ? 'MAX (Ch.1)' : SB.fmt(st.xp) + ' / ' + SB.fmt(D.xpNeeded(st.level))}</b></div></div></div>
          <div class="gold panel">${coin(st.gold)}</div>
          <div class="grow"></div>
          ${next ? `<div class="panel" style="padding:6px 12px;max-width:330px"><div class="small-t muted">Next story mission</div><div style="font:600 16px 'Pixelify Sans'">${SB.esc(next.name)} ${storyReady ? '<span class="el-wind">· ready at the Mission Hall!</span>' : `<span class="muted">· Lv ${next.lvl}</span>`}</div></div>` : ''}
        </div>
        <div class="hud-menu">
          <button class="btn" data-m="ninja">Ninja</button><button class="btn" data-m="team">Team</button><button class="btn" data-m="bag">Bag</button><button class="btn ${SB.coop.role === 'host' ? 'gold' : ''}" data-m="coop">👥 Co-op</button><button class="btn" data-m="settings">⚙</button>
        </div></div>`);
      SB.ui.appendChild(ui);
      ui.querySelectorAll('.hot').forEach(h => h.onclick = () => this.visit(h.dataset.s));
      ui.querySelectorAll('[data-m]').forEach(b => b.onclick = () => ({ ninja: ninjaMenu, team: teamMenu, bag: bagMenu, coop: SB.coop.menu, settings: settingsMenu })[b.dataset.m]());
    },
    visit(k) {
      if (k === 'gate') return SB.go(WorldMap);
      ({ academy: academyMenu, hall: missionHall, shop: shopMenu, tailor: tailorMenu, petden: petDen, shrine: shrineVisit })[k]();
    },
    draw(ctx) {
      ctx.drawImage(SB.bg.get(this.bgName), 0, 0);
      const st = SB.state; if (!st) return;
      const bob = i => Math.floor(SB.time / 450 + i) % 2;
      // allies in the plaza
      st.team.forEach((id, i) => { const a = D.ALLIES[id]; G.draw(ctx, G.human(a.look), [292, 202][i] - 16, [196, 224][i] - 30 + bob(i + 1), 1, true); });
      const pet = st.pets.find(p => p.uid === st.petActive);
      if (pet) G.draw(ctx, G.creature(D.PETS[pet.id].sp), 222, 214 + bob(3), 1, true);
      if (this.meImg) G.draw(ctx, this.meImg, 244, 194 + bob(0), 1, false);
      SB.bg.ambient(ctx, this.bgName, 16);
    },
  };

  function shrineVisit() {
    const st = SB.state;
    const t = !SB.storyDone('m5') ? 'A rope barrier blocks the stone steps. A sign reads: <i>"By order of the Elders, no entry after dark."</i><br><br>For a moment you think you hear a heartbeat coming from the hill.'
      : SB.flag('ch1_done') ? 'The Moonwell\'s crack is wide open now, and violet light spills up the steps. Elders stand guard day and night.<br><br><b class="gold-t">Chapter 2</b> continues this story…'
        : 'The violet crack in the Moonwell pulses faintly, slow and steady, like something breathing in its sleep.';
    SB.info('Moonwell Shrine', `<div style="font-size:17px">${t}</div>`);
  }

  // ============================================================
  // MISSION HALL
  // ============================================================
  function missionHall() {
    const st = SB.state;
    const m = SB.openModal('Mission Hall', '', { cls: 'wide' });
    const scrolls = st.items.shadow_scroll || 0;
    const hidden = [];
    if (SB.flag('hermit_hint') && !SB.flag('hermit_done')) hidden.push(`<div class="card ${scrolls >= 3 ? 'hl' : ''}"><div class="row"><b class="el-shadow grow">📜 The Hermit's Scrolls</b><span class="small-t">${Math.min(3, scrolls)}/3 Shadow Scrolls</span></div>
      <div class="small-t muted">${scrolls >= 3 ? 'All three scrolls are humming. The Hermit waits in the <b>Bamboo Grove</b>.' : 'Shadow Scrolls sometimes turn up after missions in the Marsh, Caverns and Ridge.'}</div></div>`);
    if (SB.storyDone('m10') && !SB.flag('monk_done')) hidden.push(`<div class="card"><b class="el-iron">⛰ The Iron Monk</b><div class="small-t muted">A legendary fighter trains at the summit of <b>Ashen Ridge</b> (optional boss, Lv 42). Defeat him to learn his secret talent.</div></div>`);
    const body = SB.h(`<div class="grid2" style="gap:14px;height:420px">
      <div class="col scroll" style="padding-right:6px">
        <div class="row">${portraitImg(SB.CAST.ume.look, 48, 'ume')}<div class="muted">“Story missions move the plot forward. Repeatable jobs are posted in each region. Leave through the <b>Village Gate</b>.”</div></div>
        <h3>Story</h3>
        <div class="list">${SB.STORY.map((s, i) => {
          const done = SB.storyDone(s.id), prevDone = i === 0 || SB.storyDone(SB.STORY[i - 1].id), ok = prevDone && st.level >= s.lvl;
          if (!prevDone && !done) return `<div class="card lock"><b>???</b> <span class="small-t muted">· Lv ${s.lvl}</span></div>`;
          return `<div class="card ${!done && ok ? 'hl' : ''} ${done ? '' : ok ? '' : 'lock'}"><div class="row"><b class="grow">${i + 1}. ${SB.esc(s.name)}</b>${done ? '<span class="el-wind">✓ Done</span>' : ok ? `<button class="btn small gold" data-s="${s.id}">Start</button>` : `<span class="small-t muted">Requires Lv ${s.lvl}</span>`}</div>
            <div class="small-t muted">${SB.esc(s.blurb)}</div></div>`;
        }).join('')}</div>
      </div>
      <div class="col scroll"><h3>Hidden Quests</h3>${hidden.length ? hidden.join('') : '<div class="muted small-t">None yet… keep your ears open.</div>'}
        <h3 style="margin-top:8px">Tips</h3>
        <div class="card small-t">⬆ Gain levels by doing missions in the regions. Each region has its own level range.</div>
        <div class="card small-t">🐾 Use <b>Patrol</b> in a region to find wild creatures to tame. Some are very rare!</div>
        <div class="card small-t">👹 Every region has an optional <b>boss</b> with rare weapons and outfits.</div>
        <div class="card small-t">🌙 Rumor has it a <b>Moon Hare</b> shows up on patrols more often at night (real time!).</div>
      </div></div>`);
    m.body.appendChild(body);
    body.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { m.close(); const ok = await SB.runStory(b.dataset.s); SB.go(Village); if (ok) SB.toast('Story mission complete!'); });
  }

  // ============================================================
  // ACADEMY
  // ============================================================
  function academyMenu() {
    const m = SB.openModal('Academy: Learn Jutsu', '', { cls: 'wide' });
    const draw = () => {
      const st = SB.state;
      m.body.innerHTML = '';
      const els = st.elements;
      const body = SB.h(`<div class="col" style="gap:10px;height:430px">
        <div class="row">${portraitImg(SB.CAST.ren.look, 48, 'ren')}<div class="muted grow">“New techniques open up as you level. Each costs gold to master. Equip up to 8 in the <b>Ninja</b> menu.”</div>${coin(st.gold)}</div>
        <div class="grid${Math.min(3, els.length)} scroll grow" style="padding-right:6px;align-items:start">${els.map(e => `<div class="col" style="gap:6px"><h3 class="el-${e}">${G.iconImg(e, 3)} ${D.ELEMENTS[e].name}</h3>
          ${Object.values(D.JUTSU).filter(j => j.el === e).map(j => {
            const learned = st.learned.includes(j.id), lvOk = st.level >= j.lvl, price = D.jutsuPrice(j);
            return `<div class="card ${learned ? '' : lvOk ? 'hl' : 'lock'}" style="padding:7px 9px"><div class="row"><b class="grow">${j.name}</b><span class="small-t muted">Lv ${j.lvl}</span></div>
              <div class="small-t muted">${j.desc}</div><div class="row small-t" style="margin-top:3px"><span style="color:var(--blue)">${j.cp} CP</span><span class="muted">CD ${j.cd}</span><span class="grow"></span>
              ${learned ? '<span class="el-wind">✓ Learned</span>' : lvOk ? `<button class="btn tiny gold" data-j="${j.id}" ${st.gold < price ? 'disabled' : ''}>Learn ${price ? '· ' + SB.fmt(price) : '(free)'}</button>` : ''}</div></div>`;
          }).join('')}</div>`).join('')}</div></div>`);
      m.body.appendChild(body);
      body.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
        const j = D.JUTSU[b.dataset.j], price = D.jutsuPrice(j);
        if (st.gold < price) return;
        st.gold -= price; SB.learn(j.id); SB.audio.sfx('learn'); SB.save();
        SB.toast(`Learned <b class="el-${j.el}">${j.name}</b>!${st.loadout.includes(j.id) ? ' (equipped)' : ' Equip it in the Ninja menu.'}`);
        draw();
      });
    };
    draw();
    m.done.then(() => SB.scene === Village && Village.render());
  }

  // ============================================================
  // SHOP
  // ============================================================
  function shopMenu() {
    const m = SB.openModal('Smithy & Goods', '', { cls: 'wide' });
    let tab = 'weapons';
    const draw = () => {
      const st = SB.state;
      const weapons = Object.entries(D.WEAPONS).filter(([, w]) => w.price != null && w.price > 0).sort((a, b) => a[1].lvl - b[1].lvl);
      const items = Object.entries(D.ITEMS).filter(([, it]) => it.price > 0);
      m.body.innerHTML = '';
      const body = SB.h(`<div class="col" style="gap:8px;height:430px">
        <div class="row">${portraitImg(SB.CAST.tama.look, 48, 'tama')}<div class="muted grow">“Sharp steel, fresh pills, and charms that the critters can't resist. No haggling!”</div>${coin(st.gold)}</div>
        <div class="tabs"><button class="btn small ${tab === 'weapons' ? 'sel' : ''}" data-t="weapons">Weapons</button><button class="btn small ${tab === 'items' ? 'sel' : ''}" data-t="items">Items & Charms</button></div>
        <div class="grid2 scroll grow" style="padding-right:6px;align-content:start">${tab === 'weapons' ? weapons.map(([id, w]) => {
          const own = st.weapons.includes(id), lvOk = st.level >= w.lvl;
          return `<div class="card ${own ? '' : lvOk ? '' : 'lock'} row"><div class="sprite-box" style="width:64px;height:64px">${humanImg(Object.assign({}, SB.playerLook(), { weapon: w.shape, weaponColor: w.color }), 2, 'wp' + id + JSON.stringify(SB.playerLook()))}</div>
            <div class="grow"><b class="r-${w.rarity}">${w.name}</b> <span class="small-t muted">Lv ${w.lvl}</span><div class="small-t">+${w.dmg} damage${w.desc ? ' · ' + w.desc : ''}</div></div>
            ${own ? '<span class="el-wind small-t">Owned</span>' : lvOk ? `<button class="btn small gold" data-w="${id}" ${st.gold < w.price ? 'disabled' : ''}>${SB.fmt(w.price)}</button>` : `<span class="small-t muted">Lv ${w.lvl}</span>`}</div>`;
        }).join('') : items.map(([id, it]) => {
          const lvOk = !it.lvl || st.level >= it.lvl;
          return `<div class="card row ${lvOk ? '' : 'lock'}">${G.iconImg(it.icon, 4)}<div class="grow"><b>${it.name}</b> <span class="small-t muted">×${st.items[id] | 0}</span><div class="small-t muted">${it.desc}</div></div>
            ${lvOk ? `<div class="col" style="gap:3px"><button class="btn tiny gold" data-i="${id}" data-n="1" ${st.gold < it.price ? 'disabled' : ''}>${SB.fmt(it.price)}</button><button class="btn tiny" data-i="${id}" data-n="5" ${st.gold < it.price * 5 ? 'disabled' : ''}>×5 ${SB.fmt(it.price * 5)}</button></div>` : `<span class="small-t muted">Lv ${it.lvl}</span>`}</div>`;
        }).join('')}</div></div>`);
      m.body.appendChild(body);
      body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });
      body.querySelectorAll('[data-w]').forEach(b => b.onclick = async () => {
        const w = D.WEAPONS[b.dataset.w]; if (st.gold < w.price) return;
        st.gold -= w.price; SB.giveWeapon(b.dataset.w); SB.audio.sfx('coin');
        if (await SB.confirm(`Bought <b class="r-${w.rarity}">${w.name}</b>! Equip it now?`, 'Equip', 'Later')) st.weapon = b.dataset.w;
        SB.save(); draw();
      });
      body.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const it = D.ITEMS[b.dataset.i], n = +b.dataset.n; if (st.gold < it.price * n) return;
        st.gold -= it.price * n; SB.addItem(b.dataset.i, n); SB.audio.sfx('coin'); SB.save(); draw();
      });
    };
    draw();
    m.done.then(() => SB.scene === Village && Village.render());
  }

  // ============================================================
  // TAILOR
  // ============================================================
  function tailorMenu() {
    const m = SB.openModal('Mei\'s Tailor', '', { cls: 'wide' });
    let tab = 'outfit';
    const draw = () => {
      const st = SB.state;
      const list = Object.entries(D.COSMETICS).filter(([, c]) => c.slot === tab && c.price > 0 && !c.drop);
      m.body.innerHTML = '';
      const body = SB.h(`<div class="col" style="gap:8px;height:430px">
        <div class="row">${portraitImg(SB.CAST.mei.look, 48, 'mei')}<div class="muted grow">“Looking sharp is half of being a ninja! The other half is… also looking sharp.” <span class="small-t">(Cosmetic only.)</span></div>${coin(st.gold)}</div>
        <div class="tabs">${['outfit', 'back', 'acc'].map(t => `<button class="btn small ${tab === t ? 'sel' : ''}" data-t="${t}">${{ outfit: 'Outfits', back: 'Back items', acc: 'Accessories' }[t]}</button>`).join('')}</div>
        <div class="grid3 scroll grow" style="padding-right:6px;align-content:start">${list.map(([id, c]) => {
          const own = st.owned.includes(id);
          const prevState = Object.assign({}, st, { cos: Object.assign({}, st.cos, { [tab]: id }) });
          const look = SB.playerLook(prevState, { noWeapon: true });
          return `<div class="card col" style="align-items:center;gap:4px"><div class="sprite-box" style="width:100%;height:110px">${humanImg(look, 3, 'tl' + id + JSON.stringify(st.look))}</div>
            <b>${c.name}</b>${own ? '<span class="el-wind small-t">Owned</span>' : `<button class="btn small gold" data-c="${id}" ${st.gold < c.price ? 'disabled' : ''}>${SB.fmt(c.price)}</button>`}</div>`;
        }).join('')}</div></div>`);
      m.body.appendChild(body);
      body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });
      body.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => {
        const c = D.COSMETICS[b.dataset.c]; if (st.gold < c.price) return;
        st.gold -= c.price; SB.giveCos(b.dataset.c); SB.audio.sfx('coin');
        if (await SB.confirm(`Bought <b>${c.name}</b>! Wear it now?`, 'Wear it', 'Later')) st.cos[c.slot] = b.dataset.c;
        SB.save(); draw();
      });
    };
    draw();
    m.done.then(() => SB.scene === Village && Village.render());
  }

  // ============================================================
  // PET DEN
  // ============================================================
  // a pet's job in battle, e.g. "Guardian: Shields the team and draws attacks"
  const roleLine = r => { const R = D.PET_ROLES[r]; return R ? `<div class="small-t" style="color:${R.color}">◆ ${R.name} <span class="muted">· ${R.desc}</span></div>` : ''; };
  const roleName = r => { const R = D.PET_ROLES[r]; return R ? `<span style="color:${R.color}">${R.name}</span>` : ''; };
  function petDen() {
    const m = SB.openModal('Pet Den', '', { cls: 'wide' });
    const draw = () => {
      const st = SB.state;
      m.body.innerHTML = '';
      const all = Object.keys(D.PETS);
      const seen = new Set(st.pets.map(p => p.id));
      const body = SB.h(`<div class="col" style="gap:8px;height:430px">
        <div class="muted">Your active pet fights beside you and gains XP. Pets can't outlevel you. Collected: <b class="gold-t">${seen.size}/${all.length}</b> species.</div>
        <div class="grid2 scroll grow" style="padding-right:6px;align-content:start">
        ${st.pets.length ? st.pets.map(p => {
          const P = D.PETS[p.id], s = SB.petStats(p), act = st.petActive === p.uid;
          return `<div class="card ${act ? 'hl' : ''}"><div class="row" style="align-items:flex-start">
            <div class="sprite-box" style="width:72px;height:72px">${petImg(p.id, 3)}</div>
            <div class="grow col" style="gap:2px"><div class="row"><b class="grow">${SB.esc(p.nick)}</b><span class="small-t r-${P.rarity}">${P.rarity}</span></div>
              <div class="small-t">${P.name} · Lv ${p.level | 0} · ${elTag(P.el)}</div>
              ${roleLine(P.role)}
              <div class="bar pet" style="height:8px"><i style="width:${p.xp / D.petXpNeeded(p.level) * 100}%"></i></div>
              <div class="small-t muted">HP ${s.hp} · Pow ${s.pow} · Def ${s.def} · Agi ${s.agi}</div>
              <div class="small-t">${P.moves.map(mv => `<span class="${p.level >= mv.lvl ? '' : 'dim'}">${mv.name}${p.level >= mv.lvl ? '' : ' (Lv ' + mv.lvl + ')'}</span>`).join(' · ')}</div>
              ${P.gold ? `<div class="small-t gold-t">+${P.gold * 100}% gold from battles</div>` : ''}
            </div></div>
            <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn tiny" data-r="${SB.esc(p.uid)}">Rename</button>${act ? '<span class="el-wind small-t">★ Active</span>' : `<button class="btn tiny gold" data-a="${SB.esc(p.uid)}">Set active</button>`}</div></div>`;
        }).join('') : '<div class="muted">No pets yet. Tame wild creatures in battle!</div>'}
        ${all.filter(id => !seen.has(id)).map(id => `<div class="card lock row"><div class="sprite-box" style="width:72px;height:72px;filter:brightness(0) invert(1) opacity(.22)">${petImg(id, 3)}</div><div><b>???</b><div class="small-t muted">${D.PETS[id].rarity} · ${roleName(D.PETS[id].role)} · ${Object.entries(D.REGIONS).filter(([, r]) => r.wild.some(([e]) => D.ENEMIES[e].tame === id)).map(([, r]) => r.name).join(', ') || 'Anywhere… rarely'}</div></div></div>`).join('')}
        </div></div>`);
      m.body.appendChild(body);
      body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { st.petActive = b.dataset.a; SB.save(); SB.audio.sfx('select'); draw(); });
      body.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
        const p = st.pets.find(x => x.uid === b.dataset.r);
        const r = SB.openModal('Rename pet', `<div class="col"><input class="name" id="pet-name" maxlength="14" value="${SB.esc(p.nick)}"><div class="row" style="justify-content:flex-end"><button class="btn gold ok">Save</button></div></div>`, { cls: 'narrow' });
        r.body.querySelector('.ok').onclick = () => { const v = r.body.querySelector('#pet-name').value.trim(); if (v) p.nick = v.slice(0, 14); SB.save(); r.close(); draw(); };
      });
    };
    draw();
  }

  // ============================================================
  // NINJA MENU
  // ============================================================
  function ninjaMenu(startTab = 'status') {
    const m = SB.openModal('Ninja', '', { cls: 'wide' });
    let tab = typeof startTab === 'string' ? startTab : 'status';
    const draw = () => {
      const st = SB.state, ps = SB.playerStats(), look = SB.playerLook();
      m.body.innerHTML = '';
      const tabs = ['status', 'jutsu', 'talents', 'weapons', 'wardrobe', 'badges'];
      let inner = '';
      if (tab === 'status') {
        inner = `<div class="grid2" style="gap:14px"><div class="col" style="align-items:center"><div class="sprite-box" style="width:220px;height:220px">${humanImg(look, 6, 'big' + JSON.stringify(look))}</div>
          <div class="row">${st.elements.map(e => `${G.iconImg(e, 3)}`).join('')}</div><div class="muted small-t">${D.RANKS.find(r => r.id === st.rank).name} · Lv ${st.level | 0}</div></div>
          <div class="col" style="gap:2px">
            ${[['Max HP', ps.hp], ['Max Chakra', ps.cp], ['Power', ps.pow], ['Defense', ps.def], ['Agility', ps.agi], ['Crit chance', Math.round(ps.crit * 100) + '%'], ['Evasion', Math.round(ps.evade * 100) + '%'], ['Weapon damage', '+' + ps.wdmg]].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('')}
            <div style="margin-top:8px" class="col small-t">${st.elements.map(e => `<div><b class="el-${e}">${D.ELEMENTS[e].name}</b>: ${D.ELEMENTS[e].ptext}</div>`).join('')}
            ${st.talentEq.map(t => `<div><b class="el-${t}">${D.TALENTS[t].name}</b>: ${D.TALENTS[t].ptext}</div>`).join('')}</div>
            <div class="muted small-t" style="margin-top:8px">Battles won: ${st.stats.wins | 0} · Jutsu cast: ${st.stats.jutsu | 0} · Pets tamed: ${st.stats.tamed | 0}</div></div></div>`;
      } else if (tab === 'jutsu') {
        const learned = st.learned.filter(id => D.JUTSU[id]);
        inner = `<div class="muted small-t">Equipped jutsu appear in battle (max 8). Click to equip or unequip. Talent jutsu are added automatically.</div>
          <div class="row" style="margin:6px 0"><b class="gold-t">Equipped ${st.loadout.length}/8</b></div>
          <div class="grid4">${learned.map(id => { const j = D.JUTSU[id], on = st.loadout.includes(id); return `<button class="jbtn" data-j="${id}" style="${on ? 'border-color:var(--gold);background:#3a3270' : ''}"><span class="eb" style="background:${D.ELEMENTS[j.el].color}"></span>${on ? '★ ' : ''}${j.name}<small>${j.cp} CP · CD ${j.cd} · Lv ${j.lvl}</small></button>`; }).join('')}</div>
          ${st.talentEq.length ? `<div class="muted small-t" style="margin-top:10px">From talents: ${st.talentEq.flatMap(t => D.TALENTS[t].jutsu).map(id => `<b class="el-${D.JUTSU[id].el}">${D.JUTSU[id].name}</b>`).join(', ')}</div>` : ''}
          ${st.notices.some(n => n.t === 'jutsu') ? '<div class="card hl small-t" style="margin-top:10px">New jutsu are waiting to be learned at the Academy!</div>' : ''}`;
      } else if (tab === 'talents') {
        const slots = SB.talentSlots();
        inner = `<div class="muted small-t">Secret talents are rare powers found through hidden quests. Slots: <b class="gold-t">${st.talentEq.length}/${slots}</b>${slots < 2 ? ' (reach Adept rank for a second slot)' : ''}.</div>
          <div class="grid2" style="margin-top:8px">${Object.values(D.TALENTS).map(t => {
            const own = st.talents.includes(t.id), on = st.talentEq.includes(t.id);
            if (!own) return `<div class="card lock"><b>??? Secret Talent</b><div class="small-t muted">${t.id === 'shadow' ? 'Whispers speak of a hermit in the bamboo who guards scrolls of shadow…' : 'A legendary monk trains at the summit of a burning mountain…'}</div></div>`;
            return `<div class="card ${on ? 'hl' : ''}"><div class="row">${G.iconImg(t.icon, 4)}<b class="grow el-${t.id}">${t.name}</b><button class="btn small ${on ? 'red' : 'gold'}" data-t="${t.id}">${on ? 'Unequip' : 'Equip'}</button></div>
              <div class="small-t muted">${t.desc}</div><div class="small-t gold-t">Passive: ${t.ptext}</div><div class="small-t">Jutsu: ${t.jutsu.map(j => D.JUTSU[j].name).join(', ')}</div></div>`;
          }).join('')}</div>`;
      } else if (tab === 'weapons') {
        inner = `<div class="grid2">${st.weapons.map(id => { const w = D.WEAPONS[id], on = st.weapon === id; return `<div class="card row ${on ? 'hl' : ''}"><div class="sprite-box" style="width:64px;height:64px">${humanImg(Object.assign({}, look, { weapon: w.shape, weaponColor: w.color }), 2, 'wq' + id + JSON.stringify(look))}</div>
          <div class="grow"><b class="r-${w.rarity}">${w.name}</b><div class="small-t">+${w.dmg} damage${w.desc ? ' · ' + w.desc : ''}</div></div>${on ? '<span class="el-wind small-t">Equipped</span>' : `<button class="btn small gold" data-w="${id}">Equip</button>`}</div>`; }).join('')}</div>`;
      } else if (tab === 'wardrobe') {
        inner = `<div class="grid2" style="gap:14px"><div class="sprite-box" style="height:300px">${humanImg(look, 8, 'wr' + JSON.stringify(look))}</div><div class="col scroll" style="max-height:330px">
          ${['outfit', 'back', 'acc'].map(slot => `<h3>${{ outfit: 'Outfit', back: 'Back', acc: 'Accessory' }[slot]}</h3><div class="row wrap">${st.owned.filter(id => D.COSMETICS[id].slot === slot).map(id => `<button class="btn small ${st.cos[slot] === id ? 'sel' : ''}" data-c="${id}">${D.COSMETICS[id].name}</button>`).join('')}</div>`).join('')}
          <div class="muted small-t">Buy more at Mei's Tailor. Rare ones drop from bosses and hidden quests.</div></div></div>`;
      } else if (tab === 'badges') {
        inner = `<div class="grid4">${D.RANKS.slice(1).map(r => { const has = st.badges.includes(r.id); return `<div class="card col ${has ? 'hl' : 'lock'}" style="align-items:center;text-align:center">${has ? G.iconImg('crest', 6) : G.iconImg('lock', 6)}<b>${r.name} Crest</b><div class="small-t muted">${has ? 'Earned!' : `Rank exam at Lv ${r.lvl}`}</div></div>`; }).join('')}</div>`;
      }
      const body = SB.h(`<div class="col" style="height:430px"><div class="tabs">${tabs.map(t => `<button class="btn small ${tab === t ? 'sel' : ''}" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div><div class="scroll grow" style="padding-right:6px">${inner}</div></div>`);
      m.body.appendChild(body);
      body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
      body.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
        const id = b.dataset.j;
        if (st.loadout.includes(id)) st.loadout = st.loadout.filter(x => x !== id);
        else if (st.loadout.length < 8) st.loadout.push(id); else { SB.toast('Loadout full (8). Unequip one first.', '#e5484d'); return; }
        SB.save(); draw();
      });
      body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
        const id = b.dataset.t;
        if (st.talentEq.includes(id)) st.talentEq = st.talentEq.filter(x => x !== id);
        else if (st.talentEq.length < SB.talentSlots()) st.talentEq.push(id); else { SB.toast('No free talent slot.', '#e5484d'); return; }
        SB.save(); draw();
      });
      body.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { st.weapon = b.dataset.w; SB.audio.sfx('select'); SB.save(); draw(); });
      body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const c = D.COSMETICS[b.dataset.c]; st.cos[c.slot] = b.dataset.c; SB.audio.sfx('select'); SB.save(); draw(); });
    };
    draw();
    m.done.then(() => SB.scene === Village && Village.render());
  }

  // ============================================================
  // TEAM
  // ============================================================
  function teamMenu() {
    const m = SB.openModal('Team', '', { cls: 'wide' });
    const draw = () => {
      const st = SB.state;
      m.body.innerHTML = '';
      const body = SB.h(`<div class="col" style="gap:10px;height:430px">
        <div class="row"><div class="muted grow">Pick up to <b class="gold-t">2 allies</b> to bring into battle. They level up with you.</div>
          <button class="btn small ${st.settings.autoAllies ? 'sel' : ''}" data-auto="1">Allies: ${st.settings.autoAllies ? 'Auto' : 'Manual'}</button>
          <button class="btn small ${st.settings.autoPet !== false ? 'sel' : ''}" data-autopet="1">Pet: ${st.settings.autoPet !== false ? 'Auto' : 'Manual'}</button></div>
        <div class="grid3 scroll grow" style="align-content:start">${['aoi', 'daichi', 'kenji'].map(id => {
          const a = D.ALLIES[id], un = st.allies.includes(id), on = st.team.includes(id);
          if (!un) return `<div class="card lock col" style="align-items:center;text-align:center"><div class="sprite-box" style="width:100%;height:120px;filter:brightness(0) invert(1) opacity(.22)">${humanImg(a.look, 3, 'al' + id)}</div><b>???</b><div class="small-t muted">Meet them in the story.</div></div>`;
          const s = SB.allyStats(id, st.level);
          return `<div class="card ${on ? 'hl' : ''} col" style="gap:4px"><div class="sprite-box" style="height:120px">${humanImg(a.look, 3, 'al' + id)}</div>
            <div class="row"><b class="grow">${a.full}</b>${elTag(a.el)}</div><div class="small-t gold-t">${a.role}</div><div class="small-t muted">${a.bio}</div>
            <div class="small-t">HP ${s.hp} · Pow ${s.pow} · Def ${s.def} · Agi ${s.agi}</div>
            <div class="small-t">${SB.allySkills(id, st.level).map(j => D.JUTSU[j].name).join(' · ')}</div>
            <button class="btn small ${on ? 'red' : 'gold'}" data-a="${id}">${on ? 'Remove' : 'Add to team'}</button></div>`;
        }).join('')}</div></div>`);
      m.body.appendChild(body);
      body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const id = b.dataset.a;
        if (st.team.includes(id)) st.team = st.team.filter(x => x !== id);
        else { if (st.team.length >= 2) st.team.shift(); st.team.push(id); }
        SB.audio.sfx('select'); SB.save(); draw();
      });
      body.querySelector('[data-auto]').onclick = () => { st.settings.autoAllies = !st.settings.autoAllies; SB.save(); draw(); };
      body.querySelector('[data-autopet]').onclick = () => { st.settings.autoPet = st.settings.autoPet === false; SB.save(); draw(); };
    };
    draw();
    m.done.then(() => SB.scene === Village && Village.render());
  }

  // ============================================================
  // BAG / SETTINGS
  // ============================================================
  function bagMenu() {
    const st = SB.state;
    const ids = Object.keys(st.items).filter(k => st.items[k] > 0 && D.ITEMS[k]);
    SB.openModal('Bag', `<div class="grid2">${ids.length ? ids.map(k => `<div class="card row">${G.iconImg(D.ITEMS[k].icon, 4)}<div class="grow"><b>${D.ITEMS[k].name}</b> <span class="gold-t">×${st.items[k] | 0}</span><div class="small-t muted">${D.ITEMS[k].desc}</div></div></div>`).join('') : '<div class="muted">Your bag is empty.</div>'}</div>`, { cls: '' });
  }
  function settingsMenu() {
    const st = SB.state, s = st.settings;
    const m = SB.openModal('Settings', `<div class="col" style="gap:12px">
      <label class="row"><span style="width:140px">Music</span><input type="range" id="set-music" min="0" max="1" step="0.05" value="${+s.music || 0}"></label>
      <label class="row"><span style="width:140px">Sound effects</span><input type="range" id="set-sfx" min="0" max="1" step="0.05" value="${+s.sfx || 0}"></label>
      <div class="row"><span style="width:140px">Battle speed</span>${[1, 2, 3].map(v => `<button class="btn small ${s.speed === v ? 'sel' : ''}" data-sp="${v}">${v}x</button>`).join('')}</div>
      <div class="row"><span style="width:140px">Allies in battle</span><button class="btn small ${s.autoAllies ? 'sel' : ''}" data-al="1">Auto</button><button class="btn small ${!s.autoAllies ? 'sel' : ''}" data-al="0">Manual</button></div>
      <div class="row"><span style="width:140px">Pet in battle</span><button class="btn small ${s.autoPet !== false ? 'sel' : ''}" data-ap="1">Auto</button><button class="btn small ${s.autoPet === false ? 'sel' : ''}" data-ap="0">Manual</button></div>
      <div class="card col" style="gap:6px"><b>Save</b><div class="small-t muted">Your progress saves automatically in this browser${SB.cloud.on ? ' and to your account' : ''}. Copy a save code as a backup, or to move your ninja to another device.</div>
        <div class="row"><button class="btn small" data-a="copy">Copy save code</button><button class="btn small" data-a="title">Back to title</button><button class="btn small red" data-a="wipe">Delete save</button></div>
        <textarea class="code" id="save-code" readonly style="display:none" aria-label="Save code"></textarea></div></div>`, { cls: 'narrow' });
    const b = m.body;
    b.querySelector('#set-music').oninput = e => { s.music = +e.target.value; SB.audio.setVolume('music', s.music); };
    b.querySelector('#set-sfx').oninput = e => { s.sfx = +e.target.value; SB.audio.setVolume('sfx', s.sfx); SB.audio.sfx('coin'); };
    b.querySelectorAll('[data-sp]').forEach(x => x.onclick = () => { s.speed = +x.dataset.sp; b.querySelectorAll('[data-sp]').forEach(y => y.classList.toggle('sel', y === x)); });
    b.querySelectorAll('[data-al]').forEach(x => x.onclick = () => { s.autoAllies = x.dataset.al === '1'; b.querySelectorAll('[data-al]').forEach(y => y.classList.toggle('sel', y === x)); });
    b.querySelectorAll('[data-ap]').forEach(x => x.onclick = () => { s.autoPet = x.dataset.ap === '1'; b.querySelectorAll('[data-ap]').forEach(y => y.classList.toggle('sel', y === x)); });
    b.querySelector('[data-a=copy]').onclick = async () => {
      const code = SB.exportCode(); const ta = b.querySelector('#save-code'); ta.style.display = 'block'; ta.value = code; ta.select();
      try { await navigator.clipboard.writeText(code); SB.toast('Save code copied!'); } catch (e) { SB.toast('Select the code and copy it.'); }
    };
    b.querySelector('[data-a=title]').onclick = () => { SB.save(); m.close(); SB.go(Title); };
    b.querySelector('[data-a=wipe]').onclick = async () => {
      if (!(await SB.confirm('Delete your save permanently? This cannot be undone.', 'Delete', 'Keep it'))) return;
      SB.wipeSave(); m.close(); SB.go(Title);
    };
    m.done.then(() => SB.save());
  }

  // ============================================================
  // WORLD MAP & REGIONS
  // ============================================================
  const WorldMap = {
    enter(openRegion) {
      SB.audio.play('village');
      SB.ui.innerHTML = '';
      const pins = [`<div class="map-pin here" data-v="1" style="left:${200 * 2}px;top:${150 * 2}px"><div class="dot"></div><div class="lbl">Tsukimori Village</div></div>`]
        .concat(Object.entries(D.REGIONS).map(([id, r]) => { const un = SB.regionUnlocked(id); return `<div class="map-pin ${un ? '' : 'lock'}" data-r="${id}" style="left:${r.pos[0] * 2}px;top:${r.pos[1] * 2}px"><div class="dot"></div><div class="lbl">${un ? r.name : '???'}</div><div class="lr">${un ? `Lv ${r.lv[0]}–${r.lv[1]}` : 'Locked'}</div></div>`; }));
      const ui = SB.h(`<div style="position:absolute;inset:0">${pins.join('')}
        <div class="panel" style="position:absolute;left:14px;top:14px;padding:6px 14px"><h3>World Map</h3><div class="small-t muted">Choose where to go.</div></div>
        <div class="gold panel" style="position:absolute;right:14px;top:14px;padding:6px 14px;font:700 18px 'Pixelify Sans'">${coin(SB.state.gold)} · Lv ${SB.state.level | 0}</div></div>`);
      SB.ui.appendChild(ui);
      ui.querySelector('[data-v]').onclick = () => SB.go(Village);
      ui.querySelectorAll('[data-r]').forEach(p => p.onclick = () => {
        if (!SB.regionUnlocked(p.dataset.r)) { SB.audio.sfx('error'); SB.toast('Progress the story to unlock this region.'); return; }
        regionMenu(p.dataset.r);
      });
      if (openRegion) setTimeout(() => regionMenu(openRegion), 60);
    },
    draw(ctx) { ctx.drawImage(SB.bg.get('map'), 0, 0); },
  };

  const BOSS_DROPS = {
    bandit_chief: [{ type: 'weapon', id: 'redband_blade', chance: 0.35 }, { type: 'weapon', id: 'viper_fang', chance: 0.35 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.3 }],
    bog_king: [{ type: 'weapon', id: 'marsh_harpoon', chance: 0.4 }, { type: 'cos', id: 'a_crown', chance: 0.25 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.4 }],
    thunderhide: [{ type: 'weapon', id: 'thunder_claws', chance: 0.4 }, { type: 'weapon', id: 'geode_hammer', chance: 0.3 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.4 }],
    iron_monk: [{ type: 'weapon', id: 'cinder_blade', chance: 0.35 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.5 }],
  };
  function scrollDrop(chance) {
    const st = SB.state;
    if (!SB.flag('hermit_hint') || SB.flag('hermit_done') || (st.items.shadow_scroll || 0) >= 3) return [];
    return Math.random() < chance ? [{ type: 'item', id: 'shadow_scroll', n: 1 }] : [];
  }

  function regionMenu(id) {
    const r = D.REGIONS[id], st = SB.state;
    const board = SB.refreshBoard(id);
    const m = SB.openModal(r.name, '', { cls: 'wide' });
    const hermitReady = id === 'bamboo' && SB.flag('hermit_hint') && !SB.flag('hermit_done') && (st.items.shadow_scroll || 0) >= 3;
    const bossDef = D.ENEMIES[r.boss];
    const lvl = SB.enemyLevelFor(id);
    const co = SB.coop.ready(); // a friend is in your room: these fights are co-op
    const raid = D.RAIDS[id], raidDef = D.ENEMIES[raid.boss], raidOpen = !!SB.flag('boss_' + id);
    const raidCard = `<div class="card ${raidOpen && co ? 'hl' : ''}"><div class="row"><b class="grow el-fire">⚔ Co-op Raid: ${raidOpen ? raidDef.name : '???'}</b><span class="small-t">Lv ${raid.lv}</span>${raidOpen ? `<button class="btn small red ${co ? '' : 'off'}" data-raid="1">Raid</button>` : ''}</div>
      <div class="small-t muted">${!raidOpen ? `Beat ${bossDef.name} to unlock this region's co-op raid.` : (co ? '' : '<b>Needs a friend in your co-op room.</b> ') + raid.text + ' Drops exclusive weapons and outfits.'}${SB.flag('raid_' + id) ? ' <b class="el-wind">✓ Cleared</b>' : ''}</div></div>`;
    const body = SB.h(`<div class="col" style="gap:10px;height:430px">
      <div class="row"><div class="muted grow">${r.desc}</div>${co ? `<span class="tag el-wind">👥 Co-op with ${SB.esc(SB.coop.guestState.name)}</span>` : ''}<span class="tag gold-t">Lv ${r.lv[0]}–${r.lv[1]}</span></div>
      ${st.level > r.lv[1] + 3 ? '<div class="card small-t">⚠ You\'ve outgrown this region. Enemies here give less XP. Try a harder region!</div>' : st.level < r.lv[0] ? '<div class="card small-t el-fire">⚠ Danger: enemies here are stronger than you.</div>' : ''}
      <div class="grid2 grow scroll" style="align-content:start;padding-right:6px">
        ${board.map((mi, slot) => { const t = D.MISSIONS[id][mi]; return `<div class="card"><div class="row"><b class="grow">${t.name}</b><span class="gold-t">${'★'.repeat(t.stars)}<span class="dim">${'★'.repeat(3 - t.stars)}</span></span></div>
          <div class="small-t muted">${t.text}</div><div class="row small-t" style="margin-top:4px"><span>${t.waves.length} wave${t.waves.length > 1 ? 's' : ''} · ~Lv ${lvl}</span><span class="grow"></span><button class="btn small gold" data-m="${slot}">Go</button></div></div>`; }).join('')}
        <div class="card"><div class="row"><b class="grow">🐾 Patrol</b><button class="btn small green" data-p="1">Patrol</button></div><div class="small-t muted">Roam the region and meet wild creatures. Great for taming. Wild here: ${r.wild.map(([e]) => { const P = D.PETS[D.ENEMIES[e].tame]; return `${P.name} (${roleName(P.role)})`; }).join(', ')}.</div></div>
        <div class="card"><div class="row"><b class="grow el-fire">👹 Boss: ${bossDef.name}</b><span class="small-t">Lv ${r.bossLv}</span><button class="btn small red" data-b="1">Challenge</button></div><div class="small-t muted">${id === 'ridge' && !SB.flag('monk_done') ? 'Defeat him to learn a secret talent!' : 'Optional. Drops rare weapons and items.'}</div></div>
        ${raidCard}
        ${hermitReady ? `<div class="card hl"><div class="row"><b class="grow el-shadow">📜 The Hermit's Trial</b><button class="btn small gold" data-h="1">Enter</button></div><div class="small-t muted">The three Shadow Scrolls are pulling you deeper into the grove…</div></div>` : ''}
      </div></div>`);
    m.body.appendChild(body);
    body.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      m.close();
      const slot = +b.dataset.m, t = D.MISSIONS[id][board[slot]];
      const L = SB.enemyLevelFor(id);
      const waves = t.waves.map(w => w.map(e => ({ id: e, lv: Math.max(1, L + SB.randi(-1, 0)) })));
      const res = await SB.battle({ coop: SB.coop.ready(), title: t.name, bg: r.bg, waves, canFlee: true, xpMul: 1 + 0.1 * t.stars, goldMul: 1 + 0.15 * t.stars, bonusXp: Math.round((10 + L * 5) * t.stars * 0.6), drops: scrollDrop(id === 'bamboo' ? 0 : 0.22) });
      if (res.result === 'win') SB.refreshBoard(id, slot);
      SB.save(); SB.go(WorldMap, id);
    });
    body.querySelector('[data-p]').onclick = async () => {
      m.close();
      const n = SB.weighted([[1, 3], [2, 4], [3, 2]]);
      const night = SB.bg.villageMode() === 'night';
      const list = [];
      for (let i = 0; i < n; i++) {
        const L = SB.enemyLevelFor(id);
        if (Math.random() < (night ? 0.08 : 0.03) && !list.some(e => e.id === 'w_moon_hare')) list.push({ id: 'w_moon_hare', lv: L + 1 });
        else list.push({ id: Math.random() < 0.65 ? SB.weighted(r.wild) : SB.weighted(r.pool), lv: L });
      }
      const res = await SB.battle({ coop: SB.coop.ready(), title: 'Patrol: ' + r.name, bg: r.bg, waves: [list], canFlee: true, drops: scrollDrop(id === 'bamboo' ? 0 : 0.08), intro: list.some(e => e.id === 'w_moon_hare') ? '✨ A <b class="gold-t">Moon Hare</b> appears! Incredibly rare!' : null });
      SB.save(); SB.go(WorldMap, id);
    };
    body.querySelector('[data-b]').onclick = async () => {
      m.close();
      const first = r.boss === 'iron_monk' && !SB.flag('monk_done');
      // the Iron Monk's first duel teaches a secret talent, so it stays solo
      const res = await SB.battle({ coop: !first && SB.coop.ready(), title: bossDef.name, bg: r.bg, music: 'boss', waves: [[{ id: r.boss, lv: r.bossLv }]], canFlee: true, canTame: false, drops: first ? [] : BOSS_DROPS[r.boss], xpMul: 1.2 });
      if (res.result === 'win') SB.flag('boss_' + id, true); // unlocks this region's co-op raid
      if (res.result === 'win' && first) await SB.ironMonkFirst();
      SB.save(); SB.go(WorldMap, id);
    };
    const rb = body.querySelector('[data-raid]');
    if (rb) rb.onclick = async () => {
      if (!SB.coop.ready()) { SB.audio.sfx('error'); SB.toast('Raids need a friend in your co-op room. Press <b>👥 Co-op</b> in the village.'); return; }
      m.close();
      const res = await SB.battle({ coop: true, raid: true, title: 'RAID · ' + raidDef.name, bg: r.bg, music: 'boss', waves: [[{ id: raid.boss, lv: raid.lv }]], canFlee: true, canTame: false, drops: raid.drops, xpMul: 1.5, goldMul: 1.5,
        intro: `⚔ <b class="el-fire">${raidDef.name}</b> blocks the way! Fight together!` });
      if (res.result === 'win') SB.flag('raid_' + id, true);
      SB.save(); SB.go(WorldMap, id);
    };
    const hb = body.querySelector('[data-h]');
    if (hb) hb.onclick = async () => { m.close(); await SB.hermitQuest(); SB.save(); SB.go(WorldMap, id); };
  }

  SB.screens = { Title, Create, Village, WorldMap, ninjaMenu };
})();
