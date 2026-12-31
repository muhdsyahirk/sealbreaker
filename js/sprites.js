'use strict';
// ============================================================
// Pixel art: layered ninja builder, creatures, icons, portraits
// Templates are fill-only; a 1px outline is generated around every silhouette.
// ============================================================
SB.gfx = (() => {
  const cache = new Map();
  const OUT = '#1b1426';
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  function blank(w, h) { return Array.from({ length: h }, () => new Array(w).fill(null)); }
  function stamp(g, rows, ox = 0, oy = 0, map = null) {
    for (let y = 0; y < rows.length; y++) {
      const r = rows[y];
      for (let x = 0; x < r.length; x++) {
        let ch = r[x]; if (ch === '.' || ch === ' ') continue;
        if (map && map[ch] !== undefined) ch = map[ch];
        const gy = y + oy, gx = x + ox;
        if (gy >= 0 && gy < g.length && gx >= 0 && gx < g[0].length) g[gy][gx] = ch === '_' ? null : ch;
      }
    }
  }
  function outline(g) {
    const h = g.length, w = g[0].length, o = g.map(r => r.slice());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (g[y][x]) continue;
      if ((y > 0 && g[y - 1][x]) || (y < h - 1 && g[y + 1][x]) || (x > 0 && g[y][x - 1]) || (x < w - 1 && g[y][x + 1])) o[y][x] = 'K';
    }
    return o;
  }
  function render(g, pal) {
    const h = g.length, w = g[0].length; const [c, x] = mk(w, h);
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const k = g[y][xx]; if (!k) continue;
      x.fillStyle = k === 'K' ? (pal.K || OUT) : (pal[k] || '#ff00ff'); x.fillRect(xx, y, 1, 1);
    }
    return c;
  }
  function tint(src, color) { // solid silhouette (for hit flashes / shadows)
    const [c, x] = mk(src.width, src.height); x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c;
  }

  // ---------------- palettes ----------------
  const SKINS = [['#ffe3c8', '#f0bfa0'], ['#f7cba3', '#dca27c'], ['#e2a87a', '#c4875c'], ['#b97b4f', '#985f39'], ['#86512f', '#683d22']];
  const HAIRS = {
    black: ['#2b2433', '#17121e'], brown: ['#6e4428', '#4c2d19'], chestnut: ['#9a5a2c', '#74401c'], blond: ['#f2cc66', '#c99b3a'],
    red: ['#d9472b', '#a3301b'], orange: ['#f08a2c', '#c0651a'], silver: ['#d6dbe8', '#a4abc2'], white: ['#f6f6f6', '#c9cad6'],
    blue: ['#3c5fe0', '#2a42a6'], navy: ['#2b3a7a', '#1c2652'], teal: ['#2fb3b0', '#1f807e'], green: ['#3db374', '#2a7f52'],
    pink: ['#f58ab9', '#c4608f'], purple: ['#8250d8', '#5c35a3'],
  };
  const EYES = { brown: '#6a3a1e', black: '#1b1426', blue: '#2f6fe0', green: '#2f9e55', red: '#d0303a', gold: '#e0a020', purple: '#8a4ad8', grey: '#7c8496', teal: '#20a0a0' };
  const CLOTH = {
    navy: ['#33449a', '#243172'], crimson: ['#c0343c', '#8c252c'], forest: ['#3d8048', '#2a5a32'], black: ['#2e2e3c', '#1d1d27'],
    white: ['#ececf2', '#b9b9cc'], orange: ['#e67c2a', '#b25a1c'], teal: ['#2c9690', '#1e6b67'], purple: ['#6e42a8', '#4e2e78'],
    grey: ['#717890', '#53586e'], brown: ['#7e5534', '#5a3c24'], pink: ['#e47eac', '#b0587e'], yellow: ['#e6c444', '#b09628'],
    sky: ['#5eaee6', '#3e80b0'], maroon: ['#702434', '#4e1824'], olive: ['#7a7a3a', '#5a5a28'], tan: ['#c8a878', '#a08458'],
  };

  // ---------------- ninja body (24 wide, placed at +4,+1 in a 32x34 grid) ----------------
  const BODY = [
    '........................',
    '........................',
    '........................',
    '........SSSSSSSS........',
    '......SSSSSSSSSSSS......',
    '.....SSSSSSSSSSSSSS.....',
    '.....SSSSSSSSSSSSSS.....',
    '.....SSSSSSSSSSSSSS.....',
    '.....SSSSSKKSSKKSSS.....',
    '.....SSSSSEWSSEWSSS.....',
    '.....SSSSSEESSEESSS.....',
    '.....sSSSSSSSSSSSSS.....',
    '.....ssSSSSSSSSmSSS.....',
    '......ssSSSSSSSSSS......',
    '........sssSSSSS........',
    '..........sss...........',
    '........OOOOOOOO........',
    '.......OOOOOsOOOOO......',
    '......oOOOOOOOOOOOO.....',
    '......ooOOOOOOOOOOO.....',
    '......ooKOOOOOOOOKSS....',
    '......SSKBBBBBBBBKSS....',
    '........OOOOOOOOOO......',
    '........PPPPPPPPPP......',
    '........PPPP..PPPP......',
    '........PPPP..PPPP......',
    '........ppp....ppp......',
    '........fff....fff......',
    '.......FFFF....FFFF.....',
  ];
  const STYLE_B = [ // lashes + slimmer chin
    '', '', '', '', '', '', '', '',
    '................K.......',
  ];
  const OUTFIT_LAYERS = {
    gi: [],
    vest: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '.........VVVsVVV........', '........VvVVVVVvV.......', '........VVVVVVVVV.......', '.........VVVVVVV........'],
    robe: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '.......OOOOOOOOOOOO.....', '.......OOOOOOOOOOOO.....', '.......oOOOOOOOOOOO.....', '.......ooOOOOOOOOOo.....', '........ffff..ffff......'],
    coat: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '.....ooOOOOOOOOOO.......', '.....oo.................', '....ooo.................', '....oo..................', '...ooo..................'],
    armor: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '......TTOOOOOOOOTT......', '.....TTtOOOOOOOOtTT.....', '.....tt.OOOOOOOO.tt.....'],
    kimono: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '........OOOOOOOO........', '.......OOOOOVOOOOO......', '......oOOOOVOOOOOOO.....', '', '', '', '',
      '.......OOOOOOOOOOOO.....', '.......OOOOOOOOOOOO.....', '.......oOOOOOOOOOOO.....', '.......ooOOOOOOOOOo.....', '........FF....FF........'],
  };
  const HAIR = {
    spiky: [
      '...........H............',
      '.......H..HHH...H.......',
      '......HHHHHHHH.HHH......',
      '....HHHHHHHHHHHHHHHH....',
      '...HHHHHHHHHHHHHHHHHH...',
      '..HHHHHHHHHHHHHHHHHHHH..',
      '...HHHHHHHHHHHHHHHHHHH..',
      '..HHHHHHHHHhHHHhHHHhHH..',
      '...HHHHHh....h...h......',
      '..HHHHHh................',
      '...HHHh.................',
      '....HH..................',
    ],
    short: [
      '', '',
      '........HHHHHHH.........',
      '......HHHHHHHHHHH.......',
      '.....HHHHHHHHHHHHHH.....',
      '....HHHHHHHHHHHHHHHH....',
      '....HHHHHHHHHHHHHHHHH...',
      '....HHHHHHhHHHhHHHHH....',
      '....HHHHH....h..........',
      '....HHHH................',
      '....HHh.................',
      '.....h..................',
    ],
    ponytail: [
      '', '',
      '........HHHHHHH.........',
      '......HHHHHHHHHHH.......',
      '...hh.HHHHHHHHHHHHH.....',
      '..hhhHHHHHHHHHHHHHHH....',
      '..hhHHHHHHHHHHHHHHHHH...',
      '.hhhHHHHHhHHHHhHHHHHH...',
      '.hh.HHHHH...h....h......',
      '.hh.HHHH................',
      '.hh..HH.................',
      '.hh.....................',
      '..hh....................',
      '..hh....................',
      '...h....................',
    ],
    long: [
      '', '',
      '........HHHHHHH.........',
      '......HHHHHHHHHHH.......',
      '.....HHHHHHHHHHHHHH.....',
      '....HHHHHHHHHHHHHHHH....',
      '...HHHHHHHHHHHHHHHHHH...',
      '...HHHHHHhHHHHhHHHHHHH..',
      '...HHHHHH....h......HH..',
      '...HHHHH............HH..',
      '...HHHHH............HH..',
      '...HHHHh............Hh..',
      '...HHHHh.............h..',
      '...HHHh.................',
      '...hHHh.................',
      '....hhh.................',
      '.....h..................',
    ],
    bob: [
      '', '',
      '........HHHHHHH.........',
      '......HHHHHHHHHHH.......',
      '.....HHHHHHHHHHHHHH.....',
      '....HHHHHHHHHHHHHHHH....',
      '....HHHHHHHHHHHHHHHHH...',
      '....HHHHHHHHhHHHhHHHH...',
      '....HHHHH...........HH..',
      '....HHHHH...........HH..',
      '....HHHHH...........HH..',
      '....HHHHh...........hH..',
      '....hhhh.............h..',
    ],
    topknot: [
      '..........HHH...........',
      '.........HHHHH..........',
      '..........hhh...........',
      '......HHHHHHHHHHH.......',
      '.....HHHHHHHHHHHHHH.....',
      '....HHHHHHHHHHHHHHHH....',
      '....HHHHHHHhHHHHHHHH....',
      '....HHHHHh......h.......',
      '....HHHH................',
      '....HHH.................',
    ],
    messy: [
      '......H......H..........',
      '.....HH..H..HH...H......',
      '....HHHHHHHHHHHHHH......',
      '..HHHHHHHHHHHHHHHHHH....',
      '.HHHHHHHHHHHHHHHHHHHH...',
      '..HHHHHHHHHHHHHHHHHHHH..',
      '.HHHHHHHHHHHHHHHHHHHHH..',
      '..HHHHHHhHHHHHhHHHHHHHH.',
      '.HHHHHHH...h.....hHH....',
      '..HHHHH..........H......',
      '.HHHHH..................',
      '..HHH...................',
      '...H....................',
    ],
    buns: [
      '...hhh..........hhh.....',
      '..hHHHh........hHHHh....',
      '..hHHHh.HHHHHH.hHHHh....',
      '...hhHHHHHHHHHHHHhh.....',
      '.....HHHHHHHHHHHHHH.....',
      '....HHHHHHHHHHHHHHHH....',
      '....HHHHHHHHHHHHHHHHH...',
      '....HHHHHHhHHHHhHHHHH...',
      '....HHHHH...h....h......',
      '....HHHH................',
      '....HHh.................',
    ],
    bald: [],
    hood: [
      '', '',
      '........DDDDDDD.........',
      '......DDDDDDDDDDD.......',
      '.....DDDDDDDDDDDDDD.....',
      '....DDDDDDDDDDDDDDDD....',
      '...DDDDDDDDDDDDDDDDDD...',
      '...DDDDDDDDDDDDDDDDDDD..',
      '...DDDDDD..........DDD..',
      '...DDDDD...........DD...',
      '...DDDDD...........DD...',
      '...dDDDD...........DD...',
      '...dDDDDD.........DD....',
      '....dDDDDD.......DDD....',
      '.....ddDDDDDDDDDDDD.....',
      '......ddDDDDDDDDD.......',
    ],
  };
  const HEADBAND = [
    '', '', '', '', '',
    '..............TTT.......',
    '..NNNNNNNNNNNTTTTTN.....',
    '.NN...........ttt.......',
    'NN......................',
    'N.......................',
  ];
  const ACC = {
    none: [],
    clothmask: ['', '', '', '', '', '', '', '', '', '', '',
      '.........CCCCCCCCCC.....', '........CCCCCCCCCCC.....', '.........cCCCCCCCC......', '..........ccccc.........'],
    veilmask: ['', '', '', '', '', '',
      '..........QQQQQQQQQ.....', '.........QQQQQQQQQQ.....', '.........QQKKQQKKQQ.....', '.........QQQQQQQQQQ.....',
      '.........QQQQQQQQQQ.....', '.........qQQQQQQQQQ.....', '..........qQQQQQQQ......', '...........qqqqqq.......'],
    ashmask: ['', '', '', '', '', '',
      '..........QQQQQQQQQ.....', '.........QQQQQKQQQQ.....', '.........QRRQKQRRQQ.....', '.........QQQQKQQQQQ.....',
      '.........QQQQQKQQQQ.....', '.........qQQQQKQQQQ.....', '..........qQQQQQQQ......', '...........qqqqqq.......'],
    goggles: ['', '', '', '',
      '.........GGGGGGGGGGG....', '..gggggggGLLGGGLLGGG....', '.........GGGGGGGGGGG....'],
    foxmask: ['', '', '',
      '...QQQ..................', '..QQQQQ.................', '..QRQRQ.................', '..QQQQQ.................', '...QRQ..................', '....Q...................'],
    strawhat: [
      '', '',
      '.........YYYYYY.........',
      '.......YYYYYYYYYY.......',
      '.....yYYYYYYYYYYYYy.....',
      '.yyYYYYYYYYYYYYYYYYYYyy.',
      'yyyyyyyyyyyyyyyyyyyyyyyy',
    ],
    scarf: ['', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '........CCCCCCCCC.......', '..ccc..CCCCCCCCCCC......', '.cCCCCCCccccccCCC.......', 'cCCc...................', 'cc......................'],
    bandana: ['', '',
      '........CCCCCCC.........', '......CCCCCCCCCCC.......', '.....CCCCCCCCCCCCC......', '..cc.CCCCCCCCCCCCCC.....', '.cCc.cccccccccccccc.....', '.c.c....................'],
    horns: ['..C..........C..........', '..CC........CC..........', '...CC......CC...........'],
    eyepatch: ['', '', '', '', '', '', '',
      '.....K..................', '.....KK.......KKK.......', '.......KKKKKKKKKKK......', '..............KKK.......'],
    beard: ['', '', '', '', '', '', '', '', '', '', '',
      '..........XXXXXXXXX.....', '.........XXXXXXmXXX.....', '.........XXXXXXXXXX.....', '..........XXXXXXXX......', '...........XXXXXX.......', '............xXXx........', '.............xx.........'],
    crown: ['', '.........TTTTTT.........', '........TtTTTTtT........'],
  };
  const BACK = {
    none: [],
    scroll: ['', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '...RR...................', '..YYYY..................', '..YyYY..................', '..YyYY..................', '..YyYY..................', '..YyYY..................',
      '..YyYY..................', '..YyYY..................', '..YYYY..................', '...RR...................'],
    sword: ['', '', '', '', '', '', '', '', '', '', '',
      '..RR....................', '..RRR...................', '...RRD..................', '....DDD.................', '.....DDD................', '......DDD...............',
      '.......DD...............'],
    gourd: ['', '', '', '', '', '', '', '', '', '', '', '', '',
      '...YY...................', '..YYYY..................', '..YYYY..................', '...RR...................', '..YYYY..................', '.YYYYYY.................',
      '.YyYYYY.................', '.YyYYYY.................', '.YyYYYY.................', '..yYYY..................', '...yy...................'],
    shuriken: ['', '', '', '', '', '', '', '', '', '', '',
      '....T...................', '....TT..................', '....Tt..................', 'TTTTTKtTTT..............', '.tTTtKTTTT..............', '.....Tt...................', '.....TT..................', '.....T...................'],
    cape: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '.....RRR................', '....RRRR................', '....RRRR................', '...RRRRR................', '...RRRRR................', '...rRRRR................',
      '...rRRRR................', '..rrRRRR................', '..rrRRRR................', '..rrrRRR................', '..rrrRR.................', '...rr...................'],
    wings: ['', '', '', '', '', '', '', '', '',
      '.WW.....................', 'WWWW....................', 'WWWWW...................', '.WwWWW..................', '..WwWWW.................', '.WWwWWW.................',
      'WWWwwWW.................', '.WWWwWW.................', '..WWWwW.................', '...WWWW.................', '.....WW.................'],
    basket: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '..YyYyY.................', '..yYyYy.................', '..YyYyY.................', '..yYyYy.................', '..YyYyY.................', '..yYyYy.................', '...YYY..................'],
    flag: ['', '', '', '', '',
      '..RRRRR.................', '..RRWRR.................', '..RRRRR.................', '..y.....................', '..y.....................', '..y.....................', '..y.....................',
      '..y.....................', '..y.....................', '..y.....................', '..y.....................'],
  };
  // weapons: template + anchor (hand at grid x=22,y=22)
  const WEAPON = {
    kunai: { rows: ['RRTTt', '...t.'], ax: 0, ay: 0 },
    tanto: { rows: ['RRTTTTt'], ax: 0, ay: 0 },
    sai: { rows: ['..T...', 'RRTTTT', '..T...'], ax: 0, ay: 1 },
    staff: { rows: Array.from({ length: 26 }, (_, i) => i < 2 || i > 23 ? 'T' : 'Y'), ax: -1, ay: 15 },
    sword: { rows: ['........T', '.......T.', '......T..', '.....T...', '....T....', '...T.....', '..T......', '.Y.......', 'RR.......'], ax: 0, ay: 8 },
    nodachi: { rows: ['...........T', '..........T.', '.........T..', '........T...', '.......T....', '......T.....', '.....T......', '....T.......', '...T........', '..Y.........', '.RR.........', 'RR..........'], ax: 0, ay: 11 },
    kama: { rows: ['..TTT', '.T..Y', '....Y', '....Y', '...RR', '..T..', '.T...'], ax: -3, ay: 4 },
    fan: { rows: ['..CCC', '.CCCCC', 'CCCCCC', '.YCCCC', 'Y.CCC.', 'R.....'], ax: 0, ay: 5 },
    claws: { rows: ['RTTT', 'RTTTT', 'RTTT'], ax: 0, ay: 1 },
    hammer: { rows: ['.TTTT', '.TTTT', '.TtTT', '..Y..', '..Y..', '..Y..', '.RR..'], ax: -1, ay: 6 },
    harpoon: { rows: ['........T.', 'RRYYYYYYTT', '........T.'], ax: 0, ay: 1 },
    none: { rows: [], ax: 0, ay: 0 },
  };

  function humanPalette(look) {
    const sk = SKINS[look.skin || 0] || SKINS[0];
    const hc = Array.isArray(look.hairColor) ? look.hairColor : (HAIRS[look.hairColor] || HAIRS.black);
    const o = look.cloth || {};
    const C1 = CLOTH[o.main] || o.mainRGB || CLOTH.navy, C2 = CLOTH[o.pants] || CLOTH.black, C3 = CLOTH[o.sash] || CLOTH.crimson;
    const CV = CLOTH[o.vest] || CLOTH.forest;
    const band = CLOTH[look.bandColor] || CLOTH.navy;
    const acc = CLOTH[look.accColor] || CLOTH.grey;
    const hood = CLOTH[look.hoodColor] || CLOTH.grey;
    const wcol = look.weaponColor || ['#dfe6f0', '#8f98ad'];
    return {
      S: sk[0], s: sk[1], W: '#ffffff', E: EYES[look.eyes] || EYES.brown, m: look.style === 1 ? '#c0505a' : '#9a4a40',
      O: C1[0], o: C1[1], P: C2[0], p: C2[1], B: C3[0], F: '#2a2430', f: '#e8e0d0',
      H: hc[0], h: hc[1], N: band[0], n: band[1], T: wcol[0], t: wcol[1],
      D: hood[0], d: hood[1], Q: '#f2f0ea', q: '#b8b4ae', C: acc[0], c: acc[1], Y: '#d8b468', y: '#a8843e', R: look.redColor || '#c83a32', r: '#8a2420',
      G: '#5a4a3a', g: '#3a2e24', L: '#7fd6ff', V: CV[0], v: CV[1], X: '#f0f0f0', x: '#c8c8d0', K: OUT,
    };
  }
  function humanGrid(look) {
    const g = blank(32, 34);
    stamp(g, BACK[look.back] || [], 4, 1);
    stamp(g, BODY, 4, 1);
    if (look.style === 1) stamp(g, STYLE_B, 4, 1);
    stamp(g, OUTFIT_LAYERS[look.outfitStyle] || [], 4, 1);
    if (look.acc === 'veilmask' || look.acc === 'ashmask') stamp(g, ACC[look.acc], 4, 1);
    stamp(g, HAIR[look.hair] || HAIR.spiky, 4, 1);
    if (look.band) stamp(g, HEADBAND, 4, 1);
    if (look.acc && look.acc !== 'veilmask' && look.acc !== 'ashmask') stamp(g, ACC[look.acc] || [], 4, 1);
    if (look.acc2) stamp(g, ACC[look.acc2] || [], 4, 1);
    const w = WEAPON[look.weapon || 'none'] || WEAPON.none;
    if (w.rows.length) stamp(g, w.rows, 23 + w.ax, 22 - w.ay);
    return g;
  }
  function human(look) {
    const key = 'h:' + JSON.stringify(look);
    if (cache.has(key)) return cache.get(key);
    const c = render(outline(humanGrid(look)), humanPalette(look));
    cache.set(key, c); return c;
  }
  function portrait(look, size = 24) { // head crop
    const key = 'p:' + size + JSON.stringify(look);
    if (cache.has(key)) return cache.get(key);
    const src = human(Object.assign({}, look, { weapon: 'none', back: 'none' }));
    const [c, x] = mk(size, size);
    x.drawImage(src, 4, 0, 24, 24, 0, 0, size, size);
    cache.set(key, c); return c;
  }

  // ---------------- creatures (20x20 templates, facing LEFT) ----------------
  const CREATURE = {
    cat: [
      '', '', '',
      '..A....A............',
      '..AA..AA............',
      '..ACAACA........AA..',
      '..AAAAAA.........A..',
      '.AAAAAAAA........A..',
      '.AWKAAWKA.......AA..',
      '.AAAAAAAAA......A...',
      '..AAbKbAAAAAAAAAA...',
      '...AbbbAAAAAAAAAA...',
      '....AAAAAAAAAAAAAa..',
      '....aBBBBBBBAAAAAa..',
      '....aaBBBBBAAAAAaa..',
      '.....AA..AA..AA.AA..',
      '.....AA..AA..AA.AA..',
      '.....CC..CC..CC.CC..',
    ],
    fox: [
      '', '', '',
      '...A..A.............',
      '...AA.AA............',
      '...ACAACA...........',
      '..AAAAAAA...........',
      '.AAAWKAAA...........',
      'BBBAAAAAA......AAA..',
      'KBBBAAAAA.....AAAAA.',
      '.BBBAAAAAAAAAAAAAAWW',
      '...AAAAAAAAAAAAAAAWW',
      '....AAAAAAAAAAAAAAW.',
      '....aBBBBBAAAAAAa...',
      '....aaBBBBAAAAAaa...',
      '.....AA..AA..AA.AA..',
      '.....AA..AA..AA.AA..',
      '.....CC..CC..CC.CC..',
    ],
    frog: [
      '', '', '', '', '',
      '...AAA.....AAA......',
      '..AWKAA...AWKAA.....',
      '..AAAAAAAAAAAAA.....',
      '.AAAAAAAAAAAAAAA....',
      '.AAKKKKKKKKKKKAA....',
      '.AAAAAAAAAAAAAAA....',
      'AAABBBBBBBBBBAAAA...',
      'AAABBBBBBBBBBBAAA...',
      '.AABBBBBBBBBBBAA....',
      'AAAaBBBBBBBBBaAAAA..',
      'CCC.aaaaaaaaa..CCC..',
    ],
    snake: [
      '', '', '',
      '..AAAA..............',
      '.AAAAAA.............',
      '.AWKAAAA............',
      'CAAAAAAA............',
      'C.aAAAAA............',
      '....AAAA............',
      '.....AAAA...........',
      '......AAAA..........',
      '.......AAAA.........',
      '....AAAaAAAaAAA.....',
      '..AAABBBBBBBAAAAA...',
      '.AAABBBBBBBBBBAAAA..',
      '.AAaAAAaAAAaAAAaAAA.',
      '..aaaaaaaaaaaaaaaaA.',
      '...........aaaaaaA..',
    ],
    boar: [
      '', '', '', '',
      '.......aaaaaaa......',
      '......aAAAAAAAaa....',
      '..A.AAAAAAAAAAAAA...',
      '.AAAAAAAAAAAAAAAAA..',
      'AAWKAAAAAAAAAAAAAAA.',
      'BBAAAAAAAAAAAAAAAAA.',
      'BBBAAAAAAAAAAAAAAAAa',
      'BKBCAAAAAAAAAAAAAAa.',
      '.BBCAaaaaaaaaaaaaaa.',
      '...C.AA.AA...AA.AA..',
      '.....AA.AA...AA.AA..',
      '.....KK.KK...KK.KK..',
    ],
    bat: [
      '', '', '', '',
      'A..................A',
      'AA......A..A......AA',
      'AAA.....AAAA.....AAA',
      'AAAA...AAAAAA...AAAA',
      'AAAAA.AWKAAWKA.AAAAA',
      'AAAAAAAAAAAAAAAAAAAA',
      'AaAaAAAAABBAAAAAaAaA',
      'A.A.AAAAABBAAAAA.A.A',
      '.....AAACAACAAA.....',
      '......AAAAAAAA......',
      '.......AAAAAA.......',
      '........A..A........',
    ],
    bird: [
      '', '',
      '...........AA.......',
      '..........AAAA......',
      '...AAA....AAAAA.....',
      '..AWKAA..AAaAAA.....',
      'CCAAAAA.AAaAAAA.....',
      '.CAAAAAAAaAAAAA.....',
      '...AAAAAAAAAAAAAA...',
      '...ABBBAAAAAAAAAAA..',
      '...BBBBBAAAAAAAAAAA.',
      '....BBBBAAAAaaaaaaaa',
      '.....BBBAAAaa.......',
      '......BAAAa.........',
      '.......C..C.........',
      '......CC.CC.........',
    ],
    lizard: [
      '', '', '', '', '', '', '',
      '..........C.C.C.....',
      '.AAAA....CACACAC....',
      'AWKAAA.AAAAAAAAAA...',
      'AAAAAAAAAAAAAAAAAAA.',
      '.KKAAABBBBBBBBBAAAAA',
      '...AABBBBBBBBBBAa..A',
      '...AAAAAAAAAAAAAa...',
      '....AA..AA...AA.aa..',
      '....CC..CC...CC.....',
    ],
    beetle: [
      '', '', '', '',
      '........C...........',
      '.......CC...........',
      '......CC............',
      '....AAAAAAAA........',
      '...AWKAAAAAAAA......',
      '..AAAAAAAAAAAAAA....',
      '.CAAAAaBBBBBBBBBA...',
      '.C.AAaBBBWBBBBBBBA..',
      '...AaBBBWBBBBBBBBA..',
      '...AaBBBBBBBBBBBBA..',
      '....aaBBBBBBBBBBa...',
      '....C.aaaaaaaaaa.C..',
      '...C...C....C....C..',
    ],
    golem: [
      '',
      '......AAAAAAA.......',
      '.....AAAAAAAAA......',
      '.....AFFAAFFAA......',
      '.....AAAAAAAAA......',
      '..AAAAaAAAAAaAAAA...',
      '.AAAAAAAAAAAAAAAAA..',
      'AAAAAAAACCAAAAAAAAA.',
      'AAAAaAAACCAAAAaAAAA.',
      'AAA.AAAAAAAAAAA.AAA.',
      'AAA.AAAAaaAAAAA.AAA.',
      'AAA..AAAAAAAAA..AAA.',
      'BBB..AAA...AAA..BBB.',
      '.....AAA...AAA......',
      '....AAAA...AAAA.....',
      '....aaaa...aaaa.....',
    ],
    bear: [
      '', '',
      '...AA.....AA........',
      '..AAAAAAAAAAA.......',
      '..AAAAAAAAAAA.......',
      '..AWKAAAAWKAA.......',
      '..AAABBBBAAAA.......',
      '..AABBKKBBAAAAAAA...',
      '...AABBBBAAAAAAAAAA.',
      '..AAAAAAAAAAAAAAAAAA',
      '.AAAAAABBBBBAAAAAAAA',
      '.AAAAABBBBBBBAAAAAAA',
      '.CCAAABBBBBBBAAAAAAa',
      '.....AAAAAAAAAAAAAa.',
      '.....AAA..AAA..AAA..',
      '.....CCC..CCC..CCC..',
    ],
    wisp: [
      '', '',
      '.........A..........',
      '........AA....A.....',
      '.......AAA...AA.....',
      '......AAAAA.AAA.....',
      '.....AAAAAAAAAA.....',
      '....AAAAAAAAAAAA....',
      '....AABBBBBBBBAA....',
      '...AABWWBBBWWBAA....',
      '...AABKWBBBKWBAA....',
      '...AABBBBBBBBBAA....',
      '...AABBBKKKBBBAA....',
      '....AABBBBBBBAA.....',
      '....AAABBBBBAAA.....',
      '.....AAAAAAAAA......',
      '.....AA.AAA.AA......',
      '......A..A..A.......',
    ],
    tanuki: [
      '', '', '', '',
      '...AA....AA.........',
      '...AAAAAAAA.........',
      '..AAAAAAAAAA........',
      '..AKKWAAWKKA........',
      '..AKKKBBKKKA........',
      '..AAABBKBBAA........',
      '...AABBBBAA.....AA..',
      '...AAAAAAAAAA..AaaA.',
      '..AAABBBBBAAAAAAaaA.',
      '..AABBBBBBBAAAAaA...',
      '..AABBBBBBBAAAAA....',
      '...AAAAAAAAAAAA.....',
      '...KK.......KK......',
    ],
    hare: [
      '',
      '....A..A............',
      '....AA.AA...........',
      '....AC.AC...........',
      '....AC.AC...........',
      '....AA.AA...........',
      '...AAAAAAA..........',
      '..AAAAAAAAA.........',
      '..AWKAAAWKA.........',
      '..AAAABBAAA.........',
      '...AAACAAA..........',
      '...AAAAAAAAAAA......',
      '..AAAAAAAAAAAAA.....',
      '..AAAABBBBAAAAAW....',
      '..AAABBBBBAAAAWW....',
      '...AAAAAAAAAAAA.....',
      '...CC....AAA.CC.....',
    ],
    dummy: [
      '',
      '........AAAA........',
      '.......AAAAAA.......',
      '.......AKAAKA.......',
      '.......AAAAAA.......',
      '........AAAA........',
      '.....aaaaaaaaaa.....',
      '.....AAAAAAAAAA.....',
      '........AAAA........',
      '........ACCA........',
      '........AAAA........',
      '........AAAA........',
      '.........aa.........',
      '.........aa.........',
      '.........aa.........',
      '.........aa.........',
      '.......aaaaaa.......',
    ],
    serpent: [ // long eel / sea serpent
      '', '', '',
      '..CC................',
      '.AAAAA..............',
      'AWKAAAA.............',
      'AAAAAAAA............',
      '.KKKAAAAA...........',
      '.....AAAAA......AA..',
      '......AAAAA....AAAA.',
      '.......AAAAAAAAAACAA',
      '....AAAAAAAAAAAAACA.',
      '...AABBBBBBBBAAAAA..',
      '..AABBBBBBBBBBAA....',
      '..AAAAAAAAAAAAA.....',
      '...aaaaaaaaaaa......',
    ],
  };
  // species palettes (A,a main / B,b belly / C,c accent / F glow)
  const CPAL = {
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
    // co-op raid bosses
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
    dummy: { base: 'dummy', A: '#d8b468', a: '#a8843e', C: '#c83a32' },
  };
  function creature(species, opts = {}) {
    const key = 'c:' + species + (opts.hue || '');
    if (cache.has(key)) return cache.get(key);
    const p = CPAL[species] || CPAL.dummy;
    const g = blank(22, 22); stamp(g, CREATURE[p.base] || CREATURE.dummy, 1, 2);
    const pal = Object.assign({ K: OUT, W: '#ffffff', E: '#1b1426', b: p.B, c: p.C, F: p.F || '#ffe060' }, p);
    const c = render(outline(g), pal); cache.set(key, c); return c;
  }

  // ---------------- icons (for DOM) ----------------
  const ICON = {
    fire: { rows: ['....F....', '...FF....', '..FFF.F..', '..FFFFF..', '.FFYYFFF.', '.FFYYYFF.', '.FYYWYYF.', '..FYYYF..', '...FFF...'], pal: { F: '#ff5a2a', Y: '#ffc040', W: '#fff4c0' } },
    water: { rows: ['....B....', '....B....', '...BBB...', '..BBBBB..', '.BBWBBBB.', '.BWBBBBB.', '.BBBBBBb.', '..BBBbb..', '...bbb...'], pal: { B: '#3fa7ff', b: '#2a70d0', W: '#e0f4ff' } },
    wind: { rows: ['..GGGGG..', '.G.....G.', '.....GG..', '..GGG....', '.G.......', '.G..GGGG.', '..GG....G', '.....GGG.'], pal: { G: '#7be0a8' } },
    earth: { rows: ['.........', '...EEE...', '..EEEEE..', '.EEeEEEE.', '.EEEEeEE.', 'EEEEEEEEE', 'EeEEEEEeE', '.EEEEEEE.'], pal: { E: '#c99a5b', e: '#8a6438' } },
    lightning: { rows: ['.....LL..', '....LL...', '...LL....', '..LLLLL..', '....LL...', '...LL....', '..LL.....', '.LL......'], pal: { L: '#ffe14d' } },
    shadow: { rows: ['...SSS...', '..SSSSS..', '.SSWSWSS.', '.SSSSSSS.', '.SSSSSSS.', '.SS.S.SS.', '.S..S..S.'], pal: { S: '#8a5ad8', W: '#ffffff' } },
    iron: { rows: ['..IIIII..', '.IIiIIII.', '.IIIIIII.', '.IIIiIII.', '..IIIII..', '...III...', '....I....'], pal: { I: '#c8ced8', i: '#ffffff' } },
    none: { rows: ['...KK...', '..K..K..', '.....K..', '....K...', '...K....', '........', '...K....'], pal: { K: '#a9b0d6' } },
    pill: { rows: ['...RRRR...', '..RRWRRR..', '.RRWRRRRR.', '.RRRRRRRR.', '.RRRRRRrR.', '..RRRRrr..', '...rrrr...'], pal: { R: '#e5484d', r: '#a8282e', W: '#ffd0d0' } },
    cpill: { rows: ['...BBBB...', '..BBWBBB..', '.BBWBBBBB.', '.BBBBBBBB.', '.BBBBBBbB.', '..BBBBbb..', '...bbbb...'], pal: { B: '#3fa7ff', b: '#2060b0', W: '#d0f0ff' } },
    tea: { rows: ['..W.W....', '...W.....', '.GGGGGGG.', '.GGGGGGGG', '.GGGGGG.G', '..GGGGGG.', '...GGGG..'], pal: { G: '#5bd16b', W: '#e0e0e0' } },
    ration: { rows: ['....WW....', '...WWWW...', '..WWWWWW..', '.WWWWWWWW.', '.WKKKKKKW.', '.KKKKKKKK.'], pal: { W: '#ffffff', K: '#2a3a2a' } },
    charm: { rows: ['YYYYY', 'YRRRY', 'YYYYY', 'YRYRY', 'YYRYY', 'YRYRY', 'YYYYY', 'YYYYY'], pal: { Y: '#f4e8c8', R: '#d03a32' } },
    mooncharm: { rows: ['YYYYY', 'YBBBY', 'YBYYY', 'YBYYY', 'YBBBY', 'YYYYY', 'YRYRY', 'YYYYY'], pal: { Y: '#ffd860', B: '#3a4aa0', R: '#d03a32' } },
    scroll: { rows: ['.YY......', 'YYYYYYYY.', 'YyYYYYYYY', '.YYYYYYYY', '..YYYYYYY', '...YYYYY.'], pal: { Y: '#e8d8a8', y: '#a08a58' } },
    badge: { rows: ['.GGGGGGGGG.', 'GGYYYYYYYGG', 'GYYYBBBYYYG', 'GYYBBYYYYYG', 'GYYBYYYYYYG', 'GYYBBYYYYYG', 'GYYYBBBYYYG', '.GYYYYYYYG.', '..GYYYYYG..', '...GYYYG...', '....GGG....'], pal: { G: '#b07a1a', Y: '#ffd860', B: '#3a4aa0' } },
    coin: { rows: ['.GGG.', 'GYYYG', 'GYGYG', 'GYYYG', '.GGG.'], pal: { G: '#b07a1a', Y: '#ffd860' } },
    paw: { rows: ['.P.P.', 'P...P', '..P..', '.PPP.', '.PPP.'], pal: { P: '#f0d0a0' } },
    star: { rows: ['....Y....', '....Y....', '...YYY...', 'YYYYYYYYY', '.YYYYYYY.', '..YYYYY..', '..YY.YY..', '.Y.....Y.'], pal: { Y: '#ffd860' } },
    lock: { rows: ['..GGG..', '.G...G.', '.G...G.', 'YYYYYYY', 'YYYKYYY', 'YYYKYYY', 'YYYYYYY'], pal: { G: '#a0a0b0', Y: '#c89a3a', K: '#3a2a10' } },
    crest: { rows: ['..WWWWW..', '.WBBBBBW.', 'WBBYYYBBW', 'WBYBBBBBW', 'WBYBBBBBW', 'WBBYYYBBW', '.WBBBBBW.', '..WBBBW..', '...WWW...'], pal: { W: '#ffe6a0', B: '#2a3a8a', Y: '#ffd860' } },
  };
  function icon(name, scale = 3) {
    const key = 'i:' + name + scale; if (cache.has(key)) return cache.get(key);
    const ic = ICON[name] || ICON.none;
    const w = Math.max(...ic.rows.map(r => r.length)) + 2, hgt = ic.rows.length + 2;
    const g = blank(w, hgt); stamp(g, ic.rows, 1, 1);
    const src = render(outline(g), Object.assign({ K: OUT }, ic.pal));
    const [c, x] = mk(w * scale, hgt * scale); x.drawImage(src, 0, 0, w * scale, hgt * scale);
    const url = c.toDataURL(); cache.set(key, url); return url;
  }
  const imgCache = new Map();
  function url(canvas, scale = 1, key) {
    const k = key ? key + '@' + scale : null;
    if (k && imgCache.has(k)) return imgCache.get(k);
    let c = canvas;
    if (scale !== 1) { const [cc, x] = mk(canvas.width * scale, canvas.height * scale); x.drawImage(canvas, 0, 0, cc.width, cc.height); c = cc; }
    const u = c.toDataURL(); if (k) imgCache.set(k, u); return u;
  }
  function iconImg(name, scale = 3, cls = '') { return `<img class="pix ${cls}" alt="" src="${icon(name, scale)}" style="vertical-align:middle">`; }

  // draw helper with flip / scale
  function draw(ctx, img, x, y, scale = 2, flip = false, alpha = 1) {
    const w = img.width * scale, h = img.height * scale;
    ctx.save(); ctx.globalAlpha = alpha;
    if (flip) { ctx.translate(Math.round(x + w), Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); }
    else ctx.drawImage(img, Math.round(x), Math.round(y), w, h);
    ctx.restore();
  }
  function white(img) { const key = img; if (!img._white) img._white = tint(img, '#ffffff'); return img._white; }
  function dark(img) { if (!img._dark) img._dark = tint(img, '#000000'); return img._dark; }

  return { human, portrait, creature, icon, iconImg, url, draw, white, dark, mk, SKINS, HAIRS, EYES, CLOTH, HAIR, ACC, BACK, WEAPON, CPAL, OUTFIT_LAYERS };
})();
