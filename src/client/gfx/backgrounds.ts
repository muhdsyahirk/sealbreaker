// ============================================================
// Painted backgrounds (960 x 540): the village, the world map, the title screen and every
// battle stage. Painted once into a picture and reused. Same places as the original game,
// so the village buildings and map regions stay where players expect them.
// ============================================================
import { seeded } from '../../shared/rng';
import { canvas, mix, darker, lighter, rgba, OL } from './paint';

export const W = 960, H = 540;
type X = CanvasRenderingContext2D;
type Stops = [number, string][];

// ---------------------------------------------------------------- painting tools
function vgrad(x: X, y0: number, y1: number, stops: Stops, x0 = 0, w = W) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  x.fillStyle = g; x.fillRect(x0, y0, w, y1 - y0);
}
function glow(x: X, cx: number, cy: number, r: number, col: string, a = 0.6) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
}
function disc(x: X, cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0) {
  x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); x.fillStyle = fill; x.fill();
}
function moon(x: X, cx: number, cy: number, r: number) {
  glow(x, cx, cy, r * 5, '#fff2c8', 0.35);
  disc(x, cx, cy, r, r, '#fff6dc');
  x.globalAlpha = 0.12; disc(x, cx - r * 0.3, cy - r * 0.2, r * 0.25, r * 0.22, '#b8a878'); disc(x, cx + r * 0.35, cy + r * 0.3, r * 0.18, r * 0.16, '#b8a878'); disc(x, cx + r * 0.1, cy - r * 0.45, r * 0.12, r * 0.1, '#b8a878'); x.globalAlpha = 1;
}
function stars(x: X, seed: number, n: number, maxY: number) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const sx = r() * W, sy = r() * maxY, s = r();
    x.globalAlpha = 0.4 + s * 0.6; x.fillStyle = s > 0.9 ? '#ffe8c0' : '#ffffff';
    x.beginPath(); x.arc(sx, sy, 0.6 + s * 1.3, 0, Math.PI * 2); x.fill();
    if (s > 0.94) { x.globalAlpha = 0.5; x.fillRect(sx - 4, sy - 0.4, 8, 0.8); x.fillRect(sx - 0.4, sy - 4, 0.8, 8); }
  }
  x.globalAlpha = 1;
}
function cloud(x: X, cx: number, cy: number, w: number, top: string, bottom: string, a = 1) {
  x.globalAlpha = a;
  const g = x.createLinearGradient(0, cy - w * 0.35, 0, cy + w * 0.15); g.addColorStop(0, top); g.addColorStop(1, bottom);
  x.fillStyle = g; x.beginPath();
  const puffs = [[-0.42, 0.02, 0.2], [-0.2, -0.1, 0.27], [0.06, -0.16, 0.3], [0.3, -0.06, 0.24], [0.46, 0.04, 0.16]] as const;
  for (const [dx, dy, r] of puffs) { x.moveTo(cx + dx * w + r * w, cy + dy * w); x.arc(cx + dx * w, cy + dy * w, r * w, 0, Math.PI * 2); }
  x.rect(cx - w * 0.42, cy, w * 0.88, w * 0.1);
  x.fill(); x.globalAlpha = 1;
}
/** A smooth hill or mountain line, filled down to the bottom. */
function ridge(x: X, seed: number, baseY: number, amp: number, fill: string | CanvasGradient, step = 70, rough = 0.6) {
  const r = seeded(seed), pts: [number, number][] = [];
  let v = r();
  for (let px = -step; px <= W + step * 2; px += step) { v = v * (1 - rough) + r() * rough; pts.push([px, baseY - v * amp]); }
  x.beginPath(); x.moveTo(-step, H);
  x.lineTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length - 1; i++) { const [ax, ay] = pts[i]!, [bx, by] = pts[i + 1]!; x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); }
  x.lineTo(W + step * 2, H); x.closePath(); x.fillStyle = fill; x.fill();
}
/** Sharp mountain peaks with a lit side, a shadow side and snow. */
function peaks(x: X, seed: number, baseY: number, col: string, snow: string | null, count: number, hmin: number, hmax: number) {
  const r = seeded(seed);
  for (let i = 0; i < count; i++) {
    const cx = (i + 0.2 + r() * 0.6) * (W / count), h = hmin + r() * (hmax - hmin), w = h * (1.1 + r() * 0.5);
    x.beginPath(); x.moveTo(cx - w, baseY); x.lineTo(cx, baseY - h); x.lineTo(cx + w, baseY); x.closePath(); x.fillStyle = col; x.fill();
    x.beginPath(); x.moveTo(cx, baseY - h); x.lineTo(cx + w, baseY); x.lineTo(cx + w * 0.15, baseY); x.closePath(); x.fillStyle = darker(col, 0.18); x.fill();
    if (snow) {
      const s = 0.3;
      x.beginPath(); x.moveTo(cx - w * s, baseY - h * (1 - s)); x.lineTo(cx, baseY - h); x.lineTo(cx + w * s, baseY - h * (1 - s));
      x.lineTo(cx + w * s * 0.5, baseY - h * (1 - s) + 8); x.lineTo(cx, baseY - h * (1 - s) - 2); x.lineTo(cx - w * s * 0.6, baseY - h * (1 - s) + 10); x.closePath(); x.fillStyle = snow; x.fill();
    }
  }
}
function pine(x: X, cx: number, by: number, h: number, c1: string, c2: string, trunk = '#3a2418') {
  x.fillStyle = trunk; x.fillRect(cx - h * 0.035, by - h * 0.22, h * 0.07, h * 0.22);
  for (let i = 0; i < 4; i++) {
    const t = i / 4, w = h * (0.34 - t * 0.07), y0 = by - h * 0.16 - t * h * 0.22, y1 = y0 - h * 0.36;
    x.beginPath(); x.moveTo(cx - w, y0); x.lineTo(cx, y1); x.lineTo(cx + w, y0); x.quadraticCurveTo(cx, y0 - h * 0.05, cx - w, y0); x.fillStyle = c1; x.fill();
    x.beginPath(); x.moveTo(cx, y1); x.lineTo(cx + w, y0); x.quadraticCurveTo(cx + w * 0.4, y0 - h * 0.04, cx, y0 - h * 0.03); x.closePath(); x.fillStyle = c2; x.fill();
  }
}
function sakura(x: X, cx: number, by: number, s: number, seed: number, dark = false) {
  const r = seeded(seed);
  x.strokeStyle = dark ? '#2a1a20' : '#5a3a30'; x.lineCap = 'round';
  x.lineWidth = s * 0.22; x.beginPath(); x.moveTo(cx, by); x.quadraticCurveTo(cx - s * 0.2, by - s * 1.2, cx + s * 0.1, by - s * 2); x.stroke();
  x.lineWidth = s * 0.1; x.beginPath(); x.moveTo(cx, by - s * 1.2); x.lineTo(cx - s * 0.9, by - s * 1.9); x.moveTo(cx + s * 0.05, by - s * 1.5); x.lineTo(cx + s, by - s * 2.1); x.stroke();
  const cols = dark ? ['#5a3a5a', '#6a4466', '#4a3050'] : ['#f6a8c8', '#ffc8dc', '#e888b0', '#ffdce8'];
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = r() * s * 1.2;
    disc(x, cx + Math.cos(a) * d * 1.2, by - s * 2.1 + Math.sin(a) * d * 0.6, s * (0.28 + r() * 0.22), s * (0.24 + r() * 0.18), cols[Math.floor(r() * cols.length)]!);
  }
}
function bamboo(x: X, cx: number, by: number, h: number, w: number, col: string, dark: string, light?: string, leaves = true) {
  const g = x.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, light || lighter(col, 0.2)); g.addColorStop(0.5, col); g.addColorStop(1, dark);
  x.fillStyle = g; x.fillRect(cx - w / 2, by - h, w, h);
  x.fillStyle = dark; for (let y = by - 20; y > by - h; y -= 34 + (cx % 7)) x.fillRect(cx - w / 2 - 1, y, w + 2, Math.max(1.5, w * 0.18));
  if (leaves) {
    x.fillStyle = col;
    for (let y = by - h + 20; y < by - h * 0.3; y += 46 + (cx % 13)) {
      const d = (y + cx) % 2 ? 1 : -1;
      x.beginPath(); x.moveTo(cx, y); x.quadraticCurveTo(cx + d * w * 4, y - w * 1.6, cx + d * w * 8, y + w * 0.6); x.quadraticCurveTo(cx + d * w * 4, y + w * 0.4, cx, y); x.fill();
    }
  }
}
function roof(x: X, X0: number, Y: number, w: number, h: number, col: string, dark: string, eave = 16) {
  x.beginPath(); x.moveTo(X0 - eave, Y + h); x.quadraticCurveTo(X0 - eave * 0.2, Y + h * 0.75, X0 + w * 0.12, Y); x.lineTo(X0 + w * 0.88, Y); x.quadraticCurveTo(X0 + w + eave * 0.2, Y + h * 0.75, X0 + w + eave, Y + h); x.closePath();
  x.fillStyle = col; x.fill(); x.strokeStyle = OL; x.lineWidth = 2; x.stroke();
  x.fillStyle = dark; x.fillRect(X0 - eave * 0.6, Y + h - 5, w + eave * 1.2, 5);
  x.strokeStyle = rgba(darker(col, 0.4), 0.6); x.lineWidth = 1.5;
  for (let i = 1; i < 9; i++) { const t = i / 9; x.beginPath(); x.moveTo(X0 + w * (0.12 + 0.76 * t), Y + 2); x.lineTo(X0 - eave + (w + eave * 2) * t, Y + h - 6); x.stroke(); }
}
interface BuildingOpts { X: number; base: number; w: number; h: number; wall?: string; roofC: string; roofD: string; lit?: boolean; tiers?: number; banner?: string; door?: boolean }
function building(x: X, o: BuildingOpts) {
  const wall = o.wall || '#ece0c4', top = o.base - o.h;
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(o.X - 6, o.base - 4, o.w + 12, 8);
  x.fillStyle = wall; x.fillRect(o.X, top, o.w, o.h);
  x.fillStyle = darker(wall, 0.14); x.fillRect(o.X + o.w * 0.72, top, o.w * 0.28, o.h);
  x.fillStyle = '#6a4428'; for (const px of [o.X, o.X + o.w - 6]) x.fillRect(px, top, 6, o.h);
  x.fillRect(o.X, o.base - 6, o.w, 6);
  x.strokeStyle = OL; x.lineWidth = 2; x.strokeRect(o.X, top, o.w, o.h);
  const win = o.lit ? '#ffd27a' : '#3a3040';
  const n = Math.max(1, Math.floor(o.w / 46));
  for (let i = 0; i < n; i++) {
    const wx = o.X + (i + 0.5) * (o.w / n) - 11;
    if (o.door && i === Math.floor(n / 2)) { x.fillStyle = o.lit ? '#ffc86a' : '#4a3424'; x.fillRect(wx - 2, o.base - o.h * 0.62, 26, o.h * 0.62 - 6); x.strokeRect(wx - 2, o.base - o.h * 0.62, 26, o.h * 0.62 - 6); continue; }
    x.fillStyle = win; x.fillRect(wx, top + o.h * 0.25, 22, o.h * 0.36);
    x.strokeStyle = '#6a4428'; x.lineWidth = 2; x.strokeRect(wx, top + o.h * 0.25, 22, o.h * 0.36); x.beginPath(); x.moveTo(wx + 11, top + o.h * 0.25); x.lineTo(wx + 11, top + o.h * 0.61); x.stroke();
    if (o.lit) glow(x, wx + 11, top + o.h * 0.43, 30, '#ffc060', 0.35);
  }
  const rh = Math.max(26, o.h * 0.55);
  roof(x, o.X, top - rh + 4, o.w, rh, o.roofC, o.roofD);
  if ((o.tiers || 1) > 1) {
    const w2 = o.w * 0.6, x2 = o.X + o.w * 0.2, h2 = o.h * 0.45, t2 = top - rh + 4 - h2;
    x.fillStyle = wall; x.fillRect(x2, t2, w2, h2 + 2); x.strokeStyle = OL; x.strokeRect(x2, t2, w2, h2 + 2);
    x.fillStyle = win; x.fillRect(x2 + w2 / 2 - 14, t2 + h2 * 0.2, 28, h2 * 0.5);
    roof(x, x2, t2 - rh * 0.8 + 4, w2, rh * 0.8, o.roofC, o.roofD, 12);
  }
  if (o.banner) { x.fillStyle = o.banner; x.fillRect(o.X + o.w * 0.5 - 9, top + 4, 18, o.h * 0.5); x.strokeStyle = OL; x.lineWidth = 1.5; x.strokeRect(o.X + o.w * 0.5 - 9, top + 4, 18, o.h * 0.5); x.fillStyle = '#ffffff'; disc(x, o.X + o.w * 0.5, top + 4 + o.h * 0.2, 5, 5, '#f4e8c8'); }
}
function torii(x: X, cx: number, by: number, w: number, h: number, col = '#d0342c', dark = '#8a1e1a') {
  x.fillStyle = col; x.strokeStyle = OL; x.lineWidth = 2;
  for (const px of [cx - w * 0.38, cx + w * 0.38]) { x.fillRect(px - w * 0.05, by - h, w * 0.1, h); x.strokeRect(px - w * 0.05, by - h, w * 0.1, h); }
  x.fillRect(cx - w * 0.5, by - h * 0.78, w, h * 0.08); x.strokeRect(cx - w * 0.5, by - h * 0.78, w, h * 0.08);
  x.beginPath(); x.moveTo(cx - w * 0.62, by - h * 0.92); x.quadraticCurveTo(cx, by - h * 0.98, cx + w * 0.62, by - h * 0.92); x.lineTo(cx + w * 0.58, by - h * 1.04); x.quadraticCurveTo(cx, by - h * 1.12, cx - w * 0.58, by - h * 1.04); x.closePath();
  x.fillStyle = dark; x.fill(); x.stroke();
}
function lantern(x: X, cx: number, by: number, lit: boolean) {
  x.fillStyle = '#8a8478'; x.strokeStyle = OL; x.lineWidth = 1.6;
  const rect = (rx: number, ry: number, rw: number, rh: number, c: string) => { x.fillStyle = c; x.fillRect(rx, ry, rw, rh); x.strokeRect(rx, ry, rw, rh); };
  rect(cx - 12, by - 8, 24, 8, '#8a8478'); rect(cx - 4, by - 34, 8, 26, '#9a9488'); rect(cx - 10, by - 48, 20, 14, lit ? '#ffd27a' : '#6a6458'); rect(cx - 16, by - 54, 32, 6, '#8a8478');
  if (lit) glow(x, cx, by - 41, 46, '#ffc060', 0.5);
}
function grass(x: X, seed: number, y0: number, y1: number, cols: string[], n: number, hgt = 12) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const gx = r() * W, gy = y0 + r() * (y1 - y0), h = hgt * (0.6 + r() * 0.8) * (0.6 + 0.4 * (gy - y0) / Math.max(1, y1 - y0));
    x.strokeStyle = cols[Math.floor(r() * cols.length)]!; x.lineWidth = 2; x.lineCap = 'round';
    x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx - 2, gy - h * 0.6, gx - 4, gy - h); x.moveTo(gx + 2, gy); x.quadraticCurveTo(gx + 4, gy - h * 0.5, gx + 7, gy - h * 0.8); x.stroke();
  }
}
function rocks(x: X, seed: number, y0: number, y1: number, col: string, n: number, size = 14) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const rx = r() * W, ry = y0 + r() * (y1 - y0), s = size * (0.5 + r()) * (0.6 + 0.4 * (ry - y0) / Math.max(1, y1 - y0));
    disc(x, rx, ry, s, s * 0.6, darker(col, 0.25)); disc(x, rx - s * 0.15, ry - s * 0.12, s * 0.85, s * 0.48, col); disc(x, rx - s * 0.35, ry - s * 0.3, s * 0.3, s * 0.15, lighter(col, 0.25));
  }
}
/** The battle ground: a gradient floor with soft perspective bands. */
function floor(x: X, y: number, top: string, bottom: string, line?: string) {
  vgrad(x, y, H, [[0, top], [1, bottom]]);
  if (line) { x.strokeStyle = line; x.lineWidth = 1.5; for (let i = 0; i < 7; i++) { const yy = y + Math.pow(i / 7, 1.6) * (H - y) + 4; x.globalAlpha = 0.35; x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); } x.globalAlpha = 1; }
  vgrad(x, y - 2, y + 18, [[0, rgba('#000000', 0.18)], [1, rgba('#000000', 0)]]);
}
function lightRays(x: X, col: string, a: number, n = 5, y1 = 300) {
  x.globalAlpha = a; x.fillStyle = col;
  for (let i = 0; i < n; i++) { const x0 = 120 + i * 180; x.beginPath(); x.moveTo(x0, 0); x.lineTo(x0 + 60, 0); x.lineTo(x0 + 170, y1); x.lineTo(x0 + 90, y1); x.fill(); }
  x.globalAlpha = 1;
}
function vignette(x: X, a = 0.35) {
  const g = x.createRadialGradient(W / 2, H * 0.55, H * 0.4, W / 2, H * 0.55, W * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- scenes
const P: Record<string, (x: X) => void> = {};

P.title = x => {
  // a cold night over layered mountains, the moon ringed in red, mist between every layer
  vgrad(x, 0, H, [[0, '#06070c'], [0.32, '#0e111c'], [0.58, '#1a1824'], [0.78, '#2e1820'], [1, '#0c0a0e']]);
  stars(x, 3, 150, 300);
  glow(x, 720, 150, 330, '#d6293a', 0.16); glow(x, 720, 150, 150, '#ffe8d0', 0.22);
  disc(x, 720, 150, 70, 70, '#f2ece2');
  x.globalAlpha = 0.1; disc(x, 698, 136, 18, 15, '#8a8478'); disc(x, 744, 172, 13, 11, '#8a8478'); disc(x, 728, 118, 8, 7, '#8a8478'); x.globalAlpha = 1;
  const mist = (y: number, h: number, a: number) => vgrad(x, y - h, y + h, [[0, 'rgba(150,140,170,0)'], [0.5, `rgba(150,140,170,${a})`], [1, 'rgba(150,140,170,0)']]);
  peaks(x, 11, 392, '#1a1c28', '#3a3c4e', 6, 130, 250);
  mist(380, 60, 0.12);
  ridge(x, 12, 420, 80, '#11121c', 90, 0.6);
  mist(430, 40, 0.1);
  disc(x, 220, 476, 250, 124, '#0b0b13');
  torii(x, 210, 368, 108, 68, '#3a1216', '#1a080c');
  ridge(x, 13, 500, 36, '#08080e', 60, 0.7);
  for (let i = 0; i < 7; i++) pine(x, 580 + i * 62 + (i % 2) * 18, 524, 110 + (i % 3) * 24, '#06060b', '#0b0b12', '#06060b');
  vgrad(x, H - 60, H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]);
  vignette(x, 0.6);
};

function village(x: X, mode: 'day' | 'dusk' | 'night') {
  const night = mode === 'night', dusk = mode === 'dusk', lit = night || dusk;
  if (night) vgrad(x, 0, 320, [[0, '#0b0d2a'], [0.6, '#1c2256'], [1, '#2e3672']]);
  else if (dusk) vgrad(x, 0, 320, [[0, '#2a2a6a'], [0.35, '#5a3a7a'], [0.65, '#c0587a'], [1, '#ffb06a']]);
  else vgrad(x, 0, 320, [[0, '#3e6a9a'], [0.6, '#7c9ebe'], [1, '#c2d2de']]);
  if (night) { stars(x, 5, 180, 220); moon(x, 800, 80, 26); }
  else {
    const t = dusk ? '#ffc8a8' : '#ffffff', b = dusk ? '#e08a7a' : '#ccd8e4';
    cloud(x, 170, 70, 150, t, b); cloud(x, 600, 50, 190, t, b, 0.95); cloud(x, 870, 96, 120, t, b, 0.9);
    if (dusk) { glow(x, 500, 210, 160, '#ffd090', 0.7); disc(x, 500, 210, 36, 36, '#ffe6b0'); }
  }
  peaks(x, 21, 256, night ? '#2a3060' : dusk ? '#7a4a7a' : '#7a96c8', night ? '#4a5490' : '#eef4ff', 7, 80, 160);
  ridge(x, 22, 280, 60, night ? '#1c2a44' : dusk ? '#4a3a5a' : '#4e7a6a', 80, 0.6);
  for (let i = 0; i < 28; i++) pine(x, i * 36 + (i % 3) * 10, 318, 68 + (i % 4) * 14, night ? '#14261e' : dusk ? '#2a3a3a' : '#2e5a3a', night ? '#1c3428' : dusk ? '#3a4a44' : '#3e7448');
  // shrine hill (top left)
  disc(x, 120, 300, 200, 132, night ? '#1a3024' : dusk ? '#3a4a3a' : '#4a8a4a');
  disc(x, 120, 304, 184, 116, night ? '#203a2a' : dusk ? '#445844' : '#5a9a50');
  x.fillStyle = night ? '#5a5a66' : '#c8beac'; for (let s = 0; s < 9; s++) x.fillRect(230 + s * 10, 186 + s * 12, 16, 4); // steps start right of the shrine's sign
  building(x, { X: 64, base: 172, w: 108, h: 44, wall: night ? '#5a5048' : '#ece0c4', roofC: '#8a2a2a', roofD: '#5a1a1a', lit: night, door: true });
  torii(x, 272, 232, 60, 38); // straddles the steps, clear of the shrine's sign
  // ground and stone road
  vgrad(x, 300, H, night ? [[0, '#3a3448'], [1, '#2a2638']] : dusk ? [[0, '#9a7a62'], [1, '#7a5a4a']] : [[0, '#d0b080'], [1, '#b89462']]);
  grass(x, 33, 304, 336, night ? ['#2a4a3a'] : ['#6aa050', '#5a9040'], 120, 14);
  const road = night ? '#4a4458' : dusk ? '#a8887a' : '#e0d0b0', roadS = darker(road, 0.15);
  x.fillStyle = roadS; x.beginPath(); x.moveTo(430, 300); x.lineTo(530, 300); x.lineTo(600, H); x.lineTo(360, H); x.fill();
  for (let ry = 304; ry < H; ry += 16) { const t = (ry - 300) / (H - 300), x0 = 430 - t * 70, w = 100 + t * 140; for (let k = 0; k < 4 + t * 4; k++) { const rw = w / (4 + Math.floor(t * 4)); x.fillStyle = (k + ry / 16) % 2 ? road : lighter(road, 0.06); x.fillRect(x0 + k * rw + 2, ry + 1, rw - 4, 13); } }
  // buildings (same spots as before, at double size)
  building(x, { X: 336, base: 300, w: 288, h: 116, roofC: night ? '#2a3a6a' : '#3a5aa0', roofD: '#1e2a56', lit, tiers: 2, door: true }); // academy
  building(x, { X: 660, base: 304, w: 180, h: 80, roofC: '#5a3a2a', roofD: '#3a2418', lit, banner: '#e0a020', door: true }); // mission hall
  building(x, { X: 28, base: 412, w: 180, h: 80, roofC: '#4a5a3a', roofD: '#2e3a24', lit, wall: night ? '#6a6058' : '#ecdcc0', door: true }); // smithy & goods
  building(x, { X: 744, base: 444, w: 180, h: 76, roofC: '#8a3a6a', roofD: '#5a2448', lit, wall: night ? '#6a6058' : '#f0e0d0', door: true }); // tailor
  building(x, { X: 236, base: 476, w: 132, h: 60, roofC: '#7a5a2a', roofD: '#4a3418', lit, wall: night ? '#5a5048' : '#dcc8a0', door: true }); // pet den
  sakura(x, 292, 324, 36, 41, night); sakura(x, 900, 348, 32, 42, night); sakura(x, 660, 504, 28, 43, night);
  lantern(x, 400, 352, lit); lantern(x, 600, 352, lit);
  x.fillStyle = '#6a4428'; for (let fx = 0; fx < 10; fx++) x.fillRect(380 + fx * 20, 524, 6, 16); x.fillRect(380, 528, 200, 4);
  // village gate posts
  x.fillStyle = '#a02a24'; x.fillRect(432, 488, 12, 52); x.fillRect(532, 488, 12, 52); x.fillStyle = '#6a1a14'; x.fillRect(420, 484, 136, 8);
  if (night) { x.globalAlpha = 0.22; x.fillStyle = '#0a0a30'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
}
P.village_day = x => village(x, 'day');
P.village_dusk = x => village(x, 'dusk');
P.village_night = x => village(x, 'night');

P.map = x => {
  // a dark sea chart: deep water, a faint grid, slow swells
  vgrad(x, 0, H, [[0, '#0d1822'], [1, '#08111a']]);
  x.save(); x.translate(480, 280); x.scale(1, 0.55); glow(x, 0, 0, 560, '#24465e', 0.5); x.restore();
  x.strokeStyle = 'rgba(150,190,220,.06)'; x.lineWidth = 1;
  for (let gx = 30; gx < W; gx += 60) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
  for (let gy = 40; gy < H; gy += 60) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
  const r = seeded(51);
  x.strokeStyle = 'rgba(170,205,230,.13)'; x.lineWidth = 1.4;
  for (let i = 0; i < 90; i++) { const wx = r() * W, wy = r() * H; x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + 7, wy - 3, wx + 14, wy); x.stroke(); }
  // the island: shallows, sand, then land lit from the north-west
  disc(x, 480, 280, 474, 252, 'rgba(120,170,190,.12)');
  disc(x, 480, 280, 462, 242, 'rgba(120,170,190,.16)');
  disc(x, 480, 280, 452, 232, '#a89a7c');
  const landG = x.createRadialGradient(400, 220, 40, 480, 300, 470);
  landG.addColorStop(0, '#6a8452'); landG.addColorStop(0.6, '#506c42'); landG.addColorStop(1, '#3a5034');
  disc(x, 480, 280, 444, 224, landG);
  x.save(); x.beginPath(); x.ellipse(480, 280, 444, 224, 0, 0, Math.PI * 2); x.clip();
  // the northern range, kept inside the coast, its feet hidden by the foothills
  peaks(x, 61, 262, '#5e646c', '#d4d8de', 5, 80, 150);
  vgrad(x, 150, 262, [[0, 'rgba(200,210,220,0)'], [1, 'rgba(200,210,220,.16)']]);
  ridge(x, 62, 268, 26, landG, 70, 0.5);
  // darker woods in the west, a few height lines
  x.save(); x.translate(240, 250); x.scale(1, 0.85); glow(x, 0, 0, 190, '#1e3420', 0.45); x.restore();
  x.strokeStyle = 'rgba(255,255,255,.045)'; x.lineWidth = 1.2;
  for (let k = 1; k <= 4; k++) { x.beginPath(); x.ellipse(470, 300, 444 - k * 70, 224 - k * 40, -0.04, 0, Math.PI * 2); x.stroke(); }
  x.restore();
  // misty marsh
  const marshG = x.createRadialGradient(516, 428, 10, 516, 428, 150);
  marshG.addColorStop(0, '#3e6a66'); marshG.addColorStop(1, '#2c4e4c');
  disc(x, 516, 428, 140, 66, marshG);
  x.strokeStyle = 'rgba(170,210,200,.35)'; x.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) { const mx = 400 + r() * 240, my = 394 + r() * 68; x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + 10, my); x.stroke(); }
  x.save(); x.translate(516, 420); x.scale(1, 0.4); glow(x, 0, 0, 170, '#c8dcd8', 0.18); x.restore();
  // bamboo grove
  for (let i = 0; i < 34; i++) bamboo(x, 100 + r() * 180, 340 + r() * 100, 36 + r() * 20, 4, '#4e7c44', '#2c5030', undefined, false);
  // echo caverns: a dark mouth in the mountain with a cold light inside
  disc(x, 680, 214, 26, 17, '#0c0a12'); glow(x, 680, 216, 34, '#6a8aff', 0.28);
  // ashen ridge: a smoking volcano
  const volc = x.createLinearGradient(820, 220, 900, 360); volc.addColorStop(0, '#4e4040'); volc.addColorStop(1, '#241c1e');
  x.beginPath(); x.moveTo(796, 362); x.quadraticCurveTo(836, 300, 848, 222); x.lineTo(872, 222); x.quadraticCurveTo(884, 300, 924, 362); x.closePath(); x.fillStyle = volc; x.fill();
  x.fillStyle = '#ff6a22'; x.beginPath(); x.moveTo(848, 222); x.lineTo(872, 222); x.lineTo(866, 266); x.lineTo(858, 242); x.lineTo(852, 272); x.closePath(); x.fill();
  glow(x, 860, 218, 60, '#ff8a3a', 0.55);
  for (let i = 0; i < 6; i++) { x.globalAlpha = 0.16 - i * 0.02; disc(x, 862 + i * 10, 196 - i * 18, 14 + i * 5, 10 + i * 3, '#8a8088'); } x.globalAlpha = 1;
  // frostveil peaks: fresh snow high on the northern range
  x.save(); x.translate(524, 120); x.scale(1, 0.55); glow(x, 0, 0, 130, '#f4f8ff', 0.55); x.restore();
  for (const [sx, sy, sh] of [[488, 150, 54], [530, 140, 66], [572, 152, 50]] as const) {
    x.beginPath(); x.moveTo(sx - sh * 0.8, sy + 20); x.lineTo(sx, sy - sh * 0.6); x.lineTo(sx + sh * 0.8, sy + 20); x.closePath(); x.fillStyle = '#c8d2de'; x.fill();
    x.beginPath(); x.moveTo(sx - sh * 0.3, sy - sh * 0.2); x.lineTo(sx, sy - sh * 0.6); x.lineTo(sx + sh * 0.3, sy - sh * 0.2); x.closePath(); x.fillStyle = '#ffffff'; x.fill();
  }
  // moonfall ruins: broken pillars in the south-east, under a pale glow
  glow(x, 740, 420, 60, '#c8d0ff', 0.4);
  for (const [px, ph] of [[718, 22], [732, 14], [748, 26], [762, 12]] as const) { x.fillStyle = '#8a8ca8'; x.fillRect(px - 3, 428 - ph, 6, ph); x.fillStyle = '#5a5c78'; x.fillRect(px + 1, 428 - ph, 2, ph); }
  x.fillStyle = '#6a6c88'; x.fillRect(712, 427, 58, 4);
  // shrine hill
  disc(x, 280, 146, 62, 36, '#4e6c44'); disc(x, 280, 142, 54, 30, '#5a7a4c'); torii(x, 280, 140, 44, 28, '#a8262c', '#5a1016');
  // the village
  x.save(); x.translate(410, 320); x.scale(1, 0.5); glow(x, 0, 0, 110, '#ffd8a0', 0.22); x.restore();
  building(x, { X: 336, base: 316, w: 80, h: 30, roofC: '#3a4c7a', roofD: '#1e2840' });
  building(x, { X: 428, base: 324, w: 52, h: 24, roofC: '#7a2a2a', roofD: '#4a1616' });
  // trails
  const trail = (a: [number, number], b: [number, number]) => { x.setLineDash([5, 7]); x.strokeStyle = 'rgba(240,226,190,.6)'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 20, b[0], b[1]); x.stroke(); x.setLineDash([]); };
  trail([400, 320], [200, 392]); trail([400, 320], [512, 420]); trail([400, 320], [280, 160]); trail([440, 300], [668, 216]); trail([668, 216], [848, 300]); trail([420, 300], [524, 124]); trail([848, 320], [740, 416]);
  // compass rose
  const cx = 900, cy = 486;
  x.strokeStyle = 'rgba(220,220,230,.35)'; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, 22, 0, Math.PI * 2); x.stroke();
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 - Math.PI / 2, L = 26, w = 5;
    x.fillStyle = k === 0 ? '#d6293a' : 'rgba(220,220,230,.7)';
    x.beginPath(); x.moveTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.lineTo(cx + Math.cos(a + Math.PI / 2) * w, cy + Math.sin(a + Math.PI / 2) * w); x.lineTo(cx, cy); x.lineTo(cx + Math.cos(a - Math.PI / 2) * w, cy + Math.sin(a - Math.PI / 2) * w); x.closePath(); x.fill();
  }
  vignette(x, 0.5);
  x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1; x.strokeRect(10.5, 10.5, W - 21, H - 21);
};

P.training = x => {
  vgrad(x, 0, 300, [[0, '#6aaee8'], [1, '#d4ecf8']]);
  cloud(x, 200, 80, 170, '#ffffff', '#d8e8f8'); cloud(x, 720, 60, 220, '#ffffff', '#d8e8f8');
  ridge(x, 41, 250, 70, '#8ab0c8', 90, 0.5); ridge(x, 42, 280, 50, '#5a8a5a', 70, 0.6);
  for (let i = 0; i < 16; i++) pine(x, i * 64 + 20, 300, 80 + (i % 3) * 16, '#3e6a44', '#4e8050');
  // dojo wall and fence
  x.fillStyle = '#e8dcc0'; x.fillRect(0, 240, W, 60); x.fillStyle = '#c8b898'; x.fillRect(0, 286, W, 14);
  roof(x, 20, 214, 920, 30, '#4a5a7a', '#2e3a54', 20);
  x.fillStyle = '#6a4428'; for (let i = 0; i < 12; i++) x.fillRect(30 + i * 82, 240, 8, 60);
  floor(x, 300, '#d8c090', '#b89862', '#a88850');
  sakura(x, 90, 300, 30, 7); sakura(x, 880, 304, 34, 8);
  for (const px of [180, 790]) { x.fillStyle = '#8a5a34'; x.fillRect(px - 6, 250, 12, 60); x.strokeStyle = OL; x.lineWidth = 2; x.strokeRect(px - 6, 250, 12, 60); }
  grass(x, 9, 300, 330, ['#7aaa50', '#5a9040'], 60);
};
P.arena = x => {
  vgrad(x, 0, 300, [[0, '#4a86d0'], [1, '#bcdcf4']]);
  cloud(x, 300, 70, 200, '#ffffff', '#d8e8f8');
  // stands with crowd
  x.fillStyle = '#8a7a6a'; x.fillRect(0, 150, W, 140);
  const r = seeded(31);
  for (let row = 0; row < 5; row++) { x.fillStyle = darker('#a89888', row * 0.06); x.fillRect(0, 160 + row * 26, W, 4); for (let i = 0; i < 70; i++) { const px = i * 14 + (row % 2) * 7; disc(x, px, 176 + row * 26, 5, 6, ['#c0343c', '#33449a', '#3d8048', '#e6c444', '#ececf2', '#6e42a8'][Math.floor(r() * 6)]!); disc(x, px, 168 + row * 26, 4, 4, ['#f7cba3', '#e2a87a', '#b97b4f'][Math.floor(r() * 3)]!); } }
  for (const [bx, col] of [[120, '#c0343c'], [360, '#33449a'], [600, '#3d8048'], [840, '#e6c444']] as const) { x.fillStyle = col; x.fillRect(bx - 22, 110, 44, 90); x.strokeStyle = OL; x.lineWidth = 2; x.strokeRect(bx - 22, 110, 44, 90); disc(x, bx, 140, 12, 12, '#f4e8c8'); }
  x.fillStyle = '#5a4a3a'; x.fillRect(0, 276, W, 24);
  floor(x, 300, '#d8c8a0', '#a8946a', '#c0ae84');
  x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 3; x.beginPath(); x.ellipse(480, 400, 380, 90, 0, 0, Math.PI * 2); x.stroke();
};
P.bamboo = x => {
  vgrad(x, 0, 320, [[0, '#a8d878'], [0.5, '#c8e8a0'], [1, '#e8f4c8']]);
  for (let i = 0; i < 46; i++) bamboo(x, (i * 23 + (i * 7) % 17) % W, 300, 300, 8, '#b8d890', '#a0c878', undefined, false);
  for (let i = 0; i < 30; i++) bamboo(x, (i * 37 + 11) % W, 318, 318, 11, '#7ab850', '#5a9a3a', '#9ad870');
  lightRays(x, '#ffffe0', 0.14, 5, 320);
  floor(x, 300, '#a8986a', '#7a6a48', '#8a7a52');
  grass(x, 72, 300, 400, ['#5a9a3a', '#7ab850'], 240, 16);
  for (let i = 0; i < 8; i++) bamboo(x, i * 140 - 20 + (i % 2) * 40, H, H, 18, '#4a8a30', '#2e6a20', '#6aaa48');
};
P.forest = x => {
  vgrad(x, 0, 320, [[0, '#e8a060'], [0.6, '#f4c88a'], [1, '#f8e0b0']]);
  ridge(x, 101, 230, 60, '#c88a6a', 80, 0.5);
  const r = seeded(102);
  for (let i = 0; i < 18; i++) { const tx = r() * W, th = 160 + r() * 120; x.fillStyle = '#5a3a2a'; x.fillRect(tx - 7, 320 - th * 0.5, 14, th * 0.5); for (let k = 0; k < 5; k++) disc(x, tx + (r() - 0.5) * 70, 320 - th * (0.55 + r() * 0.35), 40 + r() * 30, 32 + r() * 20, ['#d0602a', '#e8903a', '#b8482a', '#f0b040'][Math.floor(r() * 4)]!); }
  floor(x, 300, '#b88a5a', '#7a5a3a', '#9a7048');
  grass(x, 103, 300, 380, ['#a86a3a', '#c88a4a'], 160);
  for (let i = 0; i < 40; i++) disc(x, r() * W, 310 + r() * 220, 6, 3, ['#d0602a', '#e8903a', '#f0b040'][Math.floor(r() * 3)]!, r() * 3);
};
P.marsh = x => {
  vgrad(x, 0, 290, [[0, '#6a8a8a'], [1, '#a8c0b8']]);
  ridge(x, 81, 250, 60, '#5a7a74', 90, 0.5);
  const r = seeded(82);
  for (let i = 0; i < 10; i++) { const tx = r() * W, th = 100 + r() * 80; x.strokeStyle = '#3a4a44'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(tx, 290); x.lineTo(tx + 4, 290 - th); x.moveTo(tx + 2, 290 - th * 0.6); x.lineTo(tx - 24, 290 - th * 0.8); x.moveTo(tx + 3, 290 - th * 0.4); x.lineTo(tx + 26, 290 - th * 0.55); x.stroke(); }
  vgrad(x, 280, H, [[0, '#4e7a78'], [1, '#2e4e50']]);
  x.strokeStyle = 'rgba(170,220,215,.35)'; x.lineWidth = 2; for (let i = 0; i < 90; i++) { const wx = r() * W, wy = 290 + r() * 250; x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + 14 + r() * 20, wy); x.stroke(); }
  for (let i = 0; i < 14; i++) { const lx = r() * W, ly = 330 + r() * 190; disc(x, lx, ly, 18, 6, '#5a9a5a'); disc(x, lx - 4, ly - 2, 12, 4, '#7aba6a'); }
  // muddy banks to stand on
  disc(x, 240, 368, 250, 62, '#5a5a3e'); disc(x, 720, 360, 260, 62, '#5a5a3e');
  disc(x, 240, 362, 240, 54, '#7a7a54'); disc(x, 720, 354, 250, 54, '#7a7a54');
  for (let i = 0; i < 36; i++) { const rx = r() * W, ry = 300 - r() * 30; x.strokeStyle = '#4a6a3a'; x.lineWidth = 2; x.beginPath(); x.moveTo(rx, ry + 26); x.lineTo(rx, ry); x.stroke(); disc(x, rx, ry - 4, 3, 8, '#8a6a3a'); }
  x.globalAlpha = 0.25; for (let i = 0; i < 4; i++) disc(x, r() * W, 260 + r() * 80, 220, 18, '#e0f0f0'); x.globalAlpha = 1;
};
P.caverns = x => {
  vgrad(x, 0, H, [[0, '#141224'], [0.5, '#221e36'], [1, '#2a2440']]);
  const r = seeded(91);
  for (let i = 0; i < 30; i++) { const sx = r() * W, sh = 40 + r() * 110, sw = 14 + r() * 26; x.beginPath(); x.moveTo(sx - sw / 2, 0); x.lineTo(sx, sh); x.lineTo(sx + sw / 2, 0); x.fillStyle = '#2e2a44'; x.fill(); }
  ridge(x, 92, 300, 50, '#3a3450', 70, 0.6);
  for (let i = 0; i < 8; i++) {
    const cx = 40 + r() * (W - 80), cy = 240 + r() * 90;
    glow(x, cx, cy - 20, 90, '#4ac8ff', 0.3);
    for (let k = 0; k < 4; k++) { const h = 24 + r() * 40, w = 10 + r() * 6, kx = cx + (k - 1.5) * 12; x.beginPath(); x.moveTo(kx - w / 2, cy); x.lineTo(kx, cy - h); x.lineTo(kx + w / 2, cy); x.closePath(); x.fillStyle = k % 2 ? '#4ac8ff' : '#7ad8ff'; x.fill(); x.strokeStyle = '#1a3a5a'; x.lineWidth = 1.5; x.stroke(); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(kx - 1, cy - h * 0.8, 2, h * 0.6); }
  }
  floor(x, 300, '#3a3450', '#24203a', '#4a4462');
  rocks(x, 93, 400, 530, '#3e3858', 12, 24);
};
P.ridge = x => {
  vgrad(x, 0, 300, [[0, '#3a1e2a'], [0.5, '#7a2e2a'], [1, '#d0603a']]);
  glow(x, 700, 120, 260, '#ff7a3a', 0.35);
  x.beginPath(); x.moveTo(500, 300); x.lineTo(660, 80); x.lineTo(740, 80); x.lineTo(920, 300); x.closePath(); x.fillStyle = '#3a2a2a'; x.fill();
  x.fillStyle = '#ff6a2a'; x.beginPath(); x.moveTo(660, 80); x.lineTo(740, 80); x.lineTo(720, 160); x.lineTo(700, 110); x.lineTo(684, 180); x.closePath(); x.fill();
  glow(x, 700, 80, 90, '#ffb03a', 0.7);
  x.globalAlpha = 0.35; for (let i = 0; i < 5; i++) cloud(x, 640 + i * 40, 40 - i * 10, 160, '#5a4a4a', '#2a2020'); x.globalAlpha = 1;
  ridge(x, 111, 290, 70, '#2a2026', 80, 0.6);
  floor(x, 300, '#4a3a38', '#2a2224', '#5a4846');
  const r = seeded(112);
  for (let i = 0; i < 8; i++) { const lx = r() * W, ly = 340 + r() * 180; x.strokeStyle = '#ff7a2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx + 30, ly + 8); x.lineTo(lx + 50, ly + 4); x.stroke(); glow(x, lx + 25, ly + 5, 30, '#ff7a2a', 0.4); }
  rocks(x, 113, 380, 530, '#3a2e2e', 10, 26);
};
P.shrine = x => {
  vgrad(x, 0, 300, [[0, '#080a14'], [0.7, '#181c2c'], [1, '#262a3a']]);
  stars(x, 121, 110, 240); moon(x, 180, 90, 30);
  ridge(x, 122, 250, 50, '#121522', 90, 0.5);
  vgrad(x, 230, 300, [[0, 'rgba(140,150,190,0)'], [1, 'rgba(140,150,190,.14)']]);
  torii(x, 480, 300, 260, 200, '#8a1e26', '#4a0c12');
  for (const lx of [260, 700]) lantern(x, lx, 320, true);
  floor(x, 300, '#2c303c', '#12141a', '#464c5e');
  x.strokeStyle = 'rgba(150,170,255,.32)'; x.lineWidth = 2; x.beginPath(); x.ellipse(480, 420, 200, 46, 0, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.ellipse(480, 420, 176, 40, 0, 0, Math.PI * 2); x.stroke();
  glow(x, 480, 420, 220, '#7a8aff', 0.16);
};
P.veilcamp = x => {
  vgrad(x, 0, 300, [[0, '#14101e'], [1, '#4a2a2a']]);
  stars(x, 131, 80, 200);
  ridge(x, 132, 250, 50, '#1e1620', 80, 0.6);
  for (const [tx, s] of [[160, 1], [420, 1.3], [780, 1.1]] as const) {
    x.beginPath(); x.moveTo(tx - 80 * s, 300); x.lineTo(tx, 300 - 110 * s); x.lineTo(tx + 80 * s, 300); x.closePath(); x.fillStyle = '#4a3a3a'; x.fill(); x.strokeStyle = OL; x.lineWidth = 2; x.stroke();
    x.beginPath(); x.moveTo(tx, 300 - 110 * s); x.lineTo(tx + 80 * s, 300); x.lineTo(tx + 10 * s, 300); x.closePath(); x.fillStyle = '#3a2a2a'; x.fill();
    x.fillStyle = '#1a1418'; x.beginPath(); x.moveTo(tx - 14 * s, 300); x.lineTo(tx, 300 - 40 * s); x.lineTo(tx + 14 * s, 300); x.fill();
  }
  floor(x, 300, '#4a3a34', '#241c1e', '#5a4a44');
  for (const fx of [300, 640]) { glow(x, fx, 330, 110, '#ff8a3a', 0.55); x.fillStyle = '#ff7a2a'; x.beginPath(); x.moveTo(fx - 16, 336); x.quadraticCurveTo(fx - 10, 300, fx, 290); x.quadraticCurveTo(fx + 10, 300, fx + 16, 336); x.fill(); x.fillStyle = '#ffd04a'; x.beginPath(); x.moveTo(fx - 8, 336); x.quadraticCurveTo(fx, 310, fx + 8, 336); x.fill(); }
};
P.night_village = x => { village(x, 'night'); x.globalAlpha = 0.3; vgrad(x, 0, H, [[0, '#ff6a2a00'], [1, '#ff4a1a']]); x.globalAlpha = 1; for (const [fx, fy] of [[440, 260], [720, 270], [120, 360]] as const) glow(x, fx, fy, 140, '#ff6a2a', 0.5); };
P.dream = x => {
  vgrad(x, 0, H, [[0, '#1a0a1e'], [0.5, '#4a1a3a'], [1, '#120812']]);
  const r = seeded(141);
  for (let i = 0; i < 9; i++) { x.globalAlpha = 0.25; disc(x, r() * W, r() * 300, 80 + r() * 120, 30 + r() * 40, ['#c03a3a', '#9a6aff', '#6a2a6a'][i % 3]!); }
  x.globalAlpha = 1;
  disc(x, 480, 150, 90, 90, '#2a0a14'); glow(x, 480, 150, 220, '#c03a3a', 0.4);
  floor(x, 320, '#2a1426', '#0e060e', '#5a2a4a');
  x.strokeStyle = 'rgba(200,80,120,.5)'; x.lineWidth = 2; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(480, 430, 120 + i * 70, 24 + i * 14, 0, 0, Math.PI * 2); x.stroke(); }
};

// Chapter 2
P.frost = x => {
  // a cold pale sky above the clouds, white peaks, snow-laden pines, and a slope of fresh snow
  vgrad(x, 0, 300, [[0, '#8ea6c4'], [0.55, '#c4d4e4'], [1, '#e8eef4']]);
  glow(x, 760, 90, 240, '#ffffff', 0.35);
  peaks(x, 201, 250, '#9aaac0', '#f4f8fc', 5, 120, 200);
  vgrad(x, 170, 260, [[0, 'rgba(235,242,250,0)'], [1, 'rgba(235,242,250,.7)']]);
  peaks(x, 202, 290, '#6e8098', '#eef4fa', 7, 70, 130);
  vgrad(x, 240, 300, [[0, 'rgba(220,230,242,0)'], [1, 'rgba(220,230,242,.6)']]);
  for (let i = 0; i < 14; i++) {
    const px = i * 72 + (i % 2) * 20, h = 70 + (i % 3) * 18;
    pine(x, px, 300, h, '#2e4a4a', '#3a5a58');
    x.fillStyle = '#f4f8fc'; for (let k = 0; k < 3; k++) { const yy = 300 - h * (0.35 + k * 0.22), ww = (h * 0.34) * (1 - k * 0.25); x.beginPath(); x.ellipse(px, yy, ww, 4, 0, 0, Math.PI * 2); x.fill(); }
  }
  floor(x, 300, '#e8eef6', '#b8c6d8', '#ffffff');
  const r = seeded(203);
  x.fillStyle = 'rgba(170,190,215,.35)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(r() * W, 330 + r() * 190, 30 + r() * 50, 4 + r() * 4, 0, 0, Math.PI * 2); x.fill(); }
  rocks(x, 204, 380, 530, '#7a8aa0', 8, 22);
  x.fillStyle = '#f8fbff'; for (let i = 0; i < 8; i++) { const rx = r() * W, ry = 390 + r() * 130; x.beginPath(); x.ellipse(rx, ry - 8, 18, 5, 0, 0, Math.PI * 2); x.fill(); }
  // falling snow
  for (let i = 0; i < 140; i++) { const fx = r() * W, fy = r() * H, fr = 0.8 + r() * 2; x.globalAlpha = 0.45 + r() * 0.45; disc(x, fx, fy, fr, fr, '#ffffff'); }
  x.globalAlpha = 1;
};
P.moon = x => {
  // a huge low moon over a fallen temple city: broken pillars, a cracked stair, drifting motes
  vgrad(x, 0, 300, [[0, '#06081a'], [0.6, '#151a38'], [1, '#2a2c4a']]);
  stars(x, 211, 130, 260);
  glow(x, 620, 170, 300, '#c8d0ff', 0.22); disc(x, 620, 170, 120, 120, '#e8eaf6');
  x.globalAlpha = 0.12; disc(x, 580, 140, 30, 26, '#8a8ea8'); disc(x, 660, 200, 22, 18, '#8a8ea8'); disc(x, 640, 120, 12, 10, '#8a8ea8'); disc(x, 570, 210, 16, 14, '#8a8ea8'); x.globalAlpha = 1;
  ridge(x, 212, 262, 40, '#10122a', 90, 0.5);
  // temple ruins in silhouette against the moon
  const col = '#151630', colD = '#0c0d20';
  for (const [px, ph, broke] of [[120, 170, 0], [210, 120, 1], [420, 190, 0], [520, 140, 1], [760, 200, 0], [860, 110, 1]] as const) {
    x.fillStyle = col; x.fillRect(px - 14, 300 - ph, 28, ph); x.fillStyle = colD; x.fillRect(px + 6, 300 - ph, 8, ph);
    x.fillStyle = col; x.fillRect(px - 20, 300 - ph - 10, 40, 10);
    if (broke) { x.fillStyle = '#2a2c4a'; x.beginPath(); x.moveTo(px - 20, 300 - ph - 10); x.lineTo(px - 4, 300 - ph - 22); x.lineTo(px + 8, 300 - ph - 6); x.lineTo(px + 20, 300 - ph - 16); x.lineTo(px + 20, 300 - ph - 10); x.fill(); }
  }
  // a toppled lintel and a half-sunk torii
  x.save(); x.translate(470, 112); x.rotate(0.12); x.fillStyle = col; x.fillRect(-70, 0, 140, 14); x.restore();
  torii(x, 300, 300, 150, 110, '#3a1a2a', '#1e0c16');
  floor(x, 300, '#3a3c58', '#181a2c', '#5a5c7c');
  // a cracked grand stair
  x.strokeStyle = 'rgba(200,210,255,.12)'; x.lineWidth = 2;
  for (let k = 0; k < 6; k++) { const yy = 330 + k * 30, ww = 200 + k * 60; x.beginPath(); x.moveTo(480 - ww, yy); x.lineTo(480 + ww, yy); x.stroke(); }
  x.strokeStyle = 'rgba(10,10,20,.6)'; x.lineWidth = 2;
  const r = seeded(213);
  for (let i = 0; i < 7; i++) { let cx = r() * W, cy = 320 + r() * 200; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 4; k++) { cx += (r() - 0.5) * 50; cy += r() * 18; x.lineTo(cx, cy); } x.stroke(); }
  rocks(x, 214, 380, 530, '#2e3048', 9, 24);
  glow(x, 480, 420, 260, '#8a9aff', 0.12);
  for (let i = 0; i < 40; i++) { const mx = r() * W, my = 120 + r() * 380; glow(x, mx, my, 6 + r() * 6, '#c8d4ff', 0.5); }
};

// ---------------------------------------------------------------- cache
const cache = new Map<string, HTMLCanvasElement>();
let cacheScale = 0;
/**
 * The painted background, colour graded: a little less saturated, darker at the top, the bottom
 * and the edges, so the characters stand out. `k` is how strong (1 for battles, less for menus).
 */
const graded = new Map<string, HTMLCanvasElement>();
export function gradedBackground(name: string, k: number, scale = 1) {
  const key = `${name}@${scale}@${k}`;
  let g = graded.get(key);
  if (!g) {
    const src = background(name, scale);
    const [cv, x] = canvas(src.width, src.height); g = cv;
    x.filter = `saturate(${1 - 0.22 * k}) contrast(${1 + 0.08 * k}) brightness(${1 - 0.08 * k})`; x.drawImage(src, 0, 0); x.filter = 'none';
    x.scale(src.width / W, src.height / H);
    const t = x.createLinearGradient(0, 0, 0, H);
    t.addColorStop(0, `rgba(8,10,16,${0.42 * k})`); t.addColorStop(0.42, 'rgba(8,10,16,0)'); t.addColorStop(0.74, 'rgba(0,0,0,0)'); t.addColorStop(1, `rgba(0,0,0,${0.38 * k})`);
    x.fillStyle = t; x.fillRect(0, 0, W, H);
    const v = x.createRadialGradient(W / 2, H * 0.61, H * 0.4, W / 2, H * 0.56, W * 0.67);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${0.5 * k})`);
    x.fillStyle = v; x.fillRect(0, 0, W, H);
    if (graded.size > 4) graded.delete(graded.keys().next().value!);
    graded.set(key, g);
  }
  return g;
}

/** The painted background `name`, at `scale` device pixels per unit. Unknown names fall back to the training ground. */
export function background(name: string, scale = 1) {
  if (!P[name]) name = 'training';
  if (scale !== cacheScale) { cache.clear(); cacheScale = scale; }
  let c = cache.get(name);
  if (!c) {
    const [cv, x] = canvas(W * scale, H * scale); x.scale(scale, scale); P[name]!(x); c = cv;
    if (cache.size > 4) cache.delete(cache.keys().next().value!);
    cache.set(name, c);
  }
  return c;
}
export const BACKGROUNDS = Object.keys(P);
export const villageMode = (d = new Date()) => { const h = d.getHours(); return h >= 19 || h < 6 ? 'night' : (h >= 17 ? 'dusk' : 'day'); };
/** Clickable village buildings (960 x 540 units). */
export const SPOTS: Record<string, { x: number; y: number; w: number; h: number; label: string }> = {
  shrine: { x: 44, y: 80, w: 160, h: 96, label: 'Moonwell Shrine' },
  academy: { x: 336, y: 112, w: 288, h: 188, label: 'Academy' },
  hall: { x: 660, y: 192, w: 180, h: 112, label: 'Mission Hall' },
  shop: { x: 28, y: 304, w: 180, h: 108, label: 'Smithy & Goods' },
  tailor: { x: 744, y: 340, w: 180, h: 104, label: 'Tailor' },
  petden: { x: 236, y: 392, w: 132, h: 84, label: 'Pet Den' },
  gate: { x: 416, y: 476, w: 144, h: 64, label: 'Village Gate' },
};
export { mix };
