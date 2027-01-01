// ============================================================
// Ready-made pictures of characters and pets for menus (as image URLs, cached), plus a helper
// to draw any figure see-through, flashing white or as a dark silhouette.
// ============================================================
import type { LookDef } from '../../shared/data';
import { ninjaArt, WEAPON_ANGLE, type Expr } from './ninja';
import { stance, stanceFor } from './poses';
import { creatureArt, restCPose } from './creatures';

const urls = new Map<string, string>();
const remember = (key: string, make: () => HTMLCanvasElement) => {
  let u = urls.get(key);
  if (!u) { u = make().toDataURL(); if (urls.size > 300) urls.clear(); urls.set(key, u); }
  return u;
};
/** Device sharpness for menu pictures. */
const dpr = () => Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));

/** Head and shoulders, `size` CSS pixels square. */
export function portraitUrl(look: LookDef, size = 48, expr: Expr = 'open') {
  const px = Math.round(size * dpr());
  return remember(`p${px}${expr}${JSON.stringify(look)}`, () => ninjaArt(look).portrait(px, expr));
}
/** Full body in their battle stance (it depends on the weapon), `h` CSS pixels tall (the canvas is a bit wider than tall for weapons). */
export function figureUrl(look: LookDef, h = 120, flip = false) {
  const k = dpr(), W = Math.round(h * 0.9 * k), H = Math.round(h * k);
  return remember(`f${W}x${H}${flip ? 'f' : ''}${JSON.stringify(look)}`, () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const pose = stance(0, 0, false, stanceFor(look.weapon), WEAPON_ANGLE[look.weapon || ''] ?? 50);
    ninjaArt(look).draw(c.getContext('2d')!, W / 2 - W * 0.04 * (flip ? -1 : 1), H * 0.97, H * 0.86, pose, flip);
    return c;
  });
}
/** A whole pet or creature fitted into a `size` CSS pixel square, facing left like the old menus. */
export function creatureUrl(species: string, size = 64) {
  const px = Math.round(size * dpr());
  return remember(`c${px}${species}`, () => {
    const art = creatureArt(species), c = document.createElement('canvas'); c.width = c.height = px;
    // the union of every body part's area, in art units (feet at 160, 300)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of art.body.parts) { x0 = Math.min(x0, p.box[0]); y0 = Math.min(y0, p.box[1]); x1 = Math.max(x1, p.box[2]); y1 = Math.max(y1, p.box[3]); }
    // part areas include some spare room for strokes, so they fit a little loosely
    const k = Math.min(px / (x1 - x0), px / (y1 - y0)) * 1.12;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    art.draw(c.getContext('2d')!, px / 2 + k * (mx - 160), px / 2 - k * (my - 300 - art.flies), k, restCPose(), true);
    return c;
  });
}
export const portraitImg = (look: LookDef, size = 48, cls = 'face') => `<img class="${cls}" src="${portraitUrl(look, size)}" style="width:${size}px;height:${size}px" alt="">`;
export const figureImg = (look: LookDef, h = 120, flip = false) => `<img src="${figureUrl(look, h, flip)}" style="height:${h}px;width:${Math.round(h * 0.9)}px;flex:none" alt="">`;
export const creatureImg = (species: string, size = 64) => `<img src="${creatureUrl(species, size)}" style="width:${size}px;height:${size}px;flex:none" alt="">`;

// ---------------------------------------------------------------- tinted drawing
const buf = document.createElement('canvas'), bctx = buf.getContext('2d')!;
/**
 * Draw something through a spare canvas so it can fade as one piece (overlapping limbs don't show
 * through each other), flash white, or become a silhouette. `box` = the area it covers, in the
 * current drawing units.
 */
/**
 * Scene light laid over a figure: it darkens toward the feet (from `top` to `foot`, in drawing
 * units) and takes on a little of the scene's colour, so it sits in the painting.
 */
export interface Shade { top: number; foot: number; dark: number; col: string; colA: number }
export function drawTinted(c: CanvasRenderingContext2D, box: [number, number, number, number], draw: (x: CanvasRenderingContext2D) => void,
  alpha = 1, white = 0, tint: string | null = null, tintA = 0.85, shade: Shade | null = null) {
  if (alpha >= 0.99 && white <= 0.01 && !tint && !shade) { draw(c); return; }
  const m = c.getTransform(), s = Math.hypot(m.a, m.b);
  const [bx, by, bw, bh] = box, Wd = Math.ceil(bw * s), Ht = Math.ceil(bh * s);
  if (Wd < 2 || Ht < 2) return;
  if (buf.width < Wd) buf.width = Wd; if (buf.height < Ht) buf.height = Ht;
  bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, Wd + 2, Ht + 2);
  bctx.setTransform(s, 0, 0, s, -bx * s, -by * s);
  draw(bctx);
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  if (shade && !tint) {
    bctx.globalCompositeOperation = 'source-atop';
    bctx.globalAlpha = shade.colA; bctx.fillStyle = shade.col; bctx.fillRect(0, 0, Wd, Ht);
    const y0 = (shade.top - by) * s, y1 = (shade.foot - by) * s, g = bctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(10,8,22,0)'); g.addColorStop(0.5, 'rgba(10,8,22,0)'); g.addColorStop(1, `rgba(10,8,22,${shade.dark})`);
    bctx.globalAlpha = 1; bctx.fillStyle = g; bctx.fillRect(0, 0, Wd, Ht);
    bctx.globalCompositeOperation = 'source-over';
  }
  if (white > 0.01 || tint) {
    bctx.globalCompositeOperation = 'source-atop';
    bctx.globalAlpha = tint ? tintA : Math.min(1, white); bctx.fillStyle = tint || '#ffffff'; bctx.fillRect(0, 0, Wd, Ht);
    bctx.globalCompositeOperation = 'source-over'; bctx.globalAlpha = 1;
  }
  c.save(); c.globalAlpha *= alpha; c.drawImage(buf, 0, 0, Wd, Ht, bx, by, Wd / s, Ht / s); c.restore();
}
