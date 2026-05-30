import { useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import BootScene from './scenes/BootScene.jsx';
import TitleScene from './scenes/TitleScene.jsx';
import CRTOverlay from './components/CRTOverlay.jsx';
import SceneTransition from './components/SceneTransition.jsx';
import PixelIcon from './components/PixelIcon.jsx';

// The heavy 3D ArcadeCabinet (157KB + three.js 680KB) is deferred so
// the boot animation can start IMMEDIATELY without waiting on three.js
// to parse. The cabinet starts fetching as soon as React mounts, in
// parallel with the boot sprite decode. TitleScene stays eagerly
// imported because it's tiny (~1KB) and we want it ready when the boot
// scene auto-advances — no fallback flash.
const ArcadeCabinet = lazy(() => import('./components/ArcadeCabinet.jsx'));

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

  // Portal host DOM nodes. Both targets are stored as React state so
  // the App re-renders (and the stage parent flip below re-runs) when
  // each host mounts. The cabinet host is reported by ArcadeCabinet
  // via the onScreenHostMount callback; the overlay host is captured
  // via a ref callback in the JSX below.
  const [cabinetHostEl, setCabinetHostEl] = useState(null);
  const [overlayHostEl, setOverlayHostEl] = useState(null);

  // ONE persistent stage div. We createPortal the scene tree into
  // THIS element exactly once and never change the target — that's
  // what keeps GameScene (and every tab's internal state) mounted
  // across fullscreen toggles. To switch where the stage appears on
  // screen, we imperatively appendChild this same node into whichever
  // host is currently active (cabinet or overlay). The React tree
  // never sees the move; only the browser does.
  const stageElRef = useRef(null);
  if (stageElRef.current === null && typeof document !== 'undefined') {
    const el = document.createElement('div');
    el.className = 'scene-portal-root';
    // Fill whichever host it lives in.
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.position = 'relative';
    stageElRef.current = el;
  }

  // `overlayMounted` controls whether the body-level fullscreen overlay
  // node exists in the DOM at all. `overlayVisible` drives its opacity
  // via the `is-visible` class. Decoupling the two lets us:
  //   ENTER:  mount immediately (invisible) → camera zooms in → fade in
  //   EXIT:   fade out → camera zooms back out → unmount
  const [overlayMounted, setOverlayMounted] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);

  const go = useCallback((next) => {
    setScene(next);
  }, []);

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

  // Imperatively move the stage div between the cabinet host and
  // the fullscreen overlay host. createPortal's target never changes
  // (it's always stageElRef.current), so React never tears down the
  // scene tree — tab state, ProjectsTab's hovered tile cursor, modal
  // open/close, every bit of internal state stays intact through
  // the swap.
  //
  // DOM scrollTop is *supposed* to survive appendChild, but in practice
  // two things conspire against us:
  //   (1) Moving a subtree to a new parent transiently detaches it,
  //       and some browsers/layout passes reset scroll on a freshly
  //       reattached scrollable element.
  //   (2) The cabinet CRT and the fullscreen overlay have very
  //       different sizes. After the move the .tab-panel relayouts
  //       at a new height; the old scrollTop may exceed the new
  //       max-scroll briefly during reflow and get clamped to 0.
  //
  // So we capture scrollTop on the active .tab-panel BEFORE moving
  // and restore it on the next animation frames AFTER the new layout
  // has been computed.
  useEffect(() => {
    const stage = stageElRef.current;
    if (!stage) return;
    const target = overlayVisible ? overlayHostEl : cabinetHostEl;
    if (!target) return;
    if (stage.parentNode === target) return;

    // Snapshot scrollTop on every scrollable panel inside the stage
    // before we move it. We key by index so the restore lines up with
    // the same elements after reattachment.
    const panels = stage.querySelectorAll('.tab-panel');
    const savedScroll = Array.from(panels).map((p) => p.scrollTop);

    // appendChild moves an existing node — doesn't clone — so the
    // attached React tree stays mounted and only its visual parent
    // changes.
    target.appendChild(stage);

    // Restore on the next frame (after the browser has done layout
    // on the new parent) and again on the frame after that to defeat
    // any late clamp from a subsequent resize observer.
    const restore = () => {
      const fresh = stage.querySelectorAll('.tab-panel');
      fresh.forEach((p, i) => {
        if (savedScroll[i] != null) p.scrollTop = savedScroll[i];
      });
    };
    const raf1 = requestAnimationFrame(() => {
      restore();
      const raf2 = requestAnimationFrame(restore);
      // store inner id on outer for cleanup
      stage._raf2 = raf2;
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (stage._raf2) cancelAnimationFrame(stage._raf2);
    };
  }, [overlayVisible, cabinetHostEl, overlayHostEl]);

  const sceneTree = (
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
  );

  return (
    <>
      <button
        className="mute-toggle"
        onClick={() => setMuted((m) => !m)}
        aria-pressed={muted}
        aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
        title={muted ? 'Sound: muted' : 'Sound: on'}
      >
        <PixelIcon name={muted ? 'speaker-muted' : 'speaker'} size={20} />
      </button>

      {/* Fullscreen toggle is hidden while already in fullscreen — the
          on-screen "[ESC] EXIT" HUD hint covers exit, and we don't want
          to double up on affordances (or have the pill overlap content). */}
      {!fullscreen && (
        <button
          className="fullscreen-toggle"
          onClick={() => setFullscreen(true)}
          aria-pressed={false}
          aria-label="Enter fullscreen view"
        >
          {/* Hand-drawn pixel-art "expand to fullscreen" icon as inline
              SVG. We avoid the Unicode ⛶ glyph because it isn't in
              Press Start 2P — the browser substitutes another font
              whose metrics are slightly smaller and baseline-shifted
              from the surrounding pixel text, which makes the glyph
              look off next to the word FULLSCREEN. A tiny SVG sized
              to match the font's cap height (~10px) sits cleanly on
              the same optical line. */}
          <svg
            className="fs-icon"
            viewBox="0 0 10 10"
            width="10"
            height="10"
            aria-hidden="true"
            shapeRendering="crispEdges"
            focusable="false"
          >
            {/* Four L-shaped corner brackets — classic "expand" affordance.
                Rendered as filled 1px rects so it stays crisp on the CRT. */}
            <g fill="currentColor">
              {/* top-left corner */}
              <rect x="0" y="0" width="4" height="1" />
              <rect x="0" y="0" width="1" height="4" />
              {/* top-right corner */}
              <rect x="6" y="0" width="4" height="1" />
              <rect x="9" y="0" width="1" height="4" />
              {/* bottom-left corner */}
              <rect x="0" y="9" width="4" height="1" />
              <rect x="0" y="6" width="1" height="4" />
              {/* bottom-right corner */}
              <rect x="6" y="9" width="4" height="1" />
              <rect x="9" y="6" width="1" height="4" />
            </g>
          </svg>
          FULLSCREEN
        </button>
      )}

      <Suspense fallback={null}>
        <ArcadeCabinet
          fullscreen={fullscreen}
          onScreenHostMount={setCabinetHostEl}
        />
      </Suspense>

      {overlayMounted && (
        <div
          className={
            'cabinet-fullscreen-overlay' + (overlayVisible ? ' is-visible' : '')
          }
        >
          {/* Host has no React children — App imperatively appendChild()s
              the persistent scene stage into it.

              NOTE: fullscreen is deliberately the CLEAN, un-domed view —
              no curved-glass sheen, no barrel vignette, no scanlines. The
              dome glass belongs to the in-cabinet "arcade" presentation
              only (see CRTScreen + the .is-fullscreen CSS overrides that
              null out the host's ::before/::after CRT layers). So we no
              longer render a .cabinet-glass-sheen sibling here. */}
          <div
            className="cabinet-screen-host is-fullscreen"
            ref={setOverlayHostEl}
          />
        </div>
      )}

      {/* Portal the live scene tree into the persistent stage div.
          The DOM element is constant for the life of the App, so the
          React tree never unmounts. We move the stage's parent in a
          useEffect above — appendChild, not portal-swap. */}
      {stageElRef.current && createPortal(sceneTree, stageElRef.current)}

      <CRTOverlay />
    </>
  );
}
