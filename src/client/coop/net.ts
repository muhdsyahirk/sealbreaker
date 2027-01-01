// ============================================================
// The link to the co-op server: one WebSocket, a room, and the squad in it.
// Reconnects by itself after a drop (same secret token = same seat).
// ============================================================
import { COOP_VERSION, profileOf, type ClientMsg, type PlayerView, type ServerMsg } from '../../shared/coop';
import { S } from '../game';

/**
 * Where the co-op server lives. While testing on this computer it's the local Wrangler server.
 * After `npm run server:deploy`, put the address Wrangler prints here (wss:// instead of https://).
 */
export const COOP_SERVER: string = import.meta.env.DEV ? 'ws://127.0.0.1:8787' : (import.meta.env.VITE_COOP_SERVER || '');

type Handler = (m: ServerMsg) => void;

class Coop {
  ws: WebSocket | null = null;
  code = ''; you = ''; host = '';
  players: PlayerView[] = [];
  phase: 'lobby' | 'battle' = 'lobby';
  private handlers = new Set<Handler>();
  private token = '';
  private wantOpen = false;
  private retries = 0;
  private pinger = 0;
  private resumed = false;

  get inRoom() { return !!this.code && this.wantOpen; }
  get isHost() { return this.inRoom && this.you === this.host; }
  get online() { return this.ws?.readyState === WebSocket.OPEN; }
  me() { return this.players.find(p => p.pid === this.you); }
  on(fn: Handler) { this.handlers.add(fn); return () => this.handlers.delete(fn); }

  /** Make a room (`'new'`) or join one by code. Resolves with an error text, or null when you're in. */
  join(code: string): Promise<string | null> {
    if (!COOP_SERVER) return Promise.resolve('The co-op server is not set up yet.');
    this.leave(true);
    this.wantOpen = true; this.retries = 0;
    this.token = newToken();
    return this.open(code);
  }

  /** After a page refresh: go back into the room this tab was in (same secret token = same seat). */
  /** The room this browser tab was in before a page refresh, if any (the village rejoins it). */
  get savedRoom(): string | null {
    if (this.inRoom || !COOP_SERVER) return null;
    try { const s = JSON.parse(sessionStorage.getItem('sb.coop') || 'null'); return typeof s?.code === 'string' ? s.code : null; } catch { return null; }
  }
  async resume(): Promise<boolean> {
    if (this.resumed || this.inRoom || !COOP_SERVER) return false;
    this.resumed = true;
    let saved: { code?: string; token?: string } | null = null;
    try { saved = JSON.parse(sessionStorage.getItem('sb.coop') || 'null'); } catch { /* ignore */ }
    if (!saved?.code || !saved.token) return false;
    this.wantOpen = true; this.retries = 0; this.token = saved.token;
    const err = await this.open(saved.code);
    if (err) { sessionStorage.removeItem('sb.coop'); return false; }
    return true;
  }

  private open(code: string): Promise<string | null> {
    return new Promise(resolve => {
      let settled = false;
      const done = (err: string | null) => { if (!settled) { settled = true; resolve(err); } };
      let ws: WebSocket;
      try { ws = new WebSocket(`${COOP_SERVER}/ws?room=${encodeURIComponent(code)}`); } catch { done('Could not reach the co-op server.'); return; }
      this.ws = ws;
      const timer = setTimeout(() => { done('The co-op server did not answer. Check your internet and try again.'); ws.close(); }, 10_000);
      ws.onopen = () => this.send({ t: 'hello', v: COOP_VERSION, token: this.token, profile: profileOf(S()) });
      ws.onmessage = e => {
        let m: ServerMsg;
        try { m = JSON.parse(String(e.data)); } catch { return; }
        if (m.t === 'welcome') {
          clearTimeout(timer);
          this.code = m.code; this.you = m.you; this.host = m.host; this.retries = 0;
          sessionStorage.setItem('sb.coop', JSON.stringify({ code: m.code, token: this.token }));
          done(null);
        }
        if (m.t === 'room') { this.code = m.code; this.host = m.host; this.players = m.players; this.phase = m.phase; }
        if (m.t === 'error') {
          clearTimeout(timer); done(m.text);
          if (['version', 'full', 'missing', 'kicked', 'bad', 'busy'].includes(m.code)) this.wantOpen = false;
        }
        for (const h of [...this.handlers]) h(m);
      };
      ws.onclose = () => {
        clearTimeout(timer);
        if (this.ws !== ws) return;
        this.ws = null;
        clearInterval(this.pinger);
        if (!settled) { done('Could not join the room.'); this.wantOpen = false; }
        if (this.wantOpen && this.code && this.retries < 6) {
          // dropped: try again with the same seat
          const wait = 800 * 2 ** this.retries++;
          for (const h of [...this.handlers]) h({ t: 'notice', text: 'Connection lost. Reconnecting…' });
          setTimeout(() => { if (this.wantOpen) void this.open(this.code); }, wait);
        } else if (this.code) this.reset('left');
      };
      clearInterval(this.pinger);
      this.pinger = window.setInterval(() => this.send({ t: 'ping' }), 25_000);
    });
  }

  send(m: ClientMsg) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  /** Tell the room about your ninja again (after a fight, or a change of gear). */
  sendProfile() { this.send({ t: 'profile', profile: profileOf(S()) }); }

  leave(quiet = false) {
    if (!this.ws && !this.code) return;
    this.wantOpen = false;
    this.send({ t: 'leave' });
    const ws = this.ws; this.ws = null; ws?.close();
    this.reset(quiet ? 'quiet' : 'left');
  }
  private reset(why: string) {
    clearInterval(this.pinger);
    const had = !!this.code;
    this.code = ''; this.you = ''; this.host = ''; this.players = []; this.phase = 'lobby'; this.wantOpen = false;
    sessionStorage.removeItem('sb.coop');
    if (had && why !== 'quiet') for (const h of [...this.handlers]) h({ t: 'room', code: '', host: '', players: [], phase: 'lobby' });
  }
}

function newToken() {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(b, x => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[x & 63]).join('');
}

export const coop = new Coop();
