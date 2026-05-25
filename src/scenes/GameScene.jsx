import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import ProjectsTab from '../tabs/ProjectsTab.jsx';

// PROJECTS is the default tab (activeIdx 1) so it ships in the GameScene
// chunk. The other three tabs are pulled in on demand — most visitors
// will look at projects first, and many won't click further at all.
const SkillsTab     = lazy(() => import('../tabs/SkillsTab.jsx'));
const BackgroundTab = lazy(() => import('../tabs/BackgroundTab.jsx'));
const ContactTab    = lazy(() => import('../tabs/ContactTab.jsx'));

const TABS = [
  { id: 'skills',     label: 'SKILLS',     Component: SkillsTab },
  { id: 'projects',   label: 'PROJECTS',   Component: ProjectsTab },
  { id: 'background', label: 'BACKGROUND', Component: BackgroundTab },
  { id: 'contact',    label: 'CONTACT',    Component: ContactTab },
];

/**
 * In-game UI. Tabs swap content inside the central pixel panel.
 * The panel is the only place we allow scrolling.
 *
 * Keyboard / cabinet button mapping:
 *   ArrowLeft  / ArrowRight  → cycle tabs
 *   ArrowUp    / ArrowDown   → scroll the panel
 *   1..4                     → quick-select tab
 *   Enter                    → activate focused element / forward
 *   Escape                   → return to title screen
 */
export default function GameScene({ onExit }) {
  const [activeIdx, setActiveIdx] = useState(1); // lead with PROJECTS — the strongest section
  const panelRef = useRef(null);
  const active = TABS[activeIdx];
  const Active = active.Component;

  useEffect(() => {
    const onKey = (e) => {
      switch (e.key) {
        case 'Escape':
          onExit();
          return;
        case 'ArrowRight':
          e.preventDefault();
          setActiveIdx((i) => (i + 1) % TABS.length);
          return;
        case 'ArrowLeft':
          e.preventDefault();
          setActiveIdx((i) => (i - 1 + TABS.length) % TABS.length);
          return;
        case 'ArrowUp':
          e.preventDefault();
          panelRef.current?.scrollBy({ top: -80, behavior: 'smooth' });
          return;
        case 'ArrowDown':
          e.preventDefault();
          panelRef.current?.scrollBy({ top:  80, behavior: 'smooth' });
          return;
        default: {
          const idx = parseInt(e.key, 10);
          if (idx >= 1 && idx <= TABS.length) setActiveIdx(idx - 1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit]);

  // Reset scroll position when changing tabs.
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [activeIdx]);

  return (
    <div className="screen game-scene" role="region" aria-label="Portfolio menu">
      <div className="hud">
        <div> &nbsp; 1x &nbsp; MICHAEL-RIVERA</div>
        <div className="hud-right">
          HI-SCORE 99192000 &nbsp; • &nbsp;
          <button
            onClick={onExit}
            className="hud-exit"
            aria-label="Return to title screen"
          >
            [ESC] EXIT
            &nbsp;
          </button>
        </div>
      </div>

      <div className="tab-bar" role="tablist">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={i === activeIdx}
            className={i === activeIdx ? 'active' : ''}
            onClick={() => setActiveIdx(i)}
          >
            <span className="marker">{i + 1}.</span>{t.label}
          </button>
        ))}
      </div>

      <div className="tab-panel" role="tabpanel" ref={panelRef}>
        <div key={active.id} className="tab-enter">
          <Suspense fallback={<div style={{ padding: '1rem' }}>LOADING...</div>}>
            <Active />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
