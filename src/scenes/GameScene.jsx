import { useEffect, useState } from 'react';
import SkillsTab from '../tabs/SkillsTab.jsx';
import ProjectsTab from '../tabs/ProjectsTab.jsx';
import BackgroundTab from '../tabs/BackgroundTab.jsx';
import ContactTab from '../tabs/ContactTab.jsx';

const TABS = [
  { id: 'skills',     label: 'SKILLS',     Component: SkillsTab },
  { id: 'projects',   label: 'PROJECTS',   Component: ProjectsTab },
  { id: 'background', label: 'BACKGROUND', Component: BackgroundTab },
  { id: 'contact',    label: 'CONTACT',    Component: ContactTab },
];

/**
 * In-game UI. Tabs swap content inside the central pixel panel.
 * The panel is the only place we allow scrolling.
 */
export default function GameScene({ onExit }) {
  const [activeId, setActiveId] = useState('projects'); // lead with the strongest section
  const Active = TABS.find((t) => t.id === activeId).Component;

  // ESC returns to title screen
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onExit();
      // 1..4 quick-select tabs
      const idx = parseInt(e.key, 10);
      if (idx >= 1 && idx <= TABS.length) setActiveId(TABS[idx - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit]);

  return (
    <div className="screen game-scene" role="region" aria-label="Portfolio menu">
      <div className="hud">
        <div>1UP &nbsp; YOUR-NAME</div>
        <div className="hud-right">
          HI-SCORE 999999 &nbsp; • &nbsp;
          <button
            onClick={onExit}
            style={{ color: 'var(--neon-pink)', fontFamily: 'var(--font-pixel)', fontSize: 'inherit' }}
            aria-label="Return to title screen"
          >
            [ESC] EXIT
          </button>
        </div>
      </div>

      <div className="tab-bar" role="tablist">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={activeId === t.id}
            className={activeId === t.id ? 'active' : ''}
            onClick={() => setActiveId(t.id)}
          >
            <span className="marker">{i + 1}.</span>{t.label}
          </button>
        ))}
      </div>

      <div className="tab-panel" role="tabpanel">
        <div key={activeId} className="tab-enter">
          <Active />
        </div>
      </div>
    </div>
  );
}
