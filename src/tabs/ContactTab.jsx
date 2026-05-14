/**
 * CONTACT tab — replace placeholder links with your own.
 */
const LINKS = [
  { label: 'EMAIL',    value: 'you@example.com',           href: 'mailto:you@example.com' },
  { label: 'GITHUB',   value: 'github.com/your-handle',    href: 'https://github.com/your-handle' },
  { label: 'ITCH.IO',  value: 'your-handle.itch.io',       href: 'https://your-handle.itch.io' },
  { label: 'LINKEDIN', value: 'linkedin.com/in/you',       href: 'https://linkedin.com/in/you' },
  { label: 'TWITTER',  value: '@your-handle',              href: 'https://twitter.com/your-handle' },
];

export default function ContactTab() {
  return (
    <div>
      <h2>HAILING FREQUENCIES OPEN</h2>
      <p style={{ marginBottom: 18 }}>
        Best way to reach me is email. I check it daily. For code, GitHub is
        the most up-to-date snapshot of what I'm working on.
      </p>

      <ul>
        {LINKS.map((l) => (
          <li key={l.label} style={{ marginBottom: 8 }}>
            <strong style={{ color: 'var(--neon-yellow)', marginRight: 10, fontFamily: 'var(--font-pixel)', fontSize: '0.6em' }}>
              {l.label}
            </strong>
            <a href={l.href} target="_blank" rel="noreferrer">{l.value}</a>
          </li>
        ))}
      </ul>

      <h3 style={{ marginTop: 24 }}>OR SEND A MESSAGE</h3>
      <p>
        Drop a note into a free form service like{' '}
        <a href="https://formspree.io" target="_blank" rel="noreferrer">Formspree</a>{' '}
        and embed the form here — no backend required. (Hook this up after first deploy.)
      </p>
    </div>
  );
}
