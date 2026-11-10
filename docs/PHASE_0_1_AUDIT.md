# Phase 0 audit and Phase 1 checkpoint

## Repository reality

The workspace was initially empty. The supplied handoff ZIP contained a nested
`lombalomba-web` prototype, which is now the baseline in this workspace. `AGENTS.md`
and the master specification were copied from the handoff into their intended paths.

| Area | Observed status |
|---|---|
| React/Vite/TypeScript, Tailwind v4 | Present; frontend typecheck and build pass. |
| Go/Gin API | Present; `/api/health`, static competition data, static policy-filtered matches, image extraction and demo question routes exist. Go compiles; no Go test files exist yet. |
| Landing | Present; tokens, original palette/mark, Indonesian copy, six status-labeled features, four steps, keyboard focus, and responsive layouts. The hero, keycaps, circuit, and closing book now have lazy-loaded original Three.js/WebGL scenes, with CSS/SVG/PNG fallbacks. Runtime evidence is in `docs/REALTIME_3D.md`. |
| Explore, detail, chat, teams | Present as prototype screens. Navigation uses React state, not URL routes. Competition data and candidate scores are fictional. Chat is not source-grounded RAG; requests may fall back to labeled demo answers. Invitation clicks only change local UI state. |
| AI poster extraction | Image-only synchronous endpoint exists and requires a server-side key. It validates MIME from content. No PDF/guidebook support, evidence, review/save flow, worker, or persistence exists. |
| Auth, privacy, data | No accounts, opt-in profiles, PostgreSQL, pgvector, migrations, or object storage. No real users or invitation delivery. |
| Figma | No design was read or changed as part of this checkpoint. The supplied spec says edit access was previously unverified. |

## Checkpoint

- [x] Audit baseline files, scripts, pages, API, and demo boundaries.
- [x] Keep the original brand mark and existing prototype screens.
- [x] Add Phase 1 design tokens, responsive landing sections, progressive illustration fallback, GSAP/Lenis reduced-motion guard, and visible focus treatment.
- [x] Make server-side `.env` loading work for local setup.
- [x] Landing browser viewport/keyboard checkpoint: local server access was resolved; section navigation, carousel, FAQ, mobile menu, and poster dialog were exercised. See `docs/LANDING_REDESIGN.md` for evidence and limits.
- [ ] Backend behavioral tests: the prototype contains no Go test files; only compile/vet ran.
- [ ] Phase 2 onward: database, auth, persisted competitions, extraction review, sourced RAG, eligibility engine, and real invitations.

## Commands and observed output

Run from `frontend/`:

```text
npm install --fetch-retries=1 --fetch-timeout=20000 --loglevel=error
added 85 packages, and audited 86 packages in 26s
found 0 vulnerabilities

npm run typecheck
> tsc --noEmit

npm run build
> tsc -b && vite build
✓ 1596 modules transformed.
✓ built in 2.15s
```

Run from `backend/` after installing Go 1.23 or newer:

```text
go mod tidy
go test ./...
?    lombalomba/backend    [no test files]
go vet ./...
```

The Go check used the official portable Go 1.27.1 toolchain with its published
SHA-256 verified. Initial local HTTP checks were blocked by sandbox socket
permissions. Running the user-requested local servers outside the sandbox resolved
that boundary: frontend HTTP 200 and the proxied health endpoint returned
`{"aiConfigured":false,"demo":true,"status":"ok"}`. A real browser poster upload
also exercised the unconfigured-service error path. Successful AI processing and
the full API behavior remain unverified.
