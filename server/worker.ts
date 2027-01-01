// ============================================================
// The co-op server on Cloudflare.
//  - The Worker (the default export) answers every request. It only accepts WebSocket connections
//    from the game's own web pages, and sends each one to its room.
//  - Each room is a Durable Object: a tiny always-consistent "mini server" that Cloudflare starts on
//    demand, one per room code, and throws away when the room is empty. Nothing is stored on disk.
// ============================================================
import { DurableObject } from 'cloudflare:workers';
import { RoomCore, type Conn } from './room';
import { CODE_CHARS, isRoomCode } from '../src/shared/coop';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  /** Pages allowed to connect, comma-separated (set in wrangler.jsonc). */
  ALLOWED_ORIGINS: string;
}

const text = (body: string, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/') return text('Sealbreaker co-op server. Nothing to see here: open the game instead.');
    if (url.pathname !== '/ws') return text('Not found', 404);
    // Only the game's own pages may connect. (Browsers always send Origin; other websites can't fake it.)
    const origin = req.headers.get('origin') || '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return text('Forbidden', 403);
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return text('Expected a WebSocket', 426);
    const want = url.searchParams.get('room') || '';
    if (want === 'new') {
      // pick a fresh code; the room refuses if it's already in use, so try a few
      for (let i = 0; i < 4; i++) {
        const code = newCode();
        const res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(roomUrl(code, true), req);
        if (res.status !== 409) return res;
      }
      return text('Busy, try again', 503);
    }
    if (!isRoomCode(want)) return text('Bad room code', 400);
    return env.ROOMS.get(env.ROOMS.idFromName(want)).fetch(roomUrl(want, false), req);
  },
} satisfies ExportedHandler<Env>;

const roomUrl = (code: string, create: boolean) => `https://room/${code}?create=${create ? 1 : 0}`;
function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(5));
  return Array.from(b, x => CODE_CHARS[x % CODE_CHARS.length]).join('');
}

export class Room extends DurableObject<Env> {
  private core: RoomCore | null = null;

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const code = url.pathname.slice(1), create = url.searchParams.get('create') === '1';
    if (!isRoomCode(code)) return text('Bad room code', 400);
    if (create && this.core && !this.core.closed && this.core.players.length) return text('Taken', 409);
    if (!this.core || this.core.closed) {
      if (!create) {
        // no such room: still answer over a WebSocket so the game can show a clear message
        return this.refuse('{"t":"error","code":"missing","text":"Room not found. Check the code."}', 4004);
      }
      this.core = new RoomCore(code, {
        now: () => Date.now(),
        set: (fn, ms) => setTimeout(fn, ms),
        clear: id => clearTimeout(id as number),
      }, crypto.getRandomValues(new Uint32Array(1))[0]!, () => { this.core = null; });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();
    const conn: Conn = {
      send: t => { try { server.send(t); } catch { /* socket already gone */ } },
      close: (c, r) => { try { server.close(c, r); } catch { /* already closed */ } },
    };
    const s = this.core.open(conn, create);
    if (s) {
      const core = this.core;
      server.addEventListener('message', ev => core.message(s, typeof ev.data === 'string' ? ev.data : null));
      server.addEventListener('close', () => core.closeConn(s));
      server.addEventListener('error', () => core.closeConn(s));
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  private refuse(msg: string, closeCode: number) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept(); server.send(msg); server.close(closeCode, 'refused');
    return new Response(null, { status: 101, webSocket: client });
  }
}
