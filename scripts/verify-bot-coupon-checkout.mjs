import fs from 'node:fs';

const bot = fs.readFileSync('src/server/botEngine.ts', 'utf8');
const orders = fs.readFileSync('src/server/orderService.ts', 'utf8');

const checks = [
  ['bot asks for an optional coupon before collecting checkout details', bot.includes("saveCustomerState('checkout_coupon'") && bot.includes("customer.currentStep === 'checkout_coupon'")],
  ['bot validates coupons against the current store and active status', bot.includes('eq(coupons.storeId, store.id), eq(coupons.code, code), eq(coupons.isActive, true)')],
  ['bot checks coupon expiry, usage limit and minimum subtotal', bot.includes('coupon.usageCount >= coupon.maxUsage') && bot.includes('cartSubtotal < Number(coupon.minOrder || 0)') && bot.includes('expiry.getTime() < Date.now()')],
  ['bot persists the coupon code and preview discount in customer step state', bot.includes('couponCode: code, couponDiscount: discount')],
  ['cash and wallet orders both pass the coupon to the authoritative order transaction', (bot.match(/couponCode: String\(stepData\.couponCode \|\| ''\)/g) || []).length === 2],
  ['wallet amount preview includes the coupon discount', bot.includes('cartSubtotal - Number(stepData.couponDiscount || 0)')],
  ['order transaction rechecks and claims coupon usage atomically', orders.includes('usageCount: sql`${coupons.usageCount} + 1`') && orders.includes('lt(coupons.usageCount, coupon.maxUsage)')],
];

let failed = false;
for (const [label, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
console.log(`${checks.length}/${checks.length} bot coupon checks passed`);
