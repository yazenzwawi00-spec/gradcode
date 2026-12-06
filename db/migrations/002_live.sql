-- Live ceremony state that organizers change and every screen reads (one row).
CREATE TABLE live_state (
  id          int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  state       jsonb NOT NULL DEFAULT '{}'::jsonb,
  version     int NOT NULL DEFAULT 0,
  updated_by  uuid REFERENCES portal_accounts(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO live_state (id) VALUES (1);
