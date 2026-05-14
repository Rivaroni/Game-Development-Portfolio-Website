/**
 * PROJECTS tab — Michael "Rivaroni" Rivera's released games.
 * Screenshots are pulled directly from itch.io's image CDN so they
 * stay in sync with what's on each game page.
 */

const PROJECTS = [
  {
    title: 'Animal Crossing: New Lead',
    tagline: "Animal Crossing — but it's an FPS.",
    platforms: ['PC', 'MAC'],
    tech: 'Unity • C# • Blender',
    rating: '★ 5.0',
    blurb:
      "The Mayor has officially had enough. After years of running errands for ungrateful villagers, you weren't elected to pick weeds — you were elected to rule. Open-world FPS with 8 unique weapons and a final boss fight against Isabelle's fluffy militia.",
    shot:  'https://img.itch.zone/aW1nLzI1MzU5OTEwLmpwZWc=/original/w9eL6V.jpeg',
    links: [
      { label: 'itch.io',  href: 'https://rivaroni.itch.io/animal-crossing-new-lead' },
      { label: 'Devlog',   href: 'https://www.youtube.com/watch?v=o6e8qT4cv9U' },
    ],
  },
  {
    title: 'Graveyard Shift — SpongeBob Horror',
    tagline: 'Stealth horror at the Krusty Krab. Survive the Hash Slinging Slasher.',
    platforms: ['PC', 'MAC'],
    tech: 'Unity • C# • custom AI',
    rating: '★ 4.4',
    blurb:
      'A stealth horror experience inspired by the cult "Graveyard Shift" episode. The Slasher tracks noise and searches thoroughly — but can be fooled by well-timed distractions. Physics-based puzzles, immersive underwater atmosphere, smart enemy AI.',
    shot:  'https://img.itch.zone/aW1nLzE5NTgxOTY5LnBuZw==/original/UOfe%2Bs.png',
    links: [
      { label: 'itch.io', href: 'https://rivaroni.itch.io/graveyard-shift' },
      { label: 'Devlog',  href: 'https://www.youtube.com/watch?v=Mbmhfkg8Myc' },
    ],
  },
  {
    title: 'Cuphead FPS',
    tagline: 'The bullet hell, reimagined in first person.',
    platforms: ['PC', 'MAC'],
    tech: 'Unity • C# • 3D recreation',
    rating: '★ 5.0',
    blurb:
      "A first-person remake of Cuphead — fight Cagney Carnation across Floral Fury and Botanic Panic, faithfully rebuilt as a 3D FPS platformer. Patches and devlogs shipped post-launch.",
    shot:  'https://img.itch.zone/aW1nLzkxNDA4NTYucG5n/original/kRaw1%2B.png',
    links: [
      { label: 'itch.io', href: 'https://rivaroni.itch.io/cuphead-fps' },
      { label: 'Devlog',  href: 'https://www.youtube.com/@MichaelRivaroni' },
    ],
  },
  {
    title: 'Brawl Stars FPS',
    tagline: 'Brawl Stars characters and maps, in first person.',
    platforms: ['PC', 'MAC'],
    tech: 'Unity • C# • AI',
    blurb:
      "My first 3D game and first attempt at enemy AI — fast-paced FPS reimagining of Supercell's Brawl Stars. Honest disclosure on the page: \"This game is really bad.\" It's not — it's a real shipped project that taught me 3D fundamentals.",
    shot:  'https://img.itch.zone/aW1nLzI1MjkyMTMzLnBuZw==/original/8HrarE.png',
    links: [
      { label: 'itch.io', href: 'https://rivaroni.itch.io/brawl-stars-fps' },
      { label: 'Devlog',  href: 'https://www.youtube.com/watch?v=V0qjoL47Yhc' },
    ],
  },
  {
    title: 'LearnLoop',
    tagline: 'Native iOS app — collaboration project.',
    platforms: ['iOS'],
    tech: 'Swift • Xcode',
    blurb:
      "iOS app built with classmates. Published as part of my Swift/Xcode work — see GitHub for source. Demonstrates Swift, UIKit/SwiftUI, and team collaboration via Git.",
    shot:  'https://avatars.githubusercontent.com/u/73720643?v=4',
    links: [
      { label: 'GitHub', href: 'https://github.com/kla-rizza01/LearnLoop' },
    ],
  },
  {
    title: "Zuk's Delivery",
    tagline: 'Adventure game — co-developed.',
    platforms: ['PC'],
    tech: 'Unity • C#',
    blurb:
      "Collaborative Unity adventure project. Browse the playable build on itch.io or read the source on GitHub.",
    shot:  'https://avatars.githubusercontent.com/u/73720643?v=4',
    links: [
      { label: 'itch.io', href: 'https://pomjellies.itch.io/zuks-delivery' },
      { label: 'GitHub',  href: 'https://github.com/21ttran11/ZuksDelivery' },
    ],
  },
];

export default function ProjectsTab() {
  return (
    <div>
      <h2>SELECT A STAGE</h2>
      <p style={{ marginBottom: 18 }}>
        Shipped games and apps. All four FPS titles are downloadable for Windows and macOS on itch.io —
        every line of code, every level, every weapon is mine. Full devlogs and gameplay are on{' '}
        <a href="https://www.youtube.com/@MichaelRivaroni" target="_blank" rel="noreferrer">
          my YouTube channel
        </a>.
      </p>

      <div className="project-grid">
        {PROJECTS.map((p) => (
          <article className="project-card" key={p.title}>
            <img
              src={p.shot}
              alt={`${p.title} screenshot`}
              className="shot"
              loading="lazy"
            />
            <h4>
              {p.title}
              {p.rating && <span className="rating">{p.rating}</span>}
            </h4>
            <p style={{ color: 'var(--brand-bright)', fontSize: '0.95em', marginBottom: 8 }}>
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
                <a key={l.label} href={l.href} target="_blank" rel="noreferrer"
                   style={{ marginRight: i < p.links.length - 1 ? 12 : 0 }}>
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
