import fs from 'node:fs';
const source = fs.readFileSync(new URL('../src/server/routes.ts', import.meta.url), 'utf8');
const start = source.indexOf("'/api/merchant/store/:storeId/orders/:orderId/payment-confirm'");
const end = source.indexOf("// Merchant Add Product", start);
const route = source.slice(start, end);
const checks = [
  ['reject invalid store/order identifiers', /Number\.isSafeInteger\(storeId\).*storeId <= 0.*Number\.isSafeInteger\(orderId\).*orderId <= 0/s.test(route)],
  ['scope payment update to order and store', /WHERE id = \$1 AND store_id = \$2/.test(route)],
  ['run payment confirmation inside a database transaction', /await client\\.query\\('BEGIN'\\)/.test(route) && /await client\\.query\\('COMMIT'\\)/.test(route)],
  ['share the order-mutation advisory lock', /pg_advisory_xact_lock\\(741852966, \\$1\\)/.test(route)],
  ['roll back failed payment transactions and release the client', /await client\\.query\\('ROLLBACK'\\)/.test(route) && /client\\.release\\(\\)/.test(route)],
  ['allow confirmation only for wallet orders', /payment_method = 'wallet'/.test(route)],
  ['do not confirm rejected orders', /status <> 'rejected'/.test(route)],
  ['make repeated confirmation idempotent', /payment_status IS DISTINCT FROM 'paid'/.test(route)],
  ['audit only when an update actually occurred', /if \(updated\) \{[\s\S]*ORDER_PAYMENT_CONFIRMED/.test(route)],
  ['return a conflict instead of false success when no order was updated', /if \(!updated\) \{[\s\S]*res\.status\(409\)\.json/.test(route)],
  ['sync confirmed wallet payment status to Supabase', /syncOrderPaymentStatusToSupabase\(updated\.id, 'paid'\)/.test(route)],
];
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
