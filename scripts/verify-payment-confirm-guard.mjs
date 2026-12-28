import fs from 'node:fs';
const source = fs.readFileSync(new URL('../src/server/routes.ts', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/pages/StoreAdminPage.tsx', import.meta.url), 'utf8');
const orderService = fs.readFileSync(new URL('../src/server/orderService.ts', import.meta.url), 'utf8');
const start = source.indexOf("'/api/merchant/store/:storeId/orders/:orderId/payment-confirm'");
const end = source.indexOf('// Merchant Add Product', start);
const route = source.slice(start, end);
const checks = [
  ['reject invalid store/order identifiers', route.includes('Number.isSafeInteger(storeId)') && route.includes('Number.isSafeInteger(orderId)')],
  ['scope payment update to order and store', route.includes('WHERE id = $1') && route.includes('AND store_id = $2')],
  ['do not confirm rejected orders', route.includes("status <> 'rejected'")],
  ['make repeated confirmation idempotent', route.includes("payment_status IS DISTINCT FROM 'paid'")],
  ['only wallet payments can be manually confirmed', route.includes("LOWER(COALESCE(payment_method, '')) = 'wallet'")],
  ['require a non-empty payment reference or receipt', route.includes('proofCondition') && route.includes('NULLIF(BTRIM(COALESCE(')],
  ['return an error instead of HTTP 200 with a null order', route.includes('if (!updated)') && route.includes('res.status(409)')],
  ['audit only when an update actually occurred', route.includes("action: 'ORDER_PAYMENT_CONFIRMED'") && route.includes('if (updated)')],
  ['frontend checks the returned paid order before showing success', page.includes("res.ok && json.order?.paymentStatus === 'paid'")],
  ['delivery does not mark an unconfirmed wallet transfer as paid', orderService.includes("if (order.paymentMethod === 'cash') paymentStatus = 'paid'")],
];
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
