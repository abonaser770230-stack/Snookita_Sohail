import fs from 'node:fs';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const orders = fs.readFileSync('src/server/orderService.ts', 'utf8');
const storefront = fs.readFileSync('src/pages/StorefrontPage.tsx', 'utf8');
const validateStart = routes.indexOf("app.post('/api/store/:identifier/validate-coupon'");
const validateEnd = routes.indexOf("app.post('/api/store/:identifier/upload-receipt'", validateStart);
const validateRoute = routes.slice(validateStart, validateEnd);
const orderStart = orders.indexOf('if (input.couponCode?.trim())');
const orderEnd = orders.indexOf('const deliveryFeeNum', orderStart);
const orderCoupon = orders.slice(orderStart, orderEnd);
const checks = [
  ['public coupon validation is rate limited', validateRoute.includes("enforceIpRateLimit(req, res, 'coupon-preview'")],
  ['coupon validation checks active state, expiry, max usage and minimum order', validateRoute.includes("eq(coupons.isActive, true)") && validateRoute.includes('coupon.usageCount >= coupon.maxUsage') && validateRoute.includes('coupon.minOrder')],
  ['order transaction revalidates coupon instead of trusting preview', orderCoupon.includes('coupon.usageCount >= coupon.maxUsage') && orderCoupon.includes('couponExpiry.getTime() < Date.now()') && orderCoupon.includes('subtotal < Number(coupon.minOrder || 0)')],
  ['coupon usage increment is conditional and atomic', orderCoupon.includes('sql`${coupons.usageCount} + 1`') && orderCoupon.includes('lt(coupons.usageCount, coupon.maxUsage)') && orderCoupon.includes('if (!couponClaim)')],
  ['discount is deducted before delivery fee is added', orders.includes('Math.max(0, subtotal - discountAmount + deliveryFeeNum)')],
  ['storefront has a coupon input and validation action', storefront.includes('store-coupon-code') && storefront.includes('handleApplyCoupon') && storefront.includes('/validate-coupon')],
  ['storefront submits applied coupon code with the order', /couponCode:\s*appliedCoupon/.test(storefront)],
  ['storefront displays discount in the cart total', storefront.includes('خصم الكوبون') && /subtotal - couponDiscount \+ deliveryFee/.test(storefront)],
  ['storefront invalidates preview when cart subtotal changes', storefront.includes('appliedCoupon.subtotal !== subtotal') && storefront.includes('أعد التحقق من كود الخصم')],
  ['storefront uses the server-returned total after order creation', storefront.includes('Number(json.order.total)') && storefront.includes('total: orderTotal')],
];
let failed = 0;
for (const [name, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${name}`);
  if (!passed) failed++;
}
console.log(`Coupon checkout checks: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exitCode = 1;
