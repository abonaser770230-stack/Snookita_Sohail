import fs from 'node:fs';

const storefront = fs.readFileSync('src/pages/StorefrontPage.tsx', 'utf8');
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');

const checks = [
  ['storefront product cards render the current selling price', (storefront.match(/formatYER\\(prod\\.price\\)/g) || []).length >= 2],
  ['previous price is shown only when it is greater than the current price', (storefront.match(/Number\\(prod\\.oldPrice\\) > Number\\(prod\\.price\\)/g) || []).length >= 2],
  ['previous price uses a crossed-out visual treatment', (storefront.match(/line-through/g) || []).length >= 2],
  ['storefront API exposes oldPrice for products', routes.includes('oldPrice: p.oldPrice ? Number(p.oldPrice) : null')],
];

let failed = false;
for (const [label, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
console.log(`${checks.length}/${checks.length} sale-price display checks passed`);
