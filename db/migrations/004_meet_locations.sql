-- «التقِ بأهلك»: a family member opens their invite link and chooses to share their location with their graduate.
-- One row per guest invitation; only that graduate can read it, and it stops counting after expires_at
-- (the end of the ceremony night). Rows are replaced on each update, so no location history is kept.
CREATE TABLE meet_locations (
  graduate_id text NOT NULL,
  guest       text NOT NULL CHECK (length(guest) BETWEEN 1 AND 30),
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  lat         double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng         double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  accuracy_m  int CHECK (accuracy_m >= 0),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  PRIMARY KEY (graduate_id, guest)
);
