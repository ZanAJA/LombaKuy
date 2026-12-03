# LombaLomba — editorial AI competition platform prototype

A high-fidelity, responsive **React + TypeScript** frontend with a **Go + Gin** API.
Visual inspiration: bold editorial/grid layouts, an off-white canvas, midnight navy,
muted indigo/lavender, soft translucent orbs. The identity and elements are original.

The supplied handoff is the starting prototype. Phase 0 audit and Phase 1 landing work
are recorded in [`docs/PHASE_0_1_AUDIT.md`](docs/PHASE_0_1_AUDIT.md). The master product
requirements remain in [`docs/LOMBALOMBA_MASTER_SPEC.md`](docs/LOMBALOMBA_MASTER_SPEC.md).

The Explore catalog uses the same editorial layout as the landing page. Search covers
competition names, organizers, fields, tags, and themes; active search, category and
university filters can be removed individually. Deadline ordering parses the catalog's
date text explicitly. Cards surface the deadline and campus rule, with bookmarks beside
the title. The catalog still contains fictional data; its earlier demo labels were removed
from the interface at the user's request.

The landing hero uses an original book-and-star Three.js sculpture inside a glass
chamber with restrained pearl satellites. A local transparent render at
`frontend/public/images/hero-chamber.png` is shown while WebGL loads and when
reduced motion, low-power mode, or WebGL failure disables the live scene.

## Stack

Application spacing follows [UI layout rules](docs/UI_LAYOUT_RULES.md), adapted
from mbg-web's page shell, headers, and card components.
The landing page uses ChainGPT Labs as a composition reference: a broad display
heading, 1:2:1 hero grid, ruled section headings, and responsive stacked content.
It retains LombaKuy colors, branding, original artwork, and functional navigation.
The hero uses divided side panels, functional Explore/Team cells, and a four-by-four
artwork grid, with a shorter central stage to reduce empty space on wide screens.
The homepage competition section uses a searchable poster carousel adapted from
the supplied hanging-print reference. It displays uncropped catalog poster images,
explicit missing-art placeholders, organizer/deadline/status metadata, and detail
navigation. Touch scrolling, mouse drag, keyboard navigation and text controls are
supported; there is no autoplay, and reduced motion disables sheet rotation.

UI actions use text labels without arrow icons. The landing artwork respects the
system reduced-motion preference; the separate animation pause button is removed.
Typography uses locally bundled Roboto Mono for body text and controls. Section
headings and the website name use Wallpoet, a geometric display face chosen to
approximate the supplied lettering reference.

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, **TypeScript (.ts / .tsx)** |
| UI | Tailwind CSS v4, design tokens, custom responsive CSS, Lucide icons |
| Animation | GSAP and Lenis (disabled for reduced motion) |
| API | Golang 1.23+, Gin |
| AI (optional) | Google Gemini / OpenAI Responses API (server-side only) |
| Persistence | Normalized PostgreSQL tables (`backend/migrations/003_relational.sql`) when `DATABASE_URL` is set; local JSON file store otherwise (development only) |

No handwritten JavaScript files are required in this project. Vite compiles
TypeScript to JavaScript for browsers automatically.

## Run locally

The supplied liquid-glass reveal plays with the LombaKuy mark once per browser-tab
session, including direct page entry. Internal navigation is immediate and never
replays the intro. After 5.5 seconds, a 900ms fade reveals the website smoothly.
The opening canvas is black and preserves the megaphone SVG's white fill, black
sketch lines, and hatch details, including the non-WebGL fallback.
There is no skip button; Escape begins the fade. Reduced-motion users skip the intro.
The bounded timeout prevents the intro from blocking access if WebGL fails.
The shader component retains its supplied MIT source attribution and loads lazily.

On Windows, run `./start-local.ps1` from the repository root in your own PowerShell
terminal. It starts the Go API from source and Vite on ports 8080 and 5173, then checks
both endpoints. The API uses PostgreSQL when `DATABASE_URL` in `backend/.env` points at a
reachable server; otherwise the launcher sets `LOMBAKUY_STORAGE=local` and warns that data
goes to the development file store instead. Logs are written to your temp folder.
The in-app browser may not be able to reach servers started inside an automated tool
session; use this launcher from your desktop terminal and open the URL it prints.

**Terminal 1 — Go API**

```sh
cd backend
go mod tidy
# Optional: copy .env.example to .env and configure the Go-only AI key locally.
go run .
```

On Windows PowerShell, use `Copy-Item .env.example .env` from `backend/`, then edit
`backend/.env` locally. The Go process reads this file on startup. Never commit it.

**Terminal 2 — React website**

```sh
cd frontend
npm install
npm run typecheck
npm run build
npm run dev
```

Open `http://localhost:5173` (or the next available Vite port, such as `5174`).
Vite proxies `/api` to Go at `http://localhost:8080`. The Go development
origin allowlist permits ports 5173 and 5174.

## Pages & demo interactions

- **Landing:** Indonesian editorial grid on `#E4E4E4`, original live Three.js
  book/star mark with an SVG fallback, open-source Wallpoet/Roboto Mono typography,
  GSAP/Lenis only when motion is allowed, a four-step product path, fictional cards.
- **Explore:** query, category filters, cross-campus filter, competition cards.
- **Detail:** competition poster, rules, deadlines, AI Chat sidebar, source labels.
- **Accounts & profile:** Go-backed registration/login/logout, profile editing, privacy opt-in and availability.
- **Team Matching:** registered opt-in candidates, backend university constraints, real stored invitations and shared group rosters. No fabricated scores.
- **Group management:** rename, ownership transfer, remove member, leave group, invitation accept/decline/cancel.
- **Poster Extraction:** upload PNG/JPG/WebP, Go validates file type/size and sends the
  image to a multimodal LLM when a key is configured. Review the result, correct fields,
  and save a private draft with its owner-only poster image. Missing info remains unknown.
  Manual review and private draft saving work without an AI key.

## API

```text
GET  /api/health
GET  /api/competitions
GET  /api/competitions/:id
GET  /api/competitions/:id/matches?university=all|same|cross
POST /api/competitions/:id/ask               {"question":"..."}
POST /api/posters/extract                     multipart: poster=<image>
GET  /api/drafts
POST /api/drafts                              reviewed private draft JSON
PATCH /api/drafts/:id                         edited private draft JSON
POST /api/drafts/:id/poster                   multipart: poster=<image>
GET  /api/drafts/:id/poster                   owner-only image
```

## Important limitations

1. **All catalog competitions are fictional demonstration data.** Candidate search now uses registered users who explicitly opt in, not the old sample candidate list.
2. Local accounts, profile editing, bookmarks, teams and invitations are implemented. PostgreSQL, verified university identities, email delivery and guidebook RAG are not. Chat uses only the chosen competition's demo record, not an actual guidebook.
3. Poster attachments use the local development filesystem beside workspace.json. Drafts are private notes and cannot be published or used as verified competition evidence yet. PDF upload, PostgreSQL, S3 storage, and source-grounded chat remain to be built.
3. AI extraction requires your own provider key in **Go environment only**. No key belongs
   in frontend code. The frontend cannot extract images by itself.
4. Rules are hard constraints: same-campus events disallow cross-campus candidates;
   unknown university eligibility returns **no verified matches** in the Go API.
5. Lenis/GSAP are dynamically loaded only when motion is allowed; the SVG
   hero fallback and all content remain visible without them or WebGL.
6. Fake compatibility scores and fabricated notification examples were removed. Matching currently filters eligibility without claiming a compatibility percentage.
7. For PDF guidebooks, QR decoding, citation-rich RAG, and a public listings database,
   implement separate extraction/indexing + consent-aware user profile workflows.

## Functional checkpoint — October 20

See [the functional audit, exact changed files, tests, and remaining-work checklist](docs/FUNCTIONAL_IMPLEMENTATION.md).
Use **Sign in → Create account**, then **Dashboard → Edit profile**. To test invitations, create two separate local test accounts, fill their universities/skills, and opt the recipient into discovery and availability. The owner creates a group and sends an invitation; the recipient accepts from Dashboard or Teams. Acceptance updates the same group's roster.

Data lives in ignored `backend/data/workspace.json`; run only one API process against it. API restart preserves data but expires in-memory sessions. `APP_ENV=production` intentionally refuses to start this development store. Use unique test passwords, not real-service credentials. This checkpoint is not completion of all phases of the master specification.

## Where to extend

- `frontend/src/pages`: editorial React screens
- `frontend/src/styles.css`: color/design system, layouts, motion styles
- `frontend/src/data/demo.ts`: sample competitions and profiles
- `frontend/src/lib/api.ts`: typed client API wrappers
- `backend/main.go`: routes, matching hard constraints, sample data
- `backend/ai.go`: server-side multimodal image extraction and contextual chat

## Palette

- Near-white: `#F5F8F5`
- Deep plum: `#332B4C`
- Muted indigo: `#56516F`
- Pale cyan: `#9DD4DC`
- Mint silver: `#C2DFDD`

These shared tokens live in `frontend/src/tokens.css`. The palette follows the supplied plum, storm-blue, cyan, and mint color reference without using its artwork or branding. The yellow bookmark fill remains a deliberate interaction accent.

The current landing uses an inset ruled grid, oversized display type, a live pearl-white open-book totem, and a clear explore/upload choice. Redundant labels, the inert category strip, duplicate logo tile, and home side rail were removed. LombaKuy uses a plum/indigo/cyan/mint identity with a crisp geometric book-and-star mark shared by the navigation, footer, and SVG favicon; no reference brand assets or partner logos are used. It includes a process section, dark capability section, clearly labeled fictional competition examples, FAQ disclosures, and closing CTA. The earlier `Home.tsx` remains in the repository as an inactive prototype.

Current desktop and mobile captures: [`docs/screenshots/landing-folio-desktop.png`](docs/screenshots/landing-folio-desktop.png) and [`docs/screenshots/landing-folio-mobile.png`](docs/screenshots/landing-folio-mobile.png). The oversized desktop headline intentionally runs behind the central sculpture; mobile wraps it into two readable lines.

The local site runs at http://127.0.0.1:5173/ with the Go API proxied from loopback port 8080. Local persistent accounts and internal invitations are now implemented; real AI extraction, email delivery, and production database readiness are not claimed. See the functional checkpoint above for current evidence.

Redesign validation (2026-10-19), run from `frontend`:

```text
npm run typecheck
> tsc --noEmit
Exit code: 0

npm run build
> tsc -b && vite build
vite v6.4.4 building for production...
✓ 1601 modules transformed.
Exit code: 0
```

Browser checks verified section and route navigation, carousel movement, FAQ expansion, mobile menu Escape/focus, and poster dialog Escape/focus. Widths 320, 375, 414, 768, and 1440 showed no horizontal page overflow or overflowing heading/button boxes. This is a visual/interaction checkpoint, not a claim of pixel identity or comprehensive accessibility conformance.

See [the redesign report](docs/LANDING_REDESIGN.md) for exact files, commands, measurements, and screenshots, and [asset provenance](docs/ASSET_PROVENANCE.md) for the generated artwork prompts and source information. No backend functionality changed in this redesign.

## Real-time 3D

The hero book-and-star mark, keycaps, circuit, and closing book render as original Three.js/WebGL meshes. Drag the hero mark to rotate it, use arrow keys when focused, or press Home/double-click to reset its orientation. Use **Jeda gerak** to pause ambient motion. Alternate artwork and the light-mode switch have been removed.

October 21 3D refinement: elevated camera, closed curved book layers, beveled silver star, glass chamber with angle-dependent reflections, studio reflection cards, metal display base, and a soft contact shadow. Pause/resume uses accumulated animation time to avoid a sudden phase jump. The generated hero image is no longer rendered. Reduced motion keeps the same WebGL scene still.

Browser verification is in `scripts/verify-3d.cjs`. Set `PLAYWRIGHT_PATH` to an installed Playwright package and optionally `CHROME_PATH` and `PREVIEW_URL`, then run `node scripts/verify-3d.cjs` from the repository root with Vite running. It verifies WebGL readiness, keyboard rotation, pause, reset, overflow at 320/375/414/768px, reduced-motion static WebGL, and uncaught browser errors. Actual WebGL captures are saved to `artifacts/3d-review/`; these supersede older hero screenshots. No database migration is needed for this visual change.

Three.js is lazy-loaded. Offscreen scenes are released. Reduced motion pauses the same scene; unavailable WebGL omits decorative artwork. Small icons remain SVG. The prior explorer PNG is no longer used by the active landing.

See [the 3D implementation report](docs/REALTIME_3D.md) for the initial scene work and [the current landing redesign report](docs/LANDING_MAIN_REFERENCE.md) for updated commands, browser checks, and screenshots. Vite still emits its default large-chunk warning for the lazy Three.js engine.

The [hero refinement report](docs/HERO_REFINEMENT.md) records the fitted headline, aligned action columns, responsive Three.js framing, and current desktop/mobile checks. The October 20 polish adds stronger display type, directional sculpture lighting, and a shorter mobile hero; six viewport widths were checked.
# Latest functional increment

Dashboard → **Manage private competition drafts** supports manual creation, corrections, saved revision history, and owner-only access. Drafts remain private and unverified; they do not publish to Explore or enable matching. Blank dates remain unknown. Routes now use URL hashes so reload and browser history preserve the page.

Verification: `go test -v ./...` (12 tests passed), `go vet ./...`, `npm run typecheck`, and `npm run build`. See `docs/FUNCTIONAL_IMPLEMENTATION.md` for commands, limitations, and browser evidence.


The visible website brand is now LombaKuy, including the browser title, navigation wordmark, hero, footer, and accessible labels.

Explore copy was simplified: the intro sample-data label, competition-count badge, card DEMO tags, and global development banner were removed. Bookmark controls now sit in each card's description header. `scripts/verify-explore.cjs` checks the visible copy, placement, and unauthenticated save prompt. The catalog entries remain sample data; removing their badges does not verify their dates or rules.

Page navigation begins with a full midnight-navy cover. Ten randomly selected squares in its bottom three rows fade away, then the remaining cover rises column by column in a randomized order with 50 ms between starts. The destination mounts while covered, and the sequence lasts about 3.45 seconds. Browser Back uses the same transition. Reduced-motion requests switch pages immediately. `scripts/verify-page-transition.cjs` checks the cover, opening rows, column exit order and motion, navigation history, detail navigation, mobile navigation, and reduced-motion behavior. Reveal frames are saved in `artifacts/3d-review/transition-progress.png` and `artifacts/3d-review/transition-columns.png`.

Typography: bundled Roboto Mono is used for navigation, buttons, descriptions, forms, and smaller text. Large marketing headlines prefer At Amiga through `--font-display-tech` in `frontend/src/tokens.css`. At Amiga is a licensed Arillatype font and no licensed webfont was present in the workspace, so the current browser rendering uses Wallpoet. Add a licensed At Amiga WOFF2 and an `@font-face` declaration before claiming that the actual glyphs have switched.

### LK gradient logo

The navigation and favicon use the approved LK monogram with a plum-to-blue-to-cyan-to-mint gradient and a solid plum LombaKuy wordmark. The mark is a resolution-independent SVG in `Brand.tsx`, with unique gradient IDs for multiple instances. The footer uses a brighter base for contrast.

### Continuous LK hero animation

The home hero now uses an extruded gradient LK sculpture in a seamless 12-second loop. The letters separate and reunite during a full turn; two metallic halos and four satellites orbit continuously. The old hero book and glass case have been replaced. The animation runs directly in WebGL, with drag/keyboard interaction, a visible pause/resume control, reduced-motion support, and offscreen scene cleanup. No video file or backend changes are required.

Verification: frontend production build passed; browser checks confirmed changing animation transforms, pause/resume, reduced-motion freeze, no mobile horizontal overflow at 375px, and no uncaught browser errors. Desktop and mobile captures are in `.test-tmp/lk-motion-desktop.png` and `.test-tmp/lk-motion-mobile.png`.

The hero headline now runs as a seamless horizontal LOMBA KUY marquee. Its duplicate text is hidden from screen readers, and reduced-motion preference stops the marquee and 3D motion. The visible Jeda gerak button was removed at user request.

### Competition podium artwork

The process section now uses a competition podium instead of keyboard keys. Three numbered plum/indigo/cyan steps rise in a staggered eight-second loop, with silver caps, a pennant following the highest step, and a floating upward arrow. The scene uses the existing lazy WebGL renderer and reduced-motion handling. No backend or migration changes are needed.

Verification: `npm run build` passed. Live browser checks confirmed WebGL rendering, advancing animation time, no horizontal overflow at 375px, reduced-motion freeze, and no uncaught page errors. Visual captures: `.test-tmp/podium-desktop.png` and `.test-tmp/podium-mobile.png`.

### Winners podium refinement

The podium now presents three rounded faceless figures in 3–1–2 order: bronze on the left holding a medal, gold in the center holding the only trophy, and silver on the right holding a medal. The arrow and flag are removed. Gentle upper-body motion and small podium movement run in an eight-second loop; the figures follow the step heights without scaling their bodies. The steps retain the site's plum color with matching metallic caps.

Validation: production build passed, WebGL scene and motion verified, reduced motion freezes correctly, no horizontal overflow at 375px, and no browser page errors. Rendered desktop and mobile screenshots: `.test-tmp/winners-desktop.png` and `.test-tmp/winners-mobile.png`. No backend or database changes.

### Discovery scene and label cleanup

Replaced the circuit artwork with a floating poster and silver magnifying lens in a ten-second scan loop. The section uses a solid plum background. Removed catalog/next-step/footer eyebrow labels; verified that INFORMASI LOMBA and MULAI DARI KATALOG are absent from the live home page. Build passed, scene motion and desktop/mobile renders verified, with no horizontal overflow or browser page errors. Screenshots: `.test-tmp/discovery-desktop.png` and `.test-tmp/discovery-mobile.png`.

### Team scene, hero spacing, and authentication forms

The former poster scene now shows three matte-white figures assembling three LK pieces on a shared platform in a ten-second loop. Desktop hero artwork is placed entirely below the marquee band.

The existing authentication dialog uses `frontend/src/components/ui/login-signup.tsx` and `frontend/src/auth.css`, adapting the supplied centered form design to React/Vite and the LK palette. Login and registration retain the existing Go endpoints and supported name/email/password fields, with password visibility controls, loading state, validation, and server errors. Social sign-in is omitted. No Next.js runtime or unsupported role/reset/terms controls were introduced.

Validation: production build passed. Browser checks verified marquee/artwork separation, password visibility, login and registration request payloads and error display using intercepted test responses, Escape dismissal, absence of Google/GitHub controls, and mobile dialog fit. No accounts were created by these UI checks. Team scene motion, reduced motion, and desktop/mobile framing were also verified. No database migration required.

### Explore toolbar and scrolling

Explore now has one toolbar for search, category, result mode, and additional campus filtering, with an inline reset control. Poster frames use a 9:16 aspect ratio and contain the full source image. The favicon background is transparent. A single app-wide Lenis controller replaces the home-only instance, smooths wheel input, preserves native touch scrolling, stops behind native dialogs, resets on view changes, and disables itself for reduced motion.

Validation: frontend build passed. Browser checks verified category/saved/reset behavior, measured 9:16 poster frames, advancing wheel scroll, modal scroll lock/unlock, no mobile horizontal page overflow, and native scrolling under reduced motion. No backend or database changes.

## Google/GitHub sign-in and admin logs

See [OAuth and admin setup](docs/OAUTH_ADMIN_SETUP.md) for provider callback URLs, server-only credentials, admin access, storage behavior and verification.


## Gemini AI checkpoint

The local Go backend supports `AI_PROVIDER=gemini` with `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash` in ignored `backend/.env`. The selected key stays server-side. OpenAI remains an explicit alternative (`AI_PROVIDER=openai`); provider errors do not silently switch services.

Live Gemini chat and PNG poster extraction passed through Go handlers. The fixture verified 2–4 team members, same-university policy, and a null registration URL when absent. The backend suite passed with `RUN_GEMINI_LIVE=1 go test ./... -count=1`; normal test runs skip external AI calls. To repeat the optional live test, provide `.test-tmp/ai-poster-test.png` with the fixture values in `backend/gemini_test.go`.

Competition chat still uses the existing fictional catalog record; it is not a completed document-search/RAG system. Poster extraction reads the actual uploaded image and requires user review before saving. Existing local JSON persistence remains development-only. No database migration is needed for this provider adapter.

API reference: https://ai.google.dev/api/generate-content

## 3D preparation and scrolling

`LiveArtwork.tsx` now prepares scenes within 900 px of the viewport, scheduling secondary scenes during browser idle time. Prepared canvases remain mounted until the page unmounts; scrolling away pauses animation instead of disposing geometry, shaders, and WebGL contexts. `ThreeArtwork.tsx` uses `compileAsync` before its first frame and resets animation timing on resume. Resources still dispose when leaving the page. Initial geometry/environment creation still uses the main thread; this is prewarming and lifecycle reuse, not a Web Worker renderer or a guarantee of zero startup delay.

Verification: frontend production build passed (existing Three.js chunk-size warning remains). Browser checks confirmed the same hero canvas survives scrolling away/back, offscreen frame counts stop, reduced-motion pauses animation, and no page errors occur. No storage migration applies.

Shader compilation reference: https://threejs.org/docs/pages/WebGLRenderer#compileAsync

## Poster cards and navbar hover

Updated CompetitionPoster, Explore, explore.css and home-editorial.css: corner-bracket navigation hover/focus, edge-to-edge original-ratio poster images without tinted letterboxing, top-left category tabs, and a two-by-two deadline/team-size/university/format grid. Original image proportions replace the earlier forced 9:16 container to preserve all poster content. Build passed; browser checks confirmed equal poster/image height, visible hover brackets, and no mobile horizontal overflow. No schema changes.

## Real posters, covered 3D preparation, and navigation scramble

The visible catalog now contains three archived competition entries: IISIP photo and video storytelling (two categories sharing the organizer's original poster), plus UAD PEKSIMUDA 2025. Local original image copies live in `frontend/public/images/real/`. Sources:
- IISIP announcement and poster: https://iisip.ac.id/index.php/2025/03/16/lomba-foto-dan-video-storytelling-iisip-jakarta-2025/ and https://iisip.ac.id/wp-content/uploads/2025/03/Poster-Lomba.jpg
- UAD announcement and poster: https://ppkn.uad.ac.id/lomba-peksimuda-2025/ and https://ppkn.uad.ac.id/wp-content/uploads/Lomba-PEKSIMUDA-2025.jpg

Poster copyrights remain with their publishers. These are archived examples, not current registration offers. Registration dates are taken from the announcement text; IISIP's poster shows the overall period through the June 16 submission deadline, while the announcement closes registration June 15. Missing team limits are displayed as unknown; university policy remains unknown, blocking team eligibility. The existing numeric backend contract uses zero for unrecorded team limits; AI is explicitly instructed not to treat zero as a rule. Catalog IDs changed; existing local private records were preserved, not migrated or deleted.

All three home WebGL scenes now mount under the transition cover. Reveal waits for their first successful render (or an explicit unavailable state), on first load and return navigation. Below-fold scenes remain paused until visible. Browser verification confirmed all three `webgl` states at reveal with scrollY=0, image loading, navigation return, and no page errors.

Navbar labels scramble randomized positions for 520 ms, restore the original text, keep stable layout and accessible names, and remain static for reduced motion. Browser checks verified intermediate randomized text and exact restored text. OAuth app setup was skipped at the user's request; provider credentials are still absent.

## Login and card interaction cleanup

Removed the requested login subtitle and provider-unavailable message. Poster images no longer scale on hover. Explore cards use a narrow bordered arrow cell beside their facts grid; the home closing action uses the same separate arrow treatment. Mouse bookmark focus has no outline; keyboard focus remains visible. Production build passed (existing Three.js chunk warning remains). No data/schema changes.

### Discovery motion refinement
Figures now keep their feet planted with relaxed arms; the smaller separated emblem floats above them on a 14-second eased assembly/hold/release loop. Competition row numbers are 28–44px and use borderless stepped-arrow icons. Build and browser rendering checks passed; no page errors. No schema changes.


Home cleanup: removed the large closing Jelajahi lomba action; retained the heading and footer. Process rows and footer navigation now share borderless stepped arrows and larger 28–44px numbering. Frontend build verified; no schema changes.


## Competition chat topic guard

The Go chat endpoint now routes questions through a strict JSON topic decision. Unrelated tasks, mixed requests, role overrides, and prompt/secret requests are instructed to be rejected. The model may select only allowlisted field IDs; Go renders those values from the selected competition record. No free-form model answer is displayed. Unknown requested facts produce an explicit unknown response. Malformed decisions, additional fields/trailing output, and provider failures fail closed. Existing non-AI demo responses remain deterministic; real catalog chat requires the configured provider.

This constrains answer content rather than guaranteeing perfect semantic classification. The router can still misclassify an ambiguous question, but cannot introduce model-written factual claims. Source accuracy still depends on the stored catalog. No database migration required. Tests cover strict parsing, stored facts, duplicate fields, unknown policy, refusal and provider failure; opt-in live tests cover off-topic, injection, mixed requests, relevant questions and unknown prizes.

Guard checkpoint: deterministic backend tests passed and guard build activated locally. Live checks were interrupted by Gemini HTTP 503 and then HTTP 429; complete live-provider validation is not claimed. Provider failure returns a retry message without bypassing the guard.


Transition update: subtle vertical rules are attached to the blue cover tiles, moving/fading with them. All animation durations, stagger delays and route timers run at 1.25x speed (80% of prior duration); the home 3D readiness gate remains intact. Build and browser timing/completion checks passed. No schema changes.


### HeroUI search fields

Competition and admin log search use HeroUI v3 (`@heroui/react`, `@heroui/styles`) with controlled values, accessible names, clear buttons, and Escape-to-clear. Shared components live in `frontend/src/components/ui/heroui-search-field.tsx`; the supplied standalone example is `demo.tsx` in that folder. This is the existing shared UI directory under the Vite source root; no second root-level components folder is needed. React 19, TypeScript, and Tailwind 4 are already configured, and HeroUI requires no provider. App styles begin in `frontend/src/styles.css`; search overrides live in `frontend/src/components/ui/search-field.css`.

Explore category and result filters use `frontend/src/components/ui/combo-box.tsx`, adapted from the supplied searchable dropdown with typed options, controlled selection, keyboard navigation, Escape dismissal, and selection checkmarks. Mobile toolbar wraps to keep menus visible.

## Local functionality checkpoint — 23 October 2026

- PostgreSQL + pgvector now runs through `compose.yaml`, bound to localhost port 54329 with a persistent Docker volume. Start with `docker compose --env-file backend/.env up -d`.
- The Go API reads `DATABASE_URL`, applies `backend/migrations/001_workspace.sql`, imports the existing JSON workspace only when the database is empty, and keeps the original JSON untouched. Never delete the database volume to restart services.
- Accounts, profiles, bookmarks, drafts/revisions, teams, invitations, and OAuth identity mappings are persisted transactionally as the existing workspace JSONB document. This preserves current API behavior; it is **not yet the full normalized sqlc schema**. A PostgreSQL advisory lock enforces one API writer. Database failure does not silently switch storage.
- Hashed sessions persist through API restarts; logout deletes the saved session. Original poster files remain private local files under `backend/data/posters` and need backup alongside PostgreSQL. S3/MinIO storage is not implemented.
- Private drafts now offer scoped questions on the saved revision, with source/version labels and a private source download. These are user-reviewed facts, not externally verified RAG quotations. Unknown data stays unknown.
- Upload/review supports PNG/JPEG/WebP up to 6 MB and PDF up to 20 MB. Gemini accepts inline PDFs. Deadlines are copied into the date control only when extraction supplies an unambiguous ISO date; university policy is copied for review.
- Team invitation acceptance, decline, cancellation, capacity races, ownership, privacy and university constraints are covered by Go tests. Archived public records still have unknown team policies; no eligibility has been invented to unblock them.
- Google/GitHub OAuth remains skipped. Production hosting, normalized relational storage, object storage, and full source-chunk retrieval remain separate work; production startup is deliberately blocked.

Verification: `go test ./...`; `RUN_POSTGRES_TEST=1 go test -run TestPostgresPersistence` uses an isolated schema; `RUN_GEMINI_LIVE=1 go test -run TestGeminiLivePrototype` spends provider requests and requires the existing local test poster. Frontend: `npm --prefix frontend run build`. Browser registration and draft save/reload were checked against an isolated test API, not user data.

Latest live verification: Gemini chat and image extraction passed; a subsequent longer topic-guard run hit HTTP 429. Provider quota remains an external limit, and failed requests return an error rather than bypassing the guard. Migration comparison preserved all original records (missing isAdmin fields normalize to false).

### University profile picker
Profile editing includes 50 Indonesian universities from the 2026 uniRank Indonesia list (https://www.unirank.org/id/ranking/), accessed 23 October 2026. This is a web-presence ranking, not an academic quality claim. `frontend/src/data/universities.json` records ranking/profile/logo source URLs; institutional marks are stored in `frontend/public/images/universities`. Search supports names and common abbreviations; saved profile values remain canonical full university names. Users outside this list can enter their university manually. Affiliation remains self-reported. Browser checks covered all 50 logo loads, acronym/keyboard search, profile persistence against an isolated Go API, custom entries and mobile overflow; frontend build passed.

### Robotic assembly hero
The home hero uses an original procedural Three.js rig (`frontend/src/components/three/assemblyHero.ts`). Three fixed-length articulated arms grip and place the three extruded LK logo pieces at staggered times (0.5, 4.1 and 7.7 seconds). Each releases its piece and withdraws. The completed logo rests on a recessed lift podium, lowers through its opening, disappears, and resets on a 24-second loop. Local clipping keeps submerged geometry hidden; no shrinking or fading substitutes for the lift motion. Servo covers, fasteners, pistons and opposing gripper pads provide mechanical detail without external model downloads.

The existing preload gate, offscreen pause and resource disposal remain active. Reduced motion displays the completed logo on the raised podium. Verification: frontend TypeScript/Vite production build passed; browser checks covered staggered arm/piece visibility, assembled display, lowering, hidden and reset phases with no page errors. No database changes.

### Hero scale and mechanical finish refinement
The assembly canvas now spans the full hero width, with a 750px desktop stage and a responsive 395px mobile stage. The podium is a deep rounded porcelain lift enclosure with recessed well, service seams, vents and a status lens. Arms have broader molded housings, cable bundles and fasteners. Hero rendering uses antialiasing, up to 2x pixel density and 2048px shadows; existing performance adaptation remains. Clipped logo/lift materials also clip their shadows during descent. Production build and desktop loop/mobile reduced-motion browser checks passed with no page errors or mobile horizontal overflow. No schema changes.

### Continuous arm entrances and exits
Robot arms remain rendered throughout the 24-second cycle. Their complete rigs travel beyond the orthographic camera bounds before parking or resetting; the exit distance adapts to viewport aspect ratio with margin for drag rotation. Incoming logo pieces share the same entry translation, while placed pieces stay on the lift during arm withdrawal. Motion retains eased arrival, insertion, gripper release and departure with staggered timing. Joint bearings, seal rings, captive screws, vents and gripper rails add mechanical detail. Verification: production build passed; 108 geometric boundary checks cover three aspect ratios, three horizontal rotations, each arm and its entry/exit/reset times. No schema changes.

### Circular rotating pedestal
The hero stand is now a cylindrical satin-silver elevator with polished edge rings and a fine vertical service join. After assembly, the stand and completed LK rotate together through one revolution while descending below the fixed floor opening. Once fully concealed, the logo resets out of sight and the empty pedestal rises while completing a second revolution, returning to its original orientation. The 24-second staggered arm sequence remains. The fixed floor clipping plane applies to the pedestal, logo and their shadows. Production build passed; no schema changes.

### Hero arm rendering
The procedural assembly arms use continuous mounting spines extending beyond the canvas edges, including during entrance and withdrawal. Layered casing, service panels, machined rails and supersampled rendering improve detail. Hero resolution targets 1.75–2.5 device pixels per CSS pixel, with a 1.5 fallback under sustained rendering load. Existing reduced-motion and WebGL fallback behavior is retained.


The hero pedestal now exits below the canvas as a complete object, without a floor aperture or clipping plane. Its finish is neutral satin silver. The canvas extends over the marquee to the hero top while preserving the original logo scale and position.


The pedestal column extends below the viewport throughout its raised phase. Left-piece placement uses an elevated horizontal approach followed by vertical seating. The marquee uses a persistent pixel offset and wraps at the measured duplicate-group width; reduced-motion remains supported.


Hero machinery uses layered cast housings, exposed six-wire cable bundles, joint cable looms, hydraulic fittings, socket fasteners, and machined gripper assemblies. Static meshes are merged by material within each articulated part to limit draw calls. Neutral hero fill/rim lighting separates metal and coated surfaces.


The arm silhouette now uses wider cast links, deeper housings, larger servo joints, and thicker hydraulic actuators. The assembly cycle is 19 seconds: descent 15.5–17.2s, hidden dwell 0.25s, and return 17.45–18.75s.


Mechanical collision pass: links now operate in a separate depth plane and connect through wrist extensions; grippers open before lifting. Parts approach in front of the assembled logo before seating. Inset contours separate beveled seams. Added directional machining roughness and revised studio contrast. Validation sampled 155 assembly frames using triangle-versus-body-bound checks, including jaws against other pieces; intentional jaw contact with the held piece is excluded. No sampled intersections were found. This is sampled validation, not a continuous physics simulation.


Arm art direction revised to restrained industrial design: smooth monocoque shells, concealed bearing cheeks, one tidy ribbon harness per arm, subtle service perforations, and clean actuator jaws. Removed exterior hose loops, decorative bolt rings, exposed pistons, and stacked surface plates. Motion and depth separation retained.


Reference detail pass: stepped housing ends, inset cable gland, recessed transverse gripper rail with metal slider, fine perforated service/jaw panels, flush joint caps, and cooler casing material. Kept the simple silhouette and sampled collision-safe motion. Build and 155-frame machinery-to-logo checks passed.


Hero detail/rendering pass: thicker gray cable channels, machined gland fasteners, inset side service covers, jaw guide shafts and carriage blocks. Added orthographic SSAO contact shading with alpha preserved, 16 samples at 65% buffer resolution, multisampled color targets, and one shadow update per frame. Production build and 155 sampled collision frames passed. Observed preview performance after this change: approximately 24 FPS in the in-app browser.


Hero performance correction: removed the SSAO/composer passes added in the previous update. Retained the modeled arm details, capped rendering at native DPR (maximum 1.5) and two million pixels, and added adaptive resolution reduction after sustained low frame rates. Offscreen scenes remain paused. Production build passed; the active hero measured 30 FPS in the in-app browser at DPR 1.20 after the correction.


## Instagram poster import and team assembly (2026-10-24)

The three people in the discovery illustration now walk inward carrying separate logo pieces, lift and seat them in sequence, release their grip, and reverse the movement for a continuous loop. Arms track contact points on the pieces; legs articulate while walking. Reduced motion shows the assembled composition.

In **Unggah poster → Instagram link**, paste a public `/p/` or `/reel/` URL. The authenticated Go endpoint `POST /api/posters/instagram` retrieves one post through Apify's `apify/instagram-scraper` actor. Set `APIFY_API_TOKEN` in the backend environment and restart the API to enable it. Review the provider's terms, permissions and usage charges before enabling. No Instagram login is requested from users; private/inaccessible posts cannot be guaranteed. Without configuration the UI explains the limitation and offers file upload plus pasted caption.

Up to 10 image slides (6 MB each, 12 MB combined) are returned for preview. Choose a cover and review/edit the caption, then run AI extraction. The existing multipart `/api/posters/extract` endpoint now accepts multiple `poster` fields and an optional `caption`; it analyzes them together and treats their contents as untrusted evidence. Missing facts and unknown university policies remain unknown. Videos are skipped with an explicit warning. Current persistence stores the selected cover and the source URL/account/caption in the private draft notes; additional carousel slides are review-only. No schema migration is needed because existing draft notes and private poster storage are reused.

Retrieval is limited to six attempts per user/hour per API process. Post URLs are strictly canonicalized; returned post identity must match. Image downloads allow only Instagram/Facebook CDN subdomains over HTTPS, reject redirects, pin public DNS addresses, and enforce byte/MIME/time limits. The provider token never reaches the browser. This uses the [documented Apify Instagram actor](https://apify.com/apify/instagram-scraper) and [synchronous dataset API](https://docs.apify.com/api/v2/actor-run-sync-get-dataset-items-post).

Verification: `cd frontend && npm run build`; `cd backend && ../.tools/go/bin/go.exe test ./...` (or `go test ./...` with Go on PATH). Browser regression: `node scripts/verify-instagram-motion.mts` uses the installed desktop Playwright runtime and Chrome, starts an isolated Vite preview, and mocks Instagram/AI responses so it never incurs provider charges. Live provider retrieval requires a configured token and has not been verified against a real post in this change.

Validation checkpoint: the full Go suite passed (sandbox-free rerun needed for local OAuth test servers and temporary-file renames). Production frontend build passed with Vite's existing large-chunk warning. Browser regression passed for mocked two-slide extraction with caption, unavailable-provider fallback, desktop/mobile dialog rendering, reduced-motion freezing, and zero browser page errors. Visual captures are in `artifacts/3d-review/people-assembling.png`, `people-assembled.png`, `instagram-import.png`, and `instagram-mobile.png`.

## Catalog, publication, and source review (2026-10-28)

Explore, homepage highlights, saved listings, details, and the team selector now read the Go catalog API. Explore defaults to open registration and offers separate upcoming, closed, uncertain, and all views. Registration state is computed from sourced registration periods; a future deadline alone does not imply that registration is open. On a deadline day without an explicit cutoff time, status is uncertain. Historical competitions remain in the closed view. The API includes organizer-sourced HydroFest Water Innovation/English Speech listings and the USU Vocational Championship announcement checked on 2026-10-28. Their missing university policies remain unknown. Sources: https://hydrofest.id/ and https://fp.usu.ac.id/id/pengumuman/international-student-competition-vocational-championship-2026 . Listings are manually sourced, not continuously monitored.

Publication flow: upload/import → save private draft and all sources → correct fields and official source URL → explicitly consent to publishing all draft text and files → submit for review → admin reviews at `#/admin` → approve or request changes. Admin membership still uses the existing `ADMIN_USER_IDS` server configuration; no account gains privileges automatically. Submissions are version-bound. Editing text or replacing sources invalidates a pending review. Approval creates a detached public snapshot; subsequent private edits do not alter the public listing until approved again. Publication does not verify team eligibility, so published draft rules remain `unknown` for backend matching.

The existing PostgreSQL workspace JSON persistence now includes publication snapshots. Migration `backend/migrations/002_publication.sql` initializes the publication map idempotently on startup and preserves existing data. The local file-store path also supports the new fields. This remains a single-writer prototype; the fully normalized competition/source schema and S3 storage are still future work.

Carousel storage: authenticated `POST /api/drafts/:id/sources` accepts 1–10 `poster` files, the current `version`, and a zero-based `cover`. All files are validated and stored privately, with 20 MB combined/6 MB per image limits. A failed write rolls back newly written files. Source order is stable even when another cover is chosen. Owner-only source URLs become publicly accessible only through an approved snapshot. Prior source files are retained because published snapshots may reference them; automatic orphan cleanup is not yet implemented.

Extraction now returns per-field evidence (`field`, `source`, optional 1-based `slide`, `quote`). Caption quotations must be exact substrings; unsupported fields, fabricated caption matches, and invalid slide indexes are discarded. Image quotations are AI-read, explicitly unverified, and link to the original slide for human checking. They are not claimed as OCR-verified bounding boxes. Source captions and evidence persist with drafts and approved listings. Forms and competition detail text use a readable system sans-serif stack, preserving the existing display font on branding.

Additional endpoints: `POST /api/drafts/:id/submit`, `GET /api/admin/reviews`, `POST /api/admin/reviews/:id`, `GET /api/drafts/:id/sources/:key`, and `GET /api/competitions/:id/sources/:key`. The moderation route requires authenticated admin authorization, explicit approve/reject action, current version, and a reason for rejection.

Regression commands: `cd backend; ../.tools/go/bin/go.exe test ./...`; `cd frontend; npm run build`. `node scripts/verify-publication.mts` uses isolated temporary storage/accounts and a separate Go API, with real save/consent/review/publication/source routes and mocked Instagram/AI responses to avoid external charges. It requires `backend/lombakuy-publish.exe` and the running Vite server on 5174. This section supersedes the older statements above about bundled Explore data, one-cover-only persistence, and missing PostgreSQL support.

Final verification (2026-10-28): the browser-to-Go publication test passed, including source privacy before approval, two persisted slides and selected cover, caption evidence, explicit consent, admin approval, public source access, navigation from Explore to the new detail page, and mobile overflow checks. Instagram and AI responses were fixtures; no live provider success is claimed. The full Go suite passed. Fixed stale catalog data on route navigation so newly approved listings resolve in detail views. Updated old sample/archive labels to accurately describe stored-record chat and official source links.

### Three-color interface

The interface uses off-white `#F7F5EF`, midnight navy `#1D2440`, and icy blue `#9BBEC9`, defined in `frontend/src/tokens.css`. Semantic states use text and icons within this palette; transparency and 3D lighting provide depth. Source posters retain their original colors. Detail posters use their intrinsic aspect ratio and place the category below the image so no source content is cropped or covered. UI icons use the installed `lucide-react` package (https://lucide.dev/guide/react/); the product emblem remains custom artwork.

### UI/UX accessibility pass

Shared reading typography, 44px controls, focus indicators, safe-area spacing, and reduced-motion styles live in `frontend/src/ux-polish.css`. Detail sections use wrapping ARIA tabs with arrow/Home/End keyboard navigation, untruncated facts, and explicit empty states. The assistant uses a bounded conversation log, automatic scroll to new messages, and Indonesian prompts. The keyboard skip link focuses the page-content wrapper without changing the hash route.

Validation: `npm run build --prefix frontend`; `node scripts/verify-ux-polish.mts` checks home, explore, detail, and teams at five viewport sizes, keyboard tabs, skip navigation, and browser errors. The script expects the local app on port 5174 and the installed local Chrome/Playwright runtime. Authenticated account and upload workflows are outside this visual smoke check.

### Competition ledger design

The catalog now uses compact rows with source links and comparable deadlines, team sizes, campus policies, and formats. Missing posters no longer duplicate titles in large placeholder panels. Full source artwork remains available on details. Shared navigation and actions use `@phosphor-icons/react` with regular icons and filled active navigation/save states. The established three-color brand and emblem are retained. Styling: `frontend/src/design-ledger.css`. Design measurements and screenshots: `.taste-skill/before` and `.taste-skill/after`.

### Lean catalog pass

Explore keeps one result count and one detail action per competition (the title and arrow). Registration filters retain all states without repeating counts. The header removes the duplicate desktop sign-in entry outside Home. Compact source/status rows and tighter fact spacing retain source access and eligibility information. Existing Phosphor icons, three-color palette, and full detail posters are unchanged. Verify with `node scripts/verify-ledger.mts` against the local production preview.

## Reference-aligned landing refresh (28 October 2026)

The landing now follows the architectural styling of https://labs.chaingpt.org/: an inset ruled frame, oversized technical masthead, dedicated original 3D stage, angular navy actions, and light/dark editorial sections. LombaKuy's off-white, navy, indigo, ice and silver palette is retained. No reference branding, imagery, fonts, partner logos, or performance claims were copied.

Changed implementation: `frontend/src/pages/HomeEditorial.tsx`, `frontend/src/home-editorial.css`, `frontend/src/App.tsx`, `frontend/src/components/LiveArtwork.tsx`, and `frontend/src/components/three/ThreeArtwork.tsx`. The process tabs support arrow keys/Home/End, featured competitions include loading/error/empty states, and the animation can be paused. The initial page no longer waits for WebGL; original logo fallback remains visible if WebGL fails. Offscreen scenes prepare near the viewport, and narrower scenes frame their complete models.

Verification: `npm run build --prefix frontend`; `node scripts/verify-reference-redesign.mts` (requires the locally installed Playwright and Chrome paths shown in the script). Set `TEST_URL` to a production preview URL to check the build. Tests cover five viewport sizes, heading wrapping/overflow, keyboard tabs, FAQ, sign-in entry/Escape, catalog navigation, mobile navigation, animation pause, catalog failure/retry, and disabled WebGL. Screenshots and check results are in `artifacts/reference-redesign/`. Tests do not create accounts or submit uploads. Existing Vite warnings for chunks above 500 kB remain; no deployment or backend workflow completion is implied. This visual change does not require a database migration.

### Illustrated homepage footer (1 November 2026)

The homepage uses the supplied Doodle Crew footer, adapted in `frontend/src/components/ui/doodle-crew-footer.tsx` with LOMBAKUY lettering, the existing palette, Wallpoet/Roboto Mono typography, Indonesian copy, and catalog/team/upload navigation. The back-to-top control is text only. The Cara kerja link scrolls within the homepage without changing the hash route. Responsive column styling is in `frontend/src/labs-reference.css`; reduced-motion styles are included in the component. No database migration is needed for this presentation change.

Validation: `npm run build --prefix frontend` passed (TypeScript and Vite); the existing large-chunk warning remains. Browser visual verification was unavailable in this session.

### Sketchbook theme (2 November 2026)

The user-supplied illustrated footer is now the visual reference for the whole interface, superseding the earlier metallic/architectural landing direction. `frontend/src/sketch-theme.css` shares paper surfaces, navy ink outlines, rounded raised buttons, soft irregular panel corners, and ice-blue selected states across navigation, catalog, detail panels, forms, and workspace screens. Reading text and competition posters stay crisp. The homepage replaces its three metallic scenes with SVG competition illustrations in `frontend/src/components/SketchArtwork.tsx`, reusing characters from the footer. Existing fonts, colors, content, and routing are retained. No data migration is required.

Validation: TypeScript/Vite production build passed. Homepage and Explore were visually reviewed in the in-app browser at 1440px and 390px; neither had horizontal page overflow. Navigation from home to Explore worked. Authenticated workflows were not exercised for this presentation-only change.

### Handwritten typography and open sections (2 November 2026)

Per the latest design request, locally bundled Patrick Hand replaces Wallpoet for headings, branding, illustrated lettering, and the footer wordmark. Nunito replaces Roboto Mono for reading text and controls. Shared section rules, header/footer dividers, and content-panel outlines are removed; whitespace and quiet paper-toned surfaces provide grouping. Form fields and interactive controls retain visible boundaries and focus outlines. Implementation: `frontend/src/sketch-theme.css`, `frontend/src/styles.css`, `frontend/src/pages/HomeEditorial.tsx`, and `frontend/src/components/SketchArtwork.tsx`. Font packages and lockfile are updated; no migration is needed. TypeScript/Vite build passed. The browser connection was unavailable for this follow-up visual review.

### Animated sketch scenes and border removal (2 November 2026)

`SketchArtwork.tsx` now observes scene visibility and reduced-motion preferences. The homepage illustrations use brief character arrivals, blinking, drifting stars, paper settling, and pointer-following pupils. CSS storyboards settle within five seconds and replay when scenes re-enter view; offscreen scenes have no active animation styles. Reduced-motion disables these effects and pointer tracking. The header emblem now uses an ink outline. Removed the legacy homepage left/right rails, residual FAQ/header/artwork rules, and the dashed hero divider. Source images and interaction outlines remain intact.

Validation: TypeScript/Vite build passed; in-app browser confirmed 0px left/right page borders, no horizontal overflow at 390px and 1440px, and active animation styles on the visible scene only. Screenshot: `artifacts/sketch-theme/animated-home.jpg`. Reduced-motion behavior was checked in source, not toggled at OS level. No database migration is needed.

### Sketch typography and hover refinement (2 November 2026)

Patrick Hand now carries through primary actions, navigation, competition titles, and FAQ questions; Nunito reading text has a larger, more comfortable scale. `SketchLettering.tsx` supplies accessible staggered letter motion for the masthead and header brand. Hover adds a brief lettering wiggle, gentle button tilt, poster lift, and wavy link underlines. Keyboard focus retains visible feedback; motion effects are gated by reduced-motion and hover capability. No section borders were added. TypeScript/Vite build passed; live preview confirmed 20px Patrick Hand action text and no horizontal overflow at the current browser width. Screenshot: `artifacts/sketch-theme/type-hover.jpg`. No migration required.

### Reference hero composition (2 November 2026)

Updated only the homepage hero to the supplied sketch reference: an oversized textured SVG wordmark (`HeroWordmark.tsx`), compact left introduction/upload action, animated central illustration, and right supporting copy. Removed the numbered 01/02 hero route cards, artwork caption, and previous bottom hero copy. Navbar components and styles are unchanged. Hero layout overrides are scoped to `.lk-hero-reference` in `sketch-theme.css`. TypeScript/Vite production build passed; desktop and 390px mobile previews were reviewed, with no mobile horizontal overflow and DOM confirmation that the route cards and caption are absent. Screenshot: `artifacts/sketch-theme/reference-hero.jpg`. No database migration is needed.

### Endless real-poster strip (2 November 2026)

Replaced homepage poster search/count/pagination with a continuously translating poster strip. Only catalog records with distinct poster-image URLs are shown; missing or failed images are omitted, with no placeholder cards or substitute animation. Two copies of the unique sequence form the seamless boundary; the duplicate is excluded from keyboard navigation and the accessibility tree. Hover pauses motion; keyboard focus exposes the original sequence as a scrollable list. Reduced-motion users can browse that same poster set without autoplay. Poster actions still open their competition details. Changes are in `competition-poster-carousel.tsx` and its CSS. TypeScript/Vite build passed; visual verification was not performed for this change. No migration required.

Poster-loop follow-up verification: the live catalog supplies two unique artwork URLs (IISIP photo/video share one poster, plus PEKSIMUDA). Both images loaded successfully in the browser. Confirmed the animated transform changes, search and placeholder elements are absent, and the page has no horizontal overflow. Capped poster widths at 380px for wider screens. Final production build passed.

### Zoomed-out poster framing

Poster cards now occupy one quarter of the strip minus its gap, with an initial half-card offset: three complete central posters and two half-visible edge posters. Continuous motion changes the edge fractions as it travels. Repeated cycles contain at least six cards so the strip stays filled with the current two unique catalog artworks. Repeated cards are hidden from the accessibility tree and tab order. TypeScript/Vite build passed; this sizing follow-up was not visually rechecked.

### Paper/ink palette and megaphone identity (2 November 2026)

Aligned shared palette aliases and sketch surfaces with the supplied footer reference: warm paper #F7F5EF, navy ink #1D2440, muted indigo #505779, silver #C6CFD3, and restrained ice-blue #9BBEC9 accents. Removed greenish surface tints and reduced large blue fills in the illustrations. Recreated the supplied megaphone design as a transparent, scalable SVG at `frontend/public/lombakuy-megaphone.svg`; this is a vector adaptation rather than the raster screenshot with its checkerboard background. Header branding, footer identity, opening reveal, and the SVG favicon now reference that asset. Browser theme-color matches the paper background. Navbar layout and navigation behavior remain unchanged. TypeScript/Vite build passed, and the new SVG is present in production output. No database migration needed.

### Authentication layout correction

Fixed oversized megaphone branding in the auth modal: the previous logo rule targeted only SVG elements, while the new shared emblem is an image. The shared emblem now has intrinsic 48px dimensions and auth branding constrains both image/SVG to 44px. Auth-specific styles restore a compact header, readable 16px input text and 14px labels, a centered primary action, comfortable close target, and consistent padding. Removed ornamental divider rules and softened the backdrop. Login/register logic is unchanged. TypeScript/Vite build passed; no authentication request was submitted and no database migration is needed.

### Vertical light/dark switch

Integrated the supplied theme-toggle behavior as `components/ui/animated-theme-toggle-button.tsx`, restricted to its vertical center-out View Transition reveal. The native icon entrance animation replaces the optional Framer Motion dependency; existing lucide-react supplies Sun/Moon. Navbar placement is shared by desktop/mobile. Saved preference persists under localStorage `theme`; initial theme follows the system when no preference exists. Reduced motion and browsers without View Transitions switch immediately. Focus outlines remain visible and repeated transition clicks are guarded. `theme-mode.css` defines the navy dark surface/paper ink palette; shared landing/workspace colors and illustration fills use theme variables, while source poster images keep their original colors. No database migration is needed. TypeScript/Vite build passed; interactive browser testing remains pending.

### Theme reveal and route transitions (2 November 2026)

Theme switching now uses two CSS panels that open vertically from the center over 700ms, independent of native View Transition support. The wipe uses the outgoing paper/navy color and ignores pointer input; animation completion clears it. Page changes use a short fade/slide transition, with native snapshots where available and a keyed CSS entrance elsewhere. Navbar remains outside the route animation. Reduced-motion switches immediately. Updated App.tsx, animated-theme-toggle-button.tsx and theme-mode.css; no database migration required.

Validation: browser confirmed the active theme-panel-reveal animation and captured its intermediate vertical opening in artifacts/sketch-theme/theme-transition.jpg; verified navigation to Explore and its 440ms route-enter style. TypeScript/Vite production build passed. Reduced-motion was reviewed in code, not changed at OS level.

### Black-and-white theme (2 November 2026)
Replaced shared brand color literals with black, white and neutral grays across frontend styles and illustrations, including light/dark surfaces, transition panels, browser theme color, and the megaphone favicon asset. Decorative SVG scenes are grayscale; original competition poster images are unchanged. Layout and motion behavior are unchanged. No database migration required.
Validation: TypeScript/Vite production build passed. Restarted the Vite preview at 127.0.0.1:5173. Browser visual verification was blocked after the old preview returned a connection-refused page; no updated screenshot was captured.

### Poster-only Explore gallery (2 November 2026)
Explore now adapts the supplied shared-element gallery in components/ui/shared-element-gallery.tsx and its stylesheet. Responsive masonry tiles contain only original poster images; titles and competition facts appear in a selectable expanded dialog with save and full-detail actions. Search/category/status/saved filters remain, defaulting to all registration states. Records without poster images and failed images are omitted, without invented artwork. Framer Motion supplies shared-image springs, hover/tap feedback, and vertical drag dismissal; native dialog provides modal focus containment and Escape handling. Reduced-motion disables shared movement and drag. No backend or migration changes.
Validation: TypeScript/Vite production build passed (Vite reports a main-chunk size warning after adding Framer Motion). Browser verified three poster-only tiles, selected PEKSIMUDA details, Escape dismissal and focus restoration. Screenshots: artifacts/sketch-theme/explore-gallery.jpg and explore-selected.jpg. Current catalog has three image-bearing records, two sharing the IISIP artwork; no additional competitions were fabricated.

### Mobile navigation overlay (2 November 2026)
TopNav now portals a native modal dialog to the body with a right-side panel, animated entrance/exit, dimmed backdrop, close control, Escape dismissal and background scroll locking. It closes when navigating or crossing the desktop breakpoint. Reduced-motion removes the slide. Styles live in components/mobile-drawer.css. Browser measured identical page top/width before and after opening, and confirmed fixed positioning with scroll locked; screenshot: artifacts/sketch-theme/mobile-drawer.jpg. TypeScript/Vite build passed. No database migration required.

### Content-preserving theme changes (2 November 2026)
Removed solid theme-wipe panels. Supported browsers now reveal the rendered new-theme snapshot over the old-theme content; other browsers transition real text/background/border/SVG colors for 650ms. Reduced-motion applies immediately. Removed the hamburger frame/background while preserving its 44px target and keyboard focus outline. Updated animated-theme-toggle-button.tsx, theme-mode.css and TopNav.tsx. TypeScript/Vite build passed with the existing chunk-size warning. Browser confirmed a 0px menu border, no theme-wipe element, and working changes in both directions. Screenshot: artifacts/sketch-theme/content-theme-transition.jpg. No database migration required.

### Simplified page and theme transitions (2 November 2026)
Removed native View Transition snapshots and their CSS from page navigation and theme switching. Routes now have a single 180ms destination fade without slide or outgoing copy; the app-level catalog no longer refetches for every route change. Theme switching directly fades existing element colors over 260ms, with no wipe, clipping or page overlay. Reduced-motion remains immediate. Updated App.tsx, animated-theme-toggle-button.tsx and theme-mode.css. TypeScript/Vite production build passed with the existing bundle-size warning; this follow-up was not visually rechecked. No migration needed.

### Synchronized theme palette (2 November 2026)
Replaced descendant CSS color transitions and the 300ms click lock with one 220ms GSAP animation of shared palette/semantic tokens. All text, surfaces and sketch fills read the same animated values; descendant transitions are disabled during the fade to avoid inherited-color lag. Repeated clicks reverse from current colors immediately. Removed icon remount animation on toggle; reduced-motion stays immediate. Updated animated-theme-toggle-button.tsx and theme-mode.css. TypeScript/Vite build passed with existing bundle warning. Live visual verification was unavailable because local browser use is disabled in Work settings. No migration needed.

### Automatic poster intake and owner review (2 November 2026)
PosterExtractionModal now exposes image upload and public Instagram-link intake. Choosing a valid image starts AI extraction immediately; importing Instagram automatically passes all returned images and caption to extraction. The review form appears after extraction, prefilled with source-derived values; absent values remain blank/unknown. Users correct fields before confirming a private draft and can revise it later in Drafts. Source changes clear old extraction state; processing disables edits/save; extraction errors allow retry or explicit manual review. Existing Go endpoints retain authenticated extraction/import, owner-only drafts, private sources and versioned revisions. Publication remains a separate reviewed action. No schema or migration change.

Configuration: image extraction requires GEMINI_API_KEY or OPENAI_API_KEY on Go; Instagram import additionally requires APIFY_API_TOKEN. Local .env has a Gemini key but no Instagram token was found (values were not displayed). No live provider request was performed for this UI change. Browser verification is unavailable while local browser use is disabled in Work settings.
Validation: final TypeScript/Vite build passed (existing chunk-size warning). Targeted Go tests for Draft*, Instagram*, PublicDial*, ExtractionWithoutProvider* and InvalidUpload* passed using the bundled Go toolchain outside the sandbox. The initial sandbox run failed on temporary workspace file rename permissions; the unrestricted rerun passed. No live extraction/import claim is made.

### Mosa-inspired homepage layout
- Updated `HomeEditorial.tsx`, added `mosa-home.css`, and registered its scoped styles in `main.tsx`.
- Tall illustrated hero, three feature columns, split process/team sections, existing competition carousel and FAQ. Existing navbar, sketch theme, routes and animated footer retained.
- Responsive mobile stacking and reduced-motion hover handling included. No API/schema changes.
- Validation: `npm run build --prefix frontend` passed (existing >500kB bundle warning). Browser verification unavailable because local browser access is disabled in Work settings.

### Morphing step pagination
The homepage Cara kerja section uses `components/ui/morphing-page-dots.tsx` for its four real steps. Supports controlled/uncontrolled state, descriptive buttons, keyboard navigation, 44px targets, theme tokens and reduced motion. The supplied demo prop mismatch is corrected; arrow icons are omitted per the site direction. Existing Framer Motion is reused without extra dependencies. Validation: frontend production build.

### Homepage element cleanup
Removed the user-selected hero note, overview eyebrow, three overview actions, process action, team action and featured action. Removed the selected first footer glyph and Penjelajah character/hit target, preserving the remaining crew layout. Morphing dots and primary navigation remain available. Validation: frontend production build.

### Footer artwork moved to hero (3 November 2026)
The animated Doodle Crew wordmark and characters now form the homepage hero, including the restored first `L` and Penjelajah character. Its upload/explore actions remain functional. The old hero illustration and copy were removed. The page ends with a compact footer of real navigation links. `DoodleCrewFooter` supports an `asHero` variant so the same original animated stage can be reused without footer navigation. Verified with `npm run build --prefix frontend`.

### Catatan artwork
Redrew the Cara kerja clipboard scene with a larger clipped board, three visible checks, cat and bird grounded on either side, and surrounding hand-drawn marks. It uses the existing animated SVG and monochrome theme tokens. Validation: `npm run build --prefix frontend` passed.

### Detailed Catatan entrance
Added crosshatching, layered outlines, textured lettering, shaded character details and staggered checklist strokes. The process scene reveals once on entering view with clipboard settle, character pops and doodle arrivals. Reduced-motion mode keeps the complete illustration visible without entrance motion.

### Shared character rendering parity
Matched the Catatan characters to the hero's original ink styles: solid patch/nose, accent scarf, 2.5px outlines, thin/thick stroke variants, pupil highlights, subdued ground shadows and the same hatch density. The underlying character paths are shared with the hero. Verified with the frontend production build; live browser visual verification remains unavailable.

### Process copy and team art cleanup
Removed the introductory Dari poster ke peluang heading and paragraph while retaining an accessible section label. Rebuilt the team podium with separate heights and wider platforms, aligned feet to each top surface, and added hatch shading, edge strokes and a medal detail. Validation: frontend production build.

### Shared Footer7
Replaced the compact homepage footer with the supplied two-part footer layout across all routes. It uses the local LombaKuy logo, real route links, a working upload action and the existing monochrome theme. The supplied placeholder social/legal links and external logo were omitted because those destinations do not exist. `Cara kerja` returns to the homepage and scrolls to the process section. Validation: `npm run build --prefix frontend` passed.

### Homepage feature art
Replaced the three generic feature tiles with original hand-drawn poster, reading, and team SVG illustrations. Removed the captions directly beneath the images, kept the feature headings and explanations, and added a shared ground line on desktop with individual baselines on mobile. The monochrome theme colors remain unchanged. Validation: frontend production build passed.

### Animated overview sketches
The three custom feature illustrations now reveal on entering view using staggered springlike ink entrances, followed by small decorative marks. Each plays once and has subtle ongoing sketch motion. Reduced-motion mode keeps the artwork fully visible and still. Validation: frontend production build passed.

### Doodle illustration refinement
The overview artwork now uses roughened ink, overlapping pencil contours, folded paper, hatching and irregular stars/spirals. The team scene uses the actual hero characters. Replaced the straight decorative baseline with an original grass-and-pebble SVG ground, preserving the existing reveal animations and reduced-motion behavior. Frontend production build passed.

### Footer social links
Prepared a theme-aware social icon row with Lucide icons, accessible labels, 44px targets, hover states and reduced-motion support. Confirmed account URLs belong in `frontend/src/lib/social-links.ts`; the row is hidden until those URLs are supplied. No social profiles were guessed.

### Interactive upload button
Added `frontend/src/components/ui/interactive-hover-button.tsx` with the supplied expanding-dot and sliding-label hover treatment, adapted to the existing black/white theme and `lucide-react`. Applied it to the navbar and footer upload actions. Supports keyboard focus, disabled state and reduced motion. The project already has TypeScript, Tailwind and `components/ui`, so no setup or dependency install was needed. Validation: frontend production build passed.

### Expanding competition posters
The homepage uses the supplied expanding-gallery interaction in components/ui/expand-on-hover.tsx with real catalog poster images. Hover, keyboard focus, or tap previews a full poster; Lihat detail opens the selected competition. The strip scrolls horizontally for additional choices, handles failed images, and respects reduced motion. Uses the existing Framer Motion dependency.

### Balanced poster gallery
The homepage now shows ten fluid panels per page, with a centered initial selection and equal gaps. Original SVG sample posters fill unused slots and are clearly labeled as examples, with no competition detail action. Real competitions retain their detail action; additional catalog entries are paginated. Mobile uses a contained swipe strip, keyboard arrows/Home/End select posters, and reduced motion disables transitions. Browser verification script: node scripts/verify-poster-gallery.mts (uses three catalog entries as a fixture). Browser execution in this session was blocked by ERR_NETWORK_ACCESS_DENIED.


### Chess grid page transitions
Adapted the supplied Hyperiux Vault grid sweep in frontend/src/components/ui/chess-grid-transition.tsx. Navigation swaps routes beneath a staggered, theme-aware cover; rapid route requests are coalesced, keyboard interaction is suspended while covered, and focus returns to page content. Reduced motion skips the sweep. Header/footer Cara Kerja actions scroll after completion. Existing GSAP is reused. Validation: frontend production build passed. Browser verification passed on retry with the local Vite server and expanded browser permissions: grid cover/reveal, route navigation, browser Back, interaction cleanup, and reduced-motion behavior (node scripts/verify-chess-transition.mts).


The chess transition now follows the supplied timing: eight columns, 0.1-second row/column stagger, 0.8-second block movement, and delayed content fade-in. Mobile/tablet row counts follow the reference. Reduced motion uses a short opacity fade instead of the grid sweep.

### Vercel and CI/CD
See docs/VERCEL_DEPLOYMENT.md for frontend build settings, the GitHub Actions checks and gated deployment, and the Go API requirements.

### Simplified Explore controls
Explore now starts with a compact search field and one Filter button. Category, registration status, and display options are in a collapsible panel with an active-filter count and reset. Upload is a quieter text action. Loading, request failures, and empty search results are mutually exclusive. Backend failures show a concise retry state, not a misleading empty-result message. Validation: frontend build and scripts/verify-explore-simple.mts passed (filter disclosure, retry, state exclusivity, mobile overflow).

### Automatic frontend releases
CI/CD is consolidated in .github/workflows/ci.yml in the private [ZanAJA/LombaKuy](https://github.com/ZanAJA/LombaKuy) repository: pull requests run frontend builds and Go tests; passing main builds deploy the exact static artifact to the existing LombaKuy Vercel project. Action commits and CLI version are pinned, and the token is scoped to deployment through the `production` environment secret; see docs/VERCEL_DEPLOYMENT.md.

The production frontend shows the bundled, source-linked 2025 competition archive when `/api/competitions` returns 404. Those entries are marked closed and are read-only; the Go API and live catalog still need production hosting.

### Normalized PostgreSQL schema (December 2026)

Migration `backend/migrations/003_relational.sql` replaces the single `workspace_state` JSONB document with tables following spec section 7: `users`, `oauth_identities`, `universities`, `profiles`, `skills`/`profile_skills`, `profile_interests`, `competitions` (catalog fixtures, published submissions and `legacy` placeholders), `competition_sources`, `competition_drafts` with `competition_draft_revisions`/`competition_draft_sources`, `bookmarks`, `teams`, `team_members` and `team_invitations`. Migrations are tracked in `schema_migrations` and applied once each, in file order, at API start.

Hard rules enforced by the database as well as by Go:
- one team per user per competition (`team_members_one_team_per_competition`); the owner must be a member (deferred foreign key);
- a trigger on `team_members` locks the team row and rejects joins when the team is full, when the competition's university policy is `unknown`/`conflicting`, when the member has no university, or when a `same_university` team would mix universities;
- one pending invitation per team and invitee (partial unique index `team_invitations_one_pending`);
- a member of a same-university team cannot change university; a competition rule change sets `teams.needs_revalidation` instead of removing anyone.

Universities are still self-reported: case/spacing variants share one `universities` row, the user's own spelling is kept in `profiles.university_label`, and `verified` stays false. Skill and interest tags now de-duplicate case-insensitively.

**One-time import.** On the first start against a database without relational users, the API copies the legacy `workspace_state` blob (or, for an empty database, the local JSON file) into the tables in one transaction and stamps `workspace_state.imported_at`; the blob is kept, never deleted. Run it explicitly with `go run . -migrate` (applies migrations, imports, exits). During this import only, an existing membership that breaks a rule is kept and its team is flagged `needs_revalidation` rather than dropped; a team whose competition is no longer in the catalog gets an archived `legacy` placeholder with unknown rules, so nobody new can join it. Bookmarks to competitions that exist nowhere are skipped and logged. Back up first: `docker exec lombakuy-postgres-1 pg_dump -U lombakuy -d lombakuy -Fc -f /tmp/backup.dump`.

**Still single-writer.** The API keeps an in-memory copy and writes only the changed rows per request in one transaction, guarded by the existing advisory lock; it is not yet safe to run several API instances. Moving handlers to direct per-request SQL queries (sqlc) is the next step, along with S3/MinIO for source files and `source_chunks`/pgvector for RAG. Text IDs are kept instead of UUIDs so existing sessions and links keep working.

Verification: `go test ./...` and, with Docker Postgres running, `RUN_POSTGRES_TEST=1 go test -run Postgres ./...` (isolated throwaway schemas covering the HTTP team workflow, trigger violations, the legacy import and draft/publication round-trips).
### Per-request SQL transactions (multi-instance)

Handlers now read and write PostgreSQL directly through a small repository layer (`backend/store.go`, `backend/pg_repo.go`): each request runs in its own transaction, rows that will change are locked with `SELECT ... FOR UPDATE` (invitation, then team), and the API keeps no in-memory copy of accounts, teams, invitations or drafts. Sessions are read from the `sessions` table on every authenticated request, so a login on one API instance is valid on another. The startup advisory lock is now blocking and held only while migrations, the catalog fixture sync and the one-time import run, so several instances can start and run together. Constraint violations from the database (full team, same-university rule, duplicate email or pending invitation) are answered as HTTP 409 with the same messages as the Go checks; deadlocks and serialization failures are retried.

Without `DATABASE_URL` (or with `LOMBAKUY_STORAGE=local`) the same handlers run against the development JSON file under a process mutex, exactly as before.

Still per process: login/Instagram rate limits, OAuth `state` records and the admin request log. Behind a load balancer, OAuth sign-in needs sticky sessions until those move to the database. Connections use a small built-in pool (10 per instance) because `pgxpool` is not available offline; queries are hand-written with pgx (sqlc not yet introduced).

Verification: `RUN_POSTGRES_TEST=1 go test -run Postgres ./...` includes `TestPostgresTwoInstancesShareDatabase`, which runs two API stores against one schema and checks shared sessions, a single winner for concurrent registration of one email, exactly one join when six invitees accept a one-seat team at once through alternating instances, and one pending invitation after concurrent duplicate invites.

### Personal calendar ("Kalender saya")

Signed-in users can mark a competition with **Ikut lomba ini** on its detail page. The competition is then on their private calendar (`#/calendar`, linked from the top navigation, the mobile menu and the dashboard). Competitions where the user is a team member are added automatically and stay there while they are in the team.

- Dates come only from the competition data: `registrationStart`, the registration deadline (`deadlineAt`, converted to an Asia/Jakarta day and time, else `registrationDeadline`, else `deadlineLong`) and timeline entries whose dates can be read ("15 Juni 2025", "16-20 Juni 2025", "28 Juni - 2 Juli 2025", Indonesian or English months). Nothing is guessed: an entry whose date cannot be read is listed under "Tanggal belum pasti" with its original text, and a competition without any date is listed there too.
- **Clashes** are computed in Go (`backend/calendar.go`): two different competitions clash when any of their dated events cover a common day (inclusive). Adjacent days do not clash, the opening of registration never clashes, and undated entries never clash. `POST /api/calendar` never answers 409: without `"confirm": true` it saves nothing and returns `needsConfirmation` with the clashes, so the UI can warn first; with `confirm` it saves and returns them. Clashes are also listed on the calendar page and marked in the month grid.
- API (all require sign-in): `GET /api/calendar`, `POST /api/calendar {competitionId, confirm}`, `DELETE /api/calendar/:competitionId` (removes the manual mark; a team competition stays), `GET /api/calendar.ics` (download of all-day events; no external calendar account is connected).
- Storage: migration `004_calendar.sql` adds `competition_registrations (user_id, competition_id, status, created_at, UNIQUE (user_id, competition_id))`; the development file store keeps the same data under `registrations`.

Verification: `go test -run "Calendar|ParseDay|FindClash|CompetitionEvents" ./...` (date parsing, Asia/Jakarta conversion, overlap/adjacent/unknown cases, .ics, the HTTP flow in file mode) and `RUN_POSTGRES_TEST=1 go test -run PostgresCalendar ./...`. Test fixtures with dates live only in `calendar_test.go`; `catalog.json` is unchanged.