import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, ContactShadows, Environment, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { getCabinetTextures, C as BRAND } from './cabinetArt.js';

/* =========================================================
   ArcadeCabinet — procedural 3D arcade cabinet for the
   RIVARONI portfolio.

   Geometry recipe (top-down):
     - Lower base (rounded, painted deep-navy w/ wood-grain bump)
     - Backlit kick plate at the bottom
     - Coin door + dual coin returns at the front
     - Side art panels (full collage texture, slightly inset)
     - Chrome T-molding running every visible front edge
     - Angled control deck with deck-art top, brushed bevel
     - Pulsing LED rings under the two round action buttons
     - CRT housing with brushed-chrome bezel + rivets
     - Embedded HTML CRT screen
     - Backlit marquee with the full marquee texture mapped on

   IMPORTANT scale note for <Html transform>: drei multiplies
   the CSS matrix by 1/40 by default. Passing distanceFactor=400
   gives us "1 CSS px = 1 world unit at scale=1" so the embedded
   DOM maps cleanly into the bezel.
   ========================================================= */

/* ---------- Dimensions (world units = meters) ---------- */
const DIM = {
  W: 3.0,                 // cabinet width
  baseH: 2.0,             // lower body height
  screenH: 2.0,           // CRT housing height
  marqueeH: 0.55,         // top marquee height
  depth: 1.4,
  bezelInset: 0.18,
  innerInset: 0.32,
  screenPx: { w: 1280, h: 800 },
};

function fireKey(key) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keyup',   { key, bubbles: true }));
}

/* ---------- D-pad triangular button ---------- */
function TriButton({ position, rotation = [0, 0, 0], onPress }) {
  const ref = useRef();
  const [pressed, setPressed] = useState(false);
  const [hover, setHover]     = useState(false);

  const geom = useMemo(() => {
    const s = 0.11;
    const shape = new THREE.Shape();
    shape.moveTo(0,  s);
    shape.lineTo(-s * 0.95, -s * 0.55);
    shape.lineTo( s * 0.95, -s * 0.55);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.008,
      bevelSegments: 3,
    });
  }, []);

  useFrame(() => {
    if (!ref.current) return;
    const target = pressed ? -0.022 : 0;
    ref.current.position.z += (target - ref.current.position.z) * 0.35;
  });

  return (
    <group position={position} rotation={rotation}>
      {/* recessed plate */}
      <mesh position={[0, 0, -0.018]}>
        <boxGeometry args={[0.28, 0.28, 0.018]} />
        <meshStandardMaterial color="#08080d" metalness={0.4} roughness={0.7} />
      </mesh>
      <mesh
        ref={ref}
        geometry={geom}
        castShadow
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={()  => { setHover(false); document.body.style.cursor = ''; }}
        onPointerDown={(e) => { e.stopPropagation(); setPressed(true); onPress?.(); }}
        onPointerUp={()   => setPressed(false)}
      >
        <meshStandardMaterial
          color={hover ? '#fff4d4' : '#ecdfbe'}
          emissive={'#3a3220'}
          emissiveIntensity={hover ? 0.3 : 0.12}
          metalness={0.18}
          roughness={0.42}
        />
      </mesh>
      {/* dimple */}
      <mesh position={[0, 0, 0.028]} scale={0.55}>
        <primitive object={geom} attach="geometry" />
        <meshStandardMaterial color="#1c1c24" roughness={0.6} />
      </mesh>
    </group>
  );
}

/* ---------- Round action button (red / blue) ---------- */
function RoundButton({ position, color, glow, onPress, ledRef }) {
  const ref = useRef();
  const ledMat = useRef();
  const [pressed, setPressed] = useState(false);
  const [hover, setHover]     = useState(false);

  useFrame(() => {
    if (!ref.current) return;
    const target = pressed ? -0.032 : 0;
    ref.current.position.y += (target - ref.current.position.y) * 0.3;
    /* Pulse the LED ring beneath the button */
    if (ledMat.current && ledRef?.current) {
      const t = ledRef.current.t;
      const pulse = 0.55 + Math.sin(t * 2.0 + (color === '#dc2730' ? 0 : 1.7)) * 0.35;
      ledMat.current.emissiveIntensity = hover ? 1.6 : pulse;
    }
  });

  const r = 0.16;
  return (
    <group position={position}>
      {/* Glowing LED ring sunk under the button bezel */}
      <mesh position={[0, -0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r + 0.05, r + 0.085, 48]} />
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
      {/* Metallic bezel ring */}
      <mesh position={[0, -0.012, 0]} castShadow>
        <cylinderGeometry args={[r + 0.045, r + 0.045, 0.035, 48]} />
        <meshStandardMaterial color="#1d1d24" metalness={0.85} roughness={0.32} />
      </mesh>
      {/* Inner bezel lip — slightly brighter chrome */}
      <mesh position={[0, 0.006, 0]} castShadow>
        <cylinderGeometry args={[r + 0.015, r + 0.018, 0.012, 48]} />
        <meshStandardMaterial color={BRAND.chrome} metalness={0.92} roughness={0.22} />
      </mesh>
      {/* button cap */}
      <mesh
        ref={ref}
        position={[0, 0.04, 0]}
        castShadow
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={()  => { setHover(false); document.body.style.cursor = ''; }}
        onPointerDown={(e) => { e.stopPropagation(); setPressed(true); onPress?.(); }}
        onPointerUp={()   => setPressed(false)}
      >
        <cylinderGeometry args={[r, r * 0.93, 0.075, 48]} />
        <meshStandardMaterial
          color={color}
          emissive={glow || color}
          emissiveIntensity={hover ? 0.9 : 0.5}
          metalness={0.3}
          roughness={0.25}
        />
      </mesh>
      {/* gloss highlight */}
      <mesh position={[0, 0.0805, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r * 0.5, r * 0.85, 36]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.12} />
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
      {/* tube backplane (the "off" screen color) */}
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

      {/* Subtle blue tint over the screen */}
      <mesh position={[0, 0, 0.008]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#5e7bff" transparent opacity={0.04} />
      </mesh>
    </group>
  );
}

/* ---------- Chrome rivet — tiny decoration around the bezel ---------- */
function Rivet({ position }) {
  return (
    <mesh position={position} castShadow>
      <sphereGeometry args={[0.022, 12, 12]} />
      <meshStandardMaterial color={BRAND.chrome} metalness={0.95} roughness={0.18} />
    </mesh>
  );
}

/* ---------- Cabinet geometry ---------- */
function Cabinet({ children, onButton }) {
  const ref = useRef();
  const textures = useMemo(() => getCabinetTextures(), []);
  const ledRef = useRef({ t: 0 });

  // Subtle idle sway + drive the LED clock
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = Math.sin(t * 0.22) * 0.035;
    ledRef.current.t = t;
  });

  const { W, baseH, screenH, marqueeH, depth, bezelInset, innerInset } = DIM;
  const totalH = baseH + screenH + marqueeH + 0.4;
  const yOffset = -totalH / 2;

  const baseY    = yOffset + baseH / 2;
  const screenY  = yOffset + baseH + 0.15 + screenH / 2;
  const marqueeY = yOffset + baseH + 0.15 + screenH + 0.18 + marqueeH / 2;

  const sideH      = baseH + screenH + marqueeH + 0.30;
  const sideCenter = yOffset + sideH / 2;

  /* T-molding piping — uses cylinder strips with cornflower neon glow */
  const TMold = ({ x, y, h, intensity = 1.5, radius = 0.024 }) => (
    <mesh position={[x, y, depth / 2 + 0.005]}>
      <cylinderGeometry args={[radius, radius, h, 14]} />
      <meshStandardMaterial
        color={BRAND.chrome}
        emissive={BRAND.brand}
        emissiveIntensity={intensity}
        roughness={0.25}
        metalness={0.85}
      />
    </mesh>
  );

  return (
    <group ref={ref}>
      {/* ===================== LOWER BODY ===================== */}
      <RoundedBox
        args={[W, baseH, depth]}
        radius={0.045}
        smoothness={3}
        position={[0, baseY, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={BRAND.paint}
          metalness={0.28}
          roughness={0.55}
          bumpMap={textures.wearBump}
          bumpScale={0.005}
        />
      </RoundedBox>

      {/* Faint horizontal highlight near the top of the lower body
          (sells the painted-finish reflection like a real cab) */}
      <mesh position={[0, baseY + baseH * 0.44, depth / 2 + 0.0005]}>
        <planeGeometry args={[W * 0.96, 0.02]} />
        <meshBasicMaterial color={BRAND.brandLite} transparent opacity={0.18} />
      </mesh>

      {/* COIN DOOR — recessed panel with two coin returns */}
      <mesh position={[0, baseY + baseH * 0.05, depth / 2 + 0.003]}>
        <planeGeometry args={[W * 0.62, baseH * 0.28]} />
        <meshStandardMaterial color="#0a0612" metalness={0.55} roughness={0.45} />
      </mesh>
      {/* Coin door inner brushed panel */}
      <mesh position={[0, baseY + baseH * 0.05, depth / 2 + 0.005]}>
        <planeGeometry args={[W * 0.55, baseH * 0.22]} />
        <meshStandardMaterial
          color={BRAND.chromeDk}
          metalness={0.78}
          roughness={0.34}
        />
      </mesh>
      {/* "INSERT COIN" black faceplate */}
      <mesh position={[0, baseY + baseH * 0.05, depth / 2 + 0.007]}>
        <planeGeometry args={[W * 0.40, baseH * 0.07]} />
        <meshStandardMaterial color="#040208" metalness={0.85} roughness={0.18} />
      </mesh>
      {/* Two recessed coin slots */}
      {[-W * 0.13, W * 0.13].map((cx, i) => (
        <mesh key={`slot-${i}`} position={[cx, baseY + baseH * 0.06, depth / 2 + 0.008]}>
          <planeGeometry args={[W * 0.08, baseH * 0.018]} />
          <meshStandardMaterial color="#000" emissive="#040208" />
        </mesh>
      ))}
      {/* Coin-return cups */}
      {[-W * 0.20, W * 0.20].map((cx, i) => (
        <mesh key={`cup-${i}`} position={[cx, baseY - baseH * 0.06, depth / 2 + 0.008]}>
          <boxGeometry args={[W * 0.10, baseH * 0.04, 0.005]} />
          <meshStandardMaterial color="#0a0a14" metalness={0.7} roughness={0.4} />
        </mesh>
      ))}

      {/* KICK PLATE — pixel RIVARONI plate, faintly emissive */}
      <mesh position={[0, baseY - baseH * 0.30, depth / 2 + 0.003]}>
        <planeGeometry args={[W * 0.94, baseH * 0.42]} />
        <meshStandardMaterial
          map={textures.kickPlate}
          emissive={'#ffffff'}
          emissiveMap={textures.kickPlate}
          emissiveIntensity={0.32}
          roughness={0.50}
          metalness={0.20}
        />
      </mesh>

      {/* ===================== FULL-HEIGHT SIDE ART ===================== */}
      <mesh position={[ W / 2 + 0.001, sideCenter, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[depth * 0.99, sideH]} />
        <meshStandardMaterial
          map={textures.sidePanel}
          emissive={'#ffffff'}
          emissiveMap={textures.sidePanel}
          emissiveIntensity={0.34}
          roughness={0.60}
          metalness={0.10}
        />
      </mesh>
      <mesh position={[-W / 2 - 0.001, sideCenter, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[depth * 0.99, sideH]} />
        <meshStandardMaterial
          map={textures.sidePanel}
          emissive={'#ffffff'}
          emissiveMap={textures.sidePanel}
          emissiveIntensity={0.34}
          roughness={0.60}
          metalness={0.10}
        />
      </mesh>

      {/* ===================== T-MOLDING (front edges) =====================
          Chrome cylinder with cornflower-blue neon emissive — wraps both
          the left and right front corners. Adds the high-gloss piping
          you see on a real cab. */}
      <TMold x={ W / 2 + 0.012} y={sideCenter} h={sideH} intensity={1.6} />
      <TMold x={-W / 2 - 0.012} y={sideCenter} h={sideH} intensity={1.6} />

      {/* Back-edge T-molding (dimmer) */}
      {[W / 2 + 0.012, -W / 2 - 0.012].map((x, i) => (
        <mesh key={`tmol-b-${i}`} position={[x, sideCenter, -depth / 2 - 0.005]}>
          <cylinderGeometry args={[0.022, 0.022, sideH, 10]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            emissive={BRAND.brandDeep}
            emissiveIntensity={0.7}
            roughness={0.35}
            metalness={0.85}
          />
        </mesh>
      ))}

      {/* Cross T-molding above the marquee — chrome cap at the very top */}
      <mesh
        position={[0, marqueeY + marqueeH / 2 + 0.02, depth / 2 + 0.005]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.024, 0.024, W + 0.05, 14]} />
        <meshStandardMaterial
          color={BRAND.chrome}
          emissive={BRAND.brand}
          emissiveIntensity={1.4}
          roughness={0.25}
          metalness={0.85}
        />
      </mesh>

      {/* ===================== CONTROL DECK ===================== */}
      <group
        position={[0, baseY + baseH / 2 + 0.02, depth / 2 - 0.02]}
        rotation={[-0.5, 0, 0]}
      >
        {/* deck box (slightly cornflower-tinted dark navy) */}
        <mesh castShadow receiveShadow position={[0, 0.16, 0]}>
          <boxGeometry args={[W - 0.04, 0.34, 0.92]} />
          <meshStandardMaterial
            color={BRAND.brandDark}
            metalness={0.45}
            roughness={0.45}
          />
        </mesh>
        {/* Brushed brand-blue bevel running along the deck top edge */}
        <mesh position={[0, 0.333, 0.42]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W - 0.06, 0.06]} />
          <meshStandardMaterial
            color={BRAND.brand}
            emissive={BRAND.brand}
            emissiveIntensity={0.6}
            metalness={0.6}
            roughness={0.3}
          />
        </mesh>
        {/* glossy top mapped with deck art */}
        <mesh position={[0, 0.331, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[W - 0.08, 0.88]} />
          <meshStandardMaterial
            map={textures.deck}
            emissive={'#ffffff'}
            emissiveMap={textures.deck}
            emissiveIntensity={0.22}
            metalness={0.55}
            roughness={0.22}
          />
        </mesh>
        {/* Inner racing-line ridge */}
        <mesh position={[0, 0.332, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W - 0.2, 0.04]} />
          <meshStandardMaterial
            color={BRAND.yellow}
            emissive={BRAND.yellow}
            emissiveIntensity={1.4}
          />
        </mesh>

        {/* D-pad (left cluster) — 4 arrows */}
        <group position={[-0.66, 0.34, 0.05]}>
          <TriButton position={[ 0.0,  0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}            onPress={() => onButton('up')}    />
          <TriButton position={[ 0.0, -0.16, 0]} rotation={[-Math.PI / 2, 0, Math.PI]}      onPress={() => onButton('down')}  />
          <TriButton position={[-0.16, 0.0, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}   onPress={() => onButton('left')}  />
          <TriButton position={[ 0.16, 0.0, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}  onPress={() => onButton('right')} />

          {/* D-pad recess plate behind the arrows */}
          <mesh position={[0, 0, -0.022]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.18, 0.30, 32]} />
            <meshStandardMaterial color={BRAND.bg0} metalness={0.7} roughness={0.4} />
          </mesh>
        </group>

        {/* Red + Blue action buttons — interactive, LED-ringed */}
        <RoundButton position={[ 0.45, 0.34, 0.08]} color="#dc2730" glow="#ff3742" onPress={() => onButton('red')}  ledRef={ledRef} />
        <RoundButton position={[ 0.86, 0.34, 0.08]} color="#1f7bd6" glow="#3a9cff" onPress={() => onButton('blue')} ledRef={ledRef} />

        {/* Tiny 1P / 2P chrome labels above the round buttons */}
        <Html
          transform
          distanceFactor={400}
          position={[0.45, 0.345, 0.32]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.0015, 0.0015, 1]}
          style={{ pointerEvents: 'none', color: BRAND.brandLite, fontFamily: 'monospace', fontSize: 90, letterSpacing: 4, textShadow: '0 0 8px #000' }}
          zIndexRange={[0, 0]}
        >
          <div>SELECT</div>
        </Html>
        <Html
          transform
          distanceFactor={400}
          position={[0.86, 0.345, 0.32]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.0015, 0.0015, 1]}
          style={{ pointerEvents: 'none', color: BRAND.brandLite, fontFamily: 'monospace', fontSize: 90, letterSpacing: 4, textShadow: '0 0 8px #000' }}
          zIndexRange={[0, 0]}
        >
          <div>BACK</div>
        </Html>
      </group>

      {/* ===================== CRT HOUSING ===================== */}
      <group position={[0, screenY, 0]}>
        {/* outer box */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[W, screenH, depth * 0.94]} />
          <meshStandardMaterial
            color={BRAND.paintHi}
            metalness={0.4}
            roughness={0.55}
            bumpMap={textures.wearBump}
            bumpScale={0.004}
          />
        </mesh>

        {/* Brushed-chrome bezel (replaces flat silver plane) */}
        <mesh position={[0, 0, depth * 0.47 + 0.002]}>
          <planeGeometry args={[W - bezelInset, screenH - bezelInset]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            metalness={0.9}
            roughness={0.30}
          />
        </mesh>
        {/* Inner cornflower line tracing the bezel */}
        <mesh position={[0, 0, depth * 0.47 + 0.004]}>
          <planeGeometry args={[W - bezelInset - 0.04, screenH - bezelInset - 0.04]} />
          <meshStandardMaterial
            color={BRAND.brand}
            emissive={BRAND.brand}
            emissiveIntensity={0.5}
            roughness={0.4}
          />
        </mesh>
        {/* Black inner bezel — the actual CRT face frame */}
        <mesh position={[0, 0, depth * 0.47 + 0.006]}>
          <planeGeometry args={[W - innerInset, screenH - innerInset]} />
          <meshStandardMaterial color="#04030a" roughness={0.9} />
        </mesh>

        {/* Bezel rivets (four corners) — chrome dots */}
        {[
          [ (W - bezelInset) / 2 - 0.05,  (screenH - bezelInset) / 2 - 0.05],
          [-(W - bezelInset) / 2 + 0.05,  (screenH - bezelInset) / 2 - 0.05],
          [ (W - bezelInset) / 2 - 0.05, -(screenH - bezelInset) / 2 + 0.05],
          [-(W - bezelInset) / 2 + 0.05, -(screenH - bezelInset) / 2 + 0.05],
        ].map(([x, y], i) => (
          <Rivet key={`rv-${i}`} position={[x, y, depth * 0.47 + 0.014]} />
        ))}

        {/* The live CRT screen */}
        <CRTScreen
          width={W  - innerInset - 0.06}
          height={screenH - innerInset - 0.06}
          position={[0, 0, depth * 0.47 + 0.020]}
        >
          {children}
        </CRTScreen>

        {/* CRT halo — soft volumetric front-light */}
        <pointLight position={[0, 0, depth * 0.47 + 0.4]} intensity={0.55} color="#7ea4ff" distance={3} />
      </group>

      {/* ===================== MARQUEE ===================== */}
      <group position={[0, marqueeY, 0]}>
        {/* housing */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[W + 0.06, marqueeH, depth * 0.94]} />
          <meshStandardMaterial
            color={BRAND.paint}
            metalness={0.3}
            roughness={0.55}
          />
        </mesh>
        {/* Backlit marquee FACE — uses the full marquee texture */}
        <mesh position={[0, 0, depth * 0.47 + 0.002]}>
          <planeGeometry args={[W - 0.06, marqueeH - 0.08]} />
          <meshStandardMaterial
            map={textures.marquee}
            emissive={'#ffffff'}
            emissiveMap={textures.marquee}
            emissiveIntensity={1.5}
            roughness={0.35}
            metalness={0.05}
            toneMapped={false}
          />
        </mesh>
        {/* Thin chrome lip framing the marquee */}
        <mesh position={[0, 0, depth * 0.47 + 0.005]}>
          <planeGeometry args={[W - 0.02, marqueeH - 0.02]} />
          <meshBasicMaterial color={BRAND.chrome} transparent opacity={0.0} />
        </mesh>
        {/* Bottom and top chrome edge — light-leak strip */}
        <mesh position={[0, -marqueeH / 2 + 0.012, depth * 0.47 + 0.006]}>
          <planeGeometry args={[W - 0.08, 0.02]} />
          <meshStandardMaterial
            color={BRAND.brandLite}
            emissive={BRAND.brand}
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
        {/* marquee uplights — push pink+brand light onto the CRT below */}
        <pointLight position={[ 0.7, -0.3, depth * 0.47 + 0.2]} intensity={0.45} color="#ffb3cc" distance={1.5} />
        <pointLight position={[-0.7, -0.3, depth * 0.47 + 0.2]} intensity={0.45} color="#82A6D6" distance={1.5} />
      </group>

      {/* ===================== FLOOR PLATE ===================== */}
      <mesh position={[0, yOffset + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W * 2.4, depth * 2.4]} />
        <meshStandardMaterial color="#04060f" roughness={0.95} metalness={0.0} />
      </mesh>
    </group>
  );
}

/* ---------- Camera rig — close-up on the CRT with a slight up-tilt ---------- */
function CameraRig({ targetY = 0.55 }) {
  const { camera } = useThree();
  const target = useMemo(() => new THREE.Vector3(0, targetY, 0), [targetY]);

  useEffect(() => {
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }, [camera, target]);

  const mouse = useRef({ x: 0, y: 0 });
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

  const base = useRef(null);
  useEffect(() => { base.current = camera.position.clone(); }, [camera]);

  useFrame(() => {
    if (!base.current) return;
    const m = mouse.current;
    const dx = m.x * 0.18;
    const dy = -m.y * 0.10;
    camera.position.x += (base.current.x + dx - camera.position.x) * 0.08;
    camera.position.y += (base.current.y + dy - camera.position.y) * 0.08;
    camera.lookAt(target);
  });

  return null;
}

/* ---------- Floating control legend ---------- */
function ControlsHint() {
  return (
    <div className="controls-hint" aria-hidden="true">
      <div><span className="key">◄ ►</span> CYCLE TAB</div>
      <div><span className="key">▲ ▼</span> SCROLL</div>
      <div><span className="key red">●</span> SELECT</div>
      <div><span className="key blue">●</span> BACK</div>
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
        camera={{ position: [0, -0.15, 2.85], fov: 44 }}
        gl={{ antialias: true, alpha: true }}
        style={{ position: 'fixed', inset: 0, background: 'transparent' }}
      >
        {/* Close-up framing — camera below center, aimed up at the CRT */}
        <CameraRig targetY={0.7} />

        {/* Lighting rig: warm key, cool brand fill, cornflower rim lights */}
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[3, 6, 5]}
          intensity={1.2}
          color="#ffe6c8"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[-5, 4, 2]} intensity={0.5} color={BRAND.brand} />
        <pointLight position={[-2.5, 0.6, 2.5]} intensity={1.2} color={BRAND.brand}     distance={6} />
        <pointLight position={[ 2.5, 0.6, 2.5]} intensity={1.0} color={BRAND.brandLite} distance={6} />
        <pointLight position={[ 0,   3,   1]}   intensity={0.7} color={BRAND.pink}      distance={6} />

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
