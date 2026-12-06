-- Guest tickets a graduate creates for family, and the gate scans of them.
CREATE TABLE portal_tickets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id  uuid NOT NULL REFERENCES portal_accounts(id) ON DELETE CASCADE,
  guest_name  text NOT NULL CHECK (length(guest_name) BETWEEN 2 AND 60),
  mobile      text NOT NULL CHECK (mobile ~ '^9665[0-9]{8}$'),
  relation    text CHECK (length(relation) <= 30),
  code        text NOT NULL UNIQUE,            -- short code for typing at the gate, e.g. GC-7K3M-9QXA
  token_hash  bytea NOT NULL UNIQUE,           -- SHA-256 of the QR token
  token_enc   text NOT NULL,                   -- AES-GCM, so the graduate can re-share it
  status      text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CANCELLED')),
  used_at     timestamptz,
  used_gate   text,
  used_by     uuid REFERENCES portal_accounts(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT portal_ticket_used_is_active CHECK (used_at IS NULL OR status = 'ACTIVE')
);
CREATE INDEX portal_tickets_account_idx ON portal_tickets(account_id);
-- The same mobile cannot hold two live tickets from one graduate.
CREATE UNIQUE INDEX portal_tickets_one_per_mobile ON portal_tickets(account_id, mobile) WHERE status = 'ACTIVE';

CREATE TABLE portal_scan_logs (
  id          bigserial PRIMARY KEY,
  ticket_id   uuid REFERENCES portal_tickets(id) ON DELETE SET NULL,
  scanner_id  uuid NOT NULL REFERENCES portal_accounts(id) ON DELETE CASCADE,
  gate        text NOT NULL,
  result      text NOT NULL CHECK (result IN ('OK','ALREADY_USED','CANCELLED','INVALID')),
  at          timestamptz NOT NULL DEFAULT now()
);
