/**
 * CONTACT tab — Michael Rivera's real links.
 */
const LINKS = [
  { label: 'EMAIL',    value: 'michaelrivaroni@gmail.com',                href: 'mailto:michaelrivaroni@gmail.com' },
  { label: 'YOUTUBE',  value: '@MichaelRivaroni — 70K+ subscribers',      href: 'https://www.youtube.com/@MichaelRivaroni' },
  { label: 'ITCH.IO',  value: 'rivaroni.itch.io',                         href: 'https://rivaroni.itch.io/' },
  { label: 'GITHUB',   value: 'github.com/Rivaroni',                      href: 'https://github.com/Rivaroni' },
  { label: 'LINKEDIN', value: 'linkedin.com/in/rivmichael',               href: 'https://www.linkedin.com/in/rivmichael/' },
  { label: 'TWITTER',  value: '@MichaelRivaroni',                         href: 'https://twitter.com/MichaelRivaroni' },
];

export default function ContactTab() {
  return (
    <div>
      <h2>HAILING FREQUENCIES OPEN</h2>
      <p style={{ marginBottom: 18 }}>
        Best way to reach me is email — I check it daily. For code,{' '}
        <a href="https://github.com/Rivaroni" target="_blank" rel="noreferrer">GitHub</a>{' '}
        is the most up-to-date snapshot of what I'm building. For the why behind every
        project, check the{' '}
        <a href="https://www.youtube.com/@MichaelRivaroni" target="_blank" rel="noreferrer">
          YouTube channel
        </a>.
      </p>

      <ul>
        {LINKS.map((l) => (
          <li key={l.label} style={{ marginBottom: 10 }}>
            <strong style={{ color: 'var(--neon-yellow)', marginRight: 10, fontFamily: 'var(--font-pixel)', fontSize: '0.6em' }}>
              {l.label}
            </strong>
            <a href={l.href} target="_blank" rel="noreferrer">{l.value}</a>
          </li>
        ))}
      </ul>

      <h3 style={{ marginTop: 24 }}>RECRUITERS</h3>
      <p>
        I'm a CS graduate, published iOS game developer, and front-end developer based in
        California — open to remote roles and to relocation. Email is the fastest way to
        start a conversation; LinkedIn works too.
      </p>
    </div>
  );
}
