-- Team finding: public profile link, team recruiting settings, join requests, notification reads.

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS portfolio_url text NOT NULL DEFAULT ''
  CHECK (portfolio_url = '' OR portfolio_url ~ '^https?://');

-- chat_link is shown to team members only; the API never returns it to anyone else.
ALTER TABLE teams ADD COLUMN IF NOT EXISTS chat_link text NOT NULL DEFAULT ''
  CHECK (chat_link = '' OR chat_link ~ '^https://');
ALTER TABLE teams ADD COLUMN IF NOT EXISTS recruiting boolean NOT NULL DEFAULT false;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS needed_skills text[] NOT NULL DEFAULT '{}';
ALTER TABLE teams ADD COLUMN IF NOT EXISTS pitch text NOT NULL DEFAULT ''
  CHECK (char_length(pitch) <= 500);
CREATE INDEX IF NOT EXISTS teams_recruiting ON teams (competition_id) WHERE recruiting AND status = 'active';

-- A user asks to join a recruiting team; the owner accepts or declines.
CREATE TABLE IF NOT EXISTS team_join_requests (
  id text PRIMARY KEY,
  team_id text NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 500),
  status text NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz NOT NULL,
  responded_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS team_join_requests_one_pending ON team_join_requests (team_id, user_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS team_join_requests_user ON team_join_requests (user_id, status);

-- When a user last opened their notifications; newer items count as unread.
CREATE TABLE IF NOT EXISTS notification_reads (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL
);
