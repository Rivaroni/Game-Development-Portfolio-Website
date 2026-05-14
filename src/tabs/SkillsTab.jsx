/**
 * SKILLS tab — Michael Rivera's actual stack, pulled from his
 * GitHub, itch.io, YouTube channel keywords, and LinkedIn headline.
 */
const CATEGORIES = [
  {
    title: 'GAME ENGINES',
    items: ['Unity (URP) — shipped 4 published games', 'Custom Unity AI / NPC systems'],
  },
  {
    title: 'LANGUAGES',
    items: ['C# — primary gameplay language', 'Swift — iOS app development', 'C++', 'JavaScript / React', 'HTML / CSS'],
  },
  {
    title: 'iOS / MOBILE',
    items: ['Swift', 'Xcode', 'UIKit / SwiftUI', 'App Store publishing'],
  },
  {
    title: 'GAMEPLAY SYSTEMS',
    items: ['First-person shooter mechanics', 'Stealth & enemy AI', 'Physics-based puzzles', 'Open-world traversal', 'Weapon / inventory systems'],
  },
  {
    title: 'ART & 3D',
    items: ['Blender — 3D modeling for shipped games', 'Aseprite — pixel art & sprites', 'Photoshop — textures, thumbnails'],
  },
  {
    title: 'POST & PRODUCTION',
    items: ['Final Cut Pro — devlog video editing', 'Photoshop — thumbnail design', '70K+ YouTube creator workflow'],
  },
  {
    title: 'TOOLS & WORKFLOW',
    items: ['Git / GitHub', 'Xcode', 'Vite / npm', 'Cross-platform builds (Windows + macOS)'],
  },
  {
    title: 'PLATFORMS SHIPPED',
    items: ['PC (Windows)', 'macOS', 'iOS (App Store)', 'Web (itch.io / GitHub Pages)'],
  },
];

export default function SkillsTab() {
  return (
    <div>
      <h2>STATS &amp; SKILLS</h2>
      <p style={{ marginBottom: 18 }}>
        Computer Science graduate. Published iOS game developer, front-end developer,
        and 70K+ subscriber game-dev creator on YouTube. I ship: four downloadable PC/Mac
        games, a native iOS app, and weekly devlog videos for every project.
      </p>

      <div className="skill-grid">
        {CATEGORIES.map((cat) => (
          <div key={cat.title} className="skill-cat">
            <strong>{cat.title}</strong>
            <ul>
              {cat.items.map((it) => <li key={it}>{it}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
