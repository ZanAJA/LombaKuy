import { Moon, Sun } from "lucide-react";
import { setTheme, useDarkTheme } from "../../lib/theme";

export function AnimatedThemeToggleButton() {
  const dark = useDarkTheme();
  return <button type="button" className="theme-toggle nav-icon-button" onClick={() => setTheme(!dark)} aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"} title={dark ? "Mode terang" : "Mode gelap"}>
    <span className="theme-toggle-icon" key={dark ? "sun" : "moon"}>{dark ? <Sun size={22} aria-hidden="true"/> : <Moon size={22} aria-hidden="true"/>}</span>
  </button>;
}
