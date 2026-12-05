# Kompekan CI/CD

The live frontend is https://kompekan.vercel.app, Vercel project `zanzanzan/kompekan` (`prj_EWbbgRt6lGF75RVj39erUv8rpBV5`, renamed from `lombakuy`). The old https://lombakuy.vercel.app domain still points at the same project. The project root is `.` because the CLI originally uploaded the contents of `frontend/`.

## Pipeline

`.github/workflows/ci.yml` runs on pull requests, pushes to `main`, and manual dispatch:

- Frontend: Node 24, `npm ci`, TypeScript/Vite production build, upload the resulting static artifact.
- Backend: Go version from `backend/go.mod`, `go test -timeout 5m ./...`.
- Deploy: only `main`, after both jobs pass, download that run's frontend artifact and deploy it using the Vercel Build Output API. The deploy job does not rebuild source. A public HTTP check follows deployment.

Before deployment, the job checks that `VERCEL_TOKEN` can read the linked project in the `zanzanzan` team. A scope or account mismatch reports the HTTP status without logging the token.

GitHub Actions are pinned to official release commits; Vercel CLI is pinned to 65.14.0. Only the project-access check and deployment step receive the Vercel token. Pull requests cannot deploy or receive that credential. No environment files or server data are uploaded as artifacts.

## Active deployment setup

The source repository is [ZanAJA/LombaKuy](https://github.com/ZanAJA/LombaKuy) (private). GitHub Actions runs the frontend build and Go tests. The GitHub `production` environment restricts deployments to `main` and holds `VERCEL_TOKEN` as an environment secret. Rotate that token directly in GitHub, never in chat or source. Configure environment reviewers if manual release approval is desired. The Vercel project and team IDs are already set in the deploy job; they are identifiers, not secrets.

The `main` branch requires passing `frontend` and `backend` checks, and the workflow's deploy job depends on both. Manage the token at [production environment secrets](https://github.com/ZanAJA/LombaKuy/settings/environments). Do not enable a second Vercel Git auto-deploy flow alongside this pipeline; it would bypass these checks and publish twice.

The former `VERCEL_FRONTEND_READY` gate and separate workflow_run deployment were removed. Frontend releases run automatically after passing checks; the first successful run was [43480635748](https://github.com/ZanAJA/LombaKuy/actions/runs/43480635748).

## Scope

This deploys the already-public frontend only. The Go API still needs a production host, PostgreSQL and durable poster storage; authenticated and AI features are unavailable on the live site. Until the public catalog API exists, an HTTP 404 for `/api/competitions` shows a bundled read-only 2025 archive with closed registration and official source links. Other API failures remain visible errors. Same-origin `/api` routing must be added when the Go host exists. The static Build Output configuration currently contains no API proxy. Do not remove the backend production startup guard as a workaround.
