/**
 * SKILLS tab. Replace the placeholder data below with your real
 * stack and tools.
 */
const CATEGORIES = [
  {
    title: 'ENGINES',
    items: ['Unity (HDRP / URP)', 'Unreal Engine 5', 'Godot 4', 'GameMaker'],
  },
  {
    title: 'LANGUAGES',
    items: ['C#', 'C++', 'JavaScript / TypeScript', 'Python', 'GDScript', 'HLSL / GLSL'],
  },
  {
    title: 'GAMEPLAY',
    items: ['Character controllers', 'AI / state machines', 'Procedural generation', 'Multiplayer netcode'],
  },
  {
    title: 'GRAPHICS',
    items: ['Shader writing', 'Particle FX', '2D pixel art', '3D low-poly modeling'],
  },
  {
    title: 'TOOLS',
    items: ['Aseprite', 'Blender', 'Git / GitHub', 'Jira / Trello', 'FMOD / Wwise'],
  },
  {
    title: 'PLATFORMS SHIPPED',
    items: ['PC (Steam, itch.io)', 'iOS (App Store)', 'Android (Play Store)', 'WebGL'],
  },
];

export default function SkillsTab() {
  return (
    <div>
      <h2>STATS &amp; SKILLS</h2>
      <p style={{ marginBottom: 18 }}>
        Computer science grad with hands-on game dev across multiple shipped titles.
        Comfortable end-to-end: gameplay, tools, art pipeline, and release.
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
