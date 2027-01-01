// ============================================================
// Small line icons for menus and text, drawn in the text's own colour (instead of emoji,
// which look different on every device). 16 x 16 grid.
// ============================================================
const P: Record<string, string> = {
  sword: '<path d="M13.5 2.5 6 10M11 2.5h2.5V5M4.5 8.5l3 3M3 13l2.5-2.5"/>',
  swords: '<path d="M13.5 2.5 5.5 10.5M11 2.5h2.5V5M2.5 2.5l8 8M5 2.5H2.5V5M3.5 9.5l3 3M12.5 9.5l-3 3M2.5 13.5l2-2M13.5 13.5l-2-2"/>',
  scroll: '<path d="M4 3h8.5a1.5 1.5 0 0 1 0 3H12v6.5a1.5 1.5 0 0 1-1.5 1.5H3.5A1.5 1.5 0 0 1 2 12.5V12h8M4 3a1.5 1.5 0 0 0-1.5 1.5V12M6 7h4M6 9.5h3"/>',
  paw: '<circle cx="4" cy="7" r="1.4"/><circle cx="6.6" cy="4" r="1.4"/><circle cx="9.4" cy="4" r="1.4"/><circle cx="12" cy="7" r="1.4"/><path d="M8 8c-2.2 0-4 2.4-4 4 0 1 .8 1.5 1.8 1.5.8 0 1.4-.5 2.2-.5s1.4.5 2.2.5c1 0 1.8-.5 1.8-1.5 0-1.6-1.8-4-4-4Z"/>',
  oni: '<path d="M3 3.5 4.8 6M13 3.5 11.2 6M8 5.5c-3 0-4.5 2-4.5 4.5 0 2.2 2 3.5 4.5 3.5s4.5-1.3 4.5-3.5c0-2.5-1.5-4.5-4.5-4.5ZM5.8 9l1.4.6M10.2 9l-1.4.6M6.5 11.5h3"/>',
  peak: '<path d="M1.5 13.5 6 5l2.5 4L10.5 6l4 7.5ZM4.6 7.7 6 9l1.3-1.2"/>',
  moon: '<path d="M10.5 2.5a5.5 5.5 0 1 0 3 9.6A4.5 4.5 0 0 1 10.5 2.5Z"/>',
  check: '<path d="m3 8.5 3 3 7-7"/>',
  star: '<path d="m8 2 1.8 3.9 4.2.5-3.1 2.9.8 4.2L8 11.4l-3.7 2.1.8-4.2L2 6.4l4.2-.5Z" fill="currentColor"/>',
  sliders: '<path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/><circle cx="5.5" cy="4.5" r="1.4" fill="currentColor"/><circle cx="10.5" cy="8" r="1.4" fill="currentColor"/><circle cx="7" cy="11.5" r="1.4" fill="currentColor"/>',
  dice: '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><circle cx="5.5" cy="5.5" r=".9" fill="currentColor"/><circle cx="10.5" cy="10.5" r=".9" fill="currentColor"/><circle cx="8" cy="8" r=".9" fill="currentColor"/><circle cx="10.5" cy="5.5" r=".9" fill="currentColor"/><circle cx="5.5" cy="10.5" r=".9" fill="currentColor"/>',
  left: '<path d="M10 3 5 8l5 5"/>',
  right: '<path d="m6 3 5 5-5 5"/>',
  down: '<path d="m3.5 6 4.5 4.5L12.5 6"/>',
  skip: '<path d="m3 3.5 4.5 4.5L3 12.5M8.5 3.5 13 8l-4.5 4.5"/>',
  warn: '<path d="M8 2.5 14 13H2ZM8 6.5v3M8 11.2v.3"/>',
  spark: '<path d="M8 1.5c.5 3.5 1 4 6.5 6.5-5.5 2.5-6 3-6.5 6.5-.5-3.5-1-4-6.5-6.5C7 5.5 7.5 5 8 1.5Z" fill="currentColor"/>',
  drop: '<path d="M8 2c2.5 3.2 4.5 5.6 4.5 8a4.5 4.5 0 0 1-9 0C3.5 7.6 5.5 5.2 8 2Z"/>',
  bolt: '<path d="M9.5 1.5 3.5 9h4l-1 5.5 6-7.5h-4Z"/>',
  rock: '<path d="M2 12.5 4 6l4-3 4.5 2.5 1.5 7ZM4 6l3.5 2.5L8 3M7.5 8.5l6.5 4"/>',
  flame: '<path d="M8 14.5c-2.8 0-4.5-1.9-4.5-4.2C3.5 7 6.5 5.5 6.5 2c2.5 1.5 3.4 3.7 3 5.6.8-.3 1.4-1 1.6-1.9 1.2 1.3 1.9 2.8 1.9 4.6 0 2.3-2.2 4.2-5 4.2Z"/>',
  volcano: '<path d="M1.5 14 5.5 6h5l4 8ZM6.5 6 6 3.5M9.5 6l.8-2.5M8 6V2.5"/>',
  medal: '<path d="M5.5 1.5 8 6l2.5-4.5M4 1.5h3M9 1.5h3"/><circle cx="8" cy="10" r="4"/><path d="m8 8 .7 1.4 1.5.2-1.1 1 .3 1.5L8 11.4l-1.4.7.3-1.5-1.1-1 1.5-.2Z" fill="currentColor"/>',
  map: '<path d="M1.5 4 5.5 2.5l5 1.5 4-1.5V12l-4 1.5-5-1.5-4 1.5ZM5.5 2.5V12M10.5 4v9.5"/>',
  swirl: '<path d="M8.2 8.2a.9.9 0 1 0-1.4-.9 2.3 2.3 0 1 0 3.9-1.4 3.8 3.8 0 1 0-6.1 3.9 5.3 5.3 0 1 0 6.6-8"/>',
  people: '<circle cx="5.5" cy="5" r="2.2"/><path d="M1.5 13.5c0-2.6 1.8-4.2 4-4.2s4 1.6 4 4.2"/><circle cx="11.2" cy="5.5" r="1.8"/><path d="M10.5 9.4c2.3-.3 4 1.2 4 3.6"/>',
  gear: '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/>',
  x: '<path d="m4 4 8 8M12 4l-8 8"/>',
  up: '<path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/>',
  hourglass: '<path d="M4 2h8M4 14h8M5 2c0 3 3 4 3 6s-3 3-3 6M11 2c0 3-3 4-3 6s3 3 3 6"/>',
};

/** An inline icon, `size` px, in the current text colour. */
export function gl(name: keyof typeof P | string, size = 15, cls = '') {
  const body = P[name] || P.spark!;
  return `<svg class="gl ${cls}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
export const GLYPHS = Object.keys(P);
