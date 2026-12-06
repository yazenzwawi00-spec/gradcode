-- Guided journey engine: content lives in the database, never in components.
ALTER TABLE events DROP COLUMN journey;

CREATE TYPE station_group AS ENUM ('welcome','gown','ceremony_day','guest_guide','after');
CREATE TYPE action_type   AS ENUM ('link','map','ticket','seat','calendar','call','checklist','none');
CREATE TYPE location_kind AS ENUM ('building','gate','hall','parking','desk','other');

CREATE TABLE journey_paths (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id  uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  code      text NOT NULL CHECK (code ~ '^[a-z_]{2,30}$'),
  name      text NOT NULL,
  name_ar   text NOT NULL,
  blurb     text NOT NULL DEFAULT '',
  blurb_ar  text NOT NULL DEFAULT '',
  icon      text NOT NULL DEFAULT '🎓',
  sort      int  NOT NULL DEFAULT 0,
  UNIQUE (event_id, code)
);

CREATE TABLE locations (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id  uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  code      text NOT NULL,
  kind      location_kind NOT NULL,
  name      text NOT NULL,
  name_ar   text NOT NULL,
  x numeric, y numeric,
  map_query text,
  UNIQUE (venue_id, code)
);

CREATE TABLE stations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  code          text NOT NULL,
  grp           station_group NOT NULL,
  sort          int  NOT NULL DEFAULT 0,
  title         text NOT NULL, title_ar text NOT NULL,
  what          text NOT NULL, what_ar  text NOT NULL,     -- "What now?"
  when_text     text NOT NULL, when_text_ar text NOT NULL, -- "When?" human text
  where_text    text NOT NULL, where_text_ar text NOT NULL,-- "Where?"
  starts_at     timestamptz NOT NULL,                      -- window used to pick "today's station"
  ends_at       timestamptz NOT NULL,
  location_id   uuid REFERENCES locations(id),
  action        action_type NOT NULL DEFAULT 'none',
  action_label  text, action_label_ar text,
  action_payload jsonb NOT NULL DEFAULT '{}',
  tips          jsonb NOT NULL DEFAULT '[]',               -- [{en, ar}]
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, code),
  CHECK (starts_at <= ends_at)
);
CREATE TRIGGER stations_touch BEFORE UPDATE ON stations FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TABLE station_paths (
  station_id uuid NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  path_id    uuid NOT NULL REFERENCES journey_paths(id) ON DELETE CASCADE,
  PRIMARY KEY (station_id, path_id)
);
