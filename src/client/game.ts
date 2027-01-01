// ============================================================
// The current player's save: kept in this browser, plus the claude.ai cloud save when the game
// runs as a claude.ai artifact. Same storage key as the original game, so nothing is lost.
// ============================================================
import { SAVE_KEY, migrate, type SaveState } from '../shared/save';

export const game: { state: SaveState | null; cloudNewer: SaveState | null; /** dev test pages: never write the save */ readOnly: boolean } = { state: null, cloudNewer: null, readOnly: false };
/** The loaded save (only call once a game has started). */
export const S = () => game.state!;

const ls = (() => { try { const t = '__sb'; localStorage.setItem(t, '1'); localStorage.removeItem(t); return localStorage; } catch { return null; } })();

export function save() {
  const st = game.state; if (!st || game.readOnly) return;
  st.savedAt = Date.now();
  const json = JSON.stringify(st);
  if (ls) try { ls.setItem(SAVE_KEY, json); } catch { /* storage full or blocked */ }
  cloud.queue(json, st.savedAt);
}
export function loadLocal(): unknown {
  if (!ls) return null;
  try { const j = ls.getItem(SAVE_KEY); return j ? JSON.parse(j) : null; } catch { return null; }
}
export function wipeSave() {
  if (ls) try { ls.removeItem(SAVE_KEY); } catch { /* ignore */ }
  cloud.queue(null, Date.now()); game.state = null;
}
export const load = (raw: unknown) => { game.state = migrate(raw); return game.state; };

// ---------------------------------------------------------------- claude.ai cloud save
interface DocRef { get(): Promise<{ exists: boolean; data(): { json?: string; at?: number } }>; set(v: object): Promise<void> }
interface ClaudeHost { use(k: 'db' | 'user'): Promise<unknown> }
export const cloud = (() => {
  let doc: DocRef | null = null, ready = false, pending: { json: string | null; at: number } | null = null, writing = false, timer = 0;
  async function init(): Promise<{ json: string | null; at: number } | null> {
    try {
      const host = (window as unknown as { claude?: ClaudeHost }).claude;
      if (!host || !host.use) return null;
      const [db, user] = await Promise.all([host.use('db'), host.use('user')]) as [{ doc(p: string): DocRef } | null, { id(): Promise<string> } | null];
      if (!db || !user) return null;
      const id = await user.id(); if (!id) return null;
      doc = db.doc('data/users/' + id + '/save');
      const snap = await Promise.race([doc.get(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
      ready = true;
      if (pending) flush();
      if (snap && snap.exists) { const d = snap.data(); if (d && d.json) return { json: d.json, at: d.at || 0 }; }
      return { json: null, at: 0 };
    } catch { return null; }
  }
  async function flush() {
    if (!ready || !doc || writing || !pending || api.hold) return;
    writing = true; const p = pending; pending = null;
    try { await doc.set({ json: p.json, at: p.at }); } catch { /* ignore */ }
    writing = false; if (pending) setTimeout(flush, 1500);
  }
  function queue(json: string | null, at: number) { pending = { json, at }; if (ready) { clearTimeout(timer); timer = window.setTimeout(flush, 800); } }
  // hold: no cloud writes until we know whether the account already has a newer save
  const api = { init, queue, hold: true, release() { api.hold = false; if (pending) flush(); }, get on() { return ready; } };
  return api;
})();
