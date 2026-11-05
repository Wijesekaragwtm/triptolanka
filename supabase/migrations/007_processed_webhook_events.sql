-- Migration 007: processed_webhook_events Idempotency, RLS & Atomic Security
-- Enforces serverless-safe webhook processing with fail-closed access control

CREATE TABLE IF NOT EXISTS processed_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  received_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  processed_at TIMESTAMPTZ,
  status TEXT DEFAULT 'SUCCESS' NOT NULL,
  CONSTRAINT uq_webhook_provider_event UNIQUE (provider, event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_provider_event ON processed_webhook_events(provider, event_id);

-- Enable Row Level Security (RLS)
ALTER TABLE processed_webhook_events ENABLE ROW LEVEL SECURITY;

-- Deny all public and authenticated client access: only the server backend (service_role) can read or write
DROP POLICY IF EXISTS "Deny all public access to processed_webhook_events" ON processed_webhook_events;
CREATE POLICY "Deny all public access to processed_webhook_events" ON processed_webhook_events
  FOR ALL
  TO public
  USING (false);
