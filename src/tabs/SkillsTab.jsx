/**
 * SKILLS tab — character STAT SHEET (v3).
 *
 * LAYOUT:
 *   ┌──────────────────────┬───────────────────────────┐
 *   │  LEFT COLUMN         │  RIGHT COLUMN             │
 *   │   • LARGE PFP        │   • SEGMENTED STAT BARS   │
 *   │   • LV.25 badge      │     (rectangles fill L→R) │
 *   │   • Name / class     │                           │
 *   │   • PERKS (3 chips)  │                           │
 *   │   • [ RESUME ]       │                           │
 *   │   • [ GITHUB ]       │                           │
 *   └──────────────────────┴───────────────────────────┘
 *   ABILITY TREES (unchanged 2x2 grid below)
 */
import { useEffect, useState } from 'react';
import PixelIcon from '../components/PixelIcon.jsx';

const STATS = [
  { label: 'CODE',     value: 92, color: 'var(--brand)',         icon: 'gamepad' },
  { label: 'SYSTEMS',  value: 88, color: 'var(--brand-bright)',  icon: 'sword'   },
  { label: 'ART/VIDEO',value: 78, color: 'var(--accent-pink)',   icon: 'palette' },
  { label: 'SHIPPING', value: 96, color: 'var(--accent-yellow)', icon: 'chip'    },
];

const TREES = [
  {
    icon: 'gamepad',
    title: 'CODE & ENGINES',
    color: 'var(--brand)',
    items: [
      { name: 'Unity (URP)',  rank: 'S', note: '4 shipped games' },
      { name: 'C#',           rank: 'S', note: 'primary lang' },
      { name: 'Swift / Xcode',rank: 'A', note: 'iOS App Store' },
      { name: 'C++',          rank: 'B', note: '' },
      { name: 'React / JS',   rank: 'A', note: 'this site' },
    ],
  },
  {
    icon: 'sword',
    title: 'GAME SYSTEMS',
    color: 'var(--brand-bright)',
    items: [
      { name: 'FPS mechanics',  rank: 'S', note: '4 titles' },
      { name: 'Enemy AI',       rank: 'A', note: 'sound & sight' },
      { name: 'Stealth systems',rank: 'A', note: 'Graveyard Shift' },
      { name: 'Physics puzzles',rank: 'B', note: '' },
      { name: 'Inventory / UI', rank: 'A', note: '' },
    ],
  },
  {
    icon: 'palette',
    title: 'ART & VIDEO',
    color: 'var(--accent-pink)',
    items: [
      { name: 'Blender',        rank: 'A', note: '3D for games' },
      { name: 'Aseprite',       rank: 'A', note: 'pixel art' },
      { name: 'Photoshop',      rank: 'A', note: 'thumbnails' },
      { name: 'Final Cut Pro',  rank: 'S', note: 'all devlogs' },
    ],
  },
  {
    icon: 'chip',
    title: 'SHIPPED PLATFORMS',
    color: 'var(--accent-yellow)',
    items: [
      { name: 'PC (Windows)',   rank: 'S', note: '4 games' },
      { name: 'macOS',          rank: 'S', note: '4 games' },
      { name: 'iOS (App Store)',rank: 'A', note: 'LearnLoop' },
      { name: 'Web / GH Pages', rank: 'A', note: '' },
    ],
  },
];

/* Number of segments in each rectangle stat bar. 20 chunks reads
   clearly as retro pip-segments while still letting fine values
   like 78 land on a believable position. */
const STAT_SEGMENTS = 20;

/* Animated number counter — counts from 0 → target over ~900ms */
function useCountUp(target, delay = 100, duration = 900) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf;
    const startDelay = setTimeout(() => {
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
        setN(Math.round(target * eased));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => { clearTimeout(startDelay); cancelAnimationFrame(raf); };
  }, [target, delay, duration]);
  return n;
}

/**
 * Animates the number of "lit" rectangle segments from 0 → target.
 * Returns an integer count of segments currently lit, plus the
 * animated numeric value for the readout.
 *
 * Each segment lights one at a time at a fixed cadence so the bar
 * reads like a classic arcade meter "charging up" — chunk, chunk,
 * chunk — instead of a smooth CSS transition.
 */
function useSegmentFill(value, delay = 100, perSegmentMs = 70) {
  const target = Math.round((value / 100) * STAT_SEGMENTS);
  const [lit, setLit] = useState(0);
  // The number readout finishes counting up at the same moment the
  // last segment lights so the two animations resolve together.
  const totalDuration = target * perSegmentMs;
  const num = useCountUp(value, delay, Math.max(600, totalDuration));
  useEffect(() => {
    setLit(0);
    let timers = [];
    for (let i = 1; i <= target; i++) {
      timers.push(setTimeout(() => setLit(i), delay + i * perSegmentMs));
    }
    return () => timers.forEach(clearTimeout);
  }, [target, delay, perSegmentMs]);
  return { lit, num };
}

function StatBar({ label, value, color, icon, delay }) {
  const { lit, num } = useSegmentFill(value, delay);
  return (
    <div className="stat-bar pop-in" style={{ animationDelay: `${delay}ms`, '--bar-color': color }}>
      <div className="stat-bar-head">
        <PixelIcon name={icon} size={18} />
        <span className="stat-bar-label">{label}</span>
        <span className="stat-bar-val">{num}/100</span>
      </div>
      <div className="stat-bar-segments" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        {Array.from({ length: STAT_SEGMENTS }).map((_, i) => (
          <span
            key={i}
            className={`seg ${i < lit ? 'seg-lit' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function SkillsTab() {
  return (
    <div className="stat-sheet">
      {/* Header uses the same .ps-title + .ps-subhead-blink combo as
          the WORLD MAP / STAGE SELECT tabs so the whole cabinet has
          one consistent marquee-style heading treatment. */}
      <header className="stat-sheet-head quest-log-head">
        <h2><span className="ps-title">CHARACTER SHEET</span></h2>
        <div className="subhead ps-subhead-blink">▸ PLAYER 1 — STATS</div>
      </header>

      <div className="stat-sheet-top stat-sheet-top--split">
        {/* ---- LEFT: large PFP fills the frame, LV badge sits on the
                       bottom-right corner overlapping the photo,
                       then name/class + perks ---- */}
        <aside className="player-card player-card--tall">
          <div className="player-avatar-wrap player-avatar-wrap--xl">
            <img
              src="/pfp.PNG"
              alt="Michael Rivera"
              className="player-avatar player-avatar--xl"
            />
            <span className="lv-badge lv-badge--corner" aria-hidden="true">LV.25</span>
          </div>

          <div className="player-meta player-meta--stacked">
            <div className="player-name">MICHAEL RIVERA</div>
            <div className="player-class">CLASS — GAME DEVELOPER</div>

            <div className="player-tags player-tags--vert">
              <span className="pop-in" style={{ animationDelay: '120ms' }}>
                <PixelIcon name="star" size={12}/> 70K+ SUBSCRIBERS
              </span>
              <span className="pop-in" style={{ animationDelay: '220ms' }}>
                <PixelIcon name="heart" size={12}/> RECENT CS GRAD
              </span>
              <span className="pop-in" style={{ animationDelay: '320ms' }}>
                <PixelIcon name="coin" size={12}/> 4 SHIPPED GAMES
              </span>
            </div>
          </div>
        </aside>

        {/* ---- RIGHT: segmented retro stat bars + RESUME/GITHUB buttons ---- */}
        <div className="stat-bars stat-bars--col">
          {STATS.map((s, i) => <StatBar key={s.label} {...s} delay={150 + i * 120} />)}

          <div className="player-actions player-actions--row">
            <a
              className="retro-action retro-action--primary pop-in"
              style={{ animationDelay: '720ms' }}
              href="/Rivera, Michael - Resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="retro-action-corner tl" aria-hidden="true" />
              <span className="retro-action-corner tr" aria-hidden="true" />
              <span className="retro-action-corner bl" aria-hidden="true" />
              <span className="retro-action-corner br" aria-hidden="true" />
              <span className="retro-action-label">RESUME</span>
            </a>
            <a
              className="retro-action retro-action--secondary pop-in"
              style={{ animationDelay: '820ms' }}
              href="https://github.com/Rivaroni"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="retro-action-corner tl" aria-hidden="true" />
              <span className="retro-action-corner tr" aria-hidden="true" />
              <span className="retro-action-corner bl" aria-hidden="true" />
              <span className="retro-action-corner br" aria-hidden="true" />
              <span className="retro-action-label">
                <PixelIcon name="github" size={18}/> GITHUB
              </span>
            </a>
          </div>
        </div>
      </div>

      <h3 className="ability-head">ABILITY TREES</h3>
      <div className="ability-grid">
        {TREES.map((t, i) => (
          <div
            className="ability-tree pop-in"
            key={t.title}
            style={{ '--tree-color': t.color, animationDelay: `${300 + i * 120}ms` }}
          >
            <div className="tree-head">
              <PixelIcon name={t.icon} size={22} />
              <span className="tree-title">{t.title}</span>
            </div>
            <ul className="powerup-list">
              {t.items.map((it, j) => (
                <li
                  key={it.name}
                  className="powerup pop-in"
                  style={{ animationDelay: `${500 + i * 120 + j * 60}ms` }}
                >
                  <span className={`rank rank-${it.rank} rank-flip`}>
                    <span className="rank-front">{it.rank}</span>
                    <span className="rank-back">{it.rank}</span>
                  </span>
                  <span className="powerup-name">{it.name}</span>
                  {it.note && <span className="powerup-note">{it.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
