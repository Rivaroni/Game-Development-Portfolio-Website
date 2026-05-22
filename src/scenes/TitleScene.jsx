import { useEffect, useRef, useState } from 'react';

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
 * Advance: clicking the dome SELECT button on the cabinet dispatches
 * an Enter key. We listen for it here, briefly toggle the button into
 * its "pressed" pose so the user sees the tactile feedback, then call
 * onStart() to begin the iris-wipe transition to GameScene.
 */
const SKILLS = ['UNITY', 'XCODE', 'C#', 'SWIFT', 'MOBILE', 'PC', 'WEB'];

// How long to hold the button in its pressed pose before advancing.
// Long enough to read as a "click", short enough that the iris-wipe
// still feels responsive.
const PRESS_HOLD_MS = 140;

export default function TitleScene({ onStart }) {
  const [pressed, setPressed] = useState(false);
  const advancingRef = useRef(false);

  // Single source of truth for "user pressed start": flash the button
  // pressed for PRESS_HOLD_MS, then advance. Idempotent — only the
  // first call wins per mount so double-clicking can't fire twice.
  const startWithFlash = () => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    setPressed(true);
    setTimeout(() => onStart(), PRESS_HOLD_MS);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        startWithFlash();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="screen title-scene"
      role="region"
      aria-label="Main menu"
      onClick={startWithFlash}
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
        className={'press-start blink stamp-in' + (pressed ? ' is-pressed' : '')}
        onClick={(e) => { e.stopPropagation(); startWithFlash(); }}
      >
        ▶ PRESS START
      </button>

      <div className="hint fade-in-late">ENTER / SPACE / CLICK</div>
    </div>
  );
}
