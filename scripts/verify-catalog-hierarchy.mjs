import fs from 'node:fs';
import assert from 'node:assert/strict';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const merchantUi = fs.readFileSync('src/pages/StoreAdminPage.tsx', 'utf8');
const storefront = fs.readFileSync('src/pages/StorefrontPage.tsx', 'utf8');

const createStart = routes.indexOf("app.post('/api/merchant/store/:storeId/products'");
const createEnd = routes.indexOf("app.patch(\n    '/api/merchant/store/:storeId/products/:productId'", createStart);
const createRoute = routes.slice(createStart, createEnd);
const updateStart = createEnd;
const updateEnd = routes.indexOf("app.delete(\n    '/api/merchant/store/:storeId/products/:productId'", updateStart);
const updateRoute = routes.slice(updateStart, updateEnd);
const variantsStart = routes.indexOf("'/api/store/:identifier/product/:productId/variants'");
const variantsEnd = routes.indexOf("app.post('/api/track/:orderNumber/review'", variantsStart);
const variantsRoute = routes.slice(variantsStart, variantsEnd);
const checks = [
  ['product creation requires a level-2 active product group', /validCat\.level !== 2/.test(createRoute) && /!validCat\.isActive/.test(createRoute)],
  ['product creation verifies an active level-1 parent in the same store', /eq\(categories\.level, 1\)/.test(createRoute) && /!validParent\.isActive/.test(createRoute)],
  ['product reassignment enforces the same level-2 group boundary', /validCat\.level !== 2/.test(updateRoute) && /!validCat\.isActive/.test(updateRoute)],
  ['product reassignment verifies active parent section', /eq\(categories\.level, 1\)/.test(updateRoute) && /!validParent\.isActive/.test(updateRoute)],
  ['public variant lookup hides inactive products and categories', variantsRoute.includes('p.is_active = true') && variantsRoute.includes('c.is_active = true') && variantsRoute.includes('parent.is_active = true')],
  ['category creation only accepts an active level-1 parent', /Number\(parentRow\.level \|\| 1\) !== 1 \|\| !parentRow\.isActive/.test(routes)],
  ['category and product activation fields reject non-boolean values', /b\.isActive !== undefined && typeof b\.isActive !== 'boolean'/.test(routes) && /b\[field\] !== undefined && typeof b\[field\] !== 'boolean'/.test(updateRoute)],
  ['merchant quick-add only lists active level-2 groups', /const activeProductGroups = allCategories\.filter/.test(merchantUi) && /Number\(category\.level \|\| 1\) === 2/.test(merchantUi)],
  ['merchant quick-add creates a group under a selected section', /parentId: quickCatParentId \? Number\(quickCatParentId\) : null/.test(merchantUi) && /مجموعة داخل:/.test(merchantUi)],
  ['merchant quick-add refuses to add products without a valid group', /activeProductGroups\.length === 0/.test(merchantUi) && /activeProductGroups\.some/.test(merchantUi)],
  ['storefront main screen lists level-1 sections', /const visibleSections = useMemo/.test(storefront) && /Number\(category\.level \|\| 1\) === 1/.test(storefront)],
  ['storefront section screen lists only its child product groups', /viewStep === 'section' && selectedSection/.test(storefront) && /visibleCategories\.filter\(\(category\) => Number\(category\.parentId\) === selectedSectionId\)/.test(storefront)],
  ['storefront group selection opens the product list', /navigateStep\('category', group\.id, selectedSection\.id\)/.test(storefront)],
  ['legacy products directly attached to sections remain visible without automatic reassignment', /legacySectionProductCount/.test(storefront) && /عرض الأصناف القديمة/.test(storefront)],
  ['storefront back navigation restores both selected section and group', /categoryId: selectedCategoryId, sectionId: selectedSectionId/.test(storefront) && /setSelectedSectionId\(prev\.sectionId\)/.test(storefront)],
];
let failed = 0;
for (const [name, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${name}`);
  if (!passed) failed++;
}
console.log(`Catalog hierarchy checks: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exitCode = 1;
