// ============================================================
// Fighter animations. A ninja's pose is made of joint angles (degrees; negative swings an arm
// or leg forward, positive lean tips the body forward). An action is a short list of key poses
// blended over time on top of the breathing "ready" stance.
// ============================================================
import { restPose, type Pose, type Expr } from './ninja';
import { restCPose, type CPose } from './creatures';

export type ActionName = 'strike' | 'cast' | 'seal' | 'throw' | 'hurt' | 'dodge' | 'dash' | 'arrive' | 'focus' | 'victory' | 'ko' | 'getup' | 'item';
type Key = [number, Partial<Pose>];

/**
 * Battle stances. Every fighter stands the way their weapon suggests, and holds it there:
 *  blade    - upright, blade lowered toward the ground (swords, tantos)
 *  shoulder - big weapon resting across the shoulders, wide stance (nodachi, hammers)
 *  reverse  - low ninja crouch, weapon pointed at the enemy (kunai, sai, kama, claws)
 *  staff    - polearm held diagonally across the body (staffs, harpoons)
 *  fan      - fan raised beside the face (fans)
 *  seal     - one hand raised in a seal in front of the face (no weapon)
 * `aim` is where the weapon points (degrees, 0 = straight ahead, 90 = down), whatever its grip.
 */
export type StanceKind = 'blade' | 'shoulder' | 'reverse' | 'staff' | 'fan' | 'seal';
export const STANCE_KINDS: StanceKind[] = ['blade', 'shoulder', 'reverse', 'staff', 'fan', 'seal'];
type StanceDef = Partial<Pose> & { aim?: number };
const STANCE: Record<StanceKind, StanceDef> = {
  blade: { y: 10, lean: -3, head: 6, hF: -19, kF: 4, hB: 19, kB: 2, sF: -12, eF: -10, sB: 14, eB: -10, aim: 58 },
  shoulder: { y: 12, lean: -4, head: 3, hF: -22, kF: 8, hB: 20, kB: 4, sF: -40, eF: -115, sB: 4, eB: -30, aim: -166 },
  reverse: { y: 21, lean: 12, head: -9, hF: -34, kF: 52, hB: 30, kB: 4, sF: -56, eF: -38, sB: 46, eB: -34, aim: 2 },
  staff: { y: 10, lean: 2, head: 3, hF: -18, kF: 8, hB: 18, kB: 4, sF: -30, eF: -50, sB: 10, eB: -18, aim: 112 },
  fan: { y: 9, lean: -3, head: 4, hF: -16, kF: 4, hB: 18, kB: 2, sF: -52, eF: -122, sB: 16, eB: -12, aim: -42 },
  seal: { y: 10, lean: -1, head: 7, hF: -18, kF: 6, hB: 18, kB: 3, sF: -78, eF: -96, sB: 12, eB: -12, aim: 60 },
};
/** The stance that suits a fighter, from the weapon they carry. */
export function stanceFor(weapon: string | undefined): StanceKind {
  switch (weapon) {
    case 'sword': case 'tanto': return 'blade';
    case 'nodachi': case 'hammer': return 'shoulder';
    case 'kunai': case 'sai': case 'kama': case 'claws': return 'reverse';
    case 'staff': case 'harpoon': return 'staff';
    case 'fan': return 'fan';
    default: return 'seal';
  }
}

/**
 * The fighter's idle stance, breathing: `t` in ms, `phase` offsets fighters so they don't move in sync.
 * `calm` is the relaxed standing pose for the village. `grip` is the weapon's own angle in the hand.
 */
export function stance(t: number, phase: number, calm = false, kind: StanceKind = 'reverse', grip = 50): Pose {
  const b = Math.sin(t / 640 + phase * 3.1), b2 = Math.sin(t / 1280 + phase * 2);
  const q = restPose();
  // a steady breeze with gusts: hair, scarves and capes are blown back a little, never still
  q.wind = 3 + Math.sin(t / 380 + phase * 1.7) * 2.6 + Math.sin(t / 137 + phase * 4) * 0.9;
  if (calm) { q.y = b * 2; q.sF = 4 + b * 2; q.sB = -4 - b * 2; q.head = b2 * 2; return q; }
  const S = STANCE[kind];
  for (const k of Object.keys(S) as (keyof StanceDef)[]) if (k !== 'aim') (q as unknown as Record<string, number>)[k] = S[k] as number;
  q.wF = (S.aim ?? 50) - grip - q.sF - q.eF;
  // breathing: the chest rises, the shoulders follow, the head settles
  q.y += b * 1.3; q.lean += b * 0.5; q.sF += b * 1.4; q.sB -= b * 1.2; q.head += b2 * 1.4;
  return q;
}
const KEYS: Record<ActionName, Key[]> = {
  strike: [
    [0, {}],
    [0.32, { sF: -168, eF: -16, wF: -10, lean: -8, head: -4, hF: -18, kF: 16, hB: 16, kB: 18, sB: 30, eB: -30, expr: 'shout' }],
    [0.48, { sF: -30, eF: -4, wF: 20, lean: 18, head: 6, hF: -36, kF: 30, hB: 28, kB: 30, sB: -30, eB: -60, y: 12, expr: 'shout' }],
    [0.8, { sF: -24, eF: -6, wF: 24, lean: 14, head: 4, hF: -32, kF: 28, hB: 24, kB: 26, sB: -20, eB: -50, y: 12, expr: 'shout' }],
    [1, {}],
  ],
  cast: [
    [0, {}],
    [0.3, { sF: -40, eF: -110, sB: -30, eB: -112, lean: 2, head: 2, expr: 'closed' }],
    [0.55, { sF: -92, eF: -8, wF: -20, sB: -82, eB: -14, lean: 8, head: 4, hF: -28, kF: 22, hB: 22, kB: 22, expr: 'shout' }],
    [0.85, { sF: -88, eF: -10, wF: -20, sB: -78, eB: -16, lean: 8, head: 4, hF: -28, kF: 22, hB: 22, kB: 22, expr: 'shout' }],
    [1, {}],
  ],
  seal: [
    [0, {}],
    [0.25, { sF: -40, eF: -110, sB: -30, eB: -112, lean: 1, expr: 'closed' }],
    [0.8, { sF: -42, eF: -112, sB: -32, eB: -114, lean: 1, y: 2, expr: 'closed' }],
    [1, {}],
  ],
  throw: [
    [0, {}],
    [0.3, { sF: -170, eF: -50, sB: 30, lean: -10, hF: -20, kF: 16, expr: 'shout' }],
    [0.45, { sF: -70, eF: 0, wF: 30, sB: -20, lean: 14, hF: -30, kF: 26, hB: 24, kB: 24, expr: 'shout' }],
    [0.8, { sF: -64, eF: -4, wF: 30, sB: -16, lean: 12, hF: -28, kF: 24, hB: 22, kB: 22 }],
    [1, {}],
  ],
  hurt: [
    [0, {}],
    [0.15, { lean: -16, head: -14, sF: 24, eF: -20, sB: 40, eB: -10, hF: 6, kF: 12, hB: 14, y: 8, expr: 'pain' }],
    [0.6, { lean: -10, head: -8, sF: 12, eF: -24, sB: 28, eB: -20, y: 6, expr: 'pain' }],
    [1, {}],
  ],
  dodge: [
    [0, {}],
    [0.3, { lean: -14, y: -40, hF: -40, kF: 70, hB: -10, kB: 80, sF: 20, sB: 50, head: -6 }],
    [0.65, { lean: -6, y: 4, hF: -16, kF: 30, hB: 18, kB: 30 }],
    [1, {}],
  ],
  dash: [
    [0, {}],
    [0.4, { lean: 22, head: 8, hF: -40, kF: 40, hB: 34, kB: 50, sF: 30, eF: -40, sB: -50, eB: -20, y: 10 }],
    [1, { lean: 22, head: 8, hF: -30, kF: 30, hB: 30, kB: 40, sF: 20, eF: -40, sB: -40, eB: -20, y: 10 }],
  ],
  // the end of the run in: skid to a stop, sink into a landing crouch, rise into the stance
  arrive: [
    [0, { lean: 22, head: 8, hF: -30, kF: 30, hB: 30, kB: 40, sF: 20, eF: -40, sB: -40, eB: -20, y: 10 }],
    [0.32, { y: 20, lean: 16, head: -6, hF: -36, kF: 56, hB: 26, kB: 10, sF: -20, eF: -30, sB: 40, eB: -10 }],
    [1, {}],
  ],
  focus: [
    [0, {}],
    [0.2, { sF: -40, eF: -110, sB: -30, eB: -112, y: 10, kF: 22, kB: 22, hF: -14, hB: 14, head: 4, expr: 'closed' }],
    [0.85, { sF: -42, eF: -112, sB: -32, eB: -114, y: 12, kF: 24, kB: 24, hF: -14, hB: 14, head: 4, expr: 'closed' }],
    [1, {}],
  ],
  item: [
    [0, {}],
    [0.3, { sF: -70, eF: -80, head: 10, lean: 4 }],
    [0.7, { sF: -100, eF: -60, head: -6, lean: -2, expr: 'closed' }],
    [1, {}],
  ],
  victory: [
    [0, {}],
    [0.25, { sF: -172, eF: -6, wF: -10, sB: 20, eB: -60, y: -18, lean: -4, head: -8, expr: 'shout', hF: -6, kF: 8, hB: 4 }],
    [1, { sF: -168, eF: -10, wF: -10, sB: 16, eB: -64, y: 0, lean: -2, head: -6, expr: 'shout', hF: -4, kF: 4, hB: 4 }],
  ],
  ko: [
    [0, {}],
    [0.2, { lean: -20, head: -16, sF: 30, sB: 50, kF: 30, kB: 30, y: 10, expr: 'pain' }],
    [0.6, { rot: -84, y: -54, lean: -6, head: -10, sF: -150, eF: 10, sB: -170, eB: -10, hF: -10, kF: 14, hB: 8, kB: 6, expr: 'closed' }],
    [1, { rot: -90, y: -50, lean: -4, head: -8, sF: -156, eF: 6, sB: -174, eB: -6, hF: -8, kF: 10, hB: 6, kB: 4, expr: 'closed' }],
  ],
  getup: [
    [0, { rot: -90, y: -50, lean: -4, head: -8, sF: -156, eF: 6, sB: -174, eB: -6, hF: -8, kF: 10, hB: 6, kB: 4, expr: 'closed' }],
    [0.5, { rot: -30, y: 20, kF: 60, kB: 60, hF: -40, hB: 20, lean: 20 }],
    [1, {}],
  ],
};
/** Actions that stay on their last key pose until something else happens. */
export const HOLDS = new Set<ActionName>(['ko', 'victory', 'dash']);
const FIELDS = ['x', 'y', 'rot', 'squash', 'lean', 'head', 'sF', 'eF', 'wF', 'sB', 'eB', 'hF', 'kF', 'hB', 'kB'] as const;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The pose `p` (0..1) of the way through `name`, blended on top of `base`. */
export function actionPose(name: ActionName, p: number, base: Pose): Pose {
  const keys = KEYS[name];
  let i = 0; while (i < keys.length - 2 && p > keys[i + 1]![0]) i++;
  const [t0, a] = keys[i]!, [t1, b] = keys[i + 1]!;
  const f = smooth(Math.max(0, Math.min(1, (p - t0) / Math.max(1e-6, t1 - t0))));
  const q = { ...base };
  for (const k of FIELDS) {
    const va = a[k] ?? base[k], vb = b[k] ?? base[k];
    q[k] = va + (vb - va) * f;
  }
  const expr: Expr = (f < 0.5 ? a.expr : b.expr) || b.expr || a.expr || base.expr;
  q.expr = expr;
  return q;
}

// ---------------------------------------------------------------- creatures
export function cstance(t: number, phase: number, flies: boolean): CPose {
  const q = restCPose(), b = Math.sin(t / 480 + phase * 3.1);
  if (flies) { q.y = b * 12; q.wing = Math.sin(t / 110 + phase) * 26; }
  else { q.squash = 0.025 + b * 0.025; q.wing = Math.sin(t / 700 + phase) * 4; }
  q.tail = Math.sin(t / 360 + phase * 2) * 10;
  q.t = t;
  return q;
}
/** Creature versions of the same actions: lunges, flinches, falling over. */
export function cactionPose(name: ActionName, p: number, base: CPose): CPose {
  const q = { ...base }, s = Math.sin(p * Math.PI);
  switch (name) {
    case 'strike': case 'throw':
      if (p < 0.3) { const k = p / 0.3; q.squash = 0.12 * k; q.rot = -6 * k; q.x = -16 * k; }
      else if (p < 0.55) { const k = (p - 0.3) / 0.25; q.squash = 0.12 - 0.3 * k; q.rot = -6 + 16 * k; q.x = -16 + 40 * k; }
      else { const k = (p - 0.55) / 0.45; q.squash = -0.18 * (1 - k); q.rot = 10 * (1 - k); q.x = 24 * (1 - k); }
      q.wing = base.wing + 30 * s; break;
    case 'cast': case 'seal': case 'focus': case 'item':
      q.squash = -0.08 * s; q.y = base.y - 14 * s; q.wing = base.wing + 20 * s; break;
    case 'hurt': q.squash = 0.14 * s; q.rot = -10 * s; q.x = -10 * s; break;
    case 'dodge': q.y = base.y - 50 * s; q.x = -20 * s; q.rot = -8 * s; break;
    case 'dash': q.rot = 6; q.squash = -0.06; break;
    case 'arrive': q.squash = 0.12 * Math.sin(Math.min(1, p * 1.5) * Math.PI); break;
    case 'victory': q.y = base.y - 20 * Math.abs(Math.sin(p * Math.PI * 2)); break;
    case 'ko': q.rot = -88 * smooth(Math.min(1, p * 1.6)); q.squash = 0.1 * s; q.y = -20 * smooth(Math.min(1, p * 1.6)); q.wing = 0; break;
    case 'getup': q.rot = -88 * (1 - smooth(p)); break;
  }
  return q;
}
export const ACTION_MS: Record<ActionName, number> = { strike: 420, cast: 640, seal: 420, throw: 420, hurt: 380, dodge: 360, dash: 260, arrive: 520, focus: 700, victory: 700, ko: 700, getup: 600, item: 520 };
