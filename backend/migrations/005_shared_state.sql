-- State that must be shared by every API instance (serverless hosts run several at once).

-- Uploaded posters and guidebooks. Keys are the 48-hex ids the drafts already reference.
CREATE TABLE IF NOT EXISTS stored_files (
  key text PRIMARY KEY CHECK (key ~ '^[0-9a-f]{48}$'),
  media text NOT NULL CHECK (media IN ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Fixed-window counters for sign-in and import limits.
CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  count int NOT NULL,
  until timestamptz NOT NULL
);

-- OAuth state and PKCE verifier between the start and callback requests.
CREATE TABLE IF NOT EXISTS oauth_attempts (
  state_hash text PRIMARY KEY,
  provider text NOT NULL,
  verifier text NOT NULL,
  expires_at timestamptz NOT NULL
);
