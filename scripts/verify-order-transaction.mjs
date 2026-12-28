import fs from 'node:fs';

const source = fs.readFileSync('src/server/orderService.ts', 'utf8');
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
  ['wallet order cannot be delivered before payment is confirmed', source.includes("params.newStatus === 'delivered' && paymentMethod === 'wallet' && currentPaymentStatus !== 'paid'")],
  ['paid order cannot be rejected without a refund workflow', source.includes("params.newStatus === 'rejected' && currentPaymentStatus === 'paid'")],
  ['cash payment is marked paid only on delivery', /if \(order\.paymentMethod === 'cash'\) paymentStatus = 'paid'/.test(source) && !/paymentMethod === 'wallet'\) paymentStatus = 'paid'/.test(source)],
];
let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exit(1);
