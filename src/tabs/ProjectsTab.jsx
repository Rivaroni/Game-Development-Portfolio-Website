/**
 * PROJECTS tab — STAGE SELECT screen.
 * Left rail: numbered stage list, click to load.
 * Right: big "stage cabinet" with screenshot, stats, and PLAY button.
 * A short LOADING flash plays on every stage swap to make it feel like
 * the cabinet is booting a new game.
 */
import { useEffect, useState } from 'react';
import PixelIcon from '../components/PixelIcon.jsx';

const STAGES = [
  {
    title: 'Animal Crossing: New Lead',
    code:  'ACNL',
    tagline: "Animal Crossing — but it's a first-person shooter.",
    platforms: ['PC', 'MAC'],
    tech: ['Unity', 'C#', 'Blender'],
    rating: 5.0,
    year: 2025,
    blurb:
      "The Mayor has had enough. Open-world FPS with 8 unique weapons and a final boss fight against Isabelle's fluffy militia.",
    shot:  'https://img.itch.zone/aW1nLzI1MzU5OTEwLmpwZWc=/original/w9eL6V.jpeg',
    links: [
      { label: 'PLAY',   href: 'https://rivaroni.itch.io/animal-crossing-new-lead', primary: true },
      { label: 'DEVLOG', href: 'https://www.youtube.com/watch?v=o6e8qT4cv9U' },
    ],
  },
  {
    title: 'Graveyard Shift',
    code:  'GHST',
    tagline: 'Stealth horror at the Krusty Krab.',
    platforms: ['PC', 'MAC'],
    tech: ['Unity', 'C#', 'Custom AI'],
    rating: 4.4,
    year: 2025,
    blurb:
      'Survive the Hash Slinging Slasher. Smart enemy AI tracks sound and searches thoroughly — fool it with well-timed distractions and physics puzzles.',
    shot:  'https://img.itch.zone/aW1nLzE5NTgxOTY5LnBuZw==/original/UOfe%2Bs.png',
    links: [
      { label: 'PLAY',   href: 'https://rivaroni.itch.io/graveyard-shift', primary: true },
      { label: 'DEVLOG', href: 'https://www.youtube.com/watch?v=Mbmhfkg8Myc' },
    ],
  },
  {
    title: 'Cuphead FPS',
    code:  'CPHD',
    tagline: 'The bullet hell, reimagined in first person.',
    platforms: ['PC', 'MAC'],
    tech: ['Unity', 'C#', '3D recreation'],
    rating: 5.0,
    year: 2022,
    blurb:
      'A faithful 3D FPS remake of Cuphead. Fight Cagney Carnation across Floral Fury and Botanic Panic with post-launch patches and devlogs.',
    shot:  'https://img.itch.zone/aW1nLzkxNDA4NTYucG5n/original/kRaw1%2B.png',
    links: [
      { label: 'PLAY',    href: 'https://rivaroni.itch.io/cuphead-fps', primary: true },
      { label: 'CHANNEL', href: 'https://www.youtube.com/@MichaelRivaroni' },
    ],
  },
  {
    title: 'Brawl Stars FPS',
    code:  'BRWL',
    tagline: 'Brawl Stars characters and maps — in first person.',
    platforms: ['PC', 'MAC'],
    tech: ['Unity', 'C#', 'AI'],
    rating: 4.0,
    year: 2022,
    blurb:
      "My first 3D game and first attempt at enemy AI. Fast-paced FPS reimagining of Supercell's Brawl Stars. The build that taught me 3D fundamentals.",
    shot:  'https://img.itch.zone/aW1nLzI1MjkyMTMzLnBuZw==/original/8HrarE.png',
    links: [
      { label: 'PLAY',   href: 'https://rivaroni.itch.io/brawl-stars-fps', primary: true },
      { label: 'DEVLOG', href: 'https://www.youtube.com/watch?v=V0qjoL47Yhc' },
    ],
  },
  {
    title: 'LearnLoop',
    code:  'LRNL',
    tagline: 'Native iOS app — collaboration project.',
    platforms: ['iOS'],
    tech: ['Swift', 'Xcode', 'UIKit'],
    rating: 4.0,
    year: 2024,
    blurb:
      'iOS app built with classmates. Published as part of my Swift/Xcode work — demonstrates Swift, UIKit/SwiftUI, and team collaboration via Git.',
    shot:  'https://avatars.githubusercontent.com/u/73720643?v=4',
    links: [
      { label: 'GITHUB', href: 'https://github.com/kla-rizza01/LearnLoop', primary: true },
    ],
  },
  {
    title: "Zuk's Delivery",
    code:  'ZUKS',
    tagline: 'Adventure game — co-developed.',
    platforms: ['PC'],
    tech: ['Unity', 'C#'],
    rating: 4.0,
    year: 2023,
    blurb:
      "Collaborative Unity adventure project. A playable build is on itch.io and the source is on GitHub.",
    shot:  'https://avatars.githubusercontent.com/u/73720643?v=4',
    links: [
      { label: 'PLAY',   href: 'https://pomjellies.itch.io/zuks-delivery', primary: true },
      { label: 'GITHUB', href: 'https://github.com/21ttran11/ZuksDelivery' },
    ],
  },
];

function Stars({ value }) {
  const full = Math.round(value);
  return (
    <span className="stage-stars" aria-label={`${value} out of 5`}>
      {[1,2,3,4,5].map((i) => (
        <PixelIcon key={i} name="star" size={14}
          style={{ opacity: i <= full ? 1 : 0.18 }}
        />
      ))}
    </span>
  );
}

export default function ProjectsTab() {
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const stage = STAGES[idx];

  // Trigger a 380ms "loading" flash whenever the stage changes.
  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [idx]);

  return (
    <div className="stage-select">
      <header className="stage-select-head">
        <h2>STAGE SELECT</h2>
        <div className="subhead">
          STAGE {String(idx + 1).padStart(2, '0')} / {String(STAGES.length).padStart(2, '0')}
        </div>
      </header>

      <div className="stage-select-grid">
        {/* LEFT — stage list */}
        <ul className="stage-list" role="listbox" aria-label="Stage select">
          {STAGES.map((s, i) => (
            <li key={s.code}>
              <button
                role="option"
                aria-selected={i === idx}
                className={`stage-row ${i === idx ? 'active' : ''}`}
                onClick={() => setIdx(i)}
              >
                <span className="stage-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="stage-name">
                  <span className="stage-code">{s.code}</span>
                  <span className="stage-title">{s.title}</span>
                </span>
                {i === idx && <span className="stage-cursor" aria-hidden="true">◀</span>}
              </button>
            </li>
          ))}
        </ul>

        {/* RIGHT — cabinet display */}
        <div className="stage-cabinet">
          {loading && (
            <div className="stage-loading">
              <div className="loading-text">▶ LOADING STAGE {String(idx + 1).padStart(2, '0')}</div>
              <div className="loading-bar"><span /></div>
            </div>
          )}

          <div className={`stage-display ${loading ? 'is-loading' : ''}`} key={stage.code}>
            <div className="stage-screen">
              <img src={stage.shot} alt={`${stage.title} screenshot`} loading="lazy" />
              <div className="stage-overlay">
                <span className="stage-tag">{stage.code} · {stage.year}</span>
              </div>
            </div>

            <div className="stage-info">
              <h3>{stage.title}</h3>
              <p className="stage-tagline">{stage.tagline}</p>

              <div className="stage-stats">
                <div className="stat">
                  <span className="stat-label">RATING</span>
                  <Stars value={stage.rating} />
                </div>
                <div className="stat">
                  <span className="stat-label">PLATFORM</span>
                  <span className="stat-value">
                    {stage.platforms.map((pl) => (
                      <span key={pl} className="platform">{pl}</span>
                    ))}
                  </span>
                </div>
                <div className="stat">
                  <span className="stat-label">TECH</span>
                  <span className="stat-value tech-chips">
                    {stage.tech.map((t) => <span key={t} className="tech-chip">{t}</span>)}
                  </span>
                </div>
              </div>

              <p className="stage-blurb">{stage.blurb}</p>

              <div className="stage-actions">
                {stage.links.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                    className={`stage-btn ${l.primary ? 'primary' : ''}`}
                  >
                    {l.primary && <PixelIcon name="coin" size={16} />}
                    ▸ {l.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
