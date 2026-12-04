# Hero refinement — 20 October 2026

## Responsive polish follow-up

Changed `frontend/src/home-editorial.css` and `frontend/src/components/three/ThreeArtwork.tsx`: taller display lettering, larger lead copy, CTA closer to its copy, aligned control divider, a shorter phone stage, and a narrower original sculpture with more directional contrast. No palette changes or extra promotional elements. Desktop and mobile captures were replaced with the current render.

Commands from `frontend`: `npm run typecheck` passed; `npm run build` passed with 1610 modules transformed in 14.52s. The lazy Three.js chunk is 576.54 kB (147.98 kB gzip), retaining the existing 500 kB warning.

Current browser checks: 320, 375, 414, 768, 1024 and 1440px all returned `overflow: false`; all four hero buttons fit their widths. Desktop, 375px phone and 768px tablet were visually inspected. Phone WebGL rendered successfully; the tablet lightweight toggle returned `fallback` and restored the activate/deactivate controls. These are browser checks, not automated unit tests.

## Earlier refinement

The hero uses a split LOMBA / LOMBA headline, a central original Three.js book, and copy and actions aligned to a shared horizontal rule. The previous clipped slogan, separate upload strip, decorative spheres, and pill-shaped fallback were removed. The gray/navy/indigo palette remains intact. The reference screenshot supplied by the user informed the grid proportions; this is not a claim of pixel-identical rendering.

## Changed files

- `frontend/src/pages/HomeEditorial.tsx`: fitted brand heading and a single clickable poster card.
- `frontend/src/home-editorial.css`: hero grid, responsive heading and actions, navigation type, and static fallback.
- `frontend/src/components/three/models.ts`: removed the hero's floating spheres.
- `frontend/src/components/three/ThreeArtwork.tsx`: camera fits both the stage width and height.
- `design.md`: records the hero layout rule.
- `README.md`: links this report.
- `docs/HERO_REFINEMENT.md`: this report.
- `docs/screenshots/hero-refined-desktop.png`: 1440px browser capture.
- `docs/screenshots/hero-refined-mobile.png`: 375px browser capture.

## Commands and actual results

From `C:\Users\izyan\Kompekan\frontend`:

```text
npm run typecheck
> tsc --noEmit
(passed)

npm run build
> tsc -b && vite build
vite v6.4.4 building for production...
✓ 1610 modules transformed.
✓ built in 6.39s
```

Vite still warns that the lazy Three.js chunk exceeds 500 kB (576.43 kB minified, 147.95 kB gzip). No new test framework or dependencies were added.

## Browser checks

At 320, 375, 414, 768, 1024, and 1440px, document width did not exceed viewport width; hero heading spans and button content fitted their boxes. Desktop, tablet, and phone screenshots were inspected visually. The upload card opened the existing poster upload panel, and the primary action opened Explore Competitions. Mode ringan switched to the SVG fallback and back to WebGL. A mouse drag changed the model rotation, with `data-rotation-y=0.0269` observed during the interaction; Home reset remains wired through the existing keyboard control.

The live local preview is `http://127.0.0.1:5173/`. These checks cover this hero change, not full application accessibility or production readiness.

Design review: Philosophy 4, Hierarchy 4, Execution 4, Specificity 4, Restraint 5, Variety 4.
