import { useEffect } from 'react';

/**
 * Title / main menu scene — retro arcade attract screen.
 *
 *   - "MICHAEL RIVERA" nameplate drops in from the top of the CRT
 *     with a stepped, slightly bouncy landing.
 *   - Skill chips pop in one at a time with a chunky stepped scale.
 *   - PRESS START button stamps in last, then the BLINK takes over.
 *   - Hint line fades in at the very end.
 *
 * Each element gets a CSS animation-delay so they sequence themselves
 * without any JS timers — when the scene mounts, the animation chain
 * just plays. SceneTransition keys the whole subtree on `sceneKey`,
 * so coming back to title re-runs the intro.
 *
 * Visitor advances to the GameScene with Enter, Space, or click.
 */
const SKILLS = ['UNITY', 'XCODE', 'C#', 'SWIFT', 'MOBILE', 'PC', 'WEB'];

export default function TitleScene({ onStart }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div
      className="screen title-scene"
      role="region"
      aria-label="Main menu"
      onClick={onStart}
    >
      <h1 className="title-text nameplate color-cycle drop-in">
        MICHAEL<br />RIVERA
      </h1>

      <div className="subtitle fade-in-mid">GAME DEV PORTFOLIO</div>

      <div className="skill-strip" aria-hidden="true">
        {SKILLS.map((s, i) => (
          <span
            key={s}
            className="pop-in"
            style={{ animationDelay: `${900 + i * 90}ms` }}
          >
            {s}
          </span>
        ))}
      </div>

      <button
        className="press-start blink stamp-in"
        onClick={(e) => { e.stopPropagation(); onStart(); }}
      >
        ▶ PRESS START
      </button>

      <div className="hint fade-in-late">ENTER / SPACE / CLICK</div>
    </div>
  );
}
