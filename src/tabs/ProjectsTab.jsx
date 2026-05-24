/**
 * PROJECTS tab — WORLD MAP only, popup on stage select.
 *
 * The page itself IS the Mario 3 world map:
 *   - Stage nodes laid out horizontally along a dotted PICO-8 path
 *   - Each node is a tiny pixel-screenshot thumb with stage number
 *   - Mario-style ▼ cursor blinks/bobs over the currently focused node
 *
 * Clicking any node opens a chunky retro modal (Metroid scan / Mario
 * pause-screen style) with the project's CRT screenshot, title, year,
 * tagline, tech + platform chips, blurb, and action buttons.
 *
 * The map stays dimly visible behind the modal so you keep your
 * sense of "which stage am I looking at".
 *
 * Keyboard:
 *   ← / →   move the cursor between stages
 *   Enter   open the modal for the focused stage
 *   Esc     close the modal
 *
 * Open/close animation is a 4-step CRT power-on flash — same recipe
 * as the title screen's PRESS START flash. Pure pixel-stepped motion.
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
      'Open-world FPS with 8 weapons and a boss fight against Isabelle.',
    shot:  'https://img.itch.zone/aW1nLzI1MzU5OTEwLmpwZWc=/original/w9eL6V.jpeg',
    links: [
      { label: 'PLAY',   href: 'https://rivaroni.itch.io/animal-crossing-new-lead', primary: true },
      { label: 'DEVLOG', href: 'https://www.youtube.com/watch?v=o6e8qT4cv9U' },
      { label: 'GITHUB', href: 'https://github.com/Rivaroni' },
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
      'Survive the Slasher with smart sound-tracking enemy AI.',
    shot:  'https://img.itch.zone/aW1nLzE5NTgxOTY5LnBuZw==/original/UOfe%2Bs.png',
    links: [
      { label: 'PLAY',   href: 'https://rivaroni.itch.io/graveyard-shift', primary: true },
      { label: 'DEVLOG', href: 'https://www.youtube.com/watch?v=Mbmhfkg8Myc' },
      { label: 'GITHUB', href: 'https://github.com/Rivaroni' },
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
      'Faithful 3D FPS remake. Fight Cagney Carnation in Floral Fury.',
    shot:  'https://img.itch.zone/aW1nLzkxNDA4NTYucG5n/original/kRaw1%2B.png',
    links: [
      { label: 'PLAY',    href: 'https://rivaroni.itch.io/cuphead-fps', primary: true },
      { label: 'DEVLOG',  href: 'https://www.youtube.com/@MichaelRivaroni' },
      { label: 'GITHUB',  href: 'https://github.com/Rivaroni' },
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
      'My first 3D game and first crack at enemy AI.',
    shot:  'https://img.itch.zone/aW1nLzI1MjkyMTMzLnBuZw==/original/8HrarE.png',
    links: [
      { label: 'PLAY',   href: 'https://rivaroni.itch.io/brawl-stars-fps', primary: true },
      { label: 'DEVLOG', href: 'https://www.youtube.com/watch?v=V0qjoL47Yhc' },
      { label: 'GITHUB', href: 'https://github.com/Rivaroni' },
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
      'Published iOS app — built with classmates in Swift/UIKit.',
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
      'Collaborative Unity adventure — playable build on itch.io.',
    shot:  'https://avatars.githubusercontent.com/u/73720643?v=4',
    links: [
      { label: 'PLAY',   href: 'https://pomjellies.itch.io/zuks-delivery', primary: true },
      { label: 'GITHUB', href: 'https://github.com/21ttran11/ZuksDelivery' },
    ],
  },
];

export default function ProjectsTab() {
  // `cursorIdx` = where the Mario ▼ cursor is parked on the map
  // `openIdx`   = which stage's modal is open (null = no modal)
  const [cursorIdx, setCursorIdx] = useState(0);
  const [openIdx, setOpenIdx] = useState(null);

  // Cache the node that triggered the modal so we can restore focus on
  // close — standard modal a11y pattern.
  const triggerRef = useRef(null);
  const closeBtnRef = useRef(null);
  const nodeRefs = useRef([]);

  // Open the modal — also moves the cursor so the map shows you which
  // node is currently being inspected.
  const openStage = (i) => {
    triggerRef.current = nodeRefs.current[i] ?? null;
    setCursorIdx(i);
    setOpenIdx(i);
  };

  const closeStage = () => {
    setOpenIdx(null);
    // Defer focus restoration until after React's commit so the modal
    // is actually unmounted and the node is back in the tab order.
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  // Focus the close button when the modal opens so Esc / Enter feel
  // immediately responsive.
  useEffect(() => {
    if (openIdx !== null) {
      requestAnimationFrame(() => closeBtnRef.current?.focus());
    }
  }, [openIdx]);

  // Keyboard: ← / → walk the cursor when closed, Esc closes the modal,
  // Enter opens the focused stage's modal.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;

      // While the modal is open, only handle Esc — let the rest of the
      // page keyboard nav pause so it doesn't fight the modal.
      if (openIdx !== null) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeStage();
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCursorIdx((i) => (i + 1) % STAGES.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCursorIdx((i) => (i - 1 + STAGES.length) % STAGES.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        openStage(cursorIdx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorIdx, openIdx]);

  const openStageData = openIdx !== null ? STAGES[openIdx] : null;
  const primary   = openStageData?.links.find((l) => l.primary);
  const secondary = openStageData?.links.filter((l) => !l.primary) ?? [];

  return (
    <div className={`world-select map-only ${openIdx !== null ? 'has-modal' : ''}`}>
      {/* ── HEADER ─────────────────────────────────────────── */}
      <header className="world-head">
        <h2><span className="glitch" data-text="STAGE SELECT">STAGE SELECT</span></h2>
        <div className="world-subhead">
          <span className="world-tag">WORLD 1</span>
          <span className="world-divider">•</span>
          STAGE <span className="ticker" key={`t-${cursorIdx}`}>
            {String(cursorIdx + 1).padStart(2, '0')}
          </span>
          <span className="world-dim"> / {String(STAGES.length).padStart(2, '0')}</span>
          <span className="world-hint">  ◀  ▶  ENTER</span>
        </div>
      </header>

      {/* ── WORLD MAP — SMB3-style 2D path layout ─────────────────
           The map is a relative-positioned canvas. Stage tiles are
           absolutely positioned at fixed % coordinates that mirror
           SMB3 World 1's tile layout (1 TL, 2 TC, 3 TR, 4 MR, 5 BL,
           6 BC, START left-mid, castle BR). An SVG layer underneath
           draws the coral path that snakes through every tile. */}
      <div
        className="world-map-bar big world-map-2d"
        role="listbox"
        aria-label="Stage map"
      >
        {/* Path layer — single snake polyline visiting every node in
            visit order:
              START → 1 → 2 → 3 → 4 → 5 → 6 → END
            Stage layout (3-tier SMB3 snake):
              top    (y=110):  1   2   3
              middle (y=300):          4  (the path drops from 3, then
                                          travels left to 5)
              middle (y=300): 5          (5 lives at the LEFT of the
                                          middle row so the path's
                                          horizontal sweep clears it)
              bottom (y=490):       6 → END
            All segments are pure horizontal/vertical — no diagonals.
            Coordinates live on a 1000×600 canvas the SVG stretches to
            fill the padded map area. */}
        <svg
          className="world-map-paths"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points="
              80,300
              140,300
              140,110
              260,110
              500,110
              740,110
              740,300
              260,300
              260,490
              500,490
              920,490
            "
            fill="none"
            stroke="var(--accent-yellow)"
            strokeWidth="8"
            strokeDasharray="14 10"
            strokeLinecap="square"
            strokeLinejoin="miter"
            className="world-path-dash"
          />
        </svg>

        {/* START tile — far left, middle row (path origin 80,300). */}
        <div
          className="world-tile-static world-tile-start"
          aria-hidden="true"
          style={{ left: '8%',  top: '50%' }}
        >
          START
        </div>

        {/* END tile — far right on the bottom row (path endpoint 920,490).
            Same y as stage 6 so the closing dashed segment runs straight.
            Castle pixel art will replace this later. */}
        <div
          className="world-tile-static world-tile-end"
          aria-hidden="true"
          style={{ left: '92%', top: '82%' }}
        >
          END
        </div>

        {/* Stage tiles positioned at the snake-path waypoints.
            Top row (1,2,3) at y=18%; middle row (4 right, 5 left) at
            y=50%; bottom row (6) at y=82%. Columns at 26 / 50 / 74
            give every tile >120px clear space on a typical map width. */}
        {STAGES.map((s, i) => {
          // Coords match the polyline waypoints (canvas is 1000×600).
          // Row y%: top 110/600≈18%, middle 300/600=50%, bottom 490/600≈82%.
          const POS = [
            { left: '26%', top: '18%' },  // 1 TL  (260, 110)
            { left: '50%', top: '18%' },  // 2 TC  (500, 110)
            { left: '74%', top: '18%' },  // 3 TR  (740, 110)
            { left: '74%', top: '50%' },  // 4 MR  (740, 300) — below 3
            { left: '26%', top: '50%' },  // 5 ML  (260, 300) — under stage 1
            { left: '50%', top: '82%' },  // 6 BC  (500, 490)
          ][i];
          return (
            <div
              key={s.code}
              className="world-node-wrap world-node-positioned"
              style={POS}
            >
              {i === cursorIdx && (
                <span className="world-cursor" aria-hidden="true">▼</span>
              )}
              <button
                ref={(el) => (nodeRefs.current[i] = el)}
                role="option"
                aria-selected={i === cursorIdx}
                aria-haspopup="dialog"
                className={`world-node ${i === cursorIdx ? 'active' : ''}`}
                onClick={() => openStage(i)}
                onFocus={() => setCursorIdx(i)}
                title={s.title}
              >
                <span className="world-node-thumb">
                  <img src={s.shot} alt="" loading="lazy" />
                </span>
                <span className="world-node-num">{String(i + 1).padStart(2, '0')}</span>
              </button>
              <span className="world-node-code">{s.code}</span>
            </div>
          );
        })}

        <div className="world-map-foot world-map-foot-2d">
          ▸ SELECT A STAGE TO VIEW INTEL
        </div>
      </div>

      {/* ── STAGE INFO MODAL — fills the full stage-select panel ── */}
      {openStageData && (
        <div
          className="stage-modal-backdrop"
          role="presentation"
          onClick={closeStage}
        >
          <div
            className="stage-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="stage-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Title bar */}
            <div className="stage-modal-titlebar">
              <span className="stage-modal-stage">
                STAGE {String(openIdx + 1).padStart(2, '0')}
              </span>
              <span className="stage-modal-code">{openStageData.code}</span>
              <button
                ref={closeBtnRef}
                className="stage-modal-close"
                onClick={closeStage}
                aria-label="Close stage info"
              >
                [ X ]
              </button>
            </div>

            {/* CRT screen inside the modal */}
            <div className="stage-modal-crt scanline-crawl">
              <img
                src={openStageData.shot}
                alt={`${openStageData.title} screenshot`}
              />
              <div className="stage-modal-crt-tag">
                {openStageData.code} · {openStageData.year}
              </div>
              {/* Stepped CRT power-on flash, fires once per open */}
              <div className="crt-power-on" aria-hidden="true" />
            </div>

            {/* Project intel */}
            <div className="stage-modal-body">
              <div className="stage-modal-head">
                <h3 id="stage-modal-title">{openStageData.title}</h3>
                <span className="world-info-year">{openStageData.year}</span>
              </div>
              <p className="world-tagline">{openStageData.tagline}</p>

              <div className="world-chips">
                {openStageData.tech.map((t) => (
                  <span key={t} className="world-chip tech-chip">{t}</span>
                ))}
                {openStageData.platforms.map((pl) => (
                  <span key={pl} className="world-chip platform-chip">{pl}</span>
                ))}
              </div>
            </div>

            {/* Action bar — primary CTA on its own row, secondary buttons below */}
            <div className="stage-modal-actions">
              {primary && (
                <div className="stage-modal-actions-primary">
                  <a
                    href={primary.href}
                    target="_blank"
                    rel="noreferrer"
                    className="world-btn primary"
                  >
                    ▶ PRESS PLAY
                  </a>
                </div>
              )}
              <div className="stage-modal-actions-secondary">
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
                <button
                  type="button"
                  className="world-btn ghost"
                  onClick={closeStage}
                >
                  ✕ BACK TO MAP
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
