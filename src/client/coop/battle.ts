// ============================================================
// A co-op fight on this screen. The server runs the battle; this plays its events in order,
// asks you for a move when it's your turn (30 seconds), and saves your rewards at the end.
// ============================================================
import { EMOTES, TURN_SECONDS, type MyResults, type ServerMsg } from '../../shared/coop';
import type { Action } from '../../shared/battle/engine';
import { applyRewards } from '../../shared/battle/rewards';
import { addPet, setFlag } from '../../shared/progress';
import { audio } from '../core/audio';
import { go, ui, wait, h, $, $$, esc, toast, info, closeAllModals, type Scene } from '../core/app';
import { S, save } from '../game';
import { BattleView } from '../battle/view';
import { showResults, type BattleResult } from '../battle/run';
import { coop } from './net';
import { WorldMap } from '../screens/map';

type Msg = ServerMsg;
const AUTO = { type: 'auto' } as unknown as Action;
const ABORT = Symbol('abort');

class CoopFight {
  view: BattleView;
  private queue: Msg[] = [];
  private wake: (() => void) | null = null;
  private abortInput: (() => void) | null = null;
  private timerEl: HTMLElement | null = null;
  private tick = 0;
  bag: Record<string, number>;
  stopped = false;
  myUid: string | null;

  constructor(readonly m: Extract<Msg, { t: 'battle' }>) {
    const st = S();
    this.bag = { ...(m.bags[coop.you] || {}) };
    this.myUid = m.party.find(u => u.kind === 'player' && u.owner === coop.you)?.uid || null;
    this.view = new BattleView({ bg: m.bg, title: m.title, waves: m.waves, looks: m.looks, me: coop.you, settings: st.settings, coop: true });
    this.view.onAuto = on => coop.send({ t: 'auto', on });
  }

  push(msg: Msg) {
    if (msg.t === 'emote') { this.emote(msg.pid, msg.id); return; }
    if (msg.t === 'timer') return; // the countdown already runs from when your screen caught up
    if ((msg.t === 'events' || msg.t === 'prompt' || msg.t === 'results') && this.abortInput) this.abortInput(); // the server moved on (time ran out)
    this.queue.push(msg);
    this.wake?.();
  }
  private next(): Promise<Msg> {
    if (this.queue.length) return Promise.resolve(this.queue.shift()!);
    return new Promise(r => { this.wake = () => { this.wake = null; r(this.queue.shift()!); }; });
  }

  async run() {
    const v = this.view, m = this.m;
    const scene: Scene = { enter: () => { v.mount(ui); audio.play(m.music); this.addChrome(); }, update: dt => v.update(dt), draw: c => v.draw(c), exit: () => { v.destroy(); this.stopTimer(); } };
    closeAllModals();
    await go(scene);
    v.intro = m.intro;
    await v.enter(m.party);
    this.updateTame();
    await v.play(m.events.filter(e => e.t === 'spawn'));
    await v.play(m.events.filter(e => e.t !== 'spawn'));
    while (!this.stopped) {
      const msg = await this.next();
      if (this.stopped) return;
      if (msg.t === 'events') { this.countBag(msg.events); await v.play(msg.events); this.updateTame(); }
      else if (msg.t === 'prompt') await this.turn(msg);
      else if (msg.t === 'results') { await this.finish(msg.me); return; }
    }
  }

  private async turn(p: Extract<Msg, { t: 'prompt' }>) {
    const v = this.view;
    if (p.pid !== coop.you) {
      const name = coop.players.find(x => x.pid === p.pid)?.name || 'A friend';
      this.startTimer(`${esc(name)} is choosing…`, TURN_SECONDS);
      return;
    }
    coop.send({ t: 'caught', turn: p.turn });
    const me = v.actor(p.uid);
    if (!me) return;
    audio.sfx('buff');
    this.startTimer('<b class="gold-t">Your turn!</b>', TURN_SECONDS);
    for (;;) {
      const a = await Promise.race([
        v.input({ unit: me.u, bag: this.bag, canTame: this.canTame(), canFlee: false, ai: () => AUTO }),
        new Promise<typeof ABORT>(r => { this.abortInput = () => r(ABORT); }),
      ]);
      this.abortInput = null;
      if (a === ABORT) { v.cancelInput(); this.stopTimer(); return; }
      coop.send({ t: 'act', turn: p.turn, action: a });
      const nx = await this.next();
      if (nx.t === 'reject') { toast("You can't do that right now."); continue; }
      this.queue.unshift(nx);
      this.stopTimer();
      return;
    }
  }

  private canTame() { return this.m.canTame && ((this.bag.charm || 0) + (this.bag.mooncharm || 0)) > 0; }
  private updateTame() { this.view.canTameNow = this.canTame(); }
  /** Keep your own bag count right as you use items and charms. */
  private countBag(events: import('../../shared/battle/engine').BEvent[]) {
    for (const e of events) {
      if (e.t === 'item' && e.u === this.myUid) this.bag[e.id] = Math.max(0, (this.bag[e.id] || 0) - 1);
      if (e.t === 'tame' && e.u === this.myUid) this.bag[e.charm] = Math.max(0, (this.bag[e.charm] || 0) - 1);
    }
  }

  // ---------------------------------------------------------------- extras on the battle screen
  private addChrome() {
    const bar = h(`<div class="coop-bar"><span class="coop-code">${esc(coop.code)}</span>${EMOTES.map((e, i) => `<button class="btn tiny" data-emote="${i}">${esc(e)}</button>`).join('')}</div>`);
    $$('[data-emote]', bar).forEach(b => b.onclick = () => coop.send({ t: 'emote', id: +b.dataset.emote! }));
    ($('.b-left', this.view.ui) || this.view.ui).appendChild(bar); // under the squad list, top left
    this.timerEl = h('<div class="coop-timer" aria-live="polite"></div>');
    this.view.ui.appendChild(this.timerEl);
  }
  private startTimer(label: string, secs: number) {
    this.stopTimer();
    const el = this.timerEl; if (!el) return;
    const end = performance.now() + secs * 1000;
    const draw = () => {
      const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      el.innerHTML = `${label} <span class="ct ${left <= 5 ? 'low' : ''}">${left}</span><i style="width:${left / secs * 100}%"></i>`;
      el.classList.add('on');
    };
    draw(); this.tick = window.setInterval(draw, 250);
  }
  private stopTimer() { clearInterval(this.tick); this.timerEl?.classList.remove('on'); }
  private emote(pid: string, id: number) {
    const a = this.view.list('P').find(x => x.u.kind === 'player' && x.u.owner === pid);
    if (!a) return;
    const sp = this.view.speech(a, EMOTES[id] || '');
    setTimeout(() => sp.remove(), 1800);
  }

  // ---------------------------------------------------------------- the end
  private async finish(me: MyResults) {
    const v = this.view; v.cancelInput(); this.stopTimer();
    if (me.result === 'win') { audio.jingle('victory'); await v.victory(); await wait(700); }
    else { audio.jingle('defeat'); await wait(500); }
    await applyCoopResults(me);
    current = null;
    await go(WorldMap);
  }
}

/** Put a co-op fight's results into your save (items used, XP, gold, loot, tamed pets, story flags) and show them. */
async function applyCoopResults(me: MyResults) {
  const st = S();
  for (const [id, n] of Object.entries(me.used)) st.items[id] = Math.max(0, (st.items[id] || 0) - n);
  st.stats.jutsu += me.jutsu; st.stats.battles++;
  const res: BattleResult = { result: me.result, tamed: me.tamed, xp: 0, gold: 0, drops: [], levels: [], jutsu: [], carry: {} };
  if (me.result === 'win') {
    st.stats.wins++;
    if (me.rewards) { const g = applyRewards(st, me.rewards); Object.assign(res, me.rewards, { levels: g.levels, jutsu: g.jutsu, petUp: g.petUp }); }
    for (const t of me.tamed) (res.newPets ||= []).push(addPet(st, t.id, t.level));
    for (const f of me.flags) setFlag(st, f, true);
    save();
    await showResults(res, '<div class="small-t gold-t">Co-op bonus: +10% XP and gold</div>');
  } else {
    save();
    await info('Defeated…', '<div style="font-size:17px">Your squad has fallen. Regroup and try again!</div>');
  }
  coop.sendProfile();
}

let current: CoopFight | null = null;

coop.on(m => {
  if (m.t === 'battle') {
    if (current) { current.stopped = true; }
    current = new CoopFight(m);
    void current.run();
    return;
  }
  // a fight that ended while you were away (page refresh): your rewards still count
  if (m.t === 'results' && !current) { void applyCoopResults(m.me); return; }
  if (current && (m.t === 'events' || m.t === 'prompt' || m.t === 'results' || m.t === 'reject' || m.t === 'emote' || m.t === 'timer')) current.push(m);
  // if you leave the room in the middle of a fight, go back to the map
  if (m.t === 'room' && !coop.inRoom && current) { current.stopped = true; current = null; void go(WorldMap); }
});

/** True while a co-op fight is on this screen. */
export const inCoopFight = () => !!current;
