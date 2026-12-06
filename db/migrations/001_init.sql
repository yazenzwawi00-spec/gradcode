-- GradCMS initial schema.
-- Critical business rules live HERE (constraints, partial unique indexes, triggers),
-- so no API bug or second client can break them. The API only adds friendly errors.

CREATE EXTENSION IF NOT EXISTS citext;

-- ───────────────────────── Enums ─────────────────────────
CREATE TYPE user_role       AS ENUM ('SUPER_ADMIN','EVENT_ADMIN','REGISTRATION','CHECKIN','SEATING','SUPERVISOR');
CREATE TYPE event_status    AS ENUM ('DRAFT','PUBLISHED','REGISTRATION_CLOSED','COMPLETED','CANCELLED');
CREATE TYPE late_policy     AS ENUM ('ALLOW','MANUAL');
CREATE TYPE eligibility     AS ENUM ('ELIGIBLE','PENDING','INELIGIBLE');
CREATE TYPE reg_status      AS ENUM ('ACTIVE','CANCELLED');
CREATE TYPE attendee_kind   AS ENUM ('STUDENT','GUEST');
CREATE TYPE attendee_status AS ENUM ('ACTIVE','CANCELLED','REPLACED');
CREATE TYPE ticket_status   AS ENUM ('PENDING','ACTIVE','CHECKED_IN','CANCELLED','EXPIRED','REVOKED');
CREATE TYPE section_kind    AS ENUM ('STUDENT','GUEST','FAMILY','VIP','ACCESSIBLE','STAGE','ENTRANCE','EXIT','EMERGENCY_EXIT','CORRIDOR','DESK','RESTRICTED');
CREATE TYPE seat_category   AS ENUM ('STUDENT','GUEST','VIP','ACCESSIBLE');
CREATE TYPE scan_result     AS ENUM ('APPROVED','ALREADY_USED','CANCELLED','REVOKED','EXPIRED','INVALID','WRONG_EVENT','EARLY','LATE','OVERRIDE_APPROVED');
CREATE TYPE notif_channel   AS ENUM ('EMAIL','SMS');
CREATE TYPE notif_status    AS ENUM ('QUEUED','SENT','FAILED','SKIPPED');

CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- ───────────────────────── Users & sessions ─────────────────────────
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         citext NOT NULL UNIQUE,
  full_name     text   NOT NULL CHECK (length(full_name) BETWEEN 2 AND 200),
  password_hash text   NOT NULL,
  role          user_role NOT NULL,
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  bytea NOT NULL UNIQUE,          -- only the SHA-256 of the cookie value is stored
  expires_at  timestamptz NOT NULL,
  ip          text,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);

-- ───────────────────────── Venue: venue → section → row → seat ─────────────────────────
CREATE TABLE venues (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  name_ar    text NOT NULL,
  address    text,
  map_url    text,
  width      int  NOT NULL DEFAULT 1000 CHECK (width > 0),
  height     int  NOT NULL DEFAULT 700  CHECK (height > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE venue_sections (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id  uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  code      text NOT NULL,
  name      text NOT NULL,
  name_ar   text NOT NULL,
  kind      section_kind NOT NULL,
  x numeric NOT NULL, y numeric NOT NULL,
  w numeric NOT NULL CHECK (w > 0), h numeric NOT NULL CHECK (h > 0),
  UNIQUE (venue_id, code)
);

CREATE TABLE venue_rows (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES venue_sections(id) ON DELETE CASCADE,
  label      text NOT NULL,
  sort       int  NOT NULL,
  UNIQUE (section_id, label)
);

CREATE TABLE venue_seats (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  row_id     uuid NOT NULL REFERENCES venue_rows(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES venue_sections(id) ON DELETE CASCADE,
  number     int  NOT NULL CHECK (number > 0),
  category   seat_category NOT NULL,
  accessible boolean NOT NULL DEFAULT false,
  blocked    boolean NOT NULL DEFAULT false,
  UNIQUE (row_id, number)
);
CREATE INDEX venue_seats_section_idx ON venue_seats(section_id);

CREATE TABLE entrance_gates (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  code     text NOT NULL,
  name     text NOT NULL,
  name_ar  text NOT NULL,
  x numeric, y numeric,
  UNIQUE (venue_id, code)
);

-- ───────────────────────── Events (ceremonies) ─────────────────────────
CREATE TABLE events (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                     text NOT NULL,
  name_ar                  text NOT NULL,
  academic_year            text NOT NULL,
  batch                    text NOT NULL,
  venue_id                 uuid NOT NULL REFERENCES venues(id),
  starts_at                timestamptz NOT NULL,
  entrance_opens_at        timestamptz NOT NULL,
  registration_opens_at    timestamptz NOT NULL,
  registration_closes_at   timestamptz NOT NULL,
  guest_deadline           timestamptz NOT NULL,
  max_capacity             int NOT NULL CHECK (max_capacity > 0),
  active_attendees         int NOT NULL DEFAULT 0,              -- maintained by trigger
  default_guest_allowance  int NOT NULL DEFAULT 3 CHECK (default_guest_allowance BETWEEN 0 AND 20),
  late_policy              late_policy NOT NULL DEFAULT 'MANUAL',
  late_grace_minutes       int NOT NULL DEFAULT 15 CHECK (late_grace_minutes >= 0),
  status                   event_status NOT NULL DEFAULT 'DRAFT',
  brand_color              text NOT NULL DEFAULT '#0b5d3b' CHECK (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  journey                  jsonb NOT NULL DEFAULT '[]',          -- guided-journey stations shown to guests
  timezone                 text NOT NULL DEFAULT 'Asia/Riyadh',
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  deleted_at               timestamptz,
  CHECK (registration_opens_at < registration_closes_at),
  CHECK (entrance_opens_at <= starts_at),
  CONSTRAINT events_capacity_check CHECK (active_attendees BETWEEN 0 AND max_capacity)  -- RULE: capacity
);

-- ───────────────────────── Students & registrations ─────────────────────────
CREATE TABLE students (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_no  text NOT NULL UNIQUE CHECK (student_no ~ '^[A-Za-z0-9-]{3,20}$'),
  full_name   text NOT NULL,
  full_name_ar text,
  email       citext NOT NULL UNIQUE,
  mobile      text,
  college     text NOT NULL,
  department  text NOT NULL,
  program     text NOT NULL,
  batch       text NOT NULL,
  eligibility eligibility NOT NULL DEFAULT 'ELIGIBLE',
  honors      boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);
CREATE INDEX students_name_idx ON students (lower(full_name));

CREATE TABLE registrations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id          uuid NOT NULL REFERENCES events(id),
  student_id        uuid NOT NULL REFERENCES students(id),
  guest_allowance   int  NOT NULL CHECK (guest_allowance BETWEEN 0 AND 20),
  guests_reserved   int  NOT NULL DEFAULT 0,                     -- maintained by trigger
  status            reg_status NOT NULL DEFAULT 'ACTIVE',
  invite_token_hash bytea NOT NULL UNIQUE,
  invite_token_enc  text  NOT NULL,
  created_by        uuid REFERENCES users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  cancelled_at      timestamptz,
  UNIQUE (event_id, student_id),                                  -- RULE: one registration per student per ceremony
  UNIQUE (id, event_id),
  CONSTRAINT registrations_allowance_check CHECK (guests_reserved BETWEEN 0 AND guest_allowance)  -- RULE: guest allowance
);

-- Attendees = every person who may enter: the graduate + each guest.
CREATE TABLE attendees (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id         uuid NOT NULL,
  registration_id  uuid NOT NULL,
  kind             attendee_kind NOT NULL,
  full_name        text NOT NULL CHECK (length(full_name) BETWEEN 2 AND 200),
  mobile           text,
  mobile_norm      text,                                           -- digits only, for duplicate detection
  email            citext,
  relationship     text,
  needs_accessible boolean NOT NULL DEFAULT false,
  status           attendee_status NOT NULL DEFAULT 'ACTIVE',
  cancel_reason    text,
  replaced_by_id   uuid REFERENCES attendees(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  cancelled_at     timestamptz,
  FOREIGN KEY (registration_id, event_id) REFERENCES registrations(id, event_id),  -- cannot mix ceremonies
  UNIQUE (id, event_id),
  CHECK (kind = 'STUDENT' OR mobile_norm IS NOT NULL)
);
-- RULE: one graduate attendee per registration
CREATE UNIQUE INDEX attendees_one_student_per_reg ON attendees(registration_id) WHERE kind = 'STUDENT';
-- RULE: a guest (identified by mobile number) has at most one ACTIVE reservation per ceremony.
-- The same person MAY attend a different ceremony (e.g. two children graduating on different days).
CREATE UNIQUE INDEX attendees_guest_unique_per_event ON attendees(event_id, mobile_norm) WHERE kind = 'GUEST' AND status = 'ACTIVE';
CREATE INDEX attendees_reg_idx ON attendees(registration_id);
CREATE INDEX attendees_name_idx ON attendees(event_id, lower(full_name));

-- ───────────────────────── Tickets & check-in ─────────────────────────
CREATE TABLE tickets (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      uuid NOT NULL,
  attendee_id   uuid NOT NULL,
  ticket_no     text NOT NULL UNIQUE,                 -- random, human-readable (GC-XXXX-XXXX), not sequential
  token_hash    bytea NOT NULL UNIQUE,                -- SHA-256 of QR token, used for lookup
  token_enc     text  NOT NULL,                       -- AES-256-GCM encrypted token so it can be re-sent
  status        ticket_status NOT NULL DEFAULT 'ACTIVE',
  gate_id       uuid REFERENCES entrance_gates(id),
  issued_at     timestamptz NOT NULL DEFAULT now(),
  checked_in_at timestamptz,
  revoked_at    timestamptz,
  revoke_reason text,
  replaced_by_id uuid REFERENCES tickets(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (attendee_id, event_id) REFERENCES attendees(id, event_id),
  CHECK ((status = 'CHECKED_IN') = (checked_in_at IS NOT NULL))
);
-- RULE: one live ticket per attendee per ceremony
CREATE UNIQUE INDEX tickets_one_live_per_attendee ON tickets(attendee_id) WHERE status IN ('PENDING','ACTIVE','CHECKED_IN');
CREATE INDEX tickets_event_status_idx ON tickets(event_id, status);

CREATE TABLE check_in_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    uuid NOT NULL REFERENCES events(id),
  ticket_id   uuid NOT NULL UNIQUE REFERENCES tickets(id),     -- RULE: a ticket succeeds once
  attendee_id uuid NOT NULL UNIQUE REFERENCES attendees(id),   -- RULE: a person checks in once per ceremony
  gate_id     uuid REFERENCES entrance_gates(id),
  scanned_by  uuid REFERENCES users(id),
  device      text,
  override_reason text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX check_in_event_time_idx ON check_in_records(event_id, created_at);

CREATE TABLE ticket_scan_logs (
  id         bigserial PRIMARY KEY,
  event_id   uuid REFERENCES events(id),
  ticket_id  uuid REFERENCES tickets(id),
  gate_id    uuid REFERENCES entrance_gates(id),
  scanned_by uuid REFERENCES users(id),
  device     text,
  result     scan_result NOT NULL,
  detail     text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scan_logs_event_time_idx ON ticket_scan_logs(event_id, created_at DESC);
CREATE INDEX scan_logs_ticket_idx ON ticket_scan_logs(ticket_id);

-- ───────────────────────── Seating ─────────────────────────
CREATE TABLE seating_assignments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    uuid NOT NULL,
  seat_id     uuid NOT NULL REFERENCES venue_seats(id),
  attendee_id uuid NOT NULL,
  method      text NOT NULL CHECK (method IN ('AUTO','MANUAL')),
  assigned_by uuid REFERENCES users(id),
  seated_at   timestamptz,                                         -- actual seating attendance
  seated_by   uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  FOREIGN KEY (attendee_id, event_id) REFERENCES attendees(id, event_id)
);
-- RULE: one attendee per seat per ceremony, and one seat per attendee
CREATE UNIQUE INDEX seat_one_attendee ON seating_assignments(event_id, seat_id) WHERE released_at IS NULL;
CREATE UNIQUE INDEX attendee_one_seat ON seating_assignments(attendee_id) WHERE released_at IS NULL;

-- ───────────────────────── Notifications & audit ─────────────────────────
CREATE TABLE notification_templates (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code     text NOT NULL,
  channel  notif_channel NOT NULL,
  lang     text NOT NULL CHECK (lang IN ('ar','en')),
  subject  text,
  body     text NOT NULL,
  UNIQUE (code, channel, lang)
);

CREATE TABLE notifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    uuid REFERENCES events(id),
  attendee_id uuid REFERENCES attendees(id),
  channel     notif_channel NOT NULL,
  to_address  text NOT NULL,
  template    text NOT NULL,
  body        text NOT NULL,
  status      notif_status NOT NULL DEFAULT 'QUEUED',
  provider    text,
  error       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz
);
CREATE INDEX notifications_event_idx ON notifications(event_id, created_at DESC);

CREATE TABLE audit_logs (
  id         bigserial PRIMARY KEY,
  actor_id   uuid REFERENCES users(id),
  action     text NOT NULL,
  entity     text NOT NULL,
  entity_id  uuid,
  event_id   uuid,
  data       jsonb NOT NULL DEFAULT '{}',
  ip         text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_entity_idx ON audit_logs(entity, entity_id);
CREATE INDEX audit_time_idx ON audit_logs(created_at DESC);

-- ───────────────────────── Triggers that enforce counters ─────────────────────────
-- Keeps registrations.guests_reserved and events.active_attendees in sync.
-- Because the UPDATE locks the registration/event row, two concurrent guest inserts
-- serialize, and the CHECK constraints above reject the one that would exceed the limit.
CREATE OR REPLACE FUNCTION attendees_counters() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  old_active boolean := (TG_OP = 'UPDATE' AND OLD.status = 'ACTIVE');
  new_active boolean := (NEW.status = 'ACTIVE');
  delta int;
BEGIN
  IF TG_OP = 'UPDATE' AND (OLD.event_id <> NEW.event_id OR OLD.registration_id <> NEW.registration_id OR OLD.kind <> NEW.kind) THEN
    RAISE EXCEPTION 'attendee event/registration/kind cannot change' USING ERRCODE = 'check_violation';
  END IF;
  delta := (CASE WHEN new_active THEN 1 ELSE 0 END) - (CASE WHEN old_active THEN 1 ELSE 0 END);
  IF delta <> 0 THEN
    UPDATE events SET active_attendees = active_attendees + delta WHERE id = NEW.event_id;
    IF NEW.kind = 'GUEST' THEN
      UPDATE registrations SET guests_reserved = guests_reserved + delta WHERE id = NEW.registration_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER attendees_counters_trg AFTER INSERT OR UPDATE OF status ON attendees
  FOR EACH ROW EXECUTE FUNCTION attendees_counters();

-- A guest can only be added while the registration is ACTIVE.
CREATE OR REPLACE FUNCTION attendees_reg_active() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'ACTIVE' AND NOT EXISTS (SELECT 1 FROM registrations WHERE id = NEW.registration_id AND status = 'ACTIVE') THEN
    RAISE EXCEPTION 'registration is not active' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER attendees_reg_active_trg BEFORE INSERT ON attendees
  FOR EACH ROW EXECUTE FUNCTION attendees_reg_active();

-- Seats must belong to the event's venue, must not be blocked, and the attendee must be active.
CREATE OR REPLACE FUNCTION seating_validate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.released_at IS NOT NULL THEN RETURN NEW; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM venue_seats s JOIN venue_sections sec ON sec.id = s.section_id
    JOIN events e ON e.venue_id = sec.venue_id
    WHERE s.id = NEW.seat_id AND e.id = NEW.event_id AND NOT s.blocked
  ) THEN
    RAISE EXCEPTION 'seat is blocked or not in this event''s venue' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM attendees WHERE id = NEW.attendee_id AND status = 'ACTIVE') THEN
    RAISE EXCEPTION 'attendee is not active' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER seating_validate_trg BEFORE INSERT ON seating_assignments
  FOR EACH ROW EXECUTE FUNCTION seating_validate();

CREATE TRIGGER users_touch    BEFORE UPDATE ON users          FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER venues_touch   BEFORE UPDATE ON venues         FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER events_touch   BEFORE UPDATE ON events         FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER students_touch BEFORE UPDATE ON students       FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER regs_touch     BEFORE UPDATE ON registrations  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER att_touch      BEFORE UPDATE ON attendees      FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER tickets_touch  BEFORE UPDATE ON tickets        FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
