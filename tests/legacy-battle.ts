// Runs the ORIGINAL battle code (legacy/js/battle.js) in a sandbox, with no screen, so tests can
// compare it with the new engine. Only things that are purely visual are switched off:
// particles, animations, floating-number jitter. They used random numbers too, and the new
// engine doesn't draw anything, so without this the two would draw different random numbers.
// The several-hits-at-once animation is played one hit after another (same odds, fixed order).
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const stub: any = (() => {
  const fn: any = function () {};
  const p: any = new Proxy(fn, {
    get: (_t, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : p,
    set: () => true,
    apply: () => p,
    construct: () => p,
  });
  return p;
})();
const tinyCanvas = () => ({ width: 1, height: 1, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray(4) }) }) });
const ctx2d: any = new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}, set: () => true });
const fakeCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d, toDataURL: () => 'data:,' });

const read = (f: string) => readFileSync(new URL(`../legacy/js/${f}`, import.meta.url), 'utf8');
function patch(src: string, from: string, to: string) {
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error(`legacy patch target found ${n} times: ${from}`);
  return src.replace(from, to);
}

/**
 * `data`: tables that replace the old game's own, so both engines fight with the same jutsu, allies and
 * statuses (Chapter 2 reworked the jutsu on purpose; this test is about the rules, not the numbers).
 */
export function loadLegacyBattle(data: Record<string, unknown> = {}) {
  let random: () => number = Math.random;
  let uidN = 0;
  const M = Object.create(Math); M.random = () => random();
  const SB: any = {};
  const ctx: any = { SB, window: {}, document: { createElement: fakeCanvas }, btoa, atob, escape, unescape, console, Date, Math: M, JSON, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {} };
  for (const f of ['sprites.js', 'data.js', 'state.js']) runInNewContext(read(f), ctx, { filename: f });
  for (const k in data) SB.data[k] = JSON.parse(JSON.stringify(data[k]));
  // the small helpers from core.js (random picks, clamp, escaping), exactly as written there
  const core = read('core.js'), a = core.indexOf('SB.rand = '), b = core.indexOf('// ---------- DOM roots');
  runInNewContext(core.slice(a, b), ctx, { filename: 'core.js' });
  Object.assign(SB, {
    uid: () => 'L' + (uidN++).toString(36),
    h: () => stub, wait: () => Promise.resolve(), tween: () => Promise.resolve(),
    floatText: () => {}, doShake: () => {}, doFlash: () => {}, save: () => {}, audio: stub,
    openModal: () => ({ body: stub, done: Promise.resolve('retreat'), close: () => {} }),
    __stub: stub,
  });
  Object.assign(SB.gfx, { human: tinyCanvas, creature: tinyCanvas, portrait: tinyCanvas, url: () => 'x', iconImg: () => '' });
  let src = read('battle.js');
  src = patch(src, 'phase: Math.random() * 2', 'phase: 0');
  src = patch(src, 'SB.floatText(t.x + SB.rand(-6, 6), y,', 'SB.floatText(t.x, y,');
  src = patch(src, 'await Promise.all(targets.map((t, i) => SB.wait(i * 60).then(() => this.hit(u, t, s))));', 'for (const t of targets) await this.hit(u, t, s);');
  src = patch(src, 'async anim(u, s, targets, idx) {', 'async anim(u, s, targets, idx) { return;');
  src = patch(src, 'this.fx = new FX();', 'this.fx = SB.__stub;');
  src = patch(src, 'while (!this.result) {', 'while (!this.result && this.turn < 3000) {');
  runInNewContext(src, ctx, { filename: 'battle.js' });

  /** Fight one battle with the old code, everyone on auto. */
  async function fight(save: unknown, cfg: object, rng: () => number) {
    random = rng; uidN = 0;
    SB.state = SB.migrate(JSON.parse(JSON.stringify(save)));
    const b = new SB.Battle({ ...cfg, noResults: true });
    b.el = stub; b.ui = stub; b.auto = true;
    const res = await b.run();
    return { b, res, state: SB.state };
  }
  return { SB, fight };
}
