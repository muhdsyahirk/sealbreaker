// ============================================================
// The co-op lobby: make or join a room, see your squad, and the little room badge on the village and map.
// ============================================================
import { D } from '../../shared/data';
import { EMOTES, MAX_PLAYERS } from '../../shared/coop';
import { audio } from '../core/audio';
import { $, $$, esc, h, openModal, toast, ui, scene, type Modal } from '../core/app';
import { portraitImg, creatureImg } from '../gfx/figures';
import { coop, COOP_SERVER } from './net';
import { gl } from '../gfx/glyphs';

let open: Modal | null = null;
/** The screen that shows the room badge (the village or the map); other screens never get it. */
let badgeScene: unknown = null;

/** The Co-op button. */
export function coopMenu() {
  if (coop.inRoom) return roomWindow();
  if (!COOP_SERVER) {
    const m = openModal('Co-op', `<div class="col" style="gap:12px;font-size:16px"><div>Co-op lets <b class="gold-t">up to 6 friends</b> fight together, each with their own pet.</div>
      <div class="muted">The co-op server isn't online yet. It's coming very soon!</div></div>`, { cls: 'narrow' });
    return m;
  }
  const m = openModal('Co-op', `<div class="col" style="gap:14px">
    <div class="muted">Fight region missions, patrols, bosses and raids with up to <b class="gold-t">6 friends</b>. Everyone brings their own pet. Story missions stay solo.</div>
    <div class="coop-choice">
      <div class="card col" style="gap:8px"><b>Host a room</b><div class="small-t muted">You get a 5-letter code to send to your friends. You pick the fights.</div><button class="btn gold" data-new>Create room</button></div>
      <div class="card col" style="gap:8px"><b>Join a room</b><div class="small-t muted">Type the code your friend sent you.</div>
        <div class="row" style="gap:6px"><input class="code-in" maxlength="5" placeholder="CODE" autocomplete="off" spellcheck="false" aria-label="Room code"><button class="btn" data-join>Join</button></div></div>
    </div><div class="err small-t" style="color:#ff6a6a;min-height:18px" aria-live="polite"></div></div>`, { cls: 'narrow' });
  const inp = $<HTMLInputElement>('.code-in', m.body), err = $('.err', m.body);
  inp.oninput = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z2-9]/g, ''); err.textContent = ''; };
  const go = async (code: string) => {
    $$<HTMLButtonElement>('button', m.body).forEach(b => b.disabled = true);
    err.textContent = code === 'new' ? 'Creating a room…' : 'Joining…';
    const e = await coop.join(code);
    $$<HTMLButtonElement>('button', m.body).forEach(b => b.disabled = false);
    if (e) { err.textContent = e; audio.sfx('error'); return; }
    audio.sfx('buff'); m.close(); roomWindow();
  };
  $('[data-new]', m.body).onclick = () => go('new');
  $('[data-join]', m.body).onclick = () => { if (inp.value.length !== 5) { err.textContent = 'A room code has 5 letters.'; return; } go(inp.value); };
  inp.onkeydown = e => { if (e.key === 'Enter') $('[data-join]', m.body).click(); };
  setTimeout(() => inp.focus(), 50);
  return m;
}

/** The room window: the code to share and the squad. */
function roomWindow() {
  open?.close();
  const m = openModal('Co-op room', '<div class="room-w"></div>', { cls: 'wide', onClose: () => { open = null; off(); } });
  open = m;
  const draw = () => {
    const box = $('.room-w', m.body); if (!box) return;
    const slots = Array.from({ length: MAX_PLAYERS }, (_, i) => coop.players[i]);
    box.innerHTML = `<div class="col" style="gap:12px">
      <div class="row" style="gap:14px;align-items:center"><div class="room-code" title="Room code">${esc(coop.code)}</div>
        <button class="btn small" data-copy>Copy code</button><div class="grow small-t muted">${coop.isHost ? 'Send this code to your friends. Then open the <b>World Map</b> and pick a fight: everyone joins in.' : 'Waiting for the host to pick a fight on the World Map…'}</div></div>
      <div class="squad">${slots.map(p => p ? `<div class="sq ${p.online ? '' : 'off'}">
          ${portraitImg(p.look, 56)}
          <div class="col" style="gap:2px;min-width:0"><div class="row" style="gap:6px"><b class="nm">${esc(p.name)}</b>${p.pid === coop.host ? '<span class="tag gold-t">Host</span>' : ''}${p.pid === coop.you ? '<span class="tag">You</span>' : ''}</div>
            <div class="small-t muted">Lv ${p.level} · ${p.elements.map(e => `<span class="el-${e}">${esc(D.ELEMENTS[e]?.name || e)}</span>`).join(' ')}</div>
            <div class="small-t muted">${p.pet ? `${esc(p.pet.name)} Lv ${p.pet.level}` : 'No pet'}${p.online ? '' : ' · <span style="color:#ff8a8a">offline</span>'}</div></div>
          ${p.pet ? `<div class="sq-pet">${creatureImg(p.pet.id, 40)}</div>` : ''}
          ${coop.isHost && p.pid !== coop.you ? `<button class="btn tiny red" data-kick="${esc(p.pid)}" aria-label="Remove ${esc(p.name)}">${gl('x', 12)}</button>` : ''}
        </div>` : '<div class="sq empty"><span class="muted small-t">Empty seat</span></div>').join('')}</div>
      <div class="row" style="gap:8px">${EMOTES.map((e, i) => `<button class="btn small" data-emote="${i}">${esc(e)}</button>`).join('')}<span class="grow"></span><button class="btn red" data-leave>Leave room</button></div>
    </div>`;
    $('[data-copy]', box).onclick = async () => { try { await navigator.clipboard.writeText(coop.code); toast('Room code copied!'); } catch { toast('Code: ' + coop.code); } };
    $('[data-leave]', box).onclick = () => { coop.leave(); m.close(); toast('You left the room.'); refreshBadge(); };
    $$('[data-kick]', box).forEach(b => b.onclick = () => coop.send({ t: 'kick', pid: b.dataset.kick! }));
    $$('[data-emote]', box).forEach(b => b.onclick = () => coop.send({ t: 'emote', id: +b.dataset.emote! }));
  };
  const off = coop.on(msg => { if (msg.t === 'room') { if (!coop.inRoom) { m.close(); return; } draw(); } });
  draw();
}

// ---------------------------------------------------------------- the room badge (village and world map)
/** Show the room badge on the current screen (call from a scene's enter). */
export function roomBadge() {
  badgeScene = scene;
  const old = $('.room-badge', ui); old?.remove();
  if (!coop.inRoom) return;
  const n = coop.players.length;
  const el = h(`<button class="room-badge" aria-label="Open the co-op room"><span class="rb-dot ${coop.online ? 'on' : ''}"></span><b>${esc(coop.code)}</b><span>${n}/${MAX_PLAYERS}</span>${coop.isHost ? '<span class="rb-host">Host</span>' : ''}</button>`);
  el.onclick = () => roomWindow();
  ui.appendChild(el);
}
export const refreshBadge = () => { if (badgeScene && badgeScene === scene) roomBadge(); };

// keep the badge fresh, show emotes and notices anywhere outside a fight
coop.on(m => {
  if (m.t === 'room') refreshBadge();
  if (m.t === 'emote' && coop.phase !== 'battle') { const p = coop.players.find(x => x.pid === m.pid); if (p) toast(`<b>${esc(p.name)}</b>: ${esc(EMOTES[m.id] || '')}`); }
  if (m.t === 'notice' && m.text) toast(esc(m.text));
  if (m.t === 'error' && m.code === 'kicked') toast(esc(m.text), '#ff6a6a');
});
