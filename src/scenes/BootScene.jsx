import { useEffect, useRef, useState } from 'react';

/**
 * Boot scene — fades from black, plays the studio intro animation,
 * then auto-advances to the title.
 *
 * The animation source is /public/boot-sprite.png, a single vertical
 * strip of 116 frames each 320x180. Why a sprite sheet:
 *   - ONE network request instead of 116 PNGs
 *   - ONE image decode on load (no per-frame decode stutter)
 *   - The browser holds it as one texture; we just render different
 *     parts of it.
 *
 * We use a <canvas> to draw the active frame. drawImage from a
 * decoded HTMLImageElement is a flat memcpy on the GPU compositor —
 * cheaper than swapping <img src> (which re-runs layout) and more
 * reliable than CSS background-position math.
 *
 * Timeline:
 *   FADE_IN_MS              → black overlay fades off
 *   116 frames @ FPS        → ~1.9s of animation
 *   HOLD_FULL_MS            → linger on the finished logo
 *   FADE_OUT_MS             → CSS overlay fades back to black
 *   then onDone() → SceneTransition iris-wipes to title.
 */
const FPS = 60;
const FRAME_MS = 1000 / FPS;
const FADE_IN_MS = 100;
const HOLD_FULL_MS = 400;
const FADE_OUT_MS = 350;

const FRAME_W = 320;
const FRAME_H = 180;
const FRAME_COUNT = 116;
const LAST_FRAME_INDEX = FRAME_COUNT - 1;
const SPRITE_URL = '/boot-sprite.png';

export default function BootScene({ onDone }) {
  const [overlayPhase, setOverlayPhase] = useState('in'); // 'in' | 'off' | 'out'
  const canvasRef = useRef(null);
  const doneRef = useRef(false);
  // Held in a ref so the rAF loop sees the latest decoded image without
  // restarting on every state change.
  const imgRef = useRef(null);
  const [ready, setReady] = useState(false);

  // Decode the sprite sheet BEFORE starting the animation. Using
  // img.decode() guarantees the pixels are ready, so the first
  // frame paint doesn't stall.
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.src = SPRITE_URL;
    const start = () => {
      if (cancelled) return;
      imgRef.current = img;
      setReady(true);
    };
    if (img.decode) {
      img.decode().then(start).catch(start);
    } else {
      img.onload = start;
      img.onerror = start;
    }
    // Hard fallback: never block more than 1.5s on decode.
    const fallback = setTimeout(start, 1500);
    return () => {
      cancelled = true;
      clearTimeout(fallback);
    };
  }, []);

  // Fade overlay off once the sprite is ready.
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setOverlayPhase('off'), 20);
    return () => clearTimeout(t);
  }, [ready]);

  // Drive playback via rAF, drawing the current frame onto the canvas.
  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    // Internal resolution is one frame; CSS scales the canvas to fit
    // the parent. This keeps pixel art crisp and the drawImage cheap.
    canvas.width = FRAME_W;
    canvas.height = FRAME_H;
    // Nearest-neighbour scaling for pixel art.
    ctx.imageSmoothingEnabled = false;

    let cancelled = false;
    let rafId = 0;
    let startTime = 0;
    let finalized = false;
    let lastDrawnFrame = -1;

    const drawFrame = (i) => {
      const img = imgRef.current;
      if (!img) return;
      ctx.clearRect(0, 0, FRAME_W, FRAME_H);
      // Source rect from the vertical strip: x=0, y=i*180, w=320, h=180.
      ctx.drawImage(img, 0, i * FRAME_H, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
      lastDrawnFrame = i;
    };

    // Paint frame 0 right away so the overlay fades to reveal it.
    drawFrame(0);

    const tick = (t) => {
      if (cancelled) return;
      if (!startTime) startTime = t + FADE_IN_MS;
      const elapsed = t - startTime;
      if (elapsed < 0) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      let i = Math.floor(elapsed / FRAME_MS);
      if (i >= LAST_FRAME_INDEX) {
        if (lastDrawnFrame !== LAST_FRAME_INDEX) drawFrame(LAST_FRAME_INDEX);
        if (!finalized) {
          finalized = true;
          setTimeout(() => {
            if (cancelled) return;
            setOverlayPhase('out');
            setTimeout(() => {
              if (cancelled || doneRef.current) return;
              doneRef.current = true;
              onDone();
            }, FADE_OUT_MS);
          }, HOLD_FULL_MS);
        }
        return;
      }
      if (i !== lastDrawnFrame) drawFrame(i);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [ready, onDone]);

  // Click / tap / any key skips straight to title.
  useEffect(() => {
    const skip = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onDone();
    };
    const onKey = (e) => {
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
      skip();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', skip);
    window.addEventListener('touchstart', skip, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', skip);
      window.removeEventListener('touchstart', skip);
    };
  }, [onDone]);

  const overlayClass =
    'boot-anim-fade' + (overlayPhase === 'off' ? ' is-faded' : '');

  return (
    <div className="screen boot boot-anim" role="region" aria-label="Studio intro animation">
      <canvas
        ref={canvasRef}
        className="boot-anim-canvas"
        aria-hidden="true"
      />
      <div className={overlayClass} aria-hidden="true" />
    </div>
  );
}
