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
  ['order creation acquires the same per-store catalog lock used by catalog mutations', /pg_advisory_xact_lock\(741852963, \$\{input\.storeId\}\)/.test(txBody) && source.indexOf('pg_advisory_xact_lock(741852963, ${input.storeId})') > lock],
  ['order number allocation is present inside transaction', allocation >= txStart && allocation < txEnd],
  ['order number allocation uses tx.execute', /const numberResult = await tx\.execute\(sql`SELECT COALESCE\(MAX\(id\), 0\) \+ 1001 AS next_num FROM orders`\)/.test(txBody)],
  ['idempotency is rechecked inside the locked transaction', /if \(hasClientRequestIdColumn && cleanClientReqId\)[\s\S]*?tx\s*\.select\(\)[\s\S]*?eq\(orders\.clientRequestId, cleanClientReqId\)/.test(txBody)],
  ['duplicate retry returns before notifications are repeated', /if \(created\.duplicate\) return created\.order;/.test(source)],
  ['no out-of-transaction generator import/call remains', !source.includes('generateNextOrderNumber')],
  ['order creation rejects inactive, cyclic, or orphaned category ancestry inside the transaction', /WITH RECURSIVE category_ancestors AS[\s\S]*?WHERE id = \$\{prod\.categoryId\} AND store_id = \$\{store\.id\}[\s\S]*?SELECT id, parent_id, is_active FROM category_ancestors[\s\S]*?hasMissingAncestor[\s\S]*?hasRootCategory[\s\S]*?categoryChain\.some\(\(category\) => category\.is_active === false\)/.test(txBody)],
  ['provided customer id must belong to the order store', /eq\(customers\.id, customerId\)[\s\S]*?eq\(customers\.storeId, store\.id\)/.test(txBody)],
  ['order status audit failures are logged instead of silently swallowed', /Order status committed but audit logging failed/.test(source)],
  ['delivery marks cash paid but preserves the existing wallet payment status', /if \(order\.paymentMethod === 'cash'\) paymentStatus = 'paid';/.test(source) && /let paymentStatus = order\.paymentStatus \|\| 'pending';/.test(source)],
  ['merchant payment confirmation is restricted to wallet orders and the same store', /WHERE id = \$1 AND store_id = \$2 AND payment_method = 'wallet'/.test(routes)],
  ['wallet payment confirmation is exposed in the merchant order detail UI', /تأكيد استلام الحوالة/.test(orderView) && /payment-confirm/.test(orderView) && /authFetch/.test(orderView)],
  ['today order count is independent of the 100-row dashboard list and scoped to the store', routes.includes('SELECT COUNT(*)::int AS count') && routes.includes('WHERE store_id = ${storeId}') && routes.includes('created_at >= ${todayStart}') && routes.includes('created_at < ${tomorrowStart}') && routes.includes('todayOrdersCountResult') && !routes.includes('const todayOrdersCount = storeOrders.filter')],
];
let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exit(1);
