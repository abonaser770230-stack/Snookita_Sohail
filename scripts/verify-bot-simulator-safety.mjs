import fs from 'node:fs';
import assert from 'node:assert/strict';

const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const drawer = fs.readFileSync('src/components/BotSimulatorDrawer.tsx', 'utf8');
const bot = fs.readFileSync('src/server/botEngine.ts', 'utf8');
const start = routes.indexOf("app.post('/api/merchant/store/:storeId/bot-simulate'");
const end = routes.indexOf("app.post('/api/store/:identifier/bot'", start);
const route = routes.slice(start, end);
const checks = [
  ['simulator endpoint requires authentication', route.includes("requireAuth")],
  ['simulator endpoint enforces merchant ownership', route.includes('ensureMerchantStoreAccess(req, storeId)')],
  ['simulator always invokes the bot in dry-run mode', route.includes('testMode: true') && route.includes("channel: 'web'")],
  ['simulator UI uses the protected endpoint', drawer.includes('/api/merchant/store/${storeId}/bot-simulate') && drawer.includes('authFetch(')],
  ['simulator UI no longer calls the public live bot endpoint', !drawer.includes('/api/store/${encodeURIComponent(storeIdentifier)}/bot')],
  ['bot engine returns a simulation result without creating a real order', bot.includes('if (testMode)') && bot.includes('لم يتم إنشاء طلب حقيقي')],
  ['test-mode sessions do not persist customer rows or carts', bot.includes("const hasCustomersTable = !testMode && (await tableExistsInPublic('customers'))")],
];
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  assert.ok(ok, name);
}
console.log(`Bot simulator safety checks: ${checks.length}/${checks.length} passed`);
