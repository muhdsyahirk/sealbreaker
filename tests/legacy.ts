// Loads the frozen old game's data and save code (legacy/js) into a sandbox, so tests can compare
// what the old version did with what the new version does on the very same inputs.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// a do-nothing canvas, enough for the old sprite file to set itself up outside a browser
const ctx2d: any = new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}, set: () => true });
const fakeCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d, toDataURL: () => 'data:,' });

export function loadLegacy(files = ['sprites.js', 'data.js', 'state.js'], extra: { SB?: object; ctx?: object } = {}) {
  const SB: any = { ...extra.SB };
  const ctx: any = { SB, window: {}, document: { createElement: fakeCanvas }, btoa, atob, escape, unescape, console, Date, Math, JSON, ...extra.ctx };
  for (const f of files) runInNewContext(readFileSync(new URL(`../legacy/js/${f}`, import.meta.url), 'utf8'), ctx, { filename: f });
  return SB;
}
