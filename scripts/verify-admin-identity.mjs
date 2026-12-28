import fs from 'node:fs';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const supabase = fs.readFileSync('src/server/supabaseClient.ts', 'utf8');
const security = fs.readFileSync('src/server/securityService.ts', 'utf8');
const adminUi = fs.readFileSync('src/pages/AdminStoresPage.tsx', 'utf8');
const decisionStart = security.indexOf('export async function processSuperAdminMerchantDecision');
const decisionEnd = security.indexOf('Ensures the fixed Super Admin account row exists', decisionStart);
const decision = security.slice(decisionStart, decisionEnd);
const syncStart = supabase.indexOf('export async function syncMerchantAccountToSupabase');
const syncEnd = supabase.indexOf('export async function syncStoreToSupabase', syncStart);
const syncMerchant = supabase.slice(syncStart, syncEnd);
const meStart = routes.indexOf("app.get('/api/me'");
const meEnd = routes.indexOf("app.get('/api/", meStart + 20);
const meRoute = routes.slice(meStart, meEnd > meStart ? meEnd : undefined);
const decisionRouteStart = routes.indexOf("app.patch(\n    '/api/admin/merchants/:accountId'");
const decisionRouteEnd = routes.indexOf("app.get('/api/admin/stores'", decisionRouteStart);
const decisionRoute = routes.slice(decisionRouteStart, decisionRouteEnd);
const usesSessionAccountId = /id:\s*req\.merchantSession\.accountId/.test(meRoute);
const avoidsHardcodedId = !/id:\s*STATIC_SUPER_ADMIN_ACCOUNT\.id/.test(meRoute);

for (const [label, passed] of [
  ['super-admin /api/me returns the authenticated database account ID', usesSessionAccountId],
  ['super-admin /api/me does not substitute a hardcoded account ID', avoidsHardcodedId],
  ['Supabase merchant mirror refuses phone-based identity merging', syncMerchant.includes("upsertSupabaseTable('merchant_accounts', payload, 'id')") && !syncMerchant.includes('byPhonePayload')],
  ['Supabase users mirror uses stable account ID as conflict key', syncMerchant.includes("    'id',\n  );")],
  ['admin reads never import or resurrect Supabase-only merchant rows', !routes.includes('reconcileSupabaseMerchantsIntoPg')],
  ['merchant decision route fails closed when atomic transaction fails', decisionRoute.includes('res.status(503)') && !decisionRoute.includes('pool.query') && !decisionRoute.includes('loadOwnersSafe')],
  ['merchant decisions are committed in a database transaction', decision.includes('db.transaction(async (tx)')],
  ['admin UI explains merchant approval and store application are separate', adminUi.includes('تتم مراجعة حساب التاجر وطلب إنشاء المتجر كلٌّ على حدة') && !adminUi.includes('قبول التاجر يفعّل متجره مباشرة')],
  ['merchant decisions lock and update the exact account ID only', decision.includes('.for(\'update\')') && decision.includes('eq(merchantAccounts.id, params.accountId)') && !decision.includes('matchingOwners') && !decision.includes('buildPhoneVariants')],
  ['linked store and admin alerts update in the same transaction', /tx\s*\.update\(stores\)/.test(decision) && /tx\s*\.update\(adminAlerts\)/.test(decision)],
  ['external notifications run after transaction completion', decision.indexOf('External notifications happen after the database transaction commits') > decision.indexOf('const decision = await db.transaction')],
]) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) process.exitCode = 1;
}
