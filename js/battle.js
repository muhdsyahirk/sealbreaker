'use strict';
// ============================================================
// Turn-based battle system
// ============================================================
(() => {
  const D = SB.data, G = SB.gfx;
  const PSLOT = { player: [142, 172], a0: [72, 138], a1: [88, 193], pet: [200, 192], g0: [34, 166] };
  const ESLOTS = [[350, 180], [410, 148], [414, 192], [302, 150], [300, 194], [456, 172]];
  const BOSS_SLOT = [398, 192], BOSS_ADDS = [[300, 150], [302, 194], [458, 128], [456, 198]];
  // co-op squad: host, friend, one AI ally, both pets
  const CSLOT = { host: [150, 178], guest: [104, 146], ally: [70, 196], pet: [208, 198], gpet: [182, 144] };
  const TURN_MS = 60000; // co-op turn timer: after this, AI plays the turn
  const sp = () => SB.coopSpeed || (SB.state && SB.state.settings.speed) || 1; // in co-op the host's speed rules both screens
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
    // ---- richer effect building blocks ----
    glow(x, y, col, r = 16, ms = 400) {
      return this.add(ms, (ctx, p) => { const a = 1 - p; ctx.fillStyle = col; for (let i = 3; i >= 1; i--) { ctx.globalAlpha = a * 0.16; ctx.beginPath(); ctx.arc(x, y, r * i / 3, 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1; });
    }
    charge(x, y, cols, ms = 380) { // particles rush into the caster's hands
      const life = T(ms);
      for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, r = 22 + Math.random() * 16, l = life * (0.75 + Math.random() * 0.25); this.p(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, -Math.cos(a) * r / (l / 16), -Math.sin(a) * r * 0.7 / (l / 16), l, cols[i % cols.length], 2, 0); }
      return this.glow(x, y, cols[0], 12, ms);
    }
    converge(x, y, cols, ms = 400) { // chips fly in and lock together
      const life = T(ms * 0.6);
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = 30; this.p(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, -Math.cos(a) * r / (life / 16), -Math.sin(a) * r * 0.8 / (life / 16), life, cols[i % cols.length], 3, 0); }
      return this.glow(x, y, cols[0], 10, ms);
    }
    orb(x0, y0, x1, y1, o = {}) { // glowing projectile with a particle trail
      const ms = o.ms || 320, cols = o.cols || ['#fff'], size = o.size || 5, arc = o.arc || 0, trail = o.trail == null ? 1 : o.trail;
      return this.add(ms, (ctx, p) => {
        const e = o.accel ? p * p : p * p * (3 - 2 * p);
        const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(p * Math.PI) * arc, r = size / 2;
        ctx.globalAlpha = 0.3; ctx.fillStyle = cols[0]; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
        ctx.fillStyle = cols[1] || '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, Math.max(1, r * 0.5), 0, 6.283); ctx.fill();
        for (let i = 0; i < 2; i++) if (Math.random() < trail) this.p(x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4 - (o.smoke ? 0.25 : 0), 280 + Math.random() * 240, o.smoke && Math.random() < 0.3 ? '#5a5060' : cols[Math.floor(Math.random() * cols.length)], Math.random() < 0.5 ? 2 : 1, 0);
      });
    }
    explode(x, y, cols, r = 16, o = {}) { // shockwave + flash + burst (+ debris / smoke)
      this.ring(x, y, cols[0], 3, r * 1.5, 380, 0.6);
      this.glow(x, y, cols[1] || cols[0], r, 260);
      this.burst(x, y, cols, o.n || 18, o.spd || 1.7, o.life || 500, o.g == null ? 0.04 : o.g, o.size || 2);
      if (o.debris) for (let i = 0; i < 8; i++) this.p(x, y, (Math.random() - 0.5) * 3, -1.4 - Math.random() * 1.8, 700, o.debris[i % o.debris.length], 3, 0.12);
      if (o.smoke) for (let i = 0; i < 7; i++) this.p(x + (Math.random() - 0.5) * 16, y - Math.random() * 8, (Math.random() - 0.5) * 0.3, -0.25 - Math.random() * 0.35, 900, Math.random() < 0.5 ? '#4a4450' : '#6a6270', 3, 0);
    }
    splash(x, y, cols) {
      for (let i = 0; i < 16; i++) { const a = -Math.PI * Math.random(); this.p(x, y, Math.cos(a) * (1 + Math.random() * 1.5), Math.sin(a) * (1.2 + Math.random() * 1.6), 600, cols[i % cols.length], 2, 0.1); }
      this.ring(x, y + 10, cols[1] || cols[0], 3, 24, 400, 0.4);
    }
    line(x0, y0, x1, y1, col, ms = 200) { // a quick cut that draws itself, then fades
      return this.add(ms, (ctx, p) => { const q = Math.min(1, p * 3); ctx.globalAlpha = 1 - p; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1; });
    }
    jaws(x, y, col, ms = 220) { // a snapping bite
      return this.add(ms, (ctx, p) => {
        const g = 12 * (1 - Math.min(1, p * 2.2)); ctx.globalAlpha = 1 - p * 0.7; ctx.strokeStyle = col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y - g + 10, 12, Math.PI + 0.35, -0.35); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y + g - 10, 12, 0.35, Math.PI - 0.35); ctx.stroke();
        ctx.fillStyle = '#fff'; for (let i = -1; i <= 1; i++) { ctx.fillRect(x + i * 6 - 1, y - g - 2, 2, 4); ctx.fillRect(x + i * 6 - 1, y + g - 2, 2, 4); }
        ctx.globalAlpha = 1;
      });
    }
    trail(u, cols, ms = 200) { return this.add(ms, () => { for (let i = 0; i < 2; i++) this.p(u.x + u.ox + (Math.random() - 0.5) * 10, u.y + u.oy - 10 - Math.random() * 30, 0, -0.2, 260, cols[Math.floor(Math.random() * cols.length)], 2, 0); }); }
    sparkle(x, y, cols, ms = 300) { // crackling electricity around a point
      return this.add(ms, (ctx, p) => {
        ctx.strokeStyle = cols[0]; ctx.lineWidth = 1; ctx.globalAlpha = 1 - p * 0.5;
        for (let k = 0; k < 2; k++) { const a = Math.random() * 6.283, r = 8 + Math.random() * 10; let px = x + Math.cos(a) * 4, py = y + Math.sin(a) * 4; ctx.beginPath(); ctx.moveTo(px, py); for (let i = 0; i < 3; i++) { px += Math.cos(a) * r / 3 + (Math.random() - 0.5) * 5; py += Math.sin(a) * r / 3 + (Math.random() - 0.5) * 5; ctx.lineTo(px, py); } ctx.stroke(); }
        ctx.globalAlpha = 1; if (Math.random() < 0.5) this.p(x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20, 0, 0, 160, cols[1] || '#fff', 1, 0);
      });
    }
    shadowGrow(x, y, r, ms) { return this.add(ms, (ctx, p) => { const k = 0.3 + 0.7 * p; ctx.globalAlpha = 0.45 * p; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y, r * k, r * 0.25 * k, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }); }
    screenSlash(dir, ms = 260) { // one giant cut across the whole battlefield
      const x0 = dir > 0 ? 200 : 280, y0 = 20, x1 = dir > 0 ? 470 : 10, y1 = 240;
      return this.add(ms, (ctx, p) => { const q = Math.min(1, p * 2.5); ctx.globalAlpha = p > 0.6 ? (1 - p) / 0.4 : 1; ctx.strokeStyle = '#d8ffe8'; ctx.lineWidth = 2 + 4 * Math.sin(p * Math.PI); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1; });
    }
    blade(x0, y0, x1, y1, cols, ms = 220) { // a flying crescent of wind
      const dir = Math.sign(x1 - x0) || 1, c = dir > 0 ? 0 : Math.PI;
      return this.add(ms, (ctx, p) => {
        const x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p;
        ctx.strokeStyle = cols[0]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x - dir * 6, y, 10, c - 1.1, c + 1.1); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
        if (Math.random() < 0.8) this.p(x - dir * 6, y + (Math.random() - 0.5) * 18, -dir * 0.6, 0, 220, cols[Math.floor(Math.random() * cols.length)], 1, 0);
      });
    }
    tornado(x0, x1, yBase, cols, ms = 600, h = 50) {
      return this.add(ms, (ctx, p) => {
        const x = x0 + (x1 - x0) * Math.min(1, p * 1.4), a = p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1;
        ctx.globalAlpha = a * 0.85; ctx.lineWidth = 2;
        for (let i = 0; i < 10; i++) { const t = i / 9, y = yBase - t * h, rw = 4 + t * 16, wob = Math.sin(SB.time / 40 + i) * 3 * t; ctx.strokeStyle = cols[i % 2]; ctx.beginPath(); ctx.ellipse(x + wob, y, rw, rw * 0.3, 0, 0, 6.283); ctx.stroke(); }
        ctx.globalAlpha = 1;
        if (Math.random() < 0.8) this.p(x + (Math.random() - 0.5) * 30, yBase - Math.random() * h, (Math.random() - 0.5) * 1.5, -0.5, 300, cols[Math.floor(Math.random() * cols.length)], 2, 0);
      });
    }
    waveWall(x0, x1, yBase, h, cols, ms = 700) { // a crashing tidal wave
      const dir = Math.sign(x1 - x0);
      return this.add(ms, (ctx, p) => {
        const x = x0 + (x1 - x0) * p; ctx.globalAlpha = p > 0.85 ? (1 - p) / 0.15 : 0.92;
        for (let i = 0; i < 46; i++) { const xx = x - dir * i * 3, prof = Math.sin(Math.min(Math.PI, (i / 46) * Math.PI * 1.1 + 0.3)), hh = h * Math.max(0, prof) * (0.85 + 0.15 * Math.sin(SB.time / 80 + i)); ctx.fillStyle = i < 3 ? (cols[2] || '#fff') : i % 5 === 0 ? cols[1] : cols[0]; ctx.fillRect(Math.round(xx), Math.round(yBase - hh), 3, Math.round(hh)); }
        ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) this.p(x + (Math.random() - 0.5) * 6, yBase - h * Math.random(), dir * (0.5 + Math.random()), -1 - Math.random(), 500, Math.random() < 0.5 ? '#ffffff' : cols[1], 2, 0.06);
      });
    }
    dragon(x0, x1, yMid, cols, ms = 900) { // a serpent of fire sweeping across the field
      const hist = [], dir = Math.sign(x1 - x0);
      return this.add(ms, (ctx, p) => {
        const x = x0 + (x1 - x0) * p, y = yMid + Math.sin(p * 9) * 26;
        hist.unshift([x, y]); if (hist.length > 44) hist.pop();
        for (let i = hist.length - 1; i >= 0; i -= 2) { const [hx, hy] = hist[i], r = (1 - i / 44) * 10 + 2; ctx.fillStyle = cols[(i >> 1) % 3]; ctx.beginPath(); ctx.arc(hx, hy, r, 0, 6.283); ctx.fill(); }
        ctx.fillStyle = cols[2] || '#ffe06a'; ctx.beginPath(); ctx.arc(x + dir * 4, y, 12, 0, 6.283); ctx.fill();
        ctx.fillStyle = cols[0]; ctx.fillRect(Math.round(x - dir * 4), Math.round(y - 15), 3, 7); ctx.fillRect(Math.round(x + dir * 2), Math.round(y - 16), 3, 7);
        ctx.fillRect(Math.round(x + dir * 10), Math.round(y + 2), dir * 8, 3);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x + dir * 8 - 1), Math.round(y - 5), 3, 3);
        for (let i = 0; i < 4; i++) this.p(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, -dir * Math.random(), -0.4 - Math.random() * 0.6, 500, cols[Math.floor(Math.random() * cols.length)], 2, 0);
      });
    }
    spikes(x, y, cols, ms = 500, h = 30, n = 5) { // stone spikes burst out of the ground
      const sp = Array.from({ length: n }, (_, i) => ({ dx: (i - (n - 1) / 2) * 9 + (Math.random() - 0.5) * 4, hh: h * (0.6 + Math.random() * 0.5), d: Math.random() * 0.25 }));
      return this.add(ms, (ctx, p) => {
        const out = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
        for (const s of sp) {
          const hh = s.hh * SB.clamp((p - s.d) / 0.3, 0, 1) * out; if (hh < 1) continue;
          ctx.fillStyle = cols[0]; ctx.beginPath(); ctx.moveTo(x + s.dx - 5, y); ctx.lineTo(x + s.dx, y - hh); ctx.lineTo(x + s.dx + 5, y); ctx.fill();
          ctx.fillStyle = cols[2] || '#e8c890'; ctx.beginPath(); ctx.moveTo(x + s.dx - 1, y); ctx.lineTo(x + s.dx, y - hh); ctx.lineTo(x + s.dx + 2, y); ctx.fill();
        }
      });
    }
    cracks(x, y, col, ms = 600, len = 40) { // the ground splits open
      const lines = Array.from({ length: 5 }, () => { const a = Math.random() * 6.283, pts = [[0, 0]]; let cx = 0, cy = 0; for (let i = 0; i < 4; i++) { cx += Math.cos(a + (Math.random() - 0.5)) * len / 4; cy += Math.sin(a + (Math.random() - 0.5)) * len / 4 * 0.35; pts.push([cx, cy]); } return pts; });
      return this.add(ms, (ctx, p) => {
        ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1; ctx.strokeStyle = col; ctx.lineWidth = 2;
        for (const l of lines) { ctx.beginPath(); l.slice(0, Math.max(2, Math.ceil(l.length * Math.min(1, p * 2.5)))).forEach(([dx, dy], i) => i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)); ctx.stroke(); }
        ctx.globalAlpha = 1;
      });
    }
    bubble(x, y, r, cols, ms = 600) { // a wobbling sphere of water
      return this.add(ms, (ctx, p) => {
        const a = p > 0.75 ? (1 - p) / 0.25 : 1, rr = r * Math.min(1, p * 3) * (1 + 0.06 * Math.sin(SB.time / 60));
        ctx.globalAlpha = 0.3 * a; ctx.fillStyle = cols[0]; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.95, 0, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 0.9 * a; ctx.strokeStyle = cols[1]; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x - rr * 0.45), Math.round(y - rr * 0.5), 3, 3);
        ctx.globalAlpha = 1; if (p > 0.75 && Math.random() < 0.5) this.p(x + (Math.random() - 0.5) * r * 2, y + (Math.random() - 0.5) * r * 2, Math.random() - 0.5, Math.random() - 0.5, 300, cols[1], 2, 0.05);
      });
    }
    whirl(x, y, cols, r = 30, ms = 700) { // a whirlpool spinning on the ground
      return this.add(ms, (ctx, p) => {
        ctx.globalAlpha = p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) { const rr = r * (1 - i * 0.22), off = SB.time / 90 * (1 + i * 0.4); ctx.strokeStyle = cols[i % cols.length]; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.3, 0, off, off + 4.2); ctx.stroke(); }
        ctx.globalAlpha = 1;
        if (Math.random() < 0.8) { const an = Math.random() * 6.283; this.p(x + Math.cos(an) * r, y + Math.sin(an) * r * 0.3, -Math.cos(an) * 0.6, -0.6 - Math.random() * 0.6, 500, cols[Math.floor(Math.random() * cols.length)], 2, 0); }
      });
    }
    cloud(x, y, w, ms = 700) { // a rain cloud gathers overhead
      return this.add(ms, (ctx, p) => {
        ctx.globalAlpha = 0.85 * (p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1);
        ctx.fillStyle = '#5a6a8a'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x - w / 2 + i * w / 4, y + (i % 2) * 3, 9 + (i % 2) * 3, 0, 6.283); ctx.fill(); }
        ctx.fillStyle = '#8a9aba'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - w / 2 + 6 + i * w / 4, y - 4, 7, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1;
      });
    }
    rain(x, y, w, cols, ms = 600) { return this.add(ms, () => { for (let i = 0; i < 3; i++) this.p(x + (Math.random() - 0.5) * w, y, 0, 3 + Math.random(), 380, cols[i % 2], 2, 0.05); }); }
    wallRise(x, yBot, h, cols, ms = 900) { // a stone wall shoots up between the teams
      return this.add(ms, (ctx, p) => {
        const hh = h * Math.min(1, p * 4); ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
        for (let i = 0; i < hh; i += 8) { const row = i / 8, off = row % 2 ? 0 : 4; ctx.fillStyle = cols[row % 2 ? 0 : 1]; ctx.fillRect(x - 12 + off, yBot - i - 8, 16, 7); ctx.fillStyle = cols[2]; ctx.fillRect(x - 12 + off, yBot - i - 8, 16, 1); }
        ctx.globalAlpha = 1; if (p < 0.3 && Math.random() < 0.6) this.p(x + (Math.random() - 0.5) * 20, yBot, (Math.random() - 0.5) * 1.5, -1 - Math.random(), 500, cols[0], 2, 0.08);
      });
    }
    streaks(x0, x1, yTop, yBot, cols, ms = 500) { // wind lines rushing past
      const L = Array.from({ length: 12 }, () => ({ y: yTop + Math.random() * (yBot - yTop), d: Math.random() * 0.5, len: 20 + Math.random() * 30, c: cols[Math.floor(Math.random() * cols.length)] })), dir = Math.sign(x1 - x0);
      return this.add(ms, (ctx, p) => { for (const l of L) { const q = (p - l.d) / 0.5; if (q < 0 || q > 1) continue; const x = x0 + (x1 - x0) * q; ctx.globalAlpha = Math.sin(q * Math.PI); ctx.fillStyle = l.c; ctx.fillRect(Math.round(dir > 0 ? x - l.len : x), Math.round(l.y), Math.round(l.len), 1); } ctx.globalAlpha = 1; });
    }
    arcwave(x, y, dir, cols, ms = 420, n = 3) { // sound waves rolling outward
      const c = dir > 0 ? 0 : Math.PI;
      return this.add(ms, (ctx, p) => { ctx.lineWidth = 2; for (let i = 0; i < n; i++) { const q = p - i * 0.15; if (q <= 0) continue; ctx.globalAlpha = Math.max(0, 1 - q); ctx.strokeStyle = cols[i % cols.length]; ctx.beginPath(); ctx.arc(x, y, 10 + q * 220, c - 0.5, c + 0.5); ctx.stroke(); } ctx.globalAlpha = 1; });
    }
    aura(u, cols, ms = 600) { // energy hugging a fighter's body
      return this.add(ms, (ctx, p) => {
        const m = metrics(u.img), h = (m.bot - m.top) * u.scale, w = u.img.width * u.scale * 0.5;
        for (let i = 0; i < 3; i++) this.p(u.x + u.ox + (Math.random() - 0.5) * w, u.y - Math.random() * h, (Math.random() - 0.5) * 0.2, -0.8 - Math.random() * 0.8, 380, cols[Math.floor(Math.random() * cols.length)], 2, 0);
        ctx.globalAlpha = 0.18 * Math.sin(p * Math.PI); ctx.fillStyle = cols[0]; ctx.beginPath(); ctx.ellipse(u.x + u.ox, u.y - h / 2, w * 0.9, h * 0.65, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      });
    }
    ghost(u, x, y, ms = 400, dx = 0) { // a dark afterimage of a fighter
      return this.add(ms, (ctx, p) => { const s = u.scale, m = metrics(u.img), w = u.img.width * s; G.draw(ctx, G.dark(u.img), x - w / 2 + dx * Math.min(1, p * 3), y - (m.bot + 1) * s, s, u.flip, 0.5 * (1 - p)); });
    }
    smog(x, y, w, h, cols, ms = 900) { // billowing smoke that swells and drifts
      const puffs = Array.from({ length: 9 }, () => ({ dx: (Math.random() - 0.5) * w, dy: (Math.random() - 0.5) * h, r: 6 + Math.random() * 7, d: Math.random() * 0.3, c: cols[Math.floor(Math.random() * cols.length)] }));
      return this.add(ms, (ctx, p) => {
        for (const f of puffs) { const q = SB.clamp((p - f.d) / 0.35, 0, 1); if (!q) continue; ctx.globalAlpha = 0.75 * (p > 0.7 ? (1 - p) / 0.3 : 1); ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x + f.dx + p * 6, y + f.dy - p * 8, f.r * (0.4 + 0.6 * q), 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1; if (Math.random() < 0.5) this.p(x + (Math.random() - 0.5) * w, y + (Math.random() - 0.5) * h, 0, -0.5, 400, '#ff6a2a', 1, 0);
      });
    }
    bang(x, y, ms = 600, k = 1) { // a red "!" that pops up
      return this.add(ms, (ctx, p) => { const s = k * (p < 0.15 ? p / 0.15 * 1.3 : p < 0.3 ? 1.3 - (p - 0.15) / 0.15 * 0.3 : 1); ctx.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1; ctx.fillStyle = '#ff5a5a'; ctx.fillRect(Math.round(x - 2 * s), Math.round(y - 10 * s), Math.max(1, Math.round(4 * s)), Math.max(1, Math.round(7 * s))); ctx.fillRect(Math.round(x - 2 * s), Math.round(y - 1 * s), Math.max(1, Math.round(4 * s)), Math.max(1, Math.round(3 * s))); ctx.globalAlpha = 1; });
    }
    darken(ms, alpha = 0.55, col = '#05060f') { return this.add(ms, (ctx, p) => { ctx.globalAlpha = alpha * (p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1); ctx.fillStyle = col; ctx.fillRect(0, 0, 480, 270); ctx.globalAlpha = 1; }); }
    ribbon(x0, y0, x1, y1, cols, ms = 260, bend = 30, w = 4) { // a stream that lashes out from the caster
      return this.add(ms, (ctx, p) => {
        const ext = Math.min(1, p * 1.6), cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - bend, n = 14;
        ctx.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
        const draw = (col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (let i = 0; i <= n * ext; i++) { const t = i / n, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1 + Math.sin(t * 12 + p * 20) * 1.5; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); };
        draw(cols[0], w + 2); draw(cols[1] || '#fff', Math.max(1, w - 2)); ctx.globalAlpha = 1;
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
    buildCoopParty() {
      const st = SB.state, gs = SB.coop.guestState;
      const pl = this.mk({ side: 'P', kind: 'player', id: 'player', name: st.name, el: st.elements[0] || 'none', level: st.level, stats: SB.playerStats(st),
        skills: st.loadout.concat(st.talentEq.flatMap(t => D.TALENTS[t].jutsu)), img: G.human(SB.playerLook(st)), scale: 2, flip: false, look: SB.playerLook(st), slot: CSLOT.host });
      this.units.push(pl); this.player = pl;
      // your friend's ninja, rebuilt from their (already checked) profile; they control it from their own computer
      const gl = SB.playerLook(gs);
      this.units.push(this.mk({ side: 'P', kind: 'player', id: 'guest', remote: true, owner: 'guest', name: gs.name, el: gs.elements[0] || 'none', level: gs.level, stats: SB.playerStats(gs),
        skills: gs.loadout.concat(gs.talentEq.flatMap(t => D.TALENTS[t].jutsu)), img: G.human(gl), scale: 2, flip: false, look: gl, slot: CSLOT.guest }));
      const aid = st.team[0];
      if (aid) {
        const a = D.ALLIES[aid];
        this.units.push(this.mk({ side: 'P', kind: 'ally', id: aid, name: a.name, el: a.el, level: st.level, stats: SB.allyStats(aid, st.level), skills: SB.allySkills(aid, st.level), ai: a.ai,
          img: G.human(a.look), scale: 2, flip: false, look: a.look, slot: CSLOT.ally }));
      }
      const petUnit = (pet, extra) => { const P = D.PETS[pet.id]; return this.mk(Object.assign({ side: 'P', kind: 'pet', id: pet.id, pet, name: pet.nick || P.name, el: P.el, level: pet.level, stats: SB.petStats(pet), skills: SB.petMoves(pet), img: G.creature(P.sp), scale: 2, flip: true }, extra)); };
      const hp = st.pets.find(p => p.uid === st.petActive); if (hp) this.units.push(petUnit(hp, { slot: CSLOT.pet }));
      const gp = gs.pets.find(p => p.uid === gs.petActive); if (gp) this.units.push(petUnit(gp, { slot: CSLOT.gpet, remote: true, owner: 'guest' }));
      this.party().forEach(u => { u.x = u.slot[0]; u.y = u.slot[1]; });
    }
    buildParty() {
      if (this.cfg.coop) return this.buildCoopParty();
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
      if (this.cfg.coop) { stats.hp = Math.round(stats.hp * 1.3); stats.pow = Math.round(stats.pow * 1.05); } // 5 fighters: enemies toughen up
      const img = def.sprite.c ? G.creature(def.sprite.c) : G.human(def.sprite.h);
      const scale = def.scale || 2;
      const u = this.mk({ side: 'E', kind: 'enemy', id: def.id, edef: def, name: def.name, el: def.el, level: lv, stats, skills: def.skills.slice(), img, scale, flip: !def.sprite.c, slot,
        boss: !!def.boss, tame: def.tame || null });
      u.x = slot[0]; u.y = slot[1];
      // two of the same enemy? call them "Marsh Toad A" and "Marsh Toad B" so you can tell them apart
      u.baseName = def.name;
      const same = this.units.filter(x => x.side === 'E' && x.baseName === def.name), alive = same.filter(x => !x.dead);
      if (alive.length) {
        const used = new Set(same.map(x => x.letter).filter(Boolean));
        const next = () => { for (const L of 'ABCDEFGHIJKL') if (!used.has(L)) { used.add(L); return L; } return '?'; };
        for (const x of alive) if (!x.letter) { x.letter = next(); x.name = def.name + ' ' + x.letter; }
        u.letter = next(); u.name = def.name + ' ' + u.letter;
      }
      if (def.boss && !this.bossUnit) this.bossUnit = u;
      if (this.cfg.tameTutorial && def.tame) u.minHP = Math.ceil(stats.hp * 0.15);
      u.ct = (this.now || 0) + 100 / speedOf(u) * SB.rand(0.3, 1.0);
      if (entrance) { u.oy = -140; u.alpha = 0; SB.tween(u, { oy: 0, alpha: 1 }, T(420), 'back'); this.fx.burst(u.x, u.y - 10, ['#ffffff', '#c8c8d0', '#8a8a9a'], 18, 1.2, 600, 0, 3); }
      this.units.push(u);
      if (this.started) this.cast({ t: 'spawn', d: this.desc(u), e: !!entrance, b: u === this.bossUnit, ren: this.units.filter(x => x.side === 'E' && x.letter).map(x => [x.uid, x.letter]) });
      return u;
    }
    // ---------- co-op: tell the friend's screen what's happening ----------
    cast(m) { if (this.cfg.coop && SB.coop) SB.coop.cast(m); }
    desc(u) { // what the friend's screen needs to draw a fighter
      const d = { uid: u.uid, side: u.side, kind: u.kind, id: u.id, name: u.name, el: u.el, lv: u.level, mhp: u.maxHP, hp: u.hp, mcp: u.maxCP, cp: u.cp, agi: u.agi,
        st: u.st, ct: u.ct, dead: u.dead, x: u.x, y: u.y, sc: u.scale, fl: u.flip, ow: u.owner || 'host' };
      if (u.kind === 'player') { const ps = u.owner === 'guest' ? SB.coop.guestState : SB.state; d.pr = { look: ps.look, cos: ps.cos, weapon: ps.weapon }; } // outfit ids, rebuilt and checked on the other side
      if (u.boss) d.boss = true;
      if (u.tame) d.tame = true;
      return d;
    }
    snap() {
      return { t: 'snap', a: this.active ? this.active.uid : null, us: this.units.map(u => {
        const r = [u.uid, Math.ceil(u.hp), Math.floor(u.cp), u.dead ? 1 : 0, u.st.map(s => [s.t, s.turns, s.v || 0]), Math.round(u.ct * 100) / 100];
        if (u.remote) r.push(u.cds); return r; }) };
    }
    fullState() {
      return { t: 'bstart', title: this.cfg.title || 'Battle', bg: this.bgName, music: this.cfg.music || 'battle', canTame: this.cfg.canTame !== false, speed: sp(),
        wave: this.wave, waves: this.waves.length, turn: this.turn, boss: this.bossUnit ? this.bossUnit.uid : null, active: this.active ? this.active.uid : null, units: this.units.map(u => this.desc(u)) };
    }
    // ---------- scene ----------
    enter() {
      SB.audio.play(this.cfg.music || 'battle');
      this.buildUI();
    }
    update(dt) {
      this.fx.update(dt);
      for (const u of this.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 260);
      // ongoing status effects you can see: burning, poisoned, slowed, powered up...
      for (const u of this.units) {
        if (u.dead || !u.st.length || u.alpha < 0.5) continue;
        u._sfx = (u._sfx || 0) + dt; if (u._sfx < 110) continue; u._sfx = 0;
        const m = metrics(u.img), h = (m.bot - m.top) * u.scale, w = u.img.width * u.scale * 0.35, x = u.x + u.ox, R = () => (Math.random() - 0.5) * w * 2, F = this.fx;
        for (const s of u.st) {
          if (s.t === 'burn') for (let i = 0; i < 3; i++) F.p(x + R(), u.y - Math.random() * h * 0.8, (Math.random() - 0.5) * 0.2, -0.6 - Math.random() * 0.6, 480, ['#ff6a2a', '#ffb03a', '#ffe06a'][i], i ? 2 : 3, 0);
          else if (s.t === 'poison') for (let i = 0; i < 2; i++) F.p(x + R(), u.y - Math.random() * h * 0.7, (Math.random() - 0.5) * 0.15, -0.35, 650, i ? '#5a8a2a' : '#b0f060', i ? 2 : 3, 0);
          else if (s.t === 'slow') { if (Math.random() < 0.4) F.p(x + R(), u.y - h * (0.5 + Math.random() * 0.4), 0, 0.5, 500, '#3fa7ff', 1, 0.02); }
          else if (s.t === 'weaken') { if (Math.random() < 0.4) F.p(x + R(), u.y - h * Math.random(), 0, 0.35, 500, '#8a6ab0', 2, 0); }
          else if (s.t === 'haste') { if (Math.random() < 0.5) F.p(x + (u.side === 'P' ? -w : w), u.y - Math.random() * h, u.side === 'P' ? -1.6 : 1.6, 0, 260, '#d8ffe8', 1, 0); }
          else if (s.t === 'power') { if (Math.random() < 0.5) F.p(x + R(), u.y - Math.random() * h * 0.6, 0, -0.9, 380, '#ff5a3a', 1, 0); }
          else if (s.t === 'critup') { if (Math.random() < 0.3) F.p(x + R(), u.y - Math.random() * h, 0, -0.3, 300, '#ffd860', 1, 0); }
          else if (s.t === 'regen') { if (Math.random() < 0.35) F.p(x + R(), u.y - Math.random() * h * 0.6, 0, -0.5, 500, '#5bd16b', 2, 0); }
        }
      }
    }
    draw(ctx) {
      ctx.drawImage(SB.bg.get(this.bgName), 0, 0);
      SB.bg.ambient(ctx, this.bgName, 16);
      const list = this.units.filter(u => u.alpha > 0.01).sort((a, b) => a.y - b.y);
      for (const u of list) this.drawUnit(ctx, u);
      this.fx.draw(ctx);
      for (const u of list) if (!u.dead && u.alpha > 0.5) this.drawBars(ctx, u);
      if (this.targeting) for (const u of this.targeting.list) {
        if (u.dead) continue;
        const m = metrics(u.img), hov = this.hoverT === u, x = Math.round(u.x + u.ox);
        const y = Math.round(u.y - (m.bot - m.top) * u.scale - (hov ? 24 : 16) + Math.sin(SB.time / (hov ? 90 : 150)) * (hov ? 3 : 2));
        ctx.globalAlpha = this.hoverT && !hov ? 0.3 : 1;
        if (hov) {
          ctx.fillStyle = '#000'; ctx.fillRect(x - 8, y - 1, 17, 5); ctx.fillRect(x - 6, y + 4, 13, 3); ctx.fillRect(x - 4, y + 7, 9, 3); ctx.fillRect(x - 2, y + 10, 5, 3);
          ctx.fillStyle = '#ff5a5a'; ctx.fillRect(x - 7, y, 15, 3); ctx.fillRect(x - 5, y + 3, 11, 3); ctx.fillRect(x - 3, y + 6, 7, 3); ctx.fillRect(x - 1, y + 9, 3, 3);
          ctx.globalAlpha = 0.55 + 0.35 * Math.sin(SB.time / 120); ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 1;
          const sw = Math.max(16, u.img.width * u.scale * 0.3); ctx.beginPath(); ctx.ellipse(x, u.y + 1, sw, 5, 0, 0, 6.283); ctx.stroke();
        } else { ctx.fillStyle = '#ffd860'; ctx.fillRect(x - 3, y, 7, 3); ctx.fillRect(x - 1, y + 3, 3, 3); }
        ctx.globalAlpha = 1;
      }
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
      if (!u.dead && has(u, 'stun')) { const hy = u.y - (m.bot - m.top) * s + u.oy + 4; for (let i = 0; i < 3; i++) { const a = SB.time / 220 + i * 2.094, sx = Math.round(u.x + u.ox + Math.cos(a) * 12), sy = Math.round(hy + Math.sin(a) * 3); ctx.fillStyle = '#000'; ctx.fillRect(sx - 3, sy - 1, 7, 3); ctx.fillRect(sx - 1, sy - 3, 3, 7); ctx.fillStyle = i % 2 ? '#ffe14d' : '#ffffff'; ctx.fillRect(sx - 2, sy, 5, 1); ctx.fillRect(sx, sy - 2, 1, 5); ctx.fillRect(sx - 1, sy - 1, 3, 3); } }
      if (!u.dead && has(u, 'taunt')) { const hy = u.y - (m.bot - m.top) * s + u.oy - 20 + Math.sin(SB.time / 160) * 1.5; ctx.fillStyle = '#ff5a5a'; ctx.fillRect(Math.round(u.x + u.ox + 18), Math.round(hy), 3, 6); ctx.fillRect(Math.round(u.x + u.ox + 18), Math.round(hy + 7), 3, 2); }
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
          <button class="btn tiny" data-t="auto">Auto: Off</button><button class="btn tiny" data-t="speed">Speed 1x</button><button class="btn tiny" data-t="allies">Allies: Auto</button><button class="btn tiny" data-t="pet">Pet: Auto</button></div>
        <div class="tgts" style="position:absolute;inset:0;pointer-events:none"></div>
        <div class="b-timer" style="display:none"></div>
        ${this.cfg.coop || this.cfg.coopGuest ? `<div class="b-emotes">${SB.coop.EMOTES.map((e, i) => `<button class="btn tiny" data-e="${i}">${e}</button>`).join('')}</div>` : ''}
        <div class="b-bottom" style="pointer-events:auto"><div class="b-party panel"></div><div class="b-actions panel"><div class="hint"></div><div class="acts"></div></div></div>
      </div>`);
      SB.ui.appendChild(ui); this.ui = ui;
      this.el = { tl: ui.querySelector('.tl'), log: ui.querySelector('.b-log'), wave: ui.querySelector('.wave'), party: ui.querySelector('.b-party'), hint: ui.querySelector('.hint'), acts: ui.querySelector('.acts'), tgts: ui.querySelector('.tgts'), boss: ui.querySelector('.b-boss') };
      const tb = ui.querySelector('.b-tools');
      tb.querySelector('[data-t=auto]').onclick = e => { this.auto = !this.auto; e.target.textContent = 'Auto: ' + (this.auto ? 'On' : 'Off'); e.target.classList.toggle('sel', this.auto); if (this.auto && this.pending) { const go = this.pending, u = this.pendingUnit; go(this.aiAct(u)); } }; // go() clears the menu itself
      tb.querySelector('[data-t=speed]').onclick = e => { const s = SB.state.settings; s.speed = s.speed >= 3 ? 1 : s.speed + 1; e.target.textContent = 'Speed ' + s.speed + 'x'; this.cast({ t: 'speed', v: s.speed }); };
      tb.querySelector('[data-t=allies]').onclick = e => { const s = SB.state.settings; s.autoAllies = !s.autoAllies; e.target.textContent = 'Allies: ' + (s.autoAllies ? 'Auto' : 'Manual'); };
      tb.querySelector('[data-t=speed]').textContent = 'Speed ' + SB.state.settings.speed + 'x';
      tb.querySelector('[data-t=allies]').textContent = 'Allies: ' + (SB.state.settings.autoAllies ? 'Auto' : 'Manual');
      tb.querySelector('[data-t=pet]').onclick = e => { const s = SB.state.settings; s.autoPet = s.autoPet === false; e.target.textContent = 'Pet: ' + (s.autoPet ? 'Auto' : 'Manual'); };
      tb.querySelector('[data-t=pet]').textContent = 'Pet: ' + (SB.state.settings.autoPet !== false ? 'Auto' : 'Manual');
      this.keyOff = SB.onKey(e => this.onKey(e));
      ui.querySelectorAll('[data-e]').forEach(b => b.onclick = () => SB.coop.emote(+b.dataset.e));
    }
    // co-op: show an emote as a speech bubble over that player's ninja
    showEmote(owner, i) {
      const u = this.units.find(x => x.side === 'P' && x.kind === 'player' && (x.owner || 'host') === owner);
      const text = SB.coop.EMOTES[i]; if (!u || !text) return;
      const m = metrics(u.img), top = u.y - (m.bot - m.top) * u.scale - 14;
      const el = SB.h(`<div class="panel emote-bubble" style="left:${u.x * 2}px;top:${top * 2}px"></div>`);
      el.textContent = text; this.ui.appendChild(el); SB.audio.sfx('select');
      setTimeout(() => el.remove(), 2200);
    }
    startTimer(deadline, onEnd) {
      this.stopTimer();
      const el = this.ui.querySelector('.b-timer'); el.style.display = 'block';
      const tick = () => {
        const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        el.textContent = '⏳ ' + left; el.classList.toggle('low', left <= 10);
        if (left <= 0) { this.stopTimer(); onEnd && onEnd(); }
      };
      tick(); this._timer = setInterval(tick, 250);
    }
    stopTimer() { clearInterval(this._timer); this._timer = null; const el = this.ui && this.ui.querySelector('.b-timer'); if (el) el.style.display = 'none'; }
    say(text, ms = 1100) {
      const l = this.el.log; l.innerHTML = text; l.style.opacity = 1;
      if (this.cfg.coop) { const tp = document.createElement('template'); tp.innerHTML = text; this.cast({ t: 'say', x: tp.content.textContent, ms }); }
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
      this.el.party.classList.toggle('many', this.party().length > 4);
      this.el.party.innerHTML = this.party().map(u => `<div class="b-unit ${u === this.active ? 'act' : ''} ${u.dead ? 'dead' : ''}">
        <div class="nm"><span class="el-${u.el}">●</span> ${SB.esc(u.name)}</div>
        <div class="bars"><div class="bar ${u.kind === 'pet' ? 'pet' : ''}"><i style="width:${(u.hp / u.maxHP) * 100}%"></i><b>${Math.ceil(u.hp)}/${u.maxHP}</b></div>
        ${u.kind === 'pet' ? '' : `<div class="bar cp"><i style="width:${(u.cp / u.maxCP) * 100}%"></i><b>${Math.floor(u.cp)}/${u.maxCP}</b></div>`}</div></div>`).join('');
      const b = this.bossUnit;
      if (b && !b.dead) { this.el.boss.style.display = 'block'; this.el.boss.querySelector('.bn').textContent = b.name; this.el.boss.querySelector('.bl').textContent = 'Lv ' + b.level; this.el.boss.querySelector('i').style.width = (b.hp / b.maxHP * 100) + '%'; }
      else this.el.boss.style.display = 'none';
    }
    refresh() { this.renderParty(); this.renderTimeline(); if (this.started) this.cast(this.snap()); }

    // ---------- player input ----------
    onKey(e) {
      if (!this.pending) return false;
      if (e.key === 'Escape' && this.back) { this.back(); return true; }
      if (/^[1-9]$/.test(e.key)) { const b = this.el.acts.querySelectorAll('.jbtn:not(.off)')[+e.key - 1]; if (b) { b.click(); return true; } }
      if (e.key.toLowerCase() === 'a') { const b = this.el.acts.querySelector('[data-a=strike]'); if (b) { b.click(); return true; } }
      return false;
    }
    cancelInput() { this.pending = null; this.targeting = null; this.hoverT = null; this.el.tgts.innerHTML = ''; this.el.acts.innerHTML = ''; this.el.hint.textContent = ''; }
    canTame() { return this.cfg.canTame !== false && ((SB.state.items.charm || 0) + (SB.state.items.mooncharm || 0)) > 0; }
    playerInput(u) {
      return new Promise(res => {
        this.pending = a => { this.cancelInput(); res(a); }; this.pendingUnit = u;
        this.mainMenu(u);
      });
    }
    mainMenu(u) {
      this.back = null; this.targeting = null; this.hoverT = null; this.el.tgts.innerHTML = '';
      const skills = unitSkills(u);
      const isPet = u.kind === 'pet';
      this.el.hint.innerHTML = `<b class="gold-t">${SB.esc(u.name)}</b>'s turn. ${isPet ? 'Choose a move.' : 'Choose a jutsu (keys 1–8) or Strike (A).'}`;
      const jb = s => {
        const cd = u.cds[s.id] || 0, ok = usable(u, s);
        const col = (D.ELEMENTS[s.el] || {}).color || (s.el === 'shadow' ? '#b07cff' : s.el === 'iron' ? '#c8ced8' : '#a9b0d6');
        return `<button class="jbtn ${ok ? '' : 'off'}" data-j="${s.id}" title="${SB.esc(s.desc || '')}"><span class="eb" style="background:${col}"></span>
          ${SB.esc(s.name)}<small>${isPet ? (s.tgt === 'enemy' ? 'Single' : s.tgt === 'enemies' ? 'All foes' : s.tgt === 'random' ? 'Random foes' : 'Support') : (s.cp ? s.cp + ' CP' : 'Free')}${cd > 0 ? '' : ''}</small>${cd > 0 ? `<span class="cd">⟳${cd}</span>` : ''}</button>`;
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
      const need = s.tgt === 'enemy' ? 'foe' : (s.tgt === 'ally' || s.tgt === 'lowally' ? 'friend' : null);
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
      const hover = i => { // point a big arrow at whoever you're about to pick
        this.hoverT = i == null ? null : list[i];
        this.el.acts.querySelectorAll('[data-i]').forEach(b => b.classList.toggle('hov', +b.dataset.i === i));
        this.el.tgts.querySelectorAll('.tgt').forEach(d => d.classList.toggle('hov', +d.dataset.i === i));
      };
      this.el.acts.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => cb(list[+b.dataset.i]); b.onmouseenter = () => hover(+b.dataset.i); b.onmouseleave = () => hover(null); });
      this.el.acts.querySelector('[data-b]').onclick = () => this.back();
      // clickable sprites
      this.el.tgts.innerHTML = '';
      list.forEach((t, i) => {
        if (filter && !filter(t)) return;
        const m = metrics(t.img), w = Math.max(40, t.img.width * t.scale * 0.8), h = (m.bot - m.top + 2) * t.scale;
        const d = SB.h(`<div class="tgt" style="left:${t.x * 2}px;top:${(t.y + 2) * 2}px;width:${w * 2}px;height:${h * 2}px;pointer-events:auto"><div class="tn">${SB.esc(t.name)}</div></div>`);
        d.dataset.i = i; d.onclick = () => cb(list[i]); d.onmouseenter = () => hover(i); d.onmouseleave = () => hover(null); this.el.tgts.appendChild(d);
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
          if (s.tgt === 'lowally' && low.length) return { type: 'skill', skill: s, target: low[0] };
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
          if (key === 'regen' && !hurt.length) continue;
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
      if (cfg.coop) { this.untap = SB.coop.tap(this); SB.coop.battle = this; this.cast(this.fullState()); }
      this.started = true;
      this.refresh();
      await SB.wait(700);
      if (cfg.intro) { this.say(cfg.intro, 1800); await SB.wait(1600); }
      else this.say(this.bossUnit ? `<span class="el-fire">${SB.esc(this.bossUnit.name)}</span> appears!` : 'Battle start!', 900);
      while (!this.result) {
        const u = this.nextUnit(); if (!u) break;
        this.active = u; this.now = u.ct; this.turn++; this.refresh();
        this.cast({ t: 'cur', u: u.uid });
        const acts = await this.startTurn(u);
        if (acts && !this.result) {
          let a;
          const set = SB.state.settings; // allies and pet each have their own Auto/Manual switch
          const manual = u.side === 'P' && !this.auto && (u.kind === 'player' || (u.kind === 'pet' ? set.autoPet === false : !set.autoAllies));
          if (u.remote) a = await this.remoteTurn(u);
          else if (u.side === 'P' && manual) a = await this.humanTurn(u);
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
    // your own manual turn; in co-op a 60 s timer hands it to the AI so your friend isn't kept waiting
    humanTurn(u) {
      const p = this.playerInput(u);
      if (!this.cfg.coop || !SB.coop.guestOnline()) return p;
      this.startTimer(Date.now() + TURN_MS, () => { if (this.pending && this.pendingUnit === u) { const go = this.pending; go(this.aiAct(u)); } });
      return p.finally(() => this.stopTimer());
    }
    // co-op: your friend's ninja or pet. Ask their computer for a move, then check it before using it.
    async remoteTurn(u) {
      const C = SB.coop;
      if (!C.guestOnline() || C.guestSet.auto || (u.kind === 'pet' && C.guestSet.autoPet !== false)) { await wait(260); return this.aiAct(u); }
      const turn = this.turn;
      this.cast({ t: 'turn', u: u.uid, n: turn, ms: TURN_MS });
      this.el.hint.innerHTML = `Waiting for <b class="gold-t">${SB.esc(C.guestState.name)}</b> to choose ${u.kind === 'pet' ? 'a pet move' : 'a jutsu'}…`;
      this.startTimer(Date.now() + TURN_MS);
      const raw = await C.waitAction(turn, TURN_MS);
      this.stopTimer(); this.el.hint.textContent = '';
      this.cast({ t: 'turnx', n: turn });
      const a = raw && this.checkRemote(u, raw);
      if (!a) { if (raw) console.warn('co-op: ignored an invalid move', raw); return this.aiAct(u); }
      return a;
    }
    // Never trust a move from the network: it must be something this fighter can really do right now.
    checkRemote(u, r) {
      if (!r || typeof r !== 'object') return null;
      const foe = id => this.foes(u).find(x => x.uid === id), pal = id => this.friends(u).find(x => x.uid === id);
      if (r.k === 'focus' && u.kind === 'player') return { type: 'focus' };
      if (r.k === 'skill' && typeof r.s === 'string') {
        const s = r.s === 'strike' && u.kind === 'player' ? strikeSkill(u) : unitSkills(u).find(x => x.id === r.s);
        if (!s || !usable(u, s)) return null;
        let target = null;
        if (s.tgt === 'enemy') { target = foe(r.tg); if (!target) return null; }
        else if (s.tgt === 'ally' || s.tgt === 'lowally') { target = pal(r.tg) || null; }
        return { type: 'skill', skill: s, target };
      }
      if (r.k === 'item' && u.kind === 'player' && typeof r.it === 'string') {
        const it = D.ITEMS[r.it]; if (!it || !it.battle || !Object.prototype.hasOwnProperty.call(D.ITEMS, r.it) || !SB.coop.guestHas(r.it)) return null;
        const target = it.tgt === 'ally' ? pal(r.tg) : u; if (!target) return null;
        return { type: 'item', id: r.it, target, remote: true };
      }
      if (r.k === 'tame' && u.kind === 'player' && (r.ch === 'charm' || r.ch === 'mooncharm') && SB.coop.guestHas(r.ch) && this.cfg.canTame !== false) {
        const t = foe(r.tg); if (!t || !t.tame || t.hp / t.maxHP > 0.6) return null;
        return { type: 'tame', charm: r.ch, target: t, remote: true };
      }
      return null;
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
          this.cast({ t: 'wave', w: this.wave });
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
      el.textContent = text; this.ui.appendChild(el);
      this.cast({ t: 'speech', u: u.uid, x: text });
      return el;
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
      this._chainPt = null;
      u.cp = Math.max(0, u.cp - (s.cp || 0));
      if (s.cd) u.cds[s.id] = s.cd + 1;
      if (u.kind === 'player' && !u.remote && !s.isStrike) SB.state.stats.jutsu++;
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
        this.cast({ t: 'back', u: u.uid });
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
      const it = D.ITEMS[a.id]; if (!(a.remote ? SB.coop.useGuestItem(a.id) : SB.useItem(a.id))) return;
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
      if (!(a.remote ? SB.coop.useGuestItem(a.charm) : SB.useItem(a.charm))) return;
      this.cast({ t: 'tame', u: u.uid, tg: t.uid });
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
        t.dead = true; this.defeated.push(t);
        this.tamed.push({ id: t.tame, owner: u.owner || 'host', level: Math.min(t.level, u.owner === 'guest' ? SB.coop.guestState.level : SB.state.level) }); // whoever lands the charm gets the pet
        this.cast({ t: 'ko', u: t.uid, q: 1 });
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
      this.cast({ t: 'hurt', u: t.uid });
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
          const val = k === 'burn' ? Math.max(2, Math.round(att.pow * 0.32)) : k === 'poison' ? Math.max(2, Math.round(Math.min(t.maxHP * 0.06, att.pow * 0.6))) : v;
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
      this.cast({ t: 'ko', u: t.uid });
      SB.audio.sfx('ko');
      if (t.side === 'E') { this.defeated.push(t); this.fx.burst(t.x, t.y - 20, ['#ffffff', '#c8c8d0', '#8a8a9a'], 20, 1.4, 600, -0.01, 3); SB.tween(t, { alpha: 0, oy: 6 }, 500); }
      else { SB.tween(t, { alpha: 0.35 }, 400); SB.floatText(t.x, t.y - 60, 'K.O.', 'miss'); }
      if (t === this.bossUnit) { SB.doShake(6, 500); SB.doFlash('#ffffff', 0.6); }
      await SB.wait(120);
    }
    // ---------- animations ----------
    async cutIn(u, s) { // dramatic banner before an ultimate jutsu
      const col = (D.ELEMENTS[s.el] || {}).color || '#ffffff';
      const el = SB.h(`<div class="cutin" style="--c:${col};--d:${Math.round(T(1150))}ms"><div class="ci-band"><img class="pix" src="${this.portraitURL(u)}" alt=""><div class="ci-txt"><div class="ci-sub">${SB.esc(u.name)} · ULTIMATE</div><div class="ci-name">${SB.esc(s.name)}</div></div></div></div>`);
      this.ui.appendChild(el);
      SB.audio.sfx('gong'); this.fx.darken(1750, 0.6);
      await wait(1150); el.remove();
    }
    async anim(u, s, targets, idx) {
      if (this.cfg.coop) this.cast({ t: 'anim', u: u.uid, i: idx, tg: targets.map(x => x.uid),
        s: { id: s.id, name: s.isStrike ? 'Strike' : s.name, el: s.el, fxel: s.fxel, fx: s.fx, lvl: s.lvl || 0, melee: !!s.melee, isStrike: !!s.isStrike, mult: s.mult || 0, cd: s.cd || 0, tgt: s.tgt, b: s.buff ? s.buff[0][0] : null } });
      this._inAnim = (this._inAnim || 0) + 1; // sounds and shakes inside animations are made by each screen itself
      try { return await this.animFx(u, s, targets, idx); } finally { this._inAnim--; }
    }
    async animFx(u, s, targets, idx) {
      const F = this.fx, dir = u.side === 'P' ? 1 : -1;
      const el = s.fxel || s.el;
      const cols = ELC[el] || ELC.none;
      const t = targets[0] || u;
      const mid = v => { const m = metrics(v.img); return v.y - (m.bot - m.top) * v.scale * 0.5; };
      const head = v => { const m = metrics(v.img); return v.y - (m.bot - m.top) * v.scale; };
      const tx = t.x, ty = mid(t);
      const um = metrics(u.img), ux = u.x + 14 * dir, uy = u.y - (um.bot - um.top) * u.scale * 0.55;
      const sfx = SFX_EL[el] || 'hit';
      const fx = s.fx || 'strike';
      const all = targets;
      const ult = !s.isStrike && s.lvl >= 38 && D.EL_ORDER.includes(s.el) && u.side === 'P' && u.kind !== 'pet';
      const lunge = async () => { const dx = (t.x - u.x) - 34 * dir * (t.scale / 2); SB.audio.sfx('swing'); await SB.tween(u, { ox: dx }, T(170), 'in'); };
      const comeBack = async () => { if (!s.mult || u.side === 'E' || u.kind === 'pet') { await wait(40); SB.tween(u, { ox: 0, alpha: 1 }, T(180)); } };
      // wind-up: ultimates get a cut-in, other jutsu gather chakra first
      if (ult && idx === 0) await this.cutIn(u, s);
      if (!s.melee && !s.isStrike && idx === 0 && (u.side === 'P' || (s.cd || 0) >= 2)) {
        F.charge(u.x, uy, cols, ult ? 520 : 340);
        SB.tween(u, { oy: -6 }, T(90)).then(() => SB.tween(u, { oy: 0 }, T(120)));
        if (ult || (s.lvl || 0) >= 22) F.ring(u.x, u.y, cols[0], 4, 26, 420, 0.35);
        await wait(ult ? 300 : 190);
      }
      switch (fx) {
        // ---- close combat ----
        case 'strike': case 'claw': case 'bite': {
          if (s.melee || fx === 'strike' || u.side === 'E' || u.kind === 'pet') await lunge();
          const c = s.el && s.el !== 'none' ? cols : ['#ffffff', '#e8e8f0', '#c8c8d8'];
          if (fx === 'claw') for (let i = 0; i < 3; i++) F.line(tx - 12 + i * 7 * dir, ty - 12, tx - 4 + i * 7 * dir, ty + 10, i === 1 ? '#ffffff' : c[0], 170 + i * 30);
          else if (fx === 'bite') F.jaws(tx, ty, c[0], 230);
          else F.slash(tx, ty, c[0], 14, dir);
          F.burst(tx, ty, c, 10, 1.2, 350, 0, 2); F.glow(tx, ty, c[1] || c[0], 10, 200);
          if (fx !== 'strike' && el && el !== 'none') SB.audio.sfx(sfx);
          await wait(110); await comeBack();
          break;
        }
        case 'firepunch': case 'palm': case 'ironhit': {
          const c = fx === 'firepunch' ? ELC.fire : fx === 'palm' ? ELC.lightning : ELC.iron;
          if (fx === 'palm') F.sparkle(u.x + 10 * dir, uy, c, 260);
          F.trail(u, c, 200);
          await lunge();
          if (fx === 'firepunch') { F.explode(tx, ty, ELC.fire, 18, { smoke: true }); F.slash(tx, ty, '#ffe06a', 16, dir); }
          else if (fx === 'palm') { F.bolt(tx, ty - 28, tx, ty + 12, '#ffe14d', 220, 3); F.bolt(tx - 14, ty, tx + 14, ty - 6, '#ffffff', 180, 1); F.explode(tx, ty, ELC.lightning, 14, { n: 14 }); SB.doFlash('#fff6a0', 0.2); }
          else { F.explode(tx, ty, ELC.iron, 22, { debris: ['#8a90a0', '#c8ced8'] }); SB.doShake(4, 220); }
          SB.audio.sfx(fx === 'ironhit' ? 'iron' : sfx);
          await wait(110); await comeBack();
          break;
        }
        case 'shadow': {
          F.burst(u.x + u.ox, mid(u), ELC.shadow, 14, 1, 400, 0, 2);
          await SB.tween(u, { alpha: 0 }, T(120)); u.ox = (t.x - u.x) - 30 * dir;
          F.burst(u.x + u.ox, mid(u), ELC.shadow, 14, 1, 400, 0, 2);
          await SB.tween(u, { alpha: 1 }, T(100));
          F.line(tx - 12, ty - 12, tx + 12, ty + 12, '#b07cff', 200); F.line(tx + 12, ty - 12, tx - 12, ty + 12, '#d0b0ff', 240);
          F.glow(tx, ty, '#8a5ad8', 14, 260); SB.audio.sfx('shadow');
          await wait(120); await comeBack();
          break;
        }
        // ---- projectiles ----
        case 'fireball': case 'waterball': case 'rock': {
          const o = fx === 'fireball' ? { cols: el === 'fire' ? cols : ELC.fire, size: 7, ms: 320, arc: 6, smoke: true } : fx === 'waterball' ? { cols: ELC.water, size: 6, ms: 280, arc: 3 } : { cols: ELC.earth, size: 8, ms: 320, arc: 18 };
          SB.audio.sfx(fx === 'rock' ? 'earth' : fx === 'waterball' ? 'water' : 'fire');
          await F.orb(ux, uy, tx, ty, o);
          if (fx === 'fireball') F.explode(tx, ty, o.cols, 16, { smoke: true });
          else if (fx === 'waterball') { F.explode(tx, ty, ELC.water, 12, { g: 0.1 }); F.splash(tx, ty, ELC.water); }
          else F.explode(tx, ty, ELC.earth, 14, { debris: ELC.earth });
          break;
        }
        case 'spark': {
          SB.audio.sfx('lightning');
          F.bolt(ux, uy, tx, ty, '#ffe14d', 180, 2); await wait(60); await F.bolt(ux, uy, tx, ty, '#ffffff', 120, 1);
          F.explode(tx, ty, ELC.lightning, 10, { n: 12 });
          break;
        }
        case 'boulder': {
          SB.audio.sfx('earth');
          F.shadowGrow(tx, t.y, 30, 380);
          await F.orb(tx + 16 * dir, -24, tx, ty, { cols: ELC.earth, size: 22, ms: 380, accel: true, trail: 0.6 });
          F.explode(tx, t.y - 6, ELC.earth, 30, { debris: ELC.earth, smoke: true, n: 30 }); F.cracks(tx, t.y, '#3a2a1a', 600, 50);
          SB.doShake(6, 320);
          break;
        }
        case 'chain': {
          SB.audio.sfx('lightning');
          const from = idx > 0 && this._chainPt ? this._chainPt : [ux, uy];
          await F.bolt(from[0], from[1], tx, ty, '#ffe14d', 200, 2);
          F.bolt(from[0], from[1], tx, ty, '#ffffff', 120, 1); F.explode(tx, ty, ELC.lightning, 10, { n: 10 });
          this._chainPt = [tx, ty];
          break;
        }
        // ---- wind ----
        case 'slash': {
          SB.audio.sfx('wind');
          await F.blade(ux, uy, tx, ty, cols, 220);
          F.slash(tx, ty, cols[0], 16, dir, 240); F.burst(tx, ty, cols, 8, 1.2, 300, 0, 2);
          await wait(80);
          break;
        }
        case 'bigslash': {
          SB.audio.sfx('wind');
          F.line(tx - 22, ty - 18, tx + 22, ty + 18, cols[0], 220); await wait(70); F.line(tx + 22, ty - 18, tx - 22, ty + 18, '#ffffff', 220);
          F.ring(tx, ty, cols[1] || '#fff', 4, 34, 360, 1); F.burst(tx, ty, cols, 12, 1.5, 360, 0, 2); SB.doFlash('#ffffff', 0.25);
          await wait(160);
          break;
        }
        case 'cyclone': {
          SB.audio.sfx('wind');
          await F.tornado(ux, tx, t.y, cols, 420, 40);
          F.slash(tx, ty, '#ffffff', 12, dir, 200);
          break;
        }
        case 'tempest': {
          SB.audio.sfx('wind');
          for (let k = 0; k < 2; k++) { const a = Math.random() * 3.14; F.line(tx - Math.cos(a) * 16, ty - Math.sin(a) * 16, tx + Math.cos(a) * 16, ty + Math.sin(a) * 16, k ? '#ffffff' : cols[0], 180); }
          F.burst(tx, ty, cols, 8, 1.4, 300, 0, 2); F.streaks(tx - 40, tx + 40, ty - 16, ty + 16, cols, 200);
          await wait(150);
          break;
        }
        case 'crescent': {
          SB.audio.sfx('wind'); SB.doFlash('#d8ffe8', 0.3);
          F.streaks(u.side === 'P' ? 200 : 290, u.side === 'P' ? 470 : 20, 110, 190, ELC.wind, 480);
          await F.crescent(u.side === 'P' ? 200 : 290, u.side === 'P' ? 470 : 20, 150, ELC.wind, 480);
          break;
        }
        case 'skyslash': {
          SB.audio.sfx('wind');
          await F.screenSlash(dir, 260);
          SB.doFlash('#ffffff', 0.4);
          for (const tt of all) { F.slash(tt.x, mid(tt), '#d8ffe8', 26, -dir, 300); F.explode(tt.x, mid(tt), ELC.wind, 14, { n: 12 }); }
          await wait(200);
          break;
        }
        case 'storm': {
          SB.audio.sfx('wind');
          for (const tt of all) F.tornado(tt.x, tt.x, tt.y, ELC.wind, 760, 70);
          F.streaks(0, 480, 60, 220, ELC.wind, 700);
          await wait(260);
          for (const tt of all) F.bolt(tt.x + SB.rand(-10, 10), 0, tt.x, tt.y - 10, '#ffe14d', 300, 2);
          SB.audio.sfx('lightning'); SB.doFlash('#d8ffe8', 0.3); SB.doShake(5, 420); await wait(320);
          break;
        }
        // ---- sweeping attacks ----
        case 'flamewave': {
          SB.audio.sfx(sfx);
          for (const tt of all) F.ribbon(ux, uy, tt.x, mid(tt), cols, 320, 20 + Math.random() * 30, 5);
          F.sweep(u.side === 'P' ? 220 : 260, u.side === 'P' ? 470 : 10, 110, 190, cols, 420);
          await wait(300);
          all.forEach(tt => F.explode(tt.x, mid(tt), cols, 12, { n: 12, smoke: el === 'fire' }));
          break;
        }
        case 'wave': {
          SB.audio.sfx('water');
          F.waveWall(u.side === 'P' ? 200 : 280, u.side === 'P' ? 500 : -20, 205, 80, ELC.water, 640);
          await wait(400);
          all.forEach(tt => F.splash(tt.x, mid(tt), ELC.water));
          break;
        }
        case 'rockslide': {
          SB.audio.sfx('earth');
          all.forEach((tt, i) => SB.wait(T(i * 70)).then(() => F.orb(tt.x + 30, -10, tt.x, mid(tt), { cols: ELC.earth, size: 10, ms: 300, accel: true })));
          await wait(300 + all.length * 70);
          all.forEach(tt => F.explode(tt.x, mid(tt), ELC.earth, 12, { debris: ELC.earth, n: 10 })); SB.doShake(3, 220);
          break;
        }
        case 'static': {
          SB.audio.sfx('lightning');
          const pts = [[ux, uy], ...all.map(tt => [tt.x, mid(tt)])];
          for (let i = 0; i < pts.length - 1; i++) F.bolt(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], cols[0], 300, 1);
          all.forEach(tt => F.sparkle(tt.x, mid(tt), cols, 320));
          await wait(240);
          break;
        }
        case 'screech': {
          SB.audio.sfx('wind');
          F.arcwave(ux, uy, dir, cols, 460, 4);
          await wait(300);
          all.forEach(tt => F.ring(tt.x, mid(tt), cols[0], 4, 22, 300, 1));
          break;
        }
        case 'ashcloud': {
          SB.audio.sfx('fire');
          F.arcwave(ux, uy, dir, ['#6a6270', '#ff6a2a'], 360, 2);
          await wait(200);
          for (const tt of all) F.smog(tt.x, mid(tt), 34, 26, ['#3a3440', '#4a4450', '#5a5260', '#6a6270'], 950);
          await wait(420);
          break;
        }
        // ---- big elemental strikes ----
        case 'firepillar': {
          SB.audio.sfx('fire');
          for (const tt of all) F.ring(tt.x, tt.y, '#ff6a2a', 4, 22, 300, 0.35);
          await wait(160);
          for (const tt of all) { const m2 = metrics(tt.img); F.pillar(tt.x, tt.y + 2, ELC.fire, 22, (m2.bot - m2.top) * tt.scale + 70, 620); F.explode(tt.x, tt.y - 4, ELC.fire, 14, { smoke: true }); F.rise(tt.x, tt.y, ELC.fire, 18, 24); }
          SB.doShake(3, 260); await wait(280);
          break;
        }
        case 'bind': {
          SB.audio.sfx('water');
          for (const tt of all) { const m2 = metrics(tt.img), r = Math.max(14, (m2.bot - m2.top) * tt.scale * 0.6); F.bubble(tt.x, mid(tt), r, ELC.water, 700); F.swirl(tt.x, mid(tt), ELC.water, r, 600); }
          await wait(420);
          break;
        }
        case 'sunfall': {
          SB.audio.sfx('boom');
          const per = all.length > 1 ? 2 : 3;
          for (const tt of all) for (let k = 0; k < per; k++) {
            const hx = tt.x + (k - 1) * 8;
            SB.wait(T(k * 110 + Math.random() * 60)).then(() => F.orb(hx - 50, -10, hx, tt.y - 14, { cols: ELC.fire, size: 9, ms: 360, accel: true, smoke: true })).then(() => F.explode(hx, tt.y - 14, ELC.fire, 16, { smoke: true, n: 14 }));
          }
          await wait(560); SB.doShake(5, 380);
          break;
        }
        case 'thunder': {
          SB.audio.sfx('lightning'); SB.doFlash('#ffffff', 0.45);
          for (const tt of all) { F.bolt(tt.x + SB.rand(-12, 12), 0, tt.x, tt.y - 10, '#ffe14d', 320, 3); SB.wait(T(90)).then(() => F.bolt(tt.x + SB.rand(-12, 12), 0, tt.x, tt.y - 10, '#ffffff', 220, 2)); F.ring(tt.x, tt.y, '#ffe14d', 4, 40, 420, 0.3); }
          SB.doShake(5, 360); await wait(300);
          all.forEach(tt => F.explode(tt.x, mid(tt), ELC.lightning, 14, { n: 14 }));
          break;
        }
        case 'quake': {
          SB.audio.sfx('earth');
          for (const tt of all) F.cracks(tt.x, tt.y, '#2a1e12', 600, 44);
          SB.doShake(6, 520); await wait(220);
          for (const tt of all) { F.spikes(tt.x, tt.y + 2, ELC.earth, 520, 36, 4); F.explode(tt.x, tt.y - 6, ELC.earth, 14, { debris: ELC.earth, n: 12 }); }
          await wait(260);
          break;
        }
        // ---- ultimates ----
        case 'firedragon': {
          SB.audio.sfx('boom');
          const x0 = u.side === 'P' ? 120 : 360, x1 = u.side === 'P' ? 560 : -80;
          F.dragon(x0, x1, 150, ELC.fire, 900);
          for (const tt of all) SB.wait(T(900 * SB.clamp((tt.x - x0) / (x1 - x0), 0, 1))).then(() => { F.explode(tt.x, mid(tt), ELC.fire, 22, { smoke: true, n: 20 }); SB.doShake(4, 200); SB.audio.sfx('fire'); });
          await wait(820);
          break;
        }
        case 'maelstrom': {
          SB.audio.sfx('water');
          for (const tt of all) F.whirl(tt.x, tt.y, ELC.water, 30, 760);
          await wait(420);
          all.forEach(tt => F.splash(tt.x, mid(tt), ELC.water)); SB.doShake(4, 300);
          break;
        }
        case 'pillar': {
          SB.audio.sfx('earth');
          for (const tt of all) F.cracks(tt.x, tt.y, '#3a2a1a', 700, 46);
          await wait(200);
          for (const tt of all) { F.spikes(tt.x, tt.y + 2, ELC.earth, 700, 70, 5); F.explode(tt.x, tt.y - 10, ELC.earth, 18, { debris: ELC.earth, n: 16 }); }
          for (const f of this.friends(u)) F.ring(f.x, mid(f), '#e8c890', 6, 28, 600, 1.1);
          SB.doShake(6, 420); await wait(320);
          break;
        }
        case 'judgment': {
          SB.audio.sfx('lightning');
          for (const tt of all) F.ring(tt.x, tt.y, '#ffe14d', 30, 4, 360, 0.35);
          await wait(300);
          for (const tt of all) { F.pillar(tt.x, tt.y + 2, ['#ffe14d', '#ffffff'], 30, 280, 640); F.bolt(tt.x - 20, 0, tt.x, tt.y - 10, '#ffffff', 300, 2); F.bolt(tt.x + 18, 0, tt.x, tt.y - 10, '#ffe14d', 300, 2); F.ring(tt.x, tt.y, '#fff6a0', 4, 70, 520, 0.3); F.explode(tt.x, mid(tt), ELC.lightning, 22, { n: 26 }); }
          SB.doFlash('#fff6a0', 0.75); SB.doShake(7, 450); await wait(300);
          break;
        }
        // ---- support ----
        case 'heal_rain': {
          SB.audio.sfx('water');
          const xs = all.map(f => f.x), cx = (Math.min(...xs) + Math.max(...xs)) / 2, w = Math.max(60, Math.max(...xs) - Math.min(...xs) + 50);
          F.cloud(cx, 70, w, 900); await wait(200);
          F.rain(cx, 78, w, ELC.water, 600);
          for (const tt of all) { F.rise(tt.x, tt.y, ELC.heal, 10); F.glow(tt.x, mid(tt), '#5bd16b', 14, 500); }
          await wait(380);
          break;
        }
        case 'heal_one': {
          SB.audio.sfx('water');
          await F.orb(ux, uy - 10, tx, ty, { cols: ELC.water, size: 6, ms: 300, arc: 30 });
          F.splash(tx, ty, ELC.water); F.rise(tx, t.y, ELC.heal, 14); F.glow(tx, ty, '#5bd16b', 16, 500);
          await wait(200);
          break;
        }
        case 'mist': {
          SB.audio.sfx('wind');
          for (const tt of all) for (let i = 0; i < 14; i++) F.p(tt.x + SB.rand(-26, 26), tt.y - SB.rand(0, 46), SB.rand(-0.35, 0.35), -0.08, 1100, i % 3 ? '#e8f4ff' : '#c8dcf0', 4, 0);
          await wait(360);
          break;
        }
        case 'shield': case 'ironshield': {
          const c = fx === 'ironshield' ? ELC.iron : ['#e8c890', '#c99a5b', '#ffffff'];
          for (const tt of all) F.converge(tt.x, mid(tt), c, 440);
          await wait(260);
          for (const tt of all) { F.ring(tt.x, mid(tt), c[0], 6, 28, 500, 1.1); F.glow(tt.x, mid(tt), c[0], 16, 360); }
          SB.audio.sfx(fx === 'ironshield' ? 'iron' : 'shield'); await wait(200);
          break;
        }
        case 'bubble': {
          SB.audio.sfx('water');
          for (const tt of all) { const m2 = metrics(tt.img); F.bubble(tt.x, mid(tt), Math.max(14, (m2.bot - m2.top) * tt.scale * 0.6), ELC.water, 700); }
          SB.audio.sfx('shield'); await wait(380);
          break;
        }
        case 'wall': {
          SB.audio.sfx('earth');
          F.wallRise(u.side === 'P' ? 238 : 262, 210, 100, ['#8a6438', '#a87a48', '#e8c890'], 900);
          SB.doShake(3, 260); await wait(260);
          for (const tt of all) F.ring(tt.x, mid(tt), '#e8c890', 6, 26, 500, 1.1);
          SB.audio.sfx('shield'); await wait(220);
          break;
        }
        case 'taunt': {
          SB.audio.sfx('shield');
          F.bang(u.x + u.ox, head(u) - 6, 800, 2); F.aura(u, ['#ff5a5a', '#ff9a7a', '#ffffff'], 650); F.ring(u.x, mid(u), '#ff5a5a', 6, 40, 460, 1); F.ring(u.x, u.y, '#ff5a5a', 4, 34, 520, 0.35); SB.doShake(2, 160);
          await wait(380);
          break;
        }
        case 'breeze': {
          SB.audio.sfx('wind');
          F.streaks(u.side === 'P' ? 0 : 480, u.side === 'P' ? 260 : 220, 100, 210, ELC.wind, 520);
          for (const tt of all) F.rise(tt.x, tt.y, s.buff && s.buff[0][0] === 'regen' ? ELC.heal : ELC.wind, 12);
          await wait(420);
          break;
        }
        case 'charge': {
          SB.audio.sfx('charge');
          for (const tt of all) { F.sparkle(tt.x, mid(tt), ELC.lightning, 480); F.glow(tt.x, mid(tt), '#ffe14d', 16, 420); }
          await wait(400);
          break;
        }
        case 'aura_fire': case 'ironaura': {
          const c = fx === 'aura_fire' ? ELC.fire : ELC.iron;
          SB.audio.sfx(fx === 'aura_fire' ? 'fire' : 'iron');
          for (const tt of all) { F.aura(tt, c, 700); F.ring(tt.x, tt.y, c[0], 4, 30, 500, 0.35); F.rise(tt.x, tt.y, fx === 'ironaura' ? ELC.heal : c, 14); }
          await wait(440);
          break;
        }
        case 'howl': {
          SB.audio.sfx('buff');
          F.arcwave(u.x, uy, dir, ['#ff6a3d', '#ffb03a', '#ffffff'], 420, 3); F.arcwave(u.x, uy, -dir, ['#ff6a3d', '#ffb03a', '#ffffff'], 420, 3);
          for (const tt of all) F.rise(tt.x, tt.y, ['#ff6a3d', '#ffb03a', '#ffffff'], 12);
          await wait(400);
          break;
        }
        case 'clone': {
          SB.audio.sfx('shadow');
          F.ghost(u, u.x, u.y, 500, -18 * dir); F.ghost(u, u.x, u.y, 500, 18 * dir); F.burst(u.x, mid(u), ELC.shadow, 14, 1, 400, 0, 2);
          await wait(420);
          break;
        }
        case 'shadowmulti': {
          SB.audio.sfx('shadow');
          F.ghost(u, tx - 16 * dir, t.y, 260);
          F.line(tx - 14, ty + 10, tx + 14, ty - 12, '#b07cff', 200); F.burst(tx, ty, ELC.shadow, 10, 1.2, 300, 0, 2);
          await wait(160);
          break;
        }
        case 'whip': {
          SB.audio.sfx('water');
          F.ribbon(ux, uy, tx, ty, ELC.water, 300, 36, 4); await wait(190);
          F.splash(tx, ty, ELC.water);
          break;
        }
        default: { SB.audio.sfx(sfx); F.explode(tx, ty, cols, 14); await wait(200); }
      }
    }

    // ---------- results ----------
    async finish() {
      this.cancelInput(); this.keyOff && this.keyOff();
      const st = SB.state;
      const res = { result: this.result, tamed: this.tamed, xp: 0, gold: 0, drops: [], levels: [], jutsu: [], carry: {} };
      this.party().forEach(u => res.carry[u.id] = { hp: u.dead ? 0.15 : u.hp / u.maxHP, cp: u.cp / u.maxCP });
      if (this.cfg.coop) { this.untap && this.untap(); this.untap = null; SB.coop.battle = null; this.stopTimer(); }
      if (this.result === 'flee') { if (this.cfg.coop) SB.coop.sendResult('flee'); SB.audio.play('village'); return res; }
      if (this.result === 'lose') {
        if (this.cfg.coop) SB.coop.sendResult('lose');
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
      if (!this.cfg.noRewards) { Object.assign(res, this.rollRewards(st, true)); SB.applyRewards(res); }
      for (const t of this.tamed) if ((t.owner || 'host') === 'host') { const pet = SB.addPet(t.id, t.level); res.newPets = (res.newPets || []).concat(pet); }
      if (this.cfg.coop) { // your friend gets their own full rewards, rolled separately
        const gr = this.cfg.noRewards ? { xp: 0, gold: 0, drops: [] } : this.rollRewards(SB.coop.guestState, false);
        gr.tamed = this.tamed.filter(t => t.owner === 'guest').map(t => ({ id: t.id, level: t.level }));
        SB.coop.sendResult('win', gr);
      }
      SB.save();
      await SB.wait(900);
      if (!this.cfg.noResults) await this.showResults(res);
      return res;
    }
    // XP, gold and loot for one player. Each player in co-op gets their own rolls.
    rollRewards(pst, isHost) {
      const r = { xp: 0, gold: 0, drops: [] };
      const pet = pst.pets.find(p => p.uid === pst.petActive), petBonus = pet && D.PETS[pet.id].gold ? D.PETS[pet.id].gold : 0;
      const counted = this.yielded ? [this.yielded] : this.defeated;
      for (const e of counted) {
        let xp = (10 + e.level * 5) * (e.edef.xp || 1), gold = (6 + e.level * 2.2) * (e.edef.gold || 1);
        if (e.level < pst.level - 5) xp *= 0.5;
        r.xp += xp; r.gold += gold;
        if (!e.boss) { if (Math.random() < 0.07) r.drops.push({ type: 'item', id: 'pill', n: 1 }); if (Math.random() < 0.045) r.drops.push({ type: 'item', id: 'charm', n: 1 }); if (Math.random() < 0.035) r.drops.push({ type: 'item', id: 'cpill', n: 1 }); }
      }
      const co = this.cfg.coop ? 1.1 : 1; // +10% co-op bonus
      r.xp = Math.round((r.xp * (this.cfg.xpMul || 1) + (this.cfg.bonusXp || 0)) * co);
      r.gold = Math.round((r.gold * (this.cfg.goldMul || 1) * (1 + petBonus) + (this.cfg.bonusGold || 0)) * co);
      for (const d of (this.cfg.drops || [])) {
        if (!isHost && d.type === 'item' && D.ITEMS[d.id] && D.ITEMS[d.id].key) continue; // quest items belong to the host's story
        if (Math.random() < (d.chance == null ? 1 : d.chance)) r.drops.push({ type: d.type, id: d.id, n: d.n || 1 });
      }
      return r;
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

  // add a battle's rewards to your own save (used by the host and by a co-op friend)
  SB.applyRewards = res => {
    const st = SB.state;
    st.gold += res.gold;
    const g = SB.gainXP(res.xp); res.levels = g.levels; res.jutsu = g.jutsu;
    res.petUp = SB.gainPetXP(Math.round(res.xp * 0.9));
    for (const d of res.drops) {
      if (d.type === 'item') SB.addItem(d.id, d.n || 1);
      else if (d.type === 'weapon') { d.dupe = st.weapons.includes(d.id); if (d.dupe) st.gold += 200; else SB.giveWeapon(d.id); }
      else if (d.type === 'cos') { d.dupe = st.owned.includes(d.id); if (!d.dupe) SB.giveCos(d.id); }
    }
    return res;
  };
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
  SB.battleKit = { metrics, has, unitSkills, strikeSkill, usable, speedOf, ELC, CSLOT, TURN_MS };
})();
