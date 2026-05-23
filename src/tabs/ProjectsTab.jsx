/**
 * PROJECTS tab — WORLD MAP stage select (Mario 3 style).
 *
 * Layout (top → bottom):
 *   1. Header: WORLD title + "STAGE N / TOTAL" ticker
 *   2. Big CRT screen — the currently selected project's screenshot
 *      with scanlines, scanline-crawl, and a stepped CRT power-on
 *      flash that re-fires every time the selection changes.
 *   3. Project info block — title + year, tagline, tech/platform
 *      chips, blurb, action buttons.
 *   4. World map — horizontal row of project "stage nodes" connected
 *      by dotted PICO-8 path tiles. Each node shows a tiny pixel
 *      screenshot thumb + code label. A Mario-style ▼ cursor blinks
 *      above the active node; clicking any node "walks" the cursor
 *      to it and powers up the CRT.
 *
 * Motion (moderate stepped):
 *   - Cursor blink + active-node halo  → steps(2)
 *   - CRT power-on (screen wipe)        → 4-step snap
 *   - Stage number ticker flip           → 3-step snap
 *   - Path tile drift                    → linear, very slow
 *   - Everything else is static.
 *
 * Keyboard:
 *   ← / →   walk between stages
 *   Enter   open primary link (PLAY)
 */
import { useEffect, useRef, useState } from 'react';

const STAGES = [
  {
    title: 'Animal Crossing: New Lead',
    code:  'ACNL',
    tagline: "Animal Crossing — but it's a first-person shooter.",
    platforms: ['PC', 'MAC'],
    tech: ['Unity', 'C#', 'Blender'],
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

export default function ProjectsTab() {
  const [idx, setIdx] = useState(0);
  // wipeKey bumps every selection so the CRT power-on flash re-fires
  // by keying off it. No timers, no manual state cleanup.
  const [wipeKey, setWipeKey] = useState(0);
  const stage = STAGES[idx];
  const playRef = useRef(null);

  // Re-trigger the CRT power-on whenever idx changes.
  useEffect(() => {
    setWipeKey((k) => k + 1);
  }, [idx]);

  // ← / → walks the cursor, Enter opens primary link.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIdx((i) => (i + 1) % STAGES.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIdx((i) => (i - 1 + STAGES.length) % STAGES.length);
      } else if (e.key === 'Enter') {
        const primary = stage.links.find((l) => l.primary);
        if (primary) {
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
    <div className="world-select">
      {/* ── HEADER ─────────────────────────────────────────── */}
      <header className="world-head">
        <h2><span className="glitch" data-text="STAGE SELECT">STAGE SELECT</span></h2>
        <div className="world-subhead">
          <span className="world-tag">WORLD 1</span>
          <span className="world-divider">•</span>
          STAGE <span className="ticker" key={`t-${idx}`}>
            {String(idx + 1).padStart(2, '0')}
          </span>
          <span className="world-dim"> / {String(STAGES.length).padStart(2, '0')}</span>
          <span className="world-hint">  ◀  ▶  ENTER</span>
        </div>
      </header>

      {/* ── BIG CRT SCREEN ─────────────────────────────────── */}
      <div className="world-crt marquee-frame">
        {/* Marquee chase-lights border (.marquee-frame::before)
            already exists in global.css — gives us the running pixel
            bulbs around the cabinet for free. */}
        <div className="world-crt-inner">
          <div className="world-crt-screen scanline-crawl">
            <img src={stage.shot} alt={`${stage.title} screenshot`} loading="lazy" />
            <div className="world-crt-overlay">
              <span className="world-crt-tag">{stage.code}</span>
              <span className="world-crt-year">{stage.year}</span>
            </div>
            {/* Stepped CRT power-on flash — re-fires per selection */}
            <div className="crt-power-on" key={`wipe-${wipeKey}`} aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* ── PROJECT INFO ───────────────────────────────────── */}
      <div className="world-info" key={`info-${idx}`}>
        <div className="world-info-head">
          <h3>{stage.title}</h3>
          <span className="world-info-year">{stage.year}</span>
        </div>
        <p className="world-tagline">{stage.tagline}</p>

        <div className="world-chips">
          {stage.tech.map((t) => (
            <span key={t} className="world-chip tech-chip">{t}</span>
          ))}
          {stage.platforms.map((pl) => (
            <span key={pl} className="world-chip platform-chip">{pl}</span>
          ))}
        </div>

        <p className="world-blurb">{stage.blurb}</p>

        <div className="world-actions">
          {primary && (
            <a
              ref={playRef}
              href={primary.href}
              target="_blank"
              rel="noreferrer"
              className="world-btn primary"
            >
              ▶ PRESS PLAY
            </a>
          )}
          {secondary.map((l) => (
            <a
              key={l.label}
              href={l.href}
              target="_blank"
              rel="noreferrer"
              className="world-btn"
            >
              ▸ {l.label}
            </a>
          ))}
        </div>
      </div>

      {/* ── WORLD MAP — Mario 3 path ───────────────────────── */}
      <div className="world-map-bar" role="listbox" aria-label="Stage map">
        <div className="world-map-path" aria-hidden="true" />
        <ul className="world-nodes">
          {STAGES.map((s, i) => (
            <li key={s.code} className="world-node-wrap">
              {/* Mario-style ▼ cursor — only shown above active node */}
              {i === idx && (
                <span className="world-cursor" aria-hidden="true">▼</span>
              )}
              <button
                role="option"
                aria-selected={i === idx}
                className={`world-node ${i === idx ? 'active' : ''}`}
                onClick={() => setIdx(i)}
                title={s.title}
              >
                <span className="world-node-thumb">
                  <img src={s.shot} alt="" loading="lazy" />
                </span>
                <span className="world-node-num">{String(i + 1).padStart(2, '0')}</span>
              </button>
              <span className="world-node-code">{s.code}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
