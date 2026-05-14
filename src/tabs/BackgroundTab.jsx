/**
 * BACKGROUND tab — Michael Rivera's story.
 * Built from his LinkedIn headline, GitHub history, and itch.io release dates.
 * Michael — double-check the school name + grad year are exact before deploy.
 */
const TIMELINE = [
  { year: '2026', label: 'B.S. Computer Science — graduated' },
  { year: '2025', label: 'Released Animal Crossing: New Lead (PC/Mac, ★ 5.0)' },
  { year: '2025', label: 'Released Graveyard Shift — SpongeBob Horror (PC/Mac, ★ 4.4)' },
  { year: '2024', label: 'Shipped LearnLoop iOS app — Swift + Xcode' },
  { year: '2024', label: 'CPSC 362 Software Engineering — BearWear project (C#)' },
  { year: '2023', label: 'CPSC 349 Web Programming — final project shipped' },
  { year: '2022', label: 'Released Cuphead FPS (PC/Mac, ★ 5.0) — first big remake project' },
  { year: '2022', label: 'Released Brawl Stars FPS — first 3D Unity build' },
  { year: '~2020', label: 'Started @MichaelRivaroni YouTube channel — now 70K+ subscribers' },
];

export default function BackgroundTab() {
  return (
    <div>
      <h2>PLAYER BIO</h2>

      <p style={{ marginBottom: 14 }}>
        I'm Michael Rivera — a Computer Science graduate, published iOS game developer,
        front-end developer, and 70K+ subscriber YouTube creator based in California.
        I remake and reinvent games in unexpected ways: Animal Crossing as an FPS, Cuphead in
        first person, SpongeBob as a stealth horror game.
      </p>

      <p style={{ marginBottom: 18 }}>
        Each project ships end-to-end — programming, 3D modeling in Blender, sprite work in
        Aseprite, thumbnails in Photoshop, and devlog videos cut in Final Cut Pro. The
        feedback loop between building games and documenting how I built them on YouTube is
        what makes the work better with every release.
      </p>

      <h3>TIMELINE</h3>
      <ul>
        {TIMELINE.map((t, i) => (
          <li key={i}>
            <strong style={{ color: 'var(--neon-yellow)', marginRight: 10 }}>{t.year}</strong>
            {t.label}
          </li>
        ))}
      </ul>

      <h3>WHAT I'M LOOKING FOR</h3>
      <p>
        Gameplay programming, engine, or tools roles at studios shipping real games. Equally
        comfortable on a graphics/AI feature, an iOS app, or a front-end web app. Based in
        California, open to remote and to relocation for the right team.
      </p>

      <h3>HOW I WORK</h3>
      <p>
        I ship. Every game on my itch.io page is downloadable today, on Windows and Mac.
        Every project has a public devlog. Every line of code is on GitHub. The fastest way
        to see how I think is to play a build or watch a video.
      </p>
    </div>
  );
}
