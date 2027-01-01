// ============================================================
// Story scenes: painted backdrop, characters on stage, dialogue boxes, choices, and the little
// script language the chapters are written in. Ported from the original game.
// ============================================================
import { D, type ElementId, type LookDef } from '../../shared/data';
import { playerLook, shadowLook } from '../../shared/progress';
import { shuffle, mathRng } from '../../shared/rng';
import { audio } from '../core/audio';
import { go, scene as current, fadeOut, fadeIn, wait, tween, doShake, doFlash, onKey, dialogRoot, h, esc, $, $$, openModal, info, time, type Scene } from '../core/app';
import { gradedBackground } from '../gfx/backgrounds';
import { Ambient } from '../gfx/ambient';
import { ninjaArt } from '../gfx/ninja';
import { stance } from '../gfx/poses';
import { portraitUrl, drawTinted } from '../gfx/figures';
import { iconImg } from '../gfx/icons';
import { game } from '../game';
import { gl } from '../gfx/glyphs';

// ---------------------------------------------------------------- cast
export interface CastMember { name: string; look: LookDef | null; color?: string }
const A = (id: string) => D.ALLIES[id]!.look;
export const CAST: Record<string, CastMember> = {
  ren: { name: 'Sensei Ren', look: A('ren') },
  aoi: { name: 'Aoi', look: A('aoi') },
  daichi: { name: 'Daichi', look: A('daichi') },
  kenji: { name: 'Kenji', look: A('kenji') },
  gendo: { name: 'Proctor Gendo', look: A('gendo') },
  soen: { name: 'Grand Elder Sōen', look: { skin: 1, hair: 'long', hairColor: 'white', eyes: 'grey', cloth: { main: 'maroon', pants: 'maroon', sash: 'yellow' }, outfitStyle: 'robe', acc: 'beard', weapon: 'staff' } },
  haru: { name: 'Old Haru', look: { skin: 2, hair: 'topknot', hairColor: 'white', eyes: 'brown', cloth: { main: 'brown', pants: 'tan', sash: 'crimson' }, outfitStyle: 'robe', acc: 'beard', weapon: 'none' } },
  ume: { name: 'Clerk Ume', look: { skin: 1, hair: 'bob', hairColor: 'black', eyes: 'brown', style: 1, cloth: { main: 'sky', pants: 'navy', sash: 'white' }, acc: 'goggles', weapon: 'none' } },
  tama: { name: 'Granny Tama', look: { skin: 2, hair: 'buns', hairColor: 'white', eyes: 'grey', style: 1, cloth: { main: 'brown', pants: 'black', sash: 'orange' }, outfitStyle: 'vest', weapon: 'hammer' } },
  mei: { name: 'Mei the Tailor', look: { skin: 0, hair: 'bob', hairColor: 'pink', eyes: 'purple', style: 1, cloth: { main: 'pink', pants: 'white', sash: 'purple' }, outfitStyle: 'kimono', weapon: 'none' } },
  brine: { name: 'Old Brine', look: D.HL.brine! },
  crow: { name: 'Crow', look: D.HL.crow! },
  shrike: { name: 'Captain Shrike', look: D.HL.shrike! },
  ashmask: { name: 'Ash Mask', look: D.HL.ashmask! },
  leader: { name: '???', look: D.HL.leader! },
  hermit: { name: 'The Hermit', look: D.HL.hermit! },
  monk: { name: 'The Iron Monk', look: D.HL.monk! },
  veil: { name: 'Masked Figure', look: D.HL.veil! },
  voice: { name: '???', look: null, color: '#ff6a5a' },
  // Chapter 2
  kaguro: { name: 'Warden Kaguro', look: D.HL.kaguro! },
  hoarfrost: { name: 'Hoarfrost', look: D.HL.hoarfrost! },
  homura: { name: 'Homura', look: { ...D.HL.ashmask!, acc: 'none', hair: 'short', hairColor: 'red', eyes: 'gold', acc2: 'eyepatch' } },
  tsubaki: { name: 'Sister Tsubaki', look: D.HL.tsubaki! },
  grove: { name: 'Grove Spirit', look: null, color: '#5ad8c0' },
};
const castOf = (id: string): CastMember | undefined => {
  const st = game.state;
  if (id === 'me') return { name: st ? st.name : 'You', look: st ? playerLook(st, { noWeapon: true }) : null };
  if (id === 'shadow') return { name: st ? st.name + '\'s Shadow' : 'Your Shadow', look: st ? shadowLook(st) : null, color: '#b07cff' };
  return CAST[id];
};
/** Fill in {name}, {el1}, {el2}. Shown with textContent, so a player name can never become HTML. */
export const fill = (t: string) => {
  const st = game.state, el = (i: number) => st && st.elements[i] ? D.ELEMENTS[st.elements[i]!]!.name : '';
  return t.replace(/\{name\}/g, st ? st.name : 'you').replace(/\{el1\}/g, el(0)).replace(/\{el2\}/g, el(1));
};

// ---------------------------------------------------------------- the stage
const POS: Record<string, number> = { left: 256, right: 704, center: 480, farleft: 120, farright: 840, midleft: 360, midright: 600 };
const FEET = 378, TALL = 196;
interface StageActor { id: string; look: LookDef; x: number; flip: boolean; alpha: number; oy: number; phase: number; speaking: boolean; hiding: boolean }
export type Overlay = ((c: CanvasRenderingContext2D, t: number) => void) | null;

export class StoryScene implements Scene {
  bgName = 'village_day';
  actors: Record<string, StageActor> = {};
  overlay: Overlay = null;
  private amb = new Ambient();
  update(dt: number) { this.amb.set(this.bgName); this.amb.update(dt); }
  draw(c: CanvasRenderingContext2D) {
    const m = c.getTransform();
    c.drawImage(gradedBackground(this.bgName, 0.55, Math.hypot(m.a, m.b)), 0, 0, 960, 540);
    this.amb.draw(c);
    if (this.overlay) this.overlay(c, time);
    for (const a of Object.values(this.actors).sort((p, q) => p.x - q.x)) {
      c.globalAlpha = 0.28 * a.alpha; c.fillStyle = '#000'; c.beginPath(); c.ellipse(a.x, FEET + 2, 50, 10, 0, 0, 6.283); c.fill(); c.globalAlpha = 1;
      const q = stance(time, a.phase, true), y = FEET + a.oy;
      drawTinted(c, [a.x - 130, y - TALL * 1.3, 260, TALL * 1.4], x => ninjaArt(a.look).draw(x, a.x, y, TALL, q, a.flip), a.alpha);
      if (a.speaking && a.alpha > 0.9) {
        const my = y - TALL - 18 + Math.sin(time / 160) * 4;
        c.fillStyle = '#ffd860'; c.strokeStyle = '#1e1620'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(a.x - 8, my - 6); c.lineTo(a.x + 8, my - 6); c.lineTo(a.x, my + 5); c.closePath(); c.fill(); c.stroke();
      }
    }
  }
}

let stage: StoryScene | null = null, skipping = false;
async function ensureScene(bg?: string) {
  if (!(current instanceof StoryScene)) { stage = new StoryScene(); stage.bgName = bg || 'village_day'; await go(stage); }
  else { stage = current; if (bg && bg !== stage.bgName) { await fadeOut(); stage.bgName = bg; stage.actors = {}; stage.overlay = null; await fadeIn(); } }
  return stage;
}
function showActor(id: string, pos: string | number, flip?: boolean) {
  const c = castOf(id); if (!c || !c.look || !stage) return;
  const x = typeof pos === 'number' ? pos * 2 : POS[pos] ?? 480;
  const f = flip ?? x > 480, ex = stage.actors[id];
  if (ex) { ex.look = c.look; ex.flip = f; if (ex.hiding) { ex.hiding = false; tween(ex, { alpha: 1 }, 200); } tween(ex, { x }, 300); return; }
  const a: StageActor = { id, look: c.look, x, flip: f, alpha: 0, oy: 0, phase: Math.random() * 2, speaking: false, hiding: false };
  stage.actors[id] = a; tween(a, { alpha: 1 }, 260);
}
function hideActor(id: string) {
  const sc = stage, a = sc?.actors[id]; if (!sc || !a) return;
  a.hiding = true; tween(a, { alpha: 0 }, 220).then(() => { if (a.hiding && sc.actors[id] === a) delete sc.actors[id]; });
}

// ---------------------------------------------------------------- dialogue
function dialogBox(who: string | null, text: string) {
  return new Promise<void>(resolve => {
    dialogRoot.innerHTML = '';
    const c = who ? castOf(who) : null;
    const port = c && c.look ? `<img class="dlg-face" src="${portraitUrl(c.look, 96, who === 'voice' ? 'closed' : 'open')}" alt="">` : '';
    const box = h(`<div class="dlg panel ${who ? '' : 'narr'}">
      ${c ? `<div class="who" style="${c.color ? `color:${c.color};--whobg:#22090f` : ''}">${esc(c.name)}</div>` : ''}
      <div class="row" style="align-items:flex-start;gap:16px">${port}<div class="txt grow"></div></div>
      <div class="nxt">${gl('down', 16)}</div><button class="btn tiny dlg-skip">Skip ${gl('skip', 12)}</button></div>`);
    dialogRoot.appendChild(box);
    const txt = $('.txt', box);
    Object.values(stage ? stage.actors : {}).forEach(a => a.speaking = a.id === who);
    const full = fill(text);
    let i = 0, done = false;
    const finish = () => { done = true; txt.textContent = full; };
    const step = () => {
      if (done) return;
      i += 1; txt.textContent = full.slice(0, i);
      if (i % 3 === 0) audio.sfx('blip');
      if (i >= full.length) { done = true; return; }
      setTimeout(step, '.!?'.includes(full[i - 1]!) ? 140 : 22);
    };
    const advance = () => {
      if (!done) { finish(); return; }
      off(); box.remove(); Object.values(stage ? stage.actors : {}).forEach(a => a.speaking = false); resolve();
    };
    const off = onKey(e => { if (e.key === ' ' || e.key === 'Enter') { advance(); return true; } return false; });
    box.addEventListener('click', e => { if ((e.target as HTMLElement).closest('.dlg-skip')) { skipping = true; finish(); advance(); return; } advance(); });
    if (skipping) { finish(); setTimeout(advance, 0); } else step();
  });
}
export function choice(options: string[]) {
  return new Promise<number>(resolve => {
    dialogRoot.innerHTML = '';
    const wrap = h(`<div class="choices">${options.map((o, i) => `<button class="btn" data-i="${i}">${gl('right', 13)} ${esc(fill(o))}</button>`).join('')}</div>`);
    dialogRoot.appendChild(wrap);
    $$('[data-i]', wrap).forEach(b => b.onclick = () => { wrap.remove(); audio.sfx('select'); resolve(+b.dataset.i!); });
    setTimeout(() => ($('.btn', wrap) as HTMLButtonElement | null)?.focus(), 30);
  });
}
export const endScene = () => { dialogRoot.innerHTML = ''; };

// ---------------------------------------------------------------- scripts
export type Cmd =
  | ['bg', string] | ['music', string] | ['show', string, string | number, boolean?] | ['hide', string] | ['clear']
  | ['say', string, string] | ['narr', string] | ['wait', number] | ['sfx', string] | ['shake', number?, number?] | ['flash', string?, number?]
  | ['hop', string] | ['move', string, string | number, number?] | ['face', string, boolean] | ['overlay', Overlay]
  | (() => unknown);
export async function play(script: Cmd[]) {
  skipping = false;
  for (const cmd of script) {
    if (typeof cmd === 'function') { if (await cmd() === 'stop') return 'stop'; continue; }
    switch (cmd[0]) {
      case 'bg': await ensureScene(cmd[1]); break;
      case 'music': audio.play(cmd[1]); break;
      case 'show': if (!stage) await ensureScene(); showActor(cmd[1], cmd[2], cmd[3]); if (!skipping) await wait(120); break;
      case 'hide': hideActor(cmd[1]); break;
      case 'clear': if (stage) Object.keys(stage.actors).forEach(hideActor); break;
      case 'say': await dialogBox(cmd[1], cmd[2]); break;
      case 'narr': await dialogBox(null, cmd[1]); break;
      case 'wait': if (!skipping) await wait(cmd[1]); break;
      case 'sfx': audio.sfx(cmd[1]); break;
      case 'shake': doShake(cmd[1] || 4, cmd[2] || 400); break;
      case 'flash': doFlash(cmd[1] || '#fff', cmd[2] || 0.8); break;
      case 'hop': { const a = stage?.actors[cmd[1]]; if (a) { await tween(a, { oy: -20 }, 120); await tween(a, { oy: 0 }, 160); } break; }
      case 'move': { const a = stage?.actors[cmd[1]]; const p = cmd[2]; if (a) await tween(a, { x: typeof p === 'number' ? p * 2 : POS[p] ?? 480 }, cmd[3] || 400); break; }
      case 'face': { const a = stage?.actors[cmd[1]]; if (a) a.flip = cmd[2]; break; }
      case 'overlay': if (stage) stage.overlay = cmd[1]; break;
    }
  }
  dialogRoot.innerHTML = '';
  return 'ok';
}

/** The violet crack in the Moonwell seal (shrine scenes). */
export const crackOverlay = (k = 1): Overlay => (c, t) => {
  const s = t / 1000, pulse = 0.5 + 0.5 * Math.sin(s * 3);
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(480, 420, 0, 480, 420, 130 * k);
  g.addColorStop(0, `rgba(190,150,255,${0.35 + 0.2 * pulse})`); g.addColorStop(0.5, `rgba(154,106,255,${0.18 + 0.1 * pulse})`); g.addColorStop(1, 'rgba(154,106,255,0)');
  c.fillStyle = g; c.beginPath(); c.ellipse(480, 420, 130 * k, 34 * k, 0, 0, 6.283); c.fill();
  // the crack itself: a jagged glowing line across the seal
  c.strokeStyle = `rgba(230,210,255,${0.6 + 0.4 * pulse})`; c.lineWidth = 2 + k; c.shadowColor = '#b48aff'; c.shadowBlur = 12;
  c.beginPath();
  const n = 9, w = 110 * k;
  for (let i = 0; i <= n; i++) { const x = 480 - w + (2 * w * i) / n, y = 420 + (i % 2 ? -6 : 5) * Math.min(1.6, k); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
  c.stroke(); c.shadowBlur = 0;
  for (let i = 0; i < 4 * k; i++) { c.fillStyle = '#e0d0ff'; c.globalAlpha = Math.random(); c.fillRect(440 + Math.random() * 80, 404 + Math.random() * 30, 2, 2); }
  c.restore();
};

// ---------------------------------------------------------------- element picker
export function pickElements(count: number, taken: string[] = [], title = 'Choose your elements') {
  return new Promise<ElementId[]>(resolve => {
    const sel: ElementId[] = [];
    const m = openModal(title, '', { cls: 'wide', noClose: true, noBackdrop: true });
    const draw = () => {
      m.body.innerHTML = `<div class="col" style="gap:12px"><div class="muted">${count > 1 ? `Pick <b class="gold-t">${count}</b> elements. You'll learn their jutsu at the Academy and earn more elements by passing rank exams.` : 'Pick <b class="gold-t">1</b> new element to master.'}
        Counter cycle: <span class="el-water">Water</span> › <span class="el-fire">Fire</span> › <span class="el-wind">Wind</span> › <span class="el-earth">Earth</span> › <span class="el-lightning">Lightning</span> › <span class="el-water">Water</span></div>
        <div class="elem-pick">${D.EL_ORDER.map(e => { const E = D.ELEMENTS[e]!; return `<div class="elem-card ${sel.includes(e) ? 'sel' : ''} ${taken.includes(e) ? 'taken' : ''}" data-e="${e}">
          ${iconImg(e, 5)}<div class="nm el-${e}">${E.name}</div><div class="ds">${E.desc}</div><div class="small-t gold-t">Passive: ${E.ptext}</div>
          <div class="small-t muted">Strong vs ${D.ELEMENTS[E.beats]!.name}</div></div>`; }).join('')}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn gold go" ${sel.length === count ? '' : 'disabled'}>Confirm${sel.length ? ': ' + sel.map(e => D.ELEMENTS[e]!.name).join(' + ') : ''}</button></div></div>`;
      $$('[data-e]', m.body).forEach(c => c.onclick = () => {
        const e = c.dataset.e as ElementId;
        if (taken.includes(e)) return;
        if (sel.includes(e)) sel.splice(sel.indexOf(e), 1); else { if (sel.length >= count) sel.shift(); sel.push(e); }
        audio.sfx(e);
        draw();
      });
      $('.go', m.body).onclick = () => { if (sel.length !== count) return; m.close(); resolve(sel.slice()); };
    };
    draw();
  });
}

// ---------------------------------------------------------------- tutorials
export const tutBattle = () => info('How battles work', `<div class="col" style="gap:8px;font-size:16px">
  <div>${gl('hourglass')} The <b class="gold-t">turn bar</b> at the top shows who acts next. Faster ninja act more often.</div>
  <div>${gl('swirl')} <b class="gold-t">Jutsu</b> cost <span style="color:var(--blue)">chakra (CP)</span> and have cooldowns. Pick one, then click a target.</div>
  <div>${gl('sword')} <b class="gold-t">Strike</b> is free and restores 8 CP. <b class="gold-t">Focus</b> restores 30% CP and guards.</div>
  <div>${gl('flame')} Hit an enemy's <b class="el-wind">weakness</b> for +50% damage: <span class="el-water">Water</span> › <span class="el-fire">Fire</span> › <span class="el-wind">Wind</span> › <span class="el-earth">Earth</span> › <span class="el-lightning">Lightning</span> › <span class="el-water">Water</span>.</div>
  <div>${gl('sliders')} Top right: <b>Auto</b> battle, <b>Speed</b> and whether allies act on their own.</div></div>`, 'Got it!', 'narrow');
export const tutTame = () => info('Taming wild creatures', `<div class="col" style="gap:8px;font-size:16px">
  <div>${gl('paw')} Wild creatures can join you as <b class="gold-t">pets</b>. A small mark next to their HP bar means they can be tamed.</div>
  <div>1. Weaken the creature below <b>60% HP</b> (don't knock it out!).</div>
  <div>2. Press <b class="gold-t">Tame</b> and throw a <b>Spirit Charm</b>. The lower its HP, the better your odds.</div>
  <div>Pets fight beside you, level up and learn new moves. Buy more charms at the Smithy.</div></div>`, 'Got it!', 'narrow');

// ---------------------------------------------------------------- written exam
const QUIZ: [string, string[]][] = [
  ['Which element is strong against Fire?', ['Water', 'Wind', 'Earth', 'Lightning']],
  ['Earth jutsu are strong against which element?', ['Lightning', 'Water', 'Fire', 'Wind']],
  ['Which status makes a target skip its next turn?', ['Stun', 'Slow', 'Weaken', 'Burn']],
  ['What is the name of the shrine on the hill?', ['The Moonwell', 'The Sunwell', 'The Starfall', 'The Mistgate']],
  ['A wild creature is easiest to tame when…', ['Its HP is low', 'Its HP is full', 'It is asleep', 'You ask nicely']],
  ['Lightning is strong against which element?', ['Water', 'Earth', 'Wind', 'Fire']],
  ['Wind is strong against which element?', ['Earth', 'Fire', 'Water', 'Lightning']],
];
export async function quiz() {
  const qs = shuffle(mathRng, QUIZ).slice(0, 5); let score = 0;
  for (let i = 0; i < qs.length; i++) {
    const [q, opts] = qs[i]!, mixed = shuffle(mathRng, opts);
    const m = openModal<string>(`Written Exam: Question ${i + 1}/5`, `<div class="col quiz" style="gap:10px"><div style="font-size:20px">${q}</div>${mixed.map((o, k) => `<button class="btn" data-k="${k}">${String.fromCharCode(65 + k)}. ${o}</button>`).join('')}</div>`, { cls: 'narrow', noClose: true, noBackdrop: true });
    $$('[data-k]', m.body).forEach(b => b.onclick = () => m.close(mixed[+b.dataset.k!]));
    const ans = await m.done;
    if (ans === opts[0]) { score++; audio.sfx('coin'); } else audio.sfx('error');
  }
  return score;
}

/** A reward pop-up with a list of lines. */
export async function rewardBox(title: string, lines: string[]) {
  audio.sfx('levelup');
  await info(title, `<div class="col" style="gap:6px;font-size:17px">${lines.map(l => `<div>${l}</div>`).join('')}</div>`, 'Continue');
}
