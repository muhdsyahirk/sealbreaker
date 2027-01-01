'use strict';
// ============================================================
// Peer-to-peer link for co-op (WebRTC data channel).
//
// The two browsers need a "phone book" to find each other once. We use free
// public WebTorrent trackers for that handshake: they were built to introduce
// browsers to each other for WebRTC. Both players turn the room code into the
// same 20-byte hash, the tracker passes the connection offer and answer
// between them, and from then on every game message goes straight from browser
// to browser, encrypted by WebRTC (DTLS). No game data touches the trackers.
// ============================================================
(() => {
  // Two trackers at once: if one is down, the other still works.
  const TRACKERS = ['wss://tracker.openwebtorrent.com', 'wss://tracker.webtorrent.dev'];
  // STUN servers tell each browser its public address. (There's no relay server:
  // a few very strict networks will block direct links.)
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, so codes are easy to read out
  const CODE_LEN = 5;
  const MAX_MSG = 64 * 1024; // refuse anything bigger: game messages are tiny
  const rand = (n, chars = ALPHA) => { const a = new Uint32Array(n); crypto.getRandomValues(a); return Array.from(a, v => chars[v % chars.length]).join(''); };
  const ID_CHARS = ALPHA + ALPHA.toLowerCase();
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const okSdp = d => isObj(d) && (d.type === 'offer' || d.type === 'answer') && typeof d.sdp === 'string' && d.sdp.length < 30000;
  const okId = v => typeof v === 'string' && v.length === 20;
  async function roomHash(code) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode('sealbreaker-coop-v1:' + code)));
    return String.fromCharCode(...h);
  }
  const cleanCode = code => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const validCode = code => code.length === CODE_LEN && [...code].every(ch => ALPHA.includes(ch));

  // Wait until the browser has found its network addresses (or give up after a moment).
  const gathered = (pc, ms = 3500) => new Promise(r => {
    if (pc.iceGatheringState === 'complete') return r();
    const t = setTimeout(r, ms);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } });
  });

  // ---------- one tracker connection ----------
  class Tracker {
    constructor(url, onMsg) { this.url = url; this.onMsg = onMsg; this.ws = null; this.closed = false; }
    open() {
      return new Promise(resolve => {
        let ws; try { ws = new WebSocket(this.url); } catch (e) { resolve(false); return; }
        this.ws = ws;
        const t = setTimeout(() => resolve(false), 7000);
        ws.onopen = () => { clearTimeout(t); resolve(true); };
        ws.onerror = () => { clearTimeout(t); resolve(false); };
        ws.onclose = () => { this.ws = null; };
        ws.onmessage = ev => {
          if (typeof ev.data !== 'string' || ev.data.length > MAX_MSG) return;
          let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (isObj(m) && m.action === 'announce') this.onMsg(m, this);
        };
      });
    }
    send(o) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } return false; }
    close() { this.closed = true; try { this.ws && this.ws.close(); } catch (e) { } }
  }
  async function openTrackers(onMsg) {
    const list = TRACKERS.map(u => new Tracker(u, onMsg));
    const ok = await Promise.all(list.map(t => t.open()));
    const live = list.filter((t, i) => ok[i]);
    list.filter((t, i) => !ok[i]).forEach(t => t.close());
    if (!live.length) throw new Error('network');
    return live;
  }

  // ---------- one browser-to-browser connection ----------
  class Link {
    constructor() {
      this.handlers = {}; this.isOpen = false; this.closed = false;
      const pc = this.pc = new RTCPeerConnection(ICE);
      pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.close(); };
    }
    on(type, fn) { this.handlers[type] = fn; return this; }
    emit(type, arg) { const h = this.handlers[type]; if (h) h(arg); }
    attach(ch) {
      this.ch = ch;
      ch.onopen = () => { this.isOpen = true; this.emit('open'); };
      ch.onclose = () => this.close();
      ch.onmessage = ev => {
        if (typeof ev.data !== 'string' || ev.data.length > MAX_MSG) return;
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (isObj(m) && typeof m.t === 'string' && m.t.length < 20) this.emit('msg', m);
      };
    }
    send(o) {
      if (!this.isOpen || this.closed || !this.ch || this.ch.readyState !== 'open') return false;
      const s = JSON.stringify(o); if (s.length > MAX_MSG) return false;
      try { this.ch.send(s); return true; } catch (e) { return false; }
    }
    close() {
      if (this.closed) return; this.closed = true; this.isOpen = false;
      try { this.ch && this.ch.close(); } catch (e) { }
      try { this.pc.close(); } catch (e) { }
      this.emit('close');
    }
  }

  // Host: open a room. onLink(link) fires for every browser that connects (the game decides who to keep).
  async function host(onLink) {
    const code = rand(CODE_LEN);
    const hash = await roomHash(code), me = rand(20, ID_CHARS);
    const answered = new Set(), links = new Set();
    let trackers;
    const announce = t => t.send({ action: 'announce', info_hash: hash, peer_id: me, numwant: 0, uploaded: 0, downloaded: 0, left: 1, event: 'started', offers: [] });
    trackers = await openTrackers(async (m, tr) => {
      if (m.info_hash !== hash || !okSdp(m.offer) || m.offer.type !== 'offer' || !okId(m.offer_id) || !okId(m.peer_id)) return;
      if (answered.has(m.offer_id) || links.size > 6) return; // same offer via the other tracker, or a flood
      answered.add(m.offer_id);
      const link = new Link(); links.add(link);
      link.on('close', () => links.delete(link));
      link.pc.ondatachannel = e => { link.attach(e.channel); e.channel.addEventListener('open', () => onLink(link)); };
      try {
        await link.pc.setRemoteDescription(m.offer);
        await link.pc.setLocalDescription(await link.pc.createAnswer());
        await gathered(link.pc);
        const d = link.pc.localDescription;
        tr.send({ action: 'announce', info_hash: hash, peer_id: me, to_peer_id: m.peer_id, answer: { type: d.type, sdp: d.sdp }, offer_id: m.offer_id });
      } catch (e) { link.close(); }
      setTimeout(() => { if (!link.isOpen) link.close(); }, 30000);
    });
    trackers.forEach(announce);
    // Trackers forget quiet peers, so say "still here" regularly, and reconnect if a tracker dropped us.
    const keep = setInterval(async () => {
      for (const t of trackers) { if (!t.ws && !t.closed) await t.open(); announce(t); }
    }, 40000);
    return { code, close() { clearInterval(keep); trackers.forEach(t => t.close()); links.forEach(l => l.close()); } };
  }

  // Guest: connect to a room code. Resolves with an open link, or rejects with
  // 'bad-code', 'not-found', 'network' or 'failed'.
  async function join(rawCode) {
    const code = cleanCode(rawCode);
    if (!validCode(code)) throw new Error('bad-code');
    const hash = await roomHash(code), me = rand(20, ID_CHARS), offerId = rand(20, ID_CHARS);
    const link = new Link();
    link.attach(link.pc.createDataChannel('game', { ordered: true }));
    let trackers = [];
    return new Promise((resolve, reject) => {
      let done = false, answered = false;
      const finish = (err, val) => {
        if (done) return; done = true; clearTimeout(to);
        trackers.forEach(t => t.close()); // joined (or gave up): the trackers aren't needed any more
        if (err) { link.close(); reject(new Error(err)); } else resolve(val);
      };
      const to = setTimeout(() => finish(answered ? 'failed' : 'not-found'), 25000);
      link.on('open', () => finish(null, link));
      link.on('close', () => finish(answered ? 'failed' : 'not-found'));
      (async () => {
        try {
          trackers = await openTrackers(async m => {
            if (answered || m.info_hash !== hash || m.offer_id !== offerId || !okSdp(m.answer) || m.answer.type !== 'answer') return;
            answered = true;
            try { await link.pc.setRemoteDescription(m.answer); } catch (e) { finish('failed'); }
          });
          await link.pc.setLocalDescription(await link.pc.createOffer());
          await gathered(link.pc);
          const d = link.pc.localDescription;
          const offer = { action: 'announce', info_hash: hash, peer_id: me, numwant: 1, uploaded: 0, downloaded: 0, left: 1, event: 'started', offers: [{ offer: { type: d.type, sdp: d.sdp }, offer_id: offerId }] };
          trackers.forEach(t => t.send(offer));
          // ask again a bit later in case the host's browser was busy
          setTimeout(() => { if (!answered && !done) trackers.forEach(t => t.send(offer)); }, 8000);
        } catch (e) { finish(e.message === 'network' ? 'network' : 'failed'); }
      })();
    });
  }

  SB.net = { host, join, CODE_LEN, cleanCode, validCode, supported: () => typeof RTCPeerConnection === 'function' && typeof WebSocket === 'function' && !!(window.crypto && crypto.subtle) };
})();
