// ============================================================
// Menu icons (elements, items, badges) as small vector drawings: sharp at any size.
// Drawn on a 32 x 32 grid with the same dark outline as the characters.
// ============================================================
const OL = '#1e1620';
const g = (id: string, a: string, b: string) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const r = (id: string, a: string, b: string, cx = 0.4, cy = 0.35) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
const shine = (x: number, y: number, w: number, h: number) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="#fff" opacity=".55"/>`;
const S = `stroke="${OL}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`;

// each icon: [gradient defs (with #ID placeholders), body]
const ICONS: Record<string, [string, string]> = {
  fire: [g('A', '#ffe06a', '#ff5a1a') + g('B', '#fff6c0', '#ffb03a'),
    `<path d="M16 3c2 5 8 8 8 15a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2 4 0-4 0-8 2-11z" fill="url(#A)" ${S}/><path d="M16 15c2 3 4 4 4 7a4 4 0 0 1-8 0c0-2 2-4 4-7z" fill="url(#B)"/>`],
  water: [g('A', '#9adfff', '#2a7ad8'),
    `<path d="M16 3c3 6 9 11 9 17a9 9 0 0 1-18 0c0-6 6-11 9-17z" fill="url(#A)" ${S}/>${shine(12, 18, 2, 4)}`],
  wind: [g('A', '#d8ffe8', '#3aa070'),
    `<path d="M4 11h14a4 4 0 1 0-4-4M4 17h20a4 4 0 1 1-4 4M4 23h10" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/><path d="M4 11h14a4 4 0 1 0-4-4M4 17h20a4 4 0 1 1-4 4M4 23h10" fill="none" stroke="url(#A)" stroke-width="2.6" stroke-linecap="round"/>`],
  earth: [g('A', '#e8c890', '#8a6438'),
    `<path d="M3 26l6-12 5 6 5-11 10 17z" fill="url(#A)" ${S}/><path d="M14 20l5-11 3 5-3 1z" fill="#fff" opacity=".35"/>`],
  lightning: [g('A', '#fffbd0', '#f0b820'),
    `<path d="M19 2L7 18h7l-3 12 14-17h-8z" fill="url(#A)" ${S}/>`],
  shadow: [r('A', '#c0a0ff', '#3a1a6a'),
    `<path d="M16 4c7 0 11 5 11 11v12l-3-3-3 3-3-3-3 3-3-3-3 3-3-3V15C5 9 9 4 16 4z" fill="url(#A)" ${S}/><circle cx="12" cy="14" r="2.2" fill="#fff"/><circle cx="20" cy="14" r="2.2" fill="#fff"/>`],
  iron: [g('A', '#ffffff', '#6a7080'),
    `<path d="M16 3l11 4v8c0 7-5 12-11 14C10 27 5 22 5 15V7z" fill="url(#A)" ${S}/><path d="M16 7l7 3v5c0 5-3 8-7 10z" fill="#000" opacity=".12"/>`],
  lotus: [r('A', '#ffb0bc', '#a01030', 0.5, 0.3),
    `<path d="M16 5c3 4 4 8 3 13l-3 3-3-3c-1-5 0-9 3-13z" fill="url(#A)" ${S}/><path d="M6 11c5 1 8 4 9 9l-2 4c-5-2-8-7-7-13zM26 11c-5 1-8 4-9 9l2 4c5-2 8-7 7-13z" fill="url(#A)" ${S}/><path d="M5 24c4 3 18 3 22 0" fill="none" ${S}/>`],
  bond: [g('A', '#c8fff0', '#2a8a7a'),
    `<path d="M16 27C8 21 4 16 4 11a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 5-4 10-12 16z" fill="url(#A)" ${S}/><path d="M11 13l3 3 3-5 3 5 2-2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`],
  none: [g('A', '#ffffff', '#a8a8c0'),
    `<circle cx="16" cy="16" r="11" fill="url(#A)" ${S}/><path d="M12.5 12.5a3.5 3.5 0 1 1 5 3.2c-1 .6-1.5 1.2-1.5 2.6" fill="none" stroke="${OL}" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="22.5" r="1.4" fill="${OL}"/>`],
  pill: [r('A', '#ffb0b0', '#c02a3a'),
    `<circle cx="16" cy="17" r="10" fill="url(#A)" ${S}/>${shine(12.5, 13, 3, 2)}<path d="M11 21c3 2 7 2 10 0" fill="none" stroke="#7a0a1a" stroke-width="1.4" opacity=".5"/>`],
  cpill: [r('A', '#b0e4ff', '#1a6ac8'),
    `<circle cx="16" cy="17" r="10" fill="url(#A)" ${S}/>${shine(12.5, 13, 3, 2)}<path d="M11 21c3 2 7 2 10 0" fill="none" stroke="#0a2a6a" stroke-width="1.4" opacity=".5"/>`],
  tea: [g('A', '#a8e890', '#3a8a3a'),
    `<path d="M12 4c-2 2 2 3 0 5M17 4c-2 2 2 3 0 5" fill="none" stroke="#fff" stroke-width="1.6" opacity=".8" stroke-linecap="round"/><path d="M5 12h20v5c0 6-4 10-10 10S5 23 5 17z" fill="url(#A)" ${S}/><path d="M25 14h2a3 3 0 0 1 0 6h-2.5" fill="none" ${S}/>`],
  ration: [g('A', '#ffffff', '#e0d8c8'),
    `<path d="M16 5c6 0 11 6 11 13H5C5 11 10 5 16 5z" fill="url(#A)" ${S}/><rect x="5" y="17" width="22" height="9" rx="1.5" fill="#2a2a30" ${S}/>${shine(12, 10, 3, 2)}`],
  charm: [g('A', '#fff8e0', '#e8d8b0'),
    `<rect x="9" y="3" width="14" height="26" rx="2" fill="url(#A)" ${S}/><path d="M12 9h8M12 13h8M14 17l4 4M18 17l-4 4M13 25h6" fill="none" stroke="#c0322c" stroke-width="2" stroke-linecap="round"/>`],
  mooncharm: [g('A', '#fff4b0', '#e8b83a'),
    `<rect x="9" y="3" width="14" height="26" rx="2" fill="url(#A)" ${S}/><path d="M18.5 8a5 5 0 1 0 0 8 4 4 0 1 1 0-8z" fill="#3a4aa0"/><path d="M13 22h6M13 25h6" fill="none" stroke="#c0322c" stroke-width="2" stroke-linecap="round"/>`],
  scroll: [g('A', '#fff4d8', '#d8c090'),
    `<rect x="6" y="8" width="20" height="16" fill="url(#A)" ${S}/><rect x="3" y="6" width="5" height="20" rx="2.5" fill="#a0522d" ${S}/><rect x="24" y="6" width="5" height="20" rx="2.5" fill="#a0522d" ${S}/><path d="M11 13h10M11 17h10M11 21h6" stroke="#6a4a2a" stroke-width="1.6" stroke-linecap="round"/>`],
  badge: [g('A', '#fff0a0', '#d0901a') + g('B', '#5a7aff', '#2a3a9a'),
    `<path d="M16 2l12 6v9c0 6-5 11-12 13C9 28 4 23 4 17V8z" fill="url(#A)" ${S}/><path d="M16 7l7 3.5v6c0 4-3 7-7 8.5-4-1.5-7-4.5-7-8.5v-6z" fill="url(#B)"/><path d="M12 15l3 3 5-6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`],
  coin: [r('A', '#fff6c0', '#c88a10'),
    `<circle cx="16" cy="16" r="11" fill="url(#A)" ${S}/><circle cx="16" cy="16" r="7" fill="none" stroke="#a06a08" stroke-width="1.6"/><rect x="14" y="13" width="4" height="6" fill="#a06a08" opacity=".6"/>`],
  paw: [g('A', '#ffe8c8', '#d0a070'),
    `<ellipse cx="16" cy="21" rx="7" ry="6" fill="url(#A)" ${S}/><circle cx="8" cy="13" r="3" fill="url(#A)" ${S}/><circle cx="13" cy="8" r="3" fill="url(#A)" ${S}/><circle cx="19" cy="8" r="3" fill="url(#A)" ${S}/><circle cx="24" cy="13" r="3" fill="url(#A)" ${S}/>`],
  star: [g('A', '#fff8c0', '#f0a820'),
    `<path d="M16 3l3.8 8 8.7 1-6.4 6 1.7 8.7L16 22.4 8.2 26.7 9.9 18 3.5 12l8.7-1z" fill="url(#A)" ${S}/>${shine(13, 12, 2.5, 1.6)}`],
  lock: [g('A', '#ffe08a', '#c8901a'),
    `<path d="M10 14v-3a6 6 0 0 1 12 0v3" fill="none" stroke="${OL}" stroke-width="4.5"/><path d="M10 14v-3a6 6 0 0 1 12 0v3" fill="none" stroke="#b0b4c0" stroke-width="2.4"/><rect x="6" y="14" width="20" height="14" rx="3" fill="url(#A)" ${S}/><path d="M16 19v4" stroke="${OL}" stroke-width="2.4" stroke-linecap="round"/>`],
  crest: [g('A', '#5a7aff', '#1e2a6a'),
    `<path d="M16 2l12 5v9c0 7-5 12-12 14C9 28 4 23 4 16V7z" fill="url(#A)" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 2l12 5v9c0 7-5 12-12 14C9 28 4 23 4 16V7z" fill="none" ${S}/><path d="M20 10a7 7 0 1 0 0 12 5.5 5.5 0 1 1 0-12z" fill="#ffd860"/>`],
};
let seq = 0;
/** An inline vector icon, `size` CSS pixels. */
export function iconSvg(name: string, size = 24, cls = '') {
  const [defs, body] = ICONS[name] || ICONS.none!;
  const id = 'i' + (seq++).toString(36);
  const fix = (s: string) => s.replace(/id="([AB])"/g, `id="${id}$1"`).replace(/url\(#([AB])\)/g, `url(#${id}$1)`);
  return `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><defs>${fix(defs)}</defs>${fix(body)}</svg>`;
}
/** Old call style: scale 3 meant about 27 px. */
export const iconImg = (name: string, scale = 3, cls = '') => iconSvg(name, Math.round(scale * 8), cls);
export const ICON_NAMES = Object.keys(ICONS);
