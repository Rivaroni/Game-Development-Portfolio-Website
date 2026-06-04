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
  screenH:     2.55,  // screen housing height — MUCH taller so the
                      // visible CRT comes out close to a real 4:3
                      // aspect ratio instead of looking squashed.
  marqueeH:    0.74,  // marquee panel height — taller for a bolder, more
                      // authentic 80s-upright crown
  depth:       1.34,  // cabinet depth — a touch deeper so the hood reads
                      // like a real wood cabinet rather than a thin panel
  marqueeOH:   0.32,  // forward projection of the marquee hood — pronounced
                      // overhang for the classic "floating sign" hood
  marqueeUp:   0.0,   // marquee sits flush on top of the screen housing
  screenRecess: 0.22, // how far the screen sits back from the front face
  // The hood transition curve between the screen housing top and the
  // forward-projected marquee. With curveR > 0 we round the corner
  // with a quarter-circle of interpolated points in the cabinet
  // silhouette so the marquee "flows" out of the screen housing
  // instead of stepping forward in a hard right angle.
  hoodCurveR:  0.28,  // larger sweep — smoother sculpted flow into the marquee
  // ---- Plinth: a slightly wider, shorter sub-base the whole cabinet
  //      sits on. Classic 80s cabinets have this — a kick toe + grounded
  //      footprint that makes the silhouette feel anchored instead of
  //      floating on a flat black floor. ----
  plinthH:     0.10,  // height of the plinth
  plinthOver:  0.06,  // how much wider/deeper the plinth is than the body
  // ---- Body silhouette curves: round the top-back corner of the
  //      cabinet too, so the marquee's back doesn't look like a
  //      cardboard cutout. ----
  topBackR:    0.10,
  // ---- Base-to-deck integration: smooth chamfer where the control
  //      panel meets the body, so they read as one molded piece. ----
  baseFrontR:  0.06,
  // ---- Control panel: now an INTEGRATED slim slab built into the
  //      cabinet body. It barely protrudes forward, with only a very
  //      gentle slope — like the reference image. ----
  panelProj:   0.92,  // BIG forward projection so the deck juts out toward the player
                      // — MUST exceed marqueeOH (0.26) so deck visibly protrudes
                      // further than the marquee hood.
  panelH:      0.30,  // slab thickness (chunkier so it reads as a real deck)
  // Deck slopes DOWN toward the player. The deck profile is part of the
  // unified cabinet body extrude, so we can't rotate the deck mesh on
  // its own — instead we directly drop the FRONT of the deck below its
  // BACK by `deckSlope` in the profile so the deck top surface tilts
  // forward-down naturally. (Was previously a rotation that never got
  // applied because the deck mesh is fused into the body.)
  deckSlope:   0.14,  // how much LOWER the deck's front edge sits vs its back
  panelTilt:   0.20,  // (kept for legacy reference but no longer applied to mesh)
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
     - GRAB-AND-DRAG interaction: press the ball, drag your mouse
       in any direction, and the stick visibly leans that way.
       Direction events fire when the drag crosses a threshold.
*/
function Joystick({ position, rotation = [0, 0, 0], onDirection }) {
  const shaftRef = useRef();
  const tilt = useRef({ x: 0, z: 0, tx: 0, tz: 0 });
  const [hover, setHover] = useState(false);
  // Drag state.
  //   active     — pointer is currently held down on the ball
  //   startX/Y   — clientX/Y at the moment of mousedown
  //   pointerId  — captured pointer so we keep getting moves outside the ball
  //   latched    — { left, right, up, down } booleans, set true once each
  //                direction has been emitted this drag (so we only fire
  //                each direction once per grab, like pressing a key).
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    pointerId: null,
    latched: { left: false, right: false, up: false, down: false },
    // Auto-repeat state for vertical drag: while the user holds the
    // stick past the up or down threshold, we fire that direction on a
    // repeating interval (like holding the arrow key on a list). Set to
    // the current direction ('up' or 'down') or null when not repeating,
    // and the interval id we'll need to clear on release/threshold-exit.
    repeatDir: null,
    repeatTimer: null,
  });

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

  // ------- DRAG HANDLERS -------
  // While the ball is grabbed, the user's mouse motion drives the
  // stick's tilt continuously. We map screen-space pixel deltas onto
  // local (dx, dz) tilt targets (no axis inversion — drag the ball in
  // the direction you want it to go). Each cardinal direction is
  // "latched" the first time the drag crosses a threshold so the
  // matching event only fires once per grab, like pressing a button —
  // not a stream every frame.
  const DRAG_PX_FULL_TILT = 70;   // px of drag = full lean
  const EMIT_THRESHOLD    = 0.45; // tilt magnitude that fires the direction

  const onBallPointerDown = (e) => {
    e.stopPropagation();
    const ne = e.nativeEvent || e;
    dragRef.current.active = true;
    dragRef.current.startX = ne.clientX ?? 0;
    dragRef.current.startY = ne.clientY ?? 0;
    dragRef.current.pointerId = ne.pointerId ?? null;
    dragRef.current.latched = { left: false, right: false, up: false, down: false };
    document.body.style.cursor = 'grabbing';
    // Capture so we keep receiving move events even when the cursor
    // leaves the ball's hit volume.
    if (e.target && e.target.setPointerCapture && ne.pointerId != null) {
      try { e.target.setPointerCapture(ne.pointerId); } catch (_) { /* noop */ }
    }
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current.active) return;
      // INVERTED MAPPING.
      // Empirically the camera/joystick orientation made the stick lean
      // OPPOSITE to the mouse drag (drag right → stick leans left).
      // We negate both axes so the ball visibly follows the cursor:
      //   drag → right makes the stick lean → right and emit 'right'
      //   drag ↓ down  makes the stick lean ↓ down  and emit 'down'
      const dxPx = -(e.clientX - dragRef.current.startX);
      const dyPx = -(e.clientY - dragRef.current.startY);
      // ---- 4-WAY GATE ----
      // Real arcade joysticks with a 4-way restrictor only travel along
      // the cardinal axes — never diagonally. We mimic this by snapping
      // the drag to the dominant axis: zero out whichever axis the user
      // pulled along LESS. A small deadzone (1.4x the other axis) means
      // tiny noise on one axis doesn't keep flipping which axis "wins".
      let dxLocked = dxPx;
      let dyLocked = dyPx;
      if (Math.abs(dxPx) >= Math.abs(dyPx)) {
        dyLocked = 0;
      } else {
        dxLocked = 0;
      }
      // Clamp tilt magnitudes to a unit circle so the gated axis can
      // still reach full lean.
      let tx = dxLocked / DRAG_PX_FULL_TILT;
      let tz = dyLocked / DRAG_PX_FULL_TILT;
      if (tx >  1) tx =  1;
      if (tx < -1) tx = -1;
      if (tz >  1) tz =  1;
      if (tz < -1) tz = -1;
      tilt.current.tx = tx;
      tilt.current.tz = tz;

      // Direction emission.
      //   - LEFT / RIGHT  → single-shot per grab (one fire per latch).
      //     Horizontal moves usually mean "next/prev tab"; spamming on
      //     hold would feel runaway.
      //   - UP / DOWN     → auto-repeat while held past the threshold.
      //     Same feel as holding ↑/↓ to scroll through a long list.
      //
      // With the axis inversion above, the SIGN of tx/tz no longer
      // matches raw screen-space drag, so we re-derive direction from
      // the raw drag delta so the event names line up with what the
      // user actually did with their mouse. Also gated to one axis so
      // diagonal drags never emit BOTH a horizontal AND a vertical
      // direction.
      const rawDxFull = e.clientX - dragRef.current.startX;
      const rawDyFull = e.clientY - dragRef.current.startY;
      const horizontalDominant = Math.abs(rawDxFull) >= Math.abs(rawDyFull);
      const rawDx = horizontalDominant ? rawDxFull : 0;
      const rawDy = horizontalDominant ? 0         : rawDyFull;
      const rTx = rawDx / DRAG_PX_FULL_TILT;
      const rTz = rawDy / DRAG_PX_FULL_TILT;
      const L = dragRef.current.latched;
      if (!L.right && rTx >  EMIT_THRESHOLD) { L.right = true; onDirection?.('right'); }
      if (!L.left  && rTx < -EMIT_THRESHOLD) { L.left  = true; onDirection?.('left');  }

      // -------- vertical hold-and-scroll --------
      // While the user holds the ball past the up/down threshold we want
      // GameScene's rAF scroll loop (keydown → held=true; keyup →
      // held=false) to run continuously. The previous implementation
      // re-fired `onDirection` on a 140ms interval, which dispatched a
      // matched keydown+keyup PAIR every tick — that immediately flipped
      // GameScene's held flag back off after each frame, killing the
      // scroll. Instead, when we ENTER an up/down direction we dispatch
      // a single keydown (no keyup), and we dispatch the matching keyup
      // only when the direction stops (release or threshold exit). For
      // tab-cursor scenes that step per keydown (e.g. ProjectsTab), we
      // also re-dispatch keydown on a tick so the cursor walks one tile
      // at a time at a brisk arcade rate.
      const wantsDown = rTz >  EMIT_THRESHOLD;
      const wantsUp   = rTz < -EMIT_THRESHOLD;
      const wantsDir  = wantsDown ? 'down' : wantsUp ? 'up' : null;
      if (wantsDir !== dragRef.current.repeatDir) {
        // direction changed (or we dropped below threshold) — stop any
        // existing interval and release the previously-held arrow key.
        if (dragRef.current.repeatTimer != null) {
          clearInterval(dragRef.current.repeatTimer);
          dragRef.current.repeatTimer = null;
        }
        if (dragRef.current.repeatDir) {
          // Release the previously held arrow with a single keyup so
          // GameScene clears its held flag and the rAF scroll stops.
          const prevKey = dragRef.current.repeatDir === 'up' ? 'ArrowUp' : 'ArrowDown';
          window.dispatchEvent(new KeyboardEvent('keyup', { key: prevKey, bubbles: true }));
        }
        dragRef.current.repeatDir = wantsDir;
        if (wantsDir) {
          const holdKey = wantsDir === 'up' ? 'ArrowUp' : 'ArrowDown';
          // Initial keydown — GameScene starts its rAF scroll, and tile
          // cursors (ProjectsTab) take their first step.
          window.dispatchEvent(new KeyboardEvent('keydown', { key: holdKey, bubbles: true }));
          // Tick: re-dispatch keydown (no keyup) at a brisk rate. The
          // sustained keydown stream keeps GameScene's `held` flag true
          // AND walks tile cursors one step per tick.
          dragRef.current.repeatTimer = setInterval(() => {
            if (!dragRef.current.active || dragRef.current.repeatDir !== wantsDir) {
              return;
            }
            window.dispatchEvent(new KeyboardEvent('keydown', { key: holdKey, bubbles: true }));
          }, 140);
        }
      }
    };
    const onUp = () => {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      // Spring the stick back to center.
      tilt.current.tx = 0;
      tilt.current.tz = 0;
      document.body.style.cursor = '';
      // Stop any vertical auto-repeat AND release the held arrow key so
      // GameScene's rAF scroll loop sees the keyup and stops scrolling.
      if (dragRef.current.repeatTimer != null) {
        clearInterval(dragRef.current.repeatTimer);
        dragRef.current.repeatTimer = null;
      }
      if (dragRef.current.repeatDir) {
        const heldKey = dragRef.current.repeatDir === 'up' ? 'ArrowUp' : 'ArrowDown';
        window.dispatchEvent(new KeyboardEvent('keyup', { key: heldKey, bubbles: true }));
      }
      dragRef.current.repeatDir = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [onDirection]);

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

  // ---- CUSTOM 'cabinet:tilt' EVENT ----
  // Scenes inside the CRT (e.g. ProjectsTab) intercept the arrow keys in
  // CAPTURE phase + stopImmediatePropagation to do their own 2D grid
  // navigation, which prevents the trusted-keydown listener above from
  // ever firing. To keep the joystick visibly reacting in those cases,
  // the scene dispatches a custom 'cabinet:tilt' event with detail.dir
  // ('up' | 'down' | 'left' | 'right'). We tilt the stick but DON'T
  // re-emit onDirection — the scene already handled the input itself.
  useEffect(() => {
    const onTilt = (e) => {
      const dir = e?.detail?.dir;
      switch (dir) {
        case 'up':    pushDir(0,  1, false); break;
        case 'down':  pushDir(0, -1, false); break;
        case 'left':  pushDir( 1, 0, false); break;
        case 'right': pushDir(-1, 0, false); break;
        default: return;
      }
    };
    window.addEventListener('cabinet:tilt', onTilt);
    return () => window.removeEventListener('cabinet:tilt', onTilt);
  }, []);

  return (
    <group position={position} rotation={rotation}>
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
      {/* Chrome mounting plate around the dust-cover opening —
          the polished steel ring you can see flush with the deck on
          real Sanwa/Happ joysticks. Sits just below the rubber cover. */}
      <mesh position={[0, 0.035, 0]}>
        <cylinderGeometry args={[0.052, 0.052, 0.006, 32]} />
        <meshStandardMaterial
          color={BRAND.chrome}
          metalness={0.94}
          roughness={0.22}
          envMapIntensity={1.3}
        />
      </mesh>
      {/* Black rubber DUST COVER — the convex cup that real arcade
          sticks have flaring up from the deck around the shaft. It's
          built from a low-poly half-torus-ish lathe so it gets a
          proper curved silhouette and reads as molded rubber. */}
      <mesh position={[0, 0.038, 0]} castShadow>
        <latheGeometry
          args={[
            (() => {
              const pts = [];
              // walk from outer rim (r=0.050, y=0) UP and IN to where the
              // cover meets the shaft (r=0.020, y=0.034)
              const N = 18;
              for (let i = 0; i <= N; i++) {
                const t = i / N;
                const r = 0.050 - (0.050 - 0.020) * (1 - Math.cos(t * Math.PI / 2));
                const y = 0.034 * Math.sin(t * Math.PI / 2);
                pts.push(new THREE.Vector2(r, y));
              }
              return pts;
            })(),
            48,
          ]}
        />
        <meshStandardMaterial
          color="#0d0e15"
          metalness={0.18}
          roughness={0.78}
        />
      </mesh>
      {/* Subtle rubber sheen — a thin lighter ring at the top of the
          dust cover where it bends in to meet the shaft. */}
      <mesh position={[0, 0.066, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.020, 0.024, 32]} />
        <meshStandardMaterial color="#23262e" metalness={0.4} roughness={0.5} />
      </mesh>

      {/* Shaft + ball assembly (rotates with tilt) — significantly smaller */}
      <group ref={shaftRef} position={[0, 0.04, 0]}>
        {/* Chrome shaft — slight taper, brushed-steel look. The lower
            end is wider where it disappears into the dust cover so the
            joint reads as snug. */}
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.013, 0.018, 0.11, 24]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            metalness={0.98}
            roughness={0.14}
            envMapIntensity={1.5}
          />
        </mesh>
        {/* Tiny chrome neck collar where the shaft meets the ball —
            a small polished bead, common on Sanwa balltops. */}
        <mesh position={[0, 0.117, 0]} castShadow>
          <cylinderGeometry args={[0.0165, 0.0165, 0.006, 20]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            metalness={0.96}
            roughness={0.18}
          />
        </mesh>
        {/* Ball top — arcade red with clearcoat for that wet, glossy
            molded-plastic look real ball-tops have. */}
        <mesh
          position={[0, 0.12, 0]}
          castShadow
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(true);
            // Only show 'grab' when not already mid-drag (drag uses 'grabbing').
            if (!dragRef.current.active) document.body.style.cursor = 'grab';
          }}
          onPointerOut={()  => {
            setHover(false);
            if (!dragRef.current.active) document.body.style.cursor = '';
          }}
          onPointerDown={onBallPointerDown}
        >
          <sphereGeometry args={[0.055, 36, 28]} />
          <meshPhysicalMaterial
            color={hover ? '#ff4a4a' : '#D32F2F'}
            metalness={0.04}
            roughness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            emissive={hover ? '#ff5555' : '#a8141d'}
            emissiveIntensity={hover ? 0.35 : 0.10}
            envMapIntensity={1.2}
          />
        </mesh>
        {/* Primary gloss highlight — top-left specular slick */}
        <mesh position={[-0.020, 0.150, 0.020]} raycast={() => null}>
          <sphereGeometry args={[0.014, 16, 12]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
        </mesh>
        {/* Tiny pinpoint hot-spot inside the gloss highlight */}
        <mesh position={[-0.018, 0.152, 0.022]} raycast={() => null}>
          <sphereGeometry args={[0.006, 12, 10]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthWrite={false} />
        </mesh>
        {/* Bottom subsurface bounce — a faint warm fill on the
            underside of the ball, like the deck color bouncing up. */}
        <mesh position={[0.012, 0.092, -0.012]} raycast={() => null}>
          <sphereGeometry args={[0.020, 14, 10]} />
          <meshBasicMaterial color="#ffb0a0" transparent opacity={0.10} depthWrite={false} />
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
function RoundButton({ position, rotation = [0, 0, 0], color, onPress, triggerKey, triggerOnUiClick = false }) {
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

  // ---- KEY-TRIGGERED ANIMATION ----
  // When a matching key fires (Enter for the SELECT button, Escape for
  // the BACK button), the cap physically depresses then springs back —
  // so the user gets the same satisfying tactile feedback whether they
  // clicked the dome or pressed the keyboard. We listen for BOTH
  // trusted keypresses (real keyboard) AND synthetic ones (the cabinet's
  // own fireKey calls also bubble through window.dispatchEvent), so the
  // visible button animates regardless of source. We don't re-invoke
  // onPress on key triggers — that would loop with the keypress that
  // started the animation.
  useEffect(() => {
    if (!triggerKey) return;
    const onKey = (e) => {
      if (e.key !== triggerKey) return;
      setPressed(true);
      // Auto-release after a short hold — same feel as a real button tap.
      setTimeout(() => setPressed(false), 140);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerKey]);

  // ---- CUSTOM 'cabinet:press' EVENT ----
  // Mirror of the keydown trigger above for scenes that intercept the
  // matching key in capture phase + stopImmediatePropagation (e.g.
  // ProjectsTab swallowing Esc so it only closes the modal without
  // bubbling up to the title-scene exit handler). The scene dispatches
  // `new CustomEvent('cabinet:press', { detail: { key: 'Enter' } })`
  // and the matching button still depresses, keeping the cabinet's
  // tactile feedback in sync with the user's input.
  useEffect(() => {
    if (!triggerKey) return;
    const onPressEvt = (e) => {
      if (e?.detail?.key !== triggerKey) return;
      setPressed(true);
      setTimeout(() => setPressed(false), 140);
    };
    window.addEventListener('cabinet:press', onPressEvt);
    return () => window.removeEventListener('cabinet:press', onPressEvt);
  }, [triggerKey]);

  // ---- UI-CLICK-TRIGGERED ANIMATION (SELECT button) ----
  // When the user clicks anywhere on the emulated screen — a button,
  // a tab, a link, OR a scene background that itself acts as an
  // "advance" target (boot scene, title scene) — the physical SELECT
  // cap should depress, like they pressed it on the cabinet
  // themselves. Effectively, every left-click inside the CRT is
  // "selecting" something in this app, so we animate on any
  // left-click landing inside .cabinet-screen-host. We ignore clicks
  // that land on form controls in mid-edit (text input/textarea/
  // contenteditable) so typing doesn't constantly fire the cap.
  useEffect(() => {
    if (!triggerOnUiClick) return;
    const onDown = (e) => {
      // Left button only.
      if (e.button !== 0) return;
      const target = e.target;
      if (!target || !(target instanceof Element)) return;
      // Must originate inside the CRT screen — clicks on the desktop
      // around the cabinet shouldn't animate the cap.
      const insideScreen = target.closest('.cabinet-screen-host');
      if (!insideScreen) return;
      // Ignore clicks into text-editing surfaces — typing into a form
      // shouldn't make SELECT pulse on every keystroke / focus click.
      const editable = target.closest(
        'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]',
      );
      if (editable) return;
      setPressed(true);
      setTimeout(() => setPressed(false), 140);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [triggerOnUiClick]);

  useFrame((_, dt) => {
    if (!capRef.current) return;
    const s = yRef.current;
    const target = pressed ? PRESSED : REST;
    // Real arcade buttons: instant SNAP to the bottom on press, a brief
    // hold while the contact closes, then a single decisive return with
    // at most a hair of tactile pop on the way back up.
    //
    // Press = overdamped + very stiff → cap rockets to PRESSED and STAYS
    // there with zero overshoot or bounce.
    // Release = stiffness chosen so the cap returns in ~70ms; damping
    // sits just under critical (2 * sqrt(stiffness) ≈ 49 at stiffness
    // 600) so there's only a whisper of overshoot before it settles —
    // none of the loose "boing" the old undertuned values had.
    const stiffness = pressed ? 2200 : 600;
    const damping   = pressed ? 130  : 42;
    const dtClamped = Math.min(dt, 1 / 30);
    const accel     = (target - s.y) * stiffness - s.vy * damping;
    s.vy += accel * dtClamped;
    s.y  += s.vy  * dtClamped;
    // Hard clamp: never let the cap travel BELOW the pressed depth.
    // The cap face should bottom out flush with the housing collar,
    // not punch through it. Symmetric clamp on top so the release
    // overshoot can't shoot the cap up out of the housing either.
    if (s.y < PRESSED) { s.y = PRESSED; if (s.vy < 0) s.vy = 0; }
    // Tighter ceiling so the release pop is a hint, not a hop.
    const REST_CEILING = REST + 0.0015;
    if (s.y > REST_CEILING) { s.y = REST_CEILING; if (s.vy > 0) s.vy = 0; }
    capRef.current.position.y = s.y;

    // Subtle vertical compression on the cap at the moment of press,
    // springing back to baseline Y=1 when the cap returns. Tighter
    // squish so it adds tactile chunk on press without contributing
    // to the perceived bounce on release.
    if (domeRef.current) {
      const sinkRatio = Math.min(1, Math.abs(s.y) / Math.abs(PRESSED));
      const squish    = pressed ? 1 - sinkRatio * 0.18 : 1 - sinkRatio * 0.04;
      domeRef.current.scale.y = squish;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* CHROME BEZEL RING — the polished steel threaded-nut ring that
          a real Sanwa OBSF screws into. Sits just outside the colored
          housing, flush with the deck. Gives the button real arcade
          weight on the deck. */}
      <mesh position={[0, 0.002, 0]}>
        <cylinderGeometry args={[housingR + 0.010, housingR + 0.010, 0.005, 64]} />
        <meshStandardMaterial
          color={BRAND.chrome}
          metalness={0.96}
          roughness={0.18}
          envMapIntensity={1.4}
        />
      </mesh>
      {/* 1. MOUNTING RING — flat disc flush with the deck, in the
            DARKEST shade of the button color. Reads as a color-matched
            halo around the collar. Slightly clearcoated for a satin
            molded-plastic finish. */}
      <mesh position={[0, 0.004, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[housingR, housingR, 0.008, 64]} />
        <meshPhysicalMaterial
          color={housingCol}
          metalness={0.08}
          roughness={0.52}
          clearcoat={0.5}
          clearcoatRoughness={0.4}
        />
      </mesh>
      {/* Subtle inner shadow ring at the top of the housing where the
          collar drops in — uses an even darker tone of the same hue. */}
      <mesh position={[0, 0.0082, 0]} rotation={[-Math.PI / 2, 0, 0]}>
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
            dome geometry below. Clearcoated for a satin molded look. */}
        <mesh position={[0, 0.007 + collarH / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[collarR, collarR, collarH, 56]} />
          <meshPhysicalMaterial
            color={collarCol}
            metalness={0.04}
            roughness={0.45}
            clearcoat={0.6}
            clearcoatRoughness={0.25}
          />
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
          <meshPhysicalMaterial
            color={color}
            metalness={0.02}
            roughness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            envMapIntensity={1.3}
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

/* ---------- CRT screen surface with embedded React DOM ----------
   Realistic CRT-tube layering, front → back:
     1. FLAT GLASS COVER    — clearcoated physical material; the
                              actual "glass pane" in front of the tube
     2. DUST & SCRATCHES    — micro-imperfections baked into a canvas
                              texture; sells the glass as physical
     3. EDGE INNER-SHADOW   — darkened ring at the bezel boundary,
                              giving the glass real depth/recess
     4. SHEEN HIGHLIGHTS    — top-left primary + diagonal secondary
                              reflections, additive over scene
     5. ANTI-GLARE TINT     — faint cool wash from the coating
     6. SCANLINE OVERLAY    — multiply-blended phosphor tube lines
     7. PHOSPHOR BLUE WASH  — very faint phosphor coating tint
     8. HTML SCENE          — the live emulated game UI
     9. TUBE BACKPLANE      — emissive deep-navy ground glow

   All overlay meshes have depthWrite=false and use additive/multiply
   blending where appropriate so they composite over the live scene
   without z-fighting. */
function CRTScreen({ width, height, position, onHostMount, fullscreen = false }) {
  const scaleX = width  / DIM.screenPx.w;
  const scaleY = height / DIM.screenPx.h;

  // Scanline-only overlay (no corner vignette — the vignette was
  // reading as dark notches at the picture corners). 1px-on /
  // 1px-off horizontal lines for a subtle phosphor-tube feel.
  const overlayTex = useMemo(() => {
    const C = document.createElement('canvas');
    C.width = 512; C.height = 320;
    const g = C.getContext('2d');
    g.clearRect(0, 0, C.width, C.height);
    g.fillStyle = 'rgba(0,0,0,0.14)';
    for (let y = 0; y < C.height; y += 2) {
      g.fillRect(0, y, C.width, 1);
    }
    const t = new THREE.CanvasTexture(C);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }, []);

  // Glass sheen — TWO reflections you'd see on a real CRT under
  // typical room lighting:
  //   1. PRIMARY: large soft elliptical highlight in the upper-left
  //      from the main light source (overhead fluorescent / window).
  //   2. SECONDARY: thin diagonal band across the upper-right
  //      suggesting a second light or curved-glass refraction. Real
  //      arcade glass almost never has a single perfectly clean
  //      reflection — adding the second one makes it read as glass
  //      rather than a printed gradient.
  const sheenTex = useMemo(() => {
    const C = document.createElement('canvas');
    C.width = 1024; C.height = 640;
    const g = C.getContext('2d');
    g.clearRect(0, 0, C.width, C.height);

    // PRIMARY soft highlight, upper-left — CRANKED UP for visibility.
    const cx1 = C.width * 0.28;
    const cy1 = C.height * 0.26;
    const grad1 = g.createRadialGradient(cx1, cy1, 0, cx1, cy1, C.width * 0.55);
    grad1.addColorStop(0,    'rgba(255,255,255,0.85)');
    grad1.addColorStop(0.30, 'rgba(255,255,255,0.35)');
    grad1.addColorStop(0.65, 'rgba(255,255,255,0.10)');
    grad1.addColorStop(1,    'rgba(255,255,255,0)');
    g.fillStyle = grad1;
    g.fillRect(0, 0, C.width, C.height);

    // SECONDARY diagonal sweep across upper portion of glass — also boosted.
    g.save();
    g.translate(C.width * 0.62, C.height * 0.16);
    g.rotate(-0.45); // ~ -26°
    const bandW = C.width * 1.1;
    const bandH = C.height * 0.22;
    const grad2 = g.createLinearGradient(0, 0, 0, bandH);
    grad2.addColorStop(0,    'rgba(255,255,255,0)');
    grad2.addColorStop(0.5,  'rgba(255,255,255,0.45)');
    grad2.addColorStop(1,    'rgba(255,255,255,0)');
    g.fillStyle = grad2;
    g.fillRect(-bandW * 0.2, 0, bandW, bandH);
    g.restore();

    // TERTIARY soft glow lower-right — second light source, sells curved glass.
    const cx3 = C.width * 0.78;
    const cy3 = C.height * 0.72;
    const grad3 = g.createRadialGradient(cx3, cy3, 0, cx3, cy3, C.width * 0.30);
    grad3.addColorStop(0,    'rgba(255,255,255,0.25)');
    grad3.addColorStop(0.5,  'rgba(255,255,255,0.06)');
    grad3.addColorStop(1,    'rgba(255,255,255,0)');
    g.fillStyle = grad3;
    g.fillRect(0, 0, C.width, C.height);

    const t = new THREE.CanvasTexture(C);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }, []);

  // Edge inner-shadow — a soft dark ring along the picture's inner
  // edge, where the glass meets the bezel cutout. This is what
  // makes the screen read as RECESSED behind glass instead of
  // pasted onto a panel. Painted with an inverted radial vignette
  // that only darkens the outer 18% of the picture.
  const innerShadowTex = useMemo(() => {
    const C = document.createElement('canvas');
    C.width = 1024; C.height = 640;
    const g = C.getContext('2d');
    g.clearRect(0, 0, C.width, C.height);
    const grad = g.createRadialGradient(
      C.width / 2, C.height / 2, C.width * 0.22,
      C.width / 2, C.height / 2, C.width * 0.62
    );
    grad.addColorStop(0,    'rgba(0,0,0,0)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.40)');
    grad.addColorStop(1,    'rgba(0,0,0,0.95)');
    g.fillStyle = grad;
    g.fillRect(0, 0, C.width, C.height);
    const t = new THREE.CanvasTexture(C);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }, []);

  // Dust & micro-scratches — baked into a canvas texture. Three
  // ingredients sell "real glass" rather than "clean digital pane":
  //   1. Scattered specks at varying sizes (dust)
  //   2. A few short curved fibers (lint)
  //   3. Faint diagonal scratch lines (cleaning marks)
  // Kept very low-opacity and additive so it only shows up as a
  // sparkle in highlight areas — never obscures the picture.
  const dustTex = useMemo(() => {
    const C = document.createElement('canvas');
    C.width = 1024; C.height = 640;
    const g = C.getContext('2d');
    g.clearRect(0, 0, C.width, C.height);

    // Deterministic PRNG so the texture is identical each load.
    let seed = 0x9e3779b9;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // 1) DUST SPECKS — way more, way more visible.
    for (let i = 0; i < 650; i++) {
      const x = rand() * C.width;
      const y = rand() * C.height;
      const r = rand() < 0.80 ? rand() * 1.2 + 0.5 : rand() * 2.6 + 1.2;
      const a = rand() * 0.55 + 0.25;
      g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    // 2) LINT FIBERS — more, longer, more visible.
    g.lineCap = 'round';
    for (let i = 0; i < 35; i++) {
      const x = rand() * C.width;
      const y = rand() * C.height;
      const len = rand() * 32 + 14;
      const ang = rand() * Math.PI * 2;
      const cx = x + Math.cos(ang + 0.4) * len * 0.4;
      const cy = y + Math.sin(ang + 0.4) * len * 0.4;
      const ex = x + Math.cos(ang) * len;
      const ey = y + Math.sin(ang) * len;
      g.strokeStyle = `rgba(255,255,255,${(rand() * 0.35 + 0.20).toFixed(3)})`;
      g.lineWidth = rand() * 1.0 + 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(cx, cy, ex, ey);
      g.stroke();
    }

    // 3) SCRATCHES — more, longer, more visible.
    for (let i = 0; i < 22; i++) {
      const x = rand() * C.width;
      const y = rand() * C.height;
      const len = rand() * 220 + 90;
      // Mostly upper-left to lower-right, with mild variance.
      const ang = (rand() * 0.6 - 0.3) + Math.PI * 0.25;
      g.strokeStyle = `rgba(255,255,255,${(rand() * 0.22 + 0.12).toFixed(3)})`;
      g.lineWidth = rand() * 0.6 + 0.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }

    // 4) FINGERPRINT SMUDGE — soft elliptical haze, lower portion of glass.
    g.save();
    g.translate(C.width * 0.38, C.height * 0.78);
    g.rotate(0.2);
    const smudge = g.createRadialGradient(0, 0, 0, 0, 0, 90);
    smudge.addColorStop(0,    'rgba(255,255,255,0.22)');
    smudge.addColorStop(0.7,  'rgba(255,255,255,0.06)');
    smudge.addColorStop(1,    'rgba(255,255,255,0)');
    g.fillStyle = smudge;
    g.beginPath();
    g.ellipse(0, 0, 90, 55, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    const t = new THREE.CanvasTexture(C);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }, []);

  return (
    <group position={position}>
      {/* Tube backplane — deep emissive navy so dark scenes still
          carry a hint of phosphor afterglow. */}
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
        <div
          className="cabinet-screen-host"
          ref={(el) => onHostMount && onHostMount(el)}
        />
        <div
          className="glass-sheen cabinet-glass-sheen"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: DIM.screenPx.w,
            height: DIM.screenPx.h,
          }}
        />
      </Html>

      {/* Phosphor blue tint */}
      <mesh position={[0, 0, 0.008]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#5e7bff" transparent opacity={0.05} depthWrite={false} />
      </mesh>

      {/* SCANLINES — faint, multiply-blended. No corner vignette
          (was reading as dark notches in the picture corners). */}
      <mesh position={[0, 0, 0.012]} raycast={() => null}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={overlayTex}
          transparent
          opacity={0.30}
          depthWrite={false}
          blending={THREE.MultiplyBlending}
        />
      </mesh>

      {/* ANTI-GLARE COATING — very faint cool wash, the slight
          green/blue tint you see on coated arcade glass when light
          hits it off-axis. Multiplied so it desaturates highlights
          rather than brightening anything. */}
      <mesh position={[0, 0, 0.014]} raycast={() => null}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          color="#cfe2e8"
          transparent
          opacity={0.06}
          depthWrite={false}
          blending={THREE.MultiplyBlending}
        />
      </mesh>

      {/* GLASS REFLECTIONS — CRANKED for visibility on bright scenes.
          Primary upper-left + secondary diagonal sweep + tertiary
          lower-right glow, additive. */}
      <mesh position={[0, 0, 0.016]} raycast={() => null}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={sheenTex}
          transparent
          opacity={1.0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* INNER EDGE SHADOW — pronounced dark ring at the picture's
          outer edge where the glass meets the bezel cutout. Makes
          the screen visibly recessed behind glass. */}
      <mesh position={[0, 0, 0.017]} raycast={() => null}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={innerShadowTex}
          transparent
          opacity={1.0}
          depthWrite={false}
          blending={THREE.MultiplyBlending}
        />
      </mesh>

      {/* DUST, SCRATCHES & FINGERPRINTS — boosted so they're visible
          against bright scene content. */}
      <mesh position={[0, 0, 0.018]} raycast={() => null}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={dustTex}
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* FLAT GLASS COVER — thin clearcoated layer in front of all
          overlays. Gives the screen the wet, polished CRT look and
          picks up environment reflections subtly without occluding
          the live content beneath. Bumped clearcoat parameters so
          the glass picks up scene lighting more convincingly. */}
      <mesh position={[0, 0, 0.020]} raycast={() => null}>
        <planeGeometry args={[width, height]} />
        <meshPhysicalMaterial
          color="#ffffff"
          transparent
          opacity={0.04}
          roughness={0.05}
          metalness={0.0}
          clearcoat={1.0}
          clearcoatRoughness={0.04}
          reflectivity={0.5}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/* ---------- Real 3D convex CRT glass dome ----------
   A physically bulging glass shell that curves FORWARD toward the
   viewer like the tube glass on a real 80s CRT. Unlike the old flat
   overlay planes, this is genuine geometry: a rounded-rect "pillow"
   whose vertices are displaced along +Z by a smooth dome profile, so
   the curvature is real — it reads as 3D from every camera angle and
   bends the environment reflections across the bulge the way curved
   glass does.

   LAYERING NOTE: the live picture is DOM (drei <Html transform>),
   which always composites OVER the WebGL canvas. So the glass's central
   reflection sits behind the opaque picture and isn't drawn there —
   exactly like looking straight through clear glass at the apex, where
   real tube glass distorts least. What the dome DOES contribute in 3D
   is the curved, reflective glass SHOULDER wrapping the picture and the
   proud, bulging silhouette standing off the bezel. The soft apex
   highlight over the picture itself is still painted by the CSS
   .cabinet-glass-sheen layer (kept aligned with this dome's apex).     */
function CRTGlassDome({ width, height, bulge = 0.075, position }) {
  // Displace a fine plane into a separable "pillow": broad and flat
  // across the middle (like a real CRT face) then rolling off to zero
  // at all four edges. Built once per size via useMemo.
  const geom = useMemo(() => {
    const SEG = 72;
    const g = new THREE.PlaneGeometry(width, height, SEG, SEG);
    const pos = g.attributes.position;
    const hw = width / 2;
    const hh = height / 2;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i) / hw;   // -1..1 across width
      const ny = pos.getY(i) / hh;   // -1..1 across height
      // 2.4 exponent → flat plateau in the center, curved shoulders.
      const fx = 1 - Math.pow(Math.min(1, Math.abs(nx)), 2.4);
      const fy = 1 - Math.pow(Math.min(1, Math.abs(ny)), 2.4);
      pos.setZ(i, bulge * fx * fy);
    }
    g.computeVertexNormals();
    return g;
  }, [width, height, bulge]);

  // Thin contour curve of the dome's outer edge → a glass rim bead that
  // catches a bright specular line where the bulge meets the bezel,
  // selling the "thick cast glass" edge real tubes have.
  return (
    <group position={position}>
      {/* The convex glass shell itself. clearcoat + high envMapIntensity
          make the warehouse environment streak across the curve; the low
          base opacity keeps the picture readable through the apex. */}
      <mesh geometry={geom} raycast={() => null}>
        <meshPhysicalMaterial
          color="#e2edf8"
          transparent
          opacity={0.16}
          roughness={0.035}
          metalness={0.0}
          clearcoat={1.0}
          clearcoatRoughness={0.03}
          reflectivity={0.65}
          ior={1.52}
          envMapIntensity={2.4}
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </mesh>
      {/* Faint inner tint that follows the same bulge, a hair behind the
          shell — gives the glass body some volume / green-glass depth
          without washing out the picture. */}
      <mesh geometry={geom} position={[0, 0, -0.006]} raycast={() => null}>
        <meshBasicMaterial
          color="#9fd0c4"
          transparent
          opacity={0.05}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

/* ---------- Rounded-rectangle corner mask ----------
   A flat quad with a baked alpha texture: an opaque bezel-colored
   frame surrounding a fully-transparent rounded-rectangle window.
   Used in front of the rectangular CRT picture to cover the sharp
   corners that poke past the bezel's chrome trim curve. */
function RoundedRectMask({ outerW, outerH, innerW, innerH, radius, color, position }) {
  const tex = useMemo(() => {
    const PX = 1024;
    const aspect = outerH / outerW;
    const C = document.createElement('canvas');
    C.width = PX;
    C.height = Math.round(PX * aspect);
    const g = C.getContext('2d');
    // 1) Fill the whole canvas with opaque white (color comes from material).
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, C.width, C.height);
    // 2) Punch out the rounded-rect interior so the picture shows through.
    g.globalCompositeOperation = 'destination-out';
    const innerPxW = (innerW / outerW) * C.width;
    const innerPxH = (innerH / outerH) * C.height;
    const rPx = (radius / outerW) * C.width;
    const x = (C.width  - innerPxW) / 2;
    const y = (C.height - innerPxH) / 2;
    g.beginPath();
    g.moveTo(x + rPx, y);
    g.lineTo(x + innerPxW - rPx, y);
    g.quadraticCurveTo(x + innerPxW, y, x + innerPxW, y + rPx);
    g.lineTo(x + innerPxW, y + innerPxH - rPx);
    g.quadraticCurveTo(x + innerPxW, y + innerPxH, x + innerPxW - rPx, y + innerPxH);
    g.lineTo(x + rPx, y + innerPxH);
    g.quadraticCurveTo(x, y + innerPxH, x, y + innerPxH - rPx);
    g.lineTo(x, y + rPx);
    g.quadraticCurveTo(x, y, x + rPx, y);
    g.closePath();
    g.fillStyle = '#000';
    g.fill();
    g.globalCompositeOperation = 'source-over';
    const t = new THREE.CanvasTexture(C);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }, [outerW, outerH, innerW, innerH, radius]);
  return (
    <mesh position={position} raycast={() => null}>
      <planeGeometry args={[outerW, outerH]} />
      <meshBasicMaterial map={tex} color={color} transparent depthWrite={false} />
    </mesh>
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
  // World-space Z of the marquee's forward face. The cabinet body
  // extrude has a bevelThickness/bevelSize of 0.07, which pushes the
  // visible front face forward by 0.07 from the raw profile. So the
  // marquee front sits at depth/2 + oh + 0.07. We park our art a
  // touch in front of that so it isn't occluded by the body.
  const frontZ = depth / 2 + oh + 0.085;

  // ---- Speaker grilles ----
  // Speakers now live on the UNDERSIDE of the marquee overhang (the
  // hood shelf between the body's front face and the marquee's
  // forward-projected front face). This is exactly where real
  // 80s cabinets (Defender, Asteroids) tucked their speakers, and
  // it frees up the marquee face for the RIVARONI artwork to span
  // edge-to-edge.
  const speakerR = Math.min(oh * 0.42, width * 0.05);
  const speakerOffsetX = width / 2 - speakerR - 0.16;
  // Drilled hole pattern for the grille (procedural concentric rings).
  const grillRings = useMemo(() => {
    const rings = [];
    const ringCount = 4;
    for (let r = 1; r <= ringCount; r++) {
      const radius = (r / ringCount) * 0.78;
      const holeCount = Math.max(6, r * 6);
      for (let h = 0; h < holeCount; h++) {
        const a = (h / holeCount) * Math.PI * 2 + r * 0.13;
        rings.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
      }
    }
    return rings;
  }, []);

  // Lamp area now spans almost the full marquee width — speakers are
  // gone from this face, so the RIVARONI artwork can dominate edge to
  // edge as the user requested.
  const lampW = width - 0.18;
  const lampH = height - 0.20;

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
      {/* Backlit marquee artwork — full edge-to-edge now. */}
      <mesh position={[0, 0.005, frontZ + 0.002]}>
        <planeGeometry args={[lampW, lampH]} />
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
      {/* Top light-leak strip only — the bottom strip was reading as
          a bright cream line bleeding under the marquee onto the
          hood/screen area. */}
      <mesh position={[0, lampH / 2 - 0.008, frontZ + 0.004]}>
        <planeGeometry args={[lampW - 0.02, 0.012]} />
        <meshStandardMaterial color={BRAND.brandLite} emissive={BRAND.brand} emissiveIntensity={0.6} toneMapped={false} />
      </mesh>

      {/* ===== CREAM LED FRAME AROUND THE MARQUEE FRONT FACE =====
          Four cream tubes wrapping the marquee's printed rectangle —
          top, bottom, left, right. Matches the cream T-mold outline on
          the cabinet silhouette and frames the lit artwork like a
          glowing picture frame, the way real arcade marquees were
          edge-lit. */}
      {(() => {
        const frameW = width - 0.06;   // a hair larger than the lit area
        const frameH = height - 0.04;
        const tubeR  = 0.018;
        const frameZ = frontZ + 0.012;  // sits proud of the marquee plane
        // Each tube gets its OWN animated material instance so the ref
        // inside GlowingMarqueeFrameMaterial attaches per-mesh. All four
        // instances read from the same time-based sampleTrimColor()
        // helper, so they stay perfectly in sync with each other AND
        // with the side silhouette trim.
        return (
          <>
            {/* TOP */}
            <mesh position={[0,  frameH / 2, frameZ]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[tubeR, tubeR, frameW, 12]} />
              <GlowingMarqueeFrameMaterial />
            </mesh>
            {/* BOTTOM */}
            <mesh position={[0, -frameH / 2, frameZ]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[tubeR, tubeR, frameW, 12]} />
              <GlowingMarqueeFrameMaterial />
            </mesh>
            {/* LEFT */}
            <mesh position={[-frameW / 2, 0, frameZ]}>
              <cylinderGeometry args={[tubeR, tubeR, frameH, 12]} />
              <GlowingMarqueeFrameMaterial />
            </mesh>
            {/* RIGHT */}
            <mesh position={[ frameW / 2, 0, frameZ]}>
              <cylinderGeometry args={[tubeR, tubeR, frameH, 12]} />
              <GlowingMarqueeFrameMaterial />
            </mesh>
          </>
        );
      })()}

      {/* ===== SPEAKER GRILLES — UNDERSIDE OF THE MARQUEE OVERHANG =====
          The hood underside lives at world Y = (yPos - height/2)
          (the bottom of the marquee), spanning Z from depth/2 (body
          front) out to depth/2 + oh (marquee front). We center the
          speakers in the middle of that hood shelf and rotate them
          flat (-X axis) so the perforated face points DOWN, exactly
          as on Defender/Asteroids cabinets. */}
      {[-1, 1].map((side) => (
        <group
          key={`speaker-${side}`}
          position={[side * speakerOffsetX, -height / 2 - 0.005, depth / 2 + oh * 0.55]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          {/* Outer chrome bezel ring */}
          <mesh>
            <ringGeometry args={[speakerR * 0.92, speakerR * 1.10, 48]} />
            <meshStandardMaterial
              color={BRAND.chrome}
              metalness={0.92}
              roughness={0.25}
              emissive={BRAND.brand}
              emissiveIntensity={0.4}
            />
          </mesh>
          {/* Black grille backing (recessed look) */}
          <mesh position={[0, 0, -0.002]}>
            <circleGeometry args={[speakerR * 0.92, 48]} />
            <meshStandardMaterial color="#0a0d18" metalness={0.4} roughness={0.65} />
          </mesh>
          {/* Drilled holes — light brand-blue dots arranged in concentric
              rings to read as the perforated metal grille on real cabs. */}
          {grillRings.map((h, i) => (
            <mesh key={`hole-${side}-${i}`} position={[h.x * speakerR, h.y * speakerR, 0.001]}>
              <circleGeometry args={[speakerR * 0.045, 10]} />
              <meshStandardMaterial
                color={BRAND.brandDeep}
                emissive={BRAND.brand}
                emissiveIntensity={0.30}
                metalness={0.7}
                roughness={0.35}
              />
            </mesh>
          ))}
          {/* Central screw cap */}
          <mesh position={[0, 0, 0.004]}>
            <circleGeometry args={[speakerR * 0.10, 16]} />
            <meshStandardMaterial color={BRAND.chromeDk} metalness={0.95} roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* (Marquee downlight removed — was producing a visible bright
          blob on the body just under the marquee. The scene's
          ambient + directional rig already lights the area cleanly.) */}
    </group>
  );
}

/* =========================================================
   SIDE CHASE LIGHTS — real 3D bulbs marching around the
   cabinet's silhouette on both side faces. Resamples the
   given (z, y) silhouette points to evenly-spaced positions
   so bulbs don't bunch on curved sections, then animates the
   on/off state with the same phase formula as the marquee
   chase lights for a fully-synchronized lighting rig.
   ========================================================= */
/* =========================================================
   GLOWING EDGE TRIM — cream silhouette tube whose color
   cycles randomly through the brand palette and pulses in
   intensity, so the trim itself reads as the animated
   "light strip" of the cabinet. Both left and right trims
   share the same time-based color sequence so the two sides
   stay coherent (both glowing the same color at any moment)
   while the random palette walk keeps the look vibrant.
   ========================================================= */
// Palette the trim cycles through — restrained to just white and
// cornflower blue so the lighting reads as a clean, branded glow
// rather than a multi-color rainbow. The smoothstep ease in
// sampleTrimColor() blends gently between the two for a quiet
// breathing back-and-forth.
const TRIM_PALETTE = [
  '#f4f8ff',  // near-white (slight cool tint so it blends cleanly into blue)
  '#82A6D6',  // brand — cornflower blue
];
// Pre-parsed THREE.Colors so we don't allocate every frame.
const TRIM_PALETTE_COLORS = TRIM_PALETTE.map((hex) => new THREE.Color(hex));

// Shared color-cycle settings — every glowing trim on the cabinet
// (side silhouette + marquee frame) reads from the SAME time-based
// formula so all the lit elements move through the palette in lockstep.
const TRIM_COLOR_HOLD = 6.0;  // seconds each color holds before drifting

// Mutates `outColor` in place to the current cycle color at time `t`.
// Returns the same color so callers can chain.
function sampleTrimColor(t, outColor, scratchA, scratchB) {
  const idxF = t / TRIM_COLOR_HOLD;
  const idxA = Math.floor(idxF) % TRIM_PALETTE_COLORS.length;
  const idxB = (idxA + 1) % TRIM_PALETTE_COLORS.length;
  const raw = idxF - Math.floor(idxF);
  const blend = raw * raw * (3 - 2 * raw);  // smoothstep
  scratchA.copy(TRIM_PALETTE_COLORS[idxA]);
  scratchB.copy(TRIM_PALETTE_COLORS[idxB]);
  outColor.copy(scratchA).lerp(scratchB, blend);
  return outColor;
}

function GlowingEdgeTrim({ curve }) {
  const matRef = useRef();
  // Scratch colors reused each frame — avoid GC churn.
  const cA = useRef(new THREE.Color());
  const cB = useRef(new THREE.Color());
  const cOut = useRef(new THREE.Color());

  useFrame((state) => {
    const m = matRef.current;
    if (!m) return;
    const t = state.clock.elapsedTime;

    // ---- COLOR CYCLE ---------------------------------------------------
    // Shared time-based palette walk — see sampleTrimColor() above. The
    // marquee frame uses the SAME helper, so the silhouette trim and the
    // marquee frame always glow the same color at the same moment.
    sampleTrimColor(t, cOut.current, cA.current, cB.current);
    m.color.copy(cOut.current);
    m.emissive.copy(cOut.current);

    // ---- INTENSITY PULSE ----------------------------------------------
    // Two overlapping sines at different rates produce a non-repeating
    // shimmer — the trim breathes plus has small irregular twinkles on
    // top, more vibrant than a single sine pulse.
    const slow = Math.sin(t * 2.2);
    const fast = Math.sin(t * 6.7 + 1.3);
    const pulse = 1.0 + slow * 0.15 + fast * 0.08;
    m.emissiveIntensity = 3.4 * pulse;
  });

  return (
    <mesh castShadow={false} receiveShadow={false}>
      <tubeGeometry args={[curve, 220, 0.022, 12, true]} />
      <meshStandardMaterial
        ref={matRef}
        color={'#B4D0F0'}
        emissive={'#B4D0F0'}
        emissiveIntensity={3.4}
        metalness={0.05}
        roughness={0.35}
        toneMapped={false}
      />
    </mesh>
  );
}

/* =========================================================
   TRIM SNAKE — a single bright glowing segment that slides
   continuously around the cream silhouette trim, like a
   snake of light chasing its tail. Built by sampling a
   SHORT arc of the curve every frame (length = SNAKE_LEN
   in u-space, 0..1) and re-generating a small TubeGeometry
   from those points, positioned slightly outside the trim
   so the snake sits proud of the cream tube instead of
   z-fighting with it.
   ========================================================= */
function TrimSnake({ curve, speed = 0.08, snakeLen = 0.08, color = '#fff2a0' }) {
  const meshRef = useRef();
  const matRef = useRef();
  // Number of points along the snake — more = smoother bend through
  // the silhouette's curves (hood, deck bullnose, top-back chamfer).
  const SAMPLES = 24;

  // Rebuild the snake's tube each frame at a new starting u so the
  // bright band slides around the loop. We dispose the old geometry
  // to avoid leaking GPU buffers.
  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    const startU = (t * speed) % 1;

    // Sample SAMPLES+1 points along the curve from startU to
    // startU + snakeLen, wrapping past 1.0 cleanly.
    const pts = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const u = (startU + (i / SAMPLES) * snakeLen) % 1;
      pts.push(curve.getPointAt(u));
    }
    const subCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0);
    const newGeom = new THREE.TubeGeometry(subCurve, SAMPLES, 0.028, 10, false);

    if (mesh.geometry) mesh.geometry.dispose();
    mesh.geometry = newGeom;

    // Gentle pulse on the snake's brightness so it shimmers as it
    // travels — sells the "live" arcade-lighting feel.
    const m = matRef.current;
    if (m) {
      const pulse = 1.0 + Math.sin(t * 6) * 0.15;
      m.emissiveIntensity = 4.5 * pulse;
    }
  });

  return (
    <mesh ref={meshRef} castShadow={false} receiveShadow={false}>
      {/* Placeholder geometry — will be replaced on the first frame. */}
      <bufferGeometry />
      <meshStandardMaterial
        ref={matRef}
        color={color}
        emissive={color}
        emissiveIntensity={4.5}
        metalness={0.0}
        roughness={0.3}
        toneMapped={false}
      />
    </mesh>
  );
}

function TrimChaseLights({ curve, count = 64, speed = 0.06, color = '#fff2b0' }) {
  // Precompute base positions along the curve at uniformly spaced u values.
  const positions = useMemo(() => {
    const out = [];
    for (let i = 0; i < count; i++) {
      const u = i / count;
      const p = curve.getPointAt(u);
      out.push([p.x, p.y, p.z]);
    }
    return out;
  }, [curve, count]);

  const bulbMatRefs = useRef([]);
  const haloMatRefs = useRef([]);

  // Marching chase: at any moment ~1 in every 4 bulbs is fully bright
  // and the rest are dim, with the bright "head" sliding around the
  // loop. We compute brightness from the bulb's normalized position
  // around the loop relative to a time-driven phase, with a soft
  // falloff so the leading and trailing bulbs glow at half-strength
  // (gives the chase a comet-tail look instead of harsh on/off).
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const phase = (t * speed) % 1;        // 0..1 around the loop
    const groupSize = 4;                  // every 4th bulb is "on"
    for (let i = 0; i < count; i++) {
      const u = i / count;
      // Distance from this bulb to the nearest "on" slot, in u-space.
      // We compute how far this bulb's u is from any multiple of
      // (1/groupSize) offset by phase. Smallest such distance.
      const slot = ((u - phase) * groupSize) % 1;
      const d = Math.min(slot < 0 ? slot + 1 : slot, 1 - (slot < 0 ? slot + 1 : slot));
      // d is 0..0.5; bulbs near d=0 are brightest, falling off softly.
      const brightness = Math.max(0, 1 - d * 6);  // sharp peak, soft tail
      const on = brightness > 0.02;
      const bulb = bulbMatRefs.current[i];
      const halo = haloMatRefs.current[i];
      if (bulb) {
        bulb.emissiveIntensity = 0.25 + brightness * 4.0;
      }
      if (halo) {
        halo.opacity = brightness * 0.85;
      }
    }
  });

  // Soft round sprite for the halo glow around each bright bulb.
  const haloTexture = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0,   'rgba(255,245,180,1)');
    g.addColorStop(0.4, 'rgba(255,225,110,0.55)');
    g.addColorStop(1,   'rgba(255,210,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Shared sphere geometry — small enough to read as "bulb on trim"
  // without overwhelming the cream tube itself.
  const bulbGeom = useMemo(() => new THREE.SphereGeometry(0.028, 10, 10), []);

  return (
    <group>
      {positions.map((p, i) => (
        <group key={`trim-bulb-${i}`} position={p}>
          <mesh geometry={bulbGeom}>
            <meshStandardMaterial
              ref={(m) => { if (m) bulbMatRefs.current[i] = m; }}
              color={color}
              emissive={color}
              emissiveIntensity={0.25}
              metalness={0.1}
              roughness={0.35}
              toneMapped={false}
            />
          </mesh>
          <sprite scale={[0.18, 0.18, 0.18]}>
            <spriteMaterial
              ref={(m) => { if (m) haloMatRefs.current[i] = m; }}
              map={haloTexture}
              transparent
              opacity={0}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </group>
      ))}
    </group>
  );
}

/* =========================================================
   GLOWING MARQUEE FRAME — the four cream tubes wrapping the
   marquee's printed artwork share the same color-cycle and
   pulse formula as the silhouette trim, so the marquee frame
   and the side trim always glow the same color in lockstep.
   Used in place of the static <meshStandardMaterial> the four
   tubes previously shared. The component just renders a
   <meshStandardMaterial> with an animated ref attached.
   ========================================================= */
function GlowingMarqueeFrameMaterial() {
  const matRef = useRef();
  const cA = useRef(new THREE.Color());
  const cB = useRef(new THREE.Color());
  const cOut = useRef(new THREE.Color());

  useFrame((state) => {
    const m = matRef.current;
    if (!m) return;
    const t = state.clock.elapsedTime;
    sampleTrimColor(t, cOut.current, cA.current, cB.current);
    m.color.copy(cOut.current);
    m.emissive.copy(cOut.current);
    // Match the side trim's twin-sine shimmer so the marquee frame
    // breathes in time with the silhouette outline.
    const slow = Math.sin(t * 2.2);
    const fast = Math.sin(t * 6.7 + 1.3);
    const pulse = 1.0 + slow * 0.15 + fast * 0.08;
    m.emissiveIntensity = 2.6 * pulse;
  });

  return (
    <meshStandardMaterial
      ref={matRef}
      color={'#B4D0F0'}
      emissive={'#B4D0F0'}
      emissiveIntensity={2.6}
      metalness={0.05}
      roughness={0.4}
      toneMapped={false}
    />
  );
}

function SideChaseLights({ edgePoints, sideRimX }) {
  // Resample the silhouette to evenly-spaced positions along its arc,
  // then SHRINK the loop inward (toward the centroid) so the bulbs sit
  // clearly inside the cabinet's side face instead of hugging the outer
  // edge. The inset is large (~0.55 world units) so the chase ring is
  // pulled well INSIDE the silhouette \u2014 important from a 3/4 viewing
  // angle, where bulbs riding the front edge of the side panel would
  // otherwise visually overlap the screen/marquee frames on the front
  // face and read as misaligned. Pulling them deep inside the silhouette
  // keeps them unambiguously decorative trim on the painted side panel.
  const sampled = useMemo(() => {
    // Perpendicular distance from the white trim curve, in world units.
    // Bulbs sit PARALLEL to the trim at this fixed offset (like an LED
    // strip mounted just inside the T-mold edge), instead of being
    // pulled toward the centroid which distorted the shape unevenly.
    const OFFSET = 0.10;
    const n = edgePoints.length;
    let total = 0;
    const segLens = [];
    for (let i = 0; i < n; i++) {
      const a = edgePoints[i];
      const b = edgePoints[(i + 1) % n];
      const dz = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dz, dy);
      segLens.push(len);
      total += len;
    }
    // Polygon signed area decides which side of each edge is "inside"
    // the silhouette, so the inward normal points correctly regardless
    // of vertex winding order.
    let signedArea = 0;
    for (let i = 0; i < n; i++) {
      const a = edgePoints[i];
      const b = edgePoints[(i + 1) % n];
      signedArea += (a.x * b.y) - (b.x * a.y);
    }
    const normalSign = signedArea > 0 ? 1 : -1;

    // Target ~0.18 world units between bulbs (matches marquee density).
    const SPACING = 0.18;
    const count = Math.max(24, Math.round(total / SPACING));
    const step = total / count;

    const out = [];
    for (let i = 0; i < count; i++) {
      let remaining = i * step;
      let s = 0;
      while (s < n && remaining > segLens[s]) {
        remaining -= segLens[s];
        s++;
      }
      if (s >= n) s = n - 1;
      const a = edgePoints[s];
      const b = edgePoints[(s + 1) % n];
      const tt = segLens[s] > 0 ? remaining / segLens[s] : 0;
      const z = a.x + (b.x - a.x) * tt;
      const y = a.y + (b.y - a.y) * tt;
      // Offset along the LOCAL inward normal (perpendicular to the edge
      // tangent), so the bulb sits a uniform distance inside the trim.
      const tz = b.x - a.x;
      const ty = b.y - a.y;
      const tLen = Math.hypot(tz, ty) || 1;
      const nz = (-ty / tLen) * normalSign;
      const ny = ( tz / tLen) * normalSign;
      const zIn = z + nz * OFFSET;
      const yIn = y + ny * OFFSET;
      out.push({ y: yIn, z: zIn });
    }
    return out;
  }, [edgePoints]);

  // Refs for every bulb material so useFrame can mutate emissiveIntensity
  // and color without re-rendering the React tree (way cheaper than
  // setState every frame).
  const bulbMatRefs = useRef([]);
  const haloMatRefs = useRef([]);

  // Animate: every 3rd bulb is "on" at any moment, marching at 6 bulbs/sec
  // (same formula as drawMarqueeFrame so the side and marquee chase lights
  // visually synchronize). We iterate over BOTH sides — bulbs for side 0
  // (left) occupy indices [0, sampled.length) and side 1 (right) occupy
  // [sampled.length, 2 * sampled.length). The phase wraps per-side using
  // `(i % sampled.length + phase) % cycle` so both sides chase in step.
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const phase = Math.floor(t * 6);
    const cycle = 3;
    const perSide = sampled.length;
    const totalBulbs = perSide * 2;
    for (let k = 0; k < totalBulbs; k++) {
      const i = k % perSide;
      const on = ((i + phase) % cycle) === 0;
      const bulb = bulbMatRefs.current[k];
      const halo = haloMatRefs.current[k];
      if (bulb) {
        bulb.emissiveIntensity = on ? 2.6 : 0.05;
        bulb.color.set(on ? '#fff5b8' : '#3a2f12');
        bulb.emissive.set(on ? '#fff0a0' : '#1a1408');
      }
      if (halo) {
        halo.opacity = on ? 0.75 : 0.0;
      }
    }
  });

  // Build a soft circular sprite texture once for the bulb halos.
  const haloTexture = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0,   'rgba(255,240,160,1)');
    g.addColorStop(0.4, 'rgba(255,220,90,0.5)');
    g.addColorStop(1,   'rgba(255,200,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Bulb sphere geometry shared by every bulb (perf — one buffer for all).
  const bulbGeom = useMemo(() => new THREE.SphereGeometry(0.04, 10, 10), []);

  // Render two mirrored arrays of bulbs: one on each side of the cabinet.
  // We want each bulb to poke HALFWAY OUT of the painted side face — like
  // a real marquee light socket where the bulb's inner half is buried in
  // the panel and the outer half is exposed. The cabinet has a 0.07
  // bevel, so the visible side surface extends to x = ±(W/2 + 0.07), and
  // sideRimX = W/2 + 0.078 (the cream trim sits 0.008 past the bevel).
  // Bulb radius is 0.04. Placing the bulb center AT the bevel rim
  // (x = ±sideRimX - 0.008 ≈ ±(W/2 + 0.07)) means half the sphere is
  // inside the panel and half is sticking out — the classic socketed
  // marquee-bulb look. Add a tiny extra push outward (0.01) so the
  // halo sprite isn't z-fighting with the panel surface.
  const bulbX = (sideRimX - 0.008) + 0.01;
  const sides = [
    { x: -bulbX, sideIdx: 0 },
    { x:  bulbX, sideIdx: 1 },
  ];

  return (
    <group>
      {sides.map(({ x, sideIdx }) => (
        <group key={`chase-side-${sideIdx}`}>
          {sampled.map((p, i) => {
            const matIdx = sideIdx * sampled.length + i;
            return (
              <group key={`bulb-${sideIdx}-${i}`} position={[x, p.y, p.z]}>
                {/* The bulb itself — small emissive sphere */}
                <mesh geometry={bulbGeom}>
                  <meshStandardMaterial
                    ref={(m) => { if (m) bulbMatRefs.current[matIdx] = m; }}
                    color={'#3a2f12'}
                    emissive={'#1a1408'}
                    emissiveIntensity={0.05}
                    roughness={0.3}
                    metalness={0.1}
                    toneMapped={false}
                  />
                </mesh>
                {/* Halo sprite — billboarded glow that only shows when ON */}
                <sprite scale={[0.22, 0.22, 0.22]}>
                  <spriteMaterial
                    ref={(m) => { if (m) haloMatRefs.current[matIdx] = m; }}
                    map={haloTexture}
                    transparent
                    opacity={0}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                    toneMapped={false}
                  />
                </sprite>
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}

/* ---------- Cabinet geometry ---------- */
function Cabinet({ onButton, onScreenHostMount, fullscreen = false }) {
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
    // overhang. Larger radius now (0.24) gives a real sculpted feel
    // instead of a sharp lip.
    const r = Math.min(DIM.hoodCurveR, oh, (yTop - yBodyTop) * 0.5);
    const arcSamples = 22;

    // TOP-BACK CORNER CURVE: round off where the marquee's top-back
    // meets the back wall. Real cabinets have a chamfer or routed
    // corner here so the marquee doesn't look like a shoebox.
    const tbR = Math.min(DIM.topBackR, (yTop - yBodyTop) * 0.5, depth * 0.15);
    const tbSamples = 10;

    // ===== INTEGRATED CONTROL PANEL PROFILE =====
    // The control panel is now PART OF THE CABINET BODY EXTRUDE — not
    // a separate slab tacked on the front. The profile sweeps from
    // the front of the body, up and forward to the deck top, then
    // back into the screen housing with a smooth curved transition.
    //
    // Y landmarks for the deck:
    //   yDeckTop   — top surface of the deck (where joystick sits)
    //   yDeckFront — bottom of the deck's leading edge (front face)
    //
    // Z landmarks:
    //   zDeckFront — how far forward the deck projects
    //   zDeckRoot  — where the deck meets the screen housing (curved)
    const deckProj   = DIM.panelProj;          // forward projection of deck
    const deckTopY   = yOffset + baseH + DIM.panelH * 0.5;   // deck top surface height (BACK)
    const deckBotY   = deckTopY - DIM.panelH;                // deck bottom (BACK)
    const zDeckFront = zFrontBody + deckProj;                // front of the deck
    // Slope: front edge of the deck sits LOWER than the back so the deck
    // surface tilts down toward the player (the classic arcade ergonomic).
    const deckSlope    = DIM.deckSlope;
    const deckTopFY    = deckTopY - deckSlope;               // deck top FRONT (lowered)
    const deckBotFY    = deckBotY - deckSlope;               // deck bottom FRONT (lowered)
    // Curve radius for the under-deck → body transition.
    const deckCurveR = 0.16;
    // Curve radius for the back of the deck top into the screen housing.
    const deckBackR  = 0.18;
    const deckSamples = 14;

    // Trace the profile clockwise starting from the bottom-front corner.
    const s = new THREE.Shape();
    s.moveTo(zFrontBody, yBottom);                // bottom-front corner of body

    // ----- Walk up the BASE front face to the underside of the deck -----
    s.lineTo(zFrontBody, deckBotY - deckCurveR);

    // ----- Under-deck SWEEP: quarter-circle from the cabinet body
    //       front out and up to the deck's underside. Arc centered at
    //       (zFrontBody + deckCurveR, deckBotY - deckCurveR). Sweeps
    //       from (zFrontBody, deckBotY - deckCurveR) up to
    //       (zFrontBody + deckCurveR, deckBotY). -----
    {
      const cz = zFrontBody + deckCurveR;
      const cy = deckBotY - deckCurveR;
      for (let i = 1; i <= deckSamples; i++) {
        const t = i / deckSamples;
        const a = (Math.PI / 2) * t;             // 0 → π/2
        const z = cz - Math.cos(a) * deckCurveR; // sweeps forward
        const y = cy + Math.sin(a) * deckCurveR; // sweeps upward
        s.lineTo(z, y);
      }
    }
    // Run forward along the deck's underside to its leading edge — the
    // front edge sits LOWER than the back edge so the deck slopes
    // downward toward the player.
    s.lineTo(zDeckFront - 0.04, deckBotFY);
    // Tiny rounded leading edge — front bullnose (at the lowered front Y)
    s.lineTo(zDeckFront,         deckBotFY + 0.04);
    s.lineTo(zDeckFront,         deckTopFY - 0.04);
    s.lineTo(zDeckFront - 0.04,  deckTopFY);
    // ----- Deck TOP surface, running back toward the screen housing.
    //       This line rises from the lowered front (deckTopFY) up to
    //       the deck-back curve start at the original (un-lowered)
    //       deckTopY, giving the deck top its forward-down slope. -----
    s.lineTo(zFrontBody + deckBackR, deckTopY);
    // ----- Curved sweep from deck top UP into the screen housing front face -----
    for (let i = 1; i <= deckSamples; i++) {
      const t = i / deckSamples;
      const a = (Math.PI / 2) * t;
      const cz = zFrontBody + deckBackR;
      const cy = deckTopY + deckBackR;
      const z  = cz - Math.sin(a) * deckBackR;
      const y  = cy - Math.cos(a) * deckBackR;
      s.lineTo(z, y);
    }
    // Now we're at (zFrontBody, deckTopY + deckBackR) — start of the
    // screen housing's front face. Continue up to the hood curve.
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
    // Round the top-front-to-top edge with a tiny ease (just a single
    // chamfer point so the front-top isn't a perfect 90°).
    s.lineTo(zFrontMarquee - 0.02, yTop + 0.005);
    s.lineTo(zBack + tbR, yTop);                // across the top of the marquee
    // Round the top-back corner with a quarter-circle so the marquee's
    // back-top edge has a soft routed look.
    for (let i = 1; i <= tbSamples; i++) {
      const t = i / tbSamples;
      const a = (Math.PI / 2) * t;
      const cz = zBack + tbR;
      const cy = yTop - tbR;
      const z  = cz - Math.sin(a) * tbR;
      const y  = cy + Math.cos(a) * tbR;
      s.lineTo(z, y);
    }
    s.lineTo(zBack, yBottom);                   // down the back of the cabinet
    s.lineTo(zFrontBody, yBottom);              // back across the bottom
    return s;
  }, [depth, yOffset, baseH, screenH, totalH]);

  // Extrude config: a generous bevel softens all visible edges so the
  // cabinet has the molded, slightly rounded look of a real wooden
  // arcade cabinet with T-molding instead of a flat-faced cardboard
  // cutout. More bevel segments give a much smoother edge highlight
  // when light catches the corners. The extrude depth = cabinet width
  // W so the body has full width when we center it on x=0.
  const cabinetExtrude = useMemo(() => ({
    depth: W,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.07,
    bevelSegments: 6,
    curveSegments: 2,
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
    const r = Math.min(DIM.hoodCurveR, oh, (yTop - yBodyTop) * 0.5);
    const arcSamples = 12;
    const tbR = Math.min(DIM.topBackR, (yTop - yBodyTop) * 0.5, depth * 0.15);
    const tbSamples = 8;
    // Match the integrated control panel in the body shape:
    const deckProj   = DIM.panelProj;
    const deckTopY   = yOffset + baseH + DIM.panelH * 0.5;
    const deckBotY   = deckTopY - DIM.panelH;
    const zDeckFront = zFrontBody + deckProj;
    const deckSlope  = DIM.deckSlope;
    const deckTopFY  = deckTopY - deckSlope;     // lowered FRONT top
    const deckBotFY  = deckBotY - deckSlope;     // lowered FRONT bottom
    const deckCurveR = 0.16;
    const deckBackR  = 0.18;
    const deckSamples = 10;

    const pts = [
      new THREE.Vector2(zFrontBody, yBottom),
      new THREE.Vector2(zFrontBody, deckBotY - deckCurveR),
    ];
    // Under-deck sweep
    {
      const cz = zFrontBody + deckCurveR;
      const cy = deckBotY - deckCurveR;
      for (let i = 1; i <= deckSamples; i++) {
        const t = i / deckSamples;
        const a = (Math.PI / 2) * t;
        const z = cz - Math.cos(a) * deckCurveR;
        const y = cy + Math.sin(a) * deckCurveR;
        pts.push(new THREE.Vector2(z, y));
      }
    }
    pts.push(new THREE.Vector2(zDeckFront - 0.04, deckBotFY));
    pts.push(new THREE.Vector2(zDeckFront,         deckBotFY + 0.04));
    pts.push(new THREE.Vector2(zDeckFront,         deckTopFY - 0.04));
    pts.push(new THREE.Vector2(zDeckFront - 0.04,  deckTopFY));
    pts.push(new THREE.Vector2(zFrontBody + deckBackR, deckTopY));
    // Deck-back sweep up into the screen housing front
    {
      const cz = zFrontBody + deckBackR;
      const cy = deckTopY + deckBackR;
      for (let i = 1; i <= deckSamples; i++) {
        const t = i / deckSamples;
        const a = (Math.PI / 2) * t;
        const z  = cz - Math.sin(a) * deckBackR;
        const y  = cy - Math.cos(a) * deckBackR;
        pts.push(new THREE.Vector2(z, y));
      }
    }
    pts.push(new THREE.Vector2(zFrontBody, yBodyTop - r));
    // Hood transition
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
    // Top-back rounded corner sweep
    for (let i = 1; i <= tbSamples; i++) {
      const t = i / tbSamples;
      const a = (Math.PI / 2) * t;
      const cz = zBack + tbR;
      const cy = yTop - tbR;
      const z  = cz - Math.sin(a) * tbR;
      const y  = cy + Math.cos(a) * tbR;
      pts.push(new THREE.Vector2(z, y));
    }
    pts.push(new THREE.Vector2(zBack, yBottom));
    return pts;
  }, [depth, yOffset, baseH, screenH, totalH]);

  // Build closed 3D curves at left and right side X coordinates for
  // the silhouette highlight tubes. The cabinet body has a bevel of
  // 0.07, so the visible side surface extends to x = ±(W/2 + 0.07).
  // We park the cream tubes a hair OUTSIDE that bevel rim so they sit
  // proud of the cabinet and remain visible from every angle.
  const sideRimX = W / 2 + 0.078;
  const leftEdgeCurve = useMemo(() => {
    const pts = edgePoints.map((p) => new THREE.Vector3(-sideRimX, p.y, p.x));
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.0);
  }, [edgePoints, sideRimX]);
  const rightEdgeCurve = useMemo(() => {
    const pts = edgePoints.map((p) => new THREE.Vector3(sideRimX, p.y, p.x));
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.0);
  }, [edgePoints, sideRimX]);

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
        <meshPhysicalMaterial
          color={BRAND.paint}
          metalness={0.06}
          roughness={0.55}
          clearcoat={0.45}
          clearcoatRoughness={0.35}
          bumpMap={textures.wearBump}
          bumpScale={0.0035}
          envMapIntensity={1.05}
        />
      </mesh>

      {/* ===================== PLINTH / BASE PEDESTAL =====================
          A short, slightly wider box the whole cabinet sits on. Classic
          80s arcade cabinets have this "kick toe" / pedestal — it
          anchors the silhouette and prevents the cabinet from looking
          like it's floating on the floor. Painted darker than the
          body for contrast and to read as a separate molded piece. */}
      {(() => {
        const plinthW = W + DIM.plinthOver * 2;
        const plinthD = depth + DIM.plinthOver * 2;
        const plinthY = yOffset - DIM.plinthH / 2;
        return (
          <>
            <mesh position={[0, plinthY, 0]} castShadow receiveShadow>
              <boxGeometry args={[plinthW, DIM.plinthH, plinthD]} />
              <meshStandardMaterial
                color={BRAND.paintLow}
                metalness={0.18}
                roughness={0.7}
              />
            </mesh>
            {/* Thin chrome shoe-line cap on top edge of the plinth where
                it meets the cabinet body — sells the molded join with a
                quiet metallic accent (no LED noise). */}
            <mesh position={[0, yOffset - 0.008, depth / 2 + DIM.plinthOver - 0.002]}>
              <boxGeometry args={[plinthW + 0.002, 0.012, 0.012]} />
              <meshStandardMaterial
                color={BRAND.chrome}
                emissive={BRAND.brandDeep}
                emissiveIntensity={0.3}
                metalness={0.92}
                roughness={0.3}
              />
            </mesh>
          </>
        );
      })()}

      {/* ===================== CABINET EDGE HIGHLIGHTS =====================
          Cream-colored tubes that trace the cabinet silhouette on both
          the LEFT and RIGHT sides of the cabinet. Each tube is a closed
          CatmullRomCurve3 walking the same profile points used by the
          unified cabinet body (front face → hood step → marquee top →
          back → bottom), so the highlight wraps the entire silhouette
          in one connected line. Slightly emissive so the cream line
          stays visible even on the shaded side facing away from the
          key light. */}
      {/* Single thin cream T-mold-style line wrapping the LEFT and RIGHT
          silhouettes of the cabinet — like the LED rope / T-molding on
          a real retro arcade cabinet. The curve walks the full body
          profile (floor → up the front of the base → under the deck →
          around the deck's leading bullnose → up the deck's back curve
          → up the screen housing → around the hood → up the marquee
          front → across the marquee top → down the back → back to the
          floor), so the line traces EVERY curve in the cabinet's
          silhouette in one continuous loop. */}
      <GlowingEdgeTrim curve={leftEdgeCurve} />
      <GlowingEdgeTrim curve={rightEdgeCurve} />

      {/* CROSS-CONNECTORS REMOVED — these were short horizontal
          blue-cream cylinders joining the left and right silhouette
          loops at each landmark (marquee top, hood lip, deck edges,
          body bottom). Their ends were rendering as visible blue
          protrusions on each side of the cabinet. The
          GlowingEdgeTrim curves above already trace the full
          silhouette on each side, so the cross-bars are not needed
          for the LED-outline read. */}

      {/* (FRONT-FACE CREAM TRIM removed — the single thin cream T-mold
          line above already traces the cabinet silhouette. Adding
          extra vertical/horizontal bars on the front face cluttered
          the look; one clean line is more retro-arcade authentic.) */}

      {/* Painted-finish highlight strip along the top of the base */}
      <mesh position={[0, baseY + baseH * 0.48, depth / 2 + 0.0008]}>
        <planeGeometry args={[W * 0.96, 0.012]} />
        <meshBasicMaterial color={BRAND.brandLite} transparent opacity={0.22} />
      </mesh>

      {/* ===== COIN DOOR — proper 3D recessed metal door ===== */}
      {(() => {
        const doorW = W * 0.50;
        const doorH = baseH * 0.34;
        const doorY = baseY - baseH * 0.05;
        const doorZ = depth / 2 + 0.003;
        return (
          <group position={[0, doorY, doorZ]}>
            {/* Outer dark inset frame (the door surround mortised into body) */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[doorW + 0.04, doorH + 0.04, 0.014]} />
              <meshStandardMaterial color={BRAND.paintLow} metalness={0.3} roughness={0.7} />
            </mesh>
            {/* Brushed metal door face */}
            <mesh position={[0, 0, 0.012]}>
              <boxGeometry args={[doorW, doorH, 0.018]} />
              <meshStandardMaterial
                color={BRAND.chromeDk}
                metalness={0.85}
                roughness={0.38}
              />
            </mesh>
            {/* Two coin slot reject buttons (chrome) */}
            {[-doorW * 0.30, doorW * 0.30].map((cx, i) => (
              <mesh key={`coin-btn-${i}`} position={[cx, doorH * 0.20, 0.024]}>
                <cylinderGeometry args={[doorH * 0.10, doorH * 0.10, 0.012, 24]} />
                <meshStandardMaterial color={BRAND.chrome} metalness={0.95} roughness={0.22} />
              </mesh>
            ))}
            {/* Two coin slots — recessed dark openings */}
            {[-doorW * 0.30, doorW * 0.30].map((cx, i) => (
              <mesh key={`coin-slot-${i}`} position={[cx, doorH * 0.32, 0.025]}>
                <boxGeometry args={[doorW * 0.10, doorH * 0.04, 0.012]} />
                <meshStandardMaterial color="#000" emissive="#020108" emissiveIntensity={0.2} />
              </mesh>
            ))}
            {/* Coin return tray at bottom — wider rectangular slot with depth */}
            <mesh position={[0, -doorH * 0.30, 0.026]}>
              <boxGeometry args={[doorW * 0.50, doorH * 0.18, 0.014]} />
              <meshStandardMaterial color="#08070d" metalness={0.4} roughness={0.85} />
            </mesh>
            {/* Coin return tray inner lip */}
            <mesh position={[0, -doorH * 0.36, 0.032]}>
              <boxGeometry args={[doorW * 0.46, doorH * 0.02, 0.006]} />
              <meshStandardMaterial color={BRAND.chrome} metalness={0.9} roughness={0.3} />
            </mesh>
            {/* Center "INSERT COIN" badge — small brand-blue plate */}
            <mesh position={[0, 0, 0.024]}>
              <boxGeometry args={[doorW * 0.42, doorH * 0.08, 0.004]} />
              <meshStandardMaterial
                color={BRAND.brandDark}
                emissive={BRAND.brand}
                emissiveIntensity={0.45}
                metalness={0.4}
                roughness={0.4}
              />
            </mesh>
            {/* Hinge dots on the left edge */}
            {[-doorH * 0.30, doorH * 0.30].map((hy, i) => (
              <mesh key={`hinge-${i}`} position={[-doorW * 0.48, hy, 0.022]}>
                <cylinderGeometry args={[0.012, 0.012, 0.008, 12]} />
                <meshStandardMaterial color={BRAND.chrome} metalness={0.95} roughness={0.25} />
              </mesh>
            ))}
          </group>
        );
      })()}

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

      {/* ===================== BRAND NAMEPLATE — above coin door =====================
          A short rectangular brushed-metal plate riveted to the body
          between the deck's underside and the coin door, carrying the
          "RIVARONI" wordmark. Real cabinets always have a manufacturer
          plate in this exact spot (Capcom, Atari, Williams). */}
      {(() => {
        const plateW = W * 0.46;
        const plateH = baseH * 0.13;
        const plateY = baseY + baseH * 0.32;
        const plateZ = depth / 2 + 0.004;
        return (
          <group position={[0, plateY, plateZ]}>
            {/* Cream backing — reads as the cabinet's manufacturer cartouche */}
            <mesh>
              <boxGeometry args={[plateW + 0.02, plateH + 0.02, 0.006]} />
              <meshStandardMaterial color={BRAND.brandLite} metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Brushed-metal inner face */}
            <mesh position={[0, 0, 0.005]}>
              <boxGeometry args={[plateW, plateH, 0.006]} />
              <meshStandardMaterial
                color={BRAND.chromeDk}
                metalness={0.92}
                roughness={0.30}
              />
            </mesh>
            {/* Engraved wordmark stripe — emissive navy on the brushed plate */}
            <mesh position={[0, 0, 0.012]}>
              <planeGeometry args={[plateW * 0.86, plateH * 0.42]} />
              <meshStandardMaterial
                color={BRAND.brandDark}
                emissive={BRAND.brand}
                emissiveIntensity={0.7}
                metalness={0.3}
                roughness={0.5}
              />
            </mesh>
            {/* Four corner rivets */}
            {[
              [-plateW * 0.46,  plateH * 0.28],
              [ plateW * 0.46,  plateH * 0.28],
              [-plateW * 0.46, -plateH * 0.28],
              [ plateW * 0.46, -plateH * 0.28],
            ].map(([rx, ry], i) => (
              <mesh key={`nameplate-rv-${i}`} position={[rx, ry, 0.013]}>
                <cylinderGeometry args={[0.009, 0.009, 0.006, 12]} />
                <meshStandardMaterial color={BRAND.chrome} metalness={0.95} roughness={0.22} />
              </mesh>
            ))}
          </group>
        );
      })()}

      {/* ===================== CABINET ID BADGE — small serial plate
          tucked low-left below the kick plate. The kind of little
          maintenance/serial sticker every real arcade cabinet has. */}
      {(() => {
        const badgeW = baseH * 0.30;
        const badgeH = baseH * 0.10;
        const badgeY = baseY - baseH * 0.62;
        const badgeZ = depth / 2 + 0.005;
        const badgeX = -W * 0.36;
        return (
          <group position={[badgeX, badgeY, badgeZ]}>
            <mesh>
              <boxGeometry args={[badgeW, badgeH, 0.005]} />
              <meshStandardMaterial color={BRAND.brandLite} metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, 0.004]}>
              <planeGeometry args={[badgeW * 0.88, badgeH * 0.50]} />
              <meshStandardMaterial color={BRAND.brandDark} emissive={BRAND.brand} emissiveIntensity={0.35} />
            </mesh>
          </group>
        );
      })()}

      {/* ===================== VENT GRILLE — top-back of the marquee
          A row of recessed dark slats on the back of the marquee hood,
          mimicking the thermal vent that real CRT-era cabinets had to
          dump heat from the marquee fluorescent + monitor. */}
      {(() => {
        const ventW = W * 0.55;
        const ventH = marqueeH * 0.18;
        const ventY = yOffset + baseH + screenH + marqueeH * 0.78;
        const ventZ = -depth / 2 - 0.004;
        const slatCount = 9;
        return (
          <group position={[0, ventY, ventZ]} rotation={[0, Math.PI, 0]}>
            <mesh>
              <boxGeometry args={[ventW, ventH, 0.006]} />
              <meshStandardMaterial color={BRAND.paintLow} metalness={0.3} roughness={0.7} />
            </mesh>
            {Array.from({ length: slatCount }).map((_, i) => {
              const slatY = (i - (slatCount - 1) / 2) * (ventH / slatCount);
              return (
                <mesh key={`vent-slat-${i}`} position={[0, slatY, 0.004]}>
                  <boxGeometry args={[ventW * 0.92, ventH / slatCount * 0.55, 0.004]} />
                  <meshStandardMaterial color="#020308" roughness={0.95} metalness={0.0} />
                </mesh>
              );
            })}
          </group>
        );
      })()}

      {/* ===================== SIDE ART (over the unified body) ===================
          The unified extrude mesh already provides the side surface
          in body paint color. We just decal the side artwork on top
          of it, on both sides of the cabinet, covering the body
          portion (base + screen housing). */}
      {/* The side decal uses the SAME cabinetShape as the body, extruded
          as a paper-thin slab so it exactly traces the cabinet silhouette
          (base + screen housing + hood + marquee, with all curves and
          deck projections intact). This guarantees the white panel never
          clips past the cabinet outline and never leaves a gap inside it.
          We render two of them — one hugging each outer side face — and
          shift them OUTSIDE the body's 0.07 bevel so they sit on top of
          the painted cabinet sides without Z-fighting. */}
      {/* Keep BOTH decals at the SAME rotation as the cabinet body
          (-π/2 around Y) so the shape's front/back orientation matches
          on both sides — otherwise the deck protrusion ends up on the
          wrong side of one of the decals. Both extrude in the same
          world direction (toward -X); we just shift the RIGHT decal's
          X position so its outer face lands at +(W/2 + bevel) while the
          LEFT decal's outer face lands at -(W/2 + bevel). */}
      {[1, -1].map((side) => {
        const decalThickness = 0.012;
        const bevel = 0.07;
        // Body face is at x = ±(W/2 + bevel). The slab extrudes from
        // its anchor toward -X by `decalThickness`. Park the LEFT
        // decal at its anchor = outer face position; push the RIGHT
        // decal anchor outward by decalThickness so its OUTER (front)
        // face lands at the same offset from the body.
        const xPos = side > 0
          ? +(W / 2 + bevel) + decalThickness + 0.001
          : -(W / 2 + bevel) - 0.001;
        return (
          <mesh
            key={`sideart-${side}`}
            position={[xPos, 0, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            renderOrder={2}
          >
            <extrudeGeometry args={[cabinetShape, {
              depth: decalThickness,
              bevelEnabled: false,
              curveSegments: 2,
              steps: 1,
            }]} />
            <meshBasicMaterial
              map={textures.sidePanel}
              color={'#ffffff'}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}

      {/* Side chase bulbs removed — the cream silhouette trim itself
          now glows/pulses as the "side light" of the cabinet (see the
          GlowingEdgeTrim component used above for left/right edges). */}

      {/* ===================== T-MOLDING (front edges) =====================
          The body and marquee have offset front faces, so we use two
          stacked CREAM trim cylinders per side: one running the body
          height at the body's front face, one running the marquee
          height at the marquee's forward-projected front face. Cream
          T-molding is the real-world choice for 80s arcade cabinets
          (think Capcom, Williams) and gives the silhouette its iconic
          piped outline against the navy body paint. */}
      {(() => {
        const bodyH = baseH + screenH;
        const bodyCenter = yOffset + bodyH / 2;
        const marqueeCenter = yOffset + bodyH + marqueeH / 2;
        return [W / 2 + 0.01, -W / 2 - 0.01].flatMap((x, i) => [
          <mesh key={`tmol-f-body-${i}`} position={[x, bodyCenter, depth / 2 + 0.005]}>
            <cylinderGeometry args={[0.026, 0.026, bodyH, 14]} />
            <meshStandardMaterial
              color={BRAND.brandLite}
              emissive={BRAND.brandLite}
              emissiveIntensity={0.55}
              roughness={0.32}
              metalness={0.5}
            />
          </mesh>,
          <mesh key={`tmol-f-marq-${i}`} position={[x, marqueeCenter, depth / 2 + DIM.marqueeOH + 0.005]}>
            <cylinderGeometry args={[0.026, 0.026, marqueeH, 14]} />
            <meshStandardMaterial
              color={BRAND.brandLite}
              emissive={BRAND.brandLite}
              emissiveIntensity={0.55}
              roughness={0.32}
              metalness={0.5}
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
          REBUILT to look authentically RECESSED INTO the cabinet, not
          stuck on top of it. The previous bezel was sitting in front of
          the housing face and its tilted top corners punched through
          the body. Now:

            1. A SCREEN-WELL CAVITY is carved into the housing front:
               a dark inset frame + a black box pocket pushed back into
               the body. This gives the eye a deep "hole" to read.
            2. The bezel is SHRUNK (so its tilted corners stay inside
               the cabinet's body footprint) AND pushed BACK so its
               own front face sits at or behind the body's front face.
            3. A chamfered cream MOLDING frames the well opening, the
               kind of routed wood lip that real cabinets had around
               the monitor cutout.                                   */}
      <group position={[0, screenY + 0.10, 0]}>
        {/* --- HOOD COVER PLATE ---
            A wide cabinet-face plate that fills the dark trapezoidal
            area between the marquee bottom and the screen well top.
            Without it, that strip sits in deep shadow under the
            marquee overhang and reads as a "floating black" band
            above the screen. The plate is full-width, lifted up so it
            spans from just above the screen well to just under the
            marquee, and uses an emissive cream tint so it picks up
            ambient light even in shadow. */}
        {(() => {
          const wellH = screenH - 0.74;
          // Fit inside the cabinet body width (was screenW + 0.20, which
          // extended 0.10 past each side as visible blue stubs sticking
          // out of the cabinet's side faces).
          const plateW = screenW - 0.10;
          const plateH = 0.45;
          const plateY = (wellH + 0.30) / 2 + plateH / 2 - 0.02;
          return (
            <mesh position={[0, plateY, depth / 2 + 0.001]}>
              <planeGeometry args={[plateW, plateH]} />
              <meshStandardMaterial
                color={BRAND.brand}
                emissive={BRAND.brandLite}
                emissiveIntensity={0.45}
                metalness={0.3}
                roughness={0.55}
              />
            </mesh>
          );
        })()}

        {/* (Outer wood frame + cream routed molding removed per design —
            no border ring around the screen anymore.) */}

        {/* --- INSTRUCTION CARD STRIP (under-bezel labels) ---
            A long, slim recessed label strip below the screen well —
            the kind of printed instruction strip ("1P START / 2P START
            / COIN") below the monitor on real cabs. Two black plates
            with chrome rivets on each side. */}
        {(() => {
          const wellH = screenH - 0.50;
          const stripY = -(wellH + 0.26) / 2 - 0.10;
          const stripW = screenW - 0.50;
          const stripH = 0.075;
          const z = depth / 2 + 0.014;
          return (
            <group position={[0, stripY, z]}>
              {/* backing plate */}
              <RoundedBox
                args={[stripW, stripH, 0.010]}
                radius={0.012}
                smoothness={4}
              >
                <meshStandardMaterial
                  color="#0a1028"
                  metalness={0.3}
                  roughness={0.7}
                />
              </RoundedBox>
              {/* glowing inner ink layer */}
              <mesh position={[0, 0, 0.007]}>
                <planeGeometry args={[stripW * 0.94, stripH * 0.55]} />
                <meshStandardMaterial
                  color={BRAND.brandDark}
                  emissive={BRAND.brandLite}
                  emissiveIntensity={0.55}
                  metalness={0.35}
                  roughness={0.5}
                />
              </mesh>
              {/* divider ticks */}
              {[-0.32, -0.10, 0.12, 0.34].map((tx, i) => (
                <mesh key={`tick-${i}`} position={[tx * stripW, 0, 0.009]}>
                  <boxGeometry args={[0.005, stripH * 0.5, 0.004]} />
                  <meshStandardMaterial
                    color={BRAND.brandLite}
                    emissive={BRAND.brandLite}
                    emissiveIntensity={0.8}
                  />
                </mesh>
              ))}
              {/* end rivets */}
              <Rivet position={[-stripW / 2 + 0.018, 0, 0.010]} />
              <Rivet position={[ stripW / 2 - 0.018, 0, 0.010]} />
            </group>
          );
        })()}

        {/* (Glowing accent strips + dark recessed cavity removed — the
            cavity was oversized vs the enlarged picture and its top wall
            was the dark "bar" showing above the screen. The screen's own
            black backing (in the tilted assembly below) now provides the
            dark body behind the picture.) */}

        {/* --- TILTED BEZEL + SCREEN ASSEMBLY ---
            Lives INSIDE the recessed cavity. The whole assembly is
            pushed BACK 0.16 so its front face sits flush with the
            body's front face even after the screen-tilt rotation
            swings the top corners forward. The bezel is also
            HORIZONTALLY SHRUNK (margin 0.38 instead of 0.18) so the
            rotated top-left/top-right corners don't poke out beyond
            the cabinet's side walls. */}
        <group position={[0, 0, -0.16]} rotation={[screenTilt, 0, 0]}>
          {/* (Bezel frames removed per design: no outer plastic bezel,
              no middle step, no chrome trim ring, no interior bevel
              highlight, no rivets. The screen now sits in the cabinet
              face with no border ring around it.) */}

          {/* Inner black backing — sized just SMALLER than the live
              picture so the picture fully covers it. This gives the
              screen a solid black body to sit on without poking a dark
              rim (the old "black bar") out above or around the picture. */}
          <mesh position={[0, 0, depth / 2 - screenRecess + 0.025]}>
            <boxGeometry args={[screenW - 0.52, screenH - 0.70, screenRecess]} />
            <meshStandardMaterial
              color="#04030a"
              emissive="#06081a"
              emissiveIntensity={0.4}
              roughness={0.92}
              metalness={0.0}
            />
          </mesh>

          {/* The live CRT screen — now sized to nearly FILL the inner
              pocket, leaving only a thin recessed rim of the dark cavity
              wall around it. The old big inset existed to expose the 3D
              glass-dome shoulder; with the dome gone (the convex/glossy
              look is painted by the CSS .cabinet-glass-sheen layer over
              the picture itself) the picture can grow to dominate the
              cabinet face and kill the surrounding dead space. Aspect
              ratio held at ~1.36 so the authored 1280x800 scene keeps
              its proportions. */}
          <CRTScreen
            width={screenW  - 0.48}
            height={screenH - 0.66}
            position={[0, 0, depth / 2 - screenRecess + 0.140]}
            fullscreen={fullscreen}
            onHostMount={onScreenHostMount}
          />

          {/* (Corner-mask removed — the picture is now inset well inside
              the bezel and the CSS host already rounds the DOM corners,
              so the old alpha-mask frame is redundant and would only add
              a stray dark ring between the picture and the chrome trim.) */}

          {/* (3D convex glass dome removed — the bulging-glass illusion is
              now carried entirely by the CSS reflection layer
              (.cabinet-glass-sheen): a glossy diagonal light-sweep + soft
              top glow + edge falloff painted over the live picture. That
              reads as a curved, reflective CRT face without a separate
              mesh, and is automatically dropped in fullscreen for a clean
              flat picture.) */}

          {/* CRT halo — internal glow */}
          <pointLight
            position={[0, 0, depth / 2 - screenRecess + 0.4]}
            intensity={0.55}
            color="#7ea4ff"
            distance={2.6}
          />
        </group>
      </group>

      {/* (No extra screen-side speakers — the existing speaker grilles
          under the marquee overhang in MarqueeAssembly already cover
          this role. Adding more in the narrow side margins floated
          them off the body silhouette.) */}

      {/* (LED + nameplate removed — read as a stray dark bar at
          some camera angles. The existing brand nameplate above the
          coin door already provides the manufacturer plate detail.) */}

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
      {/* The deck slab itself is now part of the unified cabinet body
          extrude (see cabinetShape above) — no separate slab mesh.
          This group only houses the deck-top decals (CPO graphics,
          chrome mount plates) and the interactive controls (joystick
          + buttons), all positioned on the body's built-in deck top
          surface.

          IMPORTANT: the body extrude has a bevelThickness of 0.07,
          which means the VISIBLE deck top surface sits ~0.07 units
          ABOVE the raw profile's deckTopY. We add that bevel offset
          to the group's Y so the controls sit on the actual visible
          surface, not 7cm below it. */}
      {/* Deck-controls group: parked at the CENTER of the visible deck
          top AND tilted forward by the same angle as the deck surface
          so the chrome mount plates lie FLUSH on the slope (no gap at
          the back, no clipping at the front).

          The deck drops by `deckSlope` over the depth `panelProj`, so
          its surface angle around the X axis is atan(deckSlope/panelProj).
          We apply that positive X-rotation here so the group's local XZ
          plane matches the deck plane. The joystick + buttons inside
          the group are individually back-rotated by the SAME negative
          angle so they still stand straight up vertically (as real
          arcade controls do — the deck is tilted but the joystick
          shaft is perfectly perpendicular to the world ground). */}
      <group
        position={[0,
          // Sit flush on the deck. visible deck surface at mid-slope =
          // deckTopY (back) - deckSlope/2 + bevelLift (~0.07). Previous
          // extra 0.04 clearance was overkill — caused a visible gap.
          // Trimmed to 0.005 so the chrome CPO plate just kisses the
          // deck surface with no clipping and no float.
          yOffset + baseH + DIM.panelH * 0.5 + 0.07 - DIM.deckSlope * .4,
          depth / 2 + panelProj * 0.65]}
        rotation={[Math.atan2(DIM.deckSlope + .05, DIM.panelProj), 0, 0]}
      >

        {/* ----- PRINTED CPO (Control Panel Overlay) -----
            A thin laminated graphic plane sitting just above the deck.
            Wider than the controls but narrower than the deck so the
            navy slab edges show through as a frame. Brand-blue base
            with two horizontal racing stripes and a center logo zone —
            the classic Capcom/Atari deck artwork pattern. */}
        {(() => {
          const cpoW = W - 0.18;
          const cpoD = panelProj * 0.86;
          // CPO sits a hair higher than the bevel rim so it's reliably
          // visible even at the deck's front-most corner.
          const yTop = 0.012;
          return (
            <group position={[0, yTop, 0]}>
              {/* Main printed overlay — brand mid-blue */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[cpoW, cpoD]} />
                <meshStandardMaterial
                  color={BRAND.brand}
                  metalness={0.05}
                  roughness={0.38}
                  emissive={BRAND.brand}
                  emissiveIntensity={0.06}
                />
              </mesh>
              {/* Top racing stripe — brandLite */}
              <mesh position={[0, 0.0015, -cpoD * 0.36]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[cpoW, cpoD * 0.06]} />
                <meshStandardMaterial color={BRAND.brandLite} roughness={0.35} />
              </mesh>
              {/* Bottom racing stripe — brandLite */}
              <mesh position={[0, 0.0015, cpoD * 0.36]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[cpoW, cpoD * 0.06]} />
                <meshStandardMaterial color={BRAND.brandLite} roughness={0.35} />
              </mesh>
              {/* Thin dark accent line below each stripe */}
              <mesh position={[0, 0.002, -cpoD * 0.30]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[cpoW, 0.006]} />
                <meshStandardMaterial color={BRAND.brandDark} roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.002, cpoD * 0.30]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[cpoW, 0.006]} />
                <meshStandardMaterial color={BRAND.brandDark} roughness={0.6} />
              </mesh>
              {/* (Center RIVARONI badge plate + ring removed — left a
                  visible cream square with a dark ring around it on top
                  of the chrome CPO; now the deck reads cleanly.) */}
            </group>
          );
        })()}

        {/* ----- FULL-WIDTH BRUSHED-CHROME CPO PLATE -----
            One continuous chrome plate spanning the entire deck width
            and depth — the classic Capcom-style full Control Panel
            Overlay sheet that ALL the controls bolt through. This
            replaces the two small per-control plates so the joystick
            and buttons share a single unified mounting surface that
            stretches edge-to-edge across the deck. Sits at local
            y=0.005 (tiny lift over the deck to avoid z-fighting). */}
        <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[W - 0.10, panelProj * 0.88]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            metalness={0.85}
            roughness={0.32}
          />
        </mesh>
        {/* Bolts along the perimeter of the full-width CPO plate. Eight
            bolts (four front-row, four back-row) anchor the chrome
            sheet to the deck in the proper arcade hardware pattern. */}
        {(() => {
          const halfW   = (W - 0.10) * 0.5 - 0.05;
          const halfD   = (panelProj * 0.88) * 0.5 - 0.05;
          const xs      = [-halfW, -halfW * 0.34, halfW * 0.34, halfW];
          const zs      = [-halfD, halfD];
          const bolts   = [];
          xs.forEach((bx) => zs.forEach((bz) => bolts.push([bx, bz])));
          return bolts.map(([bx, bz], i) => (
            <mesh key={`cpo-bolt-${i}`} position={[bx, 0.009, bz]} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.008, 12]} />
              <meshStandardMaterial color={BRAND.chromeDk} metalness={0.95} roughness={0.25} />
            </mesh>
          ));
        })()}

        {/* Chrome trim bar capping the deck's TOP-FRONT edge — a thin
            chrome accent that visually separates the printed CPO art
            (set back) from the rounded front bullnose (part of body).
            Gives the deck top a finished, framed look. */}
        {/* Chrome trim bar capping the deck's TOP-FRONT edge — slim
            polished metal accent (not a cream LED). The cream outline
            is reserved for the cabinet's silhouette T-mold only. */}
        <mesh
          position={[0, 0.012, panelProj * 0.5 - 0.045]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.009, 0.009, W - 0.20, 14]} />
          <meshStandardMaterial
            color={BRAND.chrome}
            metalness={0.92}
            roughness={0.26}
          />
        </mesh>

        {/* PLAYER 1 / PLAYER 2 micro-plates above the joystick and the
            button bank — small cream rectangles with engraved navy
            text band. The kind of legend label every multi-player
            cabinet has stamped next to each control cluster. */}
        {[
          { x: -W * 0.27, label: '1P' },
          { x:  W * 0.26, label: '2P' },
        ].map(({ x }, i) => (
          <group
            key={`p-plate-${i}`}
            position={[x, 0.0065, -panelProj * 0.30]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <mesh>
              <planeGeometry args={[0.22, 0.06]} />
              <meshStandardMaterial color={BRAND.brandLite} roughness={0.4} metalness={0.4} />
            </mesh>
            {/* Engraved navy text strip */}
            <mesh position={[0, 0, 0.0005]}>
              <planeGeometry args={[0.18, 0.028]} />
              <meshStandardMaterial color={BRAND.brandDark} emissive={BRAND.brand} emissiveIntensity={0.5} />
            </mesh>
          </group>
        ))}

        {/* (No side chrome piping — the deck's side edges are now
            part of the unified cabinet body extrude, with the same
            bevel as the body, so they read as one molded piece.) */}

        {/* LEFT: real joystick assembly with red ball.
            The parent group is tilted forward to match the deck slope,
            so we back-rotate the joystick by the SAME negative angle
            around X to keep the shaft perfectly vertical in world space
            (exactly like a real arcade — the deck tips, the joystick
            doesn't). The ravioli base lives at local y=0.010 so it
            sits cleanly on the tilted chrome mount plate. */}
        <Joystick
          position={[-W * 0.27, 0.020, 0]}
          rotation={[-Math.atan2(DIM.deckSlope - 0.1, DIM.panelProj), 0, 0]}
          onDirection={(dir) => onButton(dir)}
        />

        {/* RIGHT: two flat-top arcade buttons, diagonally offset.
              - WHITE = SELECT (Enter) — inner / screen-side
              - NAVY  = BACK   (Escape) — outer / front-edge-side
            White sits closer to the screen (further BACK on the deck,
            negative z) and slightly inward; Navy sits closer to the
            cabinet's front edge (further FORWARD, positive z) and
            slightly outward. Same back-rotation trick so the
            cylinders point straight up in world space while their
            retaining rings rest flush against the slanted deck. */}
        <RoundButton
          position={[ W * 0.2, 0.020, -panelProj * 0.08]}
          rotation={[-Math.atan2(DIM.deckSlope - 0.05, DIM.panelProj), 0, 0]}
          color="#f5f6fa"          /* solid arcade-button white */
          onPress={() => onButton('red')}    /* "red" maps to Enter — used here for SELECT */
          triggerKey="Enter"       /* animate this button whenever Enter fires anywhere */
          triggerOnUiClick         /* also animate when any selectable UI element on the CRT is clicked */
        />
        <RoundButton
          position={[ W * 0.33, 0.020,  panelProj * 0.08]}
          rotation={[-Math.atan2(DIM.deckSlope - 0.05, DIM.panelProj), 0, 0]}
          color="#1d3f9a"          /* solid arcade-button navy */
          onPress={() => onButton('blue')}   /* "blue" maps to Escape — used here for BACK */
          triggerKey="Escape"      /* animate this button whenever Escape fires anywhere */
        />

        {/* SMALL ENGRAVED LABEL PLATES beside each button — the kind
            of stenciled "START" / "BACK" legend printed below action
            buttons on real cabinets. Tiny cream rectangles with an
            inset navy stripe carrying glowing emissive text-style
            color. They sit flush against the deck on its forward
            slope so they catch the same light as the buttons. */}
        {[
          { x: W * 0.2  - 0.005, z: -panelProj * 0.08 + 0.16, w: 0.16 },
          { x: W * 0.33 - 0.005, z:  panelProj * 0.08 + 0.16, w: 0.16 },
        ].map(({ x, z, w }, i) => (
          <group
            key={`btn-label-${i}`}
            position={[x, 0.0085, z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <mesh>
              <planeGeometry args={[w, 0.038]} />
              <meshStandardMaterial color={BRAND.brandLite} roughness={0.4} metalness={0.4} />
            </mesh>
            <mesh position={[0, 0, 0.0005]}>
              <planeGeometry args={[w * 0.82, 0.020]} />
              <meshStandardMaterial
                color={BRAND.brandDark}
                emissive={BRAND.brand}
                emissiveIntensity={0.6}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* ===================== SIDE VENT LOUVERS =====================
          A row of chunky horizontal louver slats on the upper portion
          of each side panel — the kind of cooling vent stamped into
          the side of a real CRT cabinet to dump monitor heat. Sits
          high on the body so it never collides with the side art. */}
      {[1, -1].map((side) => {
        const x = side * (W / 2 + 0.04);
        const yRot = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        const ventCenterY = yOffset + baseH + screenH * 0.78;
        const slatCount = 7;
        const slatLen   = depth * 0.42;
        const slatThk   = 0.018;
        const slatGap   = 0.032;
        return (
          <group
            key={`side-vent-${side}`}
            position={[x, ventCenterY, -depth * 0.05]}
            rotation={[0, yRot, 0]}
          >
            {/* recessed dark backing pocket so the slats read as cut
                INTO the cabinet, not stuck on top */}
            <mesh position={[0, 0, -0.004]}>
              <boxGeometry args={[slatLen + 0.06, slatGap * slatCount + 0.05, 0.008]} />
              <meshStandardMaterial color="#04050d" roughness={0.95} metalness={0.0} />
            </mesh>
            {Array.from({ length: slatCount }).map((_, i) => {
              const slatY = (i - (slatCount - 1) / 2) * slatGap;
              return (
                <mesh key={`slat-${side}-${i}`} position={[0, slatY, 0.002]}>
                  <boxGeometry args={[slatLen, slatThk, 0.010]} />
                  <meshStandardMaterial
                    color={BRAND.brandDeep}
                    metalness={0.5}
                    roughness={0.45}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })}

      {/* ===================== HORIZONTAL ACCENT STRIPE =====================
          A glowing brand-blue trim line along the front-face seam
          between the base and the screen housing. Reads as a backlit
          acrylic stripe — purely decorative, but it ties the
          silhouette together visually.

          NOTE: previously there were matching left/right side stripes
          that wrapped this seam around the cabinet, but their outer
          ends visibly poked past the side faces at front 3/4 angles
          as little blue protrusions on each side. Removed — the front
          stripe alone reads cleanly. */}
      {(() => {
        const stripeY = yOffset + baseH - 0.012;
        return (
          <mesh position={[0, stripeY, depth / 2 + 0.012]}>
            <boxGeometry args={[W - 0.08, 0.022, 0.010]} />
            <meshStandardMaterial
              color={BRAND.brandLite}
              emissive={BRAND.brandLite}
              emissiveIntensity={1.8}
              metalness={0.3}
              roughness={0.25}
            />
          </mesh>
        );
      })()}

      {/* ===================== COIN DOOR ASSEMBLY =====================
          A small recessed coin door on the front of the base — slot,
          reject button, and two chrome screws. This is one of the
          most iconic arcade-cabinet features and totally absent
          before. Sits low and center on the base. */}
      {(() => {
        const doorY = yOffset + baseH * 0.45;
        const doorZ = depth / 2 + 0.006;
        const doorW = 0.45;
        const doorH = 0.32;
        return (
          <group position={[0, doorY, doorZ]}>
            {/* recessed dark pocket */}
            <RoundedBox
              args={[doorW + 0.04, doorH + 0.04, 0.010]}
              radius={0.016}
              smoothness={4}
              position={[0, 0, -0.002]}
            >
              <meshStandardMaterial color="#040614" roughness={0.95} metalness={0.0} />
            </RoundedBox>
            {/* main door plate (chrome) */}
            <RoundedBox
              args={[doorW, doorH, 0.014]}
              radius={0.012}
              smoothness={4}
              position={[0, 0, 0.008]}
            >
              <meshStandardMaterial
                color={BRAND.chrome}
                metalness={0.92}
                roughness={0.30}
              />
            </RoundedBox>
            {/* coin slot (vertical bar) */}
            <mesh position={[0, doorH * 0.18, 0.018]}>
              <boxGeometry args={[doorW * 0.18, 0.030, 0.008]} />
              <meshStandardMaterial
                color="#020308"
                roughness={0.95}
                metalness={0.0}
              />
            </mesh>
            {/* slot inset bezel */}
            <mesh position={[0, doorH * 0.18, 0.012]}>
              <boxGeometry args={[doorW * 0.28, 0.060, 0.006]} />
              <meshStandardMaterial
                color={BRAND.chromeDk}
                metalness={0.85}
                roughness={0.4}
              />
            </mesh>
            {/* "INSERT COIN" label area below the slot */}
            <mesh position={[0, -doorH * 0.05, 0.018]}>
              <planeGeometry args={[doorW * 0.7, doorH * 0.18]} />
              <meshStandardMaterial
                color={BRAND.brandDark}
                emissive={BRAND.yellow}
                emissiveIntensity={0.6}
                metalness={0.3}
                roughness={0.5}
              />
            </mesh>
            {/* reject button (small chrome disc) */}
            <mesh position={[0, -doorH * 0.30, 0.020]}>
              <cylinderGeometry args={[0.028, 0.028, 0.012, 16]} />
              <meshStandardMaterial
                color={BRAND.chrome}
                metalness={0.95}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[0, -doorH * 0.30, 0.027]}>
              <cylinderGeometry args={[0.018, 0.018, 0.006, 16]} />
              <meshStandardMaterial
                color={'#f9d65a'}
                emissive={'#f9d65a'}
                emissiveIntensity={0.6}
                metalness={0.4}
                roughness={0.35}
              />
            </mesh>
            {/* four corner screws on the door */}
            {[
              [-doorW / 2 + 0.025,  doorH / 2 - 0.025],
              [ doorW / 2 - 0.025,  doorH / 2 - 0.025],
              [-doorW / 2 + 0.025, -doorH / 2 + 0.025],
              [ doorW / 2 - 0.025, -doorH / 2 + 0.025],
            ].map(([x, y], i) => (
              <Rivet key={`coin-screw-${i}`} position={[x, y, 0.016]} />
            ))}
          </group>
        );
      })()}

      {/* ===================== BASE RIVET ROWS =====================
          Two horizontal rows of small rivets along the base front face,
          flanking the coin door — like the bolt rows on real arcade
          cabs where the front-access panel is screwed down. */}
      {(() => {
        const rivetY1 = yOffset + baseH * 0.78;
        const rivetY2 = yOffset + baseH * 0.12;
        const z = depth / 2 + 0.012;
        const xs = [-0.95, -0.60, 0.60, 0.95];
        return (
          <>
            {xs.map((x, i) => (
              <Rivet key={`base-rivet-top-${i}`} position={[x, rivetY1, z]} />
            ))}
            {xs.map((x, i) => (
              <Rivet key={`base-rivet-bot-${i}`} position={[x, rivetY2, z]} />
            ))}
          </>
        );
      })()}

      {/* ===================== PLINTH KICK-LIGHT =====================
          A thin glowing brand-blue strip along the front face of the
          plinth — like LED footlights on a modern arcade cabinet.
          Adds a soft accent under the coin door. */}
      {(() => {
        const kickY = yOffset - DIM.plinthH * 0.4;
        return (
          <mesh position={[0, kickY, depth / 2 + DIM.plinthOver + 0.008]}>
            <boxGeometry args={[W - 0.15, 0.018, 0.008]} />
            <meshStandardMaterial
              color={BRAND.brandLite}
              emissive={BRAND.brandLite}
              emissiveIntensity={2.2}
              metalness={0.25}
              roughness={0.3}
            />
          </mesh>
        );
      })()}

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
        <cylinderGeometry args={[0.012, 0.012, W - 0.04, 14]} />
        <meshStandardMaterial
          color={BRAND.chrome}
          roughness={0.35}
          metalness={0.9}
        />
      </mesh>

      {/* ===================== FLOOR PLATE =====================
          Polished dark floor with soft reflectivity — gives the
          cabinet something to "stand on" with subtle bounce light.
          The metalness boost + lower roughness make floor highlights
          pick up the brand colors from the marquee. */}
      <mesh position={[0, yOffset - DIM.plinthH + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W * 3.0, depth * 3.5]} />
        <meshStandardMaterial
          color="#0a0d1a"
          roughness={0.55}
          metalness={0.35}
          envMapIntensity={0.6}
        />
      </mesh>
      {/* Soft floor halo — a slightly lit ring under the cabinet that
          fakes a gentle ground bounce from the marquee light. */}
      <mesh position={[0, yOffset - DIM.plinthH + 0.004, depth * 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W * 1.4, depth * 1.0]} />
        <meshBasicMaterial color={BRAND.brand} transparent opacity={0.06} depthWrite={false} />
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
function CameraRig({ fullscreen = false }) {
  const { camera, size, gl, setSize } = useThree();

  // Resize sync for iOS Safari, ORIENTATION ONLY. The app is a fixed,
  // non-scrolling overlay sized to the small (URL-bar-visible) viewport,
  // so the URL bar never collapses and the visible viewport stays a
  // constant size for the whole session. We must NOT re-measure on every
  // visualViewport "resize" — doing so during the URL-bar handoff was the
  // exact event that desynced the projected HTML CRT screen (a CSS
  // matrix3d layer) from the 3D-rendered cabinet, making the screen look
  // "pushed down" on first open on mobile. A true orientation change is
  // the only case where a real reflow is expected and both the 3D scene
  // and the HTML layer re-measure together — so we force one re-measure
  // there (after a short delay for iOS to settle the new dimensions).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let t;
    const sync = () => {
      t = setTimeout(() => {
        const vv = window.visualViewport;
        const w = Math.round((vv && vv.width) || window.innerWidth);
        const h = Math.round((vv && vv.height) || window.innerHeight);
        if (w > 0 && h > 0) setSize(w, h);
      }, 250);
    };
    window.addEventListener('orientationchange', sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener('orientationchange', sync);
    };
  }, [setSize, gl]);

  // Refs declared up-front so the responsive useEffect can reset the
  // mouse-parallax baseline whenever the viewport size changes.
  const mouse  = useRef({ x: 0, y: 0 });
  const base   = useRef(null);
  const target = useRef(new THREE.Vector3(0, 0, 0));

  // ---- FULLSCREEN ZOOM-IN STATE ----
  // We smoothly interpolate the camera between its "base" framing
  // (cabinet centered in viewport) and a "zoomed into the screen"
  // pose where the camera is pushed forward to sit just in front of
  // the CRT plane and its FOV narrows. Progress (0 → 1) is animated
  // with critical damping in the frame loop. fovBase is the FOV that
  // the responsive sizing useEffect last chose; we save it so we can
  // lerp from it on every change.
  const fsProgress = useRef(0);
  const fsTarget   = useRef(0);
  const fovBase    = useRef(38);
  useEffect(() => { fsTarget.current = fullscreen ? 1 : 0; }, [fullscreen]);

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
  // On phone we want the joystick + buttons fully visible at the
  // bottom of the frame. The joystick deck wedge protrudes forward
  // and tilts down from the seam, with its visible bottom edge well
  // below the seam. Frame down to ~0.45 units below the seam so the
  // joystick stick head, button caps, AND the front lip of the deck
  // all sit comfortably inside the viewport — not clipped at the
  // bottom edge.
  const phoneControlsBottom = yOffset + DIM.baseH - 0.45;

  // Compute responsive camera position + FOV on every size change.
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);

    // We frame ONLY the marquee + screen housing + control panel —
    // not the full cabinet base. The visible vertical span is the
    // distance from the bottom of the deck up to the top of the
    // marquee, plus a small breathing margin so nothing kisses the
    // edge of the viewport.
    // On phone portrait we drop the marquee from the frame and just
    // compose the CRT screen + joystick deck — the screen takes the
    // upper ~80%, joystick + buttons anchor the bottom. The cabinet
    // sides are allowed to bleed past the viewport edges so the
    // camera can stay close instead of retreating to fit the full
    // cabinet width at narrow aspect ratios.
    const screenTop = yOffset + DIM.baseH + DIM.screenH;

    // ---- SMOOTH ASPECT-DRIVEN FRAMING ----
    // Previously this branch used discrete aspect tiers (>=1.6, >=1.2,
    // >=0.85, <0.85) with a hard `phonePortrait = aspect < 0.6` flag.
    // Each boundary was a step discontinuity in FOV, vPad, visibleSpan,
    // and yLook — so as the user resized through ~0.85 and ~0.60 the
    // camera would jump (zoom out at one boundary, snap back in at the
    // next). We replace every step with a SMOOTHSTEP blend so the
    // camera continuously interpolates between two endpoint poses
    // across the full aspect range:
    //
    //   WIDE pose  (aspect ≥ 1.6, desktop):  fov 28°, vPad 0.08,
    //                                         frame marquee → controls,
    //                                         yLook at cabinet midpoint
    //   NARROW pose (aspect ≤ 0.45, phone):  fov 42°, vPad 0.50,
    //                                         frame screenTop → phone
    //                                         controls (marquee bleeds
    //                                         off top), yLook re-aimed
    //
    // Anything in between blends smoothly via smoothstep, so resizing
    // the window slides through one continuous camera motion with no
    // visible step at any threshold.
    const smoothstep = (edge0, edge1, x) => {
      const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };
    // narrowT = 0 at wide desktop, → 1 at narrow phone. Smoothstep
    // covers the full transition zone from 1.6 down to 0.45 so the
    // change is gradual instead of step-tiered.
    const narrowT = smoothstep(0.45, 1.6, aspect);
    const wideT   = narrowT;          // (for readability — fov uses 1-t)

    // Lerp every parameter across narrowT.
    const lerp = (a, b, t) => a + (b - a) * t;

    // FOV: 28° at wide → 42° at narrow.
    const fov  = lerp(42, 28, wideT);
    // vPad: 0.50 at narrow → 0.08 at wide.
    const vPad = lerp(0.50, 0.08, wideT);

    // Vertical span endpoints. At narrow we frame only screenTop →
    // phoneControlsBottom (marquee out of frame, controls fully in).
    // At wide we frame marqueeTop → controlsBottom (full cabinet).
    // Both top and bottom edges lerp independently so the camera
    // pans + reframes smoothly.
    const topEdge    = lerp(screenTop,           marqueeTop,     wideT);
    const bottomEdge = lerp(phoneControlsBottom, controlsBottom, wideT);
    let visibleSpan  = topEdge - bottomEdge;
    let widthSpan    = DIM.W;

    visibleSpan *= (1 + vPad);
    widthSpan   *= (1 + lerp(0.06, 0.08, wideT));

    camera.fov = fov;
    fovBase.current = fov;
    const vFov = (fov * Math.PI) / 180;

    const distV = (visibleSpan / 2) / Math.tan(vFov / 2);
    const hFov  = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distH = (widthSpan / 2) / Math.tan(hFov / 2);

    // Camera distance: at WIDE aspects we want both dimensions to fit
    // (Math.max), so the cabinet stays whole. At NARROW aspects the
    // cabinet sides intentionally bleed off the viewport so the camera
    // can stay close — using distV only. With the ultra-narrow easing
    // (RETREAT_THRESH) added so that EXTREME narrow widths gradually
    // pull the camera back instead of cropping the cabinet into a tiny
    // center strip. We blend between the two strategies across narrowT.
    const RETREAT_THRESH = 2.2;
    let narrowZ;
    if (distH <= distV * RETREAT_THRESH) {
      narrowZ = distV;
    } else {
      const overshoot = (distH / distV - RETREAT_THRESH);
      const blend = Math.min(1, overshoot);
      narrowZ = distV + (distH - distV) * blend;
    }
    const wideZ = Math.max(distV, distH);

    // ---- NARROW (iPhone) ZOOM-OUT TEST ----
    // Theory under test: at narrow phone aspect the camera sits too close,
    // and the close perspective is what throws the flat HTML CRT screen
    // out of register with the angled 3D cabinet (the "screen pushed down"
    // bug). Pulling the camera back at narrow aspect flattens the
    // perspective foreshortening, which should bring the two back into
    // alignment. NARROW_ZOOM_OUT is the multiplier applied to the narrow
    // camera distance; it ramps in with narrowT so desktop (wideT→0) is
    // completely untouched and only phone portrait zooms out. 1.0 = no
    // change; tune upward (1.15–1.4) to test.
    const NARROW_ZOOM_OUT = 1.25;
    const zoomOut = lerp(NARROW_ZOOM_OUT, 1.0, wideT);
    narrowZ *= zoomOut;

    // Smoothly blend between the two distance strategies — no hard
    // phonePortrait flip. At wideT=0 → wideZ, at wideT=1 → narrowZ.
    const z = lerp(narrowZ, wideZ, wideT);

    // Look target: lerp midpoint between narrow (CRT + controls) and
    // wide (marquee + controls) framings.
    const narrowYLook = (screenTop  + phoneControlsBottom) / 2;
    const wideYLook   = (marqueeTop + controlsBottom)      / 2;
    const yLook = lerp(narrowYLook, wideYLook, wideT);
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
    // Mouse parallax (camera tilts to "peek" at the cabinet's sides
    // as the cursor moves) is a desktop-only affectation. On touch
    // devices a synthesized mousemove fires when the user taps, which
    // would jerk the camera every time they press a button. We gate
    // the listener behind a fine-pointer / hover-capable check so it
    // only ever attaches on machines with a real mouse or trackpad.
    const hasFinePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!hasFinePointer) return;

    const onMove = (e) => {
      const x = (e.clientX / window.innerWidth)  * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      mouse.current.x = x;
      mouse.current.y = y;
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useFrame((_, dt) => {
    if (!base.current) return;
    const m = mouse.current;
    const aspect = size.width / Math.max(1, size.height);

    // ---- Fullscreen zoom progress (eased) ----
    // Approach the 0/1 target with an exponential smoother. Tuned so
    // the full zoom takes ~700–900ms — slow enough to read as a
    // deliberate dolly, fast enough not to feel sluggish.
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) * 4.0);
    fsProgress.current += (fsTarget.current - fsProgress.current) * k;
    // Snap when close enough so we don't burn frames on micro-lerps.
    if (Math.abs(fsTarget.current - fsProgress.current) < 0.001) {
      fsProgress.current = fsTarget.current;
    }
    // Smoothstep ease so the dolly is gentle at both ends.
    const t  = fsProgress.current;
    const ft = t * t * (3 - 2 * t);

    // ---- BASE POSE (cabinet framing + mouse parallax orbit) ----
    const baseRadius = Math.hypot(base.current.x, base.current.z);
    // Max orbit angle — bigger on desktop so the side art is reachable,
    // smaller on mobile where the framing is tighter. Damped to zero
    // as we zoom into fullscreen so the orbit doesn't fight the dolly.
    const maxAz = (aspect < 0.85 ? 0.18 : 0.55) * (1 - ft);
    const az    = m.x * maxAz;

    const baseX = Math.sin(az) * baseRadius;
    const baseZ = Math.cos(az) * baseRadius;
    const vScale = (aspect < 0.85 ? 0.10 : 0.18) * (1 - ft);
    const baseY = base.current.y + (-m.y * vScale);

    // ---- FULLSCREEN POSE ----
    // Pushed forward so the camera sits a hair in front of the CRT
    // plane (the screen front face is at roughly +DIM.depth/2 in
    // cabinet-local coords, and the cabinet group is centered, so
    // world z ≈ DIM.depth/2 ≈ 0.62). Camera at z just larger so the
    // CRT fills the viewport. We aim straight at the screen center.
    const screenWorldY = (DIM.baseH + DIM.screenH + DIM.marqueeH) * -0.5
                       + DIM.baseH + DIM.screenH * 0.52;
    const screenWorldZ = DIM.depth / 2 + 0.05;
    // Distance in front of the screen needed to JUST fit it vertically
    // at a tight FOV. screenH (minus bezel) ≈ DIM.screenH - 0.76.
    const fsFov  = 26;
    const vFovFs = (fsFov * Math.PI) / 180;
    const fsVisibleH = DIM.screenH - 0.76;
    const fsDist = (fsVisibleH / 2) / Math.tan(vFovFs / 2) + 0.05;
    const fsX = 0;
    const fsY = screenWorldY - .54;
    const fsZ = screenWorldZ + fsDist - .4;

    // Lerp camera position between base and fullscreen pose.
    const desiredX = baseX * (1 - ft) + fsX * ft;
    const desiredY = baseY * (1 - ft) + fsY * ft;
    const desiredZ = baseZ * (1 - ft) + fsZ * ft;

    // Lerp the look target between cabinet midpoint and screen center.
    const baseTargetY = target.current.y; // last set by responsive sizing
    const lookY = baseTargetY * (1 - ft) + screenWorldY * ft;

    // Lerp FOV between base and fullscreen so the dolly is real (not
    // a fake zoom). Eased on the same progress.
    camera.fov = fovBase.current * (1 - ft) + fsFov * ft;
    camera.updateProjectionMatrix();

    // Cap the per-frame interpolation. The base pose still uses 0.08
    // smoothing for the mouse parallax; the fullscreen pose is already
    // eased above, so we just write the lerped target directly.
    if (ft < 0.999) {
      camera.position.x += (desiredX - camera.position.x) * 0.08;
      camera.position.y += (desiredY - camera.position.y) * 0.08;
      camera.position.z += (desiredZ - camera.position.z) * 0.08;
    } else {
      camera.position.set(desiredX, desiredY, desiredZ);
    }
    camera.lookAt(0, lookY, screenWorldZ * ft);
  });

  return null;
}

/* ---------- Top-level R3F scene ---------- */
export default function ArcadeCabinet({ onScreenHostMount, fullscreen = false }) {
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
        // NOTE: do NOT use `inset: 0` here. A position:fixed element with
        // inset:0 resolves against the iOS *layout* (large) viewport, so
        // on iPhone the canvas stays full-tall even while Safari's URL bar
        // is showing — the visible slice is shorter, so the camera frames
        // for a taller window than you see and the control deck gets
        // pushed below the URL bar (the "screen shoved down, controls
        // clipped" portrait bug). Instead we pin top/left and bind the
        // height to the REAL visible viewport: native dvh where supported,
        // falling back to the --app-vh custom property (set + kept current
        // by the visualViewport script in index.html). When the bar
        // shows/hides, this height changes, R3F's ResizeObserver fires,
        // useThree().size updates, and CameraRig re-frames to match.
        // height is driven by --app-vh (always set by index.html's script,
        // updated on visualViewport resize) so it works on every iOS
        // version. We deliberately use the JS value rather than an inline
        // `100dvh` because inline styles can't @supports-guard the dvh unit
        // — an unsupported value would leave a fixed div at height:0.
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: 'var(--app-vh, 100vh)',
          background: 'transparent',
        }}
      >
        {/* Camera sits at standing height, pulled back. Aimed at the
            screen so:
              - the overhanging marquee reads at the top of frame
              - the screen takes the visual center
              - the protruding control deck is fully visible at the bottom */}
        <CameraRig fullscreen={fullscreen} />

        {/* Lighting rig:
              - Soft ambient so shadows never go totally black
              - Warm key light from above-left (studio softbox feel)
              - Cool brand-tone fill from the right
              - Brand-blue point lights low to either side give the
                cabinet that arcade-floor glow
              - A strong rim light from behind picks out the silhouette
              - Marquee glow point light below the hood makes the
                marquee actually feel backlit (light spills onto the
                bezel + speakers below). */}
        <ambientLight intensity={0.55} />
        <directionalLight
          position={[-4, 7, 4]}
          intensity={1.25}
          color="#ffe8cc"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[5, 4, 2]} intensity={0.55} color={BRAND.brand} />
        {/* Strong cool RIM LIGHT from behind to separate cabinet from
            background and add the classic arcade neon-rim aesthetic. */}
        <directionalLight position={[0, 3, -6]} intensity={0.65} color={BRAND.brandLite} />
        <pointLight position={[-2.5, 0.6, 2.5]} intensity={1.0} color={BRAND.brand}     distance={6} />
        <pointLight position={[ 2.5, 0.6, 2.5]} intensity={0.9} color={BRAND.brandLite} distance={6} />
        {/* Top-of-marquee accent — kept very subtle and pushed up/back
            so it doesn't dump a hot spot on the marquee front face. */}
        <pointLight position={[0, 3.6, -0.4]} intensity={0.25} color={BRAND.brandLite} distance={4} />
        {/* HOOD-UNDERSIDE FILL — a narrow spotlight parked low and in
            front of the cabinet, aimed UP at the dark strip between the
            screen top and the marquee bottom. Without this, that area
            sits in deep shadow under the marquee overhang and reads as
            a black trapezoid floating above the screen. Tight cone +
            short distance so it only kisses that strip. */}
        <spotLight
          position={[0, 0.6, 2.8]}
          target-position={[0, 2.3, 0.4]}
          intensity={1.4}
          angle={0.45}
          penumbra={0.7}
          distance={3.5}
          color={BRAND.brandLite}
        />
        {/* Floor bounce — subtle warm uplight under the cabinet so the
            underside doesn't sink into pure black. */}
        <pointLight position={[0, -2.0, 1.6]} intensity={0.35} color="#ffb888" distance={3} />

        <Suspense fallback={null}>
          <Cabinet
            onButton={handleButton}
            fullscreen={fullscreen}
            onScreenHostMount={onScreenHostMount}
          />
          <ContactShadows
            position={[0, -2.58, 0]}
            opacity={0.7}
            scale={11}
            blur={2.6}
            far={4}
          />
          <Environment preset="warehouse" />
        </Suspense>
      </Canvas>
    </>
  );
}
