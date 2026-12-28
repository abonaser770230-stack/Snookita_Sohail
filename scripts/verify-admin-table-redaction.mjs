import fs from 'node:fs';

const source = fs.readFileSync('src/server/tablesReportService.ts', 'utf8');
const pattern = source.match(/const SENSITIVE_KEY_PATTERN =([\s\S]*?);/);
const sanitizerStart = source.indexOf('function sanitizeValue(');
const sanitizerEnd = source.indexOf('function sanitizeRow(', sanitizerStart);
const sanitizer = source.slice(sanitizerStart, sanitizerEnd);

const checks = [
  ['sensitive field matcher includes phone, mobile, email, address and payment data', Boolean(pattern) && /phone/.test(pattern[1]) && /mobile/.test(pattern[1]) && /email/.test(pattern[1]) && /address/.test(pattern[1]) && /payment/.test(pattern[1])],
  ['nested object properties are inspected recursively', /Object\.entries\(value as Record<string, unknown>\)/.test(sanitizer) && /sanitizeValue\(nestedValue, depth \+ 1\)/.test(sanitizer)],
  ['arrays are traversed recursively', /Array\.isArray\(value\)/.test(sanitizer) && /value\.map\(\(item\) => sanitizeValue\(item, depth \+ 1\)\)/.test(sanitizer)],
  ['sensitive nested values are replaced rather than returned', /SENSITIVE_KEY_PATTERN\.test\(key\)[\s\S]*?\*\*\*محمي\*\*\*/.test(sanitizer)],
  ['recursive traversal has a depth limit', /depth > 8/.test(sanitizer)],
  ['top-level row samples use the recursive sanitizer', /return sanitizeValue\(row\) as Record<string, unknown>/.test(source)],
  ['only one merchant row sanitizer implementation exists', (source.match(/function sanitizeRow\(/g) || []).length === 1],
];

let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exitCode = 1;
