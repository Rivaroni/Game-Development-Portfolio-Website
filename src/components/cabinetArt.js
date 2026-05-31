/* =========================================================
   cabinetArt.js — procedural pixel-art textures for the
   RIVARONI ARCADE cabinet.

   Everything draws to HTML5 canvases and wraps them in
   THREE.CanvasTexture so it costs nothing at runtime after
   first build. Palette is locked to the RIVARONI logo
   (cornflower-blue with deep-navy body).

   Sprites are tuned to nod at each shipped game:
     ACNL  - Animal Crossing: New Lead    -> leaf + crosshair
     GHST  - Graveyard Shift              -> ghost + spatula
     CPHD  - Cuphead FPS                  -> cup hero
     BRWL  - Brawl Stars FPS              -> star-eye brawler
     LRNL  - LearnLoop                    -> phone w/ loop
     ZUKS  - Zuk's Delivery               -> parcel + arrow

   The 7x5 pixel font is hand-drawn so there's no web-font
   timing risk — textures are crisp on first paint.
   ========================================================= */
import * as THREE from 'three';

/* ---------- Brand palette (locked to logo) ---------- */
export const C = {
  // Backgrounds
  bg0:        '#07091a',
  bg1:        '#0e1430',
  bg2:        '#161e44',
  bg3:        '#1f2a5c',

  // Cabinet body (deep navy with subtle highlight + shadow)
  paint:      '#0F1F3E',
  paintHi:    '#1B2F5C',
  paintLow:   '#060B1A',

  // Brand cornflower triad (matches logo SVG exactly)
  brand:      '#82A6D6',
  brandLite:  '#B4D0F0',
  brandDeep:  '#5B7FB0',
  brandDark:  '#2A4F8A',

  // Accent colors used sparingly for highlights / sprite work
  yellow:     '#f9d65a',
  yellowHot:  '#fff0a0',
  green:      '#7fdb8b',
  pink:       '#ff6a9a',
  pinkHot:    '#ffb3cc',
  purple:     '#7e9af0',  // cornflower-leaning "neon" for T-mold
  purpleDeep: '#3a55a0',
  red:        '#ff3742',
  redDeep:    '#a8141d',
  orange:     '#ffaa3a',
  white:      '#eaf0ff',
  chrome:     '#cfd6e3',
  chromeDk:   '#6b7793',
};

/* ---------- 5x7 pixel font ---------- */
const FONT = {
  'A': [' ### ', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  'B': ['#### ', '#   #', '#   #', '#### ', '#   #', '#   #', '#### '],
  'C': [' ####', '#    ', '#    ', '#    ', '#    ', '#    ', ' ####'],
  'D': ['#### ', '#   #', '#   #', '#   #', '#   #', '#   #', '#### '],
  'E': ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'],
  'F': ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#    '],
  'G': [' ####', '#    ', '#    ', '#  ##', '#   #', '#   #', ' ####'],
  'H': ['#   #', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  'I': [' ### ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  'J': ['  ###', '   # ', '   # ', '   # ', '   # ', '#  # ', ' ##  '],
  'K': ['#   #', '#  # ', '# #  ', '##   ', '# #  ', '#  # ', '#   #'],
  'L': ['#    ', '#    ', '#    ', '#    ', '#    ', '#    ', '#####'],
  'M': ['#   #', '## ##', '# # #', '#   #', '#   #', '#   #', '#   #'],
  'N': ['#   #', '##  #', '# # #', '#  ##', '#   #', '#   #', '#   #'],
  'O': [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  'P': ['#### ', '#   #', '#   #', '#### ', '#    ', '#    ', '#    '],
  'Q': [' ### ', '#   #', '#   #', '#   #', '# # #', '#  # ', ' ## #'],
  'R': ['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
  'S': [' ####', '#    ', '#    ', ' ### ', '    #', '    #', '#### '],
  'T': ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  '],
  'U': ['#   #', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  'V': ['#   #', '#   #', '#   #', '#   #', '#   #', ' # # ', '  #  '],
  'W': ['#   #', '#   #', '#   #', '#   #', '# # #', '## ##', '#   #'],
  'X': ['#   #', '#   #', ' # # ', '  #  ', ' # # ', '#   #', '#   #'],
  'Y': ['#   #', '#   #', ' # # ', '  #  ', '  #  ', '  #  ', '  #  '],
  'Z': ['#####', '    #', '   # ', '  #  ', ' #   ', '#    ', '#####'],
  '0': [' ### ', '#  ##', '# # #', '# # #', '# # #', '##  #', ' ### '],
  '1': ['  #  ', ' ##  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  '2': [' ### ', '#   #', '    #', '   # ', '  #  ', ' #   ', '#####'],
  '3': [' ### ', '#   #', '    #', '  ## ', '    #', '#   #', ' ### '],
  '4': ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
  '5': ['#####', '#    ', '#    ', '#### ', '    #', '#   #', ' ### '],
  '6': [' ### ', '#    ', '#    ', '#### ', '#   #', '#   #', ' ### '],
  '7': ['#####', '    #', '   # ', '  #  ', ' #   ', ' #   ', ' #   '],
  '8': [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
  '9': [' ### ', '#   #', '#   #', ' ####', '    #', '    #', ' ### '],
  ' ': ['     ', '     ', '     ', '     ', '     ', '     ', '     '],
  '.': ['     ', '     ', '     ', '     ', '     ', '     ', '  #  '],
  '-': ['     ', '     ', '     ', '#####', '     ', '     ', '     '],
  '*': ['     ', '# # #', ' ### ', '#####', ' ### ', '# # #', '     '],
  ':': ['     ', '  #  ', '     ', '     ', '     ', '  #  ', '     '],
  '/': ['    #', '    #', '   # ', '  #  ', ' #   ', '#    ', '#    '],
  "'": ['  #  ', '  #  ', '     ', '     ', '     ', '     ', '     '],
  '!': ['  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '     ', '  #  '],
  '+': ['     ', '  #  ', '  #  ', '#####', '  #  ', '  #  ', '     '],
};

/* Measure pixel width of a rendered string at given scale. */
function textWidth(text, scale) { return text.length * 6 * scale - scale; }

/* Draw a left-anchored pixel string. */
function drawText(ctx, text, x, y, scale, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < text.length; i++) {
    const glyph = FONT[text[i]] || FONT[' '];
    for (let r = 0; r < 7; r++) {
      const row = glyph[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === '#') ctx.fillRect(x + (i * 6 + c) * scale, y + r * scale, scale, scale);
      }
    }
  }
}

function drawTextOutlined(ctx, text, x, y, scale, color, outline) {
  for (const [dx, dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]) {
    drawText(ctx, text, x + dx * scale, y + dy * scale, scale, outline);
  }
  drawText(ctx, text, x, y, scale, color);
}

function drawTextCentered(ctx, text, cx, y, scale, color, outline) {
  const w = textWidth(text, scale);
  const x = Math.round(cx - w / 2);
  if (outline) drawTextOutlined(ctx, text, x, y, scale, color, outline);
  else drawText(ctx, text, x, y, scale, color);
}

/* ---------- Sprite drawing ---------- */
function drawSprite(ctx, sprite, palette, x, y, scale) {
  for (let r = 0; r < sprite.length; r++) {
    const row = sprite[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      ctx.fillStyle = palette[ch] || palette['#'] || '#fff';
      ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
    }
  }
}

/* ---------- Sprite library ----------
   Each sprite is a 2D char array. Digits index into the
   per-sprite palette passed to drawSprite(). Sprites stay
   small (10–18 px tall) so they scale crisply at any pixel
   size on the side panels. */
const SPR = {
  /* ACNL — leaf (animal crossing nod) */
  leaf: [
    '....11....',
    '...1221...',
    '..122221..',
    '.12222221.',
    '12222 2221',
    '12 2222 21',
    '12222 2221',
    '.12222221.',
    '..122221..',
    '...1221...',
    '....11....',
    '....33....',
    '....33....',
    '....33....',
  ],

  /* ACNL — FPS reticle */
  reticle: [
    '....1111....',
    '..1......1..',
    '.1...2....1.',
    '1...2.2....1',
    '1..2...2...1',
    '1.2.....2..1',
    '12.......2.1',
    '12.......2.1',
    '1.2.....2..1',
    '1..2...2...1',
    '1...2.2....1',
    '.1...2....1.',
    '..1......1..',
    '....1111....',
  ],

  /* GHST — ghost */
  ghost: [
    '...11111....',
    '..1111111...',
    '.111111111..',
    '.11221122.1.',
    '.13321332.1.',
    '.111111111..',
    '.111111111..',
    '.111111111..',
    '.111111111..',
    '.111111111..',
    '.111111111..',
    '.1.111.111..',
    '..1.1.1..1..',
  ],

  /* GHST — spatula (Hash-Slinging Slasher) */
  spatula: [
    '..3333..',
    '.333333.',
    '.3 33 3.',
    '.333333.',
    '..3333..',
    '...11...',
    '...11...',
    '...11...',
    '...11...',
    '...11...',
    '...11...',
    '...11...',
    '..1111..',
  ],

  /* CPHD — cup hero */
  cuphero: [
    '...11111...',
    '..1222221..',
    '.123 2 321.',
    '.12 222 21.',
    '.123 3 321.',
    '.122222221.',
    '.122222221.',
    '.122222221.',
    '..1111111..',
    '....111....',
    '....111....',
    '...11.11...',
    '...1...1...',
  ],

  /* BRWL — star-eye brawler */
  brawler: [
    '...11111...',
    '..1222221..',
    '.12233221..',
    '.12 333 21.',
    '.12333321..',
    '.12233221..',
    '.122 22221.',
    '.122 22221.',
    '.111111111.',
    '.155 5 5551',
    '.155 5 5551',
    '.111 5 1111',
    '..11...11..',
  ],

  /* LRNL — phone w/ loop */
  phone: [
    '.111111111.',
    '.122222221.',
    '.123333321.',
    '.123333321.',
    '.123 3 3321',
    '.123 3 3321',
    '.123333321.',
    '.123333321.',
    '.123333321.',
    '.122222221.',
    '.122212221.',
    '.122 1 221.',
    '.111111111.',
  ],

  /* ZUKS — parcel */
  parcel: [
    '..1111111...',
    '.122222221..',
    '12222222221.',
    '12211112221.',
    '12211112221.',
    '12222222221.',
    '12222222221.',
    '12211112221.',
    '12211112221.',
    '12222222221.',
    '.122222221..',
    '..1111111...',
  ],

  /* ZUKS — speed arrow */
  arrow: [
    '......11....',
    '.....1221...',
    '....122221..',
    '...12222221.',
    '..1111122221',
    '......12221.',
    '......1221..',
    '......11....',
  ],

  /* Pixel star — used decoratively */
  star: [
    '...1...',
    '..121..',
    '.12321.',
    '1232321',
    '.12321.',
    '..121..',
    '...1...',
  ],

  /* Pixel coin */
  coin: [
    '..111..',
    '.12321.',
    '1232121',
    '1212321',
    '1232121',
    '.12321.',
    '..111..',
  ],

  /* Heart */
  heart: [
    '.11..11.',
    '1221221.',
    '1222221.',
    '1222221.',
    '.12221..',
    '..121...',
    '...1....',
  ],

  /* Game pad */
  pad: [
    '111111111111',
    '122222222221',
    '1233 22 3321',
    '1233 22 3321',
    '122222222221',
    '12211111 221',
    '1221    1221',
    '111111111111',
  ],

  /* Tiny lightning bolt — punctuates the collage */
  bolt: [
    '..11..',
    '.111..',
    '111...',
    '.111..',
    '..111.',
    '..11..',
    '.11...',
  ],
};

/* ---------- Shared canvas helpers ---------- */
function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { cv, ctx };
}

function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function drawStarfield(ctx, x, y, w, h, density, seed) {
  const rand = mulberry32(seed);
  const count = Math.floor(w * h * density);
  for (let i = 0; i < count; i++) {
    const sx = x + Math.floor(rand() * w);
    const sy = y + Math.floor(rand() * h);
    const tier = rand();
    if (tier > 0.85)      { fill(ctx, C.brandLite, sx, sy, 2, 2); }
    else if (tier > 0.6)  { fill(ctx, C.brand, sx, sy, 1, 1); }
    else                  { fill(ctx, C.brandDeep, sx, sy, 1, 1); }
  }
}

function drawChevronStripe(ctx, x, y, w, h, color) {
  for (let cx = 0; cx < w; cx += h) {
    for (let r = 0; r < h; r++) {
      fill(ctx, color, x + cx + r,         y + r, 2, 1);
      fill(ctx, color, x + cx + h - r - 2, y + r, 2, 1);
    }
  }
}

/* Hex-rgba helper for additive halo passes. */
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 0xff;
  const g = (n >>  8) & 0xff;
  const b = (n >>  0) & 0xff;
  return `rgba(${r},${g},${b},${a})`;
}

/* Soft circular halo behind a sprite — sells "neon backlight". */
function drawHalo(ctx, cx, cy, r, color) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0,   rgba(color, 0.55));
  grad.addColorStop(0.5, rgba(color, 0.18));
  grad.addColorStop(1,   rgba(color, 0.0));
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/* Pixel-art tile frame — outer dark + thin brand-blue inner border. */
function drawTile(ctx, x, y, w, h, fillColor, borderColor) {
  fill(ctx, '#000', x - 2, y - 2, w + 4, h + 4);
  fill(ctx, borderColor, x - 1, y - 1, w + 2, h + 2);
  fill(ctx, fillColor, x, y, w, h);
}

/* =========================================================
   SIDE PANEL — single dynamic collage composition.
   Layout (top to bottom):
     - RIVARONI banner with logo disk + chase-light frame
     - "Movie poster" scene: brawler in front, ghost +
       cup-hero behind, leaf/spatula/phone/parcel scattered,
       all sitting on top of an arcade horizon with a
       starfield + chevron stripes.
     - Game code roster ribbon
     - PORTFOLIO 2025 footer
   ========================================================= */
function buildSidePanel() {
  const W = 768, H = 1536;
  const { cv, ctx } = makeCanvas(W, H);

  /* --- Background paint (navy gradient, like the real cabinet body) --- */
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0,    C.paintHi);
  grad.addColorStop(0.45, C.paint);
  grad.addColorStop(1,    C.paintLow);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  /* --- Outer pixel border / T-molding visual hint --- */
  fill(ctx, C.brandDeep, 0, 0, W, 8);
  fill(ctx, C.brandDeep, 0, H - 8, W, 8);
  fill(ctx, C.brandDeep, 0, 0, 8, H);
  fill(ctx, C.brandDeep, W - 8, 0, 8, H);
  fill(ctx, C.brand, 8, 8, W - 16, 3);
  fill(ctx, C.brand, 8, H - 11, W - 16, 3);

  /* =================== TOP: RIVARONI banner =================== */
  /* Backlit purple-blue strip behind the title */
  const titleStripY = 36;
  const titleStripH = 168;
  const tgrad = ctx.createLinearGradient(0, titleStripY, 0, titleStripY + titleStripH);
  tgrad.addColorStop(0,   '#11264f');
  tgrad.addColorStop(0.5, '#1d3a72');
  tgrad.addColorStop(1,   '#11264f');
  ctx.fillStyle = tgrad;
  ctx.fillRect(20, titleStripY, W - 40, titleStripH);

  /* Star field above title (sparser, just for atmosphere) */
  drawStarfield(ctx, 24, titleStripY + 4, W - 48, titleStripH - 8, 0.008, 21);

  /* Pixel-reconstructed logo disk on the left of the title row */
  drawLogoDisk(ctx, 86, titleStripY + 84, 5);

  /* RIVARONI title — large + halo + outline */
  const title = 'RIVARONI';
  const titleScale = 8;
  const titleW = textWidth(title, titleScale);
  const titleX = Math.round((W - titleW) / 2) + 36; // shift right because of disk on left
  // soft halo behind the text
  for (let i = 0; i < 6; i++) {
    drawText(ctx, title, titleX - 3 + i, titleStripY + 50, titleScale, rgba(C.brand, 0.07));
  }
  drawTextOutlined(ctx, title, titleX, titleStripY + 50, titleScale, C.brandLite, C.bg0);

  /* Subtitle */
  drawTextCentered(ctx, '* ARCADE *', W / 2 + 10, titleStripY + 122, 4, C.yellow, C.bg0);

  /* Top chase-light dots */
  for (let x = 24; x < W - 24; x += 24) {
    const on = ((x / 24) % 2) === 0;
    fill(ctx, on ? C.yellowHot : C.brandDeep, x, titleStripY + titleStripH + 8, 8, 6);
  }

  /* =================== MIDDLE: Game collage =================== */
  const collageY = titleStripY + titleStripH + 30;
  const collageH = 980;
  const collageX = 24;
  const collageW = W - 48;

  /* Sky gradient inside the collage */
  const sgrad = ctx.createLinearGradient(0, collageY, 0, collageY + collageH);
  sgrad.addColorStop(0,   '#0c1a3a');
  sgrad.addColorStop(0.7, '#102650');
  sgrad.addColorStop(1,   '#0a1428');
  ctx.fillStyle = sgrad;
  ctx.fillRect(collageX, collageY, collageW, collageH);

  /* Inner pixel frame */
  fill(ctx, C.brandDeep, collageX, collageY, collageW, 3);
  fill(ctx, C.brandDeep, collageX, collageY + collageH - 3, collageW, 3);
  fill(ctx, C.brandDeep, collageX, collageY, 3, collageH);
  fill(ctx, C.brandDeep, collageX + collageW - 3, collageY, 3, collageH);

  /* Distant stars */
  drawStarfield(ctx, collageX + 4, collageY + 4, collageW - 8, collageH - 8, 0.005, 53);

  /* Pixel horizon line ~70% down the collage */
  const horizonY = collageY + Math.floor(collageH * 0.72);
  fill(ctx, '#0a1a36', collageX + 3, horizonY,     collageW - 6, collageH - (horizonY - collageY) - 3);
  /* Distant mountain silhouettes */
  drawMountains(ctx, collageX + 3, horizonY, collageW - 6, 90, C.brandDark);
  drawMountains(ctx, collageX + 3, horizonY + 32, collageW - 6, 60, '#1a2f5e');

  /* Floor grid — perspective lines */
  for (let i = 0; i < 8; i++) {
    const y = horizonY + 60 + i * (i + 1) * 1.4;
    if (y > collageY + collageH - 4) break;
    fill(ctx, rgba(C.brand, 0.18), collageX + 3, y, collageW - 6, 1);
  }

  /* --- Background tier: ghost (floats above horizon, left) --- */
  drawHalo(ctx, collageX + 110, horizonY - 60, 95, C.brandLite);
  drawSprite(ctx, SPR.ghost,
    {'1': C.brandLite, '2': C.bg0, '3': C.brand},
    collageX + 65,  horizonY - 130, 10);

  /* --- Background tier: cup hero (right) --- */
  drawHalo(ctx, collageX + collageW - 130, horizonY - 50, 100, C.yellow);
  drawSprite(ctx, SPR.cuphero,
    {'1': C.bg0, '2': C.white, '3': C.red},
    collageX + collageW - 200, horizonY - 130, 10);

  /* --- Floating ACNL leaf (top center, drifting) --- */
  drawSprite(ctx, SPR.leaf,
    {'1': C.bg0, '2': C.green, '3': '#3b6b2a'},
    collageX + collageW / 2 - 50, collageY + 100, 9);

  /* --- Floating spatula (above brawler's shoulder) --- */
  drawSprite(ctx, SPR.spatula,
    {'1': '#2d2618', '3': C.chrome},
    collageX + collageW / 2 + 120, collageY + 180, 7);

  /* --- Foreground hero: brawler, center stage, big --- */
  drawHalo(ctx, collageX + collageW / 2, horizonY + 40, 160, C.pink);
  drawSprite(ctx, SPR.brawler,
    {'1': C.bg0, '2': C.yellow, '3': C.red, '5': C.brand},
    collageX + collageW / 2 - 110, horizonY - 60, 22);

  /* --- Reticle floating mid-canvas --- */
  drawSprite(ctx, SPR.reticle,
    {'1': C.red, '2': C.yellowHot},
    collageX + 80, collageY + 480, 6);

  /* --- LearnLoop phone (lower-left) --- */
  drawSprite(ctx, SPR.phone,
    {'1': C.brandDeep, '2': C.bg2, '3': C.green},
    collageX + 60, collageY + collageH - 180, 9);

  /* --- ZUKS parcel (lower-right) --- */
  drawSprite(ctx, SPR.parcel,
    {'1': C.bg0, '2': C.orange},
    collageX + collageW - 175, collageY + collageH - 175, 11);

  /* --- Motion arrow trailing the parcel --- */
  drawSprite(ctx, SPR.arrow,
    {'1': C.bg0, '2': C.yellow},
    collageX + collageW - 290, collageY + collageH - 140, 7);

  /* --- Decorative coins + hearts scattered --- */
  drawSprite(ctx, SPR.coin,
    {'1': C.yellow, '2': C.yellowHot, '3': C.bg0},
    collageX + 40, collageY + 60, 5);
  drawSprite(ctx, SPR.heart,
    {'1': C.red, '2': C.pinkHot},
    collageX + collageW - 80, collageY + 60, 5);
  drawSprite(ctx, SPR.bolt,
    {'1': C.yellowHot},
    collageX + 90, collageY + 320, 5);
  drawSprite(ctx, SPR.bolt,
    {'1': C.brandLite},
    collageX + collageW - 130, collageY + 380, 5);
  drawSprite(ctx, SPR.star,
    {'1': C.yellow, '2': C.yellowHot, '3': C.white},
    collageX + 200, collageY + 230, 4);
  drawSprite(ctx, SPR.star,
    {'1': C.yellow, '2': C.yellowHot, '3': C.white},
    collageX + collageW - 220, collageY + 280, 4);

  /* =================== Game-code roster ribbon =================== */
  const ribbonY = collageY + collageH + 28;
  const ribbonH = 64;
  fill(ctx, '#000', collageX, ribbonY - 2, collageW, ribbonH + 4);
  fill(ctx, C.brandDark, collageX, ribbonY, collageW, ribbonH);
  fill(ctx, C.brand,     collageX, ribbonY, collageW, 3);
  fill(ctx, C.brand,     collageX, ribbonY + ribbonH - 3, collageW, 3);

  const codes = ['ACNL', 'GHST', 'CPHD', 'BRWL', 'LRNL', 'ZUKS'];
  const cellW = collageW / codes.length;
  codes.forEach((code, i) => {
    const cx = collageX + i * cellW + cellW / 2;
    drawTextCentered(ctx, code, cx, ribbonY + 26, 3, C.yellow, C.bg0);
    /* tiny coin under each code */
    drawSprite(ctx, SPR.coin,
      {'1': C.yellow, '2': C.yellowHot, '3': C.bg0},
      cx - 10, ribbonY + 48, 2);
  });

  /* =================== Footer =================== */
  drawTextCentered(ctx, 'PORTFOLIO 2026', W / 2, H - 116, 4, C.brandLite, C.bg0);
  drawTextCentered(ctx, '* PRESS START *', W / 2, H - 72, 3, C.yellow, C.bg0);

  /* Final chase lights, bottom */
  for (let x = 24; x < W - 24; x += 24) {
    const on = ((x / 24) % 2) === 0;
    fill(ctx, on ? C.pinkHot : C.brandDeep, x, H - 36, 8, 6);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Pixel-reconstructed RIVARONI disk logo (32x32 grid scaled). */
function drawLogoDisk(ctx, cx, cy, scale) {
  /* Outer disk rows (pale blue) */
  const disk = [
    [11, 4, 10], [9, 5, 14], [7, 6, 18], [6, 7, 20],
    [5, 8, 22], [5, 9, 22], [4, 10, 24], [4, 11, 24],
    [4, 12, 24], [4, 13, 24], [4, 14, 24], [4, 15, 24],
    [4, 16, 24], [4, 17, 24], [4, 18, 24], [4, 19, 24],
    [5, 20, 22], [5, 21, 22], [6, 22, 20], [7, 23, 18],
    [9, 24, 14], [11, 25, 10],
  ];
  ctx.fillStyle = C.brandLite;
  for (const [x, y, w] of disk) {
    ctx.fillRect(cx + (x - 16) * scale, cy + (y - 16) * scale, w * scale, scale);
  }
  /* Inner picture frame + filled square (logo's "art frame" icon) */
  ctx.fillStyle = C.brandDeep;
  // top + bottom edge
  ctx.fillRect(cx + (11 - 16) * scale, cy + (10 - 16) * scale, 10 * scale, scale);
  ctx.fillRect(cx + (11 - 16) * scale, cy + (19 - 16) * scale, 10 * scale, scale);
  // left + right edge
  ctx.fillRect(cx + (11 - 16) * scale, cy + (10 - 16) * scale, scale, 10 * scale);
  ctx.fillRect(cx + (20 - 16) * scale, cy + (10 - 16) * scale, scale, 10 * scale);
  // filled inner square
  ctx.fillRect(cx + (13 - 16) * scale, cy + (12 - 16) * scale, 6 * scale, 6 * scale);
}

/* Pixel-art mountain silhouettes. */
function drawMountains(ctx, x, y, w, peakMax, color) {
  ctx.fillStyle = color;
  let cx = x;
  while (cx < x + w) {
    const peakH = 20 + Math.floor(((cx * 37) % 100) / 100 * peakMax);
    const peakW = 60 + ((cx * 73) % 60);
    for (let i = 0; i < peakW; i++) {
      const ph = peakH - Math.abs(i - peakW / 2) * (peakH * 2 / peakW);
      if (ph > 0 && cx + i < x + w) {
        ctx.fillRect(cx + i, y - Math.floor(ph), 1, Math.floor(ph));
      }
    }
    cx += peakW - 4;
  }
}

/* =========================================================
   MARQUEE — backlit RIVARONI title with ANIMATED chase-light
   frame. The marquee canvas is redrawn on a timer so the bulbs
   march around the border. Uses the real "Monogram Extended"
   TTF (same font as the arcade screen) for the title text.
   ========================================================= */

/* Module-scope animation state. Each entry is
   { tex, cv, ctx } so the redraw tick can repaint and flag the
   texture for re-upload. */
const _animatedMarquees = [];
let _marqueeTickStarted = false;

function startMarqueeTick() {
  if (_marqueeTickStarted) return;
  _marqueeTickStarted = true;
  const t0 = performance.now();
  const tick = () => {
    const t = (performance.now() - t0) / 1000; // seconds
    for (const m of _animatedMarquees) {
      drawMarqueeFrame(m.ctx, m.cv.width, m.cv.height, t);
      m.tex.needsUpdate = true;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}


/* Paint one frame of the marquee at time t (seconds).
   Pure function over (ctx, W, H, t) — same input ⇒ same pixels. */
function drawMarqueeFrame(ctx, W, H, t) {
  /* Backlit gradient — deep navy with cornflower glow center */
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0,   '#11264f');
  grad.addColorStop(0.5, '#1d3a72');
  grad.addColorStop(1,   '#11264f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  /* Diffuse radial halo so the center reads as truly backlit */
  const radial = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W / 1.4);
  radial.addColorStop(0,   rgba(C.brandLite, 0.35));
  radial.addColorStop(0.5, rgba(C.brand, 0.12));
  radial.addColorStop(1,   rgba(C.bg0, 0.0));
  ctx.fillStyle = radial; ctx.fillRect(0, 0, W, H);

  /* ===== RIVARONI title — bold modern sans-serif using MADE TOMMY
     ExtraBold. Yellow fill with a thick black outline mirrors the
     "MICHAEL RIVERA" treatment on the title screen so the marquee
     and screen feel like part of the same brand. A subtle warm
     glow halo behind the text plus a brighter highlight stripe on
     the upper portion of the letters sells the backlit marquee. */
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 130px "Made Tommy", "MADE TOMMY", system-ui, sans-serif';
  ctx.letterSpacing = '6px';   // breathe the letters apart slightly
  const title = 'RIVARONI';
  const cx = W / 2;
  const cy = H / 2 + 6;

  // Warm radial glow behind the title to sell the backlight.
  const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, W * 0.45);
  glow.addColorStop(0,   rgba(C.yellowHot, 0.35));
  glow.addColorStop(0.5, rgba(C.yellow,    0.12));
  glow.addColorStop(1,   rgba(C.yellow,    0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Soft yellow bloom — 8 offset passes at low alpha around the glyphs.
  ctx.fillStyle = rgba(C.yellowHot, 0.12);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    ctx.fillText(title, cx + Math.cos(ang) * 7, cy + Math.sin(ang) * 7);
  }

  // Thick black outline (multiple stroke widths for a CHUNKY edge
  // that reads at distance, matching the screen title style).
  ctx.strokeStyle = C.bg0;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeText(title, cx, cy);

  // Yellow fill on top.
  ctx.fillStyle = C.yellow;
  ctx.fillText(title, cx, cy);

  // Brighter yellow-white highlight stripe on the upper portion of
  // the letters — done by clipping to the upper half then refilling
  // with yellowHot, giving the title a chrome-edge gradient feel.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, cy);  // clip to upper half of the canvas
  ctx.clip();
  ctx.fillStyle = C.yellowHot;
  ctx.fillText(title, cx, cy);
  ctx.restore();

  ctx.restore();

  /* ===== Animated yellow chase-light bulbs around the border =====
     The bulbs march clockwise. Each bulb's "on" state is driven by
     its index modulo the cycle length, offset by t * speed. ON bulbs
     are bright yellow-hot with a soft halo; OFF bulbs are dim amber
     so the frame still reads as a row of bulbs when they're "off". */
  const bulbStep   = 26;          // px between bulb centers
  const bulbR      = 7;           // bulb radius
  const cycle      = 3;           // every 3rd bulb is ON at any time
  const speed      = 6;           // bulbs per second the chase moves
  const phase      = Math.floor(t * speed);

  // Build the ordered list of bulb positions, clockwise from top-left.
  const positions = [];
  // Top row L→R
  for (let x = bulbStep / 2; x < W - bulbStep / 2; x += bulbStep) {
    positions.push({ x, y: bulbR + 4 });
  }
  // Right column T→B
  for (let y = bulbStep / 2 + bulbR + 4; y < H - bulbStep / 2; y += bulbStep) {
    positions.push({ x: W - bulbR - 4, y });
  }
  // Bottom row R→L
  for (let x = W - bulbStep / 2; x > bulbStep / 2; x -= bulbStep) {
    positions.push({ x, y: H - bulbR - 4 });
  }
  // Left column B→T
  for (let y = H - bulbStep / 2 - bulbR - 4; y > bulbStep / 2; y -= bulbStep) {
    positions.push({ x: bulbR + 4, y });
  }

  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const on = ((i + phase) % cycle) === 0;
    if (on) {
      // soft halo behind hot bulbs
      const hg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, bulbR * 2.6);
      hg.addColorStop(0,   rgba(C.yellowHot, 0.85));
      hg.addColorStop(0.5, rgba(C.yellow,    0.35));
      hg.addColorStop(1,   rgba(C.yellow,    0.0));
      ctx.fillStyle = hg;
      ctx.fillRect(p.x - bulbR * 2.6, p.y - bulbR * 2.6, bulbR * 5.2, bulbR * 5.2);
      // hot bulb
      ctx.fillStyle = C.yellowHot;
      ctx.beginPath();
      ctx.arc(p.x, p.y, bulbR, 0, Math.PI * 2);
      ctx.fill();
      // inner glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x - 1, p.y - 1, bulbR * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // dim amber bulb (off state)
      ctx.fillStyle = '#5a4818';
      ctx.beginPath();
      ctx.arc(p.x, p.y, bulbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2a1f08';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function buildMarquee() {
  const W = 1024, H = 192;
  const { cv, ctx } = makeCanvas(W, H);

  // Initial paint (t = 0) — the animation tick will overpaint this
  // ~60×/sec once the marquee is registered for animation. We also
  // re-render once the Monogram Extended font finishes loading so
  // the title doesn't briefly fall back to monospace.
  drawMarqueeFrame(ctx, W, H, 0);

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;

  // Register this marquee for the animation tick so the chase
  // lights actually MOVE.
  _animatedMarquees.push({ tex, cv, ctx });
  startMarqueeTick();

  // When MADE TOMMY finishes loading, repaint once so the title
  // upgrades from the system-ui sans-serif fallback to the brand
  // font (subsequent animation frames will already use it).
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    document.fonts.load('800 130px "Made Tommy"').then(() => {
      drawMarqueeFrame(ctx, W, H, 0);
      tex.needsUpdate = true;
    }).catch(() => {});
  }

  return tex;
}

/* =========================================================
   CONTROL DECK — glossy near-black surface with brand stripes
   and game-code badges flanking the buttons.
   ========================================================= */
function buildDeck() {
  const W = 1024, H = 512;
  const { cv, ctx } = makeCanvas(W, H);

  /* Glossy near-black gradient */
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0c1428');
  grad.addColorStop(1, '#04060f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  /* Top racing stripe — brand cornflower over yellow over navy */
  fill(ctx, C.brandDeep, 0, 12, W, 6);
  fill(ctx, C.yellow,    0, 20, W, 4);
  fill(ctx, C.brand,     0, 26, W, 4);

  /* Game badges row */
  const codes = ['ACNL', 'GHST', 'CPHD', 'BRWL', 'LRNL', 'ZUKS'];
  const badgeW = 130, badgeH = 56, gap = 22;
  const totalW = codes.length * badgeW + (codes.length - 1) * gap;
  const startX = (W - totalW) / 2;
  const badgeY = 56;
  codes.forEach((code, i) => {
    const x = startX + i * (badgeW + gap);
    fill(ctx, C.brand,    x - 3, badgeY - 3, badgeW + 6, badgeH + 6);
    fill(ctx, C.bg0,      x,     badgeY,     badgeW,     badgeH);
    fill(ctx, C.brandLite,x,     badgeY,     badgeW,     3);
    fill(ctx, C.brandLite,x,     badgeY + badgeH - 3, badgeW, 3);
    drawTextCentered(ctx, code, x + badgeW / 2, badgeY + 20, 3, C.yellow, C.bg0);
  });

  /* "1P" / "2P" callout chevrons pointing inward to controls */
  for (let i = 0; i < 8; i++) {
    const cx = 80 + i * 24;
    fill(ctx, C.brand, cx,     180, 6, 6);
    fill(ctx, C.brand, cx + 6, 186, 6, 6);
    fill(ctx, C.brand, cx,     192, 6, 6);
  }
  for (let i = 0; i < 8; i++) {
    const cx = W - 80 - i * 24;
    fill(ctx, C.brand, cx,     180, 6, 6);
    fill(ctx, C.brand, cx - 6, 186, 6, 6);
    fill(ctx, C.brand, cx,     192, 6, 6);
  }

  /* INSERT COIN line */
  fill(ctx, C.brandDeep, 0, H - 80, W, 4);
  drawTextCentered(ctx, '1P PLAYER * INSERT COIN', W / 2, H - 60, 4, C.yellow, C.bg0);

  /* Bottom triple stripe */
  fill(ctx, C.brand,     0, H - 16, W, 4);
  fill(ctx, C.yellow,    0, H - 10, W, 4);
  fill(ctx, C.brandDeep, 0, H - 4,  W, 4);

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =========================================================
   KICK PLATE — bottom-front panel, brushed metal feel +
   pixel RIVARONI plate.
   ========================================================= */
function buildKickPlate() {
  const W = 1024, H = 256;
  const { cv, ctx } = makeCanvas(W, H);

  /* Brushed-steel base — vertical streaks */
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2a3146');
  grad.addColorStop(0.5, '#1a2034');
  grad.addColorStop(1, '#0c1020');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  const rand = mulberry32(91);
  for (let i = 0; i < 600; i++) {
    const x = Math.floor(rand() * W);
    const y = Math.floor(rand() * H);
    const v = 70 + Math.floor(rand() * 80);
    ctx.fillStyle = `rgba(${v + 30},${v + 30},${v + 60},0.18)`;
    ctx.fillRect(x, y, 1, Math.floor(rand() * 12) + 2);
  }

  /* Top + bottom neon edges */
  fill(ctx, C.brand,     0, 0, W, 4);
  fill(ctx, C.brandLite, 0, 4, W, 2);
  fill(ctx, C.brand,     0, H - 4, W, 4);
  fill(ctx, C.brandLite, 0, H - 6, W, 2);

  /* Center RIVARONI plate with logo disk */
  drawLogoDisk(ctx, 240, H / 2, 4);
  drawText(ctx, 'RIVARONI', 320, H / 2 - 28, 7, C.brandLite);
  drawText(ctx, 'RIVARONI', 322, H / 2 - 26, 7, C.bg0);
  drawText(ctx, 'RIVARONI', 320, H / 2 - 28, 7, C.yellow);
  drawTextCentered(ctx, 'A R C A D E  S T U D I O S', 620, H / 2 + 30, 3, C.brandLite, C.bg0);

  /* Right-side roster of game codes */
  const codes = ['ACNL', 'GHST', 'CPHD', 'BRWL', 'LRNL', 'ZUKS'];
  const cx = 870;
  codes.forEach((code, i) => {
    const y = 24 + i * 35;
    fill(ctx, C.brandDeep, cx - 4, y - 2, 84, 26);
    fill(ctx, C.bg0,       cx,     y,     76, 22);
    drawTextCentered(ctx, code, cx + 38, y + 6, 2, C.yellow, C.bg0);
  });

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =========================================================
   BEZEL — silvery surround for the CRT (decorative inner art).
   ========================================================= */
function buildBezel() {
  const W = 1024, H = 768;
  const { cv, ctx } = makeCanvas(W, H);

  fill(ctx, C.bg0, 0, 0, W, H);
  drawStarfield(ctx, 0, 0, W, H, 0.003, 11);

  /* Corner stars */
  const palStar = {'1': C.yellow, '2': C.yellowHot, '3': C.white};
  drawSprite(ctx, SPR.star, palStar, 30, 30, 6);
  drawSprite(ctx, SPR.star, palStar, W - 30 - 42, 30, 6);
  drawSprite(ctx, SPR.star, palStar, 30, H - 30 - 42, 6);
  drawSprite(ctx, SPR.star, palStar, W - 30 - 42, H - 30 - 42, 6);

  drawTextCentered(ctx, '* PLAYER 1 *', W / 2, 24, 4, C.brand, C.bg0);
  drawTextCentered(ctx, 'HI-SCORE 999999', W / 2, H - 50, 4, C.yellow, C.bg0);

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =========================================================
   WEAR BUMP — used on the painted body so it isn't dead-flat.
   Stronger now: faint vertical wood-grain so the sides look
   like a real arcade cab's particleboard side returns.
   ========================================================= */
function buildWearBump() {
  const W = 256, H = 512;
  const { cv, ctx } = makeCanvas(W, H);
  fill(ctx, '#808080', 0, 0, W, H);

  const rand = mulberry32(31);

  /* Faint vertical "grain" stripes */
  for (let x = 0; x < W; x += 2) {
    const v = 128 + Math.floor((rand() - 0.5) * 24);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, H);
  }

  /* Sprinkled dark scuffs */
  for (let i = 0; i < 3500; i++) {
    const x = Math.floor(rand() * W);
    const y = Math.floor(rand() * H);
    const s = 1 + Math.floor(rand() * 2);
    const v = Math.floor(rand() * 70);
    ctx.fillStyle = `rgb(${128 - v}, ${128 - v}, ${128 - v})`;
    ctx.fillRect(x, y, s, s);
  }

  /* Bright micro highlights */
  for (let i = 0; i < 1500; i++) {
    const x = Math.floor(rand() * W);
    const y = Math.floor(rand() * H);
    const v = 128 + Math.floor(rand() * 60);
    ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
    ctx.fillRect(x, y, 1, 1);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

/* =========================================================
   PIXEL-LOGO IMAGE LOADER — stamps the real /rivaroni-pixelLogo.svg
   onto each texture canvas once it loads, then flags the texture
   for re-upload. The procedural drawLogoDisk acts as the synchronous
   fallback that appears during the brief moment before the SVG is
   fetched and decoded.
   ========================================================= */
let _pixelLogoImg = null;
let _pixelLogoPromise = null;
const _logoStampQueue = [];   // [{ tex, ctx, cx, cy, size }, ...]

function loadPixelLogo() {
  if (_pixelLogoImg) return Promise.resolve(_pixelLogoImg);
  if (_pixelLogoPromise) return _pixelLogoPromise;
  _pixelLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      _pixelLogoImg = img;
      // Drain the stamp queue
      for (const s of _logoStampQueue) {
        s.ctx.drawImage(img, s.cx - s.size / 2, s.cy - s.size / 2, s.size, s.size);
        s.tex.needsUpdate = true;
      }
      _logoStampQueue.length = 0;
      resolve(img);
    };
    img.onerror = () => resolve(null);   // fall back to procedural disk
    img.src = '/rivaroni-pixelLogo.png';
  });
  return _pixelLogoPromise;
}

/* Queue a logo stamp at (cx, cy) with the given pixel size on the
   given canvas + texture. If the image is already loaded we draw
   immediately. */
function stampPixelLogo(tex, ctx, cx, cy, size) {
  if (_pixelLogoImg) {
    ctx.drawImage(_pixelLogoImg, cx - size / 2, cy - size / 2, size, size);
    tex.needsUpdate = true;
  } else {
    _logoStampQueue.push({ tex, ctx, cx, cy, size });
    loadPixelLogo();
  }
}

/* =========================================================
   Texture registry — build once, share everywhere.
   ========================================================= */
let cache = null;
export function getCabinetTextures() {
  if (cache) return cache;
  const marquee   = buildMarquee();
  const sidePanel = buildSidePanel();
  const kickPlate = buildKickPlate();

  // Build the side art as a dense repeating tile pattern of the
  // SideArtLogo cube motif — staggered brick-grid like the reference,
  // with small rotation jitter per tile so it reads as organic rather
  // than mechanical. Background is a muted blue-gray (softer than the
  // original near-white #ECF0F1) so it doesn't glare on the cabinet.
  const SIDE_BG = '#D8DEE3';     // toned-down off-white (was #ECF0F1)
  const SIDE_W = 1024;
  const SIDE_H = 2048;   // taller than wide to match the cabinet side aspect
  const sideArtCanvas = document.createElement('canvas');
  sideArtCanvas.width  = SIDE_W;
  sideArtCanvas.height = SIDE_H;
  {
    const ctx = sideArtCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = SIDE_BG;
    ctx.fillRect(0, 0, SIDE_W, SIDE_H);
  }

  const sideArtPNG = new THREE.CanvasTexture(sideArtCanvas);
  sideArtPNG.colorSpace = THREE.SRGBColorSpace;
  sideArtPNG.magFilter = THREE.LinearFilter;
  sideArtPNG.minFilter = THREE.LinearMipmapLinearFilter;
  sideArtPNG.anisotropy = 8;
  sideArtPNG.premultiplyAlpha = false;

  (function loadAndStampLogos() {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // SideArtLogo.png is 1980x1114 with the cube/square motif
      // occupying a tight bbox of roughly (181,171)→(901,898).
      const CROP_X = 181, CROP_Y = 171;
      const CROP_W = 901 - 181;   // 720
      const CROP_H = 898 - 171;   // 727  (≈ square)
      const ctx = sideArtCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // ---- Tile grid parameters --------------------------------
      // TILE       = on-canvas size of each motif (px). Sized so
      //              roughly 4 motifs span the panel width — large,
      //              poster-scale stamps that read clearly from
      //              across a room rather than reading as texture.
      // STEP_X/Y   = center-to-center spacing. Slightly smaller than
      //              TILE so adjacent stamps overlap and form the
      //              continuous field seen in the reference.
      // OFFSET     = brick-row horizontal stagger on odd rows.
      // JITTER_DEG = small random rotation per tile for organic feel.
      const TILE       = 320;
      const STEP_X     = 260;
      const STEP_Y     = 230;
      const OFFSET     = STEP_X / 2;
      const JITTER_DEG = 14;

      // Deterministic per-tile jitter so the pattern is stable
      // across rebuilds (mulberry32 lives at module scope above).
      const rand = mulberry32(2025);

      // Walk a brick grid covering the panel, with margins so
      // partial tiles at the edges blend cleanly.
      const rows = Math.ceil(SIDE_H / STEP_Y) + 2;
      const cols = Math.ceil(SIDE_W / STEP_X) + 2;
      for (let r = -1; r < rows; r++) {
        const yCenter = r * STEP_Y + STEP_Y / 2;
        const rowOffset = (r % 2 === 0) ? 0 : OFFSET;
        for (let c = -1; c < cols; c++) {
          const xCenter = c * STEP_X + STEP_X / 2 + rowOffset;
          const angle = ((rand() - 0.5) * 2) * (JITTER_DEG * Math.PI / 180);
          ctx.save();
          ctx.translate(xCenter, yCenter);
          ctx.rotate(angle);
          ctx.drawImage(
            img,
            CROP_X, CROP_Y, CROP_W, CROP_H,
            -TILE / 2, -TILE / 2,
            TILE, TILE,
          );
          ctx.restore();
        }
      }
      sideArtPNG.needsUpdate = true;
    };
    img.onerror = () => { /* keep solid-color panel */ };
    img.src = '/SideArtLogo.png';
  })();

  cache = {
    // sidePanel is what the side-decal meshes use. Swap in the PNG
    // texture; keep the procedural one around under `sidePanelProc`
    // in case anything else wants the painted fallback.
    sidePanel:     sideArtPNG,
    sidePanelProc: sidePanel,
    marquee,
    deck:      buildDeck(),
    kickPlate,
    bezel:     buildBezel(),
    wearBump:  buildWearBump(),
  };
  // Stamp the real pixel logo onto the kick plate's reserved logo
  // spot. The marquee no longer uses a logo (it's just the RIVARONI
  // title with animated chase lights now).
  stampPixelLogo(kickPlate, kickPlate.image.getContext('2d'),  240,          128, 200);
  return cache;
}
