# Landing redesign — 19 October 2026

Reference: https://labs.chaingpt.org/residency

The user explicitly retained the original off-white, navy, indigo, icy blue, and silver palette. The implementation follows the reference's composition and interaction patterns while retaining LombaLomba content and original assets. It is not a claim of pixel identity with the reference, whose colors, branding, copy, proprietary display font, and artwork differ.

## Implemented

- Fixed 80 px desktop header, chamfered lower corners, separated brand/navigation/CTA cells, and a light theme after the hero.
- Full-height hero with a large original rendered explorer, two-line display heading, left action area, right benefit column, fine grid lines, and a book-mark navigation control.
- Mission heading and bordered two-column composition with original CSS keycaps.
- Four numbered product steps in the position of the reference's statistics strip. No invented traction metrics.
- Circuit illustration, inset feature heading, and six-card horizontal carousel with native scrolling and working previous/next limits.
- Category grid, clearly fictional competition strip, exclusive FAQ disclosures, centered closing CTA, dimensional book mark, and large footer wordmark.
- Native modal dialog for poster results with focus containment and Escape behavior. Unconfigured AI is reported as unavailable.
- Self-hosted Latin subsets of Wallpoet and Roboto Mono. Both installed font packages declare OFL-1.1. The original Manrope app typography remains available.
- GSAP/Lenis cleanup, live reduced-motion preference listener, graceful dynamic-import failure, and guards against empty animation targets.

## Exact changed files

- frontend/src/App.tsx
- frontend/src/components/Brand.tsx
- frontend/src/components/TopNav.tsx
- frontend/src/components/LandingArtwork.tsx (new)
- frontend/src/pages/Home.tsx
- frontend/src/residency.css
- frontend/src/styles.css
- frontend/package.json
- frontend/package-lock.json
- frontend/public/images/lombalomba-explorer.png (new original generated art)
- README.md
- docs/PHASE_0_1_AUDIT.md
- docs/LANDING_REDESIGN.md (this file)
- docs/ASSET_PROVENANCE.md (new)
- docs/screenshots/landing-desktop.jpg
- docs/screenshots/landing-platform.jpg
- docs/screenshots/landing-mobile.jpg

## Verification evidence

Browser checks used the running local Vite server and real DOM interactions, not mocked test assertions.

| Viewport width | Document client width | Document scroll width | Overflowing headings | Overflowing buttons |
| --- | --- | --- | --- | --- |
| 320 | 305 | 305 | 0 | 0 |
| 375 | 360 | 360 | 0 | 0 |
| 414 | 399 | 399 | 0 | 0 |
| 768 | 753 | 753 | 0 | 0 |
| 1440 | 1425 | 1425 | 0 | 0 |

The 15 px difference is the browser's vertical scrollbar. These measurements establish no horizontal page overflow or overflowing heading/button boxes; they do not prove identical pixels or comprehensive accessibility conformance.

- Cara kerja navigation: section top 100.4375 px, header theme changed to light.
- Feature carousel Next: scrollLeft changed from 0 to 380; Previous became enabled.
- FAQ click: first details.open became true and the expected answer was visible.
- Mobile menu: aria-expanded became true, nav display became flex; Escape closed it and focused Buka menu.
- Hero CTA opened the exploration screen with four fictional competitions.
- Hackathon category opened FutureHack 2026; Platform returned to the landing page with section top 99.671875 px.
- Poster chooser uploaded the local generated image as a test fixture. The unconfigured API returned the unavailable-service message. No successful AI extraction is claimed.
- Poster dialog: open true, focus on close button; Escape changed open to false and returned focus to Pindai poster.
- Console inspection found empty-target GSAP warnings during route changes; the animation setup now checks target count before creating a tween.

Commands run from frontend:

```text
npm install @fontsource/chakra-petch @fontsource/roboto-mono --fetch-retries=1 --fetch-timeout=20000 --loglevel=error
npm install @fontsource/wallpoet --fetch-retries=1 --fetch-timeout=20000 --loglevel=error
npm uninstall @fontsource/chakra-petch --loglevel=error
npm run typecheck
npm run build
```

Chakra Petch was an intermediate font candidate and is not retained. Final command output:

```text
> lombalomba-frontend@0.1.0 typecheck
> tsc --noEmit
Exit code: 0

> lombalomba-frontend@0.1.0 build
> tsc -b && vite build
vite v6.4.4 building for production...
✓ 1601 modules transformed.
✓ built in 4.14s
Exit code: 0

Frontend HTTP 200
{"aiConfigured":false,"demo":true,"status":"ok"}
```

After the empty-target guard was added, a fresh browser reload and Home → Explore → Home transition produced no new warning/error log entries; the browser log retained the six earlier warnings by timestamp. Reduced-motion behavior was reviewed in code, not tested through an emulated OS preference.

Visual evidence: `docs/screenshots/landing-desktop.jpg`, `docs/screenshots/landing-platform.jpg`, and `docs/screenshots/landing-mobile.jpg`. No automated test suite was added for this visual change. Backend persistence, auth, sourced RAG, and real invitations remain outside Phase 1.
