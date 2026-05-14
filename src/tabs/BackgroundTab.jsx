/**
 * BACKGROUND tab — WORLD MAP / Quest Log.
 * Vertical level path with flag checkpoints, current level glowing.
 * Bottom: scrollable "active quest" callout.
 */
import PixelIcon from '../components/PixelIcon.jsx';

const CHECKPOINTS = [
  { year: '~2020', title: 'TUTORIAL ZONE',          note: 'Started @MichaelRivaroni — now 70K+ subs',      cleared: true  },
  { year: '2022',  title: 'WORLD 1 — BRAWL',        note: 'Brawl Stars FPS — first 3D Unity build',        cleared: true  },
  { year: '2022',  title: 'WORLD 1 BOSS — CUPHEAD', note: 'Cuphead FPS shipped · ★ 5.0',                   cleared: true  },
  { year: '2023',  title: 'WORLD 2 — WEB / 349',    note: 'CPSC 349 — final web project shipped',          cleared: true  },
  { year: '2024',  title: 'WORLD 2 — LEARNLOOP',    note: 'iOS app — Swift + Xcode',                       cleared: true  },
  { year: '2024',  title: 'WORLD 2 BOSS — BEARWEAR',note: 'CPSC 362 Software Engineering team project',    cleared: true  },
  { year: '2025',  title: 'WORLD 3 — GRAVEYARD',    note: 'Graveyard Shift · ★ 4.4',                       cleared: true  },
  { year: '2025',  title: 'WORLD 3 BOSS — NEW LEAD',note: 'Animal Crossing: New Lead · ★ 5.0',             cleared: true  },
  { year: '2026',  title: 'FINAL EXAM',             note: 'B.S. Computer Science — graduated',             cleared: true  },
  { year: 'NOW',   title: 'NEXT LEVEL — ???',       note: 'Looking for the right team. Hire me?',          cleared: false },
];

export default function BackgroundTab() {
  return (
    <div className="quest-log">
      <header className="quest-log-head">
        <h2>WORLD MAP</h2>
        <div className="subhead">PLAYER 1 — JOURNEY</div>
      </header>

      <p className="bio-lede">
        Computer Science grad, published iOS developer, 70K+ subscriber game-dev creator.
        I remake games in unexpected ways — Animal Crossing as an FPS, Cuphead in first person,
        SpongeBob as stealth horror. Every project ships end-to-end with a public devlog.
      </p>

      <div className="world-map">
        <div className="world-path" aria-hidden="true"></div>
        <ol className="checkpoints">
          {CHECKPOINTS.map((c, i) => {
            const side = i % 2 === 0 ? 'left' : 'right';
            return (
              <li key={i} className={`checkpoint ${side} ${c.cleared ? 'cleared' : 'current'}`}>
                <div className="cp-marker" aria-hidden="true">
                  {c.cleared ? <PixelIcon name="flag" size={28} /> : <PixelIcon name="star" size={28} />}
                </div>
                <div className="cp-card">
                  <div className="cp-year">{c.year}</div>
                  <div className="cp-title">{c.title}</div>
                  <div className="cp-note">{c.note}</div>
                  {c.cleared
                    ? <div className="cp-status cleared">▸ CLEARED</div>
                    : <div className="cp-status current">▸ IN PROGRESS</div>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="quest-callout">
        <div className="quest-label">
          <PixelIcon name="coin" size={16} /> ACTIVE QUEST
        </div>
        <p>
          Gameplay programming, engine, or tools roles at studios shipping real games.
          Equally comfortable on a graphics / AI feature, an iOS app, or a front-end web app.
          Based in California — open to remote and to relocation for the right team.
        </p>
      </div>
    </div>
  );
}
