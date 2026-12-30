-- Durable, tenant-scoped delivery queue for PostgreSQL -> Supabase order mirroring.
-- Apply manually only after reviewing the deployment plan. This migration does not run at startup.
BEGIN;

CREATE TABLE IF NOT EXISTS public.supabase_order_outbox (
  id SERIAL PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  order_id INTEGER NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at TIMESTAMP NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMP NULL,
  locked_by TEXT NOT NULL DEFAULT '',
  last_error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS supabase_order_outbox_ready_idx
  ON public.supabase_order_outbox(status, available_at, id);

CREATE INDEX IF NOT EXISTS supabase_order_outbox_store_order_idx
  ON public.supabase_order_outbox(store_id, order_id, id);

COMMIT;
