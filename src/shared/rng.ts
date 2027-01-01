// Random numbers. Shared code never calls Math.random directly: it takes an Rng, so the co-op server
// and the tests can use a seeded generator and replay exactly the same battle.

export type Rng = () => number; // a number in [0, 1)

export const mathRng: Rng = () => Math.random();

/** One step of a small, fast seeded generator (mulberry32): returns [number in 0..1, next state]. */
export function mulberry(state: number): [number, number] {
  const a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}
/** Same seed, same sequence. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => { const [v, next] = mulberry(a); a = next; return v; };
}

export const rand = (rng: Rng, a: number, b: number) => a + rng() * (b - a);
export const randi = (rng: Rng, a: number, b: number) => Math.floor(a + rng() * (b - a + 1));
export const pick = <T>(rng: Rng, a: readonly T[]): T => a[Math.floor(rng() * a.length)]!;
export const chance = (rng: Rng, p: number) => rng() < p;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function shuffle<T>(rng: Rng, arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
/** Weighted pick from [item, weight] pairs. */
export function weighted<T>(rng: Rng, pairs: readonly [T, number][]): T {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [item, w] of pairs) { if ((r -= w) <= 0) return item; }
  return pairs[pairs.length - 1]![0];
}
/** 7-character id made of a-z and 0-9, like the original game's pet ids. */
export const uid = (rng: Rng = mathRng) => {
  let s = '';
  while (s.length < 7) s += Math.floor(rng() * 36).toString(36);
  return s;
};
