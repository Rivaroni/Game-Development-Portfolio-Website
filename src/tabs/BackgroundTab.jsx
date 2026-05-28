/**
 * BACKGROUND tab — WORLD MAP / Quest Log (v2).
 * - Flowing dashed path that scrolls (animated)
 * - Checkpoint cards reveal as they scroll into view (IntersectionObserver)
 * - Cleared checkpoints get a stamped "CLEARED" mark animation
 * - Current checkpoint sparkles + pulses
 * - Cleared checkpoints that map to a Stage in the PROJECTS tab have a
 *   clickable flag — clicking it jumps to the PROJECTS tab and opens the
 *   stage's modal automatically.
 */
import { useEffect, useRef, useState } from 'react';
import PixelIcon from '../components/PixelIcon.jsx';

// `projectCode` ties a checkpoint to a STAGE in ProjectsTab. When set,
// the flag becomes a clickable button that jumps to that stage's modal.
// Codes mirror STAGES[].code in src/tabs/ProjectsTab.jsx.
const CHECKPOINTS = [
  { year: '~2020', title: 'TUTORIAL ZONE',          note: 'Started @MichaelRivaroni — now 70K+ subs',      cleared: true  },
  { year: '2022',  title: 'WORLD 1 — BRAWL',        note: 'Brawl Stars FPS — first 3D Unity build',        cleared: true,  projectCode: 'BRWL' },
  { year: '2022',  title: 'WORLD 1 BOSS — CUPHEAD', note: 'Cuphead FPS shipped · ★ 5.0',                   cleared: true,  projectCode: 'CPHD' },
  { year: '2023',  title: 'WORLD 2 — WEB / 349',    note: 'CPSC 349 — final web project shipped',          cleared: true  },
  { year: '2024',  title: 'WORLD 2 — LEARNLOOP',    note: 'iOS app — Swift + Xcode',                       cleared: true,  projectCode: 'LRNL' },
  { year: '2024',  title: 'WORLD 2 BOSS — BEARWEAR',note: 'CPSC 362 Software Engineering team project',    cleared: true  },
  { year: '2024',  title: 'WORLD 3 — NEW LEAD',note: 'Animal Crossing: New Lead · ★ 5.0',             cleared: true,  projectCode: 'ACNL' },
  { year: '2025',  title: 'WORLD 3 BOSS — GRAVEYARD',    note: 'Graveyard Shift · ★ 4.4',                       cleared: true,  projectCode: 'GHST' },
  { year: '2025',  title: 'FINAL EXAM',             note: 'B.S. Computer Science — graduated',             cleared: true  },
  { year: 'NOW',   title: 'NEXT LEVEL — ???',       note: 'Looking for the right team. Hire me?',          cleared: false },
];

function useReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // If IO unavailable, just show.
    if (typeof IntersectionObserver === 'undefined') { setVisible(true); return; }

    // Find the nearest scrollable ancestor — usually .tab-panel. We
    // observe against that container instead of the default viewport
    // because:
    //   1. The tab-panel itself is the scroll container (overflow-y:
    //      auto), not the page.
    //   2. When this UI is mounted inside the arcade-cabinet 3D view,
    //      the panel sits inside a CSS-transformed parent. IO against
    //      the viewport doesn't fire reliably in that case, which made
    //      the animations never play on the cabinet view (the user-
    //      reported "blank background tab on mobile" symptom).
    const findScrollRoot = (node) => {
      let p = node?.parentElement;
      while (p && p !== document.body) {
        const s = getComputedStyle(p);
        if (/(auto|scroll|overlay)/.test(s.overflowY) ||
            /(auto|scroll|overlay)/.test(s.overflow)) {
          return p;
        }
        p = p.parentElement;
      }
      return null;
    };
    const root = findScrollRoot(el);

    let revealed = false;
    const show = () => {
      if (revealed) return;
      revealed = true;
      setVisible(true);
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { show(); io.disconnect(); }
        });
      },
      { root, threshold: 0.18, rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(el);

    // Safety net: if IO never fires within 1.2s (e.g. element is
    // already on-screen at mount, or running inside a transformed
    // container that confuses IO), reveal anyway so the animation
    // still plays.
    const fallback = setTimeout(() => {
      if (revealed) return;
      // Manually check geometry against the scroll root / viewport.
      // If the element overlaps the visible area at all, reveal.
      const rect = el.getBoundingClientRect();
      const rootRect = root
        ? root.getBoundingClientRect()
        : { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth };
      const overlaps =
        rect.bottom > rootRect.top &&
        rect.top    < rootRect.bottom &&
        rect.right  > rootRect.left &&
        rect.left   < rootRect.right;
      if (overlaps) { show(); io.disconnect(); }
    }, 1200);

    return () => { clearTimeout(fallback); io.disconnect(); };
  }, []);
  return [ref, visible];
}

function Checkpoint({ c, i, onOpenProject, onOpenContact }) {
  const side = i % 2 === 0 ? 'left' : 'right';
  const [ref, visible] = useReveal();
  const isProjectLinked = c.cleared && c.projectCode && typeof onOpenProject === 'function';
  // The current (IN PROGRESS) star is the "next step" — clicking it
  // jumps to the CONTACT tab so a recruiter can immediately reach out.
  const isContactLinked = !c.cleared && typeof onOpenContact === 'function';

  // The flag/star glyph. When the checkpoint maps to a real project
  // (cleared flags with a projectCode) OR is the current star (which
  // routes to Contact), we wrap it in a real <button> for keyboard /
  // focus / SR support + cursor-hover affordance. Pure decorative
  // markers stay as divs.
  const markerInner = (
    <>
      {c.cleared ? <PixelIcon name="flag" size={28} /> : <PixelIcon name="star" size={28} />}
      {!c.cleared && (
        <>
          <span className="sparkle sparkle-1" />
          <span className="sparkle sparkle-2" />
          <span className="sparkle sparkle-3" />
          <span className="sparkle sparkle-4" />
        </>
      )}
    </>
  );

  return (
    <li
      ref={ref}
      className={`checkpoint ${side} ${c.cleared ? 'cleared' : 'current'} ${visible ? 'is-visible' : ''}`}
      style={{ transitionDelay: `${i * 50}ms` }}
    >
      {isProjectLinked ? (
        <button
          type="button"
          className="cp-marker cp-marker-btn"
          onClick={() => onOpenProject(c.projectCode)}
          aria-label={`Open ${c.title} in PROJECTS`}
          title="View this project"
        >
          {markerInner}
        </button>
      ) : isContactLinked ? (
        <button
          type="button"
          className="cp-marker cp-marker-btn cp-marker-star"
          onClick={() => onOpenContact()}
          aria-label="Go to CONTACT tab"
          title="Get in touch"
        >
          {markerInner}
        </button>
      ) : (
        <div className="cp-marker" aria-hidden="true">
          {markerInner}
        </div>
      )}
      <div className="cp-card">
        <div className="cp-year">{c.year}</div>
        <div className="cp-title">{c.title}</div>
        <div className="cp-note">{c.note}</div>
        {c.cleared
          ? <div className="cp-status cleared">
              <span className="stamp">▸ CLEARED</span>
            </div>
          : <div className="cp-status current">▸ IN PROGRESS</div>}
      </div>
    </li>
  );
}

export default function BackgroundTab({ onOpenProject, onOpenContact }) {
  return (
    <div className="quest-log">
      <header className="quest-log-head">
        <h2><span className="ps-title">WORLD MAP</span></h2>
        <div className="subhead ps-subhead-blink">▸ PLAYER 1 — JOURNEY</div>
      </header>

      <p className="bio-lede">
        Computer Science graduate, published iOS developer, and game-dev
        creator with 70,000+ subscribers. I reimagine familiar games in
        unexpected ways — Animal Crossing as an FPS, Cuphead in first
        person, SpongeBob as stealth horror — and ship every project
        end-to-end with a public devlog.
      </p>

      <div className="world-map">
        <div className="world-path flowing" aria-hidden="true"></div>
        <ol className="checkpoints">
          {CHECKPOINTS.map((c, i) => (
            <Checkpoint
              key={i}
              c={c}
              i={i}
              onOpenProject={onOpenProject}
              onOpenContact={onOpenContact}
            />
          ))}
        </ol>
      </div>

      <div className="quest-callout">
        <div className="quest-label">
          <PixelIcon name="coin" size={16} className="coin-spin" /> ACTIVE QUEST
        </div>
        <p>
          Seeking gameplay, engine, or tools engineering roles at studios
          shipping real games. Based in California and open to remote work
          or relocation for the right team.
        </p>
      </div>
    </div>
  );
}
