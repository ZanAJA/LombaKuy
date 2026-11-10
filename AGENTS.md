# Codex Agent Instructions — LombaLomba

Read **`docs/LOMBALOMBA_MASTER_SPEC.md`** before planning or coding. The specification is the product source of truth. Check repository reality before claiming a feature exists.

## Non-negotiable constraints

- Frontend: React + Vite + **TypeScript (.ts/.tsx)** only for authored application logic. Tailwind CSS, shadcn/ui/Radix, GSAP, Lenis; optional Three.js/React Three Fiber for hero 3D.
- Backend: **Golang + Gin**. Auth, API, AI, file upload, eligibility, matching and team invitations live on Go, not in a Node server or Next.js API route.
- DB: PostgreSQL + pgvector, pgx/sqlc, reproducible SQL migrations. Object storage S3-compatible / MinIO locally.
- No API keys or server secrets in frontend. `.env.example` only, do not commit `.env`.
- Do not copy ChainGPT Labs assets/branding; use it as art direction only.
- Keep LombaLomba design palette: off-white `#F7F5EF`, midnight navy `#1D2440`, muted indigo `#505779`, icy blue `#9BBEC9`, silver `#C6CFD3`.
- AI cannot invent competition rules, dates, fees, sources or verified profiles; use null/unknown when absent, verified source citations for chat.
- Enforce team university rules in Go as **hard constraints** before any skill scoring or invitation. Unknown policy must not be treated as allowed.
- Source documents are untrusted; prevent prompt injection, unsafe URL fetching and SSRF.
- Respect accessibility and reduced-motion. All 3D must have visual fallback.
- Never claim a build, test, scan, Figma sync, deployment or data extraction succeeded without tool evidence.

## Execution workflow

For UI layout and spacing, read `docs/UI_LAYOUT_RULES.md`. It records conventions
adapted from mbg-web while preserving this project's branding and product rules.

1. Inspect repo/files/build scripts and compare with spec; report short gap list.
2. Implement Phase 0 then Phase 1; proceed incrementally to persistent data/AI/team workflows.
3. Prefer small, testable changes. Don't rewrite working UI blindly.
4. Add migrations/tests and update README for every meaningful feature.
5. At checkpoints show modified files, tests executed, passing/failing results and remaining tasks.
6. If Figma is not editable, keep implementing in code. Do not block on Figma access.

## Prototype status to expect

The conversation previously produced a React TS + Go + Gin prototype ZIP. It has demo data and partial API/image extraction, but not complete persisted accounts, source-grounded RAG, team invitations or database. Verify exact current files; don't assume code contents beyond what is actually present.
