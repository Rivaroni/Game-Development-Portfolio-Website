import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import SkillsTab from '../tabs/SkillsTab.jsx';

// SKILLS is the default landing tab (activeIdx 0) so it ships in the
// GameScene chunk for an instant first paint. The other three tabs are
// pulled in on demand the first time the user clicks them.
const ProjectsTab   = lazy(() => import('../tabs/ProjectsTab.jsx'));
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
  // GameScene is rendered exactly ONCE at the App level and portaled
  // between the cabinet's CRT host and the fullscreen overlay host
  // (see App.jsx). Because the React tree never unmounts when the
  // user toggles fullscreen, all local state — current tab, pending
  // project, ProjectsTab's cursor position, modal open/close — is
  // preserved automatically. DOM scroll positions on .tab-panel are
  // also preserved because the actual DOM node is moved, not recreated.
  const [activeIdx, setActiveIdx] = useState(0); // lead with SKILLS — character sheet first
  // `pendingProjectCode` lets other tabs (BackgroundTab's clickable
  // flags, for instance) ask the PROJECTS tab to open a specific stage
  // when it mounts. The Projects tab reads it via the `initialOpenCode`
  // prop, opens that modal, and we then clear the request.
  const [pendingProjectCode, setPendingProjectCode] = useState(null);
  const panelRef = useRef(null);
  const active = TABS[activeIdx];
  const Active = active.Component;

  // Called by BackgroundTab when a checkpoint flag is clicked. Switch
  // to the PROJECTS tab and queue up the stage to open. ProjectsTab
  // owns the modal animation, so we just hand it a code.
  const openProjectByCode = (code) => {
    setPendingProjectCode(code);
    // PROJECTS is index 1 in the TABS array (see definition above).
    setActiveIdx(1);
  };

  // After ProjectsTab has consumed the request and opened the modal,
  // it calls this to clear the pending code — otherwise re-renders
  // would re-trigger the modal open.
  const clearPendingProject = () => setPendingProjectCode(null);

  // BackgroundTab's IN PROGRESS star routes here. CONTACT is index 3
  // in TABS (see the array up top). No follow-up state needed — the
  // contact tab is self-contained.
  const openContact = () => setActiveIdx(3);

  // Build the props each tab gets. Only Projects + Background need
  // these — everything else just renders with no props.
  const tabProps = active.id === 'projects'
    ? { initialOpenCode: pendingProjectCode, onConsumeInitialOpen: clearPendingProject }
    : active.id === 'background'
      ? { onOpenProject: openProjectByCode, onOpenContact: openContact }
      : {};

  useEffect(() => {
    // ArrowUp/Down are driven by a rAF loop instead of one scrollBy
    // per keydown. The browser fires repeat keydowns ~60ms apart while
    // a key is held — each call to scrollBy({behavior:'smooth'}) starts
    // a NEW smooth animation, so they queue and fight, causing the
    // jitter. With a rAF loop we just nudge scrollTop by a fixed delta
    // every frame for as long as the key is down: one continuous,
    // perfectly steady scroll.
    const held = { up: false, down: false };
    let rafId = null;
    const SPEED = 12; // px per frame ≈ ~720px/s — feels arcade-snappy

    const loop = () => {
      const el = panelRef.current;
      if (!el) { rafId = null; return; }
      if (held.up)   el.scrollTop -= SPEED;
      if (held.down) el.scrollTop += SPEED;
      if (held.up || held.down) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    };
    const start = () => { if (rafId == null) rafId = requestAnimationFrame(loop); };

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
          held.up = true;
          start();
          return;
        case 'ArrowDown':
          e.preventDefault();
          held.down = true;
          start();
          return;
        default: {
          const idx = parseInt(e.key, 10);
          if (idx >= 1 && idx <= TABS.length) setActiveIdx(idx - 1);
        }
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowUp')   held.up   = false;
      if (e.key === 'ArrowDown') held.down = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [onExit]);

  // Reset scroll position when changing tabs.
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [activeIdx]);

  return (
    <div className="screen game-scene" role="region" aria-label="Portfolio menu">
      <div className="hud">
        <div className="hud-player">
          <span className="hud-credits">1x</span>
          <span className="hud-name">MICHAEL-RIVERA</span>
        </div>
        <div className="hud-right">
          <span className="hud-score">HI-SCORE 99192000</span>
          <span className="hud-sep" aria-hidden="true">•</span>
          <button
            onClick={onExit}
            className="hud-exit"
            aria-label="Return to title screen"
            type="button"
          >
            EXIT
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
            <Active {...tabProps} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
