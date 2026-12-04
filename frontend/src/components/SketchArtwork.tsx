import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { SketchCharacter } from "./ui/doodle-crew-footer";
import "./catatan-art.css";

/** Original competition scenes, sharing the supplied footer's character artwork. */
export function SketchArtwork({ kind }: { kind: "hero" | "process" | "team" }) {
  const id = useId().replace(/:/g, "");
  const scene = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    const element = scene.current;
    const observer = new IntersectionObserver(entries => {
      if (kind === "process") {
        if (entries[0].isIntersecting) { setVisible(true); observer.disconnect(); }
      } else setVisible(entries[0].isIntersecting);
    }, { threshold: 0.2 });
    if (element) observer.observe(element);
    return () => { observer.disconnect(); preference.removeEventListener("change", update); };
  }, [kind]);
  if (kind === "process") return <svg ref={scene} className="sketch-art sketch-art-process" data-animated={visible && !reduced} viewBox="0 0 600 380" role="img" aria-labelledby={id}>
    <title id={id}>Catatan lomba pada papan ceklis, ditemani kucing dan burung</title>
    <defs>
      <pattern id={`${id}-hatch`} width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V4.6" stroke="currentColor" strokeWidth="1.25"/></pattern>
      <filter id={`${id}-ink`} x="-5%" y="-8%" width="110%" height="116%"><feTurbulence baseFrequency=".06" numOctaves="2" seed="11" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="1.2"/></filter>
    </defs>
    <g fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path className="sketch-ground" pathLength="1" d="M22 329 Q170 325 302 329 T578 329 M30 333q135-3 260 0m74 0q111-3 202 0"/>
      <g className="sketch-paper" transform="rotate(-2 300 190)">
        <path d="M176 75 Q300 70 425 75 L431 315 Q305 321 174 314 Z" fill="#CCCCCC"/>
        <path d="M176 75 Q300 70 425 75 L431 315 Q305 321 174 314 Z" fill={`url(#${id}-hatch)`} filter={`url(#${id}-ink)`}/>
        <path d="M173 80 171 309q0 10 9 11l244-1q10-1 11-9L430 81" strokeWidth="1" opacity=".65"/>
        <path d="M183 84 L418 82 L422 307 L182 306 Z" fill="#FFFFFF" strokeWidth="1.6"/>
        <path d="M269 74 L268 56 Q270 40 286 40 Q302 40 305 55 L305 73 L322 74 L323 94 L253 94 L252 74 Z" fill="#CCCCCC"/>
        <circle cx="287" cy="57" r="7" fill="#FFFFFF"/>
        <path d="m257 78 7-5m-7 11 8-7m-6 13 9-8m2 8 9-9m0 10 10-11m1 10 10-11m0 11 11-11m1 11 7-8M273 55q4-14 17-11" strokeWidth=".8" opacity=".65"/>
        <path d="M190 99l10-9m-8 17 13-12m202 190 9-11m-7 18 12-15" strokeWidth="1"/>
        <text className="catatan-title" x="205" y="145" fill="currentColor" stroke="none" fontFamily="Outfit, system-ui, sans-serif" fontSize="48" fontWeight="700" filter={`url(#${id}-ink)`}>CATATAN</text>
        {[184, 231, 278].map((y, index) => <g className="catatan-row" key={y} style={{ "--row-delay": `${550 + index * 180}ms` } as CSSProperties}>
          <path d={`M207 ${y-14} l23 -1 1 24 -24 1 Z`}/>
          <path className="catatan-check" pathLength="1" d={`m211 ${y-4} 7 7 18 -22`} strokeWidth="3"/>
          <path d={`M248 ${y-7} q50 -2 134 -3 m-133 11 q38 -2 ${index === 2 ? 78 : 112} -3`} strokeWidth="2"/>
          <path d={`M250 ${y-4}l115 -3m-114 16 50-2m-96-18 1 23 26-1`} strokeWidth=".65" opacity=".65"/>
        </g>)}
      </g>
      <SketchCharacter kind="cat" x={104} y={327} scale={1.48} hatch={`url(#${id}-hatch)`}/>
      <SketchCharacter kind="bird" x={480} y={327} scale={1.18} hatch={`url(#${id}-hatch)`}/>
      <path className="sketch-star" d="m84 93 8-19 7 19 20 5-17 11 2 20-15-12-18 7 7-19-13-12Z" fill="#D9D9D9"/>
      <path className="sketch-star sketch-star-small" d="m477 126 6-13 5 13 14 3-11 8 1 14-10-8-13 5 5-12-10-8Z" fill="#D9D9D9"/>
      <path d="M505 186c21-14 35 14 16 24-13 7-23-9-12-16 7-4 12 5 7 8 M111 49c19-12 30 12 14 20-10 5-18-7-10-13 5-3 8 4 5 6"/>
      <path d="M335 43l4-12 4 12 12 4-12 4-4 12-4-12-12-4ZM530 255l3-10 3 10 10 3-10 3-3 10-3-10-10-3Z"/>
      <path d="m38 329 4-13 4 13m509 0 4-12 4 12m-193 0 3-10 3 10M204 345q6-6 11 0 0 5-11 0m215-1q8-7 14 0 0 5-14 0"/>
    </g>
  </svg>;
  return <svg ref={scene} className={`sketch-art sketch-art-${kind}`} data-animated={visible && !reduced} viewBox="0 0 600 380" role="img" aria-labelledby={id}
    onPointerMove={event => {
      if (reduced || event.pointerType === "touch") return;
      const bounds = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty("--gaze-x", `${((event.clientX - bounds.left) / bounds.width - 0.5) * 5}px`);
      event.currentTarget.style.setProperty("--gaze-y", `${((event.clientY - bounds.top) / bounds.height - 0.5) * 4}px`);
    }}
    onPointerLeave={event => { event.currentTarget.style.setProperty("--gaze-x", "0px"); event.currentTarget.style.setProperty("--gaze-y", "0px"); }}>
    <title id={id}>{kind === "hero" ? "Para penjelajah menemukan poster lomba" : "Sekelompok teman bersiap mengikuti lomba"}</title>
    <defs><pattern id={`${id}-team-hatch`} width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V4.6" stroke="currentColor" strokeWidth="1.25"/></pattern></defs>
    <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path className="sketch-ground" pathLength="1" d="M34 327 Q280 323 565 328 M60 332 Q220 329 349 331"/>
      <path className="sketch-star" d="m77 83 8-17 6 18 19 3-16 11 3 19-15-12-17 6 7-17-12-13Z" fill="#D9D9D9"/>
      <path className="sketch-star sketch-star-small" d="m510 170 5-13 5 12 13 2-10 8 2 13-11-8-11 5 5-12-9-9Z" fill="#D9D9D9"/>
      <path d="M472 62c24-13 37 16 19 24-14 6-23-10-12-16 7-4 12 5 7 8 M125 350q7-9 13 0q-6 8-13 0"/>
      {kind !== "team" ? <>
        <g transform="rotate(-4 300 195)"><g className="sketch-paper">
          <path d="M193 62Q300 58 411 65L407 312Q294 317 190 309Z" fill="#FFFFFF"/>
          <path d="M202 72 401 75 397 302 201 300Z" strokeWidth="1"/>
          <path d="m269 55 64 1-2 22-64-3Z" fill="#CCCCCC"/>
          <text x="221" y="127" fill="currentColor" stroke="none" fontFamily="Outfit, system-ui, sans-serif" fontSize="36" fontWeight="700">{kind === "hero" ? "LOMBA!" : "CATATAN"}</text>
          {kind === "hero" ? <><path d="M276 159h59v26q-3 29-29 29-27-1-30-29ZM276 164h-17q-1 31 24 29m52-29h17q1 31-23 29m-23 21v24m-20 0h40" fill="#D9D9D9"/><path d="M224 263q67-4 149 0m-149 15h108"/></> : <>{[164, 207, 250].map(y => <g key={y}><path d={`M222 ${y-10}h20v20h-20z`}/><path d={`m226 ${y} 5 5 14-17M258 ${y-3}h113m-113 12h82`}/></g>)}</>}
        </g></g>
        <SketchCharacter kind={kind === "hero" ? "yeti" : "cat"} x={142} y={325} scale={1.05}/>
        <SketchCharacter kind="bird" x={450} y={322} scale={1.05}/>
      </> : <>
        <ellipse cx="298" cy="330" rx="213" ry="5" fill="currentColor" stroke="none" opacity=".1"/>
        <g className="team-podium">
          <path d="M90 326V260H255V220H370V280H500V326Z" fill="#FFFFFF"/>
          <path d="M90 260 98 253H255m0-33 8-7h115v60l130 0-8 7m8-7v49l-8 4M370 220l8-7" strokeWidth="1.4"/>
          <path d="M500 280 508 273V322L500 326Z" fill={`url(#${id}-team-hatch)`}/>
          <path d="M255 260v66m115-46v46M98 318h149m16-90h99m16 90h114" strokeWidth="1" opacity=".6"/>
          <path d="m100 269 8-6m-7 13 14-12m367 43 10-8m-7 15 8-7" strokeWidth=".8"/>
          <circle cx="313" cy="274" r="20" fill="#FFFFFF"/>
          <path d="m313 260 4 9 10 1-8 7 3 10-9-5-9 5 3-10-8-7 10-1Z" fill="#CCCCCC" strokeWidth="1.4"/>
          <path d="M163 290q11-5 22 0m-20 7h18m239 4q12-5 25 0m-23 7h20" strokeWidth="1.5"/>
        </g>
        <SketchCharacter kind="yeti" x={174} y={258} scale={1.05} hatch={`url(#${id}-team-hatch)`}/>
        <SketchCharacter kind="kid" x={313} y={176} scale={1.05} hatch={`url(#${id}-team-hatch)`}/>
        <SketchCharacter kind="cat" x={433} y={278} scale={1.05} hatch={`url(#${id}-team-hatch)`}/>
        <path className="sketch-star" d="M313 64V47m-38 27-10-10m86 10 10-10"/>
        <path d="M84 345q6-6 12 0-2 5-12 0m415 2q7-7 13 0-2 5-13 0m-292 8 2-5 2 5 3-7 2 7" strokeWidth="1.2"/>
      </>}
      <path d="m60 326 3-14 4 14m470 1 5-17 4 17m39-1 3-10 3 10"/>
    </g>
  </svg>;
}
