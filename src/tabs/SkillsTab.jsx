/**
 * SKILLS tab — character STAT SHEET.
 * Top: avatar + class + HP/MP bars that animate up on mount.
 * Below: four "ability trees" with pixel powerup chips.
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

function StatBar({ label, value, color, icon }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setW(value), 100);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <div className="stat-bar">
      <div className="stat-bar-head">
        <PixelIcon name={icon} size={18} />
        <span className="stat-bar-label">{label}</span>
        <span className="stat-bar-val">{value}/100</span>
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
      <header className="stat-sheet-head">
        <h2>CHARACTER SHEET</h2>
        <div className="subhead">PLAYER 1 STATS</div>
      </header>

      <div className="stat-sheet-top">
        <div className="player-card">
          <img src="/rivaroni-pixelLogo.svg" alt="" className="player-avatar" aria-hidden="true" />
          <div className="player-meta">
            <div className="player-name">MICHAEL RIVERA</div>
            <div className="player-class">CLASS — GAME DEVELOPER</div>
            <div className="player-tags">
              <span><PixelIcon name="heart" size={12}/> CS Grad</span>
              <span><PixelIcon name="star" size={12}/> 70K+ subs</span>
              <span><PixelIcon name="coin" size={12}/> 4 ships</span>
            </div>
          </div>
        </div>

        <div className="stat-bars">
          {STATS.map((s) => <StatBar key={s.label} {...s} />)}
        </div>
      </div>

      <h3 className="ability-head">ABILITY TREES</h3>
      <div className="ability-grid">
        {TREES.map((t) => (
          <div className="ability-tree" key={t.title} style={{ '--tree-color': t.color }}>
            <div className="tree-head">
              <PixelIcon name={t.icon} size={22} />
              <span className="tree-title">{t.title}</span>
            </div>
            <ul className="powerup-list">
              {t.items.map((it) => (
                <li key={it.name} className="powerup">
                  <span className={`rank rank-${it.rank}`}>{it.rank}</span>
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
