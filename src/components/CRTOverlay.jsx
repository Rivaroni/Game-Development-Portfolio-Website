/**
 * Fixed full-screen overlay that draws CRT scanlines and a vignette
 * on top of every scene. Pure CSS — see .crt-overlay rules.
 */
export default function CRTOverlay() {
  return <div className="crt-overlay crt-flicker" aria-hidden="true" />;
}
