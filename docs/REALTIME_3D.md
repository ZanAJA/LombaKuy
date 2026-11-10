# Real-time 3D implementation — 19 October 2026

## What is real 3D now

The landing page uses Three.js 0.186.1 and WebGL for four scenes:

- Hero at this initial checkpoint: original procedural explorer bust. The active main-page hero was replaced on 19 October 2026 with an extruded open-book/star mark, orbit rings, and podium; see `docs/LANDING_MAIN_REFERENCE.md`.
- Mission: nine beveled keycap meshes with generated text textures.
- Platform: cylindrical connections, torus joints, and extruded book tokens.
- Closing CTA: layered extruded book, star, spheres, and cylindrical podium.

These are meshes with geometry, depth, lights, materials, reflections, and subtle pointer-driven rotation. The renderer does not place the old PNG on a plane. No external model, HDRI, image texture, API, or account is required. The keycap text textures are drawn from text onto local canvases; all sculpture geometry is procedural TypeScript.

At this initial checkpoint, the PNG was the fallback. The active main page now uses an original book/star SVG fallback. Small icons remain efficient SVG/CSS rather than creating a WebGL context for every icon.

## Loading and accessibility

- `React.lazy` isolates the engine in a separate landing-only chunk.
- Intersection observers initialize scenes within 180 px of the viewport and dispose them outside that range. The renderer also stops its animation loop when the actual scene is offscreen or the document is hidden.
- Rendering targets 30 FPS. DPR is capped at 1.5 on desktop and 1.25 on small screens, with a reduction to 1 if sampled render cost is high.
- Reduced-motion, Save-Data, at most 2 logical cores, and reported memory at most 2 GB select the fallback. Unknown memory/CPU values do not automatically disqualify the device.
- Context creation failure, React/lazy-load errors, or WebGL context loss restore fallback content.
- Jeda gerak stops continuous animation while retaining the rendered model. Mode ringan removes the WebGL scenes; Aktifkan 3D restores them.
- Scene wrappers provide text descriptions; canvases are decorative and do not intercept pointer events or block buttons.
- Cleanup releases geometry, materials, generated textures, environment targets, shadow maps, renderer resources, animation loops, observers, and event listeners. Every mount gets a fresh canvas, including React Strict Mode remounts.

The lifecycle follows the Three.js [WebGLRenderer documentation](https://threejs.org/docs/pages/WebGLRenderer). The book/star uses beveled [ExtrudeGeometry](https://threejs.org/docs/pages/ExtrudeGeometry.html).

## Exact changed files

- `frontend/package.json`
- `frontend/package-lock.json`
- `frontend/src/pages/Home.tsx`
- `frontend/src/components/LiveArtwork.tsx` (new)
- `frontend/src/components/three/types.ts` (new)
- `frontend/src/components/three/models.ts` (new)
- `frontend/src/components/three/ThreeArtwork.tsx` (new)
- `frontend/src/three-artwork.css` (new)
- `README.md`
- `docs/ASSET_PROVENANCE.md`
- `docs/PHASE_0_1_AUDIT.md`
- `docs/REALTIME_3D.md` (this file)
- `docs/screenshots/3d-hero.jpg`
- `docs/screenshots/3d-keycaps.jpg`
- `docs/screenshots/3d-network.jpg`
- `docs/screenshots/3d-book.jpg`
- `docs/screenshots/3d-mobile.jpg`
- `docs/screenshots/3d-fallback.jpg`

No backend, data model, or secret configuration changed.

## Commands and actual output

From `frontend`:

```text
npm install three --fetch-retries=1 --fetch-timeout=20000 --loglevel=error
added 1 package, and audited 89 packages in 5s
found 0 vulnerabilities

npm install -D @types/three --fetch-retries=1 --fetch-timeout=20000 --loglevel=error
added 7 packages, and audited 96 packages in 3s
found 0 vulnerabilities

npm run typecheck
> tsc --noEmit
Exit code: 0

npm run build
> tsc -b && vite build
vite v6.4.4 building for production...
✓ 1609 modules transformed.
dist/assets/index-CHzIDiIB.js           282.46 kB | gzip: 87.05 kB
dist/assets/ThreeArtwork-T_8kE-8M.js    576.88 kB | gzip: 148.16 kB
✓ built in 4.99s
Exit code: 0
```

Vite reports its default warning for the lazy 3D chunk exceeding 500 kB uncompressed. The engine is intentionally deferred; the warning has not been suppressed. The 1.9 MB PNG was used at this checkpoint and is not rendered by the active main page. No production LCP, battery-life, or broad-device performance claim is made.

## Browser evidence

- Hero initialized as `data-render-mode=webgl`, 30,944 rendered triangles and 42 draw calls.
- Keycaps initialized as `webgl`, 10,692 rendered triangles and 27 draw calls.
- Circuit initialized as `webgl`, 30,376 rendered triangles and 54 draw calls; its renderer's one-second sample reported 30 FPS.
- Closing book initialized as `webgl`, 14,264 rendered triangles and 24 draw calls.
- Pointer movement via the left and right hero headings changed actual mesh rotation Y from -0.2850 to -0.1766 radians. Hero also reported a 30 FPS sample.
- Jeda gerak set the canvas animation state to false. Lightweight mode left zero canvases and made the fallback visible. Reactivation created a working WebGL scene with animation state true.
- After observers settled, the paused hero frame counter stayed at 1191 across separate browser checks.
- Navigating down to the circuit left only that scene in WebGL mode; the hero and keycap canvases were disposed.
- Home → Explore left zero canvases while the search screen remained available. Returning Home initialized a working scene again.
- An initial Strict Mode canvas-reuse/context-loss failure was reproduced and fixed by giving every setup a fresh canvas. No successful rendering was claimed before the corrected scene actually rendered.
- Subsequent checks retained only the original error at 2026-10-19T06:07:22.995Z in the browser's error history; no new error entries were observed. The GPU driver also emitted shader precision warnings during initial environment compilation.

Responsive DOM checks with the 3D scenes enabled:

| Viewport width | Client width | Scroll width | Overflowing headings | Overflowing buttons |
| --- | --- | --- | --- | --- |
| 320 | 305 | 305 | 0 | 0 |
| 375 | 360 | 360 | 0 | 0 |
| 414 | 399 | 399 | 0 | 0 |
| 768 | 753 | 753 | 0 | 0 |
| 1440 | 1425 | 1425 | 0 | 0 |

The 15 px difference is the vertical scrollbar. Mobile rendering was visually inspected at 375 px, and the hero canvas had a real 400 × 730 drawing buffer at that sample. Screenshots above show the actual browser render, including a separate fallback capture.

OS reduced-motion, context loss, low-memory hardware, and Save-Data branches are implemented but have not been forcibly simulated by changing the user's device settings. The manual lightweight fallback path was exercised directly. No automated GPU test suite was added; the evidence here is from browser interactions and renderer/DOM measurements.
