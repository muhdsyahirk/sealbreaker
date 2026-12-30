'use strict';
// ============================================================
// Boot
// ============================================================
(() => {
  const S = SB.screens;
  const hot = window.claude && window.claude.hot;

  // A save from the player's account that is newer than what this browser has.
  function newerCloud(cloud) {
    if (!cloud || !cloud.json) return null;
    try {
      const c = JSON.parse(cloud.json);
      const base = SB.state || SB.loadLocal();
      if (c && c.name && (!base || (c.savedAt || 0) > (base.savedAt || 0) + 1000)) return c;
    } catch (e) { /* ignore */ }
    return null;
  }
  // The cloud answered after the game had already started.
  async function lateCloud(cloud) {
    const c = newerCloud(cloud);
    if (!c) { SB.cloud.release(); return; }
    SB.cloudNewer = c;
    if (SB.scene === S.Title) { SB.ui.innerHTML = ''; S.Title.enter(); return; }
    if (!SB.state) return;
    const yes = await SB.confirm(`Your account has a newer save: <b class="gold-t">${SB.esc(c.name)}</b>, Lv ${c.level | 0}. Load it?`, 'Load it', 'Keep this one');
    if (yes) { SB.state = SB.migrate(c); SB.cloudNewer = null; SB.cloud.release(); SB.go(S.Village); }
    else { SB.cloudNewer = null; SB.cloud.release(); SB.save(); }
  }

  async function boot(data) {
    const fontsReady = (document.fonts && document.fonts.ready) ? Promise.race([document.fonts.ready, SB.wait(2500)]) : Promise.resolve();
    const cloudP = SB.cloud.init().catch(() => null);
    await fontsReady;
    const LATE = {};
    const cloud = await Promise.race([cloudP, SB.wait(4000).then(() => LATE)]);
    if (cloud === LATE) cloudP.then(lateCloud);
    else { SB.cloudNewer = newerCloud(cloud); if (!SB.cloudNewer) SB.cloud.release(); }

    const b = document.getElementById('boot'); if (b) b.remove();
    // play time + autosave when the tab is hidden or closed
    setInterval(() => { if (SB.state && !document.hidden) SB.state.playTime += 1; }, 1000);
    document.addEventListener('visibilitychange', () => { if (document.hidden && SB.state) SB.save(); });
    window.addEventListener('pagehide', () => { if (SB.state) SB.save(); });

    // after a new version loads, put the player back in the village with their state
    if (data && data.save && data.save.name) { SB.state = SB.migrate(data.save); SB.go(S.Village, null, { noFade: true }); }
    else SB.go(S.Title, null, { noFade: true });
  }

  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});

  // console helpers for testing
  window.SBdebug = {
    level(n) { const st = SB.state; st.level = Math.min(SB.data.LEVEL_CAP, n); st.xp = 0; st.gold += 5000; SB.save(); if (SB.scene === S.Village) S.Village.render(); },
    story(id) { return SB.runStory(id).then(() => SB.go(S.Village)); },
  };
})();
