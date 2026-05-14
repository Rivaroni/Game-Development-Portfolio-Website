/**
 * PROJECTS tab — STAGE SELECT screen (v2 — full arcade cabinet).
 * Left rail: numbered stage list, click to load.
 * Right: cabinet display with marquee chase-lights, CRT screen,
 *   big stage-number marquee, difficulty meter, and a giant
 *   glowing PRESS PLAY button. Selection plays a screen-wipe
 *   transition like a CRT powering on.
 */
import { useEffect, useRef, useState } from 'react';
import PixelIcon from '../components/PixelIcon.jsx';

const STAGES = [
  {
    title: 'Animal Crossing: New Lead',
    code:  'ACNL',
    tagline: "Animal Crossing — but it's a first-person shooter.",
    platforms: ['PC', 'MAC'],
    tech: ['Unity', 'C#', 'Blender'],
    rating: 5.0,
    difficulty: 5,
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
    difficulty: 4,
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
    difficulty: 5,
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
    difficulty: 3,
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
    difficulty: 3,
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
    difficulty: 2,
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

function DiffMeter({ value }) {
  return (
    <div className="stage-diff">
      <span className="diff-label">DIFFICULTY</span>
      <span className="diff-meter" aria-label={`Difficulty ${value} of 5`}>
        {[1,2,3,4,5].map((i) => (
          <span key={i} className={`diff-cell ${i <= value ? 'on' : ''}`}
            style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </span>
    </div>
  );
}

export default function ProjectsTab() {
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [wipeKey, setWipeKey] = useState(0);
  const stage = STAGES[idx];
  const playRef    = useRef(null);
  const cabinetRef = useRef(null);
  const firstRenderRef = useRef(true);

  // Trigger a brief loading + wipe whenever stage changes.
  useEffect(() => {
    setLoading(true);
    setWipeKey((k) => k + 1);
    const t = setTimeout(() => setLoading(false), 420);

    // Mobile: smooth-scroll the cabinet into view after the user picks a stage.
    // Skip the very first render so we don't jolt the page on mount.
    if (!firstRenderRef.current &&
        typeof window !== 'undefined' &&
        window.matchMedia('(max-width: 900px)').matches) {
      cabinetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    firstRenderRef.current = false;
    return () => clearTimeout(t);
  }, [idx]);

  // Arrow keys + Enter to "play" — feels like a real cab.
  useEffect(() => {
    const onKey = (e) => {
      // Ignore if user is in a text field
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setIdx((i) => (i + 1) % STAGES.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setIdx((i) => (i - 1 + STAGES.length) % STAGES.length);
      } else if (e.key === 'Enter') {
        const primary = stage.links.find((l) => l.primary);
        if (primary) {
          // brief click animation feedback
          playRef.current?.classList.add('clicked');
          setTimeout(() => playRef.current?.classList.remove('clicked'), 200);
          window.open(primary.href, '_blank', 'noreferrer');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  const primary   = stage.links.find((l) => l.primary);
  const secondary = stage.links.filter((l) => !l.primary);

  return (
    <div className="stage-select">
      <header className="stage-select-head">
        <h2>
          <span className="glitch" data-text="STAGE SELECT">STAGE SELECT</span>
        </h2>
        <div className="subhead">
          STAGE <span className="ticker" key={`t-${idx}`}>
            {String(idx + 1).padStart(2, '0')}
          </span> / {String(STAGES.length).padStart(2, '0')}
          <span style={{ marginLeft: 12, opacity: 0.7 }}>↑ ↓  ENTER</span>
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

        {/* RIGHT — cabinet display with marquee chase lights */}
        <div ref={cabinetRef} className="stage-cabinet marquee-frame hum">
          <div className="crt-glow" aria-hidden="true" />

          {/* Screen-wipe + loading flash on every stage change */}
          <div className="screen-wipe" key={`wipe-${wipeKey}`} aria-hidden="true" />
          {loading && (
            <div className="stage-loading">
              <div className="loading-text">▶ LOADING STAGE {String(idx + 1).padStart(2, '0')}</div>
              <div className="loading-bar"><span /></div>
            </div>
          )}

          <div className={`stage-display ${loading ? 'is-loading' : ''}`} key={stage.code}>
            <div className="stage-screen scanline-crawl">
              <img src={stage.shot} alt={`${stage.title} screenshot`} loading="lazy" />
              <div className="scanlines" aria-hidden="true" />
              <div className="stage-overlay">
                <span className="stage-tag">{stage.code} · {stage.year}</span>
              </div>
            </div>

            <div className="stage-info">
              {/* Big stage-number marquee */}
              <div className="stage-marquee" aria-hidden="true">
                <span className="big-num">{String(idx + 1).padStart(2, '0')}</span>
                <span>NOW PLAYING</span>
              </div>

              <h3>{stage.title}</h3>
              <p className="stage-tagline">{stage.tagline}</p>

              <div className="stage-stats">
                <div className="stat">
                  <span className="stat-label">RATING</span>
                  <Stars value={stage.rating} />
                </div>
                <DiffMeter value={stage.difficulty} />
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
                {primary && (
                  <a
                    ref={playRef}
                    href={primary.href}
                    target="_blank"
                    rel="noreferrer"
                    className="press-play"
                  >
                    <PixelIcon name="coin" size={18} className="coin-spin" />
                    ▶ PRESS PLAY
                  </a>
                )}
                {secondary.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                    className="stage-btn"
                  >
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
