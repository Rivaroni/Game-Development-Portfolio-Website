import { useState, useCallback, useEffect } from 'react';
import BootScene from './scenes/BootScene.jsx';
import TitleScene from './scenes/TitleScene.jsx';
import GameScene from './scenes/GameScene.jsx';
import CRTOverlay from './components/CRTOverlay.jsx';
import SceneTransition from './components/SceneTransition.jsx';
import ArcadeCabinet from './components/ArcadeCabinet.jsx';

/**
 * Scene state machine.
 *   boot  → title  → game
 * Everything is rendered inside the CRT of a 3D arcade cabinet.
 * The cabinet's D-pad and red/blue buttons drive these scenes by
 * dispatching synthetic keyboard events (see ArcadeCabinet.jsx).
 */
const SCENES = { BOOT: 'boot', TITLE: 'title', GAME: 'game' };

export default function App() {
  const [scene, setScene] = useState(SCENES.BOOT);
  const [muted, setMuted] = useState(true); // SFX off by default — autoplay is hostile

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

      <ArcadeCabinet>
        <SceneTransition sceneKey={scene}>
          {scene === SCENES.BOOT && (
            <BootScene muted={muted} onDone={() => go(SCENES.TITLE)} />
          )}
          {scene === SCENES.TITLE && (
            <TitleScene muted={muted} onStart={() => go(SCENES.GAME)} />
          )}
          {scene === SCENES.GAME && (
            <GameScene muted={muted} onExit={() => go(SCENES.TITLE)} />
          )}
        </SceneTransition>
      </ArcadeCabinet>

      <CRTOverlay />
    </>
  );
}
