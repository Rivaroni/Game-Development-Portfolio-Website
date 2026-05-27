/**
 * SKILLS tab — character STAT SHEET (v2).
 * - Player card with LV badge + idle-bob avatar + holo shimmer
 * - HP/MP-style stat bars: width animates AND number counts up
 * - Ability trees: stagger pop-in on mount, hover-flip rank badges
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

function StatBar({ label, value, color, icon, delay }) {
  const [w, setW] = useState(0);
  const num = useCountUp(value, delay);
  useEffect(() => {
    const t = setTimeout(() => setW(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return (
    <div className="stat-bar pop-in" style={{ animationDelay: `${delay}ms` }}>
      <div className="stat-bar-head">
        <PixelIcon name={icon} size={18} />
        <span className="stat-bar-label">{label}</span>
        <span className="stat-bar-val">{num}/100</span>
      </div>
      <div className="stat-bar-track">
        <div
          className="stat-bar-fill"
          style={{ width: `${w}%`, background: color }}
        />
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

      <div className="stat-sheet-top">
        <div className="player-card">
          <div className="player-avatar-wrap">
            <img src="/rivaroni-pixelLogo.svg" alt="" className="player-avatar idle-bob" aria-hidden="true" />
            <span className="lv-badge" aria-hidden="true">LV.25</span>
          </div>
          <div className="player-meta">
            <div className="player-name">MICHAEL RIVERA</div>
            <div className="player-class">CLASS — GAME DEVELOPER</div>
            <div className="player-tags">
              <span className="pop-in" style={{ animationDelay: '120ms' }}>
                <PixelIcon name="heart" size={12}/> CS Grad
              </span>
              <span className="pop-in" style={{ animationDelay: '220ms' }}>
                <PixelIcon name="star" size={12}/> 70K+ subs
              </span>
              <span className="pop-in" style={{ animationDelay: '320ms' }}>
                <PixelIcon name="coin" size={12}/> 4 ships
              </span>
            </div>
          </div>
        </div>

        <div className="stat-bars">
          {STATS.map((s, i) => <StatBar key={s.label} {...s} delay={150 + i * 120} />)}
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
