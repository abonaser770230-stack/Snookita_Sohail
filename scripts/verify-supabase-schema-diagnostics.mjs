import fs from 'node:fs';

const source = fs.readFileSync('src/server/supabaseClient.ts', 'utf8');
const checks = [
  ['schema inspection exposes an explicit diagnostic state', /state: 'present' \| 'missing' \| 'inaccessible' \| 'error'/.test(source)],
  ['successful table probes are marked present', /exists: true, state: 'present'/.test(source)],
  ['only confirmed PostgreSQL missing-relation responses are marked missing', /errorCode === '42P01'/.test(source) && !/errorCode === 'PGRST205'/.test(source) && /state = 'missing'/.test(source)],
  ['permission failures are not reported as missing tables', /resp\.status === 401 \|\| resp\.status === 403/.test(source) && /state = 'inaccessible'/.test(source)],
  ['network and unexpected probe failures are marked as errors', /state: 'error',\s*httpStatus: 0/.test(source)],
  ['existing boolean field remains available for compatibility', /exists: false,\s*state,/.test(source)],
  ['store sync omits owner_account_id when caller leaves ownership unspecified', /if \(row\.ownerAccountId !== undefined\) \{\s*payload\.owner_account_id = toBigIntId\(row\.ownerAccountId\);\s*\}/.test(source)],
  ['explicit owner unlink remains distinct from omitted owner', /payload\.owner_account_id != null/.test(source)],
  ['product mirror uses canonical image_url and is_active columns', /image_url: String\(row\.imageUrl \|\| ''\)\.trim\(\)/.test(source) && /is_active: row\.isActive !== false/.test(source) && !/is_available:/.test(source)],
  ['category mirror preserves hierarchy and image fields', /parent_id: toBigIntId\(row\.parentId\)/.test(source) && /level: Number\.isSafeInteger\(Number\(row\.level\)\)/.test(source) && /image_url: String\(row\.imageUrl \|\| ''\)\.trim\(\)/.test(source)],
  ['product mirror preserves canonical unit, emoji, template and thumbnail fields', /template_id: toBigIntId\(row\.templateId\)/.test(source) && /unit_id: toBigIntId\(row\.unitId\)/.test(source) && /unit_name: String\(row\.unitName \|\| 'حبة'\)/.test(source) && /thumb_url: String\(row\.thumbUrl \|\| row\.imageUrl \|\| ''\)/.test(source)],
];
let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exit(1);
