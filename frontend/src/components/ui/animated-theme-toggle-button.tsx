import { useEffect, useRef, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { gsap } from "gsap";

const themeTokens = ["--palette-paper", "--palette-navy", "--palette-ice", "--color-bg", "--color-surface", "--color-surface-soft", "--color-success-bg", "--color-primary", "--color-primary-hover", "--color-indigo", "--color-muted", "--color-subtle", "--color-success", "--color-accent-blue", "--color-accent-purple", "--color-dark-bg", "--color-dark-card", "--color-storm", "--color-ice", "--color-silver", "--color-stroke", "--color-stroke-light", "--color-success-border", "--color-dark-stroke", "--color-mint", "--color-cyan"];

export function AnimatedThemeToggleButton() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const tween = useRef<gsap.core.Tween | null>(null);
  const cleanup = () => {
    const root = document.documentElement;
    themeTokens.forEach(token => root.style.removeProperty(token));
    root.classList.remove("theme-colors-changing");
  };
  useEffect(() => () => { tween.current?.kill(); cleanup(); }, []);
  function toggle() {
    const root = document.documentElement;
    const read = () => {
      const styles = getComputedStyle(root);
      return Object.fromEntries(themeTokens.map(token => [token, styles.getPropertyValue(token).trim()]));
    };
    // Capture the currently displayed palette, including an interrupted fade.
    const from = read();
    tween.current?.kill();
    cleanup();
    const next = !root.classList.contains("dark");
    root.classList.add("theme-colors-changing");
    root.classList.toggle("dark", next);
    const to = read();
    setDark(next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#1C1C1C" : "#FFFFFF");
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* Theme works without storage. */ }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { cleanup(); return; }
    // One animation clock for the palette: descendants never trail inherited colors.
    tween.current = gsap.fromTo(root, from, { ...to, duration: .22, ease: "power1.inOut", onComplete: cleanup });
  }
  return <button type="button" className="theme-toggle" onClick={toggle} aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"} title={dark ? "Mode terang" : "Mode gelap"}>
    <span className="theme-toggle-icon">{dark ? <Sun size={21}/> : <Moon size={21}/>}</span>
  </button>;
}
