import fs from 'node:fs';

const shared = fs.readFileSync('src/shared/whatsappConfig.ts', 'utf8');
const identity = fs.readFileSync('src/server/platformIdentity.ts', 'utf8');
const bootstrap = fs.readFileSync('src/server/dbBootstrap.ts', 'utf8');
const schema = fs.readFileSync('src/db/schema.ts', 'utf8');
const sqlSchema = fs.readFileSync('schema.sql', 'utf8');
const supabaseSchema = fs.readFileSync('supabase/schema.sql', 'utf8');
const seed = fs.readFileSync('src/server/seed.ts', 'utf8');
const security = fs.readFileSync('src/server/securityService.ts', 'utf8');
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const envExample = fs.readFileSync('.env.example', 'utf8');
const checks = [
  ['shared client config contains no administrator contact values', shared.includes('SUPER_ADMIN_EMAILS = []') && shared.includes('SUPER_ADMIN_PHONES = []') && !shared.includes('@gmail.com')],
  ['server identity reads administrator emails and phones from environment', identity.includes("process.env['SUPER_ADMIN_EMAILS']") && identity.includes("process.env['SUPER_ADMIN_PHONES']")],
  ['platform WhatsApp recipient is environment-backed with configured admin phone fallback', identity.includes("process.env['PLATFORM_WHATSAPP_NUMBER']") && identity.includes('getConfiguredSuperAdminPhones()[0]')],
  ['super admin bootstrap skips creation until all identity values are configured', bootstrap.includes("process.env['SUPER_ADMIN_EMAILS']") && bootstrap.includes("process.env['SUPER_ADMIN_PHONES']") && bootstrap.includes('Super Admin seed skipped')],
  ['super admin creation queries only the super_admin role and rejects duplicates', /where\(eq\(merchantAccounts\.role, 'super_admin'\)\)[\s\S]*?limit\(2\)/.test(security) && security.includes('يوجد أكثر من حساب super_admin')],
  ['super admin creation uses environment identity values, not source literals', security.includes('getConfiguredSuperAdminEmails()[0]') && security.includes('getConfiguredSuperAdminPhones()[0]') && !security.includes('967771303316') && !security.includes("name: 'Snookita Media'")],
  ['api/me returns the database super admin row instead of a static identity', routes.includes('const [superAdminRow]') && routes.includes('STATIC_SUPER_ADMIN_ACCOUNT') === false],
  ['admin phone checks use environment-backed identity helpers', routes.includes('isConfiguredSuperAdminPhone(normalizedFrom)') && security.includes('isConfiguredSuperAdminIdentifier(raw)')],
  ['environment example documents all required platform identity settings', ['SUPER_ADMIN_EMAILS=', 'SUPER_ADMIN_PHONES=', 'SUPER_ADMIN_USERNAME=', 'SUPER_ADMIN_NAME=', 'PLATFORM_WHATSAPP_NUMBER='].every((key) => envExample.includes(key))],
  ['schema defaults no longer contain fixed administrator phone numbers', !schema.includes("default('771303316')") && !sqlSchema.includes("DEFAULT '771303316'")],
  ['Supabase OTP schema no longer promotes accounts by a fixed phone number', !supabaseSchema.includes("CASE WHEN v_phone = '967771303316'")],
  ['demo store seed uses an optional environment phone and skips when absent', seed.includes("process.env['DEMO_STORE_OWNER_PHONE']") && seed.includes('Demo store seed skipped')],
  ['demo store seed never reactivates an existing suspended or emergency-locked store', !/\.update\(stores\)\s*\.set\(\{ status: 'active', emergencyLocked: false/.test(seed) && seed.includes('Never reactivate an existing demo store')],
  ['environment example documents optional demo owner phone', envExample.includes('DEMO_STORE_OWNER_PHONE=')],
];
let failed = 0;
for (const [name, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${name}`);
  if (!passed) failed++;
}
console.log(`Platform identity checks: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exitCode = 1;
