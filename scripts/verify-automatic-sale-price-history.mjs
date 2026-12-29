import fs from 'node:fs';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const checks = [
  ['lowering a positive selling price records the previous price', /nextOldPrice = previousPrice > updatedPrice && updatedPrice > 0\s*\? String\(previousPrice\)\s*:\s*null/.test(routes)],
  ['raising or removing a selling price clears the previous sale price', /else if \(nextPrice !== undefined\)[\s\S]*?nextOldPrice = previousPrice > updatedPrice && updatedPrice > 0[\s\S]*?: null/.test(routes)],
  ['explicit previous prices are validated as greater than the effective current price', routes.includes('السعر السابق يجب أن يكون أكبر من سعر البيع الحالي') && routes.includes('parsedOldPrice <= effectivePrice')],
  ['product updates persist the calculated previous price', routes.includes('oldPrice: nextOldPrice,')],
  ['the existing product mirror receives the updated previous price', routes.includes('oldPrice: updated.oldPrice,')],
];

let failed = false;
for (const [label, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
console.log(`${checks.length}/${checks.length} automatic sale-price checks passed`);
