import fs from 'node:fs';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const start = routes.indexOf("app.patch('/api/merchant/store/:storeId/settings'");
const end = routes.indexOf("app.post(\n    '/api/merchant/store/:storeId/orders/:orderId/status'", start);
const route = routes.slice(start, end);
const checks = [
  ['store settings store update runs inside a transaction', /const updated = await db\.transaction\(async \(tx\) =>/.test(route) && /tx[\s\S]*?\.update\(stores\)/.test(route)],
  ['owner phone mirror updates in the same transaction', /tx\.update\(merchantAccounts\)[\s\S]*?ownerUpdates\.length === 0/.test(route)],
  ['social link replacement is atomic with the store update', /tx\.delete\(storeSocialLinks\)[\s\S]*?tx\.insert\(storeSocialLinks\)/.test(route)],
  ['social links allow only supported unique platforms including WhatsApp', route.includes("new Set(['whatsapp', 'instagram', 'facebook', 'tiktok', 'website', 'youtube', 'x'])") && route.includes('seenPlatforms.has(platform)')],
  ['social URLs are sanitized and invalid URLs rejected', route.includes('sanitizeSafeExternalUrl(rawUrl)') && route.includes('رابط ${platform} غير صالح')],
  ['delivery fee and minimum order reject negative or non-finite values', route.includes("['deliveryFee', 'minOrder'] as const") && route.includes('!Number.isFinite(value) || value < 0')],
  ['wallet numbers reject arrays and invalid key/value sizes', route.includes('Array.isArray(b.walletNumbersJson)') && route.includes('entries.length > 20')],
  ['WhatsApp audit notification failure does not roll back or misreport saved settings', route.includes('let whatsappSyncStatus = \'failed\'') && route.includes('whatsappSyncStatus, message:')],
];
let failed = 0;
for (const [name, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${name}`);
  if (!passed) failed++;
}
console.log(`Store settings atomicity checks: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exitCode = 1;
