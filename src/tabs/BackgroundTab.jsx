/**
 * BACKGROUND tab — WORLD MAP / Quest Log (v2).
 * - Flowing dashed path that scrolls (animated)
 * - Checkpoint cards reveal as they scroll into view (IntersectionObserver)
 * - Cleared checkpoints get a stamped "CLEARED" mark animation
 * - Current checkpoint sparkles + pulses
 * - Quest callout has a shimmer sweep
 */
import { useEffect, useRef, useState } from 'react';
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

function useReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // If IO unavailable, just show.
    if (typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { setVisible(true); io.unobserve(el); } }),
      { threshold: 0.18, rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, visible];
}

function Checkpoint({ c, i }) {
  const side = i % 2 === 0 ? 'left' : 'right';
  const [ref, visible] = useReveal();
  return (
    <li
      ref={ref}
      className={`checkpoint ${side} ${c.cleared ? 'cleared' : 'current'} ${visible ? 'is-visible' : ''}`}
      style={{ transitionDelay: `${i * 50}ms` }}
    >
      <div className="cp-marker" aria-hidden="true">
        {c.cleared ? <PixelIcon name="flag" size={28} /> : <PixelIcon name="star" size={28} />}
        {!c.cleared && (
          <>
            <span className="sparkle sparkle-1" />
            <span className="sparkle sparkle-2" />
            <span className="sparkle sparkle-3" />
            <span className="sparkle sparkle-4" />
          </>
        )}
      </div>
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

export default function BackgroundTab() {
  return (
    <div className="quest-log">
      <header className="quest-log-head">
        <h2><span className="glitch" data-text="WORLD MAP">WORLD MAP</span></h2>
        <div className="subhead">PLAYER 1 — JOURNEY</div>
      </header>

      <p className="bio-lede">
        Computer Science grad, published iOS developer, 70K+ subscriber game-dev creator.
        I remake games in unexpected ways — Animal Crossing as an FPS, Cuphead in first person,
        SpongeBob as stealth horror. Every project ships end-to-end with a public devlog.
      </p>

      <div className="world-map">
        <div className="world-path flowing" aria-hidden="true"></div>
        <ol className="checkpoints">
          {CHECKPOINTS.map((c, i) => <Checkpoint key={i} c={c} i={i} />)}
        </ol>
      </div>

      <div className="quest-callout scanline-crawl">
        <div className="quest-label">
          <PixelIcon name="coin" size={16} className="coin-spin" /> ACTIVE QUEST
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
