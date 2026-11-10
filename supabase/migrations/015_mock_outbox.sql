-- Migration 015: Mock Mode Outbox Store
-- Stores simulated communications (email, SMS, WhatsApp, OTPs) when running in MOCK_MODE.
-- Production boot guards and application middleware reject access to mock features in production.

CREATE TABLE IF NOT EXISTS public.mock_outbox_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel TEXT NOT NULL CHECK (channel IN ('EMAIL', 'SMS', 'WHATSAPP')),
  recipient TEXT NOT NULL,
  subject TEXT,
  body_text TEXT NOT NULL,
  otp_code TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_mock_outbox_created_at ON public.mock_outbox_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mock_outbox_recipient ON public.mock_outbox_messages (recipient);

-- Enable RLS
ALTER TABLE public.mock_outbox_messages ENABLE ROW LEVEL SECURITY;

-- Service role full access
CREATE POLICY "Service role full access on mock outbox"
  ON public.mock_outbox_messages
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Authenticated staff/admin read-only access (for mock debugging console)
CREATE POLICY "Staff read access on mock outbox"
  ON public.mock_outbox_messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE public.users.id = auth.uid()
        AND public.users.role IN ('ADMIN', 'OPERATIONS', 'FINANCE')
    )
  );
