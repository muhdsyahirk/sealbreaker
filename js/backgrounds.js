'use strict';
// ============================================================
// Procedural pixel backgrounds (480x270) + ambient particles
// ============================================================
SB.bg = (() => {
  const W = 480, H = 270;
  const cache = new Map();
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mk() { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  const R = (x, c, X, Y, w, h) => { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), Math.round(w), Math.round(h)); };

  function sky(x, stops) { // stops: [[y, color], ...] stepped with dithered seams
    for (let i = 0; i < stops.length; i++) {
      const [y0, c] = stops[i], y1 = i + 1 < stops.length ? stops[i + 1][0] : H;
      R(x, c, 0, y0, W, y1 - y0);
      if (i + 1 < stops.length) { x.fillStyle = stops[i + 1][1]; for (let px = 0; px < W; px += 2) { x.fillRect(px, y1 - 2, 1, 1); x.fillRect(px + 1, y1 - 1, 1, 1); } }
    }
  }
  function heights(seed, n, rough) { const r = rng(seed); const pts = []; let v = r(); for (let i = 0; i < n; i++) { v += (r() - 0.5) * rough; v = Math.max(0, Math.min(1, v)); pts.push(v); } return pts; }
  function ridge(x, seed, baseY, amp, color, step = 8, rough = 0.5, rim) {
    const n = Math.ceil(W / step) + 2, hs = heights(seed, n, rough);
    for (let px = 0; px < W; px++) {
      const i = px / step, i0 = Math.floor(i), t = i - i0, hgt = (hs[i0] * (1 - t) + hs[i0 + 1] * t);
      const top = Math.round(baseY - hgt * amp);
      R(x, color, px, top, 1, H - top);
      if (rim) R(x, rim, px, top, 1, 1);
    }
  }
  function peaks(x, seed, baseY, color, snow, count = 5, hmin = 50, hmax = 110) {
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      const cx = r() * W, h = hmin + r() * (hmax - hmin), w = h * (1.2 + r() * 0.8);
      for (let dy = 0; dy < h; dy++) {
        const half = (dy / h) * w / 2; const y = baseY - h + dy;
        R(x, color, cx - half, y, half * 2, 1);
        if (snow && dy < h * 0.22) { R(x, snow, cx - half, y, half * 2 * (0.6 + 0.4 * Math.sin(dy)), 1); }
      }
    }
  }
  function stars(x, seed, n, maxY, cols = ['#ffffff', '#c8d0ff', '#8890c0']) { const r = rng(seed); for (let i = 0; i < n; i++) { R(x, cols[Math.floor(r() * cols.length)], r() * W, r() * maxY, 1, 1); } }
  function moon(x, cx, cy, rad, col, glow) {
    if (glow) for (let k = 3; k >= 1; k--) { x.globalAlpha = 0.08 * k; circle(x, cx, cy, rad + k * 6, glow); } x.globalAlpha = 1;
    circle(x, cx, cy, rad, col);
    x.globalAlpha = 0.18; circle(x, cx - rad * 0.3, cy - rad * 0.2, rad * 0.25, '#9aa0c8'); circle(x, cx + rad * 0.35, cy + rad * 0.3, rad * 0.18, '#9aa0c8'); x.globalAlpha = 1;
  }
  function circle(x, cx, cy, rad, col) { x.fillStyle = col; for (let dy = -rad; dy <= rad; dy++) { const w = Math.round(Math.sqrt(rad * rad - dy * dy)); x.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2, 1); } }
  function ellipse(x, cx, cy, rx, ry, col) { x.fillStyle = col; for (let dy = -ry; dy <= ry; dy++) { const w = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry))); x.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2, 1); } }
  function cloud(x, cx, cy, w, col, shade) {
    const r = rng(Math.round(cx * 7 + cy)); for (let i = 0; i < 6; i++) { const ox = (r() - 0.5) * w, rr = 5 + r() * (w / 5); ellipse(x, cx + ox, cy + (r() - 0.5) * 4, rr * 1.6, rr * 0.7, col); }
    if (shade) R(x, shade, cx - w / 2, cy + 3, w, 2);
  }
  function pine(x, cx, by, h, c1, c2, trunk = '#3a2418') {
    R(x, trunk, cx - 1, by - h * 0.25, 3, h * 0.25);
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const ty = by - h * 0.2 - t * (h * 0.2), tw = (tiers - t) * h * 0.13 + 4, th = h * 0.32;
      for (let dy = 0; dy < th; dy++) { const half = (dy / th) * tw; R(x, dy < th * 0.4 ? c2 : c1, cx - half, ty - th + dy, half * 2 + 1, 1); }
    }
  }
  function blob(x, cx, cy, rad, cols, seed) {
    const r = rng(seed); for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = r() * rad * 0.6; circle(x, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, rad * (0.45 + r() * 0.3), cols[i % cols.length]); }
  }
  function sakura(x, cx, by, s, seed) {
    R(x, '#4a2a22', cx - 2, by - s * 1.1, 4, s * 1.1); R(x, '#4a2a22', cx - 6, by - s * 1.0, 6, 2); R(x, '#4a2a22', cx + 2, by - s * 0.9, 7, 2);
    blob(x, cx, by - s * 1.3, s * 0.9, ['#f6a8c8', '#e888b0', '#ffd0e4', '#f6a8c8'], seed);
  }
  function bamboo(x, cx, by, h, w, col, dark, light) {
    R(x, col, cx, by - h, w, h);
    if (light) R(x, light, cx + 1, by - h, 1, h);
    for (let y = by - h + 6; y < by; y += 14 + (cx % 5)) { R(x, dark, cx - 1, y, w + 2, 2); }
    // leaves
    for (let y = by - h + 10; y < by - 20; y += 26 + (cx % 7)) { R(x, dark, cx + w, y, 6, 1); R(x, dark, cx + w + 4, y + 1, 4, 1); R(x, dark, cx - 6, y + 7, 6, 1); }
  }
  function roof(x, X, Y, w, h, col, dark, eave = 8) { // pagoda style roof with upturned eaves
    for (let dy = 0; dy < h; dy++) { const inset = Math.round((h - dy) * (w * 0.32 / h)); R(x, col, X - eave + inset, Y + dy, w + eave * 2 - inset * 2, 1); }
    for (let tx = X - eave + 4; tx < X + w + eave - 4; tx += 4) R(x, dark, tx, Y + Math.round(h * 0.35), 1, Math.round(h * 0.65));
    R(x, dark, X - eave, Y + h - 1, w + eave * 2, 2);
    R(x, col, X - eave - 3, Y + h - 4, 4, 2); R(x, col, X + w + eave - 1, Y + h - 4, 4, 2);
  }
  function building(x, o) {
    const { X, base, w, h, wall = '#e8dcc0', wallShade = '#c8b898', roofC = '#3a4a7a', roofD = '#24305a', wood = '#6a3e24', lit = false, tiers = 1 } = o;
    const top = base - h;
    R(x, wall, X, top, w, h); R(x, wallShade, X, top, 3, h);
    R(x, wood, X, top, w, 3); R(x, wood, X, base - 3, w, 3);
    for (let px = X + Math.floor(w / 4); px < X + w - 2; px += Math.floor(w / 4)) R(x, wood, px, top, 2, h);
    // windows
    const win = lit ? '#ffd27a' : '#3a2e2a';
    for (let i = 0; i < Math.floor(w / 24); i++) { const wx = X + 8 + i * 24; R(x, win, wx, top + 8, 10, 8); R(x, wood, wx + 4, top + 8, 2, 8); }
    // door
    if (o.door !== false) { R(x, '#2a1a14', X + w / 2 - 7, base - 18, 14, 15); R(x, lit ? '#e8a84a' : '#4a2e22', X + w / 2 - 5, base - 16, 10, 13); }
    roof(x, X, top - 14, w, 14, roofC, roofD, 9);
    if (tiers > 1) { const tw = w * 0.6, tx = X + (w - tw) / 2; R(x, wall, tx, top - 30, tw, 16); R(x, wood, tx, top - 30, tw, 2); R(x, win, tx + tw / 2 - 6, top - 26, 12, 7); roof(x, tx, top - 44, tw, 14, roofC, roofD, 8); }
    if (o.banner) { R(x, o.banner, X + w - 14, top + 4, 8, 18); R(x, '#fff3', X + w - 12, top + 8, 4, 2); }
  }
  function torii(x, cx, by, w, h, col = '#d0342c', dark = '#8a1e1a') {
    R(x, col, cx - w / 2 + 6, by - h, 5, h); R(x, col, cx + w / 2 - 11, by - h, 5, h);
    R(x, dark, cx - w / 2 + 6, by - 4, 5, 4); R(x, dark, cx + w / 2 - 11, by - 4, 5, 4);
    R(x, col, cx - w / 2, by - h - 6, w, 5); R(x, '#1b1426', cx - w / 2 - 3, by - h - 9, w + 6, 4);
    R(x, col, cx - w / 2 + 3, by - h + 6, w - 6, 3);
  }
  function stoneLantern(x, cx, by, lit) {
    R(x, '#8a8a92', cx - 2, by - 16, 4, 16); R(x, '#a0a0a8', cx - 6, by - 4, 12, 4);
    R(x, '#a0a0a8', cx - 6, by - 24, 12, 8); R(x, lit ? '#ffcf6a' : '#3a3a44', cx - 3, by - 22, 6, 4);
    R(x, '#70707a', cx - 8, by - 28, 16, 4); R(x, '#70707a', cx - 2, by - 31, 4, 3);
  }
  function grassTufts(x, seed, y0, y1, cols, n = 120) { const r = rng(seed); for (let i = 0; i < n; i++) { const gx = r() * W, gy = y0 + r() * (y1 - y0), c = cols[Math.floor(r() * cols.length)]; R(x, c, gx, gy, 1, 2); R(x, c, gx + 2, gy - 1, 1, 3); R(x, c, gx + 4, gy, 1, 2); } }
  function speckle(x, seed, y0, y1, cols, n = 300) { const r = rng(seed); for (let i = 0; i < n; i++) R(x, cols[Math.floor(r() * cols.length)], r() * W, y0 + r() * (y1 - y0), 1 + Math.floor(r() * 2), 1); }
  function ground(x, y, col, seed, specks, tufts) { R(x, col, 0, y, W, H - y); if (specks) speckle(x, seed, y + 2, H, specks); if (tufts) grassTufts(x, seed + 1, y, H, tufts); }

  // ---------------- painters ----------------
  const P = {};
  P.title = x => {
    sky(x, [[0, '#0b0d2a'], [40, '#141844'], [80, '#22205a'], [120, '#3a2a6a'], [150, '#5a3470'], [175, '#7a3e6a']]);
    stars(x, 3, 160, 140);
    moon(x, 360, 70, 34, '#fff4d8', '#ffe8a8');
    peaks(x, 11, 200, '#2a2350', '#4a4480', 6, 60, 120);
    ridge(x, 12, 210, 40, '#1d1a3c', 6, 0.6);
    // shrine hill & torii silhouette
    ellipse(x, 110, 236, 120, 60, '#141230');
    torii(x, 104, 182, 54, 34, '#3a1e3a', '#1b1426');
    R(x, '#141230', 60, 182, 90, 4);
    ridge(x, 13, 250, 18, '#0e0c22', 5, 0.7);
    for (let i = 0; i < 6; i++) pine(x, 300 + i * 34 + (i % 2) * 9, 262, 54 + (i % 3) * 12, '#0b0a1e', '#121030');
  };
  function villageBase(x, mode) {
    const night = mode === 'night', dusk = mode === 'dusk';
    if (night) sky(x, [[0, '#0b0d2a'], [40, '#151a46'], [80, '#232a62'], [110, '#2e3672']]);
    else if (dusk) sky(x, [[0, '#2a2a6a'], [30, '#5a3a7a'], [60, '#b0507a'], [85, '#f07a5a'], [105, '#ffb06a']]);
    else sky(x, [[0, '#4a8ad8'], [35, '#64a2e4'], [65, '#86bcee'], [95, '#b0d6f4']]);
    if (night) { stars(x, 5, 120, 100); moon(x, 400, 40, 14, '#fff4d8', '#ffe8a8'); }
    else { cloud(x, 90, 30, 60, dusk ? '#ffc0a0' : '#ffffff', dusk ? '#e08a7a' : '#d8e8f8'); cloud(x, 300, 20, 80, dusk ? '#ffc0a0' : '#ffffff', dusk ? '#e08a7a' : '#d8e8f8'); cloud(x, 430, 44, 50, dusk ? '#ffb090' : '#f4faff'); }
    if (dusk) circle(x, 250, 100, 18, '#ffe0a0');
    peaks(x, 21, 128, night ? '#2a3060' : dusk ? '#7a4a7a' : '#7a96c8', night ? '#4a5490' : '#e8f0ff', 7, 40, 80);
    ridge(x, 22, 140, 30, night ? '#1c2a44' : dusk ? '#4a3a5a' : '#4e7a6a', 7, 0.6);
    // tree line
    for (let i = 0; i < 26; i++) pine(x, i * 19 + (i % 3) * 5, 158, 34 + (i % 4) * 7, night ? '#14261e' : dusk ? '#2a3a3a' : '#2e5a3a', night ? '#1c3428' : dusk ? '#3a4a44' : '#3e7448');
    // shrine hill
    ellipse(x, 60, 150, 100, 66, night ? '#1a3024' : dusk ? '#3a4a3a' : '#4a8a4a');
    ellipse(x, 60, 152, 92, 58, night ? '#203a2a' : dusk ? '#445844' : '#5a9a50');
    for (let s = 0; s < 9; s++) R(x, night ? '#5a5a66' : '#b8b0a0', 108 + s * 5, 96 + s * 6, 8, 2); // stairs
    building(x, { X: 32, base: 86, w: 54, h: 22, wall: night ? '#5a5048' : '#e8dcc0', roofC: '#8a2a2a', roofD: '#5a1a1a', lit: night, door: true });
    torii(x, 108, 96, 30, 18);
    // ground
    ground(x, 150, night ? '#3a3448' : dusk ? '#8a6a5a' : '#c8a878', 31, night ? ['#2e2a3a', '#46405a'] : ['#b89868', '#d8b888', '#a88858']);
    // stone road
    for (let ry = 160; ry < H; ry += 8) for (let rx = 210 + ((ry / 8) % 2) * 6; rx < 290; rx += 12) R(x, night ? '#4a4458' : dusk ? '#9a7a6a' : '#d8c8a8', rx + (ry - 160) * 0.0, ry, 10, 6);
    grassTufts(x, 33, 152, 168, night ? ['#2a4a3a'] : ['#6aa050', '#5a9040'], 60);
    // buildings
    const lit = night || dusk;
    building(x, { X: 168, base: 150, w: 144, h: 58, roofC: night ? '#2a3a6a' : '#3a5aa0', roofD: '#1e2a56', lit, tiers: 2, banner: '#c83a32' }); // academy
    building(x, { X: 330, base: 152, w: 90, h: 40, roofC: '#5a3a2a', roofD: '#3a2418', lit, banner: '#e0a020' }); // mission hall
    building(x, { X: 14, base: 206, w: 90, h: 40, roofC: '#4a5a3a', roofD: '#2e3a24', lit, wall: night ? '#6a6058' : '#ecdcc0' }); // shop
    building(x, { X: 372, base: 222, w: 90, h: 38, roofC: '#8a3a6a', roofD: '#5a2448', lit, wall: night ? '#6a6058' : '#f0e0d0' }); // tailor
    building(x, { X: 118, base: 238, w: 66, h: 30, roofC: '#7a5a2a', roofD: '#4a3418', lit, wall: night ? '#5a5048' : '#dcc8a0', door: true }); // pet den
    // fences, lanterns, sakura
    sakura(x, 146, 160, 18, 41); sakura(x, 450, 172, 16, 42); sakura(x, 330, 250, 14, 43);
    stoneLantern(x, 200, 176, lit); stoneLantern(x, 300, 176, lit);
    for (let fx = 0; fx < 10; fx++) { R(x, '#6a4428', 190 + fx * 10, 262, 3, 8); } R(x, '#6a4428', 190, 264, 100, 2);
    // gate posts at bottom
    R(x, '#8a2a24', 216, 244, 6, 26); R(x, '#8a2a24', 266, 244, 6, 26); R(x, '#5a1a14', 210, 242, 68, 4);
    if (night) { x.globalAlpha = 0.25; R(x, '#0a0a30', 0, 0, W, H); x.globalAlpha = 1; }
  }
  P.village_day = x => villageBase(x, 'day');
  P.village_dusk = x => villageBase(x, 'dusk');
  P.village_night = x => villageBase(x, 'night');

  P.map = x => {
    // sea
    R(x, '#2a5a8a', 0, 0, W, H);
    const r = rng(51); for (let i = 0; i < 160; i++) R(x, '#3a6a9a', r() * W, r() * H, 4 + r() * 6, 1);
    // land mass
    const land = '#7aa85a', land2 = '#6a9850', coast = '#e8d8a0';
    ellipse(x, 240, 140, 228, 118, coast); ellipse(x, 240, 140, 224, 114, land);
    ellipse(x, 120, 120, 90, 80, land2);
    // marsh
    ellipse(x, 258, 214, 70, 34, '#4a8a7a'); for (let i = 0; i < 30; i++) R(x, '#6ab0a0', 200 + r() * 120, 196 + r() * 36, 6, 1);
    // bamboo grove
    for (let i = 0; i < 26; i++) { const bx = 50 + r() * 90, by = 170 + r() * 50; bamboo(x, bx, by, 18 + r() * 10, 2, '#4a9a40', '#2e6a2a'); }
    // echo caverns mountains
    peaks(x, 61, 120, '#8a8a8a', '#e8e8f0', 4, 40, 70); x.globalAlpha = 1;
    ellipse(x, 340, 104, 12, 8, '#1b1426');
    // ashen ridge volcano
    for (let dy = 0; dy < 70; dy++) { const half = 8 + dy * 0.9; R(x, dy < 6 ? '#ff6a2a' : '#4a3a3a', 430 - half, 110 + dy, half * 2, 1); }
    for (let i = 0; i < 6; i++) R(x, '#ff7a2a', 422 + i * 3, 118 + i * 9, 2, 8);
    ellipse(x, 430, 104, 10, 4, '#ffb03a');
    // shrine hill
    ellipse(x, 140, 72, 30, 18, '#5a9a50'); torii(x, 140, 70, 22, 14);
    // village
    building(x, { X: 168, base: 158, w: 40, h: 16, roofC: '#3a5aa0', roofD: '#1e2a56', door: false });
    building(x, { X: 214, base: 162, w: 26, h: 12, roofC: '#8a2a2a', roofD: '#5a1a1a', door: false });
    // paths (dotted)
    const path = (a, b) => { for (let t = 0; t <= 1; t += 0.03) { R(x, '#e8d8a0', a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 2, 2); } };
    path([200, 160], [100, 196]); path([200, 160], [256, 210]); path([200, 160], [140, 80]); path([220, 150], [334, 108]); path([334, 108], [424, 150]);
    // compass
    R(x, '#e8d8a0', 450, 236, 2, 20); R(x, '#e8d8a0', 441, 245, 20, 2); R(x, '#c83a32', 450, 236, 2, 8);
    // frame
    R(x, '#3a2418', 0, 0, W, 4); R(x, '#3a2418', 0, H - 4, W, 4); R(x, '#3a2418', 0, 0, 4, H); R(x, '#3a2418', W - 4, 0, 4, H);
  };

  function battleFloor(x, y, col, col2, seed, specks) { R(x, col, 0, y, W, H - y); for (let i = 0; i < 6; i++) R(x, col2, 0, y + i * 14 + 6, W, 1); if (specks) speckle(x, seed, y, H, specks, 400); }
  P.bamboo = x => {
    sky(x, [[0, '#a8d878'], [40, '#c0e490'], [80, '#d8eeb0'], [110, '#e8f4c8']]);
    for (let i = 0; i < 40; i++) bamboo(x, (i * 13 + (i * 7) % 11) % W, 150, 150, 4, '#b8d890', '#a0c878');
    for (let i = 0; i < 28; i++) bamboo(x, (i * 19 + 5) % W, 160, 160, 5, '#7ab850', '#5a9a3a', '#9ad870');
    x.globalAlpha = 0.15; for (let i = 0; i < 5; i++) { x.fillStyle = '#ffffe0'; x.beginPath(); x.moveTo(60 + i * 90, 0); x.lineTo(90 + i * 90, 0); x.lineTo(150 + i * 90, 160); x.lineTo(110 + i * 90, 160); x.fill(); } x.globalAlpha = 1;
    battleFloor(x, 150, '#9a8a5a', '#8a7a4e', 71, ['#7a6a40', '#b0a070']);
    grassTufts(x, 72, 150, 200, ['#5a9a3a', '#7ab850'], 140);
    for (let i = 0; i < 8; i++) bamboo(x, i * 70 - 10 + (i % 2) * 20, 270, 270, 8, '#4a8a30', '#2e6a20', '#6aaa48');
  };
  P.marsh = x => {
    sky(x, [[0, '#6a8a8a'], [40, '#7a9a98'], [80, '#90aca8'], [120, '#a8c0b8']]);
    ridge(x, 81, 120, 30, '#5a7a74', 9, 0.5);
    const r = rng(82);
    for (let i = 0; i < 9; i++) { const tx = r() * W, th = 50 + r() * 40; R(x, '#3a4a44', tx, 140 - th, 4, th); R(x, '#3a4a44', tx - 10, 140 - th * 0.7, 12, 2); R(x, '#3a4a44', tx + 3, 140 - th * 0.5, 10, 2); }
    R(x, '#3e6a6a', 0, 140, W, 130);
    for (let i = 0; i < 80; i++) R(x, '#5a8a88', r() * W, 140 + r() * 130, 8 + r() * 14, 1);
    for (let i = 0; i < 14; i++) ellipse(x, r() * W, 160 + r() * 100, 9, 3, '#5a9a5a');
    // mud islands where fighters stand
    ellipse(x, 120, 178, 120, 30, '#6a6a4a'); ellipse(x, 360, 178, 120, 30, '#6a6a4a');
    ellipse(x, 120, 176, 116, 27, '#7a7a54'); ellipse(x, 360, 176, 116, 27, '#7a7a54');
    for (let i = 0; i < 30; i++) { const rx = r() * W; R(x, '#4a6a3a', rx, 136 - r() * 20, 1, 24); R(x, '#8a6a3a', rx - 1, 128 - r() * 16, 3, 5); }
  };
  P.caverns = x => {
    R(x, '#1a1828', 0, 0, W, H);
    sky(x, [[0, '#141224'], [60, '#1e1a32'], [120, '#26223c']]);
    const r = rng(91);
    for (let i = 0; i < 26; i++) { const sx = r() * W, sh = 20 + r() * 50, sw = 6 + r() * 10; for (let dy = 0; dy < sh; dy++) R(x, '#2e2a44', sx - sw * (1 - dy / sh) / 2, dy, sw * (1 - dy / sh), 1); }
    for (let i = 0; i < 7; i++) { const cx = r() * W, cy = 100 + r() * 50; for (let k = 0; k < 4; k++) { const h = 10 + r() * 18; R(x, '#4ac8ff', cx + k * 4, cy - h, 3, h); R(x, '#c8f4ff', cx + k * 4, cy - h, 1, h); } x.globalAlpha = 0.045; for (const rr of [26, 20, 14, 9]) circle(x, cx + 6, cy - 12, rr, '#4ac8ff'); x.globalAlpha = 1; }
    ridge(x, 92, 150, 20, '#3a3450', 6, 0.6, '#4e4868');
    battleFloor(x, 150, '#3a3450', '#34304a', 93, ['#2a263a', '#4a4462']);
    for (let i = 0; i < 12; i++) ellipse(x, r() * W, 230 + r() * 30, 10 + r() * 10, 5, '#2a263a');
  };
  P.ridge = x => {
    sky(x, [[0, '#2a1218'], [30, '#4a1a1e'], [60, '#7a2a20'], [90, '#b04a24'], [115, '#e07a30']]);
    const r = rng(101); for (let i = 0; i < 50; i++) R(x, '#ffb060', r() * W, r() * 110, 1, 1);
    peaks(x, 102, 140, '#2a1a1e', null, 5, 60, 110);
    for (let i = 0; i < 4; i++) { const lx = 60 + r() * 360; for (let dy = 0; dy < 50; dy++) R(x, dy % 7 < 4 ? '#ff6a2a' : '#ffb03a', lx + Math.sin(dy / 6) * 4, 90 + dy, 2, 1); }
    ridge(x, 103, 150, 24, '#3a2a2a', 6, 0.6, '#5a3a32');
    battleFloor(x, 150, '#4a3a38', '#3e302e', 104, ['#3a2c2a', '#5a4642']);
    for (let i = 0; i < 9; i++) { const cx = r() * W, cy = 160 + r() * 100; R(x, '#ff6a2a', cx, cy, 10 + r() * 20, 1); R(x, '#ffb03a', cx + 3, cy, 4, 1); }
  };
  P.training = x => {
    sky(x, [[0, '#4a8ad8'], [40, '#6aa6e6'], [80, '#9ac8f0']]);
    cloud(x, 100, 30, 70, '#ffffff', '#d8e8f8'); cloud(x, 380, 40, 60, '#ffffff');
    peaks(x, 111, 120, '#7a96c8', '#e8f0ff', 5, 40, 70);
    building(x, { X: 150, base: 130, w: 180, h: 50, roofC: '#3a5aa0', roofD: '#1e2a56', tiers: 2, banner: '#c83a32' });
    for (let i = 0; i < 48; i++) { R(x, '#7a4a2a', i * 10, 126, 3, 18); } R(x, '#7a4a2a', 0, 130, W, 2); R(x, '#7a4a2a', 0, 138, W, 2);
    battleFloor(x, 144, '#c8a878', '#b89868', 112, ['#b09060', '#d8b888']);
    ellipse(x, 240, 186, 210, 40, '#b8986a'); ellipse(x, 240, 186, 204, 36, '#c8a878');
    for (let i = 0; i < 5; i++) { R(x, '#6a4428', 20 + i * 100, 230, 5, 30); }
  };
  P.shrine = x => {
    sky(x, [[0, '#0a0a22'], [40, '#14143a'], [90, '#221c4e'], [130, '#2e2258']]);
    stars(x, 121, 140, 130);
    moon(x, 240, 50, 22, '#f0e8ff', '#c8b8ff');
    ridge(x, 122, 150, 30, '#16122e', 8, 0.5);
    for (let i = 0; i < 14; i++) pine(x, i * 36 + 6, 156, 50 + (i % 3) * 14, '#0e0c22', '#16142e');
    battleFloor(x, 150, '#3a3650', '#34304a', 123, ['#2e2a44', '#48446a']);
    // stone path & the Moonwell
    ellipse(x, 240, 160, 58, 14, '#5a566e'); ellipse(x, 240, 158, 52, 11, '#2a2050');
    ellipse(x, 240, 158, 40, 8, '#6a3ac0'); ellipse(x, 240, 158, 30, 5, '#9a6aff');
    R(x, '#e0d0ff', 226, 156, 4, 1); R(x, '#e0d0ff', 230, 157, 6, 1); R(x, '#e0d0ff', 236, 158, 5, 1); R(x, '#e0d0ff', 241, 157, 8, 1); // crack glow
    torii(x, 240, 140, 120, 66);
    stoneLantern(x, 120, 170, true); stoneLantern(x, 360, 170, true);
  };
  P.night_village = x => {
    sky(x, [[0, '#0b0d2a'], [50, '#161a44'], [100, '#222860']]);
    stars(x, 131, 90, 100); moon(x, 80, 40, 12, '#fff4d8', '#ffe8a8');
    building(x, { X: 10, base: 150, w: 130, h: 60, roofC: '#2a3a6a', roofD: '#1e2a56', lit: true, tiers: 2 });
    building(x, { X: 170, base: 150, w: 100, h: 46, roofC: '#5a2a2a', roofD: '#3a1a1a', lit: true });
    building(x, { X: 300, base: 150, w: 160, h: 54, roofC: '#3a4a3a', roofD: '#24302a', lit: true });
    battleFloor(x, 150, '#3a3448', '#342e42', 132, ['#2e2a3a', '#4a445e']);
    for (let i = 0; i < 6; i++) { const lx = 30 + i * 84; R(x, '#5a3a2a', lx, 100, 2, 50); ellipse(x, lx + 1, 104, 5, 6, '#ff8a4a'); R(x, '#ffd08a', lx - 1, 102, 4, 4); }
    // fire glow (village under attack)
    x.globalAlpha = 0.2; ellipse(x, 380, 110, 60, 30, '#ff6a2a'); x.globalAlpha = 1;
  };
  P.arena = x => {
    sky(x, [[0, '#5a90d8'], [40, '#78a8e4'], [80, '#a0c4ec']]);
    cloud(x, 140, 26, 70, '#ffffff', '#d8e8f8'); cloud(x, 360, 34, 60, '#ffffff');
    // stands
    R(x, '#6a5a4a', 0, 70, W, 60); for (let i = 0; i < 4; i++) R(x, '#5a4a3c', 0, 76 + i * 14, W, 3);
    const r = rng(141); for (let i = 0; i < 220; i++) R(x, ['#e8c8a0', '#c84a3a', '#3a5aa0', '#e0e0e0', '#4a8a4a'][Math.floor(r() * 5)], r() * W, 74 + r() * 52, 2, 3);
    for (let i = 0; i < 8; i++) { R(x, '#3a2a1e', 20 + i * 62, 44, 2, 30); R(x, i % 2 ? '#c83a32' : '#3a5aa0', 22 + i * 62, 46, 14, 20); }
    R(x, '#8a7a6a', 0, 128, W, 10);
    battleFloor(x, 138, '#b8ac98', '#a89c88', 142, ['#a09480', '#c8bca8']);
    ellipse(x, 240, 190, 200, 44, '#c8bca8'); ellipse(x, 240, 190, 140, 30, '#d0c4b0');
    R(x, '#a89c88', 238, 150, 4, 80);
  };
  P.dream = x => {
    sky(x, [[0, '#06040e'], [60, '#0e0820'], [120, '#160c30'], [180, '#0e0820']]);
    const r = rng(151); for (let i = 0; i < 90; i++) R(x, '#6a4ad0', r() * W, r() * H, 1, 1);
    // giant eye
    ellipse(x, 240, 110, 150, 46, '#1a0e30'); ellipse(x, 240, 110, 130, 38, '#3a1a5a');
    ellipse(x, 240, 110, 40, 36, '#c03a3a'); ellipse(x, 240, 110, 34, 30, '#ff6a3a');
    ellipse(x, 240, 110, 6, 28, '#0a0410');
    R(x, '#ffe0c0', 222, 92, 6, 4);
    battleFloor(x, 190, '#0e0820', '#160c30', 152);
  };
  P.forest = x => {
    sky(x, [[0, '#3a2a5a'], [30, '#6a3a6a'], [60, '#b05a5a'], [90, '#e08a5a']]);
    for (let i = 0; i < 24; i++) pine(x, i * 21, 150, 70 + (i % 3) * 20, '#2a2a3a', '#343448');
    for (let i = 0; i < 16; i++) pine(x, i * 32 + 10, 158, 90 + (i % 2) * 20, '#1e3a2a', '#2a4a34');
    battleFloor(x, 150, '#4a5a3a', '#425234', 161, ['#3a4a2e', '#5a6a46']);
    grassTufts(x, 162, 150, 210, ['#5a7a3a', '#6a8a48'], 120);
  };
  P.veilcamp = x => {
    P.ridge(x);
    const tent = (tx, ty) => { for (let dy = 0; dy < 30; dy++) R(x, '#d8d4cc', tx - dy, ty + dy, dy * 2 + 1, 1); R(x, '#2a2026', tx - 3, ty + 14, 7, 16); };
    tent(80, 104); tent(400, 100); tent(330, 112);
    R(x, '#8a8478', 240, 80, 2, 70); R(x, '#f0ece4', 242, 82, 22, 14); R(x, '#1b1426', 250, 86, 6, 6);
  };

  function get(name) {
    if (!P[name]) name = 'training';
    if (cache.has(name)) return cache.get(name);
    const [c, x] = mk(); P[name](x); cache.set(name, c); return c;
  }

  // ---------------- ambient particles ----------------
  const AMB = {
    title: { kind: 'petal', rate: 0.05, cols: ['#f6a8c8', '#ffd0e4'] },
    village_day: { kind: 'petal', rate: 0.03, cols: ['#f6a8c8', '#ffd0e4'] },
    village_dusk: { kind: 'petal', rate: 0.03, cols: ['#f6a8c8', '#ffc0a0'] },
    village_night: { kind: 'firefly', rate: 0.03, cols: ['#e8ff8a', '#ffe08a'] },
    bamboo: { kind: 'leaf', rate: 0.05, cols: ['#7ab850', '#a8d878', '#5a9a3a'] },
    marsh: { kind: 'fog', rate: 0.02, cols: ['#e0f0f0'] },
    caverns: { kind: 'mote', rate: 0.04, cols: ['#4ac8ff', '#c8f4ff'] },
    ridge: { kind: 'ember', rate: 0.08, cols: ['#ff6a2a', '#ffb03a', '#ffe06a'] },
    veilcamp: { kind: 'ember', rate: 0.06, cols: ['#ff6a2a', '#ffb03a'] },
    shrine: { kind: 'mote', rate: 0.04, cols: ['#9a6aff', '#e0d0ff'] },
    night_village: { kind: 'ember', rate: 0.05, cols: ['#ff6a2a', '#ffb03a'] },
    dream: { kind: 'mote', rate: 0.05, cols: ['#c03a3a', '#9a6aff'] },
    forest: { kind: 'leaf', rate: 0.03, cols: ['#c86a3a', '#e8a04a'] },
    arena: { kind: 'petal', rate: 0.015, cols: ['#ffffff', '#f6a8c8'] },
    training: { kind: 'petal', rate: 0.015, cols: ['#f6a8c8'] },
    map: null,
  };
  let parts = [], curName = null;
  function ambient(ctx, name, dt) {
    if (name !== curName) { parts = []; curName = name; }
    const a = AMB[name]; if (!a) return;
    if (Math.random() < a.rate * dt / 16 * 3) {
      const c = a.cols[Math.floor(Math.random() * a.cols.length)];
      if (a.kind === 'petal' || a.kind === 'leaf') parts.push({ x: Math.random() * W * 1.2, y: -4, vx: -0.25 - Math.random() * 0.3, vy: 0.25 + Math.random() * 0.3, c, life: 1e9, w: 2, h: a.kind === 'leaf' ? 1 : 2, sway: Math.random() * 6 });
      else if (a.kind === 'ember') parts.push({ x: Math.random() * W, y: H + 2, vx: (Math.random() - 0.5) * 0.2, vy: -0.3 - Math.random() * 0.4, c, life: 4000 + Math.random() * 3000, w: 1, h: 1, sway: Math.random() * 6 });
      else if (a.kind === 'firefly' || a.kind === 'mote') parts.push({ x: Math.random() * W, y: 60 + Math.random() * 180, vx: (Math.random() - 0.5) * 0.15, vy: (Math.random() - 0.5) * 0.15, c, life: 3000 + Math.random() * 3000, w: 1, h: 1, glow: true, sway: Math.random() * 6, t0: SB.time });
      else if (a.kind === 'fog') parts.push({ x: -120, y: 100 + Math.random() * 120, vx: 0.15 + Math.random() * 0.15, vy: 0, c, life: 1e9, w: 120 + Math.random() * 80, h: 6 + Math.random() * 8, fog: true });
    }
    const keep = [];
    for (const p of parts) {
      p.x += (p.vx + (p.sway ? Math.sin(SB.time / 600 + p.sway) * 0.15 : 0)) * dt / 16; p.y += p.vy * dt / 16; p.life -= dt;
      if (p.life <= 0 || p.y > H + 6 || p.y < -8 || p.x < -260 || p.x > W + 160) continue;
      keep.push(p);
      if (p.fog) { ctx.globalAlpha = 0.12; ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w, p.h); ctx.globalAlpha = 1; continue; }
      if (p.glow) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(SB.time / 300 + p.sway); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); ctx.globalAlpha *= 0.3; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3); ctx.globalAlpha = 1; continue; }
      ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w, p.h);
    }
    parts = keep.slice(-160);
  }
  function villageMode() { const h = new Date().getHours(); return h >= 19 || h < 6 ? 'night' : (h >= 17 ? 'dusk' : 'day'); }
  // village hotspots (canvas px)
  const SPOTS = {
    shrine: { x: 22, y: 40, w: 80, h: 48, label: 'Moonwell Shrine' },
    academy: { x: 168, y: 56, w: 144, h: 94, label: 'Academy' },
    hall: { x: 330, y: 96, w: 90, h: 56, label: 'Mission Hall' },
    shop: { x: 14, y: 152, w: 90, h: 54, label: 'Smithy & Goods' },
    tailor: { x: 372, y: 170, w: 90, h: 52, label: 'Tailor' },
    petden: { x: 118, y: 196, w: 66, h: 42, label: 'Pet Den' },
    gate: { x: 208, y: 238, w: 72, h: 32, label: 'Village Gate' },
  };
  return { get, ambient, villageMode, SPOTS, W, H };
})();
