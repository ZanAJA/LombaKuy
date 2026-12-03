-- Personal calendar: competitions a user has said they registered for.
-- Team memberships are added to the calendar at read time and are not copied here.
CREATE TABLE IF NOT EXISTS competition_registrations (
  user_id        text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  competition_id text NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  status         text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competition_registrations_once UNIQUE (user_id, competition_id)
);
CREATE INDEX IF NOT EXISTS competition_registrations_competition ON competition_registrations (competition_id);