// ============================================================
// Creatures: pets, wild beasts and monster bosses, in the same outlined, cel-shaded style.
// 16 body types; each species is a body type in its own colors (like the original game).
// Art units: facing right, feet centered on (160, 300). Tails and wings are separate parts that sway.
// ============================================================
import { Painter, OL, darker, lighter, bake, stamp, rotAt, mul, tr, sc, type Mat, type Sprite } from './paint';

/** A = main, a = main shade, B = belly, b = belly shade, C = accent, F = flame/glow, W = tip. */
export interface CPal { base: string; A: string; a: string; B: string; b?: string; C: string; F?: string; W?: string }
export const CPAL: Record<string, CPal> = {
  ember_kit: { base: 'cat', A: '#f07a2a', a: '#c0541a', B: '#ffe0b8', b: '#e8b888', C: '#ff4a3a', F: '#ffd040' },
  storm_lynx: { base: 'cat', A: '#d8c84a', a: '#a8982a', B: '#fff4c0', b: '#e0d090', C: '#5a7aff', F: '#ffffff' },
  shade_cat: { base: 'cat', A: '#4a3a6a', a: '#30244a', B: '#8a7ab0', b: '#6a5a90', C: '#c050ff', F: '#ff50c0' },
  gale_fox: { base: 'fox', A: '#6fd0a0', a: '#40a070', B: '#f4fff8', b: '#c8e8d8', C: '#2a6a4a', W: '#ffffff' },
  ash_fox: { base: 'fox', A: '#8a8a96', a: '#5e5e6a', B: '#e8e8ee', b: '#c0c0c8', C: '#ff7a2a', W: '#ff9a3a' },
  mossfrog: { base: 'frog', A: '#6aa83a', a: '#4a7a28', B: '#e0e8a0', b: '#b8c078', C: '#4a7a28' },
  marsh_toad: { base: 'frog', A: '#5a7a6a', a: '#3e5a4c', B: '#c8c08a', b: '#a09868', C: '#3e5a4c' },
  bog_king: { base: 'frog', A: '#3e5a3a', a: '#2a4028', B: '#a8a060', b: '#807840', C: '#d0b040' },
  puddle_newt: { base: 'lizard', A: '#4aa8e0', a: '#2f78b0', B: '#c8f0ff', b: '#90c8e8', C: '#ffd040' },
  cinder_sala: { base: 'lizard', A: '#d84a2a', a: '#a0321c', B: '#ffc070', b: '#e09048', C: '#ffd040' },
  bamboo_viper: { base: 'snake', A: '#7ab83a', a: '#4e8a24', B: '#e8f0a0', b: '#c0c878', C: '#ff4a4a' },
  shock_eel: { base: 'serpent', A: '#e0c83a', a: '#a89428', B: '#fff8c0', b: '#e0d890', C: '#4a7aff' },
  mist_serpent: { base: 'serpent', A: '#7ab8c8', a: '#4e8898', B: '#e0f4f8', b: '#b0d0d8', C: '#ffffff' },
  wild_boar: { base: 'boar', A: '#8a5a3a', a: '#5e3a22', B: '#e0a088', b: '#b87a68', C: '#f4f0e0' },
  elder_tusk: { base: 'boar', A: '#5a4030', a: '#3a281c', B: '#c08070', b: '#906050', C: '#fff8e8' },
  ash_boar: { base: 'boar', A: '#5a5a66', a: '#3a3a44', B: '#d08060', b: '#a06048', C: '#ffb040' },
  echo_bat: { base: 'bat', A: '#5a4a8a', a: '#3a2e60', B: '#c0a0e0', b: '#9a7ac0', C: '#ffffff' },
  glimmer_bat: { base: 'bat', A: '#3a9a9a', a: '#287070', B: '#a0fff0', b: '#70d0c0', C: '#ffffff' },
  ash_hawk: { base: 'bird', A: '#8a4a2a', a: '#5e301a', B: '#f0c890', b: '#c8a068', C: '#ffb030' },
  mist_crane: { base: 'bird', A: '#eef2f6', a: '#b8c4d0', B: '#ffffff', b: '#d8e0e8', C: '#e04a3a' },
  storm_hawk: { base: 'bird', A: '#4a5aa0', a: '#323e70', B: '#d8e0ff', b: '#a8b4e0', C: '#ffe040' },
  crystal_beetle: { base: 'beetle', A: '#3a4a7a', a: '#2a3458', B: '#7fd6ff', b: '#4aa0d8', C: '#c8f0ff', W: '#ffffff' },
  thunder_beetle: { base: 'beetle', A: '#3a3a2a', a: '#24241a', B: '#ffd83a', b: '#d0a828', C: '#ffffff', W: '#ffffff' },
  rock_golem: { base: 'golem', A: '#8a8274', a: '#625c50', B: '#6a6458', C: '#4ad0ff', F: '#ffe060' },
  cavern_guardian: { base: 'golem', A: '#6a6a78', a: '#4a4a56', B: '#54545e', C: '#ff5a3a', F: '#ff8a3a' },
  crystal_titan: { base: 'golem', A: '#6a8ac0', a: '#4a6490', B: '#9ac8ff', C: '#e0f8ff', F: '#ffffff' },
  ash_golem: { base: 'golem', A: '#4a4448', a: '#302c30', B: '#3a3438', C: '#ff6a2a', F: '#ffb03a' },
  cave_bear: { base: 'bear', A: '#6a4a32', a: '#4a3222', B: '#c09a70', b: '#9a7650', C: '#f0e8d8' },
  thunderhide: { base: 'bear', A: '#3a3a52', a: '#262638', B: '#e0d070', b: '#b8a848', C: '#ffffff' },
  gravetusk: { base: 'boar', A: '#4a3060', a: '#2e1c40', B: '#b080d0', b: '#8858a8', C: '#f4ecff' },
  drowned_king: { base: 'frog', A: '#1e4a5a', a: '#123440', B: '#5ab0c0', b: '#3a8898', C: '#e0f8ff' },
  voidhide: { base: 'bear', A: '#2a2442', a: '#18142c', B: '#8a6aff', b: '#6040d8', C: '#e0d4ff' },
  cinder_colossus: { base: 'golem', A: '#3a2420', a: '#22140f', B: '#ff6a1a', C: '#ffe040', F: '#ff9a2a' },
  mist_wraith: { base: 'wisp', A: '#9ad8e8', a: '#6aa8b8', B: '#e8fbff', b: '#c0e8f0', C: '#ffffff' },
  spark_wisp: { base: 'wisp', A: '#ffd83a', a: '#d0a820', B: '#fff8d0', b: '#ffe890', C: '#ffffff' },
  seal_wisp: { base: 'wisp', A: '#7a4ad0', a: '#5230a0', B: '#d0b0ff', b: '#a888e0', C: '#ffffff' },
  ember_wisp: { base: 'wisp', A: '#ff6a2a', a: '#c04a1a', B: '#ffd0a0', b: '#ffa870', C: '#ffffff' },
  jade_tanuki: { base: 'tanuki', A: '#5aa880', a: '#3a7a5a', B: '#e8f4e0', b: '#c0d8b8', C: '#ffd040' },
  moon_hare: { base: 'hare', A: '#eef0ff', a: '#b8bce0', B: '#ffffff', b: '#d8dcf0', C: '#9a8aff', W: '#d0d4ff' },
  // Chapter 2
  frost_wolf: { base: 'fox', A: '#c8d8e8', a: '#8aa0b8', B: '#ffffff', b: '#d8e4f0', C: '#2e4a6a', W: '#aee8ff' },
  rimefang: { base: 'fox', A: '#7fb0dc', a: '#3e6e9e', B: '#f0faff', b: '#c0dcf0', C: '#16304e', W: '#7fe0ff' },
  frost_pup: { base: 'fox', A: '#eef4fa', a: '#b6c8dc', B: '#ffffff', b: '#e0e8f0', C: '#4a78c8', W: '#c8f4ff' },
  peak_yeti: { base: 'bear', A: '#e8ecf2', a: '#b4bcca', B: '#8aaed0', b: '#6a8eb0', C: '#ffffff' },
  ice_wisp: { base: 'wisp', A: '#aee8ff', a: '#6ab8e0', B: '#f4fcff', b: '#c8ecff', C: '#ffffff' },
  snow_owl: { base: 'bird', A: '#f4f6fa', a: '#c0c8d4', B: '#ffffff', b: '#dfe4ec', C: '#ffc83a' },
  glacier_wyrm: { base: 'serpent', A: '#5a9ad0', a: '#2e6aa0', B: '#e0f4ff', b: '#a8d4f0', C: '#ffffff' },
  stone_sentinel: { base: 'golem', A: '#9a9488', a: '#6e685e', B: '#7a746a', C: '#a8c8ff', F: '#e0ecff' },
  forgotten_warden: { base: 'golem', A: '#5a5e78', a: '#3c3f54', B: '#4a4d64', C: '#c8d4ff', F: '#ffffff' },
  moon_moth: { base: 'bat', A: '#d8d0f0', a: '#a89ac8', B: '#fff8e0', b: '#e8dcb0', C: '#6a5aff' },
  eclipse_moth: { base: 'bat', A: '#2a2444', a: '#18142c', B: '#e8d8a0', b: '#c0b070', C: '#ffffff' },
  grove_spirit: { base: 'fox', A: '#9af0dc', a: '#4ab8a4', B: '#f0fffa', b: '#c0f0e4', C: '#1e6a5e', W: '#ffffff' },
  stone_komainu: { base: 'cat', A: '#a8a498', a: '#7a766a', B: '#d8d4c8', b: '#b8b4a8', C: '#3aa0a0', F: '#ffd860' },
  dummy: { base: 'dummy', A: '#d8b468', a: '#a8843e', B: '#c8a058', C: '#c83a32' },
};
/** Species that wear a crown when they rule a region. */
const CROWNED = new Set(['bog_king', 'drowned_king']);

type Part = { name: string; pivot: [number, number]; box: [number, number, number, number]; draw: (p: Painter) => void };
interface Body { h: number; fly?: number; parts: Part[] }

// glossy creature eye looking right
function ceye(p: Painter, x: number, y: number, r: number, iris = '#1b1426', fierce = false) {
  p.ellipse(x, y, r * 0.86, r, '#ffffff', true, 0, 2);
  p.ellipse(x + r * 0.18, y + r * 0.08, r * 0.6, r * 0.78, iris, false);
  p.ellipse(x + r * 0.22, y + r * 0.1, r * 0.3, r * 0.42, '#0e0a10', false);
  p.ellipse(x - r * 0.05, y - r * 0.35, r * 0.26, r * 0.26, '#ffffff', false);
  if (fierce) p.line(`M${x - r * 1.1},${y - r * 1.25} L${x + r * 1.1},${y - r * 0.6}`, OL, 3.4);
}
const sh = (c: CPal) => c.a, belly = (c: CPal) => c.B, bellyS = (c: CPal) => c.b || darker(c.B, 0.2);

function bodyOf(species: string, c: CPal): Body {
  const crowned = CROWNED.has(species);
  switch (c.base) {
    case 'cat': case 'fox': {
      const fox = c.base === 'fox';
      return { h: 190, parts: [
        { name: 'tail', pivot: [104, 232], box: [0, 60, 140, 260], draw: p => {
          const d = fox ? 'M106,236 C70,240 30,220 22,170 C18,130 40,104 66,112 C56,140 62,170 84,194 C96,206 106,214 112,220 Z' : 'M106,232 C80,226 64,200 62,166 C60,140 52,118 40,104 C58,104 74,120 80,146 C84,170 92,192 110,214 Z';
          p.part(d, c.A, fox ? 'M22,170 C28,206 60,232 106,236 L110,226 C80,222 48,204 40,170 Z' : 'M62,166 C64,200 80,226 106,232 L110,222 C92,210 82,190 78,164 Z', sh(c));
          if (fox) p.part('M22,170 C18,130 40,104 66,112 C52,124 44,140 42,160 Z', c.W || '#ffffff');
          else { const f = c.F || '#ffd040'; p.part('M40,104 C28,90 32,70 44,56 C44,72 54,74 52,88 C60,80 64,70 62,60 C76,76 72,100 58,110 C52,108 46,106 40,104 Z', f, 'M52,88 C60,80 64,70 62,60 C70,80 66,98 58,108 Z', darker(f, 0.15)); }
        } },
        { name: 'body', pivot: [160, 300], box: [60, 60, 300, 310], draw: p => {
          // back legs, body, front legs
          p.limb(126, 250, 120, 292, 26, 20, sh(c), darker(c.a, 0.2));
          p.limb(196, 250, 202, 292, 24, 18, sh(c), darker(c.a, 0.2));
          p.part('M98,228 C96,196 128,180 168,182 C206,184 228,204 226,232 C224,260 196,272 160,272 C124,272 100,258 98,228 Z', c.A, 'M100,236 C110,262 140,272 170,272 C198,270 222,256 226,232 L226,276 L98,276 Z', sh(c), () => p.fill('M130,250 C146,240 182,240 200,250 C196,266 176,272 160,272 C144,272 134,264 130,250 Z', belly(c)));
          p.limb(140, 252, 140, 294, 26, 22, c.A, sh(c)); p.limb(210, 248, 216, 292, 24, 20, c.A, sh(c));
          for (const x of [140, 216]) p.part(`M${x - 13},${290} Q${x + 2},${282} ${x + 16},${292} Q${x + 2},${300} ${x - 13},${298} Z`, belly(c), null, undefined, undefined, 2);
          // head
          const hx = 222, hy = 160;
          for (const [ex, dir] of [[hx - 26, -1], [hx + 18, 1]] as const) {
            const tip = fox ? 56 : 46;
            p.part(`M${ex - 16},${hy - 22} L${ex + dir * 6},${hy - tip - 14} L${ex + 18},${hy - 26} Z`, c.A, `M${ex - 8},${hy - 24} L${ex + dir * 6},${hy - tip - 4} L${ex + 10},${hy - 26} Z`, c.C);
          }
          const head = fox
            ? `M${hx - 46},${hy} C${hx - 46},${hy - 30} ${hx - 20},${hy - 44} ${hx + 6},${hy - 42} C${hx + 30},${hy - 40} ${hx + 44},${hy - 20} ${hx + 48},${hy - 2} L${hx + 78},${hy + 14} Q${hx + 80},${hy + 24} ${hx + 66},${hy + 26} C${hx + 40},${hy + 36} ${hx},${hy + 40} ${hx - 26},${hy + 32} C${hx - 40},${hy + 26} ${hx - 46},${hy + 14} ${hx - 46},${hy} Z`
            : `M${hx - 48},${hy + 2} C${hx - 48},${hy - 30} ${hx - 22},${hy - 44} ${hx + 4},${hy - 44} C${hx + 34},${hy - 44} ${hx + 54},${hy - 24} ${hx + 54},${hy + 2} C${hx + 54},${hy + 28} ${hx + 30},${hy + 40} ${hx + 2},${hy + 40} C${hx - 26},${hy + 40} ${hx - 48},${hy + 28} ${hx - 48},${hy + 2} Z`;
          p.part(head, c.A, `M${hx - 48},${hy + 6} C${hx - 40},${hy + 32} ${hx - 10},${hy + 42} ${hx + 20},${hy + 38} L${hx + 20},${hy + 60} L${hx - 60},${hy + 60} Z`, sh(c), () => p.fill(fox ? `M${hx + 4},${hy + 16} C${hx + 30},${hy + 10} ${hx + 60},${hy + 14} ${hx + 76},${hy + 18} C${hx + 60},${hy + 34} ${hx + 20},${hy + 40} ${hx - 6},${hy + 34} Z` : `M${hx - 4},${hy + 18} C${hx + 14},${hy + 10} ${hx + 40},${hy + 12} ${hx + 50},${hy + 18} C${hx + 40},${hy + 36} ${hx + 10},${hy + 42} ${hx - 6},${hy + 34} Z`, belly(c)));
          if (fox) p.ellipse(hx + 76, hy + 16, 5, 4, OL, false); else p.part(`M${hx + 36},${hy + 10} L${hx + 46},${hy + 10} L${hx + 41},${hy + 16} Z`, '#e07080', null, undefined, undefined, 1.6);
          ceye(p, hx - 6, hy - 4, 11, darker(c.C, 0.1)); ceye(p, hx + 28, hy - 6, 9, darker(c.C, 0.1));
          p.line(fox ? `M${hx + 52},${hy + 24} Q${hx + 60},${hy + 28} ${hx + 68},${hy + 24}` : `M${hx + 32},${hy + 20} Q${hx + 38},${hy + 25} ${hx + 44},${hy + 20}`, OL, 2);
          if (!fox) p.line(`M${hx + 48},${hy + 12} L${hx + 70},${hy + 6} M${hx + 48},${hy + 16} L${hx + 70},${hy + 18}`, OL, 1.4, 0.6);
          if (!fox) p.part(`M${hx - 10},${hy - 44} L${hx - 2},${hy - 30} L${hx + 6},${hy - 44} Z`, c.C, null, undefined, undefined, 1.6);
        } },
      ] };
    }
    case 'frog': {
      return { h: crowned ? 220 : 170, parts: [{ name: 'body', pivot: [160, 300], box: [30, 40, 300, 310], draw: p => {
        p.limb(82, 262, 60, 292, 40, 28, sh(c), darker(c.a, 0.2));
        p.part('M70,250 C60,190 100,140 170,138 C236,138 270,180 266,236 C262,280 220,298 168,298 C110,298 76,286 70,250 Z', c.A, 'M70,256 C80,286 120,298 168,298 C220,298 262,280 266,236 L276,300 L60,300 Z', sh(c), () => {
          p.fill('M120,262 C140,232 220,226 250,250 C248,280 214,296 172,296 C140,296 124,284 120,262 Z', belly(c));
          for (const [x, y, r] of [[110, 190, 12], [150, 170, 9], [96, 228, 8], [200, 160, 7]] as const) p.ellipse(x, y, r, r * 0.8, c.C === c.a ? darker(c.a, 0.2) : c.C, false);
        });
        p.limb(196, 270, 230, 294, 30, 22, c.A, sh(c));
        p.part('M214,288 L254,284 L250,298 L212,300 Z', c.A, null, undefined, undefined, 2);
        // eyes on top, wide mouth
        for (const [x, r] of [[176, 30], [234, 26]] as const) { p.ellipse(x, 150, r, r, c.A); ceye(p, x + 2, 150, r * 0.68); }
        p.line('M190,214 Q236,226 266,204', OL, 3);
        if (crowned) {
          p.part('M150,110 L156,74 L172,96 L184,64 L198,94 L214,72 L220,110 Z', c.C, 'M184,64 L198,94 L214,72 L220,110 L188,110 Z', darker(c.C, 0.25));
          p.ellipse(184, 100, 6, 6, '#d03a4a', true, 0, 1.6);
        }
      } }] };
    }
    case 'snake': {
      return { h: 170, parts: [{ name: 'body', pivot: [160, 300], box: [30, 60, 300, 310], draw: p => {
        p.part('M70,280 C40,270 44,240 80,236 C140,230 240,236 252,262 C262,290 200,300 150,298 C110,298 80,292 70,280 Z', c.A, 'M70,282 C100,298 200,302 252,270 L262,300 L60,300 Z', sh(c), () => p.line('M80,262 C130,256 200,258 240,266', belly(c), 8, 0.9));
        p.part('M150,244 C140,200 150,150 196,128 C226,116 254,126 262,146 C268,164 254,176 236,170 C212,162 196,176 194,206 C192,224 196,240 200,250 Z', c.A, 'M196,206 C196,176 212,162 236,170 C254,176 268,164 262,146 L276,150 L276,260 L200,252 Z', sh(c), () => p.line('M176,236 C170,200 180,160 214,140', belly(c), 9, 0.9));
        p.part('M226,124 C244,104 286,108 296,128 C300,140 290,152 270,154 C250,156 232,150 226,140 Z', c.A, 'M232,146 C250,156 280,156 296,140 L296,160 L230,160 Z', sh(c));
        ceye(p, 262, 128, 9, '#e0c020', true);
        p.line('M296,138 L314,134 M314,134 l6,-6 M314,134 l6,5', c.C, 2.4);
        for (let i = 0; i < 5; i++) p.line(`M${90 + i * 32},244 l10,8`, darker(c.a, 0.3), 2, 0.7);
      } }] };
    }
    case 'boar': {
      return { h: 190, parts: [{ name: 'body', pivot: [160, 300], box: [20, 40, 320, 310], draw: p => {
        p.limb(92, 246, 88, 292, 30, 24, sh(c), darker(c.a, 0.2)); p.limb(214, 246, 220, 292, 28, 22, sh(c), darker(c.a, 0.2));
        p.part('M56,214 C52,160 104,128 170,130 C230,132 266,160 268,208 C270,250 236,270 170,270 C100,270 60,258 56,214 Z', c.A, 'M58,222 C70,260 110,270 170,270 C236,270 270,250 268,208 L276,280 L50,280 Z', sh(c), () => p.fill('M110,250 C140,236 210,234 240,248 C226,266 196,270 170,270 C140,270 120,264 110,250 Z', belly(c)));
        // mane
        p.part('M70,170 L80,122 L98,150 L110,104 L126,140 L144,96 L156,136 L178,100 L186,138 L206,112 L206,150 C170,140 110,146 70,170 Z', c.a, null);
        p.limb(108, 250, 106, 294, 30, 26, c.A, sh(c)); p.limb(232, 248, 240, 292, 28, 24, c.A, sh(c));
        for (const x of [106, 240]) p.part(`M${x - 14},288 L${x + 14},288 L${x + 12},300 L${x - 12},300 Z`, '#3a2a22', null, undefined, undefined, 2);
        // head & snout
        p.part('M220,150 C246,140 280,150 292,178 L310,190 Q316,206 302,212 C280,220 250,222 230,212 C214,202 208,170 220,150 Z', c.A, 'M222,206 C246,222 284,220 302,212 L304,226 L220,226 Z', sh(c));
        p.part('M290,184 Q312,182 316,198 Q314,214 296,214 Q284,206 290,184 Z', belly(c), null, undefined, () => { p.ellipse(302, 196, 3, 5, OL, false); p.ellipse(310, 198, 2.5, 4.5, OL, false); });
        p.part('M280,210 C292,206 304,190 300,168 C310,186 308,210 290,220 Z', c.C, 'M296,178 C306,192 304,210 290,220 L292,206 Z', darker(c.C, 0.18));
        p.part('M226,144 L218,116 L244,140 Z', c.a);
        ceye(p, 256, 170, 8, '#2a1a12', true);
      } }] };
    }
    case 'bat': {
      const wing = (dir: number): Part => ({ name: dir < 0 ? 'wingB' : 'wingF', pivot: [dir < 0 ? 150 : 176, 178], box: [-20, 40, 340, 300], draw: p => {
        const sx = dir < 0 ? 150 : 176, s = dir < 0 ? -1 : 1;
        const d = `M${sx},170 C${sx + s * 40},120 ${sx + s * 100},100 ${sx + s * 140},110 L${sx + s * 128},150 C${sx + s * 110},140 ${sx + s * 100},150 ${sx + s * 96},170 C${sx + s * 80},160 ${sx + s * 64},166 ${sx + s * 58},184 C${sx + s * 44},176 ${sx + s * 28},180 ${sx + s * 20},196 Z`;
        p.part(d, dir < 0 ? c.a : c.A, null, undefined, () => p.line(`M${sx},172 L${sx + s * 128},150 M${sx},172 L${sx + s * 96},170 M${sx},172 L${sx + s * 58},184`, darker(c.a, 0.35), 2));
      } });
      return { h: 150, fly: 90, parts: [wing(-1), { name: 'body', pivot: [160, 300], box: [80, 60, 260, 300], draw: p => {
        p.part('M124,150 L118,108 L144,132 Z M188,132 L206,106 L204,150 Z', c.A, 'M128,140 L122,116 L138,132 Z M192,132 L202,114 L200,144 Z', c.B);
        p.part('M118,176 C116,140 136,122 162,122 C190,122 210,140 208,176 C206,208 188,226 162,226 C136,226 120,208 118,176 Z', c.A, 'M120,186 C126,214 144,226 162,226 C188,226 206,208 208,176 L214,230 L114,230 Z', sh(c), () => p.fill('M140,190 C150,180 180,180 190,190 C188,212 176,222 164,222 C150,222 142,210 140,190 Z', belly(c)));
        ceye(p, 148, 160, 10, '#c03050', true); ceye(p, 182, 158, 9, '#c03050', true);
        p.part('M154,190 L158,202 L162,190 Z M170,190 L174,202 L178,190 Z', c.C, null, undefined, undefined, 1.6);
      } }, wing(1)] };
    }
    case 'bird': {
      const wing = (back: boolean): Part => ({ name: back ? 'wingB' : 'wingF', pivot: [150, 180], box: [0, 0, 320, 300], draw: p => {
        const col = back ? c.a : c.A, lift = back ? -22 : 0;
        let d = `M150,176 C120,${120 + lift} 80,${70 + lift} 30,${60 + lift}`;
        for (let i = 0; i < 5; i++) d += ` L${44 + i * 22},${78 + lift + i * 18} L${40 + i * 24},${88 + lift + i * 20}`;
        d += ' L150,212 Z';
        p.part(d, col, `M30,${60 + lift} L150,176 L150,186 L40,${84 + lift} Z`, back ? darker(c.a, 0.2) : sh(c));
      } });
      return { h: 210, parts: [wing(true), { name: 'body', pivot: [160, 300], box: [60, 40, 320, 310], draw: p => {
        p.line('M150,250 L144,292 M176,250 L182,292', '#c89a40', 6); p.line('M150,250 L144,292 M176,250 L182,292', OL, 1.2, 0.6);
        p.line('M130,294 L160,294 M168,294 L198,294', '#c89a40', 5);
        p.part('M100,204 C96,170 120,146 160,146 C200,146 222,170 220,204 C218,240 196,258 162,258 C126,258 104,238 100,204 Z', c.A, 'M104,214 C114,246 136,258 162,258 C196,258 218,240 220,204 L226,262 L96,262 Z', sh(c), () => p.fill('M150,170 C180,166 214,180 214,206 C212,236 196,252 168,254 C160,230 152,200 150,170 Z', belly(c)));
        p.part('M74,214 L104,204 L110,236 L70,250 Z', c.a);
        p.part('M178,148 C178,120 196,104 220,104 C244,104 258,120 258,140 C258,160 244,170 224,170 C204,170 186,166 178,148 Z', c.A, 'M182,156 C196,170 240,172 258,150 L262,176 L178,176 Z', sh(c));
        p.part('M252,128 L292,136 L254,148 Z', c.C, 'M252,140 L292,136 L254,148 Z', darker(c.C, 0.2), undefined, 2);
        ceye(p, 230, 132, 9, '#e0a020', true);
        p.part('M196,108 L180,84 L212,104 Z', c.a);
      } }, wing(false)] };
    }
    case 'lizard': {
      return { h: 140, parts: [
        { name: 'tail', pivot: [110, 262], box: [0, 160, 140, 310], draw: p => p.part('M112,250 C80,250 50,262 24,286 C50,278 84,274 114,276 Z', c.A, 'M24,286 C50,278 84,274 114,276 L114,268 C84,268 52,272 24,286 Z', sh(c)) },
        { name: 'body', pivot: [160, 300], box: [60, 120, 320, 310], draw: p => {
          p.limb(124, 262, 108, 294, 22, 16, sh(c), darker(c.a, 0.2)); p.limb(214, 258, 230, 290, 20, 14, sh(c), darker(c.a, 0.2));
          p.part('M100,262 C100,232 140,220 180,222 C220,224 246,236 248,256 C250,280 210,284 170,284 C130,284 100,284 100,262 Z', c.A, 'M100,268 C120,286 220,288 248,262 L252,290 L96,290 Z', sh(c), () => {
            p.fill('M120,274 C150,264 210,264 236,272 C220,284 150,286 120,274 Z', belly(c));
            for (const [x, y] of [[130, 236], [164, 230], [198, 234], [226, 244]] as const) p.ellipse(x, y, 7, 5, c.C, false);
          });
          p.limb(136, 268, 140, 296, 22, 16, c.A, sh(c)); p.limb(228, 264, 252, 292, 20, 14, c.A, sh(c));
          p.part('M232,230 C240,206 280,198 304,214 C318,224 316,250 296,256 C274,262 246,258 234,250 Z', c.A, 'M236,250 C256,262 296,262 312,244 L316,264 L230,264 Z', sh(c));
          ceye(p, 274, 222, 10); p.line('M286,246 Q298,250 310,244', OL, 2);
          if (c.C === '#ffd040' && c.A === '#d84a2a') p.part('M236,214 L240,186 L252,206 L262,180 L268,204 L280,184 L280,206 Z', '#ffb040', null);
        } },
      ] };
    }
    case 'beetle': {
      return { h: 160, parts: [{ name: 'body', pivot: [160, 300], box: [40, 60, 320, 310], draw: p => {
        for (const [x, dx] of [[110, -10], [160, 0], [208, 12]] as const) p.line(`M${x},262 L${x + dx - 6},296 L${x + dx + 6},296`, OL, 7), p.line(`M${x},262 L${x + dx - 6},296`, c.a, 3.5);
        p.part('M226,230 C230,206 256,196 280,204 C300,212 304,236 292,252 C278,268 246,268 232,256 Z', c.A, 'M232,252 C250,268 282,266 296,248 L300,270 L226,270 Z', sh(c));
        p.part('M270,206 C280,170 300,150 318,150 C306,166 298,186 292,212 Z', c.W || c.C, null);
        ceye(p, 270, 226, 8, '#1b1426');
        p.part('M70,246 C66,184 116,148 170,148 C224,148 250,186 246,240 C244,270 210,280 160,280 C110,280 72,276 70,246 Z', c.B, 'M74,252 C90,276 120,280 160,280 C210,280 244,270 246,240 L250,284 L66,284 Z', bellyS(c), () => {
          p.line('M168,150 L160,280', darker(c.b || c.B, 0.35), 3);
          for (const [x, y] of [[120, 190], [200, 186], [136, 236], [204, 232]] as const) p.part(`M${x},${y - 18} L${x + 14},${y} L${x},${y + 18} L${x - 14},${y} Z`, c.C, null, undefined, undefined, 1.6);
          p.line('M100,180 C120,160 150,154 170,156', '#ffffff', 4, 0.5);
        });
      } }] };
    }
    case 'golem': {
      return { h: 260, parts: [{ name: 'body', pivot: [160, 300], box: [10, 0, 320, 310], draw: p => {
        const rock = (d: string, shadeD: string) => p.part(d, c.A, shadeD, c.a, () => p.line(d.replace(/Z/g, ''), lighter(c.A, 0.2), 1.6, 0.3));
        rock('M104,232 L92,296 L140,296 L146,238 Z', 'M126,236 L146,238 L140,296 L122,296 Z'); rock('M178,238 L182,296 L230,296 L214,232 Z', 'M200,236 L214,232 L230,296 L206,296 Z');
        rock('M54,120 L22,206 L44,244 L82,236 L92,140 Z', 'M70,124 L92,140 L82,236 L62,240 Z');
        p.part('M80,110 C80,70 120,56 162,56 C210,56 244,74 246,116 L240,236 C210,256 116,256 86,236 Z', c.A, 'M190,60 C230,64 246,84 246,116 L240,236 C222,248 200,252 178,254 C196,200 200,120 190,60 Z', c.a, () => {
          p.line('M110,130 L140,150 L130,190 M200,120 L220,170 M150,220 L190,210', c.B, 3);
          p.ellipse(164, 160, 24, 24, p.radial(164, 160, 30, [[0, '#ffffff'], [0.35, c.C], [1, darker(c.C, 0.5)]]), true, 0, 2.4);
        });
        p.part('M130,64 C130,34 150,22 172,22 C196,22 212,36 212,62 C212,80 196,90 172,90 C150,90 130,82 130,64 Z', c.A, 'M182,24 C204,28 214,42 212,64 C210,80 196,90 178,90 Z', c.a);
        const f = c.F || '#ffe060';
        p.part('M160,52 L178,48 L176,58 L160,60 Z M188,48 L204,46 L202,56 L188,58 Z', f, null, undefined, undefined, 1.6);
        rock('M244,118 L286,190 L276,250 L236,244 L228,150 Z', 'M260,140 L286,190 L276,250 L256,248 Z');
        for (const [x, y] of [[40, 238], [270, 250]] as const) p.ellipse(x + 10, y, 22, 16, c.a);
      } }] };
    }
    case 'bear': {
      return { h: 230, parts: [{ name: 'body', pivot: [160, 300], box: [20, 20, 320, 310], draw: p => {
        p.limb(88, 220, 80, 292, 42, 34, sh(c), darker(c.a, 0.2)); p.limb(214, 226, 222, 292, 40, 32, sh(c), darker(c.a, 0.2));
        p.part('M50,200 C40,130 100,92 170,94 C236,96 276,134 270,196 C266,250 226,266 160,266 C96,266 56,250 50,200 Z', c.A, 'M52,208 C64,252 100,266 160,266 C226,266 266,250 270,196 L278,276 L44,276 Z', sh(c), () => {
          p.fill('M140,170 C170,150 230,156 250,190 C246,236 216,256 176,256 C150,236 140,206 140,170 Z', belly(c));
          if (c.B === '#e0d070' || c.B === '#8a6aff') p.line('M80,140 L104,160 L92,176 L118,196 M120,118 L140,136 L128,150 L150,166', c.B, 5);
        });
        p.limb(108, 224, 112, 292, 42, 36, c.A, sh(c)); p.limb(236, 222, 248, 290, 40, 34, c.A, sh(c));
        for (const x of [112, 248]) { p.part(`M${x - 20},284 L${x + 22},284 L${x + 20},300 L${x - 20},300 Z`, darker(c.a, 0.2), null, undefined, undefined, 2); p.line(`M${x - 8},300 l-2,6 M${x + 2},300 l0,6 M${x + 12},300 l2,6`, c.C, 3); }
        // head
        p.ellipse(218, 92, 18, 16, c.A); p.ellipse(276, 96, 16, 14, c.a);
        p.part('M206,120 C204,84 230,66 254,68 C284,70 300,92 300,118 L318,132 Q322,150 304,154 C286,162 250,164 230,156 C212,148 206,136 206,120 Z', c.A, 'M210,140 C224,158 270,164 304,154 L306,172 L206,172 Z', sh(c));
        p.part('M286,128 Q318,126 320,142 Q316,154 300,154 Q284,150 286,128 Z', belly(c), null, undefined, () => p.ellipse(312, 134, 6, 4.5, OL, false));
        ceye(p, 254, 110, 9, '#2a1a12', true);
        p.part('M288,152 L294,164 L300,152 Z', c.C, null, undefined, undefined, 1.6);
      } }] };
    }
    case 'wisp': {
      return { h: 170, fly: 70, parts: [{ name: 'body', pivot: [160, 300], box: [40, 20, 300, 310], draw: p => {
        const glow = p.radial(170, 190, 120, [[0, c.B + 'cc'], [0.5, c.A + '55'], [1, c.A + '00']]);
        p.ellipse(170, 190, 120, 110, glow, false);
        p.part('M170,70 C150,110 110,130 106,190 C102,246 134,276 170,276 C210,276 240,246 236,196 C232,150 206,132 200,96 C192,120 184,124 176,108 C180,96 178,82 170,70 Z',
          p.linear(170, 70, 170, 276, [[0, c.B], [0.5, c.A], [1, c.a]]), 'M200,150 C230,170 240,210 230,240 C220,264 196,276 170,276 C210,250 220,200 200,150 Z', c.a + 'aa');
        p.part('M130,250 C110,262 92,272 72,272 C92,262 104,250 116,236 Z M210,258 C230,270 248,276 268,274 C250,264 236,252 226,238 Z', c.A, null, undefined, undefined, 2);
        p.ellipse(150, 196, 9, 13, '#1b1426', false); p.ellipse(194, 194, 8, 12, '#1b1426', false);
        p.ellipse(148, 190, 3, 3, c.C, false); p.ellipse(192, 188, 3, 3, c.C, false);
        p.line('M160,226 Q172,234 184,226', '#1b1426', 3);
      } }] };
    }
    case 'tanuki': {
      return { h: 180, parts: [
        { name: 'tail', pivot: [100, 250], box: [0, 150, 140, 310], draw: p => p.part('M104,246 C70,252 40,240 34,206 C30,184 46,170 64,176 C60,196 70,214 104,226 Z', c.A, null, undefined, () => { p.line('M38,214 C56,220 70,222 86,220 M36,196 C50,204 62,206 74,204', c.a, 8); }) },
        { name: 'body', pivot: [160, 300], box: [60, 40, 300, 310], draw: p => {
          p.part('M96,240 C90,180 124,146 170,146 C216,146 246,180 242,240 C240,280 210,298 170,298 C128,298 100,282 96,240 Z', c.A, 'M100,250 C110,286 140,298 170,298 C210,298 240,280 242,240 L250,300 L92,300 Z', sh(c), () => p.ellipse(176, 246, 46, 44, belly(c), false));
          for (const x of [130, 214]) p.part(`M${x - 18},288 Q${x},278 ${x + 18},288 Q${x + 18},302 ${x},302 Q${x - 18},302 ${x - 18},288 Z`, sh(c), null, undefined, undefined, 2);
          p.ellipse(132, 70, 16, 18, c.A); p.ellipse(210, 70, 16, 18, c.a);
          p.part('M112,118 C112,80 140,62 172,62 C206,62 232,82 232,118 C232,150 206,166 172,166 C138,166 112,152 112,118 Z', c.A, 'M118,132 C130,156 150,166 172,166 C206,166 232,150 232,118 L240,170 L110,170 Z', sh(c));
          p.part('M124,112 C134,96 160,98 166,114 C170,128 160,136 146,134 C132,132 122,126 124,112 Z M178,112 C186,96 212,96 220,112 C224,126 212,134 198,134 C186,132 176,126 178,112 Z', darker(c.a, 0.35), null, undefined, undefined, 0);
          ceye(p, 148, 116, 9); ceye(p, 198, 114, 8);
          p.part('M160,140 Q172,136 184,140 Q180,150 172,152 Q164,150 160,140 Z', '#2a1a22', null, undefined, undefined, 1.4);
          p.part('M150,60 C160,36 186,26 204,34 C190,40 180,54 176,70 Z', '#5ab050', 'M176,70 C182,50 192,40 204,34 C196,50 188,62 176,70 Z', '#3a8a34', () => p.line('M154,58 C170,46 186,38 202,35', '#2a6a2a', 1.6));
          p.ellipse(196, 196, 8, 8, c.C, true, 0, 1.6);
        } },
      ] };
    }
    case 'hare': {
      return { h: 220, parts: [{ name: 'body', pivot: [160, 300], box: [40, 0, 300, 310], draw: p => {
        p.ellipse(90, 250, 22, 20, c.W || c.B);
        p.part('M100,250 C96,196 130,166 172,166 C214,166 236,200 232,250 C230,286 202,298 166,298 C128,298 102,286 100,250 Z', c.A, 'M104,258 C114,288 140,298 166,298 C202,298 230,286 232,250 L240,300 L96,300 Z', sh(c), () => p.fill('M150,240 C170,224 214,226 226,250 C220,282 196,294 172,294 C156,280 150,262 150,240 Z', belly(c)));
        p.part('M120,286 C122,270 158,266 176,280 C178,294 160,300 136,300 C124,300 118,296 120,286 Z', c.A);
        p.part('M168,120 C166,40 176,10 192,12 C206,16 206,60 196,126 Z', c.A, 'M180,26 C190,24 196,50 190,110 L184,110 C186,70 186,40 180,26 Z', c.C + '88');
        p.part('M196,122 C206,48 224,22 238,28 C250,36 240,80 218,132 Z', c.a, 'M212,90 C222,60 232,40 238,34 C238,60 228,90 218,118 Z', c.C + '66');
        p.part('M160,150 C160,118 184,104 208,106 C236,108 252,128 250,152 C248,176 228,188 204,188 C180,188 160,176 160,150 Z', c.A, 'M164,164 C176,184 208,192 250,160 L252,196 L160,196 Z', sh(c));
        p.part('M196,112 Q202,100 210,112 Q202,122 196,112 Z', c.C, null, undefined, undefined, 1.6);
        ceye(p, 214, 142, 10, darker(c.C, 0.2));
        p.part('M240,158 L248,158 L244,164 Z', '#e080a0', null, undefined, undefined, 1.4);
      } }] };
    }
    case 'serpent': {
      return { h: 200, fly: 40, parts: [{ name: 'body', pivot: [160, 300], box: [10, 20, 320, 310], draw: p => {
        const d = 'M40,250 C70,200 120,280 160,240 C200,200 170,140 210,110 C236,92 270,100 286,120 L274,142 C260,126 238,124 222,140 C198,166 230,230 176,268 C130,300 80,240 56,272 Z';
        p.part(d, c.A, 'M56,272 C80,240 130,300 176,268 C230,230 198,166 222,140 L232,150 C214,176 244,234 184,278 C130,312 84,256 60,280 Z', sh(c), () => {
          for (const [x, y] of [[96, 252], [150, 248], [196, 196], [206, 150]] as const) p.ellipse(x, y, 6, 6, p.radial(x, y, 8, [[0, '#ffffff'], [1, c.C]]), false);
        });
        p.part('M150,224 L136,196 L170,214 Z M198,176 L186,148 L214,164 Z', c.B, null, undefined, undefined, 2);
        p.part('M266,104 C286,92 314,100 318,120 C320,138 300,146 280,142 C268,138 262,126 266,104 Z', c.A, 'M272,138 C290,146 312,140 318,124 L322,150 L268,150 Z', sh(c));
        ceye(p, 292, 114, 8, c.C, true);
        p.line('M318,130 L304,134', OL, 2);
      } }] };
    }
    default: { // training dummy
      return { h: 210, parts: [{ name: 'body', pivot: [160, 300], box: [40, 40, 280, 310], draw: p => {
        p.part('M152,140 L168,140 L172,298 L148,298 Z', '#8a5a34', 'M160,140 L168,140 L172,298 L160,298 Z', '#6a4024');
        p.part('M86,150 L234,144 L234,160 L86,166 Z', '#8a5a34', 'M86,158 L234,152 L234,160 L86,166 Z', '#6a4024');
        p.part('M110,170 C108,150 130,140 160,140 C190,140 212,150 210,170 L204,244 C196,262 124,262 116,244 Z', c.A, 'M180,142 C200,146 212,156 210,170 L204,244 C200,252 190,256 178,258 C190,210 190,170 180,142 Z', c.a, () => {
          for (let y = 160; y < 256; y += 14) p.line(`M110,${y} Q160,${y + 6} 210,${y}`, c.a, 1.6, 0.7);
          p.ellipse(160, 200, 26, 26, '#f4ecd8', true, 0, 2); p.ellipse(160, 200, 17, 17, c.C, true, 0, 2); p.ellipse(160, 200, 7, 7, '#f4ecd8', false);
        });
        p.part('M130,100 C130,70 146,56 162,56 C180,56 194,70 194,100 C194,124 180,138 162,138 C144,138 130,124 130,100 Z', c.A, 'M178,60 C190,70 194,84 194,100 C194,124 180,138 166,138 C178,112 180,84 178,60 Z', c.a);
        p.line('M150,92 L158,100 M158,92 L150,100 M170,92 L178,100 M178,92 L170,100', OL, 2.6);
        for (const y of [160, 236]) p.line(`M110,${y} L210,${y - 4}`, '#8a5a34', 4);
      } }] };
    }
  }
}

// ---------------------------------------------------------------- drawing
export type CAct = 'idle' | 'attack' | 'hurt' | 'ko' | 'cast';
export interface CPose { x: number; y: number; rot: number; squash: number; t: number; wing: number; tail: number }
export const restCPose = (): CPose => ({ x: 0, y: 0, rot: 0, squash: 0, t: 0, wing: 0, tail: 0 });

export class CreatureArt {
  readonly body: Body;
  private baked = new Map<string, Sprite>();
  private scale = 0;
  constructor(readonly species: string) {
    const c = CPAL[species] || CPAL.dummy!;
    this.body = bodyOf(species, c);
  }
  /** How tall it stands, in art units (bosses are scaled up by the battle). */
  get height() { return this.body.h; }
  get flies() { return this.body.fly || 0; }
  private sprite(pt: Part, s: number) {
    if (Math.abs(s - this.scale) > 0.001) { this.baked.clear(); this.scale = s; }
    let sp = this.baked.get(pt.name);
    if (!sp) { const [x0, y0, x1, y1] = pt.box; sp = bake(x0, y0, x1, y1, s, p => pt.draw(p)); this.baked.set(pt.name, sp); }
    return sp;
  }
  /** Feet at (x, y); `k` = screen units per art unit. Wings flap and tails sway with `q.wing` / `q.tail` (degrees). */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, q: CPose, flip = false) {
    const m = ctx.getTransform(), cur: Mat = [m.a, m.b, m.c, m.d, m.e, m.f];
    const lift = this.flies ? -this.flies : 0;
    const base = mul(cur, mul(tr(x, y), mul(sc(flip ? -k : k, k), tr(-160, -300 + lift))));
    const s = Math.max(0.05, Math.round(k * Math.hypot(cur[0], cur[1]) * 20) / 20);
    let root = mul(tr(q.x, q.y), rotAt(q.rot, 160, 300));
    if (q.squash) root = mul(root, mul(tr(160, 300), mul(sc(1 + q.squash * 0.5, 1 - q.squash), tr(-160, -300))));
    ctx.save();
    for (const pt of this.body.parts) {
      const ang = pt.name.startsWith('wing') ? (pt.name === 'wingB' ? -q.wing : q.wing) : pt.name === 'tail' ? q.tail : 0;
      stamp(ctx, this.sprite(pt, s), base, ang ? mul(root, rotAt(ang, pt.pivot[0], pt.pivot[1])) : root);
    }
    ctx.restore();
  }
  portrait(size: number) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d')!, k = size / (this.body.h * 1.15);
    ctx.translate(size / 2 - 20 * k, size * 0.95 + this.flies * k);
    this.draw(ctx, 0, 0, k, restCPose());
    return c;
  }
}
const cache = new Map<string, CreatureArt>();
export function creatureArt(species: string) {
  let a = cache.get(species);
  if (!a) { a = new CreatureArt(species); cache.set(species, a); }
  return a;
}

