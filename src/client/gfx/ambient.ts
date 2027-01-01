// ============================================================
// Drifting scene life: sakura petals, leaves, fireflies, embers, crystal motes and marsh fog.
// Same scenes and colours as the original game. Drawn in 960 x 540 units.
// ============================================================
import { W, H } from './backgrounds';

type Kind = 'petal' | 'leaf' | 'firefly' | 'mote' | 'ember' | 'fog';
const AMB: Record<string, { kind: Kind; rate: number; cols: string[] } | null> = {
  title: { kind: 'petal', rate: 0.05, cols: ['#f6a8c8', '#ffd0e4'] },
  village_day: { kind: 'petal', rate: 0.03, cols: ['#f6a8c8', '#ffd0e4'] },
  village_dusk: { kind: 'petal', rate: 0.03, cols: ['#f6a8c8', '#ffc0a0'] },
  village_night: { kind: 'firefly', rate: 0.03, cols: ['#e8ff8a', '#ffe08a'] },
  bamboo: { kind: 'leaf', rate: 0.05, cols: ['#7ab850', '#a8d878', '#5a9a3a'] },
  marsh: { kind: 'fog', rate: 0.02, cols: ['#e0f0f0'] },
  caverns: { kind: 'mote', rate: 0.04, cols: ['#4ac8ff', '#c8f4ff'] },
  ridge: { kind: 'ember', rate: 0.08, cols: ['#ff6a2a', '#ffb03a', '#ffe06a'] },
  veilcamp: { kind: 'ember', rate: 0.06, cols: ['#ff6a2a', '#ffb03a'] },
  shrine: { kind: 'mote', rate: 0.04, cols: ['#9a6aff', '#e0d0ff'] },
  night_village: { kind: 'ember', rate: 0.05, cols: ['#ff6a2a', '#ffb03a'] },
  dream: { kind: 'mote', rate: 0.05, cols: ['#c03a3a', '#9a6aff'] },
  forest: { kind: 'leaf', rate: 0.03, cols: ['#c86a3a', '#e8a04a'] },
  arena: { kind: 'petal', rate: 0.015, cols: ['#ffffff', '#f6a8c8'] },
  training: { kind: 'petal', rate: 0.015, cols: ['#f6a8c8'] },
  map: null,
};
interface P { k: Kind; x: number; y: number; vx: number; vy: number; c: string; life: number; max: number; s: number; ph: number; rot: number; vr: number }

export class Ambient {
  private parts: P[] = [];
  private name = '';
  private t = 0;
  set(name: string) {
    if (name === this.name) return;
    this.name = name; this.parts = [];
    // start with the scene already alive instead of empty
    for (let i = 0; i < 160; i++) this.update(50);
  }
  update(dt: number) {
    const a = AMB[this.name]; if (!a) return;
    this.t += dt;
    if (Math.random() < a.rate * dt / 16 * 3) {
      const c = a.cols[Math.floor(Math.random() * a.cols.length)]!, R = Math.random;
      const base = { c, ph: R() * 6.28, rot: R() * 6.28, vr: (R() - 0.5) * 0.004 };
      if (a.kind === 'petal' || a.kind === 'leaf') this.parts.push({ ...base, k: a.kind, x: R() * W * 1.2, y: -10, vx: -0.5 - R() * 0.6, vy: 0.5 + R() * 0.6, life: 1e9, max: 1e9, s: a.kind === 'leaf' ? 5 : 4 });
      else if (a.kind === 'ember') this.parts.push({ ...base, k: 'ember', x: R() * W, y: H + 4, vx: (R() - 0.5) * 0.4, vy: -0.6 - R() * 0.8, life: 4000 + R() * 3000, max: 7000, s: 2 + R() * 1.5 });
      else if (a.kind === 'firefly' || a.kind === 'mote') this.parts.push({ ...base, k: a.kind, x: R() * W, y: 120 + R() * 360, vx: (R() - 0.5) * 0.3, vy: (R() - 0.5) * 0.3, life: 3000 + R() * 3000, max: 6000, s: 2.4 });
      else this.parts.push({ ...base, k: 'fog', x: -260, y: 200 + R() * 240, vx: 0.3 + R() * 0.3, vy: 0, life: 1e9, max: 1e9, s: 240 + R() * 160 });
    }
    const keep: P[] = [];
    for (const p of this.parts) {
      const sway = p.k === 'petal' || p.k === 'leaf' || p.k === 'ember' ? Math.sin(this.t / 600 + p.ph) * 0.3 : 0;
      p.x += (p.vx + sway) * dt / 16; p.y += p.vy * dt / 16; p.life -= dt; p.rot += p.vr * dt;
      if (p.life <= 0 || p.y > H + 12 || p.y < -16 || p.x < -520 || p.x > W + 320) continue;
      keep.push(p);
    }
    this.parts = keep.slice(-160);
  }
  draw(c: CanvasRenderingContext2D) {
    if (!this.parts.length) return;
    c.save();
    for (const p of this.parts) {
      const fade = Math.min(1, p.life / 600, (p.max - p.life) / 600 + (p.max > 1e8 ? 1 : 0));
      if (p.k === 'fog') {
        // a wide, flat, soft band of mist
        c.save(); c.translate(p.x, p.y); c.scale(1, 0.18);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, p.s * 0.5);
        g.addColorStop(0, 'rgba(224,240,240,.18)'); g.addColorStop(1, 'rgba(224,240,240,0)');
        c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(0, 0, p.s * 0.5, 0, 6.283); c.fill();
        c.restore();
        continue;
      }
      if (p.k === 'petal' || p.k === 'leaf') {
        c.globalAlpha = 0.9 * fade; c.fillStyle = p.c;
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.55 + 0.45 * Math.sin(this.t / 300 + p.ph));
        c.beginPath();
        if (p.k === 'petal') { c.moveTo(0, -p.s); c.quadraticCurveTo(p.s, 0, 0, p.s); c.quadraticCurveTo(-p.s * 0.6, 0, 0, -p.s); }
        else { c.ellipse(0, 0, p.s, p.s * 0.45, 0, 0, 6.283); }
        c.fill(); c.restore();
        continue;
      }
      // glowing dots: fireflies blink, motes and embers glow
      const blink = p.k === 'firefly' ? 0.5 + 0.5 * Math.sin(this.t / 300 + p.ph) : 1;
      const a = fade * blink * (p.k === 'ember' ? 0.9 : 0.8);
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 3.2);
      g.addColorStop(0, p.c); g.addColorStop(0.35, p.c); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.6; c.fillStyle = g;
      c.beginPath(); c.arc(p.x, p.y, p.s * 3.2, 0, 6.283); c.fill();
      c.globalAlpha = a; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(p.x, p.y, p.s * 0.45, 0, 6.283); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
  }
}
