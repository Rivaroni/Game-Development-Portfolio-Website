/**
 * CONTACT tab — COMMS panel (v2).
 * - Typewriter intro (lede prints out character by character)
 * - Signal-strength bars (decorative animated bars rising)
 * - Each comms card icon floats / wobbles on hover
 * - Recruiter note is a "SECRET QUEST UNLOCKED" style callout
 */
import { useEffect, useRef, useState } from 'react';
import PixelIcon from '../components/PixelIcon.jsx';

const CHANNELS = [
  {
    icon: 'email', label: 'EMAIL',
    handle: 'michaelrivaroni@gmail.com',
    blurb: 'Best way to reach me — I check daily.',
    href: 'mailto:michaelrivaroni@gmail.com',
    primary: true,
  },
  {
    icon: 'youtube', label: 'YOUTUBE',
    handle: '@MichaelRivaroni',
    blurb: '70K+ subscribers · weekly devlogs',
    href: 'https://www.youtube.com/@MichaelRivaroni',
  },
  {
    icon: 'itch', label: 'ITCH.IO',
    handle: 'rivaroni.itch.io',
    blurb: '4 downloadable PC/Mac games',
    href: 'https://rivaroni.itch.io/',
  },
  {
    icon: 'github', label: 'GITHUB',
    handle: 'github.com/Rivaroni',
    blurb: 'Source for every project',
    href: 'https://github.com/Rivaroni',
  },
  {
    icon: 'linkedin', label: 'LINKEDIN',
    handle: 'linkedin.com/in/rivmichael',
    blurb: 'Recruiters — start here',
    href: 'https://www.linkedin.com/in/rivmichael/',
  },
  {
    icon: 'twitter', label: 'TWITTER / X',
    handle: '@MichaelRivaroni',
    blurb: 'Build updates and game-dev banter',
    href: 'https://twitter.com/MichaelRivaroni',
  },
];

/** Print text out, char-by-char. Honors prefers-reduced-motion. */
function useTypewriter(text, speed = 12, startDelay = 150) {
  const [out, setOut] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setOut(text); setDone(true); return;
    }
    setOut(''); setDone(false);
    let i = 0;
    let timer;
    const start = setTimeout(() => {
      const tick = () => {
        i++;
        setOut(text.slice(0, i));
        if (i >= text.length) { setDone(true); return; }
        timer = setTimeout(tick, speed);
      };
      tick();
    }, startDelay);
    return () => { clearTimeout(start); clearTimeout(timer); };
  }, [text, speed, startDelay]);
  return [out, done];
}

export default function ContactTab() {
  // Short, one-line lede. Concise and clear.
  const lede = 'Pick a channel — email is fastest.';
  const [typed, doneTyping] = useTypewriter(lede, 14, 200);
  const containerRef = useRef(null);

  return (
    <div className="comms-panel">
      <header className="comms-head">
        <h2><span className="ps-title">GET IN TOUCH</span></h2>
      </header>

      <p className="contact-lede typewriter" ref={containerRef}>
        {typed}
        <span className={`type-cursor ${doneTyping ? 'done' : ''}`} aria-hidden="true">▌</span>
      </p>

      <div className="comms-grid">
        {CHANNELS.map((c, i) => (
          <a
            key={c.label}
            href={c.href}
            target="_blank"
            rel="noreferrer"
            className={`comms-card pop-in ${c.primary ? 'primary' : ''}`}
            style={{ animationDelay: `${200 + i * 90}ms` }}
          >
            <div className="comms-icon float-bob">
              <PixelIcon name={c.icon} size={56} />
            </div>
            <div className="comms-body">
              <div className="comms-row">
                <span className="comms-label">{c.label}</span>
                <span className="comms-light" aria-hidden="true"></span>
              </div>
              <div className="comms-handle">{c.handle}</div>
              <div className="comms-blurb">{c.blurb}</div>
            </div>
            <div className="comms-arrow" aria-hidden="true">▸</div>
          </a>
        ))}
      </div>

      <div className="recruiter-note secret-quest">
        <div className="rn-head">
          <PixelIcon name="coin" size={14} className="coin-spin" />
          <span className="label">SECRET QUEST — FOR RECRUITERS</span>
          <PixelIcon name="coin" size={14} className="coin-spin" />
        </div>
        <div className="rn-stats">
          <span className="rn-stat"><span className="rn-k">CLASS</span><span className="rn-v">CS Grad · Game Dev</span></span>
          <span className="rn-stat"><span className="rn-k">SHIPPED</span><span className="rn-v">4 PC/Mac · 1 iOS</span></span>
          <span className="rn-stat"><span className="rn-k">AUDIENCE</span><span className="rn-v">70K+ subs</span></span>
          <span className="rn-stat"><span className="rn-k">LOCATION</span><span className="rn-v">California</span></span>
          <span className="rn-stat"><span className="rn-k">STATUS</span><span className="rn-v ready">▸ open to remote / relocation</span></span>
        </div>
      </div>
    </div>
  );
}
