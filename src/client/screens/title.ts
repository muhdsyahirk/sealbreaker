// ============================================================
// Title screen, loading a save code, and creating a new ninja.
// ============================================================
import { coop } from '../coop/net';
import { HAIR_STYLES, HAIR_COLORS, EYE_COLORS, CLOTH_COLORS, SKINS } from '../../shared/look';
import { newState, importCode, defaultLook, type PlayerLook } from '../../shared/save';
import { mathRng, randi, pick } from '../../shared/rng';
import { audio } from '../core/audio';
import { ui, h, esc, $, $$, go, toast, confirm, openModal, time, px, type Scene } from '../core/app';
import { gradedBackground } from '../gfx/backgrounds';
import { Ambient } from '../gfx/ambient';
import { ninjaArt, restPose } from '../gfx/ninja';
import { stance } from '../gfx/poses';
import { drawTinted } from '../gfx/figures';
import { game, loadLocal, load, save, cloud } from '../game';
import { prologue, runStory } from '../story/chapter1';
import { Village } from './village';
import { gl } from '../gfx/glyphs';

const bgDraw = (c: CanvasRenderingContext2D, name: string) => { const m = c.getTransform(); c.drawImage(gradedBackground(name, name === 'title' ? 0.15 : 0.5, Math.hypot(m.a, m.b)), 0, 0, 960, 540); };

// ---------------------------------------------------------------- title
const HERO = { skin: 1, hair: 'spiky', hairColor: 'black', eyes: 'brown', cloth: { main: 'black', pants: 'black', sash: 'crimson' }, acc: 'scarf', accColor: 'crimson', back: 'sword', weapon: 'none' };
const titleAmb = new Ambient();
export const Title: Scene = {
  enter() {
    audio.play('title');
    titleAmb.set('title');
    const has = !!loadLocal();
    ui.appendChild(h(`<div class="title-wrap">
      <div class="logo">SEALBREAKER</div>
      <div class="logo-sub">THE BREAKING SEAL · CHAPTERS 1–2</div>
      <div class="title-menu">
        ${has ? `<button class="btn gold" data-a="cont">${coop.savedRoom ? `Rejoin squad ${esc(coop.savedRoom)}` : 'Continue'}</button>` : ''}
        <button class="btn ${has ? '' : 'gold'}" data-a="new">New Game</button>
        <button class="btn small" data-a="load">Load save code</button>
      </div>
      <div class="title-foot">An original ninja RPG · art & music made in code</div></div>`));
    const q = (a: string) => $(`[data-a=${a}]`, ui);
    if (q('cont')) q('cont').onclick = () => {
      game.cloudNewer = null; cloud.release(); load(loadLocal());
      toast(`Welcome back, ${esc(game.state!.name)}!`); go(Village);
    };
    q('new').onclick = async () => { if ((has || game.cloudNewer) && !(await confirm('Start a new game? Your current save will be overwritten.', 'Start over', 'Cancel'))) return; go(Create); };
    q('load').onclick = () => loadCodeModal();
    const c = game.cloudNewer;
    if (c) {
      $('.title-menu', ui).prepend(h(`<button class="btn green" data-a="cloud">Load cloud save (${esc(c.name)}, Lv ${c.level | 0})</button>`));
      q('cloud').onclick = () => { game.state = c; game.cloudNewer = null; cloud.release(); save(); go(Village); };
    }
  },
  update(dt) { titleAmb.update(dt); },
  draw(c) {
    bgDraw(c, 'title');
    titleAmb.draw(c);
    // a lone ninja on the hill, looking at the moon
    const x = 330, y = 364, H = 84, q = restPose();
    q.head = Math.sin(time / 1400) * 2; q.lean = 2;
    drawTinted(c, [x - 70, y - H * 1.3, 140, H * 1.4], k => ninjaArt(HERO).draw(k, x, y, H, q, false), 1, 0, '#0c0a20', 0.94);
  },
};
export function loadCodeModal() {
  const m = openModal('Load save code', `<div class="col"><div class="muted">Paste a save code you copied from Settings.</div><textarea class="code" id="loadcode" aria-label="Save code"></textarea><div class="row" style="justify-content:flex-end"><button class="btn gold go">Load</button></div></div>`, { cls: 'narrow' });
  $('.go', m.body).onclick = () => {
    try { game.state = importCode(($('#loadcode', m.body) as HTMLTextAreaElement).value); game.cloudNewer = null; cloud.release(); save(); m.close(); toast('Save loaded!'); go(Village); }
    catch { audio.sfx('error'); toast('That code doesn\'t look right.', '#e5484d'); }
  };
}

// ---------------------------------------------------------------- character creation
const STYLES = HAIR_STYLES.filter(s => s !== 'hood');
const HAIR_COLS = Object.keys(HAIR_COLORS), EYE_COLS = Object.keys(EYE_COLORS), CLOTHS = Object.keys(CLOTH_COLORS);
const createAmb = new Ambient();
let look: PlayerLook = defaultLook(), name = '', pv: HTMLCanvasElement | null = null;
export const Create: Scene = {
  enter() {
    audio.play('village');
    createAmb.set('village_dusk');
    look = { ...defaultLook(), band: true, bandColor: 'navy' }; name = '';
    render();
  },
  update(dt) { createAmb.update(dt); },
  draw(c) {
    bgDraw(c, 'village_dusk'); createAmb.draw(c);
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, 960, 540);
    // the live preview: the ninja breathes and shifts while you dress them
    if (pv && pv.isConnected) {
      const W = 300 * px, H = 340 * px;
      if (pv.width !== W) { pv.width = W; pv.height = H; }
      const x = pv.getContext('2d')!;
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
      x.setTransform(px, 0, 0, px, 0, 0);
      x.globalAlpha = 0.35; x.fillStyle = '#000'; x.beginPath(); x.ellipse(150, 318, 62, 11, 0, 0, 6.283); x.fill(); x.globalAlpha = 1;
      ninjaArt({ ...look, weapon: 'kunai' }).draw(x, 150, 318, 280, stance(time, 0, true), false);
    }
  },
};
function render() {
  const L = look;
  const sw = (key: string, list: (string | number)[], col: (k: string | number) => string, cur: string | number) =>
    `<div class="swatches">${list.map(k => `<div class="sw ${cur === k ? 'sel' : ''}" data-k="${key}" data-v="${k}" style="background:${col(k)}" title="${k}"></div>`).join('')}</div>`;
  const cloth = (k: string | number) => CLOTH_COLORS[k as string]![0];
  ui.innerHTML = '';
  const el = h(`<div class="create">
    <div class="pv panel"><h2>Your Ninja</h2><canvas id="pvc" style="width:300px;height:340px"></canvas>
      <button class="btn small" data-a="rand">${gl('dice')} Randomize</button>
      <div class="muted small-t" style="text-align:center">Outfits, back items and accessories can be collected later.</div></div>
    <div class="opts panel scroll">
      <label class="col" style="gap:4px"><span class="gold-t">Name</span><input class="name" id="ninja-name" maxlength="12" placeholder="Enter a name" value="${esc(name)}" autocomplete="off"></label>
      <div class="opt"><span>Body</span><button class="btn" data-c="style" data-d="-1">${gl('left', 16)}</button><div class="val">${L.style ? 'B' : 'A'}</div><button class="btn" data-c="style" data-d="1">${gl('right', 16)}</button></div>
      <div class="opt"><span>Hairstyle</span><button class="btn" data-c="hair" data-d="-1">${gl('left', 16)}</button><div class="val">${L.hair}</div><button class="btn" data-c="hair" data-d="1">${gl('right', 16)}</button></div>
      <div class="row"><span style="width:104px;flex:none">Hair color</span>${sw('hairColor', HAIR_COLS, k => HAIR_COLORS[k as string]![0], L.hairColor)}</div>
      <div class="row"><span style="width:104px;flex:none">Skin</span>${sw('skin', SKINS.map((_, i) => i), k => SKINS[k as number]![0], L.skin)}</div>
      <div class="row"><span style="width:104px;flex:none">Eyes</span>${sw('eyes', EYE_COLS, k => EYE_COLORS[k as string]!, L.eyes)}</div>
      <div class="row"><span style="width:104px;flex:none">Outfit</span>${sw('main', CLOTHS, cloth, L.cloth.main)}</div>
      <div class="row"><span style="width:104px;flex:none">Pants</span>${sw('pants', CLOTHS, cloth, L.cloth.pants)}</div>
      <div class="row"><span style="width:104px;flex:none">Sash</span>${sw('sash', CLOTHS, cloth, L.cloth.sash)}</div>
      <div class="row"><span style="width:104px;flex:none">Headband</span><button class="btn small ${L.band ? 'sel' : ''}" data-a="band">${L.band ? 'On' : 'Off'}</button>${L.band ? sw('bandColor', CLOTHS, cloth, L.bandColor) : ''}</div>
      <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn gold" data-a="go">Begin your journey ${gl('right', 13)}</button></div>
    </div></div>`);
  ui.appendChild(el);
  pv = $('#pvc', el) as HTMLCanvasElement;
  const nm = $('#ninja-name', el) as HTMLInputElement; nm.oninput = () => name = nm.value;
  $$('[data-c]', el).forEach(b => b.onclick = () => {
    const d = +b.dataset.d!;
    if (b.dataset.c === 'style') L.style = L.style ? 0 : 1;
    if (b.dataset.c === 'hair') L.hair = STYLES[(STYLES.indexOf(L.hair as typeof STYLES[number]) + d + STYLES.length) % STYLES.length]!;
    render();
  });
  $$('.sw', el).forEach(s => s.onclick = () => {
    const k = s.dataset.k!, v = s.dataset.v!;
    if (k === 'skin') L.skin = +v;
    else if (k === 'main' || k === 'pants' || k === 'sash') L.cloth[k] = v;
    else if (k === 'hairColor' || k === 'eyes' || k === 'bandColor') L[k] = v;
    render();
  });
  $('[data-a=band]', el).onclick = () => { L.band = !L.band; render(); };
  $('[data-a=rand]', el).onclick = () => {
    const R = mathRng;
    L.style = randi(R, 0, 1) as 0 | 1; L.skin = randi(R, 0, SKINS.length - 1); L.hair = pick(R, STYLES.filter(s => s !== 'bald')); L.hairColor = pick(R, HAIR_COLS); L.eyes = pick(R, EYE_COLS);
    L.cloth = { main: pick(R, CLOTHS), pants: pick(R, CLOTHS.filter(c => ['black', 'navy', 'grey', 'brown', 'white'].includes(c))), sash: pick(R, CLOTHS) };
    L.band = R() < 0.7; L.bandColor = pick(R, CLOTHS);
    render();
  };
  $('[data-a=go]', el).onclick = async () => {
    const n = name.trim();
    if (!n) { audio.sfx('error'); toast('Your ninja needs a name!', '#e5484d'); nm.focus(); return; }
    game.state = newState(n.slice(0, 12), structuredClone(L)); game.cloudNewer = null; cloud.release();
    save();
    await prologue();
    await runStory('m1');
    go(Village);
  };
}
