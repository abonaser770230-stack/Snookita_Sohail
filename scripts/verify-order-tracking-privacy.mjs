import fs from 'node:fs';
import assert from 'node:assert/strict';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const page = fs.readFileSync('src/pages/TrackOrderPage.tsx', 'utf8');
const bot = fs.readFileSync('src/server/botEngine.ts', 'utf8');
const checks = [];
const check = (name, condition) => { assert.ok(condition, name); checks.push(name); };

const trackingStart = routes.indexOf("  app.get('/api/track/:orderNumber'");
const trackingEnd = routes.indexOf("  // Post-delivery once-only item rating endpoint", trackingStart);
const tracking = routes.slice(trackingStart, trackingEnd);
check('legacy GET tracking endpoint refuses unauthenticated disclosure', tracking.includes("res.status(405)") && tracking.includes('TRACKING_PHONE_REQUIRED'));
check('tracking details require POST phone verification', tracking.includes("app.post('/api/track/:orderNumber/verify'") && tracking.includes('isTrackingPhoneValid(order.customerPhone, suppliedPhone)'));
check('tracking response is marked non-cacheable', tracking.includes("Cache-Control', 'no-store, no-cache, must-revalidate"));
check('tracking verification limits failed attempts by IP', tracking.includes('trackingAttempts') && tracking.includes('previous.count >= 10'));
check('frontend uses verification endpoint and sends phone in POST body', page.includes('/verify') && page.includes('JSON.stringify({ phone: customerPhone })'));
check('frontend asks for phone before showing order details', page.includes('التحقق من ملكية الطلب') && page.includes('phoneVerified'));
check('cancel requests validate the order phone before mutation', routes.includes('isTrackingPhoneValid(order.customerPhone, body?.customerPhone)'));
check('order reviews validate the phone inside the locked transaction', routes.includes('isTrackingPhoneValid(lockedOrder.customerPhone, customerPhone)'));
check('product ratings validate the phone inside the locked transaction', routes.includes('isTrackingPhoneValid(lockedOrder.customerPhone, body.customerPhone)'));
check('frontend sends the verified phone with cancellation and reviews', page.includes("customerPhone }),") && page.includes('JSON.stringify({ rating, comment, customerPhone })'));
check('frontend sends the verified phone with product ratings', page.includes('customerPhone,') && page.includes('orderNumber: data.order.orderNumber'));
check('bot tracking requires a valid Yemen phone before looking up orders', bot.includes("customer.currentStep === 'awaiting_track_phone'") && bot.includes('normalizeYemenPhone(customer.phone)'));
check('bot tracking menu handler is not shadowed by a duplicate earlier branch', (bot.match(/if \(input === 'menu_track' \|\| mainNumericUtility === 'menu_track'\)/g) || []).length === 1);
check('bot tracking only reveals an order after matching its stored customer phone', bot.includes('normalizeYemenPhone(row.customerPhone) === verifiedPhone'));
check('bot tracking refuses mismatched order and phone pairs', bot.includes('لم نتمكن من مطابقة رقم الطلب مع رقم الجوال المرتبط به'));
check('transient silent refresh failures preserve the last verified order', page.includes('ما زالت آخر بيانات تم التحقق منها معروضة') && page.includes('if (!silent) {') && page.includes('setData(null);'));

console.log(`Tracking privacy checks: ${checks.length}/${checks.length} passed`);
for (const name of checks) console.log(`PASS ${name}`);
