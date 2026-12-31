'use strict';
// ============================================================
// CO-OP: free-play battles with one friend.
//  - The HOST's game runs the whole battle and checks every move the friend sends.
//  - The FRIEND's game draws the same battle from the host's messages and sends moves back.
//  - Each player earns their own rewards, rolled separately, in their own save.
// Story missions and exams stay solo.
// ============================================================
(() => {
  const D = SB.data, G = SB.gfx;
  const PROTO = 1;            // message format version
  const GAME = 'ch1-coop1';   // both players need the same version of the game
  const EMOTES = ['Nice!', 'Heal me!', 'Go for the boss!', 'GG'];
  const PING_MS = 4000, LOST_MS = 20000;
  const TOKEN_KEY = 'sealbreaker.coop.token', GOT_KEY = 'sealbreaker.coop.got';
  // only these sounds and number styles may be triggered by the other player's game
  const SFX = new Set(['alarm', 'boom', 'buff', 'charge', 'crit', 'earth', 'fire', 'gong', 'heal', 'hit', 'iron', 'ko', 'lightning', 'miss', 'shadow', 'shield', 'summon', 'swing', 'tame', 'tamefail', 'turn', 'water', 'wind']);
  const FLCLS = new Set(['', 'heal', 'cp', 'miss', 'status', 'status weak', 'crit', 'weak', 'fl']);

  // ---------- small checkers for anything that arrives over the network ----------
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const num = (v, lo, hi, def = lo) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;
  const str = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const okUid = v => typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v);
  const okEl = v => (v === 'none' || D.EL_ORDER.includes(v)) ? v : 'none';
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
  function myToken() { // lets the host recognise you if you drop out and rejoin
    let t = store.get(TOKEN_KEY);
    if (!t || !/^[A-Za-z0-9]{16}$/.test(t)) { const a = new Uint8Array(16); crypto.getRandomValues(a); t = Array.from(a, b => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join(''); store.set(TOKEN_KEY, t); }
    return t;
  }
  // a ninja's look from outfit ids: everything passes through the save checker first
  function lookFrom(pr) {
    if (!isObj(pr)) pr = {};
    const cos = isObj(pr.cos) ? pr.cos : {};
    const st = SB.migrate({ look: pr.look, cos, owned: Object.values(cos), weapons: [pr.weapon], weapon: pr.weapon });
    return SB.playerLook(st);
  }
  function cleanSt(a) {
    return (Array.isArray(a) ? a : []).slice(0, 12).filter(x => Array.isArray(x) && own(D.STATUS, x[0])).map(x => ({ t: x[0], turns: num(x[1], 0, 99, 1), v: num(x[2], -1e6, 1e6, 0) }));
  }
  const cleanCode = c => SB.net.cleanCode(c);
  const dbg = (...a) => { if (window.__coopDebug) console.log('[coop]', ...a); }; // set window.__coopDebug = true to trace

  // ---------- what the friend tells the host about their ninja ----------
  function myProfile() {
    const st = SB.state, pet = st.pets.find(p => p.uid === st.petActive);
    const items = {};
    for (const k of Object.keys(st.items)) if (D.ITEMS[k] && (D.ITEMS[k].battle || D.ITEMS[k].tame) && st.items[k] > 0) items[k] = st.items[k];
    return { name: st.name, look: st.look, level: st.level, elements: st.elements, learned: st.loadout, loadout: st.loadout, talents: st.talentEq, talentEq: st.talentEq,
      weapons: [st.weapon], weapon: st.weapon, owned: Object.values(st.cos), cos: st.cos, items, pets: pet ? [pet] : [], petActive: pet ? pet.uid : null, rank: st.rank };
  }
  // host side: never trust it. Clean it like a save code, then apply the game's own limits.
  function checkProfile(p) {
    if (!isObj(p)) return null;
    let st; try { st = SB.migrate(p); } catch (e) { return null; }
    st.level = Math.min(st.level, D.LEVEL_CAP);
    st.loadout = st.loadout.filter(j => st.elements.includes(D.JUTSU[j].el) && D.JUTSU[j].lvl <= st.level);
    const w = D.WEAPONS[st.weapon]; if (!w || (w.lvl || 1) > st.level) st.weapon = 'training_kunai';
    st.pets = st.pets.filter(pt => pt.uid === st.petActive).slice(0, 1);
    st.pets.forEach(pt => { pt.level = Math.min(pt.level, st.level); });
    return st;
  }

  const C = SB.coop = {
    EMOTES, role: null, link: null, room: null, code: null,
    guestState: null, guestToken: null, guestSet: { auto: false, autoPet: true }, guestItems: {}, lost: false,
    battle: null, pendingAct: null, pendingReward: null,
    host: null, mirror: null, mySet: { auto: false },
  };
  C.ready = () => C.role === 'host' && C.guestOnline() && !!C.guestState;
  C.guestOnline = () => C.role === 'host' && !!C.link && C.link.isOpen && !C.lost;
  C.send = m => !!(C.link && C.link.send(m));
  C.cast = m => { if (C.guestOnline()) C.link.send(m); };

  // ---------- keep-alive: notice a friend who silently dropped ----------
  let pinger = null;
  function startPing() {
    clearInterval(pinger);
    pinger = setInterval(() => {
      const L = C.link; if (!L || !L.isOpen) return;
      L.send({ t: 'ping' });
      if (Date.now() - (C.lastSeen || 0) > LOST_MS) L.close();
    }, PING_MS);
  }

  // ============================================================
  // HOST
  // ============================================================
  // While a co-op battle runs, damage numbers, sounds and shakes also go to the friend.
  // (Sounds inside a jutsu animation aren't sent: the friend's game plays that animation itself.)
  let orig = null;
  C.tap = b => {
    if (!orig) orig = { fl: SB.floatText, sfx: SB.audio.sfx, shake: SB.doShake, flash: SB.doFlash };
    const o = orig;
    SB.floatText = (x, y, text, cls = '') => { o.fl(x, y, text, cls); C.cast({ t: 'fl', x: Math.round(x), y: Math.round(y), s: String(text).slice(0, 24), c: cls }); };
    SB.audio.sfx = n => { o.sfx(n); if (!b._inAnim && SFX.has(n)) C.cast({ t: 'sfx', n }); };
    SB.doShake = (a = 3, ms = 250) => { o.shake(a, ms); if (!b._inAnim) C.cast({ t: 'shake', a, ms }); };
    SB.doFlash = (c = '#fff', a = 0.8) => { o.flash(c, a); if (!b._inAnim) C.cast({ t: 'flash', c, a }); };
    return () => { SB.floatText = o.fl; SB.audio.sfx = o.sfx; SB.doShake = o.shake; SB.doFlash = o.flash; };
  };
  // the battle asks for the friend's move; null means "let the AI play it"
  C.waitAction = (turn, ms) => new Promise(res => {
    const t = setTimeout(() => done(null), ms);
    const done = a => { if (C.pendingAct && C.pendingAct.turn === turn) C.pendingAct = null; clearTimeout(t); res(a); };
    C.pendingAct = { turn, done, at: Date.now(), ms };
  });
  C.guestHas = id => (C.guestItems[id] || 0) > 0;
  C.useGuestItem = id => { if (!C.guestHas(id)) return false; C.guestItems[id]--; C.cast({ t: 'used', it: id }); return true; };
  C.sendResult = (res, r) => {
    if (C.nextGuest) { C.guestState = C.nextGuest; C.guestItems = Object.assign({}, C.nextGuest.items); C.nextGuest = null; }
    if (res === 'win') { C.pendingReward = { t: 'reward', id: SB.uid(), r }; C.cast(C.pendingReward); }
    else C.cast({ t: 'end', res });
  };

  C.startHost = async () => {
    if (!SB.net.supported()) throw new Error('unsupported');
    C.role = 'opening';
    try { C.room = await SB.net.host(hostOnLink); }
    catch (e) { C.role = null; throw e; }
    C.role = 'host'; C.code = C.room.code; startPing(); C.refreshUI();
  };
  C.closeRoom = () => {
    if (C.link) { C.link.send({ t: 'bye' }); const L = C.link; setTimeout(() => L.close(), 300); }
    if (C.room) C.room.close();
    clearInterval(pinger);
    Object.assign(C, { role: null, link: null, room: null, code: null, guestState: null, guestToken: null, pendingAct: null, pendingReward: null, lost: false });
    C.refreshUI();
  };

  function hostOnLink(link) {
    let greeted = false;
    const t = setTimeout(() => { if (!greeted) link.close(); }, 10000);
    link.on('msg', m => {
      if (!greeted) { if (m.t !== 'hello') { link.close(); return; } greeted = true; clearTimeout(t); hostHello(link, m); return; }
      if (link === C.link) hostMsg(m);
    });
    link.on('close', () => { if (link === C.link) hostLost(false); });
  }
  function hostHello(link, m) {
    const deny = why => { link.send({ t: 'deny', why }); setTimeout(() => link.close(), 400); };
    if (C.role !== 'host') return deny('closed');
    if (m.v !== PROTO || m.gv !== GAME) return deny('version');
    const tok = typeof m.tok === 'string' && /^[A-Za-z0-9]{16}$/.test(m.tok) ? m.tok : null;
    if (!tok) return deny('version');
    const rejoin = tok === C.guestToken;
    if (!rejoin && C.guestOnline()) return deny('full');           // already playing with someone
    if (!rejoin && C.guestToken && C.battle) return deny('busy'); // someone else's seat is mid-battle
    const gs = checkProfile(m.p); if (!gs) return deny('profile');
    if (C.link && C.link !== link) { const old = C.link; C.link = null; old.close(); }
    C.link = link; C.lost = false; C.lastSeen = Date.now();
    if (!(rejoin && C.battle)) { C.guestState = gs; C.guestItems = Object.assign({}, gs.items); } // mid-battle, keep what the battle already knows
    C.guestToken = tok;
    const set = isObj(m.set) ? m.set : {};
    C.guestSet = { auto: set.auto === true, autoPet: set.autoPet !== false };
    const st = SB.state;
    link.send({ t: 'welcome', code: C.code, host: { name: st.name, level: st.level, el: st.elements, pr: { look: st.look, cos: st.cos, weapon: st.weapon } } });
    if (C.battle) {
      link.send(C.battle.fullState());
      const pa = C.pendingAct; // they dropped out during their own turn: ask again
      if (pa) { const u = C.battle.active; if (u && u.remote) link.send({ t: 'turn', u: u.uid, n: pa.turn, ms: Math.max(3000, pa.ms - (Date.now() - pa.at)) }); }
    } else if (C.pendingReward) link.send(C.pendingReward);
    SB.audio.sfx('select');
    SB.toast(`👥 <b>${SB.esc(gs.name)}</b> ${rejoin ? 'rejoined' : 'joined your room'}!`, '#5bd16b');
    C.refreshUI();
  }
  function hostMsg(m) {
    C.lastSeen = Date.now();
    switch (m.t) {
      case 'ping': C.send({ t: 'pong' }); break;
      case 'act': { const pa = C.pendingAct; if (pa && m.n === pa.turn) pa.done(isObj(m.a) ? m.a : null); break; }
      case 'set': {
        C.guestSet = { auto: m.auto === true, autoPet: m.autoPet !== false };
        const pa = C.pendingAct, u = C.battle && C.battle.active;
        if (pa && u && (C.guestSet.auto || (u.kind === 'pet' && C.guestSet.autoPet))) pa.done(null);
        break;
      }
      case 'emote': gotEmote('guest', m.i); break;
      case 'got': if (C.pendingReward && m.id === C.pendingReward.id) C.pendingReward = null; break;
      case 'profile': { const gs = checkProfile(m.p); if (!gs) break; if (C.battle) C.nextGuest = gs; else { C.guestState = gs; C.guestItems = Object.assign({}, gs.items); C.refreshUI(); } break; }
      case 'sync': if (C.battle && Date.now() - (C.lastSync || 0) > 3000) { C.lastSync = Date.now(); C.send(C.battle.fullState()); } break;
      case 'bye': hostLost(true); break;
    }
  }
  function hostLost(left) {
    const name = C.guestState ? C.guestState.name : 'Your friend';
    const L = C.link; C.link = null; C.lost = true;
    if (L) L.close();
    if (C.pendingAct) C.pendingAct.done(null);
    if (left && !C.battle) { C.guestState = null; C.guestToken = null; C.pendingReward = null; }
    SB.toast(left ? `👥 ${SB.esc(name)} left the room.` : `👥 Lost ${SB.esc(name)}. ${C.battle ? 'The AI plays their ninja for now. ' : ''}They can rejoin with code <b>${C.code}</b>.`, '#e5484d');
    C.refreshUI();
  }

  // ============================================================
  // FRIEND (guest)
  // ============================================================
  C.startJoin = async raw => {
    if (!SB.net.supported()) throw new Error('unsupported');
    const code = cleanCode(raw);
    C.role = 'joining';
    try {
      const link = await SB.net.join(code);
      await hello(link);
      C.code = code;
    } catch (e) { C.role = null; throw e; }
  };
  function hello(link) {
    return new Promise((resolve, reject) => {
      let ok = false;
      const t = setTimeout(() => { link.close(); reject(new Error('failed')); }, 10000);
      link.on('msg', m => {
        if (!ok) {
          if (m.t === 'deny') { clearTimeout(t); link.close(); reject(new Error(str(m.why, 12) || 'failed')); return; }
          if (m.t !== 'welcome' || !isObj(m.host)) return;
          ok = true; clearTimeout(t);
          const h = m.host;
          C.host = { name: str(h.name, 12) || 'Host', level: num(h.level, 1, 100, 1) | 0, el: (Array.isArray(h.el) ? h.el : []).filter(e => D.EL_ORDER.includes(e)).slice(0, 5), look: lookFrom(h.pr) };
          C.role = 'guest'; C.link = link; C.lastSeen = Date.now(); startPing();
          resolve();
          return;
        }
        guestMsg(m);
      });
      link.on('close', () => { if (!ok) { clearTimeout(t); reject(new Error('failed')); } else if (C.link === link) guestLost(); });
      link.send({ t: 'hello', v: PROTO, gv: GAME, tok: myToken(), p: myProfile(), set: { auto: C.mySet.auto, autoPet: SB.state.settings.autoPet !== false } });
    });
  }
  C.sendSet = () => C.send({ t: 'set', auto: C.mySet.auto, autoPet: SB.state.settings.autoPet !== false });
  C.leave = () => {
    C.send({ t: 'bye' });
    const L = C.link; C.link = null; if (L) setTimeout(() => L.close(), 300);
    clearInterval(pinger);
    if (C.mirror) C.mirror.abort();
    Object.assign(C, { role: null, host: null, code: null, mirror: null, queued: null, busy: false });
    SB.coopSpeed = null;
  };
  function guestMsg(m) {
    if (m.t !== 'ping' && m.t !== 'snap' && m.t !== 'fl') dbg('msg', m.t);
    C.lastSeen = Date.now();
    m._at = Date.now();
    switch (m.t) {
      case 'ping': C.send({ t: 'pong' }); return;
      case 'pong': return;
      case 'bye': SB.toast(`👥 ${SB.esc(C.host ? C.host.name : 'The host')} closed the room.`, '#e5484d'); C.leave(); SB.go(SB.screens.Village); return;
      case 'used': if (own(D.ITEMS, m.it)) { SB.useItem(m.it); SB.save(); } return;
      case 'speed': SB.coopSpeed = num(m.v, 1, 3, 1); return;
      case 'bstart': return guestStart(m);
      case 'emote': gotEmote('host', m.i); return;
      case 'reward': case 'end':
        if (C.mirror && !C.mirror.gotEnd) { C.mirror.gotEnd = true; C.mirror.push(m); }
        else if (m.t === 'reward') applyReward(m); // battle ended while we were away
        return;
      default:
        if (C.mirror && !C.mirror.ended) { C.mirror.push(m); return; }
        // a battle is running on the host but we aren't showing it: let the AI play this turn and ask for the battle again
        if (m.t === 'turn' && Number.isInteger(m.n)) C.send({ t: 'act', n: m.n, a: null });
        if ((m.t === 'turn' || m.t === 'cur') && !C.busy && Date.now() - (C.lastSync || 0) > 5000) { C.lastSync = Date.now(); C.send({ t: 'sync' }); }
    }
  }
  // the friend dropped out: try to get back in a few times, then give up
  async function guestLost() {
    const code = C.code; C.link = null;
    if (C.role !== 'guest' || C.rejoining) return;
    C.rejoining = true; dbg('lost: rejoining');
    if (C.mirror && !C.mirror.ended) C.mirror.banner('Connection lost. Reconnecting…');
    else SB.toast('👥 Connection lost. Reconnecting…', '#e5484d');
    for (let i = 0; i < 3 && C.role === 'guest'; i++) {
      try { dbg('join try', i); const link = await SB.net.join(code); dbg('joined, hello'); await hello(link); dbg('welcomed'); C.rejoining = false; if (C.mirror && !C.mirror.ended) C.mirror.banner(null); C.code = code; SB.toast('👥 Reconnected!', '#5bd16b'); return; }
      catch (e) { if (['full', 'busy', 'version', 'closed'].includes(e.message)) break; await new Promise(r => setTimeout(r, 2000)); }
    }
    C.rejoining = false;
    if (C.role !== 'guest') return;
    C.leave();
    SB.go(SB.screens.Village);
    SB.info('Co-op', `<div>Couldn't reconnect to the room. If your friend's room is still open, join again from the <b>Co-op</b> button with code <b class="gold-t">${SB.esc(code)}</b>.</div>`);
  }
  // a battle starts on the host: show it here
  function guestStart(m) {
    if (!Array.isArray(m.units)) return;
    dbg('bstart', m.units.length, 'busy', C.busy);
    const b = new Mirror(m), old = C.mirror;
    C.mirror = b;
    if (old && !old.ended && !old.gotEnd) old.abort(); // a resend after rejoining: the old view is out of date
    if (C.busy) { C.queued = b; return; }
    runMirror(b);
  }
  async function runMirror(b) {
    C.busy = true; dbg('run: go');
    SB.coopSpeed = num(b.init.speed, 1, 3, 1);
    await SB.go(b);
    dbg('run: begin'); b.begin();
    await b.done; dbg('run: done');
    C.busy = false;
    const next = C.queued; C.queued = null;
    if (next && !next.ended && C.role === 'guest') return runMirror(next);
    SB.coopSpeed = null;
    if (C.mirror === b) C.mirror = null;
    if (C.role === 'guest' && SB.scene === b) SB.go(Lobby); // (leaving the room moves to the village by itself)
  }
  // host's rewards for us: check every field, then add them to OUR save
  function checkReward(r) {
    if (!isObj(r)) return null;
    const drops = (Array.isArray(r.drops) ? r.drops : []).slice(0, 12).filter(d => isObj(d) && (
      (d.type === 'item' && own(D.ITEMS, d.id) && !D.ITEMS[d.id].key) || (d.type === 'weapon' && own(D.WEAPONS, d.id)) || (d.type === 'cos' && own(D.COSMETICS, d.id))))
      .map(d => ({ type: d.type, id: d.id, n: num(d.n, 1, 10, 1) | 0 }));
    const tamed = (Array.isArray(r.tamed) ? r.tamed : []).slice(0, 3).filter(t => isObj(t) && own(D.PETS, t.id)).map(t => ({ id: t.id, level: num(t.level, 1, SB.state.level, 1) | 0 }));
    return { xp: Math.round(num(r.xp, 0, 200000, 0)), gold: Math.round(num(r.gold, 0, 200000, 0)), drops, tamed, levels: [], jutsu: [] };
  }
  function applyReward(m) {
    const r = checkReward(m.r); if (!r || typeof m.id !== 'string') return null;
    C.send({ t: 'got', id: m.id });
    let got = []; try { got = JSON.parse(store.get(GOT_KEY) || '[]'); } catch (e) { /* fresh */ }
    if (!Array.isArray(got)) got = [];
    if (got.includes(m.id)) return null; // already added (a resend after reconnecting)
    store.set(GOT_KEY, JSON.stringify(got.concat(m.id).slice(-30)));
    SB.applyRewards(r);
    r.newPets = r.tamed.length ? r.tamed.map(t => SB.addPet(t.id, t.level)) : null;
    SB.state.stats.wins++; SB.state.stats.battles++;
    SB.save();
    C.send({ t: 'profile', p: myProfile() }); // so the host's next battle uses our new level, items and pet
    if (!C.mirror) SB.toast(`👥 Co-op rewards: +${SB.fmt(r.xp)} XP, +${SB.fmt(r.gold)} gold`, '#ffd860');
    return r;
  }

  // ---------- the friend's view of the host's battle ----------
  const K = SB.battleKit;
  class Mirror extends SB.Battle {
    constructor(m) {
      super({ title: str(m.title, 40) || 'Battle', bg: /^[a-z_]{1,24}$/.test(m.bg) ? m.bg : 'training', music: m.music === 'boss' ? 'boss' : 'battle', coopGuest: true, canTame: m.canTame !== false, canFlee: false });
      this.init = m; this.q = []; this.byUid = new Map(); this.ended = false; this.gotEnd = false;
      this.done = new Promise(r => { this._end = r; });
    }
    push(m) { this.q.push(m); if (this.live && !this.pumping) this.pump(); }
    async pump() {
      this.pumping = true;
      while (this.q.length && !this.ended) { const m = this.q.shift(); try { await this.handle(m); } catch (e) { console.warn('co-op view:', e); } }
      this.pumping = false;
    }
    enter() {
      super.enter();
      // the friend's toolbar: no speed or flee (the host decides those)
      const tb = this.ui.querySelector('.b-tools');
      tb.querySelector('[data-t=speed]').remove(); tb.querySelector('[data-t=allies]').remove();
      const ab = tb.querySelector('[data-t=auto]');
      ab.textContent = 'Auto: ' + (C.mySet.auto ? 'On' : 'Off'); ab.classList.toggle('sel', C.mySet.auto);
      ab.onclick = () => {
        C.mySet.auto = !C.mySet.auto; ab.textContent = 'Auto: ' + (C.mySet.auto ? 'On' : 'Off'); ab.classList.toggle('sel', C.mySet.auto);
        C.sendSet();
        if (C.mySet.auto && this.pending) { const n = this.myTurn; this.endMyTurn(); C.send({ t: 'act', n, a: null }); }
      };
      const pb = tb.querySelector('[data-t=pet]');
      pb.onclick = () => { const s = SB.state.settings; s.autoPet = s.autoPet === false; pb.textContent = 'Pet: ' + (s.autoPet ? 'Auto' : 'Manual'); C.sendSet(); };
      this.ui.appendChild(this.bannerEl = SB.h('<div class="coop-banner" style="display:none"></div>'));
      this.load(this.init);
    }
    exit() { this.ended = true; this.stopTimer(); this.keyOff && this.keyOff(); super.exit(); this._end('left'); }
    begin() { this.live = true; this.pump(); }
    abort() { this.ended = true; this.q = []; this.cancelInput(); this.stopTimer(); this._end('abort'); }
    banner(text) { if (!this.bannerEl) return; this.bannerEl.style.display = text ? 'block' : 'none'; this.bannerEl.textContent = text || ''; }
    sayText(text, ms) { const l = this.el.log; l.textContent = text; l.style.opacity = 1; clearTimeout(this._lt); this._lt = setTimeout(() => l.style.opacity = 0, ms / (SB.coopSpeed || 1) + 400); }
    load(m) {
      this.units = []; this.byUid = new Map();
      for (const d of m.units.slice(0, 16)) this.fromDesc(d);
      this.wave = num(m.wave, 0, 20, 0) | 0; this.waves = new Array(num(m.waves, 1, 20, 1) | 0).fill([]);
      this.bossUnit = this.byUid.get(m.boss) || null; this.active = this.byUid.get(m.active) || null;
      this.updateWaveLabel(); this.renderParty(); this.renderTimeline();
    }
    // build a fighter from the host's description, using OUR copy of the game data
    fromDesc(d) {
      if (!isObj(d) || !okUid(d.uid) || this.byUid.has(d.uid)) return null;
      const side = d.side === 'E' ? 'E' : 'P';
      const kind = side === 'E' ? 'enemy' : (['player', 'ally', 'pet'].includes(d.kind) ? d.kind : null); if (!kind) return null;
      const owner = side === 'P' && d.ow === 'guest' ? 'guest' : 'host', mine = owner === 'guest';
      const st = SB.state;
      let img, look = null, skills = [], name, el, edef = null, pet = null, tame = null, id;
      if (kind === 'enemy') {
        if (!own(D.ENEMIES, d.id)) return null;
        edef = D.ENEMIES[d.id]; id = d.id; el = edef.el; skills = edef.skills.slice(); tame = edef.tame || null;
        img = edef.sprite.c ? G.creature(edef.sprite.c) : G.human(edef.sprite.h);
        const suf = typeof d.name === 'string' ? d.name.slice(edef.name.length) : '';
        name = edef.name + (/^ [A-L]$/.test(suf) ? suf : '');
      } else if (kind === 'pet') {
        if (!own(D.PETS, d.id)) return null;
        const P = D.PETS[d.id]; id = d.id; el = P.el; img = G.creature(P.sp); name = str(d.name, 14) || P.name;
        if (mine) { pet = st.pets.find(p => p.uid === st.petActive && p.id === d.id) || null; if (pet) skills = SB.petMoves(pet); }
      } else if (kind === 'ally') {
        if (!own(D.ALLIES, d.id)) return null;
        const A = D.ALLIES[d.id]; id = d.id; el = A.el; look = A.look; img = G.human(look); name = A.name;
      } else {
        id = mine ? 'guest' : 'player';
        if (mine) { look = SB.playerLook(); name = st.name; el = st.elements[0] || 'none'; skills = st.loadout.concat(st.talentEq.flatMap(t => D.TALENTS[t].jutsu)); }
        else { look = lookFrom(d.pr); name = str(d.name, 12) || 'Ninja'; el = okEl(d.el); }
        img = G.human(look);
      }
      const stats = { hp: num(d.mhp, 1, 1e7, 100), cp: num(d.mcp, 0, 1e7, 0), pow: 0, def: 0, agi: num(d.agi, 1, 1e5, 10), crit: 0, evade: 0 };
      const u = this.mk({ uid: d.uid, side, kind, id, name, el, level: num(d.lv, 1, 200, 1) | 0, stats, skills, img, look, edef, pet, tame, owner, mine,
        scale: num(d.sc, 1, 4, 2), flip: !!d.fl, boss: !!d.boss });
      u.hp = num(d.hp, 0, u.maxHP, u.maxHP); u.cp = num(d.cp, 0, u.maxCP, 0); u.st = cleanSt(Array.isArray(d.st) ? d.st.map(s => isObj(s) ? [s.t, s.turns, s.v] : s) : []);
      u.ct = num(d.ct, 0, 1e9, 0); u.x = num(d.x, -60, 540, 240); u.y = num(d.y, 0, 300, 180); u.slot = [u.x, u.y];
      if (d.dead) { u.dead = true; u._ko = true; u.alpha = side === 'E' ? 0 : 0.35; }
      this.units.push(u); this.byUid.set(u.uid, u);
      return u;
    }
    // the skill to animate: looked up in OUR data by id; only a cleaned outline if it's unknown
    skillFrom(u, d) {
      d = isObj(d) ? d : {};
      if (d.isStrike) return K.strikeSkill(u);
      const id = typeof d.id === 'string' ? d.id : '';
      if (u.side === 'E' && own(D.ES, id)) return K.unitSkills({ side: 'E', skills: [id], el: u.el })[0];
      if (own(D.JUTSU, id)) return K.unitSkills({ side: 'P', kind: 'player', skills: [id] })[0];
      if (u.kind === 'pet' && own(D.PETS, u.id)) { const mv = D.PETS[u.id].moves.find(x => x.id === id); if (mv) return K.unitSkills({ side: 'P', kind: 'pet', skills: [mv], el: u.el })[0]; }
      return { id: 'x', name: str(d.name, 30) || '???', el: okEl(d.el), fx: /^[a-z_]{1,20}$/.test(d.fx) ? d.fx : 'strike', lvl: num(d.lvl, 0, 200, 0), melee: !!d.melee, mult: num(d.mult, 0, 20, 0), cd: num(d.cd, 0, 20, 0), tgt: 'enemy', buff: own(D.STATUS, d.b) ? [[d.b, 1, 1, 0]] : null };
    }
    koShow(t, tamed) {
      if (t._ko) return; t._ko = true; t.dead = true; t.st = [];
      if (tamed) SB.tween(t, { alpha: 0, oy: -10 }, 400);
      else if (t.side === 'E') { this.fx.burst(t.x, t.y - 20, ['#ffffff', '#c8c8d0', '#8a8a9a'], 20, 1.4, 600, -0.01, 3); SB.tween(t, { alpha: 0, oy: 6 }, 500); }
      else SB.tween(t, { alpha: 0.35 }, 400);
    }
    endMyTurn() { this.myTurn = null; if (this.pending) this.cancelInput(); this.stopTimer(); }
    async handle(m) {
      if (m.t !== 'snap' && m.t !== 'fl') dbg('handle', m.t, this.q.length);
      const U = id => (typeof id === 'string' ? this.byUid.get(id) : null);
      switch (m.t) {
        case 'snap': {
          if (!Array.isArray(m.us)) return;
          for (const r of m.us.slice(0, 24)) {
            const u = Array.isArray(r) && U(r[0]); if (!u) continue;
            u.hp = num(r[1], 0, u.maxHP, u.hp); u.cp = num(r[2], 0, u.maxCP, u.cp);
            if (r[3] === 1 && !u._ko) this.koShow(u);
            if (r[3] === 0 && u.dead) { u.dead = false; u._ko = false; u.alpha = 1; }
            u.st = cleanSt(r[4]); u.ct = num(r[5], 0, 1e9, u.ct);
            if (u.mine && isObj(r[6])) { u.cds = {}; for (const k of Object.keys(r[6]).slice(0, 20)) if (/^[a-z0-9_]{1,40}$/.test(k)) u.cds[k] = num(r[6][k], 0, 99, 0); }
          }
          this.active = U(m.a) || null;
          this.renderParty(); this.renderTimeline();
          return;
        }
        case 'cur': {
          const u = U(m.u); if (!u) return;
          this.active = u; this.renderParty(); this.renderTimeline();
          if (!this.pending) this.el.hint.innerHTML = u.side === 'P' && u.kind === 'player' && !u.mine ? `<b class="gold-t">${SB.esc(u.name)}</b> is choosing…` : '';
          return;
        }
        case 'say': this.sayText(str(m.x, 140), num(m.ms, 200, 5000, 1000)); return;
        case 'anim': {
          const u = U(m.u); if (!u) return;
          if (this.q.length > 14) return; // running behind: skip the show, keep up with the numbers
          const tg = (Array.isArray(m.tg) ? m.tg : []).slice(0, 8).map(U).filter(Boolean);
          await Promise.race([this.animFx(u, this.skillFrom(u, m.s), tg, num(m.i, 0, 20, 0) | 0), new Promise(r => setTimeout(r, 5000))]);
          return;
        }
        case 'back': { const u = U(m.u); if (u) SB.tween(u, { ox: 0, oy: 0 }, 160 / (SB.coopSpeed || 1)); return; }
        case 'hurt': { const u = U(m.u); if (!u) return; u.flash = 1; const kb = u.side === 'P' ? -6 : 6; SB.tween(u, { ox: kb }, 70).then(() => SB.tween(u, { ox: 0 }, 200)); return; }
        case 'fl': SB.floatText(num(m.x, -50, 530, 240), num(m.y, -50, 320, 100), str(m.s, 24), FLCLS.has(m.c) ? m.c : ''); return;
        case 'sfx': if (SFX.has(m.n)) SB.audio.sfx(m.n); return;
        case 'shake': SB.doShake(num(m.a, 0, 10, 3), num(m.ms, 0, 1500, 250)); return;
        case 'flash': if (typeof m.c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(m.c)) SB.doFlash(m.c, num(m.a, 0, 1, 0.5)); return;
        case 'ko': { const u = U(m.u); if (u) { this.koShow(u, m.q === 1); this.renderParty(); this.renderTimeline(); } return; }
        case 'spawn': {
          const u = this.fromDesc(m.d); if (!u) return;
          if (m.b) this.bossUnit = u;
          if (Array.isArray(m.ren)) for (const r of m.ren.slice(0, 12)) { const x = Array.isArray(r) && U(r[0]); if (x && x.edef && /^[A-L]$/.test(r[1])) x.name = x.edef.name + ' ' + r[1]; }
          if (m.e) { u.oy = -140; u.alpha = 0; SB.tween(u, { oy: 0, alpha: 1 }, 420 / (SB.coopSpeed || 1), 'back'); this.fx.burst(u.x, u.y - 10, ['#ffffff', '#c8c8d0', '#8a8a9a'], 18, 1.2, 600, 0, 3); }
          this.renderParty(); this.renderTimeline();
          return;
        }
        case 'wave':
          this.units = this.units.filter(u => u.side === 'P'); this.byUid = new Map(this.units.map(u => [u.uid, u]));
          this.bossUnit = null; this.wave = num(m.w, 0, 20, 0) | 0; this.updateWaveLabel(); return;
        case 'speech': { const u = U(m.u); if (u) { const el = this.speech(u, str(m.x, 200)); setTimeout(() => el.remove(), 1700); } return; }
        case 'tame': {
          const u = U(m.u), t = U(m.tg); if (!u || !t) return;
          await this.fx.proj(u.x + 10, u.y - 40, t.x, t.y - 26, { cols: ['#f4e8c8', '#d03a32'], size: 5, arc: 30, ms: 420 });
          this.fx.ring(t.x, t.y - 20, '#ffd860', 4, 30, 500, 1);
          return;
        }
        case 'turn': {
          const u = U(m.u); if (!u || !u.mine || u.dead) return;
          const n = m.n | 0, deadline = m._at + num(m.ms, 1000, 120000, 60000) - 500;
          if (Date.now() > deadline) return;
          if (C.mySet.auto || (u.kind === 'pet' && SB.state.settings.autoPet !== false)) { C.send({ t: 'act', n, a: null }); return; }
          this.myTurn = n; this.active = u; this.renderParty();
          SB.audio.sfx('turn');
          this.startTimer(deadline, () => { if (this.myTurn === n) this.endMyTurn(); });
          this.playerInput(u).then(a => { if (this.myTurn !== n) return; this.endMyTurn(); C.send({ t: 'act', n, a: wire(a) }); });
          return; // don't wait here: keep showing what happens (emotes, timer running out)
        }
        case 'turnx': if (this.myTurn === (m.n | 0)) this.endMyTurn(); return;
        case 'emote': gotEmote('host', m.i); return;
        case 'reward': {
          const r = applyReward(m) || checkReward(m.r) || { xp: 0, gold: 0, drops: [], tamed: [], levels: [], jutsu: [] };
          this.endMyTurn(); this.active = null;
          SB.audio.jingle('victory');
          this.party().filter(u => !u.dead).forEach((u, i) => SB.wait(i * 80).then(() => SB.tween(u, { oy: -10 }, 140)).then(() => SB.tween(u, { oy: 0 }, 180)));
          await SB.wait(900);
          await this.showResults(r);
          this.ended = true; this._end('win');
          return;
        }
        case 'end': {
          this.endMyTurn(); this.active = null;
          if (m.res === 'lose') { SB.audio.jingle('defeat'); this.sayText('Your squad has fallen…', 2400); SB.toast(`👥 Defeated. ${SB.esc(C.host ? C.host.name : 'The host')} can retry or retreat.`, '#e5484d'); await SB.wait(2200); }
          else { this.sayText('The squad escaped!', 1400); await SB.wait(1200); }
          SB.state.stats.battles++; SB.save(); C.send({ t: 'profile', p: myProfile() });
          this.ended = true; this._end(m.res === 'lose' ? 'lose' : 'flee');
          return;
        }
      }
    }
  }
  // our chosen move, as plain ids for the host to check
  function wire(a) {
    if (!a) return null;
    if (a.type === 'focus') return { k: 'focus' };
    if (a.type === 'skill') return { k: 'skill', s: a.skill.id, tg: a.target ? a.target.uid : null };
    if (a.type === 'item') return { k: 'item', it: a.id, tg: a.target ? a.target.uid : null };
    if (a.type === 'tame') return { k: 'tame', ch: a.charm, tg: a.target ? a.target.uid : null };
    return null;
  }

  // ============================================================
  // EMOTES (exactly four, no text chat)
  // ============================================================
  let lastEmote = 0, lastGot = 0;
  C.emote = i => {
    if (!EMOTES[i] || Date.now() - lastEmote < 1200) return;
    lastEmote = Date.now();
    const me = C.role === 'guest' ? 'guest' : 'host';
    if (C.role === 'host') C.cast({ t: 'emote', i }); else C.send({ t: 'emote', i });
    const b = SB.scene instanceof SB.Battle ? SB.scene : null;
    if (b && b.ui) b.showEmote(me, i); else { SB.audio.sfx('select'); SB.toast(`You: <b>${EMOTES[i]}</b>`); }
  };
  function gotEmote(who, i) {
    if (!Number.isInteger(i) || !EMOTES[i] || Date.now() - lastGot < 700) return;
    lastGot = Date.now();
    const b = SB.scene instanceof SB.Battle ? SB.scene : null;
    if (b && b.ui && b.units.some(u => u.kind === 'player' && (u.owner || 'host') === who)) b.showEmote(who, i);
    else { const name = who === 'host' ? (C.host ? C.host.name : 'Host') : (C.guestState ? C.guestState.name : 'Friend'); SB.audio.sfx('select'); SB.toast(`👥 ${SB.esc(name)}: <b>${EMOTES[i]}</b>`, '#ffd860'); }
  }

  // ============================================================
  // SCREENS
  // ============================================================
  // the friend waits here while the host picks a mission
  const Lobby = {
    enter() {
      SB.audio.play('village');
      this.bgName = 'village_' + SB.bg.villageMode();
      this.meImg = G.human(SB.playerLook()); this.hostImg = C.host ? G.human(C.host.look) : null;
      const h = C.host || { name: 'Host', level: 1, el: [] };
      const ui = SB.h(`<div style="position:absolute;inset:0">
        <div class="panel coop-lobby col" style="gap:10px">
          <h3>👥 Co-op · Room <span class="gold-t">${SB.esc(C.code || '')}</span></h3>
          <div>You're in <b class="gold-t">${SB.esc(h.name)}</b>'s room (Lv ${h.level | 0} ${h.el.map(e => `<span class="el-${e}">${D.ELEMENTS[e].name}</span>`).join(' ')}).</div>
          <div class="muted small-t">${SB.esc(h.name)} picks the missions in their world. When a fight starts, you jump in automatically. You keep your own rewards (+10% co-op bonus).</div>
          <div class="row" style="gap:6px">${EMOTES.map((e, i) => `<button class="btn tiny" data-e="${i}">${e}</button>`).join('')}</div>
          <div class="row"><span class="grow"></span><button class="btn red small" data-a="leave">Leave room</button></div>
        </div></div>`);
      SB.ui.appendChild(ui);
      ui.querySelectorAll('[data-e]').forEach(b => b.onclick = () => C.emote(+b.dataset.e));
      ui.querySelector('[data-a=leave]').onclick = async () => { if (await SB.confirm('Leave the co-op room?', 'Leave', 'Stay')) { C.leave(); SB.go(SB.screens.Village); } };
    },
    draw(ctx) {
      ctx.drawImage(SB.bg.get(this.bgName), 0, 0);
      const bob = i => Math.floor(SB.time / 450 + i) % 2;
      if (this.hostImg) G.draw(ctx, this.hostImg, 268, 194 + bob(1), 1, true);
      if (this.meImg) G.draw(ctx, this.meImg, 226, 194 + bob(0), 1, false);
      SB.bg.ambient(ctx, this.bgName, 16);
    },
  };
  C.Lobby = Lobby;

  const ERR = {
    'bad-code': 'Room codes are 5 letters and numbers, like <b>KZ7Q2</b>.',
    'not-found': 'No room answered that code. Check it, and make sure your friend\'s room is still open.',
    network: 'Couldn\'t reach the matchmaking servers. Check your internet connection.<br><span class="muted small-t">The copy on claude.ai can\'t do co-op: play the GitHub Pages version.</span>',
    failed: 'Found the room but couldn\'t connect directly. Strict networks (school, work, some mobile data) can block this. Try another network.',
    unsupported: 'This browser can\'t do co-op. Try a recent Chrome, Edge or Firefox.',
    version: 'You two have different versions of the game. Both refresh the page (Ctrl+F5) and try again.',
    full: 'That room already has a friend in it.',
    busy: 'That room is in the middle of a battle with someone else.',
    profile: 'The host couldn\'t read your ninja.',
    closed: 'That room was closed.',
  };
  // the Co-op button in the village
  C.menu = () => {
    if (C.role === 'guest') return SB.go(Lobby);
    const m = SB.openModal('👥 Co-op', '', { cls: 'narrow' });
    const render = () => {
      if (C.role === 'host') {
        const g = C.guestOnline() ? C.guestState : null;
        m.body.innerHTML = `<div class="col" style="gap:12px">
          <div style="text-align:center"><div class="muted small-t">Room code: send it to your friend</div><div class="coop-code">${C.code}</div><button class="btn tiny" data-a="copy">Copy code</button></div>
          ${g ? `<div class="card hl"><b class="el-wind">●</b> <b>${SB.esc(g.name)}</b> · Lv ${g.level | 0} ${g.elements.map(e => `<span class="el-${e}">${D.ELEMENTS[e].name}</span>`).join(' ')}<div class="small-t muted">Missions, patrols, bosses and raids from the World Map are now co-op. Story missions and exams stay solo.</div></div>`
            : `<div class="card"><span class="muted">${C.lost && C.guestState ? `${SB.esc(C.guestState.name)} dropped out. Waiting for them to rejoin…` : 'Waiting for your friend to join…'}</span><div class="small-t muted">They press <b>Co-op → Join</b> and type the code. You can keep playing while you wait.</div></div>`}
          ${g ? `<div class="row" style="gap:6px">${EMOTES.map((e, i) => `<button class="btn tiny" data-e="${i}">${e}</button>`).join('')}</div>` : ''}
          <div class="row"><span class="grow"></span><button class="btn red small" data-a="close">Close room</button></div></div>`;
        m.body.querySelector('[data-a=copy]').onclick = async () => { try { await navigator.clipboard.writeText(C.code); SB.toast('Code copied!'); } catch (e) { SB.toast('Copy the code by hand: ' + C.code); } };
        m.body.querySelector('[data-a=close]').onclick = async () => { if (await SB.confirm('Close the room? Your friend will be disconnected.', 'Close room', 'Keep it open')) { C.closeRoom(); render(); } };
        m.body.querySelectorAll('[data-e]').forEach(b => b.onclick = () => C.emote(+b.dataset.e));
        return;
      }
      const busy = C.role === 'opening' || C.role === 'joining';
      m.body.innerHTML = `<div class="col" style="gap:12px">
        <div>Fight free-play missions, patrols, region bosses and <b class="el-fire">raids</b> with one friend. Story missions and exams stay solo. You both get full rewards in your own saves, plus a 10% co-op bonus.</div>
        <div class="card"><div class="row"><div class="grow"><b>Host</b><div class="small-t muted">Get a room code for your friend. Missions use your world and your level.</div></div><button class="btn gold" data-a="host" ${busy ? 'disabled' : ''}>Host a room</button></div></div>
        <div class="card"><b>Join</b><div class="small-t muted">Type your friend's room code.</div>
          <div class="row" style="gap:8px;margin-top:6px"><input class="name coop-in" maxlength="7" placeholder="KZ7Q2" autocomplete="off" spellcheck="false" ${busy ? 'disabled' : ''}><button class="btn green" data-a="join" ${busy ? 'disabled' : ''}>Join</button></div></div>
        <div class="coop-msg small-t">${busy ? (C.role === 'opening' ? 'Opening a room…' : 'Connecting… (this can take up to 25 seconds)') : ''}</div>
        <div class="small-t muted">Your two games connect directly and encrypted. A free public tracker only helps them find each other at the start. Each side can see the other's IP address, like in most online games.</div></div>`;
      const msg = (html, bad) => { const e = m.body.querySelector('.coop-msg'); e.innerHTML = html; e.classList.toggle('el-fire', !!bad); };
      m.body.querySelector('[data-a=host]').onclick = async () => {
        render(); try { await C.startHost(); SB.audio.sfx('select'); render(); } catch (e) { render(); msg(ERR[e.message] || ERR.failed, true); }
      };
      const inp = m.body.querySelector('.coop-in');
      const join = async () => {
        const code = cleanCode(inp.value);
        if (!SB.net.validCode(code)) { msg(ERR['bad-code'], true); return; }
        render(); m.body.querySelector('.coop-in').value = code;
        try { await C.startJoin(code); m.close(); SB.audio.sfx('select'); SB.go(Lobby); }
        catch (e) { render(); m.body.querySelector('.coop-in').value = code; msg(ERR[e.message] || ERR.failed, true); }
      };
      m.body.querySelector('[data-a=join]').onclick = join;
      inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') join(); };
      inp.oninput = () => { inp.value = inp.value.toUpperCase(); };
    };
    render();
    C._menuRender = render;
    m.done.then(() => { if (C._menuRender === render) C._menuRender = null; });
  };

  // a small badge so the host always sees the room is open
  C.refreshUI = () => {
    let el = document.getElementById('coop-badge');
    const sc = SB.scene, show = C.role === 'host' && sc && !(sc instanceof SB.Battle) && sc !== SB.screens.Title;
    if (!show) { if (el) el.remove(); }
    else {
      if (!el) { el = SB.h('<div id="coop-badge" class="panel coop-badge"></div>'); document.getElementById('game').appendChild(el); el.onclick = () => C.menu(); }
      el.innerHTML = `👥 Room <b class="gold-t">${C.code}</b> · ${C.guestOnline() ? `<span class="el-wind">●</span> ${SB.esc(C.guestState.name)}` : `<span class="muted">${C.lost ? 'friend dropped' : 'waiting…'}</span>`}`;
    }
    if (C._menuRender) C._menuRender();
  };
  const go0 = SB.go;
  SB.go = async (...a) => { const r = await go0(...a); C.refreshUI(); return r; };
  // closing the tab: tell the other side right away instead of making them wait for a timeout
  window.addEventListener('pagehide', () => { if (C.link) C.link.send({ t: 'bye' }); });
})();
