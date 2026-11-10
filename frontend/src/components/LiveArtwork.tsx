import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ArtworkKind, ArtworkMetrics } from "./three/types";
import "../three-artwork.css";

const ThreeArtwork = lazy(() => import("./three/ThreeArtwork"));
type BoundaryProps = { children: ReactNode; onFailure: () => void };
class ArtworkBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}
export function LiveArtwork({ kind, label, paused = false, onReadyChange }: {
  kind: ArtworkKind;
  label: string;
  paused?: boolean;
  onReadyChange?: (ready: boolean) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [prepared, setPrepared] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [failed, setFailed] = useState(false);
  const [metrics, setMetrics] = useState<ArtworkMetrics | null>(null);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePolicy = () => setReducedMotion(preference.matches);
    updatePolicy();
    preference.addEventListener("change", updatePolicy);
    return () => preference.removeEventListener("change", updatePolicy);
  }, []);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Prepare below-fold scenes as they approach; content never waits for WebGL.
    const preparation = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setPrepared(true); preparation.disconnect(); } }, { rootMargin: "300px" });
    preparation.observe(host);
    const visibility = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    visibility.observe(host);
    return () => { visibility.disconnect(); preparation.disconnect(); };
  }, [kind]);
  const shouldRender = prepared && !failed;
  const ready = shouldRender && metrics !== null;
  useEffect(() => { if (!shouldRender) setMetrics(null); }, [shouldRender]);
  useEffect(() => { onReadyChange?.(ready); }, [ready, onReadyChange]);
  const handleReady = useCallback((result: ArtworkMetrics) => setMetrics(result), []);
  const handleFailure = useCallback(() => { setFailed(true); setMetrics(null); }, []);
  return <div ref={hostRef} className={`artwork-stage artwork-stage-${kind}`} role={kind === "hero" && ready ? "group" : "img"} aria-label={label} data-artwork={kind} data-render-mode={ready ? "webgl" : failed ? "unavailable" : "loading"} data-triangles={ready ? metrics?.triangles : undefined} data-draw-calls={ready ? metrics?.drawCalls : undefined}>
    {!ready && <div className="artwork-fallback" aria-hidden="true"><img src="/lombakuy-mark.svg" alt="" width="220" height="220" /></div>}
    {shouldRender && <div className="artwork-scene" aria-hidden={kind === "hero" ? undefined : true}><ArtworkBoundary onFailure={handleFailure}><Suspense fallback={null}><ThreeArtwork kind={kind} paused={paused || reducedMotion || !visible} onReady={handleReady} onFailure={handleFailure} /></Suspense></ArtworkBoundary></div>}
  </div>;
}

