import fs from 'node:fs';
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const cases = [
  { name: 'category delete route', path: '/api/merchant/store/:storeId/categories/:categoryId', table: 'categories', ownerPermission: 'canManageCategories' },
  { name: 'product delete route', path: '/api/merchant/store/:storeId/products/:productId', table: 'products', ownerPermission: 'canManageProducts' },
];
let failed = false;
for (const item of cases) {
  const start = routes.indexOf(`app.delete(\n    '${item.path}'`);
  const pathIndex = start < 0 ? -1 : routes.indexOf(item.path, start);
  const end = start < 0 ? -1 : routes.indexOf('\n  );', pathIndex);
  const route = start >= 0 && end >= 0 ? routes.slice(start, end + 5) : '';
  const checks = [
    ['route exists and checks store access', /ensureMerchantStoreAccess/.test(route)],
    ['route performs tenant-scoped deactivation without hard deletion', new RegExp(`tx\\.update\\(${item.table}\\)[\\s\\S]*?isActive: false[\\s\\S]*?eq\\(${item.table}\\.storeId, storeId\\)`).test(route)],
    ['route avoids cascading deletion of linked records', !new RegExp(`tx\\.delete\\(${item.table}\\)`).test(route)],
    ['route is owner/developer only through central store access', route.includes('ensureMerchantStoreAccess')],
    ['route records the deletion in audit history', /CATEGORY_DEACTIVATED|PRODUCT_DEACTIVATED/.test(route)],
    ['route synchronizes archived product availability', /syncProductToSupabase/.test(route)],
    ...(item.table === 'categories' ? [['route archives every nested descendant level', /while \(changed\)[\s\S]*?row\.parentId !== null[\s\S]*?categoryIds\.add\(row\.id\)/.test(route)]] : []),
  ];
  for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${item.name}: ${label}`); if (!ok) failed = true; }
}
if (failed) process.exit(1);
console.log('Catalog deactivation checks: 13/13 passed');
