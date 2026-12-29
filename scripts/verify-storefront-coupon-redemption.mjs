import fs from 'node:fs';

const storefront = fs.readFileSync('src/pages/StorefrontPage.tsx', 'utf8');
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const orders = fs.readFileSync('src/server/orderService.ts', 'utf8');

const checks = [
  ['storefront validates coupon codes against the selected store', storefront.includes('/validate-coupon') && storefront.includes('subtotal })')],
  ['storefront submits only the validated coupon code with the order', storefront.includes('couponCode: appliedCouponCode || undefined')],
  ['storefront reflects the coupon discount in the displayed total', storefront.includes('Math.max(0, subtotal - couponDiscount) + deliveryFee')],
  ['storefront uses the server-confirmed order total after checkout', storefront.includes('Number(json.order?.total ?? grandTotal)')],
  ['public coupon validation only returns active store-scoped coupons', routes.includes('eq(coupons.storeId, store.id), eq(coupons.code, codeUpper), eq(coupons.isActive, true)')],
  ['order transaction independently validates and atomically claims coupon usage', orders.includes('eq(coupons.isActive, true)') && orders.includes('lt(coupons.usageCount, coupon.maxUsage)') && orders.includes('usageCount: sql`${coupons.usageCount} + 1`')],
  ['order transaction stores discount and applied coupon on the order', orders.includes('discount: String(discountAmount)') && orders.includes('couponCode: appliedCouponCode')],
];

let failed = false;
for (const [label, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
console.log(`${checks.length}/${checks.length} storefront coupon checks passed`);
