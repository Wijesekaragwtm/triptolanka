-- Migration 016: Mock Payment Token Id Replay Store
-- Stores consumed token identifiers strictly in MOCK_MODE to guarantee single-use across serverless instances.
-- In production, mock payments and this table are never used; RLS and production boot guards prevent any access.

CREATE TABLE IF NOT EXISTS public.mock_payment_consumed_tokens (
  token_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mock_tokens_expires_at ON public.mock_payment_consumed_tokens (expires_at);

-- Enable RLS
ALTER TABLE public.mock_payment_consumed_tokens ENABLE ROW LEVEL SECURITY;

-- Service role full access
CREATE POLICY "Service role full access on mock payment tokens"
  ON public.mock_payment_consumed_tokens
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Authenticated staff read-only audit access
CREATE POLICY "Staff read access on mock payment tokens"
  ON public.mock_payment_consumed_tokens
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE public.users.id = auth.uid()
        AND public.users.role IN ('ADMIN', 'OPERATIONS', 'FINANCE')
    )
  );
