import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, ContactShadows, Environment, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { getCabinetTextures, C as BRAND } from './cabinetArt.js';

/* =========================================================
   ArcadeCabinet — RIVARONI portfolio.

   This rewrite focuses on physical realism:

     1. MARQUEE overhangs forward and up off the top of the
        cabinet body (the classic "floating sign" silhouette).
     2. SCREEN is recessed back into the body, framed by a
        thick metallic-blue bezel — proper frame-in-frame
        depth instead of a flat front face.
     3. CONTROL PANEL protrudes forward as its own wedge
        below the screen, angled up toward the player.
     4. LEFT cluster is a real joystick (ball + chrome shaft
        + gate plate). RIGHT cluster is two domed buttons
        (BLUE + RED) with chrome trim rings.
     5. Camera frames marquee at top, screen center stage,
        controls clearly visible and clickable.

   World units = meters. Pivot is centered horizontally and
   roughly at floor level.
   ========================================================= */

/* ---------- Dimensions ----------
   Silhouette tuned to match the reference: a tall, vertical, monolithic
   cabinet where the control panel is an INTEGRATED slab built into the
   body with a very slight forward slope — NOT a forward-protruding
   wedge. The screen takes visual center stage (bigger), and the
   control panel only just peeks out at the bottom of the website
   viewport.                                                          */
const DIM = {
  W:           3.05,  // cabinet width — WIDER so the screen reads bigger
  screenW:     3.05,  // screen housing matches body width
  baseH:       1.45,  // lower body height (under control panel)
  screenH:     1.95,  // screen housing height — taller so the screen is BIG
  marqueeH:    0.60,  // marquee panel height
  depth:       1.30,  // cabinet depth
  marqueeOH:   0.22,  // forward projection of the marquee hood
  marqueeUp:   0.0,   // marquee sits flush on top of the screen housing
  screenRecess: 0.22, // how far the screen sits back from the front face
  // The hood transition curve between the screen housing top and the
  // forward-projected marquee. With curveR > 0 we round the corner
  // with a quarter-circle of interpolated points in the cabinet
  // silhouette so the marquee "flows" out of the screen housing
  // instead of stepping forward in a hard right angle.
  hoodCurveR:  0.16,
  // ---- Control panel: now an INTEGRATED slim slab built into the
  //      cabinet body. It barely protrudes forward, with only a very
  //      gentle slope — like the reference image. ----
  panelProj:   0.42,  // forward projection — pushes deck OUT in front of screen so the joystick & buttons don't clip the bezel
  panelH:      0.24,  // slab thickness (still readable as a deck)
  // Deck slopes DOWN toward the player. With rotation [panelTilt, 0, 0]
  // a positive tilt rotates the front edge of the deck downward
  // (around the X axis: +Y rotates toward +Z, so a +Z point moves
  // toward -Y). This matches the gentle downward angle visible in
  // the apex cabinet reference.
  panelTilt:   0.20,  // slightly more pronounced downward slope
  panelDrop:   0.0,   // panel sits flush against the screen housing seam
  // Screen tilts back slightly — kept gentle so the now-larger screen
  // reads cleanly without dramatic angle. With screenH bumped to 1.95
  // we also keep the tilt modest so corners don't sweep too far.
  screenTilt:  -0.18,
  screenPx:    { w: 1280, h: 800 },
};

function fireKey(key) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keyup',   { key, bubbles: true }));
}

/* ---------- Realistic 4-way joystick ----------
   Anatomy:
     - Square gate plate (recessed into the deck)
     - Chrome shaft rising at a slight tilt while in use
     - Black ball-top knob with subtle gloss
     - Click-to-direction interaction. Hold + drag for steering.
*/
function Joystick({ position, onDirection }) {
  const shaftRef = useRef();
  const tilt = useRef({ x: 0, z: 0, tx: 0, tz: 0 });
  const [hover, setHover] = useState(false);

  // Build the ravioli base shape once. Crimped (scalloped) perimeter
  // gives the pillow a pasta-like silhouette without paying any per-
  // frame cost.
  const ravioliShape = useMemo(() => {
    const shape = new THREE.Shape();
    const R = 0.13;
    const crimps = 22;
    const crimpAmp = 0.012;
    for (let i = 0; i <= crimps; i++) {
      const t   = i / crimps;
      const ang = t * Math.PI * 2;
      const r   = R + Math.sin(ang * crimps) * crimpAmp;
      const x   = Math.cos(ang) * r;
      const y   = Math.sin(ang) * r;
      if (i === 0) shape.moveTo(x, y);
      else         shape.lineTo(x, y);
    }
    return shape;
  }, []);
  const ravioliExtrudeArgs = useMemo(() => ({
    steps: 1,
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 4,
    curveSegments: 32,
  }), []);

  useFrame(() => {
    const t = tilt.current;
    // Ease toward target tilt
    t.x += (t.tx - t.x) * 0.18;
    t.z += (t.tz - t.z) * 0.18;
    if (shaftRef.current) {
      shaftRef.current.rotation.z = t.x * 0.55;
      shaftRef.current.rotation.x = -t.z * 0.55;
    }
    // NOTE: The ball is a child of the rotating shaftRef group, so the
    // group's rotation already carries it through the correct arc and
    // keeps it glued to the top of the shaft. We intentionally do NOT
    // override ballRef.position here — doing so was tearing the ball
    // off the end of the shaft on every tilt.
  });

  // pushDir tilts the stick AND optionally fires the parent's
  // onDirection callback. We skip the parent callback when the tilt
  // was triggered by a keyboard event so we don't re-dispatch the
  // very key we just received (which would loop).
  const pushDir = (dx, dz, emit = true) => {
    tilt.current.tx = dx;
    tilt.current.tz = dz;
    if (emit) {
      if (dx >  0.3) onDirection?.('right');
      if (dx < -0.3) onDirection?.('left');
      if (dz >  0.3) onDirection?.('down');
      if (dz < -0.3) onDirection?.('up');
    }
    // spring back
    setTimeout(() => { tilt.current.tx = 0; tilt.current.tz = 0; }, 160);
  };

  // ARROW KEYS → tilt the joystick visibly in the matching direction.
  // Directions are INVERTED on purpose: pressing → makes the stick
  // lean ←, pressing ↑ makes it lean ↓, etc. This matches the "the
  // hand is behind the stick" mental model you get when you're
  // operating an arcade cabinet from the player's side — the ball top
  // travels OPPOSITE to the input you're holding.
  // We only listen for trusted (real) keypresses so the cabinet's own
  // synthetic fireKey calls (used when you click the buttons / joystick
  // ball) don't trigger us back into a loop.
  useEffect(() => {
    const onKey = (e) => {
      if (!e.isTrusted) return;
      switch (e.key) {
        case 'ArrowUp':    pushDir(0,  1, false); break;  // inverted: up key → stick tilts back/down
        case 'ArrowDown':  pushDir(0, -1, false); break;  // inverted: down key → stick tilts forward/up
        case 'ArrowLeft':  pushDir( 1, 0, false); break;  // inverted: left key → stick tilts right
        case 'ArrowRight': pushDir(-1, 0, false); break;  // inverted: right key → stick tilts left
        default: return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <group position={position}>
      {/* Ravioli-shaped base — a rounded pillow with crimped (scalloped)
          edges, evoking a piece of pasta. Cream so it reads as part of
          the deck. The geometry is rebuilt via useMemo so we only pay
          the construction cost once. */}
      <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <extrudeGeometry args={[ravioliShape, ravioliExtrudeArgs]} />
        <meshStandardMaterial
          color={BRAND.brandLite}
          metalness={0.18}
          roughness={0.55}
        />
      </mesh>
      {/* Tiny inner indent — the "filling shadow" in the ravioli */}
      <mesh position={[0, 0.030, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.034, 0.075, 32]} />
        <meshStandardMaterial
          color={BRAND.brandDeep}
          metalness={0.3}
          roughness={0.55}
        />
      </mesh>
      {/* Black collar around shaft */}
      <mesh position={[0, 0.040, 0]}>
        <cylinderGeometry args={[0.034, 0.046, 0.034, 24]} />
        <meshStandardMaterial color="#0b0d18" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Shaft + ball assembly (rotates with tilt) — significantly smaller */}
      <group ref={shaftRef} position={[0, 0.04, 0]}>
        {/* Chrome shaft — halved length so the ball sits low and tight */}
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.017, 0.11, 18]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            metalness={0.95}
            roughness={0.18}
          />
        </mesh>
        {/* Ball top — arcade red, hit target.
            It's a child of the rotating shaft group, so it stays
            attached to the tip as the shaft tilts. */}
        <mesh
          position={[0, 0.12, 0]}
          castShadow
          onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'grab'; }}
          onPointerOut={()  => { setHover(false); document.body.style.cursor = ''; }}
          onPointerDown={(e) => {
            e.stopPropagation();
            // Decide direction from where on the ball was clicked (local point)
            const p = e.point.clone();
            // project local-ish offset
            const dx = p.x - position[0];
            const dz = p.z - position[2];
            const ax = Math.abs(dx), az = Math.abs(dz);
            if (ax > az) pushDir(dx > 0 ? 1 : -1, 0);
            else         pushDir(0, dz > 0 ? 1 : -1);
          }}
        >
          <sphereGeometry args={[0.055, 28, 22]} />
          <meshStandardMaterial
            color={hover ? '#ff4a4a' : '#D32F2F'}
            metalness={0.30}
            roughness={0.30}
            emissive={hover ? '#ff5555' : '#a8141d'}
            emissiveIntensity={hover ? 0.45 : 0.18}
          />
        </mesh>
        {/* Ball gloss highlight */}
        <mesh position={[-0.014, 0.142, 0.018]}>
          <sphereGeometry args={[0.016, 14, 10]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.42} />
        </mesh>
      </group>
    </group>
  );
}

/* ---------- Color helper: darken a hex color by an amount in [0,1] ----- */
function darken(hex, amount = 0.25) {
  const c = hex.replace('#', '');
  const full = c.length === 3
    ? c.split('').map((ch) => ch + ch).join('')
    : c;
  const num = parseInt(full, 16);
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((num & 255) * (1 - amount)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/* ---------- Round action button (classic arcade button) ----------------
   Modeled on a Sanwa OBSF-style button. Anatomy from bottom to top:
     1. BLACK MOUNTING RING flush with the deck — the "housing" the
        button screws into. Always dark so it reads against any deck
        color and gives the button a real silhouette on the deck.
     2. COLORED COLLAR rising up out of the housing — the visible
        outer ring in the user's reference photo. Same color as the
        cap but darker, so the convex dome reads as the lighter,
        glossier part on top.
     3. DOMED CAP — a true half-spherical cap (clipped sphere) that
        catches scene light naturally and gives the classic plastic
        dome look. Convex curvature is obvious from any angle.
     4. GLOSS HIGHLIGHT — a soft white slick on the upper-rear of the
        dome to sell the "polished plastic" reflection.

   Press animation: snappy depression of the whole cap-and-collar
   assembly, slightly slower spring back. ~3.5cm of travel — clearly
   visible without being cartoony.
   ---------------------------------------------------------------------- */
function RoundButton({ position, color, onPress }) {
  const capRef  = useRef();
  const domeRef = useRef();
  const [pressed, setPressed] = useState(false);
  const [, setHover]          = useState(false);

  // -------- Sizing --------
  // Classic arcade-button cap profile: viewed from the side, the cap
  // rises slightly from the rim, plateaus near the edge, then DIPS
  // concavely toward the center (a "dished" top). This is what real
  // Sanwa/Happ buttons look like — fingertips rest in the center dish.
  const capR    = 0.100;        // outer radius of the cap
  const rimH    = 0.016;        // height of the side wall at the rim
  const peakH   = 0.022;        // height of the rounded outer shoulder (highest point)
  const dipH    = 0.011;        // height of the very center of the dished top (lower than peak)
  const domeH   = peakH;        // overall top-of-button height, used by gloss positioning

  // Housing & collar dimensions — stepped silhouette from deck up to dome.
  const housingR = capR + 0.032;   // outer ring
  const collarR  = capR + 0.014;   // colored collar that the dome sits on
  const collarH  = 0.012;          // collar height

  // Color tiers: cap = brightest, collar = mid, housing = darkest — all
  // shades of the same hue so the button reads as a single-color piece
  // (no jarring black ring against the cream deck).
  const isWhite   = color.toLowerCase() === '#ffffff' || color.toLowerCase() === '#f5f6fa';
  const collarCol = isWhite ? '#cbcfdd' : darken(color, 0.35);
  const housingCol = isWhite ? '#9498a8' : darken(color, 0.62);

  // -------- Cap profile (LatheGeometry) --------
  // 2D cross-section of the cap, revolved 360° around the Y axis. Each
  // Vector2 is (radial distance from center, height above collar top).
  // Trace from center OUT to the rim:
  //   (0, dipH)           — bottom of the central dish
  //   curve up out to     — rim of the dish, smoothly rising
  //   (capR*0.85, peakH)  — shoulder, the highest point of the button
  //   curve down to       — outer edge where the cap meets the collar
  //   (capR, rimH)        — top of the side wall
  //   (capR, 0)           — bottom of the side wall (meets collar top)
  // Quadratic interpolation between key points gives smooth Sanwa-like
  // curves rather than visible facets.
  const capProfile = useMemo(() => {
    const pts = [];
    // --- Central dished region (concave, dips down toward center) ---
    // Walk from r=0 up to the shoulder peak, with the height shaped like
    // a parabola that bottoms out at dipH at the very center.
    const dishRadius = capR * 0.85;
    const dishSamples = 24;
    for (let i = 0; i <= dishSamples; i++) {
      const t = i / dishSamples;                 // 0 at center, 1 at shoulder
      const r = t * dishRadius;
      // Smooth cosine ease from dipH (at center) to peakH (at shoulder)
      const y = dipH + (peakH - dipH) * (1 - Math.cos(t * Math.PI)) / 2;
      pts.push(new THREE.Vector2(r, y));
    }
    // --- Outer shoulder rolling down to the rim wall (convex) ---
    const shoulderSamples = 14;
    for (let i = 1; i <= shoulderSamples; i++) {
      const t = i / shoulderSamples;             // 0 at shoulder peak, 1 at rim top
      const r = dishRadius + (capR - dishRadius) * t;
      // Smooth ease from peakH down to rimH
      const y = peakH + (rimH - peakH) * (1 - Math.cos(t * Math.PI)) / 2;
      pts.push(new THREE.Vector2(r, y));
    }
    // --- Outer side wall (straight down from rim top to collar top) ---
    pts.push(new THREE.Vector2(capR, 0));
    return pts;
  }, [capR, rimH, peakH, dipH]);

  // -------- Click feel --------
  // Tiny spring on the cap's y position. On press: stiff + heavily
  // damped so it snaps down and stays down (no wobble on the way in,
  // like a real switch bottoming out). On release: softer + lightly
  // damped so it overshoots rest slightly and settles — that little
  // pop is what makes a button feel satisfying.
  const REST    = 0.000;
  const PRESSED = -0.030;
  const yRef    = useRef({ y: 0, vy: 0 });

  // Global pointerup safety: if the user presses on the button and
  // releases anywhere on the page (e.g. dragged the cursor off), we
  // still want the cap to spring back. Without this, releasing off the
  // hit cylinder would leave the button stuck in the sunk state.
  useEffect(() => {
    const release = () => setPressed(false);
    window.addEventListener('pointerup', release);
    return () => window.removeEventListener('pointerup', release);
  }, []);

  useFrame((_, dt) => {
    if (!capRef.current) return;
    const s = yRef.current;
    const target = pressed ? PRESSED : REST;
    const stiffness = pressed ? 1500 : 420;
    const damping   = pressed ? 60   : 18;
    const dtClamped = Math.min(dt, 1 / 30);
    const accel     = (target - s.y) * stiffness - s.vy * damping;
    s.vy += accel * dtClamped;
    s.y  += s.vy  * dtClamped;
    capRef.current.position.y = s.y;

    // Subtle vertical compression on the cap at the moment of press,
    // springing back to baseline Y=1 when the cap returns. Adds
    // tactile "squish" on top of the position travel.
    if (domeRef.current) {
      const sinkRatio = Math.min(1, Math.abs(s.y) / Math.abs(PRESSED));
      const squish    = pressed ? 1 - sinkRatio * 0.22 : 1 - sinkRatio * 0.08;
      domeRef.current.scale.y = squish;
    }
  });

  return (
    <group position={position}>
      {/* 1. MOUNTING RING — flat disc flush with the deck, in the
            DARKEST shade of the button color (no black). Reads as a
            color-matched halo around the collar. */}
      <mesh position={[0, 0.003, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[housingR, housingR, 0.008, 64]} />
        <meshStandardMaterial color={housingCol} metalness={0.05} roughness={0.55} />
      </mesh>
      {/* Subtle inner shadow ring at the top of the housing where the
          collar drops in — uses an even darker tone of the same hue. */}
      <mesh position={[0, 0.0072, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[collarR + 0.0005, housingR - 0.001, 56]} />
        <meshStandardMaterial
          color={isWhite ? '#7a7e8c' : darken(color, 0.78)}
          roughness={0.9}
          metalness={0.0}
        />
      </mesh>

      {/* 2 + 3 + 4. MOVING ASSEMBLY (collar + dome + highlight). This
            whole group moves together when pressed — like a real button
            cap traveling down inside the housing. Pointer events live
            on a transparent HIT CYLINDER below so the click target is
            the full button footprint (including the dished center
            where the visible lathe surface is recessed and the pointer
            would otherwise miss the geometry). */}
      <group ref={capRef} position={[0, REST, 0]}>
        {/* INVISIBLE HIT TARGET — flat-topped cylinder covering the
            full top footprint of the button. Receives all pointer
            events for press/release/hover. Slightly taller than the
            cap so it's the first thing the raycaster hits. */}
        <mesh
          position={[0, 0.007 + collarH + peakH / 2, 0]}
          onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
          onPointerOut={()  => { setHover(false); setPressed(false); document.body.style.cursor = ''; }}
          onPointerDown={(e) => { e.stopPropagation(); setPressed(true); onPress?.(); }}
          onPointerUp={()   => setPressed(false)}
        >
          <cylinderGeometry args={[capR + 0.002, capR + 0.002, peakH + 0.01, 48]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* COLLAR — a short colored cylinder that visually "lifts" the
            dome off the housing. Rounded by capping the top with the
            dome geometry below. */}
        <mesh position={[0, 0.007 + collarH / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[collarR, collarR, collarH, 56]} />
          <meshStandardMaterial color={collarCol} metalness={0.05} roughness={0.5} />
        </mesh>

        {/* DISHED CAP — built via LatheGeometry from the capProfile
            traced above. The profile is revolved around the Y axis to
            form a solid 3D cap with a concave dip in the center (the
            classic finger-rest dish on real arcade buttons). Sits on
            the collar's top surface. The domeRef lets useFrame apply a
            momentary extra Y-squish on press for tactile feedback.
            Pointer events are handled by the hit cylinder above; this
            mesh is non-interactive (raycast off) so it never steals
            the click. */}
        <mesh
          ref={domeRef}
          position={[0, 0.007 + collarH, 0]}
          castShadow
          receiveShadow
          raycast={() => null}
        >
          <latheGeometry args={[capProfile, 80]} />
          <meshStandardMaterial
            color={color}
            metalness={0.05}
            roughness={0.18}
            envMapIntensity={1.1}
          />
        </mesh>

        {/* INNER DISH SHADOW — a darkened disc sitting at the very
            bottom of the concave dish. Sells the "cup" by giving the
            dish an ambient-occlusion-like dark center even when the
            overall scene lighting is soft. Slightly transparent so a
            hint of the cap color still shows through. */}
        <mesh
          position={[0, 0.007 + collarH + dipH + 0.0006, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <circleGeometry args={[capR * 0.40, 36]} />
          <meshBasicMaterial
            color={isWhite ? '#a8acba' : darken(color, 0.45)}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>

        {/* DISH-TO-SHOULDER RIM SHADOW — a thin darker ring drawn just
            inside the shoulder peak where the curve transitions from
            convex-up (shoulder) into concave-down (dish). This is the
            crease that reads as "the dish edge" on a real arcade
            button. Without it the dip looks too soft. */}
        <mesh
          position={[0, 0.007 + collarH + peakH * 0.7, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <ringGeometry args={[capR * 0.78, capR * 0.86, 64]} />
          <meshBasicMaterial
            color={isWhite ? '#bdc1cf' : darken(color, 0.32)}
            transparent
            opacity={0.4}
            depthWrite={false}
          />
        </mesh>

        {/* GLOSS HIGHLIGHT — a soft arc-shaped reflection riding the
            CONVEX SHOULDER (the highest ring of the cap), not the
            center dish. Two overlaid discs at peak height, pushed out
            toward the back-left rim where studio lights would catch
            the curve. The narrow stretched scale gives the slick a
            crescent shape that hugs the shoulder. */}
        <mesh
          position={[-0.045, 0.007 + collarH + peakH + 0.0012, -0.045]}
          rotation={[-Math.PI / 2, 0, -0.55]}
          scale={[1.3, 0.42, 1]}
          raycast={() => null}
        >
          <circleGeometry args={[capR * 0.34, 28]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.42} depthWrite={false} />
        </mesh>
        <mesh
          position={[-0.052, 0.007 + collarH + peakH + 0.0018, -0.052]}
          rotation={[-Math.PI / 2, 0, -0.55]}
          scale={[1.4, 0.45, 1]}
          raycast={() => null}
        >
          <circleGeometry args={[capR * 0.14, 20]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthWrite={false} />
        </mesh>

        {/* FRONT-RIGHT FILL HIGHLIGHT — a smaller, dimmer slick on the
            opposite shoulder to give the cap a second light source and
            keep the convex shoulder reading as 3D from front camera. */}
        <mesh
          position={[0.040, 0.007 + collarH + peakH + 0.0010, 0.040]}
          rotation={[-Math.PI / 2, 0, 0.55]}
          scale={[1.0, 0.35, 1]}
          raycast={() => null}
        >
          <circleGeometry args={[capR * 0.22, 24]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.18} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/* ---------- CRT screen surface with embedded React DOM ---------- */
function CRTScreen({ width, height, position, children }) {
  const scaleX = width  / DIM.screenPx.w;
  const scaleY = height / DIM.screenPx.h;

  return (
    <group position={position}>
      {/* Tube backplane */}
      <mesh position={[0, 0, -0.003]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          color="#02010a"
          emissive="#0a0820"
          emissiveIntensity={0.4}
          roughness={0.55}
          metalness={0.1}
        />
      </mesh>

      <Html
        transform
        distanceFactor={400}
        position={[0, 0, 0]}
        scale={[scaleX, scaleY, 1]}
        style={{
          width:  DIM.screenPx.w,
          height: DIM.screenPx.h,
          pointerEvents: 'auto',
        }}
        zIndexRange={[10, 10]}
      >
        <div className="cabinet-screen-host">
          {children}
          <div className="glass-sheen" />
        </div>
      </Html>

      {/* Subtle blue tint */}
      <mesh position={[0, 0, 0.008]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#5e7bff" transparent opacity={0.05} />
      </mesh>
    </group>
  );
}

/* ---------- Chrome rivet ---------- */
function Rivet({ position }) {
  return (
    <mesh position={position} castShadow>
      <sphereGeometry args={[0.022, 12, 12]} />
      <meshStandardMaterial color={BRAND.chrome} metalness={0.95} roughness={0.18} />
    </mesh>
  );
}

/* ---------- Marquee front-face decoration ---------
   The cabinet body (extruded) already provides the marquee's full
   3D mass including the forward overhang. This component just adds
   the LIT MARQUEE GRAPHIC to the front face of that hood — the
   colored surround frame, the backlit logo plane, and the light
   leak strips. Positions are in WORLD space because we add it
   directly inside the Cabinet group (no local re-origin).         */
function MarqueeAssembly({ width, height, depth, textures, yPos }) {
  const oh = DIM.marqueeOH;
  // World-space Z of the marquee's forward face (extrude profile
  // puts the marquee front at depth/2 + oh).
  const frontZ = depth / 2 + oh + 0.045; // +0.045 to clear the bevel

  return (
    <group position={[0, yPos + DIM.marqueeUp, 0]}>
      {/* Front face — recessed light-blue surround frame painted onto
          the front of the cabinet's marquee hood. */}
      <mesh position={[0, 0, frontZ]}>
        <planeGeometry args={[width - 0.10, height - 0.08]} />
        <meshStandardMaterial
          color={BRAND.brand}
          metalness={0.45}
          roughness={0.4}
          emissive={BRAND.brandLite}
          emissiveIntensity={0.18}
        />
      </mesh>
      {/* Backlit marquee artwork — the actual lit logo */}
      <mesh position={[0, 0.005, frontZ + 0.002]}>
        <planeGeometry args={[width - 0.20, height - 0.20]} />
        <meshStandardMaterial
          map={textures.marquee}
          emissive="#ffffff"
          emissiveMap={textures.marquee}
          emissiveIntensity={1.55}
          roughness={0.32}
          metalness={0.05}
          toneMapped={false}
        />
      </mesh>
      {/* Light leak strips along top + bottom of the lit area */}
      <mesh position={[0, (height - 0.20) / 2 - 0.012, frontZ + 0.004]}>
        <planeGeometry args={[width - 0.22, 0.014]} />
        <meshStandardMaterial color={BRAND.brandLite} emissive={BRAND.brand} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, -((height - 0.20) / 2 - 0.012), frontZ + 0.004]}>
        <planeGeometry args={[width - 0.22, 0.014]} />
        <meshStandardMaterial color={BRAND.brandLite} emissive={BRAND.brand} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      {/* Downlight pointing onto the screen below */}
      <pointLight position={[0, -height / 2 + 0.05, depth * 0.32]} intensity={0.6} color={BRAND.brandLite} distance={2.4} />
    </group>
  );
}

/* ---------- Cabinet geometry ---------- */
function Cabinet({ children, onButton }) {
  const ref = useRef();
  const textures = useMemo(() => getCabinetTextures(), []);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = Math.sin(t * 0.22) * 0.025;
  });

  const {
    W, screenW, baseH, screenH, marqueeH, depth,
    screenRecess, panelProj, panelH, panelTilt, panelDrop, screenTilt,
  } = DIM;

  /* ---------- UNIFIED CONTROL PANEL PROFILE ----------
     A SLIM, INTEGRATED slab — not a forward-protruding wedge. The
     reference image shows the control panel as a thin block built
     into the cabinet body with only a very gentle forward slope.

     Trace (looking at the LEFT side, +z forward, +y up). Origin (0,0)
     is at the deck's pivot. The profile is a simple parallelogram-ish
     rectangle that sits flush against the cabinet body:
       A  back-top
       B  front-top  (deck top)
       C  front-bottom (just a thin lip)
       D  back-bottom
     The slope comes from the group's small panelTilt rotation, not
     from the geometry itself.                                       */
  const panelDepthZ = panelProj;
  const halfPZ = panelDepthZ / 2;
  const panelShape = useMemo(() => {
    const s = new THREE.Shape();
    // A: back-top
    s.moveTo(-halfPZ - 0.08, panelH / 2);
    // B: front-top (slight forward overhang)
    s.lineTo( halfPZ,        panelH / 2);
    // C: front-bottom (thin front lip)
    s.lineTo( halfPZ,       -panelH / 2);
    // D: back-bottom (tucks back into the body)
    s.lineTo(-halfPZ - 0.08, -panelH / 2);
    // Close
    s.lineTo(-halfPZ - 0.08,  panelH / 2);
    return s;
  }, [halfPZ, panelH]);

  const panelExtrude = useMemo(() => ({
    depth: W - 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 1,
    steps: 1,
  }), [W]);

  // Stack the three masses flush — no gaps between base / screen / marquee.
  const totalH  = baseH + screenH + marqueeH;
  const yOffset = -totalH / 2;

  // Vertical centers (each section directly stacked on top of the last)
  const baseY       = yOffset + baseH / 2;
  const screenY     = yOffset + baseH + screenH / 2;
  const marqueeTopY = yOffset + baseH + screenH + marqueeH / 2;

  // Side panel runs from floor up to the TOP OF THE MARQUEE — one
  // continuous panel for the full cabinet height (traditional cabinet
  // silhouette). The marquee shares the body's footprint, so the side
  // panel covers it too.
  const sideH      = baseH + screenH + marqueeH;
  const sideCenter = yOffset + sideH / 2;

  /* ---------- UNIFIED CABINET SIDE PROFILE ----------
     A single 2D shape, traced in the (z, y) plane looking at the
     LEFT side of the cabinet (so +z = forward toward viewer, +y =
     up). We then extrude this shape along the X axis to get one
     continuous closed mesh that IS the cabinet — base + screen
     housing + marquee hood, with no seams anywhere on the sides
     and no gap at the back of the marquee.

     The profile is built from the world-space landmarks so the
     marquee, screen housing, and base all live in the same mesh.
     Front edges get a small bevel via ExtrudeGeometry.bevel for a
     subtle rounded corner like a real wooden cabinet.            */
  const cabinetShape = useMemo(() => {
    const oh = DIM.marqueeOH;
    const zFrontBody    = depth / 2;
    const zFrontMarquee = depth / 2 + oh;
    const zBack         = -depth / 2;
    // Y landmarks
    const yBottom = yOffset;
    const yBodyTop = yOffset + baseH + screenH;  // top of screen housing / bottom of marquee
    const yTop    = yOffset + totalH;             // top of marquee

    // HOOD CURVE: a quarter-circle sweep replacing the right-angle
    // step where the screen housing's top meets the marquee's forward
    // overhang. Instead of stepping zFrontBody → zFrontMarquee at a
    // single Y, we walk an arc from (zFrontBody, yBodyTop - r) up and
    // out to (zFrontMarquee, yBodyTop + r), giving the marquee a
    // smooth, sculpted transition out of the screen housing.
    // We clamp the radius so it never exceeds half the marquee height
    // or half the overhang depth.
    const r = Math.min(DIM.hoodCurveR, oh, (yTop - yBodyTop) * 0.5);
    const arcSamples = 14;

    // Trace the profile clockwise starting from the bottom-front corner.
    const s = new THREE.Shape();
    s.moveTo(zFrontBody, yBottom);                // bottom-front corner of body
    s.lineTo(zFrontBody, yBodyTop - r);           // up the front of the body, stopping below the curve
    // Sweep a quarter-circle from (zFrontBody, yBodyTop - r) to
    // (zFrontBody + r, yBodyTop) — the BOTTOM curve of the hood lip
    // (under the marquee's forward overhang). Center of this arc is at
    // (zFrontBody + r, yBodyTop - r).
    for (let i = 1; i <= arcSamples; i++) {
      const t  = i / arcSamples;
      const a  = (Math.PI / 2) * t;             // 0 → π/2
      const cz = zFrontBody + r;
      const cy = yBodyTop - r;
      const z  = cz - Math.cos(a) * r;          // sweeps inward
      const y  = cy + Math.sin(a) * r;          // sweeps upward
      s.lineTo(z, y);
    }
    // Now we're at (zFrontBody + r, yBodyTop) — the inside corner of
    // the hood underside. From here we run forward along the underside
    // of the marquee to the front of the hood overhang, then up to
    // marquee top.
    s.lineTo(zFrontMarquee, yBodyTop);          // forward along the hood underside
    s.lineTo(zFrontMarquee, yTop);              // up the front of the marquee
    s.lineTo(zBack, yTop);                      // across the top of the marquee
    s.lineTo(zBack, yBottom);                   // down the back of the cabinet
    s.lineTo(zFrontBody, yBottom);              // back across the bottom
    return s;
  }, [depth, yOffset, baseH, screenH, totalH]);

  // Extrude config: small bevel softens all visible edges so the
  // cabinet doesn't look like a flat-faced cardboard cutout. The
  // extrude depth = cabinet width W so the body has full width when
  // we center it on x=0.
  const cabinetExtrude = useMemo(() => ({
    depth: W,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 1,
    steps: 1,
  }), []);

  /* ---------- CREAM EDGE HIGHLIGHT (silhouette outline) ----------
     A second extrude using the SAME cabinet profile but stroked as a
     thin tube along its perimeter so the entire silhouette of the
     cabinet (front face vertical edges, hood lip step, marquee top
     and back, base) is traced in cream. We render this by extruding
     a slightly OUTSET copy of the cabinet shape with a TubeGeometry
     made from the same points — easier and reliable: build a closed
     CatmullRomCurve3 from the shape points and tube it.

     We build this as a list of THREE.Vector3 in world space (matching
     the cabinet's extrude rotation), then render TWO of them — one
     hugging the LEFT side of the cabinet (x = -W/2 + small inset),
     one hugging the RIGHT side (x = +W/2 - small inset) — plus a
     pair of short horizontal connectors across the front-bottom and
     front-top of the marquee so the cream outlines connect into one
     ring around the front silhouette as the user requested.       */
  const edgePoints = useMemo(() => {
    const oh = DIM.marqueeOH;
    const zFrontBody    = depth / 2;
    const zFrontMarquee = depth / 2 + oh;
    const zBack         = -depth / 2;
    const yBottom = yOffset;
    const yBodyTop = yOffset + baseH + screenH;
    const yTop    = yOffset + totalH;
    // Match the curved hood transition that the cabinet body uses.
    const r = Math.min(DIM.hoodCurveR, oh, (yTop - yBodyTop) * 0.5);
    const arcSamples = 8;
    const pts = [
      new THREE.Vector2(zFrontBody, yBottom),
      new THREE.Vector2(zFrontBody, yBodyTop - r),
    ];
    // Quarter-circle sweep matching cabinetShape — from
    // (zFrontBody, yBodyTop - r) up to (zFrontBody + r, yBodyTop).
    for (let i = 1; i <= arcSamples; i++) {
      const t  = i / arcSamples;
      const a  = (Math.PI / 2) * t;
      const cz = zFrontBody + r;
      const cy = yBodyTop - r;
      const z  = cz - Math.cos(a) * r;
      const y  = cy + Math.sin(a) * r;
      pts.push(new THREE.Vector2(z, y));
    }
    pts.push(new THREE.Vector2(zFrontMarquee, yBodyTop));
    pts.push(new THREE.Vector2(zFrontMarquee, yTop));
    pts.push(new THREE.Vector2(zBack, yTop));
    pts.push(new THREE.Vector2(zBack, yBottom));
    return pts;
  }, [depth, yOffset, baseH, screenH, totalH]);

  // Build closed 3D curves at left and right side X coordinates for
  // the silhouette highlight tubes. CatmullRomCurve3 with closed=true
  // and tension 0 produces a tight loop that follows the profile.
  const leftEdgeCurve = useMemo(() => {
    const xCoord = -W / 2 - 0.005;
    const pts = edgePoints.map((p) => new THREE.Vector3(xCoord, p.y, p.x));
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.0);
  }, [edgePoints, W]);
  const rightEdgeCurve = useMemo(() => {
    const xCoord = W / 2 + 0.005;
    const pts = edgePoints.map((p) => new THREE.Vector3(xCoord, p.y, p.x));
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.0);
  }, [edgePoints, W]);

  return (
    <group ref={ref}>
      {/* ===================== UNIFIED CABINET BODY =====================
          One continuous extruded mesh covering the whole cabinet
          silhouette: base, screen housing, and forward-overhanging
          marquee — no seams, no gaps. Shape is traced in (worldZ,
          worldY) and then rotated around Y by -90° so the extruded
          axis (shape +Z) becomes world -X. We translate by +W/2 so
          the mesh spans -W/2 .. +W/2 across the cabinet width.    */}
      <mesh
        position={[W / 2, 0, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        castShadow
        receiveShadow
      >
        <extrudeGeometry args={[cabinetShape, cabinetExtrude]} />
        <meshStandardMaterial
          color={BRAND.paint}
          metalness={0.32}
          roughness={0.5}
          bumpMap={textures.wearBump}
          bumpScale={0.003}
        />
      </mesh>

      {/* ===================== CABINET EDGE HIGHLIGHTS =====================
          Cream-colored tubes that trace the cabinet silhouette on both
          the LEFT and RIGHT sides of the cabinet. Each tube is a closed
          CatmullRomCurve3 walking the same profile points used by the
          unified cabinet body (front face → hood step → marquee top →
          back → bottom), so the highlight wraps the entire silhouette
          in one connected line. Slightly emissive so the cream line
          stays visible even on the shaded side facing away from the
          key light. */}
      <mesh castShadow={false} receiveShadow={false}>
        <tubeGeometry args={[leftEdgeCurve, 64, 0.014, 8, true]} />
        <meshStandardMaterial
          color={BRAND.brandLite}
          emissive={BRAND.brandLite}
          emissiveIntensity={0.65}
          metalness={0.45}
          roughness={0.35}
        />
      </mesh>
      <mesh castShadow={false} receiveShadow={false}>
        <tubeGeometry args={[rightEdgeCurve, 64, 0.014, 8, true]} />
        <meshStandardMaterial
          color={BRAND.brandLite}
          emissive={BRAND.brandLite}
          emissiveIntensity={0.65}
          metalness={0.45}
          roughness={0.35}
        />
      </mesh>

      {/* CROSS-CONNECTORS — short horizontal cream tubes joining the
          left and right silhouette loops at the key landmarks (top of
          marquee, hood-step lip, bottom of base). With these added,
          the cream highlight reads as one continuous cage wrapping
          the whole cabinet rather than two disconnected loops. */}
      {(() => {
        const oh = DIM.marqueeOH;
        const yBottom = yOffset;
        const yBodyTop = yOffset + baseH + screenH;
        const yTop    = yOffset + totalH;
        const r = Math.min(DIM.hoodCurveR, oh, (yTop - yBodyTop) * 0.5);
        const connectors = [
          // Front-bottom (base, body front)
          { y: yBottom + 0.01, z: depth / 2 },
          // Start of hood curve on body front (just below the curve)
          { y: yBodyTop - r, z: depth / 2 },
          // End of hood curve on marquee underside (just inboard of marquee front)
          { y: yBodyTop, z: depth / 2 + r },
          // Marquee top front
          { y: yTop, z: depth / 2 + oh },
          // Marquee top back
          { y: yTop, z: -depth / 2 },
          // Bottom back
          { y: yBottom + 0.01, z: -depth / 2 },
        ];
        return connectors.map((c, i) => (
          <mesh
            key={`edge-conn-${i}`}
            position={[0, c.y, c.z]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.014, 0.014, W + 0.02, 10]} />
            <meshStandardMaterial
              color={BRAND.brandLite}
              emissive={BRAND.brandLite}
              emissiveIntensity={0.65}
              metalness={0.45}
              roughness={0.35}
            />
          </mesh>
        ));
      })()}

      {/* ===================== FRONT-FACE CREAM TRIM =====================
          Cream piping wrapping the front-facing rectangles of the
          cabinet:
            - Marquee front: top, bottom (edges of the lit area), left, right
            - Screen housing front: top (under hood), bottom (above deck), left, right
          These read as decorative trim moldings on the front face,
          matching the cream highlight pattern already wrapping the
          side silhouette. Slightly emissive so they catch even from
          oblique angles. */}
      {(() => {
        const oh = DIM.marqueeOH;
        const yBottom = yOffset;
        const yBodyTop = yOffset + baseH + screenH;
        const yTop    = yOffset + totalH;
        const r = Math.min(DIM.hoodCurveR, oh, (yTop - yBodyTop) * 0.5);
        const trimR = 0.012;
        const trimMat = (
          <meshStandardMaterial
            color={BRAND.brandLite}
            emissive={BRAND.brandLite}
            emissiveIntensity={0.55}
            metalness={0.5}
            roughness={0.32}
          />
        );

        // Z-planes of the front face
        const zScreenFront = depth / 2 + 0.003;        // body front face, just proud of the paint
        const zMarqueeFront = depth / 2 + oh + 0.003;  // marquee front face, just proud of the paint

        // Vertical bars frame the body's front rectangle from base bottom up
        // to the start of the hood curve.
        const bodyVertCenterY = (yBottom + (yBodyTop - r)) / 2;
        const bodyVertLen     = (yBodyTop - r) - yBottom;

        // Vertical bars on the marquee front face (above the hood curve).
        const marqVertCenterY = (yBodyTop + yTop) / 2;
        const marqVertLen     = yTop - yBodyTop;

        const xHalf = W / 2 - 0.04;  // inset slightly from the cabinet's outer side

        return (
          <>
            {/* --- BODY FRONT FACE: vertical cream bars on left & right --- */}
            <mesh position={[-xHalf, bodyVertCenterY, zScreenFront]}>
              <cylinderGeometry args={[trimR, trimR, bodyVertLen, 12]} />
              {trimMat}
            </mesh>
            <mesh position={[ xHalf, bodyVertCenterY, zScreenFront]}>
              <cylinderGeometry args={[trimR, trimR, bodyVertLen, 12]} />
              {trimMat}
            </mesh>
            {/* --- BODY FRONT FACE: horizontal bar at very bottom of cabinet front --- */}
            <mesh
              position={[0, yBottom + trimR, zScreenFront]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[trimR, trimR, (W - 0.08), 12]} />
              {trimMat}
            </mesh>

            {/* --- MARQUEE FRONT FACE: vertical cream bars on left & right --- */}
            <mesh position={[-xHalf, marqVertCenterY, zMarqueeFront]}>
              <cylinderGeometry args={[trimR, trimR, marqVertLen, 12]} />
              {trimMat}
            </mesh>
            <mesh position={[ xHalf, marqVertCenterY, zMarqueeFront]}>
              <cylinderGeometry args={[trimR, trimR, marqVertLen, 12]} />
              {trimMat}
            </mesh>
            {/* --- MARQUEE FRONT FACE: horizontal bar at the very TOP --- */}
            <mesh
              position={[0, yTop - trimR, zMarqueeFront]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[trimR, trimR, (W - 0.08), 12]} />
              {trimMat}
            </mesh>
            {/* --- MARQUEE FRONT FACE: horizontal bar at the BOTTOM
                  (along the marquee's underside lip, where the hood
                  meets the curve) --- */}
            <mesh
              position={[0, yBodyTop + trimR + 0.002, zMarqueeFront]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[trimR, trimR, (W - 0.08), 12]} />
              {trimMat}
            </mesh>
          </>
        );
      })()}

      {/* Painted-finish highlight strip along the top of the base */}
      <mesh position={[0, baseY + baseH * 0.48, depth / 2 + 0.0008]}>
        <planeGeometry args={[W * 0.96, 0.012]} />
        <meshBasicMaterial color={BRAND.brandLite} transparent opacity={0.22} />
      </mesh>

      {/* COIN DOOR — minimal/subtle on the lower section */}
      <mesh position={[0, baseY - baseH * 0.05, depth / 2 + 0.004]}>
        <planeGeometry args={[W * 0.46, baseH * 0.20]} />
        <meshStandardMaterial color={BRAND.paintLow} metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, baseY - baseH * 0.05, depth / 2 + 0.006]}>
        <planeGeometry args={[W * 0.40, baseH * 0.15]} />
        <meshStandardMaterial color={BRAND.chromeDk} metalness={0.78} roughness={0.34} />
      </mesh>
      {/* Two slim coin slots */}
      {[-W * 0.10, W * 0.10].map((cx, i) => (
        <mesh key={`slot-${i}`} position={[cx, baseY - baseH * 0.045, depth / 2 + 0.008]}>
          <planeGeometry args={[W * 0.06, baseH * 0.012]} />
          <meshStandardMaterial color="#000" emissive="#040208" />
        </mesh>
      ))}

      {/* KICK PLATE — pixel art tag along the very bottom */}
      <mesh position={[0, baseY - baseH * 0.36, depth / 2 + 0.003]}>
        <planeGeometry args={[W * 0.92, baseH * 0.28]} />
        <meshStandardMaterial
          map={textures.kickPlate}
          emissive={'#ffffff'}
          emissiveMap={textures.kickPlate}
          emissiveIntensity={0.30}
          roughness={0.5}
          metalness={0.2}
        />
      </mesh>

      {/* ===================== SIDE ART (over the unified body) ===================
          The unified extrude mesh already provides the side surface
          in body paint color. We just decal the side artwork on top
          of it, on both sides of the cabinet, covering the body
          portion (base + screen housing). */}
      {[1, -1].map((side) => {
        const x = side * (W / 2 + 0.006);
        const yRot = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        const bodyH = baseH + screenH;
        const bodyCenter = yOffset + bodyH / 2;
        return (
          <mesh
            key={`sideart-${side}`}
            position={[x, bodyCenter, 0]}
            rotation={[0, yRot, 0]}
          >
            <planeGeometry args={[depth * 0.95, bodyH * 0.95]} />
            <meshStandardMaterial
              map={textures.sidePanel}
              emissive={'#ffffff'}
              emissiveMap={textures.sidePanel}
              emissiveIntensity={0.30}
              roughness={0.6}
              metalness={0.1}
              transparent
            />
          </mesh>
        );
      })}

      {/* ===================== T-MOLDING (front edges) =====================
          The body and marquee have offset front faces, so we use two
          stacked chrome trim cylinders per side: one running the body
          height at the body's front face, one running the marquee
          height at the marquee's forward-projected front face. */}
      {(() => {
        const bodyH = baseH + screenH;
        const bodyCenter = yOffset + bodyH / 2;
        const marqueeCenter = yOffset + bodyH + marqueeH / 2;
        return [W / 2 + 0.01, -W / 2 - 0.01].flatMap((x, i) => [
          <mesh key={`tmol-f-body-${i}`} position={[x, bodyCenter, depth / 2 + 0.005]}>
            <cylinderGeometry args={[0.024, 0.024, bodyH, 14]} />
            <meshStandardMaterial
              color={BRAND.chrome}
              emissive={BRAND.brand}
              emissiveIntensity={1.3}
              roughness={0.28}
              metalness={0.88}
            />
          </mesh>,
          <mesh key={`tmol-f-marq-${i}`} position={[x, marqueeCenter, depth / 2 + DIM.marqueeOH + 0.005]}>
            <cylinderGeometry args={[0.024, 0.024, marqueeH, 14]} />
            <meshStandardMaterial
              color={BRAND.chrome}
              emissive={BRAND.brand}
              emissiveIntensity={1.3}
              roughness={0.28}
              metalness={0.88}
            />
          </mesh>,
        ]);
      })()}
      {/* Back-edge T-molding (dimmer) */}
      {[W / 2 + 0.01, -W / 2 - 0.01].map((x, i) => (
        <mesh key={`tmol-b-${i}`} position={[x, sideCenter, -depth / 2 - 0.005]}>
          <cylinderGeometry args={[0.022, 0.022, sideH, 10]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            emissive={BRAND.brandDeep}
            emissiveIntensity={0.6}
            roughness={0.35}
            metalness={0.85}
          />
        </mesh>
      ))}

      {/* ===================== SCREEN BEZEL + CRT — CENTER STAGE =====================
          With screenH now 1.95 and a gentle -0.18 rad tilt, corner
          travel is sin(0.18)·(screenH-margin)/2 ≈ 0.16. We recess the
          bezel group back by 0.08 and keep modest margins so the
          bezel fills MUCH more of the housing — making the screen the
          obvious focal point of the cabinet.                       */}
      <group position={[0, screenY, 0]}>
        {/* SCREEN-WELL OPENING — large dark inset on the housing face,
            sized to comfortably contain the tilted bezel envelope. */}
        <mesh position={[0, 0, depth / 2 + 0.045]}>
          <planeGeometry args={[screenW - 0.10, screenH - 0.14]} />
          <meshStandardMaterial color="#04050d" roughness={0.95} metalness={0.0} />
        </mesh>

        {/* Inner tilted bezel+screen group. Pulled back 0.08 in z so
            the forward-rotating corner doesn't punch through the
            screen-well face. Bezel now fills much more of the well. */}
        <group position={[0, 0, -0.08]} rotation={[screenTilt, 0, 0]}>
          {/* THICK METALLIC-BLUE BEZEL — fills most of the housing. */}
          <mesh position={[0, 0, depth / 2 + 0.035]} castShadow>
            <boxGeometry args={[screenW - 0.20, screenH - 0.26, 0.04]} />
            <meshStandardMaterial
              color={BRAND.brandDeep}
              metalness={0.78}
              roughness={0.28}
            />
          </mesh>
          {/* Thin chrome inner trim ring. */}
          <mesh position={[0, 0, depth / 2 + 0.058]}>
            <boxGeometry args={[screenW - 0.32, screenH - 0.38, 0.006]} />
            <meshStandardMaterial
              color={BRAND.chromeDk}
              metalness={0.92}
              roughness={0.30}
            />
          </mesh>
          {/* Black inner recess "pocket" — pushes the screen back. */}
          <mesh position={[0, 0, depth / 2 - screenRecess + 0.04]}>
            <boxGeometry args={[screenW - 0.34, screenH - 0.40, screenRecess]} />
            <meshStandardMaterial color="#04030a" roughness={0.95} metalness={0.0} />
          </mesh>

          {/* Bezel rivets (four corners) — inside the new bezel. */}
          {[
            [ (screenW - 0.20) / 2 - 0.07,  (screenH - 0.26) / 2 - 0.07],
            [-(screenW - 0.20) / 2 + 0.07,  (screenH - 0.26) / 2 - 0.07],
            [ (screenW - 0.20) / 2 - 0.07, -(screenH - 0.26) / 2 + 0.07],
            [-(screenW - 0.20) / 2 + 0.07, -(screenH - 0.26) / 2 + 0.07],
          ].map(([x, y], i) => (
            <Rivet key={`rv-${i}`} position={[x, y, depth / 2 + 0.062]} />
          ))}

          {/* The live CRT screen — LARGER, takes center stage. */}
          <CRTScreen
            width={screenW  - 0.38}
            height={screenH - 0.44}
            position={[0, 0, depth / 2 - screenRecess + 0.155]}
          >
            {children}
          </CRTScreen>

          {/* CRT halo — internal glow */}
          <pointLight
            position={[0, 0, depth / 2 - screenRecess + 0.4]}
            intensity={0.55}
            color="#7ea4ff"
            distance={2.6}
          />
        </group>
      </group>

      {/* ===================== CONTROL PANEL — SINGLE UNIFIED MESH =====================
          The entire control panel — back riser, deck slab, front
          face, and underside support — is one single ExtrudeGeometry
          built from the 2D side profile `panelShape` and extruded
          along the X axis for the cabinet width. There are no
          visible seams between any of the panel surfaces. The whole
          piece is tilted toward the player via the group rotation.

          Coordinate mapping: panelShape is traced in (z_local, y_local)
          where (0,0) is the deck's pivot. We extrude along shape +Z
          and then rotate the mesh -90° around world Y so the extrude
          axis becomes world -X (i.e. across the cabinet width). The
          mesh is centered on x=0 by offsetting +halfW so the extrude
          spans -W/2..+W/2. */}
      <group
        position={[0, baseY + baseH / 2 - panelDrop, depth / 2 + panelProj * 0.5]}
        rotation={[panelTilt, 0, 0]}
      >
        <mesh
          position={[(W - 0.04) / 2, 0, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          castShadow
          receiveShadow
        >
          <extrudeGeometry args={[panelShape, panelExtrude]} />
          <meshStandardMaterial
            color={BRAND.brandLite}
            metalness={0.32}
            roughness={0.42}
          />
        </mesh>

        {/* ----- CONTROL PANEL NAVY TRIM -----
            A continuous navy-blue piping rim wrapping the top surface
            of the deck — front edge, back edge, and both side edges —
            so the cream slab reads as a paneled, framed deck instead
            of a plain block. Color = BRAND.paint (deep navy) to match
            the cabinet body's navy and contrast cleanly against the
            cream deck.

            The deck top sits at +panelH/2 in local Y. The deck
            footprint extends roughly:
              x: -(W-0.04)/2  →  +(W-0.04)/2
              z: -halfPZ-0.08 (back) →  +halfPZ (front)
            We hover trim cylinders just above the deck top so they
            read as raised piping in the rendered scene. */}
        {(() => {
          const yTrim = panelH / 2 + 0.012;
          const zFront = panelProj * 0.5;          // matches +halfPZ
          const zBack  = -panelProj * 0.5 - 0.08;  // matches deck back edge
          const xHalf  = (W - 0.04) / 2;
          const trimR  = 0.013;
          const trimMat = (
            <meshStandardMaterial
              color={BRAND.paint}
              emissive={BRAND.brandDark}
              emissiveIntensity={0.3}
              metalness={0.55}
              roughness={0.35}
            />
          );
          return (
            <>
              {/* FRONT trim (along the leading edge of the deck) */}
              <mesh
                position={[0, yTrim, zFront - 0.006]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[trimR, trimR, W - 0.04, 14]} />
                {trimMat}
              </mesh>
              {/* BACK trim (along the deck's back edge against the screen housing) */}
              <mesh
                position={[0, yTrim, zBack + 0.006]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[trimR, trimR, W - 0.04, 14]} />
                {trimMat}
              </mesh>
              {/* LEFT trim (along the deck's left side) */}
              <mesh
                position={[-xHalf + 0.006, yTrim, (zFront + zBack) / 2]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[trimR, trimR, zFront - zBack, 14]} />
                {trimMat}
              </mesh>
              {/* RIGHT trim (along the deck's right side) */}
              <mesh
                position={[ xHalf - 0.006, yTrim, (zFront + zBack) / 2]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[trimR, trimR, zFront - zBack, 14]} />
                {trimMat}
              </mesh>
              {/* Corner caps so the four trim cylinders read as one
                  continuous picture-frame rather than four separate sticks. */}
              {[
                [-xHalf + 0.006, zFront - 0.006],
                [ xHalf - 0.006, zFront - 0.006],
                [-xHalf + 0.006, zBack + 0.006],
                [ xHalf - 0.006, zBack + 0.006],
              ].map(([cx, cz], i) => (
                <mesh key={`cp-trim-cap-${i}`} position={[cx, yTrim, cz]}>
                  <sphereGeometry args={[trimR, 12, 10]} />
                  {trimMat}
                </mesh>
              ))}
            </>
          );
        })()}

        {/* LEFT: real joystick assembly with red ball — centered on the
            tilted deck so the surface faces the camera. */}
        <Joystick
          position={[-W * 0.27, panelH / 2 + 0.012, 0]}
          onDirection={(dir) => onButton(dir)}
        />

        {/* RIGHT: two flat-top arcade buttons.
              - NAVY  = BACK   (Escape)
              - WHITE = SELECT (Enter)
            Navy uses a brighter brand-navy (#1f3a78) so it reads as a
            real saturated navy on the deck instead of being crushed to
            black by deck shadow + the dark cabinet body behind it.
            White uses the brand offwhite so it harmonizes with the
            cream control panel without going clinical-white. */}
        <RoundButton
          position={[ W * 0.18, panelH / 2 + 0.012, 0]}
          color="#1d3f9a"          /* solid arcade-button navy */
          onPress={() => onButton('blue')}   /* "blue" maps to Escape — used here for BACK */
        />
        <RoundButton
          position={[ W * 0.34, panelH / 2 + 0.012, 0]}
          color="#f5f6fa"          /* solid arcade-button white */
          onPress={() => onButton('red')}    /* "red" maps to Enter — used here for SELECT */
        />
      </group>

      {/* ===================== MARQUEE (overhead, overhanging) ===================== */}
      <MarqueeAssembly
        width={W}
        height={marqueeH}
        depth={depth}
        textures={textures}
        yPos={marqueeTopY}
      />

      {/* Hood lip accent — a thin chrome bar sitting on the underside
          of the marquee's forward projection, right at the joint
          where the marquee meets the screen housing. This sells the
          "hood" effect: a clean horizontal trim line running across
          the front of the cabinet just under the marquee. */}
      <mesh
        position={[0, yOffset + baseH + screenH + 0.002, depth / 2 + DIM.marqueeOH * 0.5]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.016, 0.016, W - 0.04, 14]} />
        <meshStandardMaterial
          color={BRAND.chrome}
          emissive={BRAND.brand}
          emissiveIntensity={1.2}
          roughness={0.25}
          metalness={0.85}
        />
      </mesh>

      {/* ===================== FLOOR PLATE ===================== */}
      <mesh position={[0, yOffset + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W * 2.4, depth * 2.6]} />
        <meshStandardMaterial color="#04060f" roughness={0.95} metalness={0.0} />
      </mesh>
    </group>
  );
}

/* ---------- Camera rig — frames marquee, screen, and controls ----------
   Responsive framing strategy:
     We pick a target visible HEIGHT in world units (the full cabinet
     height plus a little headroom). From the camera FOV we compute the
     Z distance needed so that vertical height fits the viewport. On
     narrow viewports (phones, narrow windows) we additionally widen the
     FOV slightly so the cabinet's WIDTH also fits — guaranteeing the
     marquee stays at top and controls at bottom regardless of aspect.
     A resize listener keeps it accurate as the user resizes the window.
   ---------------------------------------------------------------------- */
function CameraRig() {
  const { camera, size } = useThree();

  // Refs declared up-front so the responsive useEffect can reset the
  // mouse-parallax baseline whenever the viewport size changes.
  const mouse  = useRef({ x: 0, y: 0 });
  const base   = useRef(null);
  const target = useRef(new THREE.Vector3(0, 0, 0));

  // The cabinet is stacked centered on the world origin, so the
  // total stack runs from y = -totalH/2  up to  y = +totalH/2.
  const totalH = DIM.baseH + DIM.screenH + DIM.marqueeH;
  const yOffset = -totalH / 2;

  // Important Y landmarks in WORLD space (matching the geometry in
  // <Cabinet>):
  //   - Top of marquee:    yOffset + baseH + screenH + marqueeH
  //   - Bottom of control panel deck: roughly the seam between base
  //     and screen housing (the deck protrudes from there), so we
  //     center vertical framing on the midpoint of [deck top .. marquee top].
  const marqueeTop = yOffset + DIM.baseH + DIM.screenH + DIM.marqueeH;
  // The deck wedge tilts up from the seam — its visible bottom edge
  // sits ~0.35 units below the seam thanks to the wedge geometry.
  const controlsBottom = yOffset + DIM.baseH - 0.32;

  // Compute responsive camera position + FOV on every size change.
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);

    // We frame ONLY the marquee + screen housing + control panel —
    // not the full cabinet base. The visible vertical span is the
    // distance from the bottom of the deck up to the top of the
    // marquee, plus a small breathing margin so nothing kisses the
    // edge of the viewport.
    let visibleSpan = (marqueeTop - controlsBottom);          // ~2.95
    let widthSpan   = DIM.W;                                  // 2.40

    // We crop tight across ALL form factors — marquee almost kisses
    // the top of the viewport, controls almost kiss the bottom — so
    // the cabinet feels equally prominent on mobile as on desktop.
    // Only the FOV widens on narrower aspects to keep horizontal fit.
    let vPad, fov;
    if (aspect >= 1.6) {        // wide desktop
      fov = 28; vPad = 0.08;
    } else if (aspect >= 1.2) { // standard desktop
      fov = 30; vPad = 0.10;
    } else if (aspect >= 0.85) {// square / small desktop / tablet
      fov = 34; vPad = 0.12;
    } else if (aspect >= 0.6) { // portrait tablet
      fov = 42; vPad = 0.14;
    } else {                    // phone portrait
      fov = 52; vPad = 0.16;
    }

    visibleSpan *= (1 + vPad);
    widthSpan   *= (1 + (aspect < 0.85 ? 0.06 : 0.08));

    camera.fov = fov;
    const vFov = (fov * Math.PI) / 180;

    // Distance needed so the visible vertical span fits the frame
    const distV = (visibleSpan / 2) / Math.tan(vFov / 2);
    // Distance needed so the horizontal width fits at this aspect
    const hFov  = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distH = (widthSpan / 2) / Math.tan(hFov / 2);

    // Pick whichever is greater so BOTH dimensions fit
    const z = Math.max(distV, distH);

    // Aim the camera at the MIDPOINT of the visible span so marquee
    // and controls are equidistant from the frame edges.
    const yLook = (marqueeTop + controlsBottom) / 2;
    target.current.set(0, yLook, 0);

    // Camera height matches the look target — keeps the view level
    // and centers the screen perfectly.
    camera.position.set(0, yLook, z);
    camera.lookAt(target.current);
    camera.updateProjectionMatrix();

    // Re-baseline mouse parallax origin so it doesn't snap.
    base.current = camera.position.clone();
  }, [camera, size.width, size.height, marqueeTop, controlsBottom]);

  useEffect(() => {
    const onMove = (e) => {
      const x = (e.clientX / window.innerWidth)  * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      mouse.current.x = x;
      mouse.current.y = y;
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useFrame(() => {
    if (!base.current) return;
    const m = mouse.current;
    const aspect = size.width / Math.max(1, size.height);

    // Horizontal mouse parallax now ORBITS the camera around the
    // cabinet's vertical axis so you can actually peek at the SIDES
    // of the cabinet by moving the mouse left/right. We blend this
    // with the original baseline radius so the camera always returns
    // to a clean front-on shot when the mouse is centered.
    const baseRadius = Math.hypot(base.current.x, base.current.z);
    // Max orbit angle — bigger on desktop so the side art is reachable,
    // smaller on mobile where the framing is tighter.
    const maxAz = aspect < 0.85 ? 0.18 : 0.55;   // radians (~10° / ~31°)
    const az    = m.x * maxAz;

    const desiredX = Math.sin(az) * baseRadius;
    const desiredZ = Math.cos(az) * baseRadius;

    // Vertical drift stays small so we don't lose marquee/control framing.
    const vScale = aspect < 0.85 ? 0.10 : 0.18;
    const desiredY = base.current.y + (-m.y * vScale);

    camera.position.x += (desiredX - camera.position.x) * 0.08;
    camera.position.y += (desiredY - camera.position.y) * 0.08;
    camera.position.z += (desiredZ - camera.position.z) * 0.08;
    camera.lookAt(target.current);
  });

  return null;
}

/* ---------- Floating control legend ---------- */
function ControlsHint() {
  return (
    <div className="controls-hint" aria-hidden="true">
      <div><span className="key">JOYSTICK</span> MOVE / CYCLE</div>
      <div><span className="key navy">●</span> BACK</div>
      <div><span className="key white">●</span> SELECT</div>
    </div>
  );
}

/* ---------- Top-level R3F scene ---------- */
export default function ArcadeCabinet({ children }) {
  const handleButton = (which) => {
    switch (which) {
      case 'up':    return fireKey('ArrowUp');
      case 'down':  return fireKey('ArrowDown');
      case 'left':  return fireKey('ArrowLeft');
      case 'right': return fireKey('ArrowRight');
      case 'red':   return fireKey('Enter');
      case 'blue':  return fireKey('Escape');
      default: return;
    }
  };

  return (
    <>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.05, 4.85], fov: 38 }}
        gl={{ antialias: true, alpha: true }}
        style={{ position: 'fixed', inset: 0, background: 'transparent' }}
      >
        {/* Camera sits at standing height, pulled back. Aimed at the
            screen so:
              - the overhanging marquee reads at the top of frame
              - the screen takes the visual center
              - the protruding control deck is fully visible at the bottom */}
        <CameraRig />

        {/* Lighting rig — key light from above-left, brand fill from
            the right, cornflower rim lights from the back. */}
        <ambientLight intensity={0.45} />
        <directionalLight
          position={[-4, 7, 4]}
          intensity={1.35}
          color="#ffe8cc"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[5, 4, 2]} intensity={0.45} color={BRAND.brand} />
        <pointLight position={[-2.5, 0.6, 2.5]} intensity={1.0} color={BRAND.brand}     distance={6} />
        <pointLight position={[ 2.5, 0.6, 2.5]} intensity={0.9} color={BRAND.brandLite} distance={6} />
        {/* Top-of-marquee accent — emphasizes the overhang */}
        <pointLight position={[ 0,   3.0, 1.4]} intensity={0.65} color={BRAND.brandLite} distance={5} />

        <Suspense fallback={null}>
          <Cabinet onButton={handleButton}>{children}</Cabinet>
          <ContactShadows
            position={[0, -2.48, 0]}
            opacity={0.6}
            scale={9}
            blur={3.0}
            far={3.5}
          />
          <Environment preset="warehouse" />
        </Suspense>
      </Canvas>

      <ControlsHint />
    </>
  );
}
