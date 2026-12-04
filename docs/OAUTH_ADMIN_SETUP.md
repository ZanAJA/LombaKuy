# OAuth and admin setup

## Local configuration

The Go API implements Google and Facebook authorization-code sign-in with PKCE, a browser-bound one-use state, and HttpOnly session cookies. Both login and registration use the same provider flow. No provider access token is stored in the browser or workspace file.

Set these values in `backend/.env` (never commit it), then restart the Go API:

```
OAUTH_PUBLIC_ORIGIN=http://127.0.0.1:5174
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
FACEBOOK_CLIENT_ID=...
FACEBOOK_CLIENT_SECRET=...
ADMIN_USER_IDS=...
```

Register these exact redirect URLs in the provider applications:

- Google: `http://127.0.0.1:5174/api/auth/oauth/google/callback`
- Facebook: `http://127.0.0.1:5174/api/auth/oauth/facebook/callback` (Valid OAuth Redirect URIs in the Facebook Login settings; use the app ID and app secret)

Keep the origin/hostname consistent with the URL used in your browser. The Vite proxy forwards `/api` to Go on port 8080. Use HTTPS for a non-local origin. Google setup: [web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server). Facebook setup: [manual login flow](https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow); request the `email` permission.

Buttons are visible but disabled until the corresponding server credentials are configured. `/api/auth/providers` exposes availability booleans only. Provider cancellation/errors return to the sign-in dialog. A verified email is required (Facebook only shares a confirmed email; accounts without one are refused). Existing accounts are deliberately not linked by matching email: sign in with the original password/provider. Account linking is not implemented.

## Admin access

Sign in to the intended account, then open `/api/auth/me` on the same local origin and use its `id` in `ADMIN_USER_IDS`. Multiple IDs are comma-separated. Restart the API and reload the page after changing configuration. Never use the editable career-role field to grant privileges.

Admins see an Admin navigation button. Direct URL: `http://127.0.0.1:5174/#/admin`. The API separately enforces authentication and the configured ID allowlist; hiding a button is not the access-control boundary.

The attached interactive logs design is adapted to Kompekan with search, multi-select level/service/status filters, expandable rows, refresh, and responsive table scrolling. It shows actual requests handled by workspace routes. It retains the newest 500 entries in memory; restart clears them. Admin-log reads are excluded. Entries record route templates, status and duration, never query strings, request bodies, email addresses or tokens. This is a request monitor, not a durable audit trail or a complete platform logging system.

## Storage and verification

The current local-development backend still uses its existing JSON workspace store and refuses production mode. On opening older workspace files, the additive `oauthIdentities` map is initialized automatically and saved on the next mutation. No PostgreSQL schema exists in this repository yet. Provider subjects are mapped to account IDs; provider secrets/access tokens are not persisted in this map.

Verified with `go test ./...` and `npm run build`. OAuth tests use local provider servers to exercise Google/Facebook callbacks, PKCE verification, identity persistence, duplicate-account prevention, state expiry/replay/provider binding, and admin authorization/log retention. Live provider consent requires your application credentials and remains a separate integration check.
