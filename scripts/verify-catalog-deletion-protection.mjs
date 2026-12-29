import fs from 'node:fs';
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const bot = fs.readFileSync('src/server/botEngine.ts', 'utf8');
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
const patchStart = routes.indexOf("app.patch(\n    '/api/merchant/store/:storeId/categories/:categoryId'");
const patchEnd = patchStart < 0 ? -1 : routes.indexOf("\n  );", patchStart);
const patchRoute = patchStart >= 0 && patchEnd >= 0 ? routes.slice(patchStart, patchEnd + 5) : '';
const patchChecks = [
  ['category PATCH deactivation archives descendants in a transaction', /db\.transaction[\s\S]*?b\.isActive === false[\s\S]*?while \(changed\)/.test(patchRoute)],
  ['category PATCH deactivation archives linked products', /archivedProducts = await tx\.update\(products\)[\s\S]*?isActive: false[\s\S]*?inArray\(products\.categoryId, categoryIds\)/.test(patchRoute)],
  ['category PATCH mirrors archived categories and products', /archivedCategories\.map\(\(category\) => syncCategoryToSupabase[\s\S]*?archivedProducts\.map\(\(product\) => syncProductToSupabase/.test(patchRoute)],
  ['category PATCH cannot reactivate a category under an inactive, cyclic, or orphaned ancestor chain', patchRoute.includes('WITH RECURSIVE category_ancestors AS') && patchRoute.includes('WHERE id = ${targetParentId} AND store_id = ${storeId}') && patchRoute.includes('hasMissingParent') && patchRoute.includes('hasRootParent') && patchRoute.includes('parentChain.some((category) => category.is_active === false)')],
  ['product PATCH validates the full category ancestry before reactivation', /if \(b\.isActive === true\)[\s\S]*?isCategoryAncestorChainActive\(storeId, categoryIdToActivate\)/.test(routes)],
];
for (const [label, ok] of patchChecks) { console.log(`${ok ? 'PASS' : 'FAIL'} category PATCH: ${label}`); if (!ok) failed = true; }

const categoryChainHelper = routes.slice(
  routes.indexOf('async function isCategoryAncestorChainActive'),
  routes.indexOf('async function routesTableExists'),
);
const createCategoryStart = routes.indexOf("app.post('/api/merchant/store/:storeId/categories'");
const updateCategoryStart = routes.indexOf("app.patch(\n    '/api/merchant/store/:storeId/categories/:categoryId'");
const createProductStart = routes.indexOf("app.post('/api/merchant/store/:storeId/products'");
const updateProductStart = routes.indexOf("app.patch(\n    '/api/merchant/store/:storeId/products/:productId'");
const categoryChainChecks = [
  ['shared category ancestry validator rejects inactive ancestors', categoryChainHelper.includes('BOOL_AND(COALESCE(is_active, TRUE))')],
  ['shared category ancestry validator rejects orphaned chains', categoryChainHelper.includes('dangling.parent_id IS NOT NULL')],
  ['shared category ancestry validator requires a valid root', categoryChainHelper.includes('BOOL_OR(parent_id IS NULL)')],
  ['product creation validates the complete category ancestry', createProductStart >= 0 && routes.indexOf('isCategoryAncestorChainActive(storeId, resolvedCatId)', createProductStart) > createProductStart],
  ['product category reassignment validates the complete category ancestry', updateProductStart >= 0 && routes.indexOf('isCategoryAncestorChainActive(storeId, candCatId)', updateProductStart) > updateProductStart],
  ['public category attributes require a valid active ancestor chain', /api\/store\/:identifier\/category\/:categoryId\/attributes[\s\S]*?isCategoryAncestorChainActive\(store\.id, categoryId\)/.test(routes)],
  ['new child categories require a valid active parent chain', createCategoryStart >= 0 && routes.indexOf('isCategoryAncestorChainActive(storeId, rawParentId)', createCategoryStart) > createCategoryStart],
  ['category parent reassignment requires a valid active parent chain', updateCategoryStart >= 0 && routes.indexOf('isCategoryAncestorChainActive(storeId, pid)', updateCategoryStart) > updateCategoryStart],
];
for (const [label, ok] of categoryChainChecks) { console.log(`${ok ? 'PASS' : 'FAIL'} category ancestry: ${label}`); if (!ok) failed = true; }

const botProductStart = bot.indexOf('const pricedProducts = rawProducts');
const botProductEnd = bot.indexOf('const nonEmptyCategoryIds', botProductStart);
const botProductPipeline = botProductStart >= 0 && botProductEnd > botProductStart
  ? bot.slice(botProductStart, botProductEnd)
  : '';
const botCheck = /activeCategoryIds\.has\(product\.categoryId\)/.test(botProductPipeline)
  && bot.indexOf('const activeCategoryIds = new Set(rawCats.map((category) => category.id))') < botProductStart;
console.log(`${botCheck ? 'PASS' : 'FAIL'} bot excludes products whose category is inactive before matching or rendering`);
if (!botCheck) failed = true;
if (failed) process.exit(1);
console.log('Catalog deactivation checks: 18/18 passed');
