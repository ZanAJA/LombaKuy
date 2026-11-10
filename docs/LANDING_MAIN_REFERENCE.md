# Main landing redesign — 19 October 2026

## Reference and implementation

The public [ChainGPT Labs main page](https://labs.chaingpt.org/) shows a broad ruled grid, oversized display type behind a central dimensional object, split information cells, numbered sections, restrained technical labels, and a narrow side rail. Browser inspection found a `Webflow` generator meta tag and public script references to GSAP/ScrollTrigger, Swiper, Lenis, and Unicorn Studio. This is evidence of client-side delivery only; it does not reveal the site's complete or backend stack.

LombaLomba now uses those layout and motion principles with its own open-book/star sculpture, copy, content, and unchanged off-white/navy/indigo/icy-blue palette. The implementation honors the project's required React + Vite + TypeScript + Tailwind frontend and Go + Gin API. GSAP provides the entrance reveal, Lenis provides smooth scrolling when motion is allowed, and lazy Three.js renders original procedural models. Webflow, jQuery, the reference's canvas scene, fonts, logos, assets, and orange accent were not brought into the app.

The old `frontend/src/pages/Home.tsx` is retained as an inactive prototype; `HomeEditorial.tsx` is the active route. The former explorer concept PNG remains in `frontend/public/images` but is not loaded by the active landing. The active WebGL hero and fallback use the LombaLomba book/star mark.

## Changed files

- `design.md` — design direction and preserved tokens.
- `.hallmark/preflight.json` — design audit cache.
- `frontend/src/pages/HomeEditorial.tsx` — new active landing with functional CTAs, FAQ, demo labels, 3D controls, and Lenis lifecycle.
- `frontend/src/home-editorial.css` — full responsive ruled layout and controls.
- `frontend/src/App.tsx` — active page route, grid control wiring, scoped GSAP reveal, and removal of the in-product device preview mockup.
- `frontend/src/components/TopNav.tsx` — responsive navigation fit and demo labeling.
- `frontend/src/components/SideDock.tsx` — original LombaLomba rail without placeholder social destinations.
- `frontend/src/components/three/models.ts` — original hero book/star, orbit rings, and podium in place of the explorer bust.
- `frontend/src/components/three/ThreeArtwork.tsx` — supported Three.js shadow map setting.
- `frontend/src/styles.css` — clip horizontal overflow at the document root.
- `README.md`, `docs/ASSET_PROVENANCE.md`, `docs/REALTIME_3D.md` — current state and previous checkpoint clarification.
- `docs/screenshots/main-reference-desktop.jpg`, `docs/screenshots/main-reference-mobile.jpg` — actual local browser captures.
- This report.

No backend files or dependencies changed in this redesign.

## Commands and actual output

From `frontend`:

```text
npm run typecheck
> tsc --noEmit
Exit code: 0

npm run build
> tsc -b && vite build
vite v6.4.4 building for production...
✓ 1610 modules transformed.
dist/assets/index-DbAFQJaO.css         83.43 kB │ gzip: 15.00 kB
dist/assets/lenis-UToeslwx.js          19.95 kB │ gzip:  5.74 kB
dist/assets/ThreeArtwork-BS6lXztn.js 572.70 kB │ gzip: 146.78 kB
✓ built in 4.67s
Exit code: 0
```

Vite still warns that the deferred Three.js chunk exceeds its default 500 kB uncompressed threshold. That warning is not hidden. A production performance audit across devices has not been run.

## Browser verification

- The existing local Vite server serves `http://127.0.0.1:5173/`. Its proxied API health page returned `{"aiConfigured":false,"demo":true,"status":"ok"}` in the browser. A PowerShell localhost request was blocked by the shell sandbox, so the health assertion is based on the browser result.
- A clean tab rendered the hero in `webgl` mode with **23,864 triangles**, **34 draw calls**, and a sampled **30 FPS**. No browser errors or warnings appeared in that fresh tab at the checked point.
- At viewport widths 320, 375, 414, 768, and 1280 px, `documentElement.scrollWidth` equaled `clientWidth`. At 375 px, the live hero rendered in WebGL; the mobile header and bottom navigation remained visible.
- `MODE RINGAN` removed all Three.js canvases and selected the SVG fallback. `AKTIFKAN 3D` restored WebGL. `JEDA GERAK` set active canvases' `data-animating` to `false`; its pressed state and label changed, and the resume control restored the motion state.
- The grid toggle changed the landing's vertical rules from computed opacity `1` to `0` and back.
- The FAQ disclosure opened and showed its answer. The desktop primary CTA and mobile menu's Explore action both displayed `Explore Competitions` and left zero 3D canvases mounted.

## Scope and limits

All displayed competitions, the signed-in profile, notifications, and related examples remain fictional demo content. Upload, sourced chat, persisted auth, real invitations, and eligibility enforcement should be judged against their individual API status, not inferred from this landing. The responsive layout has been checked in the local browser; it is an original LombaLomba treatment inspired by the reference, not a pixel-identical copy or a claim about the reference's private implementation.
