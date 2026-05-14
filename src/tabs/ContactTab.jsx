/**
 * CONTACT tab — COMMS panel.
 * Each link is a big pixel-icon "cabinet" with a blinking transmission light.
 * Hover lifts the cabinet and the icon pulses.
 */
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

export default function ContactTab() {
  return (
    <div className="comms-panel">
      <header className="comms-head">
        <h2>HAILING FREQUENCIES</h2>
        <div className="subhead">
          <span className="signal-dot" aria-hidden="true"></span>
          INCOMING TRANSMISSIONS OPEN
        </div>
      </header>

      <p className="contact-lede">
        Pick a channel. Email is the fastest start — for the code{' '}
        <a href="https://github.com/Rivaroni" target="_blank" rel="noreferrer">▸ GitHub</a>, for
        the story{' '}
        <a href="https://www.youtube.com/@MichaelRivaroni" target="_blank" rel="noreferrer">
          ▸ YouTube
        </a>.
      </p>

      <div className="comms-grid">
        {CHANNELS.map((c) => (
          <a
            key={c.label}
            href={c.href}
            target="_blank"
            rel="noreferrer"
            className={`comms-card ${c.primary ? 'primary' : ''}`}
          >
            <div className="comms-icon">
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

      <div className="recruiter-note">
        <div className="label">
          <PixelIcon name="coin" size={14} /> FOR RECRUITERS
        </div>
        <p>
          CS graduate · published iOS developer · front-end developer · California.
          Open to remote and relocation. Email or LinkedIn — both work.
        </p>
      </div>
    </div>
  );
}
