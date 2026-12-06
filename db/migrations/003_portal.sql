-- Portal accounts for graduates and organizers (separate from staff users).
-- Who may sign up is decided by the data files (graduates.json, organizers.json).
CREATE TABLE portal_accounts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role          text NOT NULL CHECK (role IN ('GRAD','ORGANIZER')),
  student_id    text NOT NULL CHECK (student_id ~ '^2[0-9]{8}$'),
  phone         text NOT NULL CHECK (phone ~ '^9665[0-9]{8}$'),
  first_name    text NOT NULL CHECK (length(first_name) BETWEEN 1 AND 40),
  last_name     text NOT NULL CHECK (length(last_name) BETWEEN 1 AND 40),
  password_hash text NOT NULL,
  team_id       text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT portal_one_account UNIQUE (role, student_id),
  CONSTRAINT portal_team_for_organizers CHECK ((role = 'ORGANIZER') = (team_id IS NOT NULL))
);

CREATE TABLE portal_sessions (
  token_hash  bytea PRIMARY KEY,
  account_id  uuid NOT NULL REFERENCES portal_accounts(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX portal_sessions_account_idx ON portal_sessions(account_id);

CREATE TABLE team_messages (
  id          bigserial PRIMARY KEY,
  team_id     text NOT NULL,
  account_id  uuid NOT NULL REFERENCES portal_accounts(id) ON DELETE CASCADE,
  body        text NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX team_messages_team_idx ON team_messages(team_id, id);

-- A task is done for the whole team once anyone ticks it.
CREATE TABLE team_task_done (
  team_id     text NOT NULL,
  task_id     text NOT NULL,
  account_id  uuid NOT NULL REFERENCES portal_accounts(id) ON DELETE CASCADE,
  done_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, task_id)
);
