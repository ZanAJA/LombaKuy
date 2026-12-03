-- Normalized schema (spec section 7). The legacy workspace_state JSON blob is
-- kept read-only for the one-time import and as an audit trail; it is no longer written.
-- IDs stay text because existing accounts, sessions and bookmarks already use hex IDs and
-- catalog slugs; changing them to UUID would break live cookies and frontend links.

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  email text NOT NULL,
  password_hash text,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email = lower(btrim(email)) AND email <> '')
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (email);

CREATE TABLE IF NOT EXISTS oauth_identities (
  provider text NOT NULL,
  subject text NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);

-- University names are self-reported; normalized_name groups spelling/case variants only.
-- It is not a verified institutional identity.
CREATE TABLE IF NOT EXISTS universities (
  id bigserial PRIMARY KEY,
  canonical_name text NOT NULL,
  normalized_name text NOT NULL UNIQUE,
  country_code text,
  aliases jsonb NOT NULL DEFAULT '[]'::jsonb,
  verified boolean NOT NULL DEFAULT false,
  CHECK (normalized_name = lower(btrim(normalized_name)) AND normalized_name <> '')
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  avatar text NOT NULL DEFAULT '',
  university_id bigint REFERENCES universities(id),
  university_label text NOT NULL DEFAULT '', -- spelling the user entered, shown back to them
  major text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  preferred_role text NOT NULL DEFAULT '',
  discoverable boolean NOT NULL DEFAULT false,
  looking_for_team boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_discoverable_needs_university CHECK (NOT discoverable OR university_id IS NOT NULL),
  CONSTRAINT profiles_university_label_matches CHECK ((university_id IS NULL) = (university_label = ''))
);
CREATE INDEX IF NOT EXISTS profiles_university_discoverable ON profiles (university_id, discoverable);

CREATE TABLE IF NOT EXISTS skills (
  id bigserial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  label text NOT NULL
);
CREATE TABLE IF NOT EXISTS profile_skills (
  user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  skill_id bigint NOT NULL REFERENCES skills(id),
  label text NOT NULL,
  position int NOT NULL,
  proficiency smallint CHECK (proficiency BETWEEN 1 AND 5),
  PRIMARY KEY (user_id, skill_id)
);
CREATE TABLE IF NOT EXISTS profile_interests (
  user_id text NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  slug text NOT NULL,
  label text NOT NULL,
  position int NOT NULL,
  PRIMARY KEY (user_id, slug)
);

CREATE TABLE IF NOT EXISTS competitions (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  -- legacy: placeholder for a competition referenced by imported data but missing from the catalog.
  origin text NOT NULL CHECK (origin IN ('fixture', 'user', 'legacy')),
  status text NOT NULL CHECK (status IN ('draft', 'review', 'published', 'archived')),
  title text NOT NULL,
  organizer text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Other',
  description text NOT NULL DEFAULT '',
  registration_url text,
  source_url text,
  registration_start date,
  registration_deadline date,
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  university_policy text NOT NULL DEFAULT 'unknown'
    CHECK (university_policy IN ('same_university', 'cross_university_allowed', 'unknown', 'conflicting')),
  team_min int CHECK (team_min >= 1),
  team_max int,
  -- Published user submissions keep the reviewed snapshot so the API response is reproducible.
  snapshot jsonb,
  created_by text REFERENCES users(id),
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competitions_team_range CHECK (team_max IS NULL OR team_max >= coalesce(team_min, 1)),
  CONSTRAINT competitions_registration_period CHECK (registration_deadline IS NULL OR registration_start IS NULL OR registration_deadline >= registration_start)
);
CREATE INDEX IF NOT EXISTS competitions_status_deadline ON competitions (status, registration_deadline);

CREATE TABLE IF NOT EXISTS competition_sources (
  competition_id text NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  storage_key text NOT NULL CHECK (storage_key ~ '^[0-9a-f]{48}$'),
  mime text NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
  kind text NOT NULL DEFAULT 'poster' CHECK (kind IN ('poster', 'guidebook', 'url')),
  position int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (competition_id, storage_key)
);

CREATE TABLE IF NOT EXISTS competition_drafts (
  id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  version int NOT NULL CHECK (version BETWEEN 0 AND 100),
  saved_at timestamptz NOT NULL,
  review_status text NOT NULL CHECK (review_status IN ('draft', 'pending', 'changes_requested', 'published')),
  review_note text NOT NULL DEFAULT '',
  submitted_version int NOT NULL DEFAULT 0,
  poster_key text,
  poster_media text,
  -- Editable draft fields (user-entered or AI-suggested, never verified until review).
  fields jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS competition_drafts_owner ON competition_drafts (owner_id, saved_at DESC);
CREATE INDEX IF NOT EXISTS competition_drafts_review ON competition_drafts (review_status) WHERE review_status = 'pending';

CREATE TABLE IF NOT EXISTS competition_draft_revisions (
  draft_id text NOT NULL REFERENCES competition_drafts(id) ON DELETE CASCADE,
  version int NOT NULL,
  saved_at timestamptz NOT NULL,
  fields jsonb NOT NULL,
  PRIMARY KEY (draft_id, version)
);
CREATE TABLE IF NOT EXISTS competition_draft_sources (
  draft_id text NOT NULL REFERENCES competition_drafts(id) ON DELETE CASCADE,
  storage_key text NOT NULL CHECK (storage_key ~ '^[0-9a-f]{48}$'),
  mime text NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
  position int NOT NULL,
  PRIMARY KEY (draft_id, storage_key)
);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  competition_id text NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  position int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, competition_id)
);

CREATE TABLE IF NOT EXISTS teams (
  id text PRIMARY KEY,
  competition_id text NOT NULL REFERENCES competitions(id),
  owner_id text NOT NULL REFERENCES users(id),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  needs_revalidation boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, competition_id)
);

CREATE TABLE IF NOT EXISTS team_members (
  team_id text NOT NULL,
  competition_id text NOT NULL,
  user_id text NOT NULL REFERENCES users(id),
  position int NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, user_id),
  FOREIGN KEY (team_id, competition_id) REFERENCES teams(id, competition_id) ON DELETE CASCADE,
  -- One team per user per competition.
  CONSTRAINT team_members_one_team_per_competition UNIQUE (competition_id, user_id)
);

-- The owner must be a member; deferred so a team and its first member insert in one transaction.
DO $$ BEGIN
  ALTER TABLE teams ADD CONSTRAINT teams_owner_is_member FOREIGN KEY (id, owner_id)
    REFERENCES team_members(team_id, user_id) DEFERRABLE INITIALLY DEFERRED;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS team_invitations (
  id text PRIMARY KEY,
  team_id text NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  inviter_id text NOT NULL REFERENCES users(id),
  invitee_id text NOT NULL REFERENCES users(id),
  status text NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  created_at timestamptz NOT NULL,
  responded_at timestamptz,
  expires_at timestamptz,
  CHECK (inviter_id <> invitee_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS team_invitations_one_pending ON team_invitations (team_id, invitee_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS team_invitations_team_invitee_status ON team_invitations (team_id, invitee_id, status);
CREATE INDEX IF NOT EXISTS team_invitations_invitee ON team_invitations (invitee_id, status);

-- Hard constraints, enforced again here as defense in depth behind the Go checks (spec 11.1/11.4).
-- Unknown or conflicting university policy is never treated as allowed.
-- During the one-time legacy import only (transaction-local setting lombakuy.legacy_import=on),
-- existing memberships that break a rule are kept and the team is flagged for revalidation
-- instead of members being dropped silently.
CREATE OR REPLACE FUNCTION enforce_team_membership() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  rule text;
  capacity int;
  others int;
  candidate bigint;
  mismatched int;
  problem text;
  code text;
BEGIN
  SELECT c.university_policy, c.team_max INTO rule, capacity
  FROM teams t JOIN competitions c ON c.id = t.competition_id
  WHERE t.id = NEW.team_id
  FOR UPDATE OF t;
  SELECT count(*) INTO others FROM team_members WHERE team_id = NEW.team_id AND user_id <> NEW.user_id;
  SELECT university_id INTO candidate FROM profiles WHERE user_id = NEW.user_id;
  IF rule IS NULL OR rule NOT IN ('same_university', 'cross_university_allowed') THEN
    problem := 'University rules are unconfirmed; membership is blocked';
    code := 'team_members_policy_confirmed';
  ELSIF capacity IS NULL OR others >= capacity THEN
    problem := 'Team is full';
    code := 'team_members_capacity';
  ELSIF candidate IS NULL THEN
    problem := 'University is required';
    code := 'team_members_university_required';
  ELSIF rule = 'same_university' THEN
    SELECT count(*) INTO mismatched
    FROM team_members m JOIN profiles p ON p.user_id = m.user_id
    WHERE m.team_id = NEW.team_id AND m.user_id <> NEW.user_id
      AND p.university_id IS DISTINCT FROM candidate;
    IF mismatched > 0 THEN
      problem := 'This competition requires the same university';
      code := 'team_members_same_university';
    END IF;
  END IF;
  IF problem IS NOT NULL THEN
    IF coalesce(current_setting('lombakuy.legacy_import', true), '') = 'on' THEN
      UPDATE teams SET needs_revalidation = true WHERE id = NEW.team_id;
      RETURN NEW;
    END IF;
    RAISE EXCEPTION '%', problem USING ERRCODE = 'check_violation', CONSTRAINT = code;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS team_members_enforce ON team_members;
CREATE TRIGGER team_members_enforce BEFORE INSERT OR UPDATE OF team_id, user_id ON team_members
  FOR EACH ROW EXECUTE FUNCTION enforce_team_membership();

-- A member of a same-university team cannot silently move to another university.
CREATE OR REPLACE FUNCTION guard_university_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.university_id IS DISTINCT FROM OLD.university_id AND EXISTS (
    SELECT 1 FROM team_members m JOIN competitions c ON c.id = m.competition_id
    WHERE m.user_id = NEW.user_id AND c.university_policy = 'same_university'
  ) THEN
    RAISE EXCEPTION 'University cannot change while in a same-university team'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'profiles_same_university_locked';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_university_guard ON profiles;
CREATE TRIGGER profiles_university_guard BEFORE UPDATE OF university_id ON profiles
  FOR EACH ROW EXECUTE FUNCTION guard_university_change();

-- Rule changes flag existing teams for review instead of removing members silently (spec 7.3, 11.4).
CREATE OR REPLACE FUNCTION flag_rule_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.university_policy IS DISTINCT FROM OLD.university_policy
     OR NEW.team_max IS DISTINCT FROM OLD.team_max
     OR NEW.team_min IS DISTINCT FROM OLD.team_min THEN
    UPDATE teams SET needs_revalidation = true WHERE competition_id = NEW.id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS competitions_rule_change ON competitions;
CREATE TRIGGER competitions_rule_change AFTER UPDATE ON competitions
  FOR EACH ROW EXECUTE FUNCTION flag_rule_change();

-- Marks the one-time import of the legacy blob into the tables above.
ALTER TABLE workspace_state ADD COLUMN IF NOT EXISTS imported_at timestamptz;
