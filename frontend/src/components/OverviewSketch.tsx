import { useEffect, useId, useRef, useState } from "react";
import { SketchCharacter } from "./ui/doodle-crew-footer";

export function OverviewGround() {
  return <svg className="overview-ground" viewBox="0 0 1200 48" preserveAspectRatio="none" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 26Q85 23 155 26T320 25T480 27T640 25T800 26T970 24T1199 26"/>
      <path d="m25 25 3-16 4 16 3-10 4 10m53 0 2-8 4 8m172 0 3-13 3 13m146 0 4-16 5 16 3-9 3 9m155 0 2-7 4 7m142 0 3-13 4 13m123 0 3-9 4 9m165-1 4-20 4 20 4-12 3 12m58 0 3-13 5 13"/>
      <path d="m120 37q6-4 11 0-2 4-11 0m180 3 3-5 3 6m270-4q7-4 12 1-4 4-12-1m208-3 3-6 2 6 4-4m183 6q6-5 11-1-3 4-11 1m-905-3 4 5 2-4" strokeWidth=".9"/>
    </g>
  </svg>;
}

export function OverviewSketch({ kind }: { kind: "poster" | "read" | "team" }) {
  const hatch = useId().replace(/:/g, "");
  const scene = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = scene.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.3 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <svg ref={scene} data-visible={visible} viewBox="0 0 260 180" aria-hidden="true" className={`overview-sketch sketch-art overview-sketch-${kind}`}>
    <defs>
      <pattern id={hatch} width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V4.6" stroke="currentColor" strokeWidth="1.25"/></pattern>
      <filter id={`${hatch}-ink`} x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="11" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" xChannelSelector="R" yChannelSelector="G"/></filter>
    </defs>
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4">
      {kind === "poster" && <>
        <g className="overview-main" filter={`url(#${hatch}-ink)`}>
        <path d="M73 38 170 31 178 144 80 150Z" fill="var(--palette-paper)"/>
        <path d="m78 43 93-6 2 103-89 6Z" strokeWidth=".9"/>
        <path d="m70 43 5-7m-2 11 5-7m-6 15 5-6M174 136l6-8m-6 14 7-10" strokeWidth=".8"/>
        <circle cx="103" cy="65" r="6"/>
        <path d="m93 119 29-38 17 17 14-20 14 36Z" fill={`url(#${hatch})`}/>
        <path d="m69 40 6 112 100-5m-92-1 90-5-4-101M91 125l71-5m-67 14 54-3" strokeWidth="1"/>
        <path d="m117 82 5-1 17 18 13-19m-55-16q-3-9 5-9" strokeWidth=".8"/>
        <path d="m113 31-1-11 31-2 2 11Z" fill={`url(#${hatch})`} strokeWidth="1.3"/>
        </g>
        <g className="overview-spark">
        <path d="m175 16 0 23m-12-12 24-1" strokeWidth="3"/>
        <path d="m38 81 4-10 4 9 10 2-8 7 1 10-8-5-10 3 4-9-6-8Z" fill={`url(#${hatch})`} strokeWidth="1.2"/>
        <path d="M205 103c-15-7-21 15-6 15 10 0 10-12 2-10m-155-65 5-9m-14 15-8-2" strokeWidth="1.1"/>
        <circle cx="206" cy="48" r="2" fill="currentColor"/>
        </g>
      </>}
      {kind === "read" && <>
        <g className="overview-main" filter={`url(#${hatch}-ink)`}>
        <path d="m93 40 71-5 9 107-73 6Z" fill="var(--palette-paper)" strokeWidth="1.4"/>
        <path d="m97 44 63-4 8 98-64 6m-7-98 3 101" strokeWidth=".7"/>
        <path d="m83 54-7 1-3 18m-1 31 2 18 17 2m87-70 10 2 3 17m0 33-3 17-17 2" strokeWidth="3.5"/>
        <path d="m79 52-7 2-2 18m122 36-2 18-17 3" strokeWidth=".85"/>
        <path d="M109 62q19-4 36-3m-39 19 48-4m-45 19 44-3m-41 18 31-2" strokeWidth="2.5"/>
        <path d="m108 81 42-3m-40 18 29-2m-35 31 7 7 11-16m25 11 10-2" strokeWidth="1"/>
        <path d="m160 39 5 21-10-1Z" fill={`url(#${hatch})`} strokeWidth=".8"/>
        </g>
        <g className="overview-spark">
        <path d="m64 36 3-11 3 11 11 3-11 3-3 11-3-11-11-3Zm135 103 2-7 2 7 7 2-7 2-2 7-2-7-7-2Z" strokeWidth="1"/>
        <path d="m182 31 9-12m-102 120-9 12" strokeWidth="1"/>
        <circle cx="180" cy="142" r="2" fill="currentColor"/>
        </g>
      </>}
      {kind === "team" && <>
        <g className="overview-main" filter={`url(#${hatch}-ink)`}>
        <path d="M45 146q90-3 166 0m-146 4 122-1" strokeWidth="1"/>
        <SketchCharacter kind="yeti" x={83} y={143} scale={.64} hatch={`url(#${hatch})`}/>
        <SketchCharacter kind="kid" x={139} y={113} scale={.72} hatch={`url(#${hatch})`}/>
        <SketchCharacter kind="cat" x={187} y={143} scale={.64} hatch={`url(#${hatch})`}/>
        <path d="m141 39 1-12m-18 15-6-7m43 8 8-6" strokeWidth="1.3"/>
        </g>
        <g className="overview-spark">
        <path d="m44 43 3-8 3 8 8 3-8 3-3 8-3-8-8-3Zm170 49 2-6 2 6 6 2-6 2-2 6-2-6-6-2Z" strokeWidth="1"/>
        <path d="m58 162q5-4 10 0-3 3-10 0m137-5 2-5 2 5 3-6 1 6m25-121c-9-5-17 5-9 10 6 4 10-4 5-5" strokeWidth=".9"/>
        </g>
      </>}
      <g className="overview-spark" strokeWidth=".85">
        <path d="m21 134 3-4 3 5m194 20 2-7 3 8m-65 7 5-1m-128 3 7-2m8-122 2-3 2 3"/>
        <ellipse cx="224" cy="82" rx="2" ry="2.6"/>
        <path d="m216 25 3-8 3 9 9 2-8 5 1 9-7-6-8 3 4-8-6-5Z" fill={`url(#${hatch})`}/>
      </g>
    </g>
  </svg>;
}
