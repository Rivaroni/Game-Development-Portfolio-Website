import { useEffect, useMemo } from 'react';

/**
 * Title / main menu scene.
 *   - Big nameplate with rotating neon color cycle.
 *   - Tagline + skill chips strip.
 *   - Blinking PRESS START prompt.
 *   - Decorative floating sprite field.
 *
 * Visitor advances to the GameScene with Enter, Space, or click.
 */
export default function TitleScene({ onStart }) {
  // Memoize sprite positions so they don't re-randomize on re-render
  const sprites = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${Math.random() * 100}%`,
        top: `${60 + Math.random() * 40}%`,
        delay: `${(i * 0.6).toFixed(2)}s`,
      })),
    [],
  );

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
      <div className="sprite-field" aria-hidden="true">
        {sprites.map((s, i) => (
          <span key={i} style={{ left: s.left, top: s.top, animationDelay: s.delay }} />
        ))}
      </div>

      <img src="/rivaroni-pixelLogo.svg" alt="" className="logo" aria-hidden="true" />
      <div className="studio-mark">RIVARONI STUDIOS</div>

      <div className="tagline">— PLAYER 1 READY —</div>

      <h1 className="title-text nameplate color-cycle">
        MICHAEL<br />RIVERA
      </h1>

      <div className="tagline">GAME DEVELOPER</div>

      <div className="skill-strip" aria-hidden="true">
        <span>UNITY</span>
        <span>XCODE</span>
        <span>C#</span>
        <span>SWIFT</span>
        <span>MOBILE</span>
        <span>PC</span>
        <span>WEB</span>
      </div>

      <button
        className="press-start blink"
        onClick={(e) => { e.stopPropagation(); onStart(); }}
      >
        ▶ PRESS START
      </button>

      <div className="hint">ENTER / SPACE / CLICK</div>
    </div>
  );
}
