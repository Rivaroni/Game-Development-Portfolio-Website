import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, ContactShadows, Environment } from '@react-three/drei';
import * as THREE from 'three';

/* =========================================================
   ArcadeCabinet — procedural 3D arcade cabinet.

   IMPORTANT scale note for <Html transform>:
   drei renders the DOM through a CSS 3D transform.
   By default, drei v9 multiplies the CSS matrix by an internal
   factor of 1/40 (because `distanceFactor` defaults to 10, and
   the internal multiplier is `1 / (distanceFactor / 400)`).
   That makes the embedded DOM render ~40× smaller than expected.

   To make the math match "1 CSS pixel = 1 world unit at scale=1",
   we pass `distanceFactor={400}` to every <Html transform>.
   Then:  scale = [W / 1280, H / 800, 1]  fills `W` × `H` world units.
   ========================================================= */

/* ---------- Dimensions (world units = meters) ----------
   Tuned so the CRT screen dominates the close-up framing,
   matching the reference photo where the cabinet body falls
   away behind a large, curved-glass screen.                    */
const DIM = {
  W: 3.0,                 // cabinet width
  baseH: 2.0,             // lower body height
  screenH: 2.0,           // CRT housing height (bigger = bigger CRT)
  marqueeH: 0.55,         // top marquee height
  depth: 1.4,
  bezelInset: 0.18,       // silver bezel inset around CRT
  innerInset: 0.32,       // black inner bezel inset
  screenPx: { w: 1280, h: 800 }, // resolution of the embedded DOM
};

/* ---------- Helpers ---------- */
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
function RoundButton({ position, color, glow, onPress }) {
  const ref = useRef();
  const [pressed, setPressed] = useState(false);
  const [hover, setHover]     = useState(false);

  useFrame(() => {
    if (!ref.current) return;
    const target = pressed ? -0.032 : 0;
    ref.current.position.y += (target - ref.current.position.y) * 0.3;
  });

  const r = 0.16;
  return (
    <group position={position}>
      {/* metallic bezel ring */}
      <mesh position={[0, -0.015, 0]} castShadow>
        <cylinderGeometry args={[r + 0.045, r + 0.045, 0.035, 48]} />
        <meshStandardMaterial color="#1d1d24" metalness={0.85} roughness={0.35} />
      </mesh>
      {/* button cap */}
      <mesh
        ref={ref}
        position={[0, 0.035, 0]}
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
      <mesh position={[0, 0.0755, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r * 0.5, r * 0.85, 36]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
      </mesh>
    </group>
  );
}

/* ---------- CRT screen surface with embedded React DOM ---------- */
function CRTScreen({ width, height, position, children }) {
  // Correct scale: 1 CSS px ≈ 1 world unit at scale=1 in <Html transform>.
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

      {/* subtle blue tint over the screen */}
      <mesh position={[0, 0, 0.008]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#5e7bff" transparent opacity={0.04} />
      </mesh>
    </group>
  );
}

/* ---------- Cabinet geometry ---------- */
function Cabinet({ children, onButton }) {
  const ref = useRef();

  // Gentle idle sway
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = Math.sin(t * 0.22) * 0.035;
  });

  const { W, baseH, screenH, marqueeH, depth, bezelInset, innerInset } = DIM;
  const totalH = baseH + screenH + marqueeH + 0.4;     // include small gaps
  const yOffset = -totalH / 2;                          // center cabinet vertically

  const baseY    = yOffset + baseH / 2;
  const screenY  = yOffset + baseH + 0.15 + screenH / 2;
  const marqueeY = yOffset + baseH + 0.15 + screenH + 0.18 + marqueeH / 2;

  return (
    <group ref={ref}>
      {/* ===================== LOWER BODY ===================== */}
      <mesh position={[0, baseY, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, baseH, depth]} />
        <meshStandardMaterial color="#1a1426" metalness={0.3} roughness={0.55} />
      </mesh>
      {/* glowing neon side trim */}
      <mesh position={[ W / 2 + 0.008, baseY, 0]}>
        <boxGeometry args={[0.03, baseH * 0.92, depth * 0.97]} />
        <meshStandardMaterial color="#7a32d6" emissive="#a040ff" emissiveIntensity={1.6} roughness={0.35} />
      </mesh>
      <mesh position={[-W / 2 - 0.008, baseY, 0]}>
        <boxGeometry args={[0.03, baseH * 0.92, depth * 0.97]} />
        <meshStandardMaterial color="#7a32d6" emissive="#a040ff" emissiveIntensity={1.6} roughness={0.35} />
      </mesh>
      {/* coin door */}
      <mesh position={[0, baseY - baseH * 0.32, depth / 2 + 0.001]}>
        <planeGeometry args={[W * 0.55, baseH * 0.22]} />
        <meshStandardMaterial color="#0a0612" metalness={0.6} roughness={0.4} />
      </mesh>
      <Html
        transform
        distanceFactor={400}
        position={[0, baseY - baseH * 0.32, depth / 2 + 0.003]}
        scale={[(W * 0.55) / 800, (baseH * 0.22) / 80, 1]}
        style={{ width: 800, height: 80, pointerEvents: 'none', userSelect: 'none' }}
        zIndexRange={[0, 0]}
      >
        <div className="coin-door-text">◉ INSERT COIN ◉</div>
      </Html>

      {/* ===================== CONTROL DECK ===================== */}
      <group
        position={[0, baseY + baseH / 2 + 0.02, depth / 2 - 0.02]}
        rotation={[-0.5, 0, 0]}
      >
        {/* deck box */}
        <mesh castShadow receiveShadow position={[0, 0.16, 0]}>
          <boxGeometry args={[W - 0.04, 0.34, 0.92]} />
          <meshStandardMaterial color="#26193d" metalness={0.45} roughness={0.45} />
        </mesh>
        {/* glossy black top */}
        <mesh position={[0, 0.331, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[W - 0.08, 0.88]} />
          <meshStandardMaterial color="#08060f" metalness={0.7} roughness={0.18} />
        </mesh>
        {/* art line on the deck */}
        <mesh position={[0, 0.332, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W - 0.2, 0.04]} />
          <meshStandardMaterial color="#ffaa3a" emissive="#ff7e1a" emissiveIntensity={1.4} />
        </mesh>

        {/* D-pad (left cluster) */}
        <group position={[-0.66, 0.34, 0.05]}>
          <TriButton position={[ 0.0,  0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}            onPress={() => onButton('up')}    />
          <TriButton position={[ 0.0, -0.16, 0]} rotation={[-Math.PI / 2, 0, Math.PI]}      onPress={() => onButton('down')}  />
          <TriButton position={[-0.16, 0.0, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}   onPress={() => onButton('left')}  />
          <TriButton position={[ 0.16, 0.0, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}  onPress={() => onButton('right')} />
        </group>

        {/* Red + Blue buttons (right cluster) */}
        <RoundButton position={[ 0.45, 0.34, 0.08]} color="#dc2730" glow="#ff3742" onPress={() => onButton('red')}  />
        <RoundButton position={[ 0.86, 0.34, 0.08]} color="#1f7bd6" glow="#3a9cff" onPress={() => onButton('blue')} />
      </group>

      {/* ===================== CRT HOUSING ===================== */}
      <group position={[0, screenY, 0]}>
        {/* outer box */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[W, screenH, depth * 0.94]} />
          <meshStandardMaterial color="#13101e" metalness={0.4} roughness={0.55} />
        </mesh>
        {/* silver bezel */}
        <mesh position={[0, 0, depth * 0.47 + 0.002]}>
          <planeGeometry args={[W - bezelInset, screenH - bezelInset]} />
          <meshStandardMaterial color="#a4adbf" metalness={0.9} roughness={0.28} />
        </mesh>
        {/* black inner bezel */}
        <mesh position={[0, 0, depth * 0.47 + 0.006]}>
          <planeGeometry args={[W - innerInset, screenH - innerInset]} />
          <meshStandardMaterial color="#04030a" roughness={0.9} />
        </mesh>

        {/* the live CRT screen */}
        <CRTScreen
          width={W  - innerInset - 0.06}
          height={screenH - innerInset - 0.06}
          position={[0, 0, depth * 0.47 + 0.014]}
        >
          {children}
        </CRTScreen>

        {/* CRT glow — soft volumetric backlight */}
        <pointLight position={[0, 0, depth * 0.47 + 0.4]} intensity={0.5} color="#7ea4ff" distance={3} />
      </group>

      {/* ===================== MARQUEE ===================== */}
      <group position={[0, marqueeY, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[W + 0.06, marqueeH, depth * 0.94]} />
          <meshStandardMaterial color="#0d091a" metalness={0.3} roughness={0.6} />
        </mesh>
        {/* backlit marquee face */}
        <mesh position={[0, 0, depth * 0.47 + 0.002]}>
          <planeGeometry args={[W - 0.12, marqueeH - 0.12]} />
          <meshStandardMaterial color="#180a2a" emissive="#a040ff" emissiveIntensity={1.4} />
        </mesh>
        <Html
          transform
          distanceFactor={400}
          position={[0, 0, depth * 0.47 + 0.015]}
          scale={[(W - 0.2) / 800, (marqueeH - 0.18) / 80, 1]}
          style={{ width: 800, height: 80, pointerEvents: 'none', userSelect: 'none' }}
          zIndexRange={[0, 0]}
        >
          <div className="marquee-text">RIVARONI • ARCADE</div>
        </Html>
        {/* marquee uplights */}
        <pointLight position={[ 0.7, -0.3, depth * 0.47 + 0.2]} intensity={0.4} color="#ff7bd6" distance={1.5} />
        <pointLight position={[-0.7, -0.3, depth * 0.47 + 0.2]} intensity={0.4} color="#ff7bd6" distance={1.5} />
      </group>

      {/* ===================== FLOOR PLATE ===================== */}
      <mesh position={[0, yOffset + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W * 2.4, depth * 2.4]} />
        <meshStandardMaterial color="#06030c" roughness={0.95} metalness={0.0} />
      </mesh>
    </group>
  );
}

/* ---------- Camera rig — close-up on the CRT with a slight up-tilt ---------- */
function CameraRig({ targetY = 0.55 }) {
  const { camera } = useThree();
  const target = useMemo(() => new THREE.Vector3(0, targetY, 0), [targetY]);

  // Set initial gaze
  useEffect(() => {
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }, [camera, target]);

  // Subtle parallax — mouse-driven micro-orbit for life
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
  useEffect(() => {
    base.current = camera.position.clone();
  }, [camera]);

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

        {/* Lighting rig: warm key, cool fill, neon rim */}
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[3, 6, 5]}
          intensity={1.2}
          color="#ffe6c8"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[-5, 4, 2]} intensity={0.5} color="#8a4dff" />
        <pointLight position={[-2.5, 0.6, 2.5]}  intensity={1.4} color="#a040ff" distance={6} />
        <pointLight position={[ 2.5, 0.6, 2.5]}  intensity={1.0} color="#3a9cff" distance={6} />
        <pointLight position={[ 0,   3,   1]}    intensity={0.9} color="#ff7bd6" distance={6} />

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
