// ============================================================
// The battle screen. It never decides anything: the battle engine (on this computer, or on the
// co-op server) sends events, and this plays each one as an animation, then asks the player for
// a move when it is their turn. Stage units are 480 x 270 (drawn at 2x).
// ============================================================
import { D, type LookDef } from '../../shared/data';
import type { Action, BEvent, SkillView, Unit, UnitState, Status } from '../../shared/battle/engine';
import { usable, strikeSkill, type Skill } from '../../shared/battle/engine';
import { audio } from '../core/audio';
import { $, $$, h, esc, wait as appWait, tween, doShake, doFlash, floatText, onKey, time, clamp, rand, FONT, type FloatKind } from '../core/app';
import { FX, ELC, SFX_EL, motion, REDUCED_MOTION, type Actor as FxActor, type Cols } from '../gfx/fx';
import { ninjaArt, type NinjaArt } from '../gfx/ninja';
import { creatureArt, type CreatureArt } from '../gfx/creatures';
import { describeSkill } from '../../shared/describe';
import { gradedBackground } from '../gfx/backgrounds';
import { stance, stanceFor, actionPose, cstance, cactionPose, ACTION_MS, HOLDS, type ActionName, type StanceKind } from '../gfx/poses';
import { WEAPON_ANGLE } from '../gfx/ninja';
import { iconImg } from '../gfx/icons';
import { drawTinted as tintDraw } from '../gfx/figures';
import { Ambient } from '../gfx/ambient';

/**
 * Where each fighter stands (feet), in stage units. Every spot is on the painted ground, which runs
 * from y 150 (where the floor meets the scenery) down to the action bar at about y 218.
 */
export const SLOTS: Record<string, [number, number]> = {
  player: [150, 187], a0: [104, 168], a1: [66, 202], pet: [198, 201], g0: [30, 180],
  e0: [340, 186], e1: [398, 169], e2: [432, 203], e3: [300, 169], e4: [296, 204], e5: [462, 183],
  boss: [398, 198], ba0: [300, 168], ba1: [300, 202], ba2: [456, 166], ba3: [458, 204],
  // co-op: six ninjas in two staggered rows, each pet just in front of its owner
  c0: [234, 183], c1: [176, 165], c2: [168, 202], c3: [114, 171], c4: [104, 204], c5: [50, 187],
  cp0: [262, 189], cp1: [203, 170], cp2: [196, 206], cp3: [141, 176], cp4: [132, 206], cp5: [78, 193],
};
const NINJA_H = 32; // stage units per scale step: a normal ninja (scale 2) is 64 tall

// ---------------------------------------------------------------- fighters on screen
class Actor implements FxActor {
  x: number; y: number; ox = 0; oy = 0; alpha = 1; flash = 0; phase = Math.random() * 2;
  h: number; w: number;
  act: { name: ActionName; t0: number; ms: number } | null = null;
  ninja: NinjaArt | null = null; beast: CreatureArt | null = null; k = 1;
  /** Labels popping on this fighter right now (so they stack instead of overlapping). */
  fl = 0; flT = -1e9;
  portrait: string | null = null;
  kind: StanceKind = 'reverse'; grip = 50;
  constructor(public u: Unit, look: LookDef | null, species: string | null, readonly speed: () => number, zoom = 1) {
    const [x, y] = SLOTS[u.slot] || [u.side === 'P' ? 120 : 360, 190];
    this.x = x; this.y = y;
    if (look) {
      this.ninja = ninjaArt(look); this.h = NINJA_H * u.scale * zoom; this.w = this.h * 0.42;
      this.kind = stanceFor(look.weapon); this.grip = WEAPON_ANGLE[look.weapon || ''] ?? 50;
    }
    else {
      this.beast = creatureArt(species || 'dummy');
      this.k = 0.078 * u.scale * (u.scale >= 3 ? 1.2 : 1) * zoom;
      this.h = (this.beast.height + this.beast.flies) * this.k; this.w = 150 * this.k;
    }
  }
  get side() { return this.u.side; }
  get dir() { return this.u.side === 'P' ? 1 : -1; }
  get mid() { return this.y + this.oy - this.h * 0.5; }
  get head() { return this.y + this.oy - this.h; }
  play(name: ActionName, ms = ACTION_MS[name]) { this.act = { name, t0: time, ms: ms / this.speed() }; }
  /** Draw the fighter's art with its feet at (x, y). */
  drawArt(c: CanvasRenderingContext2D, x: number, y: number) {
    const now = time, a = this.act;
    let p = a ? (now - a.t0) / a.ms : 0;
    if (a && p >= 1 && !HOLDS.has(a.name)) { this.act = null; p = 0; }
    if (this.ninja) {
      const base = stance(now, this.phase, false, this.kind, this.grip);
      const q = this.act ? actionPose(this.act.name, Math.min(1, p), base) : base;
      this.ninja.draw(c, x, y, this.h, q, this.u.side === 'E');
    } else if (this.beast) {
      const base = cstance(now, this.phase, this.beast.flies > 0 && !(this.u.dead && this.act?.name === 'ko'));
      const q = this.act ? cactionPose(this.act.name, Math.min(1, p), base) : base;
      this.beast.draw(c, x, y, this.k, q, this.u.side === 'E');
    }
  }
  /** For ghost afterimages. */
  draw = (c: CanvasRenderingContext2D, x: number, y: number, alpha: number) => drawTinted(c, this, x, y, alpha, 0, true);
}

/** The colour of each battleground's light, and how much of it falls on the fighters. */
const SCENE_LIGHT: Record<string, [string, number]> = {
  forest: ['#ff9a4a', 0.1], bamboo: ['#a8e0a0', 0.07], marsh: ['#7ab0a0', 0.12], caverns: ['#4a5aa0', 0.16], ridge: ['#ff7a3a', 0.13],
  shrine: ['#8a9aff', 0.1], veilcamp: ['#a04a6a', 0.14], night_village: ['#3a4a9a', 0.2], dream: ['#8a5ad8', 0.16], training: ['#ffd8a0', 0.06], arena: ['#ffd090', 0.07],
  frost: ['#d8ecff', 0.12], moon: ['#8a9aff', 0.18],
};
let sceneLight: [string, number] = ['#ffffff', 0];
// every fighter goes through a spare canvas: to take the scene's light, fade, flash white or be a dark clone
function drawTinted(c: CanvasRenderingContext2D, a: Actor, x: number, y: number, alpha: number, white: number, dark: boolean) {
  tintDraw(c, [x - a.w * 1.9, y - a.h * 1.45, a.w * 3.8, a.h * 1.7], ctx => a.drawArt(ctx, x, y), alpha, white, dark ? '#1a0e2e' : null, 0.85,
    { top: y - a.h, foot: y, dark: 0.34, col: sceneLight[0], colA: sceneLight[1] });
}

// ---------------------------------------------------------------- input
export interface InputRequest {
  unit: Unit;
  /** The items this player can use (their own bag). */
  bag: Record<string, number>;
  canTame: boolean; canFlee: boolean;
  /** What the computer would do: used when Auto is switched on mid-turn. */
  ai: () => Action;
}
export interface ViewOptions {
  bg: string; title: string; waves: number;
  /** Looks of each player's ninja, by owner id. */
  looks: Record<string, LookDef>;
  /** This screen's player. */
  me: string;
  settings: { speed: number; autoAllies: boolean; autoPet: boolean; flashes?: boolean };
  coop?: boolean;
}

// ---------------------------------------------------------------- the view
export class BattleView {
  fx = new FX();
  actors = new Map<string, Actor>();
  active: string | null = null;
  bossUid: string | null = null;
  auto = false;
  ui!: HTMLElement;
  private el!: Record<'tl' | 'log' | 'wave' | 'party' | 'hint' | 'acts' | 'tgts' | 'boss', HTMLElement>;
  private targeting: { list: Actor[] } | null = null;
  private hoverT: Actor | null = null;
  private pending: ((a: Action) => void) | null = null;
  private pendingReq: InputRequest | null = null;
  private back: (() => void) | null = null;
  private keyOff: (() => void) | null = null;
  private lastUse: SkillView | null = null;
  private chainPt: [number, number] | null = null;
  private hitN = 0;
  private sayTimer = 0;
  wave = 0;

  amb = new Ambient();
  constructor(readonly o: ViewOptions) { this.buildUI(); this.amb.set(o.bg); sceneLight = SCENE_LIGHT[o.bg] || ['#ffffff', 0]; motion.calm = REDUCED_MOTION || o.settings.flashes === false; }
  speed = () => this.o.settings.speed || 1;
  T = (ms: number) => ms / this.speed();
  wait = (ms: number) => appWait(this.T(ms));
  actor(uid: string | null | undefined) { return uid ? this.actors.get(uid) : undefined; }
  list(side?: 'P' | 'E') { return [...this.actors.values()].filter(a => !side || a.side === side); }
  alive(side: 'P' | 'E') { return this.list(side).filter(a => !a.u.dead); }

  // ---------------------------------------------------------------- fighters
  private lookOf(u: Unit): [LookDef | null, string | null] {
    if (u.kind === 'player') return [this.o.looks[u.owner] || null, null];
    if (u.kind === 'ally') return [D.ALLIES[u.id]!.look, null];
    if (u.kind === 'pet') return [null, D.PETS[u.id]!.sp];
    const def = D.ENEMIES[u.enemy || u.id];
    return def?.sprite.h ? [def.sprite.h, null] : [null, def?.sprite.c || 'dummy'];
  }
  add(u: Unit) {
    const [look, sp] = this.lookOf(u);
    // a full co-op squad is a crowd: everyone a little smaller (bosses keep their size)
    const a = new Actor(structuredClone(u), look, sp, this.speed, this.o.coop && u.side === 'P' ? 0.9 : 1);
    this.actors.set(u.uid, a);
    if (u.boss && !this.bossUid) this.bossUid = u.uid;
    return a;
  }
  /** The party runs in from the left. */
  async enter(units: Unit[]) {
    for (const [i, u] of units.entries()) {
      const a = this.add(u); a.ox = -230; a.play('dash', 900);
      // staggered, so the squad arrives one after another and lands into their stances
      void appWait(i * 70).then(() => tween(a, { ox: 0 }, 560, 'quad')).then(() => a.play('arrive'));
    }
    this.fx.speed = this.speed();
    this.refresh();
    await appWait(700 + units.length * 70);
  }
  private portraitOf(a: Actor) {
    if (!a.portrait) {
      const c = a.ninja ? a.ninja.portrait(64) : a.beast!.portrait(64);
      a.portrait = c.toDataURL();
    }
    return a.portrait;
  }

  // ---------------------------------------------------------------- frame
  update(dt: number) {
    this.fx.speed = this.speed();
    this.fx.update(dt);
    this.amb.update(dt);
    for (const a of this.actors.values()) if (a.flash > 0) a.flash = Math.max(0, a.flash - dt / 260);
    // statuses you can see: burning, poisoned, slowed, powered up...
    for (const a of this.actors.values()) {
      const u = a.u;
      if (u.dead || !u.st.length || a.alpha < 0.5) continue;
      (a as Actor & { sfx?: number }).sfx = ((a as Actor & { sfx?: number }).sfx || 0) + dt;
      if ((a as Actor & { sfx: number }).sfx < 110) continue;
      (a as Actor & { sfx: number }).sfx = 0;
      const h = a.h, w = a.w * 0.8, x = a.x + a.ox, R = () => (Math.random() - 0.5) * w * 2, F = this.fx;
      for (const s of u.st) {
        if (s.t === 'pyre') for (let i = 0; i < 3; i++) F.p(x + R(), a.y - Math.random() * h * 0.8, (Math.random() - 0.5) * 0.2, -0.5 - Math.random() * 0.6, 520, ['#1a0408', '#c02040', '#000000'][i]!, i === 1 ? 2 : 3.5, 0, i === 1);
        else if (s.t === 'exposed') { if (Math.random() < 0.35) F.p(x + R(), a.y - h * (0.3 + Math.random() * 0.6), 0, -0.2, 420, '#ff8a4a', 1.6, 0); }
        else if (s.t === 'fortify') { if (Math.random() < 0.3) F.p(x + R(), a.y - Math.random() * h * 0.5, 0, -0.25, 500, '#e8c890', 1.8, 0); }
        else if (s.t === 'burn') for (let i = 0; i < 3; i++) F.p(x + R(), a.y - Math.random() * h * 0.8, (Math.random() - 0.5) * 0.2, -0.6 - Math.random() * 0.6, 480, ['#ff6a2a', '#ffb03a', '#ffe06a'][i]!, i ? 2 : 3, 0);
        else if (s.t === 'poison') for (let i = 0; i < 2; i++) F.p(x + R(), a.y - Math.random() * h * 0.7, (Math.random() - 0.5) * 0.15, -0.35, 650, i ? '#5a8a2a' : '#b0f060', i ? 2 : 3, 0);
        else if (s.t === 'slow') { if (Math.random() < 0.4) F.p(x + R(), a.y - h * (0.5 + Math.random() * 0.4), 0, 0.5, 500, '#3fa7ff', 1.5, 0.02); }
        else if (s.t === 'weaken') { if (Math.random() < 0.4) F.p(x + R(), a.y - h * Math.random(), 0, 0.35, 500, '#8a6ab0', 2, 0); }
        else if (s.t === 'haste') { if (Math.random() < 0.5) F.p(x + (a.side === 'P' ? -w : w), a.y - Math.random() * h, a.side === 'P' ? -1.6 : 1.6, 0, 260, '#d8ffe8', 1.5, 0); }
        else if (s.t === 'power') { if (Math.random() < 0.5) F.p(x + R(), a.y - Math.random() * h * 0.6, 0, -0.9, 380, '#ff5a3a', 1.5, 0); }
        else if (s.t === 'critup') { if (Math.random() < 0.3) F.p(x + R(), a.y - Math.random() * h, 0, -0.3, 300, '#ffd860', 1.5, 0); }
        else if (s.t === 'regen') { if (Math.random() < 0.35) F.p(x + R(), a.y - Math.random() * h * 0.6, 0, -0.5, 500, '#5bd16b', 2, 0); }
      }
    }
  }
  draw(c: CanvasRenderingContext2D) {
    c.drawImage(gradedBackground(this.o.bg, 1, Math.hypot(c.getTransform().a, c.getTransform().b)), 0, 0, 960, 540);
    this.amb.draw(c);
    c.save(); c.scale(2, 2);
    const list = [...this.actors.values()].filter(a => a.alpha > 0.01).sort((a, b) => a.y - b.y);
    for (const a of list) this.drawActor(c, a);
    this.fx.draw(c);
    for (const a of list) if (!a.u.dead && a.alpha > 0.5) this.drawBars(c, a);
    if (this.targeting) this.drawTargets(c);
    this.fx.drawTop(c);
    if (time < this.impact.until) this.drawImpact(c, list);
    c.restore();
  }
  /** An anime impact frame: for a split second the scene turns to stark silhouettes and lines burst from the hit. */
  private impact = { until: 0, t0: 0, x: 0, y: 0, col: '#ffffff' };
  private impactFrame(t: Actor, col: string) {
    if (motion.calm) return;
    this.impact = { t0: time, until: time + 110 / this.speed(), x: t.x + t.ox, y: t.mid, col };
  }
  private drawImpact(c: CanvasRenderingContext2D, list: Actor[]) {
    const I = this.impact, inverted = time - I.t0 < (I.until - I.t0) * 0.45;
    c.fillStyle = inverted ? '#f2f2f4' : '#07070a'; c.fillRect(0, 0, 480, 270);
    // lines bursting out of the hit
    c.fillStyle = inverted ? '#07070a' : I.col; c.globalAlpha = 0.9;
    for (let i = 0; i < 26; i++) {
      const t = i / 26 * Math.PI * 2 + Math.random() * 0.12, r0 = 14 + Math.random() * 20, w = 0.02 + Math.random() * 0.03;
      c.beginPath(); c.moveTo(I.x + Math.cos(t) * r0, I.y + Math.sin(t) * r0);
      c.lineTo(I.x + Math.cos(t - w) * 520, I.y + Math.sin(t - w) * 520); c.lineTo(I.x + Math.cos(t + w) * 520, I.y + Math.sin(t + w) * 520); c.fill();
    }
    c.globalAlpha = 1;
    for (const a of list) if (!a.u.dead || a.alpha > 0.5) drawTinted(c, a, a.x + a.ox, a.y + a.oy, 1, inverted ? 0 : 1, inverted);
  }
  private drawActor(c: CanvasRenderingContext2D, a: Actor) {
    const u = a.u, x = a.x + a.ox, y = a.y + a.oy;
    // shadow on the ground
    const sw = Math.max(14, a.w * 0.62);
    c.globalAlpha = 0.3 * a.alpha; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, a.y + 1, sw, 4.5, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    if (this.active === u.uid && !u.dead) {
      const col = u.side === 'P' ? '#ffd860' : '#ff6a6a', pulse = 0.55 + 0.3 * Math.sin(time / 160);
      c.save(); c.globalAlpha = pulse; c.strokeStyle = col; c.lineWidth = 2; c.shadowColor = col; c.shadowBlur = 8;
      c.beginPath(); c.ellipse(x, a.y + 1, sw + 4, 6, 0, 0, Math.PI * 2); c.stroke(); c.restore();
    }
    if (has(u, 'clone')) drawTinted(c, a, x - 12 * a.dir, y, 0.35, 0, true);
    drawTinted(c, a, x, y, a.alpha * (u.dead && u.side === 'P' ? 0.7 : 1), a.flash * a.alpha, false);
    if (u.dead) return;
    const top = y - a.h;
    if (has(u, 'stun')) for (let i = 0; i < 3; i++) {
      const an = time / 220 + i * 2.094, sx = x + Math.cos(an) * 12, sy = top + 4 + Math.sin(an) * 3;
      star(c, sx, sy, 3.2, '#ffe14d');
    }
    if (has(u, 'taunt')) {
      const hy = top - 18 + Math.sin(time / 160) * 1.5;
      c.font = `900 14px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#1e1620'; c.strokeText('!', x + 18, hy); c.fillStyle = '#ff5a5a'; c.fillText('!', x + 18, hy);
    }
    if (has(u, 'shield')) {
      c.save(); c.globalAlpha = 0.4 + 0.12 * Math.sin(time / 200);
      const g = c.createRadialGradient(x, y - a.h / 2, a.h * 0.2, x, y - a.h / 2, a.h * 0.62);
      g.addColorStop(0, 'rgba(200,220,255,0)'); g.addColorStop(0.85, 'rgba(200,220,255,.25)'); g.addColorStop(1, 'rgba(230,240,255,.7)');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y - a.h / 2, a.w * 0.95, a.h * 0.62, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
  }
  private drawBars(c: CanvasRenderingContext2D, a: Actor) {
    const u = a.u;
    if (u.side === 'E' && u.uid === this.bossUid) return;
    const bw = u.kind === 'pet' ? 20 : a.u.scale > 2.4 ? 38 : 28, x = a.x + a.ox - bw / 2, y = a.head - 8, k = Math.max(0, u.hp / u.maxHP);
    // a thin slanted bar, like the menus: dark plate, then the colour, then a 1px shine
    const slant = (x0: number, w: number, hh: number) => { c.beginPath(); c.moveTo(x0 + 1.2, y); c.lineTo(x0 + w + 1.2, y); c.lineTo(x0 + w, y + hh); c.lineTo(x0, y + hh); c.closePath(); };
    c.fillStyle = 'rgba(8,9,12,.88)'; c.beginPath(); c.moveTo(x + 0.4, y - 1); c.lineTo(x + bw + 2.4, y - 1); c.lineTo(x + bw + 0.8, y + 3.6); c.lineTo(x - 1.2, y + 3.6); c.closePath(); c.fill();
    c.fillStyle = u.side === 'P' ? '#4fb36a' : '#d6293a'; slant(x, bw * k, 2.6); c.fill();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x + 1.2, y, Math.max(0, bw * k - 0.4), 0.6);
    let px = x;
    for (const s of u.st.slice(0, 7)) { c.fillStyle = D.STATUS[s.t]?.color || '#fff'; c.fillRect(px, y - 4.2, 2.6, 2.6); px += 3.8; }
    if (u.side === 'E' && u.tame && this.canTameNow) {
      const ok = u.hp / u.maxHP <= 0.6;
      c.save(); c.translate(x + bw + 5, y + 1); c.fillStyle = ok ? '#ffd860' : '#7a7a8a'; c.strokeStyle = '#1e1620'; c.lineWidth = 1;
      c.beginPath(); c.rect(-2, -4, 4, 7); c.fill(); c.stroke(); c.restore();
    }
  }
  canTameNow = false;
  /** A line for the start of the fight, instead of "Battle start!". */
  intro: string | null = null;
  private drawTargets(c: CanvasRenderingContext2D) {
    for (const a of this.targeting!.list) {
      if (a.u.dead) continue;
      const hov = this.hoverT === a, x = a.x + a.ox;
      const y = a.head - (hov ? 26 : 17) + Math.sin(time / (hov ? 90 : 150)) * (hov ? 3 : 2);
      c.save();
      c.globalAlpha = this.hoverT && !hov ? 0.3 : 1;
      const col = hov ? '#ff5a5a' : '#ffd860', s = hov ? 1.4 : 1;
      c.translate(x, y); c.scale(s, s);
      c.beginPath(); c.moveTo(-6, -4); c.lineTo(6, -4); c.lineTo(0, 5); c.closePath();
      c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 6; c.fill(); c.shadowBlur = 0; c.strokeStyle = '#1e1620'; c.lineWidth = 1.2; c.stroke();
      c.restore();
      if (hov) {
        c.save(); c.globalAlpha = 0.55 + 0.35 * Math.sin(time / 120); c.strokeStyle = '#ff5a5a'; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(x, a.y + 1, Math.max(16, a.w * 0.7), 5.5, 0, 0, Math.PI * 2); c.stroke(); c.restore();
      }
    }
  }

  // ---------------------------------------------------------------- HUD
  private buildUI() {
    const ui = h(`<div style="position:absolute;inset:0;pointer-events:none">
      <div class="b-top"><div class="wave"></div><div class="tl"></div></div>
      <div class="b-left"><div class="b-party panel"></div></div>
      <div class="boss-bar" style="display:none"><div class="top"><span class="bn"></span><span class="bl"></span></div><div class="bar"><i></i></div></div>
      <div class="b-log" style="opacity:0"></div>
      <div class="b-tools" style="pointer-events:auto">
        <button class="btn tiny" data-t="auto">Auto: Off</button><button class="btn tiny" data-t="speed">Speed 1x</button><button class="btn tiny" data-t="allies">Allies: Auto</button><button class="btn tiny" data-t="pet">Pet: Auto</button></div>
      <div class="tgts" style="position:absolute;inset:0;pointer-events:none"></div>
      <div class="b-timer" style="display:none"></div>
      <div class="b-bottom"><div class="b-actions panel" style="pointer-events:auto"><div class="hint"></div><div class="acts"></div></div></div>
    </div>`);
    this.ui = ui;
    this.el = { tl: $('.tl', ui), log: $('.b-log', ui), wave: $('.wave', ui), party: $('.b-party', ui), hint: $('.hint', ui), acts: $('.acts', ui), tgts: $('.tgts', ui), boss: $('.boss-bar', ui) };
    const set = this.o.settings, B = (k: string) => $(`[data-t=${k}]`, ui);
    const label = () => {
      B('auto').textContent = 'Auto: ' + (this.auto ? 'On' : 'Off'); B('auto').classList.toggle('sel', this.auto);
      B('speed').textContent = 'Speed ' + set.speed + 'x';
      if (B('allies')) B('allies').textContent = 'Allies: ' + (set.autoAllies ? 'Auto' : 'Manual');
      if (B('pet')) B('pet').textContent = 'Pet: ' + (set.autoPet !== false ? 'Auto' : 'Manual');
    };
    B('auto').onclick = () => {
      this.auto = !this.auto; label(); this.onAuto?.(this.auto);
      if (this.auto && this.pending && this.pendingReq) { const go = this.pending, r = this.pendingReq; go(r.ai()); }
    };
    B('speed').onclick = () => { set.speed = set.speed >= 3 ? 1 : set.speed + 1; label(); this.onSpeed?.(set.speed); };
    B('allies').onclick = () => { set.autoAllies = !set.autoAllies; label(); };
    B('pet').onclick = () => { set.autoPet = set.autoPet === false; label(); };
    label();
    if (this.o.coop) { B('allies').remove(); B('pet').remove(); } // in co-op, pets and allies always fight by themselves
    this.keyOff = onKey(e => this.onKey(e));
    this.updateWave();
  }
  onSpeed: ((v: number) => void) | null = null;
  onAuto: ((on: boolean) => void) | null = null;
  mount(root: HTMLElement) { root.appendChild(this.ui); }
  destroy() { this.cancelInput(); this.keyOff?.(); this.ui.remove(); this.fx.clear(); }
  /** Letterbox bars and a slanted title band sweeping across: the fight is on. */
  private opener(html: string) {
    const ms = Math.round(1300 / this.speed());
    const el = h(`<div class="b-start" style="--d:${ms}ms"><div class="bs-band"><div class="bs-txt">${html}</div></div></div>`);
    this.ui.appendChild(el); audio.sfx('swing');
    setTimeout(() => el.remove(), ms + 50);
  }
  say(text: string, ms = 1100) {
    const l = this.el.log; l.innerHTML = text; l.style.opacity = '1';
    clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => l.style.opacity = '0', this.T(ms) + 400);
  }
  updateWave() { const n = this.o.waves; this.el.wave.innerHTML = `${esc(this.o.title)}${n > 1 ? ` · Wave ${this.wave + 1}/${n}` : ''}`; }
  /** Turn order: who acts next, simulated from everyone's speed. */
  private renderTimeline() {
    const sim = this.list().filter(a => !a.u.dead).map(a => ({ a, ct: a.u.ct }));
    const out: Actor[] = [];
    for (let i = 0; i < 8 && sim.length; i++) { sim.sort((x, y) => x.ct - y.ct); const s = sim[0]!; out.push(s.a); s.ct += 100 / speedOf(s.a.u); }
    this.el.tl.innerHTML = out.map((a, i) => `<div class="t ${a.side === 'E' ? 'e' : ''} ${i === 0 ? 'now' : ''}" title="${esc(a.u.name)}"><img src="${this.portraitOf(a)}" alt=""></div>`).join('');
  }
  private renderParty() {
    // in co-op the list shows the ninjas; pets keep the bars over their heads
    const party = this.list('P').filter(a => !this.o.coop || a.u.kind !== 'pet');
    this.el.party.classList.toggle('many', party.length > (this.o.coop ? 3 : 4));
    this.el.party.innerHTML = party.map(a => { const u = a.u; return `<div class="b-unit ${u.uid === this.active ? 'act' : ''} ${u.dead ? 'dead' : ''}">
      <div class="nm"><i class="eldot el-${u.el}"></i>${esc(u.name)}</div>
      <div class="bars"><div class="bar hp-p"><i style="width:${(u.hp / u.maxHP) * 100}%"></i><b>${Math.ceil(u.hp)}/${u.maxHP}</b></div>
      ${u.kind === 'pet' ? '' : `<div class="bar cp"><i style="width:${(u.cp / Math.max(1, u.maxCP)) * 100}%"></i><b>${Math.floor(u.cp)}/${u.maxCP}</b></div>`}</div></div>`; }).join('');
    const b = this.actor(this.bossUid)?.u;
    if (b && !b.dead) {
      this.el.boss.style.display = 'block';
      $('.bn', this.el.boss).textContent = b.name; $('.bl', this.el.boss).textContent = 'Lv ' + b.level;
      ($('i', this.el.boss) as HTMLElement).style.width = (b.hp / b.maxHP * 100) + '%';
    } else this.el.boss.style.display = 'none';
  }
  refresh() { this.renderParty(); this.renderTimeline(); }

  /** A floating label over a fighter; ones that pop together stack upwards. */
  pop(a: Actor, text: string, kind: FloatKind, yFrac = 0.8, dx = 0) {
    const n = time - a.flT < 320 ? a.fl + 1 : 0;
    a.fl = n; a.flT = time;
    floatText((a.x + dx) * 2, (a.y - a.h * yFrac) * 2 - n * 30, text, kind);
  }
  // ---------------------------------------------------------------- playing events
  async play(events: BEvent[]) { for (const e of events) await this.step(e); }
  private hp(a: Actor, hp: number, kind: FloatKind | 'heal', delta: number, em = 1) {
    a.u.hp = hp;
    const y = (a.y - a.h * 0.65) * 2, x = a.x * 2;
    if (kind === 'heal') floatText(x, y, '+' + delta, 'heal');
    else floatText(x + rand(-12, 12), y, String(delta) + (kind === 'crit' ? '!' : ''), kind);
    if (em > 1 && kind !== 'heal') this.pop(a, 'WEAK!', 'statusweak', 0.98, 10);
    this.refresh();
  }
  private async step(e: BEvent) {
    const F = this.fx;
    switch (e.t) {
      case 'spawn': {
        const a = this.add(e.u);
        if (e.entrance) { a.oy = -140; a.alpha = 0; void tween(a, { oy: 0, alpha: 1 }, this.T(420), 'back').then(() => a.play('arrive')); F.burst(a.x, a.y - 10, ['#ffffff', '#c8c8d0', '#8a8a9a'], 18, 1.2, 600, 0, 3); }
        this.refresh(); break;
      }
      case 'rename': { const a = this.actor(e.u); if (a) a.u.name = e.name; break; }
      case 'turn': {
        this.active = e.u; this.refresh();
        if (e.n === 1) {
          const b = this.actor(this.bossUid);
          this.opener(b ? `<span class="bs-sub">Boss</span>${esc(b.u.name)}` : 'Battle start');
          if (this.intro) this.say(this.intro, 2400);
          await this.wait(this.intro ? 900 : 700);
        }
        break;
      }
      case 'cp': {
        const a = this.actor(e.u); if (!a) break;
        a.u.cp = e.cp;
        if (e.why === 'focus' || e.why === 'skill' || e.why === 'item') this.pop(a, '+' + e.amt + ' CP', 'cp', 0.6);
        this.refresh(); break;
      }
      case 'dot': {
        const a = this.actor(e.u)!;
        F.burst(a.x, a.y - 24, e.k === 'burn' ? ELC.fire! : e.k === 'pyre' || e.k === 'blood' ? ['#c02040', '#5a0a18', '#ff8a9a'] : ['#9ad84a', '#5a8a2a', '#d0ff8a'], 10, 0.8, 400, -0.01, 2);
        if (e.k === 'blood') this.pop(a, 'BLOOD PRICE', 'status', 0.98, 10);
        a.flash = 0.6; this.hp(a, e.hp, e.k === 'burn' || e.k === 'pyre' ? 'weak' : '', e.dmg);
        await this.wait(260); break;
      }
      case 'heal': {
        const a = this.actor(e.u)!;
        if (e.why === 'skill' || e.why === 'item') F.rise(a.x, a.y - 10, ELC.heal!, 12);
        this.hp(a, e.hp, 'heal', e.amt);
        if (e.why === 'skill') audio.sfx('heal');
        break;
      }
      case 'stunned': {
        const a = this.actor(e.u)!;
        this.say(`${esc(a.u.name)} is stunned!`, 700); this.pop(a, 'STUNNED', 'status', 0.9);
        F.burst(a.x, a.y - a.h * 0.6, ELC.lightning!, 8, 0.8, 400, 0, 2); a.play('hurt');
        await this.wait(650); break;
      }
      case 'focus': {
        const a = this.actor(e.u)!;
        this.say(`${esc(a.u.name)} focuses chakra.`, 700); audio.sfx('charge'); F.rise(a.x, a.y - 10, ELC.water!, 16); a.play('focus');
        await this.wait(600); break;
      }
      case 'skip': {
        const a = this.actor(e.u)!;
        this.say(`${esc(a.u.name)} holds back.`, 600); this.pop(a, 'SKIP', 'status', 0.8);
        await this.wait(500); break;
      }
      case 'endure': {
        const a = this.actor(e.u)!;
        this.say(`<span style="color:#c8ced8">${esc(a.u.name)} refuses to fall!</span>`, 900); this.pop(a, 'UNBREAKABLE', 'status', 1.05);
        audio.sfx('iron'); F.ring(a.x, a.y, '#ffffff', 6, 40, 600, 0.35); F.aura(a, ELC.iron!, 700); F.explode(a.x, a.mid, ELC.iron!, 18, { n: 18 }); doShake(4, 260);
        await this.wait(560); break;
      }
      case 'guard': {
        const pet = this.actor(e.u)!, own = this.actor(e.for)!;
        this.say(`${esc(pet.u.name)} leaps in front of ${esc(own.u.name)}!`, 800); audio.sfx('swing'); pet.play('dash', 220);
        const dx = own.x - pet.x + 18 * own.dir; F.trail(pet, ELC.bond!, 200);
        await tween(pet, { ox: dx }, this.T(160)); F.ring(pet.x + pet.ox, pet.mid, '#5ad8c0', 4, 24, 380, 1);
        void appWait(this.T(420)).then(() => tween(pet, { ox: 0 }, this.T(200)));
        break;
      }
      case 'revive': {
        const a = this.actor(e.u)!;
        a.u.dead = false; a.u.hp = e.hp; a.u.st = []; a.alpha = 0; a.oy = 0; a.act = null;
        F.pillar(a.x, a.y + 2, ['#8ad8ff', '#ffffff'], 24, 200, 800); F.rise(a.x, a.y, ['#ffffff', '#8ad8ff', '#c8ffd0'], 20);
        audio.sfx('heal'); await tween(a, { alpha: 1 }, this.T(360)); a.play('arrive');
        floatText(a.x * 2, (a.y - a.h * 0.7) * 2, 'REVIVED', 'heal'); this.refresh();
        await this.wait(300); break;
      }
      case 'rush': {
        const a = this.actor(e.u)!;
        this.pop(a, 'NEXT TURN!', 'status', 1.0); F.streaks(a.x - 40, a.x + 40, a.y - a.h, a.y, ELC.wind!, 420); audio.sfx('wind');
        break;
      }
      case 'flee': {
        this.say('You try to escape…', 700); await this.wait(700);
        if (e.ok) { audio.sfx('wind'); for (const a of this.alive('P')) { a.play('dash'); tween(a, { ox: -300 }, this.T(500), 'in'); } await this.wait(450); }
        else { this.say("Couldn't escape!", 700); audio.sfx('error'); await this.wait(600); }
        break;
      }
      case 'use': {
        const u = this.actor(e.u)!, s = e.skill, tg = e.targets.map(id => this.actor(id)!).filter(Boolean);
        this.lastUse = s; this.chainPt = null; this.hitN = 0;
        const elc = D.ELEMENTS[s.el as keyof typeof D.ELEMENTS]?.color || D.TALENTS[s.el]?.color || '#ffffff';
        this.say(`${esc(u.u.name)}: <span style="color:${elc}">${esc(s.isStrike ? 'Strike' : s.name)}</span>`, 900);
        if (s.mult && s.tgt === 'random') break; // each swing is animated on its own
        await this.anim(u, s, tg, 0);
        break;
      }
      case 'swing': { const u = this.actor(e.u)!, t = this.actor(e.tg)!; this.hitN = 0; await this.anim(u, this.lastUse!, [t], e.i); break; }
      case 'back': {
        const u = this.actor(e.u)!;
        if (u.ox !== 0) await tween(u, { ox: 0 }, this.T(160));
        break;
      }
      case 'miss': {
        const t = this.actor(e.u)!;
        if (e.clone) { this.pop(t, 'CLONE!', 'miss', 0.7); F.burst(t.x - 10, t.y - t.h * 0.5, ELC.shadow!, 12, 1, 400, 0, 2); audio.sfx('miss'); break; }
        this.pop(t, 'MISS', 'miss', 0.7); audio.sfx('miss'); t.play('dodge');
        await tween(t, { ox: t.side === 'P' ? -12 : 12 }, 90); tween(t, { ox: 0 }, 160);
        break;
      }
      case 'hit': {
        const t = this.actor(e.u)!;
        if (this.hitN++ > 0) await this.wait(60);
        t.flash = 1; t.play('hurt');
        audio.sfx(e.crit ? 'crit' : 'hit');
        if (e.crit || (e.big && this.hitN === 1)) this.impactFrame(t, ELC[this.lastUse?.el || 'none']?.[0] || '#ffffff');
        if (e.crit || e.big) doShake(e.crit ? 4 : 3, 220);
        const kb = t.side === 'P' ? -6 : 6; tween(t, { ox: kb }, 70).then(() => tween(t, { ox: 0 }, 200));
        if (e.absorbed) this.pop(t, '-' + e.absorbed + ' shield', 'status', 0.95, 14);
        this.hp(t, e.hp, e.crit ? 'crit' : (e.em > 1 ? 'weak' : ''), e.dmg, e.em);
        break;
      }
      case 'status': {
        const t = this.actor(e.u)!, S = D.STATUS[e.k];
        if (!S) break;
        this.pop(t, S.name.toUpperCase() + (S.bad ? '' : '!'), 'status', 0.98, 10);
        audio.sfx(S.bad ? 'debuff' : 'buff');
        if (e.k === 'stun') F.burst(t.x, t.y - t.h * 0.6, ELC.lightning!, 8, 0.8, 400, 0, 2);
        t.u.st = t.u.st.filter(x => x.t !== e.k).concat([{ t: e.k, turns: e.turns } as Status]);
        break;
      }
      case 'shield': {
        const t = this.actor(e.u)!; this.pop(t, 'SHIELD', 'status', 0.98, 10); audio.sfx('shield');
        if (!has(t.u, 'shield')) t.u.st.push({ t: 'shield', turns: 3, v: e.amt } as Status);
        break;
      }
      case 'cleanse': { const t = this.actor(e.u)!; F.rise(t.x, t.y, ['#ffffff', '#c8ffd0', '#8ad8ff'], 10); t.u.st = t.u.st.filter(x => !D.STATUS[x.t]?.bad); break; }
      case 'ko': await this.ko(this.actor(e.u)!); break;
      case 'item': {
        const u = this.actor(e.u)!, it = D.ITEMS[e.id]!;
        this.say(`${esc(u.u.name)} uses ${esc(it.name)}.`, 800); audio.sfx('heal'); u.play('item');
        for (const id of e.targets) { const t = this.actor(id); if (t) F.rise(t.x, t.y - 10, ELC.heal!, 14); }
        await this.wait(300); break;
      }
      case 'tame': await this.tame(e); break;
      case 'tamehint': setTimeout(() => this.say('It\'s weak! Now press <b class="gold-t">Tame</b>!', 2500), 300); break;
      case 'speech': {
        const u = this.actor(e.u)!; const sp = this.speech(u, e.text);
        audio.sfx('alarm'); await this.wait(1300); sp.remove(); audio.sfx('summon');
        break;
      }
      case 'wave': {
        await this.wait(500);
        this.wave = e.w; this.o.waves = e.of; this.updateWave(); this.bossUid = null;
        for (const [id, a] of this.actors) if (a.side === 'E') this.actors.delete(id);
        audio.sfx('alarm'); this.say(`Wave ${e.w + 1}!`, 900);
        await this.wait(300);
        break;
      }
      case 'yield': { const a = this.actor(e.u); if (a) a.play('hurt'); break; }
      case 'end': this.active = null; this.refresh(); break;
      case 'sync': this.sync(e.active, e.units); break;
    }
  }
  /** Everyone's true numbers from the engine (fixes any drift from the animations). */
  sync(active: string | null, units: UnitState[]) {
    this.active = active;
    for (const s of units) {
      const a = this.actor(s.uid); if (!a) continue;
      const wasDead = a.u.dead;
      Object.assign(a.u, { hp: s.hp, cp: s.cp, dead: s.dead, st: s.st, ct: s.ct, cds: s.cds });
      if (wasDead && !s.dead) { a.alpha = 1; a.play('getup'); }
    }
    this.refresh();
  }
  private async ko(t: Actor) {
    t.u.dead = true; t.u.st = [];
    audio.sfx('ko');
    if (t.side === 'E') {
      this.fx.burst(t.x, t.mid, ['#ffffff', '#c8c8d0', '#8a8a9a'], 20, 1.4, 600, -0.01, 3);
      t.flash = 1; t.play('ko'); tween(t, { alpha: 0, oy: 6 }, this.T(600));
    } else { t.play('ko'); this.pop(t, 'K.O.', 'miss', 0.8); }
    if (t.u.uid === this.bossUid) { doShake(6, 500); doFlash('#ffffff', 0.6); }
    this.refresh();
    await this.wait(120);
  }
  speech(a: Actor, text: string) {
    const el = h(`<div class="panel" style="position:absolute;left:${(a.x + a.ox) * 2}px;top:${(a.head - 12) * 2}px;transform:translate(-50%,-100%);max-width:300px;padding:6px 14px;font:700 15px var(--display);z-index:5"></div>`);
    el.textContent = text; this.ui.appendChild(el);
    return el;
  }
  private async tame(e: Extract<BEvent, { t: 'tame' }>) {
    const u = this.actor(e.u)!, t = this.actor(e.tg)!, it = D.ITEMS[e.charm]!, P = D.PETS[e.pet]!;
    this.say(`${esc(u.u.name)} throws a ${esc(it.name)}!`, 1200);
    audio.sfx('swing'); u.play('throw');
    await this.wait(140);
    await this.fx.orb(u.x + 10 * u.dir, u.y - u.h * 0.55, t.x, t.mid, { cols: ['#f4e8c8', '#d03a32'], size: 6, arc: 30, ms: 420 });
    this.fx.ring(t.x, t.mid, '#ffd860', 4, 30, 500, 1);
    for (let i = 0; i < e.shakes; i++) {
      await tween(t, { ox: -4 }, 90); await tween(t, { ox: 4 }, 90); await tween(t, { ox: 0 }, 90);
      audio.sfx('turn'); await appWait(280);
    }
    if (e.ok) {
      audio.sfx('tame'); this.fx.burst(t.x, t.mid, ['#ffd860', '#ffffff', '#f6a8c8'], 30, 2, 800, 0, 3);
      await tween(t, { alpha: 0, oy: -10 }, 400);
      t.u.dead = true;
      this.say(`<span class="gold-t">${esc(P.name)}</span> was tamed!`, 1600); await appWait(1200);
    } else {
      audio.sfx('tamefail'); this.fx.burst(t.x, t.mid, ['#f4e8c8', '#d03a32'], 16, 1.5, 500, 0.05, 2);
      this.say(`It broke free! (${Math.round(e.chance * 100)}% chance) It's angry now!`, 1400); await appWait(1000);
    }
    this.refresh();
  }

  // ---------------------------------------------------------------- the end
  async victory() {
    for (const [i, a] of this.alive('P').entries()) { void appWait(i * 80).then(() => a.play('victory', 900)); }
    await appWait(300);
  }

  // ---------------------------------------------------------------- jutsu animations
  /** Ultimates get their moment even on fast speed. */
  private cutMs() { return 1150 / Math.min(this.speed(), 1.5); }
  private async cutIn(u: Actor, s: SkillView, secret = false) {
    const col = D.ELEMENTS[s.el as keyof typeof D.ELEMENTS]?.color || D.TALENTS[s.el]?.color || '#ffffff';
    const ms = secret ? this.cutMs() * 1.45 : this.cutMs();
    const tal = secret ? D.TALENTS[s.el] : null;
    const el = h(`<div class="cutin ${secret ? 'secret' : ''}" style="--c:${col};--d:${Math.round(ms)}ms"><div class="ci-band"><div class="ci-face"></div><div class="ci-txt"><div class="ci-sub">${esc(u.u.name)} · ${secret ? 'Secret Art' + (tal ? ' of ' + esc(tal.name) : '') : 'Ultimate'}</div><div class="ci-name">${esc(s.name)}</div></div></div></div>`);
    const face = u.ninja ? u.ninja.portrait(220, 'shout') : u.beast!.portrait(220);
    $('.ci-face', el).appendChild(face);
    this.ui.appendChild(el);
    audio.sfx('gong');
    if (secret) { this.fx.letterbox(ms + this.T(1400), 30); this.fx.darken(ms + 600, 0.75, '#020104'); void appWait(ms * 0.35).then(() => audio.sfx('summon')); }
    else this.fx.darken(1750, 0.6);
    void this.fx.focus(240, 150, ms, secret ? col : '#ffffff');
    await appWait(ms); el.remove();
  }
  /** A giant glowing copy of a fighter (a spirit form), drawn inside an effect. */
  private spirit(c: CanvasRenderingContext2D, a: Actor, x: number, y: number, k: number, col: string, alpha: number) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.scale(k, k);
    tintDraw(c, [-a.w * 1.9, -a.h * 1.45, a.w * 3.8, a.h * 1.7], ctx => a.drawArt(ctx, 0, 0), alpha, 0, col, 0.88);
    c.restore();
  }
  /** The two secret arts of each talent: the showpieces of the game. */
  private async secretArt(u: Actor, s: SkillView, targets: Actor[]) {
    const F = this.fx, wait = this.wait, T = this.T, dir = u.dir;
    const cols: Cols = ELC[s.el] || ELC.none!;
    const mid = (v: Actor) => v.y - v.h * 0.5;
    const foes = this.alive(u.side === 'P' ? 'E' : 'P'), all = targets.length ? targets : foes;
    const cx = all.length ? all.reduce((a, t) => a + t.x, 0) / all.length : 360;
    const burst = (cs: Cols, k = 1) => { for (const t of all) F.explode(t.x, mid(t), cs, 20 * k, { n: 18 }); };
    u.play('seal'); F.sigil(u.x + u.ox, u.y + 1, cols[0]!, 1400, 40); F.aura(u, cols, 1200);
    switch (s.fx) {
      case 'eclipse': {
        audio.sfx('shadow');
        F.darken(2600, 0.5, '#12041f');
        F.sun(cx, 52, 30, ['#8a5ad8', '#d0b0ff', '#ffffff'], 2500, true);
        await wait(700);
        // the caster melts into shadow and cuts everything, again and again
        await tween(u, { alpha: 0 }, T(140));
        for (let i = 0; i < 14; i++) {
          const t = all[i % all.length]!; if (!t) break;
          const ang = R01() * Math.PI * 2, gx = t.x + Math.cos(ang) * 26;
          F.ghost(u, gx, t.y, 260);
          const r = 14 + R01() * 16;
          F.line(t.x - r, mid(t) - r * 0.6 * (i % 2 ? 1 : -1), t.x + r, mid(t) + r * 0.6 * (i % 2 ? 1 : -1), i % 3 ? '#b07cff' : '#ffffff', 220);
          F.burst(t.x, mid(t), ELC.shadow!, 6, 1.2, 300, 0, 2);
          if (i % 3 === 0) audio.sfx('shadow');
          await wait(55);
        }
        for (const t of all) { F.slash(t.x, mid(t), '#d0b0ff', 34, 1, 380); F.slash(t.x, mid(t), '#8a5ad8', 30, -1, 420); }
        doFlash('#b07cff', 0.55); doShake(8, 520); burst(ELC.shadow!, 1.3);
        await tween(u, { alpha: 1 }, T(160));
        await wait(160);
        break;
      }
      case 'legion': {
        audio.sfx('shadow');
        F.darken(1800, 0.4, '#12041f'); F.shadowGrow(u.x, u.y + 2, 80, 900);
        const spots = [-70, -48, -26, 26, 48, 70, -90, 90];
        spots.forEach((dx, i) => void appWait(T(80 * i)).then(() => { F.ghost(u, u.x + dx * 0.55, u.y + (i % 2 ? 4 : -3), 1300); F.burst(u.x + dx * 0.55, u.y - 10, ELC.shadow!, 8, 0.8, 400, -0.01, 2); }));
        await wait(760);
        F.pillar(u.x, u.y + 2, ['#8a5ad8', '#d0b0ff'], 30, 200, 700); F.ring(u.x, u.y, '#d0b0ff', 6, 70, 600, 0.35);
        doFlash('#8a5ad8', 0.3); audio.sfx('buff');
        await wait(420);
        break;
      }
      case 'colossus': {
        audio.sfx('iron');
        F.darken(2600, 0.45, '#0a0c12');
        F.cracks(u.x, u.y + 2, '#2a2a30', 1500, 60);
        const gx = u.x - 34 * dir;
        void F.colossus(gx, u.y + 8, dir, ['#c8ced8', '#ffffff', '#ffe06a'], 2400, 175);
        await wait(700); audio.sfx('summon'); doShake(3, 500);
        await wait(700);
        // the fist comes down: the whole enemy line is smashed
        audio.sfx('boom');
        for (const t of all) { F.cracks(t.x, t.y, '#1a1a20', 900, 60); F.spikes(t.x, t.y + 2, ELC.iron!, 600, 44, 5); F.explode(t.x, t.y - 12, ELC.iron!, 26, { debris: ['#8a90a0', '#c8ced8'], n: 22 }); }
        for (const f of this.alive(u.side)) F.ring(f.x, mid(f), '#ffe06a', 6, 30, 700, 1.1);
        doFlash('#ffffff', 0.6); doShake(10, 650);
        await wait(700);
        break;
      }
      case 'colossusfist': {
        const t = all[0]!;
        audio.sfx('iron'); F.darken(1900, 0.45, '#0a0c12');
        void F.colossus(u.x - 30 * dir, u.y + 8, dir, ['#c8ced8', '#ffffff', '#ffe06a'], 1500, 140);
        await wait(760);
        audio.sfx('swing');
        await F.fist(t.x, mid(t), ['#c8ced8', '#ffffff'], 420);
        audio.sfx('boom'); this.impactFrame(t, '#ffffff');
        F.cracks(t.x, t.y, '#1a1a20', 900, 70); F.explode(t.x, mid(t), ELC.iron!, 34, { debris: ['#8a90a0', '#c8ced8'], n: 28 }); F.ring(t.x, t.y, '#ffffff', 6, 90, 600, 0.3);
        doFlash('#ffffff', 0.5); doShake(11, 600);
        await wait(360);
        break;
      }
      case 'pyre': {
        const t = all[0]!;
        audio.sfx('fire'); F.darken(2200, 0.55, '#1a0206');
        F.blackFlame(u.x + u.ox, u.y + 2, 30, 50, 1100);
        await wait(600);
        u.play('cast');
        await F.orb(u.x + 12 * dir, mid(u), t.x, mid(t), { cols: ['#1a0408', '#c02040', '#ff8a9a'], size: 9, arc: 20, ms: 420, trail: 1 });
        audio.sfx('boom'); this.impactFrame(t, '#c02040');
        F.sigil(t.x, t.y + 1, '#c02040', 1400, 34);
        F.blackFlame(t.x, t.y + 2, 56, 88, 1500);
        F.explode(t.x, mid(t), ['#c02040', '#1a0408', '#ff8a9a'], 26, { n: 24, smoke: true });
        doFlash('#c02040', 0.4); doShake(7, 500);
        await wait(700);
        break;
      }
      case 'petals': {
        audio.sfx('wind');
        F.darken(2600, 0.5, '#14020a');
        F.burst(u.x, mid(u), ['#c02040', '#5a0a18', '#ff8a9a'], 24, 1.6, 600, 0.04, 2.5); u.flash = 0.8;
        F.sigil(u.x + u.ox, u.y + 1, '#ff8a9a', 1600, 26);
        await wait(500);
        const x0 = u.side === 'P' ? -30 : 510, x1 = u.side === 'P' ? 520 : -40;
        void F.petalStorm(x0, x1, 40, 240, ['#e0304a', '#ff8a9a', '#ffd0d8', '#a01030'], 1900, 110);
        await wait(500);
        for (let i = 0; i < 12; i++) {
          const t = all[i % all.length]!; if (!t) break;
          F.slash(t.x + (R01() - 0.5) * 16, mid(t) + (R01() - 0.5) * 20, i % 2 ? '#ff8a9a' : '#e0304a', 12 + R01() * 10, i % 2 ? 1 : -1, 240);
          if (i % 3 === 0) audio.sfx('hit');
          await wait(60);
        }
        for (const t of all) F.burst(t.x, mid(t), ['#e0304a', '#ff8a9a', '#ffd0d8'], 26, 2.2, 700, 0.03, 3);
        doFlash('#e0304a', 0.45); doShake(8, 500);
        await wait(360);
        break;
      }
      case 'spiritbeast': {
        const pet = [...this.actors.values()].find(a => a.u.kind === 'pet' && a.u.owner === u.u.owner && !a.u.dead);
        const src = pet || u, col = '#5ad8c0';
        audio.sfx('wind'); F.darken(2600, 0.5, '#02100e');
        if (pet) { F.threads([[u.x, mid(u)], [pet.x, mid(pet)]], col, 1200); F.aura(pet, ELC.bond!, 1200); pet.play('seal'); }
        await wait(650); audio.sfx('summon');
        const x0 = u.side === 'P' ? 20 : 460, x1 = u.side === 'P' ? 560 : -80, k = pet ? 3.4 : 2.2, baseY = 222;
        void F.add(1100, (ctx, p) => {
          const x = x0 + (x1 - x0) * ease2(p), bob = Math.abs(Math.sin(p * 16)) * -8;
          this.spirit(ctx, src, x, baseY + bob, k, col, 0.55 * (p > 0.85 ? (1 - p) / 0.15 : 1));
          if (Math.random() < 0.9) F.p(x - 30 * dir, baseY - Math.random() * src.h * k * 0.8, -dir * 1.2, -0.3, 420, Math.random() < 0.5 ? col : '#ffffff', 2, 0);
        }, true);
        F.streaks(Math.min(x0, x1), Math.max(x0, x1), 90, 230, ELC.bond!, 1000);
        for (const t of all) void appWait(T(1100 * clamp01((t.x - x0) / (x1 - x0)))).then(() => { F.explode(t.x, mid(t), ELC.bond!, 24, { n: 20 }); doShake(5, 240); audio.sfx('hit'); });
        await wait(1150);
        doFlash('#5ad8c0', 0.35);
        break;
      }
      case 'spiritward': {
        const team = this.alive(u.side);
        audio.sfx('water'); F.darken(1800, 0.35, '#02100e');
        F.threads(team.map(f => [f.x, mid(f)] as [number, number]), '#5ad8c0', 1500);
        for (const f of team) { F.sigil(f.x, f.y + 1, '#5ad8c0', 1300, 20); F.aura(f, ELC.bond!, 1200); }
        await wait(700);
        for (const f of team) { F.pillar(f.x, f.y + 2, ['#5ad8c0', '#ffffff'], 18, 160, 700); F.rise(f.x, f.y, ['#c8fff0', '#5ad8c0', '#ffffff'], 16); }
        audio.sfx('heal'); doFlash('#c8fff0', 0.25);
        await wait(420);
        break;
      }
      default: { burst(cols); await wait(300); }
    }
  }
  private async anim(u: Actor, s: SkillView, targets: Actor[], idx: number) {
    const F = this.fx, dir = u.dir, wait = this.wait, T = this.T;
    const el = s.el;
    const cols: Cols = ELC[el] || ELC.none!;
    const t = targets[0] || u;
    const mid = (v: Actor) => v.y - v.h * 0.5;
    const tx = t.x, ty = mid(t);
    const ux = u.x + 14 * dir, uy = u.y - u.h * 0.55;
    const sfx = SFX_EL[el] || 'hit';
    const fx = s.fx || 'strike';
    const all = targets;
    const ult = !s.isStrike && s.lvl >= 38 && (D.EL_ORDER as string[]).includes(s.el) && u.side === 'P' && u.u.kind !== 'pet';
    const lunge = async () => { const dx = (t.x - u.x) - 34 * dir * (t.u.scale / 2); audio.sfx('swing'); u.play('dash', 220); await tween(u, { ox: dx }, T(170), 'in'); u.play('strike', 380); };
    const comeBack = async () => { if (!s.mult || u.side === 'E' || u.u.kind === 'pet') { await wait(40); tween(u, { ox: 0, alpha: 1 }, T(180)); } };
    const melee = ['strike', 'claw', 'bite', 'firepunch', 'palm', 'ironhit', 'shadow'].includes(fx);
    const secret = !!D.JUTSU[s.id]?.secret && !s.isStrike;
    if (secret && idx === 0) { await this.cutIn(u, s, true); await this.secretArt(u, s, targets); return; }
    if (ult && idx === 0) await this.cutIn(u, s);
    if (!s.melee && !s.isStrike && idx === 0 && (u.side === 'P' || s.cd >= 2)) {
      u.play(s.mult ? 'cast' : 'seal');
      F.charge(u.x, uy, cols, ult ? 520 : 340);
      tween(u, { oy: -6 }, T(90)).then(() => tween(u, { oy: 0 }, T(120)));
      // a chakra circle under their feet, and chakra rising around them
      F.sigil(u.x + u.ox, u.y + 1, cols[0]!, ult ? 900 : 620, ult ? 30 : 22); F.aura(u, cols, ult ? 620 : 360);
      await wait(ult ? 300 : 190);
    } else if (!melee && idx >= 0) u.play(s.mult ? (['fireball', 'waterball', 'rock', 'spark', 'slash', 'whip'].includes(fx) ? 'throw' : 'cast') : 'seal');
    switch (fx) {
      // ---- close combat ----
      case 'strike': case 'claw': case 'bite': {
        if (s.melee || fx === 'strike' || u.side === 'E' || u.u.kind === 'pet') await lunge();
        const c: Cols = s.el && s.el !== 'none' ? cols : ['#ffffff', '#e8e8f0', '#c8c8d8'];
        if (fx === 'claw') for (let i = 0; i < 3; i++) F.line(tx - 12 + i * 7 * dir, ty - 12, tx - 4 + i * 7 * dir, ty + 10, i === 1 ? '#ffffff' : c[0]!, 170 + i * 30);
        else if (fx === 'bite') F.jaws(tx, ty, c[0]!, 230);
        else F.slash(tx, ty, c[0]!, 14, dir);
        F.burst(tx, ty, c, 10, 1.2, 350, 0, 2); F.glow(tx, ty, c[1] || c[0]!, 10, 200);
        if (fx !== 'strike' && el && el !== 'none') audio.sfx(sfx);
        await wait(110); await comeBack();
        break;
      }
      case 'firepunch': case 'palm': case 'ironhit': {
        const c = fx === 'firepunch' ? ELC.fire! : fx === 'palm' ? ELC.lightning! : ELC.iron!;
        if (fx === 'palm') F.sparkle(u.x + 10 * dir, uy, c, 260);
        F.trail(u, c, 200);
        await lunge();
        if (fx === 'firepunch') { F.explode(tx, ty, ELC.fire!, 18, { smoke: true }); F.slash(tx, ty, '#ffe06a', 16, dir); }
        else if (fx === 'palm') { F.bolt(tx, ty - 28, tx, ty + 12, '#ffe14d', 220, 3); F.bolt(tx - 14, ty, tx + 14, ty - 6, '#ffffff', 180, 1); F.explode(tx, ty, ELC.lightning!, 14, { n: 14 }); doFlash('#fff6a0', 0.2); }
        else { F.explode(tx, ty, ELC.iron!, 22, { debris: ['#8a90a0', '#c8ced8'] }); doShake(4, 220); }
        audio.sfx(fx === 'ironhit' ? 'iron' : sfx);
        await wait(110); await comeBack();
        break;
      }
      case 'shadow': {
        F.burst(u.x + u.ox, mid(u), ELC.shadow!, 14, 1, 400, 0, 2);
        await tween(u, { alpha: 0 }, T(120)); u.ox = (t.x - u.x) - 30 * dir;
        F.burst(u.x + u.ox, mid(u), ELC.shadow!, 14, 1, 400, 0, 2);
        u.play('strike', 360);
        await tween(u, { alpha: 1 }, T(100));
        F.line(tx - 12, ty - 12, tx + 12, ty + 12, '#b07cff', 200); F.line(tx + 12, ty - 12, tx - 12, ty + 12, '#d0b0ff', 240);
        F.glow(tx, ty, '#8a5ad8', 14, 260); audio.sfx('shadow');
        await wait(120); await comeBack();
        break;
      }
      // ---- projectiles ----
      case 'fireball': case 'waterball': case 'rock': {
        const o = fx === 'fireball' ? { cols: el === 'fire' ? cols : ELC.fire!, size: 7, ms: 320, arc: 6, rise: 0.3 } : fx === 'waterball' ? { cols: ELC.water!, size: 6, ms: 280, arc: 3 } : { cols: ELC.earth!, size: 8, ms: 340, arc: 14 };
        audio.sfx(fx === 'rock' ? 'earth' : fx === 'waterball' ? 'water' : 'fire');
        await F.orb(ux, uy, tx, ty, o);
        if (fx === 'fireball') F.explode(tx, ty, o.cols, 16, { smoke: true });
        else if (fx === 'waterball') { F.explode(tx, ty, ELC.water!, 12, { g: 0.1 }); F.splash(tx, ty, ELC.water!); }
        else F.explode(tx, ty, ELC.earth!, 14, { debris: ELC.earth });
        break;
      }
      case 'spark': {
        audio.sfx('lightning');
        F.bolt(ux, uy, tx, ty, '#ffe14d', 180, 2); await wait(60); await F.bolt(ux, uy, tx, ty, '#ffffff', 120, 1);
        F.explode(tx, ty, ELC.lightning!, 10, { n: 12 });
        break;
      }
      case 'boulder': {
        audio.sfx('earth');
        F.shadowGrow(tx, t.y, 30, 380);
        await F.orb(tx + 16 * dir, -24, tx, ty, { cols: ELC.earth, size: 22, ms: 380, accel: true, trail: 0.6 });
        F.explode(tx, t.y - 6, ELC.earth!, 30, { debris: ELC.earth, smoke: true, n: 30 }); F.cracks(tx, t.y, '#3a2a1a', 600, 50);
        doShake(6, 320);
        break;
      }
      case 'chain': {
        audio.sfx('lightning');
        const from = idx > 0 && this.chainPt ? this.chainPt : [ux, uy] as [number, number];
        await F.bolt(from[0], from[1], tx, ty, '#ffe14d', 200, 2);
        F.bolt(from[0], from[1], tx, ty, '#ffffff', 120, 1); F.explode(tx, ty, ELC.lightning!, 10, { n: 10 });
        this.chainPt = [tx, ty];
        break;
      }
      // ---- wind ----
      case 'slash': {
        audio.sfx('wind');
        await F.blade(ux, uy, tx, ty, cols, 220);
        F.slash(tx, ty, cols[0]!, 16, dir, 240); F.burst(tx, ty, cols, 8, 1.2, 300, 0, 2);
        await wait(80);
        break;
      }
      case 'bigslash': {
        audio.sfx('wind');
        F.line(tx - 22, ty - 18, tx + 22, ty + 18, cols[0]!, 220); await wait(70); F.line(tx + 22, ty - 18, tx - 22, ty + 18, '#ffffff', 220);
        F.ring(tx, ty, cols[1] || '#fff', 4, 34, 360, 1); F.burst(tx, ty, cols, 12, 1.5, 360, 0, 2); doFlash('#ffffff', 0.25);
        await wait(160);
        break;
      }
      case 'cyclone': {
        audio.sfx('wind');
        await F.tornado(ux, tx, t.y, cols, 420, 40);
        F.slash(tx, ty, '#ffffff', 12, dir, 200);
        break;
      }
      case 'tempest': {
        audio.sfx('wind');
        for (let k = 0; k < 2; k++) { const a = Math.random() * 3.14; F.line(tx - Math.cos(a) * 16, ty - Math.sin(a) * 16, tx + Math.cos(a) * 16, ty + Math.sin(a) * 16, k ? '#ffffff' : cols[0]!, 180); }
        F.burst(tx, ty, cols, 8, 1.4, 300, 0, 2); F.streaks(tx - 40, tx + 40, ty - 16, ty + 16, cols, 200);
        await wait(150);
        break;
      }
      case 'crescent': {
        audio.sfx('wind'); doFlash('#d8ffe8', 0.3);
        F.streaks(u.side === 'P' ? 200 : 290, u.side === 'P' ? 470 : 20, 110, 190, ELC.wind!, 480);
        await F.crescent(u.side === 'P' ? 200 : 290, u.side === 'P' ? 470 : 20, 150, ELC.wind!, 480);
        break;
      }
      case 'skyslash': {
        audio.sfx('wind');
        await F.screenSlash(dir, 260);
        doFlash('#ffffff', 0.4);
        for (const tt of all) { F.slash(tt.x, mid(tt), '#d8ffe8', 26, -dir, 300); F.explode(tt.x, mid(tt), ELC.wind!, 14, { n: 12 }); }
        await wait(200);
        break;
      }
      case 'storm': {
        audio.sfx('wind');
        for (const tt of all) F.tornado(tt.x, tt.x, tt.y, ELC.wind!, 760, 70);
        F.streaks(0, 480, 60, 220, ELC.wind!, 700);
        await wait(260);
        for (const tt of all) F.bolt(tt.x + rand(-10, 10), 0, tt.x, tt.y - 10, '#ffe14d', 300, 2);
        audio.sfx('lightning'); doFlash('#d8ffe8', 0.3); doShake(5, 420); await wait(320);
        break;
      }
      // ---- sweeping attacks ----
      case 'flamewave': {
        audio.sfx(sfx);
        for (const tt of all) F.ribbon(ux, uy, tt.x, mid(tt), cols, 320, 20 + Math.random() * 30, 5);
        F.sweep(u.side === 'P' ? 220 : 260, u.side === 'P' ? 470 : 10, 110, 190, cols, 420);
        await wait(300);
        all.forEach(tt => F.explode(tt.x, mid(tt), cols, 12, { n: 12, smoke: el === 'fire' }));
        break;
      }
      case 'wave': {
        audio.sfx('water');
        F.waveWall(u.side === 'P' ? 200 : 280, u.side === 'P' ? 500 : -20, 205, 80, ELC.water!, 640);
        await wait(400);
        all.forEach(tt => F.splash(tt.x, mid(tt), ELC.water!));
        break;
      }
      case 'rockslide': {
        audio.sfx('earth');
        all.forEach((tt, i) => void appWait(T(i * 70)).then(() => F.orb(tt.x + 30, -10, tt.x, mid(tt), { cols: ELC.earth, size: 10, ms: 300, accel: true })));
        await wait(300 + all.length * 70);
        all.forEach(tt => F.explode(tt.x, mid(tt), ELC.earth!, 12, { debris: ELC.earth, n: 10 })); doShake(3, 220);
        break;
      }
      case 'static': {
        audio.sfx('lightning');
        const pts: [number, number][] = [[ux, uy], ...all.map(tt => [tt.x, mid(tt)] as [number, number])];
        for (let i = 0; i < pts.length - 1; i++) F.bolt(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], cols[0]!, 300, 1);
        all.forEach(tt => F.sparkle(tt.x, mid(tt), cols, 320));
        await wait(240);
        break;
      }
      case 'screech': {
        audio.sfx('wind');
        F.arcwave(ux, uy, dir, cols, 460, 4);
        await wait(300);
        all.forEach(tt => F.ring(tt.x, mid(tt), cols[0]!, 4, 22, 300, 1));
        break;
      }
      case 'ashcloud': {
        audio.sfx('fire');
        F.arcwave(ux, uy, dir, ['#6a6270', '#ff6a2a'], 360, 2);
        await wait(200);
        for (const tt of all) F.smog(tt.x, mid(tt), 34, 26, ['#3a3440', '#4a4450', '#5a5260', '#6a6270'], 950);
        await wait(420);
        break;
      }
      // ---- big elemental strikes ----
      case 'firepillar': {
        audio.sfx('fire');
        for (const tt of all) F.ring(tt.x, tt.y, '#ff6a2a', 4, 22, 300, 0.35);
        await wait(160);
        for (const tt of all) { F.pillar(tt.x, tt.y + 2, ELC.fire!, 22, tt.h + 70, 620); F.explode(tt.x, tt.y - 4, ELC.fire!, 14, { smoke: true }); F.rise(tt.x, tt.y, ELC.fire!, 18, 24); }
        doShake(3, 260); await wait(280);
        break;
      }
      case 'bind': {
        audio.sfx('water');
        for (const tt of all) { const r = Math.max(14, tt.h * 0.6); F.bubble(tt.x, mid(tt), r, ELC.water!, 700); F.swirl(tt.x, mid(tt), ELC.water!, r, 600); }
        await wait(420);
        break;
      }
      case 'sunfall': {
        audio.sfx('boom');
        const per = all.length > 1 ? 2 : 3;
        for (const tt of all) for (let k = 0; k < per; k++) {
          const hx = tt.x + (k - 1) * 8;
          void appWait(T(k * 110 + Math.random() * 60)).then(() => F.orb(hx - 50, -10, hx, tt.y - 14, { cols: ELC.fire, size: 9, ms: 360, accel: true, rise: 0.3 })).then(() => F.explode(hx, tt.y - 14, ELC.fire!, 16, { smoke: true, n: 14 }));
        }
        await wait(560); doShake(5, 380);
        break;
      }
      case 'thunder': {
        audio.sfx('lightning'); doFlash('#ffffff', 0.45);
        for (const tt of all) { F.bolt(tt.x + rand(-12, 12), 0, tt.x, tt.y - 10, '#ffe14d', 320, 3); void appWait(T(90)).then(() => F.bolt(tt.x + rand(-12, 12), 0, tt.x, tt.y - 10, '#ffffff', 220, 2)); F.ring(tt.x, tt.y, '#ffe14d', 4, 40, 420, 0.3); }
        doShake(5, 360); await wait(300);
        all.forEach(tt => F.explode(tt.x, mid(tt), ELC.lightning!, 14, { n: 14 }));
        break;
      }
      case 'quake': {
        audio.sfx('earth');
        for (const tt of all) F.cracks(tt.x, tt.y, '#2a1e12', 600, 44);
        doShake(6, 520); await wait(220);
        for (const tt of all) { F.spikes(tt.x, tt.y + 2, ELC.earth!, 520, 36, 4); F.explode(tt.x, tt.y - 6, ELC.earth!, 14, { debris: ELC.earth, n: 12 }); }
        await wait(260);
        break;
      }
      // ---- ultimates ----
      case 'firedragon': {
        audio.sfx('boom');
        const x0 = u.side === 'P' ? 120 : 360, x1 = u.side === 'P' ? 560 : -80;
        F.dragon(x0, x1, 150, ELC.fire!, 900);
        for (const tt of all) void appWait(T(900 * clamp((tt.x - x0) / (x1 - x0), 0, 1))).then(() => { F.explode(tt.x, mid(tt), ELC.fire!, 22, { smoke: true, n: 20 }); doShake(4, 200); audio.sfx('fire'); });
        await wait(820);
        break;
      }
      case 'maelstrom': {
        audio.sfx('water');
        for (const tt of all) F.whirl(tt.x, tt.y, ELC.water!, 30, 760);
        await wait(420);
        all.forEach(tt => F.splash(tt.x, mid(tt), ELC.water!)); doShake(4, 300);
        break;
      }
      case 'pillar': {
        audio.sfx('earth');
        for (const tt of all) F.cracks(tt.x, tt.y, '#3a2a1a', 700, 46);
        await wait(200);
        for (const tt of all) { F.spikes(tt.x, tt.y + 2, ELC.earth!, 700, 70, 5); F.explode(tt.x, tt.y - 10, ELC.earth!, 18, { debris: ELC.earth, n: 16 }); }
        for (const f of this.alive(u.side)) F.ring(f.x, mid(f), '#e8c890', 6, 28, 600, 1.1);
        doShake(6, 420); await wait(320);
        break;
      }
      case 'judgment': {
        audio.sfx('lightning');
        for (const tt of all) F.ring(tt.x, tt.y, '#ffe14d', 30, 4, 360, 0.35);
        await wait(300);
        for (const tt of all) { F.pillar(tt.x, tt.y + 2, ['#ffe14d', '#ffffff'], 30, 280, 640); F.bolt(tt.x - 20, 0, tt.x, tt.y - 10, '#ffffff', 300, 2); F.bolt(tt.x + 18, 0, tt.x, tt.y - 10, '#ffe14d', 300, 2); F.ring(tt.x, tt.y, '#fff6a0', 4, 70, 520, 0.3); }
        doFlash('#fff6a0', 0.75); doShake(7, 450); await wait(300);
        break;
      }
      case 'blizzard': {
        audio.sfx('wind');
        F.streaks(u.side === 'P' ? 180 : 300, u.side === 'P' ? 480 : 0, 100, 230, ['#ffffff', '#c8ecff', '#8ad8ff'], 600);
        for (const tt of all) { F.burst(tt.x, mid(tt), ['#ffffff', '#c8ecff', '#8ad8ff'], 14, 1.4, 500, 0.01, 2); F.glow(tt.x, mid(tt), '#c8ecff', 16, 400); }
        await wait(380);
        break;
      }
      // ---- Chapter 2 jutsu ----
      case 'lance': {
        audio.sfx('fire');
        await F.orb(ux, uy, tx, ty, { cols: ['#ffffff', '#ffe06a', '#ff6a2a'], size: 5, arc: 0, ms: 200, trail: 1, accel: true });
        F.line(tx - 30 * dir, ty, tx + 60 * dir, ty, '#ffe06a', 260); F.explode(tx, ty, ELC.fire!, 20, { smoke: true, n: 18 }); doShake(4, 220);
        await wait(160);
        break;
      }
      case 'mark': {
        audio.sfx('fire');
        await F.orb(ux, uy, tx, ty, { cols: ['#ff8a4a', '#ffe06a'], size: 4, arc: 24, ms: 300 });
        F.sigil(tx, ty, '#ff8a4a', 900, 18); F.ring(tx, ty, '#ffb03a', 4, 26, 500, 1); F.burst(tx, ty, ELC.fire!, 14, 1.2, 400, 0, 2);
        await wait(300);
        break;
      }
      case 'nova': {
        audio.sfx('fire');
        const sy = t.y - t.h - 34;
        void F.sun(tx, sy, 20, ELC.fire!, 1250);
        await wait(760);
        await F.orb(tx, sy, tx, ty, { cols: ['#ffffff', '#ffe06a', '#ff6a2a'], size: 10, arc: 0, ms: 180, accel: true });
        audio.sfx('boom'); F.explode(tx, ty, ELC.fire!, 38, { smoke: true, n: 30 }); F.ring(tx, t.y, '#ffe06a', 6, 80, 600, 0.3);
        doFlash('#ffd080', 0.6); doShake(8, 480);
        await wait(300);
        break;
      }
      case 'rebirth': {
        audio.sfx('water');
        const xs = all.map(f => f.x), x0 = Math.min(...xs) - 40, x1 = Math.max(...xs) + 40;
        F.waveWall(x0, x1, 232, 70, ['#8ad8ff', '#ffffff', '#3fa7ff'], 900);
        await wait(420);
        for (const f of all) { F.pillar(f.x, f.y + 2, ['#8ad8ff', '#ffffff'], 20, 200, 800); F.rise(f.x, f.y, ['#ffffff', '#8ad8ff', '#c8ffd0'], 14); }
        doFlash('#c8f0ff', 0.35); await wait(360);
        break;
      }
      case 'stormnet': {
        audio.sfx('lightning');
        for (let i = 0; i < all.length; i++) { const a = all[i]!, b = all[(i + 1) % all.length]!; if (a !== b) F.bolt(a.x, mid(a), b.x, mid(b), '#ffe14d', 420, 2); F.bolt(a.x, 0, a.x, mid(a), '#ffffff', 300, 1); }
        for (const tt of all) F.ring(tt.x, mid(tt), '#fff6a0', 4, 26, 420, 1);
        doFlash('#fff6a0', 0.3); await wait(380);
        break;
      }
      case 'cage': {
        audio.sfx('lightning');
        for (const tt of all) F.cage(tt.x, tt.y + 2, tt.h + 14, '#ffe14d', 800);
        await wait(300);
        for (const tt of all) F.bolt(tt.x, 0, tt.x, tt.y - tt.h * 0.5, '#ffffff', 280, 2);
        doFlash('#fff6a0', 0.35); doShake(4, 300); await wait(420);
        break;
      }
      case 'sovereign': {
        audio.sfx('lightning');
        F.darken(1900, 0.55, '#0a0c1a'); F.cloud(cxOf(all), 40, 300, 1700);
        await wait(300);
        for (let k = 0; k < 3; k++) {
          for (const tt of all) F.bolt(tt.x + (Math.random() - 0.5) * 40, 0, tt.x, tt.y - 8, k % 2 ? '#ffe14d' : '#ffffff', 260, 2);
          doFlash('#fff6a0', 0.35); audio.sfx('lightning'); await wait(160);
        }
        for (const tt of all) { F.pillar(tt.x, tt.y + 2, ['#ffe14d', '#ffffff'], 34, 280, 700); F.ring(tt.x, tt.y, '#fff6a0', 4, 80, 600, 0.3); }
        doFlash('#ffffff', 0.8); doShake(9, 520); await wait(360);
        break;
      }
      case 'mountain': {
        audio.sfx('earth');
        const xs = all.map(f => f.x), bx = (u.side === 'P' ? Math.min(...xs) - 30 : Math.max(...xs) + 30);
        F.wallRise(bx, 236, 150, ELC.earth!, 1300); doShake(5, 700);
        await wait(600);
        for (const f of all) { F.ring(f.x, mid(f), '#e8c890', 6, 30, 700, 1.1); F.rise(f.x, f.y, ELC.earth!, 12); }
        audio.sfx('shield'); await wait(400);
        break;
      }
      // ---- support ----
      case 'heal_rain': {
        audio.sfx('water');
        const xs = all.map(f => f.x), cx = (Math.min(...xs) + Math.max(...xs)) / 2, w = Math.max(60, Math.max(...xs) - Math.min(...xs) + 50);
        F.cloud(cx, 70, w, 900); await wait(200);
        F.rain(cx, 78, w, ELC.water!, 600);
        for (const tt of all) { F.rise(tt.x, tt.y, ELC.heal!, 10); F.glow(tt.x, mid(tt), '#5bd16b', 14, 500); }
        await wait(380);
        break;
      }
      case 'heal_one': {
        audio.sfx('water');
        await F.orb(ux, uy - 10, tx, ty, { cols: ELC.water, size: 6, ms: 300, arc: 30 });
        F.splash(tx, ty, ELC.water!); F.rise(tx, t.y, ELC.heal!, 14); F.glow(tx, ty, '#5bd16b', 16, 500);
        await wait(200);
        break;
      }
      case 'mist': {
        audio.sfx('wind');
        for (const tt of all) for (let i = 0; i < 14; i++) F.p(tt.x + rand(-26, 26), tt.y - rand(0, 46), rand(-0.35, 0.35), -0.08, 1100, i % 3 ? '#e8f4ff' : '#c8dcf0', 5, 0, false);
        await wait(360);
        break;
      }
      case 'shield': case 'ironshield': {
        const c: Cols = fx === 'ironshield' ? ELC.iron! : ['#e8c890', '#c99a5b', '#ffffff'];
        for (const tt of all) F.converge(tt.x, mid(tt), c, 440);
        await wait(260);
        for (const tt of all) { F.ring(tt.x, mid(tt), c[0]!, 6, 28, 500, 1.1); F.glow(tt.x, mid(tt), c[0]!, 16, 360); }
        audio.sfx(fx === 'ironshield' ? 'iron' : 'shield'); await wait(200);
        break;
      }
      case 'bubble': {
        audio.sfx('water');
        for (const tt of all) F.bubble(tt.x, mid(tt), Math.max(14, tt.h * 0.6), ELC.water!, 700);
        audio.sfx('shield'); await wait(380);
        break;
      }
      case 'wall': {
        audio.sfx('earth');
        F.wallRise(u.side === 'P' ? 238 : 262, 210, 100, ['#8a6438', '#a87a48', '#e8c890'], 900);
        doShake(3, 260); await wait(260);
        for (const tt of all) F.ring(tt.x, mid(tt), '#e8c890', 6, 26, 500, 1.1);
        audio.sfx('shield'); await wait(220);
        break;
      }
      case 'taunt': {
        audio.sfx('shield');
        F.bang(u.x + u.ox, u.head - 6, 800, 2); F.aura(u, ['#ff5a5a', '#ff9a7a', '#ffffff'], 650); F.ring(u.x, mid(u), '#ff5a5a', 6, 40, 460, 1); F.ring(u.x, u.y, '#ff5a5a', 4, 34, 520, 0.35); doShake(2, 160);
        await wait(380);
        break;
      }
      case 'breeze': {
        audio.sfx('wind');
        F.streaks(u.side === 'P' ? 0 : 480, u.side === 'P' ? 260 : 220, 100, 210, ELC.wind!, 520);
        for (const tt of all) F.rise(tt.x, tt.y, s.buff === 'regen' ? ELC.heal! : ELC.wind!, 12);
        await wait(420);
        break;
      }
      case 'charge': {
        audio.sfx('charge');
        for (const tt of all) { F.sparkle(tt.x, mid(tt), ELC.lightning!, 480); F.glow(tt.x, mid(tt), '#ffe14d', 16, 420); }
        await wait(400);
        break;
      }
      case 'aura_fire': case 'ironaura': {
        const c = fx === 'aura_fire' ? ELC.fire! : ELC.iron!;
        audio.sfx(fx === 'aura_fire' ? 'fire' : 'iron');
        for (const tt of all) { F.aura(tt, c, 700); F.ring(tt.x, tt.y, c[0]!, 4, 30, 500, 0.35); F.rise(tt.x, tt.y, fx === 'ironaura' ? ELC.heal! : c, 14); }
        await wait(440);
        break;
      }
      case 'howl': {
        audio.sfx('buff');
        F.arcwave(u.x, uy, dir, ['#ff6a3d', '#ffb03a', '#ffffff'], 420, 3); F.arcwave(u.x, uy, -dir, ['#ff6a3d', '#ffb03a', '#ffffff'], 420, 3);
        for (const tt of all) F.rise(tt.x, tt.y, ['#ff6a3d', '#ffb03a', '#ffffff'], 12);
        await wait(400);
        break;
      }
      case 'clone': {
        audio.sfx('shadow');
        F.ghost(u, u.x, u.y, 500, -18 * dir); F.ghost(u, u.x, u.y, 500, 18 * dir); F.burst(u.x, mid(u), ELC.shadow!, 14, 1, 400, 0, 2);
        await wait(420);
        break;
      }
      case 'shadowmulti': {
        audio.sfx('shadow');
        F.ghost(u, tx - 16 * dir, t.y, 260);
        F.line(tx - 14, ty + 10, tx + 14, ty - 12, '#b07cff', 200); F.burst(tx, ty, ELC.shadow!, 10, 1.2, 300, 0, 2);
        await wait(160);
        break;
      }
      case 'whip': {
        audio.sfx('water');
        F.ribbon(ux, uy, tx, ty, ELC.water!, 300, 36, 4); await wait(190);
        F.splash(tx, ty, ELC.water!);
        break;
      }
      default: { audio.sfx(sfx); F.explode(tx, ty, cols, 14); await wait(200); }
    }
  }

  // ---------------------------------------------------------------- choosing a move
  private onKey(e: KeyboardEvent) {
    if (!this.pending) return false;
    if (e.key === 'Escape' && this.back) { this.back(); return true; }
    if (/^[1-9]$/.test(e.key)) { const b = $$('.jbtn:not(.off)', this.el.acts)[+e.key - 1]; if (b) { b.click(); return true; } }
    if (e.key.toLowerCase() === 'a') { const b = $('[data-a=strike]', this.el.acts); if (b) { b.click(); return true; } }
    if (e.key.toLowerCase() === 's') { const b = $('[data-a=skip]', this.el.acts); if (b) { b.click(); return true; } }
    return false;
  }
  cancelInput() { this.pending = null; this.pendingReq = null; this.targeting = null; this.hoverT = null; this.el.tgts.innerHTML = ''; this.el.acts.innerHTML = ''; this.el.hint.textContent = ''; }
  setHint(html: string) { this.el.hint.innerHTML = html; }
  /** Ask this screen's player for a move. */
  input(req: InputRequest): Promise<Action> {
    return new Promise(res => {
      this.pending = a => { this.cancelInput(); res(a); };
      this.pendingReq = req;
      this.mainMenu(req);
    });
  }
  private mainMenu(req: InputRequest) {
    const u = req.unit;
    this.back = null; this.targeting = null; this.hoverT = null; this.el.tgts.innerHTML = '';
    const isPet = u.kind === 'pet';
    this.el.hint.innerHTML = `<b class="gold-t">${esc(u.name)}</b>'s turn. ${isPet ? 'Choose a move, or Skip (S).' : u.kind === 'ally' ? 'Choose a jutsu, Strike (A) or Skip (S).' : 'Choose a jutsu (keys 1–8) or Strike (A).'}`;
    const jb = (s: Skill) => {
      const cd = u.cds[s.id] || 0, ok = usable(u, s);
      const col = D.ELEMENTS[s.el as keyof typeof D.ELEMENTS]?.color || D.TALENTS[s.el]?.color || '#a9b0d6';
      return `<button class="jbtn ${ok ? '' : 'off'}" data-j="${esc(s.id)}" title="${esc(s.desc || describeSkill(s))}"><span class="eb" style="background:${col};color:${col}"></span>
        ${esc(s.name)}<small>${isPet ? (s.tgt === 'enemy' ? 'Single' : s.tgt === 'enemies' ? 'All foes' : s.tgt === 'random' ? 'Random foes' : 'Support') : (s.cp ? s.cp + ' CP' : 'Free')}</small>${cd > 0 ? `<span class="cd">⟳${cd}</span>` : ''}</button>`;
    };
    const tameOk = req.canTame && this.alive('E').some(e => e.u.tame) && u.kind === 'player';
    const items = Object.keys(req.bag).filter(k => D.ITEMS[k]?.battle && req.bag[k]! > 0);
    const normal = u.skills.filter(s => !D.JUTSU[s.id]?.secret), secrets = u.skills.filter(s => D.JUTSU[s.id]?.secret);
    const secretReady = secrets.some(s => usable(u, s)), secretCol = D.TALENTS[secrets[0]?.el || '']?.color || '#d6293a';
    this.el.acts.innerHTML = `<div class="bmain"><div class="jgrid scroll">${normal.map(jb).join('')}</div>
      <div class="b-acts">
        ${secrets.length ? `<button class="btn secret ${secretReady ? 'ready' : 'cool'}" data-a="secret" style="--sc:${secretCol}" title="Your secret talent arts">Secret</button>` : ''}
        ${isPet ? '' : `<button class="btn" data-a="strike">Strike</button><button class="btn" data-a="focus" title="Restore 30% chakra and guard">Focus</button>`}
        ${u.kind === 'player' ? `<button class="btn ${items.length ? '' : 'off'}" data-a="items">Items</button>` : ''}
        ${u.kind === 'player' && req.canFlee ? `<button class="btn" data-a="flee">Flee</button>` : ''}
        ${tameOk ? `<button class="btn gold" data-a="tame">Tame</button>` : ''}
        ${u.kind === 'pet' || u.kind === 'ally' ? `<button class="btn" data-a="skip" title="Do nothing this turn">Skip</button>` : ''}
      </div></div>`;
    $$('.jbtn', this.el.acts).forEach(b => b.onclick = () => { const s = u.skills.find(x => x.id === b.dataset.j)!; this.chooseTarget(req, s); });
    const A = (n: string) => $(`[data-a=${n}]`, this.el.acts);
    if (A('strike')) A('strike').onclick = () => this.chooseTarget(req, strikeSkill());
    if (A('focus')) A('focus').onclick = () => this.pending?.({ type: 'focus' });
    if (A('flee')) A('flee').onclick = () => this.pending?.({ type: 'flee' });
    if (A('skip')) A('skip').onclick = () => this.pending?.({ type: 'skip' });
    if (A('items')) A('items').onclick = () => this.itemMenu(req);
    if (A('secret')) A('secret').onclick = () => this.secretMenu(req, secrets, jb);
    if (A('tame')) A('tame').onclick = () => this.tameMenu(req);
  }
  private chooseTarget(req: InputRequest, s: Skill) {
    const u = req.unit;
    const need = s.tgt === 'enemy' ? 'foe' : (s.tgt === 'ally' || s.tgt === 'lowally' ? 'friend' : null);
    if (!need) { this.pending?.({ type: 'skill', skill: s.id }); return; }
    const list = need === 'foe' ? this.alive(u.side === 'P' ? 'E' : 'P') : this.alive(u.side);
    if (list.length === 1) { this.pending?.({ type: 'skill', skill: s.id, target: list[0]!.u.uid }); return; }
    this.pickTarget(req, list, `Choose a target for <b class="gold-t">${esc(s.name)}</b>. (Esc to go back)`, t => this.pending?.({ type: 'skill', skill: s.id, target: t.u.uid }), s);
  }
  private pickTarget(req: InputRequest, list: Actor[], hint: string, cb: (t: Actor) => void, s?: Skill | null, filter?: (t: Actor) => boolean) {
    this.el.hint.innerHTML = hint;
    this.targeting = { list };
    this.back = () => this.mainMenu(req);
    this.el.acts.innerHTML = `<div class="row wrap" style="gap:6px">${list.map((t, i) => {
      const em = s && s.el && t.side === 'E' ? D.elMult(s.el, t.u.el) : 1, ok = !filter || filter(t);
      return `<button class="btn small ${ok ? '' : 'off'}" data-i="${i}">${esc(t.u.name)} <span class="small-t ${t.u.hp / t.u.maxHP < 0.35 ? 'el-fire' : 'muted'}">${Math.round(t.u.hp / t.u.maxHP * 100)}%</span>${em > 1 ? ' <span class="el-wind small-t">WEAK</span>' : ''}</button>`;
    }).join('')}<button class="btn small red" data-b="1">Back</button></div>`;
    const hover = (i: number | null) => {
      this.hoverT = i == null ? null : list[i]!;
      $$('[data-i]', this.el.acts).forEach(b => b.classList.toggle('hov', +b.dataset.i! === i));
      $$('.tgt', this.el.tgts).forEach(d => d.classList.toggle('hov', +d.dataset.i! === i));
    };
    $$('[data-i]', this.el.acts).forEach(b => { b.onclick = () => cb(list[+b.dataset.i!]!); b.onmouseenter = () => hover(+b.dataset.i!); b.onmouseleave = () => hover(null); });
    $('[data-b]', this.el.acts).onclick = () => this.back?.();
    // the fighters themselves are clickable
    this.el.tgts.innerHTML = '';
    list.forEach((t, i) => {
      if (filter && !filter(t)) return;
      const w = Math.max(40, t.w * 1.6), hh = t.h + 6;
      const d = h(`<div class="tgt" style="left:${t.x * 2}px;top:${(t.y + 4) * 2}px;width:${w * 2}px;height:${hh * 2}px;pointer-events:auto"><div class="tn">${esc(t.u.name)}</div></div>`);
      d.dataset.i = String(i); d.onclick = () => cb(list[i]!); d.onmouseenter = () => hover(i); d.onmouseleave = () => hover(null);
      this.el.tgts.appendChild(d);
    });
  }
  private secretMenu(req: InputRequest, list: Skill[], jb: (s: Skill) => string) {
    const u = req.unit;
    this.back = () => this.mainMenu(req);
    this.el.hint.innerHTML = 'Secret arts: the strongest techniques you know. The mightiest need a turn or two to gather power, and take a while to return. (Esc to go back)';
    this.el.acts.innerHTML = `<div class="bmain"><div class="jgrid scroll">${list.map(jb).join('')}</div>
      <div class="b-acts"><button class="btn red" data-b="1">Back</button></div></div>`;
    $('[data-b]', this.el.acts).onclick = () => this.mainMenu(req);
    $$('.jbtn', this.el.acts).forEach(b => b.onclick = () => { const s = u.skills.find(x => x.id === b.dataset.j)!; if (usable(u, s)) this.chooseTarget(req, s); });
  }
  private itemMenu(req: InputRequest) {
    const u = req.unit, bag = req.bag;
    const items = Object.keys(bag).filter(k => D.ITEMS[k]?.battle && bag[k]! > 0);
    this.back = () => this.mainMenu(req);
    this.el.hint.innerHTML = 'Use an item. (Esc to go back)';
    this.el.acts.innerHTML = `<div class="bmain"><div class="jgrid scroll">${items.map(k => `<button class="jbtn" data-k="${k}"><span>${iconImg(D.ITEMS[k]!.icon, 2)} ${esc(D.ITEMS[k]!.name)} ×${bag[k]! | 0}</span><small>${esc(D.ITEMS[k]!.desc)}</small></button>`).join('')}</div>
      <div class="b-acts"><button class="btn red" data-b="1">Back</button></div></div>`;
    $('[data-b]', this.el.acts).onclick = () => this.mainMenu(req);
    $$('[data-k]', this.el.acts).forEach(b => b.onclick = () => {
      const id = b.dataset.k!, it = D.ITEMS[id]!;
      if (it.tgt === 'ally') this.pickTarget(req, this.alive(u.side), `Use <b class="gold-t">${esc(it.name)}</b> on…`, t => this.pending?.({ type: 'item', id, target: t.u.uid }));
      else this.pending?.({ type: 'item', id, target: u.uid });
    });
  }
  private tameMenu(req: InputRequest) {
    const bag = req.bag, charms = ['charm', 'mooncharm'].filter(c => (bag[c] || 0) > 0);
    const go = (charm: string) => {
      const list = this.alive('E').filter(e => e.u.tame);
      this.pickTarget(req, list, `Throw a <b class="gold-t">${esc(D.ITEMS[charm]!.name)}</b>. The target must be below 60% HP. Lower HP means better odds.`, t => this.pending?.({ type: 'tame', charm, target: t.u.uid }), null, t => t.u.hp / t.u.maxHP <= 0.6);
    };
    if (charms.length === 1) return go(charms[0]!);
    this.back = () => this.mainMenu(req);
    this.el.hint.innerHTML = 'Which charm?';
    this.el.acts.innerHTML = `<div class="row" style="gap:8px">${charms.map(c => `<button class="btn" data-c="${c}">${iconImg(D.ITEMS[c]!.icon, 2)} ${esc(D.ITEMS[c]!.name)} ×${bag[c]! | 0}</button>`).join('')}<button class="btn red" data-b="1">Back</button></div>`;
    $$('[data-c]', this.el.acts).forEach(b => b.onclick = () => go(b.dataset.c!));
    $('[data-b]', this.el.acts).onclick = () => this.mainMenu(req);
  }
}

// ---------------------------------------------------------------- small helpers
const has = (u: Unit, t: string) => u.st.some(s => s.t === t);
const sval = (u: Unit, t: string) => u.st.find(s => s.t === t)?.v || 0;
const speedOf = (u: Unit) => u.agi * (has(u, 'haste') ? 1 + sval(u, 'haste') : 1) * (has(u, 'slow') ? 0.65 : 1);
function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, r: number) {
  r = Math.min(r, w / 2, hh / 2); c.beginPath();
  if (w <= 0) return;
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + hh, r); c.arcTo(x + w, y + hh, x, y + hh, r); c.arcTo(x, y + hh, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = col; c.strokeStyle = '#1e1620'; c.lineWidth = 0.8; c.fill(); c.stroke();
}
const R01 = Math.random;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease2 = (p: number) => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const cxOf = (l: Actor[]) => l.length ? l.reduce((a, t) => a + t.x, 0) / l.length : 360;
