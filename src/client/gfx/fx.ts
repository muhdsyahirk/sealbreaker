// ============================================================
// Battle effects: particles and the building blocks every jutsu animation is made of
// (slashes, orbs, bolts, explosions, waves, tornadoes...). Coordinates are stage units
// (480 x 270, drawn at 2x and screen sharpness). Same building blocks and timings as the
// original game; restyled with soft glowing particles and smooth shapes.
// Visual-only randomness (Math.random) never touches the battle rules.
// ============================================================
export type Cols = readonly string[];
const R = Math.random, TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Element colors (same palettes as the original game; animations pick colors by index). */
export const ELC: Record<string, Cols> = {
  fire: ['#ff6a2a', '#ffb03a', '#ffe06a', '#c83a1a'], water: ['#3fa7ff', '#8ad8ff', '#ffffff', '#2a70d0'], wind: ['#7be0a8', '#d8ffe8', '#ffffff', '#3aa070'],
  earth: ['#c99a5b', '#8a6438', '#e8c890', '#5a4028'], lightning: ['#ffe14d', '#ffffff', '#fff6a0', '#c8a020'], shadow: ['#8a5ad8', '#3a1a6a', '#d0b0ff', '#1b1426'],
  iron: ['#c8ced8', '#ffffff', '#8a90a0', '#5a6070'], lotus: ['#e0304a', '#ff8a9a', '#ffd0d8', '#5a0a18'], bond: ['#5ad8c0', '#c8fff0', '#ffffff', '#2a8a7a'], none: ['#ffffff', '#d8d8e0', '#a8a8b8'], heal: ['#5bd16b', '#c8ffd0', '#ffffff'],
};
export const SFX_EL: Record<string, string> = { fire: 'fire', water: 'water', wind: 'wind', earth: 'earth', lightning: 'lightning', shadow: 'shadow', iron: 'iron', lotus: 'fire', bond: 'wind', none: 'hit' };

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; size: number; g: number; glow: boolean; streak?: boolean }
/** Players who asked their device for less motion get no screen-wide flashes or focus lines. */
export const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** `calm`: no impact frames, focus lines or bright screen flashes (the device asks for it, or Settings turned flashes off). */
export const motion = { calm: REDUCED_MOTION };
interface Item { t0: number; ms: number; draw: (ctx: CanvasRenderingContext2D, p: number) => void; r: () => void; top: boolean }
export interface Actor { x: number; y: number; ox: number; oy: number; h: number; w: number; draw?: (ctx: CanvasRenderingContext2D, x: number, y: number, alpha: number) => void }

export class FX {
  parts: Particle[] = [];
  items: Item[] = [];
  time = 0;
  /** Battle speed: effects run `speed` times faster. */
  speed = 1;
  T = (ms: number) => ms / this.speed;

  p(x: number, y: number, vx: number, vy: number, life: number, c: string, size = 2, g = 0, glow = true) {
    this.parts.push({ x, y, vx, vy, life, max: life, c, size, g, glow });
  }
  burst(x: number, y: number, cols: Cols, n = 16, spd = 1.6, life = 520, g = 0.03, size = 2) {
    for (let i = 0; i < n; i++) { const a = R() * TAU, v = spd * (0.4 + R()); this.p(x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.6 + R() * 0.4), cols[i % cols.length]!, size, g); }
    // and sharp streaks of light flying out of the hit
    if (size <= 3) this.sparks(x, y, cols, Math.ceil(n * 0.6), spd * 1.7, life * 0.55);
  }
  /** Fast thin streaks of light (drawn stretched along their motion). */
  sparks(x: number, y: number, cols: Cols, n = 10, spd = 2.6, life = 260) {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, v = spd * (0.5 + R());
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, life: life * (0.6 + R() * 0.6), max: life, c: cols[i % cols.length]!, size: 1.2 + R(), g: 0.02, glow: true, streak: true });
    }
  }
  /** A glowing circle of chakra on the ground, turning, with marks between its rings. */
  sigil(x: number, y: number, col: string, ms = 700, r = 22) {
    return this.add(ms, (ctx, p) => {
      const a = p < 0.2 ? p / 0.2 : p > 0.7 ? (1 - p) / 0.3 : 1, k = 0.7 + 0.3 * ease(Math.min(1, p * 2)), rr = r * k, ry = 0.3, spin = p * 2.4;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.9; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 6;
      ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * ry, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(x, y, rr * 0.78, rr * 0.78 * ry, 0, 0, TAU); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const t = spin + i / 16 * TAU, c = Math.cos(t), s = Math.sin(t); ctx.moveTo(x + c * rr * 0.8, y + s * rr * 0.8 * ry); ctx.lineTo(x + c * rr * 0.97, y + s * rr * 0.97 * ry); }
      for (let j = 0; j < 2; j++) for (let i = 0; i <= 3; i++) { const t = -spin * 1.3 + j * Math.PI / 3 + i / 3 * TAU, c = Math.cos(t), s = Math.sin(t); if (i) ctx.lineTo(x + c * rr * 0.74, y + s * rr * 0.74 * ry); else ctx.moveTo(x + c * rr * 0.74, y + s * rr * 0.74 * ry); }
      ctx.stroke();
      softGlow(ctx, x, y, rr * 0.9, col, 0.22 * a);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    });
  }
  /** Manga focus lines rushing in from the edges of the screen toward (x, y). */
  focus(x: number, y: number, ms = 500, col = '#ffffff') {
    if (motion.calm) return Promise.resolve();
    let seed: number[] = [], at = -1;
    return this.add(ms, (ctx, p) => {
      if (at < 0 || this.time - at > 45) { at = this.time; seed = Array.from({ length: 64 }, () => R()); }
      const a = p < 0.15 ? p / 0.15 : 1 - Math.max(0, (p - 0.6) / 0.4);
      ctx.globalAlpha = 0.55 * a; ctx.fillStyle = col;
      for (let i = 0; i < 64; i++) {
        const t = i / 64 * TAU + seed[i]! * 0.08, r0 = 120 + seed[(i + 7) % 64]! * 70, w = 0.004 + seed[(i + 13) % 64]! * 0.012, R1 = 420;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(t) * r0, y + Math.sin(t) * r0 * 0.75);
        ctx.lineTo(x + Math.cos(t - w) * R1, y + Math.sin(t - w) * R1); ctx.lineTo(x + Math.cos(t + w) * R1, y + Math.sin(t + w) * R1); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }, true);
  }
  rise(x: number, y: number, cols: Cols, n = 14, w = 26) {
    for (let i = 0; i < n; i++) this.p(x + (R() - 0.5) * w, y - R() * 30, (R() - 0.5) * 0.2, -0.5 - R() * 0.8, 700 + R() * 300, cols[i % cols.length]!, 2, 0);
  }
  fall(x: number, y: number, cols: Cols, n = 14, w = 30) {
    for (let i = 0; i < n; i++) this.p(x + (R() - 0.5) * w, y - 60 - R() * 40, 0, 1.4 + R(), 600, cols[i % cols.length]!, 1.5, 0.02);
  }
  add(ms: number, draw: Item['draw'], top = false) {
    return new Promise<void>(r => this.items.push({ t0: this.time, ms: this.T(ms), draw, r, top }));
  }
  bolt(x0: number, y0: number, x1: number, y1: number, col = '#ffe14d', ms = 220, w = 2) {
    const pts: [number, number][] = [], n = 9;
    for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? 1 : 0; pts.push([x0 + (x1 - x0) * t + j * (R() - 0.5) * 14, y0 + (y1 - y0) * t + j * (R() - 0.5) * 14]); }
    return this.add(ms, (ctx, p) => {
      ctx.globalAlpha = 1 - p * 0.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.strokeStyle = col; ctx.lineWidth = w + 2; ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.8, w - 1); ctx.stroke(); ctx.globalAlpha = 1;
    });
  }
  /** A crescent cut that sweeps open: thick in the middle, sharp at both ends. */
  slash(x: number, y: number, col = '#ffffff', r = 16, dir = 1, ms = 220) {
    return this.add(ms, (ctx, p) => {
      const a0 = dir > 0 ? -2.4 : -0.7, sweep = 1.7 * dir * Math.min(1, p * 2.2);
      crescent(ctx, x, y, r, a0, a0 + sweep, 3.6 * (1 - p * 0.5), col, 1 - p);
      ctx.globalCompositeOperation = 'lighter';
      crescent(ctx, x, y, r, a0 + 0.12 * dir, a0 + sweep - 0.08 * dir, 1.3 * (1 - p), '#ffffff', 1 - p);
      crescent(ctx, x, y, r * 1.25, a0 + 0.3 * dir, a0 + sweep * 0.85, 0.8 * (1 - p), col, 0.6 * (1 - p));
      ctx.globalCompositeOperation = 'source-over';
    });
  }
  ring(x: number, y: number, col: string, r0 = 4, r1 = 30, ms = 420, ry = 0.45) {
    return this.add(ms, (ctx, p) => {
      const r = r0 + (r1 - r0) * ease(p);
      ctx.globalAlpha = 1 - p; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.lineWidth = 2.4 * (1 - p * 0.5);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * ry, 0, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    });
  }
  pillar(x: number, y: number, cols: Cols, w = 16, h = 90, ms = 500) {
    return this.add(ms, (ctx, p) => {
      const a = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8, ww = w * (0.5 + 0.5 * Math.sin(Math.min(1, p * 3) * 1.57));
      const g = ctx.createLinearGradient(x - ww / 2, 0, x + ww / 2, 0);
      g.addColorStop(0, rgbaHex(cols[0]!, 0)); g.addColorStop(0.3, cols[0]!); g.addColorStop(0.5, cols[1] || '#ffffff'); g.addColorStop(0.7, cols[0]!); g.addColorStop(1, rgbaHex(cols[0]!, 0));
      ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - ww / 2, y - h, ww, h);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      if (R() < 0.6) this.p(x + (R() - 0.5) * w, y - R() * h, 0, -0.8, 400, cols[0]!, 2, 0);
    });
  }
  sweep(x0: number, x1: number, yTop: number, yBot: number, cols: Cols, ms = 520) {
    return this.add(ms, (_ctx, p) => {
      const x = x0 + (x1 - x0) * p;
      for (let i = 0; i < 5; i++) this.p(x + (R() - 0.5) * 10, yTop + R() * (yBot - yTop), (x1 > x0 ? 1 : -1) * (0.6 + R()), -0.3 - R() * 0.4, 380, cols[Math.floor(R() * cols.length)]!, 2, 0);
    });
  }
  swirl(x: number, y: number, cols: Cols, r = 22, ms = 600) {
    return this.add(ms, (ctx, p) => {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const a = p * 14 + i * 1.57, rr = r * (1 - p * 0.6); dot(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6, 2.2, cols[i % cols.length]!, 1 - p * 0.5); }
      ctx.globalCompositeOperation = 'source-over';
    });
  }
  crescent(x0: number, x1: number, y: number, cols: Cols, ms = 560) {
    return this.add(ms, (ctx, p) => {
      const x = x0 + (x1 - x0) * p;
      crescent(ctx, x, y, 40, -1.2, 1.2, 6, cols[0]!, 1 - p * 0.3);
      for (let i = 0; i < 3; i++) { const a = -1.2 + R() * 2.4; this.p(x + Math.cos(a) * 40, y + Math.sin(a) * 40, -0.5, 0, 300, cols[i % cols.length]!, 2, 0); }
    });
  }
  glow(x: number, y: number, col: string, r = 16, ms = 400) {
    return this.add(ms, (ctx, p) => softGlow(ctx, x, y, r * (0.8 + p * 0.4), col, 0.9 * (1 - p)));
  }
  /** Particles rush into the caster's hands. */
  charge(x: number, y: number, cols: Cols, ms = 380) {
    const life = this.T(ms);
    for (let i = 0; i < 16; i++) { const a = R() * TAU, r = 22 + R() * 16, l = life * (0.75 + R() * 0.25); this.p(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, -Math.cos(a) * r / (l / 16), -Math.sin(a) * r * 0.7 / (l / 16), l, cols[i % cols.length]!, 2, 0); }
    return this.glow(x, y, cols[0]!, 12, ms);
  }
  /** Chips fly in and lock together. */
  converge(x: number, y: number, cols: Cols, ms = 400) {
    const life = this.T(ms * 0.6);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = 30; this.p(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, -Math.cos(a) * r / (life / 16), -Math.sin(a) * r * 0.8 / (life / 16), life, cols[i % cols.length]!, 3, 0, false); }
    return this.glow(x, y, cols[0]!, 10, ms);
  }
  /** A glowing projectile with a trail. */
  orb(x0: number, y0: number, x1: number, y1: number, o: { ms?: number; cols?: Cols; size?: number; arc?: number; trail?: number; accel?: boolean; rise?: number } = {}) {
    const ms = o.ms || 320, cols = o.cols || ['#fff'], size = o.size || 5, arc = o.arc || 0, trail = o.trail == null ? 1 : o.trail;
    return this.add(ms, (ctx, p) => {
      const e = o.accel ? p * p : p * p * (3 - 2 * p);
      const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(p * Math.PI) * arc, r = size / 2;
      softGlow(ctx, x, y, r * 2.6, cols[0]!, 0.7);
      ctx.fillStyle = cols[0]!; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = cols[1] || '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, Math.max(0.8, r * 0.5), 0, TAU); ctx.fill();
      for (let i = 0; i < 2; i++) if (R() < trail) this.p(x + (R() - 0.5) * size, y + (R() - 0.5) * size, (R() - 0.5) * 0.4, (R() - 0.5) * 0.4 - (o.rise || 0), 300, cols[Math.floor(R() * cols.length)]!, Math.max(1.5, size * 0.4), 0);
    });
  }
  /** Shockwave, flash and burst (plus flying debris or rising smoke). */
  explode(x: number, y: number, cols: Cols, r = 16, o: { n?: number; spd?: number; life?: number; g?: number; size?: number; debris?: Cols; smoke?: boolean } = {}) {
    this.ring(x, y, cols[0]!, 3, r * 1.5, 380, 0.6);
    this.glow(x, y, cols[1] || cols[0]!, r * 1.3, 260);
    this.burst(x, y, cols, o.n || 18, o.spd || 1.7, o.life || 500, o.g == null ? 0.04 : o.g, o.size || 2);
    if (o.debris) for (let i = 0; i < 8; i++) this.p(x, y, (R() - 0.5) * 3, -1.4 - R() * 1.8, 700, o.debris[i % o.debris.length]!, 3, 0.12, false);
    if (o.smoke) for (let i = 0; i < 7; i++) this.p(x + (R() - 0.5) * 16, y - R() * 8, (R() - 0.5) * 0.3, -0.25 - R() * 0.35, 900, R() < 0.5 ? '#4a4048' : '#6a6068', 5, 0, false);
  }
  splash(x: number, y: number, cols: Cols) {
    for (let i = 0; i < 16; i++) { const a = -Math.PI * R(); this.p(x, y, Math.cos(a) * (1 + R() * 1.5), Math.sin(a) * (1.2 + R() * 1.6), 600, cols[i % cols.length]!, 2, 0.08); }
    this.ring(x, y + 10, cols[1] || cols[0]!, 3, 24, 400, 0.4);
  }
  /** A quick cut that draws itself, then fades. */
  line(x0: number, y0: number, x1: number, y1: number, col: string, ms = 200) {
    return this.add(ms, (ctx, p) => {
      const q = Math.min(1, p * 3), ex = x0 + (x1 - x0) * q, ey = y0 + (y1 - y0) * q;
      const nx = -(ey - y0), ny = ex - x0, l = Math.hypot(nx, ny) || 1, w = 1.8 * (1 - p * 0.5);
      ctx.globalAlpha = 1 - p; ctx.shadowColor = col; ctx.shadowBlur = 6;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo((x0 + ex) / 2 + nx / l * w, (y0 + ey) / 2 + ny / l * w); ctx.lineTo(ex, ey); ctx.lineTo((x0 + ex) / 2 - nx / l * w, (y0 + ey) / 2 - ny / l * w); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke(); ctx.globalAlpha = 1;
    });
  }
  /** A snapping bite. */
  jaws(x: number, y: number, col: string, ms = 220) {
    return this.add(ms, (ctx, p) => {
      const g = 12 * (1 - Math.min(1, p * 2.2));
      ctx.globalAlpha = 1 - p * 0.7; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y - g + 10, 12, Math.PI + 0.35, -0.35); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y + g - 10, 12, 0.35, Math.PI - 0.35); ctx.stroke();
      ctx.fillStyle = '#fff';
      for (let i = -1; i <= 1; i++) { tri(ctx, x + i * 6, y - g - 2, 2, 5); tri(ctx, x + i * 6, y + g + 2, 2, -5); }
      ctx.globalAlpha = 1;
    });
  }
  /** Energy streaming off a running fighter. */
  trail(u: Actor, cols: Cols, ms = 200) {
    return this.add(ms, () => { for (let i = 0; i < 2; i++) this.p(u.x + u.ox + (R() - 0.5) * 10, u.y + u.oy - 10 - R() * 30, 0, -0.2, 260, cols[Math.floor(R() * cols.length)]!, 2, 0); });
  }
  /** Crackling electricity around a point. */
  sparkle(x: number, y: number, cols: Cols, ms = 300) {
    return this.add(ms, (ctx, p) => {
      ctx.strokeStyle = cols[0]!; ctx.lineWidth = 1.2; ctx.globalAlpha = 1 - p * 0.5; ctx.shadowColor = cols[0]!; ctx.shadowBlur = 5;
      for (let k = 0; k < 2; k++) {
        const a = R() * TAU, r = 8 + R() * 10; let px = x + Math.cos(a) * 4, py = y + Math.sin(a) * 4;
        ctx.beginPath(); ctx.moveTo(px, py);
        for (let i = 0; i < 3; i++) { px += Math.cos(a) * r / 3 + (R() - 0.5) * 6; py += Math.sin(a) * r / 3 + (R() - 0.5) * 6; ctx.lineTo(px, py); }
        ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      if (R() < 0.5) this.p(x + (R() - 0.5) * 20, y + (R() - 0.5) * 20, 0, 0, 160, cols[1] || '#fff', 1.5, 0);
    });
  }
  shadowGrow(x: number, y: number, r: number, ms: number) {
    return this.add(ms, (ctx, p) => { const k = 0.3 + 0.7 * p; ctx.globalAlpha = 0.45 * p; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y, r * k, r * 0.25 * k, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; });
  }
  /** One giant cut across the whole battlefield. */
  screenSlash(dir: number, ms = 260) {
    const x0 = dir > 0 ? 200 : 280, y0 = 20, x1 = dir > 0 ? 470 : 10, y1 = 240;
    return this.add(ms, (ctx, p) => {
      const q = Math.min(1, p * 2.5), ex = x0 + (x1 - x0) * q, ey = y0 + (y1 - y0) * q, w = 2 + 4 * Math.sin(p * Math.PI);
      const nx = -(ey - y0), ny = ex - x0, l = Math.hypot(nx, ny) || 1;
      ctx.globalAlpha = p > 0.6 ? (1 - p) / 0.4 : 1; ctx.shadowColor = '#7affc0'; ctx.shadowBlur = 12; ctx.fillStyle = '#d8ffe8';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo((x0 + ex) / 2 + nx / l * w, (y0 + ey) / 2 + ny / l * w); ctx.lineTo(ex, ey); ctx.lineTo((x0 + ex) / 2 - nx / l * w, (y0 + ey) / 2 - ny / l * w); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }, true);
  }
  /** A flying crescent of wind. */
  blade(x0: number, y0: number, x1: number, y1: number, cols: Cols, ms = 220) {
    const dir = Math.sign(x1 - x0) || 1, c = dir > 0 ? 0 : Math.PI;
    return this.add(ms, (ctx, p) => {
      const x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p;
      crescent(ctx, x - dir * 6, y, 10, c - 1.1, c + 1.1, 3, cols[0]!, 1);
      if (R() < 0.8) this.p(x - dir * 6, y + (R() - 0.5) * 18, -dir * 0.6, 0, 220, cols[Math.floor(R() * cols.length)]!, 1.5, 0);
    });
  }
  tornado(x0: number, x1: number, yBase: number, cols: Cols, ms = 600, h = 50) {
    return this.add(ms, (ctx, p) => {
      const x = x0 + (x1 - x0) * Math.min(1, p * 1.4), a = p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1;
      const wob = (t: number) => Math.sin(this.time / 70 + t * 5) * 4 * t;
      // a see-through funnel of air, brighter down its middle
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
      const g = ctx.createLinearGradient(x - 22, 0, x + 22, 0);
      g.addColorStop(0, rgbaHex(cols[0]!, 0)); g.addColorStop(0.3, rgbaHex(cols[0]!, 0.2)); g.addColorStop(0.5, rgbaHex(cols[1] || '#fff', 0.34)); g.addColorStop(0.7, rgbaHex(cols[0]!, 0.2)); g.addColorStop(1, rgbaHex(cols[0]!, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 4, yBase);
      for (let i = 0; i <= 10; i++) { const t = i / 10; ctx.lineTo(x + wob(t) - (4 + t * 18), yBase - t * h); }
      for (let i = 10; i >= 0; i--) { const t = i / 10; ctx.lineTo(x + wob(t) + (4 + t * 18), yBase - t * h); }
      ctx.closePath(); ctx.fill();
      // streaks of wind spiralling up it
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const t = (i / 16 + this.time / 520) % 1, y = yBase - t * h, rw = 4 + t * 18, an = this.time / 55 + i * 2.3;
        ctx.globalAlpha = a * 0.75 * Math.sin(t * Math.PI); ctx.strokeStyle = i % 3 ? (cols[1] || '#fff') : '#ffffff'; ctx.lineWidth = 0.6 + t;
        ctx.beginPath(); ctx.ellipse(x + wob(t), y, rw, rw * 0.26, 0, an, an + 1.5); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      if (R() < 0.7) this.p(x + (R() - 0.5) * 26, yBase - R() * 4, (R() - 0.5) * 1.6, -0.3 - R() * 0.4, 420, R() < 0.5 ? '#8a7a68' : '#a89a88', 4, 0, false);
      if (R() < 0.6) this.parts.push({ x: x + (R() - 0.5) * 30, y: yBase - R() * h, vx: (R() - 0.5) * 2.4, vy: -1.4 - R(), life: 260, max: 260, c: cols[Math.floor(R() * cols.length)]!, size: 1.1, g: 0, glow: true, streak: true });
    });
  }
  /** A crashing tidal wave: layers of see-through water, flow lines inside, foam and spray on the crest. */
  waveWall(x0: number, x1: number, yBase: number, h: number, cols: Cols, ms = 700) {
    const dir = Math.sign(x1 - x0) || 1, N = 40, len = 130, deep = cols[3] || '#1a4a90';
    // steep front, long sloping back; `ph` ripples each layer differently
    const prof = (t: number, ph: number) => (t < 0.16 ? Math.sin(t / 0.16 * Math.PI / 2) : Math.pow(1 - (t - 0.16) / 0.84, 1.3)) * (0.9 + 0.1 * Math.sin(this.time / 90 + t * 14 + ph));
    return this.add(ms, (ctx, p) => {
      const x = x0 + (x1 - x0) * p, fade = p > 0.82 ? (1 - p) / 0.18 : p < 0.08 ? p / 0.08 : 1;
      const line = (k: number, ph: number, off: number, upto = 1) => { for (let i = 0; i <= N * upto; i++) { const t = i / N, px = x + off - dir * t * len * k, py = yBase - h * k * prof(t, ph); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } };
      for (let layer = 0; layer < 3; layer++) {
        const k = 1 - layer * 0.2, ph = layer * 1.9, off = -dir * layer * 12;
        const g = ctx.createLinearGradient(0, yBase - h * k, 0, yBase);
        g.addColorStop(0, rgbaHex(cols[1] || '#ffffff', 0.7)); g.addColorStop(0.3, rgbaHex(cols[0]!, 0.6)); g.addColorStop(1, rgbaHex(deep, 0.5));
        ctx.globalCompositeOperation = layer ? 'lighter' : 'source-over'; ctx.globalAlpha = fade * (layer ? 0.45 : 0.8);
        ctx.fillStyle = g; ctx.beginPath(); line(k, ph, off); ctx.lineTo(x + off - dir * len * k, yBase); ctx.lineTo(x + off, yBase); ctx.closePath(); ctx.fill();
      }
      // flow lines and the foam crest
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let j = 0; j < 4; j++) { ctx.globalAlpha = fade * 0.35; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.7; ctx.beginPath(); line(0.35 + j * 0.15, j * 2.2, -dir * (6 + j * 5), 0.8); ctx.stroke(); }
      ctx.globalAlpha = fade; ctx.shadowColor = cols[1] || '#fff'; ctx.shadowBlur = 6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.beginPath(); line(1, 0, 0, 0.45); ctx.stroke(); ctx.shadowBlur = 0;
      // the curl at the front
      const cx = x - dir * 4, cy = yBase - h * 0.9;
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(cx, cy, 7, 6, 0, dir > 0 ? -2.4 : -0.7, dir > 0 ? 0.9 : 3.9); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) this.p(x + (R() - 0.5) * 6, yBase - h * (0.5 + R() * 0.5), dir * (0.6 + R()), -1 - R(), 520, R() < 0.6 ? '#ffffff' : cols[1]!, 1.8, 0.07);
      if (R() < 0.7) this.parts.push({ x: x + dir * 2, y: yBase - h * R(), vx: dir * (1.5 + R() * 1.5), vy: -0.6 - R(), life: 240, max: 240, c: '#ffffff', size: 1, g: 0.05, glow: true, streak: true });
    });
  }
  /** A serpent of fire sweeping across the field. */
  dragon(x0: number, x1: number, yMid: number, cols: Cols, ms = 900) {
    const hist: [number, number][] = [], dir = Math.sign(x1 - x0) || 1;
    return this.add(ms, (ctx, p) => {
      const x = x0 + (x1 - x0) * p, y = yMid + Math.sin(p * 9) * 26;
      hist.unshift([x, y]); if (hist.length > 44) hist.pop();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = hist.length - 1; i >= 0; i -= 2) { const [hx, hy] = hist[i]!, r = (1 - i / 44) * 10 + 2; softGlow(ctx, hx, hy, r * 1.8, cols[(i >> 1) % 3]!, 0.8); }
      ctx.globalCompositeOperation = 'source-over';
      // head: a skull of fire, open jaws and swept-back horns, all light
      ctx.globalCompositeOperation = 'lighter';
      softGlow(ctx, x, y, 24, cols[0]!, 0.85); softGlow(ctx, x + dir * 5, y, 12, cols[2] || '#ffe06a', 0.9);
      ctx.fillStyle = rgbaHex(cols[1] || '#ffb03a', 0.95);
      ctx.beginPath(); ctx.moveTo(x - dir * 6, y - 2); ctx.quadraticCurveTo(x + dir * 10, y - 13, x + dir * 24, y - 4); ctx.quadraticCurveTo(x + dir * 9, y - 4, x - dir * 6, y + 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - dir * 6, y + 2); ctx.quadraticCurveTo(x + dir * 10, y + 11, x + dir * 19, y + 7); ctx.quadraticCurveTo(x + dir * 7, y + 4, x - dir * 6, y + 2); ctx.fill();
      ctx.fillStyle = rgbaHex(cols[0]!, 0.9);
      for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(x - dir * 2, y - 5 - k * 2); ctx.quadraticCurveTo(x - dir * 12, y - 16 - k * 4, x - dir * (24 + k * 6), y - 18 - k * 8); ctx.quadraticCurveTo(x - dir * 11, y - 9 - k * 2, x - dir * 4, y - 2); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x + dir * 8, y - 5, 2.6, 0.9, dir * -0.25, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) this.p(x + (R() - 0.5) * 16, y + (R() - 0.5) * 16, -dir * R(), -0.4 - R() * 0.6, 500, cols[Math.floor(R() * cols.length)]!, 2.5, 0);
    });
  }
  /** Stone spikes burst out of the ground. */
  spikes(x: number, y: number, cols: Cols, ms = 500, h = 30, n = 5) {
    const sp = Array.from({ length: n }, (_, i) => ({ dx: (i - (n - 1) / 2) * 9 + (R() - 0.5) * 4, hh: h * (0.6 + R() * 0.5), d: R() * 0.25 }));
    return this.add(ms, (ctx, p) => {
      const out = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
      for (const s of sp) {
        const grow = clamp((p - s.d) / 0.22, 0, 1), hh = s.hh * (grow < 1 ? ease(grow) : 1) * out; if (hh < 1) continue;
        if (grow < 1 && R() < 0.5) this.p(x + s.dx + (R() - 0.5) * 8, y - 1, (R() - 0.5) * 1.2, -0.4 - R() * 0.6, 420, R() < 0.5 ? '#6a5a4a' : '#8a7a68', 4, 0.01, false);
        const bx = x + s.dx, lean = s.dx * 0.12, tip = [bx + lean, y - hh] as const;
        // dark side, lit side, and a bright edge where they meet
        ctx.fillStyle = cols[3] || '#5a4028'; ctx.beginPath(); ctx.moveTo(bx - 4.5, y); ctx.lineTo(tip[0], tip[1]); ctx.lineTo(bx + 4.5, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = cols[0]!; ctx.beginPath(); ctx.moveTo(bx - 4.5, y); ctx.lineTo(tip[0], tip[1]); ctx.lineTo(bx + 0.6, y); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = cols[2] || '#e8c890'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(bx + 0.6, y); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
      }
    });
  }
  /** The ground splits open. */
  cracks(x: number, y: number, col: string, ms = 600, len = 40) {
    const lines = Array.from({ length: 5 }, () => {
      const a = R() * TAU, pts: [number, number][] = [[0, 0]]; let cx = 0, cy = 0;
      for (let i = 0; i < 4; i++) { cx += Math.cos(a + (R() - 0.5)) * len / 4; cy += Math.sin(a + (R() - 0.5)) * len / 4 * 0.3; pts.push([cx, cy]); }
      return pts;
    });
    return this.add(ms, (ctx, p) => {
      ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      for (const l of lines) { ctx.beginPath(); l.slice(0, Math.max(2, Math.ceil(l.length * Math.min(1, p * 2.5)))).forEach(([dx, dy], i) => i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
  }
  /** A wobbling sphere of water. */
  bubble(x: number, y: number, r: number, cols: Cols, ms = 600) {
    return this.add(ms, (ctx, p) => {
      const a = p > 0.75 ? (1 - p) / 0.25 : 1, rr = r * Math.min(1, p * 3) * (1 + 0.06 * Math.sin(this.time / 60));
      const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.3, rr * 0.1, x, y, rr);
      g.addColorStop(0, rgbaHex(cols[1] || '#ffffff', 0.25)); g.addColorStop(0.8, rgbaHex(cols[0]!, 0.3)); g.addColorStop(1, rgbaHex(cols[0]!, 0.55));
      ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.95, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = cols[1] || '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rr * 0.75, -2.6, -1.9); ctx.stroke();
      ctx.globalAlpha = 1;
      if (p > 0.75 && R() < 0.5) this.p(x + (R() - 0.5) * r * 2, y + (R() - 0.5) * r * 2, R() - 0.5, R() - 0.5, 300, cols[1]!, 2, 0.05);
    });
  }
  /** A whirlpool spinning on the ground. */
  whirl(x: number, y: number, cols: Cols, r = 30, ms = 700) {
    return this.add(ms, (ctx, p) => {
      ctx.globalAlpha = p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const rr = r * (1 - i * 0.22), off = this.time / 90 * (1 + i * 0.4); ctx.strokeStyle = cols[i % cols.length]!; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.3, 0, off, off + 4); ctx.stroke(); }
      ctx.globalAlpha = 1;
      if (R() < 0.8) { const an = R() * TAU; this.p(x + Math.cos(an) * r, y + Math.sin(an) * r * 0.3, -Math.cos(an) * 0.6, -0.6 - R() * 0.6, 500, cols[Math.floor(R() * cols.length)]!, 2, 0); }
    });
  }
  /** A dark storm cloud gathers overhead. */
  cloud(x: number, y: number, w: number, ms = 700) {
    const blobs = Array.from({ length: 7 }, (_, i) => ({ dx: -w / 2 + i * w / 6 + (R() - 0.5) * 4, dy: (i % 2) * 3 + (R() - 0.5) * 3, r: 11 + (i % 3) * 3 + R() * 3 }));
    return this.add(ms, (ctx, p) => {
      const a = 0.95 * (p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1), drift = Math.sin(this.time / 400) * 2;
      for (const b of blobs) {
        const bx = x + b.dx + drift, by = y + b.dy, g = ctx.createRadialGradient(bx, by, 0, bx, by, b.r);
        g.addColorStop(0, `rgba(34,40,58,${0.9 * a})`); g.addColorStop(0.65, `rgba(40,46,66,${0.65 * a})`); g.addColorStop(1, 'rgba(40,46,66,0)');
        ctx.fillStyle = g; ctx.fillRect(bx - b.r, by - b.r, b.r * 2, b.r * 2);
      }
      for (const b of blobs) { const bx = x + b.dx + drift, by = y + b.dy - b.r * 0.45; softGlow(ctx, bx, by, b.r * 0.6, '#8a98b8', 0.22 * a); }
    });
  }
  rain(x: number, y: number, w: number, cols: Cols, ms = 600) {
    return this.add(ms, () => { for (let i = 0; i < 4; i++) this.parts.push({ x: x + (R() - 0.5) * w, y, vx: -0.4, vy: 4 + R() * 1.5, life: 300, max: 300, c: cols[i % 2]!, size: 0.9, g: 0.04, glow: true, streak: true }); });
  }
  /** A slab of stone shoots up out of the ground. */
  wallRise(x: number, yBot: number, h: number, cols: Cols, ms = 900) {
    const jag = Array.from({ length: 6 }, () => (R() - 0.5) * 6);
    return this.add(ms, (ctx, p) => {
      const hh = h * ease(Math.min(1, p * 4)), w = 26, l = x - w / 2, top = yBot - hh;
      ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
      const g = ctx.createLinearGradient(l, 0, l + w, 0);
      g.addColorStop(0, cols[3] || '#5a4028'); g.addColorStop(0.55, cols[0]!); g.addColorStop(1, cols[2] || '#e8c890');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(l, yBot);
      for (let i = 0; i < 6; i++) ctx.lineTo(l + i * w / 5, top + 3 + jag[i]!);
      ctx.lineTo(l + w, yBot); ctx.closePath(); ctx.fill();
      // layers in the rock, a crack, and the lit top edge
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1;
      for (let yy = yBot - 7; yy > top; yy -= 9) { ctx.beginPath(); ctx.moveTo(l, yy); ctx.lineTo(l + w, yy - 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(x - 2, top + 6); ctx.lineTo(x + 2, top + hh * 0.35); ctx.lineTo(x - 1, top + hh * 0.6); ctx.stroke();
      const sh = ctx.createLinearGradient(0, yBot - 12, 0, yBot); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = sh; ctx.fillRect(l, yBot - 12, w, 12);
      ctx.restore();
      ctx.strokeStyle = cols[2] || '#e8c890'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 6; i++) { const px = l + i * w / 5, py = top + 3 + jag[i]!; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke();
      ctx.globalAlpha = 1;
      if (p < 0.3 && R() < 0.7) this.p(x + (R() - 0.5) * 30, yBot - 1, (R() - 0.5) * 1.6, -0.3 - R() * 0.5, 600, R() < 0.5 ? '#6a5a4a' : '#8a7a68', 5, 0, false);
      if (p < 0.25 && R() < 0.5) this.p(x + (R() - 0.5) * 20, yBot - hh, (R() - 0.5) * 2, -1 - R() * 1.5, 500, cols[3] || '#5a4028', 2.5, 0.12, false);
    });
  }
  /** Wind lines rushing past. */
  streaks(x0: number, x1: number, yTop: number, yBot: number, cols: Cols, ms = 500) {
    const L = Array.from({ length: 12 }, () => ({ y: yTop + R() * (yBot - yTop), d: R() * 0.5, len: 20 + R() * 30, c: cols[Math.floor(R() * cols.length)]! })), dir = Math.sign(x1 - x0) || 1;
    return this.add(ms, (ctx, p) => {
      for (const l of L) { const q = (p - l.d) / 0.5; if (q < 0 || q > 1) continue; const x = x0 + (x1 - x0) * q; ctx.globalAlpha = Math.sin(q * Math.PI); ctx.strokeStyle = l.c; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, l.y); ctx.lineTo(x - dir * l.len, l.y); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
  }
  /** Sound waves rolling outward. */
  arcwave(x: number, y: number, dir: number, cols: Cols, ms = 420, n = 3) {
    const c = dir > 0 ? 0 : Math.PI;
    return this.add(ms, (ctx, p) => {
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) { const q = p - i * 0.15; if (q <= 0) continue; ctx.globalAlpha = Math.max(0, 1 - q); ctx.strokeStyle = cols[i % cols.length]!; ctx.beginPath(); ctx.arc(x, y, 6 + q * 70, c - 0.6, c + 0.6); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
  }
  /** Energy hugging a fighter's body. */
  aura(u: Actor, cols: Cols, ms = 600) {
    return this.add(ms, (ctx, p) => {
      for (let i = 0; i < 3; i++) this.p(u.x + u.ox + (R() - 0.5) * u.w, u.y - R() * u.h, (R() - 0.5) * 0.2, -0.8 - R() * 0.8, 380, cols[Math.floor(R() * cols.length)]!, 2, 0);
      for (let i = 0; i < 2; i++) this.parts.push({ x: u.x + u.ox + (R() - 0.5) * u.w * 1.3, y: u.y - R() * u.h * 0.5, vx: (R() - 0.5) * 0.15, vy: -1.6 - R() * 1.4, life: 300, max: 300, c: cols[i % cols.length]!, size: 1.4, g: -0.01, glow: true, streak: true });
      softGlow(ctx, u.x + u.ox, u.y - u.h / 2, u.h * 0.7, cols[0]!, 0.35 * Math.sin(p * Math.PI));
    });
  }
  /** A dark afterimage of a fighter. */
  ghost(u: Actor, x: number, y: number, ms = 400, dx = 0) {
    return this.add(ms, (ctx, p) => { if (u.draw) u.draw(ctx, x + dx * Math.min(1, p * 3), y, 0.5 * (1 - p)); });
  }
  /** Billowing smoke that swells and drifts. */
  smog(x: number, y: number, w: number, h: number, cols: Cols, ms = 900) {
    const puffs = Array.from({ length: 9 }, () => ({ dx: (R() - 0.5) * w, dy: (R() - 0.5) * h, r: 6 + R() * 7, d: R() * 0.3, c: cols[Math.floor(R() * cols.length)]! }));
    return this.add(ms, (ctx, p) => {
      for (const f of puffs) { const q = clamp((p - f.d) / 0.35, 0, 1); if (!q) continue; ctx.globalAlpha = 0.75 * (p > 0.7 ? (1 - p) / 0.3 : 1); ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x + f.dx + p * 6, y + f.dy - p * 6, f.r * (0.5 + q * 0.8), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (R() < 0.5) this.p(x + (R() - 0.5) * w, y + (R() - 0.5) * h, 0, -0.5, 400, '#ff6a2a', 1.5, 0);
    });
  }
  /** A red "!" that pops up. */
  bang(x: number, y: number, ms = 600, k = 1) {
    return this.add(ms, (ctx, p) => {
      const s = k * (p < 0.15 ? p / 0.15 * 1.3 : p < 0.3 ? 1.3 - (p - 0.15) / 0.15 * 0.3 : 1);
      ctx.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1;
      ctx.font = `900 ${Math.round(22 * s)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#1e1620'; ctx.strokeText('!', x, y); ctx.fillStyle = '#ff5a4a'; ctx.fillText('!', x, y);
      ctx.globalAlpha = 1;
    }, true);
  }
  darken(ms: number, alpha = 0.55, col = '#05060f') {
    return this.add(ms, (ctx, p) => { ctx.globalAlpha = alpha * (p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1); ctx.fillStyle = col; ctx.fillRect(-50, -50, 580, 370); ctx.globalAlpha = 1; });
  }
  /** A stream that lashes out from the caster. */
  ribbon(x0: number, y0: number, x1: number, y1: number, cols: Cols, ms = 260, bend = 30, w = 4) {
    return this.add(ms, (ctx, p) => {
      const ext = Math.min(1, p * 1.6), cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - bend, n = 14;
      ctx.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const draw = (col: string, lw: number) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
        for (let i = 0; i <= n * ext; i++) { const t = i / n, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.stroke();
      };
      draw(cols[0]!, w + 2); draw(cols[1] || '#fff', Math.max(1, w - 2)); ctx.globalAlpha = 1;
    });
  }
  // ---------------------------------------------------------------- Chapter 2: ultimates and secret arts
  /** A small sun that swells and burns; `black` turns it into an eclipse: a dead black disc inside a blazing corona. */
  sun(x: number, y: number, r: number, cols: Cols, ms = 900, black = false) {
    return this.add(ms, (ctx, p) => {
      const grow = ease(Math.min(1, p / 0.45)), fade = p > 0.85 ? (1 - p) / 0.15 : 1, rr = r * grow * (1 + 0.04 * Math.sin(this.time / 40));
      ctx.globalCompositeOperation = 'lighter';
      softGlow(ctx, x, y, rr * 3.2, cols[0]!, 0.35 * fade); softGlow(ctx, x, y, rr * 1.8, cols[1] || cols[0]!, 0.6 * fade);
      // rays turning slowly around it
      ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = cols[2] || '#ffffff'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + this.time / 900, L = rr * (1.5 + 0.5 * Math.sin(this.time / 90 + i * 2)); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rr * 1.08, y + Math.sin(a) * rr * 1.08); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade;
      if (black) {
        ctx.fillStyle = '#050208'; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.shadowColor = cols[2] || '#ffffff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0;
      } else { ctx.globalCompositeOperation = 'lighter'; softGlow(ctx, x, y, rr, '#ffffff', 0.95 * fade); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (R() < 0.6) { const a = R() * TAU; this.p(x + Math.cos(a) * rr, y + Math.sin(a) * rr, Math.cos(a) * 0.6, Math.sin(a) * 0.6, 420, cols[Math.floor(R() * cols.length)]!, 1.8, 0); }
    }, true);
  }
  /** Flames that burn dark: black tongues with crimson edges. */
  blackFlame(x: number, yBase: number, w: number, h: number, ms = 800) {
    const tongues = Array.from({ length: 7 }, (_, i) => ({ dx: (i / 6 - 0.5) * w, ph: R() * TAU, hk: 0.6 + R() * 0.5 }));
    return this.add(ms, (ctx, p) => {
      const a = p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1;
      ctx.globalCompositeOperation = 'lighter'; softGlow(ctx, x, yBase - h * 0.4, w * 1.1, '#c02040', 0.45 * a); ctx.globalCompositeOperation = 'source-over';
      for (const [col, k, ol] of [['#c02040', 1.12, 0.9], ['#1a0408', 1, 0.95], ['#000000', 0.72, 1]] as const) {
        ctx.globalAlpha = a * ol; ctx.fillStyle = col;
        for (const t of tongues) {
          const fh = h * t.hk * k * (0.85 + 0.15 * Math.sin(this.time / 60 + t.ph)), sw = Math.sin(this.time / 110 + t.ph) * 5, bw = w / 5 * k;
          ctx.beginPath(); ctx.moveTo(x + t.dx - bw, yBase); ctx.quadraticCurveTo(x + t.dx - bw * 0.8 + sw * 0.5, yBase - fh * 0.5, x + t.dx + sw, yBase - fh);
          ctx.quadraticCurveTo(x + t.dx + bw * 0.8 + sw * 0.5, yBase - fh * 0.5, x + t.dx + bw, yBase); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (R() < 0.7) this.p(x + (R() - 0.5) * w, yBase - R() * h * 0.6, (R() - 0.5) * 0.3, -0.7 - R() * 0.6, 500, R() < 0.5 ? '#ff2a4a' : '#ff8a9a', 1.6, 0);
      if (R() < 0.5) this.p(x + (R() - 0.5) * w, yBase - R() * h, 0, -0.5, 600, '#120206', 3.5, 0, false);
    });
  }
  /** A storm of petals blowing across the field. */
  petalStorm(x0: number, x1: number, yTop: number, yBot: number, cols: Cols, ms = 1000, n = 70) {
    const pts = Array.from({ length: n }, () => ({ y: yTop + R() * (yBot - yTop), d: R() * 0.45, sp: 0.7 + R() * 0.6, amp: 6 + R() * 16, ph: R() * TAU, rot: R() * TAU, vr: (R() - 0.5) * 0.3, c: cols[Math.floor(R() * cols.length)]!, s: 2.2 + R() * 2.4 }));
    return this.add(ms, (ctx, p) => {
      for (const f of pts) {
        const q = (p - f.d) / (1 - f.d) * f.sp; if (q <= 0 || q >= 1) continue;
        const x = x0 + (x1 - x0) * q, y = f.y + Math.sin(q * 9 + f.ph) * f.amp, r = f.rot + this.time * f.vr * 0.02;
        ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.globalAlpha = q > 0.85 ? (1 - q) / 0.15 : 1;
        ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(0, 0, f.s, f.s * 0.45, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-f.s * 0.3, -f.s * 0.1, f.s * 0.35, f.s * 0.14, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }, true);
  }
  /** A giant warrior spirit of light that rises behind the caster, raises its fist, and slams it down. */
  colossus(x: number, yBase: number, dir: number, cols: Cols, ms = 1500, H = 150) {
    return this.add(ms, (ctx, p) => {
      const rise = ease(Math.min(1, p / 0.3)), a = p > 0.82 ? (1 - p) / 0.18 : 1;
      const y = yBase + (1 - rise) * H * 0.9, s = H / 150;
      const arm = p < 0.45 ? 0 : p < 0.62 ? (p - 0.45) / 0.17 : 1; // fist up, then down
      ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s); ctx.globalAlpha = 0.85 * a;
      ctx.globalCompositeOperation = 'lighter';
      softGlow(ctx, 0, -95, 110, cols[0]!, 0.35);
      const fill = rgbaHex(cols[0]!, 0.28), edge = cols[1] || '#ffffff';
      const shape = (f: () => void) => { ctx.beginPath(); f(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1.6; ctx.stroke(); };
      // torso, armoured plates and a sash of light
      shape(() => { ctx.moveTo(-40, -20); ctx.lineTo(-52, -108); ctx.lineTo(52, -108); ctx.lineTo(40, -20); ctx.closePath(); });
      shape(() => { ctx.moveTo(-30, -60); ctx.lineTo(30, -60); ctx.lineTo(26, -40); ctx.lineTo(-26, -40); ctx.closePath(); });
      // pauldrons
      shape(() => { ctx.ellipse(-58, -108, 24, 14, -0.3, 0, TAU); }); shape(() => { ctx.ellipse(58, -108, 24, 14, 0.3, 0, TAU); });
      // helmet with a crest and a face guard
      shape(() => { ctx.moveTo(-20, -112); ctx.quadraticCurveTo(-24, -150, 0, -156); ctx.quadraticCurveTo(24, -150, 20, -112); ctx.closePath(); });
      shape(() => { ctx.moveTo(-6, -154); ctx.quadraticCurveTo(-20, -186, -44, -192); ctx.quadraticCurveTo(-18, -170, -2, -150); ctx.closePath(); });
      shape(() => { ctx.moveTo(6, -154); ctx.quadraticCurveTo(20, -186, 44, -192); ctx.quadraticCurveTo(18, -170, 2, -150); ctx.closePath(); });
      // eyes burning
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = cols[2] || '#ffe06a'; ctx.shadowBlur = 14;
      ctx.fillRect(-13, -132, 9, 3); ctx.fillRect(4, -132, 9, 3); ctx.shadowBlur = 0;
      // back arm braced, front arm: raised fist that drives down
      shape(() => { ctx.moveTo(-70, -100); ctx.lineTo(-84, -40); ctx.lineTo(-66, -36); ctx.lineTo(-56, -96); ctx.closePath(); });
      const ang = -2.3 + arm * 2.0, ex = 60 + Math.cos(ang) * 60, ey = -104 + Math.sin(ang) * 60;
      ctx.lineCap = 'round'; ctx.strokeStyle = rgbaHex(cols[0]!, 0.5); ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(60, -104); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = edge; ctx.lineWidth = 1.6; ctx.stroke();
      shape(() => { ctx.arc(ex, ey, 17, 0, TAU); });
      softGlow(ctx, ex, ey, 30 + arm * 20, cols[2] || '#ffffff', 0.5);
      ctx.restore();
      if (R() < 0.8) this.p(x + (R() - 0.5) * 120 * s, y - R() * H, 0, -0.8 - R(), 500, cols[Math.floor(R() * cols.length)]!, 2, 0);
    });
  }
  /** A giant fist of light that falls from the sky onto one spot. */
  fist(x: number, y: number, cols: Cols, ms = 520) {
    return this.add(ms, (ctx, p) => {
      const q = Math.min(1, p / 0.6), fy = -80 + (y - 20 + 80) * q * q, a = p > 0.75 ? (1 - p) / 0.25 : 1;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
      for (let i = 0; i < 6; i++) { const lx = x - 24 + i * 10; ctx.strokeStyle = rgbaHex(cols[1] || '#fff', 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(lx, fy - 70); ctx.lineTo(lx, fy - 20); ctx.stroke(); }
      softGlow(ctx, x, fy, 44, cols[0]!, 0.6);
      ctx.fillStyle = rgbaHex(cols[0]!, 0.55); ctx.strokeStyle = cols[1] || '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect?.(x - 26, fy - 30, 52, 40, 10); ctx.fill(); ctx.stroke();
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - 24 + k * 13, fy + 8); ctx.lineTo(x - 24 + k * 13, fy - 12); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }, true);
  }
  /** Glowing threads that link several points (souls bound together). */
  threads(pts: [number, number][], col: string, ms = 800) {
    return this.add(ms, (ctx, p) => {
      const a = p < 0.2 ? p / 0.2 : p > 0.75 ? (1 - p) / 0.25 : 1;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.lineWidth = 1.6;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const [x0, y0] = pts[i]!, [x1, y1] = pts[j]!, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 18 - 6 * Math.sin(this.time / 120 + i + j);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    });
  }
  /** Bars of lightning closing around a target. */
  cage(x: number, y: number, h: number, col: string, ms = 600) {
    return this.add(ms, (ctx, p) => {
      const close = ease(Math.min(1, p / 0.35)), a = p > 0.75 ? (1 - p) / 0.25 : 1, r = 34 - 14 * close;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.lineWidth = 1.8;
      for (let i = 0; i < 7; i++) {
        const ang = i / 7 * TAU + this.time / 300, bx = x + Math.cos(ang) * r, front = Math.sin(ang) > 0;
        ctx.globalAlpha = a * (front ? 1 : 0.45); ctx.beginPath(); ctx.moveTo(bx, y - h);
        for (let k = 1; k <= 6; k++) ctx.lineTo(bx + (R() - 0.5) * 4, y - h + h * k / 6);
        ctx.stroke();
      }
      ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(x, y - h, r, r * 0.3, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.3, 0, 0, TAU); ctx.stroke();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    });
  }
  /** Black bars slide in from the top and bottom, like a film. */
  letterbox(ms: number, h = 34) {
    return this.add(ms, (ctx, p) => {
      const k = p < 0.12 ? ease(p / 0.12) : p > 0.88 ? ease((1 - p) / 0.12) : 1;
      ctx.fillStyle = '#000'; ctx.fillRect(-50, -50, 580, 50 + h * k); ctx.fillRect(-50, 270 - h * k, 580, 100);
    }, true);
  }
  update(dt: number) {
    this.time += dt;
    const k = dt / 16;
    for (const p of this.parts) { p.x += p.vx * k; p.y += p.vy * k; p.vy += p.g * k; p.life -= dt; }
    this.parts = this.parts.filter(p => p.life > 0);
    if (this.parts.length > 700) this.parts = this.parts.slice(-700);
  }
  private run(ctx: CanvasRenderingContext2D, top: boolean) {
    for (const it of this.items.slice()) {
      if (it.top !== top) continue;
      const p = Math.min(1, (this.time - it.t0) / it.ms);
      ctx.save(); it.draw(ctx, p); ctx.restore();
      if (p >= 1) { it.r(); this.items = this.items.filter(i => i !== it); }
    }
  }
  /** Effects drawn between the fighters and the particles. */
  draw(ctx: CanvasRenderingContext2D) {
    this.run(ctx, false);
    // solid particles (smoke, debris) first, then glowing ones added on top
    for (const p of this.parts) if (!p.glow) { ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5) * (p.size >= 4 ? 0.32 : 0.9); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.size >= 4 ? 0.9 : 0.6), 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.parts) if (p.glow && !p.streak) { const a = Math.min(1, p.life / p.max * 1.5); dot(ctx, p.x, p.y, p.size * 0.75, p.c, a); }
    ctx.lineCap = 'round';
    for (const p of this.parts) if (p.streak) {
      const a = Math.min(1, p.life / p.max * 1.6), L = 3.2;
      ctx.globalAlpha = a; ctx.strokeStyle = p.c; ctx.lineWidth = p.size;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * L, p.y - p.vy * L); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = p.size * 0.4; ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  /** Effects that sit above everything (screen-wide cuts, "!" marks). */
  drawTop(ctx: CanvasRenderingContext2D) { this.run(ctx, true); }
  clear() { for (const it of this.items) it.r(); this.items = []; this.parts = []; }
}

// ---------------------------------------------------------------- drawing helpers
const ease = (p: number) => 1 - (1 - p) * (1 - p);
function rgbaHex(hex: string, a: number) {
  let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
const dotCache = new Map<string, HTMLCanvasElement>();
/** A soft glowing dot (cached sprite, fast to draw hundreds). */
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number) {
  let s = dotCache.get(col);
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = 32;
    const g = s.getContext('2d')!, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(0.6, rgbaHex(col, 0.35)); gr.addColorStop(1, rgbaHex(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); dotCache.set(col, s);
  }
  ctx.globalAlpha = a; ctx.drawImage(s, x - r * 2, y - r * 2, r * 4, r * 4);
}
function softGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number) {
  if (a <= 0 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgbaHex(col, a)); g.addColorStop(0.45, rgbaHex(col, a * 0.45)); g.addColorStop(1, rgbaHex(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
/** A filled crescent from angle a0 to a1, thickest in the middle. */
function crescent(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number, w: number, col: string, alpha: number) {
  if (Math.abs(a1 - a0) < 0.02) return;
  const n = 16; ctx.globalAlpha = Math.max(0, alpha); ctx.shadowColor = col; ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + (a1 - a0) * t; ctx.lineTo(x + Math.cos(a) * (r + w * Math.sin(t * Math.PI) * 0.5), y + Math.sin(a) * (r + w * Math.sin(t * Math.PI) * 0.5)); }
  for (let i = n; i >= 0; i--) { const t = i / n, a = a0 + (a1 - a0) * t; ctx.lineTo(x + Math.cos(a) * (r - w * Math.sin(t * Math.PI) * 0.5), y + Math.sin(a) * (r - w * Math.sin(t * Math.PI) * 0.5)); }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(x, y, r, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
  ctx.globalAlpha = 1;
}
function tri(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) { ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h); ctx.fill(); }
