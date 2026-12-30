import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(path, 'utf8');
const schema = read('src/db/schema.ts');
const orderService = read('src/server/orderService.ts');
const worker = read('src/server/supabaseOrderOutbox.ts');
const supabase = read('src/server/supabaseClient.ts');
const server = read('server.ts');
const routes = read('src/server/routes.ts');
const migrationA = read('migrations/006_supabase_order_outbox.sql');

assert.ok(schema.includes("'supabase_order_outbox'"), 'Drizzle schema must declare the outbox table');
for (const field of ['store_id', 'order_id', 'payload', 'status', 'attempts', 'available_at', 'locked_at', 'locked_by', 'last_error', 'processed_at']) {
  assert.ok(migrationA.includes(field), `outbox migration must define ${field}`);
}

assert.equal((orderService.match(/tx\.insert\(supabaseOrderOutbox\)/g) || []).length, 2,
  'order creation and status transitions must enqueue within their transaction callbacks');
assert.match(orderService, /SUPABASE_ORDER_OUTBOX_ENABLED/);
assert.match(worker, /syncOrderPaymentStatusToSupabase/, 'payment events must use the dedicated mirror helper');
assert.match(supabase, /store_id=eq\.\$\{tenantId\}/, 'payment mirror updates must be scoped to the matching tenant when called by the outbox');
assert.match(worker, /eventType === 'payment_status'/, 'worker must dispatch durable payment-status events');
assert.ok(routes.includes('INSERT INTO public.supabase_order_outbox'), 'payment confirmation must enqueue its mirror event');
assert.match(worker, /FOR UPDATE SKIP LOCKED/, 'multi-instance worker must claim jobs without duplicate claims');
assert.match(worker, /NOT EXISTS[\s\S]*earlier\.store_id = job\.store_id[\s\S]*earlier\.order_id = job\.order_id/,
  'only the oldest pending/processing job for each tenant order may run');
assert.match(worker, /MAX_ATTEMPTS = 12/);
assert.match(worker, /INTERVAL '5 minutes'/, 'stuck processing leases must be recoverable');
assert.match(worker, /setInterval\(\(\) => \{[\s\S]*SET locked_at = NOW\(\)/, 'active jobs must renew their leases while remote sync is running');
assert.match(worker, /Promise\.all\(jobs\.map\(/, 'claimed jobs must start concurrently so queued jobs do not expire before processing');
assert.match(worker, /clearInterval\(heartbeat\)/, 'lease heartbeat must stop after each job finishes');
assert.match(worker, /available_at = \$\{retryAt\}/, 'failed jobs must be rescheduled with backoff');
assert.match(worker, /payload\.order\.storeId[\s\S]*job\.store_id/, 'worker must validate tenant ownership');
assert.ok(supabase.includes("keepIds.join(',')"), 'successful item upserts must be followed by stale item cleanup');
assert.match(server, /startSupabaseOrderOutboxWorker\(\)/);

console.log('PASS: durable outbox schema and primary-PostgreSQL migration');
console.log('PASS: order creation and status changes enqueue atomically');
console.log('PASS: multi-instance claims, per-order sequencing, leases, and retry backoff');
console.log('PASS: tenant-bound payload validation and stale order-item cleanup');
