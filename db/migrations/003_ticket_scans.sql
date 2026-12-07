-- Each guest ticket can be scanned in once. The primary key makes the second scan fail atomically,
-- even when two gates scan the same ticket at the same moment.
CREATE TABLE ticket_scans (
  ticket_no   text PRIMARY KEY,
  scanned_by  uuid REFERENCES portal_accounts(id) ON DELETE SET NULL,
  scanned_at  timestamptz NOT NULL DEFAULT now()
);
