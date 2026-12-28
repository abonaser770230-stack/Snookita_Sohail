import fs from 'node:fs';

const seed = fs.readFileSync('src/server/seed.ts', 'utf8');
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const checks = [
  ['startup seed does not hard-delete product templates', !/db\.delete\(productTemplates\)|tx\.delete\(productTemplates\)/.test(seed)],
  ['obsolete templates are retained instead of deleted', seed.includes('Keep historical template rows') && /if \(!canonical\)\s*\{[\s\S]*?continue;/.test(seed)],
  ['category delete endpoint deactivates instead of deleting', routes.includes('CATEGORY_DEACTIVATED') && /app\.delete\(\s*'\/api\/merchant\/store\/:storeId\/categories\/:categoryId'[\s\S]*?tx\.update\(categories\)[\s\S]*?isActive: false/.test(routes)],
  ['template replace deactivates prior catalog without hard delete', routes.includes('Replace the active catalog without deleting') && /tx\.update\(products\)\.set\(\{ isActive: false \}\)/.test(routes)],
  ['product delete endpoint deactivates instead of deleting', routes.includes('PRODUCT_DEACTIVATED') && /app\.delete\(\s*'\/api\/merchant\/store\/:storeId\/products\/:productId'[\s\S]*?db\.update\(products\)[\s\S]*?isActive: false/.test(routes)],
  ['expense delete is blocked and audit attempt is recorded', routes.includes('EXPENSE_DELETE_BLOCKED') && routes.includes('لا يمكن حذف السجلات المالية')],
  ['coupon delete endpoint deactivates instead of deleting', routes.includes('COUPON_DEACTIVATED') && /app\.delete\(\s*'\/api\/merchant\/store\/:storeId\/coupons\/:couponId'[\s\S]*?db\.update\(coupons\)[\s\S]*?isActive: false/.test(routes)],
  ['admin store delete endpoint suspends and preserves all records', routes.includes('STORE_SUSPENDED_WITH_DATA_PRESERVED') && routes.includes('status: \'suspended\', emergencyLocked: true') && !/app\.delete\('\/api\/admin\/stores\/:storeId'[\s\S]*?tx\.delete\(stores\)/.test(routes)],
];
let failed = 0;
for (const [name, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${name}`);
  if (!passed) failed++;
}
console.log(`Data preservation checks: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exitCode = 1;
