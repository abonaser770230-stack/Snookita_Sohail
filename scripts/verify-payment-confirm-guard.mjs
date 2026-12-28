import fs from 'node:fs';
const source = fs.readFileSync(new URL('../src/server/routes.ts', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/pages/StoreAdminPage.tsx', import.meta.url), 'utf8');
const orderService = fs.readFileSync(new URL('../src/server/orderService.ts', import.meta.url), 'utf8');
const start = source.indexOf("'/api/merchant/store/:storeId/orders/:orderId/payment-confirm'");
const end = source.indexOf("// Merchant Add Product", start);
const route = source.slice(start, end);
const checks = [
  ['reject invalid store/order identifiers', /Number\\.isSafeInteger\\(storeId\\).*storeId <= 0.*Number\\.isSafeInteger\\(orderId\\).*orderId <= 0/s.test(route)],
  ['scope payment update to order and store', /WHERE id = \\$1[\\s\\S]*AND store_id = \\$2/.test(route)],
  ['do not confirm rejected orders', /status <> 'rejected'/.test(route)],
  ['make repeated confirmation idempotent', /payment_status IS DISTINCT FROM 'paid'/.test(route)],
  ['only wallet payments can be manually confirmed', /LOWER\\(COALESCE\\(payment_method, ''\\)\\) = 'wallet'/.test(route)],
  ['require a non-empty payment reference or receipt', /proofCondition/.test(route) && /NULLIF\\(BTRIM\\(COALESCE/.test(route)],
  ['return an error instead of HTTP 200 with a null order', /if \\(!updated\\)[\\s\\S]*res\\.status\\(409\\)/.test(route)],
  ['audit only when an update actually occurred', /if \\(updated\\) \\{[\\s\\S]*ORDER_PAYMENT_CONFIRMED/.test(route)],
  ['frontend checks the returned paid order before showing success', /res\\.ok && json\\.order\\?\\.paymentStatus === 'paid'/.test(page)],
  ['delivery does not mark an unconfirmed wallet transfer as paid', /if \\(order\\.paymentMethod === 'cash'\\) paymentStatus = 'paid'/.test(orderService)],
];
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
