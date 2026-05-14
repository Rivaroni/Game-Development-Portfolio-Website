import { useEffect, useRef, useState } from 'react';

/**
 * Wraps a scene and plays a CRT-style exit/enter animation when
 * `sceneKey` changes. Keeps the old scene visible until its exit
 * animation finishes, then swaps to the new one.
 */
export default function SceneTransition({ sceneKey, children }) {
  const [phase, setPhase] = useState('enter'); // 'enter' | 'exit'
  const [renderedKey, setRenderedKey] = useState(sceneKey);
  const [renderedChildren, setRenderedChildren] = useState(children);
  const lastChildrenRef = useRef(children);

  // Stash the latest children so the exit phase keeps showing
  // the old scene's content until exit finishes.
  if (sceneKey === renderedKey) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (sceneKey === renderedKey) return;
    setPhase('exit');
    const t = setTimeout(() => {
      setRenderedKey(sceneKey);
      setRenderedChildren(children);
      setPhase('enter');
    }, 280); // matches .scene-exit duration
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey]);

  // Keep enter-phase children fresh
  useEffect(() => {
    if (phase === 'enter' && sceneKey === renderedKey) {
      setRenderedChildren(children);
    }
  }, [children, phase, sceneKey, renderedKey]);

  return (
    <div className={phase === 'exit' ? 'scene-exit' : 'scene-enter'}>
      {phase === 'exit' ? lastChildrenRef.current : renderedChildren}
    </div>
  );
}
