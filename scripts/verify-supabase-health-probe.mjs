import fs from 'node:fs';

const health = fs.readFileSync('src/server/healthService.ts', 'utf8');
const supabaseSchema = fs.readFileSync('supabase/schema.sql', 'utf8');
const checks = [
  ['Supabase health probe uses the active merchant mirror table', health.includes('/rest/v1/merchant_accounts?select=id&limit=1')],
  ['Supabase schema declares merchant_accounts for the probe', /CREATE TABLE IF NOT EXISTS public\.merchant_accounts/i.test(supabaseSchema)],
  ['health probe does not depend on the legacy OTP challenge table', !health.includes('/rest/v1/otp_challenges?select=id&limit=1')],
  ['health probe remains read-only', /method:\s*'GET'/.test(health)],
];
let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exitCode = 1;
