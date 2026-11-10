# Functional implementation checkpoint — 20 October 2026

## 21 October update

- The poster upload dialog now reviews editable fields, including team size, and saves a private draft. AI extraction is optional; absent details remain unknown until a user enters them. A poster image is attached to the saved draft and served only to its owner.
- The sample extraction button was removed. The draft page displays the stored poster alongside editable notes, with optimistic draft revisions retained.
- Verification: `npm run build` passed. Go tests, including poster persistence, owner isolation, and team-size validation, passed with TEMP/TMP directed to the writable project test directory. A live browser test registered a fictional account, uploaded a PNG, saved a draft, opened the draft page, and loaded the stored image without an alert. An actual AI provider call has not been verified because no key is configured.
- Storage remains a single-process local file store. This does not meet the master spec's PostgreSQL, object storage, PDF/guidebook, verified-source chat, or publication requirements.

This is a tested **local-development checkpoint**, not a claim that the entire master specification or production deployment is complete.

## Audit and implementation

| Workflow | Before | Current status |
|---|---|---|
| Register / login / logout | Client-side simulated identity; social buttons also simulated login | Go registration, bcrypt password hashes, random server sessions, HttpOnly/SameSite cookies, logout revocation; native accessible dialog |
| Edit profile | Missing | Persisted name, university, major, bio, preferred role, skills, interests, discovery and availability; validation and discard changes |
| Privacy | Sample candidate list | New accounts opt out; matching requires discovery and availability; emails/password hashes never exposed in roster or search |
| Bookmarks | React state only; dashboard invented a count when empty | Go-backed bookmarks, honest zero/empty state, saved catalog tab and dashboard list |
| Explore tabs | Tab state changed without applying filters/sorting | Featured filter, all catalog items, deadline ordering, saved items; category/search/cross-campus filters retained |
| Matching | Hard-coded candidates and fake score percentages | Only registered opt-in users; server checks university rule and existing memberships; no invented percentage |
| Create group | Missing | Competition-bound group; owner is first member; duplicate competition memberships blocked |
| Send invitations | Local button toggle only | Stored pending invitation, owner authorization, deduplication, privacy and capacity checks |
| Accept / decline | Both removed a card | Recipient-only transition; acceptance adds membership to the existing group; repeated acceptance is idempotent |
| Group roster | Fake ongoing competitions opened detail page | Real shared roster, owner/member labels, capacity and minimum-size status |
| Manage group | Missing | Owner rename, transfer ownership, remove member; member leave; sole owner leaving deletes empty group and its invitations |
| Invitation history | Lost on navigation | Pending/accepted/declined/cancelled statuses, outgoing list, owner cancellation |
| Notifications | Fabricated examples | Removed fake notification menu; real invitation lists refresh every 15 seconds while visible and have a refresh button |
| Chat | Client-side scripted replies claiming an official guidebook | Wired to Go; competition-scoped sample-field answers; explicit fictional-source label; unknown/error/retry states |
| Poster extraction error | Fabricated a successful result after API failure | Shows actual failure; explicit sample loading remains separate |
| Registration links | Fictional official URLs | Disabled on fictional competition detail pages |

## Runtime and security boundaries

- The server binds to `127.0.0.1:8080`, not the public network. Vite continues to proxy `/api` from `http://127.0.0.1:5173/`.
- Accounts, profiles, bookmarks, groups and invitation history are stored in ignored `backend/data/workspace.json`. Writes are serialized under a mutex, use a temporary file and replacement, and roll back in-memory state on a write failure.
- **Single-process local storage only.** This is not PostgreSQL, a database transaction, a multi-instance store, or a crash-durability guarantee. The installed Docker CLI reported that its Linux engine was not running. Production startup is deliberately refused when `APP_ENV=production`.
- Sessions are server-memory only and expire after 24 hours. Restarting the API requires signing in again; saved accounts/groups survive. No secrets are stored in the frontend.
- Cookie-auth requests enforce an Origin allowlist when Origin is supplied. Login/registration are rate-limited. Input and upload request sizes are bounded.
- University names are self-reported strings, compared case-insensitively. They are **not verified university identities**. Same-university membership blocks changing university; acceptance revalidates current participant profiles.
- Current competition records and their eligibility rules remain fictional fixtures. The backend catalog now uses the same IDs as the frontend.
- Two fictional browser-QA accounts and their sample group were created for the local acceptance test. Do not use real passwords for this development environment.

## Actual verification

Commands from `backend` using the restored local Go toolchain:

```powershell
$env:GOROOT='C:/Users/izyan/LombaKuy/.tools/go'
& "$env:GOROOT/bin/gofmt.exe" -w workspace.go ai_test.go
& "$env:GOROOT/bin/go.exe" test -v ./...
& "$env:GOROOT/bin/go.exe" vet ./...
& "$env:GOROOT/bin/go.exe" build -o lombalomba-api-next.exe .
```

Observed test output:

```text
PASS: TestExtractionWithoutProviderDoesNotInventResults
PASS: TestInvalidUploadSignatureRejected
PASS: TestChatUnknownFactsAndCompetitionScope
PASS: TestProfilePersistencePrivacyAndAuthentication
PASS: TestInviteAcceptanceCreatesSharedGroupAndIsIdempotent
PASS: TestEligibilityPrivacyAndCapacity
PASS: TestConcurrentAcceptanceCannotOverfill
PASS: TestDeclineCancelAndRevalidation
PASS: TestFailedWriteRollsBack
PASS: TestGroupManagementAuthorization
PASS
ok lombalomba/backend 3.547s
```

`go vet` and the API build exited successfully. Initial sandboxed persistence tests failed because Windows denied the temporary-file rename; the same tests passed outside that sandbox. The expected write error printed by `TestFailedWriteRollsBack` is its deliberate failure fixture. The concurrency test uses simultaneous HTTP handlers; this is not a claim that the race detector was run.

Frontend commands: `npm run typecheck`, `npm run build`. Final run: `tsc --noEmit` passed; Vite transformed 1613 modules and built in 16.98s. The existing lazy Three.js chunk-size warning remains (576.54 kB minified, 147.98 kB gzip).

Browser checks against the live Vite → Go → saved-file flow:

1. Register fictional owner, edit and save profile, create group.
2. Register fictional recipient, opt into discovery and availability.
3. Sign in as owner, send invitation.
4. Sign in as recipient, accept; both users appear in the same group, `2/4 members`.
5. Restart API, sign in again; profile and group still present.
6. Save a competition, verify Saved tab, reload, verify dashboard count `1`.
7. Deadline ordering starts with November 12, November 15, November 18, November 20.
8. Ask about an absent prize: API-backed chat says it lacks verified information and labels the source fictional.
9. Dashboard and team pages: measured widths 320, 375, 414, 768, 1440; `overflow: false` at every width. Screenshots inspected at desktop and 375px.

Screenshots: `docs/screenshots/team-group-verified.png`, `docs/screenshots/profile-mobile-verified.png`.

## Remaining specification work — not implemented or verified

| Area | Remaining work |
|---|---|
| Production persistence | PostgreSQL/pgvector, migrations, pgx/sqlc, transaction/row-lock implementation, backups, multi-instance sessions |
| Real competition lifecycle | Publishing and moderation, source verification and citation, eligibility evidence; private local drafts, revisions, image attachment, and review now exist |
| Extraction | Provider key configured locally, actual provider run, PDF/guidebook ingestion, worker jobs, polling/retries, OCR/QR, duplicate detection |
| Source RAG | Source chunks, retrieval, embeddings/lexical index, permission-scoped citations and source preview; chat currently uses sample JSON only |
| Matching | Canonical universities, verified student status and other eligibility restrictions, explainable skill/interest/availability scoring, role vacancies |
| Account lifecycle | Email verification, recovery/password change, OAuth, account export/deletion, portfolio/avatar uploads |
| Trust and notifications | Block/report/moderation, invitation quotas/expiry, email delivery, scheduled deadline reminders, audit events |
| Navigation | URL-based routing/deep links/browser history; current app uses view state |
| Production QA | Full automated browser suite, accessibility audit, load/performance/security scans, deployment and monitoring |
| P2 | Group chat, shared documents and live collaboration are not part of this checkpoint |

## Exact source files changed in this checkpoint

- `.gitignore`
- `backend/.env.example`
- `backend/main.go`
- `backend/catalog.json` (new catalog fixture matching frontend IDs)
- `backend/workspace.go` (new)
- `backend/workspace_test.go` (new)
- `backend/ai_test.go` (new)
- `frontend/src/App.tsx`
- `frontend/src/types.ts`
- `frontend/src/lib/api.ts`
- `frontend/src/lib/workspace.ts` (new)
- `frontend/src/workspace.css` (new)
- `frontend/src/components/AuthModal.tsx`
- `frontend/src/components/TeamWorkspace.tsx` (new)
- `frontend/src/components/TopNav.tsx`
- `frontend/src/components/ChatPanel.tsx`
- `frontend/src/components/PosterExtractionModal.tsx`
- `frontend/src/pages/Dashboard.tsx`
- `frontend/src/pages/Teams.tsx`
- `frontend/src/pages/Explore.tsx`
- `frontend/src/pages/Detail.tsx`
- `README.md`
- `docs/FUNCTIONAL_IMPLEMENTATION.md` (this report)
- The two screenshots named above.

No new application JavaScript, dependencies, Git branches, or commits were created. `.tools/`, API binaries, and runtime account data are ignored.
# Additional increment — private drafts and navigation

Implemented owner-only manual competition drafts with backend validation, persisted correction history, and optimistic revision checks (stale writes return 409). Records remain private and unverified, outside the fictional public catalog and eligibility engine. Registration URLs are stored as text, never fetched. Old local workspace files initialize the new drafts collection without losing accounts/groups.

Added hash navigation for page reload/back/forward, and a sign-in state for private routes. Extraction results no longer describe unknown university rules as same-campus eligibility.

Exact files for this increment:
- `backend/drafts.go`, `backend/drafts_test.go`, `backend/workspace.go`
- `frontend/src/pages/Drafts.tsx`, `frontend/src/pages/Dashboard.tsx`
- `frontend/src/lib/navigation.ts`, `frontend/src/App.tsx`, `frontend/src/types.ts`
- `frontend/src/components/PosterExtractionModal.tsx`
- `README.md`, `docs/FUNCTIONAL_IMPLEMENTATION.md`
- `docs/screenshots/private-draft-mobile-verified.png`

Commands run (PowerShell):
```powershell
cd C:\Users\izyan\LombaKuy\backend
$env:GOROOT='C:/Users/izyan/LombaKuy/.tools/go'
& "$env:GOROOT/bin/gofmt.exe" -w drafts.go drafts_test.go workspace.go
& "$env:GOROOT/bin/go.exe" test -v ./...
& "$env:GOROOT/bin/go.exe" vet ./...
& "$env:GOROOT/bin/go.exe" build -o lombalomba-api.exe .
cd ..\frontend
npm run typecheck
npm run build
```

Actual results: 12 Go tests passed, `ok lombalomba/backend 3.519s`; vet and Go build exited 0. TypeScript passed; Vite transformed 1615 modules and built in 8.02s. Existing ThreeArtwork chunk warning remains (576.54 kB).

Live browser check: signed in with fictional QA account, created private draft v1, edited organizer to v2, reloaded `#/drafts`, reopened saved v2 and confirmed organizer plus one prior revision. At 375 px viewport, document width was 370 px (no horizontal overflow). Screenshot saved above. Local API restarted with the new binary, still loopback-only.

Remaining: direct extraction-to-review transfer, PDF/source ingestion, verified evidence, publishing/moderation, PostgreSQL migration/integration, real source-grounded RAG, production authentication and security hardening. Manual draft notes are not a substitute for provenance. No claim that all spec phases are complete.

