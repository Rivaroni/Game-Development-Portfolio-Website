import { useEffect, useRef, useState } from 'react';

/**
 * Ravioli iris-wipe scene transition.
 *
 * The whole CRT is covered by a solid-black overlay. A CSS mask
 * built from the real /rivaroni-raviolipixelLogo.png punches a
 * ravioli-shaped hole through it. The hole's size is driven by
 * mask-size: it shrinks from huge → 0 on exit (covering the old
 * scene with black) and grows 0 → huge on enter (revealing the
 * new scene).
 *
 * Why CSS masks (vs SVG <mask>): mask-image with a PNG gives us
 * pixel-perfect crimped edges from the actual artwork — no
 * hand-rebuilt rectangles trying to approximate it.
 */
const EXIT_MS = 600;     // ravioli closes (cover the old scene)
const HOLD_MS = 500;     // screen stays fully black for a beat
const ENTER_MS = 600;    // ravioli opens (reveal the new scene)

export default function SceneTransition({ sceneKey, children }) {
  const [phase, setPhase] = useState('idle');  // 'idle' | 'exit' | 'hold' | 'enter'
  const [renderedKey, setRenderedKey] = useState(sceneKey);
  const [renderedChildren, setRenderedChildren] = useState(children);
  const lastChildrenRef = useRef(children);

  if (sceneKey === renderedKey) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (sceneKey === renderedKey) return;
    // Phase 1: iris closes over the OLD scene.
    setPhase('exit');
    // Phase 2: at the moment the iris fully closes, swap to the
    // NEW scene under the now fully-black overlay and HOLD for a
    // beat so the black screen lingers.
    const holdTimer = setTimeout(() => {
      setRenderedKey(sceneKey);
      setRenderedChildren(children);
      setPhase('hold');
    }, EXIT_MS);
    // Phase 3: after the hold, iris opens to reveal the NEW scene.
    const openTimer = setTimeout(() => {
      setPhase('enter');
    }, EXIT_MS + HOLD_MS);
    // Phase 4: animation done, drop back to idle.
    const idleTimer = setTimeout(() => {
      setPhase('idle');
    }, EXIT_MS + HOLD_MS + ENTER_MS);
    return () => {
      clearTimeout(holdTimer);
      clearTimeout(openTimer);
      clearTimeout(idleTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey]);

  useEffect(() => {
    if (phase === 'idle' && sceneKey === renderedKey) {
      setRenderedChildren(children);
    }
  }, [children, phase, sceneKey, renderedKey]);

  // During exit we show the OLD scene (iris is still closing over
  // it); during hold the iris is fully black so it doesn't matter
  // which children render — we already swapped to the NEW scene to
  // be ready for the opening reveal.
  const activeChildren = phase === 'exit' ? lastChildrenRef.current : renderedChildren;

  const irisClass =
    phase === 'exit'  ? 'ravioli-iris is-closing' :
    phase === 'hold'  ? 'ravioli-iris is-held' :
    phase === 'enter' ? 'ravioli-iris is-opening' :
                        'ravioli-iris is-idle';

  return (
    <div className="scene-stage">
      {activeChildren}
      <div className={irisClass} aria-hidden="true" />
    </div>
  );
}
