import { useEffect, useRef, useState } from 'react';

/**
 * Boot scene — types out a BIOS-style log line by line, then shows
 * a blinking INSERT COIN prompt. Any keypress or click advances.
 */

const BOOT_LINES = [
  'ARCADE-OS v1.0 INITIALIZING...',
  '',
  'CPU.............. 6502 @ 1.79MHz   [ OK ]',
  'RAM.............. 64 KB            [ OK ]',
  'VIDEO RAM........ 16 KB            [ OK ]',
  'SOUND DRIVER..... POKEY            [ OK ]',
  'LOADING SPRITES.................... OK',
  'LOADING PALETTES................... OK',
  'LOADING FONT..... PRESS-START-2P   OK',
  '',
  'MOUNTING /DEV/PORTFOLIO............ OK',
  'WARMING CRT TUBES.................. OK',
  '',
  '>>> READY <<<',
];

const TYPING_CHAR_MS = 8;     // ms per character
const LINE_GAP_MS    = 80;    // ms pause between lines

export default function BootScene({ onDone }) {
  const [shown, setShown] = useState([]); // array of completed lines
  const [current, setCurrent] = useState('');
  const [done, setDone] = useState(false);
  const cancelledRef = useRef(false);

  // Type the lines out.
  useEffect(() => {
    cancelledRef.current = false;
    let lineIdx = 0;
    let charIdx = 0;
    let timer;

    const tick = () => {
      if (cancelledRef.current) return;
      if (lineIdx >= BOOT_LINES.length) {
        setDone(true);
        return;
      }
      const line = BOOT_LINES[lineIdx];
      if (charIdx < line.length) {
        setCurrent(line.slice(0, charIdx + 1));
        charIdx += 1;
        timer = setTimeout(tick, TYPING_CHAR_MS);
      } else {
        setShown((s) => [...s, line]);
        setCurrent('');
        lineIdx += 1;
        charIdx = 0;
        timer = setTimeout(tick, LINE_GAP_MS);
      }
    };

    timer = setTimeout(tick, 300);
    return () => {
      cancelledRef.current = true;
      clearTimeout(timer);
    };
  }, []);

  // Advance on any input once "INSERT COIN" is visible, or skip while booting.
  useEffect(() => {
    const advance = () => {
      if (done) onDone();
      else {
        // Skip directly to the end of the boot log
        cancelledRef.current = true;
        setShown(BOOT_LINES);
        setCurrent('');
        setDone(true);
      }
    };
    const onKey = () => advance();
    const onClick = () => advance();
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    window.addEventListener('touchstart', onClick, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
      window.removeEventListener('touchstart', onClick);
    };
  }, [done, onDone]);

  return (
    <div className="screen boot" role="region" aria-label="Boot sequence">
      <pre aria-live="polite">
        {shown.join('\n')}
        {shown.length > 0 ? '\n' : ''}
        {current}
        <span className="cursor" aria-hidden="true">&nbsp;</span>
      </pre>

      {done && (
        <div className="insert-coin blink" aria-live="assertive">
          ▶ INSERT COIN — PRESS ANY KEY
        </div>
      )}

      <div className="skip-hint">[ click / tap / press any key to skip ]</div>
    </div>
  );
}
