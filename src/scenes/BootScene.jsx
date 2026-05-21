import { useEffect, useRef, useState } from 'react';

/**
 * Boot scene — fades from black, plays a PNG sequence as a
 * stop-motion intro animation, then auto-advances to the title.
 *
 * Frames live in /public/Rivaroni-Pixel-Animation/rivie stu{1..287}.png.
 *
 * Frame analysis (from file sizes):
 *   1–13     blank black frames (skip — pure dead air)
 *   14–111   logo builds in / animates onto screen
 *   112–200  "Rivaroni Studios" text gradually fades in (very slow)
 *   200–271  logo + text fully visible, mostly static
 *   272–287  cut to black (source basically jumps to blank instantly,
 *            no real fade — that's why we skip it and use a CSS
 *            overlay fade instead)
 *
 * Timeline:
 *   FADE_IN_MS              → black overlay fades off, first frame appears
 *   build-in 14→111 @ FPS   → ~1.6s of logo animation
 *   text fade 112→200 step5 → ~0.3s of fast text fade-in
 *   HOLD_FULL_MS            → linger on the finished logo
 *   FADE_OUT_MS             → CSS overlay fades the logo back to pure
 *                             black (the source frames don't actually
 *                             have a fade, so we do it ourselves)
 *   then onDone() → SceneTransition iris-wipes to title.
 */
const FPS = 60;
const FRAME_MS = 1000 / FPS;
const FADE_IN_MS = 100;
const HOLD_FULL_MS = 300;
const FADE_OUT_MS = 350;

// Build the playback frame list:
//   14..111 → every frame (98 frames of build-in)
//   112..200 → every 5th frame (~18 frames of fast text fade)
function buildFrameNumbers() {
  const nums = [];
  for (let i = 14; i <= 111; i++) nums.push(i);
  for (let i = 112; i <= 200; i += 5) nums.push(i);
  return nums;
}

const FRAME_NUMBERS = buildFrameNumbers();
const FRAME_COUNT = FRAME_NUMBERS.length;
const LAST_FRAME_INDEX = FRAME_COUNT - 1;     // the fully-visible logo

const FRAME_URLS = FRAME_NUMBERS.map((n) =>
  encodeURI(`/Rivaroni-Pixel-Animation/rivie stu${n}.png`),
);

export default function BootScene({ onDone }) {
  const [frame, setFrame] = useState(0);
  // `overlayPhase`:
  //   'in'  — black overlay fully opaque (initial state, hides first frame)
  //   'off' — overlay transparent (animation visible)
  //   'out' — overlay fully opaque again (fade-out at end)
  const [overlayPhase, setOverlayPhase] = useState('in');
  const doneRef = useRef(false);

  // Pre-cache every frame we'll actually play so playback doesn't
  // stutter on slow disks.
  useEffect(() => {
    FRAME_URLS.forEach((url) => {
      const img = new Image();
      img.src = url;
    });
  }, []);

  // Fade overlay off shortly after mount so the first frame is
  // revealed behind a smoothly clearing black wash.
  useEffect(() => {
    const t = setTimeout(() => setOverlayPhase('off'), 20);
    return () => clearTimeout(t);
  }, []);

  // Drive the frame counter forward at FPS. After the last "fully
  // visible" frame, hold for HOLD_FULL_MS, then flip the overlay
  // back on (fade to black), wait for the fade to complete, and
  // call onDone.
  useEffect(() => {
    let cancelled = false;
    let timer;
    let i = 0;
    const tick = () => {
      if (cancelled) return;
      // Reached the final fully-visible frame. Hold, then fade out.
      if (i >= LAST_FRAME_INDEX) {
        setFrame(LAST_FRAME_INDEX);
        timer = setTimeout(() => {
          if (cancelled) return;
          // Begin CSS fade-out of the black overlay (back to opaque).
          setOverlayPhase('out');
          timer = setTimeout(() => {
            if (cancelled || doneRef.current) return;
            doneRef.current = true;
            onDone();
          }, FADE_OUT_MS);
        }, HOLD_FULL_MS);
        return;
      }
      setFrame(i);
      i += 1;
      timer = setTimeout(tick, FRAME_MS);
    };
    timer = setTimeout(tick, FADE_IN_MS); // start playing after fade-in
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [onDone]);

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

  // overlay opacity: 1 when 'in' or 'out', 0 when 'off'.
  const overlayClass =
    'boot-anim-fade' + (overlayPhase === 'off' ? ' is-faded' : '');

  return (
    <div className="screen boot boot-anim" role="region" aria-label="Studio intro animation">
      <img
        className="boot-anim-frame"
        src={FRAME_URLS[frame]}
        alt=""
        aria-hidden="true"
        draggable={false}
      />
      <div className={overlayClass} aria-hidden="true" />
    </div>
  );
}
