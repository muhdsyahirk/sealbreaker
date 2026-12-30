'use strict';
// ============================================================
// Game state, saving, stats and progression
// ============================================================
(() => {
  const D = SB.data;
  const KEY = 'sealbreaker.save.v1';
  SB.state = null;

  SB.newState = (name, look, firstWeapon) => ({
    v: 1, savedAt: Date.now(), playTime: 0, chapter: 1,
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
    settings: { music: 0.45, sfx: 0.7, speed: 1, autoAllies: true },
  });

  // ---------------- save / load ----------------
  const ls = (() => { try { const t = '__sb'; localStorage.setItem(t, '1'); localStorage.removeItem(t); return localStorage; } catch (e) { return null; } })();
  SB.save = () => {
    const st = SB.state; if (!st) return;
    st.savedAt = Date.now();
    const json = JSON.stringify(st);
    if (ls) try { ls.setItem(KEY, json); } catch (e) { /* storage full or blocked */ }
    SB.cloud.queue(json, st.savedAt);
  };
  SB.loadLocal = () => { if (!ls) return null; try { const j = ls.getItem(KEY); return j ? JSON.parse(j) : null; } catch (e) { return null; } };
  SB.wipeSave = () => { if (ls) try { ls.removeItem(KEY); } catch (e) { } SB.cloud.queue(null, Date.now()); SB.state = null; };
  SB.exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(SB.state))));
  SB.importCode = code => { const st = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); if (!st || !st.name || !st.look) throw new Error('bad'); return SB.migrate(st); };
  SB.migrate = st => {
    const base = SB.newState(st.name, st.look);
    for (const k in base) if (st[k] === undefined) st[k] = base[k];
    st.settings = Object.assign(base.settings, st.settings || {});
    st.quest = Object.assign(base.quest, st.quest || {});
    st.story = Object.assign(base.story, st.story || {}); st.story.flags = st.story.flags || {};
    st.items = st.items || {};
    return st;
  };

  // Cloud save via the artifact db capability (only when hosted on claude.ai)
  SB.cloud = (() => {
    let doc = null, ready = false, pending = null, writing = false;
    async function init() {
      try {
        if (!window.claude || !window.claude.use) return null;
        const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
        if (!db || !user) return null;
        const id = await user.id(); if (!id) return null;
        doc = db.doc('data/users/' + id + '/save');
        const snap = await Promise.race([doc.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
        ready = true;
        if (pending) flush();
        if (snap && snap.exists) { const d = snap.data(); if (d && d.json) return { json: d.json, at: d.at || 0 }; }
        return { json: null, at: 0 };
      } catch (e) { return null; }
    }
    async function flush() {
      if (!ready || !doc || writing || !pending || api.hold) return;
      writing = true; const p = pending; pending = null;
      try { await doc.set({ json: p.json, at: p.at }); } catch (e) { /* ignore */ }
      writing = false; if (pending) setTimeout(flush, 1500);
    }
    function queue(json, at) { pending = { json, at }; if (ready) { clearTimeout(queue._t); queue._t = setTimeout(flush, 800); } }
    // hold: no cloud writes until we know whether the account already has a newer save
    const api = { init, queue, hold: true, release() { api.hold = false; if (pending) flush(); }, get on() { return ready; } };
    return api;
  })();

  // ---------------- looks ----------------
  SB.playerLook = (st = SB.state, opts = {}) => {
    const l = JSON.parse(JSON.stringify(st.look));
    const o = D.COSMETICS[st.cos.outfit] || D.COSMETICS.o_custom;
    if (!o.custom) { l.cloth = Object.assign({}, o.cloth, { vest: o.vest }); l.outfitStyle = o.style; } else l.outfitStyle = 'gi';
    const b = D.COSMETICS[st.cos.back]; l.back = b ? b.item : 'none';
    const a = D.COSMETICS[st.cos.acc]; l.acc = a ? a.item : 'none'; if (a && a.accColor) l.accColor = a.accColor;
    const w = D.WEAPONS[st.weapon] || D.WEAPONS.training_kunai;
    l.weapon = opts.noWeapon ? 'none' : w.shape; if (w.color) l.weaponColor = w.color;
    return l;
  };

  // ---------------- stats ----------------
  function applyMods(s, mods) {
    if (!mods) return;
    if (mods.hp) s.hp *= 1 + mods.hp; if (mods.pow) s.pow *= 1 + mods.pow; if (mods.def) s.def *= 1 + mods.def;
    if (mods.agi) s.agi *= 1 + mods.agi; if (mods.crit) s.crit += mods.crit; if (mods.evade) s.evade += mods.evade;
  }
  SB.playerStats = (st = SB.state) => {
    const L = st.level;
    const s = { hp: 90 + L * 18, cp: 40 + L * 5, pow: 10 + L * 2.2, def: 4 + L * 1.15, agi: 10 + L * 0.6, crit: 0.06, evade: 0.05, wdmg: 0, cpRegen: 0, boost: {}, wfx: null };
    st.elements.forEach(e => applyMods(s, D.ELEMENTS[e].passive));
    st.talentEq.forEach(t => D.TALENTS[t] && applyMods(s, D.TALENTS[t].passive));
    const w = D.WEAPONS[st.weapon];
    if (w) { s.wdmg = w.dmg; if (w.crit) s.crit += w.crit; if (w.def) s.def *= 1 + w.def; if (w.cpRegen) s.cpRegen = w.cpRegen; s.boost = w.boost || {}; s.wfx = w.fx || null; }
    s.hp = Math.round(s.hp); s.cp = Math.round(s.cp); s.pow = Math.round(s.pow); s.def = Math.round(s.def); s.agi = Math.round(s.agi);
    return s;
  };
  SB.allyStats = (id, L) => {
    const a = D.ALLIES[id], m = a.m;
    const s = { hp: (90 + L * 18) * m.hp, cp: 40 + L * 5, pow: (10 + L * 2.2) * m.pow, def: (4 + L * 1.15) * m.def, agi: (10 + L * 0.6) * m.agi, crit: 0.06, evade: 0.05, wdmg: 3 + L * 1.1, boost: {} };
    applyMods(s, D.ELEMENTS[a.el] && D.ELEMENTS[a.el].passive);
    s.hp = Math.round(s.hp); s.pow = Math.round(s.pow); s.def = Math.round(s.def); s.agi = Math.round(s.agi);
    return s;
  };
  SB.allySkills = (id, L) => D.ALLIES[id].skills.filter(([, lv]) => L >= lv).map(([j]) => j);
  SB.petStats = pet => {
    const p = D.PETS[pet.id], m = p.m, L = pet.level;
    return { hp: Math.round((70 + L * 14) * m.hp), cp: 0, pow: Math.round((8 + L * 1.9) * m.pow), def: Math.round((3 + L * 1.0) * m.def), agi: Math.round((10 + L * 0.62) * m.agi), crit: 0.06, evade: 0.06, wdmg: 0, boost: {} };
  };
  SB.petMoves = pet => D.PETS[pet.id].moves.filter(mv => pet.level >= mv.lvl);
  SB.enemyStats = (e, L) => {
    const m = e.m;
    return { hp: Math.round((40 + L * 18) * m.hp), cp: 999, pow: Math.round((8 + L * 2.6 + L * L * 0.045) * m.pow), def: Math.round((3 + L * 1.0) * m.def), agi: Math.round((9 + L * 0.55) * m.agi), crit: 0.05, evade: 0.04, wdmg: 0, boost: {} };
  };

  // ---------------- progression ----------------
  SB.availableJutsu = (st = SB.state) => Object.values(D.JUTSU).filter(j => st.elements.includes(j.el) && j.lvl <= st.level);
  SB.gainXP = amount => {
    const st = SB.state, res = { levels: [], jutsu: [] };
    if (st.level >= D.LEVEL_CAP) { st.xp = 0; return res; }
    st.xp += amount;
    while (st.level < D.LEVEL_CAP && st.xp >= D.xpNeeded(st.level)) {
      st.xp -= D.xpNeeded(st.level); st.level++; res.levels.push(st.level);
      const nj = Object.values(D.JUTSU).filter(j => st.elements.includes(j.el) && j.lvl === st.level);
      nj.forEach(j => { res.jutsu.push(j); st.notices.push({ t: 'jutsu', id: j.id }); });
    }
    if (st.level >= D.LEVEL_CAP) st.xp = 0;
    return res;
  };
  SB.gainPetXP = amount => {
    const st = SB.state; const pet = st.pets.find(p => p.uid === st.petActive); if (!pet) return null;
    const before = pet.level; pet.xp += amount;
    while (pet.level < st.level && pet.xp >= D.petXpNeeded(pet.level)) { pet.xp -= D.petXpNeeded(pet.level); pet.level++; }
    if (pet.level >= st.level) pet.xp = Math.min(pet.xp, D.petXpNeeded(pet.level) - 1);
    return pet.level > before ? { pet, from: before } : null;
  };
  SB.addItem = (id, n = 1) => { const it = SB.state.items; it[id] = (it[id] || 0) + n; };
  SB.useItem = id => { const it = SB.state.items; if (!it[id]) return false; it[id]--; return true; };
  SB.addPet = (id, level) => {
    const st = SB.state;
    const pet = { uid: SB.uid(), id, level: Math.max(1, level), xp: 0, nick: D.PETS[id].name };
    st.pets.push(pet); if (!st.petActive) st.petActive = pet.uid; st.stats.tamed++;
    return pet;
  };
  SB.giveWeapon = id => { const st = SB.state; if (!st.weapons.includes(id)) st.weapons.push(id); };
  SB.giveCos = id => { const st = SB.state; if (!st.owned.includes(id)) st.owned.push(id); };
  SB.learn = id => {
    const st = SB.state; if (st.learned.includes(id)) return;
    st.learned.push(id);
    if (st.loadout.length < 8) st.loadout.push(id);
    st.notices = st.notices.filter(n => !(n.t === 'jutsu' && n.id === id));
  };
  SB.talentSlots = (st = SB.state) => st.rank === 'initiate' ? 1 : 2;
  SB.storyDone = id => SB.state.story.done.includes(id);
  SB.flag = (k, v) => { if (v === undefined) return SB.state.story.flags[k]; SB.state.story.flags[k] = v; };

  SB.refreshBoard = (region, replaceIdx = null) => {
    const st = SB.state, list = D.MISSIONS[region]; if (!list) return [];
    let b = st.board[region];
    if (!b || b.length !== 4 || replaceIdx === 'all') { b = SB.shuffle(list.map((_, i) => i)).slice(0, 4); }
    else if (replaceIdx != null) {
      const avail = list.map((_, i) => i).filter(i => !b.includes(i));
      if (avail.length) b[replaceIdx] = SB.pick(avail);
    }
    st.board[region] = b; return b;
  };
  SB.regionUnlocked = id => { const r = D.REGIONS[id]; return !r.unlock || !!SB.flag('region_' + r.unlock); };
  SB.enemyLevelFor = region => {
    const r = D.REGIONS[region], L = SB.state.level;
    return SB.clamp(L + SB.randi(-1, 1), r.lv[0], r.lv[1]);
  };

  // hot-reload state preservation (artifact runtime)
  try { const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save: SB.state })); } catch (e) { }
})();
