import fs from 'node:fs';
const source = fs.readFileSync(new URL('../src/server/routes.ts', import.meta.url), 'utf8');
const start = source.indexOf("'/api/merchant/store/:storeId/orders/:orderId/payment-confirm'");
const end = source.indexOf("// Merchant Add Product", start);
const route = source.slice(start, end);
const checks = [
  ['serialize payment confirmation under the per-order advisory lock', route.includes('pg_advisory_xact_lock(741852966, $1)')],
  ['enqueue payment mirror event inside the same transaction', route.includes("await client.query('BEGIN')") && route.includes('INSERT INTO public.supabase_order_outbox') && route.includes("await client.query('COMMIT')")],
  ['reject invalid store/order identifiers', /Number\.isSafeInteger\(storeId\).*storeId <= 0.*Number\.isSafeInteger\(orderId\).*orderId <= 0/s.test(route)],
  ['scope payment update to order and store', /WHERE id = \$1 AND store_id = \$2/.test(route)],
  ['allow confirmation only for wallet orders', /payment_method = 'wallet'/.test(route)],
  ['do not confirm rejected orders', /status <> 'rejected'/.test(route)],
  ['make repeated confirmation idempotent', /payment_status IS DISTINCT FROM 'paid'/.test(route)],
  ['audit only when an update actually occurred', /if \(updated\) \{[\s\S]*ORDER_PAYMENT_CONFIRMED/.test(route)],
  ['return a conflict instead of false success when no order was updated', /if \(!updated\) \{[\s\S]*res\.status\(409\)\.json/.test(route)],
  ['sync confirmed wallet payment status to Supabase', /syncOrderPaymentStatusToSupabase\(updated\.id, 'paid'\)/.test(route)],
];
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
