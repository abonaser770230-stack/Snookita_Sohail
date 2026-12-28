import fs from 'node:fs';
const routes = fs.readFileSync(new URL('../src/server/routes.ts', import.meta.url), 'utf8');
const ui = fs.readFileSync(new URL('../src/pages/StoreAdminPage.tsx', import.meta.url), 'utf8');
const checks = [
  ['expense creation validates title, positive finite amount and real date', routes.includes('Number.isFinite(amount)') && routes.includes('amount <= 0') && routes.includes('validExpenseDate')],
  ['expense creation records an audit event', routes.includes("action: 'EXPENSE_CREATED'")],
  ['expense deletion is blocked and the attempt is audited', routes.includes("action: 'EXPENSE_DELETE_BLOCKED'") && routes.includes('لا يمكن حذف السجلات المالية')],
  ['coupon deactivation updates the scoped row instead of hard deleting', /app\.delete\(\s*'\/api\/merchant\/store\/:storeId\/coupons\/:couponId'[\s\S]*?db\.update\(coupons\)[\s\S]*?isActive: false/.test(routes) && !/db\.delete\(coupons\)/.test(routes)],
  ['coupon deactivation remains available through the merchant UI', /handleDeactivateCoupon/.test(ui) && /method: 'PATCH',[\s\S]*?isActive: false/.test(ui)],
  ['profits panel remains removed from merchant UI', !ui.includes("activeTab === 'profits'") && !ui.includes('صافي الأرباح')],
  ['product and category removal controls now preserve records', routes.includes("action: 'PRODUCT_DEACTIVATED'") && routes.includes("action: 'CATEGORY_DEACTIVATED'") && !/db\.delete\(products\)|tx\.delete\(categories\)/.test(routes)],
  ['admin store removal now suspends the store without cascading data deletes', routes.includes("action: 'STORE_SUSPENDED_WITH_DATA_PRESERVED'") && !/tx\.delete\(stores\)/.test(routes)],
];
for (const [name, passed] of checks) console.log(`${passed ? 'PASS' : 'FAIL'} ${name}`);
if (checks.some(([, passed]) => !passed)) process.exit(1);
console.log(`${checks.length}/${checks.length} financial history protection checks passed`);
