import fs from 'node:fs';

const source = fs.readFileSync('src/server/orderService.ts', 'utf8');
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const orderView = fs.readFileSync('src/components/AdminOrderDetailView.tsx', 'utf8');
const lock = source.indexOf('pg_advisory_xact_lock(741852962)');
const allocation = source.indexOf('SELECT COALESCE(MAX(id), 0) + 1001 AS next_num FROM orders');
const txStart = source.indexOf('created = await db.transaction(async (tx) =>');
const txEnd = source.indexOf('});\n  } catch (error)', txStart);
const txBody = source.slice(txStart, txEnd > txStart ? txEnd : undefined);
const checks = [
  ['transaction acquires advisory lock', lock >= 0 && lock < allocation],
  ['order number allocation is present inside transaction', allocation >= txStart && allocation < txEnd],
  ['order number allocation uses tx.execute', /const numberResult = await tx\.execute\(sql`SELECT COALESCE\(MAX\(id\), 0\) \+ 1001 AS next_num FROM orders`\)/.test(txBody)],
  ['idempotency is rechecked inside the locked transaction', /if \(hasClientRequestIdColumn && cleanClientReqId\)[\s\S]*?tx\s*\.select\(\)[\s\S]*?eq\(orders\.clientRequestId, cleanClientReqId\)/.test(txBody)],
  ['duplicate retry returns before notifications are repeated', /if \(created\.duplicate\) return created\.order;/.test(source)],
  ['no out-of-transaction generator import/call remains', !source.includes('generateNextOrderNumber')],
  ['order creation rejects products whose category is inactive or belongs to another store', /from\(categories\)[\s\S]*?eq\(categories\.id, prod\.categoryId\)[\s\S]*?eq\(categories\.storeId, store\.id\)[\s\S]*?eq\(categories\.isActive, true\)/.test(txBody)],
  ['provided customer id must belong to the order store', /eq\(customers\.id, customerId\)[\s\S]*?eq\(customers\.storeId, store\.id\)/.test(txBody)],
  ['order status audit failures are logged instead of silently swallowed', /Order status committed but audit logging failed/.test(source)],
  ['delivery marks cash paid but preserves the existing wallet payment status', /if \(order\.paymentMethod === 'cash'\) paymentStatus = 'paid';/.test(source) && /let paymentStatus = order\.paymentStatus \|\| 'pending';/.test(source)],
  ['merchant payment confirmation is restricted to wallet orders and the same store', /payment_method = 'wallet'[\s\S]*?WHERE id = \$1 AND store_id = \$2/.test(routes)],
  ['wallet payment confirmation is exposed in the merchant order detail UI', /تأكيد استلام الحوالة/.test(orderView) && /payment-confirm/.test(orderView) && /authFetch/.test(orderView)],
];
let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exit(1);
