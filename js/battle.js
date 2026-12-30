'use strict';
// ============================================================
// Turn-based battle system
// ============================================================
(() => {
  const D = SB.data, G = SB.gfx;
  const PSLOT = { player: [142, 172], a0: [72, 138], a1: [88, 193], pet: [200, 192], g0: [34, 166] };
  const ESLOTS = [[350, 180], [410, 148], [414, 192], [302, 150], [300, 194], [456, 172]];
  const BOSS_SLOT = [398, 192], BOSS_ADDS = [[300, 150], [302, 194], [458, 128], [456, 198]];
  const sp = () => (SB.state && SB.state.settings.speed) || 1;
  const T = ms => ms / sp();
  const wait = ms => SB.wait(T(ms));

  // --------- image metrics ---------
  function metrics(img) {
    if (img._m) return img._m;
    const x = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
    let top = img.height, bot = 0;
    for (let y = 0; y < img.height; y++) for (let xx = 0; xx < img.width; xx++) if (x[(y * img.width + xx) * 4 + 3] > 0) { if (y < top) top = y; if (y > bot) bot = y; }
    img._m = { top, bot }; return img._m;
  }

  // --------- statuses ---------
  const has = (u, t) => u.st.some(s => s.t === t);
  const sval = (u, t) => { const s = u.st.find(s => s.t === t); return s ? (s.v || 0) : 0; };
  function addStatus(u, t, turns, v, fresh = true) {
    const ex = u.st.find(s => s.t === t);
    if (ex) { ex.turns = Math.max(ex.turns, turns); ex.v = Math.max(ex.v || 0, v || 0); ex.fresh = ex.fresh || fresh; return; }
    u.st.push({ t, turns, v, fresh });
  }
  const removeStatus = (u, t) => { u.st = u.st.filter(s => s.t !== t); };
  const speedOf = u => u.agi * (has(u, 'haste') ? 1 + sval(u, 'haste') : 1) * (has(u, 'slow') ? 0.65 : 1);

  // --------- skills ---------
  function strikeSkill(u) { return { id: 'strike', name: 'Strike', el: 'none', cp: 0, cd: 0, tgt: 'enemy', mult: 1.0, fx: 'strike', melee: true, isStrike: true }; }
  function norm(src, kindEl) { const s = Object.assign({ cp: 0, cd: 0 }, src); if (!s.el || s.el === 'self') s.el = kindEl || 'none'; return s; }
  function unitSkills(u) {
    if (u.side === 'E') return u.skills.map(k => Object.assign({ id: k }, norm(D.ES[k], u.el)));
    if (u.kind === 'pet') return u.skills.map(m => norm(m, u.el));
    return u.skills.map(id => norm(D.JUTSU[id]));
  }
  const usable = (u, s) => (u.cds[s.id] || 0) <= 0 && (u.side === 'E' || u.cp >= (s.cp || 0));

  // --------- particles & effects ---------
  class FX {
    constructor() { this.parts = []; this.items = []; }
    p(x, y, vx, vy, life, c, size = 2, g = 0) { this.parts.push({ x, y, vx, vy, life, max: life, c, size, g }); }
    burst(x, y, cols, n = 16, spd = 1.6, life = 520, g = 0.03, size = 2) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = spd * (0.4 + Math.random()); this.p(x, y, Math.cos(a) * v, Math.sin(a) * v - 0.5, life * (0.6 + Math.random() * 0.6), cols[i % cols.length], size, g); } }
    rise(x, y, cols, n = 14, w = 26) { for (let i = 0; i < n; i++) this.p(x + (Math.random() - 0.5) * w, y - Math.random() * 30, (Math.random() - 0.5) * 0.2, -0.5 - Math.random() * 0.8, 700 + Math.random() * 400, cols[i % cols.length], 2, 0); }
    fall(x, y, cols, n = 14, w = 30) { for (let i = 0; i < n; i++) this.p(x + (Math.random() - 0.5) * w, y - 60 - Math.random() * 40, 0, 1.4 + Math.random(), 600, cols[i % cols.length], 1, 0.02); }
    add(ms, draw) { return new Promise(r => this.items.push({ t0: SB.time, ms: T(ms), draw, r })); }
    proj(x0, y0, x1, y1, o = {}) {
      const ms = o.ms || 320, cols = o.cols || ['#fff'], size = o.size || 4;
      return this.add(ms, (ctx, p) => {
        const e = p * p * (3 - 2 * p), x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(p * Math.PI) * (o.arc || 0);
        ctx.fillStyle = cols[0]; ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
        ctx.fillStyle = cols[1] || cols[0]; ctx.fillRect(Math.round(x - size / 4), Math.round(y - size / 4), Math.ceil(size / 2), Math.ceil(size / 2));
        if (Math.random() < 0.9) this.p(x, y, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 260, cols[Math.floor(Math.random() * cols.length)], 2, 0);
      });
    }
    bolt(x0, y0, x1, y1, col = '#ffe14d', ms = 220, w = 2) {
      const pts = []; const n = 9; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t + (i && i < n ? (Math.random() - 0.5) * 14 : 0), y0 + (y1 - y0) * t + (i && i < n ? (Math.random() - 0.5) * 6 : 0)]); }
      return this.add(ms, (ctx, p) => {
        ctx.globalAlpha = 1 - p * 0.6; ctx.strokeStyle = col; ctx.lineWidth = w + 2; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, w - 1); ctx.stroke(); ctx.globalAlpha = 1;
      });
    }
    slash(x, y, col = '#ffffff', r = 16, dir = 1, ms = 220) {
      return this.add(ms, (ctx, p) => {
        ctx.globalAlpha = 1 - p; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
        const a0 = dir > 0 ? -2.4 : -0.7, a1 = a0 + 1.7 * dir * Math.min(1, p * 2.2);
        ctx.arc(x, y, r, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
      });
    }
    ring(x, y, col, r0 = 4, r1 = 30, ms = 420, ry = 0.45) {
      return this.add(ms, (ctx, p) => { ctx.globalAlpha = 1 - p; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r0 + (r1 - r0) * p, (r0 + (r1 - r0) * p) * ry, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; });
    }
    pillar(x, y, cols, w = 16, h = 90, ms = 500) {
      return this.add(ms, (ctx, p) => {
        const a = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8, ww = w * (0.5 + 0.5 * Math.sin(Math.min(1, p * 3) * 1.57));
        ctx.globalAlpha = a; ctx.fillStyle = cols[0]; ctx.fillRect(Math.round(x - ww / 2), y - h, Math.round(ww), h);
        ctx.fillStyle = cols[1] || '#fff'; ctx.fillRect(Math.round(x - ww / 6), y - h, Math.max(1, Math.round(ww / 3)), h); ctx.globalAlpha = 1;
        if (Math.random() < 0.6) this.p(x + (Math.random() - 0.5) * w, y - Math.random() * h, 0, -0.8, 400, cols[0], 2, 0);
      });
    }
    sweep(x0, x1, yTop, yBot, cols, ms = 520) {
      return this.add(ms, (ctx, p) => {
        const x = x0 + (x1 - x0) * p;
        for (let i = 0; i < 5; i++) this.p(x + (Math.random() - 0.5) * 10, yTop + Math.random() * (yBot - yTop), (x1 > x0 ? 1 : -1) * (0.6 + Math.random()), -0.3 - Math.random() * 0.4, 380, cols[Math.floor(Math.random() * cols.length)], 3, 0);
      });
    }
    swirl(x, y, cols, r = 22, ms = 600) {
      return this.add(ms, (ctx, p) => {
        for (let i = 0; i < 4; i++) { const a = p * 14 + i * 1.57, rr = r * (1 - p * 0.6); ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr * 0.5), 3, 3); this.p(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.5, 0, -0.2, 300, cols[i % cols.length], 2, 0); }
      });
    }
    crescent(x0, x1, y, cols, ms = 560) {
      return this.add(ms, (ctx, p) => {
        const x = x0 + (x1 - x0) * p; ctx.globalAlpha = 1 - p * 0.3; ctx.strokeStyle = cols[0]; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, 40, -1.2, 1.2); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) this.p(x + Math.cos(-1.2 + Math.random() * 2.4) * 40, y + Math.sin(-1.2 + Math.random() * 2.4) * 40, -0.5, 0, 300, cols[i % cols.length], 2, 0);
      });
    }
    update(dt) {
      const k = dt / 16;
      for (const p of this.parts) { p.x += p.vx * k; p.y += p.vy * k; p.vy += p.g * k; p.life -= dt; }
      this.parts = this.parts.filter(p => p.life > 0).slice(-700);
    }
    draw(ctx) {
      for (const it of this.items.slice()) {
        const p = Math.min(1, (SB.time - it.t0) / it.ms);
        it.draw(ctx, p);
        if (p >= 1) { it.r(); this.items = this.items.filter(i => i !== it); }
      }
      for (const p of this.parts) { ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
      ctx.globalAlpha = 1;
    }
  }
  const ELC = {
    fire: ['#ff6a2a', '#ffb03a', '#ffe06a', '#c83a1a'], water: ['#3fa7ff', '#8ad8ff', '#ffffff', '#2a70d0'], wind: ['#7be0a8', '#d8ffe8', '#ffffff', '#3aa070'],
    earth: ['#c99a5b', '#8a6438', '#e8c890', '#5a4028'], lightning: ['#ffe14d', '#ffffff', '#fff6a0', '#c8a020'], shadow: ['#8a5ad8', '#3a1a6a', '#d0b0ff', '#1b1426'],
    iron: ['#c8ced8', '#ffffff', '#8a90a0', '#5a6070'], none: ['#ffffff', '#d8d8e0', '#a8a8b8'], heal: ['#5bd16b', '#c8ffd0', '#ffffff'],
  };
  const SFX_EL = { fire: 'fire', water: 'water', wind: 'wind', earth: 'earth', lightning: 'lightning', shadow: 'shadow', iron: 'iron', none: 'hit' };

  // ============================================================
  class Battle {
    constructor(cfg) {
      this.cfg = cfg; this.fx = new FX(); this.units = []; this.wave = 0; this.turn = 0; this.result = null;
      this.auto = false; this.defeated = []; this.tamed = []; this.addsUsed = new Set(); this.log = ''; this.bgName = cfg.bg || 'training';
      this.bossUnit = null;
    }
    // ---------- setup ----------
    party() { return this.units.filter(u => u.side === 'P'); }
    foes(u) { return this.units.filter(x => x.side !== u.side && !x.dead); }
    friends(u) { return this.units.filter(x => x.side === u.side && !x.dead); }
    alive(side) { return this.units.filter(u => u.side === side && !u.dead); }
    mk(o) {
      const s = o.stats;
      const u = Object.assign({ ox: 0, oy: 0, alpha: 1, flash: 0, dead: false, st: [], cds: {}, ct: 0, uid: SB.uid(), phase: Math.random() * 2 }, o);
      u.maxHP = s.hp; u.hp = o.hp != null ? o.hp : s.hp; u.maxCP = s.cp; u.cp = o.cp != null ? o.cp : s.cp;
      Object.assign(u, { pow: s.pow, def: s.def, agi: s.agi, crit: s.crit, evade: s.evade, wdmg: s.wdmg || 0, boost: s.boost || {}, cpRegen: s.cpRegen || 0, wfx: s.wfx || null });
      return u;
    }
    buildParty() {
      const st = SB.state, cfg = this.cfg;
      const carry = cfg.carry || {};
      const pl = this.mk({ side: 'P', kind: 'player', id: 'player', name: st.name, el: st.elements[0] || 'none', level: st.level, stats: SB.playerStats(st),
        skills: st.loadout.concat(st.talentEq.flatMap(t => D.TALENTS[t].jutsu)), img: G.human(SB.playerLook(st)), scale: 2, flip: false, look: SB.playerLook(st), slot: PSLOT.player });
      this.units.push(pl); this.player = pl;
      const team = cfg.solo ? [] : (cfg.team || st.team).slice(0, 2);
      {
        team.forEach((id, i) => {
          const a = D.ALLIES[id];
          this.units.push(this.mk({ side: 'P', kind: 'ally', id, name: a.name, el: a.el, level: st.level, stats: SB.allyStats(id, st.level), skills: SB.allySkills(id, st.level), ai: a.ai,
            img: G.human(a.look), scale: 2, flip: false, look: a.look, slot: i === 0 ? PSLOT.a0 : PSLOT.a1 }));
        });
        (cfg.guests || []).forEach((id, i) => {
          const a = D.ALLIES[id], L = Math.max(st.level, cfg.guestLv || 0);
          this.units.push(this.mk({ side: 'P', kind: 'ally', guest: true, id, name: a.name, el: a.el, level: L, stats: SB.allyStats(id, L), skills: (cfg.guestSkills && cfg.guestSkills[id]) || a.skills.map(s => s[0]), ai: a.ai,
            img: G.human(a.look), scale: 2, flip: false, look: a.look, slot: team.length === 0 && i === 0 ? PSLOT.a0 : team.length < 2 && i === 0 ? PSLOT.a1 : PSLOT.g0 }));
        });
      }
      const pet = !cfg.noPet && st.pets.find(p => p.uid === st.petActive);
      if (pet) {
        const P = D.PETS[pet.id];
        this.units.push(this.mk({ side: 'P', kind: 'pet', id: pet.id, pet, name: pet.nick || P.name, el: P.el, level: pet.level, stats: SB.petStats(pet), skills: SB.petMoves(pet),
          img: G.creature(P.sp), scale: 2, flip: true, slot: PSLOT.pet }));
      }
      // carried HP between linked battles
      this.party().forEach(u => { const c = carry[u.id]; if (c) { u.hp = Math.max(1, Math.round(u.maxHP * c.hp)); u.cp = Math.round(u.maxCP * c.cp); } });
      this.party().forEach(u => { u.x = u.slot[0]; u.y = u.slot[1]; });
    }
    spawnWave(list, entrance = true) {
      const big = d => d.boss && (d.scale || 2) >= 3;
      const hasBig = list.some(e => big(D.ENEMIES[e.id]));
      let si = 0, bigUsed = false;
      list.forEach(e => {
        const def = D.ENEMIES[e.id];
        let slot;
        if (big(def) && !bigUsed) { slot = BOSS_SLOT; bigUsed = true; }
        else slot = hasBig ? BOSS_ADDS[si++ % BOSS_ADDS.length] : ESLOTS[si++ % ESLOTS.length];
        this.spawn(def, e.lv, slot, entrance);
      });
    }
    spawn(def, lv, slot, entrance) {
      const stats = SB.enemyStats(def, lv);
      const img = def.sprite.c ? G.creature(def.sprite.c) : G.human(def.sprite.h);
      const scale = def.scale || 2;
      const u = this.mk({ side: 'E', kind: 'enemy', id: def.id, edef: def, name: def.name, el: def.el, level: lv, stats, skills: def.skills.slice(), img, scale, flip: !def.sprite.c, slot,
        boss: !!def.boss, tame: def.tame || null });
      u.x = slot[0]; u.y = slot[1];
      if (def.boss && !this.bossUnit) this.bossUnit = u;
      if (this.cfg.tameTutorial && def.tame) u.minHP = Math.ceil(stats.hp * 0.15);
      u.ct = (this.now || 0) + 100 / speedOf(u) * SB.rand(0.3, 1.0);
      if (entrance) { u.oy = -140; u.alpha = 0; SB.tween(u, { oy: 0, alpha: 1 }, T(420), 'back'); this.fx.burst(u.x, u.y - 10, ['#ffffff', '#c8c8d0', '#8a8a9a'], 18, 1.2, 600, 0, 3); }
      this.units.push(u); return u;
    }
    // ---------- scene ----------
    enter() {
      SB.audio.play(this.cfg.music || 'battle');
      this.buildUI();
    }
    update(dt) {
      this.fx.update(dt);
      for (const u of this.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 260);
    }
    draw(ctx) {
      ctx.drawImage(SB.bg.get(this.bgName), 0, 0);
      SB.bg.ambient(ctx, this.bgName, 16);
      const list = this.units.filter(u => u.alpha > 0.01).sort((a, b) => a.y - b.y);
      for (const u of list) this.drawUnit(ctx, u);
      this.fx.draw(ctx);
      for (const u of list) if (!u.dead && u.alpha > 0.5) this.drawBars(ctx, u);
      if (this.targeting) for (const u of this.targeting.list) { const m = metrics(u.img); const y = u.y - (m.bot - m.top) * u.scale - 16 + Math.sin(SB.time / 150) * 2; ctx.fillStyle = '#ffd860'; ctx.fillRect(u.x - 3, y, 7, 3); ctx.fillRect(u.x - 1, y + 3, 3, 3); }
    }
    drawUnit(ctx, u) {
      const s = u.scale, m = metrics(u.img), w = u.img.width * s;
      const bob = u.dead ? 0 : (Math.floor(SB.time / 420 + u.phase) % 2);
      const x = u.x - w / 2 + u.ox, y = u.y - (m.bot + 1) * s + u.oy + bob;
      ctx.globalAlpha = 0.28 * u.alpha; ctx.fillStyle = '#000';
      const sw = Math.max(18, w * 0.45); ctx.beginPath(); ctx.ellipse(u.x + u.ox, u.y + 1, sw / 2, 4, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      if (this.active === u && !u.dead) { ctx.fillStyle = u.side === 'P' ? '#ffd860' : '#ff6a6a'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(SB.time / 160); ctx.beginPath(); ctx.ellipse(u.x + u.ox, u.y + 1, sw / 2 + 3, 5, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
      G.draw(ctx, u.img, x, y, s, u.flip, u.alpha * (u.dead ? 0.6 : 1));
      if (u.flash > 0) G.draw(ctx, G.white(u.img), x, y, s, u.flip, u.flash * u.alpha);
      if (has(u, 'clone')) { G.draw(ctx, G.dark(u.img), x - 10 * (u.side === 'P' ? 1 : -1), y, s, u.flip, 0.35); }
      if (has(u, 'shield') && !u.dead) { ctx.globalAlpha = 0.35 + 0.1 * Math.sin(SB.time / 200); ctx.strokeStyle = '#d8e0ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(u.x + u.ox, u.y - (m.bot - m.top) * s / 2, w * 0.4, (m.bot - m.top) * s * 0.6, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    drawBars(ctx, u) {
      if (u.side === 'E' && u === this.bossUnit) return;
      const m = metrics(u.img), top = u.y - (m.bot - m.top + 1) * u.scale + u.oy - 7;
      const bw = 30, x = Math.round(u.x - bw / 2 + u.ox), y = Math.round(top);
      ctx.fillStyle = '#0a0d22'; ctx.fillRect(x - 1, y - 1, bw + 2, 5);
      ctx.fillStyle = u.side === 'P' ? '#5bd16b' : '#e5484d'; ctx.fillRect(x, y, Math.ceil(bw * u.hp / u.maxHP), 3);
      // status pips
      let px = x; for (const s of u.st.slice(0, 7)) { ctx.fillStyle = (D.STATUS[s.t] || {}).color || '#fff'; ctx.fillRect(px, y - 4, 3, 2); px += 4; }
      if (u.side === 'E' && u.tame && this.canTame()) { ctx.fillStyle = u.hp / u.maxHP <= 0.6 ? '#ffd860' : '#7a7a8a'; ctx.fillRect(x + bw + 2, y - 1, 3, 3); ctx.fillRect(x + bw + 3, y - 2, 1, 5); }
    }
    exit() { this.ui && this.ui.remove(); }

    // ---------- UI ----------
    buildUI() {
      const ui = SB.h(`<div style="position:absolute;inset:0;pointer-events:none">
        <div class="b-top"><div class="tl"></div></div>
        <div class="b-boss" style="position:absolute;left:50%;top:52px;transform:translateX(-50%);width:420px;display:none;pointer-events:none">
          <div style="display:flex;justify-content:space-between;font:700 17px 'Pixelify Sans';text-shadow:2px 2px 0 #000"><span class="bn"></span><span class="bl"></span></div>
          <div class="bar" style="height:14px"><i></i></div></div>
        <div class="b-log" style="opacity:0;top:98px"></div>
        <div class="wave panel soft" style="pointer-events:none"></div>
        <div class="b-tools" style="pointer-events:auto">
          <button class="btn tiny" data-t="auto">Auto: Off</button><button class="btn tiny" data-t="speed">Speed 1x</button><button class="btn tiny" data-t="allies">Allies: Auto</button></div>
        <div class="tgts" style="position:absolute;inset:0;pointer-events:none"></div>
        <div class="b-bottom" style="pointer-events:auto"><div class="b-party panel"></div><div class="b-actions panel"><div class="hint"></div><div class="acts"></div></div></div>
      </div>`);
      SB.ui.appendChild(ui); this.ui = ui;
      this.el = { tl: ui.querySelector('.tl'), log: ui.querySelector('.b-log'), wave: ui.querySelector('.wave'), party: ui.querySelector('.b-party'), hint: ui.querySelector('.hint'), acts: ui.querySelector('.acts'), tgts: ui.querySelector('.tgts'), boss: ui.querySelector('.b-boss') };
      const tb = ui.querySelector('.b-tools');
      tb.querySelector('[data-t=auto]').onclick = e => { this.auto = !this.auto; e.target.textContent = 'Auto: ' + (this.auto ? 'On' : 'Off'); e.target.classList.toggle('sel', this.auto); if (this.auto && this.pending) { const u = this.pendingUnit; this.cancelInput(); this.pending(this.aiAct(u)); } };
      tb.querySelector('[data-t=speed]').onclick = e => { const s = SB.state.settings; s.speed = s.speed >= 3 ? 1 : s.speed + 1; e.target.textContent = 'Speed ' + s.speed + 'x'; };
      tb.querySelector('[data-t=allies]').onclick = e => { const s = SB.state.settings; s.autoAllies = !s.autoAllies; e.target.textContent = 'Allies: ' + (s.autoAllies ? 'Auto' : 'Manual'); };
      tb.querySelector('[data-t=speed]').textContent = 'Speed ' + SB.state.settings.speed + 'x';
      tb.querySelector('[data-t=allies]').textContent = 'Allies: ' + (SB.state.settings.autoAllies ? 'Auto' : 'Manual');
      this.keyOff = SB.onKey(e => this.onKey(e));
    }
    say(text, ms = 1100) {
      const l = this.el.log; l.innerHTML = text; l.style.opacity = 1;
      clearTimeout(this._lt); this._lt = setTimeout(() => l.style.opacity = 0, T(ms) + 400);
    }
    portraitURL(u) {
      if (u.look) return G.url(G.portrait(u.look, 24), 1, 'pt:' + JSON.stringify(u.look));
      return G.url(u.img, 1, 'ci:' + u.id + ':' + (u.kind === 'pet' ? D.PETS[u.id].sp : (u.edef && u.edef.sprite.c) || ''));
    }
    renderTimeline() {
      const sim = this.units.filter(u => !u.dead).map(u => ({ u, ct: u.ct }));
      const out = [];
      for (let i = 0; i < 8 && sim.length; i++) { sim.sort((a, b) => a.ct - b.ct); const s = sim[0]; out.push(s.u); s.ct += 100 / speedOf(s.u); }
      this.el.tl.innerHTML = out.map((u, i) => `<div class="t ${u.side === 'E' ? 'e' : ''} ${i === 0 ? 'now' : ''}" title="${SB.esc(u.name)}"><img class="pix" src="${this.portraitURL(u)}" style="width:30px;height:30px;object-fit:contain"></div>`).join('');
    }
    renderParty() {
      this.el.party.innerHTML = this.party().map(u => `<div class="b-unit ${u === this.active ? 'act' : ''} ${u.dead ? 'dead' : ''}">
        <div class="nm"><span class="el-${u.el}">●</span> ${SB.esc(u.name)}</div>
        <div class="bars"><div class="bar ${u.kind === 'pet' ? 'pet' : ''}"><i style="width:${(u.hp / u.maxHP) * 100}%"></i><b>${Math.ceil(u.hp)}/${u.maxHP}</b></div>
        ${u.kind === 'pet' ? '' : `<div class="bar cp"><i style="width:${(u.cp / u.maxCP) * 100}%"></i><b>${Math.floor(u.cp)}/${u.maxCP}</b></div>`}</div></div>`).join('');
      const b = this.bossUnit;
      if (b && !b.dead) { this.el.boss.style.display = 'block'; this.el.boss.querySelector('.bn').textContent = b.name; this.el.boss.querySelector('.bl').textContent = 'Lv ' + b.level; this.el.boss.querySelector('i').style.width = (b.hp / b.maxHP * 100) + '%'; }
      else this.el.boss.style.display = 'none';
    }
    refresh() { this.renderParty(); this.renderTimeline(); }

    // ---------- player input ----------
    onKey(e) {
      if (!this.pending) return false;
      if (e.key === 'Escape' && this.back) { this.back(); return true; }
      if (/^[1-9]$/.test(e.key)) { const b = this.el.acts.querySelectorAll('.jbtn:not(.off)')[+e.key - 1]; if (b) { b.click(); return true; } }
      if (e.key.toLowerCase() === 'a') { const b = this.el.acts.querySelector('[data-a=strike]'); if (b) { b.click(); return true; } }
      return false;
    }
    cancelInput() { this.pending = null; this.targeting = null; this.el.tgts.innerHTML = ''; this.el.acts.innerHTML = ''; this.el.hint.textContent = ''; }
    canTame() { return this.cfg.canTame !== false && ((SB.state.items.charm || 0) + (SB.state.items.mooncharm || 0)) > 0; }
    playerInput(u) {
      return new Promise(res => {
        this.pending = a => { this.cancelInput(); res(a); }; this.pendingUnit = u;
        this.mainMenu(u);
      });
    }
    mainMenu(u) {
      this.back = null; this.targeting = null; this.el.tgts.innerHTML = '';
      const skills = unitSkills(u);
      const isPet = u.kind === 'pet';
      this.el.hint.innerHTML = `<b class="gold-t">${SB.esc(u.name)}</b>'s turn. ${isPet ? 'Choose a move.' : 'Choose a jutsu (keys 1–8) or Strike (A).'}`;
      const jb = s => {
        const cd = u.cds[s.id] || 0, ok = usable(u, s);
        const col = (D.ELEMENTS[s.el] || {}).color || (s.el === 'shadow' ? '#b07cff' : s.el === 'iron' ? '#c8ced8' : '#a9b0d6');
        return `<button class="jbtn ${ok ? '' : 'off'}" data-j="${s.id}" title="${SB.esc(s.desc || '')}"><span class="eb" style="background:${col}"></span>
          ${SB.esc(s.name)}<small>${isPet ? (s.tgt === 'enemy' ? 'Single' : s.tgt === 'enemies' ? 'All foes' : 'Support') : (s.cp ? s.cp + ' CP' : 'Free')}${cd > 0 ? '' : ''}</small>${cd > 0 ? `<span class="cd">⟳${cd}</span>` : ''}</button>`;
      };
      const tameOk = this.canTame() && this.alive('E').some(e => e.tame) && u.kind === 'player';
      const items = Object.keys(SB.state.items).filter(k => D.ITEMS[k] && D.ITEMS[k].battle && SB.state.items[k] > 0);
      this.el.acts.innerHTML = `<div class="bmain"><div class="jgrid scroll">${skills.map(jb).join('')}</div>
        <div class="b-acts">
          ${isPet ? '' : `<button class="btn" data-a="strike">Strike</button><button class="btn" data-a="focus" title="Restore 30% chakra and guard">Focus</button>`}
          ${u.kind === 'player' ? `<button class="btn ${items.length ? '' : 'off'}" data-a="items">Items</button>` : ''}
          ${u.kind === 'player' && this.cfg.canFlee ? `<button class="btn" data-a="flee">Flee</button>` : ''}
          ${tameOk ? `<button class="btn gold" data-a="tame">Tame</button>` : ''}
        </div></div>`;
      this.el.acts.querySelectorAll('.jbtn').forEach(b => b.onclick = () => { const s = skills.find(x => x.id === b.dataset.j); this.chooseTarget(u, s); });
      const A = n => this.el.acts.querySelector(`[data-a=${n}]`);
      if (A('strike')) A('strike').onclick = () => this.chooseTarget(u, strikeSkill(u));
      if (A('focus')) A('focus').onclick = () => this.pending({ type: 'focus' });
      if (A('flee')) A('flee').onclick = () => this.pending({ type: 'flee' });
      if (A('items')) A('items').onclick = () => this.itemMenu(u);
      if (A('tame')) A('tame').onclick = () => this.tameMenu(u);
    }
    chooseTarget(u, s) {
      const need = s.tgt === 'enemy' ? 'foe' : (s.tgt === 'ally' ? 'friend' : null);
      if (!need) { this.pending({ type: 'skill', skill: s }); return; }
      const list = need === 'foe' ? this.foes(u) : this.friends(u);
      if (list.length === 1) { this.pending({ type: 'skill', skill: s, target: list[0] }); return; }
      this.pickTarget(list, `Choose a target for <b class="gold-t">${SB.esc(s.name)}</b>. (Esc to go back)`, t => this.pending({ type: 'skill', skill: s, target: t }), u, s);
    }
    pickTarget(list, hint, cb, u, s, filter) {
      this.el.hint.innerHTML = hint;
      this.targeting = { list };
      this.back = () => this.mainMenu(this.pendingUnit);
      this.el.acts.innerHTML = `<div class="row wrap" style="gap:6px">${list.map((t, i) => {
        const em = s && s.el && t.side === 'E' ? D.elMult(s.el, t.el) : 1, ok = !filter || filter(t);
        return `<button class="btn small ${ok ? '' : 'off'}" data-i="${i}">${SB.esc(t.name)} <span class="small-t ${t.hp / t.maxHP < 0.35 ? 'el-fire' : 'muted'}">${Math.round(t.hp / t.maxHP * 100)}%</span>${em > 1 ? ' <span class="el-wind small-t">WEAK</span>' : em < 1 ? ' <span class="muted small-t">resist</span>' : ''}</button>`;
      }).join('')}<button class="btn small red" data-b="1">Back</button></div>`;
      this.el.acts.querySelectorAll('[data-i]').forEach(b => b.onclick = () => cb(list[+b.dataset.i]));
      this.el.acts.querySelector('[data-b]').onclick = () => this.back();
      // clickable sprites
      this.el.tgts.innerHTML = '';
      list.forEach((t, i) => {
        if (filter && !filter(t)) return;
        const m = metrics(t.img), w = Math.max(40, t.img.width * t.scale * 0.8), h = (m.bot - m.top + 2) * t.scale;
        const d = SB.h(`<div class="tgt" style="left:${t.x * 2}px;top:${(t.y + 2) * 2}px;width:${w * 2}px;height:${h * 2}px;pointer-events:auto"><div class="tn">${SB.esc(t.name)}</div></div>`);
        d.onclick = () => cb(list[i]); this.el.tgts.appendChild(d);
      });
    }
    itemMenu(u) {
      const items = Object.keys(SB.state.items).filter(k => D.ITEMS[k] && D.ITEMS[k].battle && SB.state.items[k] > 0);
      this.back = () => this.mainMenu(u);
      this.el.hint.innerHTML = 'Use an item. (Esc to go back)';
      this.el.acts.innerHTML = `<div class="bmain"><div class="jgrid scroll">${items.map(k => `<button class="jbtn" data-k="${k}"><span>${G.iconImg(D.ITEMS[k].icon, 2)} ${D.ITEMS[k].name} ×${SB.state.items[k] | 0}</span><small>${D.ITEMS[k].desc}</small></button>`).join('')}</div>
        <div class="b-acts"><button class="btn red" data-b="1">Back</button></div></div>`;
      this.el.acts.querySelector('[data-b]').onclick = () => this.mainMenu(u);
      this.el.acts.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
        const it = D.ITEMS[b.dataset.k];
        if (it.tgt === 'ally') this.pickTarget(this.friends(u), `Use <b class="gold-t">${it.name}</b> on…`, t => this.pending({ type: 'item', id: b.dataset.k, target: t }), u);
        else this.pending({ type: 'item', id: b.dataset.k, target: u });
      });
    }
    tameMenu(u) {
      const charms = ['charm', 'mooncharm'].filter(c => SB.state.items[c] > 0);
      const go = charm => {
        const list = this.alive('E').filter(e => e.tame);
        this.pickTarget(list, `Throw a <b class="gold-t">${D.ITEMS[charm].name}</b>. The target must be below 60% HP. Lower HP means better odds.`, t => this.pending({ type: 'tame', charm, target: t }), u, null, t => t.hp / t.maxHP <= 0.6);
      };
      if (charms.length === 1) return go(charms[0]);
      this.back = () => this.mainMenu(u);
      this.el.hint.innerHTML = 'Which charm?';
      this.el.acts.innerHTML = `<div class="row" style="gap:8px">${charms.map(c => `<button class="btn" data-c="${c}">${G.iconImg(D.ITEMS[c].icon, 2)} ${D.ITEMS[c].name} ×${SB.state.items[c] | 0}</button>`).join('')}<button class="btn red" data-b="1">Back</button></div>`;
      this.el.acts.querySelectorAll('[data-c]').forEach(b => b.onclick = () => go(b.dataset.c));
      this.el.acts.querySelector('[data-b]').onclick = () => this.mainMenu(u);
    }

    // ---------- AI ----------
    aiAct(u) {
      if (u.kind === 'player' && this.cfg.tameTutorial && this.canTame()) {
        const w = this.alive('E').find(e => e.tame && e.hp / e.maxHP <= 0.6);
        if (w) return { type: 'tame', charm: SB.state.items.charm > 0 ? 'charm' : 'mooncharm', target: w };
      }
      const skills = unitSkills(u).filter(s => usable(u, s));
      const foes = this.foes(u), friends = this.friends(u);
      const low = friends.filter(f => f.hp / f.maxHP < 0.5).sort((a, b) => a.hp / a.maxHP - b.hp / b.maxHP);
      const hurt = friends.filter(f => f.hp / f.maxHP < 0.72);
      const isE = u.side === 'E';
      // support decisions
      for (const s of skills) {
        if ((s.heal || s.teamHeal) && !s.mult) {
          if (s.tgt === 'self' && u.hp / u.maxHP < 0.45) return { type: 'skill', skill: s };
          if ((s.tgt === 'allies' && (hurt.length >= 2 || low.length >= 1))) return { type: 'skill', skill: s };
        }
        if (s.shield && !s.mult) {
          if (s.tgt === 'self' && u.hp / u.maxHP < 0.65 && !has(u, 'shield')) return { type: 'skill', skill: s };
          if (s.tgt === 'allies' && hurt.length >= 2 && !friends.some(f => has(f, 'shield'))) return { type: 'skill', skill: s };
          if (s.tgt === 'lowally' && low.length) return { type: 'skill', skill: s, target: low[0] };
        }
        if (s.self && s.self.some(x => x[0] === 'taunt') && !friends.some(f => has(f, 'taunt')) && low.some(l => l !== u) && u.hp / u.maxHP > 0.5) return { type: 'skill', skill: s };
        if ((s.buff || (s.self && !s.mult)) && !s.heal) {
          const key = (s.buff || s.self)[0][0];
          const tg = s.tgt === 'allies' ? friends : [u];
          if (key !== 'taunt' && !tg.some(f => has(f, key)) && Math.random() < (isE ? 0.35 : 0.55) && foes.length) return { type: 'skill', skill: s };
        }
        if (s.cpGain && u.cp / u.maxCP < 0.4) return { type: 'skill', skill: s };
      }
      // offense
      const off = skills.filter(s => s.mult);
      if (!isE) off.push(strikeSkill(u));
      let best = null, bestScore = -1;
      for (const s of off) {
        let sc;
        const ems = foes.map(f => D.elMult(s.el, f.el));
        if (s.tgt === 'enemies') sc = s.mult * ems.reduce((a, b) => a + b, 0);
        else if (s.tgt === 'random') sc = s.mult * (s.hits || 1) * (ems.reduce((a, b) => a + b, 0) / Math.max(1, ems.length));
        else sc = s.mult * Math.max(...ems, 1);
        if (s.st) sc *= 1.12;
        if (!isE) sc -= (s.cp || 0) / Math.max(1, u.cp) * 0.6;
        if (!isE && s.isStrike) sc = 0.85 + (u.cp < 20 ? 0.8 : 0);
        sc *= 0.85 + Math.random() * 0.3;
        if (sc > bestScore) { bestScore = sc; best = s; }
      }
      if (!best) best = isE ? Object.assign({ id: 'hit' }, norm(D.ES.hit, u.el)) : strikeSkill(u);
      let target = null;
      if (best.tgt === 'enemy') {
        const taunter = foes.find(f => has(f, 'taunt'));
        if (taunter) target = taunter;
        else if (isE) target = SB.weighted(foes.map(f => [f, (1.35 - f.hp / f.maxHP) * (f.kind === 'pet' ? 0.7 : f.kind === 'player' ? 1.2 : 1)]));
        else target = foes.slice().sort((a, b) => (D.elMult(best.el, b.el) - D.elMult(best.el, a.el)) || (a.hp / a.maxHP - b.hp / b.maxHP))[0];
      }
      return { type: 'skill', skill: best, target };
    }

    // ---------- core loop ----------
    nextUnit() { const l = this.units.filter(u => !u.dead); l.sort((a, b) => a.ct - b.ct || (a.side === 'P' ? -1 : 1)); return l[0]; }
    async run() {
      const cfg = this.cfg;
      this.buildParty();
      this.party().forEach(u => { u.ct = 100 / speedOf(u) * SB.rand(0.2, 0.9); u.ox = -220; SB.tween(u, { ox: 0 }, 600, 'quad'); });
      this.waves = cfg.waves; this.spawnWave(this.waves[0], true);
      this.updateWaveLabel();
      this.refresh();
      await SB.wait(700);
      if (cfg.intro) { this.say(cfg.intro, 1800); await SB.wait(1600); }
      else this.say(this.bossUnit ? `<span class="el-fire">${SB.esc(this.bossUnit.name)}</span> appears!` : 'Battle start!', 900);
      while (!this.result) {
        const u = this.nextUnit(); if (!u) break;
        this.active = u; this.now = u.ct; this.turn++; this.refresh();
        const acts = await this.startTurn(u);
        if (acts && !this.result) {
          let a;
          const manual = u.side === 'P' && !this.auto && (u.kind === 'player' || !SB.state.settings.autoAllies);
          if (u.side === 'P' && manual) a = await this.playerInput(u);
          else { await wait(u.side === 'E' ? 380 : 260); a = this.aiAct(u); }
          await this.execute(u, a);
        }
        this.endTurn(u);
        u.ct += 100 / speedOf(u);
        await this.afterAction();
      }
      this.active = null; this.refresh();
      return this.finish();
    }
    async startTurn(u) {
      for (const k in u.cds) if (u.cds[k] > 0) u.cds[k]--;
      if (u.side === 'P' && u.kind !== 'pet') { const g = Math.round(u.maxCP * 0.04) + u.cpRegen; u.cp = Math.min(u.maxCP, u.cp + g); }
      for (const s of u.st) {
        if (s.t === 'burn' || s.t === 'poison') { await this.dot(u, s); if (u.dead) return false; }
        if (s.t === 'regen') { const h = Math.round(u.maxHP * s.v); u.hp = Math.min(u.maxHP, u.hp + h); SB.floatText(u.x, u.y - 40, '+' + h, 'heal'); }
      }
      if (has(u, 'stun')) { removeStatus(u, 'stun'); this.say(`${SB.esc(u.name)} is stunned!`, 700); SB.floatText(u.x, u.y - 50, 'STUNNED', 'status'); this.fx.burst(u.x, u.y - 40, ELC.lightning, 8, 0.8, 400, 0, 2); await wait(650); return false; }
      return true;
    }
    async dot(u, s) {
      const dmg = Math.max(1, Math.round(s.v || 5));
      this.fx.burst(u.x, u.y - 24, s.t === 'burn' ? ELC.fire : ['#9ad84a', '#5a8a2a', '#d0ff8a'], 10, 0.8, 400, -0.01, 2);
      await this.applyHP(u, -dmg, s.t === 'burn' ? 'fl' : 'fl', null, s.t === 'burn' ? 'weak' : '');
      await wait(260);
    }
    endTurn(u) {
      for (const s of u.st) { if (s.fresh) s.fresh = false; else s.turns--; }
      u.st = u.st.filter(s => s.turns > 0 && !(s.t === 'shield' && s.v <= 0) && !(s.t === 'clone' && s.v <= 0));
    }
    async afterAction() {
      this.refresh();
      // yields (sparring)
      for (const e of this.alive('E')) if (e.edef.yieldAt && e.hp / e.maxHP <= e.edef.yieldAt) { this.result = 'win'; this.yielded = e; return; }
      // reinforcements
      for (const e of this.alive('E')) {
        const a = e.edef.adds; if (!a) continue;
        const r = e.hp / e.maxHP;
        if (r <= a.at && !this.addsUsed.has(e.uid + '1')) { this.addsUsed.add(e.uid + '1'); await this.reinforce(e, a.ids, a.line); }
        if (a.at2 && r <= a.at2 && !this.addsUsed.has(e.uid + '2')) { this.addsUsed.add(e.uid + '2'); await this.reinforce(e, a.ids2, a.line2); }
      }
      if (!this.alive('P').length) { this.result = 'lose'; return; }
      if (!this.alive('E').length) {
        if (this.wave < this.waves.length - 1) {
          this.wave++; await wait(500); this.updateWaveLabel(); this.bossUnit = null;
          this.units = this.units.filter(u => u.side === 'P');
          SB.audio.sfx('alarm'); this.say(`Wave ${this.wave + 1}!`, 900);
          this.party().forEach(u => { if (!u.dead) { u.cp = Math.min(u.maxCP, u.cp + Math.round(u.maxCP * 0.2)); } });
          this.spawnWave(this.waves[this.wave], true); this.refresh(); await wait(800);
        } else this.result = 'win';
      }
    }
    updateWaveLabel() { const n = this.waves.length; this.el.wave.innerHTML = `${SB.esc(this.cfg.title || 'Battle')}${n > 1 ? ` · Wave ${this.wave + 1}/${n}` : ''}`; }
    async reinforce(e, ids, line) {
      const sp = this.speech(e, line);
      SB.audio.sfx('alarm'); await wait(1300); sp.remove();
      const L = e.level;
      const occupied = new Set(this.alive('E').map(u => u.slot));
      const slots = (this.bossUnit && this.bossUnit.scale >= 3 ? BOSS_ADDS : ESLOTS).filter(s => !occupied.has(s));
      ids.forEach((id, i) => { const slot = slots[i] || SB.pick(ESLOTS); this.spawn(D.ENEMIES[id], Math.max(1, L - 1), slot, true); });
      SB.audio.sfx('summon');
      this.refresh(); await wait(700);
    }
    speech(u, text) {
      const m = metrics(u.img), top = u.y - (m.bot - m.top) * u.scale - 18;
      const el = SB.h(`<div class="panel" style="position:absolute;left:${u.x * 2}px;top:${top * 2}px;transform:translate(-50%,-100%);max-width:300px;padding:6px 12px;font:600 16px 'Pixelify Sans';z-index:5;border-color:#ff8a8a"></div>`);
      el.textContent = text; this.ui.appendChild(el); return el;
    }

    // ---------- action execution ----------
    async execute(u, a) {
      if (!a) return;
      if (a.type === 'focus') {
        const g = Math.round(u.maxCP * 0.3); u.cp = Math.min(u.maxCP, u.cp + g); addStatus(u, 'guard', 1);
        this.say(`${SB.esc(u.name)} focuses chakra.`, 700); SB.audio.sfx('charge'); this.fx.rise(u.x, u.y - 10, ELC.water, 16); SB.floatText(u.x, u.y - 50, '+' + g + ' CP', 'cp');
        await wait(600); return;
      }
      if (a.type === 'flee') {
        this.say('You try to escape…', 700); await wait(700);
        if (Math.random() < 0.7) { this.result = 'flee'; SB.audio.sfx('wind'); return; }
        this.say("Couldn't escape!", 700); SB.audio.sfx('error'); await wait(600); return;
      }
      if (a.type === 'item') return this.useItem(u, a);
      if (a.type === 'tame') return this.tame(u, a);
      const s = a.skill;
      u.cp = Math.max(0, u.cp - (s.cp || 0));
      if (s.cd) u.cds[s.id] = s.cd + 1;
      if (u.kind === 'player' && !s.isStrike) SB.state.stats.jutsu++;
      const elc = (D.ELEMENTS[s.el] || {}).color || (s.el === 'shadow' ? '#b07cff' : '#ffffff');
      this.say(`${SB.esc(u.name)}: <span style="color:${elc}">${SB.esc(s.isStrike ? 'Strike' : s.name)}</span>`, 900);
      const foes = this.foes(u), friends = this.friends(u);
      let targets = [];
      if (s.tgt === 'enemy') targets = [a.target && !a.target.dead ? a.target : SB.pick(foes)];
      else if (s.tgt === 'enemies') targets = foes;
      else if (s.tgt === 'allies') targets = friends;
      else if (s.tgt === 'self') targets = [u];
      else if (s.tgt === 'ally' || s.tgt === 'lowally') targets = [a.target && !a.target.dead ? a.target : friends.sort((x, y) => x.hp / x.maxHP - y.hp / y.maxHP)[0]];
      targets = targets.filter(Boolean);
      // offense
      if (s.mult) {
        if (s.tgt === 'random') {
          for (let i = 0; i < (s.hits || 1); i++) {
            const f = this.foes(u); if (!f.length) break;
            const t = SB.pick(f);
            await this.anim(u, s, [t], i);
            await this.hit(u, t, s);
          }
        } else {
          await this.anim(u, s, targets, 0);
          await Promise.all(targets.map((t, i) => SB.wait(i * 60).then(() => this.hit(u, t, s))));
        }
        if (s.melee) await SB.tween(u, { ox: 0 }, T(160));
        if (s.isStrike && u.side === 'P') u.cp = Math.min(u.maxCP, u.cp + 8);
      } else {
        await this.anim(u, s, targets, 0);
      }
      // support effects
      if (s.heal && !s.mult) { for (const t of targets) await this.applyHP(t, Math.round(t.maxHP * s.heal), 'heal'); SB.audio.sfx('heal'); }
      if (s.shield && !s.mult) { for (const t of targets) { addStatus(t, 'shield', 3, Math.round(u.maxHP * s.shield), t === u); SB.floatText(t.x, t.y - 50, 'SHIELD', 'status'); } SB.audio.sfx('shield'); }
      if (s.buff) { for (const t of targets) for (const [k, , turns, v] of s.buff) { addStatus(t, k, turns, v, t === u); } SB.floatText(u.x, u.y - 56, (D.STATUS[s.buff[0][0]] || {}).name.toUpperCase() + '!', 'status'); SB.audio.sfx('buff'); }
      if (s.cleanse) for (const t of targets) t.st = t.st.filter(x => !(D.STATUS[x.t] || {}).bad);
      if (s.self) { for (const [k, , turns, v] of s.self) addStatus(u, k, turns, v); if (!s.mult) SB.audio.sfx('buff'); }
      if (s.cpGain) { const g = Math.round(u.maxCP * s.cpGain); u.cp = Math.min(u.maxCP, u.cp + g); SB.floatText(u.x, u.y - 44, '+' + g + ' CP', 'cp'); }
      if (s.teamHeal) { for (const f of this.friends(u)) await this.applyHP(f, Math.round(f.maxHP * s.teamHeal), 'heal'); }
      if (s.teamShield) { for (const f of this.friends(u)) addStatus(f, 'shield', 3, Math.round(u.maxHP * s.teamShield), f === u); this.fx.ring(PSLOT.player[0], PSLOT.player[1], '#e8c890', 8, 80); }
      this.refresh();
      await wait(240);
    }
    async useItem(u, a) {
      const it = D.ITEMS[a.id]; if (!SB.useItem(a.id)) return;
      this.say(`${SB.esc(u.name)} uses ${it.name}.`, 800); SB.audio.sfx('heal');
      const targets = it.tgt === 'allies' ? this.friends(u) : [a.target || u];
      for (const t of targets) {
        this.fx.rise(t.x, t.y - 10, ELC.heal, 14);
        if (it.heal) await this.applyHP(t, Math.round(t.maxHP * it.heal), 'heal');
        if (it.cp) { const g = Math.round(t.maxCP * it.cp); t.cp = Math.min(t.maxCP, t.cp + g); SB.floatText(t.x, t.y - 44, '+' + g + ' CP', 'cp'); }
        if (it.cleanse) t.st = t.st.filter(x => !(D.STATUS[x.t] || {}).bad);
      }
      this.refresh(); await wait(500);
    }
    async tame(u, a) {
      const t = a.target, it = D.ITEMS[a.charm];
      if (!SB.useItem(a.charm)) return;
      const P = D.PETS[t.tame];
      const base = { common: 0.95, uncommon: 0.8, rare: 0.6, epic: 0.42 }[P.rarity] || 0.7;
      const ratio = t.hp / t.maxHP;
      const chance = SB.clamp(base * Math.pow(1 - ratio, 0.55) * it.tame + (has(t, 'stun') ? 0.12 : 0), 0.05, 0.97);
      this.say(`${SB.esc(u.name)} throws a ${it.name}!`, 1200);
      SB.audio.sfx('swing');
      await this.fx.proj(u.x + 10, u.y - 40, t.x, t.y - 26, { cols: ['#f4e8c8', '#d03a32'], size: 5, arc: 30, ms: 420 });
      this.fx.ring(t.x, t.y - 20, '#ffd860', 4, 30, 500, 1);
      const ok = Math.random() < chance;
      for (let i = 0; i < 3; i++) {
        await SB.tween(t, { ox: -4 }, 90); await SB.tween(t, { ox: 4 }, 90); await SB.tween(t, { ox: 0 }, 90);
        SB.audio.sfx('turn'); await SB.wait(280);
        if (!ok && i === (chance > 0.6 ? 2 : Math.floor(Math.random() * 3))) break;
      }
      if (ok) {
        SB.audio.sfx('tame'); this.fx.burst(t.x, t.y - 20, ['#ffd860', '#ffffff', '#f6a8c8'], 30, 2, 800, 0, 3);
        await SB.tween(t, { alpha: 0, oy: -10 }, 400);
        t.dead = true; this.tamed.push({ id: t.tame, level: Math.min(t.level, SB.state.level) }); this.defeated.push(t);
        this.say(`<span class="gold-t">${P.name}</span> was tamed!`, 1600); await SB.wait(1200);
      } else {
        SB.audio.sfx('tamefail'); this.fx.burst(t.x, t.y - 20, ['#f4e8c8', '#d03a32'], 16, 1.5, 500, 0.05, 2);
        addStatus(t, 'power', 2, 0.2, false);
        this.say(`It broke free! (${Math.round(chance * 100)}% chance) It's angry now!`, 1400); await SB.wait(1000);
      }
      this.refresh();
    }
    async hit(att, t, s) {
      if (t.dead) return;
      // dodge
      if (!s.nodge) {
        if (has(t, 'clone')) { const c = t.st.find(x => x.t === 'clone'); c.v--; SB.floatText(t.x, t.y - 50, 'CLONE!', 'miss'); this.fx.burst(t.x - 10, t.y - 30, ELC.shadow, 12, 1, 400, 0, 2); SB.audio.sfx('miss'); return; }
        const ev = SB.clamp(t.evade + sval(t, 'evade') + (t.agi - att.agi) * 0.003, 0.02, 0.45);
        if (Math.random() < ev) { SB.floatText(t.x, t.y - 50, 'MISS', 'miss'); SB.audio.sfx('miss'); await SB.tween(t, { ox: t.side === 'P' ? -10 : 10 }, 90); SB.tween(t, { ox: 0 }, 160); return; }
      }
      const em = D.elMult(s.el, t.el);
      let dmg = (att.pow + (s.isStrike ? att.wdmg : att.wdmg * 0.5)) * s.mult * em;
      if (att.boost && att.boost[s.el]) dmg *= 1 + att.boost[s.el];
      if (has(att, 'power')) dmg *= 1 + sval(att, 'power');
      if (has(att, 'weaken')) dmg *= 0.7;
      dmg *= 60 / (60 + t.def * (1 - (s.pierce || 0)));
      const critC = att.crit + (s.crit || 0) + sval(att, 'critup');
      const crit = Math.random() < critC;
      if (crit) dmg *= 1.6;
      if (has(t, 'guard')) dmg *= 0.5;
      dmg *= SB.rand(0.9, 1.1);
      dmg = Math.max(1, Math.round(dmg));
      // shield absorb
      const sh = t.st.find(x => x.t === 'shield');
      let absorbed = 0;
      if (sh) { absorbed = Math.min(sh.v, dmg); sh.v -= absorbed; dmg -= absorbed; if (sh.v <= 0) removeStatus(t, 'shield'); }
      t.flash = 1;
      SB.audio.sfx(crit ? 'crit' : 'hit');
      if (crit || s.mult >= 2) SB.doShake(crit ? 4 : 3, 220);
      const kb = t.side === 'P' ? -6 : 6; SB.tween(t, { ox: kb }, 70).then(() => SB.tween(t, { ox: 0 }, 200));
      if (absorbed) SB.floatText(t.x + 14, t.y - 60, '-' + absorbed + ' shield', 'status');
      await this.applyHP(t, -dmg, crit ? 'crit' : (em > 1 ? 'weak' : ''), em);
      if (s.drain && !att.dead) { const h = Math.round(dmg * s.drain); att.hp = Math.min(att.maxHP, att.hp + h); SB.floatText(att.x, att.y - 50, '+' + h, 'heal'); }
      if (t.dead) return;
      // statuses
      const sts = (s.st || []).slice();
      if (s.isStrike && att.wfx) for (const k in att.wfx) sts.push([k, att.wfx[k], k === 'stun' ? 1 : 3]);
      for (const [k, ch, turns, v] of sts) {
        let c = ch; if (k === 'stun' && t.boss) c *= 0.4;
        if (Math.random() < c) {
          const val = k === 'burn' ? Math.max(2, Math.round(att.pow * 0.32)) : k === 'poison' ? Math.max(2, Math.round(t.maxHP * 0.06)) : v;
          addStatus(t, k, turns, val, false);
          const S = D.STATUS[k]; SB.floatText(t.x + 18, t.y - 68, S.name.toUpperCase(), 'status');
          if (k === 'stun') this.fx.burst(t.x, t.y - 40, ELC.lightning, 8, 0.8, 400, 0, 2);
        }
      }
    }
    async applyHP(t, delta, cls, em) {
      if (t.dead) return;
      t.hp = SB.clamp(t.hp + delta, 0, t.maxHP);
      if (t.minHP && t.hp < t.minHP && this.canTame()) { t.hp = t.minHP; if (!this._tameHint) { this._tameHint = true; setTimeout(() => this.say('It\'s weak! Now press <b class="gold-t">Tame</b>!', 2500), 300); } }
      const m = metrics(t.img);
      const y = t.y - (m.bot - m.top) * t.scale * 0.65;
      if (delta >= 0) SB.floatText(t.x, y, '+' + delta, 'heal');
      else SB.floatText(t.x + SB.rand(-6, 6), y, String(-delta) + (cls === 'crit' ? '!' : ''), cls || '');
      if (em && em > 1 && delta < 0) SB.floatText(t.x, y - 16, 'WEAK!', 'status weak');
      this.refresh();
      if (t.hp <= 0) await this.ko(t);
    }
    async ko(t) {
      t.dead = true; t.st = [];
      SB.audio.sfx('ko');
      if (t.side === 'E') { this.defeated.push(t); this.fx.burst(t.x, t.y - 20, ['#ffffff', '#c8c8d0', '#8a8a9a'], 20, 1.4, 600, -0.01, 3); SB.tween(t, { alpha: 0, oy: 6 }, 500); }
      else { SB.tween(t, { alpha: 0.35 }, 400); SB.floatText(t.x, t.y - 60, 'K.O.', 'miss'); }
      if (t === this.bossUnit) { SB.doShake(6, 500); SB.doFlash('#ffffff', 0.6); }
      await SB.wait(120);
    }
    // ---------- animations ----------
    async anim(u, s, targets, idx) {
      const dir = u.side === 'P' ? 1 : -1;
      const el = s.fxel || s.el;
      const cols = ELC[el] || ELC.none;
      const t = targets[0] || u;
      const tm = metrics(t.img), um = metrics(u.img);
      const tx = t.x, ty = t.y - (tm.bot - tm.top) * t.scale * 0.5;
      const ux = u.x + 14 * dir, uy = u.y - (um.bot - um.top) * u.scale * 0.55;
      const sfx = SFX_EL[el] || 'hit';
      const fx = s.fx || 'strike';
      const all = targets;
      const lunge = async () => { const dx = (t.x - u.x) - 34 * dir * (t.scale / 2); SB.audio.sfx('swing'); await SB.tween(u, { ox: dx }, T(170), 'in'); };
      // casting hop for jutsu
      if (!s.melee && !s.isStrike && u.side === 'P' && idx === 0) { this.fx.rise(u.x, u.y - 4, cols, 8, 20); SB.tween(u, { oy: -6 }, T(90)).then(() => SB.tween(u, { oy: 0 }, T(120))); await wait(120); }
      switch (fx) {
        case 'strike': case 'claw': case 'bite': case 'firepunch': case 'palm': case 'ironhit': case 'shadow': {
          if (s.melee || fx === 'strike' || u.side === 'E' || u.kind === 'pet') {
            if (fx === 'shadow') { await SB.tween(u, { alpha: 0 }, T(120)); u.ox = (t.x - u.x) - 30 * dir; await SB.tween(u, { alpha: 1 }, T(100)); }
            else await lunge();
          }
          const c = fx === 'firepunch' ? ELC.fire : fx === 'palm' ? ELC.lightning : fx === 'ironhit' ? ELC.iron : fx === 'shadow' ? ELC.shadow : (s.el && s.el !== 'none' ? cols : ['#ffffff', '#e8e8f0']);
          this.fx.slash(tx, ty, c[0], 14, dir); this.fx.burst(tx, ty, c, 10, 1.2, 350, 0, 2);
          if (fx === 'palm') this.fx.bolt(tx, ty - 20, tx, ty + 10, '#ffe14d', 200);
          if (fx !== 'strike' && fx !== 'claw' && fx !== 'bite') SB.audio.sfx(sfx);
          await wait(90);
          if (!s.mult || u.side === 'E' || u.kind === 'pet') { await wait(60); SB.tween(u, { ox: 0, alpha: 1 }, T(180)); }
          break;
        }
        case 'fireball': case 'waterball': case 'rock': case 'spark': case 'boulder': {
          const heavy = fx === 'rock' || fx === 'boulder';
          SB.audio.sfx(heavy ? 'earth' : sfx);
          if (fx === 'spark') { await this.fx.bolt(ux, uy, tx, ty, '#ffe14d', 160); }
          else if (fx === 'boulder') { await this.fx.proj(tx + 20 * dir, ty - 120, tx, ty, { cols: ELC.earth, size: 12, ms: 340 }); SB.doShake(4, 260); }
          else await this.fx.proj(ux, uy, tx, ty, { cols, size: fx === 'rock' ? 6 : 5, ms: 300, arc: fx === 'rock' ? 18 : 4 });
          this.fx.burst(tx, ty, heavy ? ELC.earth : cols, heavy ? 22 : 16, 1.6, 480, heavy ? 0.08 : 0.02, heavy ? 3 : 2);
          break;
        }
        case 'flamewave': case 'wave': case 'rockslide': case 'static': {
          SB.audio.sfx(sfx);
          const x0 = u.side === 'P' ? 220 : 260, x1 = u.side === 'P' ? 470 : 10;
          if (fx === 'rockslide') { for (const tt of all) { this.fx.proj(tt.x + 30, tt.y - 120, tt.x, tt.y - 18, { cols: ELC.earth, size: 7, ms: 300 }); } await wait(300); all.forEach(tt => this.fx.burst(tt.x, tt.y - 14, ELC.earth, 12, 1.4, 400, 0.1, 3)); SB.doShake(3, 200); }
          else if (fx === 'static') { for (const tt of all) this.fx.bolt(tt.x - 14, tt.y - 70, tt.x + 6, tt.y - 10, cols[0], 260, 1); await wait(200); }
          else { await this.fx.sweep(x0, x1, 110, 190, cols, 420); }
          break;
        }
        case 'firepillar': case 'pillar': case 'judgment': case 'bind': {
          SB.audio.sfx(fx === 'judgment' ? 'lightning' : sfx);
          for (const tt of all) {
            const m2 = metrics(tt.img);
            if (fx === 'bind') { this.fx.ring(tt.x, tt.y - 20, '#8ad8ff', 6, 26, 500, 1); this.fx.swirl(tt.x, tt.y - 24, ELC.water, 20, 500); }
            else this.fx.pillar(tt.x, tt.y + 2, fx === 'judgment' ? ['#ffe14d', '#ffffff'] : cols, fx === 'judgment' ? 26 : 18, (m2.bot - m2.top) * tt.scale + 60, 560);
          }
          if (fx === 'judgment') { SB.doFlash('#fff6a0', 0.7); SB.doShake(6, 400); }
          if (fx === 'pillar') { SB.doShake(4, 300); this.fx.ring(PSLOT.player[0], PSLOT.player[1], '#e8c890', 8, 80, 500); }
          await wait(260);
          break;
        }
        case 'sunfall': case 'thunder': case 'quake': case 'skyslash': case 'storm': case 'firedragon': case 'maelstrom': {
          SB.audio.sfx(fx === 'quake' ? 'earth' : fx === 'firedragon' || fx === 'sunfall' ? 'boom' : sfx);
          if (fx === 'firedragon' || fx === 'maelstrom' || fx === 'storm') SB.doFlash(cols[0], 0.35);
          if (fx === 'firedragon') { await this.fx.sweep(u.side === 'P' ? 200 : 280, u.side === 'P' ? 480 : 0, 90, 200, ELC.fire, 520); }
          for (const tt of all) {
            if (fx === 'sunfall') this.fx.proj(tt.x - 40, tt.y - 150, tt.x, tt.y - 14, { cols, size: 7, ms: 380 });
            if (fx === 'thunder' || fx === 'storm') this.fx.bolt(tt.x + SB.rand(-10, 10), 0, tt.x, tt.y - 10, '#ffe14d', 300, 3);
            if (fx === 'quake') { this.fx.burst(tt.x, tt.y, ELC.earth, 16, 2, 500, 0.12, 3); }
            if (fx === 'skyslash') this.fx.slash(tt.x, tt.y - 30, '#d8ffe8', 26, -dir, 300);
            if (fx === 'maelstrom' || fx === 'storm') this.fx.swirl(tt.x, tt.y - 24, cols, 26, 600);
          }
          SB.doShake(fx === 'quake' || fx === 'firedragon' ? 6 : 4, 400);
          await wait(fx === 'sunfall' ? 380 : 280);
          all.forEach(tt => this.fx.burst(tt.x, tt.y - 20, cols, 14, 1.6, 500, 0.02, 3));
          break;
        }
        case 'cyclone': case 'tempest': {
          SB.audio.sfx('wind'); this.fx.swirl(tx, ty, cols, 18, 380); this.fx.slash(tx, ty, '#ffffff', 12, dir, 200); await wait(220);
          break;
        }
        case 'slash': case 'bigslash': case 'whip': case 'shadowmulti': {
          SB.audio.sfx(fx === 'shadowmulti' ? 'shadow' : 'wind');
          if (fx === 'whip') await this.fx.proj(ux, uy, tx, ty, { cols, size: 4, ms: 200 });
          this.fx.slash(tx, ty, cols[0], fx === 'bigslash' ? 24 : 16, dir, 260);
          if (fx === 'bigslash') { this.fx.slash(tx, ty, '#ffffff', 20, -dir, 260); SB.doFlash('#ffffff', 0.25); }
          await wait(160);
          break;
        }
        case 'crescent': {
          SB.audio.sfx('wind'); SB.doFlash('#d8ffe8', 0.3);
          await this.fx.crescent(u.side === 'P' ? 200 : 290, u.side === 'P' ? 470 : 20, 150, ELC.wind, 480);
          break;
        }
        case 'heal_rain': { SB.audio.sfx('water'); for (const tt of all) { this.fx.fall(tt.x, tt.y - 20, ELC.water, 10); this.fx.rise(tt.x, tt.y, ELC.heal, 8); } await wait(380); break; }
        case 'mist': { SB.audio.sfx('wind'); for (const tt of all) for (let i = 0; i < 10; i++) this.fx.p(tt.x + SB.rand(-20, 20), tt.y - SB.rand(0, 40), SB.rand(-0.3, 0.3), -0.1, 900, '#e8f4ff', 3, 0); await wait(300); break; }
        case 'shield': case 'wall': case 'ironshield': { for (const tt of all) this.fx.ring(tt.x, tt.y - 24, fx === 'ironshield' ? '#c8ced8' : '#e8c890', 6, 26, 500, 1.1); SB.audio.sfx(fx === 'ironshield' ? 'iron' : 'shield'); await wait(300); break; }
        case 'breeze': case 'charge': case 'aura_fire': case 'ironaura': case 'clone': {
          const c = fx === 'aura_fire' ? ELC.fire : fx === 'charge' ? ELC.lightning : fx === 'ironaura' ? ELC.iron : fx === 'clone' ? ELC.shadow : ELC.wind;
          for (const tt of all) this.fx.rise(tt.x, tt.y, c, 16);
          SB.audio.sfx(fx === 'charge' ? 'charge' : fx === 'clone' ? 'shadow' : 'buff'); await wait(380); break;
        }
        case 'chain': { SB.audio.sfx('lightning'); await this.fx.bolt(ux, uy, tx, ty, '#ffe14d', 200, 2); break; }
        default: { SB.audio.sfx(sfx); this.fx.burst(tx, ty, cols, 14); await wait(200); }
      }
    }

    // ---------- results ----------
    async finish() {
      this.cancelInput(); this.keyOff && this.keyOff();
      const st = SB.state;
      const res = { result: this.result, tamed: this.tamed, xp: 0, gold: 0, drops: [], levels: [], jutsu: [], carry: {} };
      this.party().forEach(u => res.carry[u.id] = { hp: u.dead ? 0.15 : u.hp / u.maxHP, cp: u.cp / u.maxCP });
      if (this.result === 'flee') { SB.audio.play('village'); return res; }
      if (this.result === 'lose') {
        SB.audio.jingle('defeat');
        await SB.wait(600);
        const m = SB.openModal('Defeated…', `<div class="col" style="gap:14px"><div style="font-size:18px">Your team has fallen. Regroup, train a little, and try again.</div>
          <div class="muted">Tip: hitting an enemy's <b class="el-wind">weakness</b> deals 50% more damage. Water beats Fire, Fire beats Wind, Wind beats Earth, Earth beats Lightning, and Lightning beats Water.</div>
          <div class="row" style="justify-content:flex-end"><button class="btn" data-v="retreat">Retreat</button><button class="btn gold" data-v="retry">Retry</button></div></div>`, { cls: 'narrow', noClose: true, noBackdrop: true });
        m.body.querySelectorAll('[data-v]').forEach(b => b.onclick = () => m.close(b.dataset.v));
        res.choice = await m.done; return res;
      }
      // victory
      SB.audio.jingle('victory');
      this.party().filter(u => !u.dead).forEach((u, i) => SB.wait(i * 80).then(() => SB.tween(u, { oy: -10 }, 140)).then(() => SB.tween(u, { oy: 0 }, 180)));
      if (this.yielded) { const sp = this.speech(this.yielded, this.cfg.yieldLine || 'Enough! You win.'); await SB.wait(1600); sp.remove(); }
      st.stats.wins++;
      if (!this.cfg.noRewards) {
        const petBonus = (() => { const p = st.pets.find(p => p.uid === st.petActive); return p && D.PETS[p.id].gold ? D.PETS[p.id].gold : 0; })();
        const counted = this.yielded ? [this.yielded] : this.defeated;
        for (const e of counted) {
          let xp = (10 + e.level * 5) * (e.edef.xp || 1), gold = (6 + e.level * 2.2) * (e.edef.gold || 1);
          if (e.level < st.level - 5) xp *= 0.5;
          res.xp += xp; res.gold += gold;
          if (!e.boss) { if (Math.random() < 0.07) res.drops.push({ type: 'item', id: 'pill', n: 1 }); if (Math.random() < 0.045) res.drops.push({ type: 'item', id: 'charm', n: 1 }); if (Math.random() < 0.035) res.drops.push({ type: 'item', id: 'cpill', n: 1 }); }
        }
        res.xp = Math.round(res.xp * (this.cfg.xpMul || 1) + (this.cfg.bonusXp || 0));
        res.gold = Math.round(res.gold * (this.cfg.goldMul || 1) * (1 + petBonus) + (this.cfg.bonusGold || 0));
        for (const d of (this.cfg.drops || [])) if (Math.random() < (d.chance == null ? 1 : d.chance)) res.drops.push(d);
        // apply
        st.gold += res.gold;
        const g = SB.gainXP(res.xp); res.levels = g.levels; res.jutsu = g.jutsu;
        res.petUp = SB.gainPetXP(Math.round(res.xp * 0.9));
        for (const d of res.drops) {
          if (d.type === 'item') SB.addItem(d.id, d.n || 1);
          else if (d.type === 'weapon') { d.dupe = st.weapons.includes(d.id); if (d.dupe) st.gold += 200; else SB.giveWeapon(d.id); }
          else if (d.type === 'cos') { d.dupe = st.owned.includes(d.id); if (!d.dupe) SB.giveCos(d.id); }
        }
      }
      for (const t of this.tamed) { const pet = SB.addPet(t.id, t.level); res.newPets = (res.newPets || []).concat(pet); }
      SB.save();
      await SB.wait(900);
      if (!this.cfg.noResults) await this.showResults(res);
      return res;
    }
    async showResults(res) {
      const st = SB.state;
      const dropName = d => d.type === 'item' ? `${G.iconImg(D.ITEMS[d.id].icon, 2)} ${D.ITEMS[d.id].name}${d.n > 1 ? ' ×' + d.n : ''}` :
        d.type === 'weapon' ? `<span class="r-${D.WEAPONS[d.id].rarity}">⚔ ${D.WEAPONS[d.id].name}</span>${d.dupe ? ' <span class="muted">(duplicate, sold for 200 gold)</span>' : ''}` :
        d.type === 'cos' ? `<span class="r-rare">✦ ${D.COSMETICS[d.id].name}</span>${d.dupe ? ' <span class="muted">(owned)</span>' : ''}` : '';
      const pet = st.pets.find(p => p.uid === st.petActive);
      const body = `<div class="col" style="gap:10px">
        <div class="row" style="gap:24px;font:700 22px 'Pixelify Sans'"><span>+${SB.fmt(res.xp)} XP</span><span class="gold-t"><span class="coin"></span> +${SB.fmt(res.gold)}</span></div>
        <div><div class="row" style="justify-content:space-between"><span>Lv ${st.level | 0} ${SB.esc(st.name)}</span><span class="muted small-t">${st.level >= D.LEVEL_CAP ? 'Chapter 1 level cap' : `${SB.fmt(st.xp)} / ${SB.fmt(D.xpNeeded(st.level))} XP`}</span></div>
        <div class="bar xp" style="height:12px"><i style="width:${st.level >= D.LEVEL_CAP ? 100 : st.xp / D.xpNeeded(st.level) * 100}%"></i></div></div>
        ${pet ? `<div class="muted small-t">${SB.esc(pet.nick)} is Lv ${pet.level | 0}${res.petUp ? ` <b class="el-wind">(level up!)</b>` : ''}</div>` : ''}
        ${res.levels.length ? `<div class="lvup"><div class="big">LEVEL UP! Lv ${st.level | 0}</div></div>` : ''}
        ${res.jutsu.length ? `<div class="card hl">New jutsu available at the Academy: ${res.jutsu.map(j => `<b class="el-${j.el}">${j.name}</b>`).join(', ')}</div>` : ''}
        ${res.newPets ? res.newPets.map(p => `<div class="card hl"><b class="gold-t">New pet!</b> ${D.PETS[p.id].name} joined you (Lv ${p.level | 0}). Visit the Pet Den to set your active pet.</div>`).join('') : ''}
        ${res.drops.length ? `<div><div class="muted small-t">Loot</div><div class="col" style="gap:3px">${res.drops.map(d => `<div>${dropName(d)}</div>`).join('')}</div></div>` : ''}
        <div class="row" style="justify-content:flex-end"><button class="btn gold ok">Continue</button></div></div>`;
      if (res.levels.length) SB.audio.sfx('levelup');
      const m = SB.openModal('Victory!', body, { cls: 'narrow', noClose: true, noBackdrop: true });
      m.body.querySelector('.ok').onclick = () => m.close(); setTimeout(() => m.body.querySelector('.ok').focus(), 50);
      await m.done;
    }
  }

  // public: run a battle as its own scene; resolves with result
  SB.battle = async cfg => {
    for (;;) {
      const b = new Battle(cfg);
      await SB.go(b);
      const res = await b.run();
      if (res.result === 'lose' && res.choice === 'retry') { SB.state.stats.battles++; continue; }
      SB.state.stats.battles++;
      return res;
    }
  };
  SB.Battle = Battle;
})();
