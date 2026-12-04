// Sign-in screen wrapper with animated confetti (2026-12-04): a short burst from the top corners when the
// screen opens, then pieces falling continuously across the whole screen (behind the form).
// Logo colours; decorative only. Reduced motion shows a still, scattered version.
import { useMemo, type CSSProperties, type ReactNode } from "react";
import "./pro-sign-in-animation.css";

type Shape = "strip" | "dot" | "squiggle";
// Gold, light gold, red and ink (ink turns light in dark mode, see the CSS).
const COLORS = ["#F5B301", "#FFD34D", "#D7263D", "var(--confetti-ink)"];
const FALLING = 60;
const BURST = 28;

// Deterministic pseudo-random numbers, so pieces never jump between renders.
const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const shapeOf = (r: number): Shape => (r < 0.5 ? "strip" : r < 0.8 ? "dot" : "squiggle");
const colorOf = (r: number) => COLORS[Math.floor(r * COLORS.length)];

function buildFalling() {
  return Array.from({ length: FALLING }, (_, i) => {
    const n = i + 1;
    return {
      shape: shapeOf(rand(n * 7.3)),
      color: colorOf(rand(n * 11.9)),
      style: {
        "--lx": rand(n * 3.1).toFixed(3),
        "--y": (rand(n * 5.7) * 96 + 2).toFixed(2) + "%",
        "--rot": Math.round(rand(n * 13.7) * 360) + "deg",
        "--sway": ((rand(n * 17.1) - 0.5) * 70).toFixed(1) + "px",
        "--spin": Math.round((rand(n * 37.1) < 0.5 ? -1 : 1) * (240 + rand(n * 41.3) * 480)) + "deg",
        "--fall": (8 + rand(n * 43.7) * 8).toFixed(1) + "s",
        "--delay": (-rand(n * 31.7) * 16).toFixed(1) + "s",
        "--flip": (0.8 + rand(n * 47.9) * 1.4).toFixed(2) + "s",
      } as CSSProperties,
    };
  });
}

function buildBurst() {
  return Array.from({ length: BURST }, (_, i) => {
    const n = i + 101;
    const fromLeft = i % 2 === 0;
    // Spread out and down from the corner, away from the form.
    const angle = (8 + rand(n * 2.3) * 70) * (Math.PI / 180);
    const dist = 120 + rand(n * 4.1) * 260;
    return {
      shape: shapeOf(rand(n * 7.3)),
      color: colorOf(rand(n * 11.9)),
      left: fromLeft,
      style: {
        "--bx": ((fromLeft ? 1 : -1) * Math.cos(angle) * dist).toFixed(0) + "px",
        "--by": (Math.sin(angle) * dist).toFixed(0) + "px",
        "--rot": Math.round(rand(n * 13.7) * 360) + "deg",
        "--spin": Math.round((rand(n * 37.1) - 0.5) * 900) + "deg",
        "--bdelay": Math.round(rand(n * 5.3) * 180) + "ms",
      } as CSSProperties,
    };
  });
}

function Piece({ shape, color }: { shape: Shape; color: string }) {
  if (shape === "strip") return <svg viewBox="0 0 12 6" width="12" height="6"><rect x="1" y="1" width="10" height="4" rx="1.6" style={{ fill: color }} /></svg>;
  if (shape === "dot") return <svg viewBox="0 0 8 8" width="8" height="8"><circle cx="4" cy="4" r="3" style={{ fill: color }} /></svg>;
  return <svg viewBox="0 0 18 10" width="18" height="10"><path d="M1.5 6 C4 1.5 6 9 9 4.5 S14 2 16.5 5.5" style={{ fill: "none", stroke: color, strokeWidth: 1.8, strokeLinecap: "round" }} /></svg>;
}

export function SignInPortal({ hovering = false, className = "", children }: { hovering?: boolean; className?: string; children: ReactNode }) {
  const falling = useMemo(buildFalling, []);
  const burst = useMemo(buildBurst, []);
  return <div className={`floo-signin ${hovering ? "is-hovering" : ""} ${className}`}>
    <div className="signin-confetti" aria-hidden="true">
      {falling.map((p, i) => <span key={i} className="signin-confetti-piece" style={p.style}><Piece shape={p.shape} color={p.color} /></span>)}
      {burst.map((p, i) => <span key={"b" + i} className={`signin-confetti-burst ${p.left ? "from-left" : "from-right"}`} style={p.style}><Piece shape={p.shape} color={p.color} /></span>)}
    </div>
    {children}
  </div>;
}
export default SignInPortal;
