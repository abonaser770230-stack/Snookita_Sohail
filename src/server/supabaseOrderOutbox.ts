import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { syncOrderPaymentStatusToSupabase, syncOrderToSupabase } from './supabaseClient.ts';

type OutboxPayload = {
  eventType?: 'order_sync' | 'payment_status';
  orderId?: number;
  storeId?: number;
  paymentStatus?: 'pending' | 'paid' | 'failed' | 'refunded';
  order?: {
    id: number;
    storeId: number;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    items: Array<{
      productId: number;
      name: string;
      emoji: string;
      price: number;
      costPrice: number;
      quantity: number;
      unitName?: string;
      variantId?: number | null;
      variantLabel?: string;
      selectedAttributes?: Record<string, string>;
      imageUrl?: string | null;
    }>;
    deliveryFee: string;
    total: string;
    status: string;
    paymentMethod: string;
    createdAt: string;
  };
  items?: Array<{
    id: number;
    productId: number | null;
    productName: string;
    quantity: number;
    price: string;
  }>;
};

type ClaimedJob = {
  id: number;
  store_id: number;
  order_id: number;
  attempts: number;
  payload: OutboxPayload;
};

const MAX_ATTEMPTS = 12;
const WORKER_ID = randomUUID();

let running = false;

async function claimBatch(): Promise<ClaimedJob[]> {
  return db.transaction(async (tx) => {
    const result = await tx.execute(sql`
      WITH candidates AS (
        SELECT job.id
        FROM public.supabase_order_outbox AS job
        WHERE (
          (job.status = 'pending' AND job.available_at <= NOW())
          OR (job.status = 'processing' AND job.locked_at < NOW() - INTERVAL '5 minutes')
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.supabase_order_outbox AS earlier
          WHERE earlier.store_id = job.store_id
            AND earlier.order_id = job.order_id
            AND earlier.id < job.id
            AND earlier.status IN ('pending', 'processing')
        )
        ORDER BY job.id
        FOR UPDATE SKIP LOCKED
        LIMIT 10
      )
      UPDATE public.supabase_order_outbox AS job
      SET status = 'processing',
          attempts = job.attempts + 1,
          locked_at = NOW(),
          locked_by = ${WORKER_ID},
          updated_at = NOW()
      FROM candidates
      WHERE job.id = candidates.id
      RETURNING job.id, job.store_id, job.order_id, job.attempts, job.payload
    `);
    return (result.rows || []) as ClaimedJob[];
  });
}

async function processJob(job: ClaimedJob): Promise<void> {
  // Renew the lease while remote I/O is in flight so a slow Supabase request
  // cannot be reclaimed by another application instance.
  const heartbeat = setInterval(() => {
    void db.execute(sql`
      UPDATE public.supabase_order_outbox
      SET locked_at = NOW(), updated_at = NOW()
      WHERE id = ${job.id}
        AND status = 'processing'
        AND locked_by = ${WORKER_ID}
    `).catch((error) => {
      console.error('Supabase order outbox lease heartbeat failed:', { jobId: job.id, error });
    });
  }, 60_000);
  try {
    if (!job.payload) throw new Error('Outbox payload is missing');
    if (job.payload.eventType === 'payment_status') {
      if (
        Number(job.payload.orderId) !== Number(job.order_id) ||
        Number(job.payload.storeId) !== Number(job.store_id) ||
        !['pending', 'paid', 'failed', 'refunded'].includes(String(job.payload.paymentStatus))
      ) {
        throw new Error('Outbox payment payload tenant/order boundary validation failed');
      }
      const result = await syncOrderPaymentStatusToSupabase(
        job.order_id,
        job.payload.paymentStatus as 'pending' | 'paid' | 'failed' | 'refunded',
        job.store_id,
      );
      if (!result.ok) throw new Error(result.error || 'Supabase payment status sync failed');
      return;
    }
  
    // Guard the tenant/order relationship before sending any data to the remote mirror.
    if (
      !job.payload.order ||
      Number(job.payload.order.id) !== Number(job.order_id) ||
      Number(job.payload.order.storeId) !== Number(job.store_id) ||
      !Array.isArray(job.payload.items)
    ) {
      throw new Error('Outbox payload tenant/order boundary validation failed');
    }
  
    const result = await syncOrderToSupabase(job.payload.order, job.payload.items);
    if (!result.ok) throw new Error(result.error || 'Supabase order sync failed');
  
  } finally {
    clearInterval(heartbeat);
  }
}

async function finishJob(job: ClaimedJob): Promise<void> {
  await db.execute(sql`
    UPDATE public.supabase_order_outbox
    SET status = 'completed',
        locked_at = NULL,
        locked_by = '',
        last_error = '',
        processed_at = NOW(),
        updated_at = NOW()
    WHERE id = ${job.id}
      AND status = 'processing'
      AND locked_by = ${WORKER_ID}
  `);
}

async function failJob(job: ClaimedJob, error: unknown): Promise<void> {
  const message = String(error instanceof Error ? error.message : error).slice(0, 1000);
  const terminal = job.attempts >= MAX_ATTEMPTS;
  const delayMs = Math.min(60 * 60 * 1000, 30_000 * 2 ** Math.min(job.attempts - 1, 7));
  const retryAt = new Date(Date.now() + delayMs);

  await db.execute(sql`
    UPDATE public.supabase_order_outbox
    SET status = ${terminal ? 'failed' : 'pending'},
        available_at = ${retryAt},
        locked_at = NULL,
        locked_by = '',
        last_error = ${message},
        updated_at = NOW()
    WHERE id = ${job.id}
      AND status = 'processing'
      AND locked_by = ${WORKER_ID}
  `);
  console.warn(
    terminal ? 'Supabase order outbox job permanently failed:' : 'Supabase order outbox job scheduled for retry:',
    { jobId: job.id, storeId: job.store_id, orderId: job.order_id, attempts: job.attempts, error: message },
  );
}

export async function processSupabaseOrderOutboxBatch(): Promise<void> {
  if (running || process.env['SUPABASE_ORDER_OUTBOX_ENABLED'] !== 'true') return;
  running = true;
  try {
    const jobs = await claimBatch();
    // Claims are bounded to ten jobs; process them concurrently so later
    // claimed jobs do not lose their five-minute lease while waiting in a queue.
    await Promise.all(jobs.map(async (job) => {
      try {
        await processJob(job);
        await finishJob(job);
      } catch (error) {
        await failJob(job, error);
      }
    }));
  } catch (error) {
    console.error('Supabase order outbox batch failed:', error);
  } finally {
    running = false;
  }
}

export function startSupabaseOrderOutboxWorker(): void {
  if (process.env['SUPABASE_ORDER_OUTBOX_ENABLED'] !== 'true') {
    console.log('Supabase order outbox worker disabled; legacy direct order sync remains active.');
    return;
  }
  console.log('Supabase order outbox worker enabled.');
  void processSupabaseOrderOutboxBatch();
  setInterval(() => void processSupabaseOrderOutboxBatch(), 5000);
}
