// ============================================================
// The app shell: screen, clock, tweens, scenes, pop-up windows, toasts, keys.
// The game is laid out on a 960 x 540 stage that scales to fit the window;
// the canvas is drawn at the screen's real sharpness.
// ============================================================
import { audio } from './audio';
import { motion } from '../gfx/fx';
import { gl } from '../gfx/glyphs';

export const W = 960, H = 540;
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
/** Build an element from trusted HTML (every user-written value inside must go through esc). */
export function h<T extends HTMLElement = HTMLElement>(html: string): T {
  const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T;
}
export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll(sel)) as T[];
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const rand = (a: number, b: number) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- DOM roots
document.body.insertAdjacentHTML('beforeend', `<div id="game">
  <canvas id="cv"></canvas><div id="ui"></div><div id="dialog"></div><div id="modal"></div><div id="toast"></div><div id="fade"></div>
</div>`);
export const root = $('#game'), cv = $<HTMLCanvasElement>('#cv'), ui = $('#ui'), dialogRoot = $('#dialog'), modalRoot = $('#modal'), toastRoot = $('#toast'), fadeEl = $('#fade');
export const ctx = cv.getContext('2d')!;
/** Device pixels per stage unit. */
export let px = 1;
function fit() {
  const k = Math.max(0.3, Math.min(window.innerWidth / (W + 20), window.innerHeight / (H + 16)));
  document.documentElement.style.setProperty('--k', k.toFixed(4));
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  px = Math.round(k * dpr * 100) / 100;
  cv.width = Math.round(W * px); cv.height = Math.round(H * px);
}
window.addEventListener('resize', fit); fit();

// ---------------------------------------------------------------- time, timers, tweens
export let time = 0;
let timers: { t: number; r: () => void }[] = [];
type Tw = { obj: Record<string, number>; from: Record<string, number>; to: Record<string, number>; t0: number; ms: number; ease: (t: number) => number; r: () => void };
let tweens: Tw[] = [];
export const wait = (ms: number) => new Promise<void>(r => timers.push({ t: time + Math.max(0, ms), r }));
export const EASE = {
  lin: (t: number) => t, quad: (t: number) => t * (2 - t), in: (t: number) => t * t,
  inout: (t: number) => t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  back: (t: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
export type EaseName = keyof typeof EASE;
/** Animate number fields of `obj` to the values in `to`. */
export function tween<T extends object>(obj: T, to: Partial<Record<keyof T, number>>, ms: number, ease: EaseName = 'quad') {
  return new Promise<void>(r => {
    const o = obj as unknown as Record<string, number>, from: Record<string, number> = {};
    for (const k in to) from[k] = o[k]!;
    tweens = tweens.filter(t => t.obj !== o || !Object.keys(to).some(k => k in t.to)); // a new tween on the same field replaces the old one
    tweens.push({ obj: o, from, to: to as Record<string, number>, t0: time, ms: Math.max(1, ms), ease: EASE[ease], r });
  });
}

// ---------------------------------------------------------------- shake & flash
const shake = { amt: 0, t: 0 };
export const doShake = (amt = 3, ms = 250) => { shake.amt = Math.max(shake.amt, amt); shake.t = Math.max(shake.t, ms); };
const flash = { a: 0, color: '#fff' };
export const doFlash = (color = '#fff', a = 0.8) => { flash.color = color; flash.a = motion.calm ? a * 0.25 : a; };

// ---------------------------------------------------------------- scenes
export interface Scene {
  enter?(arg?: unknown): void | Promise<void>;
  exit?(): void;
  update?(dt: number): void;
  /** Draw in stage units (960 x 540). */
  draw?(ctx: CanvasRenderingContext2D, t: number): void;
}
export let scene: Scene | null = null;
export const fadeOut = () => new Promise<void>(r => { fadeEl.classList.add('on'); setTimeout(r, 360); });
export const fadeIn = () => new Promise<void>(r => { fadeEl.classList.remove('on'); setTimeout(r, 360); });
export async function go(next: Scene, arg?: unknown, opts: { noFade?: boolean } = {}) {
  if (!opts.noFade) await fadeOut();
  scene?.exit?.();
  ui.innerHTML = ''; floaters.length = 0;
  scene = next;
  await next.enter?.(arg);
  if (!opts.noFade) await fadeIn();
}

// ---------------------------------------------------------------- floating text (damage numbers)
export type FloatKind = '' | 'crit' | 'weak' | 'heal' | 'cp' | 'miss' | 'status' | 'statusweak';
interface Floater { x: number; y: number; text: string; kind: FloatKind; t0: number }
const floaters: Floater[] = [];
/** Pop a number or word up at stage point (x, y). */
export const floatText = (x: number, y: number, text: string, kind: FloatKind = '') => floaters.push({ x, y, text, kind, t0: time });
const FLOAT_STYLE: Record<FloatKind, [string, number, string]> = {
  '': ['#f4f5f7', 27, '#0b0c0f'], crit: ['#ffcf4a', 36, '#4a0a10'], weak: ['#ff7a52', 29, '#2a0608'], heal: ['#6ee89a', 24, '#06200f'],
  cp: ['#78b8f0', 20, '#06142a'], miss: ['#b8bcc6', 21, '#0b0c0f'], status: ['#f0f1f4', 15, '#0b0c0f'], statusweak: ['#7ff0c0', 16, '#04201a'],
};
function drawFloaters(c: CanvasRenderingContext2D) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]!, p = (time - f.t0) / 1150;
    if (p >= 1) { floaters.splice(i, 1); continue; }
    const [col, size, ol] = FLOAT_STYLE[f.kind], pop = p < 0.12 ? 0.6 + p / 0.12 * 0.6 : p < 0.22 ? 1.2 - (p - 0.12) / 0.1 * 0.2 : 1;
    c.save();
    c.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
    c.translate(f.x, f.y - 46 * EASE.quad(Math.min(1, p * 1.4)));
    c.scale(pop, pop);
    const word = f.kind === 'status' || f.kind === 'statusweak' || f.kind === 'miss';
    c.font = `${word ? '600' : 'italic 700'} ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (word) c.letterSpacing = '2px';
    c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = ol; c.strokeText(f.text, 0, 0);
    if (f.kind === 'crit' || f.kind === '') { const g = c.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, col); c.fillStyle = f.kind === 'crit' ? g : col; }
    else c.fillStyle = col;
    c.fillText(f.text, 0, 0);
    c.restore();
  }
}
export const FONT = `Bahnschrift, 'Avenir Next Condensed', 'Roboto Condensed', 'Arial Narrow', 'Segoe UI', system-ui, sans-serif`;

// ---------------------------------------------------------------- main loop
let last = performance.now();
function frame(now: number) { step(now, 50); requestAnimationFrame(frame); }
// fallback ticker: keeps timers moving when the page isn't being painted (hidden tabs, throttled frames)
setInterval(() => { const now = performance.now(); if (now - last > 160) step(now, 120); }, 100);
function step(now: number, maxDt: number) {
  const dt = Math.max(0, Math.min(maxDt, now - last)); last = now;
  time += dt;
  if (timers.length) { const due = timers.filter(t => t.t <= time); if (due.length) { timers = timers.filter(t => t.t > time); due.forEach(t => t.r()); } }
  if (tweens.length) {
    const keep: Tw[] = [], done: Tw[] = [];
    for (const tw of tweens) {
      const p = Math.min(1, (time - tw.t0) / tw.ms), e = tw.ease(p);
      for (const k in tw.to) tw.obj[k] = tw.from[k]! + (tw.to[k]! - tw.from[k]!) * e;
      (p >= 1 ? done : keep).push(tw);
    }
    tweens = keep; done.forEach(t => t.r());
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  let sx = 0, sy = 0;
  if (shake.t > 0) { shake.t -= dt; sx = rand(-1, 1) * shake.amt * 2; sy = rand(-1, 1) * shake.amt * 2; if (shake.t <= 0) shake.amt = 0; }
  ctx.setTransform(px, 0, 0, px, sx * px, sy * px);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  try { scene?.update?.(dt); scene?.draw?.(ctx, time); } catch (err) { console.error(err); }
  ctx.setTransform(px, 0, 0, px, 0, 0);
  drawFloaters(ctx);
  if (flash.a > 0.01) { ctx.globalAlpha = flash.a; ctx.fillStyle = flash.color; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; flash.a *= Math.pow(0.86, dt / 16); }
}
requestAnimationFrame(frame);
/** Test hook: move the game clock forward by hand. */
export const tick = (dt: number) => step(last + dt, dt);

// ---------------------------------------------------------------- toast
export function toast(html: string, color?: string) {
  const el = h(`<div class="toast">${html}</div>`);
  if (color) el.style.color = color; // errors show as coloured text (no coloured edges)
  toastRoot.appendChild(el);
  // at most three at a time (a whole squad typing "GG" shouldn't bury the screen)
  while (toastRoot.children.length > 3) toastRoot.firstElementChild!.remove();
  setTimeout(() => el.remove(), 3100);
}

// ---------------------------------------------------------------- pop-up windows
export interface Modal<V = unknown> { el: HTMLElement; body: HTMLElement; closed: boolean; close(v?: V): void; done: Promise<V | undefined> }
const modalStack: Modal<never>[] = [];
export const modalOpen = () => modalStack.length > 0;
export function openModal<V = unknown>(title: string | null, body: string | HTMLElement, opts: { cls?: string; noClose?: boolean; noBackdrop?: boolean; onClose?: (v?: V) => void } = {}): Modal<V> {
  const wrap = h(`<div class="mwrap"><div class="mbox panel ${opts.cls || ''}">
    ${title !== null ? `<div class="mhead"><h2>${title}</h2>${opts.noClose ? '' : `<button class="btn mclose" aria-label="Close">${gl('x', 14)}</button>`}</div>` : ''}
    <div class="mbody"></div></div></div>`);
  const bodyEl = $('.mbody', wrap);
  if (typeof body === 'string') bodyEl.innerHTML = body; else bodyEl.appendChild(body);
  let resolve!: (v?: V) => void;
  const m: Modal<V> = {
    el: wrap, body: bodyEl, closed: false,
    close(v?: V) {
      if (m.closed) return; m.closed = true;
      wrap.remove(); const i = modalStack.indexOf(m as Modal<never>); if (i >= 0) modalStack.splice(i, 1);
      audio.sfx('close'); opts.onClose?.(v); resolve(v);
    },
    done: new Promise<V | undefined>(r => resolve = r),
  };
  const cb = $('.mclose', wrap); if (cb) cb.onclick = () => m.close();
  if (!opts.noClose && !opts.noBackdrop) wrap.addEventListener('pointerdown', e => { if (e.target === wrap) m.close(); });
  modalRoot.appendChild(wrap); modalStack.push(m as Modal<never>);
  audio.sfx('open');
  return m;
}
/** Close every open window (a co-op fight is starting). */
export function closeAllModals() { for (const m of modalStack.slice().reverse()) m.close(); }
export function confirm(text: string, yes = 'Yes', no = 'No') {
  const m = openModal<boolean>(null, `<div class="col" style="gap:16px"><div style="font-size:18px">${text}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-v="0">${no}</button><button class="btn gold" data-v="1">${yes}</button></div></div>`, { cls: 'narrow', noBackdrop: true });
  $$('[data-v]', m.body).forEach(b => b.onclick = () => m.close(b.dataset.v === '1'));
  return m.done.then(v => !!v);
}
export function info(title: string, html: string, btn = 'OK', cls = 'narrow') {
  const m = openModal<boolean>(title, `<div class="col" style="gap:14px">${html}<div class="row" style="justify-content:flex-end"><button class="btn gold ok">${btn}</button></div></div>`, { cls, noBackdrop: true });
  $('.ok', m.body).onclick = () => m.close(true);
  setTimeout(() => ($('.ok', m.body) as HTMLButtonElement | null)?.focus(), 30);
  return m.done;
}

// ---------------------------------------------------------------- keyboard
type KeyFn = (e: KeyboardEvent) => boolean | void;
let keyHandlers: KeyFn[] = [];
window.addEventListener('keydown', e => {
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  for (let i = keyHandlers.length - 1; i >= 0; i--) if (keyHandlers[i]!(e) === true) { e.preventDefault(); return; }
  if (e.key === 'Escape' && modalStack.length) { const m = modalStack[modalStack.length - 1]!; if ($('.mclose', m.el)) m.close(); }
});
export const onKey = (fn: KeyFn) => { keyHandlers.push(fn); return () => { keyHandlers = keyHandlers.filter(f => f !== fn); }; };

// click sounds, and the browser only allows sound after the first tap
document.addEventListener('pointerdown', e => {
  audio.unlock();
  const b = (e.target as HTMLElement).closest?.('.btn,.jbtn,.hot,.elem-card,.map-pin,.sw,.tgt');
  if (b) audio.sfx('click');
}, true);

/** Stage coordinates of a pointer event. */
export function stagePoint(e: { clientX: number; clientY: number }) {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H] as const;
}
