// Light/dark theme: one place that switches the class, saves the choice and fades the palette.
// Used by the header toggle (signed out) and the profile menu (signed in).
import { useEffect, useState } from "react";
import { gsap } from "gsap";

const themeTokens = ["--palette-paper", "--palette-navy", "--palette-ice", "--color-bg", "--color-surface", "--color-surface-soft", "--color-success-bg", "--color-primary", "--color-primary-hover", "--color-indigo", "--color-muted", "--color-subtle", "--color-success", "--color-accent-blue", "--color-accent-purple", "--color-dark-bg", "--color-dark-card", "--color-storm", "--color-ice", "--color-silver", "--color-stroke", "--color-stroke-light", "--color-success-border", "--color-dark-stroke", "--color-mint", "--color-cyan"];
let tween: gsap.core.Tween | null = null;

function cleanup() {
  const root = document.documentElement;
  themeTokens.forEach(token => root.style.removeProperty(token));
  root.classList.remove("theme-colors-changing");
}

export const isDark = () => document.documentElement.classList.contains("dark");

export function setTheme(dark: boolean) {
  const root = document.documentElement;
  if (root.classList.contains("dark") === dark) return;
  const read = () => {
    const styles = getComputedStyle(root);
    return Object.fromEntries(themeTokens.map(token => [token, styles.getPropertyValue(token).trim()]));
  };
  // Capture the currently displayed palette, including an interrupted fade.
  const from = read();
  tween?.kill();
  cleanup();
  root.classList.add("theme-colors-changing");
  root.classList.toggle("dark", dark);
  const to = read();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1C1C1C" : "#FFFFFF");
  try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* Theme works without storage. */ }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { cleanup(); return; }
  // One animation clock for the palette: descendants never trail inherited colors.
  tween = gsap.fromTo(root, from, { ...to, duration: .22, ease: "power1.inOut", onComplete: cleanup });
}

// Follows the "dark" class on <html>, whoever changes it.
export function useDarkTheme() {
  const [dark, setDark] = useState(isDark);
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}
