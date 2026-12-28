import fs from 'node:fs';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const supabase = fs.readFileSync('src/server/supabaseClient.ts', 'utf8');
const syncStart = supabase.indexOf('export async function syncMerchantAccountToSupabase');
const syncEnd = supabase.indexOf('export async function syncStoreToSupabase', syncStart);
const syncMerchant = supabase.slice(syncStart, syncEnd);
const meStart = routes.indexOf("app.get('/api/me'");
const meEnd = routes.indexOf("app.get('/api/", meStart + 20);
const meRoute = routes.slice(meStart, meEnd > meStart ? meEnd : undefined);
const usesSessionAccountId = /id:\s*req\.merchantSession\.accountId/.test(meRoute);
const avoidsHardcodedId = !/id:\s*STATIC_SUPER_ADMIN_ACCOUNT\.id/.test(meRoute);

for (const [label, passed] of [
  ['super-admin /api/me returns the authenticated database account ID', usesSessionAccountId],
  ['super-admin /api/me does not substitute a hardcoded account ID', avoidsHardcodedId],
  ['Supabase merchant mirror refuses phone-based identity merging', syncMerchant.includes("upsertSupabaseTable('merchant_accounts', payload, 'id')") && !syncMerchant.includes('byPhonePayload')],
  ['Supabase users mirror uses stable account ID as conflict key', syncMerchant.includes("    'id',\n  );")],
  ['admin reads never import or resurrect Supabase-only merchant rows', !routes.includes('reconcileSupabaseMerchantsIntoPg')],
]) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) process.exitCode = 1;
}
