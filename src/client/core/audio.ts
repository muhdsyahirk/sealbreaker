// Music and sound effects, synthesized in the browser (no audio files). Original compositions.
// ============================================================
// Chiptune engine: synthesized music + sound effects
// All melodies are original compositions for Sealbreaker.
// ============================================================
interface Voice { f?: number; f2?: number; type?: OscillatorType; dur: number; vol?: number; a?: number; rel?: number; sus?: number; vib?: number; slide?: number; delay?: number; filter?: BiquadFilterType; q?: number }
interface Score { bpm: number; loop: boolean; lead: string; bass: string; arp: string; drum: string }
interface Track extends Score { L: string[]; B: string[]; A: string[]; D: string[]; len: number }
interface Playing { name: string; step: number; next: number; stepDur: number; tr: Track; timer: number }

export const audio = (() => {
  let ac: AudioContext | null = null, master: GainNode, musicBus: GainNode, sfxBus: GainNode, noiseBuf: AudioBuffer;
  const vol = { music: 0.45, sfx: 0.7 };
  let want: string | null = null;          // track requested
  let playing: Playing | null = null;       // {name, step, next, timer}
  const NOTE: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const freq = (n: string) => { const m = /^([A-G][b#]?)(\d)$/.exec(n); if (!m) return 0; const midi = NOTE[m[1]!]! + (+m[2] + 1) * 12; return 440 * Math.pow(2, (midi - 69) / 12); };

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return false;
    try { ac = new AC(); } catch (e) { return false; }
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = vol.music; musicBus.connect(comp);
    sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function unlock() {
    if (!init() || !ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    if (want && (!playing || playing.name !== want)) startTrack(want);
  }

  // ---------- voices ----------
  function tone(o: Voice, dest: AudioNode = sfxBus, t0?: number) {
    if (!ac) return;
    const t = (t0 != null ? t0 : ac.currentTime) + (o.delay || 0);
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f!, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.slide || o.dur));
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = o.vib; l.connect(lg); lg.connect(osc.frequency); l.start(t + 0.08); l.stop(t + o.dur + 0.1); }
    const v = o.vol == null ? 0.2 : o.vol, a = o.a || 0.005, rel = o.rel || 0.04;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    if (o.sus != null) g.gain.setValueAtTime(v * o.sus, t + a + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur + rel);
    osc.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + o.dur + rel + 0.02);
  }
  function noise(o: Voice, dest: AudioNode = sfxBus, t0?: number) {
    if (!ac) return;
    const t = (t0 != null ? t0 : ac.currentTime) + (o.delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f || 2000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t + o.dur);
    const g = ac.createGain(), v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.5); src.stop(t + o.dur + 0.05);
  }

  // ---------- tracks (8th-note grid; '-' holds, '.' rests) ----------
  const SCORES: Record<string, Score> = {
    title: { bpm: 92, loop: true,
      lead: 'D5 - - - A4 - C5 D5 | Eb5 - D5 C5 A4 - - - | G4 - A4 C5 D5 - C5 A4 | G4 - - - - - . . | D5 - - - A4 - C5 D5 | Eb5 - G5 - A5 - G5 Eb5 | D5 - C5 A4 G4 - A4 C5 | D5 - - - - - . .',
      bass: 'D2 . D3 . D2 . D3 . | Eb2 . Eb3 . Eb2 . Eb3 . | G2 . G3 . G2 . G3 . | D2 . D3 . A2 . A3 . | D2 . D3 . D2 . D3 . | Eb2 . Eb3 . Eb2 . Eb3 . | C2 . C3 . C2 . C3 . | D2 . D3 . D2 . D2 .',
      arp: 'D4 A4 D5 A4 D4 A4 D5 A4 | Eb4 G4 Eb5 G4 Eb4 G4 Eb5 G4 | G4 D5 G5 D5 G4 D5 G5 D5 | D4 A4 D5 A4 A3 E4 A4 E4 | D4 A4 D5 A4 D4 A4 D5 A4 | Eb4 G4 Eb5 G4 Eb4 G4 Eb5 G4 | C4 G4 C5 G4 C4 G4 C5 G4 | D4 A4 D5 A4 D4 A4 D5 A4',
      drum: 'k . . . s . . h | k . . . s . h h' },
    village: { bpm: 108, loop: true,
      lead: 'G4 A4 C5 - D5 - C5 A4 | G4 - E4 - D4 - - - | E4 G4 A4 - C5 - D5 E5 | D5 - - C5 A4 - - - | G4 A4 C5 - D5 - E5 G5 | E5 - D5 - C5 - A4 C5 | D5 - C5 A4 G4 - E4 G4 | G4 - - - - - . .',
      bass: 'G2 . D3 . G2 . D3 . | C3 . G3 . C3 . G2 . | A2 . E3 . A2 . E3 . | D3 . A3 . D3 . A2 . | G2 . D3 . G2 . D3 . | C3 . G3 . C3 . G2 . | D3 . A3 . D3 . A2 . | G2 . D3 . G2 . . .',
      arp: '. B4 . D5 . B4 . D5 | . C5 . E5 . C5 . E5 | . C5 . E5 . C5 . E5 | . A4 . D5 . A4 . F#5 | . B4 . D5 . B4 . D5 | . C5 . E5 . C5 . E5 | . A4 . D5 . A4 . F#5 | . B4 . D5 . B4 . .',
      drum: 'k . h . s . h . | k . h k s . h h' },
    battle: { bpm: 150, loop: true,
      lead: 'D5 - D5 Eb5 D5 C5 A4 - | G4 - A4 - C5 - A4 - | D5 - D5 Eb5 G5 - Eb5 D5 | C5 - A4 - D5 - - - | A5 - G5 - Eb5 - D5 - | C5 - D5 - Eb5 - G5 - | A5 - G5 Eb5 D5 - C5 A4 | D5 - - - D4 - D4 -',
      bass: 'D2 D3 D2 D3 D2 D3 D2 D3 | G2 G3 G2 G3 G2 G3 G2 G3 | D2 D3 D2 D3 D2 D3 D2 D3 | A2 A3 A2 A3 A2 A3 A2 A3 | Eb2 Eb3 Eb2 Eb3 Eb2 Eb3 Eb2 Eb3 | C2 C3 C2 C3 C2 C3 C2 C3 | G2 G3 G2 G3 A2 A3 A2 A3 | D2 D3 D2 D3 D2 D3 D2 D3',
      arp: 'A4 D5 A4 D5 A4 D5 A4 D5 | G4 D5 G4 D5 G4 D5 G4 D5 | A4 D5 A4 D5 A4 D5 A4 D5 | A4 C#5 A4 E5 A4 C#5 A4 E5 | G4 Eb5 G4 Eb5 G4 Eb5 G4 Eb5 | G4 C5 G4 C5 G4 C5 G4 C5 | G4 D5 G4 D5 A4 C#5 A4 E5 | A4 D5 A4 D5 A4 D5 A4 D5',
      drum: 'k h s h k k s h | k h s h k h s s' },
    boss: { bpm: 162, loop: true,
      lead: 'D4 - Eb4 - D4 - A4 - | G4 - Eb4 - D4 - - - | D5 - Eb5 - D5 - A5 - | G5 - Eb5 - D5 - C5 - | Eb5 - - D5 C5 - A4 - | C5 - - A4 G4 - Eb4 - | D4 - A4 - D5 - Eb5 - | D5 - - - - - D5 Eb5',
      bass: 'D2 D2 D2 D3 D2 D2 Eb2 D2 | D2 D2 D2 D3 D2 D2 C2 D2 | D2 D2 D2 D3 D2 D2 Eb2 D2 | D2 D2 D2 D3 D2 D2 C2 D2 | Eb2 Eb2 Eb2 Eb3 Eb2 Eb2 D2 Eb2 | C2 C2 C2 C3 C2 C2 D2 C2 | D2 D2 D2 D3 D2 D2 Eb2 D2 | D2 D2 A1 A1 D2 D2 A1 A1',
      arp: 'D4 F4 A4 D5 A4 F4 D4 F4 | D4 G4 Bb4 D5 Bb4 G4 D4 G4 | D4 F4 A4 D5 A4 F4 D4 F4 | D4 G4 Bb4 D5 Bb4 G4 D4 G4 | Eb4 G4 Bb4 Eb5 Bb4 G4 Eb4 G4 | C4 Eb4 G4 C5 G4 Eb4 C4 Eb4 | D4 F4 A4 D5 A4 F4 D4 F4 | A3 C#4 E4 A4 E4 C#4 A3 C#4',
      drum: 'k k s . k k s h | k k s k k s s s' },
    mystery: { bpm: 72, loop: true,
      lead: 'A4 - - - Eb5 - D5 - | C5 - - - A4 - - - | G4 - - - A4 - C5 - | D5 - - - - - . . | A4 - - - Eb5 - G5 - | A5 - - - G5 - Eb5 - | D5 - - - C5 - A4 - | D5 - - - - - . .',
      bass: 'D2 - - - - - - - | C2 - - - - - - - | G1 - - - - - - - | D2 - - - - - - - | D2 - - - - - - - | Eb2 - - - - - - - | C2 - - - - - - - | D2 - - - - - - -',
      arp: '. D4 . A4 . D5 . A4 | . C4 . G4 . C5 . G4 | . G3 . D4 . G4 . D4 | . D4 . A4 . D5 . A4 | . D4 . A4 . D5 . A4 | . Eb4 . G4 . Eb5 . G4 | . C4 . G4 . C5 . G4 | . D4 . A4 . D5 . .',
      drum: '' },
    sad: { bpm: 66, loop: true,
      lead: 'E5 - D5 - C5 - - - | B4 - - - G4 - - - | A4 - B4 - C5 - E5 - | D5 - - - - - . . | E5 - D5 - C5 - - - | B4 - - - G4 - A4 - | B4 - - - E4 - - - | A4 - - - - - . .',
      bass: 'A2 - - - - - - - | E2 - - - - - - - | F2 - - - - - - - | G2 - - - - - - - | A2 - - - - - - - | E2 - - - - - - - | F2 - - - E2 - - - | A2 - - - - - - -',
      arp: '. A3 . C4 . E4 . C4 | . E3 . G#3 . B3 . G#3 | . F3 . A3 . C4 . A3 | . G3 . B3 . D4 . B3 | . A3 . C4 . E4 . C4 | . E3 . G#3 . B3 . G#3 | . F3 . A3 . E3 . G#3 | . A3 . C4 . E4 . .',
      drum: '' },
    victory: { bpm: 140, loop: false,
      lead: 'G4 B4 D5 G5 - - D5 - | E5 - F#5 - G5 - - - . .',
      bass: 'G2 . G2 . G2 - - - | C3 - D3 - G2 - - - . .',
      arp: '', drum: 'k . k . s . . . | k . k . s . . . . .' },
    defeat: { bpm: 80, loop: false,
      lead: 'D5 - C5 - A4 - G4 - | Eb4 - - - D4 - - - . .', bass: 'D2 - - - C2 - - - | Bb1 - - - D2 - - - . .', arp: '', drum: '' },
  };
  const parse = (s: string) => s ? s.replace(/\|/g, ' ').trim().split(/\s+/) : [];
  const T: Record<string, Track> = {};
  for (const k in SCORES) { const t = SCORES[k]!, L = parse(t.lead), B = parse(t.bass), A = parse(t.arp), D = parse(t.drum); T[k] = { ...t, L, B, A, D, len: Math.max(L.length, B.length, A.length, 1) }; }

  function holdLen(arr: string[], i: number) { let n = 1; while (arr[(i + n) % arr.length] === '-' && n < arr.length) n++; return n; }

  function scheduleStep(tr: Track, i: number, t: number, stepDur: number) {
    const L = tr.L, B = tr.B, A = tr.A, D = tr.D;
    if (L.length) { const n = L[i % L.length]!; if (n !== '-' && n !== '.') { const h = holdLen(L, i % L.length); tone({ f: freq(n), type: 'square', dur: stepDur * h * 0.92, vol: 0.085, a: 0.01, sus: 0.7, vib: h > 2 ? 4 : 0 }, musicBus, t); tone({ f: freq(n) * 1.003, type: 'square', dur: stepDur * h * 0.9, vol: 0.025, delay: stepDur * 0.75 }, musicBus, t); } }
    if (B.length) { const n = B[i % B.length]!; if (n !== '-' && n !== '.') { const h = holdLen(B, i % B.length); tone({ f: freq(n), type: 'triangle', dur: stepDur * h * 0.95, vol: 0.22, a: 0.005, sus: 0.85 }, musicBus, t); } }
    if (A.length) { const n = A[i % A.length]!; if (n !== '-' && n !== '.') { tone({ f: freq(n), type: 'square', dur: stepDur * 0.45, vol: 0.028, a: 0.003 }, musicBus, t); } }
    if (D.length) {
      const d = D[i % D.length];
      if (d === 'k') { tone({ f: 150, f2: 40, type: 'sine', dur: 0.14, vol: 0.5, slide: 0.12 }, musicBus, t); }
      else if (d === 's') { noise({ f: 1800, filter: 'bandpass', q: 0.7, dur: 0.12, vol: 0.18 }, musicBus, t); tone({ f: 220, f2: 120, type: 'triangle', dur: 0.06, vol: 0.12 }, musicBus, t); }
      else if (d === 'h') { noise({ f: 8000, filter: 'highpass', dur: 0.04, vol: 0.06 }, musicBus, t); }
    }
  }

  function startTrack(name: string) {
    stopTrack();
    const tr = T[name]; if (!tr || !ac) return;
    const stepDur = 60 / tr.bpm / 2;
    const st: Playing = { name, step: 0, next: ac.currentTime + 0.08, stepDur, tr, timer: 0 };
    st.timer = window.setInterval(() => {
      if (!ac) return;
      while (st.next < ac.currentTime + 0.15) {
        if (!tr.loop && st.step >= tr.len) { clearInterval(st.timer); if (playing === st) playing = null; return; }
        scheduleStep(tr, st.step, st.next, stepDur);
        st.step++; if (tr.loop && st.step >= tr.len) st.step = 0;
        st.next += stepDur;
      }
    }, 30);
    playing = st;
  }
  function stopTrack() { if (playing) { clearInterval(playing.timer); playing = null; } }

  function play(name: string, force?: boolean) {
    if (!force && want === name && playing && playing.name === name) return;
    want = T[name] && T[name]!.loop ? name : want;
    if (!ac || ac.state !== 'running') { if (T[name] && T[name]!.loop) want = name; return; }
    if (musicBus) { musicBus.gain.cancelScheduledValues(ac.currentTime); musicBus.gain.setValueAtTime(vol.music, ac.currentTime); }
    startTrack(name);
  }
  function jingle(name: string, then?: string) { // one-shot then resume a looping track
    if (!ac || ac.state !== 'running') return;
    startTrack(name);
    const tr = T[name]; if (!tr) return; const ms = tr.len * (60 / tr.bpm / 2) * 1000 + 300;
    if (then) setTimeout(() => { if (!playing || playing.name === name) { want = then; startTrack(then); } }, ms);
  }
  function stop() { want = null; stopTrack(); }

  // ---------- sfx ----------
  const S: Record<string, () => void> = {
    click: () => tone({ f: 900, f2: 1300, dur: 0.03, vol: 0.06 }),
    open: () => { tone({ f: 520, dur: 0.05, vol: 0.06 }); tone({ f: 780, dur: 0.06, vol: 0.06, delay: 0.05 }); },
    close: () => { tone({ f: 700, dur: 0.05, vol: 0.05 }); tone({ f: 460, dur: 0.06, vol: 0.05, delay: 0.05 }); },
    blip: () => tone({ f: 1200 + Math.random() * 200, dur: 0.015, vol: 0.025 }),
    select: () => tone({ f: 660, f2: 990, dur: 0.07, vol: 0.08 }),
    error: () => { tone({ f: 200, dur: 0.08, vol: 0.12, type: 'sawtooth' }); tone({ f: 150, dur: 0.12, vol: 0.12, type: 'sawtooth', delay: 0.08 }); },
    hit: () => { noise({ f: 3000, f2: 300, dur: 0.12, vol: 0.32 }); tone({ f: 180, f2: 60, type: 'square', dur: 0.1, vol: 0.12 }); },
    crit: () => { noise({ f: 5000, f2: 400, dur: 0.18, vol: 0.4 }); tone({ f: 1400, f2: 2200, dur: 0.12, vol: 0.1 }); tone({ f: 120, f2: 40, type: 'square', dur: 0.15, vol: 0.18 }); },
    miss: () => noise({ f: 600, f2: 3000, filter: 'bandpass', q: 2, dur: 0.18, vol: 0.12 }),
    swing: () => noise({ f: 1200, f2: 4000, filter: 'bandpass', q: 1.5, dur: 0.1, vol: 0.12 }),
    fire: () => { noise({ f: 400, f2: 3000, dur: 0.35, vol: 0.3, filter: 'lowpass' }); tone({ f: 90, f2: 50, type: 'sawtooth', dur: 0.3, vol: 0.12 }); },
    boom: () => { noise({ f: 1500, f2: 80, dur: 0.5, vol: 0.45 }); tone({ f: 80, f2: 30, type: 'sine', dur: 0.4, vol: 0.4 }); },
    water: () => { for (let i = 0; i < 4; i++) tone({ f: 300 + i * 120, f2: 800 + i * 200, type: 'sine', dur: 0.08, vol: 0.12, delay: i * 0.05 }); noise({ f: 1200, f2: 400, dur: 0.25, vol: 0.12 }); },
    wind: () => noise({ f: 400, f2: 4000, filter: 'bandpass', q: 3, dur: 0.35, vol: 0.25 }),
    earth: () => { noise({ f: 300, f2: 60, dur: 0.45, vol: 0.45 }); tone({ f: 70, f2: 35, type: 'triangle', dur: 0.4, vol: 0.35 }); },
    lightning: () => { noise({ f: 9000, f2: 1500, filter: 'highpass', dur: 0.25, vol: 0.35 }); tone({ f: 1800, f2: 200, type: 'sawtooth', dur: 0.18, vol: 0.1 }); tone({ f: 60, type: 'square', dur: 0.2, vol: 0.12, delay: 0.05 }); },
    shadow: () => { tone({ f: 300, f2: 90, type: 'sawtooth', dur: 0.35, vol: 0.1 }); noise({ f: 800, f2: 200, filter: 'bandpass', dur: 0.35, vol: 0.15 }); },
    iron: () => { tone({ f: 1600, type: 'square', dur: 0.05, vol: 0.12 }); tone({ f: 2400, type: 'triangle', dur: 0.3, vol: 0.12, delay: 0.02 }); noise({ f: 6000, filter: 'highpass', dur: 0.1, vol: 0.15 }); },
    heal: () => { [660, 880, 1100, 1320].forEach((f, i) => tone({ f, type: 'sine', dur: 0.12, vol: 0.1, delay: i * 0.06 })); },
    buff: () => { tone({ f: 400, f2: 1200, dur: 0.25, vol: 0.08 }); tone({ f: 600, f2: 1800, dur: 0.25, vol: 0.05, delay: 0.05, type: 'triangle' }); },
    debuff: () => tone({ f: 900, f2: 200, dur: 0.3, vol: 0.08, type: 'sawtooth' }),
    shield: () => { tone({ f: 500, type: 'triangle', dur: 0.3, vol: 0.12 }); tone({ f: 750, type: 'triangle', dur: 0.3, vol: 0.08, delay: 0.04 }); },
    charge: () => tone({ f: 200, f2: 900, dur: 0.4, vol: 0.08, type: 'sawtooth' }),
    coin: () => { tone({ f: 988, dur: 0.06, vol: 0.08 }); tone({ f: 1319, dur: 0.18, vol: 0.08, delay: 0.06 }); },
    levelup: () => { ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'].forEach((n, i) => tone({ f: freq(n), dur: i === 5 ? 0.4 : 0.09, vol: 0.12, delay: i * 0.09, vib: i === 5 ? 6 : 0 })); },
    learn: () => { ['G5', 'B5', 'D6', 'G6'].forEach((n, i) => tone({ f: freq(n), dur: 0.1, vol: 0.1, delay: i * 0.07, type: 'triangle' })); },
    tame: () => { ['E5', 'G5', 'B5', 'E6', 'B5', 'E6'].forEach((n, i) => tone({ f: freq(n), dur: 0.1, vol: 0.1, delay: i * 0.08 })); },
    tamefail: () => { tone({ f: 330, f2: 160, dur: 0.3, vol: 0.12, type: 'sawtooth' }); },
    ko: () => tone({ f: 500, f2: 60, dur: 0.5, vol: 0.12, type: 'square' }),
    summon: () => { noise({ f: 200, f2: 2000, dur: 0.6, vol: 0.2 }); tone({ f: 100, f2: 400, type: 'sawtooth', dur: 0.6, vol: 0.1 }); },
    alarm: () => { [0, 0.18, 0.36].forEach(d => tone({ f: 880, dur: 0.1, vol: 0.1, delay: d, type: 'sawtooth' })); },
    turn: () => tone({ f: 1046, dur: 0.05, vol: 0.05, type: 'triangle' }),
    gong: () => { tone({ f: 110, type: 'sine', dur: 1.8, vol: 0.4, vib: 2 }); tone({ f: 220.5, type: 'sine', dur: 1.4, vol: 0.18 }); tone({ f: 331, type: 'triangle', dur: 1, vol: 0.08 }); },
    heart: () => { tone({ f: 60, type: 'sine', dur: 0.12, vol: 0.5 }); tone({ f: 55, type: 'sine', dur: 0.14, vol: 0.4, delay: 0.2 }); },
  };
  function sfx(name: string) { if (!ac || ac.state !== 'running') return; const f = S[name]; if (f) try { f(); } catch (e) { /* ignore */ } }
  function setVolume(kind: 'music' | 'sfx', v: number) { vol[kind] = v; if (!ac) return; if (kind === 'music') musicBus.gain.setValueAtTime(v, ac.currentTime); else sfxBus.gain.setValueAtTime(v, ac.currentTime); }
  return { unlock, play, stop, jingle, sfx, setVolume, vol, get current() { return want; } };
})();
export type Audio = typeof audio;
