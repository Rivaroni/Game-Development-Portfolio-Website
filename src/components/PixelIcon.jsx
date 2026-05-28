/**
 * PixelIcon — a tiny library of pixel-art SVG icons used across the portfolio.
 * Every icon is drawn on a 16x16 grid with shape-rendering: crispEdges so it
 * stays sharp at any size. Pass `name` to pick one and `size` (px) to scale.
 *
 *   <PixelIcon name="email" size={48} />
 */

// Each icon is a list of [x, y, w, h, color] rects on a 16x16 grid.
// Colors stay neutral; CSS controls hue via filters when needed.
const ICONS = {
  // 📬 EMAIL — envelope with flap and slit
  email: [
    [1, 4, 14, 1, '#B4D0F0'],
    [1, 4, 1, 8, '#B4D0F0'], [14, 4, 1, 8, '#B4D0F0'],
    [1, 11, 14, 1, '#B4D0F0'],
    // flap
    [2, 5, 1, 1, '#82A6D6'], [13, 5, 1, 1, '#82A6D6'],
    [3, 6, 1, 1, '#82A6D6'], [12, 6, 1, 1, '#82A6D6'],
    [4, 7, 1, 1, '#82A6D6'], [11, 7, 1, 1, '#82A6D6'],
    [5, 8, 1, 1, '#82A6D6'], [10, 8, 1, 1, '#82A6D6'],
    [6, 9, 4, 1, '#82A6D6'],
    // body fill
    [2, 9, 3, 2, '#5B7FB0'], [11, 9, 3, 2, '#5B7FB0'],
  ],

  // ▶ YOUTUBE — red rounded rect with white play triangle
  youtube: [
    // rounded body (red)
    [2, 4, 12, 8, '#E94B4B'],
    [1, 5, 1, 6, '#E94B4B'], [14, 5, 1, 6, '#E94B4B'],
    [2, 3, 12, 1, '#E94B4B'], [2, 12, 12, 1, '#E94B4B'],
    // darker shadow row
    [2, 11, 12, 1, '#A32D2D'],
    // white play triangle
    [6, 6, 1, 4, '#FFFFFF'],
    [7, 6, 1, 4, '#FFFFFF'],
    [8, 7, 1, 2, '#FFFFFF'],
    [9, 7, 1, 2, '#FFFFFF'],
  ],

  // 🍅 ITCH.IO — red square with white block monster eyes
  itch: [
    // red body
    [1, 4, 14, 8, '#FA5C5C'],
    // darker shadow rim
    [1, 11, 14, 1, '#C13434'],
    [1, 4, 1, 8, '#C13434'], [14, 4, 1, 8, '#C13434'],
    // eyes
    [4, 6, 2, 3, '#FFFFFF'],
    [10, 6, 2, 3, '#FFFFFF'],
    [5, 7, 1, 1, '#222'], [11, 7, 1, 1, '#222'],
    // mouth
    [6, 9, 4, 1, '#FFFFFF'],
  ],

  // </> GITHUB — cat silhouette (octocat) simplified
  github: [
    // ears
    [3, 3, 2, 2, '#FFFFFF'],
    [11, 3, 2, 2, '#FFFFFF'],
    // head/body
    [3, 5, 10, 8, '#FFFFFF'],
    [2, 6, 1, 5, '#FFFFFF'], [13, 6, 1, 5, '#FFFFFF'],
    // shadow underline
    [4, 13, 8, 1, '#888'],
    // eyes
    [5, 8, 1, 1, '#000'], [10, 8, 1, 1, '#000'],
    // mouth
    [7, 10, 2, 1, '#000'],
  ],

  // in LINKEDIN — blue square with white "in" mark
  linkedin: [
    [1, 1, 14, 14, '#1A6BB8'],
    [1, 14, 14, 1, '#0E447C'],
    // "i" dot
    [3, 4, 2, 2, '#FFFFFF'],
    // "i" stem
    [3, 7, 2, 5, '#FFFFFF'],
    // "n" stem
    [6, 7, 2, 5, '#FFFFFF'],
    [8, 7, 1, 1, '#FFFFFF'],
    [9, 8, 2, 4, '#FFFFFF'],
    [11, 7, 2, 5, '#FFFFFF'],
  ],

  // X TWITTER — black square with white X
  twitter: [
    [1, 1, 14, 14, '#222'],
    [1, 14, 14, 1, '#000'],
    // X strokes
    [4, 4, 1, 1, '#FFFFFF'], [5, 5, 1, 1, '#FFFFFF'], [6, 6, 1, 1, '#FFFFFF'],
    [7, 7, 2, 2, '#FFFFFF'],
    [9, 9, 1, 1, '#FFFFFF'], [10, 10, 1, 1, '#FFFFFF'], [11, 11, 1, 1, '#FFFFFF'],
    [4, 11, 1, 1, '#FFFFFF'], [5, 10, 1, 1, '#FFFFFF'], [6, 9, 1, 1, '#FFFFFF'],
    [9, 6, 1, 1, '#FFFFFF'], [10, 5, 1, 1, '#FFFFFF'], [11, 4, 1, 1, '#FFFFFF'],
  ],

  // 🎮 GAMEPAD — for "CODE & ENGINES" category
  gamepad: [
    // body
    [1, 6, 14, 5, '#B4D0F0'],
    [2, 5, 12, 1, '#B4D0F0'], [2, 11, 12, 1, '#B4D0F0'],
    // body shadow
    [2, 11, 12, 1, '#5B7FB0'],
    // D-pad
    [3, 8, 3, 1, '#222'],
    [4, 7, 1, 3, '#222'],
    // buttons
    [11, 7, 1, 1, '#ff6a9a'],
    [12, 8, 1, 1, '#f9d65a'],
    [10, 8, 1, 1, '#7fdb8b'],
    [11, 9, 1, 1, '#82A6D6'],
  ],

  // ⚔ SWORD — for "GAME SYSTEMS"
  sword: [
    // blade
    [8, 1, 1, 8, '#E0E6FF'],
    [9, 2, 1, 7, '#B4D0F0'],
    [7, 2, 1, 7, '#FFFFFF'],
    // tip
    [8, 0, 1, 1, '#FFFFFF'],
    // crossguard
    [5, 9, 6, 1, '#f9d65a'],
    [5, 10, 6, 1, '#A37514'],
    // grip
    [8, 11, 1, 3, '#5B7FB0'],
    [9, 11, 1, 3, '#5B7FB0'],
    // pommel
    [7, 14, 3, 1, '#f9d65a'],
  ],

  // 🎨 PALETTE — for "ART & VIDEO"
  palette: [
    [2, 3, 11, 1, '#B4D0F0'],
    [1, 4, 13, 7, '#B4D0F0'],
    [2, 11, 11, 1, '#B4D0F0'],
    [4, 12, 7, 1, '#B4D0F0'],
    // dabs
    [3, 5, 2, 2, '#ff6a9a'],
    [6, 4, 2, 2, '#f9d65a'],
    [9, 5, 2, 2, '#7fdb8b'],
    [4, 8, 2, 2, '#82A6D6'],
    [8, 8, 2, 2, '#E94B4B'],
  ],

  // 💾 CHIP / DISK — for "SHIPPED PLATFORMS"
  chip: [
    [2, 2, 12, 12, '#B4D0F0'],
    [2, 13, 12, 1, '#5B7FB0'],
    [13, 2, 1, 12, '#5B7FB0'],
    // window
    [5, 5, 6, 4, '#222'],
    // label
    [5, 10, 6, 2, '#FFFFFF'],
    [6, 11, 4, 1, '#222'],
  ],

  // 🪙 COIN — for accents
  coin: [
    [5, 1, 6, 1, '#f9d65a'],
    [3, 2, 10, 1, '#f9d65a'],
    [2, 3, 12, 10, '#f9d65a'],
    [3, 13, 10, 1, '#f9d65a'],
    [5, 14, 6, 1, '#f9d65a'],
    // shadow
    [3, 13, 10, 1, '#A37514'],
    [2, 12, 12, 1, '#A37514'],
    // $ mark
    [7, 4, 2, 1, '#A37514'],
    [6, 5, 1, 4, '#A37514'],
    [9, 5, 1, 1, '#A37514'],
    [7, 6, 2, 1, '#A37514'],
    [9, 7, 1, 2, '#A37514'],
    [6, 9, 3, 1, '#A37514'],
    [7, 4, 2, 6, '#A37514'],
  ],

  // ❤ HEART — HP
  heart: [
    [3, 3, 2, 1, '#ff6a9a'], [11, 3, 2, 1, '#ff6a9a'],
    [2, 4, 4, 1, '#ff6a9a'], [10, 4, 4, 1, '#ff6a9a'],
    [2, 5, 12, 2, '#ff6a9a'],
    [3, 7, 10, 1, '#ff6a9a'],
    [4, 8, 8, 1, '#ff6a9a'],
    [5, 9, 6, 1, '#ff6a9a'],
    [6, 10, 4, 1, '#ff6a9a'],
    [7, 11, 2, 1, '#ff6a9a'],
  ],

  // ⭐ STAR
  star: [
    [7, 1, 2, 1, '#f9d65a'],
    [6, 2, 4, 2, '#f9d65a'],
    [1, 5, 14, 2, '#f9d65a'],
    [3, 7, 10, 2, '#f9d65a'],
    [4, 9, 8, 1, '#f9d65a'],
    [3, 10, 3, 2, '#f9d65a'], [10, 10, 3, 2, '#f9d65a'],
    [2, 12, 3, 1, '#f9d65a'], [11, 12, 3, 1, '#f9d65a'],
  ],

  // 🏁 FLAG
  flag: [
    [3, 1, 1, 14, '#5B7FB0'],
    [4, 2, 9, 6, '#E94B4B'],
    [4, 2, 9, 1, '#FFFFFF'],
    [4, 7, 9, 1, '#A32D2D'],
    // checker accent
    [6, 4, 2, 2, '#FFFFFF'],
    [10, 3, 2, 2, '#FFFFFF'],
    [8, 5, 2, 2, '#FFFFFF'],
  ],

  // 🔊 SPEAKER — square speaker body on the left, sound waves on the right.
  // Used on the SFX toggle when sound is ON.
  speaker: [
    // speaker box (left, small)
    [2, 6, 2, 4, '#B4D0F0'],
    // speaker cone (trapezoid expanding to the right)
    [4, 5, 1, 6, '#B4D0F0'],
    [5, 4, 1, 8, '#B4D0F0'],
    [6, 3, 1, 10, '#B4D0F0'],
    // cone shadow side for depth
    [6, 11, 1, 1, '#5B7FB0'],
    [5, 11, 1, 1, '#5B7FB0'],
    [4, 9, 1, 1, '#5B7FB0'],
    // sound waves — three arcs of increasing size
    [9, 6, 1, 4, '#B4D0F0'],
    [11, 4, 1, 8, '#B4D0F0'],
    [13, 2, 1, 12, '#B4D0F0'],
  ],

  // 🔇 SPEAKER MUTED — same speaker body, with a red X over the waves.
  // Used on the SFX toggle when sound is OFF.
  'speaker-muted': [
    // speaker box (left, small)
    [2, 6, 2, 4, '#B4D0F0'],
    // speaker cone (trapezoid expanding to the right)
    [4, 5, 1, 6, '#B4D0F0'],
    [5, 4, 1, 8, '#B4D0F0'],
    [6, 3, 1, 10, '#B4D0F0'],
    // cone shadow side for depth
    [6, 11, 1, 1, '#5B7FB0'],
    [5, 11, 1, 1, '#5B7FB0'],
    [4, 9, 1, 1, '#5B7FB0'],
    // red X over the wave area (two diagonals, 2px thick)
    [9, 4, 1, 1, '#E94B4B'], [10, 5, 1, 1, '#E94B4B'],
    [11, 6, 1, 1, '#E94B4B'], [12, 7, 1, 1, '#E94B4B'],
    [13, 8, 1, 1, '#E94B4B'], [14, 9, 1, 1, '#E94B4B'],
    [9, 9, 1, 1, '#E94B4B'], [10, 8, 1, 1, '#E94B4B'],
    [11, 7, 1, 1, '#E94B4B'], [12, 6, 1, 1, '#E94B4B'],
    [13, 5, 1, 1, '#E94B4B'], [14, 4, 1, 1, '#E94B4B'],
  ],
};

export default function PixelIcon({ name, size = 32, className = '', style = {} }) {
  const rects = ICONS[name];
  if (!rects) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`pixel-icon ${className}`}
      style={{ imageRendering: 'pixelated', ...style }}
      aria-hidden="true"
    >
      {rects.map(([x, y, w, h, color], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={color} />
      ))}
    </svg>
  );
}
