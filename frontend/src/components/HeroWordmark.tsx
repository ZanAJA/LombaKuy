import { useId } from "react";

export function HeroWordmark() {
  const ink = useId().replace(/:/g, "");
  return <svg className="hero-ink-wordmark" viewBox="0 0 1200 230" aria-hidden="true">
    <defs>
      <filter id={ink} x="-3%" y="-10%" width="106%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="11" result="edge"/>
        <feDisplacementMap in="SourceGraphic" in2="edge" scale="2.5" result="rough"/>
        <feTurbulence type="fractalNoise" baseFrequency=".015 .32" numOctaves="2" seed="4" result="grain"/>
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 5.6" result="scratches"/>
        <feComposite in="rough" in2="scratches" operator="out"/>
      </filter>
    </defs>
    <text x="26" y="190" textLength="1148" lengthAdjust="spacingAndGlyphs" fontFamily="Outfit, system-ui, sans-serif" fontSize="222" fontWeight="800" fill="currentColor" stroke="currentColor" strokeWidth="7" strokeLinejoin="round" filter={`url(#${ink})`}>KOMPEKAN.</text>
  </svg>;
}
