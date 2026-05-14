/**
 * PROJECTS tab. Replace placeholder games with your own.
 * Each project gets a card with platforms, tech, blurb, and links.
 */
const PROJECTS = [
  {
    title: 'Neon Dungeon',
    tagline: 'Twin-stick roguelite with procedural bosses',
    platforms: ['PC', 'STEAM'],
    tech: 'Unity • C# • shader graph',
    blurb:
      'Roguelite where every floor is procedurally assembled and bosses combine modular attack patterns. Shipped on Steam with over 10k downloads.',
    links: [
      { label: 'Steam', href: '#' },
      { label: 'Trailer', href: '#' },
      { label: 'GitHub', href: '#' },
    ],
  },
  {
    title: 'Pocket Pixel Jumper',
    tagline: 'One-thumb mobile platformer with global leaderboards',
    platforms: ['iOS', 'ANDROID'],
    tech: 'Unity • C# • Firebase',
    blurb:
      'Designed for one-handed play. Daily challenges, leaderboards, ad-supported with IAP for skins. Featured on Google Play "Indies We Love".',
    links: [
      { label: 'App Store', href: '#' },
      { label: 'Play Store', href: '#' },
    ],
  },
  {
    title: 'Astro Salvage',
    tagline: 'Co-op space-salvage sim',
    platforms: ['PC', 'ITCH.IO'],
    tech: 'Unreal 5 • C++ • Blueprint',
    blurb:
      'Two-player co-op where one pilots, one EVAs. Custom inverse-kinematics tether system and authority-aware physics replication.',
    links: [
      { label: 'itch.io', href: '#' },
      { label: 'Devlog', href: '#' },
    ],
  },
  {
    title: 'Loop Lemmings',
    tagline: 'Browser puzzle game made for Ludum Dare',
    platforms: ['WEB'],
    tech: 'JavaScript • Canvas',
    blurb:
      '48-hour jam entry, top 50 in the Innovation category. No engine — pure canvas + custom tile editor.',
    links: [
      { label: 'Play', href: '#' },
      { label: 'Source', href: '#' },
    ],
  },
];

export default function ProjectsTab() {
  return (
    <div>
      <h2>SELECT A STAGE</h2>
      <p style={{ marginBottom: 18 }}>
        Games I've designed, built, and shipped. Click a card for links and details.
      </p>

      <div className="project-grid">
        {PROJECTS.map((p) => (
          <article className="project-card" key={p.title}>
            <h4>{p.title}</h4>
            <p style={{ color: 'var(--neon-cyan)', fontSize: '0.95em', marginBottom: 8 }}>
              {p.tagline}
            </p>
            <div>
              {p.platforms.map((pl) => <span key={pl} className="platform">{pl}</span>)}
            </div>
            <p style={{ fontSize: '0.95em', color: 'var(--text-dim)', marginBottom: 8 }}>
              {p.tech}
            </p>
            <p style={{ marginBottom: 10 }}>{p.blurb}</p>
            <div>
              {p.links.map((l, i) => (
                <a key={l.label} href={l.href} style={{ marginRight: i < p.links.length - 1 ? 12 : 0 }}>
                  ▸ {l.label}
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
