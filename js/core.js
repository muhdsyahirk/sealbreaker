'use strict';
// ============================================================
// SEALBREAKER — core: helpers, loop, tweens, scenes, UI shell
// ============================================================
const SB = window.SB = {};

SB.W = 480; SB.H = 270; // logical canvas pixels (drawn at 2x)
SB.rand = (a, b) => a + Math.random() * (b - a);
SB.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
SB.pick = a => a[Math.floor(Math.random() * a.length)];
SB.chance = p => Math.random() < p;
SB.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
SB.lerp = (a, b, t) => a + (b - a) * t;
SB.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
SB.uid = () => Math.random().toString(36).slice(2, 9);
SB.$ = (sel, root = document) => root.querySelector(sel);
SB.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
SB.h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
SB.fmt = n => Math.round(n).toLocaleString('en-US');
SB.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
SB.weighted = list => { // [[item, weight], ...]
  const tot = list.reduce((s, x) => s + x[1], 0); let r = Math.random() * tot;
  for (const [it, w] of list) { if ((r -= w) <= 0) return it; } return list[list.length - 1][0];
};

// ---------- DOM roots ----------
SB.cv = document.getElementById('cv');
SB.ctx = SB.cv.getContext('2d');
SB.ctx.imageSmoothingEnabled = false;
SB.ui = document.getElementById('ui');
SB.floaters = document.getElementById('floaters');
SB.dialogRoot = document.getElementById('dialog');
SB.modalRoot = document.getElementById('modal');
SB.toastRoot = document.getElementById('toast');
SB.fadeEl = document.getElementById('fade');

function fit() {
  const k = Math.min(window.innerWidth / 980, window.innerHeight / 556);
  document.documentElement.style.setProperty('--k', Math.max(0.3, k).toFixed(4));
}
window.addEventListener('resize', fit); fit();

// ---------- time, timers, tweens ----------
SB.time = 0;
SB.timers = [];
SB.tweens = [];
SB.wait = ms => new Promise(r => SB.timers.push({ t: SB.time + Math.max(0, ms), r }));
SB.ease = {
  lin: t => t, quad: t => t * (2 - t), in: t => t * t, inout: t => t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
SB.tween = (obj, to, ms, ease = 'quad') => new Promise(r => {
  const from = {}; for (const k in to) from[k] = obj[k];
  SB.tweens.push({ obj, from, to, t0: SB.time, ms: Math.max(1, ms), ease: SB.ease[ease] || SB.ease.quad, r });
});

// ---------- screen shake / flash ----------
SB.shake = { amt: 0, t: 0 };
SB.doShake = (amt = 3, ms = 250) => { SB.shake.amt = Math.max(SB.shake.amt, amt); SB.shake.t = Math.max(SB.shake.t, ms); };
SB.flash = { a: 0, color: '#fff' };
SB.doFlash = (color = '#fff', a = 0.8) => { SB.flash.color = color; SB.flash.a = a; };

// ---------- main loop ----------
SB.scene = null;
let last = performance.now();
function frame(now) { step(now, 50); requestAnimationFrame(frame); }
// fallback ticker: keeps timers moving when the page isn't being painted (hidden panes, throttled iframes)
setInterval(() => { const now = performance.now(); if (now - last > 160) step(now, 120); }, 100);
SB._tick = dt => step(last + dt, dt); // test hook: advance game time manually
function step(now, maxDt) {
  const dt = Math.max(0, Math.min(maxDt, now - last)); last = now;
  SB.time += dt;
  // timers
  if (SB.timers.length) {
    const due = SB.timers.filter(t => t.t <= SB.time);
    if (due.length) { SB.timers = SB.timers.filter(t => t.t > SB.time); due.forEach(t => t.r()); }
  }
  // tweens
  if (SB.tweens.length) {
    const keep = [];
    for (const tw of SB.tweens) {
      const p = Math.min(1, (SB.time - tw.t0) / tw.ms), e = tw.ease(p);
      for (const k in tw.to) tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
      if (p >= 1) tw.r(); else keep.push(tw);
    }
    SB.tweens = keep;
  }
  const ctx = SB.ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  let sx = 0, sy = 0;
  if (SB.shake.t > 0) {
    SB.shake.t -= dt;
    sx = Math.round(SB.rand(-1, 1) * SB.shake.amt); sy = Math.round(SB.rand(-1, 1) * SB.shake.amt);
    if (SB.shake.t <= 0) SB.shake.amt = 0;
  }
  ctx.translate(sx, sy);
  try {
    if (SB.scene) { SB.scene.update && SB.scene.update(dt); SB.scene.draw && SB.scene.draw(ctx, SB.time); }
  } catch (err) { console.error(err); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (SB.flash.a > 0.01) {
    ctx.globalAlpha = SB.flash.a; ctx.fillStyle = SB.flash.color; ctx.fillRect(0, 0, SB.W, SB.H); ctx.globalAlpha = 1;
    SB.flash.a *= Math.pow(0.86, dt / 16);
  }
}
requestAnimationFrame(frame);

// ---------- scenes ----------
SB.fadeOut = () => new Promise(r => { SB.fadeEl.classList.add('on'); setTimeout(r, 360); });
SB.fadeIn = () => new Promise(r => { SB.fadeEl.classList.remove('on'); setTimeout(r, 360); });
SB.go = async (scene, arg, opts = {}) => {
  if (!opts.noFade) await SB.fadeOut();
  if (SB.scene && SB.scene.exit) SB.scene.exit();
  SB.ui.innerHTML = ''; SB.floaters.innerHTML = '';
  SB.scene = scene;
  if (scene.enter) await scene.enter(arg);
  if (!opts.noFade) await SB.fadeIn();
};

// ---------- toast ----------
SB.toast = (text, color) => {
  const el = SB.h(`<div class="toast">${text}</div>`);
  if (color) el.style.borderColor = color;
  SB.toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 3100);
};

// ---------- floaters (damage numbers) ----------
SB.floatText = (x, y, text, cls = '') => {
  const el = SB.h(`<div class="fl ${cls}"></div>`);
  el.textContent = text;
  el.style.left = (x * 2) + 'px'; el.style.top = (y * 2) + 'px';
  SB.floaters.appendChild(el);
  setTimeout(() => el.remove(), 1200);
};

// ---------- modal ----------
SB.modalStack = [];
SB.openModal = (title, body, opts = {}) => {
  const wrap = SB.h(`<div class="mwrap"><div class="mbox panel ${opts.cls || ''}">
    ${title !== null ? `<div class="mhead"><h2>${title}</h2>${opts.noClose ? '' : '<button class="btn mclose" aria-label="Close">✕</button>'}</div>` : ''}
    <div class="mbody"></div></div></div>`);
  const bodyEl = wrap.querySelector('.mbody');
  if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.appendChild(body);
  const m = {
    el: wrap, body: bodyEl,
    close: (val) => {
      if (m.closed) return; m.closed = true;
      wrap.remove(); SB.modalStack = SB.modalStack.filter(x => x !== m);
      SB.audio && SB.audio.sfx('close');
      opts.onClose && opts.onClose(val);
      m._resolve && m._resolve(val);
    },
  };
  m.done = new Promise(r => m._resolve = r);
  const cb = wrap.querySelector('.mclose'); if (cb) cb.onclick = () => m.close();
  if (!opts.noClose && !opts.noBackdrop) wrap.addEventListener('pointerdown', e => { if (e.target === wrap) m.close(); });
  SB.modalRoot.appendChild(wrap); SB.modalStack.push(m);
  SB.audio && SB.audio.sfx('open');
  return m;
};
SB.confirm = (text, yes = 'Yes', no = 'No') => {
  const m = SB.openModal(null, `<div class="col" style="gap:16px"><div style="font-size:18px">${text}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-v="0">${no}</button><button class="btn gold" data-v="1">${yes}</button></div></div>`, { cls: 'narrow', noBackdrop: true });
  m.body.querySelectorAll('[data-v]').forEach(b => b.onclick = () => m.close(b.dataset.v === '1'));
  return m.done;
};
SB.info = (title, html, btn = 'OK', cls = 'narrow') => {
  const m = SB.openModal(title, `<div class="col" style="gap:14px">${html}<div class="row" style="justify-content:flex-end"><button class="btn gold ok">${btn}</button></div></div>`, { cls, noBackdrop: true });
  m.body.querySelector('.ok').onclick = () => m.close(true);
  setTimeout(() => { const b = m.body.querySelector('.ok'); b && b.focus(); }, 30);
  return m.done;
};

// ---------- keyboard ----------
SB.keyHandlers = [];
window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  for (let i = SB.keyHandlers.length - 1; i >= 0; i--) { if (SB.keyHandlers[i](e) === true) { e.preventDefault(); return; } }
  if (e.key === 'Escape' && SB.modalStack.length) { const m = SB.modalStack[SB.modalStack.length - 1]; if (m.el.querySelector('.mclose')) m.close(); }
});
SB.onKey = fn => { SB.keyHandlers.push(fn); return () => { SB.keyHandlers = SB.keyHandlers.filter(f => f !== fn); }; };

// ---------- ui click sounds ----------
document.addEventListener('pointerdown', e => {
  SB.audio && SB.audio.unlock();
  const b = e.target.closest && e.target.closest('.btn,.jbtn,.hot,.elem-card,.map-pin,.sw,.tgt');
  if (b && SB.audio) SB.audio.sfx('click');
}, true);
