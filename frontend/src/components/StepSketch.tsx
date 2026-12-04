import { useEffect, useId, useRef, useState, type ReactNode } from "react";

// Hand-drawn illustrations for the three home-page steps (poster, details, team), redrawn 2026-12-04
// to replace OverviewSketch: one canvas size, consistent line weights (outline 2.2, detail 1.4),
// a short ground shadow and a few deliberate sparkles. Ink follows currentColor, so dark mode works.

type Kind = "poster" | "read" | "team";

const OUTLINE = 2.2;
const DETAIL = 1.4;

function Sparkle({ x, y, r }: { x: number; y: number; r: number }) {
  const k = r * 0.28;
  return <path d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`} strokeWidth={DETAIL} />;
}

function Poster({ hatch }: { hatch: string }) {
  return <>
    <g className="overview-main">
      <path d="M12 151q119 -4 238 -1" strokeWidth={DETAIL} />
      <g stroke="none" fill={hatch} opacity=".75"><path d="M138 152q56 -3 112 0q-56 6 -112 0Z" /></g>
      {/* the poster on the wall, framed by the camera's crop corners */}
      <g transform="translate(-24 -4) scale(.94)">
        <path d="M30 26V14h12M140 14h12v12M152 142v12h-12M42 154H30v-12" strokeWidth={OUTLINE} />
        <g transform="rotate(-3 91 84)">
          <path d="M42 20h98a3 3 0 0 1 3 3v122a3 3 0 0 1-3 3H42a3 3 0 0 1-3-3V23a3 3 0 0 1 3-3Z" fill="var(--palette-paper)" strokeWidth={OUTLINE} />
          <path d="M78 13l26-1 1 12-26 1Z" fill={hatch} strokeWidth={DETAIL} />
          <path d="M48 30h86v22H48Z" fill="currentColor" strokeWidth={DETAIL} />
          <text x="91" y="46" textAnchor="middle" fontFamily="Outfit, system-ui, sans-serif" fontWeight={800} fontSize="12.5" fill="var(--palette-paper)" stroke="none">LOMBA 2026</text>
          <path d="M79 62h24v8c0 9-5 15-12 15s-12-6-12-15Z" fill={hatch} strokeWidth={OUTLINE} />
          <path d="M79 65h-6c0 7 3 11 8 12M103 65h6c0 7-3 11-8 12M91 85v6M83 97h16l-2-6H85Z" strokeWidth={DETAIL} />
          <path d="M91 67l1.6 3.4 3.6.4-2.7 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.5 3.6-.4Z" fill="var(--palette-paper)" strokeWidth={1} />
          <path d="M50 106h11v10H50ZM50 109h11M53 104v4M58 104v4" strokeWidth={DETAIL} />
          <path d="M67 108h56" strokeWidth={OUTLINE} />
          <path d="M67 114h38" strokeWidth={DETAIL} />
          <path d="M50 126h44M50 133h36M50 140h40" strokeWidth={DETAIL} />
          <path d="M108 124h22v22h-22Z" strokeWidth={DETAIL} />
          <path d="M111 127h6v6h-6ZM121 127h6v6h-6ZM111 137h6v6h-6Z" fill="currentColor" strokeWidth={0.6} />
          <path d="M122 138h2M126 141h1M122 143h4M126 137v2" strokeWidth={1.2} />
        </g>
      </g>

      {/* upload box the cat sits on */}
      <path d="M210 122h34a4 4 0 0 1 4 4v25h-42v-25a4 4 0 0 1 4-4Z" fill="var(--palette-paper)" strokeWidth={OUTLINE} />
      <path d="M210 122h34a4 4 0 0 1 4 4v3h-42v-3a4 4 0 0 1 4-4Z" fill={hatch} strokeWidth={DETAIL} />
      <path d="M227 146v-11M222 139l5-5 5 5" strokeWidth={2} />
      <PosedCat x={227} y={123} scale={.4} hatch={hatch} flip />

      <PhotoKid x={179} y={119.8} scale={.76} hatch={hatch} />

      {/* the photo travelling from the phone to the upload box */}
      <path d="M150 34C162 4 196 8 203 64" strokeWidth={DETAIL} strokeDasharray="4 4" />
      <path d="M197 60l6 6 3-8" strokeWidth={DETAIL} />
    </g>
    <g className="overview-spark">
      <Sparkle x={250} y={34} r={5} />
      <Sparkle x={252} y={88} r={3.5} />
    </g>
  </>;
}

function RowIcon({ kind, y }: { kind: "date" | "team" | "fee" | "place"; y: number }) {
  switch (kind) {
    case "date": return <path d={`M57 ${y - 5}h12v11H57ZM57 ${y - 2}h12M60 ${y - 7}v4M66 ${y - 7}v4`} strokeWidth={DETAIL} />;
    case "team": return <path d={`M60 ${y - 3}a2.6 2.6 0 1 0 0.1 0M67 ${y - 4}a2.6 2.6 0 1 0 0.1 0M55.5 ${y + 6}c0-4 2-5.5 4.5-5.5s4.5 1.5 4.5 5.5M63.5 ${y + 3}c.8-2.5 2-3.5 3.5-3.5 2.5 0 4 1.5 4 5`} strokeWidth={DETAIL} />;
    case "fee": return <path d={`M56 ${y - 5}h15v10H56ZM63.5 ${y - 2}a2.6 2.6 0 1 0 0.1 0M58.5 ${y - 2}v4M68.5 ${y - 2}v4`} strokeWidth={DETAIL} />;
    default: return <path d={`M63 ${y + 7}c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11ZM63 ${y - 6}a2 2 0 1 0 .1 0`} strokeWidth={DETAIL} />;
  }
}

function Read({ hatch }: { hatch: string }) {
  const rows: { kind: "date" | "team" | "fee" | "place"; label: string; y: number; known: boolean }[] = [
    { kind: "date", label: "Tanggal", y: 54, known: true },
    { kind: "team", label: "Tim", y: 75, known: true },
    { kind: "fee", label: "Biaya", y: 96, known: false },
    { kind: "place", label: "Lokasi", y: 115, known: true },
  ];
  return <>
    <g className="overview-main">
      <path d="M12 151q120 -4 240 -1" strokeWidth={DETAIL} />
      <g stroke="none" fill={hatch} opacity=".75"><path d="M20 152q116 -3 232 0q-116 6 -232 0Z" /></g>
      {/* detail card */}
      <path d="M108 14h92a8 8 0 0 1 8 8v116a8 8 0 0 1-8 8h-92a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8Z" fill="var(--palette-paper)" strokeWidth={OUTLINE} />
      <path d="M108 22h14v14h-14Z" fill={hatch} strokeWidth={DETAIL} />
      <text x="128" y="31" fontFamily="Outfit, system-ui, sans-serif" fontWeight={800} fontSize="10.5" fill="currentColor" stroke="none">LOMBA 2026</text>
      <path d="M128 37h40" strokeWidth={DETAIL} />
      <path d="M100 45h108" strokeWidth={DETAIL} />
      {rows.map(row => <g key={row.kind}>
        <g transform="translate(51 0)"><RowIcon kind={row.kind} y={row.y} /></g>
        <text x="128" y={row.y + 3} fontFamily="DM Sans, system-ui, sans-serif" fontWeight={600} fontSize="9" fill="currentColor" stroke="none">{row.label}</text>
        <path d={`M164 ${row.y + 1}h16`} strokeWidth={DETAIL} opacity=".7" />
        {row.known
          ? <path d={`M186 ${row.y}l4 4 8-9`} strokeWidth={OUTLINE} />
          : <g><circle cx="193" cy={row.y} r="7" strokeWidth={DETAIL} strokeDasharray="2.6 2.4" /><text x="193" y={row.y + 3.8} textAnchor="middle" fontFamily="Outfit, system-ui, sans-serif" fontWeight={800} fontSize="10.5" fill="currentColor" stroke="none">?</text></g>}
      </g>)}
      {/* official source chip */}
      <path d="M112 126h66a6.5 6.5 0 0 1 0 13h-66a6.5 6.5 0 0 1 0-13Z" strokeWidth={DETAIL} />
      <path d="M113 134l3-3a2.5 2.5 0 0 1 3.5 3.5l-1.5 1.5M119 131l-3 3a2.5 2.5 0 0 1-3.5-3.5" strokeWidth={1.1} />
      <text x="124" y="135.5" fontFamily="DM Sans, system-ui, sans-serif" fontWeight={600} fontSize="8.5" fill="currentColor" stroke="none">sumber resmi</text>

      {/* magnifying glass over the team row, held by the monster */}
      <path d="M117 86L99 104" strokeWidth={6} />
      <path d="M117 86L99 104" strokeWidth={2.6} stroke="var(--palette-paper)" />
      <circle cx="128" cy="75" r="15" fill="var(--palette-paper)" strokeWidth={OUTLINE + .4} />
      <text x="128" y="80" textAnchor="middle" fontFamily="DM Sans, system-ui, sans-serif" fontWeight={700} fontSize="14" fill="currentColor" stroke="none">Tim</text>
      <path d="M118 66a12 12 0 0 1 7-4" strokeWidth={1.2} />
      <ReadingYeti x={46} y={151} scale={.56} hatch={hatch} />

      {/* the kid checks the row off */}
      <PointingKid x={230} y={126.4} scale={.6} hatch={hatch} />
    </g>
    <g className="overview-spark">
      <Sparkle x={22} y={42} r={6} />
      <Sparkle x={236} y={30} r={5} />
    </g>
  </>;
}

// Kid parts shared by the step 1 and step 2 poses.
function KidLegs({ hatch }: { hatch: string }) {
  return <>
    <path d="M-15 -6 L-3 -6 C-3 8 -5 20 -6 30 L-15 30 C-15 18 -16 6 -15 -6 Z" />
    <path d="M3 -6 L15 -6 C18 6 21 16 25 26 L15 30 C11 18 6 6 3 -6 Z" />
    <path d="M3 -6 L15 -6 C18 6 21 16 25 26 L15 30 C11 18 6 6 3 -6 Z" fill={hatch} stroke="none" />
    <path className="k" d="M-17 30 C-20 34 -20 40 -14 41 L-2 41 C2 40 0 34 -5 30 Z" />
    <path className="k" d="M14 29 C11 34 13 41 19 41 L30 40 C34 38 31 30 25 26 Z" />
    <path d="M-20 -4 C-22 -20 -18 -38 -10 -44 L10 -44 C18 -38 22 -20 20 -4 Z" />
    <path className="n thick" d="M-19.5 -14 L19.5 -14 M-18.5 -26 L18.5 -26 M-14 -36 L14 -36" />
  </>;
}

function KidHead({ tilt, children }: { tilt: number; children: ReactNode }) {
  return <g transform={`rotate(${tilt} 0 -60)`}>
    <circle cx="-17" cy="-58" r="4" />
    <circle cx="17" cy="-58" r="4" />
    <circle cx="0" cy="-60" r="17" />
    <path className="n thin" d="M-11 -53 l2 -2 M-8 -53 l2 -2 M8 -53 l2 -2 M11 -53 l2 -2" />
    {children}
    <path d="M-15 -70 C-14 -87 14 -87 15 -70 Z" />
    <path d="M-27 -68 C-16 -75 16 -75 27 -68 C18 -63 -18 -63 -27 -68 Z" />
    <path className="n thick" d="M-14.5 -74 C-6 -77 6 -77 14.5 -74" />
  </g>;
}

// Step 1: the kid snaps the poster with a phone held out, one eye shut to aim.
function PhotoKid({ x, y, scale, hatch }: { x: number; y: number; scale: number; hatch: string }) {
  return <g className="sketch-character" transform={`translate(${x} ${y}) scale(${scale})`}>
    <KidLegs hatch={hatch} />
    <path className="n" d="M17 -38 C29 -34 33 -25 29 -18 C27 -14 23 -12 19 -12" />
    <circle cx="18" cy="-12" r="3.6" />
    <path className="n" d="M-17 -38 C-26 -44 -34 -52 -40 -60" />
    <g transform="rotate(-10 -47 -84)">
      <path d="M-57 -104h20a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4h-20a4 4 0 0 1-4-4v-32a4 4 0 0 1 4-4Z" />
      <path d="M-57 -98h20v26h-20Z" className="n thin" />
      <path d="M-55 -96h16v6h-16Z" className="k" />
      <path d="M-55 -87h16v12h-16Z" fill={hatch} className="thin" />
      <path className="n thin" d="M-50 -101h6" />
    </g>
    <circle cx="-41" cy="-61" r="5" />
    <path className="n thin" d="M-66 -104 l-4 -3 M-67 -92 l-5 0 M-66 -80 l-4 3" />
    <KidHead tilt={-7}>
      <path className="n" d="M-8 -61 q3.5 -3 7 0" />
      <circle className="k" cx="5" cy="-60" r="2.5" />
      <path className="n" d="M-6 -50 C-2 -46 3 -46 6 -50" />
    </KidHead>
  </g>;
}

// Step 2: the kid points at a checked row, mouth open.
function PointingKid({ x, y, scale, hatch }: { x: number; y: number; scale: number; hatch: string }) {
  return <g className="sketch-character" transform={`translate(${x} ${y}) scale(${scale})`}>
    <KidLegs hatch={hatch} />
    <path className="n" d="M17 -38 C29 -34 33 -25 29 -18 C27 -14 23 -12 19 -12" />
    <circle cx="18" cy="-12" r="3.6" />
    <path className="n" d="M-17 -38 C-24 -52 -30 -66 -36 -77" />
    <path className="thick n" d="M-42 -82 L-52 -88" />
    <circle cx="-39" cy="-80" r="5" />
    <KidHead tilt={-8}>
      <circle className="k" cx="-7" cy="-61" r="2.5" />
      <circle className="k" cx="5" cy="-61" r="2.5" />
      <path className="k" d="M-6 -51 C-5 -44 2 -44 3 -51 Z" />
    </KidHead>
  </g>;
}

// Step 2: the monster leans in and reads the card through the magnifier, curious.
function ReadingYeti({ x, y, scale, hatch }: { x: number; y: number; scale: number; hatch: string }) {
  return <g className="sketch-character" transform={`translate(${x} ${y}) scale(${scale}) rotate(5 0 0)`}>
    <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" />
    <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" fill={hatch} stroke="none" />
    <path d="M-30 -104 C-40 -112 -44 -124 -40 -138 C-32 -129 -22 -122 -13 -114 Z" />
    <path d="M18 -114 C26 -124 36 -130 47 -133 C45 -120 41 -110 32 -101 Z" />
    <path className="n" d="M-38 -124 L-28 -119 M39 -125 L33 -116" />
    <path d="M-44 -2 C-54 -28 -54 -66 -42 -90 C-32 -110 -14 -118 2 -118 C22 -118 40 -108 48 -88 C58 -64 58 -28 48 -2 C30 4 -26 4 -44 -2 Z" />
    <path d="M40 -96 C54 -66 54 -30 46 -4 C40 -2 34 -1 30 0 C40 -30 42 -64 33 -101 Z" fill={hatch} stroke="none" />
    <path className="n" d="M-7 -117 C-5 -126 1 -128 3 -120 C5 -127 11 -126 11 -116" />
    <path className="n" d="M-48 -62 C-22 -50 10 -32 49 -26 M-50 -52 C-24 -40 8 -22 49 -16" />
    <path d="M-44 -2 C-48 -14 -30 -19 -23 -7 C-21 0 -33 4 -44 -2 Z" />
    <path d="M44 -2 C48 -14 30 -19 23 -7 C21 0 33 4 44 -2 Z" />
    <path className="n thin" d="M-37 -4 l1 -4 M-31 -3 l1 -4 M37 -4 l-1 -4 M31 -3 l-1 -4" />
    {/* eyes on the card, one brow up */}
    <circle cx="-13" cy="-88" r="8" /><circle cx="15" cy="-90" r="8" />
    <circle className="k" cx="-9.5" cy="-89" r="3.6" /><circle className="k" cx="18.5" cy="-91" r="3.6" />
    <path className="n" d="M-22 -100 C-17 -103 -10 -103 -6 -100 M7 -106 C12 -110 19 -109 23 -104" />
    <ellipse className="k" cx="4" cy="-70" rx="4.5" ry="5.5" />
    {/* resting arm and the arm holding the magnifier */}
    <path d="M-46 -60 C-62 -50 -63 -29 -51 -19 C-45 -15 -38 -19 -40 -28 C-43 -36 -40 -46 -36 -52" />
    <path d="M40 -66 C54 -74 66 -80 76 -86 L82 -76 C70 -70 58 -62 46 -54 Z" />
    <ellipse cx="82" cy="-80" rx="8" ry="7" />
    <path className="n thin" d="M78 -86 l3 4 M83 -87 l2 4" />
  </g>;
}

// Posed versions of the crew, drawn only for this scene (the hero keeps its own standing poses).
// Same faces, outfits and line classes as SketchCharacter, so the ink and dark mode match.
function PosedKid({ x, y, scale, hatch }: { x: number; y: number; scale: number; hatch: string }) {
  return <g className="sketch-character" transform={`translate(${x} ${y}) scale(${scale})`}>
    {/* legs mid-stride toward the open spot: back knee bent with the heel lifted, front foot planted heel-first */}
    <path d="M-14 -6 L-3 -6 C-1 4 1 12 0 18 C-5 26 -11 32 -17 38 L-25 32 C-20 27 -15 22 -12 16 C-13 8 -14 1 -14 -6 Z" />
    <path className="k" d="M-25 30 C-30 33 -30 37 -26 38 L-13 43 C-9 43 -10 39 -15 36 Z" />
    <path d="M3 -6 L14 -6 C18 8 22 22 26 35 L17 37 C13 24 8 10 3 -6 Z" />
    <path d="M3 -6 L14 -6 C18 8 22 22 26 35 L17 37 C13 24 8 10 3 -6 Z" fill={hatch} stroke="none" />
    <path className="k" d="M15 35 C13 40 16 43 21 43 L33 40 C37 38 36 33 30 33 Z" />
    {/* upper body leans forward a little, weight on the front foot */}
    <g transform="rotate(5 0 -6)">
    {/* torso, turned slightly toward the open spot */}
    <path d="M-19 -4 C-21 -20 -17 -38 -9 -44 L11 -44 C19 -38 22 -20 20 -4 Z" />
    <path className="n thick" d="M-18.5 -14 L19.5 -14 M-17.5 -26 L18.5 -26 M-13 -36 L14 -36" />
    {/* hand on hip */}
    <path className="n" d="M-17 -38 C-29 -34 -33 -25 -29 -18 C-27 -14 -23 -12 -19 -12" />
    <circle cx="-18" cy="-12" r="3.6" />
    {/* waving arm, raised high */}
    <path className="n" d="M17 -38 C25 -46 30 -60 31 -76" />
    <path d="M27 -78 C26 -86 31 -90 35 -88 C38 -91 42 -88 40 -84 C42 -80 38 -75 33 -76 C30 -75 27 -76 27 -78 Z" />
    <path className="n thin" d="M44 -94 l5 -4 M47 -84 l7 -1 M36 -98 l1 -6" />
    {/* head tilted toward the wave, calling out */}
    <g transform="rotate(8 0 -60)">
      <circle cx="-17" cy="-58" r="4" />
      <circle cx="17" cy="-58" r="4" />
      <circle cx="0" cy="-60" r="17" />
      <path className="n thin" d="M-11 -53 l2 -2 M-8 -53 l2 -2 M8 -53 l2 -2 M11 -53 l2 -2" />
      <circle className="k" cx="-4.5" cy="-60" r="2.5" />
      <circle className="k" cx="8" cy="-60" r="2.5" />
      <path className="k" d="M-4 -50 C-3 -43 4 -43 5 -50 Z" />
      <path d="M-15 -70 C-14 -87 14 -87 15 -70 Z" />
      <path d="M-27 -68 C-16 -75 16 -75 27 -68 C18 -63 -18 -63 -27 -68 Z" />
      <path className="n thick" d="M-14.5 -74 C-6 -77 6 -77 14.5 -74" />
    </g>
    </g>
  </g>;
}

function PosedYeti({ x, y, scale, hatch }: { x: number; y: number; scale: number; hatch: string }) {
  return <g className="sketch-character" transform={`translate(${x} ${y}) scale(${scale}) rotate(4 0 0)`}>
    {/* backpack, horns, body as in the hero */}
    <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" />
    <path d="M-40 -92 C-62 -92 -70 -76 -68 -56 L-66 -30 C-64 -18 -54 -16 -44 -20 Z" fill={hatch} stroke="none" />
    <path d="M-30 -104 C-40 -112 -44 -124 -40 -138 C-32 -129 -22 -122 -13 -114 Z" />
    <path d="M18 -114 C26 -124 36 -130 47 -133 C45 -120 41 -110 32 -101 Z" />
    <path className="n" d="M-38 -124 L-28 -119 M39 -125 L33 -116" />
    <path d="M-44 -2 C-54 -28 -54 -66 -42 -90 C-32 -110 -14 -118 2 -118 C22 -118 40 -108 48 -88 C58 -64 58 -28 48 -2 C30 4 -26 4 -44 -2 Z" />
    <path d="M40 -96 C54 -66 54 -30 46 -4 C40 -2 34 -1 30 0 C40 -30 42 -64 33 -101 Z" fill={hatch} stroke="none" />
    <path className="n" d="M-7 -117 C-5 -126 1 -128 3 -120 C5 -127 11 -126 11 -116" />
    <path className="n" d="M-48 -62 C-22 -50 10 -32 49 -26 M-50 -52 C-24 -40 8 -22 49 -16" />
    {/* feet planted apart */}
    <path d="M-44 -2 C-48 -14 -30 -19 -23 -7 C-21 0 -33 4 -44 -2 Z" />
    <path d="M44 -2 C48 -14 30 -19 23 -7 C21 0 33 4 44 -2 Z" />
    <path className="n thin" d="M-37 -4 l1 -4 M-31 -3 l1 -4 M37 -4 l-1 -4 M31 -3 l-1 -4" />
    {/* eyes looking at the open spot, happy brows, toothy grin */}
    <circle cx="-15" cy="-88" r="8" /><circle cx="13" cy="-90" r="8" />
    <circle className="k" cx="-12" cy="-88" r="3.6" /><circle className="k" cx="16" cy="-90" r="3.6" />
    <path className="n" d="M-24 -101 C-19 -105 -12 -105 -8 -101 M5 -103 C10 -107 17 -107 21 -103" />
    <path d="M-14 -76 C-8 -64 10 -64 16 -78 C6 -74 -6 -73 -14 -76 Z" />
    <path className="n thin" d="M-6 -74.5 l1 5 M2 -74.5 l0 5.5 M9 -76 l-1 5" />
    {/* clipboard held up in both hands */}
    <g transform="rotate(-7 4 -40)">
      <path d="M-14 -64 h36 v46 h-36 Z" />
      <path className="k" d="M-2 -68 h12 v7 h-12 Z" />
      <path className="n" d="M-8 -52 l3 3 5 -6 M-8 -40 l3 3 5 -6 M-8 -28 l3 3 5 -6" />
      <path className="n thin" d="M4 -52 h12 M4 -40 h10 M4 -28 h12" />
    </g>
    <path d="M-30 -48 C-38 -44 -36 -32 -27 -32 C-20 -33 -19 -44 -24 -48 Z" />
    <path d="M30 -52 C38 -48 37 -36 28 -36 C21 -37 21 -48 25 -52 Z" />
    <path className="n" d="M-44 -58 C-40 -52 -36 -49 -31 -47 M46 -60 C42 -56 37 -53 31 -52" />
  </g>;
}

function PosedCat({ x, y, scale, hatch, flip = false }: { x: number; y: number; scale: number; hatch: string; flip?: boolean }) {
  return <g className="sketch-character" transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
    {/* tail curled up behind */}
    <path d="M-16 -4 C-40 -4 -50 -26 -42 -48 C-38 -58 -26 -58 -26 -48 C-26 -42 -32 -42 -32 -46 C-36 -34 -30 -18 -14 -14 Z" />
    <path className="n thin" d="M-40 -20 l-5 4 M-44 -34 l-6 1" />
    {/* sitting body */}
    <path d="M-22 0 C-28 -18 -24 -42 -14 -52 L14 -52 C24 -42 28 -18 22 0 C10 3 -10 3 -22 0 Z" />
    <path d="M-14 -46 C-24 -36 -26 -16 -22 0 C-18 1 -14 2 -12 2 C-16 -14 -16 -32 -10 -46 Z" fill={hatch} stroke="none" />
    <path className="n" d="M-8 -30 L-9 -1" />
    <path d="M-16 1 C-16 -5 -3 -5 -3 1 Z M3 1 C3 -5 16 -5 16 1 Z" />
    {/* paw raised, beckoning toward the open spot */}
    <path className="n" d="M12 -40 C22 -48 32 -64 36 -82" />
    <path d="M33 -96 C36 -103 46 -102 47 -94 C48 -87 44 -82 39 -82 C34 -82 31 -86 32 -90 C32 -92 32 -94 33 -96 Z" />
    <path className="n thin" d="M37 -97 l1 4 M42 -98 l0 4" />
    <path className="n thin" d="M51 -101 l5 -4 M53 -90 l7 0 M51 -80 l5 3" />
    {/* scarf */}
    <path className="a" d="M-18 -55 C-6 -49 6 -49 18 -55 L17 -46 C6 -40 -6 -40 -17 -46 Z" />
    <path className="a" d="M-9 -45 L-18 -32 L-6 -37 Z" />
    {/* head tilted, eyepatch, looking right */}
    <g transform="rotate(10 0 -72)">
      <path d="M-22 -86 L-25 -107 L-7 -96 Z" />
      <path d="M8 -96 L23 -108 L22 -86 Z" />
      <path className="n thin" d="M-20 -92 L-21 -101 M18 -101 L18 -92" />
      <path d="M-26 -70 C-28 -88 -16 -98 0 -98 C16 -98 28 -88 26 -70 C24 -56 12 -50 0 -50 C-12 -50 -24 -56 -26 -70 Z" />
      <path className="n" d="M-26 -80 C-14 -83 4 -87 25 -93" />
      <ellipse className="k" cx="-10" cy="-76" rx="7.5" ry="6.5" />
      <circle cx="10" cy="-76" r="6" />
      <circle className="k" cx="12.4" cy="-76" r="2.8" />
      <path className="k" d="M-2.5 -68 L2.5 -68 L0 -64.5 Z" />
      <path className="n" d="M0 -64.5 C-1 -60.5 -5 -60.5 -6 -62.5 M0 -64.5 C1 -60.5 5 -60.5 6 -62.5" />
      <path className="n thin" d="M-15 -66 L-29 -68 M-15 -63 L-28 -59 M15 -66 L29 -68 M15 -63 L28 -59" />
    </g>
  </g>;
}

function Team({ hatch }: { hatch: string }) {
  return <>
    <g className="overview-main">
      {/* one hand-drawn ground shadow under the group, and a dashed spot for the newcomer */}
      <path d="M12 151q82-4 162-1" strokeWidth={DETAIL} />
      <g stroke="none" fill={hatch} opacity=".75"><path d="M18 152q76-3 150 0q-72 6-150 0Z" /></g>
      <ellipse cx="212" cy="151" rx="21" ry="3.6" strokeWidth={DETAIL} strokeDasharray="3.4 3" />

      <PosedYeti x={46} y={150} scale={.54} hatch={hatch} />
      <PosedKid x={140} y={124} scale={.62} hatch={hatch} />
      <PosedCat x={90} y={151} scale={.5} hatch={hatch} />

      {/* the open spot, stepping in */}
      <g transform="rotate(7 212 150)">
        <g strokeWidth={DETAIL} strokeDasharray="4 3.4">
          <circle cx="212" cy="88" r="11" />
          <path d="M194 149c0-24 7-46 18-46s18 22 18 46" />
        </g>
        <circle cx="227" cy="74" r="8" fill="var(--palette-paper)" strokeWidth={DETAIL} />
        <path d="M227 70v8M223 74h8" strokeWidth={2} />
      </g>
      <path d="M190 110h-8M188 122h-10M190 134h-7" strokeWidth={DETAIL} />

      {/* speech bubble from the kid */}
      <path d="M158 12h64a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-50l-14 12 4-12h-4a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8Z" fill="var(--palette-paper)" strokeWidth={OUTLINE} />
      <text x="190" y="31.5" textAnchor="middle" fontFamily="Outfit, system-ui, sans-serif" fontWeight={700} fontSize="11" fill="currentColor" stroke="none">Butuh 1 lagi!</text>
    </g>
    <g className="overview-spark">
      <Sparkle x={20} y={44} r={6} />
      <Sparkle x={248} y={118} r={4} />
    </g>
  </>;
}

const LABELS: Record<Kind, string> = {
  poster: "Anak memotret poster lomba dengan ponsel, kucing menunggu di kotak unggah",
  read: "Monster membaca kartu info lomba dengan kaca pembesar, anak menunjuk baris yang sudah dicentang, biaya masih tanda tanya",
  team: "Kru Kompekan mencari satu anggota tim lagi",
};

export function StepSketch({ kind }: { kind: Kind }) {
  const id = useId().replace(/:/g, "");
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
  const hatch = `url(#${id}-hatch)`;
  const art: Record<Kind, ReactNode> = { poster: <Poster hatch={hatch} />, read: <Read hatch={hatch} />, team: <Team hatch={hatch} /> };
  return <svg ref={scene} data-visible={visible} viewBox="0 0 260 172" role="img" aria-label={LABELS[kind]} className={`overview-sketch step-sketch sketch-art step-sketch-${kind}`}>
    <defs>
      <pattern id={`${id}-hatch`} width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V4.4" stroke="currentColor" strokeWidth="1.1" /></pattern>
      <filter id={`${id}-ink`} x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="7" result="noise" /><feDisplacementMap in="SourceGraphic" in2="noise" scale="1.1" xChannelSelector="R" yChannelSelector="G" /></filter>
    </defs>
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${id}-ink)`}>
      {art[kind]}
    </g>
  </svg>;
}
