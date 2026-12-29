import fs from 'node:fs';

const source = fs.readFileSync('src/server/supabaseClient.ts', 'utf8');
const checks = [
  ['schema inspection exposes an explicit diagnostic state', /state: 'present' \| 'missing' \| 'inaccessible' \| 'error'/.test(source)],
  ['successful table probes are marked present', /exists: true, state: 'present'/.test(source)],
  ['only confirmed PostgreSQL missing-relation responses are marked missing', /errorCode === '42P01'/.test(source) && !/errorCode === 'PGRST205'/.test(source) && /state = 'missing'/.test(source)],
  ['permission failures are not reported as missing tables', /resp\.status === 401 \|\| resp\.status === 403/.test(source) && /state = 'inaccessible'/.test(source)],
  ['network and unexpected probe failures are marked as errors', /state: 'error',\s*httpStatus: 0/.test(source)],
  ['existing boolean field remains available for compatibility', /exists: false,\s*state,/.test(source)],
];
let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exit(1);
