import { useEffect } from 'react';

/**
 * Title / main menu scene.
 *   - Big nameplate with rotating neon color cycle.
 *   - Tagline + skill chips strip.
 *   - Blinking PRESS START prompt.
 *
 * Visitor advances to the GameScene with Enter, Space, or click.
 */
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
