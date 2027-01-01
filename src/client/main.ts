// ============================================================
// Start-up: load the save (this browser, or the claude.ai account when played there), then the
// title screen. Autosaves when the tab is hidden or closed.
// ============================================================
import './style.css';
import { migrate, type SaveState } from '../shared/save';
import { go, scene, ui, confirm, esc } from './core/app';
import { game, cloud, loadLocal, save, load } from './game';
import { Title } from './screens/title';
import { Village } from './screens/village';
import './coop/battle'; // co-op fights start whenever the room's host picks one

/** A save from the player's account that is newer than what this browser has. */
function newerCloud(c: { json: string | null } | null): SaveState | null {
  if (!c || !c.json) return null;
  try {
    const raw = JSON.parse(c.json) as { name?: unknown; savedAt?: number } | null;
    const base = (game.state || loadLocal()) as { savedAt?: number } | null;
    if (raw && raw.name && (!base || (raw.savedAt || 0) > (base.savedAt || 0) + 1000)) return migrate(raw);
  } catch { /* not a usable save */ }
  return null;
}
/** The account answered after the game had already started. */
async function lateCloud(c: { json: string | null } | null) {
  const s = newerCloud(c);
  if (!s) { cloud.release(); return; }
  game.cloudNewer = s;
  if (scene === Title) { ui.innerHTML = ''; void Title.enter?.(); return; }
  if (!game.state) return;
  const yes = await confirm(`Your account has a newer save: <b class="gold-t">${esc(s.name)}</b>, Lv ${s.level | 0}. Load it?`, 'Load it', 'Keep this one');
  game.cloudNewer = null;
  if (yes) { game.state = s; cloud.release(); go(Village); } else { cloud.release(); save(); }
}

async function boot(data: { save?: unknown } = {}) {
  const cloudP = cloud.init().catch(() => null);
  const LATE = Symbol('late');
  const c = await Promise.race([cloudP, new Promise<typeof LATE>(r => setTimeout(() => r(LATE), 4000))]);
  if (c === LATE) void cloudP.then(lateCloud);
  else { game.cloudNewer = newerCloud(c); if (!game.cloudNewer) cloud.release(); }

  document.getElementById('boot')?.remove();
  setInterval(() => { if (game.state && !document.hidden) game.state.playTime += 1; }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state) save(); });
  window.addEventListener('pagehide', () => { if (game.state) save(); });

  // after a new version loads on claude.ai, put the player back in the village
  const prev = data.save as { name?: unknown } | undefined;
  if (prev && prev.name) { load(prev); go(Village, null, { noFade: true }); }
  else go(Title, null, { noFade: true });
}

interface Hot { ready?: (cb: (d: { save?: unknown }) => void) => void; data?: { save?: unknown } }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
if (hot && hot.ready) hot.ready(boot); else void boot(hot?.data || {});

// console helpers while developing (not in the published game)
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).SBdebug = {
    state: () => game.state,
    level(n: number) { const st = game.state; if (!st) return; st.level = n; st.xp = 0; st.gold += 5000; save(); go(Village); },
  };
}
