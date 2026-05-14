/**
 * BACKGROUND tab — short bio + timeline. Replace with your story.
 */
const TIMELINE = [
  { year: '2026', label: 'B.S. Computer Science — University Name' },
  { year: '2025', label: 'Released Astro Salvage on itch.io' },
  { year: '2024', label: 'Mobile launch: Pocket Pixel Jumper (iOS + Android)' },
  { year: '2023', label: 'Neon Dungeon hits Steam Early Access' },
  { year: '2022', label: 'First game shipped publicly' },
];

export default function BackgroundTab() {
  return (
    <div>
      <h2>PLAYER BIO</h2>

      <p style={{ marginBottom: 14 }}>
        I'm a computer science graduate who's been building and releasing games
        since college. I love the loop of going from a half-formed mechanic in
        my notebook to something a stranger plays on their phone halfway across
        the world.
      </p>

      <p style={{ marginBottom: 18 }}>
        My focus is gameplay programming and the tooling around it — engines,
        editors, pipelines. If a feature doesn't exist for what I want to build,
        I tend to write it.
      </p>

      <h3>TIMELINE</h3>
      <ul>
        {TIMELINE.map((t) => (
          <li key={t.year}>
            <strong style={{ color: 'var(--neon-yellow)', marginRight: 10 }}>{t.year}</strong>
            {t.label}
          </li>
        ))}
      </ul>

      <h3>WHAT I'M LOOKING FOR</h3>
      <p>
        Junior-to-mid gameplay or engine roles at studios that ship games
        people actually play. Remote-friendly, open to relocation for the right
        team.
      </p>
    </div>
  );
}
