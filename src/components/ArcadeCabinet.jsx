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

/* ---------- Dimensions ---------- */
const DIM = {
  W:           2.4,   // cabinet width (lower body width)
  screenW:     2.40,  // screen housing matches body width
  baseH:       1.55,  // lower body height (under control panel)
  screenH:     1.65,  // screen housing height
  marqueeH:    0.60,  // marquee panel height
  depth:       1.30,  // cabinet depth
  marqueeOH:   0.32,  // how far marquee projects forward off the body
  marqueeUp:   0.02,  // marquee sits flush on top of the screen housing
  screenRecess: 0.22, // how far the screen sits back from the front face
  panelProj:   0.72,  // how far the control panel sticks forward
  panelH:      0.26,  // control panel slab thickness
  panelTilt:   0.32,  // deck tilts TOWARD the camera (front edge lower than back)
                       // so the joystick + buttons sit on a surface that
                       // faces the player — exactly like a real arcade.
  panelDrop:   0.04,  // tight visual contact with the screen housing
  screenTilt:  -0.20, // screen leans back ~11° toward player — classic upright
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
  const ballRef  = useRef();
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
    if (ballRef.current) {
      ballRef.current.position.x = -t.x * 0.07;
      ballRef.current.position.z = -t.z * 0.07;
      ballRef.current.position.y = 0.12 - Math.abs(t.x + t.z) * 0.008;
    }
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
  // We only listen for trusted (real) keypresses so the cabinet's own
  // synthetic fireKey calls (used when you click the buttons / joystick
  // ball) don't trigger us back into a loop.
  useEffect(() => {
    const onKey = (e) => {
      if (!e.isTrusted) return;
      switch (e.key) {
        case 'ArrowUp':    pushDir(0, -1, false); break;
        case 'ArrowDown':  pushDir(0,  1, false); break;
        case 'ArrowLeft':  pushDir(-1, 0, false); break;
        case 'ArrowRight': pushDir( 1, 0, false); break;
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
        {/* Ball top — arcade red, hit target */}
        <mesh
          ref={ballRef}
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

/* ---------- Round action button (traditional flat-top arcade) ---------- */
function RoundButton({ position, color, glow, onPress, ledRef }) {
  const ref = useRef();
  const ledMat = useRef();
  const [pressed, setPressed] = useState(false);
  const [hover, setHover]     = useState(false);

  useFrame(() => {
    if (!ref.current) return;
    const target = pressed ? -0.024 : 0;
    ref.current.position.y += (target - ref.current.position.y) * 0.35;
    if (ledMat.current && ledRef?.current) {
      const t = ledRef.current.t;
      const pulse = 0.55 + Math.sin(t * 2.0 + (color === '#dc2730' ? 0 : 1.7)) * 0.35;
      ledMat.current.emissiveIntensity = hover ? 1.6 : pulse;
    }
  });

  const r = 0.085;
  return (
    <group position={position}>
      {/* LED ring under the chrome trim */}
      <mesh position={[0, -0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r + 0.038, r + 0.075, 48]} />
        <meshStandardMaterial
          ref={ledMat}
          color={glow || color}
          emissive={glow || color}
          emissiveIntensity={0.8}
          metalness={0.2}
          roughness={0.4}
          toneMapped={false}
        />
      </mesh>
      {/* Chrome trim ring */}
      <mesh position={[0, -0.005, 0]} castShadow>
        <cylinderGeometry args={[r + 0.036, r + 0.038, 0.028, 48]} />
        <meshStandardMaterial
          color={BRAND.chrome}
          metalness={0.95}
          roughness={0.18}
        />
      </mesh>
      {/* Inner black bezel cup */}
      <mesh position={[0, 0.006, 0]}>
        <cylinderGeometry args={[r + 0.012, r + 0.014, 0.014, 48]} />
        <meshStandardMaterial color="#08090f" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Flat-top traditional arcade button plunger.
          A short cylinder gives the classic disc-shaped cap with a
          subtle convex bevel on its rim. */}
      <mesh
        ref={ref}
        position={[0, 0.018, 0]}
        castShadow
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={()  => { setHover(false); document.body.style.cursor = ''; }}
        onPointerDown={(e) => { e.stopPropagation(); setPressed(true); onPress?.(); }}
        onPointerUp={()   => setPressed(false)}
      >
        <cylinderGeometry args={[r, r + 0.004, 0.024, 48]} />
        <meshStandardMaterial
          color={color}
          emissive={glow || color}
          emissiveIntensity={hover ? 0.55 : 0.25}
          metalness={0.25}
          roughness={0.35}
        />
      </mesh>
      {/* Subtle rim highlight catching the key light */}
      <mesh position={[0, 0.030, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r - 0.004, r + 0.002, 48]} />
        <meshStandardMaterial
          color={BRAND.white}
          metalness={0.2}
          roughness={0.5}
          transparent
          opacity={0.35}
        />
      </mesh>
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

/* ---------- Marquee assembly — projects forward + up ----------
   This is its own group positioned above the screen housing so we
   can offset it forward in z (overhang) and upward in y.            */
function MarqueeAssembly({ width, height, depth, textures, yPos }) {
  // The marquee body tilts forward slightly so its face points down
  // at the viewer — classic floating-sign effect.
  return (
    <group position={[0, yPos + DIM.marqueeUp, DIM.marqueeOH]} rotation={[-0.14, 0, 0]}>
      {/* Marquee outer housing — wraps around the lit panel */}
      <RoundedBox args={[width + 0.16, height, depth * 0.55]} radius={0.04} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial
          color={BRAND.brandDeep}
          metalness={0.45}
          roughness={0.45}
        />
      </RoundedBox>
      {/* Top metallic cap, catches highlight */}
      <mesh position={[0, height / 2 + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width + 0.16, depth * 0.55]} />
        <meshStandardMaterial
          color={BRAND.brandLite}
          metalness={0.6}
          roughness={0.32}
        />
      </mesh>
      {/* Front face — recessed light-blue surround frame */}
      <mesh position={[0, 0, depth * 0.275 + 0.001]}>
        <planeGeometry args={[width + 0.10, height - 0.04]} />
        <meshStandardMaterial
          color={BRAND.brand}
          metalness={0.45}
          roughness={0.4}
          emissive={BRAND.brandLite}
          emissiveIntensity={0.18}
        />
      </mesh>
      {/* Backlit marquee artwork — the actual lit logo */}
      <mesh position={[0, 0.005, depth * 0.275 + 0.003]}>
        <planeGeometry args={[width - 0.08, height - 0.18]} />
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
      <mesh position={[0, (height - 0.18) / 2 - 0.012, depth * 0.275 + 0.005]}>
        <planeGeometry args={[width - 0.1, 0.014]} />
        <meshStandardMaterial color={BRAND.brandLite} emissive={BRAND.brand} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[0, -((height - 0.18) / 2 - 0.012), depth * 0.275 + 0.005]}>
        <planeGeometry args={[width - 0.1, 0.014]} />
        <meshStandardMaterial color={BRAND.brandLite} emissive={BRAND.brand} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      {/* Support brackets on each side — what visually "holds" the
          marquee in front of the cabinet */}
      {[-1, 1].map((s) => (
        <mesh key={`mb-${s}`} position={[s * (width / 2 + 0.05), -height / 2 - 0.04, -depth * 0.18]} rotation={[0.4, 0, 0]}>
          <boxGeometry args={[0.08, 0.32, 0.06]} />
          <meshStandardMaterial color={BRAND.chromeDk} metalness={0.85} roughness={0.3} />
        </mesh>
      ))}
      {/* Downlight pointing onto the screen below */}
      <pointLight position={[0, -height / 2 + 0.05, depth * 0.32]} intensity={0.6} color={BRAND.brandLite} distance={2.4} />
    </group>
  );
}

/* ---------- Cabinet geometry ---------- */
function Cabinet({ children, onButton }) {
  const ref = useRef();
  const textures = useMemo(() => getCabinetTextures(), []);
  const ledRef = useRef({ t: 0 });

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = Math.sin(t * 0.22) * 0.025;
    ledRef.current.t = t;
  });

  const {
    W, screenW, baseH, screenH, marqueeH, depth,
    screenRecess, panelProj, panelH, panelTilt, panelDrop, screenTilt,
  } = DIM;

  // Stack the three masses flush — no gaps between base / screen / marquee.
  const totalH  = baseH + screenH + marqueeH;
  const yOffset = -totalH / 2;

  // Vertical centers (each section directly stacked on top of the last)
  const baseY       = yOffset + baseH / 2;
  const screenY     = yOffset + baseH + screenH / 2;
  const marqueeTopY = yOffset + baseH + screenH + marqueeH / 2;

  // Side panel runs from floor up to top of screen housing
  const sideH      = baseH + screenH;
  const sideCenter = yOffset + sideH / 2;

  return (
    <group ref={ref}>
      {/* ===================== LOWER BODY =====================
          The lower body is slightly tapered (top a touch wider).
          We approximate the taper using two stacked RoundedBoxes
          with a soft front bevel from the protruding control deck. */}
      <RoundedBox
        args={[W, baseH, depth]}
        radius={0.05}
        smoothness={3}
        position={[0, baseY, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={BRAND.paint}
          metalness={0.32}
          roughness={0.45}
          bumpMap={textures.wearBump}
          bumpScale={0.004}
        />
      </RoundedBox>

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

      {/* ===================== SIDE ART (slightly inset) ===================== */}
      <mesh position={[ W / 2 + 0.001, sideCenter, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[depth * 0.98, sideH]} />
        <meshStandardMaterial
          map={textures.sidePanel}
          emissive={'#ffffff'}
          emissiveMap={textures.sidePanel}
          emissiveIntensity={0.30}
          roughness={0.6}
          metalness={0.1}
        />
      </mesh>
      <mesh position={[-W / 2 - 0.001, sideCenter, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[depth * 0.98, sideH]} />
        <meshStandardMaterial
          map={textures.sidePanel}
          emissive={'#ffffff'}
          emissiveMap={textures.sidePanel}
          emissiveIntensity={0.30}
          roughness={0.6}
          metalness={0.1}
        />
      </mesh>

      {/* ===================== T-MOLDING (front edges) ===================== */}
      {[W / 2 + 0.01, -W / 2 - 0.01].map((x, i) => (
        <mesh key={`tmol-f-${i}`} position={[x, sideCenter, depth / 2 + 0.005]}>
          <cylinderGeometry args={[0.024, 0.024, sideH, 14]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            emissive={BRAND.brand}
            emissiveIntensity={1.3}
            roughness={0.28}
            metalness={0.88}
          />
        </mesh>
      ))}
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

      {/* ===================== SCREEN HOUSING =====================
          The painted housing shell stays UPRIGHT so the cabinet body
          sides line up flush all the way up. Only the bezel + CRT
          inside tilt back, giving the screen its classic lean
          without flaring the silhouette of the cabinet. */}
      <group position={[0, screenY, 0]}>
        {/* Painted upright housing */}
        <RoundedBox
          args={[screenW, screenH, depth * 0.96]}
          radius={0.04}
          smoothness={3}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color={BRAND.paint}
            metalness={0.38}
            roughness={0.5}
            bumpMap={textures.wearBump}
            bumpScale={0.003}
          />
        </RoundedBox>

        {/* Inner tilted bezel+screen group. Pivots around the housing
            center so the screen leans back into the cabinet but the
            outer shell stays vertical. */}
        <group rotation={[screenTilt, 0, 0]}>
          {/* THICK METALLIC-BLUE BEZEL — full-front face plate. */}
          <mesh position={[0, 0, depth * 0.48 + 0.002]} castShadow>
            <boxGeometry args={[screenW + 0.02, screenH + 0.02, 0.05]} />
            <meshStandardMaterial
              color={BRAND.brandDeep}
              metalness={0.78}
              roughness={0.28}
            />
          </mesh>
          {/* Thin chrome inner trim ring — metallic hairline framing
              the screen edge. */}
          <mesh position={[0, 0, depth * 0.48 + 0.028]}>
            <boxGeometry args={[screenW - 0.22, screenH - 0.22, 0.008]} />
            <meshStandardMaterial
              color={BRAND.chromeDk}
              metalness={0.92}
              roughness={0.30}
            />
          </mesh>
          {/* Black inner recess "pocket" that pushes the screen back. */}
          <mesh position={[0, 0, depth * 0.48 - screenRecess + 0.04]}>
            <boxGeometry args={[screenW - 0.24, screenH - 0.24, screenRecess]} />
            <meshStandardMaterial color="#04030a" roughness={0.95} metalness={0.0} />
          </mesh>

          {/* Bezel rivets (four corners) — sit on the dark blue outer bezel */}
          {[
            [ (screenW) / 2 - 0.07,  (screenH) / 2 - 0.07],
            [-(screenW) / 2 + 0.07,  (screenH) / 2 - 0.07],
            [ (screenW) / 2 - 0.07, -(screenH) / 2 + 0.07],
            [-(screenW) / 2 + 0.07, -(screenH) / 2 + 0.07],
          ].map(([x, y], i) => (
            <Rivet key={`rv-${i}`} position={[x, y, depth * 0.48 + 0.034]} />
          ))}

          {/* The live CRT screen — fills almost the entire recess
              pocket so the screen is the dominant element. */}
          <CRTScreen
            width={screenW  - 0.28}
            height={screenH - 0.28}
            position={[0, 0, depth * 0.48 - screenRecess + 0.155]}
          >
            {children}
          </CRTScreen>

          {/* CRT halo — internal glow */}
          <pointLight
            position={[0, 0, depth * 0.48 - screenRecess + 0.4]}
            intensity={0.55}
            color="#7ea4ff"
            distance={2.6}
          />
        </group>
      </group>

      {/* ===================== CONTROL PANEL — PROTRUDES FORWARD =====================
          The deck sits flush against the seam where the lower body
          meets the screen housing. A tall back riser visually
          bridges any gap to the bottom of the screen housing so
          there's no navy "stripe" showing between them. */}
      <group
        position={[0, baseY + baseH / 2 - panelDrop, depth / 2 + panelProj * 0.5]}
        rotation={[panelTilt, 0, 0]}
      >
        {/* Short back riser — with the deck tilted toward the camera,
            the back edge of the deck already rises to meet the bottom
            of the screen housing. We only need a small filler piece to
            cover the seam, not a tall wall. */}
        <mesh position={[0, panelH * 0.15, -panelProj * 0.50]} castShadow receiveShadow>
          <boxGeometry args={[W - 0.04, panelH * 0.5, 0.18]} />
          <meshStandardMaterial
            color={BRAND.paint}
            metalness={0.42}
            roughness={0.5}
          />
        </mesh>
        {/* Underside support — slants back into the cabinet body */}
        <mesh position={[0, -0.18, -panelProj * 0.48]} castShadow receiveShadow>
          <boxGeometry args={[W - 0.06, 0.16, panelProj * 1.0]} />
          <meshStandardMaterial
            color={BRAND.paintLow}
            metalness={0.42}
            roughness={0.55}
          />
        </mesh>
        {/* Main protruding deck slab — cream so every visible face of
            the control panel reads as one offwhite surface. */}
        <mesh position={[0, 0.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[W - 0.04, panelH, panelProj * 1.05]} />
          <meshStandardMaterial
            color={BRAND.brandLite}
            metalness={0.32}
            roughness={0.42}
          />
        </mesh>
        {/* Front face of the deck — same cream as the top so the
            control panel reads as one continuous offwhite surface. */}
        <mesh position={[0, 0.0, panelProj * 0.52 + 0.001]}>
          <planeGeometry args={[W - 0.06, panelH * 0.92]} />
          <meshStandardMaterial
            color={BRAND.brandLite}
            metalness={0.32}
            roughness={0.42}
          />
        </mesh>
        {/* Top-edge bevel highlight — sits along the front edge of the
            tilted deck and angles up toward the camera. */}
        <mesh position={[0, panelH / 2 + 0.001, panelProj * 0.5 - 0.02]} rotation={[-Math.PI / 7, 0, 0]}>
          <planeGeometry args={[W - 0.08, 0.05]} />
          <meshStandardMaterial
            color={BRAND.brandLite}
            metalness={0.6}
            roughness={0.3}
            emissive={BRAND.brand}
            emissiveIntensity={0.45}
          />
        </mesh>

        {/* Deck top — clean cream/offwhite accent surface, no artwork.
            Matches the cornflower-cream palette used elsewhere on the
            cabinet (marquee, bezel highlights). */}
        <mesh
          position={[0, panelH / 2 + 0.001, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[W - 0.08, panelProj * 1.02]} />
          <meshStandardMaterial
            color={BRAND.brandLite}
            metalness={0.32}
            roughness={0.42}
          />
        </mesh>

        {/* LEFT: real joystick assembly with red ball — centered on the
            tilted deck so the surface faces the camera. */}
        <Joystick
          position={[-W * 0.27, panelH / 2 + 0.012, 0]}
          onDirection={(dir) => onButton(dir)}
        />

        {/* RIGHT: two flat-top arcade buttons.
              - NAVY  = BACK   (Escape)
              - WHITE = SELECT (Enter)
            Both colors come straight from the cabinet's existing
            navy + offwhite palette so the controls feel integrated. */}
        <RoundButton
          position={[ W * 0.18, panelH / 2 + 0.012, 0]}
          color={BRAND.paint}
          glow={BRAND.brand}
          onPress={() => onButton('blue')}   /* "blue" maps to Escape — used here for BACK */
          ledRef={ledRef}
        />
        <RoundButton
          position={[ W * 0.34, panelH / 2 + 0.012, 0]}
          color={BRAND.white}
          glow={BRAND.white}
          onPress={() => onButton('red')}    /* "red" maps to Enter — used here for SELECT */
          ledRef={ledRef}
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

      {/* Bridge piece between marquee and screen — small chrome lip
          that sits on top of the screen housing and visually connects
          to the underside of the overhanging marquee. */}
      <mesh
        position={[0, yOffset + baseH + screenH + 0.07, depth / 2 - 0.02]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.022, 0.022, W + 0.04, 14]} />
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
