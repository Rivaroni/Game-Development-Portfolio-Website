import { useState, useCallback, useEffect, lazy, Suspense } from 'react';
import BootScene from './scenes/BootScene.jsx';
import TitleScene from './scenes/TitleScene.jsx';
import CRTOverlay from './components/CRTOverlay.jsx';
import SceneTransition from './components/SceneTransition.jsx';
import ArcadeCabinet from './components/ArcadeCabinet.jsx';

// GameScene only renders after the user advances past the title screen,
// so its code (tabs, portfolio content) is fetched in the background
// while the user is still on boot/title. Cuts initial bundle weight.
const GameScene = lazy(() => import('./scenes/GameScene.jsx'));

/**
 * Scene state machine.
 *   boot  → title  → game
 * Everything is rendered inside the CRT of a 3D arcade cabinet.
 * The cabinet's D-pad and red/blue buttons drive these scenes by
 * dispatching synthetic keyboard events (see ArcadeCabinet.jsx).
 */
const SCENES = { BOOT: 'boot', TITLE: 'title', GAME: 'game' };

// Camera dolly takes roughly this long to reach its destination in
// CameraRig's exponential smoother (rate 4.0, smoothstep-eased ~700ms).
// We hold the body-level scene overlay invisible for this long on
// entry — so the camera zooms into the screen FIRST — and hide the
// overlay this far in advance on exit, so the camera dolly back out
// happens AFTER the scenes have faded away.
const FS_ZOOM_MS = 750;
// How long the overlay's own opacity transition takes once visibility
// flips. Keep this short so the moment we "arrive" at the screen, the
// real webpage fades up promptly.
const FS_FADE_MS = 320;

export default function App() {
  const [scene, setScene] = useState(SCENES.BOOT);
  const [muted, setMuted] = useState(true); // SFX off by default — autoplay is hostile
  const [fullscreen, setFullscreen] = useState(false);

  // `overlayMounted` controls whether the body-level fullscreen overlay
  // node exists in the DOM at all. `overlayVisible` drives its opacity
  // via the `is-visible` class. Decoupling the two lets us:
  //   ENTER:  mount immediately (invisible) → camera zooms in → fade in
  //   EXIT:   fade out → camera zooms back out → unmount
  const [overlayMounted, setOverlayMounted] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);

  const go = useCallback((next) => setScene(next), []);

  // Global key handler for any-key advance during boot screen
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
      window.dispatchEvent(new CustomEvent('arcade:advance', { detail: { key: e.key } }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Tag the document body for CSS hooks (e.g. canvas fade-out, button
  // styling). The cabinet itself reads the prop directly to animate
  // the camera dolly.
  useEffect(() => {
    document.body.classList.toggle('cabinet-fullscreen', fullscreen);
    return () => document.body.classList.remove('cabinet-fullscreen');
  }, [fullscreen]);

  // Sequence the body-level overlay around the camera dolly.
  useEffect(() => {
    let mountTimer, visTimer;
    if (fullscreen) {
      // Mount the overlay shell immediately so it can fade in cleanly,
      // but keep it invisible. Then reveal it once the camera has
      // arrived at the screen.
      setOverlayMounted(true);
      visTimer = setTimeout(() => setOverlayVisible(true), FS_ZOOM_MS);
    } else {
      // Hide first (CSS transition fades opacity out), then unmount
      // after the camera has finished its retreat dolly.
      setOverlayVisible(false);
      mountTimer = setTimeout(() => setOverlayMounted(false), FS_ZOOM_MS + FS_FADE_MS);
    }
    return () => {
      clearTimeout(mountTimer);
      clearTimeout(visTimer);
    };
  }, [fullscreen]);

  // Allow Escape to back out of fullscreen even though Escape is also
  // wired to the cabinet's BACK button — fullscreen exit wins when on.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [fullscreen]);

  // The cabinet stays mounted across fullscreen toggles so the camera
  // dolly animates continuously in both directions. The scenes render
  // inside the cabinet's CRT only when the body-level overlay is NOT
  // showing, and vice versa — never both at once, never neither at
  // once (during transitions, the cabinet still has the scenes and the
  // overlay sits invisible on top; once the overlay becomes visible,
  // we suppress the in-cabinet scenes for that frame onward).
  const showInCabinet = !overlayVisible;
  const cabinetFullscreenProp = fullscreen; // drives the camera dolly

  return (
    <>
      <button
        className="mute-toggle"
        onClick={() => setMuted((m) => !m)}
        aria-pressed={muted}
        aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
      >
        SFX: {muted ? 'OFF' : 'ON'}
      </button>

      <button
        className="fullscreen-toggle"
        onClick={() => setFullscreen((f) => !f)}
        aria-pressed={fullscreen}
        aria-label={fullscreen ? 'Exit fullscreen view' : 'Enter fullscreen view'}
      >
        {fullscreen ? '✕ EXIT' : '⛶ FULLSCREEN'}
      </button>

      <ArcadeCabinet fullscreen={cabinetFullscreenProp}>
        {showInCabinet ? (
          <SceneTransition sceneKey={scene}>
            {scene === SCENES.BOOT && (
              <BootScene muted={muted} onDone={() => go(SCENES.TITLE)} />
            )}
            {scene === SCENES.TITLE && (
              <TitleScene muted={muted} onStart={() => go(SCENES.GAME)} />
            )}
            {scene === SCENES.GAME && (
              <Suspense fallback={<div className="screen" />}>
                <GameScene muted={muted} onExit={() => go(SCENES.TITLE)} />
              </Suspense>
            )}
          </SceneTransition>
        ) : (
          <div />
        )}
      </ArcadeCabinet>

      {overlayMounted && (
        <div
          className={
            'cabinet-fullscreen-overlay' + (overlayVisible ? ' is-visible' : '')
          }
        >
          <div className="cabinet-screen-host is-fullscreen">
            <SceneTransition sceneKey={scene}>
              {scene === SCENES.BOOT && (
                <BootScene muted={muted} onDone={() => go(SCENES.TITLE)} />
              )}
              {scene === SCENES.TITLE && (
                <TitleScene muted={muted} onStart={() => go(SCENES.GAME)} />
              )}
              {scene === SCENES.GAME && (
                <Suspense fallback={<div className="screen" />}>
                  <GameScene muted={muted} onExit={() => go(SCENES.TITLE)} />
                </Suspense>
              )}
            </SceneTransition>
            <div className="glass-sheen" />
          </div>
        </div>
      )}

      <CRTOverlay />
    </>
  );
}
