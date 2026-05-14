# Retro Arcade Portfolio — Roadmap

A single-page (multi-scene) portfolio that boots like an arcade cabinet, shows a main menu, and lets visitors pick tabs (Skills, Projects, Background, Contact) like an in-game UI. Built with **React + Vite**, deployed on **Vercel**, styled with **CSS only** (no external UI kit).

---

## 1. Product vision

Visitors land on the page and see a **CRT cabinet boot sequence** — flickering scanlines, an "INSERT COIN" prompt, a fake BIOS-style boot log, then a TITLE SCREEN with your name in a chunky pixel font. They press **START** (Enter / click / tap) and the screen does a glitchy transition into the GAME SCREEN, which is the actual portfolio content displayed as an in-game menu with tabs.

**The whole thing lives at one URL.** Tabs swap scenes via React state, not full page loads, so it feels seamless. The only "real" scroll is inside content panels (Projects list, Background bio) once you're in the game.

---

## 2. Tech stack (locked in)

| Layer | Choice | Why |
|---|---|---|
| Framework | React 18 + Vite | Fast dev, zero config, perfect for SPA portfolio |
| Language | JavaScript (JSX) | Skip TS overhead for a portfolio; add later if you want |
| Styling | Plain CSS + CSS variables | No Tailwind/styled-components — keeps it lightweight and very "from-scratch arcade" |
| Fonts | Google Fonts: `Press Start 2P` (headings), `VT323` (body/terminal) | Free, no licensing, instant retro |
| Animation | CSS `@keyframes` + small JS state transitions | No heavy animation lib needed; we'll add Framer Motion only if a scene transition demands it |
| Audio | HTML5 `<audio>` with free 8-bit SFX | Coin insert, menu blip, start jingle |
| Routing | Internal scene state (no react-router) | Single page, no scroll — state machine fits better |
| Hosting | Vercel | Free, GitHub auto-deploy, custom domain |

---

## 3. Scene map

```
[BOOT]  →  [TITLE / MAIN MENU]  →  [GAME / TABS]
                                       ├── Skills
                                       ├── Projects
                                       ├── Background
                                       └── Contact
```

### Scene 1 — BOOT (3–5s, skippable)
- Black screen, then a phosphor green BIOS log types itself out line by line:
  - `ARCADE-OS v1.0 INITIALIZING...`
  - `LOADING SPRITES........ OK`
  - `LOADING SOUND DRIVER... OK`
  - `INSERT COIN TO CONTINUE`
- Big blinking `INSERT COIN` text. Pressing any key or clicking plays a coin-drop SFX and advances.

### Scene 2 — TITLE / MAIN MENU (no scroll, fills viewport)
- Title: your name in giant pixel font with a slow color-cycle.
- Subtitle: "GAME DEVELOPER" (or whatever you want).
- A few rotating "tag" lines under the title (Unity / Unreal / Mobile / PC).
- A blinking `PRESS START` prompt at the bottom.
- Decorative pixel sprites floating around (player character, coins, enemies).
- Pressing Enter / clicking START fires the transition.

### Scene 3 — GAME (the real portfolio)
- Top bar styled like a game HUD: name on the left, "1UP" / score-style on the right.
- Tab bar styled like a pause menu: `SKILLS  PROJECTS  BACKGROUND  CONTACT`.
- Active tab's content fills the center panel inside a pixel-bordered frame. Inside this panel **scrolling is allowed** — that's where long content lives (project list, bio).
- Switching tabs plays a blip sound and does a quick fade/slide.

---

## 4. Scene transitions (the "cool" part)

Three transition styles you can mix:

1. **CRT power-on** (between boot and title): screen collapses to a horizontal line, flashes white, snaps open.
2. **Glitch/scanline wipe** (title → game): RGB-split + a band of static scrolls across, then settles.
3. **Tab swap** (between tabs inside game): quick 150ms fade + 8px slide-in.

All implemented with pure CSS animations triggered by a `transitionState` React state. Each transition has an enter and exit phase. Component below the transition renders only after exit completes.

Tip: keep them **short** (200–700ms). Long transitions feel impressive once, then annoying.

---

## 5. Visual style guide

### Color palette (CRT phosphor / arcade neon)
- `--bg-0`: `#0a0a14` (deep CRT black)
- `--bg-1`: `#11112a` (panel)
- `--neon-green`: `#39ff14` (terminal text, success)
- `--neon-pink`: `#ff2a6d` (titles, accents)
- `--neon-cyan`: `#05d9e8` (links, hover)
- `--neon-yellow`: `#f9f871` (highlights, "PRESS START")
- `--text`: `#e6e6ff`

### Typography
- Headings / titles: `'Press Start 2P', monospace`
- Body / terminal: `'VT323', monospace`
- All text gets `image-rendering: pixelated` on nearby sprites; text itself uses `text-rendering: geometricPrecision` and slight glow via `text-shadow`.

### Pixel-art rules
- All raster images must use `image-rendering: pixelated; image-rendering: crisp-edges;`
- Stick to a fixed sprite size grid (recommend 16x16 or 32x32) — never scale by odd factors.
- Background uses a CRT scanline overlay (a repeating linear gradient) + subtle vignette.

### CRT overlay
A fixed full-screen `<div>` with:
- `repeating-linear-gradient` horizontal scanlines (1px lines every 3px, very low opacity).
- A subtle radial vignette darkening the corners.
- A barely-visible flicker animation on `opacity` (5–8% range).

---

## 6. Content checklist (you fill in)

Plan to swap real content into these slots:

**Main menu**
- [ ] Your full name
- [ ] Tagline (e.g. "GAME DEVELOPER • UNITY • UNREAL • MOBILE")
- [ ] Avatar / pixel-art self-portrait (optional, looks great)

**Skills tab**
- [ ] Engines: Unity, Unreal, Godot…
- [ ] Languages: C#, C++, JavaScript, Python…
- [ ] Tools: Aseprite, Blender, Git, Jira…
- [ ] Platforms shipped to: PC (Steam? itch.io?), iOS, Android, Web

**Projects tab** (your strongest section — give each game its own card)
For each game, collect:
- [ ] Title + tagline
- [ ] One pixel-style screenshot or GIF (compressed!)
- [ ] Platform(s)
- [ ] Tech used
- [ ] 2–3 sentence description
- [ ] Links: Steam / App Store / Play Store / itch.io / GitHub / trailer

**Background tab**
- [ ] Short bio paragraph (CS grad, where, when)
- [ ] Timeline (degree → projects → internships → launches)
- [ ] What you're looking for now

**Contact tab**
- [ ] Email
- [ ] LinkedIn
- [ ] GitHub
- [ ] itch.io profile
- [ ] Twitter/X / Bluesky / Mastodon (whichever you use)
- [ ] Optional contact form (Formspree free tier handles this without a backend)

---

## 7. Build phases

### Phase 0 — Setup (Day 1, ~1 hour)
- [x] Vite + React project scaffolded (this commit)
- [ ] `npm install && npm run dev` works locally
- [ ] Push to a fresh GitHub repo
- [ ] Connect repo to Vercel — auto-deploys on push

### Phase 1 — Skeleton (Days 1–2)
- [ ] Boot scene with typing BIOS log
- [ ] Title scene with name + PRESS START
- [ ] Game scene with tab navigation
- [ ] Scene transition system (CSS-driven)
- [ ] CRT overlay + scanlines

### Phase 2 — Content (Days 3–5)
- [ ] Fill all 4 tabs with real content
- [ ] Compress and add project screenshots/GIFs (`ffmpeg` or `gifski` for small GIFs)
- [ ] Pixel-art avatar (optional — Piskel or Aseprite, or AI-gen)

### Phase 3 — Polish (Days 5–7)
- [ ] 8-bit SFX: coin insert, menu select, tab change, start jingle (freesound.org, sfxr.me)
- [ ] Background chiptune music with a mute toggle (off by default — autoplay is hostile)
- [ ] Konami code easter egg (↑↑↓↓←→←→BA) that unlocks a hidden "credits" scene
- [ ] Idle animation on title screen (sprite walks across the bottom)
- [ ] Subtle particle/star background

### Phase 4 — Ship (Day 7)
- [ ] Lighthouse pass: aim for 90+ on Performance, 100 on Accessibility
- [ ] Test on mobile (touch START button, tap tabs)
- [ ] Add a non-arcade fallback for screen readers / `prefers-reduced-motion`
- [ ] Custom domain on Vercel (e.g. `michaelrivera.dev`)
- [ ] Add Open Graph image + meta tags so it previews nicely on LinkedIn/Discord

---

## 8. Accessibility (don't skip this)

Recruiters use screen readers and trackpads. The arcade vibe shouldn't lock people out.

- Respect `prefers-reduced-motion`: disable scanline flicker, glitch transitions, idle animations.
- Every clickable thing is a real `<button>` with proper focus states.
- Tab key navigates the tab bar. Enter activates.
- All images have alt text. Decorative sprites get `aria-hidden`.
- SFX off by default. There's a clear mute toggle in the corner.
- Color contrast checked — neon-on-black tests well, but verify the yellow/cyan pairs.

---

## 9. Performance notes

- Lazy-load tab components with `React.lazy` so the title screen ships fast.
- Compress every image: PNG → `pngquant`; GIFs → `gifski` (or convert to MP4/WebM, way smaller).
- Preload fonts in `index.html` to avoid the FOUT flash.
- No animation libraries unless you really need one.
- Audio files: use `.ogg` or `.mp3`, keep each SFX under 20KB.

---

## 10. Stretch goals (don't do these first)

- **Playable mini-game** on the title screen (your sprite avoids enemies while you read).
- **WebGL CRT shader** instead of CSS scanlines (`react-three-fiber` or a raw shader). Beautiful but heavy.
- **Live game embed** — itch.io games can be iframe'd directly into the Projects tab.
- **Analytics**: Plausible or Vercel Analytics so you can see if recruiters actually click around.

---

## 11. Deployment to Vercel (when ready)

1. `git init && git add . && git commit -m "init"`
2. Create a new repo on GitHub, push.
3. Go to vercel.com → New Project → Import the repo.
4. Vercel detects Vite automatically. Hit Deploy. You get a `*.vercel.app` URL in ~30s.
5. Add custom domain under Project → Settings → Domains. DNS update propagates in minutes.

Every `git push` to main re-deploys automatically.

---

## 12. What ships in the starter (this folder)

The starter project alongside this roadmap already implements:
- Vite + React setup
- Boot scene with animated BIOS log + INSERT COIN
- Title screen with name placeholder + PRESS START
- Game scene with 4 tabs (Skills, Projects, Background, Contact) — content stubbed
- CRT scanline overlay + flicker
- Scene transitions
- Press Start 2P + VT323 fonts loaded
- Keyboard + click input
- `prefers-reduced-motion` respected

Run `npm install` then `npm run dev` and you'll see it boot.

Next, walk through Section 6 and replace placeholder content with your real games and bio. That's the bulk of the remaining work.
