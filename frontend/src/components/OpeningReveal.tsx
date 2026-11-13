import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import "./opening-reveal.css";

const GlassIconReveal = lazy(() => import("./ui/liquid-glass-logo-reveal").then(module => ({ default: module.GlassIconReveal })));
const sessionKey = "lombakuy-opening-seen";
let seenInMemory = false;
const fallback = <img className="opening-reveal-fallback" src="/lombakuy-megaphone.svg" alt="LombaKuy" />;
class RevealBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? fallback : this.props.children; }
}

function shouldShow() {
  if (seenInMemory || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { return sessionStorage.getItem(sessionKey) !== "1"; } catch { return true; }
}

export function OpeningReveal() {
  const [visible, setVisible] = useState(shouldShow);
  const [leaving, setLeaving] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!visible) return;
    const siblings = Array.from(container.current?.parentElement?.children ?? []).filter((node): node is HTMLElement => node instanceof HTMLElement && node !== container.current);
    const previous = siblings.map(node => node.inert);
    siblings.forEach(node => { node.inert = true; });
    const focused = document.activeElement;
    container.current?.focus({ preventScroll: true });
    seenInMemory = true;
    try { sessionStorage.setItem(sessionKey, "1"); } catch { /* Storage may be disabled. */ }
    const timer = window.setTimeout(() => setLeaving(true), 5500);
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => { if (preference.matches) setVisible(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setLeaving(true); };
    preference.addEventListener("change", reduce);
    window.addEventListener("keydown", escape);
    return () => {
      window.clearTimeout(timer); preference.removeEventListener("change", reduce); window.removeEventListener("keydown", escape);
      siblings.forEach((node, index) => { node.inert = previous[index]; });
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
    };
  }, [visible]);

  useEffect(() => {
    if (!leaving || !visible) return;
    // Keep the cover mounted through the fade, including when transitionend is missed.
    const timer = window.setTimeout(() => setVisible(false), 950);
    return () => window.clearTimeout(timer);
  }, [leaving, visible]);

  if (!visible) return null;
  return <div ref={container} tabIndex={-1} className={`opening-reveal${leaving ? " opening-reveal-leaving" : ""}`} role="dialog" aria-modal="true" aria-label="Pembuka LombaKuy" onKeyDown={event => { if (event.key === "Tab") { event.preventDefault(); container.current?.focus(); } }}>
    <RevealBoundary><Suspense fallback={fallback}>
      <GlassIconReveal logo="/lombakuy-megaphone.svg" label="LombaKuy" className="opening-reveal-canvas"
        background="#000000" logoColor="#FFFFFF" plateColor="#222222" originalColors loop={false} speed={1.6}
        tuning={{ dispersion: 0, colorBleed: 0 }} />
    </Suspense></RevealBoundary>
  </div>;
}

