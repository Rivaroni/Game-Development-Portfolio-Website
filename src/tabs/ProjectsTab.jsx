/**
 * PROJECTS tab — SF2-style PLAYER SELECT screen.
 *
 * Layout (homage to Street Fighter II / Marvel vs Capcom character select):
 *   ┌─────────────────────────────────────────────────────────┐
 *   │              ★ PLAYER  SELECT ★              FREE PLAY  │
 *   ├──────────────────┬──────────────────────────────────────┤
 *   │                  │  ┌───┬───┬───┐                       │
 *   │   BIG FEATURED   │  │ 1 │ 2 │ 3 │   2-row portrait      │
 *   │   PORTRAIT of    │  ├───┼───┼───┤   grid of projects    │
 *   │   focused proj   │  │ 4 │ 5 │ 6 │   (3 cols × 2 rows)   │
 *   │   + name + tag   │  └───┴───┴───┘                       │
 *   └──────────────────┴──────────────────────────────────────┘
 *
 * Clicking a tile opens the existing stage-info modal (unchanged) so
 * the popup experience stays intact — we're just changing what sits
 * behind the modal.
 *
 * Keyboard:
 *   ← / → / ↑ / ↓   walk the 2D grid cursor between tiles
 *   Enter           open the modal for the focused tile
 *   Esc             close the modal
 *
 * Open/close animation uses the same 4-step CRT power-on flash as
 * before, matching the rest of the cabinet UI.
 */
import { useEffect, useRef, useState } from 'react';

const STAGES = [
  {
    title: 'Froggy Ascent',
    code:  'FROG',
    tagline: 'Rage platformer — swing up a mountain with a sticky frog tongue.',
    platforms: ['iOS'],
    tech: ['Unity', 'C#', 'Mobile'],
    year: 2025,
    blurb:
      'Solo capstone shipped to the App Store: vertical platformer with tongue-grapple physics.',
    shot:  '/projects/froggy-ascent.jpg',
    links: [
      { label: 'PLAY',   href: 'https://apps.apple.com/us/app/froggy-ascent/id6741694100', primary: true },
      { label: 'GITHUB', href: 'https://github.com/Rivaroni/Froggy-Ascent' },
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
    shot:  '/projects/zuks-delivery.jpg',
    links: [
      { label: 'PLAY',   href: 'https://pomjellies.itch.io/zuks-delivery', primary: true },
      { label: 'GITHUB', href: 'https://github.com/21ttran11/ZuksDelivery' },
    ],
  },
  {
    // My first App Store launch (Jun–Aug 2021). Since pulled from the
    // store, so there's no PLAY link.
    title: 'Meteor Rush',
    code:  'MTOR',
    tagline: "One-tap arcade — guide meteors into Earth's orbit. My first App Store launch.",
    platforms: ['iOS'],
    tech: ['100 Levels', 'Skin Shop', 'One-Tap'],
    year: 2021,
    blurb:
      '100 levels, an in-game shop with unlockable skins, and precision collision-avoidance gameplay.',
    shot:  '/projects/meteor-rush.png',
    links: [],
  },
  {
    title: 'Savor',
    code:  'SAVR',
    tagline: 'Cook through memories from a hidden family cookbook.',
    platforms: ['WEB'],
    tech: ['Unity', 'C#', 'Game Jam'],
    year: 2025,
    blurb:
      'Narrative cooking game co-developed with MacDudeDude and pomjellies.',
    shot:  '/projects/savor.jpg',
    links: [
      { label: 'PLAY', href: 'https://macdudedude.itch.io/savor', primary: true },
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
    title: 'Cuphead VR',
    code:  'CPVR',
    tagline: 'My Cuphead fan game rebuilt for VR, with a new boss made for 360° combat.',
    platforms: ['QUEST'],
    tech: ['Unity', 'C#', 'VR'],
    year: 2024,
    blurb:
      'VR port of Cuphead FPS: hand tracking, motion aiming, comfort locomotion, and a VR-only boss fight.',
    shot:  '/projects/cuphead-vr.jpg',
    links: [
      { label: 'PLAY', href: 'https://sidequestvr.com/app/29041/cuphead-vr', primary: true },
    ],
  },
  /* To add a locked "COMING SOON" tile later, push an entry with
     `comingSoon: true` (code '???', empty shot/links) — the JSX
     renders it as a silhouette with no modal. */
];

/* The portrait grid is 3 columns wide × 2 rows tall — exactly fits
   STAGES.length = 6. If a 7th project is added later, expand GRID_COLS
   or wrap to a third row. */
const GRID_COLS = 3;

export default function ProjectsTab({ initialOpenCode, onConsumeInitialOpen }) {
  // `cursorIdx` = which tile is currently focused (drives the big portrait)
  // `openIdx`   = which tile's modal is open (null = no modal)
  // `isClosing` = the modal is playing its CRT power-off animation before
  //               unmounting. While true we keep rendering `openIdx`'s
  //               stage data so the exit animation has something to draw.
  const [cursorIdx, setCursorIdx] = useState(0);
  const [openIdx, setOpenIdx] = useState(null);
  const [isClosing, setIsClosing] = useState(false);

  // How long the modal close animation takes. Must match the
  // `stage-modal-out` keyframe duration in global.css (140ms).
  const CLOSE_ANIM_MS = 140;

  // Cache the node that triggered the modal so we can restore focus on
  // close — standard modal a11y pattern.
  const triggerRef = useRef(null);
  const closeBtnRef = useRef(null);
  const nodeRefs = useRef([]);
  const closeTimerRef = useRef(null);

  // Open the modal — also moves the cursor so the grid shows you which
  // tile is currently being inspected. Locked ("coming soon") tiles
  // still move the cursor but DON'T open a modal — there's nothing
  // behind them yet.
  const openStage = (i) => {
    triggerRef.current = nodeRefs.current[i] ?? null;
    setCursorIdx(i);
    if (STAGES[i]?.comingSoon) return;
    // If we're mid-close, cancel the pending unmount and reopen.
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsClosing(false);
    setOpenIdx(i);
  };

  // CRT power-off close: flip `isClosing` so the CSS exit animation
  // plays, then unmount the modal once it finishes. Guards against
  // double-fires (Esc + button click) by checking the timer ref.
  const closeStage = () => {
    if (closeTimerRef.current || openIdx === null) return;
    setIsClosing(true);
    closeTimerRef.current = setTimeout(() => {
      setOpenIdx(null);
      setIsClosing(false);
      closeTimerRef.current = null;
      // Defer focus restoration until after React's commit so the modal
      // is actually unmounted and the node is back in the tab order.
      requestAnimationFrame(() => triggerRef.current?.focus());
    }, CLOSE_ANIM_MS);
  };

  // Tidy up the close timer if ProjectsTab unmounts mid-animation.
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  // External deep-link: if a sibling tab (e.g. BackgroundTab's flag
  // buttons) hands us a stage code, find that stage, move the cursor
  // to it, and open the modal. We then notify the parent to clear the
  // request so re-renders don't re-trigger the open. Runs once per
  // unique non-null code.
  useEffect(() => {
    if (!initialOpenCode) return;
    const i = STAGES.findIndex((s) => s.code === initialOpenCode);
    if (i === -1) {
      onConsumeInitialOpen?.();
      return;
    }
    // Defer one frame so the grid + node refs are in the DOM, then
    // open the stage. openStage handles the closing-state cancel +
    // cursor move for us.
    const raf = requestAnimationFrame(() => {
      openStage(i);
      onConsumeInitialOpen?.();
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOpenCode]);

  // Focus the close button when the modal opens so Esc / Enter feel
  // immediately responsive.
  useEffect(() => {
    if (openIdx !== null) {
      requestAnimationFrame(() => closeBtnRef.current?.focus());
    }
  }, [openIdx]);

  // Keyboard: 2D grid nav — ↑↓←→ walk the cursor when closed, Esc closes
  // the modal, Enter opens the focused stage's modal.
  //
  // IMPORTANT: this listener is registered in CAPTURE phase so it runs
  // BEFORE GameScene's own window keydown listener (which also listens
  // for Esc to return to the title screen). When the modal is open and
  // we consume Esc, we call stopImmediatePropagation() to stop ALL
  // remaining listeners on `window` — otherwise pressing Esc would
  // close the modal AND exit back to the title screen in one tap.
  // Small helpers that nudge the physical cabinet controls so the
  // joystick visibly leans and the SELECT/BACK buttons depress whenever
  // this tab handles a key locally. Because we stopImmediatePropagation
  // on these keys (to avoid GameScene + the cabinet's own window
  // listeners reacting), the cabinet would otherwise sit still while
  // the cursor moves — disconnecting the on-screen UI from the physical
  // controls. Custom events bypass the propagation guard cleanly.
  const tiltStick = (dir) => {
    window.dispatchEvent(new CustomEvent('cabinet:tilt', { detail: { dir } }));
  };
  const pressCabinetBtn = (key) => {
    window.dispatchEvent(new CustomEvent('cabinet:press', { detail: { key } }));
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;

      // While the modal is open, only handle Esc — let the rest of the
      // page keyboard nav pause so it doesn't fight the modal.
      if (openIdx !== null) {
        if (e.key === 'Escape') {
          e.preventDefault();
          // Block GameScene's Esc → exit-to-title listener from firing.
          e.stopImmediatePropagation();
          // Animate the navy BACK button on the cabinet.
          pressCabinetBtn('Escape');
          closeStage();
        }
        return;
      }

      const cols = GRID_COLS;
      const total = STAGES.length;

      if (e.key === 'ArrowRight') {
        // Walks the cursor 0 → 8 across all rows. ONLY when sitting on
        // the very last tile does the key bubble out to GameScene so it
        // can switch to the next tab.
        if (cursorIdx === total - 1) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        tiltStick('right');
        setCursorIdx((i) => i + 1);
      } else if (e.key === 'ArrowLeft') {
        // Walks the cursor 8 → 0 across all rows. ONLY when sitting on
        // tile 0 does the key bubble out to GameScene so it can switch
        // to the previous tab.
        if (cursorIdx === 0) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        tiltStick('left');
        setCursorIdx((i) => i - 1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopImmediatePropagation();
        tiltStick('down');
        setCursorIdx((i) => {
          // Step down one row; if we'd run off the bottom, wrap to the
          // same column in the top row.
          const next = i + cols;
          return next < total ? next : i % cols;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopImmediatePropagation();
        tiltStick('up');
        setCursorIdx((i) => {
          // Step up one row; if we'd run off the top, wrap to the same
          // column in the LAST row that has a tile.
          const next = i - cols;
          if (next >= 0) return next;
          // Find the bottom-most tile in this column.
          const col = i % cols;
          let bottom = col;
          for (let k = col; k < total; k += cols) bottom = k;
          return bottom;
        });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        // Animate the white SELECT button on the cabinet.
        pressCabinetBtn('Enter');
        openStage(cursorIdx);
      }
    };
    // Capture phase so this listener fires BEFORE GameScene's
    // window-level Esc handler. Combined with stopImmediatePropagation
    // above, this prevents Esc-to-close-modal from also exiting the
    // tab back to the title screen.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorIdx, openIdx]);

  const focused = STAGES[cursorIdx];
  const openStageData = openIdx !== null ? STAGES[openIdx] : null;
  const primary   = openStageData?.links.find((l) => l.primary);
  const secondary = openStageData?.links.filter((l) => !l.primary) ?? [];

  return (
    <div className={`world-select player-select ${openIdx !== null ? 'has-modal' : ''}`}>
      {/* ── HEADER ─────────────────────────────────────────── */}
      <header className="world-head ps-head">
        <h2><span className="ps-title">STAGE SELECT</span></h2>
        <div className="world-subhead ps-subhead">
          STAGE <span className="ticker" key={`t-${cursorIdx}`}>
            {String(cursorIdx + 1).padStart(2, '0')}
          </span>
          <span className="world-dim"> / {String(STAGES.length).padStart(2, '0')}</span>
          <span className="world-hint">  ▲ ▼ ◀ ▶  ENTER</span>
        </div>
      </header>

      {/* ── PLAYER SELECT PANEL ─────────────────────────────── */}
      <div className="ps-panel" role="region" aria-label="Player select">

        {/* ── LEFT: BIG FEATURED PORTRAIT of the focused project ──
             Mirrors the giant character portrait in the SF2 reference.
             Re-keys on cursorIdx so the CRT power-on flash fires
             each time you move the cursor.
             Locked ("coming soon") tiles show a silhouette panel
             instead of the screenshot. */}
        <div className={`ps-featured ${focused.comingSoon ? 'is-locked' : ''}`}>
          <div className="ps-featured-frame">
            {focused.comingSoon ? (
              <div className="ps-featured-locked" aria-hidden="true">
                <div className="ps-locked-glyph">?</div>
                <div className="ps-locked-text">COMING<br />SOON</div>
              </div>
            ) : (
              <img
                src={focused.shot}
                alt={`${focused.title} portrait`}
                className="ps-featured-img"
              />
            )}
            {/* Code badge in the corner */}
            <span className="ps-featured-badge">{focused.code}</span>
          </div>
          {/* Big graffiti-style name label */}
          <div className="ps-featured-name" aria-hidden="true">
            {focused.code}
          </div>
          <div className="ps-featured-meta">
            <div className="ps-featured-title">{focused.title}</div>
            <div className="ps-featured-tagline">{focused.tagline}</div>
          </div>
        </div>

        {/* ── RIGHT: 3×2 PORTRAIT GRID ────────────────────────
             Each tile is a chunky pixel-bordered character-portrait box
             with the project's code label badge — SF2 character-select
             style. */}
        <div
          className="ps-grid"
          role="listbox"
          aria-label="Project portraits"
        >
          {STAGES.map((s, i) => (
            <div key={`${s.code}-${i}`} className="ps-tile-wrap">
              {i === cursorIdx && (
                <>
                  {/* Player 1 indicator under the active tile, like
                      the SF2 "1P" tag in the reference. */}
                  <span className="ps-1p-tag" aria-hidden="true">1P</span>
                </>
              )}
              <button
                ref={(el) => (nodeRefs.current[i] = el)}
                role="option"
                aria-selected={i === cursorIdx}
                aria-haspopup={s.comingSoon ? undefined : 'dialog'}
                aria-disabled={s.comingSoon || undefined}
                className={`ps-tile ${i === cursorIdx ? 'active' : ''} ${s.comingSoon ? 'locked' : ''}`}
                onClick={() => openStage(i)}
                onMouseEnter={() => setCursorIdx(i)}
                onFocus={() => setCursorIdx(i)}
                title={s.comingSoon ? 'Coming soon' : s.title}
              >
                <span className="ps-tile-thumb">
                  {s.comingSoon ? (
                    <span className="ps-tile-locked" aria-hidden="true">?</span>
                  ) : (
                    <img src={s.shot} alt="" loading="lazy" />
                  )}
                </span>
                <span className="ps-tile-label">{s.code}</span>
                {i === cursorIdx && (
                  <span className="ps-tile-corner tl" aria-hidden="true" />
                )}
                {i === cursorIdx && (
                  <span className="ps-tile-corner tr" aria-hidden="true" />
                )}
                {i === cursorIdx && (
                  <span className="ps-tile-corner bl" aria-hidden="true" />
                )}
                {i === cursorIdx && (
                  <span className="ps-tile-corner br" aria-hidden="true" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ── STAGE INFO MODAL — CRT power-on/off animations ── */}
      {openStageData && (
        <div
          className={`stage-modal-backdrop ${isClosing ? 'is-closing' : ''}`}
          role="presentation"
          onClick={closeStage}
        >
          <div
            className={`stage-modal ${isClosing ? 'is-closing' : ''}`}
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
                X
              </button>
            </div>

            {/* CRT screen inside the modal */}
            <div className="stage-modal-crt">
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
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
