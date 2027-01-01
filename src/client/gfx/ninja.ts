// ============================================================
// Ninja characters: the player, allies, rivals and human enemies, in the anime style.
// A character is a rig: body parts (thighs, shins, arms, torso, head, weapon) joined at
// hips, knees, shoulders, elbows and the neck. Each part is drawn once and cached; every frame
// the parts are rotated at their joints to make a pose (idle, slash, cast, hurt, knocked out...).
// Art units: the character faces right, ~460 units tall, feet centered on (160, 500).
// ============================================================
import type { LookDef } from '../../shared/data';
import { SKINS, HAIR_COLORS, EYE_COLORS, CLOTH_COLORS } from '../../shared/look';
import { Painter, OL, mix, darker, lighter, pt, bake, stamp, rotAt, mul, tr, sc, type Mat, type Sprite } from './paint';

export type Expr = 'open' | 'closed' | 'pain' | 'shout';
export interface Pose {
  x: number; y: number; rot: number; squash: number; lean: number; head: number;
  sF: number; eF: number; wF: number; sB: number; eB: number;
  hF: number; kF: number; hB: number; kB: number; expr: Expr;
  /** Wind: how far hair, scarf tails and capes sway (degrees). */
  wind?: number;
}
export const restPose = (): Pose => ({ x: 0, y: 0, rot: 0, squash: 0, lean: 0, head: 0, sF: 0, eF: 0, wF: 0, sB: 0, eB: 0, hF: 0, kF: 0, hB: 0, kB: 0, expr: 'open', wind: 0 });

// joints in art units
const J = {
  hipF: [136, 282], kneeF: [124, 384], ankleF: [119, 466],
  hipB: [170, 282], kneeB: [182, 382], ankleB: [188, 466],
  shF: [116, 182], elF: [102, 236], handF: [113, 293],
  shB: [188, 180], elB: [206, 232], handB: [204, 289],
  neck: [155, 150], hips: [153, 282], feet: [160, 500],
} as const;

interface Pal {
  sk: string; skS: string; hair: string; hairS: string; hairH: string; eye: string;
  main: string; mainS: string; mainH: string; pants: string; pantsS: string; sash: string; sashS: string;
  vest: string; vestS: string; band: string; bandS: string; acc: string; accS: string; hood: string; hoodS: string;
  red: string; blade: string; bladeS: string; grip: string; wrap: string; wrapS: string; glove: string; sandal: string;
}
const cloth = (k: string | undefined, def: string) => CLOTH_COLORS[k || def] || CLOTH_COLORS[def]!;
function palette(L: LookDef): Pal {
  const skin = SKINS[L.skin ?? 1] || SKINS[1]!, hair = HAIR_COLORS[L.hairColor || 'black'] || HAIR_COLORS.black!;
  const c = L.cloth || { main: 'navy', pants: 'black', sash: 'crimson' };
  const main = cloth(c.main, 'navy'), pants = cloth(c.pants, 'black'), sash = cloth(c.sash, 'crimson'), vest = cloth(c.vest || c.main, 'navy');
  const band = cloth(L.bandColor, 'navy'), acc = cloth(L.accColor, L.acc === 'scarf' || L.acc === 'horns' ? 'crimson' : 'black'), hood = cloth(L.hoodColor, 'grey');
  const wc = L.weaponColor;
  return {
    sk: skin[0], skS: mix(skin[0], '#b05a3a', 0.26), hair: hair[0], hairS: hair[1], hairH: lighter(hair[0], 0.38), eye: EYE_COLORS[L.eyes || 'brown'] || '#6a3a1e',
    main: main[0], mainS: main[1], mainH: lighter(main[0], 0.4), pants: pants[0], pantsS: pants[1], sash: sash[0], sashS: sash[1],
    vest: vest[0], vestS: vest[1], band: band[0], bandS: band[1], acc: acc[0], accS: acc[1], hood: hood[0], hoodS: hood[1],
    red: L.redColor || '#c0343c', blade: wc ? wc[0] : '#dfe6f0', bladeS: wc ? wc[1] : '#8f9bb0', grip: wc ? wc[1] : sash[0],
    wrap: '#efe9da', wrapS: '#cfc6b2', glove: '#2a2a34', sandal: '#5a3a2a',
  };
}

// ---------------------------------------------------------------- parts
type Bone = 'root' | 'torso' | 'head' | 'armF1' | 'armF2' | 'hand' | 'armB1' | 'armB2' | 'legF1' | 'legF2' | 'legB1' | 'legB2' | 'hairB' | 'scarf' | 'cape';
interface Layer { name: string; bone: Bone; box: [number, number, number, number]; draw: (p: Painter, e: Expr) => void; expr?: boolean }

function foot(p: Painter, ax: number, ay: number, P: Pal) {
  p.part(`M${ax - 11},${ay - 7} C${ax + 6},${ay - 9} ${ax + 30},${ay + 3} ${ax + 34},${ay + 15} L${ax - 12},${ay + 15} Z`, P.sk);
  p.line(`M${ax + 22},${ay + 6} C${ax + 28},${ay + 8} ${ax + 32},${ay + 11} ${ax + 33},${ay + 14}`, P.skS, 2.5);
  p.part(`M${ax - 15},${ay + 13} L${ax + 37},${ay + 13} Q${ax + 40},${ay + 20} ${ax + 34},${ay + 22} L${ax - 15},${ay + 22} Z`, P.sandal);
  p.line(`M${ax - 4},${ay - 7} L${ax - 2},${ay + 13} M${ax + 13},${ay - 3} L${ax + 13},${ay + 13}`, P.sandal, 5);
}
function hand(p: Painter, x: number, y: number, P: Pal, big = 1) {
  p.ellipse(x, y, 11 * big, 12.5 * big, P.sk);
  p.part(`M${x - 11},${y - 8} L${x + 11},${y - 10} L${x + 11},${y + 2} Q${x},${y + 6} ${x - 11},${y + 2} Z`, P.glove);
  p.line(`M${x - 8},${y + 7} L${x + 8},${y + 6}`, P.skS, 2);
}

function legLayers(L: LookDef, P: Pal): Layer[] {
  const long = L.outfitStyle === 'robe' || L.outfitStyle === 'kimono';
  const leg = (front: boolean): Layer[] => {
    const [hx, hy] = front ? J.hipF : J.hipB, [kx, ky] = front ? J.kneeF : J.kneeB, [ax, ay] = front ? J.ankleF : J.ankleB;
    const w = front ? 1 : 0.95;
    return [
      { name: front ? 'legF1' : 'legB1', bone: front ? 'legF1' : 'legB1', box: [80, 240, 240, 420], draw: p => p.limb(hx, hy, kx, ky, 44 * w, 33 * w, P.pants, P.pantsS) },
      { name: front ? 'legF2' : 'legB2', bone: front ? 'legF2' : 'legB2', box: [70, 350, 250, 500], draw: p => {
        const mx = kx + (ax - kx) * 0.62, my = ky + (ay - ky) * 0.62;
        p.limb(kx, ky, mx, my, 33 * w, 30 * w, P.pants, P.pantsS);
        if (long) p.limb(mx - 1, my - 4, ax, ay, 22 * w, 19 * w, P.pants, P.pantsS);
        else p.limb(mx - 1, my - 4, ax, ay, 22 * w, 19 * w, P.wrap, P.wrapS, () => p.wraps(mx, my, ax, ay, 5, '#b9b2a2'));
        foot(p, ax, ay + 2, P);
      } },
    ];
  };
  return [...leg(false), ...leg(true)];
}

function armLayers(L: LookDef, P: Pal): { back: Layer[]; front: Layer[] } {
  const style = L.outfitStyle || 'gi';
  const sleeveLo = style === 'coat' || style === 'robe' || style === 'kimono';
  const arm = (front: boolean): Layer[] => {
    const [sx, sy] = front ? J.shF : J.shB, [ex, ey] = front ? J.elF : J.elB, [hx, hy] = front ? J.handF : J.handB;
    const w = front ? 1 : 0.92, wx = hx - (hx - ex) * 0.12, wy = hy - 10;
    return [
      { name: front ? 'armF1' : 'armB1', bone: front ? 'armF1' : 'armB1', box: [60, 140, 250, 280], draw: p => {
        if (style === 'kimono') p.part(`M${sx - 14},${sy} L${ex - 20},${ey + 34} Q${ex},${ey + 46} ${ex + 22},${ey + 30} L${sx + 16},${sy - 4} Z`, P.main, `M${ex - 2},${ey} L${ex + 24},${ey + 28} L${ex + 2},${ey + 44} Z`, P.mainS);
        p.limb(sx, sy, ex, ey, 32 * w, 25 * w, P.main, P.mainS);
        if (style === 'armor') p.part(`M${sx - 22},${sy - 6} Q${sx},${sy - 26} ${sx + 22},${sy - 6} L${sx + 18},${sy + 22} Q${sx},${sy + 30} ${sx - 18},${sy + 22} Z`, P.vest, `M${sx + 4},${sy - 20} L${sx + 24},${sy - 4} L${sx + 18},${sy + 26} L${sx + 4},${sy + 28} Z`, P.vestS, () => p.line(`M${sx - 18},${sy + 8} Q${sx},${sy + 14} ${sx + 20},${sy + 8}`, darker(P.vest, 0.45), 2));
        if (style === 'vest' || style === 'gi') p.line(`M${ex - 12},${ey - 6} L${ex + 12},${ey - 2}`, P.mainS, 2);
      } },
      { name: front ? 'armF2' : 'armB2', bone: front ? 'armF2' : 'armB2', box: [50, 200, 260, 330], draw: p => {
        if (sleeveLo) {
          p.limb(ex, ey, wx, wy, 25 * w, 22 * w, style === 'kimono' ? P.wrap : P.main, style === 'kimono' ? P.wrapS : P.mainS);
          p.part(`M${wx - 13},${wy - 4} L${wx + 13},${wy - 7} L${wx + 14},${wy + 2} L${wx - 13},${wy + 5} Z`, style === 'kimono' ? P.main : P.mainS);
        } else p.limb(ex, ey, wx, wy, 23 * w, 19 * w, P.wrap, P.wrapS, () => p.wraps(ex, ey + 4, wx, wy - 2, 5, '#b9b2a2'));
        hand(p, hx, hy, P, front ? 1 : 0.92);
      } },
    ];
  };
  return { back: arm(false), front: arm(true) };
}

// ---------------- torso & outfits
function torsoLayer(L: LookDef, P: Pal): Layer {
  const style = L.outfitStyle || 'gi';
  return { name: 'torso', bone: 'torso', box: [20, 90, 290, 500], draw: p => {
    // neck
    p.part('M144,122 L166,122 L166,164 L144,164 Z', P.sk, 'M158,122 L166,122 L166,164 L156,164 Z', P.skS);
    const body = 'M112,188 C108,170 122,160 140,158 L172,158 C188,160 198,172 194,188 L186,238 C184,254 182,264 184,280 L122,282 C124,264 122,252 118,238 Z';
    const bodyShade = 'M168,158 L202,158 L202,286 L160,286 C168,250 172,212 168,158 Z';
    if (style === 'robe' || style === 'kimono') {
      const skirt = 'M120,250 L186,246 C196,320 210,400 222,474 Q170,486 98,474 C104,400 114,320 120,250 Z';
      p.part(skirt, P.main, 'M164,248 L190,246 C200,320 214,400 224,476 L178,482 C178,400 172,320 164,248 Z', P.mainS, () => {
        p.line('M134,300 C130,360 124,420 118,470 M152,300 C152,370 150,420 148,478', P.mainS, 2, 0.7);
        if (style === 'kimono') p.line('M100,462 Q160,474 220,462', P.sash, 7);
      });
    }
    if (style === 'coat') {
      p.part('M118,250 L188,246 C196,300 204,350 212,396 L172,404 L156,330 L140,404 L98,396 C106,350 112,300 118,250 Z', P.main, 'M160,248 L190,246 C198,300 206,350 214,398 L174,404 Z', P.mainS, () => p.line('M156,262 L156,330', P.mainS, 2));
    }
    p.part(body, style === 'vest' ? P.main : P.main, bodyShade, P.mainS, () => {
      if (style === 'gi' || style === 'robe') { p.line('M156,160 L154,280', P.mainH, 2.2); p.line('M128,170 C126,200 128,226 132,244', P.mainS, 1.6, 0.7); }
      if (style === 'vest') {
        p.part('M114,186 C112,172 124,162 138,160 L150,214 L144,280 L120,282 C124,264 122,252 118,238 Z', P.vest, 'M120,250 L144,250 L144,282 L120,282 Z', P.vestS, undefined, 2);
        p.part('M192,186 C196,172 186,162 174,160 L162,214 L170,280 L184,280 C182,264 184,254 186,238 Z', P.vestS, null, undefined, undefined, 2);
        p.line('M150,214 L162,214', OL, 1.4, 0.5);
        p.ellipse(132, 222, 9, 12, P.vestS, true, 0, 1.8); p.ellipse(176, 222, 8, 11, darker(P.vest, 0.45), true, 0, 1.8);
      }
      if (style === 'coat') { for (const y of [190, 214, 238]) p.ellipse(158, y, 3.4, 3.4, '#c9a24a', true, 0, 1.4); p.line('M150,162 L150,280', P.mainS, 1.6, 0.6); }
      if (style === 'armor') {
        p.part('M116,184 C116,170 128,164 142,164 L170,164 C186,166 194,176 192,188 L186,236 L122,238 Z', P.vest, 'M162,164 L196,170 L188,240 L160,240 Z', P.vestS, () => {
          for (const y of [196, 214]) p.line(`M120,${y} Q156,${y + 8} 190,${y - 2}`, darker(P.vest, 0.5), 2);
        }, 2.2);
      }
      if (style === 'kimono') p.part('M140,158 L172,158 L158,214 Z', P.wrap, null, undefined, undefined, 2);
    });
    // collars
    if (style === 'gi' || style === 'robe') { p.part('M138,146 L128,174 L152,168 Z', lighter(P.main, 0.18)); p.part('M170,146 L180,172 L158,168 Z', P.mainS); }
    if (style === 'vest') { p.part('M136,148 L130,176 L150,166 Z', P.vest); p.part('M172,148 L182,174 L160,166 Z', P.vestS); }
    if (style === 'coat') p.part('M132,140 L130,172 L156,164 L180,172 L180,140 Q156,150 132,140 Z', P.mainS, null, undefined, () => p.line('M156,150 L156,164', OL, 1.4));
    if (style === 'kimono') { p.part('M136,150 L160,206 L148,208 L128,168 Z', P.wrap); p.part('M176,150 L160,206 L170,208 L184,170 Z', P.main); }
    if (style === 'armor') p.part('M134,146 L130,168 L182,168 L178,146 Q156,156 134,146 Z', P.vestS);
    // belt / sash / obi
    if (style === 'kimono') {
      p.part('M116,226 L190,222 L188,262 L118,266 Z', P.sash, 'M162,224 L192,222 L190,262 L160,264 Z', P.sashS, () => p.line('M118,244 L190,240', lighter(P.sash, 0.35), 2.5));
      p.part('M114,232 C96,226 86,244 96,256 C104,262 114,254 118,246 Z', P.sash);
    } else {
      p.part('M118,246 L188,242 L187,259 L120,262 Z', P.sash, 'M160,243 L190,242 L189,259 L160,260 Z', P.sashS);
      if (style === 'armor') {
        p.part('M116,258 L190,254 L196,318 L160,324 L156,264 L152,324 L112,318 Z', P.vest, 'M160,258 L192,256 L198,318 L162,324 Z', P.vestS, () => p.line('M114,286 L192,282 M113,304 L195,300', darker(P.vest, 0.5), 2));
      } else {
        p.part('M146,243 L163,243 L163,260 L146,260 Z', '#c9a24a');
        if (style !== 'robe') p.part('M170,251 L186,251 L186,270 L170,270 Z', '#5a4030');
      }
    }
    if (L.acc === 'scarf') {
      p.part('M132,132 C140,124 172,122 180,132 L182,160 C170,168 144,168 130,160 Z', P.acc, 'M158,124 L184,128 L184,162 L160,166 Z', P.accS, () => p.line('M134,146 Q156,152 180,146', P.accS, 2));
    }
  } };
}

// ---------------- scarf tail (its own piece so it can flutter)
function scarfLayer(L: LookDef, P: Pal): Layer | null {
  if (L.acc !== 'scarf') return null;
  return { name: 'scarfT', bone: 'scarf', box: [0, 90, 200, 260], draw: p => {
    p.part('M138,124 C126,110 104,120 70,150 C62,172 54,196 40,220 C64,204 86,176 104,160 C116,152 128,150 140,150 Z', P.acc, 'M104,160 C86,176 64,204 40,220 C60,196 72,176 92,160 Z', P.accS);
  } };
}

// ---------------- back items
function backLayer(L: LookDef, P: Pal): Layer | null {
  const item = L.back;
  if (!item || item === 'none') return null;
  return { name: 'back', bone: item === 'cape' || item === 'flag' ? 'cape' : 'torso', box: [-120, -60, 360, 520], draw: p => {
    const x = p.x;
    if (item === 'scroll') {
      x.save(); x.translate(157, 168); x.rotate(-9 * Math.PI / 180); x.translate(-157, -168);
      p.part('M106,150 L208,150 Q226,150 226,168 Q226,186 208,186 L106,186 Q88,186 88,168 Q88,150 106,150 Z', '#c8a06a', 'M88,170 L226,170 L226,190 L88,190 Z', '#a47c4a');
      p.ellipse(96, 168, 9, 18, '#7a2a2a'); p.ellipse(218, 168, 9, 18, '#7a2a2a');
      p.line('M140,150 L140,186 M150,150 L150,186', '#5a3a20', 3);
      x.restore();
    } else if (item === 'sword') {
      x.save(); x.translate(150, 200); x.rotate(-50 * Math.PI / 180);
      p.part('M-150,-8 L60,-8 Q74,-8 76,0 Q74,8 60,8 L-150,8 Z', '#2a2230', 'M-150,0 L76,0 L76,8 L-150,8 Z', '#1a141e');
      p.part('M60,-10 L66,-10 L66,10 L60,10 Z', '#c9a24a');
      p.part('M66,-6 L124,-6 Q130,0 124,6 L66,6 Z', '#3a2a34', null, undefined, () => { for (let i = 70; i < 122; i += 8) p.line(`M${i},-6 L${i + 4},6 M${i + 4},-6 L${i},6`, P.grip, 1.6); });
      x.restore();
    } else if (item === 'gourd') {
      p.ellipse(196, 228, 46, 52, '#d8b878'); p.ellipse(182, 158, 30, 32, '#d8b878');
      p.part('M168,190 Q182,182 198,192 L196,202 Q182,194 170,200 Z', '#8a3a2a');
      p.ellipse(176, 124, 9, 8, '#8a5a3a'); p.line('M150,176 Q180,190 230,186', '#8a5a3a', 4, 0.6);
      p.line('M168,200 C190,214 214,240 216,270', '#b89858', 4, 0.6);
    } else if (item === 'shuriken') {
      x.save(); x.translate(150, 176); x.rotate(0.42); x.scale(1.12, 1.12);
      const pts = (r1: number, r2: number) => { let d = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? r2 : r1; d += `${i ? 'L' : 'M'}${pt(Math.cos(a) * r, Math.sin(a) * r)} `; } return d + 'Z'; };
      p.part(pts(108, 26), '#c8d0dc', 'M0,0 L108,0 L18,18 L0,108 Z', '#8f9bb0');
      p.ellipse(0, 0, 16, 16, '#4a5060'); p.ellipse(0, 0, 6, 6, '#20242c', false);
      x.restore();
    } else if (item === 'cape') {
      p.part('M138,150 C110,170 76,260 40,470 Q120,500 230,476 C214,330 198,220 180,150 Z', P.red, 'M150,170 C140,260 120,380 96,490 L40,470 C76,260 110,170 138,150 Z', darker(P.red, 0.35), () => p.line('M120,220 C100,320 80,410 66,480 M160,200 C156,300 150,400 146,488', darker(P.red, 0.3), 2, 0.6));
    } else if (item === 'wings') {
      // span: how far the tip reaches; dir -1 spreads left (behind), +1 right (the far wing)
      const wing = (sx: number, sy: number, dir: number, span: number) => {
        const tx = sx + dir * span, ty = sy - span * 0.62;
        let d = `M${sx},${sy} C${pt(sx + dir * span * 0.25, sy - span * 0.6)} ${pt(sx + dir * span * 0.7, sy - span * 0.8)} ${pt(tx, ty)}`;
        const n = 7;
        for (let i = 0; i < n; i++) {
          const t = (i + 1) / n, fx = tx - dir * span * 0.78 * t, fy = ty + span * (0.55 + 0.6 * t);
          d += ` L${pt(fx + dir * 6, fy + 10)} L${pt(fx - dir * span * 0.06, fy - span * 0.1)}`;
        }
        return d + ` L${pt(sx - dir * 4, sy + 46)} Z`;
      };
      p.part(wing(186, 186, 1, 120), '#231d2c', null, undefined, () => p.line(`M190,182 C220,130 260,110 300,112`, '#3e3550', 2, 0.7));
      p.part(wing(132, 190, -1, 170), '#2a2433', wing(132, 214, -1, 120), '#1a1522', () => { p.line('M126,186 C90,120 30,90 -30,84', '#4a4058', 2.4, 0.7); p.line('M120,214 C80,170 30,150 -10,150', '#4a4058', 1.6, 0.5); });
    } else if (item === 'basket') {
      p.part('M112,150 L212,150 L204,272 L120,272 Z', '#c8a46a', 'M170,150 L212,150 L204,272 L166,272 Z', '#a47c4a', () => {
        for (let y = 164; y < 272; y += 14) p.line(`M110,${y} L214,${y}`, '#8a6438', 1.6, 0.8);
        for (let xx = 124; xx < 210; xx += 14) p.line(`M${xx},150 L${xx - 2},272`, '#8a6438', 1.2, 0.6);
      });
      p.part('M106,142 L218,142 L216,156 L108,156 Z', '#8a6438');
    } else if (item === 'flag') {
      p.line('M196,40 L196,300', OL, 9); p.line('M196,40 L196,300', '#6a4a2a', 5);
      p.part('M198,48 L290,62 L276,100 L292,140 L198,128 Z', P.red, 'M198,96 L284,112 L292,140 L198,128 Z', darker(P.red, 0.3), () => p.ellipse(236, 92, 16, 16, '#f4e8c8', false));
      p.ellipse(196, 36, 7, 7, '#c9a24a');
    }
  } };
}

// ---------------- hair
interface HairDef { back?: (p: Painter, P: Pal) => void; front: (p: Painter, P: Pal, band: boolean) => void }
const CAP = 'M120,92 C116,62 136,42 160,42 C188,42 204,60 199,86 Q160,68 120,92 Z';
const CAP_SHADE = 'M170,46 C190,50 204,66 199,90 Q186,82 176,80 C184,70 182,58 170,46 Z';
function cap(p: Painter, P: Pal) {
  p.part(CAP, P.hair, CAP_SHADE, P.hairS, () => { p.line('M134,64 Q152,50 176,54', P.hairH, 3.2); p.line('M140,72 Q150,64 162,62', P.hairH, 2); });
}
const strands = (p: Painter, P: Pal, list: string[]) => { for (const d of list) p.part(d, P.hair, null, undefined, undefined, 2.1); };
const HAIR: Record<string, HairDef> = {
  spiky: {
    back: (p, P) => p.part('M128,118 L104,112 L118,100 L92,90 L116,80 L96,58 L126,62 L118,34 L146,50 L152,22 L170,46 L190,30 L190,54 L214,52 L198,72 L214,84 L196,92 L198,118 C196,80 186,62 158,60 C134,60 124,80 128,118 Z',
      P.hair, 'M92,90 L116,80 L120,96 L104,112 L128,118 L132,92 Z M190,54 L214,52 L198,72 L214,84 L196,92 L196,70 Z', P.hairS),
    front: (p, P) => { cap(p, P); strands(p, P, ['M124,84 L122,122 L133,92 Z', 'M137,80 L142,98 L149,78 Z', 'M170,74 L175,96 L182,74 Z', 'M184,74 L193,92 L194,76 Z', 'M190,78 L200,100 L198,80 Z']); },
  },
  ponytail: {
    back: (p, P) => {
      p.part('M136,58 C112,50 92,62 86,86 C80,112 88,140 76,176 C100,160 106,130 106,108 C106,92 116,80 132,74 Z', P.hair, 'M100,92 C94,116 96,144 84,168 C100,152 104,126 104,106 Z', P.hairS);
      p.line('M94,80 C88,98 88,116 88,134', P.hairH, 3);
      p.ellipse(133, 66, 7, 9, P.band);
      p.part('M126,104 C118,132 124,150 134,162 L142,138 Z', P.hair);
    },
    front: (p, P) => { cap(p, P); strands(p, P, ['M122,86 C121,104 123,118 128,130 C129,110 132,96 136,86 Z', 'M138,80 C150,78 160,82 168,93 C160,91 150,89 142,93 Z', 'M150,76 C168,74 182,80 190,97 C178,89 166,85 156,87 Z', 'M184,76 C194,82 198,94 197,110 C193,98 189,88 182,84 Z']); },
  },
  short: {
    back: (p, P) => p.part('M126,130 C110,104 112,60 148,46 C184,36 210,60 204,100 C202,112 198,120 194,126 C190,100 182,82 160,80 C140,82 128,102 126,130 Z', P.hair, 'M126,130 C114,108 114,80 124,64 C122,90 124,110 130,124 Z', P.hairS),
    front: (p, P) => { cap(p, P); strands(p, P, ['M124,84 C122,98 124,108 128,116 C130,102 134,92 140,86 Z', 'M138,78 C146,86 148,96 146,104 C154,94 156,84 154,76 Z', 'M158,72 C166,80 170,90 170,98 C176,88 178,80 176,72 Z', 'M180,74 C188,80 192,90 192,100 C196,90 196,80 192,74 Z']); },
  },
  long: {
    back: (p, P) => p.part('M126,64 C108,92 100,160 96,262 C120,276 150,276 172,264 C172,210 176,160 198,92 C192,62 172,46 150,46 C138,48 130,54 126,64 Z', P.hair, 'M150,100 C150,160 156,220 172,264 C150,276 126,276 110,270 C122,210 132,150 140,96 Z', P.hairS, () => p.line('M118,90 C110,140 108,200 108,250', P.hairH, 3)),
    front: (p, P) => { cap(p, P); strands(p, P, ['M124,80 C116,110 118,142 126,166 C130,142 132,112 138,88 Z', 'M140,74 C150,84 154,96 152,108 C160,96 162,84 160,72 Z', 'M164,72 C174,80 180,92 182,104 C186,92 186,80 180,72 Z', 'M184,76 C194,92 198,112 196,136 C202,114 202,92 194,78 Z']); },
  },
  bob: {
    back: (p, P) => p.part('M120,98 C112,62 136,42 162,42 C190,42 208,64 204,98 C206,122 202,140 194,150 C188,140 186,128 188,114 L132,114 C132,132 128,146 118,152 C110,136 112,114 120,98 Z', P.hair, 'M186,60 C204,74 208,100 204,126 C202,140 198,146 194,150 C188,140 186,128 188,114 Z', P.hairS),
    front: (p, P) => {
      cap(p, P);
      p.part('M120,96 C124,72 142,60 162,60 C182,60 198,72 202,92 L200,100 C188,94 180,100 170,96 C160,102 150,96 140,102 C132,98 126,104 120,108 Z', P.hair, 'M182,62 C196,72 202,84 202,96 L190,96 Z', P.hairS, undefined, 2.1);
      strands(p, P, ['M120,100 C116,122 118,142 124,154 C130,142 132,122 130,102 Z', 'M192,98 C200,118 200,138 194,152 C190,140 188,120 188,102 Z']);
    },
  },
  topknot: {
    back: (p, P) => {
      p.part('M126,130 C110,104 112,60 148,46 C184,36 210,60 204,100 C202,112 198,120 194,126 C190,100 182,82 160,80 C140,82 128,102 126,130 Z', P.hair, null);
      p.ellipse(146, 30, 17, 14, P.hair); p.line('M136,30 Q146,22 156,28', P.hairH, 2.5);
      p.part('M136,40 L158,38 L158,48 L136,50 Z', P.sash, null, undefined, undefined, 2);
    },
    front: (p, P) => { cap(p, P); strands(p, P, ['M124,84 C122,98 124,108 128,114 C130,102 134,92 140,86 Z', 'M184,74 C190,80 194,90 194,100 C198,90 198,80 194,74 Z']); },
  },
  messy: {
    back: (p, P) => p.part('M126,124 C110,120 100,110 106,100 C92,96 88,84 98,78 C88,66 98,54 110,58 C108,42 124,34 134,42 C138,26 156,22 164,34 C172,22 192,26 192,40 C206,36 218,50 208,62 C222,68 220,86 206,88 C216,98 210,112 198,110 C200,96 192,70 160,62 C132,62 120,90 126,124 Z', P.hair, 'M98,78 C88,66 98,54 110,58 L116,72 Z M206,88 C216,98 210,112 198,110 L198,94 Z', P.hairS),
    front: (p, P) => { cap(p, P); strands(p, P, ['M122,82 C116,96 118,114 126,124 C126,108 130,96 136,88 Z', 'M136,78 C138,92 136,102 130,110 C142,104 148,92 148,80 Z', 'M154,72 C162,84 162,96 158,104 C168,96 172,86 168,74 Z', 'M176,72 C186,78 192,90 190,102 C198,92 200,80 194,72 Z', 'M190,78 C198,86 204,96 204,108 C208,98 208,86 200,78 Z']); },
  },
  buns: {
    back: (p, P) => {
      p.part('M126,130 C110,104 112,60 148,46 C184,36 210,60 204,100 C202,112 198,120 194,126 C190,100 182,82 160,80 C140,82 128,102 126,130 Z', P.hair, null);
      p.ellipse(130, 48, 17, 16, P.hair); p.ellipse(188, 44, 16, 15, P.hairS);
      p.line('M122,44 Q130,38 138,42', P.hairH, 2.4);
    },
    front: (p, P) => { cap(p, P); strands(p, P, ['M126,84 C122,98 124,110 128,118 C132,104 136,94 144,86 Z', 'M150,74 C146,84 146,94 150,102 C154,92 160,84 166,78 Z', 'M180,74 C188,80 192,90 192,100 C196,90 196,80 192,74 Z']); },
  },
  bald: {
    front: (p, P) => {
      p.part('M120,92 C116,62 136,44 160,44 C188,44 204,60 199,86 C186,82 176,82 166,84 C150,84 132,88 120,96 Z', P.sk, 'M172,46 C192,52 204,66 200,90 Q186,84 176,82 C184,70 182,58 172,46 Z', P.skS, undefined, 0);
      p.line('M140,58 Q152,52 166,54', '#ffffff', 3, 0.5);
    },
  },
  hood: {
    back: (p, P) => p.part('M112,80 C96,120 94,168 108,196 L188,190 C180,170 172,150 170,130 L168,70 Z', P.hood, 'M112,80 C100,120 100,160 110,192 L128,192 C120,160 120,120 130,86 Z', P.hoodS),
    front: (p, P) => p.part('M114,106 C108,62 134,32 166,32 C198,32 216,58 206,98 Q190,78 172,76 C150,76 132,86 128,104 C126,122 128,138 138,154 L112,162 C106,142 110,122 114,106 Z',
      P.hood, 'M180,36 C206,46 214,70 206,98 Q196,86 184,80 C192,66 192,50 180,36 Z', P.hoodS, () => p.line('M128,104 C126,122 128,138 138,154', P.hoodS, 5)),
  },
};

// ---------------- face
function eye(p: Painter, cx: number, cy: number, w: number, h: number, col: string, e: Expr, lashes: boolean, far: boolean) {
  if (e === 'closed') { p.line(`M${cx - w / 2},${cy - 1} Q${cx},${cy + h * 0.45} ${cx + w / 2},${cy - 3}`, OL, 2.8); return; }
  if (e === 'pain') {
    const d = far ? `M${cx + w / 2},${cy - h * 0.35} L${cx - w * 0.15},${cy} L${cx + w / 2},${cy + h * 0.35}` : `M${cx - w / 2},${cy - h * 0.35} L${cx + w * 0.15},${cy} L${cx - w / 2},${cy + h * 0.35}`;
    p.line(d, OL, 2.8); return;
  }
  const dark = darker(col, 0.6), light = lighter(col, 0.35);
  const sc = `M${cx - w / 2},${cy} Q${cx - w * 0.05},${cy - h * 0.8} ${cx + w / 2},${cy - h * 0.15} Q${cx + w * 0.22},${cy + h * 0.55} ${cx - w * 0.32},${cy + h * 0.38} Z`;
  p.part(sc, '#ffffff', null, undefined, () => {
    const ix = cx + w * 0.1, r = h * 0.5;
    p.ellipse(ix, cy, r, r, p.radial(ix - r * 0.2, cy - r * 0.3, r * 1.2, [[0, light], [0.55, col], [1, dark]]), false);
    const x = p.x; x.beginPath(); x.ellipse(ix, cy, r, r, 0, 0, Math.PI * 2); x.strokeStyle = dark; x.lineWidth = 1; x.stroke();
    p.ellipse(ix, cy + 0.5, h * 0.2, h * 0.2, '#140c12', false);
    p.line(sc, OL, 5, 0.25);
  }, 0);
  p.ellipse(cx + w * 0.02, cy - h * 0.18, 1.8, 1.8, '#ffffff', false);
  p.line(`M${cx - w / 2 - 1.5},${cy + 1} Q${cx - w * 0.05},${cy - h * 0.92} ${cx + w / 2 + 2},${cy - h * 0.2}`, OL, 3.2);
  p.line(`M${cx + w / 2 + 2},${cy - h * 0.2} l4,-1.5`, OL, 2.4);
  if (lashes) p.line(`M${cx + w / 2 + 1},${cy - h * 0.25} l6,-4 M${cx + w / 2 - 3},${cy - h * 0.45} l4,-6`, OL, 2);
}
function headLayer(L: LookDef, P: Pal): Layer {
  const style1 = L.style === 1, hair = L.hair || 'spiky', H = HAIR[hair] || HAIR.spiky!;
  const masked = L.acc === 'veilmask' || L.acc === 'ashmask';
  return { name: 'head', bone: 'head', box: [60, -40, 260, 200], expr: true, draw: (p, e) => {
    // ear
    if (hair !== 'hood') { p.ellipse(125, 101, 6.5, 10.5, P.sk); p.line('M124,96 Q128,100 125,107', P.skS, 2); }
    const face = style1
      ? 'M122,92 C122,66 138,52 158,52 C180,52 194,68 194,92 C194,110 188,124 178,134 L166,143 Q159,147 154,143 L136,130 C126,120 122,106 122,92 Z'
      : 'M122,92 C122,66 138,52 158,52 C180,52 194,68 194,92 C194,112 186,128 174,138 L164,145 Q158,148 153,145 L136,132 C126,122 122,108 122,92 Z';
    p.part(face, P.sk, 'M186,94 C192,114 184,130 166,144 L176,146 L200,146 L200,94 Z M120,88 Q160,72 200,82 L200,94 Q160,85 120,101 Z', P.skS);
    if (!masked) {
      const big = style1 ? 1.08 : 1;
      eye(p, 144, 111, 25 * big, 15.5 * big, P.eye, e, style1, false);
      if (L.acc !== 'eyepatch') eye(p, 179, 110, 18 * big, 14 * big, P.eye, e, style1, true);
      p.fill(e === 'pain' ? 'M131,95 L154,100 L153,103.5 L132,99 Z M167,100 L189,92 L189.5,95.5 L168,103.5 Z' : 'M131,97 L154,98 L153,101.5 L132,101 Z M167,98 L189,94 L189.5,97.5 L168,101.5 Z', P.hairS);
      p.line('M173,118 L177,124.5 L172,125.5', P.skS, 2);
      if (e === 'shout' || e === 'pain') p.part(e === 'pain' ? 'M156,133 Q164,130 172,132 Q170,139 163,140 Q157,139 156,133 Z' : 'M156,131 Q165,129 173,130 Q171,142 163,143 Q156,141 156,131 Z', '#7a2a32', null, undefined, () => p.fill('M158,138 Q164,135 170,138 L170,144 L158,144 Z', '#d0606a'), 2);
      else p.line(style1 ? 'M161,134 Q165.5,136.5 170,133.5' : 'M160,134.5 Q165.5,137 171,133.5', OL, 2);
    }
    // accessories that sit on the face, under the hair
    if (L.acc === 'clothmask') p.part('M126,116 C140,116 168,110 196,102 C198,122 190,138 174,146 L162,150 Q154,151 148,147 L134,136 C126,128 124,122 126,116 Z', P.acc, 'M180,106 C196,104 198,122 190,136 L176,146 Z', P.accS, () => p.line('M128,118 C150,116 176,110 196,104', lighter(P.acc, 0.3), 2));
    if (masked) {
      const ash = L.acc === 'ashmask', base = ash ? '#3a3438' : '#ece6da', sh = ash ? '#26222a' : '#c8c0b0';
      p.part('M118,88 C118,62 136,48 158,48 C182,48 198,64 198,90 C198,114 190,130 176,140 L164,148 Q158,151 152,148 L134,134 C122,122 118,106 118,88 Z', base, 'M184,92 C192,114 184,132 168,146 L200,146 L200,92 Z', sh, () => {
        p.fill('M132,106 Q144,98 156,106 Q144,110 132,106 Z M168,104 Q178,98 188,104 Q178,108 168,104 Z', '#140c12');
        p.fill('M138,104.5 Q144,102 150,104.5 Q144,106.5 138,104.5 Z M172,103 Q178,101 184,103 Q178,105 172,103 Z', P.eye);
        if (ash) p.line('M150,60 L156,80 L148,94 M172,120 L180,134 M130,120 L138,128', P.red, 2.4);
        else p.line('M144,60 L144,94 M178,58 L176,92 M136,124 Q158,134 182,122', P.red, 2.6);
      });
    }
    if (L.acc === 'beard') p.part('M132,126 C138,152 150,174 162,180 C172,170 184,150 186,126 C176,138 166,146 158,146 C148,144 138,136 132,126 Z', P.hair, 'M172,140 C180,136 184,130 186,126 C184,150 172,170 162,180 Z', P.hairS);
    // hair on top
    H.front(p, P, !!L.band);
    if (L.band && hair !== 'hood') {
      p.part('M120,84 Q160,64 199,74 L199,85 Q160,76 120,95 Z', P.band, 'M170,70 L200,72 L200,86 L170,80 Z', P.bandS);
      const x = p.x; x.save(); x.translate(157, 76); x.rotate(-9 * Math.PI / 180); x.translate(-157, -76);
      p.part('M140,68 L174,68 L174,83 L140,83 Z', '#cfd7e4', 'M160,68 L174,68 L174,83 L160,83 Z', '#aeb8c8', undefined, 2);
      p.line('M157,71 L162,75.5 L157,80 L152,75.5 Z M145,75.5 h4 M165,75.5 h4', '#56607a', 1.8);
      x.restore();
    }
    if (L.acc === 'eyepatch') { p.line('M124,84 L200,118', OL, 3); p.part('M168,104 Q180,98 192,104 Q192,118 180,120 Q168,118 168,104 Z', '#1e1a22'); }
    if (L.acc === 'goggles') {
      p.part('M118,80 Q160,58 202,70 L202,82 Q160,72 118,92 Z', '#3a3036');
      for (const [gx, gy] of [[140, 74], [178, 68]] as const) { p.ellipse(gx, gy, 14, 11, '#8a6a4a'); p.ellipse(gx, gy, 9.5, 7.5, p.radial(gx - 3, gy - 3, 12, [[0, '#d8f4ff'], [1, '#3a8ac8']]), true, 0, 1.8); p.ellipse(gx - 3, gy - 3, 2.5, 2, '#ffffff', false); }
    }
    if (L.acc === 'bandana') {
      p.part('M116,92 C112,60 136,38 162,38 C190,38 208,58 202,90 Q160,70 116,92 Z', P.acc, CAP_SHADE, P.accS, () => p.line('M128,70 Q160,52 192,62', lighter(P.acc, 0.3), 2));
      p.part('M116,80 C104,84 94,92 84,106 L96,108 C102,98 110,92 118,90 Z', P.acc); p.part('M114,86 C104,96 98,108 96,124 L106,120 C108,108 112,100 118,94 Z', P.accS);
    }
    if (L.acc === 'horns') for (const [hx, hy, d] of [[140, 58, -1], [182, 52, 1]] as const)
      p.part(`M${hx - 9},${hy + 6} C${hx - 8},${hy - 20} ${hx + d * 6},${hy - 40} ${hx + d * 20},${hy - 52} C${hx + d * 10},${hy - 32} ${hx + 10},${hy - 14} ${hx + 9},${hy + 4} Z`, P.acc, `M${hx + 2},${hy + 6} C${hx + 4},${hy - 14} ${hx + d * 10},${hy - 32} ${hx + d * 20},${hy - 52} C${hx + d * 14},${hy - 30} ${hx + 10},${hy - 14} ${hx + 9},${hy + 4} Z`, P.accS);
    if (L.acc === 'crown') {
      p.part('M120,82 L128,60 L140,76 L152,52 L164,72 L178,50 L188,70 L200,62 L198,82 Q160,70 120,92 Z', '#f0c850', 'M178,50 L188,70 L200,62 L198,82 L176,80 Z', '#c09030');
      p.ellipse(158, 76, 5, 5, '#d03a4a', true, 0, 1.6);
    }
    if (L.acc === 'foxmask') {
      const x = p.x; x.save(); x.translate(126, 62); x.rotate(-0.55);
      p.part('M-22,-4 L-26,-34 L-8,-18 L8,-18 L26,-34 L22,-4 C22,14 10,26 0,28 C-10,26 -22,14 -22,-4 Z', '#f4f0ea', 'M8,-18 L26,-34 L22,-4 C22,14 10,26 0,28 Z', '#d8d2c8', () => {
        p.line('M-16,-2 L-6,2 M16,-2 L6,2', '#c0343c', 3); p.line('M-3,18 L3,18', '#c0343c', 2.5); p.fill('M-22,-30 L-10,-18 L-18,-10 Z M22,-30 L10,-18 L18,-10 Z', '#c0343c', 0.8);
      });
      x.restore();
    }
    if (L.acc === 'strawhat') {
      p.part('M82,80 C120,58 140,26 160,22 C182,26 202,58 238,76 C206,92 116,94 82,80 Z', '#e0c070', 'M160,22 C182,26 202,58 238,76 C214,86 188,90 170,90 C176,66 172,40 160,22 Z', '#b89848', () => {
        for (let i = 0; i < 6; i++) p.line(`M160,24 L${96 + i * 26},${84 - Math.abs(i - 2.5) * 2}`, '#a88838', 1.3, 0.7);
      });
      p.part('M122,62 Q160,52 200,60 L198,70 Q160,62 124,72 Z', '#8a3a2a', null, undefined, undefined, 1.8);
    }
  } };
}
function hairBackLayer(L: LookDef, P: Pal): Layer | null {
  const H = HAIR[L.hair || 'spiky'] || HAIR.spiky!;
  const tails = !!L.band && L.hair !== 'hood';
  if (!H.back && !tails) return null;
  return { name: 'hairB', bone: 'hairB', box: [40, -10, 240, 300], draw: p => {
    if (tails) {
      p.line('M124,86 C104,90 88,96 66,112 M124,90 C108,98 96,110 80,128', OL, 10);
      p.line('M124,86 C104,90 88,96 66,112 M124,90 C108,98 96,110 80,128', P.bandS, 5.5);
    }
    if (L.acc === 'bandana') p.line('M116,86 C100,92 90,100 80,116', OL, 9);
    if (H.back) H.back(p, P);
  } };
}

// ---------------- weapons (drawn along +x from the grip at 0,0)
function weaponDraw(shape: string, P: Pal): ((p: Painter) => void) | null {
  const B = P.blade, BS = P.bladeS, H = '#2a1e26';
  const grip = (p: Painter, x0: number, x1: number) => {
    p.part(`M${x0},-4.5 L${x1},-4.5 L${x1},4.5 L${x0},4.5 Z`, H, null, undefined, () => { for (let i = x0 + 2; i < x1 - 2; i += 6) p.line(`M${i},-4 L${i + 4},4 M${i + 4},-4 L${i},4`, P.grip, 1.6); }, 2);
  };
  const blade = (p: Painter, x0: number, len: number, w: number) => {
    p.part(`M${x0},${-w} L${x0 + len - 16},${-w} Q${x0 + len - 2},${-w + 1} ${x0 + len + 4},${w} L${x0},${w + 1} Z`, B, `M${x0},${w * 0.3} L${x0 + len},${w * 0.3} L${x0 + len},${w + 2} L${x0},${w + 2} Z`, BS);
    p.line(`M${x0 + 2},${w * 0.55} L${x0 + len - 6},${w * 0.55}`, '#ffffff', 1.6, 0.9);
  };
  switch (shape) {
    case 'sword': return p => { grip(p, -40, -4); p.part('M-45,-5.5 L-39,-5.5 L-39,5.5 L-45,5.5 Z', '#c9a24a', null, undefined, undefined, 1.8); blade(p, 4, 200, 4.5); p.ellipse(0, 0, 4, 11, '#c9a24a', true, 0, 2); };
    case 'nodachi': return p => { grip(p, -56, -4); blade(p, 4, 270, 5); p.ellipse(0, 0, 4.5, 12, '#c9a24a', true, 0, 2); };
    case 'tanto': return p => { grip(p, -30, -4); blade(p, 4, 92, 5); p.part('M-4,-8 L4,-8 L4,8 L-4,8 Z', '#c9a24a', null, undefined, undefined, 1.8); };
    case 'kunai': return p => {
      grip(p, -30, 0); p.ellipse(-38, 0, 8, 8, null, true, 0, 3.4); p.ellipse(-38, 0, 8, 8, null, false);
      p.part('M0,-9 L56,0 L0,9 L6,0 Z', B, 'M0,0 L56,0 L0,9 Z', BS);
    };
    case 'sai': return p => {
      grip(p, -30, -2);
      p.part('M-2,-3 L90,-1.5 L94,0 L90,1.5 L-2,3 Z', B, null, undefined, undefined, 2);
      p.part('M0,-3 C10,-6 16,-18 26,-24 L28,-20 C20,-14 14,-6 6,0 Z M0,3 C10,6 16,18 26,24 L28,20 C20,14 14,6 6,0 Z', B, null, undefined, undefined, 2);
    };
    case 'staff': return p => {
      p.part('M-150,-5 L170,-5 L170,5 L-150,5 Z', '#8a5a34', 'M-150,1 L170,1 L170,5 L-150,5 Z', '#6a4024', undefined, 2.2);
      for (const x of [-150, -20, 20, 160]) p.part(`M${x},-6.5 L${x + 10},-6.5 L${x + 10},6.5 L${x},6.5 Z`, '#c9a24a', null, undefined, undefined, 1.6);
    };
    case 'kama': return p => {
      p.part('M-30,-4.5 L66,-4.5 L66,4.5 L-30,4.5 Z', '#8a5a34', null, undefined, undefined, 2);
      p.part('M60,-6 C76,-10 92,-2 96,22 C86,10 76,6 62,8 Z', B, 'M62,2 C78,2 88,10 96,22 C84,12 74,10 62,8 Z', BS);
    };
    case 'fan': return p => {
      p.x.save(); p.x.rotate(-0.15);
      let d = 'M0,0'; for (let i = 0; i <= 8; i++) { const a = -0.75 + i * 0.19; d += ` L${pt(Math.cos(a) * 70, Math.sin(a) * 70)}`; } d += ' Z';
      p.part(d, B, 'M0,0 L70,0 L56,40 Z', BS, () => { for (let i = 0; i <= 8; i++) { const a = -0.75 + i * 0.19; p.line(`M0,0 L${pt(Math.cos(a) * 70, Math.sin(a) * 70)}`, darker(BS, 0.2), 1.4); } p.ellipse(44, 2, 11, 11, lighter(B, 0.25), false); p.line('M18,0 A18,18 0 0 1 14,11', darker(BS, 0.3), 1.6); });
      p.ellipse(0, 0, 5, 5, '#c9a24a', true, 0, 1.8);
      p.x.restore();
    };
    case 'claws': return p => {
      for (const o of [-9, 0, 9]) p.part(`M-4,${o - 2.5} L52,${o * 1.6 - 1} L60,${o * 1.7} L52,${o * 1.6 + 2} L-4,${o + 2.5} Z`, B, null, undefined, undefined, 1.8);
      p.part('M-14,-14 L6,-14 L6,14 L-14,14 Z', '#4a3a44', null, undefined, undefined, 2);
    };
    case 'hammer': return p => {
      p.part('M-40,-5 L120,-5 L120,5 L-40,5 Z', '#8a5a34', 'M-40,1 L120,1 L120,5 L-40,5 Z', '#6a4024', undefined, 2.2);
      p.part('M104,-36 L150,-36 Q156,-36 156,-30 L156,30 Q156,36 150,36 L104,36 Q98,36 98,30 L98,-30 Q98,-36 104,-36 Z', B, 'M128,-36 L156,-36 L156,36 L128,36 Z', BS);
      p.line('M98,-20 L156,-20 M98,20 L156,20', BS, 2);
    };
    case 'harpoon': return p => {
      p.part('M-70,-4 L190,-4 L190,4 L-70,4 Z', '#8a5a34', 'M-70,1 L190,1 L190,4 L-70,4 Z', '#6a4024', undefined, 2);
      p.part('M186,-10 L236,0 L186,10 L194,0 Z M196,-4 L184,-16 L204,-4 Z M196,4 L184,16 L204,4 Z', B, null, undefined, undefined, 2);
      p.line('M-20,-5 L-6,5 M-6,-5 L8,5', P.grip, 2);
    };
    default: return null;
  }
}
const WEAPON_ANGLE: Record<string, number> = { staff: 70, harpoon: 62, hammer: 58, fan: 60, claws: 10, kunai: 30, sai: 40, tanto: 40, kama: 46 };

// ---------------------------------------------------------------- the character
export { WEAPON_ANGLE };

export class NinjaArt {
  readonly layers: Layer[];
  private baked = new Map<string, Sprite>();
  private scale = 0;
  constructor(readonly look: LookDef) {
    const P = palette(look), arms = armLayers(look, P), legs = legLayers(look, P);
    const wd = weaponDraw(look.weapon || 'none', P), ang = WEAPON_ANGLE[look.weapon || ''] ?? 50;
    const weapon: Layer | null = wd ? { name: 'weapon', bone: 'hand', box: [-260, -120, 420, 640], draw: p => {
      const x = p.x; x.save(); x.translate(J.handF[0], J.handF[1]); x.rotate(ang * Math.PI / 180); wd(p); x.restore();
    } } : null;
    this.layers = [backLayer(look, P), scarfLayer(look, P), hairBackLayer(look, P), ...legs.slice(0, 2), ...arms.back, ...legs.slice(2), torsoLayer(look, P), headLayer(look, P), weapon, ...arms.front].filter((l): l is Layer => !!l);
  }
  /** Bake every part at `s` device pixels per art unit (done again only when the size changes). */
  private sprite(l: Layer, e: Expr, s: number) {
    if (Math.abs(s - this.scale) > 0.001) { this.baked.clear(); this.scale = s; }
    const key = l.name + (l.expr ? ':' + e : '');
    let sp = this.baked.get(key);
    if (!sp) { const [x0, y0, x1, y1] = l.box; sp = bake(x0, y0, x1, y1, s, p => l.draw(p, e)); this.baked.set(key, sp); }
    return sp;
  }
  bones(q: Pose): Record<Bone, Mat> {
    const [fx, fy] = J.feet;
    let root = mul(tr(q.x, q.y), rotAt(q.rot, fx, fy));
    if (q.squash) root = mul(root, mul(tr(fx, fy), mul(sc(1 + q.squash * 0.5, 1 - q.squash), tr(-fx, -fy))));
    const torso = mul(root, rotAt(q.lean, J.hips[0], J.hips[1]));
    const armF1 = mul(torso, rotAt(q.sF, J.shF[0], J.shF[1])), armF2 = mul(armF1, rotAt(q.eF, J.elF[0], J.elF[1]));
    const armB1 = mul(torso, rotAt(q.sB, J.shB[0], J.shB[1]));
    const legF1 = mul(root, rotAt(q.hF, J.hipF[0], J.hipF[1])), legB1 = mul(root, rotAt(q.hB, J.hipB[0], J.hipB[1]));
    const head = mul(torso, rotAt(q.head, J.neck[0], J.neck[1])), w = q.wind || 0;
    return {
      root, torso, head,
      // hair, scarf tails and capes sway in the wind around where they hang from
      hairB: w ? mul(head, rotAt(w * 0.8, 150, 80)) : head,
      scarf: w ? mul(torso, rotAt(w * 1.6, 136, 136)) : torso,
      cape: w ? mul(torso, rotAt(w * 0.5, 156, 150)) : torso,
      armF1, armF2, hand: mul(armF2, rotAt(q.wF, J.handF[0], J.handF[1])), armB1, armB2: mul(armB1, rotAt(q.eB, J.elB[0], J.elB[1])),
      legF1, legF2: mul(legF1, rotAt(q.kF, J.kneeF[0], J.kneeF[1])), legB1, legB2: mul(legB1, rotAt(q.kB, J.kneeB[0], J.kneeB[1])),
    };
  }
  /** Draw with the feet at screen point (x, y), `h` screen units tall, facing right (or left with flip). */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, q: Pose, flip = false) {
    const cur = toMat(ctx.getTransform()), k = h / 460;
    const base: Mat = mul(cur, mul(tr(x, y), mul(sc(flip ? -k : k, k), tr(-J.feet[0], -J.feet[1]))));
    const s = Math.max(0.05, Math.round(k * Math.hypot(cur[0], cur[1]) * 20) / 20);
    const B = this.bones(q);
    ctx.save();
    for (const l of this.layers) stamp(ctx, this.sprite(l, q.expr, s), base, B[l.bone]);
    ctx.restore();
  }
  /** A head-and-shoulders picture for menus and the turn order bar. */
  portrait(size: number, expr: Expr = 'open') {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    const k = size / 150, base: Mat = mul(tr(size / 2, size * 0.98), mul(sc(k, k), tr(-158, -190)));
    const B = this.bones(restPose());
    const s = Math.round(k * 20) / 20 || 0.05;
    for (const l of this.layers) if (l.name === 'hairB' || l.name === 'torso' || l.name === 'head' || l.name === 'back') stamp(ctx, this.sprite(l, expr, s), base, B[l.bone]);
    return c;
  }
}
const toMat = (m: DOMMatrix): Mat => [m.a, m.b, m.c, m.d, m.e, m.f];

const cache = new Map<string, NinjaArt>();
/** One NinjaArt per distinct look, reused. */
export function ninjaArt(look: LookDef) {
  const key = JSON.stringify(look);
  let a = cache.get(key);
  if (!a) { a = new NinjaArt(look); if (cache.size > 80) cache.clear(); cache.set(key, a); }
  return a;
}
