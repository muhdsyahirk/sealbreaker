// Drawing helpers for the vector art: outlined shapes with cel shading, in the game's anime style.
// Shapes are written as SVG path strings ("M10,20 L30,40 ...") and drawn on a canvas with Path2D.

export const OL = '#1e1620'; // outline color
export const OLW = 2.6; // outline width in art units

const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Blend two #rrggbb colors; t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number) {
  const x = hex(a), y = hex(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('');
}
export const darker = (c: string, t = 0.3) => mix(c, '#000000', t);
export const lighter = (c: string, t = 0.3) => mix(c, '#ffffff', t);
export const rgba = (c: string, a: number) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}

const pathCache = new Map<string, Path2D>();
export function path(d: string) {
  let p = pathCache.get(d);
  if (!p) { p = new Path2D(d); if (pathCache.size > 4000) pathCache.clear(); pathCache.set(d, p); }
  return p;
}
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
export const pt = (x: number, y: number) => `${f1(x)},${f1(y)}`;

/** A rounded, tapered limb from joint 1 to joint 2. */
export function limbPath(x1: number, y1: number, x2: number, y2: number, w1: number, w2: number) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const r1 = w1 / 2, r2 = w2 / 2, k1 = r1 * 1.33, k2 = r2 * 1.33;
  const a1 = [x1 + nx * r1, y1 + ny * r1] as const, b1 = [x1 - nx * r1, y1 - ny * r1] as const;
  const a2 = [x2 + nx * r2, y2 + ny * r2] as const, b2 = [x2 - nx * r2, y2 - ny * r2] as const;
  return `M${pt(...a1)} L${pt(...a2)} C${pt(a2[0] + ux * k2, a2[1] + uy * k2)} ${pt(b2[0] + ux * k2, b2[1] + uy * k2)} ${pt(...b2)} L${pt(...b1)} C${pt(b1[0] - ux * k1, b1[1] - uy * k1)} ${pt(a1[0] - ux * k1, a1[1] - uy * k1)} ${pt(...a1)} Z`;
}

/** Paints on one canvas in art units. */
export class Painter {
  constructor(readonly x: CanvasRenderingContext2D, public lw = OLW) {}
  /** A filled, outlined shape; `shadeD` is a darker area drawn only inside it; `inside` draws more details clipped to it. */
  part(d: string, fill: string | CanvasGradient, shadeD?: string | null, shadeCol?: string, inside?: () => void, lw = this.lw) {
    const x = this.x, p = path(d);
    x.fillStyle = fill; x.fill(p);
    if (shadeD || inside) {
      x.save(); x.clip(p);
      if (shadeD && shadeCol) { x.fillStyle = shadeCol; x.fill(path(shadeD)); }
      if (inside) inside();
      x.restore();
    }
    if (lw > 0) this.outline(d, lw);
  }
  outline(d: string, lw = this.lw, col = OL) { const x = this.x; x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke(path(d)); }
  fill(d: string, col: string | CanvasGradient, alpha = 1) { const x = this.x; x.globalAlpha = alpha; x.fillStyle = col; x.fill(path(d)); x.globalAlpha = 1; }
  line(d: string, col: string, w: number, alpha = 1, cap: CanvasLineCap = 'round') { const x = this.x; x.globalAlpha = alpha; x.strokeStyle = col; x.lineWidth = w; x.lineCap = cap; x.lineJoin = 'round'; x.stroke(path(d)); x.globalAlpha = 1; }
  /** A limb with cel shade along the side away from the light (light comes from the upper left). */
  limb(x1: number, y1: number, x2: number, y2: number, w1: number, w2: number, fill: string, shade: string, inside?: () => void) {
    const d = limbPath(x1, y1, x2, y2, w1, w2);
    const L = Math.hypot(x2 - x1, y2 - y1) || 1; let nx = -(y2 - y1) / L, ny = (x2 - x1) / L; if (nx < 0) { nx = -nx; ny = -ny; }
    const sd = limbPath(x1 + nx * w1 * 0.34, y1 + ny * w1 * 0.34, x2 + nx * w2 * 0.34, y2 + ny * w2 * 0.34, w1 * 0.55, w2 * 0.55);
    this.part(d, fill, sd, shade, inside);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient | null, outline = true, rot = 0, lw = this.lw) {
    const x = this.x; x.beginPath(); x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (outline) { x.strokeStyle = OL; x.lineWidth = lw; x.stroke(); }
  }
  /** Bandage wraps across a limb. */
  wraps(x1: number, y1: number, x2: number, y2: number, n: number, col: string, half = 16) {
    let d = '';
    for (let i = 1; i < n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; d += `M${pt(x - half, y + 3)} L${pt(x + half, y - 3)} `; }
    if (d) this.line(d, col, 1.6);
  }
  radial(cx: number, cy: number, r: number, stops: [number, string][]) {
    const g = this.x.createRadialGradient(cx, cy, 0, cx, cy, r);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }
  linear(x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
    const g = this.x.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }
}

/** A 2D affine matrix [a, b, c, d, e, f], like canvas setTransform. */
export type Mat = [number, number, number, number, number, number];
export const I: Mat = [1, 0, 0, 1, 0, 0];
export const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
export const tr = (x: number, y: number): Mat => [1, 0, 0, 1, x, y];
export const sc = (x: number, y = x): Mat => [x, 0, 0, y, 0, 0];
/** Rotate by `deg` degrees around the point (px, py). */
export function rotAt(deg: number, px: number, py: number): Mat {
  const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [c, s, -s, c, px - c * px + s * py, py - s * px - c * py];
}
export const apply = (m: Mat, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** A drawing cached as a picture: drawn once at a given sharpness, then stamped many times. */
export interface Sprite { c: HTMLCanvasElement; x0: number; y0: number; s: number }
export function bake(x0: number, y0: number, x1: number, y1: number, s: number, draw: (p: Painter) => void): Sprite {
  const [c, x] = canvas((x1 - x0) * s, (y1 - y0) * s);
  x.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  draw(new Painter(x));
  return { c, x0, y0, s };
}
/** Stamp a cached drawing with the art-unit transform `m` (on top of the canvas's own transform `base`). */
export function stamp(ctx: CanvasRenderingContext2D, sp: Sprite, base: Mat, m: Mat) {
  const t = mul(base, mul(m, mul(tr(sp.x0, sp.y0), sc(1 / sp.s))));
  ctx.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]);
  ctx.drawImage(sp.c, 0, 0);
}
export const ease = {
  inOut: (t: number) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t * t,
  back: (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
