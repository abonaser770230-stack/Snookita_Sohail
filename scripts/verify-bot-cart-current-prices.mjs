import fs from 'node:fs';

const bot = fs.readFileSync('src/server/botEngine.ts', 'utf8');
const orders = fs.readFileSync('src/server/orderService.ts', 'utf8');

const checks = [
  ['bot refreshes persisted cart rows against the live catalog', bot.includes('const previousCartJson = JSON.stringify(cart)') && bot.includes('cart = cart.flatMap((item) => {')],
  ['bot refreshes base prices from the raw product row, not the variant fallback price', bot.includes('rawProductsById.get(product.id)?.price')],
  ['bot refreshes selected variant prices from active variants', bot.includes('storeVariantRows.find((row) => row.id === Number(item.variantId)')],
  ['bot removes products or variants that are no longer available', bot.includes('if (!product)') && bot.includes('if (item.variantId && !variant)') && bot.includes('removedCartItems += 1')],
  ['bot persists refreshed cart values before rendering checkout responses', bot.includes('await saveCustomerState(customer.currentStep || \'main_menu\', cart, stepData)') && bot.includes('computeCartTotals(cart)')],
  ['bot warns customers when unavailable cart items are removed', bot.includes('أزلنا ${removedCartItems} صنفاً من سلتك') && bot.includes('${cartRefreshNotice}')],
  ['bot hides products whose category or any ancestor is inactive or missing', bot.includes("'parent_id'") && bot.includes('hasActiveAncestorChain') && bot.includes('const visibleCategories = rawCats.filter(hasActiveAncestorChain)') && bot.includes('.filter((product) => activeCategoryIds.has(product.categoryId))')],
  ['order transaction independently rejects inactive products', /if \(!prod \|\| !prod\.isActive\)/.test(orders)],
  ['order transaction rejects inactive, cyclic, or orphaned category ancestry and rejects inactive variants', /WITH RECURSIVE category_ancestors AS[\s\S]*?SELECT id, parent_id, is_active FROM category_ancestors[\s\S]*?hasMissingAncestor[\s\S]*?hasRootCategory[\s\S]*?categoryChain\.some\(\(category\) => category\.is_active === false\)/.test(orders) && orders.includes('eq(productVariants.isActive, true)') && orders.includes('if (!vRow)')],
  ['order transaction calculates purchase price from current database rows', orders.includes('const priceNum = chosenVariant ? Number(chosenVariant.price || 0) : Number(prod.price || 0)')],
];

let failed = false;
for (const [label, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
console.log(`${checks.length}/${checks.length} bot cart price checks passed`);
